"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, PencilLine, RotateCcw, XCircle } from "lucide-react";
import { cancelMyOrderAction, modifyMyOrderAction, reorderAction } from "@/lib/actions/account";
import { Button, ButtonLink } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Segmented } from "@/components/ui/sub-nav";
import { toast } from "@/components/ui/toast";
import { applyBps, formatCents } from "@/lib/domain/money";

interface OrderSummary {
  id: string;
  number: string;
  status: string;
  fulfillmentMethod: string;
  phone: string;
  notes: string;
  addressLine1: string;
  city: string;
  state: string;
  postalCode: string;
  totalCents: number;
  subtotalCents: number;
  discountCents: number;
}

interface FeeSettings {
  deliveryFeeCents: number;
  freeDeliveryThresholdCents: number;
  taxRateBps: number;
  deliveryEnabled: boolean;
}

export function OrderActions({ order, canCancel, canModify, settings }: { order: OrderSummary; canCancel: boolean; canModify: boolean; settings: FeeSettings }) {
  const router = useRouter();
  const [dialog, setDialog] = useState<"cancel" | "modify" | null>(null);
  const [pending, start] = useTransition();

  const reorder = () =>
    start(async () => {
      const result = await reorderAction(order.id);
      if (result.ok) {
        toast.success(result.message ?? "Added to cart.");
        router.push("/cart");
      } else toast.error(result.error);
    });

  const cancel = () =>
    start(async () => {
      const result = await cancelMyOrderAction(order.id);
      if (result.ok) {
        toast.success(result.message ?? "Order cancelled.");
        setDialog(null);
        router.refresh();
      } else toast.error(result.error);
    });

  return (
    <div className="flex flex-wrap gap-2">
      <ButtonLink href={`/api/orders/${order.number}/receipt`} variant="quiet" size="sm"><Download className="size-3.5" aria-hidden /> Receipt</ButtonLink>
      {canModify && <Button variant="secondary" size="sm" onClick={() => setDialog("modify")}><PencilLine className="size-3.5" aria-hidden /> Change details</Button>}
      {canCancel && <Button variant="secondary" size="sm" onClick={() => setDialog("cancel")}><XCircle className="size-3.5" aria-hidden /> Cancel order</Button>}
      <Button size="sm" onClick={reorder} loading={pending && dialog === null}><RotateCcw className="size-3.5" aria-hidden /> Order again</Button>

      <Dialog
        open={dialog === "cancel"}
        onClose={() => setDialog(null)}
        title={`Cancel ${order.number}?`}
        description="We haven't started making this order yet, so you can cancel it now."
        footer={
          <>
            <Button variant="quiet" size="sm" onClick={() => setDialog(null)}>Keep order</Button>
            <Button variant="danger" size="sm" onClick={cancel} loading={pending}>Cancel order</Button>
          </>
        }
      >
        <p className="text-sm text-ink-muted">
          A simulated refund of <strong className="tabular text-charcoal">{formatCents(order.totalCents)}</strong> will be recorded, and the candles and materials go back into stock. This can&apos;t be undone.
        </p>
      </Dialog>

      {dialog === "modify" && <ModifyDialog order={order} settings={settings} onClose={() => setDialog(null)} onSaved={() => { setDialog(null); router.refresh(); }} />}
    </div>
  );
}

function ModifyDialog({ order, settings, onClose, onSaved }: { order: OrderSummary; settings: FeeSettings; onClose: () => void; onSaved: () => void }) {
  const [method, setMethod] = useState<"PICKUP" | "DELIVERY">(order.fulfillmentMethod === "DELIVERY" ? "DELIVERY" : "PICKUP");
  const [form, setForm] = useState({ phone: order.phone, notes: order.notes, addressLine1: order.addressLine1, city: order.city, state: order.state, postalCode: order.postalCode });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // Same rule the server uses, so the preview always matches what gets saved.
  const taxable = order.subtotalCents - order.discountCents;
  const fee = method === "DELIVERY" && taxable < settings.freeDeliveryThresholdCents ? settings.deliveryFeeCents : 0;
  const newTotal = taxable + applyBps(taxable, settings.taxRateBps) + fee;
  const diff = newTotal - order.totalCents;

  const save = () =>
    start(async () => {
      const result = await modifyMyOrderAction(order.id, { fulfillmentMethod: method, ...form });
      if (result.ok) {
        toast.success(result.message ?? "Order updated.");
        onSaved();
      } else {
        setErrors(result.fieldErrors ?? {});
        toast.error(result.error);
      }
    });

  return (
    <Dialog
      open
      onClose={onClose}
      title="Change order details"
      description="You can switch between pickup and delivery until we start preparing your order."
      footer={
        <>
          <Button variant="quiet" size="sm" onClick={onClose}>Close</Button>
          <Button size="sm" onClick={save} loading={pending}>Save changes</Button>
        </>
      }
    >
      <div className="space-y-4">
        {settings.deliveryEnabled && (
          <Segmented label="Fulfillment" value={method} onChange={setMethod} options={[{ value: "PICKUP", label: "Pickup" }, { value: "DELIVERY", label: "Delivery" }]} />
        )}
        <Field label="Phone" error={errors.phone}>{(p) => <Input {...p} type="tel" value={form.phone} onChange={set("phone")} autoComplete="tel" />}</Field>
        {method === "DELIVERY" && (
          <div className="grid gap-4 sm:grid-cols-6">
            <Field label="Street address" error={errors.addressLine1} className="sm:col-span-6">{(p) => <Input {...p} value={form.addressLine1} onChange={set("addressLine1")} autoComplete="address-line1" />}</Field>
            <Field label="City" error={errors.city} className="sm:col-span-3">{(p) => <Input {...p} value={form.city} onChange={set("city")} autoComplete="address-level2" />}</Field>
            <Field label="State" error={errors.state} className="sm:col-span-1">{(p) => <Input {...p} value={form.state} onChange={set("state")} maxLength={2} autoComplete="address-level1" />}</Field>
            <Field label="ZIP" error={errors.postalCode} className="sm:col-span-2">{(p) => <Input {...p} value={form.postalCode} onChange={set("postalCode")} inputMode="numeric" autoComplete="postal-code" />}</Field>
          </div>
        )}
        <Field label="Notes" optional error={errors.notes}>{(p) => <Textarea {...p} value={form.notes} onChange={set("notes")} maxLength={300} />}</Field>
        <p className="tabular rounded-md bg-panel px-4 py-3 text-sm">
          New total <strong>{formatCents(newTotal)}</strong>
          <span className="text-ink-muted"> · {diff === 0 ? "no change" : diff > 0 ? `simulated extra charge of ${formatCents(diff)}` : `simulated refund of ${formatCents(-diff)}`}</span>
        </p>
      </div>
    </Dialog>
  );
}
