"use client";

import { useStageStore } from "@/components/visualization";
import { cn } from "@/lib/cn";

/** Keeps the header readable over scrolling text, and steps aside while a 3D scene fills the page. */
export function HeaderVeil() {
  const overScene = useStageStore((state) => state.scene !== null && state.scene.kind !== "product" && !state.leaving);
  return <div className={cn("header-veil transition-opacity duration-500", overScene && "opacity-0")} aria-hidden />;
}
