"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { SlidersHorizontal, Truck } from "lucide-react";
import { adjustInventoryAction } from "@/lib/actions/admin/products";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";
import { Segmented } from "@/components/ui/sub-nav";
import { toast } from "@/components/ui/toast";

export function AdjustStockButton({ target, id, name, unit, onHand, reserved = 0 }: { target: "VARIANT" | "MATERIAL"; id: string; name: string; unit: string; onHand: number; reserved?: number }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [type, setType] = useState<"RESTOCK" | "ADJUSTMENT">("RESTOCK");
  const [quantity, setQuantity] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const value = Number(quantity);
  const preview = Number.isFinite(value) && quantity.trim() !== "" ? onHand + value : null;
  const unitLabel = unit === "each" ? (target === "VARIANT" ? "candles" : "units") : unit;

  const submit = () =>
    start(async () => {
      const result = await adjustInventoryAction({ target, id, type, quantity: value, note });
      if (result.ok) {
        toast.success(result.message ?? "Inventory updated.");
        setOpen(false);
        setQuantity("");
        setNote("");
        setError(null);
        router.refresh();
      } else setError(result.error);
    });

  return (
    <>
      <Button size="sm" variant="ghost" onClick={() => setOpen(true)} aria-label={`Adjust stock for ${name}`}>
        <SlidersHorizontal className="size-4" aria-hidden /> Adjust
      </Button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title={name}
        description={`On hand: ${onHand.toLocaleString("en-US")} ${unitLabel}${reserved ? ` · ${reserved} reserved for open orders` : ""}`}
        footer={<><Button size="sm" variant="quiet" onClick={() => setOpen(false)}>Cancel</Button><Button size="sm" onClick={submit} loading={pending} disabled={!quantity.trim()}>{type === "RESTOCK" ? <><Truck className="size-4" aria-hidden /> Record restock</> : "Save adjustment"}</Button></>}
      >
        <div className="space-y-4">
          <Segmented label="Type" value={type} onChange={setType} options={[{ value: "RESTOCK", label: "Restock (received)" }, { value: "ADJUSTMENT", label: "Correct count" }]} />
          <Field label={type === "RESTOCK" ? `Quantity received (${unitLabel})` : `Change (${unitLabel}), use − to reduce`} error={error}>
            {(p) => <Input {...p} inputMode="decimal" value={quantity} onChange={(e) => setQuantity(e.target.value.replace(/[^\d.-]/g, ""))} autoFocus />}
          </Field>
          <Field label="Note" optional>{(p) => <Input {...p} value={note} maxLength={200} placeholder={type === "RESTOCK" ? "Supplier invoice or batch number" : "Reason, e.g. damaged in storage"} onChange={(e) => setNote(e.target.value)} />}</Field>
          {preview !== null && <p className="tabular text-sm text-ink-muted">New on-hand count: <strong className={preview < Math.max(0, reserved) ? "text-danger" : "text-charcoal"}>{Math.round(preview * 100) / 100} {unitLabel}</strong></p>}
        </div>
      </Dialog>
    </>
  );
}
