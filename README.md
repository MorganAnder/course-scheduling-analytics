## Project Overview

Course Scheduling Analytics is an interactive analytical application designed to evaluate historical course scheduling, classroom utilization, section capacity, and recurring scheduling patterns at Gonzaga University.

The application analyzes 73,365 scheduling records across 30 academic terms from Fall 2016 through Summer 2026. Five interconnected dashboards support academic scheduling, classroom allocation, and institutional planning.

The project was developed using Python, DuckDB, Malloy, Malloyyo, and React. It uses compressed Parquet datasets and is hosted as a static application through GitHub Pages, without a dedicated backend server.

**Live application:** [Course Scheduling Analytics](https://morganander.github.io/course-scheduling-analytics/)

## Business Problem

Academic scheduling requires balancing course offerings, classroom availability, section capacities, and institutional resources. Reviewing individual scheduling records makes it difficult to identify historical trends and recurring patterns.

The application provides academic schedulers, the Registrar's Office, and academic departments with tools to:

- Evaluate historical course offerings and section capacities.
- Identify underutilized classrooms and scheduling periods.
- Analyze recurring course offerings and scheduling consistency.
- Explore the geographic distribution of courses across campus.
- Support future scheduling and resource allocation decisions.

## Dashboard Guide

### Home

- Active sections, unique courses, average section capacity, campus classrooms, and cancellation rates.
- Historical course offerings and classroom utilization trends.

Summer terms are excluded from the Home classroom utilization trend but remain available in the Classroom Utilization dashboard.

### Scheduling Overview

- Course offerings and average capacity by academic term.
- Section capacity distribution and cancellation trends.
- Detailed course breakdown with drill-through to Scheduling Patterns.
- Option to include or exclude zero-capacity sections in capacity calculations.

### Classroom Utilization

- Standard, full, and outside-standard utilization.
- Historical utilization trends and hourly heatmaps.
- Detailed classroom breakdown with independent classroom filtering.
- Drill-through to scheduled courses and the Interactive Campus Map.

### Scheduling Patterns

- Course offering frequency across academic terms.
- Classroom and building assignment consistency.
- Variable day-of-week and time-slot patterns.
- Combined scheduling patterns and detailed course history.

### Interactive Campus Map

- Building markers proportional to distinct active course sections.
- Building-level information through hover interactions.
- Clickable buildings with drill-through to Scheduling Overview and Classroom Utilization.

### Filtering and Navigation

- Searchable multi-select dropdowns with valid options.
- Dependent subject-to-course and building-to-classroom selections.
- Academic term filters default to all available terms.
- Cross-dashboard drill-through preserves applicable filter selections.

## Data Sources

### Academic Scheduling Data

The primary dataset is a Gonzaga University academic scheduling export covering Fall 2016 through Summer 2026.

The original fields include academic terms, years, seasons, subjects, course and section identifiers, statuses, capacities, dates, meeting times and days, buildings, and classrooms.

All 73,365 original records were retained, including duplicate records, cancelled sections, zero-capacity sections, and incomplete scheduling information.

### Building Reference Data

A supplementary dataset contains 57 location descriptions with standardized building names, building codes, location classifications, and normalized map coordinates.

Historical building names associated with the same physical location are consolidated. Locations are classified as on campus, off campus, online, or other applicable categories.

### Campus Map

The 2025–2026 Gonzaga University campus map was converted from PDF to a high-resolution PNG. Building coordinates were manually identified and normalized to maintain marker placement during resizing, zooming, and panning.

### Dataset Summary

| Dataset | Records | Fields |
|---|---:|---:|
| Original scheduling data | 73,365 | 15 |
| Processed scheduling data | 73,365 | 28 |
| Building reference data | 57 | 6 |

## Data Preparation

### Cleaning and Standardization

Python, Pandas, and PyArrow were used to:

- Standardized field names using snake_case.
- Established consistent data types.
- Converted numerical meeting times to formatted times and minutes since midnight.
- Created section identifiers using academic term, course, and section.
- Generated Boolean meeting-day fields and weekly meeting-day counts.
- Standardized building names and classified scheduling locations.
- Corrected two confirmed historical date-entry errors.

Duplicate records were retained because multiple scheduling records may represent legitimate meeting arrangements associated with the same course section.

Missing values, conflicting section information, and zero-capacity records were preserved and addressed through analytical rules instead of assumed replacements.

### Storage and Validation

Processed datasets were exported as Zstandard-compressed Apache Parquet files.

Validation included:

- Confirming retention of all 73,365 records.
- Verifying derived fields and meeting times.
- Reviewing academic term boundaries and building relationships.
- Identifying conflicting capacities and statuses.
- Comparing optimized analytical datasets against the original Malloy models.

The preprocessing workflow is reproducible for future scheduling exports.

## Semantic Model

Malloy provides a reusable semantic layer between the Parquet datasets and dashboards. It centralizes analytical definitions so calculations remain consistent across the application.

### Model Architecture

| Model | Purpose |
|---|---|
| Scheduling | Course, section, term, and scheduling measures. |
| Buildings | Building classifications, standardized names, and map coordinates. |
| Calendar | Dates and weekday classifications. |
| Academic Terms | Term boundaries and classroom availability. |
| Room Utilization | Reservations, overlapping meetings, and reserved hours. |
| Classroom Utilization | Available hours, utilization rates, and unscheduled hours. |
| Scheduling Patterns | Offering frequency and historical consistency. |
| Section Capacity | Section-level capacity resolution and conflict identification. |

### Dimensions and Measures

Dimensions include academic terms, subjects, courses, classrooms, buildings, section statuses, and meeting periods.

Measures include distinct course and section counts, status counts, average capacity, cancellation rates, available and reserved hours, utilization, offering frequency, and scheduling consistency.

### Relationships and Documentation

The models establish relationships between scheduling records, building references, academic terms, and calendar dates. Records without matching building information remain available for analysis.

Descriptive annotations, access modifiers, and `#(agent)` guidance document analytical definitions, assumptions, and intended model usage.

Malloyyo connects dashboard queries to the semantic model through Givens, enabling dynamic filters and drill-through. Optimized sources support frequent calculations, while the original reference models remain available for validation.

## Analytical Methodology

### Course and Section Counts

An individual section is identified using its academic term, course identifier, and section identifier.

Course offerings are counted by distinct section rather than scheduling record. Active sections support offering, utilization, and consistency analyses, while cancelled and inactive records remain available for status reporting.

### Section Capacity

Capacity is resolved at the section level before aggregation.

- Sections with conflicting capacity values are excluded from capacity calculations.
- Sections with conflicting statuses are excluded from active section-level capacity calculations.
- Matching location assignments are consolidated to prevent double-counting.
- The zero-capacity toggle affects capacity calculations without changing course offering counts.

### Academic Terms and Classroom Availability

Term boundaries are derived from the earliest valid start date and latest valid end date among active sections.

Classroom availability is calculated independently for each observed classroom and academic term. Only classrooms with qualifying scheduled activity contribute to the availability denominator.

| Availability Period | Definition | Weekly Hours |
|---|---|---:|
| Standard | Monday–Friday, 8:00 AM–9:00 PM | 65 |
| Full | 24 hours per day, seven days per week | 168 |
| Outside Standard | All hours outside standard hours | 103 |

Holidays, breaks, and temporary closures are not removed from calculated availability.

### Classroom Reservations

Recurring course schedules are expanded into individual meeting dates.

The reservation methodology:

- Includes active, on-campus sections with valid scheduling information.
- Identifies room reservations by date, location, and meeting time.
- Consolidates identical reservations.
- Adjusts overlapping reservations to avoid counting the same classroom minutes more than once.
- Separates reserved hours into standard and outside-standard periods.

### Classroom Utilization

**Utilization Rate = (Reserved Hours / Available Hours) × 100**

**Unscheduled Hours = Available Hours − Reserved Hours**

Aggregate utilization is calculated using summed reserved and available hours, rather than averaging individual utilization percentages.

Academic terms are evaluated independently. Utilization represents scheduled reservation time, not actual occupancy or attendance.

### Course Offering Frequency and Scheduling Consistency

Offering frequency counts distinct academic terms with at least one active section.

Consistency evaluates historical classroom, building, day-of-week, time-slot, and combined scheduling assignments.

| Method | Definition |
|---|---|
| Semester-Based | Percentage of eligible academic terms using a particular scheduling arrangement. |
| Section-Based | Percentage of eligible active sections using a particular scheduling arrangement. |

Denominators depend on the availability of the required scheduling information. Multiple patterns can occur in the same term, so consistency percentages are not mutually exclusive.

General consistency rankings require at least five eligible terms. Selecting an individual course removes this threshold.

### Campus Map

Marker areas represent the number of distinct active sections associated with each mapped physical building. Historical aliases are consolidated without duplicating section counts.

Locations without verified coordinates remain available for reporting but are not assigned estimated map positions.

## Performance Optimization

Initial dashboard testing identified slow browser processing caused by repeated calculations, calendar expansion, and semantic model preparation.

### Classroom Utilization

The original model generated more than one million scheduled meeting occurrences, requiring reservation deduplication and overlap adjustments.

These calculations were moved into preprocessing and stored in two materialized datasets:

- `classroom_term_utilization.parquet` — Classroom-term availability, reserved hours, and utilization components.
- `classroom_hourly_utilization.parquet` — Hourly and daily reservation distributions.

Together, these files require approximately 134 KiB of compressed storage.

### Scheduling Patterns

A consolidated long-format dataset, `course_pattern_consistency.parquet`, contains 55,554 records covering five scheduling pattern types.

The dataset includes eligible denominators, avoiding repeated calculations and denominator joins during dashboard interactions.

### Section Capacity

A materialized section-location eligibility dataset stores resolved section-level facts with applicable location assignments.

The optimized structure preserves building, classroom, and location filters, capacity conflicts, and the zero-capacity toggle without double-counting sections.

### Browser Startup

- Replaced broad model imports with targeted imports.
- Consolidated redundant filter-option queries.
- Reduced repeated references to the original scheduling dataset.
- Removed unnecessary runtime dependencies and queries.

### Performance Results

| Dashboard | Earlier Load | Optimized Load | Reduction |
|---|---:|---:|---:|
| Home | 29.23 s | 11.50 s | 60.7% |
| Classroom Utilization | More than 59 s | 12.01 s | At least 79.6% |
| Scheduling Overview | 17.35 s | 14.62 s | 15.7% |
| Scheduling Patterns | 19.81 s | 15.92 s | 19.6% |

Classroom Utilization SQL execution decreased from 38.73 seconds to 0.50 seconds, a 98.7% reduction in native testing. The Home utilization trend query decreased from 6.28 seconds to 0.012 seconds.

Browser measurements were collected during different optimization stages in local testing. Actual loading times vary by device and browser.

### Analytical Validation

Optimized datasets were compared with the original semantic models for:

- Reservation and availability totals across all 30 terms.
- Hourly utilization and overlapping reservations.
- Historical consistency numerators, denominators, and rates.
- Capacity calculations across 63,560 distinct sections.
- Individual and combined filter selections.
- Cross-dashboard navigation and drill-through.

All original scheduling records were preserved.

## Running the Project

### Development Requirements

Git, Node.js, npm, and Malloyyo; Python, Pandas, PyArrow, OpenPyXL, and DuckDB for preprocessing.

## Data Limitations

- **Scheduled utilization:** Measures reservations, not actual occupancy, attendance, or enrollment.
- **Section capacity:** Represents assigned maximum enrollment, not actual enrollment or physical classroom capacity.
- **Historical classroom inventory:** Includes historical and potentially invalid room identifiers. The actual number of lecture-based classrooms from Fall 2025 onward is 90.
- **Availability:** Excludes rooms without qualifying scheduled activity and does not account for institutional holidays, breaks, or closures.
- **Term boundaries:** Derived from recorded course dates rather than an official academic calendar.
- **Data quality:** Missing values, conflicting records, and historical changes in room identifiers can affect results.
- **Scheduling consistency:** Does not explain instructor preferences, equipment requirements, or other operational constraints.
- **Campus map:** Uses the 2025–2026 map for the full historical period; some locations lack verified coordinates.
- **Historical analysis:** Does not provide real-time scheduling information or predictive forecasts.
- **Performance:** Browser responsiveness depends on device capabilities, internet connection, and selected filters.

## Future Enhancements

- **Automated updates:** Automate data preprocessing, validation, and deployment.
- **Enrollment and capacity analysis:** Incorporate actual enrollments and physical classroom seating capacities.
- **Academic calendar:** Account for official term dates, holidays, and closures.
- **Classroom inventory:** Include active instructional spaces, room configurations, and accessibility and technology features.
- **Faculty scheduling:** Analyze faculty scheduling patterns subject to institutional data governance.
- **Predictive analytics:** Explore course offering forecasts, anticipated classroom demand, and scheduling optimization.
- **Geographic analysis:** Add map layers for utilization, reserved hours, and capacity.
- **Performance:** Explore semantic model caching, deferred loading, and query-side pagination.
- **Institutional integration:** Evaluate opportunities to support the Registrar's Office, academic departments, and institutional planning.
