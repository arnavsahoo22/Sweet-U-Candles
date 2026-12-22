"use client";

import { useEffect, useState } from "react";
import { Lock, LockOpen, X } from "lucide-react";
import type { BlendItem } from "@/lib/domain/balancing";
import type { LabIngredient } from "@/lib/server/catalog";
import { cn } from "@/lib/cn";

export function BlendRow({
  item,
  ingredient,
  onlyOne,
  highlight,
  onChange,
  onToggleLock,
  onRemove,
}: {
  item: BlendItem;
  ingredient: LabIngredient;
  onlyOne: boolean;
  highlight: boolean;
  onChange: (value: number) => void;
  onToggleLock: () => void;
  onRemove: () => void;
}) {
  // The number box keeps its own draft so typing "4" on the way to "45" isn't rebalanced mid-entry.
  const [draft, setDraft] = useState(String(item.pct));
  useEffect(() => setDraft(String(item.pct)), [item.pct]);
  const sliderId = `pct-${ingredient.id}`;
  const disabled = item.locked || onlyOne;
  const commit = () => {
    const value = Number(draft);
    if (Number.isFinite(value) && draft.trim() !== "") onChange(Math.round(value));
    else setDraft(String(item.pct));
  };

  return (
    <li className={cn("grid grid-cols-[1fr_auto] gap-x-4 gap-y-3 px-4 py-4 sm:grid-cols-[minmax(0,200px)_1fr_auto] sm:items-center sm:px-5", highlight && "[animation:rise-in_400ms_var(--ease-out-expo)_both]")}>
      <div className="flex min-w-0 items-center gap-3">
        <span className="size-9 shrink-0 rounded-full border border-black/5" style={{ background: `radial-gradient(circle at 35% 30%, #fff8 0%, transparent 45%), ${ingredient.color}` }} aria-hidden />
        <div className="min-w-0">
          <label htmlFor={sliderId} className="block truncate text-sm font-semibold">{ingredient.name}</label>
          <p className="truncate text-xs text-ink-muted">
            {ingredient.descriptor}
          </p>
        </div>
      </div>

      <div className="col-span-2 flex items-center gap-3 sm:col-span-1">
        <input
          id={sliderId}
          type="range"
          min={0}
          max={100}
          step={1}
          value={item.pct}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-valuetext={`${item.pct}%`}
          className="range flex-1 disabled:opacity-50"
          style={{ "--range-pct": `${item.pct}%`, "--range-color": `color-mix(in oklch, ${ingredient.color} 72%, #3f2639)` } as React.CSSProperties}
        />
        <div className="relative">
          <input
            type="text"
            inputMode="numeric"
            value={draft}
            disabled={disabled}
            onChange={(e) => setDraft(e.target.value.replace(/[^\d]/g, "").slice(0, 3))}
            onBlur={commit}
            onKeyDown={(e) => e.key === "Enter" && commit()}
            aria-label={`${ingredient.name} percentage`}
            className="tabular h-9 w-16 rounded-md border border-line-strong bg-surface pl-2.5 pr-6 text-right text-sm font-semibold focus:border-amethyst focus:outline-none focus:ring-3 focus:ring-amethyst/15 disabled:bg-panel disabled:text-ink-muted"
          />
          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-ink-subtle">%</span>
        </div>
      </div>

      <div className="row-start-1 col-start-2 flex items-center gap-1 sm:row-auto sm:col-auto">
        <button
          type="button"
          onClick={onToggleLock}
          disabled={onlyOne}
          aria-pressed={item.locked}
          aria-label={`${item.locked ? "Unlock" : "Lock"} ${ingredient.name}`}
          title={item.locked ? "Locked: other sliders won't change this share" : "Lock this share"}
          className={cn(
            "grid size-9 place-items-center rounded-full transition-colors disabled:opacity-30",
            item.locked ? "bg-amethyst text-white" : "text-ink-muted hover:bg-lilac-soft hover:text-plum",
          )}
        >
          {item.locked ? <Lock className="size-4" aria-hidden /> : <LockOpen className="size-4" aria-hidden />}
        </button>
        <button type="button" onClick={onRemove} aria-label={`Remove ${ingredient.name}`} className="grid size-9 place-items-center rounded-full text-ink-muted transition-colors hover:bg-danger-soft hover:text-danger">
          <X className="size-4" aria-hidden />
        </button>
      </div>
      {item.maxPct < 100 && (
        <p className="col-span-2 -mt-1 text-xs text-ink-subtle sm:col-span-3 sm:pl-12">
          Up to {item.maxPct}% of a blend{ingredient.stockMaxPct < ingredient.maxPct ? " with current stock" : " (a strong note)"} · at least {item.minPct}%
        </p>
      )}
    </li>
  );
}
