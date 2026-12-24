"use client";

import Image from "next/image";
import { useMemo, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Flame, Minus, MoveHorizontal, Plus, RotateCcw } from "lucide-react";
import { getPreset } from "@/lib/catalog/candle-presets";
import { cn } from "@/lib/cn";
import { CandleStill } from "./candle-still";
import { StagePoster } from "./stage/stage";
import { useStageScene } from "./stage/stage-store";
import type { ProductViewerState, StageScene } from "./types";

const INITIAL_VIEW: ProductViewerState = { rotation: 0, zoom: 1, lit: true };
const ZOOM = { min: 1, max: 1.5, step: 0.125 };
const TURN_STEP = 0.6;
const DRAG_PIXELS_PER_RADIAN = 120;

/** Turning, zooming and lighting the candle that stands behind the product page. */
export function ProductViewer({ productName, presetKey }: { productName: string; presetKey: string }) {
  const [view, setView] = useState(INITIAL_VIEW);
  const drag = useRef<{ x: number; rotation: number } | null>(null);
  useStageScene(useMemo((): StageScene => ({ kind: "product", productName, waxTint: getPreset(presetKey).wax, view }), [presetKey, productName, view]));
  const update = (patch: Partial<ProductViewerState>) => setView((current) => ({ ...current, ...patch }));
  const zoomBy = (amount: number) => update({ zoom: Math.min(ZOOM.max, Math.max(ZOOM.min, view.zoom + amount)) });

  return (
    <div className="relative flex h-full flex-col">
      <div
        role="img"
        aria-label={`${productName} candle`}
        className="relative flex-1 cursor-grab touch-pan-y active:cursor-grabbing"
        onPointerDown={(event) => {
          drag.current = { x: event.clientX, rotation: view.rotation };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (drag.current) update({ rotation: drag.current.rotation + (event.clientX - drag.current.x) / DRAG_PIXELS_PER_RADIAN });
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
      >
        <StagePoster className="absolute inset-0">
          <CandleStill pose="lit" className="mx-auto h-full w-auto object-contain" />
        </StagePoster>
      </div>
      <div className="flex items-center justify-center gap-1" role="toolbar" aria-label="Candle viewer controls">
        <p className="mr-3 flex items-center gap-1.5 text-sm text-ink-muted max-sm:sr-only">
          <MoveHorizontal className="size-4" aria-hidden /> Drag to turn
        </p>
        <ViewerButton label="Turn left" onClick={() => update({ rotation: view.rotation - TURN_STEP })}>
          <ChevronLeft className="size-4" />
        </ViewerButton>
        <ViewerButton label="Turn right" onClick={() => update({ rotation: view.rotation + TURN_STEP })}>
          <ChevronRight className="size-4" />
        </ViewerButton>
        <ViewerButton label="Zoom out" onClick={() => zoomBy(-ZOOM.step)} disabled={view.zoom <= ZOOM.min}>
          <Minus className="size-4" />
        </ViewerButton>
        <ViewerButton label="Zoom in" onClick={() => zoomBy(ZOOM.step)} disabled={view.zoom >= ZOOM.max}>
          <Plus className="size-4" />
        </ViewerButton>
        <ViewerButton label={view.lit ? "Extinguish candle" : "Light candle"} pressed={view.lit} onClick={() => update({ lit: !view.lit })}>
          <Flame className="size-4" />
        </ViewerButton>
        <ViewerButton label="Reset view" onClick={() => setView(INITIAL_VIEW)}>
          <RotateCcw className="size-4" />
        </ViewerButton>
      </div>
    </div>
  );
}

/** A product with its own photograph shows that instead of the live candle. */
export function ProductPhoto({ productName, imagePath }: { productName: string; imagePath: string }) {
  return <Image src={imagePath} alt={`${productName} candle`} width={640} height={800} className="mx-auto h-full w-auto object-contain" unoptimized />;
}

function ViewerButton({ label, children, onClick, disabled, pressed }: { label: string; children: React.ReactNode; onClick: () => void; disabled?: boolean; pressed?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={cn("grid size-11 place-items-center rounded-full text-ink transition-colors hover:bg-surface disabled:opacity-40", pressed && "bg-surface text-oak-deep")}
    >
      {children}
    </button>
  );
}
