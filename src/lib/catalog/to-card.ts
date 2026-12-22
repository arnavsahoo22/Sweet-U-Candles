import type { StorefrontProduct } from "@/lib/server/catalog";
import type { ProductCardData } from "@/components/store/product-card";
import { compatibility, type ScentProfile } from "@/lib/domain/fragrance";

export function toCardData(product: StorefrontProduct, profile: ScentProfile | null): ProductCardData {
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    tagline: product.tagline,
    family: product.family,
    imagePreset: product.imagePreset,
    imagePath: product.imagePath,
    fromPriceCents: Math.min(...product.variants.map((v) => v.priceCents)),
    variants: product.variants,
    match: profile ? compatibility(profile, product.profile) : null,
    promotionLabel: product.promotion?.label ?? null,
  };
}
