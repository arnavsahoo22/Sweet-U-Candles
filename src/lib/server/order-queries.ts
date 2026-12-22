import "server-only";
import { timingSafeEqual } from "node:crypto";
import { prisma } from "./db";
import { getCurrentUser } from "./auth";

const orderInclude = {
  items: { orderBy: { id: "asc" as const } },
  events: { orderBy: { createdAt: "asc" as const } },
  user: { select: { id: true, name: true, email: true } },
};

export type OrderWithDetails = NonNullable<Awaited<ReturnType<typeof findByNumber>>>;

function findByNumber(number: string) {
  return prisma.order.findUnique({ where: { number }, include: orderInclude });
}

function tokensMatch(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/**
 * Loads an order only for someone allowed to see it: the customer who placed it, an admin, or a
 * guest holding the private access token from their confirmation link.
 */
export async function getOrderForViewer(number: string, token: string | null | undefined): Promise<OrderWithDetails | null> {
  const order = await findByNumber(number);
  if (!order) return null;
  const user = await getCurrentUser();
  if (user?.isAdmin) return order;
  if (user && order.userId === user.id) return order;
  if (token && tokensMatch(token, order.accessToken)) return order;
  return null;
}

export async function getCustomerOrders(userId: string) {
  return prisma.order.findMany({ where: { userId }, include: { items: true }, orderBy: { placedAt: "desc" } });
}

export async function getCustomerOrder(userId: string, orderId: string) {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: orderInclude });
  if (!order || order.userId !== userId) return null;
  return order;
}

export interface RecipeSnapshot {
  name: string;
  description: string;
  components: { ingredientId: string; key?: string; name: string; pct: number; color: string }[];
  basePriceCents?: number;
  premiumCents?: number;
}

export function parseRecipe(snapshot: string | null): RecipeSnapshot | null {
  if (!snapshot) return null;
  try {
    const parsed = JSON.parse(snapshot) as RecipeSnapshot;
    return Array.isArray(parsed.components) ? parsed : null;
  } catch {
    return null;
  }
}
