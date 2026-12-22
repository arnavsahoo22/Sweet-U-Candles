"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/server/auth";
import { placeOrder } from "@/lib/server/orders";
import { checkoutSchema } from "@/lib/domain/validation";
import { invalid, ok, safeError, type ActionResult } from "./result";

export async function placeOrderAction(input: Record<string, unknown>): Promise<ActionResult<{ number: string; accessToken: string }>> {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  try {
    const user = await getCurrentUser();
    const result = await placeOrder(parsed.data, user);
    revalidatePath("/", "layout");
    return ok(result);
  } catch (error) {
    return safeError(error, "We couldn't place your order. Nothing was charged; please try again.");
  }
}
