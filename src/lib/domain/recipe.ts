// ScentDNA → Scent Lab recipe generation.
//
// Goal: find the blend of available ingredients whose combined profile is closest to the
// customer's ScentDNA profile.
//
// Method (an exhaustive search over a small, constrained space, so it is easy to explain):
//   1. Keep only ingredients that are offered and have enough fragrance oil in stock.
//   2. Try every group of 1, 2 or 3 ingredients (up to maxIngredients).
//   3. For each group, try every split in 5% steps that respects each ingredient's min/max share.
//   4. Score = compatibility(blend, target) − pricePenalty × premium in dollars.
//   5. Keep the best score; ties prefer fewer ingredients, then the cheaper blend.
// With 15 ingredients and 3 slots this evaluates roughly 70,000 candidate blends in milliseconds.

import { blendProfile, compatibility, type ScentProfile } from "./fragrance";

export interface RecipeIngredient {
  id: string;
  name: string;
  profile: ScentProfile;
  minPct: number;
  maxPct: number;
  premiumCents: number;
  /** Largest share this ingredient can take given current fragrance-oil stock (0 = none). */
  stockMaxPct: number;
  active: boolean;
}

export interface RecipeOptions {
  maxIngredients: number;
  stepPct?: number;
  /** Compatibility points given up per $1 of fragrance premium (keeps recipes affordable). */
  pricePenaltyPerDollar?: number;
}

export interface GeneratedRecipe {
  components: { ingredientId: string; pct: number }[];
  profile: ScentProfile;
  compatibility: number;
  premiumCents: number;
  candidatesEvaluated: number;
}

/** All ways to split 100% across `count` ingredients in `step` increments within bounds. */
export function enumerateSplits(bounds: { min: number; max: number }[], step: number): number[][] {
  const results: number[][] = [];
  const current: number[] = [];
  const walk = (index: number, remaining: number) => {
    if (index === bounds.length - 1) {
      const { min, max } = bounds[index];
      if (remaining >= min && remaining <= max) results.push([...current, remaining]);
      return;
    }
    const { min, max } = bounds[index];
    const start = Math.ceil(min / step) * step;
    for (let pct = start; pct <= Math.min(max, remaining); pct += step) {
      current.push(pct);
      walk(index + 1, remaining - pct);
      current.pop();
    }
  };
  if (bounds.length > 0) walk(0, 100);
  return results;
}

/** All combinations of `size` items from a list (classic recursive combination generator). */
export function combinations<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  const pick = (start: number, chosen: T[]) => {
    if (chosen.length === size) {
      out.push([...chosen]);
      return;
    }
    for (let i = start; i < items.length; i++) {
      chosen.push(items[i]);
      pick(i + 1, chosen);
      chosen.pop();
    }
  };
  pick(0, []);
  return out;
}

export function generateRecipe(
  target: ScentProfile,
  ingredients: RecipeIngredient[],
  options: RecipeOptions,
): GeneratedRecipe | null {
  const step = options.stepPct ?? 5;
  const penalty = options.pricePenaltyPerDollar ?? 0.5;
  const usable = ingredients
    .filter((ingredient) => ingredient.active && ingredient.stockMaxPct >= ingredient.minPct)
    .sort((a, b) => a.id.localeCompare(b.id)); // stable order => deterministic results
  if (usable.length === 0 || options.maxIngredients < 1) return null;

  let best: GeneratedRecipe | null = null;
  let bestScore = -Infinity;
  let evaluated = 0;

  for (let size = 1; size <= Math.min(options.maxIngredients, usable.length); size++) {
    for (const group of combinations(usable, size)) {
      const bounds = group.map((ingredient) => ({
        min: ingredient.minPct,
        max: Math.min(ingredient.maxPct, ingredient.stockMaxPct),
      }));
      for (const split of enumerateSplits(bounds, step)) {
        evaluated++;
        const profile = blendProfile(group.map((ingredient, i) => ({ profile: ingredient.profile, weight: split[i] })));
        const match = compatibility(profile, target);
        const premiumCents = group.reduce((sum, ingredient, i) => sum + (ingredient.premiumCents * split[i]) / 100, 0);
        const score = match - penalty * (premiumCents / 100);
        const better =
          score > bestScore + 1e-9 ||
          (Math.abs(score - bestScore) <= 1e-9 && best !== null &&
            (size < best.components.length || (size === best.components.length && premiumCents < best.premiumCents)));
        if (better) {
          bestScore = score;
          best = {
            components: group
              .map((ingredient, i) => ({ ingredientId: ingredient.id, pct: split[i] }))
              .sort((a, b) => b.pct - a.pct),
            profile,
            compatibility: match,
            premiumCents: Math.round(premiumCents),
            candidatesEvaluated: 0,
          };
        }
      }
    }
  }
  if (best) best.candidatesEvaluated = evaluated;
  return best;
}
