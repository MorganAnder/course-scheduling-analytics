import React, { useId, useState } from "react";

const entries = [
  ["home", "Home"],
  ["scheduling_overview", "Scheduling Overview"],
  ["classroom_utilization", "Classroom Utilization"],
  ["scheduling_patterns", "Scheduling Patterns"],
  ["campus_map", "Interactive Campus Map"],
];

const styles = `
  /* Hide the static Malloyyo shell only once the project navigation is mounted. */
  body:has(#root .scheduling-layout) > nav.dash-nav { display: none; }
  .scheduling-layout {
    display: grid;
    grid-template-columns: 220px minmax(0, 1fr);
    min-width: 0;
    min-height: 100vh;
    background: #041E42;
  }
  .scheduling-layout > main { width: 100%; min-width: 0; }
  .scheduling-sidebar {
    position: sticky;
    top: 0;
    align-self: start;
    max-height: 100dvh;
    min-height: 100vh;
    overflow-y: auto;
    padding: 20px 12px;
    background: #041E42;
    border-right: 1px solid #294463;
    color: #fff;
    font: .875rem/1.4 system-ui, sans-serif;
  }
  .scheduling-sidebar-brand { font-size: 1rem; font-weight: 700; margin: 0 8px 18px; }
  .scheduling-nav { display: grid; gap: 4px; }
  .scheduling-nav a, .scheduling-nav span {
    color: #fff;
    display: block;
    padding: 8px;
    border-radius: 4px;
    text-decoration: none;
  }
  .scheduling-nav a:hover { background: #18385e; text-decoration: underline; }
  .scheduling-nav [aria-current="page"] {
    background: #DCE8F5;
    color: #041E42;
    box-shadow: inset 3px 0 #C8102E;
    font-weight: 700;
  }
  .scheduling-nav [aria-disabled="true"] { color: #b8c7d8; }
  .scheduling-sidebar-toggle { display: none; }
  @media (max-width: 900px) {
    .scheduling-layout { display: block; }
    .scheduling-sidebar {
      z-index: 20;
      min-height: 0;
      max-height: min(70dvh, 340px);
      padding: 8px 12px;
      border-right: 0;
      border-bottom: 1px solid #294463;
    }
    .scheduling-sidebar-heading { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
    .scheduling-sidebar-brand { margin: 0; }
    .scheduling-sidebar-toggle {
      display: inline-block;
      padding: 5px 8px;
      border: 1px solid #b8c7d8;
      border-radius: 4px;
      background: #041E42;
      color: #fff;
      font: inherit;
      cursor: pointer;
    }
    .scheduling-nav { margin-top: 8px; }
    .scheduling-sidebar[data-open="false"] .scheduling-nav { display: none; }
  }
  .scheduling-link { color: #041E42; font-weight: 650; text-decoration: underline; text-underline-offset: .15em; }
  .scheduling-link:hover { color: #9b1028; }
  .scheduling-link[aria-disabled="true"] { color: #5b6d82; font-weight: 400; text-decoration: none; }
  .scheduling-sidebar :is(a, button):focus-visible, .scheduling-link:focus-visible { outline: 2px solid #C8102E; outline-offset: 3px; }
`;

function findDashboard(dashboards, slug) {
  const target = dashboards.find(({ name }) => name === slug || name === `course_scheduling.${slug}` || name === `course_scheduling/${slug}`);
  if (target) return target;
  // Individual GitHub Pages files in this Malloyyo release omit sibling metadata.
  if (typeof window !== "undefined" && window.parent === window &&
      entries.some(([name]) => name === slug)) {
    return { href: `./course_scheduling.${slug}.html` };
  }
}

export function DashboardLink({ dashboards, to, givens, children, disabled, className, label, title }) {
  const target = findDashboard(dashboards, to);
  if (disabled || !target?.href) {
    return <span role="link" aria-disabled="true" className={className} title={title}>{children}</span>;
  }

  const params = new URLSearchParams(Object.entries(givens ?? {}).map(([name, value]) => [`$${name}`, value]));
  const suffix = params.size ? `${target.href.includes("?") ? "&" : "?"}${params}` : "";
  function navigate(event) {
    if (!suffix || window.parent === window || event.defaultPrevented || event.button !== 0 ||
        event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    // Malloyyo's preview iframe delegates dashboard navigation to its shell.
    event.preventDefault();
    window.parent.postMessage({ type: "navigate", dashboard: target.name, givens }, "*");
  }

  return <a href={target.href + suffix} onClick={navigate} className={className} aria-label={label} title={title}>{children}</a>;
}

export function DashboardLayout({ dashboards, current, className, children }) {
  const menuId = useId();
  const [open, setOpen] = useState(false);
  return <div className="scheduling-layout">
    <style>{styles}</style>
    <aside className="scheduling-sidebar" data-open={open}>
      <div className="scheduling-sidebar-heading">
        <p className="scheduling-sidebar-brand">Course Scheduling Analytics</p>
        <button className="scheduling-sidebar-toggle" type="button" aria-controls={menuId}
          aria-expanded={open} onClick={() => setOpen(value => !value)}>Menu</button>
      </div>
      <nav id={menuId} className="scheduling-nav" aria-label="Scheduling dashboards">
        {entries.map(([slug, label]) => slug === current
          ? <span key={slug} aria-current="page">{label}</span>
          : <DashboardLink key={slug} dashboards={dashboards} to={slug}>{label}</DashboardLink>)}
      </nav>
    </aside>
    <main className={className}>{children}</main>
  </div>;
}
