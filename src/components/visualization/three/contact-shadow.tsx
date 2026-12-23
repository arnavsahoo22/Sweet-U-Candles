"use client";

import { useMemo } from "react";
import type { ThreeElements } from "@react-three/fiber";
import { CanvasTexture } from "three";

const TEXTURE_SIZE = 128;

function createShadowTexture(): CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = TEXTURE_SIZE;
  const context = canvas.getContext("2d")!;
  const half = TEXTURE_SIZE / 2;
  const gradient = context.createRadialGradient(half, half, 0, half, half, half);
  gradient.addColorStop(0, "rgba(60, 14, 34, 0.75)");
  gradient.addColorStop(0.45, "rgba(60, 14, 34, 0.42)");
  gradient.addColorStop(1, "rgba(60, 14, 34, 0)");
  context.fillStyle = gradient;
  context.fillRect(0, 0, TEXTURE_SIZE, TEXTURE_SIZE);
  return new CanvasTexture(canvas);
}

let sharedTexture: CanvasTexture | undefined;

/** A soft round shadow painted on the surface below an object: far cheaper than real shadow maps. */
export function ContactShadow({ radius, ...group }: { radius: number } & ThreeElements["group"]) {
  const texture = useMemo(() => (sharedTexture ??= createShadowTexture()), []);
  return (
    <group {...group} dispose={null}>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[radius * 2, radius * 2]} />
        <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}
