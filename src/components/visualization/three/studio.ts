// The pink photo studio every 3D scene is lit by: large soft panels rather than point lights, so the
// black jar shows the long, soft reflections of real product photography.

import * as THREE from "three";

interface SoftBox {
  position: [number, number, number];
  size: [number, number];
  color: string;
  intensity: number;
}

/** Dim pink walls: they tint the shadows without washing out the black jar. */
const WALL_COLOR = "#a48b91";

const SOFT_BOXES: SoftBox[] = [
  { position: [-5.5, 3, 4], size: [2.6, 7], color: "#fff8f4", intensity: 15 }, // key: tall, camera left
  { position: [6, 1.5, 1], size: [0.9, 8], color: "#ffe9f1", intensity: 26 }, // rim strip: right
  { position: [0, 7, 1], size: [6, 4], color: "#ffffff", intensity: 5 }, // overhead: lid and wax
  { position: [1.5, 1, 9], size: [5, 5], color: "#ffffff", intensity: 2.2 }, // front fill: label
  { position: [0, -5, 3], size: [8, 3], color: "#ffc3d8", intensity: 1.4 }, // pink bounce from the floor
];

/** Renders the studio into an environment map for image-based lighting. Dispose with the renderer. */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const studio = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.SphereGeometry(12, 24, 16), new THREE.MeshBasicMaterial({ color: WALL_COLOR, side: THREE.BackSide }));
  studio.add(room);
  for (const box of SOFT_BOXES) {
    const material = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    material.color.set(box.color).multiplyScalar(box.intensity);
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(...box.size), material);
    panel.position.set(...box.position);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  }
  const generator = new THREE.PMREMGenerator(renderer);
  const { texture } = generator.fromScene(studio, 0.02);
  generator.dispose();
  studio.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    object.material.dispose();
  });
  return texture;
}

export function configureRenderer(renderer: THREE.WebGLRenderer) {
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 0.95;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Asking for a shader's error log makes the page wait for it to finish building.
  renderer.debug.checkShaderErrors = process.env.NODE_ENV !== "production";
}
