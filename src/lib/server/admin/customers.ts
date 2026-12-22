import "server-only";
import { prisma } from "../db";
import { ROLE_CUSTOMER } from "@/lib/domain/constants";
import { consentState, summarizeCustomerOrders, type ConsentState, type CustomerSummary } from "@/lib/domain/customers";
import { isZeroProfile, profileFromRecord, type ScentProfile } from "@/lib/domain/fragrance";
import type { CrmCustomer } from "@/lib/domain/crm";
import { promotionState } from "@/lib/domain/promotions";

const profileSelect = { floral: true, woody: true, sweet: true, fresh: true, citrus: true, earthy: true } as const;

export interface DirectoryCustomer {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  createdAt: Date;
  isDemo: boolean;
  consent: ConsentState;
  profile: ScentProfile | null;
  hasProfile: boolean;
  summary: CustomerSummary;
}

/** Every registered customer with lifetime figures. The dataset is small enough to aggregate in memory. */
export async function getCustomerDirectory(): Promise<DirectoryCustomer[]> {
  const users = await prisma.user.findMany({
    where: { role: { name: ROLE_CUSTOMER } },
    select: {
      id: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
      isDemo: true,
      customerProfile: { select: { marketingConsent: true, unsubscribedAt: true, scentProfile: { select: profileSelect } } },
      orders: { select: { status: true, totalCents: true, refundedCents: true, placedAt: true } },
    },
  });
  return users.map((u) => {
    const raw = u.customerProfile?.scentProfile ?? null;
    const hasProfile = Boolean(raw && !isZeroProfile(raw));
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      createdAt: u.createdAt,
      isDemo: u.isDemo,
      consent: consentState(u.customerProfile?.marketingConsent ?? false, u.customerProfile?.unsubscribedAt ?? null),
      profile: hasProfile && raw ? profileFromRecord(raw) : null,
      hasProfile,
      summary: summarizeCustomerOrders(u.orders),
    };
  });
}

export async function getCustomerDetail(id: string) {
  const user = await prisma.user.findFirst({
    where: { id, role: { name: ROLE_CUSTOMER } },
    include: {
      customerProfile: { include: { scentProfile: true } },
      orders: { orderBy: { placedAt: "desc" }, include: { items: { select: { quantity: true, kind: true, name: true } } } },
      campaignReceipts: { orderBy: { createdAt: "desc" }, include: { campaign: { select: { id: true, name: true, subject: true, createdAt: true, product: { select: { name: true } }, promotion: { select: { code: true } } } } } },
      scentResponses: { orderBy: { createdAt: "desc" }, take: 1, select: { createdAt: true } },
      customRecipes: { select: { id: true } },
    },
  });
  if (!user) return null;
  const raw = user.customerProfile?.scentProfile ?? null;
  const profile = raw && !isZeroProfile(raw) ? profileFromRecord(raw) : null;
  return {
    user,
    profile,
    consent: consentState(user.customerProfile?.marketingConsent ?? false, user.customerProfile?.unsubscribedAt ?? null),
    summary: summarizeCustomerOrders(user.orders),
    lastQuizAt: user.scentResponses[0]?.createdAt ?? null,
    customRecipeCount: user.customRecipes.length,
  };
}

/** Customers in the shape the Smart CRM audience builder needs (consent fields included, never filtered here). */
export async function loadCrmCustomers(): Promise<CrmCustomer[]> {
  const directory = await getCustomerDirectory();
  return directory.map((c) => ({
    userId: c.id,
    name: c.name,
    email: c.email,
    marketingConsent: c.consent !== "NOT_OPTED_IN",
    unsubscribedAt: c.consent === "UNSUBSCRIBED" ? new Date(0) : null,
    profile: c.profile,
    totalSpentCents: c.summary.spentCents,
    orderCount: c.summary.orderCount,
  }));
}

/** Published products with a fragrance profile, for the CRM product picker. */
export async function getCrmProducts() {
  const products = await prisma.product.findMany({
    where: { status: "PUBLISHED" },
    orderBy: { name: "asc" },
    select: { id: true, name: true, slug: true, family: true, profile: { select: profileSelect } },
  });
  return products.filter((p) => p.profile && !isZeroProfile(p.profile)).map((p) => ({ id: p.id, name: p.name, slug: p.slug, family: p.family, profile: profileFromRecord(p.profile!) }));
}

/** Promotions that a campaign could include right now. */
export async function getRedeemablePromotions(now = new Date()) {
  const promotions = await prisma.promotion.findMany({
    orderBy: { code: "asc" },
    include: { product: { select: { name: true } }, _count: { select: { redemptions: { where: { voided: false } } } } },
  });
  return promotions
    .filter((p) => promotionState({ ...p, usedCount: p._count.redemptions }, now) === "ACTIVE")
    .map((p) => ({ id: p.id, code: p.code, description: p.description, type: p.type, percentBps: p.percentBps, amountCents: p.amountCents, minSubtotalCents: p.minSubtotalCents, productId: p.productId, productName: p.product?.name ?? null }));
}

export async function getCampaignHistory() {
  return prisma.campaign.findMany({
    orderBy: { createdAt: "desc" },
    include: { product: { select: { name: true, id: true } }, promotion: { select: { code: true } }, createdBy: { select: { name: true } } },
  });
}
