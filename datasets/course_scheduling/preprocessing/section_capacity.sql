-- A location tuple preserves the association between all three location
-- filters and the statuses of the records that actually matched it.
CREATE TEMP TABLE location_flags AS
SELECT s.section_id, b.building_name AS location_name, s.building_room,
    coalesce(b.location_type, 'Unknown') AS location_category,
    count_if(s.section_status = 'Active') > 0 AS location_has_active_records,
    count_if(s.section_status = 'Cancelled') > 0 AS location_has_cancelled_records
FROM scheduling_input AS s
LEFT JOIN building_input AS b USING (building_description)
GROUP BY ALL;

CREATE TEMP TABLE resolved_section_capacity AS
WITH counts AS (
    SELECT section_id, min(term_code) AS section_term_code, min(calendar_year) AS section_year,
        min(season) AS section_season, min(concat(season, ' ', calendar_year::VARCHAR)) AS section_term,
        min(subject_description) AS section_subject, min(course) AS section_course,
        min(section_status) AS resolved_section_status,
        count(*) AS section_record_count,
        count(DISTINCT section_status) AS distinct_section_statuses,
        count(DISTINCT section_capacity) AS distinct_capacity_values,
        min(section_capacity) AS minimum_capacity, max(section_capacity) AS maximum_capacity,
        count_if(section_status = 'Active') > 0 AS has_active_records,
        count_if(section_status = 'Cancelled') > 0 AS has_cancelled_records
    FROM scheduling_input
    GROUP BY section_id
), resolved AS (
    SELECT *,
        distinct_capacity_values > 1 AS has_capacity_conflict,
        distinct_section_statuses > 1 AS has_status_conflict,
        CASE WHEN distinct_capacity_values = 1 THEN minimum_capacity END AS resolved_capacity
    FROM counts
)
SELECT *,
    resolved_section_status = 'Active' AND NOT has_status_conflict AS is_active_section,
    CASE WHEN has_capacity_conflict THEN 'Conflicting'
        WHEN resolved_capacity IS NULL THEN 'Missing'
        WHEN resolved_capacity = 0 THEN 'Zero'
        WHEN resolved_capacity > 0 THEN 'Positive'
        ELSE 'Invalid'
    END AS capacity_classification
FROM resolved;

-- Include full-section facts so dashboard queries never need a fact/bridge join.
-- A canonical location row is used by reports that need only section-level facts.
CREATE TEMP TABLE section_location_eligibility AS
SELECT facts.*, loc.* EXCLUDE (section_id),
    row_number() OVER (
        PARTITION BY section_id ORDER BY location_name, building_room, location_category
    ) = 1 AS is_section_row
FROM resolved_section_capacity AS facts
JOIN location_flags AS loc USING (section_id);
