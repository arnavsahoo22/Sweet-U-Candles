// Fragrance profiles: the shared math behind ScentDNA, Scent Lab and Smart CRM.
//
// A profile is six non-negative numbers (floral, woody, sweet, fresh, citrus, earthy) that
// sum to 1. Every comparison in the app goes through `compatibility`, so a customer, a product
// and a custom blend are always compared the same way.

import { SCENT_DIMENSIONS, type ScentDimension, DIMENSION_LABELS } from "./constants";

export type ScentProfile = Record<ScentDimension, number>;

export function emptyProfile(): ScentProfile {
  return { floral: 0, woody: 0, sweet: 0, fresh: 0, citrus: 0, earthy: 0 };
}

/** Even split; used as the safe fallback for a zero or invalid vector. */
export function uniformProfile(): ScentProfile {
  const share = 1 / SCENT_DIMENSIONS.length;
  return { floral: share, woody: share, sweet: share, fresh: share, citrus: share, earthy: share };
}

/** Accepts partial or messy input and returns clean, finite, non-negative values. */
export function sanitizeVector(input: Partial<Record<string, unknown>> | null | undefined): ScentProfile {
  const result = emptyProfile();
  if (!input) return result;
  for (const dimension of SCENT_DIMENSIONS) {
    const value = Number(input[dimension]);
    result[dimension] = Number.isFinite(value) && value > 0 ? value : 0;
  }
  return result;
}

export function profileTotal(profile: ScentProfile): number {
  let total = 0;
  for (const dimension of SCENT_DIMENSIONS) total += profile[dimension];
  return total;
}

/** True when the vector has no usable signal (all zeros / invalid). */
export function isZeroProfile(profile: Partial<Record<string, unknown>> | null | undefined): boolean {
  return profileTotal(sanitizeVector(profile)) === 0;
}

/**
 * Scales a vector so its six values sum to exactly 1.
 * A zero-sum or invalid vector cannot express a preference, so it becomes the uniform profile
 * instead of producing NaN from a division by zero.
 */
export function normalizeProfile(input: Partial<Record<string, unknown>> | null | undefined): ScentProfile {
  const clean = sanitizeVector(input);
  const total = profileTotal(clean);
  if (total === 0) return uniformProfile();
  const result = emptyProfile();
  for (const dimension of SCENT_DIMENSIONS) result[dimension] = clean[dimension] / total;
  return result;
}

/**
 * Normalized Manhattan similarity, as a 0–100 score.
 *
 *   compatibility = 100 × (1 − 0.5 × Σ |a[i] − b[i]|)
 *
 * For two normalized profiles the summed absolute difference is between 0 (identical) and
 * 2 (no overlap at all), so halving it gives a distance between 0 and 1.
 * It is a heuristic preference score, not a validated prediction of satisfaction.
 */
export function compatibility(
  profileA: Partial<Record<string, unknown>> | null | undefined,
  profileB: Partial<Record<string, unknown>> | null | undefined,
): number {
  const a = normalizeProfile(profileA);
  const b = normalizeProfile(profileB);
  let distance = 0;
  for (const dimension of SCENT_DIMENSIONS) distance += Math.abs(a[dimension] - b[dimension]);
  const score = 100 * (1 - 0.5 * distance);
  return Math.min(100, Math.max(0, score));
}

export function roundScore(score: number): number {
  return Math.round(score);
}

export interface WeightedProfile {
  profile: ScentProfile;
  /** Share of the blend, either as a fraction (0–1) or a percentage (0–100); normalized here. */
  weight: number;
}

/**
 * Combined profile of a blend:  blendProfile = Σ ingredientProfile × ingredientProportion.
 * Weights are re-normalized so callers may pass whole-number percentages.
 */
export function blendProfile(parts: WeightedProfile[]): ScentProfile {
  const totalWeight = parts.reduce((sum, part) => sum + Math.max(0, part.weight || 0), 0);
  if (totalWeight === 0) return uniformProfile();
  const result = emptyProfile();
  for (const part of parts) {
    const share = Math.max(0, part.weight || 0) / totalWeight;
    const ingredient = normalizeProfile(part.profile);
    for (const dimension of SCENT_DIMENSIONS) result[dimension] += ingredient[dimension] * share;
  }
  return normalizeProfile(result);
}

export interface RankedDimension {
  dimension: ScentDimension;
  label: string;
  value: number;
}

/** Dimensions sorted from strongest to weakest (ties keep the canonical order). */
export function rankDimensions(profile: ScentProfile): RankedDimension[] {
  const normalized = normalizeProfile(profile);
  return SCENT_DIMENSIONS.map((dimension) => ({
    dimension,
    label: DIMENSION_LABELS[dimension],
    value: normalized[dimension],
  })).sort((a, b) => b.value - a.value);
}

/**
 * The families that define a profile: the strongest one, plus any other family that is at
 * least 75% as strong (so "woody & earthy" profiles are described as both).
 */
export function dominantDimensions(profile: ScentProfile, maxCount = 2): RankedDimension[] {
  const ranked = rankDimensions(profile);
  const top = ranked[0];
  const result = [top];
  for (let i = 1; i < ranked.length && result.length < maxCount; i++) {
    if (ranked[i].value >= top.value * 0.75 && ranked[i].value > 0.15) result.push(ranked[i]);
  }
  return result;
}

/** Profile values as whole percentages that always add up to exactly 100 (largest remainder). */
export function profileToPercentages(profile: ScentProfile): Record<ScentDimension, number> {
  const normalized = normalizeProfile(profile);
  const raw = SCENT_DIMENSIONS.map((dimension) => normalized[dimension] * 100);
  const floors = raw.map(Math.floor);
  let remainder = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const item of order) {
    if (remainder <= 0) break;
    floors[item.index] += 1;
    remainder -= 1;
  }
  const result = {} as Record<ScentDimension, number>;
  SCENT_DIMENSIONS.forEach((dimension, index) => (result[dimension] = floors[index]));
  return result;
}

export function profileFromRecord(record: {
  floral: number;
  woody: number;
  sweet: number;
  fresh: number;
  citrus: number;
  earthy: number;
}): ScentProfile {
  return normalizeProfile(record);
}
