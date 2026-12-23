import type { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

/** Every model from the Blender track is meshopt-compressed. Pass this to useLoader(GLTFLoader, …). */
export function prepareLoader(loader: GLTFLoader) {
  loader.setMeshoptDecoder(MeshoptDecoder);
}
