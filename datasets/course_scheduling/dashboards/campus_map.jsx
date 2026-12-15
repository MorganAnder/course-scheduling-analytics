import React, { useEffect, useMemo, useRef, useState } from "react";
import { Controls, filters, useQuery } from "@malloyyo/dashboard";
import { DependentSelect, GivenMultiSelect } from "./components/dependent-select.jsx";
import { DashboardLink, DashboardNavigation } from "./components/dashboard-navigation.jsx";
import { AcademicTermSelect } from "./components/academic-term-select.jsx";
import { campusMapImage } from "./components/campus-map-image.js";

const mapWidth = 5772;
const mapHeight = 2738;
const initialView = { zoom: 1, x: 0, y: 0 };
const count = new Intl.NumberFormat("en-US");

const styles = `
  html:has(.campus-map), body:has(.campus-map) { background: #041E42; }
  .campus-map {
    --dash-accent: #041E42;
    --dash-controls-bg: #f1f5f9;
    --dash-fg: #041E42;
    --dash-muted: #41546d;
    --dash-control-bg: #fff;
    --dash-panel-bg: #fff;
    --dash-border: #cad4e0;
    max-width: 1360px;
    margin: auto;
    padding: clamp(12px, 3vw, 32px);
    color: #fff;
    font: 1rem/1.5 system-ui, sans-serif;
  }
  .campus-map * { box-sizing: border-box; }
  .campus-map header { border-bottom: 3px solid #C8102E; margin-bottom: 14px; padding-bottom: 12px; }
  .campus-map h1 { font-size: clamp(1.55rem, 4vw, 2.7rem); line-height: 1.15; margin: 0; }
  .campus-map h2 { font-size: 1.125rem; margin: 0 0 6px; }
  .campus-map p { margin: 6px 0; }
  .campus-map-controls > p { padding: 0 12px 10px; margin: 0; color: var(--dash-muted); font-size: .8125rem; }
  .campus-map-controls { background: #f1f5f9; color: #041E42; border-radius: 10px; }
  .campus-map-card { background: #fff; color: #041E42; border: 1px solid #cad4e0; border-radius: 10px; margin-top: 12px; padding: clamp(9px, 1.5vw, 16px); min-width: 0; }
  .campus-map-frame { container-type: inline-size; }
  .campus-map-viewport { position: relative; overflow: hidden; border: 1px solid #cad4e0; aspect-ratio: ${mapWidth} / ${mapHeight}; background: #edf3fa; touch-action: pan-y; border-radius: 6px; }
  .campus-map-viewport[data-zoomed="true"] { cursor: grab; touch-action: none; }
  .campus-map-viewport[data-dragging="true"] { cursor: grabbing; }
  .campus-map-stage { position: absolute; inset: 0; transform-origin: 0 0; }
  .campus-map-stage img { width: 100%; height: 100%; display: block; object-fit: contain; pointer-events: none; user-select: none; }
  .campus-map-marker {
    position: absolute;
    transform: translate(-50%, -50%);
    display: grid;
    place-items: center;
    width: max(var(--bubble-size), 20px);
    aspect-ratio: 1;
    padding: 0;
    background: none;
    border: 0;
    border-radius: 50%;
    cursor: pointer;
  }
  .campus-map-marker:hover, .campus-map-marker:focus-visible { z-index: 3; }
  .campus-map-marker[aria-pressed="true"] { z-index: 2; }
  .campus-map-dot { display: block; width: var(--bubble-size); aspect-ratio: 1; border-radius: 50%; border: 1px solid white; box-shadow: 0 0 0 1px #041E42; background: #041e42a8; }
  .campus-map-marker[aria-pressed="true"] .campus-map-dot { background: #c8102ecc; box-shadow: 0 0 0 1px #9c0c24; }
  .campus-map-toolbar, .campus-map-tools, .campus-map-legend { display: flex; flex-wrap: wrap; gap: 6px 12px; align-items: center; }
  .campus-map-toolbar { justify-content: space-between; margin-bottom: 8px; }
  .campus-map-tools button, .campus-map-summary select { font: inherit; font-size: .875rem; color: #041E42; background: #f1f5f9; border: 1px solid #cad4e0; border-radius: 4px; padding: 3px 8px; }
  .campus-map-tools button:enabled { cursor: pointer; }
  .campus-map-tools button:disabled { opacity: .55; }
  .campus-map-legend { font-size: .8125rem; }
  .campus-map-legend label { display: inline-flex; align-items: center; gap: 4px; }
  .campus-map-tip { position: absolute; z-index: 5; pointer-events: none; transform: translate(-50%, calc(-100% - 8px)); width: 168px; max-width: calc(100% - 12px); padding: 5px 8px; border-radius: 4px; background: #041E42; color: white; font-size: .8125rem; line-height: 1.25; box-shadow: 0 1px 5px #0005; overflow-wrap: anywhere; }
  .campus-map-popover { position: absolute; z-index: 6; transform: translateX(-50%); width: min(220px, calc(100% - 12px)); padding: 8px; border: 1px solid #cad4e0; border-radius: 6px; background: white; color: #041E42; box-shadow: 0 1px 5px #0005; font-size: .875rem; }
  .campus-map-popover .campus-map-actions { display: grid; gap: 4px; }
  .campus-map-popover button { float: right; margin-left: 6px; }
  .campus-map-note, .campus-map-summary, .campus-map-unmapped { font-size: .875rem; }
  .campus-map-summary dl { display: flex; flex-wrap: wrap; gap: 8px 20px; margin: 4px 0 8px; }
  .campus-map-summary dt { font-weight: 650; }
  .campus-map-summary dd { margin: 0; }
  .campus-map-actions { display: flex; flex-wrap: wrap; gap: 6px 16px; }
  .campus-map-unmapped summary { cursor: pointer; font-weight: 650; }
  .campus-map-unmapped ul { margin: 2px 0 8px; padding-left: 20px; }
  .campus-map-unmapped button { background: transparent; border: 0; padding: 0; color: inherit; text-decoration: underline; cursor: pointer; font: inherit; }
  .campus-map :is(a, button, summary, select, [tabindex]):focus-visible { outline: 2px solid #C8102E; outline-offset: 3px; }
`;

function keyFor(x, y, category, name) {
  return x != null && y != null
    ? JSON.stringify([x, y])
    : JSON.stringify([category, name]);
}

function resolveLocations(directory, activity) {
  const locations = new Map();
  for (const row of directory) {
    const name = row.building_name ?? row.building_description ?? "Unknown location";
    const category = row.location_type ?? "Unknown";
    const key = keyFor(row.map_x, row.map_y, category, name);
    const location = locations.get(key) ?? {
      key, map_x: row.map_x, map_y: row.map_y, category,
      names: new Set(), descriptions: new Set(), label: name,
    };
    if (row.building_name) location.names.add(row.building_name);
    if (row.building_description) location.descriptions.add(row.building_description);
    locations.set(key, location);
  }
  for (const row of activity) {
    const key = keyFor(row.map_x, row.map_y, row.unmapped_category, row.unmapped_location);
    const location = locations.get(key) ?? {
      key, map_x: row.map_x, map_y: row.map_y, category: row.unmapped_category,
      names: new Set(), descriptions: new Set([row.unmapped_location]), label: row.unmapped_location ?? "Mapped location",
    };
    locations.set(key, { ...location, sections: row.active_sections, courses: row.active_unique_courses });
  }
  return [...locations.values()].map(location => {
    const names = [...location.names].sort((a, b) => a.localeCompare(b));
    return { ...location, names, label: names.join(" / ") || location.label };
  });
}

const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const fitView = (zoom, x, y) => ({ zoom, x: clamp(x, 1 - zoom, 0), y: clamp(y, 1 - zoom, 0) });

function CampusMapView({ points, selectedKeys, onPick, onEmpty, resetKey, loading, error, drillScope }) {
  const [view, setView] = useState(initialView);
  const [dragging, setDragging] = useState(false);
  const [hover, setHover] = useState(null);
  const [opened, setOpened] = useState(null);
  const trigger = useRef(null);
  const popover = useRef(null);
  const gesture = useRef(null);

  useEffect(() => {
    if (opened) popover.current?.querySelector("a")?.focus({ preventScroll: true });
  }, [opened]);

  useEffect(() => { setOpened(null); }, [resetKey]);

  function closeActions(restoreFocus = false) {
    setOpened(null);
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  }
  const hovered = points.find(point => point.key === hover);
  const maximum = Math.max(1, ...points.map(point => point.sections));
  const diameter = value => `${4.4 * Math.sqrt(value / maximum)}cqw`;

  function zoomBy(factor) {
    setView(current => {
      const zoom = clamp(current.zoom * factor, 1, 4);
      const ratio = zoom / current.zoom;
      return fitView(zoom, 0.5 - (0.5 - current.x) * ratio, 0.5 - (0.5 - current.y) * ratio);
    });
  }
  function startPan(event) {
    if (event.button !== 0 || event.target.closest(".campus-map-marker, .campus-map-popover")) return;
    const bounds = event.currentTarget.getBoundingClientRect();
    gesture.current = { id: event.pointerId, startX: event.clientX, startY: event.clientY, ...view, width: bounds.width, height: bounds.height };
    if (view.zoom > 1) event.currentTarget.setPointerCapture(event.pointerId);
  }
  function movePan(event) {
    const data = gesture.current;
    if (!data || data.id !== event.pointerId) return;
    if (Math.hypot(event.clientX - data.startX, event.clientY - data.startY) > 5) data.moved = true;
    if (!data.moved || data.zoom === 1) return;
    setHover(null);
    setDragging(true);
    setView(fitView(data.zoom, data.x + (event.clientX - data.startX) / data.width,
      data.y + (event.clientY - data.startY) / data.height));
  }
  function endPan(event) {
    const data = gesture.current;
    if (data?.id !== event.pointerId) return;
    gesture.current = null;
    setDragging(false);
    if (event.type === "pointerup" && !data.moved &&
        Math.hypot(event.clientX - data.startX, event.clientY - data.startY) <= 5) {
      closeActions();
      setHover(null);
      onEmpty();
    }
  }
  function keyboardPan(event) {
    if (event.target !== event.currentTarget || view.zoom === 1) return;
    const deltas = { ArrowLeft: [0.08, 0], ArrowRight: [-0.08, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] };
    const delta = deltas[event.key];
    if (!delta) return;
    event.preventDefault();
    setView(current => fitView(current.zoom, current.x + delta[0], current.y + delta[1]));
  }
  const legend = [...new Set([Math.min(10, maximum), Math.max(1, Math.round(maximum / 4)), maximum])].sort((a, b) => a - b);

  return <section className="campus-map-card campus-map-frame" aria-label="Campus scheduling map">
    <div className="campus-map-toolbar">
      <div className="campus-map-tools" aria-label="Map controls">
        <button type="button" aria-label="Zoom in" disabled={view.zoom >= 4} onClick={() => zoomBy(1.35)}>+</button>
        <button type="button" aria-label="Zoom out" disabled={view.zoom === 1} onClick={() => zoomBy(1 / 1.35)}>−</button>
        <button type="button" onClick={() => { setView(initialView); setHover(null); closeActions(); }}>Reset view</button>
      </div>
      {!!points.length && <div className="campus-map-legend" aria-label="Bubble size legend">
        <span>Active sections</span>
        {legend.map(value => <label key={value}><i className="campus-map-dot" aria-hidden="true"
          style={{ "--bubble-size": diameter(value) }} />{count.format(value)}</label>)}
      </div>}
    </div>
    <div className="campus-map-viewport" role="region" tabIndex={0} aria-label="Campus map viewport"
      data-zoomed={view.zoom > 1} data-dragging={dragging}
      onPointerDown={startPan} onPointerMove={movePan} onPointerUp={endPan}
      onPointerCancel={endPan} onLostPointerCapture={endPan} onKeyDown={event => {
        if (opened && event.key === "Escape") {
          event.preventDefault();
          closeActions(true);
        } else keyboardPan(event);
      }}>
      <div className="campus-map-stage" style={{ transform: `translate(${100 * view.x}%, ${100 * view.y}%) scale(${view.zoom})` }}>
        <img src={campusMapImage} alt="Gonzaga University campus map" width={mapWidth} height={mapHeight} draggable={false} />
        {points.map(point => <button key={point.key} type="button" className="campus-map-marker"
          style={{ left: `${100 * point.map_x}%`, top: `${100 * point.map_y}%`, "--bubble-size": diameter(point.sections) }}
          aria-label={`${point.label}, ${count.format(point.sections)} active sections, ${count.format(point.courses)} unique courses`}
          aria-pressed={selectedKeys.has(point.key)} aria-expanded={opened?.key === point.key}
          aria-controls={opened?.key === point.key ? "campus-building-actions" : undefined}
          onClick={event => {
            trigger.current = event.currentTarget;
            if (opened?.key === point.key) closeActions(true);
            else { setOpened(point); onPick(point); }
          }}
          onPointerEnter={() => setHover(point.key)} onPointerLeave={() => setHover(null)}
          onFocus={() => setHover(point.key)} onBlur={() => setHover(null)}>
          <span className="campus-map-dot" aria-hidden="true" />
        </button>)}
      </div>
      {hovered && hovered.key !== opened?.key && <div role="tooltip" className="campus-map-tip" style={{
        left: `clamp(88px, ${100 * (view.x + view.zoom * hovered.map_x)}%, calc(100% - 88px))`,
        top: `clamp(77px, ${100 * (view.y + view.zoom * hovered.map_y)}%, calc(100% - 4px))`,
      }}>
        <strong>{hovered.label}</strong><br />
        {count.format(hovered.sections)} active sections · {count.format(hovered.courses)} unique courses
      </div>}
      {opened && <div id="campus-building-actions" ref={popover} role="group"
        aria-label={`Actions for ${opened.label}`} className="campus-map-popover" style={{
          left: `clamp(6px + min(110px, 50% - 6px), ${100 * (view.x + view.zoom * opened.map_x)}%, 100% - min(116px, 50%))`,
          top: `clamp(6px, calc(${100 * (view.y + view.zoom * opened.map_y)}% + 12px), calc(100% - 7.5rem))`,
        }}>
        <button type="button" aria-label="Close building actions" onClick={() => closeActions(true)}>×</button>
        <strong>{opened.label}</strong>
        <BuildingActions location={opened} {...drillScope} />
      </div>}
    </div>
    <p className="campus-map-note" role="status">{loading ? "Loading mapped activity…" : error ? "Map activity is unavailable." :
      points.length ? "Select a bubble for building actions. Zoom in to pan by dragging or using the arrow keys." :
      "No mapped scheduling activity matches the selected filters."}</p>
  </section>;
}

function BuildingActions({ location, academicTerm, subject, course, dashboards }) {
  const term = /^(Fall|Spring|Summer) (\d{4})$/.exec(academicTerm ?? "");
  const aliases = location?.names.length ? location.names : [...(location?.descriptions ?? [])].filter(Boolean);
  const building = aliases.length ? filters.oneOf(...aliases) : undefined;
  const period = term ? { CALENDAR_YEAR: filters.oneOf(term[2]), ACADEMIC_SEASON: filters.oneOf(term[1]) } : {};
  return <div className="campus-map-actions">
    <DashboardLink dashboards={dashboards} to="scheduling_overview" className="scheduling-link"
      disabled={!building} givens={building ? { BUILDING: building, ...period,
        ...(subject ? { SUBJECT: subject } : {}), ...(course ? { COURSE: course } : {}) } : undefined}>
      View Scheduled Courses
    </DashboardLink>
    <DashboardLink dashboards={dashboards} to="classroom_utilization" className="scheduling-link"
      disabled={!building} givens={building ? { BUILDING: building,
        ...(academicTerm ? { ACADEMIC_TERM: filters.oneOf(academicTerm) } : {}) } : undefined}>
      View Classroom Utilization
    </DashboardLink>
  </div>;
}

function BuildingSummary({ locations, selected, setSelected, unavailable, ...drillScope }) {
  return <section className="campus-map-card campus-map-summary" aria-label="Selected building">
    <h2>Selected Building</h2>
    {selected ? <>
      {locations.length > 1 ? <label>Building <select value={selected.key} onChange={event => setSelected(event.target.value)}>
        {locations.map(location => <option key={location.key} value={location.key}>{location.label}</option>)}
      </select></label> : <p><strong>{selected.label}</strong></p>}
      <dl>
        <div><dt>Academic Term</dt><dd>{drillScope.academicTerm ?? "All"}</dd></div>
        <div><dt>Active Sections</dt><dd>{unavailable ? "—" : count.format(selected.sections ?? 0)}</dd></div>
        <div><dt>Unique Courses</dt><dd>{unavailable ? "—" : count.format(selected.courses ?? 0)}</dd></div>
      </dl>
      <BuildingActions location={selected} {...drillScope} />
    </> : <p>No building selected. Select a map bubble or use the Building filter.</p>}
  </section>;
}

function UnmappedLocations({ locations, onPick }) {
  const groups = new Map();
  for (const location of locations) {
    const category = location.category === "On Campus" ? "Unmapped campus buildings" : location.category;
    groups.set(category, [...(groups.get(category) ?? []), location]);
  }
  return <details className="campus-map-card campus-map-unmapped">
    <summary>Locations without map coordinates ({locations.length})</summary>
    {groups.size ? [...groups].sort(([a], [b]) => a.localeCompare(b)).map(([category, group]) => <div key={category}>
      <strong>{category}</strong>
      <ul>{group.map(location => <li key={location.key}>
        <button type="button" onClick={() => onPick(location)}>{location.label}</button> · {count.format(location.sections)} active sections
      </li>)}</ul>
    </div>) : <p>No active scheduling activity at locations without coordinates matches the filters.</p>}
  </details>;
}

export default function CampusMap({ dashboard, dashboards = [], givens }) {
  const { ACADEMIC_TERM, SUBJECT, COURSE, BUILDING } = givens;
  const [mapBuilding, setMapBuilding] = useState("");
  const effectiveBuilding = mapBuilding || BUILDING;
  const [summaryKey, setSummaryKey] = useState(null);
  const termFilter = ACADEMIC_TERM ?? "";
  const selectedTerms = filters.values(termFilter);
  const academicTerm = selectedTerms?.length === 1 ? selectedTerms[0] : undefined;
  const activity = useQuery({ query: "campus_map_activity", givens: { ACADEMIC_TERM: termFilter, SUBJECT, COURSE, BUILDING: effectiveBuilding } });
  const directory = useQuery({ query: "campus_map_building_directory" });
  const locations = useMemo(() => resolveLocations(directory.rows, activity.rows), [directory.rows, activity.rows]);
  const mapped = directory.loading || directory.error ? [] :
    locations.filter(location => location.map_x != null && location.map_y != null && location.sections > 0);
  const unmapped = locations.filter(location => (location.map_x == null || location.map_y == null) && location.sections > 0);
  const requested = filters.values(effectiveBuilding ?? "");
  const selectedLocations = !effectiveBuilding ? [] : locations.filter(location => requested
    ? requested.some(name => location.names.includes(name) || location.descriptions.has(name))
    : location.sections > 0);
  const selected = selectedLocations.find(location => location.key === summaryKey) ?? selectedLocations[0];
  const selectedKeys = new Set(mapBuilding && summaryKey ? [summaryKey] : []);
  const drillScope = { academicTerm, subject: SUBJECT, course: COURSE, dashboards };

  function choose(location) {
    const aliases = location.names.length ? location.names : [...location.descriptions].filter(Boolean);
    if (!aliases.length) return;
    setSummaryKey(location.key);
    setMapBuilding(filters.oneOf(...aliases));
  }

  function clearMapSelection() {
    setMapBuilding("");
    setSummaryKey(null);
  }

  return <main className="campus-map">
    <style>{styles}</style>
    <DashboardNavigation dashboards={dashboards} current="campus_map" />
    <header>
      <h1>{dashboard.title}</h1>
      <p>Explore Course Scheduling Across Campus</p>
    </header>
    <div className="campus-map-controls"><Controls>
      <AcademicTermSelect />
      <GivenMultiSelect name="SUBJECT" /><DependentSelect name="COURSE" parent="SUBJECT" query="dependent_course_options" /><GivenMultiSelect name="BUILDING" onChange={clearMapSelection} />
    </Controls>
      <p>Hover over a building to view scheduling information. Click a building to access drill-down options.</p>
    </div>
    <CampusMapView points={mapped} selectedKeys={selectedKeys} onPick={choose} onEmpty={clearMapSelection} resetKey={BUILDING} drillScope={drillScope}
      loading={activity.loading || directory.loading} error={activity.error || directory.error} />
    <BuildingSummary locations={selectedLocations} selected={selected} setSelected={setSummaryKey}
      {...drillScope} unavailable={activity.loading || activity.error} />
    <UnmappedLocations locations={unmapped} onPick={choose} />
  </main>;
}
