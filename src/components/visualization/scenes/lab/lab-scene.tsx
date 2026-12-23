"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useReducedMotion } from "motion/react";
import { Box3, Color, MathUtils, Vector3, type Mesh, type MeshStandardMaterial, type Object3D } from "three";
import { SHELF_WINDOW, useMediaQuery } from "@/lib/motion/use-media-query";
import { LAB_MODEL_PATH } from "../../render-manifest";
import { CAMERA_FOV, type CameraPose } from "../../stage/stage-camera";
import { useStageStore } from "../../stage/stage-store";
import { useDamp } from "../../three/use-damp";
import { useModel } from "../../three/use-model";
import type { LabSceneProps } from "../../types";
import { createBubbles } from "./bubbles";
import { CONTACT, POUR_SECONDS, RETURNING, pourPoseAt, pourSpeed } from "./pour-timeline";
import { createSparks } from "./sparks";
import { createSteam } from "./steam";
import { createStream } from "./stream";

// Measurements of the station model (docs/redesign/asset-contract.md, "Live 3D models").
const VESSEL = { x: 0, z: 1.6, wax: 2.95 };
const VIEW_SLOPE = 2 * Math.tan(MathUtils.degToRad(CAMERA_FOV / 2));

/** World units kept in view from left to right, so the whole table shows with room for the order beside the shelf. */
const WIDE_VIEW = { width: 32.5, minDistance: 27 };
/** Phones: `drop` places the vessel lower in the window, so a pouring bottle clears the title. */
const CLOSE_VIEW = { width: 9.6, minDistance: 33, drop: 0.12 };

/** These step aside so every bottle can be seen and picked, and its name read. */
const ASIDE: Record<string, { x: number; z: number; scale: number }> = {
  STILL: { x: -8.7, z: 3.1, scale: 0.5 },
  SCALES: { x: 9.3, z: 3.4, scale: 0.5 },
  MORTAR: { x: 3.1, z: 3.3, scale: 0.85 },
};
/** Bottles standing lower than this are on the front shelf. */
const LOWER_SHELF_BELOW = 2;
/**
 * Where each bottle stands along its shelf. The vessel would hide the middle, so both shelves part
 * around it, and the gaps follow the width of the names, which need more room than the bottles do.
 */
const SHELF_X: Record<string, number> = {
  // Front shelf
  vanilla: -8.35, lavender: -6.8, sandalwood: -4.85, bergamot: -2.8, rose: 2.65, cedarwood: 4.5, seasalt: 6.1, amber: 7.55,
  // Back shelf, standing in the gaps of the front one
  fig: -7.25, eucalyptus: -5.55, patchouli: -3.6, orangeblossom: 3.2, lemongrass: 5.1, tonka: 6.85, jasmine: 8.3,
};
/** Hover texts open away from the vessel, except those of the last bottles on the right, which would meet the order. */
const OPENS_LEFT_FROM = 5.3;

const LIP = { x: 0.35, y: 6.2, z: 1.6 };
const TILT = MathUtils.degToRad(116);
const ARC = 1.6;
const HOVER_LIFT = 0.22;
const CORK_MATERIALS = new Set(["cab_cut_wood", "cab_gold"]);

interface Bottle {
  key: string;
  node: Object3D;
  home: Vector3;
  corks: Object3D[];
  /** From the bottle's origin to its open lip, and its outline for the page's label. */
  neck: number;
  bounds: Box3;
  lowerShelf: boolean;
}

/** A bottle on its way to the vessel or back. */
interface Pour {
  bottle: Bottle;
  seconds: number;
  landed: boolean;
}

function stripPrefix(name: string): string {
  return name.replace("BOTTLE_", "");
}

/**
 * Puts every bottle and prop in its place and notes where each bottle belongs. A prop remembers that
 * it has been moved, so arranging the same station again changes nothing.
 */
function arrangeStation(root: Object3D): Bottle[] {
  for (const [name, { x, z, scale }] of Object.entries(ASIDE)) {
    const node = root.getObjectByName(name);
    if (!node || node.userData.arranged) continue;
    // Shrinks towards the counter, so it keeps standing on it.
    node.position.set(x, node.position.y * scale, z);
    node.scale.multiplyScalar(scale);
    node.userData.arranged = true;
  }
  return root.children
    .filter((node) => node.name.startsWith("BOTTLE_"))
    .map((node) => {
      const key = stripPrefix(node.name);
      const lowerShelf = node.position.y < LOWER_SHELF_BELOW;
      node.position.x = SHELF_X[key] ?? node.position.x;
      node.updateMatrixWorld(true);
      const corks: Object3D[] = [];
      node.traverse((child) => {
        const { material } = child as Mesh;
        if (material && CORK_MATERIALS.has((material as MeshStandardMaterial).name)) corks.push(child);
      });
      corks.forEach((cork) => (cork.visible = false));
      const glassTop = new Box3().setFromObject(node).max.y;
      corks.forEach((cork) => (cork.visible = true));
      return { key, node, home: node.position.clone(), corks, neck: glassTop - node.position.y, bounds: new Box3().setFromObject(node), lowerShelf };
    });
}

/** Scent Lab: the bottles on the shelf are the ingredients, and picking one pours it into the vessel. */
export function LabScene({ waxColor, pours, activeKey, hasBlend, labels, pose }: LabSceneProps & { pose: CameraPose }) {
  const { root, materials } = useModel(LAB_MODEL_PATH);
  const bottles = useMemo(() => arrangeStation(root), [root]);
  const { width, height } = useThree((state) => state.size);
  const wide = useMediaQuery(SHELF_WINDOW);
  const reduced = useReducedMotion();
  const damp = useDamp();

  const effects = useMemo(() => {
    const surface = new Vector3(VESSEL.x, VESSEL.wax, VESSEL.z);
    return { surface, stream: createStream(), sparks: createSparks(), bubbles: createBubbles(surface), steam: createSteam(4.4, 6.5) };
  }, []);
  useEffect(
    () => () => {
      effects.stream.dispose();
      effects.sparks.dispose();
      effects.bubbles.dispose();
      effects.steam.dispose();
    },
    [effects],
  );

  const pouring = useRef<{ next: number; active: Pour[] }>({ next: 0, active: [] });
  const wax = useRef({ goal: new Color(waxColor), heat: 0 });
  const lip = useMemo(() => new Vector3(), []);

  useFrame(({ clock, camera, pointer }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.05);
    const time = clock.elapsedTime;

    // ---- Pours. The next bottle sets off as soon as the one before it turns for home.
    const queue = pouring.current;
    if (reduced || queue.next > pours.length) queue.next = pours.length;
    const latest = queue.active.at(-1);
    if (queue.next < pours.length && (!latest || latest.seconds >= RETURNING)) {
      const bottle = bottles.find(({ key }) => key === pours[queue.next]);
      queue.next += 1;
      if (bottle && !queue.active.some((pour) => pour.bottle === bottle)) {
        queue.active.push({ bottle, seconds: 0, landed: false });
        effects.stream.setColor((materials.get(`liquid_${bottle.key}`) ?? materials.get("cab_wax_liquid"))!.color);
      }
    }
    const speed = pourSpeed(pours.length - queue.next);
    effects.stream.object.visible = false;
    for (const pour of queue.active) {
      pour.seconds += delta * speed;
      const { bottle } = pour;
      const { lift, travel, tilt, head, tail } = pourPoseAt(pour.seconds);
      // It pours from the side it lives on, tipping towards the middle.
      const side = bottle.home.x < 0 ? -1 : 1;
      const angle = TILT * tilt;
      const above = { x: side * (LIP.x + Math.sin(TILT) * bottle.neck), y: LIP.y - Math.cos(TILT) * bottle.neck };
      bottle.node.position.set(
        MathUtils.lerp(bottle.home.x, above.x, travel),
        MathUtils.lerp(bottle.home.y + lift * 0.7, above.y, travel) + Math.sin(travel * Math.PI) * ARC,
        MathUtils.lerp(bottle.home.z + lift * 0.5, LIP.z, travel),
      );
      bottle.node.rotation.z = side * angle;
      bottle.corks.forEach((cork) => (cork.visible = travel < 0.15));
      if (head > tail) {
        lip.set(-side * Math.sin(angle) * bottle.neck, Math.cos(angle) * bottle.neck, 0).add(bottle.node.position);
        effects.stream.update(lip, effects.surface, head, tail);
      }
      if (!pour.landed && pour.seconds >= CONTACT) {
        pour.landed = true;
        wax.current.heat = 1;
        effects.sparks.burst(effects.surface);
        effects.bubbles.burst();
      }
    }
    queue.active = queue.active.filter((pour) => pour.seconds < POUR_SECONDS);

    // ---- The rest of the shelf: the bottle being pointed at rises a little
    for (const other of bottles) {
      if (queue.active.some((pour) => pour.bottle === other)) continue;
      other.node.rotation.z = 0;
      other.corks.forEach((cork) => (cork.visible = true));
      other.node.position.x = other.home.x;
      other.node.position.z = other.home.z;
      other.node.position.y = damp(other.node.position.y, other.home.y + (other.key === activeKey ? HOVER_LIFT : 0), 10, delta);
    }

    // ---- The vessel. A new oil only colours the wax once it lands.
    const landing = queue.active.some((pour) => !pour.landed);
    if (!landing) wax.current.goal.set(waxColor);
    const liquid = materials.get("cab_wax_liquid");
    if (liquid) {
      liquid.color.r = damp(liquid.color.r, wax.current.goal.r, 4.2, delta);
      liquid.color.g = damp(liquid.color.g, wax.current.goal.g, 4.2, delta);
      liquid.color.b = damp(liquid.color.b, wax.current.goal.b, 4.2, delta);
    }
    wax.current.heat = MathUtils.damp(wax.current.heat, 0, 0.55, delta);
    effects.sparks.update(delta);
    effects.bubbles.update(delta, hasBlend && !reduced);
    effects.steam.update(time, reduced ? 0.25 : (hasBlend ? 0.5 : 0.28) + wax.current.heat * 0.5);
    const stirrer = root.getObjectByName("STIRRER");
    if (stirrer) stirrer.position.set(VESSEL.x + Math.cos(time * 0.9) * 0.5, stirrer.position.y, VESSEL.z + Math.sin(time * 0.9) * 0.5);
    const flames = root.getObjectByName("BURNER_FLAMES");
    if (flames) {
      flames.userData.size ??= flames.scale.y;
      flames.scale.y = flames.userData.size * (1 + Math.sin(time * 17) * 0.08 + Math.sin(time * 29) * 0.06);
    }

    // ---- Camera
    const view = wide ? WIDE_VIEW : CLOSE_VIEW;
    const distance = Math.max(view.minDistance, (view.width * height) / (VIEW_SLOPE * width));
    if (wide) {
      pose.position.set(damp(pose.position.x, pointer.x * 0.8, 3, delta), 9.4, distance);
      pose.target.set(0, 3.2, 0);
    } else {
      // The vessel belongs to the top of the page on phones, so it scrolls away with it.
      const viewHeight = VIEW_SLOPE * distance;
      const centre = 3.6 - viewHeight * CLOSE_VIEW.drop - (window.scrollY / height) * viewHeight;
      pose.position.set(0, centre + distance * 0.2, distance);
      pose.target.set(0, centre, 0);
    }

    // ---- The page's own buttons, held over their bottles once the camera has come to rest
    if (wide && useStageStore.getState().arrivedKind === "lab") for (const item of bottles) pinLabel(labels.get(item.key), item, root, camera, width, height);
  });

  return (
    <>
      <primitive object={root} />
      <primitive object={effects.stream.object} />
      <primitive object={effects.sparks.object} />
      <primitive object={effects.bubbles.object} />
      <group position={[VESSEL.x, 7.4, VESSEL.z]}>
        <primitive object={effects.steam.object} />
      </group>
    </>
  );
}

const low = new Vector3();
const high = new Vector3();

/** Moves a bottle's button to where the bottle is on screen, skipping the write when nothing changed. */
function pinLabel(label: HTMLElement | undefined, { bounds, home, lowerShelf }: Bottle, root: Object3D, camera: Parameters<Vector3["project"]>[0], width: number, height: number) {
  if (!label) return;
  const z = (bounds.min.z + bounds.max.z) / 2;
  low.set(bounds.min.x, bounds.min.y, z);
  high.set(bounds.max.x, bounds.max.y, z);
  for (const corner of [low, high]) root.localToWorld(corner).project(camera);
  const left = ((low.x + 1) / 2) * width;
  const right = ((high.x + 1) / 2) * width;
  const top = ((1 - high.y) / 2) * height;
  const bottom = ((1 - low.y) / 2) * height;
  const placement = [left, top, right - left, bottom - top].map((value) => value.toFixed(1)).join(" ");
  if (label.dataset.placement === placement) return;
  label.dataset.placement = placement;
  label.dataset.shelf = lowerShelf ? "lower" : "upper";
  label.dataset.opens = home.x < 0 || home.x > OPENS_LEFT_FROM ? "left" : "right";
  label.style.transform = `translate(${left}px, ${top}px)`;
  label.style.width = `${right - left}px`;
  label.style.height = `${bottom - top}px`;
}
