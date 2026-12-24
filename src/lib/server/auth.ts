import "server-only";
import { UserFacingError } from "@/lib/errors";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "./db";
import { ROLE_ADMIN } from "@/lib/domain/constants";
import { localDemoEnabled } from "@/lib/demo/config";
import { DEMO_SESSION_COOKIE } from "@/lib/demo/cookies";

// Session design: the browser holds a random 256-bit token in an httpOnly cookie; the database
// stores only its SHA-256 hash, so a leaked database cannot be used to hijack sessions.

export const SESSION_COOKIE = localDemoEnabled() ? DEMO_SESSION_COOKIE : "suc_session";
const SESSION_DAYS = 30;

export function hashToken(raw: string): string {
  return createHash("sha256").update(raw).digest("hex");
}

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

function cookieOptions(expires: Date) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    // Local demos run over plain http, so Secure is opt-in via COOKIE_SECURE=true for https hosts.
    secure: process.env.COOKIE_SECURE === "true",
    path: "/",
    expires,
  };
}

export async function createSession(userId: string): Promise<void> {
  const raw = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86_400_000);
  await prisma.session.create({ data: { id: hashToken(raw), userId, expiresAt } });
  const store = await cookies();
  store.set(SESSION_COOKIE, raw, cookieOptions(expiresAt));
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (raw) await prisma.session.deleteMany({ where: { id: hashToken(raw) } });
  store.delete(SESSION_COOKIE);
}

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  role: string;
  isAdmin: boolean;
}

/** The signed-in user for this request (memoized per request), or null. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const store = await cookies();
  const raw = store.get(SESSION_COOKIE)?.value;
  if (!raw) return null;
  const session = await prisma.session.findUnique({
    where: { id: hashToken(raw) },
    include: { user: { include: { role: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  const { user } = session;
  return { id: user.id, email: user.email, name: user.name, phone: user.phone, role: user.role.name, isAdmin: user.role.name === ROLE_ADMIN };
});

/** Only return a destination on this site. */
export function getSafeNext(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) return;
  const origin = "https://sweet-u.invalid";
  if (!URL.canParse(value, origin)) return;
  const url = new URL(value, origin);
  if (url.origin !== origin || url.pathname.startsWith("//")) return;
  return url.pathname + url.search + url.hash;
}

/** For pages: redirect to login when signed out. */
export async function requireUser(
  nextPath = "/account",
  searchParams?: Record<string, string | string[] | undefined>,
): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(searchParams ?? {})) {
      for (const entry of typeof value === "string" ? [value] : value ?? []) query.append(key, entry);
    }
    const destination = query.size ? `${nextPath}?${query}` : nextPath;
    redirect(`/login?next=${encodeURIComponent(destination)}`);
  }
  return user;
}

/** For admin pages: signed-out users go to login; signed-in customers get a 403-style redirect. */
export async function requireAdminPage(nextPath = "/admin"): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(nextPath)}`);
  if (!user.isAdmin) redirect("/unauthorized");
  return user;
}

export class AuthorizationError extends UserFacingError {}

/** For server actions and route handlers: throws instead of redirecting. */
export async function assertAdmin(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user || !user.isAdmin) throw new AuthorizationError("Administrator access is required.");
  return user;
}

export async function assertUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) throw new AuthorizationError("Please sign in to continue.");
  return user;
}
