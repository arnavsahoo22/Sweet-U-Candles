"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, FileText, Package, Undo2, XCircle } from "lucide-react";
import { adminCancelOrderAction, refundOrderAction, updateOrderStatusAction } from "@/lib/actions/admin/orders";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { formatCents, parseDollarsToCents } from "@/lib/domain/money";

const NEXT_LABELS: Record<string, string> = {
  CONFIRMED: "Confirm order",
  PREPARING: "Start preparing",
  READY: "Mark ready for pickup",
  SHIPPED: "Mark out for delivery",
  COMPLETED: "Mark completed",
};

export function OrderAdminActions({ order, next, canCancel, refundableCents }: { order: { id: string; number: string; totalCents: number }; next: string[]; canCancel: boolean; refundableCents: number }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"cancel" | "refund" | null>(null);
  const [reason, setReason] = useState("");
  const [amount, setAmount] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const done = (result: { ok: boolean; error?: string; message?: string }) => {
    if (result.ok) {
      toast.success(result.message ?? "Updated.");
      setDialog(null);
      setReason("");
      setAmount("");
      setError(null);
      router.refresh();
    } else {
      setError(result.error ?? "Something went wrong.");
      toast.error(result.error ?? "Something went wrong.");
    }
  };

  const advance = (status: string) => start(async () => done(await updateOrderStatusAction({ orderId: order.id, status: status as "CONFIRMED" })));
  const cancel = () => start(async () => done(await adminCancelOrderAction(order.id, reason)));
  const refund = () => {
    const cents = parseDollarsToCents(amount);
    if (cents === null || cents <= 0) return setError("Enter an amount such as 5.00.");
    start(async () => done(await refundOrderAction({ orderId: order.id, amountCents: cents, reason })));
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <ButtonLink href={`/api/admin/orders/${order.id}/invoice`} variant="ghost" size="sm"><FileText className="size-4" aria-hidden /> Invoice</ButtonLink>
      <ButtonLink href={`/api/admin/orders/${order.id}/packing-slip`} variant="ghost" size="sm"><Package className="size-4" aria-hidden /> Packing slip</ButtonLink>
      {refundableCents > 0 && <Button size="sm" variant="secondary" onClick={() => { setError(null); setDialog("refund"); }}><Undo2 className="size-4" aria-hidden /> Refund</Button>}
      {canCancel && <Button size="sm" variant="secondary" onClick={() => { setError(null); setDialog("cancel"); }}><XCircle className="size-4" aria-hidden /> Cancel order</Button>}
      {next.filter((s) => s !== "CANCELLED").map((s) => (
        <Button key={s} size="sm" onClick={() => advance(s)} loading={pending && dialog === null}>{NEXT_LABELS[s] ?? s} <ArrowRight className="size-4" aria-hidden /></Button>
      ))}

      <Dialog open={dialog === "cancel"} onClose={() => setDialog(null)} title={`Cancel ${order.number}?`} description="Reserved candles are released, custom-blend materials go back into stock if production hasn't started, and the full payment is refunded (simulated)."
        footer={<><Button size="sm" variant="quiet" onClick={() => setDialog(null)}>Keep order</Button><Button size="sm" variant="danger" onClick={cancel} loading={pending}>Cancel order</Button></>}>
        <Field label="Reason (shown to the customer)" error={error}>{(p) => <Textarea {...p} rows={2} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Customer asked to cancel by phone" />}</Field>
      </Dialog>

      <Dialog open={dialog === "refund"} onClose={() => setDialog(null)} title={`Refund on ${order.number}`} description={`Up to ${formatCents(refundableCents)} can be refunded. This is simulated: no real payment is reversed.`}
        footer={<><Button size="sm" variant="quiet" onClick={() => setDialog(null)}>Close</Button><Button size="sm" onClick={refund} loading={pending}>Record refund</Button></>}>
        <div className="space-y-4">
          <Field label="Amount ($)" error={error}>{(p) => <Input {...p} inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder={(refundableCents / 100).toFixed(2)} />}</Field>
          <Field label="Reason">{(p) => <Input {...p} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Jar arrived chipped" />}</Field>
        </div>
      </Dialog>
    </div>
  );
}
