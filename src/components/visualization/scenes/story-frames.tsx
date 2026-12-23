"use client";

import { useRef, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type Mesh } from "three";
import { ramp, smoothstep } from "@/lib/motion/ease";
import { craftFrameAt, handoverAt, liveAt } from "@/lib/motion/home-journey";
import { CRAFT_SEQUENCE, HERO_SEQUENCE } from "../render-manifest";
import { FrameSprite, useFrameSprite } from "../three/frame-sprite";
import { CRAFT_PARTS, CRAFT_SIZE, HERO_SPLIT, heroParts, type PartPose } from "./hero-parts";
import { storyLayout } from "./story-layout";

const LOOP_FPS = 24;
/** Phones draw the frames smaller, so they decode them smaller too. */
const PHONE_WIDTH = 700;
const PHONE_FRAME_WIDTH = 640;

/** Within the handover: the parts travel first, and the takes swap once they are lined up. */
const TRAVEL = { from: 0, to: 0.72 };
const SWAP = { newIn: 0.7, newFull: 0.86, oldOut: 0.84, oldGone: 0.98 };

const LID_ROWS = { top: 0, bottom: HERO_SPLIT };
const JAR_ROWS = { top: HERO_SPLIT, bottom: HERO_SEQUENCE.height };
const ALL_ROWS = { top: 0, bottom: CRAFT_SEQUENCE.height };

/**
 * The rendered part of the story. The floating candle loops; on scroll its jar and lid each settle
 * onto their counterparts in the second take, which then takes over, and from there scrolling plays
 * the candle apart and together again.
 */
export function StoryFrames({ progress }: { progress: RefObject<number> }) {
  const size = useThree((state) => state.size);
  const maxWidth = size.width < PHONE_WIDTH ? PHONE_FRAME_WIDTH : HERO_SEQUENCE.width;
  const hero = useFrameSprite(HERO_SEQUENCE, { loops: true, maxWidth });
  const craft = useFrameSprite(CRAFT_SEQUENCE, { loops: false, maxWidth });
  const lidMesh = useRef<Mesh>(null);
  const jarMesh = useRef<Mesh>(null);
  const craftMesh = useRef<Mesh>(null);

  useFrame(({ clock }) => {
    if (!hero || !craft || !lidMesh.current || !jarMesh.current || !craftMesh.current) return;
    const at = progress.current;
    const handover = handoverAt(at);
    const live = liveAt(at);
    const layout = storyLayout(size);

    const heroVisible = handover < SWAP.oldGone;
    if (heroVisible) hero.player.show((clock.elapsedTime * LOOP_FPS) % HERO_SEQUENCE.count);
    else hero.player.rest();
    const frame = hero.player.current();
    lidMesh.current.visible = jarMesh.current.visible = heroVisible && frame !== -1;
    hero.setOpacity(1 - ramp(SWAP.oldOut, SWAP.oldGone, handover));

    const travel = smoothstep(TRAVEL.from, TRAVEL.to, handover);
    const scale = MathUtils.lerp(layout.hero.scale, layout.craft.scale * CRAFT_SIZE, travel);
    const settle = (mesh: Mesh, rows: { top: number; bottom: number }, from: PartPose, to: PartPose) => {
      const start = layout.hero.place(from);
      const end = layout.craft.place(to);
      const turn = MathUtils.degToRad((from.tilt - to.tilt) * travel);
      // The picture turns about the part's centre, which is not the centre of the picture.
      const offset = { x: (HERO_SEQUENCE.width / 2 - from.x) * scale, y: (from.y - (rows.top + rows.bottom) / 2) * scale };
      mesh.position.set(
        MathUtils.lerp(start.x, end.x, travel) + offset.x * Math.cos(turn) - offset.y * Math.sin(turn),
        MathUtils.lerp(start.y, end.y, travel) + offset.x * Math.sin(turn) + offset.y * Math.cos(turn),
        0,
      );
      mesh.rotation.z = turn;
      mesh.scale.setScalar(scale);
    };
    const parts = heroParts(HERO_SEQUENCE, Math.max(0, frame));
    settle(lidMesh.current, LID_ROWS, parts.lid, CRAFT_PARTS.lid);
    settle(jarMesh.current, JAR_ROWS, parts.jar, CRAFT_PARTS.jar);

    // The second take starts decoding as soon as scrolling begins, well before it is needed.
    if (handover > 0 && live < 1) craft.player.show(craftFrameAt(at));
    else craft.player.rest();
    craftMesh.current.visible = handover > SWAP.newIn && live < 1 && craft.player.current() !== -1;
    craft.setOpacity(ramp(SWAP.newIn, SWAP.newFull, handover) * (1 - live));
    const middle = layout.craft.place({ x: CRAFT_SEQUENCE.width / 2, y: CRAFT_SEQUENCE.height / 2 });
    craftMesh.current.position.set(middle.x, middle.y, 0);
    craftMesh.current.scale.setScalar(layout.craft.scale);
  });

  if (!hero || !craft) return null;
  return (
    <>
      <FrameSprite ref={jarMesh} sequence={HERO_SEQUENCE} rows={JAR_ROWS} material={hero.material} order={0} />
      <FrameSprite ref={lidMesh} sequence={HERO_SEQUENCE} rows={LID_ROWS} material={hero.material} order={1} />
      <FrameSprite ref={craftMesh} sequence={CRAFT_SEQUENCE} rows={ALL_ROWS} material={craft.material} order={2} />
    </>
  );
}
