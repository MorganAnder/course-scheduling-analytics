-- Eligibility and display values mirror scheduling.malloy and
-- scheduling_patterns.malloy. Valid times/days do not require a campus room.
CREATE TEMP TABLE active_patterns AS
SELECT s.course AS course_identifier, s.subject_description AS course_subject,
    s.section_id, s.term_code, b.building_name AS scheduling_building,
    s.building_room AS scheduling_room, s.days_of_week AS scheduling_days,
    s.begin_time_formatted AS scheduling_start_time, s.end_time_formatted AS scheduling_end_time,
    b.location_type = 'On Campus' AND s.building_room IS NOT NULL AS has_classroom,
    s.end_time_minutes > s.begin_time_minutes AS has_time,
    s.meeting_days_count > 0 AS has_days
FROM scheduling_input AS s
LEFT JOIN building_input AS b USING (building_description)
WHERE s.section_status = 'Active';

CREATE TEMP TABLE course_pattern_denominators AS
WITH counts AS (
    SELECT course_identifier,
        count(DISTINCT term_code) FILTER (WHERE has_classroom) AS classroom_terms,
        count(DISTINCT section_id) FILTER (WHERE has_classroom) AS classroom_sections,
        count(DISTINCT term_code) FILTER (WHERE has_days) AS day_terms,
        count(DISTINCT section_id) FILTER (WHERE has_days) AS day_sections,
        count(DISTINCT term_code) FILTER (WHERE has_time) AS time_terms,
        count(DISTINCT section_id) FILTER (WHERE has_time) AS time_sections,
        count(DISTINCT term_code) FILTER (WHERE has_days AND has_time) AS combined_terms,
        count(DISTINCT section_id) FILTER (WHERE has_days AND has_time) AS combined_sections
    FROM active_patterns
    GROUP BY course_identifier
)
SELECT course_identifier, denominator_type, eligible_terms, eligible_sections
FROM counts
CROSS JOIN LATERAL (VALUES
    ('classroom', classroom_terms, classroom_sections),
    ('day', day_terms, day_sections),
    ('time', time_terms, time_sections),
    ('combined', combined_terms, combined_sections)
) AS eligible(denominator_type, eligible_terms, eligible_sections);

CREATE TEMP TABLE course_pattern_consistency AS
WITH matches AS (
    SELECT course_identifier, course_subject, pattern_type, denominator_type,
        building, classroom, meeting_days, start_time, end_time,
        count(DISTINCT term_code) AS matching_terms,
        count(DISTINCT section_id) AS matching_sections
    FROM active_patterns
    CROSS JOIN LATERAL (VALUES
        ('classroom', 'classroom', has_classroom, scheduling_building, scheduling_room, NULL, NULL, NULL),
        ('building', 'classroom', has_classroom, scheduling_building, NULL, NULL, NULL, NULL),
        ('day', 'day', has_days, NULL, NULL, scheduling_days, NULL, NULL),
        ('time', 'time', has_time, NULL, NULL, NULL, scheduling_start_time, scheduling_end_time),
        ('combined', 'combined', has_days AND has_time, NULL, NULL, scheduling_days, scheduling_start_time, scheduling_end_time)
    ) AS patterns(pattern_type, denominator_type, eligible, building, classroom, meeting_days, start_time, end_time)
    WHERE eligible
    GROUP BY ALL
)
-- Copy counts onto the pattern rows so dashboard queries need no denominator join.
SELECT matches.* EXCLUDE (denominator_type), denominators.eligible_terms, denominators.eligible_sections
FROM matches
LEFT JOIN course_pattern_denominators AS denominators USING (course_identifier, denominator_type);
