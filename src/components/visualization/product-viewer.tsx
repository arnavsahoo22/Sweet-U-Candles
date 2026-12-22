"use client";

import Image from "next/image";
import { useRef } from "react";
import { Flame, Minus, Plus, RotateCcw, MoveHorizontal } from "lucide-react";
import { CandleIllustration } from "./candle-illustration";
import type { ProductViewerProps } from "./types";
import { cn } from "@/lib/cn";

/**
 * Product Details viewer (fallback renderer). Supports drag-to-turn (a 2.5D rotation of the
 * label around the jar), zoom, reset and lighting the candle. The future 3D renderer will
 * implement the same ProductViewerProps with the Blender model.
 */
export function ProductViewer({ productName, presetKey, vessel, imagePath, state, onStateChange }: ProductViewerProps) {
  const drag = useRef<{ x: number; rotation: number } | null>(null);
  const set = (patch: Partial<typeof state>) => onStateChange({ ...state, ...patch });
  const zoom = Math.min(2.5, Math.max(1, state.zoom));

  return (
    <div className="relative flex h-full flex-col">
      <div
        className={cn("relative flex flex-1 touch-pan-y items-center justify-center overflow-hidden", !imagePath && "cursor-grab active:cursor-grabbing")}
        onPointerDown={(event) => {
          if (imagePath) return;
          drag.current = { x: event.clientX, rotation: state.rotation };
          (event.currentTarget as HTMLElement).setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current) return;
          set({ rotation: drag.current.rotation + (event.clientX - drag.current.x) / 120 });
        }}
        onPointerUp={() => (drag.current = null)}
        onPointerCancel={() => (drag.current = null)}
        onWheel={(event) => {
          if (!event.ctrlKey) return;
          event.preventDefault();
          set({ zoom: Math.min(2.5, Math.max(1, zoom - event.deltaY / 400)) });
        }}
      >
        <div className="transition-transform duration-300 ease-[var(--ease-out-quart)]" style={{ transform: `scale(${zoom})` }}>
          {imagePath ? (
            <Image src={imagePath} alt={`${productName} candle`} width={640} height={800} className="h-auto max-h-[560px] w-auto object-contain" unoptimized />
          ) : (
            <CandleIllustration presetKey={presetKey} vessel={vessel} name={productName} lit={state.lit} rotation={state.rotation} className="h-auto w-[min(440px,80vw)]" title={`${productName} candle, ${vessel} size`} />
          )}
        </div>
      </div>
      <div className="flex items-center justify-between gap-3 px-2 pt-4" role="toolbar" aria-label="Candle viewer controls">
        <p className="flex items-center gap-1.5 text-xs text-ink-muted">
          {!imagePath && (
            <>
              <MoveHorizontal className="size-3.5" aria-hidden /> Drag to turn the jar
            </>
          )}
        </p>
        <div className="flex items-center gap-1">
          {!imagePath && (
            <>
              <ViewerButton label="Turn left" onClick={() => set({ rotation: state.rotation - 0.6 })}>
                <span aria-hidden className="text-sm">‹</span>
              </ViewerButton>
              <ViewerButton label="Turn right" onClick={() => set({ rotation: state.rotation + 0.6 })}>
                <span aria-hidden className="text-sm">›</span>
              </ViewerButton>
            </>
          )}
          <ViewerButton label="Zoom out" onClick={() => set({ zoom: Math.max(1, zoom - 0.25) })} disabled={zoom <= 1}>
            <Minus className="size-3.5" />
          </ViewerButton>
          <ViewerButton label="Zoom in" onClick={() => set({ zoom: Math.min(2.5, zoom + 0.25) })} disabled={zoom >= 2.5}>
            <Plus className="size-3.5" />
          </ViewerButton>
          {!imagePath && (
            <ViewerButton label={state.lit ? "Extinguish candle" : "Light candle"} pressed={state.lit} onClick={() => set({ lit: !state.lit })}>
              <Flame className="size-3.5" />
            </ViewerButton>
          )}
          <ViewerButton label="Reset view" onClick={() => onStateChange({ rotation: 0, zoom: 1, lit: true })}>
            <RotateCcw className="size-3.5" />
          </ViewerButton>
        </div>
      </div>
    </div>
  );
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
      className={cn(
        "grid size-9 place-items-center rounded-full border border-line bg-surface text-charcoal transition-colors hover:border-amethyst hover:text-amethyst disabled:opacity-40",
        pressed && "border-amber/60 bg-[#FBF3E6] text-amber-dark",
      )}
    >
      {children}
    </button>
  );
}
