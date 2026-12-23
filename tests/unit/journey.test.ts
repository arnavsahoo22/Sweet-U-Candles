import { describe, expect, it } from "vitest";
import { storefrontVariant } from "@/lib/domain/storefront";
import { CANDLE_PARTS, JOURNEY, activePartAt, craftFrameAt, finaleAt, gatherAt, handoverAt, liveAt, shelfPositionAt } from "@/lib/motion/home-journey";
import { CRAFT_SEQUENCE, framesAhead, framesAround, frameUrl } from "@/components/visualization/render-manifest";

const steps = Array.from({ length: 201 }, (_, step) => step / 200);

describe("home journey", () => {
  it("moves every phase forward only, within 0 and 1", () => {
    for (const phase of [handoverAt, liveAt, gatherAt, finaleAt]) {
      const values = steps.map(phase);
      expect(values[0]).toBe(0);
      expect(values.at(-1)).toBe(1);
      values.reduce((before, value) => {
        expect(value).toBeGreaterThanOrEqual(before);
        return value;
      });
    }
  });

  it("finishes swapping takes before the candle comes apart", () => {
    expect(handoverAt(JOURNEY.explodeStart)).toBe(1);
    expect(craftFrameAt(0)).toBe(craftFrameAt(JOURNEY.explodeStart));
  });

  it("plays the take through to its last frame, without leaving the sequence", () => {
    for (const step of steps) expect(craftFrameAt(step)).toBeLessThan(CRAFT_SEQUENCE.count);
    expect(craftFrameAt(JOURNEY.closeEnd)).toBeCloseTo(CRAFT_SEQUENCE.count - 1);
  });

  it("describes each part in turn", () => {
    expect(activePartAt(0)).toBe(0);
    expect(new Set(steps.map(activePartAt)).size).toBe(CANDLE_PARTS.length);
    expect(activePartAt(1)).toBe(CANDLE_PARTS.length - 1);
  });

  it("visits the shelf from the first candle to the last", () => {
    expect(shelfPositionAt(JOURNEY.shelfStart, 5)).toBe(0);
    expect(shelfPositionAt(JOURNEY.shelfEnd, 5)).toBe(4);
    expect(shelfPositionAt(0.7, 1)).toBe(0);
  });
});

describe("rendered frames", () => {
  it("builds file names from the first frame number", () => {
    const sequence = { dir: "/renders/x", pattern: "frame_{0000}.webp", start: 1, count: 3, width: 1, height: 1 };
    expect(frameUrl(sequence, 0)).toBe("/renders/x/frame_0001.webp");
    expect(frameUrl(sequence, 2)).toBe("/renders/x/frame_0003.webp");
  });

  it("keeps the frames nearest the playhead, inside the sequence", () => {
    expect(framesAround(10, 5, 3)).toEqual([5, 6, 4]);
    expect(framesAround(10, 0, 3)).toEqual([0, 1, 2]);
  });

  it("wraps a loop past its end", () => {
    expect(framesAhead(5, 3, 4)).toEqual([3, 4, 0, 1]);
    expect(framesAhead(3, 0, 12)).toHaveLength(3);
  });
});

describe("storefront size", () => {
  it("sells the classic jar whatever order the sizes are stored in", () => {
    expect(storefrontVariant([{ label: "Travel Tin" }, { label: "Classic Jar" }])?.label).toBe("Classic Jar");
  });

  it("falls back to the first size, and to nothing when there are none", () => {
    expect(storefrontVariant([{ label: "Travel Tin" }])?.label).toBe("Travel Tin");
    expect(storefrontVariant([])).toBeUndefined();
  });
});
