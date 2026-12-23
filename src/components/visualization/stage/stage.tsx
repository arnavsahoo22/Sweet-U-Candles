"use client";

import dynamic from "next/dynamic";
import { motion, useTransform } from "motion/react";
import { Component, useEffect, useState, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { stageLift, useStageStore } from "./stage-store";

const loadCanvas = () => import("./stage-canvas");
const StageCanvas = dynamic(loadCanvas, { ssr: false });
// Every main page has a scene, so the 3D code starts downloading alongside the page's own.
if (typeof window !== "undefined") void loadCanvas();

function supportsWebGL(): boolean {
  const context = document.createElement("canvas").getContext("webgl2");
  context?.getExtension("WEBGL_lose_context")?.loseContext();
  return context !== null;
}

/** If the canvas or a model fails, pages fall back to their flat version instead of an error page. */
class StageBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    useStageStore.setState({ unavailable: true });
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

/** Fixed layer behind every storefront page. The canvas is only created once a page asks for a scene. */
export function Stage() {
  const { scene, arrivedKind, unavailable } = useStageStore();
  const [opened, setOpened] = useState(false);
  const wanted = scene !== null;
  // Home shows the first picture of its scene from the start, so the stage takes over at once instead of fading in.
  const takesOver = scene?.kind === "home";
  // A page's words never lie over the scene of the page before: that one goes at once, and the new one fades in.
  const shown = scene !== null && arrivedKind === scene.kind;
  const y = useTransform(stageLift, (gone) => `${-100 * gone}%`);

  useEffect(() => {
    if (!wanted || opened) return;
    if (supportsWebGL()) setOpened(true);
    else useStageStore.setState({ unavailable: true });
  }, [wanted, opened]);

  return (
    <motion.div
      style={{ y }}
      className={cn("no-print pointer-events-none fixed inset-0 -z-[5]", shown ? "opacity-100" : "opacity-0", shown && !takesOver && "transition-opacity duration-500")}
      aria-hidden
    >
      {opened && !unavailable && (
        <StageBoundary>
          <StageCanvas />
        </StageBoundary>
      )}
    </motion.div>
  );
}

/** A flat picture in place of the scene, on devices without 3D. Never shown while a scene loads, as the two would overlap. */
export function StagePoster({ children, className }: { children: ReactNode; className?: string }) {
  const unavailable = useStageStore((state) => state.unavailable);
  if (!unavailable) return null;
  return (
    <div className={cn("pointer-events-none", className)} aria-hidden>
      {children}
    </div>
  );
}
