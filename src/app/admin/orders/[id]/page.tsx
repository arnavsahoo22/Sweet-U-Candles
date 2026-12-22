import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { prisma } from "@/lib/server/db";
import { getSettings } from "@/lib/server/settings";
import { adminCanCancel, nextStatuses, STATUS_LABELS } from "@/lib/domain/order-status";
import type { FulfillmentMethod, OrderStatus } from "@/lib/domain/constants";
import { formatCents, formatPercent } from "@/lib/domain/money";
import { OrderOverview } from "@/components/store/order-view";
import { OrderAdminActions } from "@/components/admin/orders/order-admin-actions";
import { PageHeader, Panel } from "@/components/admin/ui";
import { formatDateTime } from "@/components/admin/format";

export const metadata: Metadata = { title: "Order" };

export default async function AdminOrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [order, settings] = await Promise.all([
    prisma.order.findUnique({ where: { id }, include: { items: { orderBy: { id: "asc" } }, events: { orderBy: { createdAt: "asc" } }, user: { select: { id: true, name: true, email: true } } } }),
    getSettings(),
  ]);
  if (!order) notFound();
  const next = nextStatuses(order.status as OrderStatus, order.fulfillmentMethod as FulfillmentMethod);
  const refundable = order.status === "CANCELLED" ? 0 : order.totalCents - order.refundedCents;
  const netSales = Math.max(0, order.subtotalCents - order.discountCents - order.refundedCents);
  const profit = netSales - order.costOfGoodsCents;

  return (
    <div>
      <Link href="/admin/orders" className="mb-3 inline-flex items-center gap-1 text-sm font-medium text-ink-muted hover:text-plum"><ChevronLeft className="size-4" aria-hidden /> Orders</Link>
      <PageHeader
        title={order.number}
        description={`Placed ${formatDateTime(order.placedAt)} · ${order.user ? "Account customer" : "Guest checkout"} · ${order.fulfillmentMethod === "PICKUP" ? "Pickup" : "Delivery"}`}
        actions={<OrderAdminActions order={{ id: order.id, number: order.number, totalCents: order.totalCents }} next={next} canCancel={adminCanCancel(order.status)} refundableCents={refundable} />}
      />
      <OrderOverview order={order} freeDeliveryThresholdCents={settings.freeDeliveryThresholdCents} />

      <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Panel title="Profitability" description="Cost snapshot recorded when the order was placed">
          <dl className="tabular space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-ink-muted">Net sales</dt><dd>{formatCents(netSales)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-muted">Cost of goods</dt><dd>{formatCents(order.costOfGoodsCents)}</dd></div>
            <div className="flex justify-between border-t border-line pt-2 font-semibold"><dt>Gross profit</dt><dd>{formatCents(profit)}{netSales > 0 && <span className="ml-1.5 font-normal text-ink-muted">({formatPercent(profit / netSales)})</span>}</dd></div>
          </dl>
        </Panel>
        <Panel title="Customer">
          <p className="text-sm font-semibold">{order.customerName}</p>
          <p className="text-sm text-ink-muted">{order.email}<br />{order.phone}</p>
          {order.user ? <Link href={`/admin/customers/${order.user.id}`} className="mt-3 inline-block text-sm font-semibold text-amethyst hover:underline">View customer profile</Link> : <p className="mt-3 text-xs text-ink-subtle">Guest checkout (no account).</p>}
        </Panel>
        <Panel title="History" bodyClassName="p-0">
          <ol className="divide-y divide-line text-sm">
            {[...order.events].reverse().map((e) => (
              <li key={e.id} className="px-5 py-3">
                <p>{e.note ?? (e.fromStatus ? `${STATUS_LABELS[e.fromStatus as OrderStatus] ?? e.fromStatus} → ${STATUS_LABELS[e.toStatus as OrderStatus] ?? e.toStatus}` : `Order ${STATUS_LABELS[e.toStatus as OrderStatus]?.toLowerCase() ?? e.toStatus}`)}</p>
                <p className="mt-0.5 text-xs text-ink-subtle">{formatDateTime(e.createdAt)} · {e.actor === "ADMIN" ? "Staff" : e.actor === "CUSTOMER" ? "Customer" : "System"}</p>
              </li>
            ))}
          </ol>
        </Panel>
      </div>
    </div>
  );
}
