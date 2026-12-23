"use client";

// Which 3D scene the storefront is showing. Pages say what they need; the one canvas in the store
// layout draws it, so moving between pages never creates a second WebGL context.

import { useEffect, type RefObject } from "react";
import { motionValue, useMotionValueEvent, useScroll } from "motion/react";
import { create } from "zustand";
import type { StageScene } from "../types";

interface StageState {
  scene: StageScene | null;
  /** The scene has scrolled out of sight, so nothing needs drawing. */
  paused: boolean;
  /** The scene has begun to scroll away, so ordinary page content is passing under the header. */
  leaving: boolean;
  /** The kind of scene that has finished loading. */
  readyKind: StageScene["kind"] | null;
  /** The kind of scene that is loaded and in view. */
  arrivedKind: StageScene["kind"] | null;
  /** No WebGL, or the graphics driver gave up: pages show their flat version. */
  unavailable: boolean;
  /** Slow graphics: scenes drop their extras. */
  lite: boolean;
}

export const useStageStore = create<StageState>()(() => ({ scene: null, paused: false, leaving: false, readyKind: null, arrivedKind: null, unavailable: false, lite: false }));

/** Shows a scene behind the page for as long as the calling component is mounted. */
export function useStageScene(scene: StageScene) {
  useEffect(() => useStageStore.setState({ scene }), [scene]);
  useEffect(
    () => () => {
      // By the time the old page cleans up, the next one may already have taken the stage.
      if (useStageStore.getState().scene?.kind === scene.kind) useStageStore.setState({ scene: null });
    },
    [scene.kind],
  );
}

/** How far the stage has scrolled up out of the window, 0 – 1. */
export const stageLift = motionValue(0);

/**
 * Makes the stage scroll away together with the pinned section that shows it, so whatever follows on
 * the page has a clear background, and stops drawing once it is out of sight. A scene that follows the
 * scroll by itself (as on phones) is only paused.
 */
export function useStageLeavesWith(section: RefObject<HTMLElement | null>, { sceneMovesItself = false } = {}) {
  const { scrollYProgress } = useScroll({ target: section, offset: sceneMovesItself ? [[0, 0], [0, -1]] : ["end end", "end start"] });
  const follow = (gone: number) => {
    stageLift.set(sceneMovesItself ? 0 : gone);
    const { paused, leaving } = useStageStore.getState();
    if (paused !== gone >= 1 || leaving !== gone > 0) useStageStore.setState({ paused: gone >= 1, leaving: gone > 0 });
  };
  useMotionValueEvent(scrollYProgress, "change", follow);
  useEffect(() => () => {
    stageLift.set(0);
    useStageStore.setState({ paused: false, leaving: false });
  }, []);
}
