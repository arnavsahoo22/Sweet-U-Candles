// Turns the Blender candle export into a posable product model.
//
// Plain three.js with no React, so the live scenes and the still-image script
// (scripts/render-stills.mjs) pose exactly the same candle. The export arrives closed, upright and
// centred with every part at rest on the origin, so taking it apart is only a matter of moving nodes.

import * as THREE from "three";
import type { CandleComponentId } from "@/lib/domain/constants";
import { CANDLE_NODES } from "../asset-config";

/** Every rig is scaled so the closed candle is this tall, centred on the origin. */
export const CANDLE_HEIGHT = 2;

/** Parts with their own geometry (fragrance is shown through the wax). */
type PartId = Exclude<CandleComponentId, "FRAGRANCE">;
const PART_IDS: PartId[] = ["LID", "WICK", "WAX", "LABEL", "CONTAINER"];

/** Where each part ends up when fully exploded, in rig units (y up, z towards the viewer). */
const EXPLODE_TRAVEL: Record<PartId, THREE.Vector3> = {
  LID: new THREE.Vector3(0, 1.62, 0),
  WICK: new THREE.Vector3(0, 1.12, 0),
  WAX: new THREE.Vector3(0, 0.76, 0),
  LABEL: new THREE.Vector3(0.85, -0.95, 0.35),
  CONTAINER: new THREE.Vector3(0, -0.95, 0),
};

/** How far a lid rises when it is simply taken off a burning candle. */
const LID_OFF_HEIGHT = 0.9;

/** The two wicks share one mesh; each tip is this far in from its edge. */
const WICK_INSET = 0.03;

const LABEL_MATERIAL = "web_label";
const WAX_MATERIAL = "web_wax";

export interface CandlePose {
  /** 0 = assembled, 1 = every part separated. */
  explode?: number;
  /** 0 = closed, 1 = lid lifted clear of the jar. */
  lidOff?: number;
}

export interface CandleRig {
  root: THREE.Group;
  /** Both wick tips in rig units while assembled, where the flames sit. */
  wickTips: THREE.Vector3[];
  setPose: (pose: CandlePose) => void;
  setWaxTint: (color: THREE.ColorRepresentation) => void;
  /** Swaps the label artwork; null restores the artwork in the model. */
  setLabel: (artwork: THREE.Texture | null) => void;
  labelTexture: THREE.Texture | null;
  dispose: () => void;
}

/** Gives this rig its own copy of a named material, so changing one candle leaves the others alone. */
function ownMaterial(model: THREE.Object3D, name: string): THREE.MeshStandardMaterial {
  let owned: THREE.MeshStandardMaterial | undefined;
  model.traverse((child) => {
    if (!(child instanceof THREE.Mesh) || !(child.material instanceof THREE.MeshStandardMaterial) || child.material.name !== name) return;
    owned ??= child.material.clone();
    child.material = owned;
  });
  if (!owned) throw new Error(`The candle model has no material named ${name}`);
  return owned;
}

export function createCandleRig(source: THREE.Object3D): CandleRig {
  const model = source.clone(true);
  const root = new THREE.Group();
  root.add(model);
  const height = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).y;
  const scale = CANDLE_HEIGHT / height;
  model.scale.setScalar(scale);
  root.updateMatrixWorld(true);

  const parts = PART_IDS.map((id) => {
    const node = model.getObjectByName(CANDLE_NODES[id]);
    if (!node) throw new Error(`The candle model has no node named ${CANDLE_NODES[id]}`);
    return { id, node, home: node.position.clone() };
  });
  const wickBox = new THREE.Box3().setFromObject(parts.find((part) => part.id === "WICK")!.node);
  const wickTips = [wickBox.min.x + WICK_INSET, wickBox.max.x - WICK_INSET].map((x) => new THREE.Vector3(x, wickBox.max.y, (wickBox.min.z + wickBox.max.z) / 2));

  const label = ownMaterial(model, LABEL_MATERIAL);
  const originalLabel = label.map;
  const wax = ownMaterial(model, WAX_MATERIAL);

  return {
    root,
    wickTips,
    labelTexture: originalLabel,
    setPose({ explode = 0, lidOff = 0 }) {
      for (const { id, node, home } of parts) {
        node.position.copy(EXPLODE_TRAVEL[id]).multiplyScalar(explode / scale).add(home);
        if (id === "LID") node.position.y += (LID_OFF_HEIGHT * lidOff) / scale;
      }
    },
    setWaxTint(color) {
      wax.color.set(color);
    },
    setLabel(artwork) {
      label.map = artwork ?? originalLabel;
      label.needsUpdate = true;
    },
    dispose() {
      // Geometry and textures belong to the shared, cached model; only the cloned materials are ours.
      label.dispose();
      wax.dispose();
    },
  };
}
