import type { StorefrontProduct } from "@/lib/server/catalog";
import type { ProductCardData } from "@/components/store/product-card";
import { compatibility, type ScentProfile } from "@/lib/domain/fragrance";

export function toCardData(product: StorefrontProduct, profile: ScentProfile | null): ProductCardData {
  const [variant] = product.variants;
  return {
    id: product.id,
    slug: product.slug,
    name: product.name,
    tagline: product.tagline,
    family: product.family,
    imagePath: product.imagePath,
    variantId: variant.id,
    priceCents: variant.priceCents,
    available: variant.available,
    match: profile ? compatibility(profile, product.profile) : null,
    promotionLabel: product.promotion?.label ?? null,
  };
}
