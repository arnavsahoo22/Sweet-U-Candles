// Lighting colours for each fragrance family: a pale glow that sits behind a candle on the pink
// studio, and a deeper partner for props and small accents in the 3D scenes.

import type { Family } from "@/lib/domain/constants";

export interface FamilyTheme {
  glow: string;
  accent: string;
}

export const FAMILY_THEME: Record<Family, FamilyTheme> = {
  FLORAL: { glow: "#f7b4cf", accent: "#d9608f" },
  WOODY: { glow: "#e9c1a4", accent: "#a4683f" },
  SWEET: { glow: "#f8d9a0", accent: "#dc9a3e" },
  FRESH: { glow: "#b5e0dc", accent: "#4f9f9b" },
  CITRUS: { glow: "#fbdc7d", accent: "#eaa21d" },
  EARTHY: { glow: "#cdd6a8", accent: "#7c8a4c" },
};

export function familyTheme(family: string): FamilyTheme {
  return FAMILY_THEME[family as Family] ?? FAMILY_THEME.FLORAL;
}
