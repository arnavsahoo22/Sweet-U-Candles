// Shared vocabulary used by the database layer, the domain algorithms and the UI.

export const SCENT_DIMENSIONS = ["floral", "woody", "sweet", "fresh", "citrus", "earthy"] as const;
export type ScentDimension = (typeof SCENT_DIMENSIONS)[number];

export const DIMENSION_LABELS: Record<ScentDimension, string> = {
  floral: "Floral",
  woody: "Woody",
  sweet: "Sweet",
  fresh: "Fresh",
  citrus: "Citrus",
  earthy: "Earthy",
};

/** Colors used for fragrance-family charts (chosen to stay legible on ivory and white). */
export const DIMENSION_COLORS: Record<ScentDimension, string> = {
  floral: "#B9729F",
  woody: "#8A5A3C",
  sweet: "#C79A63",
  fresh: "#5E9A9A",
  citrus: "#D9A13B",
  earthy: "#6F7A4F",
};

export const FAMILIES = ["FLORAL", "WOODY", "SWEET", "FRESH", "CITRUS", "EARTHY"] as const;
export type Family = (typeof FAMILIES)[number];

export function dimensionToFamily(dimension: ScentDimension): Family {
  return dimension.toUpperCase() as Family;
}

export function familyToDimension(family: string): ScentDimension {
  return family.toLowerCase() as ScentDimension;
}

export const PRODUCT_STATUSES = ["DRAFT", "PUBLISHED", "ARCHIVED"] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const MATERIAL_CATEGORIES = ["WAX", "FRAGRANCE", "CONTAINER", "WICK", "LID", "LABEL"] as const;
export type MaterialCategory = (typeof MATERIAL_CATEGORIES)[number];

/** Component identifiers shared by the SVG exploded view and the future 3D mesh mapping. */
export const CANDLE_COMPONENTS = ["LID", "LABEL", "WICK", "WAX", "FRAGRANCE", "CONTAINER"] as const;
export type CandleComponentId = (typeof CANDLE_COMPONENTS)[number];

export const COMPONENT_LABELS: Record<CandleComponentId, string> = {
  LID: "Lid",
  LABEL: "Label",
  WICK: "Wick",
  WAX: "Wax",
  FRAGRANCE: "Fragrance",
  CONTAINER: "Container",
};

export const ORDER_STATUSES = [
  "PLACED",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "SHIPPED",
  "COMPLETED",
  "CANCELLED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const FULFILLMENT_METHODS = ["PICKUP", "DELIVERY"] as const;
export type FulfillmentMethod = (typeof FULFILLMENT_METHODS)[number];

export const INVENTORY_TX_TYPES = [
  "INITIAL",
  "RESTOCK",
  "ADJUSTMENT",
  "RESERVE",
  "RELEASE",
  "FULFILL",
  "CONSUME",
  "RESTORE",
] as const;
export type InventoryTxType = (typeof INVENTORY_TX_TYPES)[number];

export const PROMOTION_TYPES = ["PERCENT", "FIXED"] as const;
export type PromotionType = (typeof PROMOTION_TYPES)[number];

export const ROLE_CUSTOMER = "CUSTOMER";
export const ROLE_ADMIN = "ADMIN";
