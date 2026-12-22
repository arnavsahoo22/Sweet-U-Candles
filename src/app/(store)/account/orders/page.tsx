import type { Metadata } from "next";
import Link from "next/link";
import { Package } from "lucide-react";
import { requireUser } from "@/lib/server/auth";
import { getCustomerOrders } from "@/lib/server/order-queries";
import { formatCents } from "@/lib/domain/money";
import { OrderStatusTag } from "@/components/ui/status";
import { EmptyState } from "@/components/ui/empty-state";
import { ButtonLink } from "@/components/ui/button";
import { CandleIllustration } from "@/components/visualization";

export const metadata: Metadata = { title: "My orders" };

export default async function OrdersPage() {
  const user = await requireUser("/account/orders");
  const orders = await getCustomerOrders(user.id);
  if (orders.length === 0) {
    return (
      <EmptyState icon={<Package />} title="No orders yet" action={<ButtonLink href="/shop">Browse candles</ButtonLink>}>
        When you place an order it will appear here with live status updates.
      </EmptyState>
    );
  }
  return (
    <ul className="divide-y divide-line border-y border-line">
      {orders.map((order) => {
        const count = order.items.reduce((n, i) => n + i.quantity, 0);
        return (
          <li key={order.id}>
            <Link href={`/account/orders/${order.id}`} className="group flex items-center gap-4 py-5 transition-colors hover:bg-lilac-soft/50 sm:px-2">
              <div className="flex -space-x-4" aria-hidden>
                {order.items.slice(0, 3).map((item) => (
                  <span key={item.id} className="grid size-14 place-items-end justify-center rounded-full border-2 border-ivory bg-lilac-soft p-1.5">
                    <CandleIllustration presetKey={item.imagePreset} lit={false} className="h-auto w-full" title="" />
                  </span>
                ))}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold tabular group-hover:text-amethyst">{order.number}</p>
                <p className="mt-0.5 truncate text-sm text-ink-muted">
                  {order.placedAt.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })} · {count} {count === 1 ? "item" : "items"} · {order.items.map((i) => i.name).join(", ")}
                </p>
              </div>
              <OrderStatusTag status={order.status} />
              <span className="hidden w-20 text-right tabular text-sm font-semibold sm:block">{formatCents(order.totalCents)}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
