import "server-only";
import { prisma } from "../db";
import type { OrderFact } from "@/lib/domain/analytics";

const factSelect = {
  id: true, placedAt: true, status: true, userId: true, subtotalCents: true, discountCents: true, taxCents: true,
  deliveryFeeCents: true, totalCents: true, refundedCents: true, costOfGoodsCents: true,
  items: { select: { kind: true, productId: true, name: true, family: true, quantity: true, lineTotalCents: true, unitCostCents: true } },
} as const;

/** All orders placed in [from, to), shaped for the pure analytics functions. */
export async function loadOrderFacts(from: Date, to: Date): Promise<OrderFact[]> {
  return prisma.order.findMany({ where: { placedAt: { gte: from, lt: to } }, select: factSelect, orderBy: { placedAt: "asc" } });
}

export async function loadAllOrderFacts(): Promise<OrderFact[]> {
  return prisma.order.findMany({ select: factSelect, orderBy: { placedAt: "asc" } });
}
