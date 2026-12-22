import "server-only";
import { prisma } from "../db";
import { loadOrderFacts } from "./analytics";
import { bucketStart, productPerformance, salesSeries, type Granularity, type OrderFact, salesMetrics, orderNetSales } from "@/lib/domain/analytics";
import { availableToSell } from "@/lib/domain/inventory";
import { formatCents, formatPercent } from "@/lib/domain/money";
import { formatQuantity } from "@/lib/domain/units";
import { DIMENSION_LABELS, familyToDimension } from "@/lib/domain/constants";
import { STATUS_LABELS } from "@/lib/domain/order-status";
import type { OrderStatus } from "@/lib/domain/constants";

export const REPORT_TYPES = [
  { value: "sales", label: "Sales summary", dated: true },
  { value: "products", label: "Product performance", dated: true },
  { value: "orders", label: "Order list", dated: true },
  { value: "inventory", label: "Inventory status", dated: false },
  { value: "customers", label: "Customer list", dated: true },
] as const;
export type ReportType = (typeof REPORT_TYPES)[number]["value"];

export type CellFormat = "text" | "money" | "number" | "percent" | "date";
export interface ReportColumn { key: string; label: string; format: CellFormat; weight: number }
export type ReportRow = Record<string, string | number | null>;

export interface ReportParams {
  type: ReportType;
  from: Date;
  to: Date; // exclusive (the day after the chosen end date)
  fromInput: string;
  toInput: string;
  group: Granularity;
  includeCancelled: boolean;
  columns: string[] | null; // null = all
}

export interface Report {
  params: ReportParams;
  title: string;
  subtitle: string;
  allColumns: ReportColumn[];
  columns: ReportColumn[];
  rows: ReportRow[];
  summary: [string, string][];
  chart: { label: string; value: number }[] | null;
}

const DAY = 86_400_000;
const iso = (d: Date) => d.toISOString().slice(0, 10);

export function parseReportParams(sp: URLSearchParams, now = new Date()): ReportParams {
  const type = (REPORT_TYPES.find((t) => t.value === sp.get("type"))?.value ?? "sales") as ReportType;
  const parse = (v: string | null) => (v && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`)) ? new Date(`${v}T00:00:00Z`) : null);
  let to = parse(sp.get("to")) ?? new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  let from = parse(sp.get("from")) ?? new Date(to.getTime() - 89 * DAY);
  if (from > to) [from, to] = [to, from];
  if (to.getTime() - from.getTime() > 3 * 366 * DAY) from = new Date(to.getTime() - 3 * 366 * DAY);
  const group = (["day", "week", "month"].includes(sp.get("group") ?? "") ? sp.get("group") : "week") as Granularity;
  const cols = sp.get("cols");
  return {
    type, from, to: new Date(to.getTime() + DAY), fromInput: iso(from), toInput: iso(to), group,
    includeCancelled: sp.get("cancelled") === "1",
    columns: cols ? cols.split(",").filter(Boolean).slice(0, 30) : null,
  };
}

export function formatCell(value: string | number | null, format: CellFormat): string {
  if (value === null || value === undefined || value === "") return "";
  if (typeof value === "number") {
    if (format === "money") return formatCents(value);
    if (format === "percent") return formatPercent(value);
    if (format === "number") return value.toLocaleString("en-US", { maximumFractionDigits: 2 });
  }
  return String(value);
}

/** Value written to CSV: plain numbers (dollars, fractions) so spreadsheets can calculate. */
export function csvValue(value: string | number | null, format: CellFormat): string | number | null {
  if (typeof value === "number" && format === "money") return Math.round(value) / 100;
  if (typeof value === "number" && format === "percent") return Math.round(value * 10000) / 10000;
  return value;
}

const familyLabel = (f: string) => (f === "CUSTOM" ? "Custom blend" : DIMENSION_LABELS[familyToDimension(f)] ?? f);
const groupLabel = (start: Date, g: Granularity) =>
  g === "month" ? start.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" }) : g === "week" ? `Week of ${iso(start)}` : iso(start);

export async function buildReport(params: ReportParams): Promise<Report> {
  const range = `${params.fromInput} to ${params.toInput}`;
  let title = "";
  let allColumns: ReportColumn[] = [];
  let rows: ReportRow[] = [];
  let summary: [string, string][] = [];
  let chart: Report["chart"] = null;

  const facts = async (): Promise<OrderFact[]> => loadOrderFacts(params.from, params.to);

  if (params.type === "sales") {
    title = "Sales summary";
    const orders = await facts();
    const series = salesSeries(orders, params.from, new Date(params.to.getTime() - 1), params.group);
    const byBucket = new Map<number, OrderFact[]>();
    for (const o of orders) {
      const key = bucketStart(o.placedAt, params.group).getTime();
      byBucket.set(key, [...(byBucket.get(key) ?? []), o]);
    }
    allColumns = [
      { key: "period", label: "Period", format: "text", weight: 2.2 },
      { key: "orders", label: "Orders", format: "number", weight: 1 },
      { key: "units", label: "Candles", format: "number", weight: 1 },
      { key: "gross", label: "Gross sales", format: "money", weight: 1.4 },
      { key: "discounts", label: "Discounts", format: "money", weight: 1.3 },
      { key: "refunds", label: "Refunds", format: "money", weight: 1.2 },
      { key: "net", label: "Net sales", format: "money", weight: 1.4 },
      { key: "cogs", label: "COGS", format: "money", weight: 1.2 },
      { key: "profit", label: "Gross profit", format: "money", weight: 1.4 },
      { key: "margin", label: "Margin", format: "percent", weight: 1 },
      { key: "cancelled", label: "Cancelled", format: "number", weight: 1 },
    ];
    rows = series.map((pt) => {
      const m = salesMetrics(byBucket.get(pt.start.getTime()) ?? []);
      return { period: groupLabel(pt.start, params.group), orders: m.orders, units: m.units, gross: m.grossSalesCents, discounts: m.discountsCents, refunds: m.refundsCents, net: m.netSalesCents, cogs: m.cogsCents, profit: m.grossProfitCents, margin: m.grossMargin, cancelled: m.cancelledOrders };
    });
    const t = salesMetrics(orders);
    summary = [["Orders", String(t.orders)], ["Net sales", formatCents(t.netSalesCents)], ["Gross profit", formatCents(t.grossProfitCents)], ["Gross margin", t.grossMargin !== null ? formatPercent(t.grossMargin) : "-"], ["Average order", t.averageOrderCents !== null ? formatCents(t.averageOrderCents) : "-"]];
    chart = series.map((pt) => ({ label: groupLabel(pt.start, params.group).replace("Week of ", ""), value: pt.netSalesCents / 100 }));
  } else if (params.type === "products") {
    title = "Product performance";
    const perf = productPerformance(await facts());
    allColumns = [
      { key: "product", label: "Product", format: "text", weight: 2.6 },
      { key: "family", label: "Family", format: "text", weight: 1.3 },
      { key: "units", label: "Units", format: "number", weight: 0.9 },
      { key: "orders", label: "Orders", format: "number", weight: 0.9 },
      { key: "revenue", label: "Revenue", format: "money", weight: 1.3 },
      { key: "cost", label: "Cost", format: "money", weight: 1.2 },
      { key: "profit", label: "Profit", format: "money", weight: 1.2 },
      { key: "margin", label: "Margin", format: "percent", weight: 1 },
    ];
    rows = perf.map((p) => ({ product: p.name, family: familyLabel(p.family), units: p.units, orders: p.orders, revenue: p.revenueCents, cost: p.costCents, profit: p.profitCents, margin: p.margin }));
    const revenue = perf.reduce((s, p) => s + p.revenueCents, 0);
    summary = [["Products sold", String(perf.length)], ["Units", String(perf.reduce((s, p) => s + p.units, 0))], ["Item revenue", formatCents(revenue)]];
    chart = perf.slice(0, 8).map((p) => ({ label: p.name, value: p.revenueCents / 100 }));
  } else if (params.type === "orders") {
    title = "Order list";
    const orders = await prisma.order.findMany({
      where: { placedAt: { gte: params.from, lt: params.to }, ...(params.includeCancelled ? {} : { status: { not: "CANCELLED" } }) },
      orderBy: { placedAt: "asc" },
      include: { items: { select: { quantity: true } } },
    });
    allColumns = [
      { key: "number", label: "Order", format: "text", weight: 1.9 },
      { key: "date", label: "Date", format: "date", weight: 1.3 },
      { key: "customer", label: "Customer", format: "text", weight: 1.8 },
      { key: "email", label: "Email", format: "text", weight: 2.2 },
      { key: "status", label: "Status", format: "text", weight: 1.2 },
      { key: "fulfillment", label: "Fulfillment", format: "text", weight: 1.1 },
      { key: "units", label: "Candles", format: "number", weight: 0.8 },
      { key: "subtotal", label: "Subtotal", format: "money", weight: 1.1 },
      { key: "discount", label: "Discount", format: "money", weight: 1 },
      { key: "tax", label: "Tax", format: "money", weight: 0.9 },
      { key: "delivery", label: "Delivery", format: "money", weight: 1 },
      { key: "total", label: "Total", format: "money", weight: 1.1 },
      { key: "refunded", label: "Refunded", format: "money", weight: 1.1 },
      { key: "promo", label: "Promo code", format: "text", weight: 1.2 },
    ];
    rows = orders.map((o) => ({
      number: o.number, date: iso(o.placedAt), customer: o.customerName, email: o.email, status: STATUS_LABELS[o.status as OrderStatus] ?? o.status,
      fulfillment: o.fulfillmentMethod === "PICKUP" ? "Pickup" : "Delivery", units: o.items.reduce((s, i) => s + i.quantity, 0), subtotal: o.subtotalCents,
      discount: o.discountCents, tax: o.taxCents, delivery: o.deliveryFeeCents, total: o.totalCents, refunded: o.refundedCents, promo: o.promotionCode,
    }));
    summary = [["Orders", String(orders.length)], ["Total collected", formatCents(orders.reduce((s, o) => s + o.totalCents - o.refundedCents, 0))]];
  } else if (params.type === "inventory") {
    title = "Inventory status";
    const [variants, materials] = await Promise.all([
      prisma.productVariant.findMany({ where: { product: { status: { not: "ARCHIVED" } } }, include: { product: true }, orderBy: [{ product: { name: "asc" } }, { sortOrder: "asc" }] }),
      prisma.material.findMany({ where: { active: true }, include: { supplier: true }, orderBy: [{ category: "asc" }, { name: "asc" }] }),
    ]);
    allColumns = [
      { key: "kind", label: "Type", format: "text", weight: 1.1 },
      { key: "item", label: "Item", format: "text", weight: 3 },
      { key: "sku", label: "SKU", format: "text", weight: 1.6 },
      { key: "onHand", label: "On hand", format: "text", weight: 1.2 },
      { key: "reserved", label: "Reserved", format: "number", weight: 1 },
      { key: "available", label: "Available", format: "text", weight: 1.2 },
      { key: "threshold", label: "Low at", format: "text", weight: 1 },
      { key: "status", label: "Status", format: "text", weight: 1 },
      { key: "supplier", label: "Supplier", format: "text", weight: 1.8 },
    ];
    rows = [
      ...variants.map((v) => {
        const available = availableToSell(v);
        return { kind: "Candle", item: `${v.product.name} - ${v.label}`, sku: v.sku, onHand: String(v.stockOnHand), reserved: v.stockReserved, available: String(available), threshold: String(v.lowStockThreshold), status: available <= 0 ? "Out" : available <= v.lowStockThreshold ? "Low" : "OK", supplier: "Made in studio" };
      }),
      ...materials.map((m) => ({
        kind: "Material", item: m.name, sku: m.sku, onHand: formatQuantity(m.quantityOnHand, m.unit), reserved: null, available: formatQuantity(m.quantityOnHand, m.unit),
        threshold: formatQuantity(m.lowStockThreshold, m.unit), status: m.quantityOnHand <= 0 ? "Out" : m.quantityOnHand <= m.lowStockThreshold ? "Low" : "OK", supplier: m.supplier.name,
      })),
    ];
    summary = [["Candle sizes", String(variants.length)], ["Materials", String(materials.length)], ["Low or out", String(rows.filter((r) => r.status !== "OK").length)]];
  } else {
    title = "Customer list";
    const customers = await prisma.user.findMany({
      where: { role: { name: "CUSTOMER" } },
      include: { customerProfile: true, orders: { where: { status: { not: "CANCELLED" }, placedAt: { gte: params.from, lt: params.to } }, select: { subtotalCents: true, discountCents: true, refundedCents: true, placedAt: true, id: true, status: true, taxCents: true, deliveryFeeCents: true, totalCents: true, costOfGoodsCents: true, userId: true } } },
      orderBy: { name: "asc" },
    });
    allColumns = [
      { key: "name", label: "Name", format: "text", weight: 2 },
      { key: "email", label: "Email", format: "text", weight: 2.6 },
      { key: "joined", label: "Joined", format: "date", weight: 1.2 },
      { key: "orders", label: "Orders", format: "number", weight: 0.9 },
      { key: "spent", label: "Net spend", format: "money", weight: 1.2 },
      { key: "last", label: "Last order", format: "date", weight: 1.2 },
      { key: "consent", label: "Marketing", format: "text", weight: 1.2 },
      { key: "profile", label: "ScentDNA", format: "text", weight: 1 },
    ];
    rows = customers.map((c) => {
      const last = c.orders.reduce<Date | null>((m, o) => (!m || o.placedAt > m ? o.placedAt : m), null);
      const p = c.customerProfile;
      return {
        name: c.name, email: c.email, joined: iso(c.createdAt), orders: c.orders.length,
        spent: c.orders.reduce((s, o) => s + orderNetSales({ ...o, items: [] }), 0), last: last ? iso(last) : null,
        consent: p?.unsubscribedAt ? "Unsubscribed" : p?.marketingConsent ? "Opted in" : "No consent", profile: p?.scentProfileId ? "Yes" : "No",
      };
    });
    summary = [["Customers", String(customers.length)], ["Opted in to marketing", String(rows.filter((r) => r.consent === "Opted in").length)]];
  }

  const columns = params.columns ? allColumns.filter((c) => params.columns!.includes(c.key)) : allColumns;
  const dated = REPORT_TYPES.find((t) => t.value === params.type)!.dated;
  return {
    params, title, allColumns, columns: columns.length ? columns : allColumns, rows, summary, chart,
    subtitle: dated ? `${range}${params.type === "orders" && params.includeCancelled ? " · cancelled orders included" : params.type !== "inventory" ? " · cancelled orders excluded" : ""}` : `Snapshot as of ${iso(new Date())}`,
  };
}
