"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LabIngredient } from "@/lib/server/catalog";
import { addIngredient, removeIngredient, setProportion, toggleLock, type BlendItem } from "@/lib/domain/balancing";
import { dominantDimensions, type ScentProfile } from "@/lib/domain/fragrance";
import { generateRecipe } from "@/lib/domain/recipe";

function toItem(ingredient: LabIngredient, pct = 0): BlendItem {
  return { ingredientId: ingredient.id, pct, locked: false, minPct: ingredient.minPct, maxPct: Math.max(ingredient.minPct, Math.min(ingredient.maxPct, ingredient.stockMaxPct)) };
}

interface BlendOptions {
  ingredients: LabIngredient[];
  maxIngredients: number;
  initial: { ingredientId: string; pct: number }[];
  /** Suggests a name the first time a recipe is made from a profile. */
  onSuggestName: (name: string) => void;
}

/** The blend being built: its oils and shares, what was poured, and a line saying what just happened. */
export function useBlend({ ingredients, maxIngredients, initial, onSuggestName }: BlendOptions) {
  const byId = useMemo(() => new Map(ingredients.map((ingredient) => [ingredient.id, ingredient])), [ingredients]);
  const [items, setItems] = useState<BlendItem[]>(() => initial.flatMap(({ ingredientId, pct }) => (byId.has(ingredientId) ? [toItem(byId.get(ingredientId)!, pct)] : [])));
  const [pours, setPours] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const inBlend = useRef(new Set<string>());
  useEffect(() => {
    inBlend.current = new Set(items.map((item) => item.ingredientId));
  }, [items]);

  const add = (ingredient: LabIngredient) => {
    const result = addIngredient(items, { ingredientId: ingredient.id, minPct: ingredient.minPct, maxPct: toItem(ingredient).maxPct }, maxIngredients);
    setNotice(result.message ?? (result.ok ? `${ingredient.name} added.` : null));
    if (!result.ok) return;
    setItems(result.items);
    setPours((current) => [...current, ingredient.key]);
  };
  const remove = (index: number) => {
    const result = removeIngredient(items, index);
    setItems(result.items);
    setNotice(result.message ?? `${byId.get(items[index].ingredientId)?.name} removed.`);
  };
  const setShare = (index: number, pct: number) => {
    const result = setProportion(items, index, pct);
    if (result.ok) setItems(result.items);
    setNotice(result.message ?? null);
  };
  const lock = (index: number) => {
    const next = toggleLock(items, index);
    setItems(next);
    setNotice(`${byId.get(items[index].ingredientId)?.name} ${next[index].locked ? "locked" : "unlocked"}.`);
  };
  const clear = () => {
    setItems([]);
    setNotice("Blend cleared.");
  };

  const generate = useCallback(
    (profile: ScentProfile) => {
      const recipe = generateRecipe(
        profile,
        ingredients.map((i) => ({ id: i.id, name: i.name, profile: i.profile, minPct: i.minPct, maxPct: i.maxPct, premiumCents: i.premiumCents, stockMaxPct: i.stockMaxPct, active: true })),
        { maxIngredients },
      );
      if (!recipe) {
        setNotice("We couldn't build a recipe from current stock. Try choosing ingredients yourself.");
        return;
      }
      const chosen = recipe.components.map(({ ingredientId, pct }) => ({ ingredient: byId.get(ingredientId)!, pct }));
      const added = chosen.filter(({ ingredient }) => !inBlend.current.has(ingredient.id)).map(({ ingredient }) => ingredient.key);
      setItems(chosen.map(({ ingredient, pct }) => toItem(ingredient, pct)));
      setPours((current) => [...current, ...added]);
      onSuggestName(`My ${dominantDimensions(profile, 1)[0].label} Signature`);
      setNotice(`Recipe generated from your ScentDNA: ${Math.round(recipe.compatibility)}% match.`);
    },
    [ingredients, maxIngredients, byId, onSuggestName],
  );

  const components = items.map((item, index) => ({ item, index, ingredient: byId.get(item.ingredientId)! }));
  return { items, components, pours, notice, add, remove, setShare, lock, clear, generate };
}

export type BlendComponent = ReturnType<typeof useBlend>["components"][number];
