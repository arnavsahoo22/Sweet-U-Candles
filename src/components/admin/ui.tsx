import Link from "next/link";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/cn";

export function PageHeader({ title, description, actions, children }: { title: string; description?: React.ReactNode; actions?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <header className="mb-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="font-display text-[1.75rem] leading-tight text-plum md:text-3xl">{title}</h1>
          {description && <p className="mt-1 max-w-2xl text-sm text-ink-muted">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      {children}
    </header>
  );
}

export function Panel({ title, description, actions, children, className, bodyClassName, id }: { title?: React.ReactNode; description?: React.ReactNode; actions?: React.ReactNode; children: React.ReactNode; className?: string; bodyClassName?: string; id?: string }) {
  return (
    <section id={id} className={cn("rounded-xl border border-line bg-surface", className)} aria-label={typeof title === "string" ? title : undefined}>
      {(title || actions) && (
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-[0.9375rem] font-semibold text-charcoal">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-ink-muted">{description}</p>}
          </div>
          {actions && <div className="flex items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={bodyClassName ?? "p-5"}>{children}</div>
    </section>
  );
}

export function Delta({ value, invert = false, className, points = false }: { value: number | null; invert?: boolean; className?: string; points?: boolean }) {
  if (value === null || !Number.isFinite(value)) return <span className={cn("text-xs text-ink-subtle", className)}>No prior data</span>;
  const pct = Math.round(value * 1000) / 10;
  const flat = Math.abs(pct) < 0.5;
  const good = invert ? pct < 0 : pct > 0;
  const Icon = flat ? Minus : pct > 0 ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cn("inline-flex items-center gap-0.5 text-xs font-semibold tabular", flat ? "text-ink-muted" : good ? "text-success" : "text-danger", className)}>
      <Icon className="size-3.5" aria-hidden />
      {flat ? (points ? "0 pts" : "0%") : `${pct > 0 ? "+" : ""}${pct}${points ? " pts" : "%"}`}
      <span className="sr-only"> versus previous period</span>
    </span>
  );
}

/** Compact KPI: label, value, comparison. Grouped in a single bordered strip, not floating cards. */
export function KpiStrip({ items }: { items: { label: string; value: string; delta?: number | null; invert?: boolean; points?: boolean; hint?: string; testId?: string }[] }) {
  return (
    <dl className="grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface sm:grid-cols-3 xl:grid-cols-6">
      {items.map((item) => (
        <div key={item.label} className="border-b border-r border-line px-5 py-4 [&:nth-child(2n)]:border-r-0 sm:[&:nth-child(2n)]:border-r sm:[&:nth-child(3n)]:border-r-0 xl:[&:nth-child(3n)]:border-r xl:[&:nth-child(6n)]:border-r-0">
          <dt className="text-xs font-medium text-ink-muted" title={item.hint}>{item.label}</dt>
          <dd className="mt-1.5 flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <span className="tabular text-xl font-semibold text-charcoal" data-testid={item.testId}>{item.value}</span>
            {item.delta !== undefined && <Delta value={item.delta} invert={item.invert} points={item.points} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function RangeTabs({ value, options, hrefFor }: { value: string; options: readonly { value: string; label: string }[]; hrefFor: (v: string) => string }) {
  return (
    <nav aria-label="Date range" className="inline-flex rounded-lg border border-line bg-panel p-0.5">
      {options.map((o) => (
        <Link
          key={o.value}
          href={hrefFor(o.value)}
          aria-current={o.value === value ? "true" : undefined}
          className={cn("rounded-md px-3 py-1.5 text-xs font-semibold transition-colors", o.value === value ? "bg-surface text-plum shadow-sm" : "text-ink-muted hover:text-charcoal")}
          scroll={false}
        >
          {o.label}
        </Link>
      ))}
    </nav>
  );
}

export const th = "px-4 py-2.5 text-left text-xs font-semibold text-ink-muted whitespace-nowrap";
export const td = "px-4 py-3 align-middle";

export function Table({ children, className, caption }: { children: React.ReactNode; className?: string; caption?: string }) {
  return (
    <div className={cn("relative overflow-x-auto", className)}>
      <table className="w-full border-collapse text-sm">
        {caption && <caption className="sr-only">{caption}</caption>}
        {children}
      </table>
    </div>
  );
}

/** Horizontal bar list: identity by row label, magnitude by one hue (no categorical colours). */
export function BarList({ rows, format, emptyText = "No data for this period." }: { rows: { key: string; label: React.ReactNode; value: number; detail?: string; href?: string }[]; format: (v: number) => string; emptyText?: string }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  if (rows.length === 0) return <p className="py-6 text-center text-sm text-ink-muted">{emptyText}</p>;
  return (
    <ul className="space-y-3">
      {rows.map((row) => {
        const label = row.href ? <Link href={row.href} className="hover:text-amethyst hover:underline">{row.label}</Link> : row.label;
        return (
          <li key={row.key} title={row.detail}>
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="min-w-0 truncate">{label}</span>
              <span className="tabular shrink-0 font-semibold">{format(row.value)}</span>
            </div>
            <div className="mt-1.5 h-2 rounded-full bg-panel">
              <div className="h-full rounded-full bg-amethyst" style={{ width: `${Math.max(1.5, (row.value / max) * 100)}%` }} />
            </div>
            {row.detail && <p className="mt-1 text-xs text-ink-subtle">{row.detail}</p>}
          </li>
        );
      })}
    </ul>
  );
}
