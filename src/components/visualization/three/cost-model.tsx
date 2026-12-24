"use client";

import { Canvas, useLoader, useThree, type ThreeEvent } from "@react-three/fiber";
import { Suspense, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { Box3, type Group } from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { getPreset } from "@/lib/catalog/candle-presets";
import type { CandleComponentId } from "@/lib/domain/constants";
import { CANDLE_MODEL_PATH, CANDLE_NODES } from "../asset-config";
import type { CandleVessel } from "../types";
import { createCandleRig } from "./candle-rig";
import { prepareLoader } from "./model-loader";
import { configureRenderer, createStudioEnvironment } from "./studio";
import { useCandleLabel } from "./use-candle-label";

const partByNode = new Map(Object.entries(CANDLE_NODES).map(([id, name]) => [name, id as CandleComponentId]));

interface Props {
  productName: string;
  presetKey: string;
  vessel?: CandleVessel;
  explode: number;
  selectedId: CandleComponentId | null;
  onSelect: (part: CandleComponentId) => void;
  onReady: () => void;
  onUnavailable: () => void;
}

export default function CostModel({ onUnavailable, ...props }: Props) {
  return (
    <Canvas
      aria-label="Rotate the candle or select a part to inspect its cost"
      frameloop="demand"
      dpr={[1, 1.5]}
      camera={{ position: [3.6, 1.7, 7.2], fov: 39 }}
      gl={{ alpha: true, antialias: true }}
      onCreated={({ gl }) => configureRenderer(gl)}
    >
      <Controls onUnavailable={onUnavailable} />
      <Suspense fallback={null}>
        <Parts {...props} />
      </Suspense>
    </Canvas>
  );
}

function Controls({ onUnavailable }: Pick<Props, "onUnavailable">) {
  const { camera, gl, scene, invalidate } = useThree();
  useEffect(() => {
    const orbit = new OrbitControls(camera, gl.domElement);
    orbit.target.set(0, 0.24, 0);
    orbit.enablePan = false;
    orbit.minDistance = 5.5;
    orbit.maxDistance = 11;
    orbit.update();
    const redraw = () => invalidate();
    orbit.addEventListener("change", redraw);
    gl.domElement.addEventListener("webglcontextlost", onUnavailable);
    const environment = createStudioEnvironment(gl);
    scene.environment = environment;
    invalidate();
    return () => {
      orbit.removeEventListener("change", redraw);
      orbit.dispose();
      gl.domElement.removeEventListener("webglcontextlost", onUnavailable);
      scene.environment = null;
      environment.dispose();
    };
  }, [camera, gl, scene, invalidate, onUnavailable]);
  return null;
}

function Parts({ productName, presetKey, vessel, explode, selectedId, onSelect, onReady }: Omit<Props, "onUnavailable">) {
  const { scene } = useLoader(GLTFLoader, CANDLE_MODEL_PATH, prepareLoader);
  const rig = useMemo(() => createCandleRig(scene), [scene]);
  useCandleLabel(rig, productName);
  const bounds = useMemo(() => new Box3(), []);
  const drops = useRef<Group>(null);
  const invalidate = useThree((state) => state.invalidate);
  const preset = getPreset(presetKey);
  const size = vessel === "grand" ? [1.18, 1.14, 1.18] as const : vessel === "tin" ? [1, 0.7, 1] as const : 1;

  useEffect(() => () => rig.dispose(), [rig]);
  useEffect(() => onReady(), [onReady]);
  useLayoutEffect(() => {
    rig.setPose({ explode });
    rig.setWaxTint(preset.wax);
    const selected = selectedId === "FRAGRANCE" ? drops.current : selectedId ? rig.root.getObjectByName(CANDLE_NODES[selectedId]) : null;
    selected?.updateWorldMatrix(true, true);
    if (selected) bounds.setFromObject(selected).expandByScalar(0.065);
    invalidate();
  }, [bounds, explode, invalidate, preset.wax, rig, selectedId]);

  const pick = (event: ThreeEvent<MouseEvent>) => {
    if (event.delta > 5) return;
    for (let part: typeof event.object | null = event.object; part; part = part.parent) {
      const id = partByNode.get(part.name);
      if (!id) continue;
      event.stopPropagation();
      onSelect(id);
      break;
    }
  };

  return (
    <>
      <group scale={size}>
        <primitive object={rig.root} dispose={null} onClick={pick} />
        <group
          ref={drops}
          position={[-0.94 * explode, 0.63 + 0.75 * explode, 0.16]}
          visible={explode > 0.25 || selectedId === "FRAGRANCE"}
          onClick={(event) => { if (event.delta <= 5) { event.stopPropagation(); onSelect("FRAGRANCE"); } }}
        >
          {[-0.17, 0, 0.17].map((x, index) => (
            <mesh key={x} position={[x, index === 1 ? 0.1 : 0, 0]} scale={[0.085, 0.13, 0.085]}>
              <sphereGeometry args={[1, 16, 12]} />
              <meshStandardMaterial color={preset.accent} roughness={0.32} metalness={0.05} />
            </mesh>
          ))}
        </group>
      </group>
      {selectedId && <box3Helper args={[bounds, "#b23768"]} />}
    </>
  );
}
