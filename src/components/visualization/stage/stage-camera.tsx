"use client";

import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Vector3 } from "three";
import type { StageScene } from "../types";
import { useStageStore } from "./stage-store";

export const CAMERA_FOV = 27;

/** Where each scene stands in the shared world, far enough apart never to be seen together. */
export const ANCHORS: Record<StageScene["kind"], Vector3> = {
  home: new Vector3(0, 0, 0),
  product: new Vector3(26, 0, 0),
  cabinet: new Vector3(70, 0, 0),
  lab: new Vector3(120, 0, 0),
  scentdna: new Vector3(170, 0, 0),
};

/** A scene's wished-for camera, relative to its anchor. Scenes update theirs every frame. */
export interface CameraPose {
  position: Vector3;
  target: Vector3;
}

export function createCameraPose(): CameraPose {
  return { position: new Vector3(0, 0, 10), target: new Vector3() };
}

/** Keeps the camera where the current scene asks, and says when a newly loaded scene is in view. */
export function StageCamera({ kind, pose }: { kind: StageScene["kind"]; pose: CameraPose }) {
  const lookAt = useRef(new Vector3());
  useFrame(({ camera }) => {
    camera.position.copy(pose.position).add(ANCHORS[kind]);
    camera.lookAt(lookAt.current.copy(pose.target).add(ANCHORS[kind]));
    const { readyKind, arrivedKind } = useStageStore.getState();
    if (readyKind === kind && arrivedKind !== kind) useStageStore.setState({ arrivedKind: kind });
  });
  return null;
}
