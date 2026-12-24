"use client";

import { Suspense, useRef, useState, type RefObject } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type Group } from "three";
import { finaleAt, gatherAt, JOURNEY, liveAt, shelfPositionAt } from "@/lib/motion/home-journey";
import { smoothstep } from "@/lib/motion/ease";
import type { CameraPose } from "../stage/stage-camera";
import { CandleModel } from "../three/candle-model";
import { CANDLE_HEIGHT, type CandleRig } from "../three/candle-rig";
import { useDamp } from "../three/use-damp";
import type { HomeSceneProps } from "../types";
import { StoryFrames } from "./story-frames";
import { STORY_CAMERA_DISTANCE, VIEW_HEIGHT, storyLayout } from "./story-layout";

const FOLLOW = 7;
const POINTER_TILT = 0.12;
const SHELF_LID = 0.64;
/** A flame is alight once its candle is this far into its open pose. */
const LIGHT_AT = 0.55;
/** The way the closed candle faces in the last rendered frame. */
const TAKE_ANGLE = { x: 0.2, y: 0.35 };
/** The live lid is nearer the camera than the middle of the candle, so it draws a little larger than its height suggests. */
const TAKE_FIT = 0.915;

/** Where a candle stands, `offset` places behind (positive) or past (negative) the front one. */
function shelfSpot(offset: number, portrait: boolean) {
  // Phones have words below the candle, so the row slides sideways and keeps clear of them.
  if (portrait) return { x: offset * 2.1, y: 0, z: 0 };
  return offset >= 0 ? { x: offset * 1.75, y: 0, z: -offset * 2.7 } : { x: offset * 0.9, y: offset * 5.4, z: 0.4 * offset };
}

/** The final line-up, spread evenly across the foot of the screen. */
function finaleSpot(index: number, count: number, width: number) {
  const fromMiddle = index - (count - 1) / 2;
  return { x: fromMiddle * Math.min(1.8, (width * 1.28) / count), y: -1.55, z: -4.6 + Math.abs(fromMiddle) * 0.5 };
}

/** Home: the rendered candle floats, comes apart and closes, then live candles take over the shelf. */
export function HomeScene({ progress, candles, liveLead, pose }: HomeSceneProps & { pose: CameraPose }) {
  // One shared, eased copy of the scroll position, so wheel steps read as one continuous move.
  const eased = useRef(progress.get());
  const damp = useDamp();
  useFrame((_, delta) => {
    eased.current = damp(eased.current, progress.get(), FOLLOW, delta);
    pose.position.set(0, 0, STORY_CAMERA_DISTANCE);
    pose.target.set(0, 0, 0);
  });
  return (
    <>
      {!liveLead && <StoryFrames progress={eased} />}
      <Suspense fallback={null}>
        {candles.map((candle, index) => (
          <ShelfCandle key={candle.id} index={index} count={candles.length} waxTint={candle.waxTint} productName={candle.productName} progress={eased} liveLead={liveLead && index === 0} />
        ))}
      </Suspense>
    </>
  );
}

function ShelfCandle({ index, count, waxTint, productName, progress, liveLead }: { index: number; count: number; waxTint: string; productName: string; progress: RefObject<number>; liveLead: boolean }) {
  const group = useRef<Group>(null);
  const rig = useRef<CandleRig>(null);
  const [lit, setLit] = useState(false);
  const size = useThree((state) => state.size);
  // The first candle replaces the rendered one on the spot; the others arrive beside it.
  const isLead = index === 0;

  useFrame(({ clock, pointer }) => {
    if (!group.current || !rig.current) return;
    const at = progress.current;
    const gather = gatherAt(at);
    group.current.visible = isLead ? liveLead || liveAt(at) > 0 : gather > 0.001;
    if (!group.current.visible) return;

    const { portrait, closed } = storyLayout(size);
    const width = (VIEW_HEIGHT * size.width) / size.height;
    if (liveLead && at < JOURNEY.closeEnd) {
      const assembly = smoothstep(JOURNEY.closeStart, JOURNEY.closeEnd, at);
      const separation = smoothstep(JOURNEY.explodeStart, JOURNEY.explodeEnd, at) * (1 - assembly);
      const settle = smoothstep(0, JOURNEY.explodeEnd, at);
      const heroX = portrait ? 0 : width * 0.21;
      const heroY = portrait ? -0.75 : -0.18;
      const heroScale = Math.min(portrait ? width / 3.6 : 0.95, 0.95);
      group.current.position.set(MathUtils.lerp(heroX, closed.x, settle), MathUtils.lerp(heroY, closed.y, assembly), 0);
      group.current.rotation.set(MathUtils.lerp(0.12, TAKE_ANGLE.x, settle), MathUtils.lerp(0.09, TAKE_ANGLE.y, assembly), 0);
      group.current.scale.setScalar(MathUtils.lerp(heroScale * (1 - separation * 0.23), (closed.height * TAKE_FIT) / CANDLE_HEIGHT, assembly));
      rig.current.setPose({ explode: separation, lidOff: 0.38 * (1 - settle) });
      return;
    }
    const finale = finaleAt(at);
    const offset = index - shelfPositionAt(at, count);
    const front = Math.max(0, 1 - Math.abs(offset) * 1.6) * gather;
    const open = Math.max(front, finale);
    if (lit !== open > LIGHT_AT) setLit(!lit);
    rig.current.setPose({ lidOff: SHELF_LID * open });

    const spot = shelfSpot(offset, portrait);
    const shelf = { x: (portrait ? 0 : width * 0.2) + spot.x + (isLead ? 0 : (1 - gather) * 3.5), y: (portrait ? VIEW_HEIGHT * 0.1 : -0.25) + spot.y, z: spot.z };
    const start = isLead ? { x: closed.x, y: closed.y, z: 0 } : shelf;
    const end = finaleSpot(index, count, width);
    const drift = clock.elapsedTime + index * 1.3;
    const settled = gather * (1 - finale);
    const between = (from: number, middle: number, to: number) => MathUtils.lerp(MathUtils.lerp(from, middle, isLead ? gather : 1), to, finale);

    group.current.position.set(between(start.x, shelf.x, end.x), between(start.y, shelf.y, end.y) + Math.sin(drift * 0.9) * 0.04 * settled, between(start.z, shelf.z, end.z));
    group.current.rotation.set(
      between(TAKE_ANGLE.x, 0.18, 0.12) - pointer.y * POINTER_TILT * settled,
      between(TAKE_ANGLE.y, MathUtils.lerp(-0.3, 0.1, front), 0) + pointer.x * POINTER_TILT * gather,
      Math.sin(drift * 0.7) * 0.02 * settled,
    );
    const room = portrait ? Math.min(0.72, width / 2.9) : 0.94;
    const finaleSize = portrait ? room * 0.55 : room;
    group.current.scale.setScalar(between((closed.height * TAKE_FIT) / CANDLE_HEIGHT, room, finaleSize));
  });

  return (
    <group ref={group} visible={false}>
      <CandleModel rigRef={rig} waxTint={waxTint} productName={productName} lit={lit} />
    </group>
  );
}
