import { describe, expect, it } from "vitest";
import { computeCostBreakdown, grossMargin, materialCapacity, recommendedPrice, type CostMaterialInput } from "@/lib/domain/costing";
import { customMaterialNeeds, findShortfalls, planCancellation, stockLimitedMaxPct, availableToSell } from "@/lib/domain/inventory";
import { backtest, bucketWeekly, dampenOutliers, forecastAhead, forecastProduct, planRestock, weightedMovingAverage } from "@/lib/domain/forecast";
import { buildAudience, renderTemplate, type CrmCustomer } from "@/lib/domain/crm";
import { canTransition, customerCanCancel, nextStatuses, restoresCustomMaterials } from "@/lib/domain/order-status";
import { normalizeProfile } from "@/lib/domain/fragrance";
import { toBaseUnit } from "@/lib/domain/units";
import { searchCatalog, DEFAULT_FILTERS, type CatalogProduct } from "@/lib/domain/catalog-search";

const material = (over: Partial<CostMaterialInput>): CostMaterialInput => ({
  materialId: "m", name: "Material", component: "WAX", baseUnit: "g", requiredQuantity: 1, requiredUnit: "g",
  unitCostMicros: 0, availableQuantity: 0, lowStockThreshold: 0, supplierName: "S", leadTimeDays: 7, ...over,
});

describe("cost breakdown", () => {
  const materials = [
    material({ materialId: "wax", component: "WAX", requiredQuantity: 200, unitCostMicros: 5500, availableQuantity: 20000 }), // $1.10
    material({ materialId: "jar", component: "CONTAINER", baseUnit: "each", requiredQuantity: 1, requiredUnit: "each", unitCostMicros: 2_100_000, availableQuantity: 30 }),
    material({ materialId: "oil", component: "FRAGRANCE", requiredQuantity: 16, unitCostMicros: 90_000, availableQuantity: 400, lowStockThreshold: 500 }), // $1.44
  ];
  const result = computeCostBreakdown(materials, { laborCostCents: 400, overheadCents: 150, sellingPriceCents: 2800, targetMarginBps: 6000 });
  it("sums material and manufacturing cost", () => {
    expect(result.materialCostCents).toBe(110 + 210 + 144);
    expect(result.manufacturingCostCents).toBe(464 + 550);
    expect(result.grossProfitCents).toBe(2800 - 1014);
    expect(result.grossMargin).toBeCloseTo(1786 / 2800);
    expect(result.recommendedPriceCents).toBe(2535);
  });
  it("finds the limiting material and capacity", () => {
    expect(result.capacity).toBe(25); // 400 g oil / 16 g
    expect(result.limitingMaterialId).toBe("oil");
    expect(result.components.find((c) => c.component === "FRAGRANCE")?.isLowStock).toBe(true);
    const shares = result.components.reduce((s, c) => s + c.shareOfMaterialCost, 0);
    expect(shares).toBeCloseTo(1);
  });
  it("guards against division by zero and invalid margins", () => {
    expect(grossMargin(0, 500)).toBeNull();
    expect(recommendedPrice(1000, 10_000)).toBeNull();
    expect(recommendedPrice(1000, 0)).toBe(1000);
    expect(materialCapacity(10, 0)).toBe(Number.POSITIVE_INFINITY);
    expect(materialCapacity(-3, 2)).toBe(0);
    const bad = computeCostBreakdown(materials, { laborCostCents: -1, overheadCents: 0, sellingPriceCents: 0, targetMarginBps: 12000 });
    expect(bad.errors.length).toBe(3);
  });
  it("normalizes units before costing", () => {
    expect(toBaseUnit(0.2, "kg", "g")).toBe(200);
    expect(() => toBaseUnit(1, "each", "g")).toThrow();
    const kg = computeCostBreakdown([material({ requiredQuantity: 0.2, requiredUnit: "kg", unitCostMicros: 5500, availableQuantity: 1000 })], { laborCostCents: 0, overheadCents: 0, sellingPriceCents: 100, targetMarginBps: 0 });
    expect(kg.materialCostCents).toBe(110);
    expect(kg.capacity).toBe(5);
  });
});

describe("inventory policy", () => {
  const formulation = { waxGrams: 200, fragranceLoadBps: 800, waxMaterialId: "wax", containerMaterialId: "jar", wickMaterialId: "wick", lidMaterialId: "lid", labelMaterialId: "label" };
  it("computes custom candle material needs", () => {
    const needs = customMaterialNeeds([{ materialId: "oil-v", pct: 75 }, { materialId: "oil-l", pct: 25 }], formulation, 2);
    expect(needs.find((n) => n.materialId === "wax")?.quantity).toBe(400);
    expect(needs.find((n) => n.materialId === "oil-v")?.quantity).toBe(24); // 16 g × 75% × 2
    expect(needs.find((n) => n.materialId === "jar")?.quantity).toBe(2);
    expect(findShortfalls(needs, new Map([["wax", 100]])).length).toBe(needs.length);
    expect(stockLimitedMaxPct(8, formulation)).toBe(50);
  });
  it("restores only what an order still holds", () => {
    const ledger = [
      { variantId: "v1", materialId: null, type: "RESERVE", quantityDelta: 0, reservedDelta: 3 },
      { variantId: null, materialId: "wax", type: "CONSUME", quantityDelta: -200, reservedDelta: 0 },
      { variantId: null, materialId: "oil", type: "CONSUME", quantityDelta: -16, reservedDelta: 0 },
    ];
    expect(planCancellation(ledger, true)).toEqual({
      releases: [{ variantId: "v1", quantity: 3 }],
      restores: [{ materialId: "wax", quantity: 200 }, { materialId: "oil", quantity: 16 }],
    });
    expect(planCancellation(ledger, false).restores).toEqual([]);
    const already = [...ledger, { variantId: "v1", materialId: null, type: "RELEASE", quantityDelta: 0, reservedDelta: -3 }, { variantId: null, materialId: "wax", type: "RESTORE", quantityDelta: 200, reservedDelta: 0 }];
    expect(planCancellation(already, true)).toEqual({ releases: [], restores: [{ materialId: "oil", quantity: 16 }] });
    expect(availableToSell({ stockOnHand: 5, stockReserved: 7 })).toBe(0);
  });
});

describe("forecasting", () => {
  it("applies the 0.5/0.3/0.2 weights", () => {
    expect(weightedMovingAverage([10, 20, 30])).toBeCloseTo(0.2 * 10 + 0.3 * 20 + 0.5 * 30);
    expect(weightedMovingAverage([10, 20])).toBeCloseTo((0.3 * 10 + 0.5 * 20) / 0.8);
    expect(weightedMovingAverage([])).toBeNull();
    expect(forecastAhead([0, 0, 0], 3)).toEqual([0, 0, 0]);
  });
  it("buckets complete weeks including zero weeks", () => {
    const now = new Date("2026-12-16T12:00:00Z"); // Wednesday
    const series = bucketWeekly([{ date: new Date("2026-11-24T10:00:00Z"), quantity: 2 }, { date: new Date("2026-12-15T10:00:00Z"), quantity: 9 }], new Date("2026-11-23T00:00:00Z"), now);
    expect(series.values).toEqual([2, 0, 0]); // the current week is excluded
  });
  it("caps outliers and backtests without future data", () => {
    const { values, cappedIndexes } = dampenOutliers([5, 6, 5, 7, 6, 60, 5]);
    expect(cappedIndexes).toEqual([5]);
    expect(values[5]).toBeLessThan(60);
    const result = backtest([10, 10, 10, 13])!;
    expect(result.points).toEqual([{ index: 3, actual: 13, predicted: 10 }]);
    expect(result.meanAbsoluteError).toBeCloseTo(3);
    expect(backtest([1, 2, 3])).toBeNull();
  });
  it("labels new products and plans restocking", () => {
    const now = new Date("2026-12-16T12:00:00Z");
    expect(forecastProduct([], now, now, 4).quality).toBe("NEW_PRODUCT");
    const plan = planRestock({ available: 10, weeklyForecast: [5, 5, 5, 5], leadTimeDays: 14, safetyStockWeeks: 1, now });
    expect(plan.expectedUnits).toBe(20);
    expect(plan.safetyStockUnits).toBe(5);
    expect(plan.reorderPoint).toBe(15);
    expect(plan.recommendedQuantity).toBe(15);
    expect(plan.stockoutDate?.toISOString().slice(0, 10)).toBe("2026-12-30");
    expect(plan.reorderDate?.getTime()).toBe(now.getTime()); // already below the reorder point
  });
});

describe("Smart CRM", () => {
  const productProfile = normalizeProfile({ floral: 1 });
  const customer = (id: string, over: Partial<CrmCustomer>): CrmCustomer => ({
    userId: id, name: id, email: `${id}@example.com`, marketingConsent: true, unsubscribedAt: null,
    profile: normalizeProfile({ floral: 1 }), totalSpentCents: 0, orderCount: 0, ...over,
  });
  const customers = [
    customer("a", {}),
    customer("b", { profile: normalizeProfile({ floral: 1, woody: 1 }) }),
    customer("c", { marketingConsent: false }),
    customer("d", { unsubscribedAt: new Date() }),
    customer("e", { profile: null }),
  ];
  it("excludes customers without consent, unsubscribed or without a profile", () => {
    const result = buildAudience(productProfile, customers, 0);
    expect(result.eligible.map((c) => c.userId)).toEqual(["a", "b"]);
    expect(result.excluded).toEqual({ NO_CONSENT: 1, UNSUBSCRIBED: 1, NO_PROFILE: 1 });
  });
  it("threshold changes the audience", () => {
    expect(buildAudience(productProfile, customers, 40).audience).toHaveLength(2);
    expect(buildAudience(productProfile, customers, 80).audience.map((c) => c.userId)).toEqual(["a"]);
    expect(buildAudience(productProfile, customers, 80).averageScore).toBeCloseTo(100);
  });
  it("renders message templates", () => {
    expect(renderTemplate("Hi {firstName}, {productName} is a {match} match. Use {code}.", { firstName: "Ana", productName: "Rose", match: 91.6, code: "ROSE10" })).toBe("Hi Ana, Rose is a 92% match. Use ROSE10.");
  });
});

describe("order state machine", () => {
  it("allows only valid transitions", () => {
    expect(canTransition("PLACED", "CONFIRMED", "PICKUP")).toBe(true);
    expect(canTransition("PLACED", "COMPLETED", "PICKUP")).toBe(false);
    expect(canTransition("PREPARING", "SHIPPED", "PICKUP")).toBe(false);
    expect(canTransition("COMPLETED", "CANCELLED", "PICKUP")).toBe(false);
    expect(nextStatuses("PREPARING", "DELIVERY")).toEqual(["SHIPPED", "CANCELLED"]);
    expect(customerCanCancel("PREPARING")).toBe(false);
    expect(restoresCustomMaterials("CONFIRMED")).toBe(true);
    expect(restoresCustomMaterials("PREPARING")).toBe(false);
  });
});

describe("catalog search", () => {
  const product = (over: Partial<CatalogProduct>): CatalogProduct => ({
    id: "x", slug: "x", name: "X", tagline: "", description: "", family: "FLORAL", notes: [], profile: normalizeProfile({ floral: 1 }),
    variants: [{ id: "v", label: "Classic Jar", sizeOz: 8, priceCents: 2800, available: 5 }], unitsSold: 0, featured: false, createdAt: "2026-01-01", ...over,
  });
  const products = [
    product({ id: "1", name: "Lavender Haze", notes: ["Lavender", "Bergamot"], unitsSold: 50 }),
    product({ id: "2", name: "Cedar Cabin", family: "WOODY", notes: ["Cedarwood"], profile: normalizeProfile({ woody: 1 }), variants: [{ id: "v2", label: "Grand Jar", sizeOz: 14, priceCents: 3800, available: 0 }] }),
    product({ id: "3", name: "Vanilla Hearth", family: "SWEET", notes: ["Vanilla", "Lavender"], profile: normalizeProfile({ sweet: 1 }), unitsSold: 80 }),
  ];
  it("searches names and notes with relevance ordering", () => {
    const results = searchCatalog(products, { ...DEFAULT_FILTERS, query: "lavender" }, null);
    expect(results.map((r) => r.product.id)).toEqual(["1", "3"]);
  });
  it("filters by family, price, availability, size and budget", () => {
    expect(searchCatalog(products, { ...DEFAULT_FILTERS, families: ["WOODY"] }, null)).toHaveLength(1);
    expect(searchCatalog(products, { ...DEFAULT_FILTERS, availability: "in-stock" }, null).map((r) => r.product.id)).not.toContain("2");
    expect(searchCatalog(products, { ...DEFAULT_FILTERS, maxPriceCents: 3000 }, null)).toHaveLength(2);
    expect(searchCatalog(products, { ...DEFAULT_FILTERS, sizes: ["Grand Jar"] }, null)).toHaveLength(1);
    expect(searchCatalog(products, { ...DEFAULT_FILTERS, withinBudgetCents: 2000 }, null)).toHaveLength(0);
  });
  it("sorts by price, popularity and ScentDNA match", () => {
    expect(searchCatalog(products, { ...DEFAULT_FILTERS, sort: "price-desc" }, null)[0].product.id).toBe("2");
    expect(searchCatalog(products, { ...DEFAULT_FILTERS, sort: "popular" }, null)[0].product.id).toBe("3");
    const matched = searchCatalog(products, { ...DEFAULT_FILTERS, sort: "match", minMatch: 50 }, normalizeProfile({ woody: 1 }));
    expect(matched.map((r) => r.product.id)).toEqual(["2"]);
  });
});
