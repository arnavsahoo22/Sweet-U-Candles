// Smart CRM: consent-aware audience selection using ScentDNA profiles.
// A customer can only be targeted when ALL of these are true:
//   - they opted in to marketing, and have not unsubscribed since;
//   - they have a saved ScentDNA profile (otherwise there is nothing to compare);
//   - their compatibility with the product is at or above the chosen threshold.

import { compatibility, emptyProfile, normalizeProfile, type ScentProfile, isZeroProfile } from "./fragrance";
import { SCENT_DIMENSIONS } from "./constants";

export interface CrmCustomer {
  userId: string;
  name: string;
  email: string;
  marketingConsent: boolean;
  unsubscribedAt: Date | null;
  profile: ScentProfile | null;
  totalSpentCents: number;
  orderCount: number;
}

export type Exclusion = "NO_CONSENT" | "UNSUBSCRIBED" | "NO_PROFILE";

export function marketingExclusion(customer: CrmCustomer): Exclusion | null {
  if (!customer.marketingConsent) return "NO_CONSENT";
  if (customer.unsubscribedAt) return "UNSUBSCRIBED";
  if (!customer.profile || isZeroProfile(customer.profile)) return "NO_PROFILE";
  return null;
}

export interface ScoredCustomer extends CrmCustomer {
  score: number;
}

export interface AudienceResult {
  audience: ScoredCustomer[];
  eligible: ScoredCustomer[];
  excluded: Record<Exclusion, number>;
  averageScore: number | null;
  bands: { label: string; min: number; max: number; count: number; inAudience: boolean }[];
  audienceProfile: ScentProfile | null;
}

export const SCORE_BANDS = [
  { label: "90–100", min: 90, max: 100 },
  { label: "80–89", min: 80, max: 89.999 },
  { label: "70–79", min: 70, max: 79.999 },
  { label: "60–69", min: 60, max: 69.999 },
  { label: "Below 60", min: 0, max: 59.999 },
];

export function validateThreshold(value: unknown): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return 70;
  return Math.min(100, Math.max(0, Math.round(n)));
}

export function buildAudience(productProfile: ScentProfile, customers: CrmCustomer[], thresholdInput: number): AudienceResult {
  const threshold = validateThreshold(thresholdInput);
  const excluded: Record<Exclusion, number> = { NO_CONSENT: 0, UNSUBSCRIBED: 0, NO_PROFILE: 0 };
  const eligible: ScoredCustomer[] = [];
  for (const customer of customers) {
    const reason = marketingExclusion(customer);
    if (reason) {
      excluded[reason]++;
      continue;
    }
    eligible.push({ ...customer, score: compatibility(customer.profile, productProfile) });
  }
  eligible.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  const audience = eligible.filter((customer) => customer.score >= threshold);
  const averageScore = audience.length ? audience.reduce((s, c) => s + c.score, 0) / audience.length : null;

  let audienceProfile: ScentProfile | null = null;
  if (audience.length) {
    const sum = emptyProfile();
    for (const customer of audience) {
      const p = normalizeProfile(customer.profile);
      for (const d of SCENT_DIMENSIONS) sum[d] += p[d];
    }
    audienceProfile = normalizeProfile(sum);
  }

  const bands = SCORE_BANDS.map((band) => ({
    ...band,
    count: eligible.filter((c) => c.score >= band.min && c.score <= band.max).length,
    inAudience: band.max >= threshold,
  }));
  return { audience, eligible, excluded, averageScore, bands, audienceProfile };
}

/** Fills {firstName}, {productName}, {match} and {code} placeholders in a campaign template. */
export function renderTemplate(template: string, values: { firstName: string; productName: string; match: number; code?: string | null }): string {
  return template
    .replaceAll("{firstName}", values.firstName)
    .replaceAll("{productName}", values.productName)
    .replaceAll("{match}", `${Math.round(values.match)}%`)
    .replaceAll("{code}", values.code ?? "");
}
