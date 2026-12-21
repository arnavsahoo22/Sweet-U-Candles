// Price, discount, tax and delivery-fee rules. Used by the cart, the budget tracker, checkout
// (on the server, as the authoritative recalculation) and order modification.

import { applyBps, roundHalfUp } from "./money";
import type { FulfillmentMethod } from "./constants";

export interface PricedLine {
  productId: string | null; // null for custom blends
  unitPriceCents: number;
  quantity: number;
}

export interface PromotionRule {
  code: string;
  type: "PERCENT" | "FIXED" | string;
  percentBps: number | null;
  amountCents: number | null;
  minSubtotalCents: number;
  productId: string | null;
  productName?: string | null;
  startsAt: Date | null;
  expiresAt: Date | null;
  usageLimit: number | null;
  usedCount: number;
  active: boolean;
}

export interface PricingSettings {
  taxRateBps: number;
  deliveryFeeCents: number;
  freeDeliveryThresholdCents: number;
}

export type PromotionCheck = { ok: true; discountCents: number } | { ok: false; reason: string };

export function lineTotal(line: PricedLine): number {
  return line.unitPriceCents * line.quantity;
}

export function subtotalOf(lines: PricedLine[]): number {
  return lines.reduce((sum, line) => sum + lineTotal(line), 0);
}

/** Checks every promotion rule in a fixed order so customers get the most useful reason. */
export function evaluatePromotion(promotion: PromotionRule, lines: PricedLine[], now: Date): PromotionCheck {
  if (!promotion.active) return { ok: false, reason: "This code is no longer active." };
  if (promotion.startsAt && now < promotion.startsAt) return { ok: false, reason: "This code is not valid yet." };
  if (promotion.expiresAt && now > promotion.expiresAt) return { ok: false, reason: "This code has expired." };
  if (promotion.usageLimit !== null && promotion.usedCount >= promotion.usageLimit) {
    return { ok: false, reason: "This code has reached its usage limit." };
  }
  const subtotal = subtotalOf(lines);
  if (subtotal < promotion.minSubtotalCents) {
    const needed = ((promotion.minSubtotalCents - subtotal) / 100).toFixed(2);
    return { ok: false, reason: `Add $${needed} more to use this code.` };
  }
  const eligibleBase = promotion.productId
    ? subtotalOf(lines.filter((line) => line.productId === promotion.productId))
    : subtotal;
  if (eligibleBase === 0) {
    return { ok: false, reason: `This code applies only to ${promotion.productName ?? "a specific candle"}.` };
  }
  let discount = 0;
  if (promotion.type === "PERCENT") discount = applyBps(eligibleBase, promotion.percentBps ?? 0);
  else if (promotion.type === "FIXED") discount = Math.min(promotion.amountCents ?? 0, eligibleBase);
  discount = Math.max(0, Math.min(discount, eligibleBase));
  if (discount === 0) return { ok: false, reason: "This code does not reduce your order." };
  return { ok: true, discountCents: discount };
}

export interface OrderTotals {
  subtotalCents: number;
  discountCents: number;
  deliveryFeeCents: number;
  taxCents: number;
  totalCents: number;
  promotionError: string | null;
}

/**
 * subtotal − discount = discounted merchandise (taxable)
 * tax = taxable × tax rate (rounded half-up to the cent)
 * delivery fee is waived when discounted merchandise reaches the free-delivery threshold
 * total = taxable + tax + delivery fee
 */
export function computeOrderTotals(input: {
  lines: PricedLine[];
  promotion: PromotionRule | null;
  fulfillment: FulfillmentMethod;
  settings: PricingSettings;
  now: Date;
}): OrderTotals {
  const subtotalCents = subtotalOf(input.lines);
  let discountCents = 0;
  let promotionError: string | null = null;
  if (input.promotion) {
    const check = evaluatePromotion(input.promotion, input.lines, input.now);
    if (check.ok) discountCents = check.discountCents;
    else promotionError = check.reason;
  }
  const taxable = subtotalCents - discountCents;
  const deliveryFeeCents =
    input.fulfillment === "DELIVERY" && subtotalCents > 0 && taxable < input.settings.freeDeliveryThresholdCents
      ? input.settings.deliveryFeeCents
      : 0;
  const taxCents = applyBps(taxable, input.settings.taxRateBps);
  return {
    subtotalCents,
    discountCents,
    deliveryFeeCents,
    taxCents,
    totalCents: taxable + taxCents + deliveryFeeCents,
    promotionError,
  };
}

/** Custom candle price = base price + Σ (ingredient share × ingredient premium). */
export function customCandlePrice(basePriceCents: number, components: { pct: number; premiumCents: number }[]): {
  basePriceCents: number;
  premiumCents: number;
  totalCents: number;
} {
  const premiumCents = roundHalfUp(components.reduce((sum, c) => sum + (c.pct * c.premiumCents) / 100, 0));
  return { basePriceCents, premiumCents, totalCents: basePriceCents + premiumCents };
}
