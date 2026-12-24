"use client";

import { useEffect, useImperativeHandle, useMemo, useRef, type Ref } from "react";
import { useFrame, useLoader, type ThreeElements } from "@react-three/fiber";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { CANDLE_MODEL_PATH } from "../asset-config";
import { createCandleRig, type CandleRig } from "./candle-rig";
import { createFlame } from "./flame";
import { useDamp } from "./use-damp";
import { prepareLoader } from "./model-loader";
import { useCandleLabel } from "./use-candle-label";

const FLAME_EASING = 4;

type CandleModelProps = Omit<ThreeElements["group"], "ref"> & {
  /** Gives the parent scene the rig, to pose it every frame. */
  rigRef?: Ref<CandleRig>;
  waxTint?: string;
  productName: string;
  lit?: boolean;
};

useLoader.preload(GLTFLoader, CANDLE_MODEL_PATH, prepareLoader);

/** The Sweet U candle: one shared model, posed, tinted and lit per instance. */
export function CandleModel({ rigRef, productName, waxTint, lit = false, ...group }: CandleModelProps) {
  const { scene } = useLoader(GLTFLoader, CANDLE_MODEL_PATH, prepareLoader);
  const rig = useMemo(() => createCandleRig(scene), [scene]);
  useCandleLabel(rig, productName);
  const flames = useMemo(
    () =>
      rig.wickTips.map((tip) => {
        const flame = createFlame();
        flame.object.position.copy(tip);
        return flame;
      }),
    [rig],
  );
  const strength = useRef(lit ? 1 : 0);
  const damp = useDamp();

  useImperativeHandle(rigRef, () => rig, [rig]);
  useEffect(
    () => () => {
      rig.dispose();
      flames.forEach((flame) => flame.dispose());
    },
    [rig, flames],
  );
  useEffect(() => {
    if (waxTint) rig.setWaxTint(waxTint);
  }, [rig, waxTint]);

  useFrame(({ clock }, delta) => {
    strength.current = damp(strength.current, lit ? 1 : 0, FLAME_EASING, delta);
    flames.forEach((flame, index) => flame.update(clock.elapsedTime + index * 1.7, strength.current));
  });

  return (
    <group {...group} dispose={null}>
      <primitive object={rig.root} />
      {flames.map((flame) => (
        <primitive key={flame.object.uuid} object={flame.object} />
      ))}
    </group>
  );
}
