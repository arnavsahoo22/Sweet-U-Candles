import "server-only";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { prisma } from "./db";
import { getCurrentUser } from "./auth";
import { customFormulation, getSettings, pricingSettings } from "./settings";
import { loadPromotionRule } from "./promotions";
import { computeOrderTotals, customCandlePrice, type OrderTotals, type PricedLine, type PricingSettings, type PromotionRule } from "@/lib/domain/pricing";
import { availableToSell, customMaterialNeeds, findShortfalls, type MaterialNeed } from "@/lib/domain/inventory";
import { budgetStatus, type BudgetStatus } from "@/lib/domain/budget";
import type { FulfillmentMethod } from "@/lib/domain/constants";
import { localDemoEnabled } from "@/lib/demo/config";

export const CART_COOKIE = localDemoEnabled() ? "suc_presentation_cart" : "suc_cart";

export interface CartRecipeView {
  recipeId: string;
  name: string;
  description: string;
  components: { ingredientId: string; name: string; pct: number; color: string; materialId: string; premiumCents: number }[];
  basePriceCents: number;
  premiumCents: number;
}

export interface CartLineView {
  id: string;
  kind: "STANDARD" | "CUSTOM";
  productId: string | null;
  slug: string | null;
  variantId: string | null;
  name: string;
  variantLabel: string;
  imagePreset: string;
  imagePath: string | null;
  unitPriceCents: number;
  quantity: number;
  lineTotalCents: number;
  maxQuantity: number;
  issue: string | null;
  recipe: CartRecipeView | null;
}

export interface CartView {
  exists: boolean;
  lines: CartLineView[];
  itemCount: number;
  budgetCents: number | null;
  promoCode: string | null;
  promotion: PromotionRule | null;
  fulfillment: FulfillmentMethod;
  totals: OrderTotals;
  budget: BudgetStatus;
  pricing: PricingSettings;
  hasIssues: boolean;
}

const cartInclude = {
  items: {
    orderBy: { createdAt: "asc" as const },
    include: {
      variant: { include: { product: true } },
      customRecipe: { include: { components: { include: { ingredient: { include: { material: true } } }, orderBy: { sortOrder: "asc" as const } } } },
    },
  },
};

async function findCart() {
  const user = await getCurrentUser();
  if (user) {
    const owned = await prisma.cart.findUnique({ where: { userId: user.id }, include: cartInclude });
    if (owned) return owned;
  }
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;
  if (!token) return null;
  const cart = await prisma.cart.findUnique({ where: { token }, include: cartInclude });
  // A guest cart belonging to someone else's account is never exposed.
  if (cart && cart.userId && cart.userId !== user?.id) return null;
  return cart;
}

/** Returns the cart id, creating a cart (and its cookie) when needed. Only call from actions. */
export async function ensureCartId(): Promise<string> {
  const existing = await findCart();
  if (existing) return existing.id;
  const user = await getCurrentUser();
  const token = randomBytes(24).toString("base64url");
  const cart = await prisma.cart.create({ data: { token, userId: user?.id ?? null } });
  const store = await cookies();
  store.set(CART_COOKIE, token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60, secure: process.env.COOKIE_SECURE === "true" });
  return cart.id;
}

/** After login: move guest cart items into the user's cart (or adopt the guest cart). */
export async function mergeGuestCartInto(userId: string): Promise<void> {
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;
  const guest = token ? await prisma.cart.findUnique({ where: { token }, include: { items: true } }) : null;
  const owned = await prisma.cart.findUnique({ where: { userId }, include: { items: true } });
  if (!guest || guest.userId === userId) return;
  if (guest.userId && guest.userId !== userId) return;
  if (!owned) {
    await prisma.cart.update({ where: { id: guest.id }, data: { userId } });
    return;
  }
  await prisma.$transaction(async (tx) => {
    for (const item of guest.items) {
      const match = item.variantId ? owned.items.find((o) => o.variantId === item.variantId) : null;
      if (match) await tx.cartItem.update({ where: { id: match.id }, data: { quantity: Math.min(50, match.quantity + item.quantity) } });
      else await tx.cartItem.update({ where: { id: item.id }, data: { cartId: owned.id } });
    }
    await tx.cart.update({ where: { id: owned.id }, data: { budgetCents: owned.budgetCents ?? guest.budgetCents, promoCode: owned.promoCode ?? guest.promoCode } });
    await tx.cart.delete({ where: { id: guest.id } });
  });
  store.set(CART_COOKIE, owned.token, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60 });
}

type CartRecord = NonNullable<Awaited<ReturnType<typeof findCart>>>;

/** Builds priced lines with live availability. Shared by the cart page and checkout. */
export async function buildCartView(cart: CartRecord | null): Promise<CartView> {
  const settings = await getSettings();
  const pricing = pricingSettings(settings);
  const formulation = customFormulation(settings);
  const lines: CartLineView[] = [];

  // Custom blends draw on shared raw materials, so availability is checked for the cart as a whole.
  const customNeeds: MaterialNeed[] = [];
  const items = cart?.items ?? [];
  for (const item of items) {
    if (item.customRecipe) {
      customNeeds.push(...customMaterialNeeds(item.customRecipe.components.map((c) => ({ materialId: c.ingredient.materialId, pct: c.pct })), formulation, item.quantity));
    }
  }
  const materialIds = [...new Set(customNeeds.map((n) => n.materialId))];
  const materials = materialIds.length ? await prisma.material.findMany({ where: { id: { in: materialIds } } }) : [];
  const shortfalls = findShortfalls(mergeAll(customNeeds), new Map(materials.map((m) => [m.id, m.quantityOnHand])));

  for (const item of items) {
    if (item.variant) {
      const v = item.variant;
      const available = availableToSell(v);
      let issue: string | null = null;
      if (v.product.status !== "PUBLISHED" || !v.active) issue = "This candle is no longer available.";
      else if (available === 0) issue = "Sold out. Remove it to continue.";
      else if (item.quantity > available) issue = `Only ${available} left. Lower the quantity to continue.`;
      lines.push({
        id: item.id, kind: "STANDARD", productId: v.productId, slug: v.product.slug, variantId: v.id, name: v.product.name, variantLabel: `${v.label} · ${v.sizeOz} oz`,
        imagePreset: v.product.imagePreset, imagePath: v.product.imagePath, unitPriceCents: v.priceCents, quantity: item.quantity,
        lineTotalCents: v.priceCents * item.quantity, maxQuantity: Math.max(0, Math.min(50, available)), issue, recipe: null,
      });
    } else if (item.customRecipe) {
      const r = item.customRecipe;
      const components = r.components.map((c) => ({ ingredientId: c.ingredientId, name: c.ingredient.name, pct: c.pct, color: c.ingredient.color, materialId: c.ingredient.materialId, premiumCents: c.ingredient.premiumCents }));
      const price = customCandlePrice(settings.customBasePriceCents, components);
      const unavailable = r.components.find((c) => !c.ingredient.active);
      const short = shortfalls.find((s) => r.components.some((c) => c.ingredient.materialId === s.materialId) || s.materialId === formulation.waxMaterialId || s.materialId === formulation.containerMaterialId);
      let issue: string | null = null;
      if (unavailable) issue = `${unavailable.ingredient.name} is no longer offered. Edit this blend to continue.`;
      else if (short) issue = "We don't have enough materials for this quantity. Lower it or edit the blend.";
      lines.push({
        id: item.id, kind: "CUSTOM", productId: null, slug: null, variantId: null, name: r.name, variantLabel: "Signature blend · Classic Jar · 8 oz",
        imagePreset: "signature", imagePath: null, unitPriceCents: price.totalCents, quantity: item.quantity, lineTotalCents: price.totalCents * item.quantity,
        maxQuantity: 10, issue,
        recipe: { recipeId: r.id, name: r.name, description: r.description, components, basePriceCents: price.basePriceCents, premiumCents: price.premiumCents },
      });
    }
  }

  const promotion = await loadPromotionRule(cart?.promoCode);
  const fulfillment = (cart?.fulfillment === "DELIVERY" ? "DELIVERY" : "PICKUP") as FulfillmentMethod;
  const totals = computeOrderTotals({ lines: lines.map(toPriced), promotion, fulfillment, settings: pricing, now: new Date() });
  return {
    exists: Boolean(cart),
    lines,
    itemCount: lines.reduce((s, l) => s + l.quantity, 0),
    budgetCents: cart?.budgetCents ?? null,
    promoCode: cart?.promoCode ?? null,
    promotion,
    fulfillment,
    totals,
    budget: budgetStatus(cart?.budgetCents ?? null, totals.totalCents),
    pricing,
    hasIssues: lines.some((l) => l.issue !== null),
  };
}

function mergeAll(needs: MaterialNeed[]): MaterialNeed[] {
  const map = new Map<string, number>();
  for (const n of needs) map.set(n.materialId, (map.get(n.materialId) ?? 0) + n.quantity);
  return [...map.entries()].map(([materialId, quantity]) => ({ materialId, quantity }));
}

export function toPriced(line: CartLineView): PricedLine {
  return { productId: line.productId, unitPriceCents: line.unitPriceCents, quantity: line.quantity };
}

export async function getCartView(): Promise<CartView> {
  return buildCartView(await findCart());
}

export async function getCartRecord() {
  return findCart();
}
