import type { Metadata } from "next";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { getCustomerDirectory } from "@/lib/server/admin/customers";
import { CONSENT_LABELS, CUSTOMER_SEGMENTS, CUSTOMER_SORTS, SEGMENT_HINTS, compareCustomers, inSegment, parseSegment, parseSort, type ConsentState } from "@/lib/domain/customers";
import { dominantDimensions } from "@/lib/domain/fragrance";
import { DIMENSION_LABELS } from "@/lib/domain/constants";
import { formatCents } from "@/lib/domain/money";
import { KpiStrip, PageHeader, Table, td, th } from "@/components/admin/ui";
import { formatDate, timeAgo } from "@/components/admin/format";
import { ProfileBar } from "@/components/store/profile-chart";
import { StatusTag } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/empty-state";
import { cn } from "@/lib/cn";

export const metadata: Metadata = { title: "Customers" };

const PAGE_SIZE = 25;
const CONSENT_TONE: Record<ConsentState, "success" | "neutral" | "warning"> = { OPTED_IN: "success", NOT_OPTED_IN: "neutral", UNSUBSCRIBED: "warning" };

export default async function CustomersPage({ searchParams }: { searchParams: Promise<{ segment?: string; q?: string; sort?: string; page?: string }> }) {
  const params = await searchParams;
  const segment = parseSegment(params.segment);
  const sort = parseSort(params.sort);
  const q = (params.q ?? "").trim().toLowerCase();
  const now = new Date();

  const all = await getCustomerDirectory();
  const searched = q ? all.filter((c) => c.name.toLowerCase().includes(q) || c.email.includes(q) || (c.phone ?? "").includes(q)) : all;
  const counts = Object.fromEntries(CUSTOMER_SEGMENTS.map((s) => [s.value, searched.filter((c) => inSegment(c, s.value, now)).length]));
  const rows = searched.filter((c) => inSegment(c, segment, now)).sort(compareCustomers(sort));
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1));
  const visible = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const buyers = all.filter((c) => c.summary.orderCount > 0);
  const repeat = all.filter((c) => c.summary.orderCount >= 2).length;
  const withDna = all.filter((c) => c.hasProfile).length;
  const optedIn = all.filter((c) => c.consent === "OPTED_IN").length;
  const avgValue = buyers.length ? Math.round(buyers.reduce((s, c) => s + c.summary.spentCents, 0) / buyers.length) : 0;
  const pct = (n: number) => (all.length ? `${Math.round((n / all.length) * 100)}%` : "0%");

  const href = (patch: Record<string, string | undefined>) => {
    const sp = new URLSearchParams();
    const merged = { segment, sort, q: params.q?.trim() || undefined, page: undefined as string | undefined, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v && !(k === "segment" && v === "all") && !(k === "sort" && v === "recent")) sp.set(k, v);
    const s = sp.toString();
    return `/admin/customers${s ? `?${s}` : ""}`;
  };

  return (
    <div>
      <PageHeader title="Customers" description="Registered customer accounts with what they have bought and whether they can receive marketing. Guest checkouts appear on their orders only." />

      <KpiStrip
        items={[
          { label: "Customers", value: all.length.toLocaleString("en-US"), testId: "kpi-customers" },
          { label: "Have ordered", value: buyers.length.toLocaleString("en-US"), hint: "Accounts with at least one order that was not cancelled" },
          { label: "Repeat customers", value: `${repeat} · ${buyers.length ? Math.round((repeat / buyers.length) * 100) : 0}%`, hint: "Share of customers who have ordered that came back for a second order" },
          { label: "Average lifetime spend", value: formatCents(avgValue), hint: "Among customers who have ordered" },
          { label: "Saved ScentDNA", value: `${withDna} · ${pct(withDna)}` },
          { label: "Marketing opt-in", value: `${optedIn} · ${pct(optedIn)}` },
        ]}
      />

      <div className="mb-4 mt-6 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Customer segment" className="inline-flex flex-wrap rounded-lg border border-line bg-panel p-0.5">
          {CUSTOMER_SEGMENTS.map((s) => (
            <Link key={s.value} href={href({ segment: s.value })} title={SEGMENT_HINTS[s.value]} aria-current={segment === s.value ? "true" : undefined} className={cn("rounded-md px-3 py-1.5 text-xs font-semibold", segment === s.value ? "bg-surface text-plum shadow-sm" : "text-ink-muted hover:text-charcoal")}>
              {s.label} <span className="tabular ml-1 text-ink-subtle">{counts[s.value]}</span>
            </Link>
          ))}
        </nav>
        <form className="flex flex-wrap items-center gap-2" role="search">
          {segment !== "all" && <input type="hidden" name="segment" value={segment} />}
          <label htmlFor="customer-sort" className="text-xs font-medium text-ink-muted">Sort by</label>
          <select id="customer-sort" name="sort" defaultValue={sort} className="select-control h-9 rounded-full border border-line-strong bg-surface pl-3.5 pr-9 text-sm focus:border-amethyst focus:outline-none">
            {CUSTOMER_SORTS.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
          </select>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-subtle" aria-hidden />
            <label htmlFor="customer-search" className="sr-only">Search customers</label>
            <input id="customer-search" name="q" defaultValue={params.q ?? ""} placeholder="Name, email or phone" className="h-9 w-60 rounded-full border border-line-strong bg-surface pl-9 pr-4 text-sm focus:border-amethyst focus:outline-none focus:ring-3 focus:ring-amethyst/15" />
          </div>
          <button type="submit" className="h-9 rounded-full border border-line-strong px-4 text-sm font-medium hover:border-amethyst">Apply</button>
        </form>
      </div>
      <p className="mb-3 text-xs text-ink-muted">{SEGMENT_HINTS[segment]}</p>

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        {visible.length === 0 ? (
          <EmptyState title="No customers found">{q ? "Nobody matches that search in this segment." : "No customers are in this segment yet."}</EmptyState>
        ) : (
          <Table caption="Customers">
            <thead className="border-b border-line bg-canvas">
              <tr>
                <th className={th}>Customer</th>
                <th className={`${th} text-right`}>Orders</th>
                <th className={`${th} text-right`}>Lifetime spend</th>
                <th className={th}>Last order</th>
                <th className={th}>ScentDNA</th>
                <th className={th}>Marketing</th>
                <th className={`${th} hidden 2xl:table-cell`}>Joined</th>
              </tr>
            </thead>
            <tbody>
              {visible.map((c) => {
                const top = c.profile ? dominantDimensions(c.profile, 2) : [];
                return (
                  <tr key={c.id} className="border-b border-line last:border-0 hover:bg-canvas">
                    <td className={td}>
                      <Link href={`/admin/customers/${c.id}`} className="font-semibold text-plum hover:underline" data-testid="customer-link">{c.name}</Link>
                      <span className="block text-xs text-ink-subtle">{c.email}</span>
                    </td>
                    <td className={`${td} tabular text-right`}>{c.summary.orderCount}{c.summary.cancelledCount > 0 && <span className="block text-xs text-ink-subtle">{c.summary.cancelledCount} cancelled</span>}</td>
                    <td className={`${td} tabular text-right font-medium`}>{formatCents(c.summary.spentCents)}</td>
                    <td className={`${td} whitespace-nowrap text-ink-muted`}>{c.summary.lastOrderAt ? <span title={formatDate(c.summary.lastOrderAt)}>{timeAgo(c.summary.lastOrderAt, now)}</span> : "No orders yet"}</td>
                    <td className={td}>
                      {c.profile ? (
                        <div className="w-28">
                          <ProfileBar profile={c.profile} height={6} />
                          <span className="mt-1 block text-xs text-ink-muted">{top.map((d) => DIMENSION_LABELS[d.dimension]).join(" · ")}</span>
                        </div>
                      ) : (
                        <span className="text-xs text-ink-subtle">Not taken</span>
                      )}
                    </td>
                    <td className={td}><StatusTag tone={CONSENT_TONE[c.consent]}>{CONSENT_LABELS[c.consent]}</StatusTag></td>
                    <td className={`${td} hidden whitespace-nowrap text-ink-muted 2xl:table-cell`}>{formatDate(c.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </div>
      {pages > 1 && (
        <nav className="mt-4 flex items-center justify-between text-sm" aria-label="Pagination">
          <span className="tabular text-ink-muted">{(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, rows.length)} of {rows.length}</span>
          <span className="flex gap-2">
            {page > 1 && <Link href={href({ page: String(page - 1) })} className="inline-flex items-center gap-1 rounded-full border border-line-strong px-3 py-1.5 hover:border-amethyst"><ChevronLeft className="size-4" aria-hidden /> Previous</Link>}
            {page < pages && <Link href={href({ page: String(page + 1) })} className="inline-flex items-center gap-1 rounded-full border border-line-strong px-3 py-1.5 hover:border-amethyst">Next <ChevronRight className="size-4" aria-hidden /></Link>}
          </span>
        </nav>
      )}
    </div>
  );
}
