import "server-only";
import type { PromotionRule } from "@/lib/domain/pricing";
import { prisma, type Tx } from "./db";

/** Loads a promotion by code with its live (non-voided) redemption count. */
export async function loadPromotionRule(code: string | null | undefined, db: Tx = prisma): Promise<(PromotionRule & { id: string }) | null> {
  if (!code) return null;
  const promotion = await db.promotion.findUnique({
    where: { code: code.trim().toUpperCase() },
    include: { product: { select: { name: true } }, _count: { select: { redemptions: { where: { voided: false } } } } },
  });
  if (!promotion) return null;
  return {
    id: promotion.id,
    code: promotion.code,
    type: promotion.type,
    percentBps: promotion.percentBps,
    amountCents: promotion.amountCents,
    minSubtotalCents: promotion.minSubtotalCents,
    productId: promotion.productId,
    productName: promotion.product?.name ?? null,
    startsAt: promotion.startsAt,
    expiresAt: promotion.expiresAt,
    usageLimit: promotion.usageLimit,
    usedCount: promotion._count.redemptions,
    active: promotion.active,
  };
}
