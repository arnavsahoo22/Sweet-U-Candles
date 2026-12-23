// Plays pre-rendered, transparent frames, blending each one into the next so that motion stays
// smooth however slowly or quickly the position moves.
//
// A decoded frame takes about 4 MB, so a whole take would need hundreds. Only the small compressed
// files are all kept; a short window of frames around the current position is ever decoded.

import * as THREE from "three";
import { frameUrl, framesAhead, framesAround, type FrameSequence } from "../render-manifest";

const LOOP_WINDOW = 6;
const SCRUB_WINDOW = 16;
const PARALLEL_DOWNLOADS = 4;
const PARALLEL_DECODES = 3;
/** Scrubbing decodes further ahead the faster it moves, up to this many frames. */
const MAX_LEAD = 6;
const LEAD_PER_STEP = 5;
/** Frames further apart than this are too different to blend. */
const MAX_GAP = 10;

export interface FramePlayer {
  /** The two frames being blended. Their images change; the textures stay the same. */
  textures: readonly [THREE.Texture, THREE.Texture];
  /** Asks for a position in frames, fractions included. The nearest decoded ones show until it is ready. */
  show: (position: number) => void;
  /** Position now on the textures, or -1 before the first frame arrives. */
  current: () => number;
  /** Frees decoded frames while the sequence is out of sight. */
  rest: () => void;
  dispose: () => void;
}

interface PlayerOptions {
  loops: boolean;
  maxWidth: number;
  /** Called when the picture changes, with the second texture's share of it. */
  onFrame: (share: number) => void;
}

function createFrameTexture(): THREE.Texture {
  const texture = new THREE.Texture();
  texture.generateMipmaps = false;
  texture.minFilter = THREE.LinearFilter;
  return texture;
}

export function createFramePlayer(sequence: FrameSequence, { loops, maxWidth, onFrame }: PlayerOptions): FramePlayer {
  const { count } = sequence;
  const textures = [createFrameTexture(), createFrameTexture()] as const;
  /** Which frame each texture holds. */
  const held: [number, number] = [-1, -1];

  const files: (Blob | undefined)[] = Array.from({ length: count });
  const decoded = new Map<number, ImageBitmap>();
  const decoding = new Set<number>();
  const aborter = new AbortController();
  let wanted = 0;
  let lead = 0;
  let shown = -1;
  let resting = false;
  let disposed = false;

  const inRange = (index: number) => (loops ? (index + count) % count : index >= 0 && index < count ? index : -1);

  /** Frames worth having decoded, most urgent first. */
  const nearby = () => {
    const base = Math.floor(wanted);
    if (loops) return framesAhead(count, base, LOOP_WINDOW);
    const centre = Math.min(count - 1, Math.max(0, base + lead));
    return [...new Set([base, Math.min(count - 1, base + 1), ...framesAround(count, centre, SCRUB_WINDOW)])];
  };

  /** The closest decoded frame at or before the position (step -1), or after it (step 1). */
  const closest = (step: 1 | -1) => {
    const base = Math.floor(wanted) + (step === 1 ? 1 : 0);
    for (let away = 0; away < MAX_GAP; away++) {
      const index = inRange(base + away * step);
      if (index === -1) return null;
      if (decoded.has(index)) return { index, distance: Math.abs(base + away * step - wanted) };
    }
    return null;
  };

  const hold = (slot: 0 | 1, index: number) => {
    if (held[slot] === index) return;
    held[slot] = index;
    textures[slot].image = decoded.get(index)!;
    textures[slot].needsUpdate = true;
  };

  const present = () => {
    const before = closest(-1);
    const after = closest(1);
    const main = before ?? after;
    if (!main) return;
    const other = before && after && before.distance > 0 ? after : null;
    // A frame already on a texture stays there, so moving on by one frame uploads only one.
    const mainSlot = held[1] === main.index || (other && held[0] === other.index) ? 1 : 0;
    const otherSlot = mainSlot === 0 ? 1 : 0;
    hold(mainSlot, main.index);
    if (other) hold(otherSlot, other.index);

    const otherShare = other ? main.distance / (main.distance + other.distance) : 0;
    shown = other ? wanted : main.index;
    onFrame(mainSlot === 0 ? otherShare : 1 - otherShare);
  };

  const decodeNext = async () => {
    if (disposed || resting || decoding.size >= PARALLEL_DECODES) return;
    const next = nearby().find((index) => files[index] && !decoded.has(index) && !decoding.has(index));
    if (next === undefined) return;
    decoding.add(next);
    try {
      const bitmap = await createImageBitmap(files[next]!, { imageOrientation: "flipY", premultiplyAlpha: "premultiply", resizeWidth: Math.min(maxWidth, sequence.width), resizeQuality: "medium" });
      if (disposed || resting || !nearby().includes(next)) bitmap.close();
      else decoded.set(next, bitmap);
    } finally {
      decoding.delete(next);
    }
    if (disposed) return;
    present();
    void decodeNext();
  };

  // Every eighth frame arrives first, so fast scrolling has something to blend between early on.
  const order = framesAhead(count, 0, count);
  const queue = loops ? order : [...order.filter((index) => index % 8 === 0), ...order.filter((index) => index % 8 !== 0)];
  const download = async (): Promise<void> => {
    const index = queue.shift();
    if (index === undefined || disposed) return;
    try {
      const response = await fetch(frameUrl(sequence, index), { signal: aborter.signal });
      if (response.ok) files[index] = await response.blob();
    } catch {
      // A missing frame is skipped; its neighbours are blended instead.
    }
    void decodeNext();
    return download();
  };
  for (let i = 0; i < PARALLEL_DOWNLOADS; i++) void download();

  const release = (keep: number[]) => {
    for (const [index, bitmap] of decoded) {
      // Frames on the textures stay until others replace them on the graphics card.
      if (keep.includes(index) || held.includes(index)) continue;
      bitmap.close();
      decoded.delete(index);
    }
  };

  return {
    textures,
    show(position) {
      const step = resting ? 0 : position - wanted;
      lead = Math.round(Math.min(MAX_LEAD, Math.max(-MAX_LEAD, step * LEAD_PER_STEP)));
      resting = false;
      wanted = position;
      present();
      release(nearby());
      for (let i = 0; i < PARALLEL_DECODES; i++) void decodeNext();
    },
    current: () => shown,
    rest() {
      if (resting) return;
      resting = true;
      release([]);
    },
    dispose() {
      disposed = true;
      aborter.abort();
      decoded.forEach((bitmap) => bitmap.close());
      decoded.clear();
      textures.forEach((texture) => texture.dispose());
    },
  };
}
