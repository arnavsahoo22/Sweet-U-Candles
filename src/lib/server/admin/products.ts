import "server-only";
import { prisma } from "../db";
import { getSettings } from "../settings";
import { profileFromRecord } from "@/lib/domain/fragrance";
import type { EditorMaterial, EditorProduct } from "@/components/admin/products/product-editor";

export async function getEditorMaterials(): Promise<EditorMaterial[]> {
  return prisma.material.findMany({ where: { active: true }, orderBy: [{ category: "asc" }, { name: "asc" }], select: { id: true, name: true, category: true, unit: true, unitCostMicros: true } });
}

export async function getEditorProduct(id: string): Promise<EditorProduct | null> {
  const p = await prisma.product.findUnique({
    where: { id },
    include: { profile: true, variants: { orderBy: { sortOrder: "asc" }, include: { requirements: true } } },
  });
  if (!p) return null;
  const profile = profileFromRecord(p.profile);
  return {
    id: p.id, name: p.name, slug: p.slug, tagline: p.tagline, description: p.description, topNotes: p.topNotes, heartNotes: p.heartNotes,
    baseNotes: p.baseNotes, ingredientsText: p.ingredientsText, burnTimeHours: p.burnTimeHours, burnTimeVerified: p.burnTimeVerified,
    imagePreset: p.imagePreset, imagePath: p.imagePath, featured: p.featured, laborCostCents: p.laborCostCents, overheadCents: p.overheadCents,
    profile: { floral: Math.round(profile.floral * 100), woody: Math.round(profile.woody * 100), sweet: Math.round(profile.sweet * 100), fresh: Math.round(profile.fresh * 100), citrus: Math.round(profile.citrus * 100), earthy: Math.round(profile.earthy * 100) },
    variants: p.variants.map((v) => ({
      id: v.id, label: v.label, sizeOz: v.sizeOz, sku: v.sku, priceCents: v.priceCents, lowStockThreshold: v.lowStockThreshold, active: v.active,
      requirements: v.requirements.map((r) => ({ materialId: r.materialId, component: r.component, quantity: r.quantity, unit: r.unit })),
    })),
  };
}

/** A blank product pre-filled with the business's usual Classic Jar recipe so new candles start complete. */
export async function getBlankProduct(): Promise<EditorProduct> {
  const settings = await getSettings();
  const template = await prisma.productVariant.findFirst({ where: { label: "Classic Jar", active: true }, include: { requirements: true }, orderBy: { sku: "asc" } });
  return {
    name: "", slug: "", tagline: "", description: "", topNotes: "", heartNotes: "", baseNotes: "",
    ingredientsText: "Soy wax blend, fragrance oil, cotton wick.", burnTimeHours: null, burnTimeVerified: false,
    imagePreset: "cream", imagePath: null, featured: false, laborCostCents: 450, overheadCents: 120,
    profile: { floral: 0, woody: 0, sweet: 0, fresh: 0, citrus: 0, earthy: 0 },
    variants: [{
      label: "Classic Jar", sizeOz: 8, sku: "", priceCents: 2800, lowStockThreshold: settings.defaultLowStockThreshold, active: true,
      requirements: (template?.requirements ?? []).filter((r) => r.component !== "FRAGRANCE").map((r) => ({ materialId: r.materialId, component: r.component, quantity: r.quantity, unit: r.unit }))
        .concat([{ materialId: "", component: "FRAGRANCE", quantity: 16, unit: "g" }]),
    }],
  };
}
