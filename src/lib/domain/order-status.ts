// Order fulfillment state machine.
//
//   PLACED → CONFIRMED → PREPARING → READY (pickup) ──→ COMPLETED
//                                  └→ SHIPPED (delivery) ┘
//   PLACED / CONFIRMED / PREPARING → CANCELLED
//
// Customers may cancel while PLACED or CONFIRMED and may edit fulfillment details while PLACED.
// The business may cancel up to PREPARING. Nothing leaves COMPLETED or CANCELLED.

import type { FulfillmentMethod, OrderStatus } from "./constants";

const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PLACED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PREPARING", "CANCELLED"],
  PREPARING: ["READY", "SHIPPED", "CANCELLED"],
  READY: ["COMPLETED"],
  SHIPPED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

export const STATUS_LABELS: Record<OrderStatus, string> = {
  PLACED: "Placed",
  CONFIRMED: "Confirmed",
  PREPARING: "Preparing",
  READY: "Ready for pickup",
  SHIPPED: "Shipped",
  COMPLETED: "Completed",
  CANCELLED: "Cancelled",
};

export function isOrderStatus(value: string): value is OrderStatus {
  return value in TRANSITIONS;
}

export function nextStatuses(from: OrderStatus, method: FulfillmentMethod): OrderStatus[] {
  return TRANSITIONS[from].filter((to) => {
    if (to === "READY") return method === "PICKUP";
    if (to === "SHIPPED") return method === "DELIVERY";
    return true;
  });
}

export function canTransition(from: string, to: string, method: FulfillmentMethod): boolean {
  if (!isOrderStatus(from) || !isOrderStatus(to)) return false;
  return nextStatuses(from, method).includes(to);
}

export function customerCanCancel(status: string): boolean {
  return status === "PLACED" || status === "CONFIRMED";
}

export function customerCanModify(status: string): boolean {
  return status === "PLACED";
}

export function adminCanCancel(status: string): boolean {
  return status === "PLACED" || status === "CONFIRMED" || status === "PREPARING";
}

/** Custom candles are poured once PREPARING begins, so only earlier cancellations restore materials. */
export function restoresCustomMaterials(statusAtCancellation: string): boolean {
  return statusAtCancellation === "PLACED" || statusAtCancellation === "CONFIRMED";
}


/** Status changes that move finished goods out of the building. */
export function isFulfillmentStatus(status: string): boolean {
  return status === "READY" || status === "SHIPPED";
}

export type AdminStatusGroup = "ALL" | "PENDING" | "PREPARING" | "FULFILLED" | "CANCELLED";

export const ADMIN_STATUS_GROUPS: Record<Exclude<AdminStatusGroup, "ALL">, OrderStatus[]> = {
  PENDING: ["PLACED", "CONFIRMED"],
  PREPARING: ["PREPARING"],
  FULFILLED: ["READY", "SHIPPED", "COMPLETED"],
  CANCELLED: ["CANCELLED"],
};

export function isOpenStatus(status: string): boolean {
  return status === "PLACED" || status === "CONFIRMED" || status === "PREPARING" || status === "READY" || status === "SHIPPED";
}

/** Steps shown on the customer tracking timeline for a given fulfillment method. */
export function timelineSteps(method: FulfillmentMethod): OrderStatus[] {
  return ["PLACED", "CONFIRMED", "PREPARING", method === "PICKUP" ? "READY" : "SHIPPED", "COMPLETED"];
}
