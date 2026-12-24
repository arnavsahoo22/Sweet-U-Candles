import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/server/db";
import { loadCostInputs } from "@/lib/server/costing-service";
import { getSettings } from "@/lib/server/settings";
import { getForecasts } from "@/lib/server/admin/forecasting";
import { availableToSell } from "@/lib/domain/inventory";
import { CostBreakdownClient } from "@/components/admin/products/cost-breakdown";
import { EmptyState } from "@/components/ui/empty-state";
import { localDemoEnabled } from "@/lib/demo/config";
import { getDemoStatus } from "@/lib/server/demo";

export const metadata: Metadata = { title: "Cost breakdown" };

export default async function CostsPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ variant?: string }> }) {
  const { id } = await params;
  const { variant: variantParam } = await searchParams;
  const product = await prisma.product.findUnique({ where: { id }, include: { variants: { orderBy: { sortOrder: "asc" } } } });
  if (!product) notFound();
  if (product.variants.length === 0) return <EmptyState title="No sizes yet">Add a size with its materials on the Details tab to see a cost breakdown.</EmptyState>;
  const variant = product.variants.find((v) => v.id === variantParam) ?? product.variants[0];
  const [loaded, settings, forecasts, usage] = await Promise.all([
    loadCostInputs(variant.id),
    getSettings(),
    getForecasts(),
    prisma.productMaterialRequirement.groupBy({ by: ["materialId"], _count: { variantId: true } }),
  ]);
  if (!loaded) notFound();
  const row = forecasts.products.find((f) => f.productId === product.id);
  const mix = row?.variantMix.find((m) => m.variantId === variant.id);
  const forecastUnits = row && mix ? row.forecast.forecast.reduce((a, b) => a + b, 0) * mix.share : 0;

  return (
    <CostBreakdownClient
      key={variant.id}
      presetKey={product.imagePreset}
      productName={product.name}
      presentation={localDemoEnabled() && (await getDemoStatus()).active}
      variants={product.variants.map((v) => ({ id: v.id, label: v.label, sizeOz: v.sizeOz }))}
      variant={{ id: variant.id, label: variant.label, available: availableToSell(variant) }}
      inputs={loaded.inputs}
      saved={{ priceCents: loaded.priceCents, laborCostCents: loaded.laborCostCents, overheadCents: loaded.overheadCents, targetMarginBps: settings.defaultTargetMarginBps }}
      forecastUnits={Math.round(forecastUnits * 10) / 10}
      horizonWeeks={forecasts.horizonWeeks}
      materialUsage={Object.fromEntries(usage.map((u) => [u.materialId, u._count.variantId]))}
    />
  );
}
