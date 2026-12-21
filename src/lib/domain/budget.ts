// Budget mode: a customer-chosen spending ceiling (a shopping preference, not a payment limit).
// Spending is measured with the same totals function as checkout, so discounts, tax and
// delivery fees are always counted consistently.

import { computeOrderTotals, type PricedLine, type PricingSettings, type PromotionRule } from "./pricing";
import type { FulfillmentMethod } from "./constants";

export const MAX_BUDGET_CENTS = 1_000_000; // $10,000 sanity ceiling

export interface BudgetStatus {
  active: boolean;
  budgetCents: number;
  spentCents: number;
  remainingCents: number;
  overBy: number;
  usedFraction: number;
}

export function validateBudget(cents: unknown): { ok: true; cents: number } | { ok: false; reason: string } {
  if (typeof cents !== "number" || !Number.isFinite(cents)) return { ok: false, reason: "Enter a budget amount." };
  if (!Number.isInteger(cents)) return { ok: false, reason: "Budgets are stored in whole cents." };
  if (cents <= 0) return { ok: false, reason: "Your budget must be more than $0." };
  if (cents > MAX_BUDGET_CENTS) return { ok: false, reason: "Please enter a budget under $10,000." };
  return { ok: true, cents };
}

export function budgetStatus(budgetCents: number | null, spentCents: number): BudgetStatus {
  if (!budgetCents || budgetCents <= 0) {
    return { active: false, budgetCents: 0, spentCents, remainingCents: 0, overBy: 0, usedFraction: 0 };
  }
  const remaining = budgetCents - spentCents;
  return {
    active: true,
    budgetCents,
    spentCents,
    remainingCents: Math.max(0, remaining),
    overBy: Math.max(0, -remaining),
    usedFraction: Math.min(1, spentCents / budgetCents),
  };
}

export interface BudgetContext {
  lines: PricedLine[];
  promotion: PromotionRule | null;
  fulfillment: FulfillmentMethod;
  settings: PricingSettings;
  now: Date;
}

/** How much the estimated order total would rise if `quantity` of this item were added. */
export function marginalCost(context: BudgetContext, addition: PricedLine): number {
  const before = computeOrderTotals(context).totalCents;
  const after = computeOrderTotals({ ...context, lines: [...context.lines, addition] }).totalCents;
  return after - before;
}

export function fitsInBudget(budgetCents: number | null, context: BudgetContext, addition: PricedLine): boolean {
  if (!budgetCents) return true;
  const total = computeOrderTotals({ ...context, lines: [...context.lines, addition] }).totalCents;
  return total <= budgetCents;
}
