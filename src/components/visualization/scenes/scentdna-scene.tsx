"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Color, MathUtils, Vector3, type Group, type Material, type Mesh, type Object3D } from "three";
import { useReducedMotion } from "motion/react";
import { familyTheme } from "@/lib/catalog/family-theme";
import { dimensionToFamily, type ScentDimension } from "@/lib/domain/constants";
import { RUNG_COUNT } from "@/lib/domain/scent-strand";
import { CAMERA_FOV, type CameraPose } from "../stage/stage-camera";
import { useDamp } from "../three/use-damp";
import { useModel } from "../three/use-model";
import type { ScentDnaSceneProps } from "../types";

const MODEL_PATH = "/models/scentdna.glb";
/** Which of the model's materials makes the bead of each family. */
const BEADS: Record<ScentDimension, string> = {
  floral: "cab_petal",
  woody: "cab_cut_wood",
  sweet: "cab_honey",
  fresh: "cab_sea_glass",
  citrus: "cab_orange_peel",
  earthy: "cab_moss",
};
const PEARL = "cab_pearl";
const GEL_PINK = "#ffd3e0";

const RUNG_SPACING = 0.5;
const LOWEST_RUNG = -7.25;
const TILT = MathUtils.degToRad(-16);
/** A rung that has not grown yet is a small bud between the strands. */
const BUD = 0.16;
/** A rung starts growing once the one below it is this far along, so growth climbs the strand. */
const RELAY = 0.18;
const GROW_EASING = 7;
const IDLE_SPIN = 0.13;
/** Extra turning speed each time the strand changes. */
const SPIN_KICK = 2.4;

/** Camera distance, and how far right of centre the strand stands as a share of the window's width. */
const VIEWS = {
  quiz: { distance: 19, shift: 0.24 },
  result: { distance: 30, shift: 0.22 },
  detail: { distance: 15, shift: -0.26 },
};
/** Upright screens keep the strand at the right edge, behind the words. */
const PORTRAIT_VIEWS = {
  quiz: { distance: 24, shift: 0.3 },
  result: { distance: 34, shift: 0.24 },
  detail: { distance: 26, shift: 0.34 },
};

interface Rung {
  node: Object3D;
  size: Vector3;
  bead: Mesh | null;
  grown: number;
}

/** A DNA strand that grows with every answer, with soft gel shapes drifting around it. */
export function ScentDnaScene({ strand, focusRung, view, mood, pose }: ScentDnaSceneProps & { pose: CameraPose }) {
  const { root, materials } = useModel(MODEL_PATH);
  const damp = useDamp();
  const reduced = useReducedMotion();
  const { width, height } = useThree((state) => state.size);
  const drifters = useRef<Group>(null);
  const spin = useRef(IDLE_SPIN);
  const camera = useRef<{ y: number; shift: number; distance: number } | null>(null);
  const gelColor = useMemo(() => new Color(), []);

  const parts = useMemo(() => {
    const rungs = Array.from({ length: RUNG_COUNT }, (_, index): Rung | null => {
      const node = root.getObjectByName(`RUNG_${String(index + 1).padStart(2, "0")}`);
      if (!node) return null;
      let bead: Mesh | null = null;
      node.traverse((child) => {
        const mesh = child as Mesh;
        if (mesh.isMesh && (mesh.material as Material).name !== PEARL) bead = mesh;
      });
      return { node, size: node.scale.clone(), bead, grown: 0 };
    });
    const organics = Array.from({ length: 6 }, (_, index) => root.getObjectByName(`ORGANIC_${index + 1}`)).filter((node) => node !== undefined);
    return { rungs, spin: root.getObjectByName("SPIN"), helix: root.getObjectByName("HELIX"), organics };
  }, [root]);

  // The shapes hang in their own group, so they can drift past the strand at a different depth.
  useEffect(() => {
    const group = drifters.current;
    if (!group) return;
    parts.organics.forEach((node) => group.add(node));
    return () => parts.organics.forEach((node) => root.add(node));
  }, [parts, root]);

  useEffect(() => {
    strand.forEach((dimension, index) => {
      const bead = parts.rungs[index]?.bead;
      const material = dimension && materials.get(BEADS[dimension]);
      if (bead && material) bead.material = material;
    });
    spin.current = SPIN_KICK;
  }, [strand, parts, materials]);

  useFrame(({ clock }, delta) => {
    const step = Math.min(delta, 0.05);
    parts.rungs.forEach((rung, index) => {
      if (!rung) return;
      const below = parts.rungs[index - 1];
      const mayGrow = strand[index] !== null && (index === 0 || strand[index - 1] === null || (below?.grown ?? 1) > RELAY);
      rung.grown = damp(rung.grown, mayGrow ? 1 : strand[index] === null ? 0 : rung.grown, GROW_EASING, delta);
      rung.node.scale.copy(rung.size).multiplyScalar(MathUtils.lerp(BUD, 1, rung.grown));
    });

    spin.current = damp(spin.current, IDLE_SPIN, 1.6, delta);
    if (parts.spin && !reduced) parts.spin.rotation.y += spin.current * step;
    if (parts.helix) parts.helix.rotation.z = TILT;

    const portrait = width < height;
    const wanted = (portrait ? PORTRAIT_VIEWS : VIEWS)[view];
    const focusY = view === "quiz" ? (LOWEST_RUNG + focusRung * RUNG_SPACING) * 0.75 : view === "detail" ? 1.5 : 0;
    camera.current ??= { y: focusY, ...wanted };
    const now = camera.current;
    now.y = damp(now.y, focusY, 2.2, delta);
    now.shift = damp(now.shift, wanted.shift, 2.2, delta);
    now.distance = damp(now.distance, wanted.distance, 2.2, delta);
    const viewWidth = 2 * now.distance * Math.tan(MathUtils.degToRad(CAMERA_FOV / 2)) * (width / height);
    // The strand leans, so the camera follows its axis sideways as it climbs.
    const axisX = -Math.sin(TILT) * now.y;
    const x = axisX - viewWidth * now.shift;
    pose.target.set(x, now.y, 0);
    pose.position.set(x, now.y + 0.6, now.distance);

    const gel = materials.get("cab_organic_gel");
    if (gel) {
      gelColor.set(mood ? familyTheme(dimensionToFamily(mood)).glow : GEL_PINK);
      gel.color.lerp(gelColor, reduced ? 1 : 1 - Math.exp(-3 * step));
    }
    if (drifters.current) {
      drifters.current.position.set(axisX, now.y * 0.72, 0);
      if (!reduced) {
        const time = clock.elapsedTime;
        parts.organics.forEach((node, index) => node.rotation.set(time * 0.07 + index, time * 0.1 * (index % 2 ? 1 : -1), index * 0.8));
        drifters.current.rotation.y = Math.sin(time * 0.12) * 0.22;
      }
    }
  });

  return (
    <>
      <primitive object={root} />
      <group ref={drifters} />
    </>
  );
}
