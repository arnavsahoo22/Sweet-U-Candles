"use client";

import { Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useThree } from "@react-three/fiber";
import type { Group } from "three";
import type { StageScene } from "../types";
import { CabinetScene } from "../scenes/cabinet-scene";
import { HomeScene } from "../scenes/home-scene";
import { LabScene } from "../scenes/lab/lab-scene";
import { ProductScene } from "../scenes/product-scene";
import { ScentDnaScene } from "../scenes/scentdna-scene";
import { configureRenderer, createStudioEnvironment } from "../three/studio";
import { FramePacer } from "./frame-pacer";
import { ANCHORS, CAMERA_FOV, StageCamera, createCameraPose, type CameraPose } from "./stage-camera";
import { useStageStore } from "./stage-store";
import { startingPixelRatio } from "./use-quality";
import { warmUp } from "./warm-up";

/** The storefront's only WebGL canvas. It lives in the store layout and outlasts page changes. */
export default function StageCanvas() {
  // The Canvas applies its `dpr` again on every render, so this state is the only place that sets it.
  const [pixelRatio, setPixelRatio] = useState(() => startingPixelRatio(window.innerWidth, window.innerHeight, window.devicePixelRatio));
  return (
    <Canvas
      style={{ position: "absolute", inset: 0 }}
      frameloop="demand"
      dpr={pixelRatio}
      camera={{ fov: CAMERA_FOV, near: 0.5, far: 140, position: [0, 0, 10] }}
      gl={{ antialias: true, alpha: true, stencil: false, powerPreference: "high-performance" }}
      // The page's text and buttons lie over the canvas, so pointer events are read from the document.
      eventSource={document.documentElement}
      eventPrefix="client"
      onCreated={({ gl }) => {
        configureRenderer(gl);
        gl.domElement.addEventListener("webglcontextlost", () => useStageStore.setState({ unavailable: true }), { once: true });
      }}
    >
      <StudioLight />
      <FramePacer onPixelRatio={setPixelRatio} />
      <World />
    </Canvas>
  );
}

function StudioLight() {
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  useEffect(() => {
    const environment = createStudioEnvironment(gl);
    scene.environment = environment;
    return () => {
      scene.environment = null;
      environment.dispose();
    };
  }, [gl, scene]);
  return null;
}

/** Holds the scene being shown. On pages without one, the last scene waits here, hidden, in case the visitor returns. */
function World() {
  const wanted = useStageStore((state) => state.scene);
  const [current, setCurrent] = useState<StageScene | null>(wanted);
  if (wanted && wanted !== current) setCurrent(wanted);

  const kind = current?.kind;
  const pose = useMemo(createCameraPose, [kind]);
  // Another scene loads from scratch, so nothing counts as ready until it says so.
  useEffect(() => useStageStore.setState({ readyKind: null, arrivedKind: null }), [kind]);

  if (!current) return null;
  return (
    <>
      <Suspense key={current.kind} fallback={null}>
        <Room kind={current.kind} pose={pose}>
          <SceneContent scene={current} pose={pose} />
        </Room>
      </Suspense>
      <StageCamera kind={current.kind} pose={pose} />
    </>
  );
}

function SceneContent({ scene, pose }: { scene: StageScene; pose: CameraPose }) {
  switch (scene.kind) {
    case "home":
      return <HomeScene {...scene} pose={pose} />;
    case "cabinet":
      return <CabinetScene {...scene} pose={pose} />;
    case "lab":
      return <LabScene {...scene} pose={pose} />;
    case "product":
      return <ProductScene {...scene} pose={pose} />;
    case "scentdna":
      return <ScentDnaScene {...scene} pose={pose} />;
  }
}

interface RoomProps {
  kind: StageScene["kind"];
  pose: CameraPose;
  children: ReactNode;
}

/** A scene at its own spot in the world, hidden until everything in it has loaded and been warmed up. */
function Room({ kind, pose, children }: RoomProps) {
  const room = useRef<Group>(null);
  const [warm, setWarm] = useState(false);
  const startingPose = useRef(pose);
  const gl = useThree((state) => state.gl);
  const scene = useThree((state) => state.scene);
  const camera = useThree((state) => state.camera);

  useEffect(() => {
    if (!room.current) return;
    let mounted = true;
    void warmUp(gl, scene, camera, room.current, startingPose.current).then(() => {
      if (!mounted) return;
      setWarm(true);
      useStageStore.setState({ readyKind: kind });
    });
    return () => {
      mounted = false;
    };
  }, [gl, scene, camera, kind]);

  return (
    <group ref={room} position={ANCHORS[kind]} visible={warm}>
      {children}
    </group>
  );
}
