"use client";

import { useState } from "react";
import { Check, Plus } from "lucide-react";
import type { LabIngredient } from "@/lib/server/catalog";
import { DIMENSION_LABELS, SCENT_DIMENSIONS, type ScentDimension } from "@/lib/domain/constants";
import { formatCents } from "@/lib/domain/money";
import { cn } from "@/lib/cn";

export function IngredientPicker({
  ingredients,
  selectedIds,
  full,
  maxIngredients,
  onAdd,
}: {
  ingredients: LabIngredient[];
  selectedIds: string[];
  full: boolean;
  maxIngredients: number;
  onAdd: (ingredient: LabIngredient) => void;
}) {
  const [family, setFamily] = useState<ScentDimension | "all">("all");
  const shown = family === "all" ? ingredients : ingredients.filter((i) => i.dominant === family);
  const counts = Object.fromEntries(SCENT_DIMENSIONS.map((d) => [d, ingredients.filter((i) => i.dominant === d).length]));

  return (
    <section aria-labelledby="ingredients-heading">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 id="ingredients-heading" className="font-display text-2xl text-plum">Ingredients</h2>
        {full && <p className="text-sm text-ink-muted">Your blend is full ({maxIngredients} ingredients). Remove one to swap.</p>}
      </div>
      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Filter by fragrance family">
        {(["all", ...SCENT_DIMENSIONS] as const).filter((d) => d === "all" || counts[d] > 0).map((d) => (
          <button
            key={d}
            type="button"
            onClick={() => setFamily(d)}
            aria-pressed={family === d}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors",
              family === d ? "border-amethyst bg-amethyst text-white" : "border-line-strong text-ink-muted hover:border-amethyst hover:text-plum",
            )}
          >
            {d === "all" ? "All" : DIMENSION_LABELS[d]}
          </button>
        ))}
      </div>
      <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {shown.map((ingredient) => {
          const selected = selectedIds.includes(ingredient.id);
          const out = !ingredient.inStock;
          const low = !out && ingredient.stockMaxPct < ingredient.maxPct;
          const disabled = selected || out || full;
          return (
            <li key={ingredient.id}>
              <button
                type="button"
                onClick={() => onAdd(ingredient)}
                disabled={disabled}
                aria-label={`${selected ? "In your blend: " : out ? "Out of stock: " : "Add "}${ingredient.name}`}
                className={cn(
                  "group flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-[border-color,background-color,box-shadow] duration-150",
                  selected ? "border-amethyst bg-lilac-soft" : "border-line bg-surface",
                  !disabled && "hover:border-amethyst hover:shadow-[0_10px_24px_-18px_rgba(63,38,57,0.5)]",
                  (out || (full && !selected)) && "opacity-55",
                )}
              >
                <span className="size-8 shrink-0 rounded-full border border-black/5" style={{ background: `radial-gradient(circle at 35% 30%, #fff8 0%, transparent 45%), ${ingredient.color}` }} aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{ingredient.name}</span>
                  <span className="block truncate text-xs text-ink-muted">
                    {out ? "Out of stock" : low ? `Low stock · up to ${ingredient.stockMaxPct}%` : ingredient.premiumCents > 0 ? `Premium +${formatCents(ingredient.premiumCents)}` : ingredient.descriptor}
                  </span>
                </span>
                <span className={cn("grid size-7 shrink-0 place-items-center rounded-full", selected ? "bg-amethyst text-white" : "text-ink-subtle group-enabled:group-hover:bg-amethyst group-enabled:group-hover:text-white")} aria-hidden>
                  {selected ? <Check className="size-4" /> : <Plus className="size-4" />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
