"use server";

import { rm } from "node:fs/promises";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { DEMO_ACCOUNTS, type DemoRole } from "@/lib/demo/accounts";
import { DEMO_ORDER_EVENT, type DemoOrderNotice } from "@/lib/demo/order-notice";
import { demoUploadDirectory, localDemoEnabled } from "@/lib/demo/config";
import { createSession, destroySession, verifyPassword } from "@/lib/server/auth";
import { CART_COOKIE } from "@/lib/server/cart";
import { prisma } from "@/lib/server/db";
import { DEMO_COOKIE, getDemoStatus } from "@/lib/server/demo";
import { UserFacingError } from "@/lib/errors";
import { fail, ok, safeError, type ActionResult } from "./result";

export type DemoCommand = "activate" | "exit" | "customer" | "owner" | "clear-cart" | "reset";

export async function beginDemoBusinessAction(): Promise<ActionResult<DemoOrderNotice>> {
  if (!localDemoEnabled() || (await getDemoStatus()).role !== "owner") return fail("Sign in as the demo owner first.");
  try {
    const event = await prisma.activityLog.findFirst({
      where: { type: DEMO_ORDER_EVENT, actor: { email: DEMO_ACCOUNTS.customer.email, isDemo: true } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    });
    const order = event && await prisma.order.findFirst({
      where: { id: event.message, user: { email: DEMO_ACCOUNTS.customer.email, isDemo: true } },
      select: { id: true, number: true, customerName: true, totalCents: true },
    });
    if (!order) return fail("Place an order as the demo customer first.");
    (await cookies()).set(DEMO_COOKIE, "active", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 86_400 });
    return ok(order);
  } catch (error) {
    return safeError(error, "The demo order could not be loaded.");
  }
}

async function signInDemo(role: DemoRole) {
  const account = DEMO_ACCOUNTS[role];
  const user = await prisma.user.findUnique({ where: { email: account.email }, include: { role: true } });
  if (!user?.isDemo || user.role.name !== account.role || !(await verifyPassword(account.password, user.passwordHash))) {
    throw new UserFacingError("The seeded demo account is unavailable.");
  }
  await destroySession();
  (await cookies()).delete(CART_COOKIE);
  await createSession(user.id);
}

export async function runDemoAction(command: DemoCommand): Promise<ActionResult> {
  if (!localDemoEnabled()) return fail("Demo Mode is unavailable.");
  const status = await getDemoStatus();
  if (command !== "activate" && !status.active) return fail("Activate Demo Mode first.");

  try {
    const store = await cookies();
    switch (command) {
      case "activate":
        await signInDemo("customer");
        store.set(DEMO_COOKIE, "active", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 30 * 86_400 });
        break;
      case "exit":
        await destroySession();
        store.delete(CART_COOKIE);
        store.delete(DEMO_COOKIE);
        break;
      case "customer":
      case "owner":
        if (status.role !== command) await signInDemo(command);
        break;
      case "clear-cart": {
        if (!status.role) return fail("Switch to a demo account first.");
        const customer = await prisma.user.findFirst({ where: { email: DEMO_ACCOUNTS.customer.email, isDemo: true, role: { name: "CUSTOMER" } } });
        if (!customer) return fail("The seeded demo customer is unavailable.");
        await prisma.cart.deleteMany({ where: { userId: customer.id } });
        store.delete(CART_COOKIE);
        break;
      }
      case "reset": {
        if (!status.role) return fail("Switch to a demo account first.");
        const { seedDemoData } = await import("../../../prisma/seed-data");
        await seedDemoData(prisma, true);
        await signInDemo("customer");
        await rm(demoUploadDirectory, { recursive: true, force: true });
        break;
      }
      default:
        return fail("Unknown demo action.");
    }
    revalidatePath("/", "layout");
    return ok(undefined);
  } catch (error) {
    return safeError(error, "That demo action could not finish. Please try again.");
  }
}
