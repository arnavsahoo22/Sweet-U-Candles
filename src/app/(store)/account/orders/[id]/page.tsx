import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { getCustomerOrder } from "@/lib/server/order-queries";
import { getSettings } from "@/lib/server/settings";
import { customerCanCancel, customerCanModify } from "@/lib/domain/order-status";
import { OrderOverview } from "@/components/store/order-view";
import { OrderActions } from "@/components/account/order-actions";

export const metadata: Metadata = { title: "Order details" };

export default async function AccountOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/account/orders/${id}`);
  const [order, settings] = await Promise.all([getCustomerOrder(user.id, id), getSettings()]);
  if (!order) notFound();
  return (
    <div>
      <Link href="/account/orders" className="inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-plum">
        <ChevronLeft className="size-4" aria-hidden /> All orders
      </Link>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-3xl text-plum" data-testid="order-number">{order.number}</h2>
          <p className="mt-1 text-sm text-ink-muted">Placed {order.placedAt.toLocaleString("en-US", { dateStyle: "long", timeStyle: "short" })}</p>
        </div>
        <OrderActions
          order={{
            id: order.id,
            number: order.number,
            status: order.status,
            fulfillmentMethod: order.fulfillmentMethod,
            phone: order.phone ?? "",
            notes: order.notes ?? "",
            addressLine1: order.addressLine1 ?? "",
            city: order.city ?? "",
            state: order.state ?? "",
            postalCode: order.postalCode ?? "",
            totalCents: order.totalCents,
            subtotalCents: order.subtotalCents,
            discountCents: order.discountCents,
          }}
          canCancel={customerCanCancel(order.status)}
          canModify={customerCanModify(order.status)}
          settings={{ deliveryFeeCents: settings.deliveryFeeCents, freeDeliveryThresholdCents: settings.freeDeliveryThresholdCents, taxRateBps: settings.taxRateBps, deliveryEnabled: settings.deliveryEnabled }}
        />
      </div>
      <div className="mt-10">
        <OrderOverview order={order} freeDeliveryThresholdCents={settings.freeDeliveryThresholdCents} />
      </div>
      {order.events.length > 0 && (
        <section aria-labelledby="history-heading" className="mt-12 max-w-2xl">
          <h2 id="history-heading" className="font-display text-xl text-plum">History</h2>
          <ol className="mt-4 space-y-3 text-sm">
            {[...order.events].reverse().map((event) => (
              <li key={event.id} className="flex gap-4">
                <time className="w-36 shrink-0 tabular text-ink-subtle" dateTime={event.createdAt.toISOString()}>
                  {event.createdAt.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}
                </time>
                <span className="text-ink-muted">{event.note ?? `Status changed to ${event.toStatus.toLowerCase()}`}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}
