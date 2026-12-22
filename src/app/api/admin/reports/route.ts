import { getCurrentUser } from "@/lib/server/auth";
import { buildReport, csvValue, formatCell, parseReportParams } from "@/lib/server/admin/reports";
import { renderPdf, pdfResponse } from "@/lib/server/pdf";
import { toCsv } from "@/lib/domain/csv";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user?.isAdmin) return new Response("Administrator access is required.", { status: 403 });
  const url = new URL(request.url);
  const params = parseReportParams(url.searchParams);
  const report = await buildReport(params);
  const base = `sweet-u-${params.type}-${params.fromInput}-to-${params.toInput}`;

  if (url.searchParams.get("format") === "pdf") {
    const totalWeight = report.columns.reduce((s, c) => s + c.weight, 0);
    const bytes = await renderPdf({
      title: report.title,
      subtitle: report.subtitle,
      meta: [["Generated", new Date().toLocaleString("en-US")], ["Prepared by", user.name], ["Rows", String(report.rows.length)]],
      tables: [{
        columns: report.columns.map((c) => ({ label: c.label, width: (c.weight / totalWeight) * 516, align: c.format === "text" || c.format === "date" ? "left" : "right" })),
        rows: report.rows.map((r) => report.columns.map((c) => formatCell(r[c.key] ?? null, c.format))),
      }],
      summary: report.summary,
      footer: "Sweet U Candles - demonstration data. Payments and refunds are simulated.",
    });
    return pdfResponse(bytes, `${base}.pdf`);
  }

  const csv = toCsv(
    report.columns.map((c) => (c.format === "money" ? `${c.label} (USD)` : c.label)),
    report.rows.map((r) => report.columns.map((c) => csvValue(r[c.key] ?? null, c.format))),
  );
  return new Response(csv, { headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${base}.csv"`, "Cache-Control": "no-store" } });
}
