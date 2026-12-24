"use client";

import { AlertCircle, Minus, Plus, ShoppingBag } from "lucide-react";
import { formatCents } from "@/lib/domain/money";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { cn } from "@/lib/cn";

const MAX_NAME = 40;
export const MAX_QUANTITY = 10;

/** What this blend does to the shopper's budget: its cost, and what is left (negative when over). */
export interface BudgetEffect {
  costCents: number;
  remainingCents: number;
}

interface Props {
  name: string;
  onName: (name: string) => void;
  price: { totalCents: number; premiumCents: number };
  quantity: number;
  onQuantity: (quantity: number) => void;
  maxQuantity: number;
  budget: BudgetEffect | null;
  /** What is still needed before the blend can be bought; the first is shown. */
  problems: string[];
  editing: boolean;
  pending: boolean;
  onSubmit: () => void;
}

const STEP_BUTTON = "grid size-10 place-items-center rounded-full text-ink-muted hover:text-ink disabled:opacity-40";

/** Naming, pricing and buying the finished blend. */
export function OrderPanel({ name, onName, price, quantity, onQuantity, maxQuantity, budget, problems, editing, pending, onSubmit }: Props) {
  return (
    <div className="mt-3 shrink-0 border-t border-line pt-3">
      <Field label="Blend name" hint={name.length > MAX_NAME - 10 ? `${name.length} of ${MAX_NAME} characters` : undefined}>
        {(field) => <Input {...field} value={name} maxLength={MAX_NAME} onChange={(event) => onName(event.target.value)} placeholder="e.g. Sunday Morning" />}
      </Field>

      <div className="mt-3 flex items-center justify-between gap-4">
        <div>
          <p className="tabular font-display text-4xl leading-none text-ink" data-testid="lab-price">{formatCents(price.totalCents)}</p>
          <p className="mt-1.5 text-xs text-ink-muted">
            8 oz candle{price.premiumCents > 0 && <span className="tabular">, {formatCents(price.premiumCents)} of it premium oil</span>}
          </p>
        </div>
        <div className="flex items-center rounded-full border border-line-strong bg-surface/60" role="group" aria-label="Quantity">
          <button type="button" className={STEP_BUTTON} onClick={() => onQuantity(quantity - 1)} disabled={quantity <= 1} aria-label="Decrease quantity"><Minus className="size-4" aria-hidden /></button>
          <span className="tabular w-6 text-center text-sm font-semibold" aria-live="polite">{quantity}</span>
          <button type="button" className={STEP_BUTTON} onClick={() => onQuantity(quantity + 1)} disabled={quantity >= maxQuantity} aria-label="Increase quantity"><Plus className="size-4" aria-hidden /></button>
        </div>
      </div>
      {maxQuantity < MAX_QUANTITY && <p className="mt-2 text-xs text-warning">Current oil stock supports up to {maxQuantity} of this blend.</p>}
      {budget && (
        <p className={cn("tabular mt-3 text-sm", budget.remainingCents >= 0 ? "text-success" : "text-warning")}>
          {budget.remainingCents >= 0 ? `Fits your budget, with ${formatCents(budget.remainingCents)} left after about ${formatCents(budget.costCents)}.` : `Adds about ${formatCents(budget.costCents)}, which is ${formatCents(-budget.remainingCents)} over your budget.`}
        </p>
      )}
      {problems.length > 0 && (
        <p className="mt-2 flex gap-2 text-sm text-ink-muted" aria-live="polite">
          <AlertCircle className="mt-0.5 size-4 shrink-0 text-rose" aria-hidden />
          {problems[0]}
        </p>
      )}
      <Button size="lg" className="mt-3 w-full" onClick={onSubmit} loading={pending} disabled={problems.length > 0}>
        <ShoppingBag className="size-4" aria-hidden /> {editing ? "Update in cart" : "Add to cart"} · <span className="tabular">{formatCents(price.totalCents * quantity)}</span>
      </Button>
    </div>
  );
}
