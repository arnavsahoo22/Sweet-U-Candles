import { describe, expect, it } from "vitest";
import { computeOrderTotals, customCandlePrice, evaluatePromotion, type PromotionRule } from "@/lib/domain/pricing";
import { budgetStatus, fitsInBudget, marginalCost, validateBudget } from "@/lib/domain/budget";
import { applyBps, roundHalfUp, parseDollarsToCents } from "@/lib/domain/money";

const settings = { taxRateBps: 700, deliveryFeeCents: 800, freeDeliveryThresholdCents: 7500 };
const now = new Date("2026-12-01T12:00:00Z");
const promo = (over: Partial<PromotionRule> = {}): PromotionRule => ({
  code: "TEST", type: "PERCENT", percentBps: 1000, amountCents: null, minSubtotalCents: 0, productId: null,
  startsAt: null, expiresAt: null, usageLimit: null, usedCount: 0, active: true, ...over,
});
const lines = [
  { productId: "p1", unitPriceCents: 2800, quantity: 1 },
  { productId: "p2", unitPriceCents: 3600, quantity: 1 },
];

describe("money", () => {
  it("rounds half up deterministically", () => {
    expect(roundHalfUp(2.5)).toBe(3);
    expect(roundHalfUp(2.4999999999)).toBe(3);
    expect(roundHalfUp(-2.5)).toBe(-3);
    expect(applyBps(1999, 700)).toBe(140); // 139.93
    expect(parseDollarsToCents("$12.5")).toBe(1250);
    expect(parseDollarsToCents("12.555")).toBeNull();
    expect(parseDollarsToCents("-4")).toBeNull();
  });
});

describe("order totals", () => {
  it("computes subtotal, tax and total for pickup", () => {
    const t = computeOrderTotals({ lines, promotion: null, fulfillment: "PICKUP", settings, now });
    expect(t).toMatchObject({ subtotalCents: 6400, discountCents: 0, deliveryFeeCents: 0, taxCents: 448, totalCents: 6848 });
  });
  it("adds a delivery fee below the free-delivery threshold", () => {
    const t = computeOrderTotals({ lines, promotion: null, fulfillment: "DELIVERY", settings, now });
    expect(t.deliveryFeeCents).toBe(800);
    expect(t.totalCents).toBe(6400 + 448 + 800);
  });
  it("waives delivery at the threshold and taxes the discounted amount", () => {
    const big = [{ productId: "p1", unitPriceCents: 4000, quantity: 2 }];
    const t = computeOrderTotals({ lines: big, promotion: promo(), fulfillment: "DELIVERY", settings, now });
    expect(t.discountCents).toBe(800);
    expect(t.deliveryFeeCents).toBe(800); // 7200 after discount < 7500
    expect(t.taxCents).toBe(504);
  });
  it("prices custom candles from base price plus ingredient premiums", () => {
    expect(customCandlePrice(3200, [{ pct: 50, premiumCents: 200 }, { pct: 50, premiumCents: 0 }]).totalCents).toBe(3300);
  });
});

describe("promotions", () => {
  it("applies percentage and fixed discounts", () => {
    expect(evaluatePromotion(promo(), lines, now)).toEqual({ ok: true, discountCents: 640 });
    expect(evaluatePromotion(promo({ type: "FIXED", amountCents: 500, percentBps: null }), lines, now)).toEqual({ ok: true, discountCents: 500 });
  });
  it("never discounts more than the eligible amount", () => {
    expect(evaluatePromotion(promo({ type: "FIXED", amountCents: 99999, percentBps: null }), lines, now)).toEqual({ ok: true, discountCents: 6400 });
  });
  it("limits product-specific codes to that product", () => {
    expect(evaluatePromotion(promo({ productId: "p2", percentBps: 1500 }), lines, now)).toEqual({ ok: true, discountCents: 540 });
    const result = evaluatePromotion(promo({ productId: "p9", productName: "Rose Garden" }), lines, now);
    expect(result).toEqual({ ok: false, reason: "This code applies only to Rose Garden." });
  });
  it("rejects expired, future, inactive, exhausted and below-minimum codes", () => {
    expect(evaluatePromotion(promo({ expiresAt: new Date("2026-11-01") }), lines, now)).toMatchObject({ ok: false, reason: "This code has expired." });
    expect(evaluatePromotion(promo({ startsAt: new Date("2027-01-01") }), lines, now)).toMatchObject({ ok: false });
    expect(evaluatePromotion(promo({ active: false }), lines, now)).toMatchObject({ ok: false });
    expect(evaluatePromotion(promo({ usageLimit: 5, usedCount: 5 }), lines, now)).toMatchObject({ ok: false, reason: "This code has reached its usage limit." });
    expect(evaluatePromotion(promo({ minSubtotalCents: 10000 }), lines, now)).toMatchObject({ ok: false, reason: "Add $36.00 more to use this code." });
  });
});

describe("budget", () => {
  const context = { lines, promotion: null, fulfillment: "PICKUP" as const, settings, now };
  it("reports remaining budget and overruns", () => {
    expect(budgetStatus(8000, 6848)).toMatchObject({ active: true, remainingCents: 1152, overBy: 0 });
    expect(budgetStatus(6000, 6848)).toMatchObject({ remainingCents: 0, overBy: 848 });
    expect(budgetStatus(null, 500).active).toBe(false);
  });
  it("includes tax in the cost of an extra item", () => {
    expect(marginalCost(context, { productId: "p3", unitPriceCents: 1000, quantity: 1 })).toBe(1070);
    expect(fitsInBudget(7918, context, { productId: "p3", unitPriceCents: 1000, quantity: 1 })).toBe(true);
    expect(fitsInBudget(7917, context, { productId: "p3", unitPriceCents: 1000, quantity: 1 })).toBe(false);
  });
  it("validates budget amounts", () => {
    expect(validateBudget(0).ok).toBe(false);
    expect(validateBudget(-100).ok).toBe(false);
    expect(validateBudget(12.5).ok).toBe(false);
    expect(validateBudget(5000).ok).toBe(true);
  });
});
