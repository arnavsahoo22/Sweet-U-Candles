"use client";

import { useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { MathUtils, type Group } from "three";
import { CAMERA_FOV, type CameraPose } from "../stage/stage-camera";
import { CandleModel } from "../three/candle-model";
import type { CandleRig } from "../three/candle-rig";
import { ContactShadow } from "../three/contact-shadow";
import { useDamp } from "../three/use-damp";
import type { ProductSceneProps } from "../types";

const LID_LIFT = 0.55;
const CAMERA_DISTANCE = 7.8;
const VIEW_HEIGHT = 2 * CAMERA_DISTANCE * Math.tan(MathUtils.degToRad(CAMERA_FOV / 2));
/** From this window width the candle and its details stand side by side (Tailwind's `lg`). */
const SIDE_BY_SIDE = 1024;

/** The product page's candle: on the left of wide screens, and above the details on phones. */
export function ProductScene({ waxTint, productName, view, pose }: ProductSceneProps & { pose: CameraPose }) {
  const group = useRef<Group>(null);
  const rig = useRef<CandleRig>(null);
  const lid = useRef(0);
  const damp = useDamp();
  const size = useThree((state) => state.size);
  const wide = size.width >= SIDE_BY_SIDE;

  useFrame((_, delta) => {
    if (!group.current) return;
    const width = (VIEW_HEIGHT * size.width) / size.height;
    // Stacked, the candle belongs to the top of the page, so it scrolls away with it.
    const scrolled = wide ? 0 : (window.scrollY / size.height) * VIEW_HEIGHT;
    group.current.position.set(wide ? -width * 0.23 : 0, (wide ? -0.15 : VIEW_HEIGHT * 0.16) + scrolled, 0);
    group.current.rotation.y = damp(group.current.rotation.y, view.rotation, 9, delta);
    const fit = wide ? 0.9 : Math.min(0.72, width / 2.6);
    group.current.scale.setScalar(damp(group.current.scale.x, view.zoom * fit, 7, delta));
    lid.current = damp(lid.current, view.lit ? LID_LIFT : 0, 4, delta);
    rig.current?.setPose({ lidOff: lid.current });
    pose.position.set(0, 0.85, CAMERA_DISTANCE);
    pose.target.set(0, 0.15, 0);
  });

  return (
    <group ref={group}>
      <ContactShadow radius={1.2} position-y={-1} />
      <CandleModel rigRef={rig} waxTint={waxTint} productName={productName} lit={view.lit} />
    </group>
  );
}
