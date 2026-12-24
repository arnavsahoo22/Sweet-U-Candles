"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { Lock, MapPin, Store } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormError, Input, Textarea } from "@/components/ui/field";
import { OrderSummaryRows } from "./order-summary";
import { placeOrderAction } from "@/lib/actions/checkout";
import { applyPromoAction } from "@/lib/actions/cart";
import { computeOrderTotals } from "@/lib/domain/pricing";
import { checkoutSchema, fieldErrors } from "@/lib/domain/validation";
import { budgetStatus } from "@/lib/domain/budget";
import type { CartView } from "@/lib/server/cart";
import type { FulfillmentMethod } from "@/lib/domain/constants";
import { formatCents } from "@/lib/domain/money";
import { cn } from "@/lib/cn";

interface Prefill {
  customerName: string;
  email: string;
  phone: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
}

export function CheckoutClient({ cart, settings, prefill, demo = false }: { cart: CartView; settings: { pickupEnabled: boolean; deliveryEnabled: boolean; pickupInstructions: string; addressLine: string }; prefill: Prefill; demo?: boolean }) {
  const router = useRouter();
  // One key per checkout page load: resubmitting can never create a second order.
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [form, setForm] = useState({ ...prefill, notes: "" });
  const [method, setMethod] = useState<FulfillmentMethod>(settings.pickupEnabled ? (cart.fulfillment === "DELIVERY" && settings.deliveryEnabled ? "DELIVERY" : "PICKUP") : "DELIVERY");
  const [paymentConfirmed, setPaymentConfirmed] = useState(demo);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [submitted, setSubmitted] = useState(false);
  const appliedDemoPromo = useRef(false);

  useEffect(() => {
    if (!demo || cart.promoCode || appliedDemoPromo.current) return;
    appliedDemoPromo.current = true;
    startTransition(async () => {
      const result = await applyPromoAction("SWEET15");
      if (result.ok) router.refresh();
      else setFormError(result.error);
    });
  }, [demo, cart.promoCode, router]);

  const totals = useMemo(
    () => computeOrderTotals({ lines: cart.lines.map((l) => ({ productId: l.productId, unitPriceCents: l.unitPriceCents, quantity: l.quantity })), promotion: cart.promotion, fulfillment: method, settings: cart.pricing, now: new Date() }),
    [cart, method],
  );
  const budget = budgetStatus(cart.budgetCents, totals.totalCents);
  const update = (key: keyof typeof form) => (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: event.target.value }));

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (pending || submitted) return;
    const payload = { idempotencyKey, ...form, fulfillmentMethod: method, paymentConfirmed };
    const check = checkoutSchema.safeParse(payload);
    if (!check.success) {
      setErrors(fieldErrors(check.error));
      setFormError("Please check the highlighted fields.");
      return;
    }
    setErrors({});
    setFormError(null);
    startTransition(async () => {
      const result = await placeOrderAction(payload);
      if (result.ok) {
        setSubmitted(true);
        router.push(`/order/${result.data.number}?t=${result.data.accessToken}&placed=1`);
      } else {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error);
      }
    });
  };

  return (
    <form onSubmit={submit} noValidate className="mt-10 grid gap-10 lg:grid-cols-[1fr_400px]">
      <div className="flex flex-col gap-10">
        <FormError message={formError} />
        <section aria-labelledby="contact-heading">
          <h2 id="contact-heading" className="font-display text-xl text-ink">Contact</h2>
          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <Field label="Full name" error={errors.customerName} className="sm:col-span-2">{(p) => <Input {...p} autoComplete="name" value={form.customerName} onChange={update("customerName")} />}</Field>
            <Field label="Email" error={errors.email} hint="We'll send order updates here (simulated).">{(p) => <Input {...p} type="email" autoComplete="email" value={form.email} onChange={update("email")} />}</Field>
            <Field label="Phone" error={errors.phone}>{(p) => <Input {...p} type="tel" autoComplete="tel" placeholder="(555) 123-4567" value={form.phone} onChange={update("phone")} />}</Field>
          </div>
        </section>

        <section aria-labelledby="fulfillment-heading">
          <h2 id="fulfillment-heading" className="font-display text-xl text-ink">Pickup or delivery</h2>
          <div className="mt-5 grid gap-3 sm:grid-cols-2" role="radiogroup" aria-label="Fulfillment method">
            {settings.pickupEnabled && (
              <MethodOption checked={method === "PICKUP"} onSelect={() => setMethod("PICKUP")} icon={<Store className="size-5" />} title="Pickup" detail="Free · we'll confirm when it's ready" />
            )}
            {settings.deliveryEnabled && (
              <MethodOption checked={method === "DELIVERY"} onSelect={() => setMethod("DELIVERY")} icon={<MapPin className="size-5" />} title="Local delivery" detail={`${formatCents(cart.pricing.deliveryFeeCents)}, free over ${formatCents(cart.pricing.freeDeliveryThresholdCents)}`} />
            )}
          </div>
          {errors.fulfillmentMethod && <p role="alert" className="mt-2 text-xs font-medium text-danger">{errors.fulfillmentMethod}</p>}
          {method === "PICKUP" ? (
            <p className="mt-4 rounded-md bg-blush-soft px-4 py-3 text-sm text-ink-muted">{settings.pickupInstructions} <span className="block text-xs text-ink-subtle">{settings.addressLine}</span></p>
          ) : (
            <div className="mt-5 grid gap-5 sm:grid-cols-6">
              <Field label="Street address" error={errors.addressLine1} className="sm:col-span-6">{(p) => <Input {...p} autoComplete="street-address" value={form.addressLine1} onChange={update("addressLine1")} />}</Field>
              <Field label="City" error={errors.city} className="sm:col-span-3">{(p) => <Input {...p} autoComplete="address-level2" value={form.city} onChange={update("city")} />}</Field>
              <Field label="State" error={errors.state} className="sm:col-span-1">{(p) => <Input {...p} autoComplete="address-level1" maxLength={2} placeholder="GA" value={form.state} onChange={(e) => setForm((f) => ({ ...f, state: e.target.value.toUpperCase() }))} />}</Field>
              <Field label="ZIP" error={errors.postalCode} className="sm:col-span-2">{(p) => <Input {...p} autoComplete="postal-code" inputMode="numeric" value={form.postalCode} onChange={update("postalCode")} />}</Field>
            </div>
          )}
          <Field label="Order notes" optional error={errors.notes} className="mt-5">{(p) => <Textarea {...p} maxLength={300} value={form.notes} onChange={update("notes")} placeholder="Gift message, pickup time preference…" />}</Field>
        </section>

        <section aria-labelledby="payment-heading">
          <h2 id="payment-heading" className="font-display text-xl text-ink">Payment</h2>
          <div className="mt-5 rounded-lg border border-line bg-surface p-5">
            <p className="flex items-center gap-2 text-sm font-semibold"><Lock className="size-4 text-rose" aria-hidden /> Simulated payment</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">This demonstration store does not collect card details or charge anything. Placing the order records a simulated payment of <strong className="tabular text-ink">{formatCents(totals.totalCents)}</strong>.</p>
            {demo && (
              <div className="mt-4 grid gap-3 sm:grid-cols-2" aria-label="Simulated card">
                <Field label="Cardholder" className="sm:col-span-2">{(p) => <Input {...p} value={prefill.customerName} readOnly />}</Field>
                <Field label="Simulated card number" className="sm:col-span-2">{(p) => <Input {...p} value="•••• •••• •••• 4242" readOnly />}</Field>
                <Field label="Expiration">{(p) => <Input {...p} value="12/30" readOnly />}</Field>
                <Field label="Security code">{(p) => <Input {...p} value="•••" readOnly />}</Field>
              </div>
            )}
            <Checkbox className="mt-4" label="I understand this payment is simulated" checked={paymentConfirmed} onChange={(e) => setPaymentConfirmed(e.target.checked)} aria-invalid={Boolean(errors.paymentConfirmed)} />
            {errors.paymentConfirmed && <p role="alert" className="mt-2 text-xs font-medium text-danger">{errors.paymentConfirmed}</p>}
          </div>
        </section>
      </div>

      <aside aria-label="Order summary" className="lg:sticky lg:top-24 lg:self-start">
        <div className="rounded-xl border border-line bg-surface p-6 shadow-[var(--shadow-soft)]">
          <h2 className="text-base font-semibold">Order summary</h2>
          <ul className="mt-4 divide-y divide-line text-sm">
            {cart.lines.map((line) => (
              <li key={line.id} className="flex justify-between gap-4 py-3">
                <div className="min-w-0">
                  <p className="font-medium">{line.name} <span className="text-ink-subtle">× {line.quantity}</span></p>
                  <p className="truncate text-xs text-ink-muted">{line.recipe ? line.recipe.components.map((c) => `${c.name} ${c.pct}%`).join(" · ") : line.variantLabel}</p>
                </div>
                <p className="tabular shrink-0">{formatCents(line.lineTotalCents)}</p>
              </li>
            ))}
          </ul>
          <div className="mt-3 border-t border-line pt-4">
            <OrderSummaryRows totals={totals} promotionCode={totals.discountCents > 0 ? cart.promoCode : null} fulfillment={method} freeDeliveryThresholdCents={cart.pricing.freeDeliveryThresholdCents} />
          </div>
          {totals.promotionError && <p role="alert" className="mt-3 text-xs font-medium text-warning">{totals.promotionError}</p>}
          {budget.active && (
            <p className={cn("tabular mt-4 rounded-md px-3 py-2 text-xs font-medium", budget.overBy > 0 ? "bg-danger-soft text-danger" : "bg-success-soft text-success")}>
              {budget.overBy > 0 ? `${formatCents(budget.overBy)} over your ${formatCents(budget.budgetCents)} budget` : `${formatCents(budget.remainingCents)} under your ${formatCents(budget.budgetCents)} budget`}
            </p>
          )}
          <Button type="submit" size="lg" className="mt-5 w-full" loading={pending || submitted} data-testid="place-order">
            {pending || submitted ? "Placing order…" : `Place order · ${formatCents(totals.totalCents)}`}
          </Button>
          <p className="mt-3 text-center text-xs text-ink-subtle">Prices and stock are confirmed again when you place the order.</p>
        </div>
      </aside>
    </form>
  );
}

function MethodOption({ checked, onSelect, icon, title, detail }: { checked: boolean; onSelect: () => void; icon: React.ReactNode; title: string; detail: string }) {
  return (
    <button type="button" role="radio" aria-checked={checked} onClick={onSelect} className={cn("flex items-start gap-3 rounded-lg border p-4 text-left transition-colors", checked ? "border-rose bg-blush-soft" : "border-line-strong bg-surface hover:border-petal")}>
      <span className={cn("mt-0.5", checked ? "text-rose" : "text-ink-subtle")} aria-hidden>{icon}</span>
      <span>
        <span className="block text-sm font-semibold">{title}</span>
        <span className="mt-0.5 block text-xs text-ink-muted">{detail}</span>
      </span>
    </button>
  );
}
