// Inventory policy (pure functions; the database service applies them inside transactions).
//
// Finished candles:  placing an order RESERVES units (on hand stays, reserved goes up).
//                    READY/SHIPPED FULFILLS them (on hand and reserved both go down).
//                    Cancelling RELEASES whatever is still reserved for that order.
// Custom blends:     made to order, so placing the order CONSUMES the raw materials right away
//                    (wax, each fragrance oil, container, wick, lid, label).
//                    Cancelling while PLACED or CONFIRMED RESTORES exactly what was consumed.
//                    Once PREPARING has started the candle has been poured, so nothing is restored.
// Finished candles never deduct raw materials again: their materials were used when they were made.

export interface VariantStock {
  stockOnHand: number;
  stockReserved: number;
}

export function availableToSell(stock: VariantStock): number {
  return Math.max(0, stock.stockOnHand - stock.stockReserved);
}

export interface CustomFormulation {
  waxGrams: number;
  fragranceLoadBps: number; // fragrance oil weight as a share of wax weight
  waxMaterialId: string;
  containerMaterialId: string;
  wickMaterialId: string;
  lidMaterialId: string;
  labelMaterialId: string;
}

export interface MaterialNeed {
  materialId: string;
  quantity: number; // in the material's base unit
}

/** Raw materials one custom candle consumes, multiplied by the ordered quantity. */
export function customMaterialNeeds(
  components: { materialId: string; pct: number }[],
  formulation: CustomFormulation,
  quantity: number,
): MaterialNeed[] {
  const fragranceGrams = (formulation.waxGrams * formulation.fragranceLoadBps) / 10_000;
  const needs: MaterialNeed[] = [
    { materialId: formulation.waxMaterialId, quantity: formulation.waxGrams * quantity },
    { materialId: formulation.containerMaterialId, quantity },
    { materialId: formulation.wickMaterialId, quantity },
    { materialId: formulation.lidMaterialId, quantity },
    { materialId: formulation.labelMaterialId, quantity },
  ];
  for (const component of components) {
    needs.push({ materialId: component.materialId, quantity: roundGrams((fragranceGrams * component.pct * quantity) / 100) });
  }
  return mergeNeeds(needs);
}

function roundGrams(value: number): number {
  return Math.round(value * 100) / 100;
}

export function mergeNeeds(needs: MaterialNeed[]): MaterialNeed[] {
  const merged = new Map<string, number>();
  for (const need of needs) merged.set(need.materialId, roundGrams((merged.get(need.materialId) ?? 0) + need.quantity));
  return [...merged.entries()].map(([materialId, quantity]) => ({ materialId, quantity }));
}

export interface Shortfall {
  materialId: string;
  needed: number;
  available: number;
}

export function findShortfalls(needs: MaterialNeed[], available: Map<string, number>): Shortfall[] {
  return needs
    .filter((need) => (available.get(need.materialId) ?? 0) + 1e-9 < need.quantity)
    .map((need) => ({ materialId: need.materialId, needed: need.quantity, available: available.get(need.materialId) ?? 0 }));
}

/** Largest share of a blend an ingredient can take given its oil stock, for one candle. */
export function stockLimitedMaxPct(oilAvailableGrams: number, formulation: Pick<CustomFormulation, "waxGrams" | "fragranceLoadBps">): number {
  const fragranceGrams = (formulation.waxGrams * formulation.fragranceLoadBps) / 10_000;
  if (fragranceGrams <= 0) return 100;
  return Math.max(0, Math.min(100, Math.floor((oilAvailableGrams / fragranceGrams) * 100)));
}

export interface LedgerEntry {
  variantId: string | null;
  materialId: string | null;
  type: string;
  quantityDelta: number;
  reservedDelta: number;
}

export interface RestorationPlan {
  releases: { variantId: string; quantity: number }[];
  restores: { materialId: string; quantity: number }[];
}

/**
 * Reads an order's own ledger and works out exactly what a cancellation should give back.
 * Only quantities that are still reserved / still consumed are returned, so running the plan
 * twice (or after a partial restore) can never create inventory out of thin air.
 */
export function planCancellation(entries: LedgerEntry[], restoreMaterials: boolean): RestorationPlan {
  const reservedByVariant = new Map<string, number>();
  const consumedByMaterial = new Map<string, number>();
  for (const entry of entries) {
    if (entry.variantId) {
      reservedByVariant.set(entry.variantId, (reservedByVariant.get(entry.variantId) ?? 0) + entry.reservedDelta);
    }
    if (entry.materialId && (entry.type === "CONSUME" || entry.type === "RESTORE")) {
      consumedByMaterial.set(entry.materialId, (consumedByMaterial.get(entry.materialId) ?? 0) - entry.quantityDelta);
    }
  }
  const releases = [...reservedByVariant.entries()]
    .filter(([, quantity]) => quantity > 0)
    .map(([variantId, quantity]) => ({ variantId, quantity }));
  const restores = restoreMaterials
    ? [...consumedByMaterial.entries()]
        .filter(([, quantity]) => quantity > 1e-9)
        .map(([materialId, quantity]) => ({ materialId, quantity: roundGrams(quantity) }))
    : [];
  return { releases, restores };
}

export type StockLevel = "OUT" | "LOW" | "OK";

export function stockLevel(available: number, threshold: number): StockLevel {
  if (available <= 0) return "OUT";
  if (available <= threshold) return "LOW";
  return "OK";
}
