import React, { useEffect, useId, useRef, useState } from "react";
import { Field, filters, runData, useGiven, useOptions } from "@malloyyo/dashboard";

const control = { position: "relative", width: "min(250px, 100%)", minWidth: 180, fontSize: 13 };
const chip = { display: "inline-flex", alignItems: "center", gap: 3, borderRadius: 4,
  padding: "1px 3px 1px 7px" };
const action = { border: 0, background: "none", color: "inherit", cursor: "pointer", font: "inherit" };
const list = { position: "absolute", top: "100%", zIndex: 100, width: "100%", maxHeight: 210,
  overflowY: "auto", background: "var(--dash-control-bg, white)", border: "1px solid var(--dash-border, #cad4e0)",
  borderRadius: 4, boxShadow: "0 2px 6px #0002", margin: 0, padding: 3, listStyle: "none" };

const selectionStyles = `
  .searchable-multi-select-chip,
  .searchable-multi-select-option[aria-pressed="true"] {
    background-color: #DCE8F5;
    color: #041E42;
  }
  .searchable-multi-select-chip:hover,
  .searchable-multi-select-option[aria-pressed="true"]:hover {
    background-color: #C5D9EE;
  }
`;

export function SearchableMultiSelect({ label, options, values, onChange, loading = false, failed = false }) {
  const id = useId();
  const input = useRef(null);
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState(false);
  const needle = search.trim().toLowerCase();
  const matches = options.filter(option => option.toLowerCase().includes(needle));
  const selected = new Set(values);
  const toggle = option => {
    onChange(selected.has(option) ? values.filter(value => value !== option) : [...values, option]);
    setSearch("");
  };

  return <div style={control} onBlur={event => {
    if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
  }} onKeyDown={event => {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      event.stopPropagation();
      input.current?.focus();
      setOpen(false);
    }
  }}>
    <style>{selectionStyles}</style>
    <Field label={label}>
      <input ref={input} aria-label={label} type="search" value={search}
        style={{ width: "100%", padding: "4px 7px", borderRadius: 6, font: "inherit", color: "inherit",
          border: "1px solid var(--dash-border, #cad4e0)", background: "var(--dash-control-bg, white)" }}
        placeholder={values.length ? "Search options…" : "Add…"}
        aria-expanded={open} aria-controls={open ? id : undefined}
        onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
        onChange={event => { setSearch(event.target.value); setOpen(true); }}
        onKeyDown={event => {
          if (event.key === "Enter") {
            event.preventDefault();
            if (!loading && matches.length) toggle(matches[0]);
          }
        }} />
    </Field>
    {!!values.length && <div style={{ display: "flex", flexWrap: "wrap", gap: 3, marginTop: 3 }}>
      {values.map(value => <span key={value} className="searchable-multi-select-chip" style={chip}>{value}
        <button type="button" style={action} aria-label={`Remove ${value}`}
          onClick={() => onChange(values.filter(option => option !== value))}>×</button>
      </span>)}
      <button type="button" style={action} aria-label={`Clear ${label}`} onClick={() => {
        onChange([]); setSearch("");
      }}>Clear</button>
    </div>}
    {open && <ul id={id} aria-label={`${label} options`} style={list}>
      {loading || failed || !matches.length ? <li role="status" style={{ padding: 4 }}>
        {failed ? "Options unavailable" : loading ? "Loading options…" : "No matching options"}
      </li> : matches.slice(0, 50).map(option => <li key={option}>
        <button type="button" className="searchable-multi-select-option" aria-pressed={selected.has(option)}
          style={{ ...action, background: undefined, textAlign: "left", width: "100%", padding: "3px 6px" }}
          onClick={() => {
            input.current?.focus();
            toggle(option);
          }}>{option}</button>
      </li>)}
      {!loading && matches.length > 50 && <li style={{ padding: 4 }}>Type to narrow the options.</li>}
    </ul>}
  </div>;
}

const encode = values => values.length ? filters.oneOf(...values) : "";

export function GivenMultiSelect({ name, onChange }) {
  const { value, set, spec } = useGiven(name);
  const { options, loading } = useOptions(name);
  return <SearchableMultiSelect label={spec?.tags?.label ?? name} options={options.map(String)}
    values={filters.values(value ?? "") ?? []} loading={loading} onChange={values => {
      set(encode(values)); onChange?.();
    }} />;
}

export function DependentSelect({ name, parent, query }) {
  const { value, set, spec } = useGiven(name);
  const scope = useGiven(parent).value ?? "";
  const [result, setResult] = useState(null);
  const current = result?.scope === scope ? result : null;
  const options = current?.options;

  useEffect(() => {
    let cancelled = false;
    runData(`run: ${query}`, { [parent]: scope }).then(rows => {
      if (!cancelled) setResult({ scope, options: rows.map(row => row.option) });
    }).catch(() => {
      if (!cancelled) setResult({ scope, failed: true });
    });
    return () => { cancelled = true; };
  }, [parent, query, scope]);

  const values = filters.values(value ?? "") ?? [];
  useEffect(() => {
    if (!scope || !value || !options) return;
    const selected = filters.values(value);
    if (!selected?.length) return;
    const eligible = new Set(options);
    const compatible = selected.filter(option => eligible.has(option));
    if (compatible.length !== selected.length) set(encode(compatible));
  }, [options, scope, set, value]);

  return <SearchableMultiSelect label={spec?.tags?.label ?? name} options={options ?? []}
    values={values} loading={!current} failed={current?.failed} onChange={values => set(encode(values))} />;
}
