-- Keep the calendar limits, eligibility rules, and identifier grains aligned
-- with calendar.malloy, academic_terms.malloy, and room_utilization.malloy.
CREATE TEMP VIEW active_schedules AS
SELECT
    *, calendar_year AS academic_year, season AS academic_season,
    concat(season, ' ', calendar_year::VARCHAR) AS academic_term
FROM scheduling_input
WHERE section_status = 'Active' AND start_date IS NOT NULL
  AND end_date IS NOT NULL AND end_date >= start_date;

CREATE TEMP TABLE term_availability AS
WITH boundaries AS (
    SELECT term_code, academic_year, academic_season, academic_term,
        min(start_date) AS classroom_term_start,
        max(end_date) AS classroom_term_end
    FROM active_schedules
    GROUP BY ALL
), hours AS (
    SELECT boundaries.*,
        count(day) * 24 AS available_full_hours,
        count(day) FILTER (WHERE isodow(day) <= 5) * 13 AS available_standard_hours
    FROM boundaries
    LEFT JOIN LATERAL generate_series(
        greatest(classroom_term_start::DATE, DATE '2016-01-01'),
        least(classroom_term_end::DATE, DATE '2026-12-31'),
        INTERVAL '1 day'
    ) AS dates(day) ON true
    GROUP BY ALL
)
SELECT *, available_full_hours - available_standard_hours AS available_outside_standard_hours
FROM hours;

CREATE TEMP VIEW eligible_meetings AS
SELECT s.*, b.building_name AS location_name, b.building_code AS location_code,
    greatest(s.start_date::DATE, DATE '2016-01-01') AS first_date,
    least(s.end_date::DATE, DATE '2026-12-31') AS last_date
FROM active_schedules AS s
JOIN building_input AS b USING (building_description)
WHERE b.location_type = 'On Campus' AND s.building_room IS NOT NULL
    AND s.end_time_minutes > s.begin_time_minutes AND s.meeting_days_count > 0;

CREATE TEMP TABLE classroom_reservations AS
WITH weekly_dates AS (
    SELECT term_code, academic_year, academic_season, academic_term,
        location_name, location_code, building_room AS meeting_room,
        day::DATE AS scheduled_meeting_date,
        begin_time_minutes AS meeting_start_minute, end_time_minutes AS meeting_end_minute,
        section_id
    FROM eligible_meetings
    CROSS JOIN LATERAL (VALUES
        (1, meets_monday), (2, meets_tuesday), (3, meets_wednesday),
        (4, meets_thursday), (5, meets_friday), (6, meets_saturday), (7, meets_sunday)
    ) AS weekdays(weekday, meets)
    CROSS JOIN LATERAL generate_series(
        first_date + ((weekday - isodow(first_date) + 7) % 7)::INTEGER,
        last_date, INTERVAL '7 days'
    ) AS dates(day)
    WHERE meets
), deduplicated AS (
    SELECT * EXCLUDE (section_id),
        count(DISTINCT section_id) AS section_count, count(*) AS reservation_records
    FROM weekly_dates
    GROUP BY ALL
), previous_intervals AS (
    SELECT *, max(meeting_end_minute) OVER (
        PARTITION BY term_code, scheduled_meeting_date, meeting_room
        ORDER BY meeting_start_minute, meeting_end_minute, location_name, location_code
        ROWS BETWEEN UNBOUNDED PRECEDING AND 1 PRECEDING
    ) AS previous_max_end_minute
    FROM deduplicated
), uncovered AS (
    SELECT *, meeting_end_minute - meeting_start_minute AS reserved_minutes,
        greatest(meeting_start_minute, previous_max_end_minute) AS adjusted_start_minute
    FROM previous_intervals
), clipped AS (
    SELECT *,
        greatest(0, meeting_end_minute - adjusted_start_minute) AS adjusted_reserved_minutes,
        greatest(0, least(meeting_end_minute, 1260) - greatest(adjusted_start_minute, 480))
            * (isodow(scheduled_meeting_date) <= 5)::INTEGER AS standard_reserved_minutes
    FROM uncovered
)
SELECT *,
    reserved_minutes - adjusted_reserved_minutes AS overlapping_minutes,
    adjusted_reserved_minutes - standard_reserved_minutes AS outside_standard_reserved_minutes
FROM clipped;

-- The deduplicated dated meeting set defines the observed classroom inventory,
-- including rooms whose intervals were fully covered by earlier reservations.
CREATE TEMP TABLE classroom_term_utilization AS
WITH room_minutes AS (
    SELECT term_code, academic_year, academic_season, academic_term,
        location_name, location_code, meeting_room,
        concat(term_code, '|', meeting_room) AS classroom_term_identifier,
        sum(standard_reserved_minutes)::BIGINT AS reserved_standard_minutes,
        sum(adjusted_reserved_minutes)::BIGINT AS reserved_full_minutes,
        sum(outside_standard_reserved_minutes)::BIGINT AS reserved_outside_standard_minutes,
        sum(overlapping_minutes)::BIGINT AS removed_overlap_minutes
    FROM classroom_reservations
    GROUP BY ALL
)
SELECT room_minutes.*, classroom_term_start, classroom_term_end,
    available_standard_hours, available_full_hours, available_outside_standard_hours
FROM room_minutes
JOIN term_availability USING (term_code, academic_year, academic_season, academic_term);

-- Store only observed positive hourly slices. The dashboard can render missing
-- weekday/hour combinations as zero after filtering, as it does today.
CREATE TEMP TABLE classroom_hourly_utilization AS
SELECT term_code, academic_year, academic_season, academic_term,
    location_name, location_code, meeting_room,
    isodow(scheduled_meeting_date) AS weekday, hour AS hour_index,
    sum(least(meeting_end_minute, (hour + 1) * 60)
        - greatest(adjusted_start_minute, hour * 60))::BIGINT AS reserved_minutes
FROM classroom_reservations
CROSS JOIN range(0, 24) AS hours(hour)
WHERE adjusted_reserved_minutes > 0
    AND adjusted_start_minute < (hour + 1) * 60
    AND meeting_end_minute > hour * 60
GROUP BY ALL;
