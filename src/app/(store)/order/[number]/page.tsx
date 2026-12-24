import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckCircle2, Download } from "lucide-react";
import { getOrderForViewer } from "@/lib/server/order-queries";
import { getCurrentUser } from "@/lib/server/auth";
import { getSettings } from "@/lib/server/settings";
import { OrderOverview } from "@/components/store/order-view";
import { ButtonLink } from "@/components/ui/button";
import { PrintButton } from "@/components/store/print-button";
import { formatCents } from "@/lib/domain/money";
import { localDemoEnabled } from "@/lib/demo/config";
import { getDemoStatus } from "@/lib/server/demo";
import { DemoOrderNotification } from "@/components/demo/order-notification";

export const metadata: Metadata = { title: "Your order", robots: { index: false } };

export default async function OrderPage({ params, searchParams }: { params: Promise<{ number: string }>; searchParams: Promise<{ t?: string; placed?: string }> }) {
  const { number } = await params;
  const { t, placed } = await searchParams;
  const [order, user, settings] = await Promise.all([getOrderForViewer(number, t), getCurrentUser(), getSettings()]);
  if (!order) notFound();
  const demo = placed && localDemoEnabled() && user?.id === order.userId ? await getDemoStatus() : null;
  const receiptHref = `/api/orders/${order.number}/receipt${t ? `?t=${encodeURIComponent(t)}` : ""}`;
  const trackHref = user && order.userId === user.id ? `/account/orders/${order.id}` : `/order/${order.number}?t=${order.accessToken}`;

  return (
    <div className="mx-auto max-w-[1180px] px-5 pb-24 pt-12 md:px-8">
      {demo?.active && demo.role === "customer" && <DemoOrderNotification order={order} fullScreen />}
      {placed ? (
        <header className="rise-in flex flex-col gap-5 border-b border-line pb-10 md:flex-row md:items-end md:justify-between">
          <div>
            <p className="flex items-center gap-2 text-sm font-semibold text-success"><CheckCircle2 className="size-5" aria-hidden /> Order placed</p>
            <h1 className="display-lg mt-3 text-ink">Thank you, {order.customerName.split(" ")[0]}.</h1>
            <p className="lede mt-3">
              Your order number is <strong className="font-semibold text-ink" data-testid="order-number">{order.number}</strong>. We recorded a simulated payment of {formatCents(order.totalCents)}. {order.fulfillmentMethod === "PICKUP" ? settings.pickupInstructions : "We'll let you know when it ships."}
            </p>
          </div>
          <div className="no-print flex flex-wrap gap-2">
            <ButtonLink href={trackHref}>Track order</ButtonLink>
            <ButtonLink href="/shop" variant="secondary">Continue shopping</ButtonLink>
          </div>
        </header>
      ) : (
        <header className="border-b border-line pb-8">
          <p className="text-sm text-ink-muted">Order</p>
          <h1 className="display-md mt-1 text-ink" data-testid="order-number">{order.number}</h1>
          <p className="mt-2 text-sm text-ink-muted">Placed {order.placedAt.toLocaleDateString("en-US", { dateStyle: "long" })}</p>
        </header>
      )}
      <div className="no-print mt-6 flex flex-wrap gap-2">
        <ButtonLink href={receiptHref} variant="quiet" size="sm"><Download className="size-3.5" aria-hidden /> Download receipt (PDF)</ButtonLink>
        <PrintButton />
      </div>
      <div className="mt-10">
        <OrderOverview order={order} freeDeliveryThresholdCents={settings.freeDeliveryThresholdCents} />
      </div>
      {!user && (
        <p className="no-print mt-10 text-sm text-ink-muted">Keep this page&apos;s link to track your order. Creating an account with {order.email} lets you manage future orders.</p>
      )}
    </div>
  );
}
