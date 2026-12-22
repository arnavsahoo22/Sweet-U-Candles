import type { Metadata } from "next";
import { Download, FileText } from "lucide-react";
import { buildReport, formatCell, parseReportParams, REPORT_TYPES } from "@/lib/server/admin/reports";
import { PageHeader, Panel, Table, td, th } from "@/components/admin/ui";
import { TrendChart } from "@/components/admin/charts";
import { ButtonLink } from "@/components/ui/button";
import { ReportBuilder } from "@/components/admin/analytics/report-builder";

export const metadata: Metadata = { title: "Reports" };
const PREVIEW_ROWS = 100;

export default async function ReportsPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const raw = await searchParams;
  const sp = new URLSearchParams(Object.entries(raw).filter(([, v]) => typeof v === "string") as [string, string][]);
  const params = parseReportParams(sp);
  const report = await buildReport(params);
  const query = new URLSearchParams({ type: params.type, from: params.fromInput, to: params.toInput, group: params.group, ...(params.includeCancelled ? { cancelled: "1" } : {}), ...(params.columns ? { cols: report.columns.map((c) => c.key).join(",") } : {}) });

  return (
    <div className="space-y-6">
      <PageHeader title="Reports" description="Choose a report, a date range and the columns you need. Preview it here, then download it as a spreadsheet (CSV) or a printable PDF." />
      <ReportBuilder
        types={REPORT_TYPES.map((t) => ({ value: t.value, label: t.label, dated: t.dated }))}
        initial={{ type: params.type, from: params.fromInput, to: params.toInput, group: params.group, includeCancelled: params.includeCancelled, columns: report.columns.map((c) => c.key) }}
        allColumns={report.allColumns.map((c) => ({ key: c.key, label: c.label }))}
      />
      <Panel
        title={report.title}
        description={`${report.subtitle} · ${report.rows.length} row${report.rows.length === 1 ? "" : "s"}`}
        actions={<>
          <ButtonLink href={`/api/admin/reports?${query}&format=csv`} size="sm" variant="secondary" data-testid="export-csv"><Download className="size-4" aria-hidden /> CSV</ButtonLink>
          <ButtonLink href={`/api/admin/reports?${query}&format=pdf`} size="sm" variant="secondary" data-testid="export-pdf"><FileText className="size-4" aria-hidden /> PDF</ButtonLink>
        </>}
        bodyClassName="p-0"
      >
        {report.summary.length > 0 && (
          <dl className="flex flex-wrap gap-x-10 gap-y-3 border-b border-line px-5 py-4">
            {report.summary.map(([k, v]) => <div key={k}><dt className="text-xs text-ink-muted">{k}</dt><dd className="tabular mt-0.5 font-semibold">{v}</dd></div>)}
          </dl>
        )}
        {report.chart && params.type === "sales" && (
          <div className="border-b border-line px-5 py-4"><TrendChart data={report.chart.map((c) => ({ label: c.label, fullLabel: c.label, value: c.value }))} kind="money" title="Net sales by period" valueLabel="Net sales" height={220} /></div>
        )}
        <Table caption={report.title}>
          <thead className="border-b border-line bg-canvas"><tr>{report.columns.map((c) => <th key={c.key} className={`${th.replace("px-4", "px-3")} ${c.format === "text" || c.format === "date" ? "" : "text-right"}`}>{c.label}</th>)}</tr></thead>
          <tbody>
            {report.rows.slice(0, PREVIEW_ROWS).map((r, i) => (
              <tr key={i} className="border-b border-line last:border-0">
                {report.columns.map((c) => <td key={c.key} className={`${td.replace("px-4", "px-3")} ${c.format === "text" || c.format === "date" ? "" : "tabular text-right"} ${c.key === report.columns[0].key ? "font-medium" : ""}`}>{formatCell(r[c.key] ?? null, c.format)}</td>)}
              </tr>
            ))}
            {report.rows.length === 0 && <tr><td colSpan={report.columns.length} className="px-4 py-8 text-center text-sm text-ink-muted">No data for these settings.</td></tr>}
          </tbody>
        </Table>
        {report.rows.length > PREVIEW_ROWS && <p className="border-t border-line px-5 py-3 text-xs text-ink-muted">Showing the first {PREVIEW_ROWS} of {report.rows.length} rows. Downloads include every row.</p>}
      </Panel>
    </div>
  );
}
