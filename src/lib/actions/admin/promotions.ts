"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { promotionFormSchema } from "@/lib/domain/validation";
import { parseDollarsToCents } from "@/lib/domain/money";
import { fail, invalid, ok, safeError, type ActionResult } from "../result";

export interface PromotionInput {
  id?: string | null;
  code: string;
  description: string;
  type: "PERCENT" | "FIXED";
  percent: string;
  amount: string;
  minSubtotal: string;
  productId: string;
  startsAt: string; // yyyy-mm-dd or ""
  expiresAt: string;
  usageLimit: string;
  active: boolean;
}

function refresh() {
  revalidatePath("/admin", "layout");
  revalidatePath("/cart");
  revalidatePath("/checkout");
}

const dateField = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal(""));

/** Dates are whole days in the shop's local time: a code runs from the start of its first day to the end of its last. */
function toDate(value: string, endOfDay: boolean): Date | null {
  if (!value) return null;
  const [y, m, d] = value.split("-").map(Number);
  return endOfDay ? new Date(y, m - 1, d, 23, 59, 59, 999) : new Date(y, m - 1, d, 0, 0, 0, 0);
}

function toNumber(value: string): number | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : Number.NaN;
}

export async function savePromotionAction(input: PromotionInput): Promise<ActionResult<{ id: string }>> {
  try {
    const admin = await assertAdmin();
    const dates = z.object({ startsAt: dateField, expiresAt: dateField }).safeParse(input);
    if (!dates.success) return fail("Enter dates as calendar dates.", { startsAt: "Use a valid date." });

    const minSubtotalCents = input.minSubtotal.trim() ? parseDollarsToCents(input.minSubtotal) : 0;
    const amountCents = input.type === "FIXED" ? (input.amount.trim() ? parseDollarsToCents(input.amount) : null) : null;
    const errors: Record<string, string> = {};
    if (minSubtotalCents === null) errors.minSubtotalCents = "Enter an amount like 40 or 40.00.";
    if (input.type === "FIXED" && input.amount.trim() && amountCents === null) errors.amountCents = "Enter an amount like 5 or 5.00.";
    const usage = toNumber(input.usageLimit);
    if (usage !== null && !Number.isInteger(usage)) errors.usageLimit = "Use a whole number, or leave it empty for no limit.";
    const percent = input.type === "PERCENT" ? toNumber(input.percent) : null;
    if (percent !== null && Number.isNaN(percent)) errors.percent = "Enter a number between 1 and 90.";
    if (Object.keys(errors).length) return fail("Please check the highlighted fields.", errors);

    const parsed = promotionFormSchema.safeParse({
      code: input.code,
      description: input.description,
      type: input.type,
      percent,
      amountCents,
      minSubtotalCents,
      productId: input.productId || null,
      startsAt: toDate(input.startsAt, false),
      expiresAt: toDate(input.expiresAt, true),
      usageLimit: usage,
      active: Boolean(input.active),
    });
    if (!parsed.success) return invalid(parsed.error);
    const v = parsed.data;
    if (v.percent !== null && v.type === "PERCENT" && Math.round(v.percent * 100) !== v.percent * 100) return fail("Please check the highlighted fields.", { percent: "Use at most two decimal places." });

    if (v.productId && !(await prisma.product.findUnique({ where: { id: v.productId }, select: { id: true } }))) return fail("That candle no longer exists.", { productId: "Choose another candle." });

    const clash = await prisma.promotion.findUnique({ where: { code: v.code }, select: { id: true } });
    if (clash && clash.id !== input.id) return fail("Another promotion already uses this code.", { code: "This code is taken." });

    const data = {
      code: v.code,
      description: v.description,
      type: v.type,
      percentBps: v.type === "PERCENT" ? Math.round((v.percent ?? 0) * 100) : null,
      amountCents: v.type === "FIXED" ? v.amountCents : null,
      minSubtotalCents: v.minSubtotalCents,
      productId: v.productId,
      startsAt: v.startsAt,
      expiresAt: v.expiresAt,
      usageLimit: v.usageLimit,
      active: v.active,
    };

    let id: string;
    if (input.id) {
      const existing = await prisma.promotion.findUnique({ where: { id: input.id }, include: { _count: { select: { redemptions: true } } } });
      if (!existing) return fail("This promotion was deleted. Refresh the page.");
      if (existing._count.redemptions > 0 && existing.code !== v.code) return fail("Customers have already used this code, so it cannot be renamed. Create a new promotion instead.", { code: "Already used at checkout." });
      if (v.usageLimit !== null) {
        const used = await prisma.promotionRedemption.count({ where: { promotionId: input.id, voided: false } });
        if (v.usageLimit < used) return fail(`This code has already been used ${used} times.`, { usageLimit: `Set the limit to at least ${used}.` });
      }
      await prisma.promotion.update({ where: { id: input.id }, data });
      id = input.id;
    } else {
      id = (await prisma.promotion.create({ data })).id;
    }
    await prisma.activityLog.create({ data: { type: "PROMOTION", message: `Promotion ${v.code} ${input.id ? "updated" : "created"}`, actorUserId: admin.id } });
    refresh();
    return ok({ id }, input.id ? `${v.code} saved.` : `${v.code} created.`);
  } catch (error) {
    return safeError(error);
  }
}

export async function setPromotionActiveAction(id: string, active: boolean): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    const promotion = await prisma.promotion.update({ where: { id: String(id) }, data: { active: Boolean(active) } });
    await prisma.activityLog.create({ data: { type: "PROMOTION", message: `Promotion ${promotion.code} ${active ? "resumed" : "paused"}`, actorUserId: admin.id } });
    refresh();
    return ok(undefined, active ? `${promotion.code} is live again.` : `${promotion.code} is paused. Customers can no longer use it.`);
  } catch (error) {
    return safeError(error);
  }
}

/** Only codes nobody has used can be deleted; used codes stay for the order history and can be paused. */
export async function deletePromotionAction(id: string): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    const promotion = await prisma.promotion.findUnique({ where: { id: String(id) }, include: { _count: { select: { redemptions: true } } } });
    if (!promotion) return fail("This promotion was already deleted.");
    if (promotion._count.redemptions > 0) return fail("Customers have used this code, so it is kept for order records. Pause it instead.");
    await prisma.promotion.delete({ where: { id: promotion.id } });
    await prisma.activityLog.create({ data: { type: "PROMOTION", message: `Promotion ${promotion.code} deleted`, actorUserId: admin.id } });
    refresh();
    return ok(undefined, `${promotion.code} deleted.`);
  } catch (error) {
    return safeError(error);
  }
}
