"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select } from "@/components/ui/field";
import { Panel } from "@/components/admin/ui";

interface Initial { type: string; from: string; to: string; group: string; includeCancelled: boolean; columns: string[] }

export function ReportBuilder({ types, initial, allColumns }: { types: { value: string; label: string; dated: boolean }[]; initial: Initial; allColumns: { key: string; label: string }[] }) {
  const router = useRouter();
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const dated = types.find((t) => t.value === state.type)?.dated ?? true;
  const typeChanged = state.type !== initial.type;

  const run = (event: React.FormEvent) => {
    event.preventDefault();
    if (dated && state.from > state.to) return setError("The start date must be on or before the end date.");
    if (!typeChanged && state.columns.length === 0) return setError("Choose at least one column.");
    setError(null);
    const sp = new URLSearchParams({ type: state.type, from: state.from, to: state.to, group: state.group });
    if (state.includeCancelled) sp.set("cancelled", "1");
    if (!typeChanged && state.columns.length < allColumns.length) sp.set("cols", state.columns.join(","));
    router.push(`/admin/analytics/reports?${sp}`);
  };

  const setRange = (days: number) => {
    const to = new Date();
    const from = new Date(to.getTime() - (days - 1) * 86_400_000);
    setState((s) => ({ ...s, from: from.toISOString().slice(0, 10), to: to.toISOString().slice(0, 10) }));
  };

  return (
    <Panel title="Report settings">
      <form onSubmit={run} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Field label="Report">{(p) => <Select {...p} value={state.type} onChange={(e) => setState((s) => ({ ...s, type: e.target.value }))}>{types.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</Select>}</Field>
          <Field label="From">{(p) => <Input {...p} type="date" value={state.from} disabled={!dated} onChange={(e) => setState((s) => ({ ...s, from: e.target.value }))} />}</Field>
          <Field label="To">{(p) => <Input {...p} type="date" value={state.to} disabled={!dated} onChange={(e) => setState((s) => ({ ...s, to: e.target.value }))} />}</Field>
          <Field label="Group by">{(p) => <Select {...p} value={state.group} disabled={state.type !== "sales"} onChange={(e) => setState((s) => ({ ...s, group: e.target.value }))}><option value="day">Day</option><option value="week">Week</option><option value="month">Month</option></Select>}</Field>
          <div className="flex items-end gap-2 pb-0.5">
            {[30, 90, 182].map((d) => <button key={d} type="button" disabled={!dated} onClick={() => setRange(d)} className="h-11 rounded-full border border-line-strong px-3 text-xs font-semibold text-ink-muted hover:border-amethyst hover:text-plum disabled:opacity-40">{d === 182 ? "6 mo" : `${d} d`}</button>)}
          </div>
        </div>
        {state.type === "orders" && <Checkbox label="Include cancelled orders" checked={state.includeCancelled} onChange={(e) => setState((s) => ({ ...s, includeCancelled: e.target.checked }))} />}
        {!typeChanged && (
          <fieldset>
            <legend className="text-[0.8125rem] font-semibold">Columns</legend>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
              {allColumns.map((c) => (
                <Checkbox key={c.key} label={c.label} checked={state.columns.includes(c.key)} onChange={(e) => setState((s) => ({ ...s, columns: e.target.checked ? allColumns.map((x) => x.key).filter((k) => k === c.key || s.columns.includes(k)) : s.columns.filter((k) => k !== c.key) }))} />
              ))}
            </div>
          </fieldset>
        )}
        {typeChanged && <p className="text-sm text-ink-muted">Run the report to choose its columns.</p>}
        <div className="flex items-center gap-3">
          <Button type="submit">Run report</Button>
          {error && <p className="text-sm font-medium text-danger" role="alert">{error}</p>}
        </div>
      </form>
    </Panel>
  );
}
