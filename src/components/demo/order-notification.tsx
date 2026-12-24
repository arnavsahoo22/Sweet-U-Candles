"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { formatCents } from "@/lib/domain/money";
import type { DemoOrderNotice } from "@/lib/demo/order-notice";

export function DemoOrderNotification({ order, received = false, onOpen, fullScreen = false }: {
  order: DemoOrderNotice;
  received?: boolean;
  onOpen?: () => void;
  fullScreen?: boolean;
}) {
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    if (!fullScreen || received) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setVisible(false);
      return;
    }
    const timer = window.setTimeout(() => setVisible(false), 700);
    return () => window.clearTimeout(timer);
  }, [fullScreen, received]);

  const title = received ? "Order Received" : "Order Confirmed";
  if (fullScreen) {
    return (
      <aside
        data-testid="demo-order-notification"
        aria-hidden={!visible}
        className={cn(
          "no-print fixed inset-0 z-[var(--z-toast)] grid place-items-center bg-shell px-6 text-center transition-opacity duration-300 ease-out motion-reduce:transition-none",
          visible ? "opacity-100" : "pointer-events-none opacity-0",
        )}
      >
        <div className="max-w-xl motion-safe:[animation:order-confirm-enter_600ms_cubic-bezier(0.22,1,0.36,1)_both]" role="status" aria-atomic="true">
          <span className="mx-auto grid size-20 place-items-center rounded-full bg-success-soft text-success motion-safe:[animation:order-confirm-check_550ms_cubic-bezier(0.2,1.4,0.4,1)_both] sm:size-24">
            <Check className="size-10 sm:size-12" strokeWidth={1.75} aria-hidden />
          </span>
          <p className="mt-8 font-display text-6xl leading-none text-ink sm:text-7xl">{title}</p>
          <p className="mt-4 text-lg text-ink-muted">{received ? order.customerName : `${order.customerName}, your order is in good hands.`}</p>
          <p className="mt-3 text-sm text-ink-subtle">Order {order.number} <span aria-hidden>·</span> {formatCents(order.totalCents)}</p>
        </div>
        {received && <Link href={`/admin/orders/${order.id}`} onClick={onOpen} aria-label={`Open order ${order.number}`} className="absolute inset-0 focus-visible:outline-2 focus-visible:outline-offset-[-8px] focus-visible:outline-rose" />}
      </aside>
    );
  }

  return (
    <aside
      data-testid="demo-order-notification"
      className={cn(
        "no-print fixed right-4 bottom-4 z-[var(--z-toast)] h-36 w-[calc(100%-2rem)] max-w-[22rem] rounded-2xl border border-line-strong bg-surface p-4 text-ink shadow-[var(--shadow-lift)] sm:right-6 sm:bottom-6",
        received ? "motion-safe:[animation:toast-in_280ms_var(--ease-out-expo)_both]" : "motion-safe:[animation:order-confirm-enter_600ms_cubic-bezier(0.22,1,0.36,1)_both]",
      )}
    >
      <div className="flex items-center gap-3" role="status" aria-atomic="true">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-blush-soft text-rose-deep"><Check className="size-4" aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="font-display text-2xl leading-none">{title}</p>
          <p className="mt-1 truncate text-sm text-ink-muted">{order.customerName}</p>
        </div>
        <ArrowUpRight className="size-4 shrink-0 text-rose-deep" aria-hidden />
      </div>
      <dl className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5 text-sm tabular">
        <div><dt className="text-xs text-ink-muted">Order number</dt><dd className="font-semibold">{order.number}</dd></div>
        <div className="text-right"><dt className="text-xs text-ink-muted">Purchase total</dt><dd className="font-semibold">{formatCents(order.totalCents)}</dd></div>
      </dl>
      {received && <Link href={`/admin/orders/${order.id}`} onClick={onOpen} aria-label={`Open order ${order.number}`} className="absolute inset-0 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose" />}
    </aside>
  );
}
