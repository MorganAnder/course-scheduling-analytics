import React, { useEffect, useState } from "react";
import { Field, filters, runData, useGiven } from "@malloyyo/dashboard";

export function SearchableSelect({ label, options, value, onChange, loading = false }) {
  const [search, setSearch] = useState("");
  const needle = search.trim().toLowerCase();
  return <div>
    <input type="search" aria-label={`Search ${label.toLowerCase()} options`}
      value={search} onChange={event => setSearch(event.target.value)} placeholder="Search options" />
    <Field label={label}><select aria-label={label} value={value} disabled={loading} onChange={event => {
      onChange(event.target.value);
      setSearch("");
    }}>
      <option value="">All</option>
      {options.filter(option => option.value === value || option.text.toLowerCase().includes(needle))
        .map(option => <option key={option.value} value={option.value}>{option.text}</option>)}
    </select></Field>
  </div>;
}

export function DependentSelect({ name, parent, query }) {
  const { value, set, spec } = useGiven(name);
  const scope = useGiven(parent).value ?? "";
  const [result, setResult] = useState(null);
  const rows = result?.scope === scope ? result.rows : null;
  useEffect(() => {
    let cancelled = false;
    runData(`run: ${query}`, { [parent]: scope }).then(rows => {
      if (!cancelled) setResult({ scope, rows });
    }).catch(() => {
      if (!cancelled) setResult({ scope, rows: null, failed: true });
    });
    return () => { cancelled = true; };
  }, [parent, query, scope]);

  const current = filters.values(value ?? "") ?? [];
  useEffect(() => {
    if (!scope || !value || !rows) return;
    const selected = filters.values(value);
    if (!selected?.length) return;
    const eligible = new Set(rows.map(row => row.option));
    const compatible = selected.filter(option => eligible.has(option));
    if (compatible.length !== selected.length) set(compatible.length ? filters.oneOf(...compatible) : "");
  }, [rows, scope, set, value]);

  const options = (rows ?? []).map(({ option }) => ({ value: filters.oneOf(option), text: option }));
  if (value && !options.some(option => option.value === value)) {
    options.push({ value, text: current.join(", ") || value });
  }
  return <>
    <SearchableSelect label={spec?.tags?.label ?? name} options={options} value={value ?? ""}
      onChange={set} loading={!rows} />
    {result?.scope === scope && result.failed && <span role="status">Options unavailable</span>}
  </>;
}
