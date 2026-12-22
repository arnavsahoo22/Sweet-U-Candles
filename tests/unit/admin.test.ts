import { describe, expect, it } from "vitest";
import { bucketStart, familyBreakdown, orderNetSales, percentChange, pickGranularity, productPerformance, resolveRange, salesMetrics, salesSeries, type OrderFact } from "@/lib/domain/analytics";
import { csvEscape, toCsv } from "@/lib/domain/csv";
import { compareCustomers, consentState, inSegment, parseSegment, summarizeCustomerOrders, type SegmentInput } from "@/lib/domain/customers";
import { describeDiscount, promotionState } from "@/lib/domain/promotions";

const DAY = 86_400_000;

function order(partial: Partial<OrderFact> & { id: string; placedAt: Date }): OrderFact {
  return {
    status: "COMPLETED",
    userId: "u1",
    subtotalCents: 10_000,
    discountCents: 0,
    taxCents: 700,
    deliveryFeeCents: 0,
    totalCents: 10_700,
    refundedCents: 0,
    costOfGoodsCents: 4_000,
    items: [{ kind: "STANDARD", productId: "p1", name: "Lavender Haze", family: "FLORAL", quantity: 2, lineTotalCents: 10_000, unitCostCents: 2_000 }],
    ...partial,
  };
}

describe("sales analytics", () => {
  const monday = new Date(Date.UTC(2026, 11, 14, 15)); // Monday 14 Dec 2026
  const orders: OrderFact[] = [
    order({ id: "a", placedAt: monday }),
    order({ id: "b", placedAt: new Date(monday.getTime() + DAY), discountCents: 1_000, refundedCents: 2_000, userId: null }),
    order({ id: "c", placedAt: new Date(monday.getTime() + 2 * DAY), status: "CANCELLED" }),
  ];

  it("defines net sales as subtotal minus discounts and refunds, never below zero", () => {
    expect(orderNetSales(orders[0])).toBe(10_000);
    expect(orderNetSales(orders[1])).toBe(7_000);
    expect(orderNetSales(order({ id: "x", placedAt: monday, discountCents: 6_000, refundedCents: 9_000 }))).toBe(0);
  });

  it("excludes cancelled orders from every figure", () => {
    const m = salesMetrics(orders);
    expect(m.orders).toBe(2);
    expect(m.cancelledOrders).toBe(1);
    expect(m.grossSalesCents).toBe(20_000);
    expect(m.discountsCents).toBe(1_000);
    expect(m.refundsCents).toBe(2_000);
    expect(m.netSalesCents).toBe(17_000);
    expect(m.cogsCents).toBe(8_000);
    expect(m.grossProfitCents).toBe(9_000);
    expect(m.grossMargin).toBeCloseTo(9_000 / 17_000);
    expect(m.averageOrderCents).toBe(8_500);
    expect(m.units).toBe(4);
    expect(m.customers).toBe(2); // one account, one guest
  });

  it("handles an empty period without dividing by zero", () => {
    const m = salesMetrics([]);
    expect(m.grossMargin).toBeNull();
    expect(m.averageOrderCents).toBeNull();
    expect(percentChange(5, 0)).toBeNull();
    expect(percentChange(150, 100)).toBeCloseTo(0.5);
    expect(percentChange(50, 100)).toBeCloseTo(-0.5);
  });

  it("buckets by Monday-start weeks and calendar months in UTC", () => {
    const sunday = new Date(Date.UTC(2026, 11, 20, 23));
    expect(bucketStart(sunday, "week").toISOString()).toBe("2026-12-14T00:00:00.000Z");
    expect(bucketStart(sunday, "month").toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(pickGranularity(new Date(0), new Date(30 * DAY))).toBe("day");
    expect(pickGranularity(new Date(0), new Date(90 * DAY))).toBe("week");
    expect(pickGranularity(new Date(0), new Date(365 * DAY))).toBe("month");
  });

  it("fills empty buckets with zeros so charts show gaps honestly", () => {
    const series = salesSeries(orders, monday, new Date(monday.getTime() + 4 * DAY), "day");
    expect(series).toHaveLength(5);
    expect(series.map((p) => p.netSalesCents)).toEqual([10_000, 7_000, 0, 0, 0]);
    expect(series.reduce((s, p) => s + p.orders, 0)).toBe(2);
  });

  it("groups product and family performance, with custom blends together", () => {
    const withCustom = [...orders, order({ id: "d", placedAt: monday, items: [{ kind: "CUSTOM", productId: null, name: "My blend", family: "WOODY", quantity: 1, lineTotalCents: 3_800, unitCostCents: 1_400 }] })];
    const perf = productPerformance(withCustom);
    expect(perf.find((p) => p.key === "p1")?.units).toBe(4);
    expect(perf.find((p) => p.key === "custom")?.units).toBe(1);
    expect(familyBreakdown(withCustom).map((f) => f.family).sort()).toEqual(["CUSTOM", "FLORAL"]);
  });

  it("compares a range with the equally long period before it", () => {
    const now = new Date(Date.UTC(2026, 11, 21));
    const r = resolveRange("30d", now);
    expect(r.to.getTime() - r.from.getTime()).toBe(30 * DAY);
    expect(r.previousTo.getTime()).toBe(r.from.getTime());
    expect(resolveRange("nonsense", now).preset).toBe("30d");
  });
});

describe("CSV export", () => {
  it("quotes commas, quotes and line breaks", () => {
    expect(csvEscape("plain")).toBe("plain");
    expect(csvEscape("a,b")).toBe('"a,b"');
    expect(csvEscape('say "hi"')).toBe('"say ""hi"""');
    expect(csvEscape("two\nlines")).toBe('"two\nlines"');
  });

  it("neutralises spreadsheet formulas in text cells", () => {
    expect(csvEscape("=SUM(A1:A9)")).toBe("'=SUM(A1:A9)");
    expect(csvEscape("+1 555")).toBe("'+1 555");
    expect(csvEscape("@cmd")).toBe("'@cmd");
    expect(csvEscape("-2")).toBe("'-2");
    expect(csvEscape(-2)).toBe("-2"); // real numbers stay numeric
  });

  it("writes blanks, booleans and a BOM-prefixed CRLF file", () => {
    expect(csvEscape(null)).toBe("");
    expect(csvEscape(Number.NaN)).toBe("");
    expect(csvEscape(true)).toBe("Yes");
    expect(toCsv(["A", "B"], [[1, "x"]])).toBe("\uFEFFA,B\r\n1,x\r\n");
  });
});

describe("customer directory", () => {
  const now = new Date(Date.UTC(2026, 11, 21));
  const summary = summarizeCustomerOrders([
    { status: "COMPLETED", totalCents: 5_000, refundedCents: 0, placedAt: new Date(now.getTime() - 90 * DAY) },
    { status: "COMPLETED", totalCents: 4_000, refundedCents: 1_000, placedAt: new Date(now.getTime() - 70 * DAY) },
    { status: "CANCELLED", totalCents: 9_999, refundedCents: 9_999, placedAt: new Date(now.getTime() - 2 * DAY) },
  ]);

  it("counts spend net of refunds and ignores cancelled orders", () => {
    expect(summary.orderCount).toBe(2);
    expect(summary.cancelledCount).toBe(1);
    expect(summary.spentCents).toBe(8_000);
    expect(summary.averageOrderCents).toBe(4_000);
    expect(summary.lastOrderAt?.getTime()).toBe(now.getTime() - 70 * DAY);
  });

  it("puts customers in the right segments", () => {
    const c: SegmentInput = { createdAt: new Date(now.getTime() - 100 * DAY), hasProfile: true, consent: "OPTED_IN", summary };
    expect(inSegment(c, "repeat", now)).toBe(true);
    expect(inSegment(c, "lapsed", now)).toBe(true);
    expect(inSegment(c, "new", now)).toBe(false);
    expect(inSegment({ ...c, createdAt: new Date(now.getTime() - 5 * DAY) }, "new", now)).toBe(true);
    expect(inSegment({ ...c, consent: "UNSUBSCRIBED" }, "marketing", now)).toBe(false);
    expect(parseSegment("bogus")).toBe("all");
  });

  it("treats unsubscribing as stronger than the original opt-in", () => {
    expect(consentState(true, null)).toBe("OPTED_IN");
    expect(consentState(true, new Date())).toBe("UNSUBSCRIBED");
    expect(consentState(false, null)).toBe("NOT_OPTED_IN");
  });

  it("sorts by spend with a stable name tie-break", () => {
    const base = { createdAt: now, summary };
    const rows = [{ ...base, name: "Zoe", summary: { ...summary, spentCents: 100 } }, { ...base, name: "Amy", summary: { ...summary, spentCents: 100 } }, { ...base, name: "Max", summary: { ...summary, spentCents: 900 } }];
    expect(rows.sort(compareCustomers("spent")).map((r) => r.name)).toEqual(["Max", "Amy", "Zoe"]);
  });
});

describe("promotion status", () => {
  const now = new Date(Date.UTC(2026, 11, 21));
  const base = { active: true, startsAt: null, expiresAt: null, usageLimit: null, usedCount: 0 };

  it("labels each lifecycle state", () => {
    expect(promotionState(base, now)).toBe("ACTIVE");
    expect(promotionState({ ...base, active: false, expiresAt: new Date(0) }, now)).toBe("PAUSED");
    expect(promotionState({ ...base, expiresAt: new Date(now.getTime() - DAY) }, now)).toBe("EXPIRED");
    expect(promotionState({ ...base, usageLimit: 3, usedCount: 3 }, now)).toBe("USED_UP");
    expect(promotionState({ ...base, startsAt: new Date(now.getTime() + DAY) }, now)).toBe("SCHEDULED");
  });

  it("describes discounts in plain words", () => {
    expect(describeDiscount({ type: "PERCENT", percentBps: 1500, amountCents: null, minSubtotalCents: 0 })).toBe("15% off any order");
    expect(describeDiscount({ type: "FIXED", percentBps: null, amountCents: 500, minSubtotalCents: 4000 })).toBe("$5.00 off orders over $40.00");
    expect(describeDiscount({ type: "PERCENT", percentBps: 1000, amountCents: null, minSubtotalCents: 0, productName: "Lavender Haze" })).toBe("10% off Lavender Haze");
  });
});
