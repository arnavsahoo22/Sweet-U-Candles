import { describe, expect, it } from "vitest";
import { blendProfile, compatibility, dominantDimensions, normalizeProfile, profileToPercentages, uniformProfile } from "@/lib/domain/fragrance";
import { aggregateAnswers, sanitizeAnswers } from "@/lib/domain/scentdna";
import { SCENTDNA_QUESTIONS } from "@/lib/domain/scentdna-questions";

const sum = (p: Record<string, number>) => Object.values(p).reduce((a, b) => a + b, 0);

describe("normalizeProfile", () => {
  it("scales a vector to sum to 1", () => {
    const p = normalizeProfile({ floral: 2, woody: 2, sweet: 0, fresh: 0, citrus: 0, earthy: 0 });
    expect(p.floral).toBeCloseTo(0.5);
    expect(sum(p)).toBeCloseTo(1);
  });
  it("turns zero, negative and invalid vectors into the uniform profile", () => {
    expect(normalizeProfile({})).toEqual(uniformProfile());
    expect(normalizeProfile({ floral: -5, woody: Number.NaN })).toEqual(uniformProfile());
    expect(normalizeProfile(null)).toEqual(uniformProfile());
  });
});

describe("compatibility", () => {
  it("is 100 for identical profiles and 0 for disjoint ones", () => {
    expect(compatibility({ floral: 1 }, { floral: 3 })).toBeCloseTo(100);
    expect(compatibility({ floral: 1 }, { woody: 1 })).toBeCloseTo(0);
  });
  it("matches the documented formula", () => {
    // a = (0.5, 0.5, 0...), b = (1, 0, ...) → Σ|diff| = 1 → 100 × (1 − 0.5) = 50
    expect(compatibility({ floral: 1, woody: 1 }, { floral: 1 })).toBeCloseTo(50);
  });
  it("stays within 0–100 and is symmetric", () => {
    const a = { floral: 0.2, sweet: 0.8 };
    const b = { citrus: 0.6, sweet: 0.4 };
    const score = compatibility(a, b);
    expect(score).toBeGreaterThanOrEqual(0);
    expect(score).toBeLessThanOrEqual(100);
    expect(compatibility(b, a)).toBeCloseTo(score);
  });
});

describe("blendProfile", () => {
  it("is the weighted sum of ingredient profiles", () => {
    const vanilla = normalizeProfile({ sweet: 1 });
    const lavender = normalizeProfile({ floral: 1, fresh: 1 });
    const blend = blendProfile([
      { profile: vanilla, weight: 60 },
      { profile: lavender, weight: 40 },
    ]);
    expect(blend.sweet).toBeCloseTo(0.6);
    expect(blend.floral).toBeCloseTo(0.2);
    expect(blend.fresh).toBeCloseTo(0.2);
  });
  it("handles an empty blend safely", () => {
    expect(blendProfile([])).toEqual(uniformProfile());
  });
});

describe("profile presentation", () => {
  it("percentages always total exactly 100", () => {
    const pct = profileToPercentages(normalizeProfile({ floral: 1, woody: 1, sweet: 1 }));
    expect(sum(pct)).toBe(100);
  });
  it("finds co-dominant families", () => {
    const dims = dominantDimensions(normalizeProfile({ woody: 5, earthy: 4.5, fresh: 0.5 }));
    expect(dims.map((d) => d.dimension)).toEqual(["woody", "earthy"]);
  });
});

describe("ScentDNA aggregation", () => {
  it("normalizes the sum of selected answer vectors", () => {
    const answers = Object.fromEntries(SCENTDNA_QUESTIONS.map((q) => [q.id, q.answers[0].id]));
    const result = aggregateAnswers(answers);
    expect(result.isComplete).toBe(true);
    expect(sum(result.profile)).toBeCloseTo(1);
  });
  it("ignores missing and tampered answers", () => {
    const result = aggregateAnswers({ landscape: "garden", season: "not-a-real-answer" });
    expect(result.answeredCount).toBe(1);
    expect(result.profile.floral).toBeCloseTo(0.7);
    expect(sanitizeAnswers({ landscape: "garden", bogus: "x", season: 4 })).toEqual({ landscape: "garden" });
  });
  it("returns the uniform profile when nothing was answered", () => {
    expect(aggregateAnswers({}).profile).toEqual(uniformProfile());
  });
});
