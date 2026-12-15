import React, { useEffect, useState } from "react";
import { Controls, filters, useGiven, useQuery } from "@malloyyo/dashboard";
import { DependentSelect, GivenMultiSelect, SearchableMultiSelect } from "./components/dependent-select.jsx";
import { DashboardNavigation } from "./components/dashboard-navigation.jsx";

const integer = new Intl.NumberFormat("en-US");
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 1 });
const number = (value, formatter = integer) => value == null ? "—" : formatter.format(value);
const historicalTerms = 30;
const pageSize = 25;
const chartPageSize = 5;

const styles = `
  html:has(.patterns), body:has(.patterns) { background: #041E42; }
  .patterns {
    --dash-accent: #041E42;
    --dash-controls-bg: #f1f5f9;
    --dash-fg: #041E42;
    --dash-muted: #41546d;
    --dash-control-bg: #fff;
    --dash-panel-bg: #fff;
    --dash-border: #cad4e0;
    color: #fff;
    max-width: 1280px;
    margin: auto;
    padding: clamp(12px, 3vw, 32px);
    font: 1rem/1.5 system-ui, sans-serif;
  }
  .patterns * { box-sizing: border-box; }
  .patterns header { border-bottom: 3px solid #C8102E; padding-bottom: 12px; margin-bottom: 14px; }
  .patterns header a { display: inline-block; color: white; font-weight: 650; margin-bottom: 8px; }
  .patterns h1 { font-size: clamp(1.55rem, 4vw, 2.7rem); line-height: 1.15; margin: 0; }
  .patterns h2 { font-size: 1.15rem; margin: 0 0 8px; }
  .patterns p { margin: 6px 0; }
  .patterns-controls { background: #f1f5f9; color: #041E42; border-radius: 10px; }
  .patterns-measure { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; padding: 0 12px 12px; font-size: .875rem; }
  .patterns-measure select, .patterns-search input { color: inherit; background: white; border: 1px solid #cad4e0; border-radius: 4px; padding: 4px 6px; font: inherit; }
  .patterns-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin: 12px 0; }
  .patterns-card { border: 1px solid #cad4e0; border-radius: 10px; background: white; color: #041E42; min-width: 0; padding: clamp(12px, 1.5vw, 16px); }
  .patterns-kpis { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin: 14px 0; }
  .patterns-kpi { width: min(164px, 100%); text-align: center; }
  .patterns-kpi dt { min-height: 2.6em; font-size: .875rem; font-weight: 650; }
  .patterns-kpi dd { margin: 0; font-size: clamp(1.125rem, 2.7vw, 1.65rem); font-variant-numeric: tabular-nums; }
  .patterns-note { font-size: .875rem; }
  .patterns-chart { display: grid; gap: 3px; }
  .patterns-chart button {
    display: grid;
    grid-template-columns: minmax(7em, 1.35fr) minmax(2.5em, 1fr) minmax(4em, auto);
    gap: 7px;
    align-items: center;
    width: 100%;
    color: inherit;
    background: #f1f5f9;
    border: 0;
    border-radius: 4px;
    font: inherit;
    font-size: .8125rem;
    text-align: left;
    cursor: pointer;
    padding: 4px 6px;
  }
  .patterns-chart button:is(:hover, [aria-pressed="true"]) { background: #e3eaf2; }
  .patterns-chart strong, .patterns-chart small { display: block; overflow-wrap: anywhere; }
  .patterns-chart small { font-size: .76rem; }
  .patterns-bar { min-height: .75em; display: block; background: #041E42; border-radius: 2px; }
  .patterns-metric { text-align: right; font-variant-numeric: tabular-nums; }
  .patterns-course-list { list-style: none; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(115px, 100%), 1fr)); gap: 6px; margin: 8px 0 0; padding: 0; }
  .patterns-course-list button { width: 100%; padding: 4px 6px; border: 1px solid #cad4e0; border-radius: 4px; background: #f1f5f9; color: inherit; font: inherit; font-size: .875rem; text-align: left; cursor: pointer; overflow-wrap: anywhere; }
  .patterns-course-list button:is(:hover, [aria-pressed="true"]) { background: #e3eaf2; }
  .patterns-frequency .patterns-chart button, .patterns-frequency-axis { display: grid; grid-template-columns: minmax(7em, 1.35fr) minmax(3em, 1fr) 4.75rem; gap: 7px; padding-inline: 6px; }
  .patterns-frequency-axis { margin-bottom: 4px; font-size: .8125rem; }
  .patterns-frequency-ticks { grid-column: 2; display: flex; justify-content: space-between; border-bottom: 1px solid #cad4e0; font-variant-numeric: tabular-nums; }
  .patterns-table { width: 100%; min-width: 725px; border-collapse: collapse; font-size: .875rem; }
  .patterns-table th, .patterns-table td { padding: 7px; border-bottom: 1px solid #dce4ed; text-align: left; }
  .patterns-table th button { color: inherit; border: 0; background: none; padding: 0; text-align: left; font: inherit; cursor: pointer; }
  .patterns-table .number { text-align: right; font-variant-numeric: tabular-nums; }
  .patterns-table .preferred { background: #edf3fa; }
  .patterns-scroll { overflow-x: auto; }
  .patterns-pages, .patterns-search { display: flex; align-items: center; flex-wrap: wrap; gap: 8px; margin: 8px 0; font-size: .875rem; }
  .patterns-pages button, .patterns-search button { font: inherit; }
  .patterns-block { margin: 12px 0; }
  .patterns :is(a, button, input, select):focus-visible { outline: 2px solid #C8102E; outline-offset: 2px; }
  @media (max-width: 800px) { .patterns-grid { grid-template-columns: minmax(0, 1fr); } }
`;

function Card({ title, children, block }) {
  return <section className={block ? "patterns-card patterns-block" : "patterns-card"}>
    <h2>{title}</h2>{children}
  </section>;
}

function Result({ result, children, empty = "No results for the selected filters." }) {
  if (result.loading) return <p role="status">Loading…</p>;
  if (result.error) return <p role="alert">The query could not be loaded.</p>;
  if (!result.rows.length) return <p>{empty}</p>;
  return <>
    {result.truncated && <p role="status">Showing the first {number(result.rows.length)} results.</p>}
    {children(result.rows)}
  </>;
}

function Pages({ page, setPage, hasNext, label }) {
  return <nav className="patterns-pages" aria-label={label}>
    <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
    <span aria-live="polite">Page {page + 1}</span>
    <button type="button" disabled={!hasNext} onClick={() => setPage(page + 1)}>Next</button>
  </nav>;
}

function useScopedPage(scope, bySection) {
  const key = JSON.stringify([scope, bySection]);
  const [cursor, setCursor] = useState({ key, page: 0 });
  return [cursor.key === key ? cursor.page : 0, page => setCursor({ key, page })];
}

function usePanelFilter(options) {
  const [values, setValues] = useState([]);
  useEffect(() => {
    if (!options) return;
    setValues(previous => previous.every(value => options.includes(value))
      ? previous : previous.filter(value => options.includes(value)));
  }, [options]);
  return { values, setValues, filter: values.length ? filters.oneOf(...values) : "" };
}

function PanelDropdown({ label, options, selection, resetPage }) {
  return <SearchableMultiSelect label={label} options={options ?? []}
    values={selection.values} loading={!options} onChange={values => {
      selection.setValues(values);
      resetPage?.(0);
    }} />;
}

// Native buttons use the same pointer and keyboard behavior as Scheduling
// Overview's bar charts. Both paths send the row's exact course identifier.
function Bars({ rows, describe, onPick, selected }) {
  return <div className="patterns-chart">{rows.map(row => {
    const { caption, width, metric, counts, tooltip } = describe(row);
    return <button key={JSON.stringify([row.course, caption])} type="button"
      title={tooltip} aria-label={tooltip} aria-pressed={row.course === selected}
      onClick={() => onPick(row.course)}>
      <span><strong>{row.course}</strong>{caption && <small>{caption}</small>}</span>
      <span className="patterns-bar" style={{ width: `${width}%` }} aria-hidden="true" />
      <span className="patterns-metric">{metric}{counts && <small>{counts}</small>}</span>
    </button>;
  })}</div>;
}

const chartDefinitions = [
  ["Classroom Consistency", "patterns_rooms_ranked", "rooms",
    row => `${row.classroom} · ${row.building ?? "Unknown building"}`],
  ["Building Consistency", "patterns_buildings_ranked", "buildings",
    row => row.building ?? "Unknown building"],
];

function PatternChart({ definition, scope, bySection, selected, onPick, options, roomOptions }) {
  const [title, rankedQuery, , caption] = definition;
  const [page, setPage] = useScopedPage(scope, bySection);
  const courses = usePanelFilter(options);
  const rooms = usePanelFilter(roomOptions);
  const result = useQuery({ query: rankedQuery, givens: { ...scope, PATTERNS_BY_SECTION: bySection,
    PATTERNS_EXACT_COURSE: Boolean(selected), VARIABLE_PAGE: page,
    PANEL_COURSES: courses.filter, PANEL_CLASSROOMS: rooms.filter } });
  const unit = bySection ? "sections" : "semesters";
  function describe(row) {
    const matching = bySection ? row.matching_sections : row.matching_terms;
    const eligible = bySection ? row.eligible_sections : row.eligible_terms;
    const metric = number(row.selected_rate, percent);
    return {
      caption: caption(row),
      width: 100 * (row.selected_rate ?? 0),
      metric, counts: `${number(matching)} / ${number(eligible)}`,
      tooltip: `${row.course} · ${caption(row)} · ${number(matching)} matching ${unit} of ${number(eligible)} eligible ${unit} · ${metric} consistency. Select course.`,
    };
  }
  return <Card title={title}>
    <div className="patterns-search">
      <PanelDropdown label="Course" options={options} selection={courses} resetPage={setPage} />
      {definition[2] === "rooms" && <PanelDropdown label="Classroom" options={roomOptions} selection={rooms} resetPage={setPage} />}
    </div>
    <p className="patterns-note">Matching / eligible {unit}</p>
    <Result result={result}>{rows => <>
      <Bars rows={rows.slice(0, chartPageSize)} describe={describe} onPick={onPick} selected={selected} />
    </>}</Result>
    {(page > 0 || result.rows.length > chartPageSize) && <Pages page={page} setPage={setPage}
      hasNext={!result.loading && !result.error && result.rows.length > chartPageSize} label={`${title} pages`} />}
  </Card>;
}

const variableDefinitions = [
  {
    key: "days", optionKey: "has_days", title: "Day-of-Week",
    caption: row => row.meeting_days,
  },
  {
    key: "times", optionKey: "has_times", title: "Time-Slot",
    caption: row => `${row.start_time}–${row.end_time}`,
  },
];

function VariablePatterns({ definition, scope, bySection, selected, onPick, options }) {
  const [page, setPage] = useScopedPage(scope, bySection);
  const courses = usePanelFilter(options);
  const givens = { ...scope, PATTERNS_BY_SECTION: bySection, PATTERNS_EXACT_COURSE: Boolean(selected) };
  const title = `Variable ${definition.title} Patterns`;
  const unit = bySection ? "sections" : "semesters";
  const variable = useQuery({
    query: `patterns_${definition.key}_variable`,
    givens: { ...givens, VARIABLE_PAGE: page, PANEL_COURSES: courses.filter },
  });

  return <Card title={title}>
    <div className="patterns-search"><PanelDropdown label="Course" options={options} selection={courses} resetPage={setPage} /></div>
    <p className="patterns-note">Ranked by consistency, five per page. Matching / eligible {unit}.</p>
    <Result result={variable} empty="No matching patterns have consistency below 100%.">
      {rows => <div className="patterns-frequency">
        <div className="patterns-frequency-axis" aria-label="Horizontal axis, 0% to 100% consistency">
          <span className="patterns-frequency-ticks" aria-hidden="true">{[0, 50, 100].map(tick => <span key={tick}>{tick}%</span>)}</span>
        </div>
        <Bars rows={rows.slice(0, chartPageSize)} selected={selected} onPick={onPick} describe={row => {
          const caption = definition.caption(row);
          const rounded = number(row.selected_rate, percent);
          const metric = rounded === "100%" ? "<100%" : rounded;
          return {
            caption, width: 100 * row.selected_rate, metric,
            counts: `${number(row.selected_matches)} / ${number(row.selected_eligible)}`,
            tooltip: `${row.course} · ${caption} · ${number(row.selected_matches)} matching ${unit} of ${number(row.selected_eligible)} eligible ${unit} · ${metric} consistency. Select course.`,
          };
        }} />
      </div>}
    </Result>
    {(page > 0 || variable.rows.length > chartPageSize) && <Pages page={page} setPage={setPage}
      hasNext={!variable.loading && !variable.error && variable.rows.length > chartPageSize} label={`${title} pages`} />}
  </Card>;
}

const combinedColumns = [
  ["course", "Course identifier"], ["subject", "Subject"], ["meeting_days", "Meeting days"],
  ["start_time", "Start time"], ["end_time", "End time"], ["matching_terms", "Matching semesters", integer],
  ["matching_sections", "Matching sections", integer], ["term_rate", "Semester-based consistency", percent],
  ["section_rate", "Section-based consistency", percent],
];
const historyColumns = [
  ["term", "Academic term"], ["course", "Course identifier"], ["course_section", "Course section"],
  ["building", "Building"], ["classroom", "Classroom"], ["meeting_days", "Meeting days"],
  ["start_time", "Start time"], ["end_time", "End time"], ["capacity", "Section capacity", integer],
];

function AssignmentsTable({ scope, bySection, history = false, options, roomOptions }) {
  const [page, setPage] = useScopedPage(scope, bySection);
  const [sort, setSort] = useState({ field: history ? "term" : "selected_rate", asc: false });
  const courses = usePanelFilter(options);
  const rooms = usePanelFilter(roomOptions);
  const columns = history ? historyColumns : combinedColumns;
  const title = history ? "Detailed Course Scheduling History" : "Combined Scheduling Patterns";
  const preferred = bySection ? "section_rate" : "term_rate";
  const result = useQuery({
    query: history ? "patterns_history" : "patterns_combined",
    givens: history
      ? { ...scope, HISTORY_PAGE: page, HISTORY_SORT: sort.field, HISTORY_ASC: sort.asc, PANEL_COURSES: courses.filter, PANEL_CLASSROOMS: rooms.filter }
      : { ...scope, PATTERNS_BY_SECTION: bySection, COMBINED_PAGE: page, COMBINED_SORT: sort.field, COMBINED_ASC: sort.asc, PANEL_COURSES: courses.filter },
  });
  const currentSort = sort.field === "selected_rate" ? preferred : sort.field;
  return <Card title={title} block>
    {history && <p className="patterns-note">Active scheduling assignments. A section can have multiple meeting rows, and repeated source records are retained.</p>}
    <div className="patterns-search">
      <PanelDropdown label="Course" options={options} selection={courses} resetPage={setPage} />
      {history && <PanelDropdown label="Classroom" options={roomOptions} selection={rooms} resetPage={setPage} />}
    </div>
    <Result result={result}>{rows => <div className="patterns-scroll">
      <table className="patterns-table" aria-label={title}>
        <thead><tr>{columns.map(([field, label, formatter]) =>
          <th scope="col" key={field}
            className={field === preferred && !history ? "preferred" : undefined}
            aria-sort={currentSort === field ? (sort.asc ? "ascending" : "descending") : undefined}>
            <button type="button" onClick={() => {
              setSort({ field, asc: currentSort === field ? !sort.asc : !formatter });
              setPage(0);
            }}>{label}{currentSort === field && <span aria-hidden="true">{sort.asc ? " ↑" : " ↓"}</span>}</button>
          </th>)}</tr></thead>
        <tbody>{rows.slice(0, pageSize).map(row => <tr key={row.position}>
          {columns.map(([field, , formatter]) => <td key={field}
            className={[formatter && "number", !history && field === preferred && "preferred"].filter(Boolean).join(" ")}>
            {formatter ? number(row[field], formatter) : row[field] ?? "—"}
          </td>)}
        </tr>)}</tbody>
      </table>
    </div>}</Result>
    {(page > 0 || result.rows.length > pageSize) && <Pages page={page} setPage={setPage}
      hasNext={!result.loading && !result.error && result.rows.length > pageSize} label={`${title} pages`} />}
  </Card>;
}

const kpiFields = [
  ["active_unique_courses", "Unique Courses", integer],
  ["active_sections", "Active Sections", integer],
  ["terms_offered", "Terms Offered", integer],
  ["average_sections_per_term", "Average Sections per Term", decimal],
];

export default function SchedulingPatterns({ dashboard, dashboards = [], givens }) {
  const { SUBJECT, COURSE, PATTERNS_BY_SECTION } = givens;
  const scope = { SUBJECT, COURSE };
  const scopeKey = JSON.stringify(scope);
  const bySection = PATTERNS_BY_SECTION === true;
  const mode = useGiven("PATTERNS_BY_SECTION");
  const course = useGiven("COURSE");
  const exactCourses = filters.values(COURSE ?? "");
  const selected = exactCourses?.length === 1 ? exactCourses[0] : undefined;
  const chooseCourse = value => course.set(filters.oneOf(value));
  const kpis = useQuery({ query: "patterns_kpis", givens: scope });
  const allTerms = useQuery({ query: "patterns_all_terms_courses", givens: scope });
  const offerings = useQuery({ query: "patterns_offering_options", givens: scope });
  const optionResult = useQuery({ query: "patterns_consistency_options", givens: {
    ...scope, PATTERNS_BY_SECTION: bySection, PATTERNS_EXACT_COURSE: Boolean(selected),
  } });
  const offeringOptions = !offerings.loading && !offerings.error ? offerings.rows[0] : undefined;
  const consistencyOptions = !optionResult.loading && !optionResult.error ? optionResult.rows[0] : undefined;
  const courseOptions = key => consistencyOptions && (consistencyOptions.courses ?? [])
    .filter(row => row[key]).map(row => row.course);
  const frequencyOptions = offeringOptions && (offeringOptions.courses ?? [])
    .filter(row => Number(row.terms_offered) < historicalTerms).map(row => row.course);
  const frequencySelection = usePanelFilter(frequencyOptions);
  const frequency = useQuery({ query: "patterns_offering_frequency",
    givens: { ...scope, PANEL_COURSES: frequencySelection.filter } });

  return <main className="patterns">
    <style>{styles}</style>
    <DashboardNavigation dashboards={dashboards} current="scheduling_patterns" />
    <header>
      <h1>{dashboard.title}</h1>
      <p>Historical Course Scheduling Consistency and Recurring Assignments</p>
    </header>
    <div className="patterns-controls">
      <Controls><GivenMultiSelect name="SUBJECT" /><DependentSelect name="COURSE" parent="SUBJECT" query="dependent_course_options" /></Controls>
      <label className="patterns-measure">Consistency measurement
        <select value={bySection ? "section" : "semester"} onChange={event => mode.set(event.target.value === "section")}>
          <option value="semester">Semester-Based Consistency</option>
          <option value="section">Section-Based Consistency</option>
        </select>
      </label>
    </div>
    <dl className="patterns-kpis" aria-label="Key scheduling patterns metrics" aria-live="polite">
      {kpiFields.map(([field, label, formatter]) => <div key={field} className="patterns-card patterns-kpi">
        <dt>{label}</dt>
        <dd>{kpis.loading ? "Loading…" : kpis.error ? "Unavailable" : number(kpis.rows[0]?.[field], formatter)}</dd>
      </div>)}
    </dl>
    <Card title="Courses Offered in All 30 Terms" block>
      <Result result={allTerms} empty="0 qualifying courses. No courses matching the selected filters were offered in all 30 terms.">
        {rows => <>
          <p className="patterns-note" aria-live="polite">{number(rows.length)} qualifying {rows.length === 1 ? "course" : "courses"}. Select a course to filter.</p>
          <ul className="patterns-course-list">{rows.map(row => <li key={row.course}>
            <button type="button" aria-pressed={row.course === selected} onClick={() => chooseCourse(row.course)}>
              {row.course}
            </button>
          </li>)}</ul>
        </>}
      </Result>
    </Card>
    <Card title="Course Offering Frequency" block>
      <div className="patterns-search"><PanelDropdown label="Course" options={frequencyOptions} selection={frequencySelection} /></div>
      <p className="patterns-note">Top 15 courses offered in fewer than 30 historical terms, including Summer. Select a bar to filter by course.</p>
      <Result result={frequency} empty="No courses matching the selected filters were offered in fewer than 30 terms.">
        {rows => <div className="patterns-frequency">
          <div className="patterns-frequency-axis" aria-label="Horizontal axis, 0 to 30 terms">
            <span className="patterns-frequency-ticks" aria-hidden="true">{[0, 10, 20, historicalTerms].map(tick => <span key={tick}>{tick}</span>)}</span>
          </div>
          <Bars rows={rows} selected={selected} onPick={chooseCourse} describe={row => ({
            caption: row.subject,
            width: 100 * row.terms_offered / historicalTerms,
            metric: `${number(row.terms_offered)} / ${historicalTerms}`,
            tooltip: `${row.course} · ${row.subject ?? "Unknown subject"} · ${number(row.terms_offered)} of ${historicalTerms} terms offered · ${number(row.active_sections)} active sections · ${number(row.terms_offered / historicalTerms, percent)} of historical terms offered. Select course.`,
          })} />
        </div>}
      </Result>
    </Card>
    <p className="patterns-note">{selected
      ? `Showing individual patterns for ${selected} across its eligible semesters and sections.`
      : "Consistency charts require at least five eligible semesters per course. Select a specific course to see its patterns without this threshold."}</p>
    <div className="patterns-grid">
      {chartDefinitions.map(definition => <PatternChart key={definition[0]}
        definition={definition} scope={scope} bySection={bySection} selected={selected} onPick={chooseCourse}
        options={courseOptions(definition[2])} roomOptions={consistencyOptions && (consistencyOptions.classrooms ?? []).map(row => row.classroom)} />)}
      {variableDefinitions.map(definition => <VariablePatterns key={definition.key}
        definition={definition} scope={scope} bySection={bySection} selected={selected} onPick={chooseCourse}
        options={courseOptions(definition.optionKey)} />)}
    </div>
    <AssignmentsTable scope={scope} bySection={bySection} options={courseOptions("combined")} />
    <AssignmentsTable key={`history-${scopeKey}`} scope={scope} history
      options={offeringOptions && (offeringOptions.courses ?? []).map(row => row.course)}
      roomOptions={offeringOptions && (offeringOptions.classrooms ?? []).map(row => row.classroom)} />
    <Card title="Methodology" block>
      <p className="patterns-note">
        The dashboard covers active scheduling records across all 30 observed academic terms, including Summer.
        Semester-based consistency is the share of a course’s eligible semesters in which a pattern occurred.
        Section-based consistency is the share of its eligible distinct sections with that pattern.
      </p>
      <p className="patterns-note">
        Classroom and building patterns use campus classroom assignments. Time patterns require valid meeting times,
        day patterns require valid meeting days, and combined patterns require both.
        A semester or section may match multiple patterns, so their percentages can overlap.
        Faculty identifiers are unavailable. These patterns describe course assignments.
      </p>
    </Card>
  </main>;
}
