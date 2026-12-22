"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { assertAdmin } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { getRedeemablePromotions, loadCrmCustomers } from "@/lib/server/admin/customers";
import { buildAudience, validateThreshold } from "@/lib/domain/crm";
import { profileFromRecord } from "@/lib/domain/fragrance";
import { fail, invalid, ok, safeError, type ActionResult } from "../result";

const campaignSchema = z.object({
  productId: z.string().min(1, "Choose a candle to promote."),
  threshold: z.number().int().min(0).max(100),
  subject: z.string().trim().min(3, "Write a subject line.").max(120, "Keep the subject under 120 characters."),
  message: z.string().trim().min(10, "Write a short message.").max(1000, "Keep the message under 1,000 characters."),
  promotionId: z.string().min(1).nullable(),
});

/**
 * Records a simulated campaign. The audience is rebuilt here from the database with the same
 * consent rules the preview uses, so a stale or edited browser list can never add a recipient.
 * No email is sent.
 */
export async function createCampaignAction(input: z.input<typeof campaignSchema>): Promise<ActionResult<{ campaignId: string; recipientCount: number }>> {
  const parsed = campaignSchema.safeParse({ ...input, threshold: validateThreshold(input?.threshold) });
  if (!parsed.success) return invalid(parsed.error);
  const { productId, threshold, subject, message, promotionId } = parsed.data;
  try {
    const admin = await assertAdmin();
    const product = await prisma.product.findFirst({ where: { id: productId, status: "PUBLISHED" }, include: { profile: true } });
    if (!product) return fail("That candle is not published, so it cannot be promoted.");

    const usesCode = subject.includes("{code}") || message.includes("{code}");
    let promotion: { id: string; code: string } | null = null;
    if (promotionId) {
      const redeemable = await getRedeemablePromotions();
      promotion = redeemable.find((p) => p.id === promotionId) ?? null;
      if (!promotion) return fail("That promotion is no longer active. Choose another or send without one.", { promotionId: "No longer active." });
    } else if (usesCode) {
      return fail("The message uses {code} but no promotion is attached.", { message: "Attach a promotion or remove {code}." });
    }

    const result = buildAudience(profileFromRecord(product.profile), await loadCrmCustomers(), threshold);
    if (result.audience.length === 0) return fail("No customers meet this match threshold. Lower it to reach more people.");

    const campaign = await prisma.$transaction(async (tx) => {
      const created = await tx.campaign.create({
        data: {
          name: `${product.name} ScentDNA match`,
          productId: product.id,
          thresholdPct: threshold,
          subject,
          message,
          promotionId: promotion?.id ?? null,
          recipientCount: result.audience.length,
          avgCompatibility: result.averageScore ?? 0,
          status: "SIMULATED_SENT",
          createdById: admin.id,
          recipients: { create: result.audience.map((c) => ({ userId: c.userId, compatibility: c.score })) },
        },
      });
      await tx.activityLog.create({
        data: { type: "CAMPAIGN", message: `Simulated campaign for ${product.name} sent to ${result.audience.length} customers`, actorUserId: admin.id },
      });
      return created;
    });
    revalidatePath("/admin", "layout");
    return ok({ campaignId: campaign.id, recipientCount: result.audience.length }, `Campaign recorded for ${result.audience.length} customers. No real email was sent.`);
  } catch (error) {
    return safeError(error);
  }
}
