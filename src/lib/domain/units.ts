// Unit normalization for raw materials. Every material has a base unit (g, ml or each);
// bill-of-materials quantities may be entered in other units and are converted before any math.

export const BASE_UNITS = ["g", "ml", "each"] as const;
export type BaseUnit = (typeof BASE_UNITS)[number];

/** How many base units one of the given unit represents. */
const CONVERSIONS: Record<string, { base: BaseUnit; factor: number }> = {
  g: { base: "g", factor: 1 },
  kg: { base: "g", factor: 1000 },
  oz: { base: "g", factor: 28.349523125 },
  lb: { base: "g", factor: 453.59237 },
  ml: { base: "ml", factor: 1 },
  l: { base: "ml", factor: 1000 },
  each: { base: "each", factor: 1 },
};

export const SUPPORTED_UNITS = Object.keys(CONVERSIONS);

export class UnitMismatchError extends Error {}

/** Converts a quantity entered in `unit` into the material's `baseUnit`. */
export function toBaseUnit(quantity: number, unit: string, baseUnit: string): number {
  const conversion = CONVERSIONS[unit.toLowerCase()];
  if (!conversion) throw new UnitMismatchError(`Unknown unit "${unit}"`);
  if (conversion.base !== baseUnit) {
    throw new UnitMismatchError(`Cannot convert ${unit} into ${baseUnit}`);
  }
  return quantity * conversion.factor;
}

export function formatQuantity(quantity: number, unit: string): string {
  const rounded = unit === "each" ? Math.round(quantity * 100) / 100 : Math.round(quantity * 10) / 10;
  if (unit === "each") return `${rounded.toLocaleString("en-US")} ${rounded === 1 ? "unit" : "units"}`;
  if (unit === "g" && quantity >= 1000) return `${(quantity / 1000).toLocaleString("en-US", { maximumFractionDigits: 2 })} kg`;
  if (unit === "ml" && quantity >= 1000) return `${(quantity / 1000).toLocaleString("en-US", { maximumFractionDigits: 2 })} L`;
  return `${rounded.toLocaleString("en-US")} ${unit}`;
}
