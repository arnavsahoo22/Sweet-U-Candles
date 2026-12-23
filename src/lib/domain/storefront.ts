// Sweet U sells one candle size: the classic jar.
//
// Older sizes stay in the database because past orders, cost breakdowns and inventory records still
// refer to them. This rule keeps them out of the shop without deleting any history.

export const STOREFRONT_SIZE = "Classic Jar";

/** The single size a shopper sees. A product without a classic jar falls back to its first size. */
export function storefrontVariant<T extends { label: string }>(variants: T[]): T | undefined {
  return variants.find((variant) => variant.label === STOREFRONT_SIZE) ?? variants[0];
}
