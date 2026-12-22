"use client";

import { useState } from "react";
import { Area, AreaChart, CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Table2, LineChart as LineIcon } from "lucide-react";
import { cn } from "@/lib/cn";

const SERIES = "#78506F"; // amethyst
const GRID = "#ECE5EA";
const AXIS_TEXT = "#6E6372";

export interface TimePoint {
  label: string; // axis label, e.g. "Dec 4"
  fullLabel: string; // tooltip label, e.g. "Week of Dec 4, 2026"
  value: number;
}

function compact(n: number, money: boolean): string {
  const abs = Math.abs(n);
  const prefix = money ? "$" : "";
  if (abs >= 10_000) return `${prefix}${Math.round(n / 1000)}K`;
  if (abs >= 1000 && money) return `${prefix}${(n / 1000).toFixed(1)}K`;
  return `${prefix}${Math.round(n).toLocaleString("en-US")}`;
}

function ChartTooltip({ active, payload, format }: { active?: boolean; payload?: { payload: Record<string, unknown>; value: number; dataKey: string; name: string }[]; format: (v: number) => string }) {
  if (!active || !payload?.length) return null;
  const row = payload[0].payload as { fullLabel?: string };
  return (
    <div className="rounded-lg border border-line bg-surface px-3 py-2 text-xs shadow-[var(--shadow-lift)]">
      <p className="font-semibold text-charcoal">{row.fullLabel}</p>
      {payload
        .filter((p) => p.value !== null && p.value !== undefined)
        .map((p) => (
          <p key={p.dataKey} className="tabular mt-0.5 text-ink-muted">
            {payload.length > 1 && <span>{p.name}: </span>}
            <span className="font-semibold text-charcoal">{format(p.value)}</span>
          </p>
        ))}
    </div>
  );
}

/** Chart / table toggle so every chart has an accessible data view. */
function ViewToggle({ table, onChange }: { table: boolean; onChange: (table: boolean) => void }) {
  return (
    <div className="inline-flex rounded-md border border-line bg-panel p-0.5" role="group" aria-label="Display as">
      <button type="button" onClick={() => onChange(false)} aria-pressed={!table} className={cn("rounded p-1.5", !table ? "bg-surface text-plum shadow-sm" : "text-ink-subtle hover:text-charcoal")} aria-label="Chart view">
        <LineIcon className="size-3.5" aria-hidden />
      </button>
      <button type="button" onClick={() => onChange(true)} aria-pressed={table} className={cn("rounded p-1.5", table ? "bg-surface text-plum shadow-sm" : "text-ink-subtle hover:text-charcoal")} aria-label="Table view">
        <Table2 className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}

/** Single-series trend (area wash + 2px line). One measure, one axis. */
export function TrendChart({ data, kind = "money", height = 260, title, valueLabel }: { data: TimePoint[]; kind?: "money" | "count"; height?: number; title: string; valueLabel: string }) {
  const [table, setTable] = useState(false);
  const money = kind === "money";
  const format = (v: number) => (money ? `$${v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : Math.round(v).toLocaleString("en-US"));
  return (
    <div>
      <div className="-mt-1 mb-2 flex items-center justify-end"><ViewToggle table={table} onChange={setTable} /></div>
      {table ? (
        <div className="max-h-[320px] overflow-auto rounded-lg border border-line">
          <table className="w-full text-sm">
            <caption className="sr-only">{title}</caption>
            <thead className="sticky top-0 bg-panel"><tr><th className="px-3 py-2 text-left text-xs font-semibold text-ink-muted">Period</th><th className="px-3 py-2 text-right text-xs font-semibold text-ink-muted">{valueLabel}</th></tr></thead>
            <tbody>{data.map((d) => <tr key={d.fullLabel} className="border-t border-line"><td className="px-3 py-1.5">{d.fullLabel}</td><td className="tabular px-3 py-1.5 text-right">{format(d.value)}</td></tr>)}</tbody>
          </table>
        </div>
      ) : (
        <div style={{ height }} role="img" aria-label={`${title}. Use the table view for exact values.`}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <defs>
                <linearGradient id="trendFill" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0" stopColor={SERIES} stopOpacity={0.14} />
                  <stop offset="1" stopColor={SERIES} stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: GRID }} tick={{ fill: AXIS_TEXT, fontSize: 11 }} minTickGap={24} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: AXIS_TEXT, fontSize: 11 }} width={52} tickFormatter={(v: number) => compact(v, money)} allowDecimals={false} />
              <Tooltip content={<ChartTooltip format={format} />} cursor={{ stroke: "#BD8FAF", strokeWidth: 1 }} />
              <Area type="linear" dataKey="value" name={valueLabel} stroke={SERIES} strokeWidth={2} fill="url(#trendFill)" activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff", fill: SERIES }} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}

export interface ForecastPoint {
  label: string;
  fullLabel: string;
  actual: number | null;
  forecast: number | null;
  backtest?: number | null;
}

/** History (solid) continuing into the forecast (dashed, same hue), with a "today" reference. */
export function ForecastChart({ data, todayLabel, height = 280, showBacktest = false }: { data: ForecastPoint[]; todayLabel: string; height?: number; showBacktest?: boolean }) {
  const [table, setTable] = useState(false);
  const fmt = (v: number) => `${Math.round(v * 10) / 10} units`;
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <ul className="flex flex-wrap items-center gap-4 text-xs text-ink-muted" aria-label="Legend">
          <li className="flex items-center gap-1.5"><span className="h-0.5 w-5 rounded bg-amethyst" aria-hidden /> Actual weekly units</li>
          <li className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-dashed border-amethyst" aria-hidden /> Forecast</li>
          {showBacktest && <li className="flex items-center gap-1.5"><span className="w-5 border-t-2 border-dotted border-amber-dark" aria-hidden /> Backtest prediction</li>}
        </ul>
        <ViewToggle table={table} onChange={setTable} />
      </div>
      {table ? (
        <div className="max-h-[320px] overflow-auto rounded-lg border border-line">
          <table className="w-full text-sm">
            <caption className="sr-only">Weekly units, actual and forecast</caption>
            <thead className="sticky top-0 bg-panel"><tr>
              <th className="px-3 py-2 text-left text-xs font-semibold text-ink-muted">Week</th>
              <th className="px-3 py-2 text-right text-xs font-semibold text-ink-muted">Actual</th>
              {showBacktest && <th className="px-3 py-2 text-right text-xs font-semibold text-ink-muted">Backtest</th>}
              <th className="px-3 py-2 text-right text-xs font-semibold text-ink-muted">Forecast</th>
            </tr></thead>
            <tbody>{data.map((d) => (
              <tr key={d.fullLabel} className="border-t border-line">
                <td className="px-3 py-1.5">{d.fullLabel}</td>
                <td className="tabular px-3 py-1.5 text-right">{d.actual ?? "—"}</td>
                {showBacktest && <td className="tabular px-3 py-1.5 text-right">{d.backtest != null ? d.backtest.toFixed(1) : "—"}</td>}
                <td className="tabular px-3 py-1.5 text-right">{d.forecast != null && d.actual == null ? d.forecast.toFixed(1) : "—"}</td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : (
        <div style={{ height }} role="img" aria-label="Weekly units sold with a four-week forecast. Use the table view for exact values.">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ top: 16, right: 12, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke={GRID} />
              <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: GRID }} tick={{ fill: AXIS_TEXT, fontSize: 11 }} minTickGap={20} />
              <YAxis tickLine={false} axisLine={false} tick={{ fill: AXIS_TEXT, fontSize: 11 }} width={36} allowDecimals={false} />
              <Tooltip content={<ChartTooltip format={fmt} />} cursor={{ stroke: "#BD8FAF", strokeWidth: 1 }} />
              <ReferenceLine x={todayLabel} stroke={AXIS_TEXT} strokeDasharray="6 4" strokeWidth={1.5} label={{ value: "This week", position: "insideTopRight", fill: AXIS_TEXT, fontSize: 11 }} />
              <Line type="monotone" dataKey="actual" name="Actual" stroke={SERIES} strokeWidth={2} dot={false} activeDot={{ r: 4, strokeWidth: 2, stroke: "#fff" }} connectNulls={false} isAnimationActive={false} />
              {showBacktest && <Line type="monotone" dataKey="backtest" name="Backtest" stroke="#8A6232" strokeWidth={1.5} strokeDasharray="2 3" dot={false} isAnimationActive={false} />}
              <Line type="monotone" dataKey="forecast" name="Forecast" stroke={SERIES} strokeWidth={2} strokeDasharray="6 5" dot={{ r: 3, fill: SERIES, stroke: "#fff", strokeWidth: 2 }} isAnimationActive={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
