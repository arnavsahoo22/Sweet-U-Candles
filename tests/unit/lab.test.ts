import { describe, expect, it } from "vitest";
import { CONTACT, POUR_SECONDS, pourPoseAt } from "@/components/visualization/scenes/lab/pour-timeline";
import { PLAIN_WAX, blendColor } from "@/lib/domain/blend-color";

describe("pouring a bottle", () => {
  it("starts and ends at rest on the shelf", () => {
    for (const seconds of [0, POUR_SECONDS]) {
      const { lift, travel, tilt, head, tail } = pourPoseAt(seconds);
      expect([lift, travel, tilt]).toEqual([0, 0, 0]);
      expect(head).toBe(tail);
    }
  });

  it("only pours while the bottle is tipped over the vessel", () => {
    for (let seconds = 0; seconds <= POUR_SECONDS; seconds += 0.05) {
      const { travel, tilt, head, tail } = pourPoseAt(seconds);
      if (tail === 0 && head > 0) expect(Math.min(travel, tilt)).toBeGreaterThan(0.9);
      expect(head).toBeGreaterThanOrEqual(tail);
    }
  });

  it("reaches the wax at the moment of contact", () => {
    expect(pourPoseAt(CONTACT).head).toBe(1);
    expect(pourPoseAt(CONTACT - 0.1).head).toBeLessThan(1);
  });

  it("finishes the stream before the bottle reaches the shelf", () => {
    const returning = pourPoseAt(POUR_SECONDS - 0.4);
    expect(returning.travel).toBeGreaterThan(0);
    expect(returning.tail).toBe(1);
  });
});

describe("the colour of the wax", () => {
  it("is plain wax before anything is poured", () => {
    expect(blendColor([])).toBe(PLAIN_WAX);
    expect(blendColor([{ color: "#000000", pct: 0 }])).toBe(PLAIN_WAX);
  });

  it("leans towards the larger share", () => {
    const red = (hex: string) => Number.parseInt(hex.slice(1, 3), 16);
    const mostlyRed = blendColor([{ color: "#c01030", pct: 80 }, { color: "#1030c0", pct: 20 }]);
    const mostlyBlue = blendColor([{ color: "#c01030", pct: 20 }, { color: "#1030c0", pct: 80 }]);
    expect(red(mostlyRed)).toBeGreaterThan(red(mostlyBlue));
  });

  it("does not depend on the order of the oils", () => {
    const oils = [{ color: "#b25a7c", pct: 40 }, { color: "#8a6fd1", pct: 60 }];
    expect(blendColor(oils)).toBe(blendColor([...oils].reverse()));
  });
});
