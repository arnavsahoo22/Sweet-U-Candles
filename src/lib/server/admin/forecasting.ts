import "server-only";
import { prisma } from "../db";
import { customFormulation, getSettings } from "../settings";
import { forecastProduct, planRestock, type ProductForecast, type RestockPlan, type SalePoint } from "@/lib/domain/forecast";
import { availableToSell, customMaterialNeeds } from "@/lib/domain/inventory";
import { toBaseUnit } from "@/lib/domain/units";

export const FORECAST_HORIZON_WEEKS = 4;

export interface ProductForecastRow {
  productId: string;
  name: string;
  slug: string;
  family: string;
  status: string;
  available: number;
  forecast: ProductForecast;
  plan: RestockPlan;
  /** Share of historical units per variant, used to split product demand into materials. */
  variantMix: { variantId: string; label: string; share: number; available: number }[];
}

export interface MaterialPlanRow {
  materialId: string;
  name: string;
  sku: string;
  category: string;
  unit: string;
  onHand: number;
  supplierName: string;
  leadTimeDays: number;
  plan: RestockPlan;
}

/**
 * Demand forecasts for every published product (standard candles only; custom blends are made
 * to order from raw materials and appear in the material plan through their oil usage history).
 */
export async function getForecasts(now = new Date()) {
  const [settings, products, sales, materials] = await Promise.all([
    getSettings(),
    prisma.product.findMany({
      where: { status: "PUBLISHED" },
      include: { variants: { where: { active: true }, include: { requirements: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.orderItem.findMany({
      where: { kind: "STANDARD", productId: { not: null }, order: { status: { not: "CANCELLED" } } },
      select: { productId: true, variantId: true, quantity: true, order: { select: { placedAt: true } } },
    }),
    prisma.material.findMany({ where: { active: true }, include: { supplier: true }, orderBy: { name: "asc" } }),
  ]);
  const customSales = await prisma.orderItem.findMany({
    where: { kind: "CUSTOM", order: { status: { not: "CANCELLED" } } },
    select: { quantity: true, order: { select: { placedAt: true } }, customRecipe: { select: { components: { select: { pct: true, ingredient: { select: { materialId: true } } } } } } },
  });

  const salesByProduct = new Map<string, SalePoint[]>();
  const unitsByVariant = new Map<string, number>();
  for (const sale of sales) {
    const list = salesByProduct.get(sale.productId!) ?? [];
    list.push({ date: sale.order.placedAt, quantity: sale.quantity });
    salesByProduct.set(sale.productId!, list);
    if (sale.variantId) unitsByVariant.set(sale.variantId, (unitsByVariant.get(sale.variantId) ?? 0) + sale.quantity);
  }

  const rows: ProductForecastRow[] = products.map((product) => {
    const points = salesByProduct.get(product.id) ?? [];
    const firstSale = points.reduce<Date | null>((min, p) => (!min || p.date < min ? p.date : min), null);
    const firstAvailable = [product.publishedAt, firstSale, product.createdAt].filter(Boolean).sort((a, b) => a!.getTime() - b!.getTime())[0]!;
    const forecast = forecastProduct(points, firstAvailable, now, FORECAST_HORIZON_WEEKS);
    const available = product.variants.reduce((s, v) => s + availableToSell(v), 0);
    const plan = planRestock({ available, weeklyForecast: forecast.forecast, leadTimeDays: settings.productionLeadDays, safetyStockWeeks: settings.safetyStockWeeks, now });
    const totalUnits = product.variants.reduce((s, v) => s + (unitsByVariant.get(v.id) ?? 0), 0);
    const variantMix = product.variants.map((v) => ({
      variantId: v.id,
      label: v.label,
      share: totalUnits > 0 ? (unitsByVariant.get(v.id) ?? 0) / totalUnits : 1 / product.variants.length,
      available: availableToSell(v),
    }));
    return { productId: product.id, name: product.name, slug: product.slug, family: product.family, status: product.status, available, forecast, plan, variantMix };
  });

  // Raw-material plan: weekly product forecasts × variant mix × bill of materials.
  const weeklyNeed = new Map<string, number[]>();
  for (const row of rows) {
    const product = products.find((p) => p.id === row.productId)!;
    for (const mix of row.variantMix) {
      const variant = product.variants.find((v) => v.id === mix.variantId);
      if (!variant) continue;
      for (const req of variant.requirements) {
        const material = materials.find((m) => m.id === req.materialId);
        if (!material) continue;
        const perUnit = toBaseUnit(req.quantity, req.unit, material.unit);
        const series = weeklyNeed.get(material.id) ?? Array(FORECAST_HORIZON_WEEKS).fill(0);
        row.forecast.forecast.forEach((units, week) => (series[week] += units * mix.share * perUnit));
        weeklyNeed.set(material.id, series);
      }
    }
  }
  // Custom blends: forecast blend units, then use the historical average oil mix per candle.
  let customForecast: ProductForecast | null = null;
  if (customSales.length) {
    const firstCustom = customSales.reduce((min, s) => (s.order.placedAt < min ? s.order.placedAt : min), customSales[0].order.placedAt);
    customForecast = forecastProduct(customSales.map((s) => ({ date: s.order.placedAt, quantity: s.quantity })), firstCustom, now, FORECAST_HORIZON_WEEKS);
    const oilPct = new Map<string, number>();
    let unitCount = 0;
    for (const sale of customSales) {
      for (const c of sale.customRecipe?.components ?? []) oilPct.set(c.ingredient.materialId, (oilPct.get(c.ingredient.materialId) ?? 0) + c.pct * sale.quantity);
      unitCount += sale.quantity;
    }
    const averageMix = [...oilPct.entries()].map(([materialId, total]) => ({ materialId, pct: total / Math.max(1, unitCount) }));
    for (const need of customMaterialNeeds(averageMix, customFormulation(settings), 1)) {
      const series = weeklyNeed.get(need.materialId) ?? Array(FORECAST_HORIZON_WEEKS).fill(0);
      customForecast.forecast.forEach((units, week) => (series[week] += units * need.quantity));
      weeklyNeed.set(need.materialId, series);
    }
  }

  const materialRows: MaterialPlanRow[] = materials
    .filter((m) => weeklyNeed.has(m.id))
    .map((m) => {
      const leadTimeDays = m.leadTimeDays ?? m.supplier.leadTimeDays;
      return {
        materialId: m.id, name: m.name, sku: m.sku, category: m.category, unit: m.unit, onHand: m.quantityOnHand,
        supplierName: m.supplier.name, leadTimeDays,
        plan: planRestock({ available: m.quantityOnHand, weeklyForecast: weeklyNeed.get(m.id)!, leadTimeDays, safetyStockWeeks: settings.safetyStockWeeks, now }),
      };
    });

  return { products: rows, materials: materialRows, customForecast, settings: { safetyStockWeeks: settings.safetyStockWeeks, productionLeadDays: settings.productionLeadDays }, horizonWeeks: FORECAST_HORIZON_WEEKS };
}

export function needsAttention(plan: RestockPlan, now = new Date()): boolean {
  return plan.recommendedQuantity > 0 && plan.reorderDate !== null && plan.reorderDate.getTime() <= now.getTime() + 7 * 86_400_000;
}
