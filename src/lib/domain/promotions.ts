// Promotion lifecycle as the admin sees it. Checkout uses evaluatePromotion (pricing.ts);
// this module only labels a promotion's state and describes its discount in plain words.

import { formatCents } from "./money";

export type PromotionState = "ACTIVE" | "SCHEDULED" | "EXPIRED" | "USED_UP" | "PAUSED";

export interface PromotionStateInput {
  active: boolean;
  startsAt: Date | null;
  expiresAt: Date | null;
  usageLimit: number | null;
  usedCount: number; // non-voided redemptions only
}

/** Order matters: a paused code reads "Paused" even if it has also expired, so the admin knows why. */
export function promotionState(promotion: PromotionStateInput, now: Date): PromotionState {
  if (!promotion.active) return "PAUSED";
  if (promotion.expiresAt && now > promotion.expiresAt) return "EXPIRED";
  if (promotion.usageLimit !== null && promotion.usedCount >= promotion.usageLimit) return "USED_UP";
  if (promotion.startsAt && now < promotion.startsAt) return "SCHEDULED";
  return "ACTIVE";
}

export const PROMOTION_STATE_LABELS: Record<PromotionState, string> = {
  ACTIVE: "Active",
  SCHEDULED: "Scheduled",
  EXPIRED: "Expired",
  USED_UP: "Limit reached",
  PAUSED: "Paused",
};

export function isRedeemable(state: PromotionState): boolean {
  return state === "ACTIVE";
}

export function describeDiscount(promotion: { type: string; percentBps: number | null; amountCents: number | null; minSubtotalCents: number; productName?: string | null }): string {
  const amount = promotion.type === "PERCENT" ? `${(promotion.percentBps ?? 0) / 100}% off` : `${formatCents(promotion.amountCents ?? 0)} off`;
  const scope = promotion.productName ? ` ${promotion.productName}` : "";
  const minimum = promotion.minSubtotalCents > 0 ? ` orders over ${formatCents(promotion.minSubtotalCents)}` : "";
  if (scope && minimum) return `${amount}${scope}, on${minimum}`;
  if (scope) return `${amount}${scope}`;
  if (minimum) return `${amount}${minimum}`;
  return `${amount} any order`;
}
