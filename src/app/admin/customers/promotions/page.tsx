import type { Metadata } from "next";
import { prisma } from "@/lib/server/db";
import { promotionState } from "@/lib/domain/promotions";
import { formatCents } from "@/lib/domain/money";
import { KpiStrip, PageHeader } from "@/components/admin/ui";
import { PromotionsManager, type PromotionRow } from "@/components/admin/customers/promotions-manager";

export const metadata: Metadata = { title: "Promotions" };

export default async function PromotionsPage() {
  const now = new Date();
  const [promotions, products] = await Promise.all([
    prisma.promotion.findMany({
      orderBy: [{ active: "desc" }, { createdAt: "desc" }],
      include: { product: { select: { name: true } }, redemptions: { select: { discountCents: true, voided: true } }, _count: { select: { campaigns: true } } },
    }),
    prisma.product.findMany({ where: { status: { not: "ARCHIVED" } }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  const rows: PromotionRow[] = promotions.map((p) => {
    const live = p.redemptions.filter((r) => !r.voided);
    return {
      id: p.id,
      code: p.code,
      description: p.description,
      type: p.type === "FIXED" ? "FIXED" : "PERCENT",
      percentBps: p.percentBps,
      amountCents: p.amountCents,
      minSubtotalCents: p.minSubtotalCents,
      productId: p.productId,
      productName: p.product?.name ?? null,
      startsAt: p.startsAt?.toISOString() ?? null,
      expiresAt: p.expiresAt?.toISOString() ?? null,
      usageLimit: p.usageLimit,
      active: p.active,
      usedCount: live.length,
      everUsed: p.redemptions.length > 0,
      discountGivenCents: live.reduce((s, r) => s + r.discountCents, 0),
      campaignCount: p._count.campaigns,
      state: promotionState({ ...p, usedCount: live.length }, now),
    };
  });
  const uses = rows.reduce((s, r) => s + r.usedCount, 0);
  const given = rows.reduce((s, r) => s + r.discountGivenCents, 0);

  return (
    <div>
      <PageHeader title="Promotions" description="Discount codes for the storefront. Uses count only orders that were not cancelled." />
      <KpiStrip
        items={[
          { label: "Live now", value: String(rows.filter((r) => r.state === "ACTIVE").length), testId: "kpi-live-promos" },
          { label: "Scheduled", value: String(rows.filter((r) => r.state === "SCHEDULED").length) },
          { label: "Paused or ended", value: String(rows.filter((r) => r.state !== "ACTIVE" && r.state !== "SCHEDULED").length) },
          { label: "Total uses", value: uses.toLocaleString("en-US") },
          { label: "Discount given", value: formatCents(given) },
          { label: "Average per use", value: uses ? formatCents(Math.round(given / uses)) : "—" },
        ]}
      />
      <div className="mt-6">
        <PromotionsManager rows={rows} products={products} />
      </div>
    </div>
  );
}
