import "server-only";
import { UserFacingError } from "@/lib/errors";
import { randomBytes, randomUUID } from "node:crypto";
import { prisma, type Tx } from "./db";
import { buildCartView, getCartRecord, toPriced } from "./cart";
import { customFormulation, getSettings, pricingSettings } from "./settings";
import { loadPromotionRule } from "./promotions";
import { customUnitCost, variantCostBreakdown } from "./costing-service";
import { computeOrderTotals } from "@/lib/domain/pricing";
import { customMaterialNeeds, planCancellation } from "@/lib/domain/inventory";
import { adminCanCancel, canTransition, customerCanCancel, customerCanModify, isFulfillmentStatus, restoresCustomMaterials, STATUS_LABELS } from "@/lib/domain/order-status";
import type { FulfillmentMethod, OrderStatus } from "@/lib/domain/constants";
import { applyBps } from "@/lib/domain/money";
import { storefrontVariant } from "@/lib/domain/storefront";
import { blendProfile, profileFromRecord } from "@/lib/domain/fragrance";
import type { CurrentUser } from "./auth";
import { DEMO_ACCOUNTS } from "@/lib/demo/accounts";
import { localDemoEnabled } from "@/lib/demo/config";
import { DEMO_ORDER_EVENT } from "@/lib/demo/order-notice";
import { getDemoStatus } from "@/lib/server/demo";

export class OrderError extends UserFacingError {}

const ORDER_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function orderNumber(date: Date): string {
  const bytes = randomBytes(5);
  let suffix = "";
  for (let i = 0; i < 5; i++) suffix += ORDER_CHARS[bytes[i] % ORDER_CHARS.length];
  const yy = String(date.getFullYear()).slice(2);
  return `SU-${yy}${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}-${suffix}`;
}

export interface CheckoutData {
  idempotencyKey: string;
  customerName: string;
  email: string;
  phone: string;
  fulfillmentMethod: FulfillmentMethod;
  addressLine1?: string;
  city?: string;
  state?: string;
  postalCode?: string;
  notes?: string;
}

/** Atomically reserve finished stock; returns false if not enough is available. */
async function reserveVariant(tx: Tx, variantId: string, quantity: number): Promise<boolean> {
  const changed = await tx.$executeRaw`UPDATE "ProductVariant" SET "stockReserved" = "stockReserved" + ${quantity} WHERE "id" = ${variantId} AND "active" = 1 AND "stockOnHand" - "stockReserved" >= ${quantity}`;
  return changed === 1;
}

/** Atomically consume raw material; returns false if stock would go negative. */
async function consumeMaterial(tx: Tx, materialId: string, quantity: number): Promise<boolean> {
  const changed = await tx.$executeRaw`UPDATE "Material" SET "quantityOnHand" = ROUND("quantityOnHand" - ${quantity}, 2) WHERE "id" = ${materialId} AND "quantityOnHand" >= ${quantity}`;
  return changed === 1;
}

/**
 * Creates an order from the current cart. Everything that matters is recalculated here on the
 * server: prices, promotion eligibility, tax, fees and stock. One idempotency key can only ever
 * produce one order, so double-clicks and resubmits are safe.
 */
export async function placeOrder(data: CheckoutData, user: CurrentUser | null): Promise<{ number: string; accessToken: string }> {
  const existing = await prisma.order.findUnique({ where: { idempotencyKey: data.idempotencyKey } });
  if (existing) return { number: existing.number, accessToken: existing.accessToken };

  const settings = await getSettings();
  if (data.fulfillmentMethod === "PICKUP" && !settings.pickupEnabled) throw new OrderError("Pickup is not available right now.");
  if (data.fulfillmentMethod === "DELIVERY" && !settings.deliveryEnabled) throw new OrderError("Delivery is not available right now.");

  const cart = await getCartRecord();
  const view = await buildCartView(cart);
  if (!cart || view.lines.length === 0) throw new OrderError("Your cart is empty.");
  if (view.hasIssues) throw new OrderError("Some items in your cart need attention before checkout.");

  const now = new Date();
  const formulation = customFormulation(settings);
  const demoOrder = localDemoEnabled()
    && user?.email === DEMO_ACCOUNTS.customer.email
    && (await getDemoStatus()).active;

  // Unit costs are snapshotted for gross-profit reporting (computed before the transaction).
  const unitCosts = new Map<string, number>();
  for (const line of view.lines) {
    if (line.variantId) {
      const breakdown = await variantCostBreakdown(line.variantId, settings.defaultTargetMarginBps);
      unitCosts.set(line.id, breakdown?.manufacturingCostCents ?? 0);
    } else if (line.recipe) {
      unitCosts.set(line.id, await customUnitCost(line.recipe.components.map((c) => ({ materialId: c.materialId, pct: c.pct }))));
    }
  }

  return prisma.$transaction(async (tx) => {
    const promotion = await loadPromotionRule(cart.promoCode, tx);
    const totals = computeOrderTotals({ lines: view.lines.map(toPriced), promotion, fulfillment: data.fulfillmentMethod, settings: pricingSettings(settings), now });
    const promotionApplied = promotion && !totals.promotionError ? promotion : null;

    let number = orderNumber(now);
    for (let attempt = 0; attempt < 5 && (await tx.order.findUnique({ where: { number } })); attempt++) number = orderNumber(now);
    const accessToken = randomBytes(18).toString("base64url");

    const order = await tx.order.create({
      data: {
        number, accessToken, idempotencyKey: data.idempotencyKey, userId: user?.id ?? null,
        customerName: data.customerName, email: data.email, phone: data.phone, fulfillmentMethod: data.fulfillmentMethod,
        addressLine1: data.fulfillmentMethod === "DELIVERY" ? data.addressLine1 : null,
        city: data.fulfillmentMethod === "DELIVERY" ? data.city : null,
        state: data.fulfillmentMethod === "DELIVERY" ? data.state?.toUpperCase() : null,
        postalCode: data.fulfillmentMethod === "DELIVERY" ? data.postalCode : null,
        notes: data.notes || null,
        status: "PLACED", paymentStatus: "PAID", paymentReference: `SIM-${randomUUID().slice(0, 8).toUpperCase()}`,
        subtotalCents: totals.subtotalCents, discountCents: totals.discountCents, taxCents: totals.taxCents,
        deliveryFeeCents: totals.deliveryFeeCents, totalCents: totals.totalCents,
        costOfGoodsCents: view.lines.reduce((s, l) => s + (unitCosts.get(l.id) ?? 0) * l.quantity, 0),
        promotionCode: promotionApplied?.code ?? null, placedAt: now,
        events: { create: { toStatus: "PLACED", actor: "CUSTOMER", note: "Order placed with simulated payment" } },
      },
    });

    for (const line of view.lines) {
      if (line.variantId) {
        if (!(await reserveVariant(tx, line.variantId, line.quantity))) {
          throw new OrderError(`${line.name} just sold out or has fewer than ${line.quantity} left. Your cart has been kept.`);
        }
        const variant = await tx.productVariant.findUniqueOrThrow({ where: { id: line.variantId }, include: { product: true } });
        await tx.inventoryTransaction.create({
          data: { variantId: variant.id, type: "RESERVE", quantityDelta: 0, reservedDelta: line.quantity, balanceAfter: variant.stockOnHand, orderId: order.id, note: `Reserved for ${number}` },
        });
        await tx.orderItem.create({
          data: {
            orderId: order.id, kind: "STANDARD", productId: variant.productId, variantId: variant.id, name: variant.product.name, variantLabel: `${variant.label} · ${variant.sizeOz} oz`,
            family: variant.product.family, unitPriceCents: line.unitPriceCents, quantity: line.quantity, lineTotalCents: line.lineTotalCents,
            unitCostCents: unitCosts.get(line.id) ?? 0, imagePreset: variant.product.imagePreset,
          },
        });
      } else if (line.recipe) {
        const recipe = line.recipe;
        const needs = customMaterialNeeds(recipe.components.map((c) => ({ materialId: c.materialId, pct: c.pct })), formulation, line.quantity);
        for (const need of needs) {
          if (!(await consumeMaterial(tx, need.materialId, need.quantity))) {
            throw new OrderError(`We no longer have enough materials to pour "${recipe.name}". Please edit the blend or lower the quantity.`);
          }
          const material = await tx.material.findUniqueOrThrow({ where: { id: need.materialId } });
          await tx.inventoryTransaction.create({
            data: { materialId: material.id, type: "CONSUME", quantityDelta: -need.quantity, balanceAfter: material.quantityOnHand, orderId: order.id, note: `Made-to-order materials for ${number}` },
          });
        }
        const recipeRecord = await tx.customRecipe.findUniqueOrThrow({ where: { id: recipe.recipeId }, include: { profile: true, components: { include: { ingredient: true } } } });
        const profile = profileFromRecord(recipeRecord.profile);
        await tx.orderItem.create({
          data: {
            orderId: order.id, kind: "CUSTOM", customRecipeId: recipe.recipeId, name: recipe.name, variantLabel: "Signature Blend, Classic Jar",
            family: Object.entries(profile).sort((a, b) => b[1] - a[1])[0][0].toUpperCase(),
            unitPriceCents: line.unitPriceCents, quantity: line.quantity, lineTotalCents: line.lineTotalCents, unitCostCents: unitCosts.get(line.id) ?? 0,
            imagePreset: "signature",
            recipeSnapshot: JSON.stringify({
              name: recipe.name, description: recipe.description, profile,
              components: recipe.components.map((c) => ({ ingredientId: c.ingredientId, key: recipeRecord.components.find((rc) => rc.ingredientId === c.ingredientId)?.ingredient.key, name: c.name, pct: c.pct, color: c.color })),
              basePriceCents: recipe.basePriceCents, premiumCents: recipe.premiumCents,
            }),
          },
        });
      }
    }

    if (promotionApplied) {
      await tx.promotionRedemption.create({ data: { promotionId: promotionApplied.id, orderId: order.id, discountCents: totals.discountCents } });
    }
    // The cart is emptied; custom recipes stay linked to their order items.
    await tx.cartItem.deleteMany({ where: { cartId: cart.id } });
    await tx.cart.update({ where: { id: cart.id }, data: { promoCode: null } });
    await tx.activityLog.create({ data: { type: "ORDER", message: `New order ${number} from ${data.customerName} (${(totals.totalCents / 100).toFixed(2)} USD)`, actorUserId: user?.id ?? null } });
    if (demoOrder) {
      await tx.activityLog.create({ data: { type: DEMO_ORDER_EVENT, message: order.id, actorUserId: user?.id } });
    }
    if (user) {
      await tx.user.update({ where: { id: user.id }, data: { phone: data.phone } });
    }
    return { number, accessToken };
  });
}

/**
 * Cancels an order and gives back exactly what it still holds:
 * - finished candles still reserved → released;
 * - custom-blend materials → restored only when cancelled before PREPARING (see inventory policy).
 * The simulated payment is refunded and any promotion redemption is voided.
 */
export async function cancelOrder(orderId: string, actor: { kind: "CUSTOMER" | "ADMIN"; userId: string }, reason: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { transactions: true } });
    if (!order) throw new OrderError("Order not found.");
    if (actor.kind === "CUSTOMER") {
      if (order.userId !== actor.userId) throw new OrderError("Order not found.");
      if (!customerCanCancel(order.status)) throw new OrderError(`Orders that are ${STATUS_LABELS[order.status as OrderStatus].toLowerCase()} can no longer be cancelled online. Please contact us.`);
    } else if (!adminCanCancel(order.status)) {
      throw new OrderError(`An order that is ${STATUS_LABELS[order.status as OrderStatus].toLowerCase()} cannot be cancelled. Issue a refund instead.`);
    }
    const plan = planCancellation(order.transactions, restoresCustomMaterials(order.status));
    for (const release of plan.releases) {
      const variant = await tx.productVariant.update({ where: { id: release.variantId }, data: { stockReserved: { decrement: release.quantity } } });
      await tx.inventoryTransaction.create({ data: { variantId: variant.id, type: "RELEASE", quantityDelta: 0, reservedDelta: -release.quantity, balanceAfter: variant.stockOnHand, orderId, note: `Released after ${order.number} was cancelled`, actorUserId: actor.userId } });
    }
    for (const restore of plan.restores) {
      const material = await tx.material.update({ where: { id: restore.materialId }, data: { quantityOnHand: { increment: restore.quantity } } });
      await tx.inventoryTransaction.create({ data: { materialId: material.id, type: "RESTORE", quantityDelta: restore.quantity, balanceAfter: material.quantityOnHand, orderId, note: `Restored after ${order.number} was cancelled`, actorUserId: actor.userId } });
    }
    await tx.order.update({
      where: { id: orderId },
      data: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason, paymentStatus: "REFUNDED", refundedCents: order.totalCents },
    });
    await tx.orderStatusEvent.create({
      data: {
        orderId, fromStatus: order.status, toStatus: "CANCELLED", actor: actor.kind,
        note: `${reason}${plan.restores.length === 0 && order.transactions.some((t) => t.type === "CONSUME") ? " · Custom candle already in production; materials not restored" : ""} · Simulated refund issued`,
      },
    });
    await tx.promotionRedemption.updateMany({ where: { orderId }, data: { voided: true } });
    await tx.activityLog.create({ data: { type: "ORDER", message: `Order ${order.number} cancelled by ${actor.kind === "ADMIN" ? "the business" : "the customer"}`, actorUserId: actor.userId } });
  });
}

/** Moves an order along the state machine. READY / SHIPPED hands reserved stock to the customer. */
export async function updateOrderStatus(orderId: string, to: OrderStatus, admin: CurrentUser, note?: string): Promise<void> {
  if (to === "CANCELLED") return cancelOrder(orderId, { kind: "ADMIN", userId: admin.id }, note || "Cancelled by the business");
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true, transactions: true } });
    if (!order) throw new OrderError("Order not found.");
    if (!canTransition(order.status, to, order.fulfillmentMethod as FulfillmentMethod)) {
      throw new OrderError(`An order cannot move from ${STATUS_LABELS[order.status as OrderStatus]} to ${STATUS_LABELS[to]}.`);
    }
    if (isFulfillmentStatus(to)) {
      const plan = planCancellation(order.transactions, false); // what is still reserved
      for (const held of plan.releases) {
        const variant = await tx.productVariant.update({ where: { id: held.variantId }, data: { stockOnHand: { decrement: held.quantity }, stockReserved: { decrement: held.quantity } } });
        await tx.inventoryTransaction.create({ data: { variantId: variant.id, type: "FULFILL", quantityDelta: -held.quantity, reservedDelta: -held.quantity, balanceAfter: variant.stockOnHand, orderId, note: `Fulfilled ${order.number}`, actorUserId: admin.id } });
      }
    }
    await tx.order.update({ where: { id: orderId }, data: { status: to } });
    await tx.orderStatusEvent.create({ data: { orderId, fromStatus: order.status, toStatus: to, actor: "ADMIN", note: note || null } });
    await tx.activityLog.create({ data: { type: "ORDER", message: `Order ${order.number} marked ${STATUS_LABELS[to].toLowerCase()}`, actorUserId: admin.id } });
  });
}

/** Simulated refund for an order that is not cancelled (e.g. a damaged candle after pickup). */
export async function refundOrder(orderId: string, amountCents: number, admin: CurrentUser, reason: string): Promise<void> {
  if (!Number.isInteger(amountCents) || amountCents <= 0) throw new OrderError("Enter a refund amount greater than $0.");
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order) throw new OrderError("Order not found.");
    const refundable = order.totalCents - order.refundedCents;
    if (amountCents > refundable) throw new OrderError(`At most ${(refundable / 100).toFixed(2)} can still be refunded.`);
    const refunded = order.refundedCents + amountCents;
    await tx.order.update({ where: { id: orderId }, data: { refundedCents: refunded, paymentStatus: refunded >= order.totalCents ? "REFUNDED" : "PARTIALLY_REFUNDED" } });
    await tx.orderStatusEvent.create({ data: { orderId, fromStatus: order.status, toStatus: order.status, actor: "ADMIN", note: `Simulated refund of $${(amountCents / 100).toFixed(2)}: ${reason}` } });
    await tx.activityLog.create({ data: { type: "ORDER", message: `Refunded $${(amountCents / 100).toFixed(2)} on ${order.number}`, actorUserId: admin.id } });
  });
}

/** Customers may change how they receive an order while it is still PLACED. */
export async function modifyOrder(
  orderId: string,
  userId: string,
  changes: { fulfillmentMethod: FulfillmentMethod; phone: string; addressLine1?: string; city?: string; state?: string; postalCode?: string; notes?: string },
): Promise<void> {
  const settings = await getSettings();
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId } });
    if (!order || order.userId !== userId) throw new OrderError("Order not found.");
    if (!customerCanModify(order.status)) throw new OrderError("This order is already being prepared and can no longer be changed online.");
    if (changes.fulfillmentMethod !== order.fulfillmentMethod) {
      if (changes.fulfillmentMethod === "PICKUP" && !settings.pickupEnabled) throw new OrderError("Pickup is not available right now.");
      if (changes.fulfillmentMethod === "DELIVERY" && !settings.deliveryEnabled) throw new OrderError("Delivery is not available right now.");
    }
    const taxable = order.subtotalCents - order.discountCents;
    const deliveryFeeCents = changes.fulfillmentMethod === "DELIVERY" && taxable < settings.freeDeliveryThresholdCents ? settings.deliveryFeeCents : 0;
    const taxCents = applyBps(taxable, settings.taxRateBps);
    const totalCents = taxable + taxCents + deliveryFeeCents;
    const difference = totalCents - order.totalCents;
    const delivery = changes.fulfillmentMethod === "DELIVERY";
    await tx.order.update({
      where: { id: orderId },
      data: {
        fulfillmentMethod: changes.fulfillmentMethod, phone: changes.phone, notes: changes.notes || null,
        addressLine1: delivery ? changes.addressLine1 : null, city: delivery ? changes.city : null, state: delivery ? changes.state?.toUpperCase() : null, postalCode: delivery ? changes.postalCode : null,
        deliveryFeeCents, taxCents, totalCents,
        refundedCents: difference < 0 ? order.refundedCents - difference : order.refundedCents,
        paymentStatus: difference < 0 ? "PARTIALLY_REFUNDED" : order.paymentStatus,
      },
    });
    const money = difference === 0 ? "No price change" : difference > 0 ? `Simulated additional charge of $${(difference / 100).toFixed(2)}` : `Simulated refund of $${(-difference / 100).toFixed(2)}`;
    await tx.orderStatusEvent.create({ data: { orderId, fromStatus: order.status, toStatus: order.status, actor: "CUSTOMER", note: `Changed to ${delivery ? "delivery" : "pickup"} · ${money}` } });
  });
}

/** Adds the items of a past order back into the cart (custom blends are copied). */
export async function reorderToCart(orderId: string, userId: string, cartId: string): Promise<{ added: number; skipped: string[] }> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: { include: { variant: { include: { product: { include: { variants: { where: { active: true }, orderBy: { sortOrder: "asc" } } } } } }, customRecipe: { include: { components: true, profile: true } } } } } });
  if (!order || order.userId !== userId) throw new OrderError("Order not found.");
  let added = 0;
  const skipped: string[] = [];
  for (const item of order.items) {
    if (item.variant) {
      // Sizes that are no longer sold cannot be reordered.
      if (item.variant.product.status !== "PUBLISHED" || storefrontVariant(item.variant.product.variants)?.id !== item.variant.id) {
        skipped.push(item.name);
        continue;
      }
      const existing = await prisma.cartItem.findFirst({ where: { cartId, variantId: item.variant.id } });
      if (existing) await prisma.cartItem.update({ where: { id: existing.id }, data: { quantity: Math.min(50, existing.quantity + item.quantity) } });
      else await prisma.cartItem.create({ data: { cartId, variantId: item.variant.id, quantity: item.quantity } });
      added++;
    } else if (item.customRecipe) {
      const source = item.customRecipe;
      const ingredients = await prisma.fragranceIngredient.findMany({ where: { id: { in: source.components.map((c) => c.ingredientId) } }, include: { profile: true } });
      const profile = blendProfile(source.components.map((c) => ({ profile: profileFromRecord(ingredients.find((i) => i.id === c.ingredientId)!.profile), weight: c.pct })));
      const fp = await prisma.fragranceProfile.create({ data: profile });
      const copy = await prisma.customRecipe.create({
        data: { name: source.name, description: source.description, userId, profileId: fp.id, components: { create: source.components.map((c) => ({ ingredientId: c.ingredientId, pct: c.pct, sortOrder: c.sortOrder })) } },
      });
      await prisma.cartItem.create({ data: { cartId, customRecipeId: copy.id, quantity: item.quantity } });
      added++;
    } else {
      skipped.push(item.name);
    }
  }
  return { added, skipped };
}
