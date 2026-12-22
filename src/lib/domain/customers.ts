// Customer directory logic: lifetime figures and the segments the admin can filter by.
// Pure functions so the same rules drive the directory, the customer page and the tests.

const DAY_MS = 86_400_000;

export interface CustomerOrderFact {
  status: string;
  totalCents: number;
  refundedCents: number;
  placedAt: Date;
}

export interface CustomerSummary {
  orderCount: number; // orders that were not cancelled
  cancelledCount: number;
  spentCents: number; // amount paid on non-cancelled orders, minus simulated refunds
  averageOrderCents: number | null;
  firstOrderAt: Date | null;
  lastOrderAt: Date | null;
}

export function summarizeCustomerOrders(orders: CustomerOrderFact[]): CustomerSummary {
  let orderCount = 0;
  let cancelledCount = 0;
  let spentCents = 0;
  let firstOrderAt: Date | null = null;
  let lastOrderAt: Date | null = null;
  for (const order of orders) {
    if (order.status === "CANCELLED") {
      cancelledCount++;
      continue;
    }
    orderCount++;
    spentCents += Math.max(0, order.totalCents - order.refundedCents);
    if (!firstOrderAt || order.placedAt < firstOrderAt) firstOrderAt = order.placedAt;
    if (!lastOrderAt || order.placedAt > lastOrderAt) lastOrderAt = order.placedAt;
  }
  return { orderCount, cancelledCount, spentCents, averageOrderCents: orderCount ? Math.round(spentCents / orderCount) : null, firstOrderAt, lastOrderAt };
}

export type ConsentState = "OPTED_IN" | "NOT_OPTED_IN" | "UNSUBSCRIBED";

export function consentState(marketingConsent: boolean, unsubscribedAt: Date | null): ConsentState {
  if (unsubscribedAt) return "UNSUBSCRIBED";
  return marketingConsent ? "OPTED_IN" : "NOT_OPTED_IN";
}

export const CONSENT_LABELS: Record<ConsentState, string> = {
  OPTED_IN: "Opted in",
  NOT_OPTED_IN: "Not opted in",
  UNSUBSCRIBED: "Unsubscribed",
};

export const CUSTOMER_SEGMENTS = [
  { value: "all", label: "All" },
  { value: "repeat", label: "Repeat" },
  { value: "new", label: "New" },
  { value: "lapsed", label: "Lapsed" },
  { value: "dna", label: "Has ScentDNA" },
  { value: "marketing", label: "Can be marketed to" },
] as const;
export type CustomerSegment = (typeof CUSTOMER_SEGMENTS)[number]["value"];

export const NEW_CUSTOMER_DAYS = 30;
export const LAPSED_AFTER_DAYS = 60;

export const SEGMENT_HINTS: Record<CustomerSegment, string> = {
  all: "Every registered customer account.",
  repeat: "Two or more orders that were not cancelled.",
  new: `Joined in the last ${NEW_CUSTOMER_DAYS} days.`,
  lapsed: `Has ordered before, but not in the last ${LAPSED_AFTER_DAYS} days.`,
  dna: "Has saved a ScentDNA profile.",
  marketing: "Opted in to marketing and has not unsubscribed.",
};

export interface SegmentInput {
  createdAt: Date;
  hasProfile: boolean;
  consent: ConsentState;
  summary: CustomerSummary;
}

export function inSegment(customer: SegmentInput, segment: CustomerSegment, now: Date): boolean {
  switch (segment) {
    case "all":
      return true;
    case "repeat":
      return customer.summary.orderCount >= 2;
    case "new":
      return now.getTime() - customer.createdAt.getTime() <= NEW_CUSTOMER_DAYS * DAY_MS;
    case "lapsed":
      return customer.summary.lastOrderAt !== null && now.getTime() - customer.summary.lastOrderAt.getTime() > LAPSED_AFTER_DAYS * DAY_MS;
    case "dna":
      return customer.hasProfile;
    case "marketing":
      return customer.consent === "OPTED_IN";
  }
}

export function parseSegment(value: string | undefined): CustomerSegment {
  return CUSTOMER_SEGMENTS.some((s) => s.value === value) ? (value as CustomerSegment) : "all";
}

export const CUSTOMER_SORTS = [
  { value: "recent", label: "Last order" },
  { value: "spent", label: "Lifetime spend" },
  { value: "orders", label: "Orders" },
  { value: "joined", label: "Newest" },
  { value: "name", label: "Name" },
] as const;
export type CustomerSort = (typeof CUSTOMER_SORTS)[number]["value"];

export function parseSort(value: string | undefined): CustomerSort {
  return CUSTOMER_SORTS.some((s) => s.value === value) ? (value as CustomerSort) : "recent";
}

export function compareCustomers<T extends { name: string; createdAt: Date; summary: CustomerSummary }>(sort: CustomerSort) {
  return (a: T, b: T): number => {
    const byName = a.name.localeCompare(b.name);
    switch (sort) {
      case "spent":
        return b.summary.spentCents - a.summary.spentCents || byName;
      case "orders":
        return b.summary.orderCount - a.summary.orderCount || byName;
      case "joined":
        return b.createdAt.getTime() - a.createdAt.getTime() || byName;
      case "name":
        return byName;
      case "recent":
        return (b.summary.lastOrderAt?.getTime() ?? 0) - (a.summary.lastOrderAt?.getTime() ?? 0) || byName;
    }
  };
}
