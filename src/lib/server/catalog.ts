import "server-only";
import { cache } from "react";
import { prisma } from "./db";
import { profileFromRecord, type ScentProfile, rankDimensions } from "@/lib/domain/fragrance";
import type { CatalogProduct } from "@/lib/domain/catalog-search";
import { availableToSell, stockLimitedMaxPct } from "@/lib/domain/inventory";
import { storefrontVariant } from "@/lib/domain/storefront";
import { getSettings } from "./settings";

/** Units sold per product (completed or open orders; cancellations excluded). */
async function unitsSoldByProduct(): Promise<Map<string, number>> {
  const rows = await prisma.orderItem.groupBy({
    by: ["productId"],
    where: { productId: { not: null }, order: { status: { not: "CANCELLED" } } },
    _sum: { quantity: true },
  });
  return new Map(rows.map((row) => [row.productId as string, row._sum.quantity ?? 0]));
}

const productInclude = {
  profile: true,
  variants: { where: { active: true }, orderBy: { sortOrder: "asc" as const } },
  notes: { include: { ingredient: true }, orderBy: { sharePct: "desc" as const } },
};

export interface ActivePromotionBadge {
  code: string;
  label: string;
  productId: string | null;
}

/** Active product-specific promotions shown on product cards. */
export const getProductPromotions = cache(async (): Promise<ActivePromotionBadge[]> => {
  const now = new Date();
  const promos = await prisma.promotion.findMany({
    where: {
      active: true,
      productId: { not: null },
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }],
    },
    include: { _count: { select: { redemptions: { where: { voided: false } } } } },
  });
  return promos
    .filter((p) => p.usageLimit === null || p._count.redemptions < p.usageLimit)
    .map((p) => ({
      code: p.code,
      productId: p.productId,
      label: p.type === "PERCENT" ? `${(p.percentBps ?? 0) / 100}% off with ${p.code}` : `$${((p.amountCents ?? 0) / 100).toFixed(0)} off with ${p.code}`,
    }));
});

export interface StorefrontProduct extends CatalogProduct {
  topNotes: string;
  heartNotes: string;
  baseNotes: string;
  imagePreset: string;
  imagePath: string | null;
  ingredientsText: string;
  burnTimeHours: number | null;
  burnTimeVerified: boolean;
  promotion: ActivePromotionBadge | null;
  noteIngredients: { name: string; color: string; sharePct: number }[];
}

type ProductRow = Awaited<ReturnType<typeof loadPublished>>[number];

function loadPublished() {
  return prisma.product.findMany({ where: { status: "PUBLISHED" }, include: productInclude, orderBy: { name: "asc" } });
}

function toStorefront(product: ProductRow, sold: Map<string, number>, promos: ActivePromotionBadge[]): StorefrontProduct {
  const variant = storefrontVariant(product.variants);
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    tagline: product.tagline,
    description: product.description,
    family: product.family,
    notes: [product.topNotes, product.heartNotes, product.baseNotes, ...product.notes.map((n) => n.ingredient.name)],
    profile: profileFromRecord(product.profile),
    variants: variant ? [{ id: variant.id, label: variant.label, sizeOz: variant.sizeOz, priceCents: variant.priceCents, available: availableToSell(variant) }] : [],
    unitsSold: sold.get(product.id) ?? 0,
    featured: product.featured,
    createdAt: product.createdAt.toISOString(),
    topNotes: product.topNotes,
    heartNotes: product.heartNotes,
    baseNotes: product.baseNotes,
    imagePreset: product.imagePreset,
    imagePath: product.imagePath,
    ingredientsText: product.ingredientsText,
    burnTimeHours: product.burnTimeHours,
    burnTimeVerified: product.burnTimeVerified,
    promotion: promos.find((p) => p.productId === product.id) ?? null,
    noteIngredients: product.notes.map((n) => ({ name: n.ingredient.name, color: n.ingredient.color, sharePct: n.sharePct })),
  };
}

export const getPublishedProducts = cache(async (): Promise<StorefrontProduct[]> => {
  const [products, sold, promos] = await Promise.all([loadPublished(), unitsSoldByProduct(), getProductPromotions()]);
  return products.filter((p) => p.variants.length > 0).map((p) => toStorefront(p, sold, promos));
});

export async function getPublishedProductBySlug(slug: string): Promise<StorefrontProduct | null> {
  const all = await getPublishedProducts();
  return all.find((p) => p.slug === slug) ?? null;
}

export interface LabIngredient {
  id: string;
  key: string;
  name: string;
  descriptor: string;
  color: string;
  profile: ScentProfile;
  dominant: string;
  premiumCents: number;
  minPct: number;
  maxPct: number;
  stockMaxPct: number;
  /** Oil on hand expressed as "percentage points of one candle" (uncapped): a blend using
   *  p% of this ingredient can be made floor(stockPctUnits / p) times. */
  stockPctUnits: number;
  inStock: boolean;
}

/** Ingredients offered in Scent Lab, with how much of a blend current oil stock can support. */
export const getLabIngredients = cache(async (): Promise<LabIngredient[]> => {
  const [ingredients, settings] = await Promise.all([
    prisma.fragranceIngredient.findMany({ where: { active: true }, include: { profile: true, material: true }, orderBy: { name: "asc" } }),
    getSettings(),
  ]);
  return ingredients.map((ingredient) => {
    const profile = profileFromRecord(ingredient.profile);
    const stockMaxPct = stockLimitedMaxPct(ingredient.material.quantityOnHand, { waxGrams: settings.customWaxGrams, fragranceLoadBps: settings.customFragranceLoadBps });
    const gramsPerCandle = (settings.customWaxGrams * settings.customFragranceLoadBps) / 10_000;
    const stockPctUnits = gramsPerCandle > 0 ? Math.max(0, Math.floor((ingredient.material.quantityOnHand / gramsPerCandle) * 100)) : 100_000;
    return {
      id: ingredient.id,
      key: ingredient.key,
      name: ingredient.name,
      descriptor: ingredient.descriptor,
      color: ingredient.color,
      profile,
      dominant: rankDimensions(profile)[0].dimension,
      premiumCents: ingredient.premiumCents,
      minPct: ingredient.minPct,
      maxPct: ingredient.maxPct,
      stockMaxPct,
      stockPctUnits,
      inStock: stockMaxPct >= ingredient.minPct,
    };
  });
});

/** The signed-in customer's saved ScentDNA profile, if any. */
export async function getSavedProfile(userId: string | undefined): Promise<ScentProfile | null> {
  if (!userId) return null;
  const profile = await prisma.customerProfile.findUnique({ where: { userId }, include: { scentProfile: true } });
  return profile?.scentProfile ? profileFromRecord(profile.scentProfile) : null;
}
