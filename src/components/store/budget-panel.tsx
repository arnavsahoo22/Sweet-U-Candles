"use client";

import { useState, useTransition } from "react";
import { Wallet, X } from "lucide-react";
import { setBudgetAction } from "@/lib/actions/cart";
import { formatCents } from "@/lib/domain/money";
import type { BudgetStatus } from "@/lib/domain/budget";
import { toast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

/** Budget mode: a customer-set spending target compared against the estimated cart total. */
export function BudgetPanel({ budget, estimateNote, compact = false }: { budget: BudgetStatus; estimateNote: string; compact?: boolean }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(budget.active ? (budget.budgetCents / 100).toString() : "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const save = (input: string | null) =>
    startTransition(async () => {
      const result = await setBudgetAction(input);
      if (result.ok) {
        setError(null);
        setEditing(false);
        toast.success(result.message ?? "Budget saved.");
      } else setError(result.error);
    });

  if (!budget.active && !editing) {
    return (
      <div className={cn("flex items-center justify-between gap-3 rounded-lg border border-dashed border-line-strong px-4 py-3", compact && "py-2.5")}>
        <p className="flex items-center gap-2.5 text-sm text-ink-muted">
          <Wallet className="size-4 text-mauve" aria-hidden />
          Shopping to a budget? Set one and we&apos;ll show what fits.
        </p>
        <Button size="sm" variant="tertiary" onClick={() => setEditing(true)}>Set budget</Button>
      </div>
    );
  }

  if (editing) {
    return (
      <form
        className="rounded-lg border border-line bg-surface px-4 py-3"
        onSubmit={(event) => {
          event.preventDefault();
          save(value);
        }}
      >
        <label htmlFor="budget-input" className="text-[0.8125rem] font-semibold text-charcoal">Your budget</label>
        <div className="mt-2 flex items-center gap-2">
          <div className="relative flex-1">
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-muted">$</span>
            <input id="budget-input" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="60" className="h-10 w-full rounded-md border border-line-strong bg-surface pl-7 pr-3 text-sm focus:border-amethyst focus:outline-none focus:ring-3 focus:ring-amethyst/15" aria-invalid={Boolean(error)} aria-describedby={error ? "budget-error" : undefined} />
          </div>
          <Button type="submit" size="sm" loading={pending}>Save</Button>
          <Button size="sm" variant="ghost" onClick={() => setEditing(false)}>Cancel</Button>
        </div>
        {error && <p id="budget-error" role="alert" className="mt-2 text-xs font-medium text-danger">{error}</p>}
        <p className="mt-2 text-xs text-ink-subtle">A shopping guide only; it never limits payment.</p>
      </form>
    );
  }

  const over = budget.overBy > 0;
  return (
    <div className={cn("rounded-lg border px-4 py-3", over ? "border-danger/30 bg-danger-soft" : "border-line bg-surface")} data-testid="budget-panel">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-2 text-[0.8125rem] font-semibold text-charcoal">
          <Wallet className="size-4 text-amethyst" aria-hidden /> Budget {formatCents(budget.budgetCents)}
        </p>
        <div className="flex items-center gap-1">
          <button className="rounded px-2 py-1 text-xs font-medium text-amethyst-dark hover:bg-lilac-soft" onClick={() => setEditing(true)}>Edit</button>
          <button className="rounded p-1 text-ink-subtle hover:bg-lilac-soft hover:text-charcoal" onClick={() => save(null)} aria-label="Turn off budget mode" disabled={pending}>
            <X className="size-3.5" />
          </button>
        </div>
      </div>
      <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-panel" role="progressbar" aria-label="Budget used" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(budget.usedFraction * 100)}>
        <div className={cn("h-full rounded-full transition-[width] duration-500 ease-[var(--ease-out-quart)]", over ? "bg-danger" : budget.usedFraction > 0.85 ? "bg-amber" : "bg-amethyst")} style={{ width: `${Math.max(2, budget.usedFraction * 100)}%` }} />
      </div>
      <dl className="tabular mt-2.5 grid grid-cols-2 gap-2 text-xs">
        <div>
          <dt className="text-ink-subtle">Estimated cart total</dt>
          <dd className="font-semibold text-charcoal">{formatCents(budget.spentCents)}</dd>
        </div>
        <div className="text-right">
          <dt className="text-ink-subtle">{over ? "Over budget by" : "Remaining"}</dt>
          <dd className={cn("font-semibold", over ? "text-danger" : "text-success")} data-testid="budget-remaining">{formatCents(over ? budget.overBy : budget.remainingCents)}</dd>
        </div>
      </dl>
      {over && <p role="alert" className="mt-2 text-xs font-medium text-danger">Your cart is over your budget. Remove an item or adjust your budget.</p>}
      <p className="mt-1.5 text-[0.6875rem] text-ink-subtle">{estimateNote}</p>
    </div>
  );
}
