"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/server/db";
import { assertUser, getCurrentUser } from "@/lib/server/auth";
import { cancelOrder, modifyOrder, reorderToCart } from "@/lib/server/orders";
import { ensureCartId } from "@/lib/server/cart";
import { aggregateAnswers, sanitizeAnswers } from "@/lib/domain/scentdna";
import { addressSchema, nameSchema, phoneSchema } from "@/lib/domain/validation";
import { fail, invalid, ok, safeError, type ActionResult } from "./result";

export async function updateProfileAction(input: { name: string; phone: string }): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in again.");
  const parsed = z.object({ name: nameSchema, phone: z.union([phoneSchema, z.literal("")]) }).safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  await prisma.user.update({ where: { id: user.id }, data: { name: parsed.data.name, phone: parsed.data.phone || null } });
  revalidatePath("/account");
  return ok(undefined, "Profile updated.");
}

/** Marketing consent: opting out records an unsubscribe time, which Smart CRM always respects. */
export async function setMarketingConsentAction(consent: boolean): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("Please sign in again.");
  const now = new Date();
  await prisma.customerProfile.upsert({
    where: { userId: user.id },
    create: { userId: user.id, marketingConsent: consent, consentUpdatedAt: now, unsubscribedAt: consent ? null : now },
    update: { marketingConsent: consent, consentUpdatedAt: now, unsubscribedAt: consent ? null : now },
  });
  revalidatePath("/account");
  return ok(undefined, consent ? "You'll receive scent recommendations by email (simulated)." : "You've been unsubscribed from marketing.");
}

/** Saves a completed ScentDNA questionnaire to the signed-in account. */
export async function saveScentProfileAction(answersInput: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) return fail("Sign in to save your ScentDNA profile.");
  const answers = sanitizeAnswers(answersInput);
  const result = aggregateAnswers(answers);
  if (!result.isComplete) return fail("Answer every question before saving your profile.");
  await prisma.$transaction(async (tx) => {
    const responseProfile = await tx.fragranceProfile.create({ data: result.profile });
    await tx.scentDnaResponse.create({
      data: { userId: user.id, profileId: responseProfile.id, answers: { create: Object.entries(answers).map(([questionId, answerId]) => ({ questionId, answerId })) } },
    });
    const existing = await tx.customerProfile.findUnique({ where: { userId: user.id } });
    if (existing?.scentProfileId) {
      await tx.fragranceProfile.update({ where: { id: existing.scentProfileId }, data: result.profile });
    } else {
      const saved = await tx.fragranceProfile.create({ data: result.profile });
      await tx.customerProfile.upsert({
        where: { userId: user.id },
        create: { userId: user.id, scentProfileId: saved.id },
        update: { scentProfileId: saved.id },
      });
    }
  });
  revalidatePath("/", "layout");
  return ok(undefined, "Your ScentDNA profile is saved to your account.");
}

export async function cancelMyOrderAction(orderId: string): Promise<ActionResult> {
  try {
    const user = await assertUser();
    await cancelOrder(String(orderId), { kind: "CUSTOMER", userId: user.id }, "Cancelled by customer");
    revalidatePath("/account", "layout");
    return ok(undefined, "Your order was cancelled and a simulated refund was issued.");
  } catch (error) {
    return safeError(error);
  }
}

const modifySchema = z
  .object({ fulfillmentMethod: z.enum(["PICKUP", "DELIVERY"]), phone: phoneSchema, notes: z.string().trim().max(300).optional(), addressLine1: z.string().optional(), city: z.string().optional(), state: z.string().optional(), postalCode: z.string().optional() })
  .superRefine((value, ctx) => {
    if (value.fulfillmentMethod !== "DELIVERY") return;
    const parsed = addressSchema.safeParse(value);
    if (!parsed.success) for (const issue of parsed.error.issues) ctx.addIssue(issue);
  });

export async function modifyMyOrderAction(orderId: string, input: Record<string, unknown>): Promise<ActionResult> {
  const parsed = modifySchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    const user = await assertUser();
    await modifyOrder(String(orderId), user.id, parsed.data);
    revalidatePath("/account", "layout");
    return ok(undefined, "Your order was updated.");
  } catch (error) {
    return safeError(error);
  }
}

export async function reorderAction(orderId: string): Promise<ActionResult<{ added: number }>> {
  try {
    const user = await assertUser();
    const cartId = await ensureCartId();
    const result = await reorderToCart(String(orderId), user.id, cartId);
    revalidatePath("/", "layout");
    if (result.added === 0) return fail("None of these items are available any more.");
    return ok({ added: result.added }, result.skipped.length ? `Added to cart. Not available: ${result.skipped.join(", ")}.` : "Items added to your cart.");
  } catch (error) {
    return safeError(error);
  }
}
