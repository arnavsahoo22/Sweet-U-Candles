"use client";

import { useEffect, useState } from "react";
import { Lock, LockOpen, X } from "lucide-react";
import { cn } from "@/lib/cn";
import type { BlendComponent } from "./use-blend";

interface Props {
  component: BlendComponent;
  /** A blend of one oil is always 100%, so there is nothing to adjust. */
  onlyOne: boolean;
  onChange: (value: number) => void;
  onToggleLock: () => void;
  onRemove: () => void;
}

const ICON_BUTTON = "grid size-9 place-items-center rounded-full transition-colors";

/** One oil in the blend: its share as a slider and an exact number, with lock and remove. */
export function BlendRow({ component: { item, ingredient }, onlyOne, onChange, onToggleLock, onRemove }: Props) {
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
    <li className="py-0.5 [animation:rise-in_400ms_var(--ease-out-expo)_both]">
      <div className="flex items-center gap-1">
        <label htmlFor={sliderId} className="min-w-0 flex-1 truncate font-display text-2xl leading-none text-ink">{ingredient.name}</label>
        <span className="relative">
          <input
            type="text"
            inputMode="numeric"
            value={draft}
            disabled={disabled}
            onChange={(event) => setDraft(event.target.value.replace(/[^\d]/g, "").slice(0, 3))}
            onBlur={commit}
            onKeyDown={(event) => event.key === "Enter" && commit()}
            aria-label={`${ingredient.name} percentage`}
            className="tabular h-9 w-16 rounded-md border border-transparent bg-transparent pr-6 text-right font-semibold hover:border-line-strong focus:border-rose focus:bg-surface focus:outline-none disabled:border-transparent disabled:text-ink-muted"
          />
          <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-sm text-ink-muted" aria-hidden>%</span>
        </span>
        <button
          type="button"
          onClick={onToggleLock}
          disabled={onlyOne}
          aria-pressed={item.locked}
          aria-label={`${item.locked ? "Unlock" : "Lock"} ${ingredient.name}`}
          title={item.locked ? "Locked: other sliders won't change this share" : "Lock this share"}
          className={cn(ICON_BUTTON, "disabled:opacity-30", item.locked ? "bg-rose text-white" : "text-ink-muted hover:bg-surface/70 hover:text-ink")}
        >
          {item.locked ? <Lock className="size-4" aria-hidden /> : <LockOpen className="size-4" aria-hidden />}
        </button>
        <button type="button" onClick={onRemove} aria-label={`Remove ${ingredient.name}`} className={cn(ICON_BUTTON, "text-ink-muted hover:bg-danger-soft hover:text-danger")}>
          <X className="size-4" aria-hidden />
        </button>
      </div>
      <input
        id={sliderId}
        type="range"
        min={0}
        max={100}
        step={1}
        value={item.pct}
        disabled={disabled}
        onChange={(event) => onChange(Number(event.target.value))}
        aria-valuetext={`${item.pct}%`}
        className="range -mt-1 block disabled:opacity-50"
        style={{ "--range-pct": `${item.pct}%`, "--range-color": `color-mix(in oklch, ${ingredient.color} 72%, #26161c)` } as React.CSSProperties}
      />
      {item.maxPct < 100 && !onlyOne && (
        <p className="-mt-1 text-xs text-ink-muted">
          {item.minPct} to {item.maxPct}%{ingredient.stockMaxPct < ingredient.maxPct ? " with current stock" : ", as it is a strong note"}
        </p>
      )}
    </li>
  );
}
