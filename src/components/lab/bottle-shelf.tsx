"use client";

import { Check } from "lucide-react";
import type { LabIngredient } from "@/lib/server/catalog";
import { formatCents } from "@/lib/domain/money";
import { cn } from "@/lib/cn";

interface Props {
  ingredients: LabIngredient[];
  selectedIds: string[];
  /** The blend has no room for another oil. */
  full: boolean;
  /** True where the 3D shelf holds each button over its bottle. */
  pinned: boolean;
  /** Filled with each ingredient's element, for the scene to place. */
  labels: Map<string, HTMLElement>;
  onPick: (ingredient: LabIngredient) => void;
  onPoint: (key: string | null) => void;
}

function detail(ingredient: LabIngredient): string {
  if (!ingredient.inStock) return "Out of stock";
  if (ingredient.stockMaxPct < ingredient.maxPct) return `Low stock, up to ${ingredient.stockMaxPct}%`;
  if (ingredient.premiumCents > 0) return `${ingredient.descriptor}, +${formatCents(ingredient.premiumCents)}`;
  return ingredient.descriptor;
}

/**
 * The ingredients. With the 3D station on a wide window, each one is an invisible button over its
 * bottle with its name written beside it; otherwise the same buttons form a swatch list.
 */
export function BottleShelf({ ingredients, selectedIds, full, pinned, labels, onPick, onPoint }: Props) {
  return (
    <ul
      aria-label="Ingredients"
      className={cn(pinned ? "absolute inset-0" : "flex snap-x scroll-px-5 gap-2 overflow-x-auto px-5 pb-2 [scrollbar-width:none] shelf:flex-wrap shelf:px-0")}
    >
      {ingredients.map((ingredient) => {
        const selected = selectedIds.includes(ingredient.id);
        const unavailable = !ingredient.inStock;
        return (
          <li
            key={ingredient.id}
            ref={(element) => {
              if (element) labels.set(ingredient.key, element);
              return () => void labels.delete(ingredient.key);
            }}
            className={cn("group/bottle", pinned ? "absolute left-0 top-0 hover:z-10 focus-within:z-10" : "shrink-0 snap-start")}
          >
            <button
              type="button"
              onClick={() => onPick(ingredient)}
              onPointerEnter={() => onPoint(ingredient.key)}
              onPointerLeave={() => onPoint(null)}
              onFocus={() => onPoint(ingredient.key)}
              onBlur={() => onPoint(null)}
              disabled={selected || unavailable || full}
              aria-label={`${selected ? "In your blend: " : unavailable ? "Out of stock: " : "Pour "}${ingredient.name}. ${detail(ingredient)}`}
              className={cn(pinned ? "size-full rounded-xl" : "flex h-16 w-52 items-center gap-3 shelf:h-12 shelf:w-60 rounded-2xl bg-surface/80 px-3 text-left", !pinned && !selected && "disabled:opacity-60", !pinned && selected && "ring-1 ring-rose")}
            >
              {!pinned && <span className="size-8 shrink-0 rounded-full" style={{ background: `radial-gradient(circle at 35% 30%, #fff9 0%, transparent 45%), ${ingredient.color}` }} aria-hidden />}
              {pinned ? (
                <>
                  <span
                    className={cn(
                      "pointer-events-none absolute left-1/2 w-min -translate-x-1/2 text-center text-[clamp(0.75rem,0.93vw,0.875rem)] font-semibold leading-tight",
                      "group-data-[shelf=lower]/bottle:top-[calc(100%+0.25rem)] group-data-[shelf=upper]/bottle:bottom-[calc(100%+0.125rem)]",
                      selected ? "text-rose-deep" : unavailable || full ? "text-ink-muted" : "text-ink",
                    )}
                    data-part="name"
                    aria-hidden
                  >
                    {ingredient.name}
                  </span>
                  {/* Far enough out to clear the neighbours' names, even those on two lines. */}
                  <span
                    className={cn(
                      "pointer-events-none absolute w-max rounded-lg bg-ink px-2.5 py-1 text-xs leading-snug text-white opacity-0 transition-opacity duration-200 group-focus-within/bottle:opacity-100 group-hover/bottle:opacity-100",
                      "group-data-[opens=left]/bottle:right-0 group-data-[opens=right]/bottle:left-0 group-data-[shelf=lower]/bottle:top-[calc(100%+2.6rem)] group-data-[shelf=upper]/bottle:bottom-[calc(100%+2.5rem)]",
                    )}
                    data-part="detail"
                    aria-hidden
                  >
                    {detail(ingredient)}
                  </span>
                </>
              ) : (
                <span className="pointer-events-none min-w-0 flex-1" aria-hidden>
                  <span className={cn("block truncate text-[0.8125rem] font-semibold leading-tight", selected ? "text-rose-deep" : "text-ink")}>
                    {selected && <Check className="mr-0.5 inline size-3.5" />}
                    {ingredient.name}
                  </span>
                  <span className="line-clamp-2 block text-xs leading-snug text-ink-muted shelf:line-clamp-1">{detail(ingredient)}</span>
                </span>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
