"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState, useTransition } from "react";
import { AlertTriangle, ArrowRight, Minus, Pencil, Plus, ShoppingBag, Tag, Trash2, X } from "lucide-react";
import { CandleStill } from "@/components/visualization";
import { Button, ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Segmented } from "@/components/ui/sub-nav";
import { BudgetPanel } from "./budget-panel";
import { OrderSummaryRows } from "./order-summary";
import { applyPromoAction, removeCartItemAction, removePromoAction, setCartFulfillmentAction, updateCartItemAction } from "@/lib/actions/cart";
import type { CartView, CartLineView } from "@/lib/server/cart";
import { toast } from "@/components/ui/toast";
import { formatCents } from "@/lib/domain/money";
import { cn } from "@/lib/cn";

export function CartClient({ cart, pickupEnabled, deliveryEnabled, demo = false }: { cart: CartView; pickupEnabled: boolean; deliveryEnabled: boolean; demo?: boolean }) {
  const [pending, startTransition] = useTransition();
  const [code, setCode] = useState(demo ? "SWEET15" : "");
  const [promoError, setPromoError] = useState<string | null>(null);
  const autoApplied = useRef(false);

  useEffect(() => {
    if (!demo || !cart.lines.length || cart.promoCode || autoApplied.current) return;
    autoApplied.current = true;
    startTransition(async () => {
      const result = await applyPromoAction("SWEET15");
      if (!result.ok) setPromoError(result.error);
    });
  }, [demo, cart.lines.length, cart.promoCode]);

  if (cart.lines.length === 0) {
    return (
      <EmptyState className="mt-10 rounded-lg border border-dashed border-line-strong" icon={<ShoppingBag />} title="Your cart is empty" action={<div className="flex flex-wrap justify-center gap-2"><ButtonLink href="/shop">Shop candles</ButtonLink><ButtonLink href="/scent-lab" variant="secondary">Create a blend</ButtonLink></div>}>
        Find a candle you love, or blend your own in the Scent Lab.
      </EmptyState>
    );
  }

  const run = (action: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok && result.error) toast.error(result.error);
    });

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_380px]">
      <section aria-label="Cart items">
        <ul className="divide-y divide-line border-y border-line">
          {cart.lines.map((line) => (
            <CartLine key={line.id} line={line} pending={pending} onQuantity={(q) => run(() => updateCartItemAction(line.id, q))} onRemove={() => run(() => removeCartItemAction(line.id))} />
          ))}
        </ul>
        <Link href="/shop" className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-rose-deep hover:underline">← Continue shopping</Link>
      </section>

      <aside aria-label="Order summary" className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)]">
          <h2 className="text-base font-semibold">Summary</h2>
          {pickupEnabled && deliveryEnabled && (
            <div className="mt-4">
              <p className="mb-2 text-xs font-medium text-ink-muted">Estimate fees for</p>
              <Segmented label="Fulfillment estimate" value={cart.fulfillment} options={[{ value: "PICKUP", label: "Pickup" }, { value: "DELIVERY", label: "Delivery" }]} onChange={(m) => run(() => setCartFulfillmentAction(m))} />
            </div>
          )}

          <div className="mt-5">
            {cart.promoCode ? (
              <div className={cn("flex items-center justify-between rounded-md px-3 py-2 text-sm", cart.totals.promotionError ? "bg-warning-soft text-warning" : "bg-success-soft text-success")}>
                <span className="flex items-center gap-2 font-semibold"><Tag className="size-3.5" aria-hidden /> {cart.promoCode}</span>
                <button onClick={() => run(removePromoAction)} className="rounded p-1 hover:bg-white/60" aria-label={`Remove code ${cart.promoCode}`}><X className="size-3.5" /></button>
              </div>
            ) : (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  startTransition(async () => {
                    const result = await applyPromoAction(code);
                    if (result.ok) {
                      setPromoError(null);
                      setCode("");
                      toast.success(result.message ?? "Code applied.");
                    } else setPromoError(result.error);
                  });
                }}
              >
                <label htmlFor="promo" className="sr-only">Promotion code</label>
                <input id="promo" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="Promotion code" className="h-10 min-w-0 flex-1 rounded-md border border-line-strong px-3 text-sm uppercase placeholder:normal-case focus:border-rose focus:outline-none focus:ring-3 focus:ring-rose/15" aria-invalid={Boolean(promoError)} aria-describedby={promoError ? "promo-error" : undefined} />
                <Button type="submit" variant="quiet" size="md" disabled={!code.trim() || pending}>Apply</Button>
              </form>
            )}
            {promoError && <p id="promo-error" role="alert" className="mt-2 text-xs font-medium text-danger">{promoError}</p>}
            {cart.totals.promotionError && <p role="alert" className="mt-2 text-xs font-medium text-warning">{cart.totals.promotionError}</p>}
          </div>

          <div className="mt-5 border-t border-line pt-5">
            <OrderSummaryRows totals={cart.totals} promotionCode={cart.totals.discountCents > 0 ? cart.promoCode : null} fulfillment={cart.fulfillment} freeDeliveryThresholdCents={cart.pricing.freeDeliveryThresholdCents} estimate />
          </div>

          {cart.hasIssues && (
            <p role="alert" className="mt-4 flex items-start gap-2 rounded-md bg-warning-soft px-3 py-2 text-xs font-medium text-warning">
              <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden /> Some items need attention before you can check out.
            </p>
          )}
          <ButtonLink href="/checkout" size="lg" className={cn("mt-5 w-full", cart.hasIssues && "pointer-events-none opacity-50")} aria-disabled={cart.hasIssues} tabIndex={cart.hasIssues ? -1 : undefined}>
            Proceed to checkout <ArrowRight className="size-4" aria-hidden />
          </ButtonLink>
        </div>
        <div className="mt-4">
          <BudgetPanel budget={cart.budget} estimateNote="Compared against the estimated total above." compact />
        </div>
      </aside>
    </div>
  );
}

function CartLine({ line, pending, onQuantity, onRemove }: { line: CartLineView; pending: boolean; onQuantity: (q: number) => void; onRemove: () => void }) {
  const max = line.kind === "CUSTOM" ? 10 : Math.max(line.quantity, line.maxQuantity);
  return (
    <li className="grid grid-cols-[88px_1fr] gap-5 py-6 sm:grid-cols-[112px_1fr_auto]" data-testid="cart-line">
      <div className="flex aspect-square items-end justify-center overflow-hidden rounded-[2px] bg-blush-soft p-2">
        {line.imagePath ? <Image src={line.imagePath} alt="" width={112} height={112} className="object-cover" unoptimized /> : <CandleStill sizes="112px" />}
      </div>
      <div className="min-w-0">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-lg leading-tight text-ink">
              {line.slug ? <Link href={`/shop/${line.slug}`} className="hover:text-rose">{line.name}</Link> : line.name}
            </h3>
            <p className="mt-0.5 text-xs text-ink-muted">{line.variantLabel}</p>
          </div>
          <p className="tabular text-sm font-semibold sm:hidden">{formatCents(line.lineTotalCents)}</p>
        </div>
        {line.recipe && (
          <div className="mt-3 max-w-md">
            <div className="flex h-1.5 overflow-hidden rounded-full" aria-hidden>
              {line.recipe.components.map((c) => <span key={c.ingredientId} style={{ width: `${c.pct}%`, background: c.color }} />)}
            </div>
            <p className="mt-2 text-xs text-ink-muted">{line.recipe.components.map((c) => `${c.name} ${c.pct}%`).join(" · ")}</p>
            <p className="mt-1 text-xs italic text-ink-subtle">{line.recipe.description}</p>
            <p className="tabular mt-1 text-xs text-ink-subtle">Base {formatCents(line.recipe.basePriceCents)} + fragrance premium {formatCents(line.recipe.premiumCents)}</p>
          </div>
        )}
        {line.issue && <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs font-medium text-danger"><AlertTriangle className="size-3.5" aria-hidden /> {line.issue}</p>}
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="flex h-9 items-center rounded-full border border-line-strong">
            <button className="grid size-9 place-items-center rounded-full text-ink-muted hover:text-ink disabled:opacity-40" onClick={() => onQuantity(line.quantity - 1)} disabled={pending || line.quantity <= 1} aria-label={`Decrease quantity of ${line.name}`}><Minus className="size-3.5" /></button>
            <span className="tabular w-8 text-center text-sm font-semibold" aria-label={`Quantity ${line.quantity}`}>{line.quantity}</span>
            <button className="grid size-9 place-items-center rounded-full text-ink-muted hover:text-ink disabled:opacity-40" onClick={() => onQuantity(line.quantity + 1)} disabled={pending || line.quantity >= max} aria-label={`Increase quantity of ${line.name}`}><Plus className="size-3.5" /></button>
          </div>
          {line.recipe && (
            <Link href={`/scent-lab?edit=${line.id}`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-rose-deep hover:underline"><Pencil className="size-3.5" aria-hidden /> Edit blend</Link>
          )}
          <button onClick={onRemove} disabled={pending} className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-danger"><Trash2 className="size-3.5" aria-hidden /> Remove</button>
          <span className="tabular text-xs text-ink-subtle">{formatCents(line.unitPriceCents)} each</span>
        </div>
      </div>
      <p className="tabular hidden text-[0.9375rem] font-semibold sm:block">{formatCents(line.lineTotalCents)}</p>
    </li>
  );
}
