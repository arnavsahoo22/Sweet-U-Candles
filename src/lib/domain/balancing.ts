// Scent Lab proportion balancing.
//
// A blend is a list of ingredients with whole-number percentages that must always total 100.
// When the customer moves one slider, the change is absorbed by the other UNLOCKED ingredients
// in proportion to their current share, while every ingredient stays inside its own
// [minPct, maxPct] bounds. Rounding uses the largest-remainder method so the stored integers
// and the displayed integers are the same and always sum to exactly 100.

export interface BlendItem {
  ingredientId: string;
  pct: number;
  locked: boolean;
  minPct: number;
  maxPct: number;
}

export interface BalanceResult {
  items: BlendItem[];
  ok: boolean;
  message?: string;
}

const TOTAL = 100;

export function sumPct(items: { pct: number }[]): number {
  return items.reduce((sum, item) => sum + item.pct, 0);
}

/**
 * Splits `amount` whole percentage points across `slots`, each with a min, max and weight.
 * Returns null when the amount cannot fit within the bounds.
 */
export function distribute(
  amount: number,
  slots: { min: number; max: number; weight: number }[],
): number[] | null {
  if (slots.length === 0) return amount === 0 ? [] : null;
  const minTotal = slots.reduce((s, slot) => s + slot.min, 0);
  const maxTotal = slots.reduce((s, slot) => s + slot.max, 0);
  if (amount < minTotal || amount > maxTotal) return null;

  // Every slot starts at its minimum, then the rest is poured in by weight ("water filling").
  const values = slots.map((slot) => slot.min);
  let remaining = amount - minTotal;
  let open = slots.map((slot, i) => (slot.max > values[i] ? i : -1)).filter((i) => i >= 0);

  for (let guard = 0; remaining > 1e-9 && open.length > 0 && guard < 50; guard++) {
    let weightSum = open.reduce((s, i) => s + Math.max(0, slots[i].weight), 0);
    const equalSplit = weightSum <= 0;
    if (equalSplit) weightSum = open.length;
    let poured = 0;
    const stillOpen: number[] = [];
    for (const i of open) {
      const share = equalSplit ? 1 : Math.max(0, slots[i].weight);
      const wanted = (remaining * share) / weightSum;
      const room = slots[i].max - values[i];
      const given = Math.min(wanted, room);
      values[i] += given;
      poured += given;
      if (slots[i].max - values[i] > 1e-9) stillOpen.push(i);
    }
    remaining -= poured;
    open = stillOpen;
  }

  return largestRemainderRound(values, amount, slots.map((s) => s.max));
}

/** Rounds real numbers to integers that add up to `target` (ties favor the earlier item). */
export function largestRemainderRound(values: number[], target: number, maxes?: number[]): number[] {
  const floors = values.map((v) => Math.floor(v + 1e-9));
  let remainder = target - floors.reduce((a, b) => a + b, 0);
  const order = values
    .map((value, index) => ({ index, fraction: value - Math.floor(value + 1e-9) }))
    .sort((a, b) => b.fraction - a.fraction || a.index - b.index);
  for (const { index } of order) {
    if (remainder <= 0) break;
    if (maxes && floors[index] + 1 > maxes[index]) continue;
    floors[index] += 1;
    remainder -= 1;
  }
  return floors;
}

/** Sets one ingredient's share and rebalances the unlocked others. */
export function setProportion(items: BlendItem[], index: number, requested: number): BalanceResult {
  const target = items[index];
  if (!target) return { items, ok: false, message: "That ingredient is not in the blend." };
  if (target.locked) return { items, ok: false, message: "This ingredient is locked. Unlock it to adjust." };

  const others = items.map((item, i) => ({ item, i })).filter(({ i }) => i !== index);
  const unlocked = others.filter(({ item }) => !item.locked);
  const lockedSum = others.filter(({ item }) => item.locked).reduce((s, { item }) => s + item.pct, 0);

  if (unlocked.length === 0) {
    return { items, ok: false, message: "Unlock another ingredient so this share has somewhere to go." };
  }

  const low = Math.max(target.minPct, TOTAL - lockedSum - unlocked.reduce((s, { item }) => s + item.maxPct, 0));
  const high = Math.min(target.maxPct, TOTAL - lockedSum - unlocked.reduce((s, { item }) => s + item.minPct, 0));
  if (low > high) return { items, ok: false, message: "The locked shares leave no valid range for this ingredient." };

  const wanted = Math.round(Number.isFinite(requested) ? requested : target.pct);
  const value = Math.min(high, Math.max(low, wanted));
  const shares = distribute(
    TOTAL - lockedSum - value,
    unlocked.map(({ item }) => ({ min: item.minPct, max: item.maxPct, weight: item.pct - item.minPct })),
  );
  if (!shares) return { items, ok: false, message: "That change cannot be balanced within the ingredient limits." };

  const next = items.map((item) => ({ ...item }));
  next[index].pct = value;
  unlocked.forEach(({ i }, k) => (next[i].pct = shares[k]));
  const clamped = value !== wanted;
  return {
    items: next,
    ok: true,
    message: clamped ? `Limited to ${value}% by the ingredient and lock limits.` : undefined,
  };
}

/** Adds an ingredient with an equal share of the blend, taken from the unlocked ingredients. */
export function addIngredient(
  items: BlendItem[],
  ingredient: Omit<BlendItem, "pct" | "locked">,
  maxIngredients: number,
): BalanceResult {
  if (items.some((item) => item.ingredientId === ingredient.ingredientId)) {
    return { items, ok: false, message: "That ingredient is already in your blend." };
  }
  if (items.length >= maxIngredients) {
    return { items, ok: false, message: `A blend can hold up to ${maxIngredients} ingredients.` };
  }
  if (items.length === 0) {
    return { items: [{ ...ingredient, pct: TOTAL, locked: false }], ok: true };
  }
  // Insert at 0% with a temporary 0 minimum, then ask setProportion for an equal share.
  const withNew: BlendItem[] = [...items, { ...ingredient, pct: 0, locked: false, minPct: 0 }];
  const equalShare = Math.round(TOTAL / withNew.length);
  const result = setProportion(withNew, withNew.length - 1, Math.max(ingredient.minPct, equalShare));
  if (!result.ok) {
    return { items, ok: false, message: "Unlock an ingredient to make room for a new one." };
  }
  const last = result.items[result.items.length - 1];
  if (last.pct < ingredient.minPct) {
    return { items, ok: false, message: "There is not enough unlocked share to add another ingredient." };
  }
  result.items[result.items.length - 1] = { ...last, minPct: ingredient.minPct };
  return { items: result.items, ok: true, message: result.message };
}

/** Removes an ingredient and gives its share back to the others (unlocked first). */
export function removeIngredient(items: BlendItem[], index: number): BalanceResult {
  const removed = items[index];
  if (!removed) return { items, ok: false, message: "That ingredient is not in the blend." };
  const rest = items.filter((_, i) => i !== index).map((item) => ({ ...item }));
  if (rest.length === 0) return { items: [], ok: true };

  let receivers = rest.map((item, i) => ({ item, i })).filter(({ item }) => !item.locked);
  let message: string | undefined;
  if (receivers.length === 0) {
    // Everything left is locked: unlock them so the blend can still total 100%.
    rest.forEach((item) => (item.locked = false));
    receivers = rest.map((item, i) => ({ item, i }));
    message = "All remaining ingredients were unlocked so the blend still totals 100%.";
  }
  const fixedSum = rest.filter((item) => item.locked).reduce((s, item) => s + item.pct, 0);
  const shares = distribute(
    TOTAL - fixedSum,
    receivers.map(({ item }) => ({ min: item.minPct, max: item.maxPct, weight: item.pct })),
  );
  if (!shares) {
    // Bounds cannot absorb it (e.g. a single remaining ingredient capped at 40%): keep a valid
    // total and let validateBlend explain the limit to the customer.
    const loose = distribute(TOTAL - fixedSum, receivers.map(({ item }) => ({ min: 0, max: TOTAL, weight: item.pct })));
    receivers.forEach(({ i }, k) => (rest[i].pct = loose ? loose[k] : rest[i].pct));
    return { items: rest, ok: true, message };
  }
  receivers.forEach(({ i }, k) => (rest[i].pct = shares[k]));
  return { items: rest, ok: true, message };
}

export function toggleLock(items: BlendItem[], index: number): BlendItem[] {
  return items.map((item, i) => (i === index ? { ...item, locked: !item.locked } : item));
}

export interface IngredientRule {
  id: string;
  name: string;
  active: boolean;
  inStock: boolean;
  minPct: number;
  maxPct: number;
}

export interface BlendValidation {
  valid: boolean;
  errors: string[];
}

/** Authoritative blend validation, shared by the Scent Lab UI and the server. */
export function validateBlend(
  components: { ingredientId: string; pct: number }[],
  rules: Map<string, IngredientRule>,
  maxIngredients: number,
): BlendValidation {
  const errors: string[] = [];
  if (components.length === 0) errors.push("Add at least one fragrance ingredient.");
  if (components.length > maxIngredients) errors.push(`A blend can contain at most ${maxIngredients} ingredients.`);
  const seen = new Set<string>();
  for (const component of components) {
    const rule = rules.get(component.ingredientId);
    if (seen.has(component.ingredientId)) errors.push("Each ingredient can only appear once.");
    seen.add(component.ingredientId);
    if (!rule) {
      errors.push("One of the selected ingredients is no longer offered.");
      continue;
    }
    if (!rule.active) errors.push(`${rule.name} is not currently offered.`);
    if (!rule.inStock) errors.push(`${rule.name} is temporarily unavailable.`);
    if (!Number.isInteger(component.pct)) errors.push(`${rule.name} must be a whole percentage.`);
    if (component.pct < rule.minPct) errors.push(`${rule.name} must be at least ${rule.minPct}% of the blend.`);
    if (component.pct > rule.maxPct) errors.push(`${rule.name} can be at most ${rule.maxPct}% of the blend.`);
  }
  if (components.length > 0 && sumPct(components) !== TOTAL) errors.push("Proportions must total exactly 100%.");
  return { valid: errors.length === 0, errors: [...new Set(errors)] };
}
