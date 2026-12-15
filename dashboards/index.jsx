import React, { useEffect } from "react";

export default function Landing({ dashboards }) {
  const home = dashboards.find(dashboard => dashboard.name === "course_scheduling.home" ||
    dashboard.name === "course_scheduling/home" || dashboard.name === "home");
  const destination = new URL(home?.href ?? "./course_scheduling.home.html", window.location.href);
  destination.search = window.location.search;
  destination.hash = window.location.hash;
  const href = destination.href;

  useEffect(() => { window.location.replace(href); }, [href]);

  return <main className="scheduling-landing">
    <style>{`body:has(#root .scheduling-landing) > nav.dash-nav { display: none; }`}</style>
    <a href={href}>Open Course Scheduling Analytics</a>
  </main>;
}
