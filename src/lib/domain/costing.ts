// Material cost breakdown, manufacturing cost, margins, recommended price and production capacity.
//
//   materialCost       = Σ (quantityRequired × unitCost)
//   manufacturingCost  = materialCost + laborCost + allocatedOverhead
//   grossProfitPerUnit = sellingPrice − manufacturingCost
//   grossMargin        = grossProfitPerUnit / sellingPrice
//   recommendedPrice   = manufacturingCost / (1 − targetGrossMargin)
//   capacity           = min over materials of floor(available / requiredPerCandle)
//
// Costs are computed in integer micro-dollars (1/1,000,000 $) and converted to cents once,
// with half-up rounding, so totals are exact and reproducible.

import type { CandleComponentId } from "./constants";
import { microsToCents, roundHalfUp } from "./money";
import { toBaseUnit } from "./units";

export interface CostMaterialInput {
  materialId: string;
  name: string;
  component: CandleComponentId;
  baseUnit: string; // the material's stock unit
  requiredQuantity: number; // as entered on the bill of materials
  requiredUnit: string;
  unitCostMicros: number; // per base unit
  availableQuantity: number; // in base units
  lowStockThreshold: number;
  supplierName: string;
  leadTimeDays: number;
}

export interface CostLine extends CostMaterialInput {
  requiredBase: number;
  lineCostMicros: number;
  lineCostCents: number;
  shareOfMaterialCost: number;
  capacity: number;
  isLowStock: boolean;
}

export interface ComponentSummary {
  component: CandleComponentId;
  costMicros: number;
  costCents: number;
  shareOfMaterialCost: number;
  capacity: number | null;
  isLowStock: boolean;
  lines: CostLine[];
}

export interface FinancialInputs {
  laborCostCents: number;
  overheadCents: number;
  sellingPriceCents: number;
  targetMarginBps: number;
}

export interface CostBreakdown {
  lines: CostLine[];
  components: ComponentSummary[];
  materialCostCents: number;
  manufacturingCostCents: number;
  grossProfitCents: number;
  grossMargin: number | null;
  recommendedPriceCents: number | null;
  capacity: number | null;
  limitingMaterialId: string | null;
  limitingComponent: CandleComponentId | null;
  errors: string[];
}

export function validateFinancialInputs(inputs: FinancialInputs): string[] {
  const errors: string[] = [];
  if (!Number.isInteger(inputs.sellingPriceCents) || inputs.sellingPriceCents <= 0) errors.push("Selling price must be greater than $0.");
  if (!Number.isInteger(inputs.laborCostCents) || inputs.laborCostCents < 0) errors.push("Labor cost cannot be negative.");
  if (!Number.isInteger(inputs.overheadCents) || inputs.overheadCents < 0) errors.push("Overhead cannot be negative.");
  if (!Number.isInteger(inputs.targetMarginBps) || inputs.targetMarginBps < 0 || inputs.targetMarginBps >= 10_000) {
    errors.push("Target gross margin must be at least 0% and below 100%.");
  }
  return errors;
}

/** Capacity for one material: how many candles the stock on hand can make. */
export function materialCapacity(available: number, requiredPerCandle: number): number {
  if (!(requiredPerCandle > 0)) return Number.POSITIVE_INFINITY;
  if (!(available > 0)) return 0;
  return Math.floor(available / requiredPerCandle + 1e-9);
}

export function recommendedPrice(manufacturingCostCents: number, targetMarginBps: number): number | null {
  if (targetMarginBps < 0 || targetMarginBps >= 10_000 || manufacturingCostCents < 0) return null;
  return roundHalfUp(manufacturingCostCents / (1 - targetMarginBps / 10_000));
}

export function grossMargin(sellingPriceCents: number, manufacturingCostCents: number): number | null {
  if (!(sellingPriceCents > 0)) return null; // avoids division by zero
  return (sellingPriceCents - manufacturingCostCents) / sellingPriceCents;
}

export function computeCostBreakdown(materials: CostMaterialInput[], inputs: FinancialInputs): CostBreakdown {
  const errors = validateFinancialInputs(inputs);
  const linesWithoutShare = materials.map((material) => {
    const requiredBase = toBaseUnit(material.requiredQuantity, material.requiredUnit, material.baseUnit);
    const lineCostMicros = roundHalfUp(requiredBase * material.unitCostMicros);
    return {
      ...material,
      requiredBase,
      lineCostMicros,
      lineCostCents: microsToCents(lineCostMicros),
      capacity: materialCapacity(material.availableQuantity, requiredBase),
      isLowStock: material.availableQuantity <= material.lowStockThreshold,
    };
  });
  const totalMicros = linesWithoutShare.reduce((sum, line) => sum + line.lineCostMicros, 0);
  const lines: CostLine[] = linesWithoutShare.map((line) => ({
    ...line,
    shareOfMaterialCost: totalMicros > 0 ? line.lineCostMicros / totalMicros : 0,
  }));

  const byComponent = new Map<CandleComponentId, CostLine[]>();
  for (const line of lines) byComponent.set(line.component, [...(byComponent.get(line.component) ?? []), line]);
  const components: ComponentSummary[] = [...byComponent.entries()].map(([component, componentLines]) => {
    const costMicros = componentLines.reduce((sum, line) => sum + line.lineCostMicros, 0);
    const capacities = componentLines.map((line) => line.capacity).filter(Number.isFinite);
    return {
      component,
      costMicros,
      costCents: microsToCents(costMicros),
      shareOfMaterialCost: totalMicros > 0 ? costMicros / totalMicros : 0,
      capacity: capacities.length ? Math.min(...capacities) : null,
      isLowStock: componentLines.some((line) => line.isLowStock),
      lines: componentLines,
    };
  });

  let limiting: CostLine | null = null;
  for (const line of lines) {
    if (!Number.isFinite(line.capacity)) continue;
    if (!limiting || line.capacity < limiting.capacity) limiting = line;
  }

  const materialCostCents = microsToCents(totalMicros);
  const manufacturingCostCents = materialCostCents + Math.max(0, inputs.laborCostCents) + Math.max(0, inputs.overheadCents);
  return {
    lines,
    components,
    materialCostCents,
    manufacturingCostCents,
    grossProfitCents: inputs.sellingPriceCents - manufacturingCostCents,
    grossMargin: grossMargin(inputs.sellingPriceCents, manufacturingCostCents),
    recommendedPriceCents: recommendedPrice(manufacturingCostCents, inputs.targetMarginBps),
    capacity: limiting ? limiting.capacity : null,
    limitingMaterialId: limiting?.materialId ?? null,
    limitingComponent: limiting?.component ?? null,
    errors,
  };
}
