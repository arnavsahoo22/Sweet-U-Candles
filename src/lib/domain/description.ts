// Deterministic fragrance descriptions for custom blends (no external AI).
// Rules pick an opening adjective from the blend's dominant family, then phrase the second and
// third ingredients according to how large their share is.

import type { ScentDimension } from "./constants";
import { dominantDimensions, rankDimensions, type ScentProfile } from "./fragrance";

export interface DescribedComponent {
  name: string;
  descriptor: string; // e.g. "creamy vanilla"
  pct: number;
  dominantDimension: ScentDimension;
}

const OPENING_ADJECTIVE: Record<ScentDimension, string> = {
  floral: "romantic",
  woody: "grounded",
  sweet: "warm",
  fresh: "airy",
  citrus: "bright",
  earthy: "earthy",
};

const UNDERTONE: Record<ScentDimension, string> = {
  floral: "floral",
  woody: "woody",
  sweet: "sweet",
  fresh: "fresh",
  citrus: "citrus",
  earthy: "earthy",
};

const FAMILY_MOOD: Record<ScentDimension, string> = {
  floral: "soft and romantic",
  woody: "calm and grounding",
  sweet: "cozy and comforting",
  fresh: "clean and uplifting",
  citrus: "bright and energizing",
  earthy: "natural and restorative",
};

function article(word: string): string {
  return /^[aeiou]/i.test(word) ? "An" : "A";
}

export function describeBlend(components: DescribedComponent[], profile: ScentProfile): string {
  if (components.length === 0) return "Add an ingredient to begin your fragrance.";
  const sorted = [...components].sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name));
  const [first, second, third] = sorted;
  const dominant = rankDimensions(profile)[0].dimension;
  const adjective = OPENING_ADJECTIVE[dominant];
  const firstWord = first.name.toLowerCase();

  let sentence: string;
  if (sorted.length === 1) {
    sentence = `${article(adjective)} ${adjective}, single-note fragrance of ${first.descriptor}`;
  } else if (first.pct >= 45) {
    sentence = `${article(adjective)} ${adjective} ${firstWord}-forward fragrance`;
  } else {
    sentence = `${article(adjective)} ${adjective}, evenly balanced fragrance led by ${first.descriptor}`;
  }

  if (second) {
    sentence += second.pct >= 25 ? ` balanced by ${second.descriptor}` : ` with a touch of ${second.descriptor}`;
  }
  if (third) {
    sentence += third.pct >= 25
      ? ` and ${third.descriptor}`
      : ` and subtle ${UNDERTONE[third.dominantDimension]} undertones`;
  }
  sentence += ".";

  const families = dominantDimensions(profile, 2).map((d) => d.dimension);
  const mood = families.length > 1
    ? `It feels ${FAMILY_MOOD[families[0]]}, with a ${UNDERTONE[families[1]]} lift.`
    : `It feels ${FAMILY_MOOD[families[0]]}.`;
  return `${sentence} ${mood}`;
}
