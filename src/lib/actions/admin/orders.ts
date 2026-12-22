"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/server/auth";
import { cancelOrder, refundOrder, updateOrderStatus } from "@/lib/server/orders";
import { ORDER_STATUSES } from "@/lib/domain/constants";
import { fail, invalid, ok, safeError, type ActionResult } from "../result";

function refresh(orderId: string) {
  revalidatePath("/admin", "layout");
  revalidatePath(`/admin/orders/${orderId}`);
  revalidatePath("/account", "layout");
  revalidatePath("/order", "layout");
}

const statusSchema = z.object({ orderId: z.string().min(1), status: z.enum(ORDER_STATUSES), note: z.string().trim().max(300).optional() });

export async function updateOrderStatusAction(input: z.input<typeof statusSchema>): Promise<ActionResult> {
  const parsed = statusSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    const admin = await assertAdmin();
    await updateOrderStatus(parsed.data.orderId, parsed.data.status, admin, parsed.data.note);
    refresh(parsed.data.orderId);
    return ok(undefined, "Order status updated. The customer's tracking page now shows the change.");
  } catch (error) {
    return safeError(error);
  }
}

export async function adminCancelOrderAction(orderId: string, reason: string): Promise<ActionResult> {
  try {
    const admin = await assertAdmin();
    const cleanReason = String(reason ?? "").trim().slice(0, 300);
    if (cleanReason.length < 3) return fail("Add a short reason for the customer's records.");
    await cancelOrder(String(orderId), { kind: "ADMIN", userId: admin.id }, cleanReason);
    refresh(String(orderId));
    return ok(undefined, "Order cancelled, stock restored and a simulated refund recorded.");
  } catch (error) {
    return safeError(error);
  }
}

const refundSchema = z.object({ orderId: z.string().min(1), amountCents: z.number().int().positive("Enter an amount greater than $0."), reason: z.string().trim().min(3, "Add a short reason.").max(300) });

export async function refundOrderAction(input: z.input<typeof refundSchema>): Promise<ActionResult> {
  const parsed = refundSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error, parsed.error.issues[0]?.message);
  try {
    const admin = await assertAdmin();
    await refundOrder(parsed.data.orderId, parsed.data.amountCents, admin, parsed.data.reason);
    refresh(parsed.data.orderId);
    return ok(undefined, "Simulated refund recorded. No real money was moved.");
  } catch (error) {
    return safeError(error);
  }
}
