import { describe, expect, it } from "vitest";
import { addIngredient, distribute, largestRemainderRound, removeIngredient, setProportion, sumPct, toggleLock, validateBlend, type BlendItem } from "@/lib/domain/balancing";
import { combinations, enumerateSplits, generateRecipe, type RecipeIngredient } from "@/lib/domain/recipe";
import { describeBlend } from "@/lib/domain/description";
import { compatibility, normalizeProfile } from "@/lib/domain/fragrance";

const item = (id: string, pct: number, locked = false, minPct = 5, maxPct = 100): BlendItem => ({ ingredientId: id, pct, locked, minPct, maxPct });

describe("proportion balancing", () => {
  it("redistributes a change across unlocked ingredients proportionally", () => {
    const blend = [item("vanilla", 50), item("lavender", 30), item("sandalwood", 20)];
    const result = setProportion(blend, 0, 60);
    expect(result.ok).toBe(true);
    expect(result.items.map((i) => i.pct)).toEqual([60, 24, 16]);
    expect(sumPct(result.items)).toBe(100);
  });
  it("never touches locked ingredients", () => {
    const blend = [item("a", 50), item("b", 30, true), item("c", 20)];
    const result = setProportion(blend, 0, 60);
    expect(result.items[1].pct).toBe(30);
    expect(result.items.map((i) => i.pct)).toEqual([60, 30, 10]);
  });
  it("clamps to what the locks and minimums allow", () => {
    const blend = [item("a", 50), item("b", 40, true), item("c", 10)];
    const result = setProportion(blend, 0, 95);
    expect(result.items[0].pct).toBe(55); // 100 − 40 locked − 5 minimum for c
    expect(result.message).toMatch(/Limited/);
    expect(sumPct(result.items)).toBe(100);
  });
  it("refuses changes that have nowhere to go", () => {
    const blend = [item("a", 60), item("b", 40, true)];
    expect(setProportion(blend, 0, 70).ok).toBe(false);
    expect(setProportion(blend, 1, 70).ok).toBe(false); // locked itself
  });
  it("never produces negative values and always sums to 100", () => {
    let blend = [item("a", 34), item("b", 33), item("c", 33)];
    for (const v of [0, 100, -20, 250, 7, 93, Number.NaN]) {
      blend = setProportion(blend, 1, v).items;
      expect(blend.every((i) => i.pct >= 5)).toBe(true);
      expect(sumPct(blend)).toBe(100);
    }
  });
  it("adds and removes ingredients while keeping the total", () => {
    let blend: BlendItem[] = [];
    blend = addIngredient(blend, { ingredientId: "a", minPct: 5, maxPct: 100 }, 3).items;
    expect(blend[0].pct).toBe(100);
    blend = addIngredient(blend, { ingredientId: "b", minPct: 5, maxPct: 100 }, 3).items;
    expect(blend.map((i) => i.pct)).toEqual([50, 50]);
    blend = addIngredient(blend, { ingredientId: "c", minPct: 5, maxPct: 100 }, 3).items;
    expect(sumPct(blend)).toBe(100);
    expect(addIngredient(blend, { ingredientId: "d", minPct: 5, maxPct: 100 }, 3).ok).toBe(false);
    expect(addIngredient(blend, { ingredientId: "a", minPct: 5, maxPct: 100 }, 5).ok).toBe(false);
    blend = removeIngredient(blend, 0).items;
    expect(blend).toHaveLength(2);
    expect(sumPct(blend)).toBe(100);
  });
  it("unlocks the remainder when removal would otherwise be impossible", () => {
    const blend = toggleLock(toggleLock([item("a", 50), item("b", 30), item("c", 20)], 1), 2);
    const result = removeIngredient(blend, 0);
    expect(sumPct(result.items)).toBe(100);
    expect(result.items.every((i) => !i.locked)).toBe(true);
  });
  it("respects per-ingredient maximums when distributing", () => {
    expect(distribute(100, [{ min: 5, max: 40, weight: 1 }, { min: 5, max: 100, weight: 1 }])).toEqual([40, 60]);
    expect(distribute(100, [{ min: 5, max: 40, weight: 1 }])).toBeNull();
  });
  it("rounds deterministically with largest remainder", () => {
    expect(largestRemainderRound([33.3333, 33.3333, 33.3333], 100)).toEqual([34, 33, 33]);
  });
});

describe("blend validation", () => {
  const rules = new Map([
    ["a", { id: "a", name: "Vanilla", active: true, inStock: true, minPct: 10, maxPct: 100 }],
    ["b", { id: "b", name: "Jasmine", active: true, inStock: false, minPct: 10, maxPct: 40 }],
  ]);
  it("accepts a valid blend", () => {
    expect(validateBlend([{ ingredientId: "a", pct: 100 }], rules, 3).valid).toBe(true);
  });
  it("rejects bad totals, unknown, unavailable and out-of-bounds ingredients", () => {
    const result = validateBlend([{ ingredientId: "a", pct: 50 }, { ingredientId: "b", pct: 45 }, { ingredientId: "zzz", pct: 5 }], rules, 2);
    expect(result.valid).toBe(false);
    expect(result.errors.join(" ")).toMatch(/at most 2/);
    expect(result.errors.join(" ")).toMatch(/temporarily unavailable/);
    expect(result.errors.join(" ")).toMatch(/at most 40%/);
    expect(result.errors.join(" ")).toMatch(/no longer offered/);
    expect(validateBlend([{ ingredientId: "a", pct: 90 }], rules, 3).errors).toContain("Proportions must total exactly 100%.");
  });
});

describe("recipe generation", () => {
  const ing = (id: string, profile: Record<string, number>, extra: Partial<RecipeIngredient> = {}): RecipeIngredient => ({
    id, name: id, profile: normalizeProfile(profile), minPct: 10, maxPct: 100, premiumCents: 100, stockMaxPct: 100, active: true, ...extra,
  });
  const pool = [ing("vanilla", { sweet: 1 }), ing("lavender", { floral: 0.7, fresh: 0.3 }), ing("cedar", { woody: 1 }), ing("lemon", { citrus: 1 })];

  it("enumerates splits that total 100 within bounds", () => {
    const splits = enumerateSplits([{ min: 10, max: 100 }, { min: 10, max: 100 }], 5);
    expect(splits.every((s) => s[0] + s[1] === 100 && s.every((v) => v >= 10))).toBe(true);
    expect(splits).toHaveLength(17);
    expect(combinations([1, 2, 3, 4], 2)).toHaveLength(6);
  });
  it("finds the exact blend when one exists", () => {
    const target = normalizeProfile({ sweet: 0.5, woody: 0.5 });
    const recipe = generateRecipe(target, pool, { maxIngredients: 3 })!;
    expect(recipe.compatibility).toBeCloseTo(100);
    expect(recipe.components.map((c) => c.ingredientId).sort()).toEqual(["cedar", "vanilla"]);
    expect(recipe.components.reduce((s, c) => s + c.pct, 0)).toBe(100);
  });
  it("skips inactive and out-of-stock ingredients and honors the ingredient limit", () => {
    const target = normalizeProfile({ sweet: 0.4, woody: 0.3, citrus: 0.3 });
    const limited = pool.map((p) => (p.id === "lemon" ? { ...p, stockMaxPct: 0 } : p));
    const recipe = generateRecipe(target, limited, { maxIngredients: 2 })!;
    expect(recipe.components.length).toBeLessThanOrEqual(2);
    expect(recipe.components.some((c) => c.ingredientId === "lemon")).toBe(false);
    expect(generateRecipe(target, [], { maxIngredients: 3 })).toBeNull();
  });
  it("is deterministic", () => {
    const target = normalizeProfile({ floral: 1, sweet: 1, fresh: 1 });
    expect(generateRecipe(target, pool, { maxIngredients: 3 })).toEqual(generateRecipe(target, [...pool].reverse(), { maxIngredients: 3 }));
  });
  it("produces a better match than any single ingredient", () => {
    const target = normalizeProfile({ sweet: 0.5, floral: 0.35, fresh: 0.15 });
    const recipe = generateRecipe(target, pool, { maxIngredients: 3 })!;
    for (const single of pool) expect(recipe.compatibility).toBeGreaterThanOrEqual(compatibility(single.profile, target));
  });
});

describe("blend descriptions", () => {
  it("builds a forward description with undertones", () => {
    const text = describeBlend(
      [
        { name: "Vanilla", descriptor: "creamy vanilla", pct: 50, dominantDimension: "sweet" },
        { name: "Lavender", descriptor: "calming lavender", pct: 30, dominantDimension: "floral" },
        { name: "Sandalwood", descriptor: "smooth sandalwood", pct: 20, dominantDimension: "woody" },
      ],
      normalizeProfile({ sweet: 0.5, floral: 0.25, fresh: 0.05, woody: 0.2 }),
    );
    expect(text).toMatch(/^A warm vanilla-forward fragrance balanced by calming lavender and subtle woody undertones\./);
  });
});
