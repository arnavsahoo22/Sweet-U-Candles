import "server-only";
import { prisma, type Tx } from "./db";
import { computeCostBreakdown, type CostBreakdown, type CostMaterialInput } from "@/lib/domain/costing";
import type { CandleComponentId } from "@/lib/domain/constants";
import { getSettings } from "./settings";
import { customMaterialNeeds } from "@/lib/domain/inventory";
import { microsToCents, roundHalfUp } from "@/lib/domain/money";

/** Loads the bill of materials for a variant as costing inputs. */
export async function loadCostInputs(variantId: string, db: Tx = prisma): Promise<{ inputs: CostMaterialInput[]; laborCostCents: number; overheadCents: number; priceCents: number } | null> {
  const variant = await db.productVariant.findUnique({
    where: { id: variantId },
    include: { product: true, requirements: { include: { material: { include: { supplier: true } } } } },
  });
  if (!variant) return null;
  const order: CandleComponentId[] = ["LID", "LABEL", "WICK", "WAX", "FRAGRANCE", "CONTAINER"];
  const inputs = variant.requirements
    .map((r) => ({
      materialId: r.materialId,
      name: r.material.name,
      component: r.component as CandleComponentId,
      baseUnit: r.material.unit,
      requiredQuantity: r.quantity,
      requiredUnit: r.unit,
      unitCostMicros: r.material.unitCostMicros,
      availableQuantity: r.material.quantityOnHand,
      lowStockThreshold: r.material.lowStockThreshold,
      supplierName: r.material.supplier.name,
      leadTimeDays: r.material.leadTimeDays ?? r.material.supplier.leadTimeDays,
    }))
    .sort((a, b) => order.indexOf(a.component) - order.indexOf(b.component) || a.name.localeCompare(b.name));
  return { inputs, laborCostCents: variant.product.laborCostCents, overheadCents: variant.product.overheadCents, priceCents: variant.priceCents };
}

export async function variantCostBreakdown(variantId: string, targetMarginBps: number, db: Tx = prisma): Promise<CostBreakdown | null> {
  const loaded = await loadCostInputs(variantId, db);
  if (!loaded) return null;
  return computeCostBreakdown(loaded.inputs, {
    laborCostCents: loaded.laborCostCents,
    overheadCents: loaded.overheadCents,
    sellingPriceCents: loaded.priceCents,
    targetMarginBps,
  });
}

/** Manufacturing cost of one custom candle (materials at current cost + labor + overhead). */
export async function customUnitCost(components: { materialId: string; pct: number }[], db: Tx = prisma): Promise<number> {
  const settings = await getSettings();
  const needs = customMaterialNeeds(components, {
    waxGrams: settings.customWaxGrams,
    fragranceLoadBps: settings.customFragranceLoadBps,
    waxMaterialId: settings.customWaxMaterialId,
    containerMaterialId: settings.customContainerMaterialId,
    wickMaterialId: settings.customWickMaterialId,
    lidMaterialId: settings.customLidMaterialId,
    labelMaterialId: settings.customLabelMaterialId,
  }, 1);
  const materials = await db.material.findMany({ where: { id: { in: needs.map((n) => n.materialId) } } });
  const micros = needs.reduce((sum, need) => sum + roundHalfUp(need.quantity * (materials.find((m) => m.id === need.materialId)?.unitCostMicros ?? 0)), 0);
  return microsToCents(micros) + settings.customLaborCents + settings.customOverheadCents;
}
