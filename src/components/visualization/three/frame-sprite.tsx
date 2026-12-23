"use client";

import { useEffect, useMemo, useState, type Ref } from "react";
import { useThree } from "@react-three/fiber";
import { AddEquation, CustomBlending, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, ShaderMaterial, type Mesh } from "three";
import type { FrameSequence } from "../render-manifest";
import { createFramePlayer, type FramePlayer } from "./frame-player";

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// The frames are finished pictures: they skip lighting and tone mapping and go to the screen as they are.
const FRAGMENT_SHADER = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D uFrame;
  uniform sampler2D uOtherFrame;
  uniform float uOtherShare;
  uniform float uOpacity;
  void main() {
    vec4 frame = mix(texture2D(uFrame, vUv), texture2D(uOtherFrame, vUv), uOtherShare);
    // Drops the barely-there haze some frames carry out to their edges, which would show as a box.
    gl_FragColor = frame * smoothstep(0.012, 0.07, frame.a) * uOpacity;
  }
`;

export interface FrameSpriteControls {
  player: FramePlayer;
  setOpacity: (opacity: number) => void;
}

export function useFrameSprite(sequence: FrameSequence, { loops, maxWidth }: { loops: boolean; maxWidth: number }): (FrameSpriteControls & { material: ShaderMaterial }) | null {
  const invalidate = useThree((state) => state.invalidate);
  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: VERTEX_SHADER,
        fragmentShader: FRAGMENT_SHADER,
        uniforms: { uFrame: { value: null }, uOtherFrame: { value: null }, uOtherShare: { value: 0 }, uOpacity: { value: 1 } },
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: CustomBlending,
        blendEquation: AddEquation,
        blendSrc: OneFactor,
        blendDst: OneMinusSrcAlphaFactor,
      }),
    [],
  );
  const [player, setPlayer] = useState<FramePlayer | null>(null);

  useEffect(() => {
    const onFrame = (share: number) => {
      material.uniforms.uOtherShare.value = share;
      invalidate();
    };
    const created = createFramePlayer(sequence, { loops, maxWidth, onFrame });
    [material.uniforms.uFrame.value, material.uniforms.uOtherFrame.value] = created.textures;
    setPlayer(created);
    return () => {
      created.dispose();
      setPlayer(null);
    };
  }, [sequence, loops, maxWidth, material, invalidate]);
  useEffect(() => () => material.dispose(), [material]);

  return useMemo(() => player && { player, material, setOpacity: (opacity: number) => void (material.uniforms.uOpacity.value = opacity) }, [player, material]);
}

interface FrameSpriteProps {
  sequence: FrameSequence;
  /** The band of pixel rows to show, so parts of one picture can move separately. */
  rows: { top: number; bottom: number };
  material: ShaderMaterial;
  ref: Ref<Mesh>;
  order: number;
}

/** A flat picture, one unit per frame pixel, centred on the middle of its rows. */
export function FrameSprite({ sequence, rows, material, ref, order }: FrameSpriteProps) {
  const geometry = useMemo(() => {
    const plane = new PlaneGeometry(sequence.width, rows.bottom - rows.top);
    const uv = plane.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) {
      const row = uv.getY(i) === 1 ? rows.top : rows.bottom;
      uv.setY(i, 1 - row / sequence.height);
    }
    return plane;
  }, [sequence, rows]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh ref={ref} geometry={geometry} material={material} renderOrder={order} visible={false} />;
}
