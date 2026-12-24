"use server";

import { revalidatePath } from "next/cache";
import { scentPersonality } from "@/lib/domain/scent-leads";
import { aggregateAnswers, sanitizeAnswers } from "@/lib/domain/scentdna";
import { scentLeadSchema } from "@/lib/domain/validation";
import { assertAdmin, assertUser } from "@/lib/server/auth";
import { prisma } from "@/lib/server/db";
import { fail, invalid, ok, safeError, type ActionResult } from "./result";

/** Keeps a visitor's name, email and ScentDNA. The profile is worked out again here from their answers. */
export async function saveScentLeadAction(input: unknown, answersInput: unknown): Promise<ActionResult> {
  const parsed = scentLeadSchema.safeParse(input);
  if (!parsed.success) return invalid(parsed.error);
  const { isComplete, profile } = aggregateAnswers(sanitizeAnswers(answersInput));
  if (!isComplete) return fail("Answer every question before saving your ScentDNA.");
  const { name, email, marketingConsent } = parsed.data;
  // An unticked box on a second visit is not a request to unsubscribe, so earlier consent is kept.
  const consent = marketingConsent ? { marketingConsent, consentUpdatedAt: new Date() } : {};
  const personality = scentPersonality(profile).name;
  try {
    await assertUser();
    await prisma.scentLead.upsert({
      where: { email },
      create: { name, email, personality, ...consent, profile: { create: profile } },
      update: { name, personality, ...consent, profile: { update: profile } },
    });
    revalidatePath("/admin/customers", "layout");
    // The same answer for new and known addresses, so the form never reveals who has signed up.
    return ok(undefined, "Your ScentDNA is saved with us.");
  } catch (error) {
    return safeError(error);
  }
}

/** Removes a sign-up for good, for example when the person asks. */
export async function removeScentLeadAction(id: string): Promise<ActionResult> {
  try {
    await assertAdmin();
    const lead = await prisma.scentLead.findUnique({ where: { id: String(id) } });
    if (!lead) return fail("That sign-up has already been removed.");
    // The profile owns nothing else, and deleting it removes the sign-up with it.
    await prisma.fragranceProfile.delete({ where: { id: lead.profileId } });
    revalidatePath("/admin/customers", "layout");
    return ok(undefined, `${lead.name} was removed from the list.`);
  } catch (error) {
    return safeError(error);
  }
}
