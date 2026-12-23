// Browser half of scripts/render-stills.mjs: draws the candle on a transparent canvas, using the
// same rig, studio and flame as the live 3D scenes.

import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { CANDLE_MODEL_PATH } from "@/components/visualization/asset-config";
import { createCandleRig } from "@/components/visualization/three/candle-rig";
import { createFlame } from "@/components/visualization/three/flame";
import { configureRenderer, createStudioEnvironment } from "@/components/visualization/three/studio";

export interface StillOptions {
  width: number;
  height: number;
  lit: boolean;
  explode: number;
}

/** Slight three-quarter view, in radians. */
const TURN = -0.42;

const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);

export async function renderStill({ width, height, lit, explode }: StillOptions): Promise<string> {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  configureRenderer(renderer);
  renderer.setSize(width, height);

  const scene = new THREE.Scene();
  scene.environment = createStudioEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(26, width / height, 0.1, 50);
  camera.position.set(0, 1.5, 7.4);
  camera.lookAt(0, explode ? 0.15 : 0.36, 0);

  const { scene: model } = await loader.loadAsync(CANDLE_MODEL_PATH);
  const rig = createCandleRig(model);
  rig.root.rotation.y = TURN;
  rig.root.scale.setScalar(1 - explode * 0.4);
  rig.setPose({ explode, lidOff: lit ? 1 : 0 });
  scene.add(rig.root);
  if (lit) {
    for (const tip of rig.wickTips) {
      const flame = createFlame();
      flame.object.position.copy(tip);
      flame.update(1.3, 1);
      rig.root.add(flame.object);
    }
  }
  renderer.render(scene, camera);
  const image = renderer.domElement.toDataURL("image/webp", 0.88);
  renderer.dispose();
  renderer.forceContextLoss();
  return image;
}
