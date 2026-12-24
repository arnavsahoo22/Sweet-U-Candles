"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/server/db";
import { ensureCartId, getCartRecord, getCartView, type CartView } from "@/lib/server/cart";
import { getCurrentUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { loadPromotionRule } from "@/lib/server/promotions";
import { evaluatePromotion } from "@/lib/domain/pricing";
import { availableToSell } from "@/lib/domain/inventory";
import { storefrontVariant } from "@/lib/domain/storefront";
import { blendProfile, profileFromRecord, rankDimensions } from "@/lib/domain/fragrance";
import { validateBlend } from "@/lib/domain/balancing";
import { describeBlend } from "@/lib/domain/description";
import { stockLimitedMaxPct } from "@/lib/domain/inventory";
import { validateBudget } from "@/lib/domain/budget";
import { budgetInputSchema, customBlendSchema, promoCodeSchema, quantitySchema } from "@/lib/domain/validation";
import { parseDollarsToCents } from "@/lib/domain/money";
import { fail, invalid, ok, safeError, type ActionResult } from "./result";

const signInMessage = "Please sign in to continue.";

function refresh() {
  revalidatePath("/", "layout");
}

export async function addToCartAction(variantId: string, quantityInput: number): Promise<ActionResult<CartView>> {
  if (!(await getCurrentUser())) return fail(signInMessage);
  const quantity = quantitySchema.safeParse(quantityInput);
  if (!quantity.success) return invalid(quantity.error, quantity.error.issues[0].message);
  try {
    const variant = await prisma.productVariant.findUnique({
      where: { id: String(variantId) },
      include: { product: { include: { variants: { where: { active: true }, orderBy: { sortOrder: "asc" } } } } },
    });
    if (!variant || variant.product.status !== "PUBLISHED" || storefrontVariant(variant.product.variants)?.id !== variant.id) return fail("This candle is not available.");
    const cartId = await ensureCartId();
    const existing = await prisma.cartItem.findFirst({ where: { cartId, variantId: variant.id } });
    const desired = (existing?.quantity ?? 0) + quantity.data;
    const available = availableToSell(variant);
    if (available <= 0) return fail(`${variant.product.name} is sold out.`);
    if (desired > available) return fail(`Only ${available} ${variant.label} candles are available${existing ? ` (you already have ${existing.quantity} in your cart)` : ""}.`);
    if (desired > 50) return fail("You can order up to 50 of one item.");
    if (existing) await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: desired } });
    else await prisma.cartItem.create({ data: { cartId, variantId: variant.id, quantity: quantity.data } });
    refresh();
    return ok(await getCartView(), `${variant.product.name} added to your cart.`);
  } catch (error) {
    return safeError(error);
  }
}

async function ownedItem(itemId: string) {
  const cart = await getCartRecord();
  if (!cart) return null;
  return prisma.cartItem.findFirst({ where: { id: String(itemId), cartId: cart.id }, include: { variant: true } });
}

export async function updateCartItemAction(itemId: string, quantityInput: number): Promise<ActionResult<CartView>> {
  if (!(await getCurrentUser())) return fail(signInMessage);
  const quantity = quantitySchema.safeParse(quantityInput);
  if (!quantity.success) return invalid(quantity.error, quantity.error.issues[0].message);
  const item = await ownedItem(itemId);
  if (!item) return fail("That item is no longer in your cart.");
  if (item.variant) {
    const available = availableToSell(item.variant);
    if (quantity.data > available) return fail(available > 0 ? `Only ${available} available.` : "This candle is sold out.");
  } else if (quantity.data > 10) {
    return fail("Custom blends are limited to 10 per order.");
  }
  await prisma.cartItem.update({ where: { id: item.id }, data: { quantity: quantity.data } });
  refresh();
  return ok(await getCartView());
}

export async function removeCartItemAction(itemId: string): Promise<ActionResult<CartView>> {
  if (!(await getCurrentUser())) return fail(signInMessage);
  const item = await ownedItem(itemId);
  if (!item) return fail("That item is no longer in your cart.");
  await prisma.cartItem.delete({ where: { id: item.id } });
  refresh();
  return ok(await getCartView(), "Removed from your cart.");
}

export async function setBudgetAction(input: string | null): Promise<ActionResult<CartView>> {
  if (!(await getCurrentUser())) return fail(signInMessage);
  const cartId = await ensureCartId();
  if (input === null || input.trim() === "") {
    await prisma.cart.update({ where: { id: cartId }, data: { budgetCents: null } });
    refresh();
    return ok(await getCartView(), "Budget mode turned off.");
  }
  const format = budgetInputSchema.safeParse(input);
  if (!format.success) return fail(format.error.issues[0].message);
  const cents = parseDollarsToCents(format.data);
  const valid = validateBudget(cents);
  if (!valid.ok) return fail(valid.reason);
  await prisma.cart.update({ where: { id: cartId }, data: { budgetCents: valid.cents } });
  refresh();
  return ok(await getCartView(), "Budget saved.");
}

export async function setCartFulfillmentAction(method: string): Promise<ActionResult<CartView>> {
  if (!(await getCurrentUser())) return fail(signInMessage);
  if (method !== "PICKUP" && method !== "DELIVERY") return fail("Choose pickup or delivery.");
  const cartId = await ensureCartId();
  await prisma.cart.update({ where: { id: cartId }, data: { fulfillment: method } });
  refresh();
  return ok(await getCartView());
}

export async function applyPromoAction(codeInput: string): Promise<ActionResult<CartView>> {
  if (!(await getCurrentUser())) return fail(signInMessage);
  const code = promoCodeSchema.safeParse(codeInput);
  if (!code.success) return fail(code.error.issues[0].message);
  const view = await getCartView();
  if (view.lines.length === 0) return fail("Add something to your cart first.");
  const promotion = await loadPromotionRule(code.data);
  if (!promotion) return fail("We don't recognize that code.");
  const check = evaluatePromotion(promotion, view.lines.map((l) => ({ productId: l.productId, unitPriceCents: l.unitPriceCents, quantity: l.quantity })), new Date());
  if (!check.ok) return fail(check.reason);
  const cartId = await ensureCartId();
  await prisma.cart.update({ where: { id: cartId }, data: { promoCode: promotion.code } });
  refresh();
  return ok(await getCartView(), `${promotion.code} applied.`);
}

export async function removePromoAction(): Promise<ActionResult<CartView>> {
  if (!(await getCurrentUser())) return fail(signInMessage);
  const cart = await getCartRecord();
  if (cart) await prisma.cart.update({ where: { id: cart.id }, data: { promoCode: null } });
  refresh();
  return ok(await getCartView());
}

/**
 * Saves a Scent Lab blend into the cart (or replaces an existing blend when editing).
 * The blend is validated again here against live ingredient availability and stock.
 */
export async function saveCustomBlendAction(input: { name: string; components: { ingredientId: string; pct: number }[]; quantity: number; cartItemId?: string | null }): Promise<ActionResult<{ cartItemId: string }>> {
  const user = await getCurrentUser();
  if (!user) return fail(signInMessage);
  const parsed = customBlendSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, parsed.error.issues[0].message);
  try {
    const settings = await getSettings();
    const ingredients = await prisma.fragranceIngredient.findMany({
      where: { id: { in: parsed.data.components.map((c) => c.ingredientId) } },
      include: { profile: true, material: true },
    });
    const rules = new Map(ingredients.map((i) => {
      const stockMax = stockLimitedMaxPct(i.material.quantityOnHand / parsed.data.quantity, { waxGrams: settings.customWaxGrams, fragranceLoadBps: settings.customFragranceLoadBps });
      const pct = parsed.data.components.find((c) => c.ingredientId === i.id)?.pct ?? 0;
      return [i.id, { id: i.id, name: i.name, active: i.active, inStock: stockMax >= pct, minPct: i.minPct, maxPct: i.maxPct }];
    }));
    const validation = validateBlend(parsed.data.components, rules, settings.customMaxIngredients);
    if (!validation.valid) return fail(validation.errors[0]);

    const sorted = [...parsed.data.components].sort((a, b) => b.pct - a.pct);
    const profile = blendProfile(sorted.map((c) => ({ profile: profileFromRecord(ingredients.find((i) => i.id === c.ingredientId)!.profile), weight: c.pct })));
    const description = describeBlend(
      sorted.map((c) => {
        const ing = ingredients.find((i) => i.id === c.ingredientId)!;
        return { name: ing.name, descriptor: ing.descriptor, pct: c.pct, dominantDimension: rankDimensions(profileFromRecord(ing.profile))[0].dimension };
      }),
      profile,
    );
    const cartId = await ensureCartId();

    let replacing: { id: string; customRecipeId: string | null } | null = null;
    if (input.cartItemId) {
      replacing = await prisma.cartItem.findFirst({ where: { id: input.cartItemId, cartId }, select: { id: true, customRecipeId: true } });
    }
    const itemId = await prisma.$transaction(async (tx) => {
      const fp = await tx.fragranceProfile.create({ data: profile });
      const recipe = await tx.customRecipe.create({
        data: {
          name: parsed.data.name, description, userId: user.id, profileId: fp.id,
          components: { create: sorted.map((c, i) => ({ ingredientId: c.ingredientId, pct: c.pct, sortOrder: i })) },
        },
      });
      if (replacing) {
        await tx.cartItem.update({ where: { id: replacing.id }, data: { customRecipeId: recipe.id, quantity: parsed.data.quantity } });
        return replacing.id;
      }
      const created = await tx.cartItem.create({ data: { cartId, customRecipeId: recipe.id, quantity: parsed.data.quantity } });
      return created.id;
    });
    refresh();
    return ok({ cartItemId: itemId }, replacing ? `${parsed.data.name} updated in your cart.` : `${parsed.data.name} added to your cart.`);
  } catch (error) {
    return safeError(error);
  }
}
