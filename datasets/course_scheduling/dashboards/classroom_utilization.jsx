import React, { useEffect, useMemo, useRef, useState } from "react";
import { Controls, Given, Select, VegaChart, filters, useGiven, useQuery } from "@malloyyo/dashboard";
import { DashboardLink, DashboardNavigation } from "./components/dashboard-navigation.jsx";

const navy = "#041E42";
const seasons = { Fall: navy, Spring: "#517493", Summer: "#C8102E" };
const hours = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat("en-US", { style: "percent", maximumFractionDigits: 2 });
const format = (value, formatter = hours) => value == null ? "—" : formatter.format(value);

const styles = `
  html:has(.classroom-use), body:has(.classroom-use) { background: #041E42; }
  .classroom-use {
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
  .classroom-use * { box-sizing: border-box; }
  .classroom-use header { border-bottom: 3px solid #C8102E; padding-bottom: 12px; margin-bottom: 14px; }
  .classroom-use header a { display: inline-block; color: white; font-weight: 650; margin-bottom: 8px; }
  .classroom-use h1 { font-size: clamp(1.55rem, 4vw, 2.7rem); line-height: 1.15; margin: 0; }
  .classroom-use h2 { font-size: 1.15rem; margin: 0 0 8px; }
  .classroom-use p { margin: 6px 0; }
  .cu-controls { background: #f1f5f9; color: #041E42; border-radius: 10px; }
  .cu-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 14px; }
  .cu-wide { grid-column: 1 / -1; }
  .cu-card { border: 1px solid #cad4e0; border-radius: 10px; background: white; color: #041E42; min-width: 0; padding: clamp(12px, 1.5vw, 16px); }
  .cu-kpis { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin: 14px 0 0; }
  .cu-kpi { width: min(164px, 100%); text-align: center; }
  .cu-kpi dt { min-height: 2.6em; font-size: .875rem; font-weight: 650; }
  .cu-kpi dd { margin: 0; font-size: clamp(1.125rem, 2.7vw, 1.65rem); font-variant-numeric: tabular-nums; }
  .cu-note, .cu-kpi small { font-size: .875rem; }
  .cu-footnote { text-align: center; }
  .cu-scroll { overflow-x: auto; }
  .cu-chart { min-width: 315px; }
  .cu-table { width: 100%; min-width: 970px; border-collapse: collapse; font-size: .875rem; }
  .cu-table th, .cu-table td { padding: 7px; border-bottom: 1px solid #dce4ed; text-align: left; }
  .cu-table td:nth-child(n+3) { text-align: right; font-variant-numeric: tabular-nums; }
  .cu-table th button { background: none; border: 0; color: inherit; font: inherit; padding: 0; text-align: left; cursor: pointer; }
  .cu-table td.cu-action-cell { text-align: left; }
  .cu-location-actions { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: .875rem; }
  .cu-action-cell .cu-location-actions { min-width: 145px; }
  .cu-building-actions summary { cursor: pointer; font-weight: 650; font-size: .875rem; }
  .cu-building-actions ul { display: grid; gap: 6px; padding: 0; margin: 6px 0; list-style: none; }
  .cu-building-actions li { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 4px 12px; font-size: .875rem; }
  .cu-table-tools, .cu-pages { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 14px; margin: 8px 0; }
  .cu-table-tools input { margin-left: 5px; font: inherit; }
  .classroom-use :is(a, button, input):focus-visible { outline: 2px solid #C8102E; outline-offset: 2px; }
  .drill-chart [role="button"] { cursor: pointer; }
  .drill-chart [role="button"]:is(:hover, :focus-visible) { stroke: #C8102E; stroke-width: 2px; }
  @media (max-width: 800px) { .cu-grid { grid-template-columns: minmax(0, 1fr); } }
`;

const baseChart = {
  width: "container",
  autosize: { type: "fit-x", contains: "padding", resize: true },
  config: { axis: { labelColor: navy, titleColor: navy, gridColor: "#e3eaf2" }, view: { stroke: null } },
};
const label = (field, title) => ({ field, title, type: "nominal" });
const value = (field, title, format = ",.1f") => ({ field, title, format, type: "quantitative" });
const standardRate = value("standard_utilization_rate", "Standard utilization", ".2%");
const standardReserved = value("total_reserved_standard_hours", "Standard reserved hours");
const standardAvailable = value("total_available_standard_hours", "Standard available hours");
const standardUnscheduled = value("unscheduled_standard_hours", "Standard unscheduled hours");
const drillDescription = { field: "drill_description", type: "nominal" };
const termDescription = row => `Filter by semester ${row.academic_term}`;
const roomDescription = row => `Filter by classroom ${row.room_label}`;
const buildingDescription = row => row.building ? `Filter by building ${row.building}` : "Building name unavailable";
const setExact = (given, input) => given.set(filters.oneOf(input));
const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const timeLabels = Array.from({ length: 24 }, (_, hour) => `${String(hour).padStart(2, "0")}:00`);

function heatmapRows(rows) {
  const byHour = new Map(rows.map(row => [row.weekday * 24 + row.hour_index, row.reserved_hours]));
  return days.flatMap((day, index) => timeLabels.map((hour, i) => ({
    day, hour, reserved_hours: byHour.get((index + 1) * 24 + i) ?? 0,
  })));
}

const heatmapSpec = {
  ...baseChart, height: 460,
  mark: { type: "rect", stroke: "white", strokeWidth: 1 },
  encoding: {
    x: { field: "day", type: "ordinal", sort: days, title: "Day of week", axis: { labelAngle: -35 } },
    y: { field: "hour", type: "ordinal", sort: timeLabels, title: "Hour of day" },
    color: {
      field: "reserved_hours", type: "quantitative", title: "Reserved hours",
      scale: { domainMin: 0, range: ["#edf3fa", navy] },
      legend: { orient: "bottom" },
    },
    tooltip: [label("day", "Day"), label("hour", "Hour starting"), value("reserved_hours", "Reserved hours")],
  },
};
const historySpec = {
  ...baseChart, height: 300,
  layer: [
    { mark: "line" },
    {
      mark: { type: "point", filled: true, opacity: 1, size: 42, cursor: "pointer" },
      encoding: { description: drillDescription },
    },
  ],
  encoding: {
    x: {
      field: "academic_term", type: "ordinal", title: "Academic term",
      sort: { field: "term_code", order: "ascending" },
      axis: { labelAngle: -45, labelOverlap: "greedy" },
    },
    y: { ...standardRate, axis: { format: ".0%" }, scale: { zero: true } },
    order: { field: "term_code", type: "quantitative" },
    color: {
      field: "academic_season", type: "nominal", title: "Season",
      scale: { domain: Object.keys(seasons), range: Object.values(seasons) },
      legend: { orient: "top" },
    },
    tooltip: [label("academic_term", "Semester"), standardReserved, standardAvailable, standardRate],
  },
};

function rankingSpec(rows) {
  return {
    ...baseChart, height: 255,
    encoding: {
      y: {
        field: "room_label", type: "nominal", title: null,
        sort: rows.map(row => row.room_label),
        axis: { labelLimit: 160 },
      },
      x: {
        ...standardRate, axis: { format: ".0%" },
        scale: { domain: [0, Math.max(1, ...rows.map(row => row.standard_utilization_rate * 1.12))] },
      },
      description: drillDescription,
      tooltip: [label("classroom", "Classroom"), label("building", "Building"), standardRate, standardReserved, standardAvailable],
    },
    layer: [
      { mark: { type: "bar", color: navy, cornerRadiusEnd: 2, cursor: "pointer" } },
      {
        mark: { type: "text", align: "left", dx: 4, color: navy, cursor: "pointer" },
        encoding: { text: { field: "standard_utilization_rate", type: "quantitative", format: ".1%" } },
      },
    ],
  };
}

function Ranking({ rows, onPick }) {
  const data = rows.map(row => ({
    ...row, room_label: `${row.classroom} · ${row.building ?? "Unknown building"}`,
  }));
  return <Chart spec={rankingSpec(data)} data={data} describe={roomDescription} onPick={onPick} />;
}

function buildingsSpec(count) {
  return {
    ...baseChart, height: Math.max(105, count * 25),
    transform: [{ fold: ["total_reserved_standard_hours", "unscheduled_standard_hours"], as: ["hour_type", "standard_hours"] }],
    mark: { type: "bar", cursor: "pointer" },
    encoding: {
      y: {
        field: "building", type: "nominal", title: null,
        sort: { field: "total_available_standard_hours", op: "max", order: "descending" },
        axis: { labelLimit: 180 },
      },
      x: { field: "standard_hours", type: "quantitative", stack: "zero", title: "Standard hours" },
      color: {
        field: "hour_type", type: "nominal", title: null,
        scale: { domain: ["total_reserved_standard_hours", "unscheduled_standard_hours"], range: [navy, "#cadbeb"] },
        legend: { orient: "top", labelExpr: "datum.value === 'total_reserved_standard_hours' ? 'Reserved' : 'Unscheduled'" },
      },
      description: drillDescription,
      tooltip: [label("building", "Building"), standardReserved, standardUnscheduled, standardAvailable, standardRate],
    },
  };
}

function Card({ title, wide, children }) {
  return <section className={wide ? "cu-card cu-wide" : "cu-card"}><h2>{title}</h2>{children}</section>;
}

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
        if (!mark.getAttribute("aria-label")?.startsWith("Filter by ") || !byDescription.has(mark.getAttribute("aria-label"))) return;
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
    const description = mark?.getAttribute("aria-label");
    const row = description?.startsWith("Filter by ") && byDescription.get(description);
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
  if (!result.rows.length) return <p>No classrooms match the selected filters.</p>;
  return <>
    {result.truncated && <p role="status">Showing only the first {result.rows.length} results.</p>}
    {children(result.rows)}
  </>;
}

function Chart({ spec, data, describe, onPick }) {
  return <div className="cu-scroll"><div className="cu-chart">
    {onPick ? <DrillChart spec={spec} rows={data} describe={describe} onPick={onPick} /> : <VegaChart spec={spec} data={data} />}
  </div></div>;
}

const roomColumns = [
  ["building", "Building"],
  ["classroom", "Classroom identifier"],
  ["total_reserved_standard_hours", "Standard reserved hours", hours],
  ["total_available_standard_hours", "Standard available hours", hours],
  ["unscheduled_standard_hours", "Standard unscheduled hours", hours],
  ["standard_utilization_rate", "Standard utilization", percent],
  ["total_reserved_full_hours", "Full reserved hours", hours],
  ["total_available_full_hours", "Full available hours", hours],
  ["full_utilization_rate", "24/7 utilization", percent],
  ["outside_standard_utilization_rate", "Outside standard utilization", percent],
];

function LocationActions({ dashboards, building, classroom, academicTerm }) {
  // Academic term labels use the calendar year, which can differ from the term code's year.
  const period = /^(Fall|Spring|Summer) (\d{4})$/.exec(academicTerm ?? "");
  const location = building ? { BUILDING: filters.oneOf(building) } : {};
  const courses = period && {
    ...location,
    ...(classroom ? { CLASSROOM: filters.oneOf(classroom) } : {}),
    CALENDAR_YEAR: filters.oneOf(period[2]),
    ACADEMIC_SEASON: filters.oneOf(period[1]),
  };
  return <span className="cu-location-actions">
    <DashboardLink dashboards={dashboards} to="scheduling_overview" className="scheduling-link"
      disabled={!period || !building} givens={courses}
      label={`View Scheduled Courses for ${classroom ?? building}`}>View Scheduled Courses</DashboardLink>
    <DashboardLink dashboards={dashboards} to="campus_map" className="scheduling-link"
      disabled={!academicTerm || !building} givens={academicTerm && { ...location, ACADEMIC_TERM: filters.oneOf(academicTerm) }}
      title="Interactive Campus Map">View on Campus Map</DashboardLink>
  </span>;
}

function RoomTable({ rows, dashboards, academicTerm }) {
  const [search, setSearch] = useState("");
  const [sort, setSort] = useState({ field: "building", descending: false });
  const [requestedPage, setPage] = useState(0);
  const needle = search.trim().toLowerCase();
  const matching = rows.filter(row => !needle || [row.building, row.classroom].some(item => item?.toLowerCase().includes(needle)));
  matching.sort((a, b) => {
    const left = a[sort.field];
    const right = b[sort.field];
    if (left == null) return right == null ? 0 : 1;
    if (right == null) return -1;
    const comparison = typeof left === "number" ? left - right : left.localeCompare(right);
    return sort.descending ? -comparison : comparison;
  });
  const pageSize = 25;
  const pageCount = Math.max(1, Math.ceil(matching.length / pageSize));
  const page = Math.min(requestedPage, pageCount - 1);
  return <>
    <div className="cu-table-tools">
      <label>Search building or classroom <input type="search" value={search}
        onChange={event => { setSearch(event.target.value); setPage(0); }} /></label>
      <span aria-live="polite">{matching.length} classrooms</span>
    </div>
    <div className="cu-scroll">
      <table className="cu-table" aria-label="Detailed Classroom Breakdown">
        <thead><tr>{roomColumns.map(([field, title, formatter]) =>
          <th key={field} scope="col" aria-sort={sort.field === field ? (sort.descending ? "descending" : "ascending") : undefined}>
            <button type="button" onClick={() => {
              setSort({ field, descending: sort.field === field ? !sort.descending : Boolean(formatter) });
              setPage(0);
            }}>{title}{sort.field === field && <span aria-hidden="true">{sort.descending ? " ↓" : " ↑"}</span>}</button>
          </th>)}<th scope="col">Actions</th></tr></thead>
        <tbody>{matching.slice(page * pageSize, (page + 1) * pageSize).map(row =>
          <tr key={JSON.stringify([row.building, row.classroom])}>
            {roomColumns.map(([field, , formatter]) =>
              <td key={field}>{formatter ? format(row[field], formatter) : row[field] ?? "—"}</td>)}
            <td className="cu-action-cell"><LocationActions dashboards={dashboards} building={row.building}
              classroom={row.classroom} academicTerm={academicTerm} /></td>
          </tr>)}</tbody>
      </table>
    </div>
    {!matching.length && <p>No classrooms match the search.</p>}
    {pageCount > 1 && <nav className="cu-pages" aria-label="Classroom table pages">
      <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
      <span>Page {page + 1} of {pageCount}</span>
      <button type="button" disabled={page === pageCount - 1} onClick={() => setPage(page + 1)}>Next</button>
    </nav>}
  </>;
}

const kpiFields = [
  ["standard_utilization_rate", "Standard Utilization*", percent],
  ["full_utilization_rate", "24/7 Utilization", percent],
  ["outside_standard_utilization_rate", "Outside Standard Utilization", percent],
  ["total_reserved_full_hours", "Reserved Hours", hours, "Across 24/7 availability"],
  ["total_available_standard_hours", "Available Standard Hours", hours],
];

export default function ClassroomUtilization({ dashboard, dashboards = [], givens }) {
  const { ACADEMIC_TERM, BUILDING, CLASSROOM } = givens;
  const term = useGiven("ACADEMIC_TERM");
  const building = useGiven("BUILDING");
  const classroom = useGiven("CLASSROOM");
  const termDefault = term.spec?.default;
  const chooseRoom = row => setExact(classroom, row.classroom);
  const historyScope = { BUILDING, CLASSROOM };
  const snapshot = { ...historyScope, ACADEMIC_TERM: ACADEMIC_TERM || termDefault };
  const termOptions = useQuery({ query: "academic_term_options" });
  const kpis = useQuery({ query: "utilization_snapshot_kpis", givens: snapshot });
  const heatmap = useQuery({ query: "utilization_heatmap", givens: snapshot });
  const history = useQuery({ query: "utilization_history", givens: historyScope });
  const topRooms = useQuery({ query: "utilization_top_rooms", givens: snapshot });
  const bottomRooms = useQuery({ query: "utilization_bottom_rooms", givens: snapshot });
  const buildings = useQuery({ query: "utilization_buildings", givens: snapshot });
  const rooms = useQuery({ query: "utilization_room_details", givens: snapshot });
  const selectedTerms = filters.values(snapshot.ACADEMIC_TERM ?? "");
  const academicTerm = selectedTerms?.length === 1 ? selectedTerms[0] : undefined;
  const termChoices = termOptions.rows.length
    ? termOptions.rows.map(row => ({ value: filters.oneOf(row.academic_term), text: row.academic_term }))
    : termDefault ? [{ value: termDefault, text: filters.values(termDefault)?.[0] ?? termDefault }] : [];

  return <main className="classroom-use">
    <style>{styles}</style>
    <DashboardNavigation dashboards={dashboards} current="classroom_utilization" />
    <header>
      <h1>{dashboard.title}</h1>
      <p>Classroom Reservations, Availability, and Scheduling Demand</p>
    </header>
    <div className="cu-controls"><Controls>
      <Select given="ACADEMIC_TERM" options={termChoices} />
      <Given name="BUILDING" /><Given name="CLASSROOM" />
    </Controls></div>
    <dl className="cu-kpis" aria-label="Key classroom utilization metrics" aria-live="polite">
      {kpiFields.map(([field, title, formatter, scope]) => <div key={field} className="cu-card cu-kpi">
        <dt>{title}</dt>
        <dd>{kpis.loading ? "Loading…" : kpis.error ? "Unavailable" : format(kpis.rows[0]?.[field], formatter)}</dd>
        {scope && <small>{scope}</small>}
      </div>)}
    </dl>
    <p className="cu-note cu-footnote">*Standard Utilization is defined as Monday–Friday, 8 AM–9 PM.</p>
    <div className="cu-grid">
      <Card title="Classroom Demand by Day and Time">
        <p className="cu-note">Recorded reservation hours summed across matching classrooms and dates.</p>
        <Result result={heatmap}>{rows => <Chart spec={heatmapSpec} data={heatmapRows(rows)} />}</Result>
      </Card>
      <Card title="Historical Classroom Utilization">
        <p className="cu-note">All academic terms. Building and Classroom filters apply. Select a point to update the snapshot term.</p>
        <Result result={history}>{rows => <Chart spec={historySpec} data={rows} describe={termDescription} onPick={row => setExact(term, row.academic_term)} />}</Result>
      </Card>
      <Card title="Most Utilized Classrooms">
        <Result result={topRooms}>{rows => <Ranking rows={rows} onPick={chooseRoom} />}</Result>
      </Card>
      <Card title="Least Utilized Classrooms">
        <p className="cu-note">Rankings cover observed classrooms. Rooms absent from the scheduling dataset cannot be evaluated.</p>
        <Result result={bottomRooms}>{rows => <Ranking rows={rows} onPick={chooseRoom} />}</Result>
      </Card>
      <Card title="Reserved vs. Unscheduled Hours by Building" wide>
        <Result result={buildings}>{rows => <>
          <Chart spec={buildingsSpec(rows.length)} data={rows} describe={buildingDescription} onPick={row => setExact(building, row.building)} />
          <details className="cu-building-actions"><summary>Building actions</summary>
            <ul>{rows.filter(row => row.building).map(row => <li key={row.building}>
              <strong>{row.building}</strong>
              <LocationActions dashboards={dashboards} building={row.building} academicTerm={academicTerm} />
            </li>)}</ul>
          </details>
        </>}</Result>
      </Card>
      <Card title="Detailed Classroom Breakdown" wide>
        <Result result={rooms}>{rows => <RoomTable rows={rows} dashboards={dashboards} academicTerm={academicTerm} />}</Result>
      </Card>
    </div>
  </main>;
}
