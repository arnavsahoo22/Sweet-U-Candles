import { Check, X } from "lucide-react";
import { CandleIllustration } from "@/components/visualization";
import { OrderStatusTag } from "@/components/ui/status";
import { OrderSummaryRows } from "./order-summary";
import { parseRecipe, type OrderWithDetails } from "@/lib/server/order-queries";
import { STATUS_LABELS, timelineSteps } from "@/lib/domain/order-status";
import type { FulfillmentMethod, OrderStatus } from "@/lib/domain/constants";
import { formatCents } from "@/lib/domain/money";
import { cn } from "@/lib/cn";

const dateTime = (d: Date) => d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Tracking timeline driven by the order's real status events. */
export function OrderTimeline({ order }: { order: OrderWithDetails }) {
  const steps = timelineSteps(order.fulfillmentMethod as FulfillmentMethod);
  const reached = new Map<string, Date>();
  for (const event of order.events) if (!reached.has(event.toStatus)) reached.set(event.toStatus, event.createdAt);
  const cancelled = order.status === "CANCELLED";
  const currentIndex = steps.indexOf(order.status as OrderStatus);
  return (
    <ol className="relative grid gap-0 sm:grid-cols-5" aria-label="Order progress">
      {steps.map((step, i) => {
        const at = reached.get(step);
        const done = Boolean(at) && !cancelled ? true : Boolean(at);
        const isCurrent = !cancelled && i === currentIndex;
        return (
          <li key={step} className="relative flex gap-3 pb-5 sm:flex-col sm:gap-2 sm:pb-0 sm:pr-3" aria-current={isCurrent ? "step" : undefined}>
            {i < steps.length - 1 && <span className={cn("absolute left-[11px] top-6 h-[calc(100%-1.5rem)] w-px sm:left-6 sm:top-[11px] sm:h-px sm:w-[calc(100%-1.5rem)]", done && reached.has(steps[i + 1]) ? "bg-amethyst" : "bg-line-strong")} aria-hidden />}
            <span className={cn("relative z-10 grid size-6 shrink-0 place-items-center rounded-full border", done ? "border-amethyst bg-amethyst text-white" : "border-line-strong bg-surface text-ink-subtle", isCurrent && "ring-4 ring-lilac")}>
              {done ? <Check className="size-3.5" aria-hidden /> : <span className="size-1.5 rounded-full bg-line-strong" />}
            </span>
            <div>
              <p className={cn("text-sm font-semibold", done ? "text-charcoal" : "text-ink-subtle")}>{STATUS_LABELS[step]}</p>
              <p className="text-xs text-ink-muted">{at ? dateTime(at) : "Pending"}</p>
            </div>
          </li>
        );
      })}
      {cancelled && (
        <li className="mt-2 flex items-center gap-2 rounded-md bg-danger-soft px-3 py-2 text-sm font-medium text-danger sm:col-span-5">
          <X className="size-4" aria-hidden /> Cancelled {order.cancelledAt ? dateTime(order.cancelledAt) : ""}{order.cancelReason ? ` · ${order.cancelReason}` : ""}
        </li>
      )}
    </ol>
  );
}

export function OrderItemsList({ order }: { order: OrderWithDetails }) {
  return (
    <ul className="divide-y divide-line">
      {order.items.map((item) => {
        const recipe = parseRecipe(item.recipeSnapshot);
        return (
          <li key={item.id} className="grid grid-cols-[64px_1fr_auto] gap-4 py-4">
            <div className="flex aspect-square items-end justify-center rounded-[2px] bg-lilac-soft p-1.5">
              <CandleIllustration presetKey={item.imagePreset} lit={false} className="h-auto w-full" title="" />
            </div>
            <div className="min-w-0">
              <p className="font-medium">{item.name} <span className="text-ink-subtle">× {item.quantity}</span></p>
              <p className="text-xs text-ink-muted">{item.variantLabel}</p>
              {recipe && (
                <div className="mt-2 max-w-sm">
                  <div className="flex h-1.5 overflow-hidden rounded-full" aria-hidden>
                    {recipe.components.map((c) => <span key={c.ingredientId} style={{ width: `${c.pct}%`, background: c.color }} />)}
                  </div>
                  <p className="mt-1.5 text-xs text-ink-muted">{recipe.components.map((c) => `${c.name} ${c.pct}%`).join(" · ")}</p>
                </div>
              )}
            </div>
            <p className="tabular text-sm font-semibold">{formatCents(item.lineTotalCents)}</p>
          </li>
        );
      })}
    </ul>
  );
}

export function OrderOverview({ order, freeDeliveryThresholdCents }: { order: OrderWithDetails; freeDeliveryThresholdCents?: number }) {
  return (
    <div className="grid gap-10 lg:grid-cols-[1fr_340px]">
      <div className="space-y-10">
        <section aria-labelledby="track-heading">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 id="track-heading" className="font-display text-xl text-plum">Tracking</h2>
            <OrderStatusTag status={order.status} />
          </div>
          <div className="mt-5"><OrderTimeline order={order} /></div>
        </section>
        <section aria-labelledby="items-heading">
          <h2 id="items-heading" className="font-display text-xl text-plum">Items</h2>
          <div className="mt-2"><OrderItemsList order={order} /></div>
        </section>
      </div>
      <aside className="space-y-6">
        <div className="rounded-xl border border-line bg-surface p-5">
          <OrderSummaryRows totals={order} promotionCode={order.promotionCode} fulfillment={order.fulfillmentMethod} freeDeliveryThresholdCents={freeDeliveryThresholdCents} />
          {order.refundedCents > 0 && <p className="tabular mt-3 text-xs font-medium text-success">Simulated refund issued: {formatCents(order.refundedCents)}</p>}
          <p className="mt-3 text-xs text-ink-subtle">Payment {order.paymentStatus === "PAID" ? "received" : order.paymentStatus.replace("_", " ").toLowerCase()} (simulated · {order.paymentReference})</p>
        </div>
        <div className="rounded-xl border border-line bg-surface p-5 text-sm">
          <h3 className="font-semibold">{order.fulfillmentMethod === "DELIVERY" ? "Delivery" : "Pickup"}</h3>
          <p className="mt-2 text-ink-muted">{order.customerName}<br />{order.email}<br />{order.phone}</p>
          {order.fulfillmentMethod === "DELIVERY" && <p className="mt-2 text-ink-muted">{order.addressLine1}<br />{order.city}, {order.state} {order.postalCode}</p>}
          {order.notes && <p className="mt-2 text-xs italic text-ink-subtle">Note: {order.notes}</p>}
        </div>
      </aside>
    </div>
  );
}
