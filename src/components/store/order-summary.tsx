import { formatCents } from "@/lib/domain/money";
import type { OrderTotals } from "@/lib/domain/pricing";

/** The price breakdown used by cart, checkout, confirmation and order details. */
export function OrderSummaryRows({ totals, promotionCode, fulfillment, freeDeliveryThresholdCents, estimate = false }: { totals: Pick<OrderTotals, "subtotalCents" | "discountCents" | "deliveryFeeCents" | "taxCents" | "totalCents">; promotionCode?: string | null; fulfillment: string; freeDeliveryThresholdCents?: number; estimate?: boolean }) {
  return (
    <dl className="tabular space-y-2.5 text-sm">
      <div className="flex justify-between"><dt className="text-ink-muted">Subtotal</dt><dd>{formatCents(totals.subtotalCents)}</dd></div>
      {totals.discountCents > 0 && (
        <div className="flex justify-between text-success"><dt>Discount{promotionCode ? ` (${promotionCode})` : ""}</dt><dd>−{formatCents(totals.discountCents)}</dd></div>
      )}
      <div className="flex justify-between">
        <dt className="text-ink-muted">{fulfillment === "DELIVERY" ? "Delivery" : "Pickup"}</dt>
        <dd>{totals.deliveryFeeCents > 0 ? formatCents(totals.deliveryFeeCents) : "Free"}</dd>
      </div>
      {fulfillment === "DELIVERY" && totals.deliveryFeeCents > 0 && freeDeliveryThresholdCents ? (
        <p className="text-xs text-ink-subtle">Free delivery on orders of {formatCents(freeDeliveryThresholdCents)} or more after discounts.</p>
      ) : null}
      <div className="flex justify-between"><dt className="text-ink-muted">{estimate ? "Estimated tax" : "Tax"}</dt><dd>{formatCents(totals.taxCents)}</dd></div>
      <div className="flex justify-between border-t border-line pt-3 text-base font-semibold"><dt>{estimate ? "Estimated total" : "Total"}</dt><dd data-testid="order-total">{formatCents(totals.totalCents)}</dd></div>
    </dl>
  );
}
