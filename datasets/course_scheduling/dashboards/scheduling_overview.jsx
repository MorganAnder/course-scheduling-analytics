import React, { useEffect, useMemo, useRef, useState } from "react";
import { Controls, Given, Select, VegaChart, filters, useGiven, useQuery } from "@malloyyo/dashboard";
import { GivenMultiSelect, DependentSelect } from "./components/dependent-select.jsx";
import { DashboardLink, DashboardNavigation } from "./components/dashboard-navigation.jsx";

const navy = "#041E42";
const seasonColors = { Fall: navy, Spring: "#517493", Summer: "#C8102E" };
const buckets = ["Zero", "1–15", "16–30", "31–50", "51–100", "101+"];
const integer = new Intl.NumberFormat("en-US");
const decimal = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 });

const styles = `
  html:has(.scheduling-overview), body:has(.scheduling-overview) { background: #041E42; }
  .scheduling-overview {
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
  .scheduling-overview * { box-sizing: border-box; }
  .scheduling-overview header { border-bottom: 3px solid #C8102E; padding-bottom: 12px; margin-bottom: 14px; }
  .scheduling-overview header a { display: inline-block; color: white; font-weight: 650; margin-bottom: 8px; }
  .scheduling-overview h1 { font-size: clamp(1.55rem, 4vw, 2.7rem); line-height: 1.15; margin: 0; }
  .scheduling-overview h2 { font-size: 1.15rem; margin: 0 0 8px; }
  .scheduling-overview p { margin: 6px 0; }
  .so-controls { background: #f1f5f9; color: #041E42; border-radius: 10px; }
  .so-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
  .so-wide { grid-column: 1 / -1; }
  .so-card { border: 1px solid #cad4e0; border-radius: 10px; background: white; color: #041E42; min-width: 0; padding: clamp(12px, 1.5vw, 16px); }
  .so-kpis { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin: 14px 0 0; }
  .so-kpi { width: min(164px, 100%); text-align: center; }
  .so-kpi dt { min-height: 2.6em; font-size: .875rem; font-weight: 650; }
  .so-kpi dd { margin: 0; font-size: clamp(1.125rem, 2.7vw, 1.65rem); font-variant-numeric: tabular-nums; }
  .so-note { font-size: .875rem; }
  .so-capacity-note { text-align: center; }
  .so-legend { display: flex; flex-wrap: wrap; gap: 14px; margin: 8px 0; font-size: .875rem; }
  .so-swatch { display: inline-block; width: .72em; height: .72em; margin-right: .35em; }
  .so-scroll { overflow-x: auto; }
  .so-bar-chart { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 8px; }
  .so-bar-axis { display: flex; flex-direction: column; justify-content: space-between; height: 164px; text-align: right; font-size: .75rem; }
  .so-columns { display: grid; grid-auto-columns: minmax(26px, 1fr); grid-auto-flow: column; gap: 4px; margin: 0; }
  .so-column { display: grid; grid-template-rows: 164px auto; gap: 5px; width: 100%; padding: 0; border: 0; background: transparent; color: inherit; font: inherit; cursor: pointer; }
  .so-track { display: flex; align-items: end; border-bottom: 1px solid #cad4e0; margin: 0; }
  .so-column-fill { width: 100%; border-radius: 3px 3px 0 0; }
  .so-term-label { writing-mode: vertical-rl; transform: rotate(180deg); justify-self: center; font-size: .75rem; }
  .so-bucket-label { font-size: .8rem; }
  .so-rank { display: grid; gap: 3px; }
  .so-rank button { display: grid; grid-template-columns: minmax(8em, 1.3fr) minmax(3em, 1fr) 4.25em; gap: 6px; align-items: center; text-align: left; border: 0; border-radius: 3px; background: #f1f5f9; color: inherit; font: inherit; font-size: .83rem; cursor: pointer; padding: 3px 6px; }
  .so-rank button span:last-child { text-align: right; }
  .so-rank-fill { height: .7em; display: block; background: #041E42; border-radius: 2px; }
  .scheduling-overview button:focus-visible, .scheduling-overview a:focus-visible { outline: 2px solid #C8102E; outline-offset: 2px; }
  .so-column:hover, .so-rank button:hover, .so-column[aria-pressed=true], .so-rank button[aria-pressed=true] { background: #e3eaf2; }
  .so-table-tools, .so-pages { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin: 8px 0; }
  .so-table-tools input { margin-left: 5px; }
  .so-table-tools input, .so-pages button { font: inherit; font-size: .875rem; }
  .so-table { border-collapse: collapse; width: 100%; min-width: 735px; font-size: .875rem; }
  .so-table th, .so-table td { padding: 7px; border-bottom: 1px solid #dce4ed; text-align: left; }
  .so-table td:nth-child(n+3) { text-align: right; font-variant-numeric: tabular-nums; }
  .so-table th button, .so-subject-link { background: none; border: 0; color: inherit; font: inherit; padding: 0; text-align: left; cursor: pointer; }
  .so-subject-link { text-decoration: underline; }
  .drill-chart [role="button"] { cursor: pointer; }
  .drill-chart [role="button"]:is(:hover, :focus-visible) { stroke: #C8102E; stroke-width: 2px; }
  @media (max-width: 800px) { .so-grid { grid-template-columns: minmax(0, 1fr); } }
`;

const number = (value, formatter = integer) => value == null ? "—" : formatter.format(value);
const exact = (given, value) => given.set(filters.oneOf(value));
const semesterDescription = row => `Filter by semester ${row.drill_semester}`;
const tooltip = (field, title, format) => ({ field, title, format, type: "quantitative" });
const termTip = { field: "drill_semester", title: "Academic term", type: "nominal" };
const averageTip = tooltip("average_section_capacity", "Average capacity", ",.1f");
const rateTip = tooltip("cancellation_rate", "Cancellation rate", ".2%");

function trend(value, title, tips, axisFormat) {
  return {
    height: 205,
    autosize: { type: "fit-x", contains: "padding", resize: true },
    layer: [
      { mark: { type: "line", color: navy, invalid: "break-paths-show-domains" } },
      {
        mark: { type: "point", filled: true, color: navy, opacity: 1, size: 38, cursor: "pointer" },
        encoding: { description: { field: "drill_description" } },
      },
    ],
    encoding: {
      x: {
        field: "drill_semester", type: "ordinal", title: "Academic term",
        sort: { field: "term_code", order: "ascending" },
        axis: { labelAngle: -45, labelOverlap: "greedy" },
      },
      y: { field: value, type: "quantitative", title, axis: { format: axisFormat } },
      tooltip: [termTip, ...tips],
    },
    config: { axis: { labelColor: navy, titleColor: navy, gridColor: "#e3eaf2" }, view: { stroke: null } },
  };
}
const capacityTrend = trend("average_section_capacity", "Scheduled seats per section", [
  averageTip, tooltip("minimum_section_capacity", "Minimum capacity", ",d"),
  tooltip("maximum_section_capacity", "Maximum capacity", ",d"),
  tooltip("eligible_sections", "Eligible sections", ",d"),
]);
const cancellationTrend = trend("cancellation_rate", "Cancellation rate", [
  tooltip("cancelled_sections", "Cancelled sections", ",d"), tooltip("total_sections", "Total sections", ",d"), rateTip,
], ".0%");

// VegaChart renders SVG and does not expose a selection callback. Match each
// mark's Vega-Lite description to its row and handle pointer and keyboard input.
function DrillChart({ spec, rows, describe, onPick }) {
  const container = useRef(null);
  const data = useMemo(() => rows.map(row => ({ ...row, drill_description: describe(row) })), [rows, describe]);
  const byDescription = useMemo(() => new Map(data.map(row => [row.drill_description, row])), [data]);

  useEffect(() => {
    const chart = container.current;
    const enableMarks = () => {
      chart.querySelectorAll("svg [aria-label]").forEach(mark => {
        if (!byDescription.has(mark.getAttribute("aria-label"))) return;
        if (mark.getAttribute("role") !== "button") mark.setAttribute("role", "button");
        mark.setAttribute("tabindex", "0");
        mark.removeAttribute("aria-roledescription");
      });
    };
    const observer = new MutationObserver(enableMarks);
    observer.observe(chart, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-label", "role"] });
    enableMarks();
    return () => observer.disconnect();
  }, [byDescription]);

  function activate(event) {
    if (event.type === "keydown" && event.key !== "Enter" && event.key !== " ") return;
    const mark = event.target.closest("svg [aria-label]");
    const row = byDescription.get(mark?.getAttribute("aria-label"));
    if (!row) return;
    event.preventDefault();
    onPick(row);
  }

  return <div ref={container} className="drill-chart" onClick={activate} onKeyDown={activate}>
    <VegaChart spec={spec} data={data} />
  </div>;
}

function Result({ result, children }) {
  if (result.loading) return <p role="status">Loading…</p>;
  if (result.error) return <p role="alert">The query could not be loaded.</p>;
  if (!result.rows.length) return <p>No results for the selected filters.</p>;
  return <>
    {result.truncated && <p role="status">Showing only the first {number(result.rows.length)} results.</p>}
    {children(result.rows)}
  </>;
}

function Card({ title, wide, children }) {
  return <section className={wide ? "so-card so-wide" : "so-card"}><h2>{title}</h2>{children}</section>;
}

function Columns({ rows, category, metric, color, describe, onPick, bucket, selected }) {
  const largest = Math.max(1, ...rows.map(row => row[metric]));
  const step = 10 ** Math.max(0, Math.floor(Math.log10(largest)) - 1);
  const max = Math.ceil(largest / step) * step;
  return <div className="so-bar-chart">
    <div className="so-bar-axis" aria-hidden="true"><span>{number(max)}</span><span>0</span></div>
    <div className="so-scroll">
    <div className="so-columns" style={bucket ? undefined : { minWidth: rows.length * 30 }}>
      {rows.map(row => {
        const label = row[category];
        const description = describe(row);
        return <button key={label} type="button" className="so-column" onClick={() => onPick(row)}
          title={description} aria-label={description} aria-pressed={selected === label}>
          <span className="so-track" aria-hidden="true"><span className="so-column-fill"
            style={{ height: `${100 * row[metric] / max}%`, background: color(row) }} /></span>
          <span className={bucket ? "so-bucket-label" : "so-term-label"}>{label}</span>
        </button>;
      })}
    </div>
    </div>
  </div>;
}

const columns = [
  ["drill_subject", "Subject"],
  ["course_id", "Course identifier"],
  ["active_sections", "Active sections", integer],
  ["terms_offered", "Distinct terms offered", integer],
  ["average_section_capacity", "Average capacity", decimal],
  ["minimum_section_capacity", "Minimum capacity", integer],
  ["maximum_section_capacity", "Maximum capacity", integer],
  ["cancellation_rate", "Cancellation rate", percent],
];

function CourseTable({ rows, onSubject, dashboards }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ field: "active_sections", desc: true });
  const [requestedPage, setPage] = useState(0);
  const needle = search.trim().toLowerCase();
  const matching = rows.filter(row => [row.drill_subject, row.course_id].some(value => value?.toLowerCase().includes(needle)));
  matching.sort((a, b) => {
    const left = a[sort.field];
    const right = b[sort.field];
    if (left == null) return right == null ? 0 : 1;
    if (right == null) return -1;
    const comparison = typeof left === "number" ? left - right : left.localeCompare(right);
    return sort.desc ? -comparison : comparison;
  });
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(matching.length / pageSize));
  const page = Math.min(requestedPage, pageCount - 1);

  return <>
    <div className="so-table-tools">
      <label>Search courses <input type="search" value={search} onChange={event => { setSearch(event.target.value); setPage(0); }} /></label>
      <span aria-live="polite">{number(matching.length)} courses</span>
    </div>
    <div className="so-scroll">
      <table className="so-table" aria-label="Detailed Course Breakdown">
        <thead><tr>{columns.map(([field, label, format]) =>
          <th key={field} scope="col" aria-sort={sort.field === field ? (sort.desc ? "descending" : "ascending") : undefined}>
            <button type="button" onClick={() => {
              setSort({ field, desc: sort.field === field ? !sort.desc : Boolean(format) });
              setPage(0);
            }}>{label}{sort.field === field && <span aria-hidden="true">{sort.desc ? " ↓" : " ↑"}</span>}</button>
          </th>)}</tr></thead>
        <tbody>{matching.slice(page * pageSize, (page + 1) * pageSize).map(row =>
          <tr key={JSON.stringify([row.drill_subject, row.course_id])}>
            {columns.map(([field, , format]) => <td key={field}>{
              field === "drill_subject" && row[field]
                ? <button type="button" className="so-subject-link" onClick={() => onSubject(row[field])}>{row[field]}</button>
                : field === "course_id" && row.course_id
                  ? <DashboardLink dashboards={dashboards} to="scheduling_patterns" className="scheduling-link"
                      givens={{ COURSE: filters.oneOf(row.course_id) }}
                      title="View scheduling patterns">{row.course_id}</DashboardLink>
                  : format ? number(row[field], format) : row[field] ?? "—"
            }</td>)}
          </tr>)}</tbody>
      </table>
    </div>
    {matching.length === 0 && <p>No courses match the search.</p>}
    {pageCount > 1 && <nav className="so-pages" aria-label="Course table pages">
      <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
      <span aria-live="polite">Page {page + 1} of {pageCount}</span>
      <button type="button" disabled={page === pageCount - 1} onClick={() => setPage(page + 1)}>Next</button>
    </nav>}
  </>;
}

const kpiFields = [
  ["active_sections", "Active Sections", integer],
  ["unique_courses", "Unique Courses", integer],
  ["average_section_capacity", "Average Section Capacity", decimal],
  ["maximum_section_capacity", "Maximum Section Capacity", integer],
  ["cancellation_rate", "Cancellation Rate", percent],
];

export default function SchedulingOverview({ dashboard, dashboards = [], givens }) {
  const year = useGiven("CALENDAR_YEAR");
  const season = useGiven("ACADEMIC_SEASON");
  const subject = useGiven("SUBJECT");
  const bucket = useGiven("CAPACITY_BUCKET");
  const { INCLUDE_ZERO_CAPACITY, CAPACITY_BUCKET, ...scope } = givens;
  const capacityScope = { ...scope, INCLUDE_ZERO_CAPACITY };
  const kpis = useQuery({ query: "overview_kpis", givens: capacityScope });
  const offerings = useQuery({ query: "overview_offerings", givens: scope });
  const capacity = useQuery({ query: "overview_capacity_trend", givens: capacityScope });
  const distribution = useQuery({ query: "overview_capacity_distribution", givens: capacityScope });
  const subjects = useQuery({ query: "overview_subjects", givens: scope });
  const cancellations = useQuery({ query: "overview_cancellations", givens: scope });
  const courses = useQuery({ query: "overview_courses", givens: { ...capacityScope, CAPACITY_BUCKET } });
  const chooseSubject = value => exact(subject, value);
  const chosenSubjects = filters.values(subject.value ?? "") ?? [];
  const selectedYears = filters.values(year.value ?? "");
  const selectedSeasons = filters.values(season.value ?? "");
  const selectedTerm = selectedYears?.length === 1 && selectedSeasons?.length === 1
    ? `${selectedSeasons[0]} ${selectedYears[0]}` : undefined;
  const chooseSemester = row => {
    exact(year, String(row.calendar_year));
    exact(season, row.academic_season);
  };

  return <main className="scheduling-overview">
    <style>{styles}</style>
    <DashboardNavigation dashboards={dashboards} current="scheduling_overview" />
    <header>
      <h1>{dashboard.title}</h1>
      <p>Historical Course Offerings and Section Capacity</p>
    </header>
    <div className="so-controls"><Controls>
      <Given name="CALENDAR_YEAR" /><Given name="ACADEMIC_SEASON" />
      <GivenMultiSelect name="SUBJECT" /><DependentSelect name="COURSE" parent="SUBJECT" query="dependent_course_options" /><GivenMultiSelect name="BUILDING" /><DependentSelect name="CLASSROOM" parent="BUILDING" query="dependent_classroom_options" />
      <Given name="LOCATION_CATEGORY" /><Given name="INCLUDE_ZERO_CAPACITY" />
    </Controls></div>
    <dl className="so-kpis" aria-label="Key scheduling metrics" aria-live="polite">
      {kpiFields.map(([field, label, format]) => <div key={field} className="so-card so-kpi">
        <dt>{label}</dt><dd>{kpis.loading ? "Loading…" : kpis.error ? "Unavailable" : number(kpis.rows[0]?.[field], format)}</dd>
      </div>)}
    </dl>
    <p className="so-note so-capacity-note">Capacity is scheduled seats per active section. Actual enrollment and physical classroom capacity are separate measures.</p>
    <div className="so-grid">
      <Card title="Course Offerings Over Time" wide>
        <p className="so-note">Distinct active sections by term. Select a bar to filter by semester.</p>
        <div className="so-legend" aria-label="Season legend">{Object.entries(seasonColors).map(([season, color]) =>
          <span key={season}><span className="so-swatch" style={{ background: color }} />{season}</span>)}</div>
        <Result result={offerings}>{rows => <Columns rows={rows} category="drill_semester" metric="active_sections"
          color={row => seasonColors[row.academic_season] ?? navy}
          describe={row => `${row.drill_semester}: ${number(row.active_sections)} active sections, ${number(row.unique_courses)} unique courses`}
          selected={selectedTerm} onPick={chooseSemester} />}</Result>
      </Card>
      <Card title="Average Section Capacity Over Time">
        <Result result={capacity}>{rows => <DrillChart spec={capacityTrend} rows={rows} describe={semesterDescription} onPick={chooseSemester} />}</Result>
      </Card>
      <Card title="Section Capacity Distribution">
        <p className="so-note">Select a capacity category to filter the course table only.</p>
        <Result result={distribution}>{rows => <Columns bucket
          rows={buckets.flatMap(label => rows.filter(row => row.capacity_bucket === label))}
          category="capacity_bucket" metric="eligible_sections" color={() => navy}
          describe={row => `${row.capacity_bucket}: ${number(row.eligible_sections)} active sections`}
          selected={filters.values(bucket.value ?? "")?.[0]} onPick={row => exact(bucket, row.capacity_bucket)} />}</Result>
      </Card>
      <Card title="Course Offerings by Subject">
        <p className="so-note">Top 15 by distinct active sections. Select a bar or use the Subject filter.</p>
        <Result result={subjects}>{rows => <div className="so-rank">{rows.map(row =>
          <button type="button" key={row.drill_subject} aria-pressed={chosenSubjects.includes(row.drill_subject)} onClick={() => chooseSubject(row.drill_subject)}>
            <span>{row.drill_subject}</span><span className="so-rank-fill" aria-hidden="true"
              style={{ width: `${100 * row.active_sections / rows[0].active_sections}%` }} />
            <span>{number(row.active_sections)}</span>
          </button>)}</div>}</Result>
      </Card>
      <Card title="Cancellation Rate Over Time">
        <p className="so-note">Cancelled sections as a share of all matching sections, including inactive sections.</p>
        <Result result={cancellations}>{rows => <DrillChart spec={cancellationTrend} rows={rows} describe={semesterDescription} onPick={chooseSemester} />}</Result>
      </Card>
      <Card title="Detailed Course Breakdown" wide>
        <p className="so-note">A capacity category shows courses with a section in that range. Course statistics cover all sections matching the main filters.</p>
        <div className="so-table-tools">
          <Select given="CAPACITY_BUCKET" label="Capacity category · course table only" options={["", ...buckets].map(value =>
            ({ value: value ? filters.oneOf(value) : "", text: value || "All" }))} />
        </div>
        <Result result={courses}>{rows => <CourseTable rows={rows} onSubject={chooseSubject} dashboards={dashboards} />}</Result>
      </Card>
    </div>
  </main>;
}
