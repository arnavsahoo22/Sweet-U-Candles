import { cn } from "@/lib/cn";
import { STATUS_LABELS } from "@/lib/domain/order-status";
import type { OrderStatus } from "@/lib/domain/constants";

type Tone = "neutral" | "info" | "success" | "warning" | "danger" | "brand";

const tones: Record<Tone, string> = {
  neutral: "bg-panel text-ink-muted",
  info: "bg-info-soft text-info",
  success: "bg-success-soft text-success",
  warning: "bg-warning-soft text-warning",
  danger: "bg-danger-soft text-danger",
  brand: "bg-lilac-soft text-amethyst-dark",
};

const dots: Record<Tone, string> = {
  neutral: "bg-ink-subtle",
  info: "bg-info",
  success: "bg-success",
  warning: "bg-warning",
  danger: "bg-danger",
  brand: "bg-amethyst",
};

/** Small status label: colored dot + text, so meaning never depends on color alone. */
export function StatusTag({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-semibold whitespace-nowrap", tones[tone], className)}>
      <span className={cn("size-1.5 rounded-full", dots[tone])} aria-hidden />
      {children}
    </span>
  );
}

export function orderStatusTone(status: string): Tone {
  switch (status) {
    case "PLACED":
      return "brand";
    case "CONFIRMED":
      return "info";
    case "PREPARING":
      return "warning";
    case "READY":
    case "SHIPPED":
      return "success";
    case "COMPLETED":
      return "neutral";
    case "CANCELLED":
      return "danger";
    default:
      return "neutral";
  }
}

export function OrderStatusTag({ status }: { status: string }) {
  return <StatusTag tone={orderStatusTone(status)}>{STATUS_LABELS[status as OrderStatus] ?? status}</StatusTag>;
}

export function StockTag({ available, threshold }: { available: number; threshold: number }) {
  if (available <= 0) return <StatusTag tone="danger">Out of stock</StatusTag>;
  if (available <= threshold) return <StatusTag tone="warning">Low · {available} left</StatusTag>;
  return <StatusTag tone="success">In stock · {available}</StatusTag>;
}
