import { useEffect, useMemo } from "react";
import { useLoader } from "@react-three/fiber";
import { MeshPhysicalMaterial, MeshStandardMaterial, type Mesh, type Object3D } from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { createGlass } from "./glass";
import { prepareLoader } from "./model-loader";

export interface ModelInstance {
  root: Object3D;
  /** This instance's own copy of each material, by name, free to tint. */
  materials: Map<string, MeshStandardMaterial>;
}

function isSeeThrough(material: MeshStandardMaterial): material is MeshPhysicalMaterial {
  return material instanceof MeshPhysicalMaterial && material.transmission > 0;
}

/** Loads a model and returns an independent copy: geometry is shared, materials are its own. */
export function useModel(path: string): ModelInstance {
  const { scene } = useLoader(GLTFLoader, path, prepareLoader);
  const instance = useMemo(() => {
    const root = scene.clone();
    const materials = new Map<string, MeshStandardMaterial>();
    root.traverse((node) => {
      const mesh = node as Mesh;
      if (!mesh.isMesh || !(mesh.material instanceof MeshStandardMaterial)) return;
      const { name } = mesh.material;
      if (!materials.has(name)) materials.set(name, isSeeThrough(mesh.material) ? createGlass(mesh.material) : mesh.material.clone());
      mesh.material = materials.get(name)!;
    });
    return { root, materials };
  }, [scene]);

  useEffect(() => () => instance.materials.forEach((material) => material.dispose()), [instance]);
  return instance;
}
