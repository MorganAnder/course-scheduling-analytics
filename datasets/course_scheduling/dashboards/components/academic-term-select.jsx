import React from "react";
import { Field, filters, useGiven, useOptions } from "@malloyyo/dashboard";

const selectStyle = {
  fontSize: 13,
  padding: "4px 7px",
  borderRadius: 6,
  border: "1px solid var(--dash-border, #ccc)",
  background: "var(--dash-control-bg, white)",
  color: "var(--dash-fg, #1a1a1a)",
};

export function AcademicTermSelect() {
  const { value, set, spec } = useGiven("ACADEMIC_TERM");
  const { options } = useOptions("ACADEMIC_TERM");
  const selected = value ?? "";
  const choices = [{ value: "", text: "All" }, ...options.map(term => ({ value: filters.oneOf(term), text: term }))];
  if (selected && !choices.some(choice => choice.value === selected)) {
    choices.push({ value: selected, text: filters.values(selected)?.join(", ") ?? selected });
  }

  return <Field label={spec?.tags?.label ?? "Academic Term"}>
    <select value={selected} onChange={event => set(event.target.value)} style={selectStyle}>
      {choices.map(choice => <option key={choice.value} value={choice.value}>{choice.text}</option>)}
    </select>
  </Field>;
}
