import React from "react";

const entries = [
  ["home", "Home"],
  ["scheduling_overview", "Scheduling Overview"],
  ["classroom_utilization", "Classroom Utilization"],
  ["scheduling_patterns", "Scheduling Patterns"],
  ["campus_map", "Interactive Campus Map"],
];

const styles = `
  .scheduling-nav { display: flex; flex-wrap: wrap; gap: 4px 8px; align-items: center; margin-bottom: 12px; }
  .scheduling-nav a, .scheduling-nav span { color: #fff; display: inline-block; padding: 4px 8px; border-radius: 4px; font-size: .875rem; line-height: 1.3; }
  .scheduling-nav a { text-decoration: none; }
  .scheduling-nav a:hover { background: #18385e; text-decoration: underline; }
  .scheduling-nav [aria-current="page"] { background: #fff; color: #041E42; box-shadow: inset 0 -2px #C8102E; font-weight: 700; }
  .scheduling-nav [aria-disabled="true"] { color: #b8c7d8; }
  .scheduling-link { color: #041E42; font-weight: 650; text-decoration: underline; text-underline-offset: .15em; }
  .scheduling-link:hover { color: #9b1028; }
  .scheduling-link[aria-disabled="true"] { color: #5b6d82; font-weight: 400; text-decoration: none; }
  .scheduling-nav a:focus-visible, .scheduling-link:focus-visible { outline: 2px solid #C8102E; outline-offset: 3px; }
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

export function DashboardNavigation({ dashboards, current }) {
  return <nav className="scheduling-nav" aria-label="Scheduling dashboards">
    <style>{styles}</style>
    {entries.map(([slug, label]) => slug === current
      ? <span key={slug} aria-current="page">{label}</span>
      : <DashboardLink key={slug} dashboards={dashboards} to={slug}
          title={slug === "campus_map" ? "Interactive Campus Map" : undefined}>{label}</DashboardLink>)}
  </nav>;
}
