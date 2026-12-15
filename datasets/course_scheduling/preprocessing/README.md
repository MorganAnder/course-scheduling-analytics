# Classroom utilization preprocessing

Run with Python 3 and DuckDB 2.0.1 from the project root.

```sh
python -m pip install duckdb==2.0.1
python datasets/course_scheduling/preprocessing/materialize_classroom_utilization.py
```

The script reads both versioned inputs under `data/` and writes Zstandard-compressed
Parquet files under `analytical/`. Use `--output-dir` to generate a separate copy.
All three files are prepared before the script replaces existing outputs.

- `classroom_reservations.parquet` has one row per deduplicated term/date/room/building/time interval. It includes the original and adjusted interval, count of distinct sections sharing it, source record count, and overlap minutes. Fully covered intervals have zero adjusted minutes. Keep this intermediate file out of browser model references.
- `classroom_term_utilization.parquet` has one row per observed classroom and term. It includes the original classroom-term identifier, building identifiers, term boundaries, reserved minutes, and available hours for each scope.
- `classroom_hourly_utilization.parquet` contains observed reserved minutes by room, term, weekday (Monday = 1), and clock hour (0–23). Treat missing buckets as zero after applying filters.

The workflow retains the existing model's inclusive date ranges and calendar limits.
Dates step weekly from the first matching weekday. Availability includes holidays and
closures and uses the observed classroom inventory for each term. Reservation intervals
exclude minutes covered by prior intervals for the same classroom, date, and term.

For Malloy integration, sum reserved minutes and divide by 60 to get hours. Divide
summed reserved hours by summed available hours at the requested grain to obtain
weighted utilization. Terms can overlap, so pooled results describe classroom-term
availability. Reservation hours measure scheduling, independent of actual occupancy.

## Historical scheduling patterns

Regenerate the historical pattern and denominator files with the same DuckDB environment.

```sh
python datasets/course_scheduling/preprocessing/materialize_scheduling_patterns.py --compare-layouts
```

- `course_pattern_consistency.parquet` contains one row per course, subject, and pattern, with a type for each of classroom, building, day, time, and combined patterns. Exact matching and eligible counts for both sections and terms let Malloy calculate rates and classify perfect patterns without joining at runtime.
- `course_pattern_denominators.parquet` contains one row per active course and eligibility rule, including zero counts. Classroom and building patterns share the classroom rule. This file is available for audit and model use independent of the dashboard bundle.

The optional layout comparison writes five equivalent type-specific files to temporary storage and reports their combined compressed size. The workflow keeps the consolidated file. The original Malloy model remains the reference for eligibility, including valid days or times outside campus classrooms. Multiple patterns can match the same section or term.

The dashboard continues to query original records for offering KPIs and rankings, and for detailed assignments. This preserves distinct counts under combined Subject and Course filters and keeps individual assignments available.

## Section capacity and location eligibility

```sh
python datasets/course_scheduling/preprocessing/materialize_section_capacity.py --compare-layouts
```

- `resolved_section_capacity.parquet` stores one fact per section. Capacity and
  status resolve across all source records, independent of location. The
  fact-only file is available for audit.
- `section_location_eligibility.parquet` stores distinct building, classroom,
  and location category tuples with record-derived active and cancelled flags.
  It carries the pre-resolved section facts, so dashboards need only this file.
  A canonical row flag allows location-independent queries to read one fact per
  section.

Apply location filters to the same tuple and collapse matches to one row per
section before aggregating capacity. A cancelled or active record at one tuple
does not confer that status at a different tuple. Keep the section-wide status
conflict rule for capacity and the record-derived status for offering counts.
The script checks that each section has one offering identity across its source
records before creating the fact. The layout comparison measures the size of a
fact-only file paired with a separate narrow location bridge.
