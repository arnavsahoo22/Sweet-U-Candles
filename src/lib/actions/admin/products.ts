"use server";

import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { demoUploadDirectory, localDemoEnabled } from "@/lib/demo/config";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { assertAdmin } from "@/lib/server/auth";
import { UserFacingError } from "@/lib/errors";
import { productFormSchema, variantFormSchema } from "@/lib/domain/validation";
import { CANDLE_COMPONENTS, SCENT_DIMENSIONS, dimensionToFamily } from "@/lib/domain/constants";
import { isZeroProfile, normalizeProfile, rankDimensions } from "@/lib/domain/fragrance";
import { fail, invalid, ok, safeError, type ActionResult } from "../result";

const requirementSchema = z.object({
  materialId: z.string().min(1, "Choose a material."),
  component: z.enum(CANDLE_COMPONENTS),
  quantity: z.number().positive("Quantity must be greater than 0.").max(100_000),
  unit: z.enum(["g", "kg", "oz", "lb", "ml", "l", "each"]),
});

const variantInputSchema = variantFormSchema.extend({
  initialStock: z.number().int().min(0).max(100_000).optional(),
  requirements: z.array(requirementSchema).min(1, "Add the materials this size uses."),
});

const productInputSchema = z.object({
  id: z.string().optional(),
  product: productFormSchema,
  profile: z.record(z.enum(SCENT_DIMENSIONS), z.number().min(0).max(100)),
  variants: z.array(variantInputSchema).min(1, "Add at least one size."),
});

export type ProductInput = z.input<typeof productInputSchema>;

class ProductError extends UserFacingError {}

const UNIT_GROUP: Record<string, string> = { g: "mass", kg: "mass", oz: "mass", lb: "mass", ml: "volume", l: "volume", each: "count" };

function refresh(slug?: string) {
  revalidatePath("/admin", "layout");
  revalidatePath("/shop");
  revalidatePath("/");
  if (slug) revalidatePath(`/shop/${slug}`);
}

export async function saveProductAction(input: ProductInput): Promise<ActionResult<{ id: string }>> {
  const parsed = productInputSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, parsed.error.issues[0]?.message);
  const { id, product, profile, variants } = parsed.data;
  try {
    const admin = await assertAdmin();
    if (isZeroProfile(profile)) return fail("Set the fragrance profile: at least one family must be above 0.");
    const normalized = normalizeProfile(profile);
    const family = dimensionToFamily(rankDimensions(normalized)[0].dimension);

    const skus = variants.map((v) => v.sku);
    if (new Set(skus).size !== skus.length) return fail("Each size needs its own SKU.", { sku: "Duplicate SKU." });
    for (const v of variants) {
      for (const component of ["WAX", "CONTAINER", "WICK"] as const) {
        if (!v.requirements.some((r) => r.component === component)) return fail(`${v.label}: add a ${component.toLowerCase()} material so the candle can be costed.`);
      }
    }
    const materialIds = [...new Set(variants.flatMap((v) => v.requirements.map((r) => r.materialId)))];
    const materials = await prisma.material.findMany({ where: { id: { in: materialIds } } });
    for (const v of variants) {
      for (const r of v.requirements) {
        const material = materials.find((m) => m.id === r.materialId);
        if (!material) return fail("One of the selected materials no longer exists.");
        if (UNIT_GROUP[r.unit] !== UNIT_GROUP[material.unit]) return fail(`${material.name} is measured in ${material.unit}; enter its quantity in a compatible unit.`);
      }
    }

    const slugOwner = await prisma.product.findUnique({ where: { slug: product.slug } });
    if (slugOwner && slugOwner.id !== id) return fail("Another product already uses this web address.", { slug: "Already in use." });
    const skuOwners = await prisma.productVariant.findMany({ where: { sku: { in: skus } }, select: { id: true, sku: true, productId: true } });
    const conflict = skuOwners.find((o) => o.productId !== id);
    if (conflict) return fail(`SKU ${conflict.sku} is already used by another size.`, { sku: "Already in use." });

    const savedId = await prisma.$transaction(async (tx) => {
      let productId = id;
      if (productId) {
        const existing = await tx.product.findUnique({ where: { id: productId } });
        if (!existing) throw new ProductError("Product not found.");
        await tx.fragranceProfile.update({ where: { id: existing.profileId }, data: normalized });
        await tx.product.update({ where: { id: productId }, data: { ...product, family } });
      } else {
        const fp = await tx.fragranceProfile.create({ data: normalized });
        const created = await tx.product.create({ data: { ...product, family, status: "DRAFT", profileId: fp.id, isDemo: false } });
        productId = created.id;
      }

      const current = await tx.productVariant.findMany({ where: { productId }, include: { _count: { select: { orderItems: true, cartItems: true } } } });
      for (const [index, v] of variants.entries()) {
        const data = { label: v.label, sizeOz: v.sizeOz, sku: v.sku, priceCents: v.priceCents, lowStockThreshold: v.lowStockThreshold, active: v.active, sortOrder: index };
        let variantId = v.id && current.some((c) => c.id === v.id) ? v.id : undefined;
        if (variantId) {
          await tx.productVariant.update({ where: { id: variantId }, data });
        } else {
          const initial = v.initialStock ?? 0;
          const created = await tx.productVariant.create({ data: { ...data, productId: productId!, stockOnHand: initial } });
          variantId = created.id;
          await tx.inventoryTransaction.create({ data: { variantId, type: "INITIAL", quantityDelta: initial, balanceAfter: initial, note: "Opening stock", actorUserId: admin.id } });
        }
        await tx.productMaterialRequirement.deleteMany({ where: { variantId } });
        await tx.productMaterialRequirement.createMany({ data: v.requirements.map((r) => ({ variantId: variantId!, materialId: r.materialId, component: r.component, quantity: r.quantity, unit: r.unit })) });
      }
      // Sizes removed from the form: delete if never used, otherwise deactivate (order history stays intact).
      for (const old of current.filter((c) => !variants.some((v) => v.id === c.id))) {
        if (old._count.orderItems === 0 && old._count.cartItems === 0) await tx.productVariant.delete({ where: { id: old.id } });
        else await tx.productVariant.update({ where: { id: old.id }, data: { active: false } });
      }
      await tx.activityLog.create({ data: { type: "PRODUCT", message: `${product.name} ${id ? "updated" : "created as a draft"}`, actorUserId: admin.id } });
      return productId!;
    });
    refresh(product.slug);
    return ok({ id: savedId }, id ? "Product saved." : "Product created as a draft.");
  } catch (error) {
    return safeError(error);
  }
}

export async function setProductStatusAction(productId: string, status: "DRAFT" | "PUBLISHED" | "ARCHIVED"): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    if (!["DRAFT", "PUBLISHED", "ARCHIVED"].includes(status)) return fail("Unknown status.");
    const product = await prisma.product.findUnique({ where: { id: String(productId) }, include: { variants: { where: { active: true }, include: { requirements: true } } } });
    if (!product) return fail("Product not found.");
    if (status === "PUBLISHED") {
      if (product.variants.length === 0) return fail("Add at least one active size before publishing.");
      if (product.variants.some((v) => v.requirements.length === 0)) return fail("Every active size needs its materials listed before publishing.");
    }
    await prisma.product.update({
      where: { id: product.id },
      data: { status, publishedAt: status === "PUBLISHED" ? product.publishedAt ?? new Date() : product.publishedAt, featured: status === "PUBLISHED" ? product.featured : false },
    });
    const verb = status === "PUBLISHED" ? "published to the storefront" : status === "ARCHIVED" ? "archived" : "moved back to draft";
    await prisma.activityLog.create({ data: { type: "PRODUCT", message: `${product.name} ${verb}`, actorUserId: admin.id } });
    refresh(product.slug);
    return ok(undefined, `${product.name} ${verb}.`);
  } catch (error) {
    return safeError(error);
  }
}

// ---- Product photo upload --------------------------------------------------------------------

const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
const SIGNATURES: { ext: string; test: (b: Buffer) => boolean }[] = [
  { ext: "png", test: (b) => b.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
  { ext: "jpg", test: (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff },
  { ext: "webp", test: (b) => b.subarray(0, 4).toString("ascii") === "RIFF" && b.subarray(8, 12).toString("ascii") === "WEBP" },
];

export async function uploadProductImageAction(formData: FormData): Promise<ActionResult<{ imagePath: string }>> {
  try {
    const admin = await assertAdmin();
    const productId = String(formData.get("productId") ?? "");
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) return fail("Choose an image to upload.");
    if (file.size > MAX_UPLOAD_BYTES) return fail("Images must be 2 MB or smaller.");
    const bytes = Buffer.from(await file.arrayBuffer());
    // Trust the file's contents, not its name or declared type.
    const kind = SIGNATURES.find((s) => s.test(bytes));
    if (!kind) return fail("Upload a PNG, JPEG or WebP image.");
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) return fail("Product not found.");
    const name = `${randomBytes(12).toString("hex")}.${kind.ext}`;
    const dir = localDemoEnabled() ? demoUploadDirectory : path.join(process.cwd(), "data", "uploads");
    await mkdir(dir, { recursive: true });
    await writeFile(path.join(dir, name), bytes);
    const imagePath = `/api/uploads/${name}`;
    await prisma.product.update({ where: { id: productId }, data: { imagePath } });
    await prisma.activityLog.create({ data: { type: "PRODUCT", message: `New photo uploaded for ${product.name}`, actorUserId: admin.id } });
    refresh(product.slug);
    return ok({ imagePath }, "Photo uploaded.");
  } catch (error) {
    return safeError(error);
  }
}

export async function removeProductImageAction(productId: string): Promise<ActionResult> {
  try {
    await assertAdmin();
    const product = await prisma.product.update({ where: { id: String(productId) }, data: { imagePath: null } });
    refresh(product.slug);
    return ok(undefined, "Photo removed. The illustrated candle will be shown instead.");
  } catch (error) {
    return safeError(error);
  }
}

// ---- Cost simulation save ---------------------------------------------------------------------

const costSaveSchema = z.object({
  variantId: z.string().min(1),
  priceCents: z.number().int().min(100).max(100_000),
  laborCostCents: z.number().int().min(0).max(100_000),
  overheadCents: z.number().int().min(0).max(100_000),
  materialCosts: z.array(z.object({ materialId: z.string().min(1), unitCostMicros: z.number().int().min(0).max(1_000_000_000) })).max(50),
});

/**
 * Saves a cost simulation: the variant's price, the product's labor and overhead, and any
 * changed material unit costs. Material costs are shared, so they affect every product that
 * uses those materials (the UI says so before saving). Past orders keep their cost snapshots.
 */
export async function saveCostSimulationAction(input: z.input<typeof costSaveSchema>): Promise<ActionResult> {
  const parsed = costSaveSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, parsed.error.issues[0]?.message);
  try {
    const admin = await assertAdmin();
    const { variantId, priceCents, laborCostCents, overheadCents, materialCosts } = parsed.data;
    const variant = await prisma.productVariant.findUnique({ where: { id: variantId }, include: { product: true } });
    if (!variant) return fail("Size not found.");
    await prisma.$transaction(async (tx) => {
      await tx.productVariant.update({ where: { id: variantId }, data: { priceCents } });
      await tx.product.update({ where: { id: variant.productId }, data: { laborCostCents, overheadCents } });
      for (const m of materialCosts) await tx.material.update({ where: { id: m.materialId }, data: { unitCostMicros: m.unitCostMicros } });
      await tx.activityLog.create({ data: { type: "PRODUCT", message: `Costs updated for ${variant.product.name} (${variant.label})${materialCosts.length ? `, ${materialCosts.length} material cost${materialCosts.length === 1 ? "" : "s"} changed` : ""}`, actorUserId: admin.id } });
    });
    refresh(variant.product.slug);
    return ok(undefined, "Cost changes saved.");
  } catch (error) {
    return safeError(error);
  }
}

// ---- Inventory adjustments --------------------------------------------------------------------

const adjustSchema = z.object({
  target: z.enum(["VARIANT", "MATERIAL"]),
  id: z.string().min(1),
  type: z.enum(["RESTOCK", "ADJUSTMENT"]),
  quantity: z.number().refine((n) => Number.isFinite(n) && n !== 0, "Enter a quantity other than 0.").refine((n) => Math.abs(n) <= 1_000_000, "That quantity is too large."),
  note: z.string().trim().max(200).optional(),
});

/** Restock (adds stock) or adjust (corrects a count, may be negative). Never goes below zero. */
export async function adjustInventoryAction(input: z.input<typeof adjustSchema>): Promise<ActionResult> {
  const parsed = adjustSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, parsed.error.issues[0]?.message);
  const { target, id, type, quantity, note } = parsed.data;
  if (type === "RESTOCK" && quantity < 0) return fail("A restock adds stock. Use an adjustment to reduce a count.");
  try {
    const admin = await assertAdmin();
    const message = await prisma.$transaction(async (tx) => {
      if (target === "VARIANT") {
        if (!Number.isInteger(quantity)) throw new ProductError("Finished candles are counted in whole units.");
        const variant = await tx.productVariant.findUnique({ where: { id }, include: { product: true } });
        if (!variant) throw new ProductError("Size not found.");
        // Conditional update: on-hand can never drop below what is reserved for open orders.
        const changed = await tx.$executeRaw`UPDATE ProductVariant SET stockOnHand = stockOnHand + ${quantity} WHERE id = ${id} AND stockOnHand + ${quantity} >= stockReserved AND stockOnHand + ${quantity} >= 0`;
        if (changed !== 1) throw new ProductError(`That would leave fewer than the ${variant.stockReserved} units reserved for open orders.`);
        const after = await tx.productVariant.findUniqueOrThrow({ where: { id } });
        await tx.inventoryTransaction.create({ data: { variantId: id, type, quantityDelta: quantity, balanceAfter: after.stockOnHand, note: note || null, actorUserId: admin.id } });
        const text = `${type === "RESTOCK" ? "Restocked" : "Adjusted"} ${variant.product.name} (${variant.label}) by ${quantity > 0 ? "+" : ""}${quantity}`;
        await tx.activityLog.create({ data: { type: "INVENTORY", message: text, actorUserId: admin.id } });
        return text;
      }
      const material = await tx.material.findUnique({ where: { id } });
      if (!material) throw new ProductError("Material not found.");
      if (material.unit === "each" && !Number.isInteger(quantity)) throw new ProductError(`${material.name} is counted in whole units.`);
      const changed = await tx.$executeRaw`UPDATE Material SET quantityOnHand = quantityOnHand + ${quantity} WHERE id = ${id} AND quantityOnHand + ${quantity} >= 0`;
      if (changed !== 1) throw new ProductError(`Only ${material.quantityOnHand} ${material.unit} of ${material.name} is on hand.`);
      const after = await tx.material.findUniqueOrThrow({ where: { id } });
      await tx.inventoryTransaction.create({ data: { materialId: id, type, quantityDelta: quantity, balanceAfter: after.quantityOnHand, note: note || null, actorUserId: admin.id } });
      const text = `${type === "RESTOCK" ? "Restocked" : "Adjusted"} ${material.name} by ${quantity > 0 ? "+" : ""}${quantity} ${material.unit}`;
      await tx.activityLog.create({ data: { type: "INVENTORY", message: text, actorUserId: admin.id } });
      return text;
    });
    refresh();
    revalidatePath("/scent-lab");
    return ok(undefined, `${message}.`);
  } catch (error) {
    return safeError(error);
  }
}

export async function setThresholdAction(input: { target: "VARIANT" | "MATERIAL"; id: string; threshold: number }): Promise<ActionResult> {
  try {
    await assertAdmin();
    const threshold = Number(input.threshold);
    if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1_000_000) return fail("Enter a threshold of 0 or more.");
    if (input.target === "VARIANT") await prisma.productVariant.update({ where: { id: input.id }, data: { lowStockThreshold: Math.round(threshold) } });
    else await prisma.material.update({ where: { id: input.id }, data: { lowStockThreshold: threshold } });
    refresh();
    return ok(undefined, "Low-stock threshold updated.");
  } catch (error) {
    return safeError(error);
  }
}
