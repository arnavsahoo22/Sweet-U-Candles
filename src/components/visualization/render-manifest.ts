// Typed view of public/renders/manifest.json, which the Blender track updates as renders land.

import type { Family } from "@/lib/domain/constants";
import manifest from "../../../public/renders/manifest.json";

/** Frames with a transparent background, so the page's own gradient shows behind the candle. */
export interface FrameSequence {
  dir: string;
  /** File name with a zero-padded frame number, e.g. "frame_{0000}.webp". */
  pattern: string;
  start: number;
  count: number;
  width: number;
  height: number;
}

interface RenderManifest {
  /** One set of frames serves every screen size, so `wide` stands for both. */
  hero: { wide: FrameSequence };
  craft: { wide: FrameSequence };
  lab: { model: string };
  shop: { model: string; families: Record<Family, { model: string }> };
}

const { hero, craft, lab, shop }: RenderManifest = manifest;

/** The lit candle floating, as a seamless loop. */
export const HERO_SEQUENCE = hero.wide;
/** The candle coming apart and closing again. */
export const CRAFT_SEQUENCE = craft.wide;
/** The Scent Lab's brewing station, with one bottle per seeded ingredient. */
export const LAB_MODEL_PATH = lab.model;
/** One cabinet floor, reused for every family. */
export const CABINET_MODEL_PATH = shop.model;
/** The prop set that dresses each family's floor. */
export const FAMILY_MODEL_PATHS = Object.fromEntries(Object.entries(shop.families).map(([family, entry]) => [family, entry.model])) as Record<Family, string>;

export function frameUrl(sequence: FrameSequence, index: number): string {
  const file = sequence.pattern.replace(/\{(0+)\}/, (_, zeros: string) => String(sequence.start + index).padStart(zeros.length, "0"));
  return `${sequence.dir}/${file}`;
}

/** The `size` frames closest to the centre, nearest first: what scrubbing back and forth needs next. */
export function framesAround(count: number, centre: number, size: number): number[] {
  const frames = Array.from({ length: count }, (_, index) => index);
  return frames.sort((a, b) => Math.abs(a - centre) - Math.abs(b - centre) || b - a).slice(0, size);
}

/** The next `size` frames of a loop, wrapping past the end: what steady playback needs next. */
export function framesAhead(count: number, from: number, size: number): number[] {
  return Array.from({ length: Math.min(size, count) }, (_, step) => (from + step) % count);
}
