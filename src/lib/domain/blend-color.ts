// The colour of the melted wax for a blend, so the vessel shows the recipe.

/** Undyed melted soy wax. */
export const PLAIN_WAX = "#f3dfc6";
/** How far a full dose of oil takes the wax from plain towards its own colour. */
const TINT = 0.62;

type Rgb = [number, number, number];

function toRgb(hex: string): Rgb {
  const value = Number.parseInt(hex.replace("#", ""), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

/** Mixes the oils by share, then tints plain wax with the result. Channels are averaged as light (squared), which keeps mixtures from turning muddy. */
export function blendColor(components: { color: string; pct: number }[]): string {
  const total = components.reduce((sum, component) => sum + component.pct, 0);
  if (total <= 0) return PLAIN_WAX;
  const wax = toRgb(PLAIN_WAX);
  const channels = wax.map((plain, channel) => {
    const oil = components.reduce((sum, component) => sum + toRgb(component.color)[channel] ** 2 * (component.pct / total), 0);
    return Math.round(Math.sqrt(plain ** 2 * (1 - TINT) + oil * TINT));
  });
  return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
}
