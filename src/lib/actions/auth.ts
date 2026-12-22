"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/server/db";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/server/auth";
import { mergeGuestCartInto } from "@/lib/server/cart";
import { loginSchema, registerSchema } from "@/lib/domain/validation";
import { fail, invalid, type ActionResult } from "./result";

function safeNext(next: unknown, fallback: string): string {
  // Only same-site relative paths are allowed (prevents open redirects).
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : fallback;
}

// Simple in-memory throttle: at most 8 failed logins per email per 10 minutes.
const failures = new Map<string, { count: number; first: number }>();
function tooManyAttempts(email: string): boolean {
  const entry = failures.get(email);
  if (!entry) return false;
  if (Date.now() - entry.first > 10 * 60_000) {
    failures.delete(email);
    return false;
  }
  return entry.count >= 8;
}
function recordFailure(email: string) {
  const entry = failures.get(email);
  if (!entry || Date.now() - entry.first > 10 * 60_000) failures.set(email, { count: 1, first: Date.now() });
  else entry.count++;
}

export async function loginAction(_: unknown, formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return invalid(parsed.error);
  const { email, password } = parsed.data;
  if (tooManyAttempts(email)) return fail("Too many attempts. Please wait a few minutes and try again.");
  const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
  // The same message for unknown email and wrong password avoids revealing which accounts exist.
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    recordFailure(email);
    return fail("That email and password don't match our records.");
  }
  failures.delete(email);
  await createSession(user.id);
  await mergeGuestCartInto(user.id);
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next"), user.role.name === "ADMIN" ? "/admin" : "/account"));
}

export async function registerAction(_: unknown, formData: FormData): Promise<ActionResult> {
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    marketingConsent: formData.get("marketingConsent") === "on",
  });
  if (!parsed.success) return invalid(parsed.error);
  const { name, email, password, marketingConsent } = parsed.data;
  if (await prisma.user.findUnique({ where: { email } })) {
    return fail("An account with this email already exists.", { email: "An account with this email already exists. Try signing in." });
  }
  const role = await prisma.role.findUniqueOrThrow({ where: { name: "CUSTOMER" } });
  const user = await prisma.user.create({
    data: {
      name, email, passwordHash: await hashPassword(password), roleId: role.id,
      customerProfile: { create: { marketingConsent, consentUpdatedAt: new Date() } },
    },
  });
  await createSession(user.id);
  await mergeGuestCartInto(user.id);
  revalidatePath("/", "layout");
  redirect(safeNext(formData.get("next"), "/account?welcome=1"));
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  revalidatePath("/", "layout");
  redirect("/");
}
