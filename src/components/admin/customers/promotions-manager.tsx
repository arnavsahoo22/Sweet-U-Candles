"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Pause, Pencil, Play, Plus, Trash2 } from "lucide-react";
import { deletePromotionAction, savePromotionAction, setPromotionActiveAction, type PromotionInput } from "@/lib/actions/admin/promotions";
import { describeDiscount, PROMOTION_STATE_LABELS, type PromotionState } from "@/lib/domain/promotions";
import { formatCents } from "@/lib/domain/money";
import { Table, td, th } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Checkbox, Field, FormError, Input, Select } from "@/components/ui/field";
import { Segmented } from "@/components/ui/sub-nav";
import { StatusTag } from "@/components/ui/status";
import { toast } from "@/components/ui/toast";

export interface PromotionRow {
  id: string;
  code: string;
  description: string;
  type: "PERCENT" | "FIXED";
  percentBps: number | null;
  amountCents: number | null;
  minSubtotalCents: number;
  productId: string | null;
  productName: string | null;
  startsAt: string | null; // ISO
  expiresAt: string | null;
  usageLimit: number | null;
  active: boolean;
  usedCount: number;
  everUsed: boolean;
  discountGivenCents: number;
  campaignCount: number;
  state: PromotionState;
}

const STATE_TONE: Record<PromotionState, "success" | "info" | "neutral" | "warning"> = { ACTIVE: "success", SCHEDULED: "info", EXPIRED: "neutral", USED_UP: "warning", PAUSED: "neutral" };

function toDateInput(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
const shortDate = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

function blankForm(): PromotionInput {
  return { id: null, code: "", description: "", type: "PERCENT", percent: "10", amount: "", minSubtotal: "", productId: "", startsAt: "", expiresAt: "", usageLimit: "", active: true };
}
function formFrom(row: PromotionRow): PromotionInput {
  return {
    id: row.id,
    code: row.code,
    description: row.description,
    type: row.type,
    percent: row.percentBps !== null ? String(row.percentBps / 100) : "",
    amount: row.amountCents !== null ? (row.amountCents / 100).toFixed(2) : "",
    minSubtotal: row.minSubtotalCents ? (row.minSubtotalCents / 100).toFixed(2) : "",
    productId: row.productId ?? "",
    startsAt: toDateInput(row.startsAt),
    expiresAt: toDateInput(row.expiresAt),
    usageLimit: row.usageLimit !== null ? String(row.usageLimit) : "",
    active: row.active,
  };
}

export function PromotionsManager({ rows, products }: { rows: PromotionRow[]; products: { id: string; name: string }[] }) {
  const router = useRouter();
  const [form, setForm] = useState<PromotionInput | null>(null);
  const [editing, setEditing] = useState<PromotionRow | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<PromotionRow | null>(null);
  const [pending, start] = useTransition();

  const open = (row: PromotionRow | null) => {
    setEditing(row);
    setForm(row ? formFrom(row) : blankForm());
    setErrors({});
    setError(null);
  };
  const set = <K extends keyof PromotionInput>(key: K, value: PromotionInput[K]) => setForm((f) => (f ? { ...f, [key]: value } : f));

  const save = () =>
    form &&
    start(async () => {
      const res = await savePromotionAction(form);
      if (res.ok) {
        toast.success(res.message ?? "Promotion saved.");
        setForm(null);
        router.refresh();
      } else {
        setError(res.error);
        setErrors(res.fieldErrors ?? {});
      }
    });

  const toggle = (row: PromotionRow) =>
    start(async () => {
      const res = await setPromotionActiveAction(row.id, !row.active);
      if (res.ok) {
        toast.success(res.message ?? "Saved.");
        router.refresh();
      } else toast.error(res.error);
    });

  const remove = () =>
    deleting &&
    start(async () => {
      const res = await deletePromotionAction(deleting.id);
      setDeleting(null);
      if (res.ok) {
        toast.success(res.message ?? "Deleted.");
        router.refresh();
      } else toast.error(res.error);
    });

  const preview = form
    ? describeDiscount({
        type: form.type,
        percentBps: form.type === "PERCENT" && Number(form.percent) > 0 ? Math.round(Number(form.percent) * 100) : 0,
        amountCents: form.type === "FIXED" && Number(form.amount) > 0 ? Math.round(Number(form.amount) * 100) : 0,
        minSubtotalCents: Number(form.minSubtotal) > 0 ? Math.round(Number(form.minSubtotal) * 100) : 0,
        productName: products.find((p) => p.id === form.productId)?.name ?? null,
      })
    : "";

  return (
    <>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">{rows.length} {rows.length === 1 ? "code" : "codes"}. Customers enter these at checkout; the server checks every rule again when the order is placed.</p>
        <Button size="sm" onClick={() => open(null)} data-testid="promo-new"><Plus className="size-4" aria-hidden /> New promotion</Button>
      </div>

      <div className="overflow-hidden rounded-xl border border-line bg-surface">
        <Table caption="Promotions">
          <thead className="border-b border-line bg-canvas">
            <tr><th className={th}>Code</th><th className={th}>Discount</th><th className={th}>Runs</th><th className={th}>Uses</th><th className={`${th} text-right`}>Discount given</th><th className={th}>Status</th><th className={`${th} text-right`}><span className="sr-only">Actions</span></th></tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-line last:border-0" data-testid="promo-row">
                <td className={td}>
                  <span className="font-mono text-[0.8125rem] font-semibold text-plum">{row.code}</span>
                  <span className="block max-w-56 text-xs text-ink-subtle">{row.description}</span>
                </td>
                <td className={`${td} text-ink-muted`}>{describeDiscount(row)}</td>
                <td className={`${td} whitespace-nowrap text-xs text-ink-muted`}>
                  {row.startsAt || row.expiresAt ? <>{row.startsAt ? shortDate(row.startsAt) : "Now"} – {row.expiresAt ? shortDate(row.expiresAt) : "no end"}</> : "Always"}
                </td>
                <td className={td}>
                  <span className="tabular text-sm">{row.usedCount}{row.usageLimit !== null && <span className="text-ink-subtle"> / {row.usageLimit}</span>}</span>
                  {row.usageLimit !== null && (
                    <span className="mt-1 block h-1.5 w-20 rounded-full bg-panel"><span className="block h-full rounded-full bg-amethyst" style={{ width: `${Math.min(100, (row.usedCount / row.usageLimit) * 100)}%` }} /></span>
                  )}
                </td>
                <td className={`${td} tabular text-right`}>{formatCents(row.discountGivenCents)}</td>
                <td className={td}><StatusTag tone={STATE_TONE[row.state]}>{PROMOTION_STATE_LABELS[row.state]}</StatusTag></td>
                <td className={`${td} text-right`}>
                  <span className="inline-flex gap-1">
                    <Button size="sm" variant="ghost" onClick={() => open(row)} aria-label={`Edit ${row.code}`}><Pencil className="size-4" aria-hidden /></Button>
                    <Button size="sm" variant="ghost" onClick={() => toggle(row)} disabled={pending} aria-label={row.active ? `Pause ${row.code}` : `Resume ${row.code}`} title={row.active ? "Pause" : "Resume"}>
                      {row.active ? <Pause className="size-4" aria-hidden /> : <Play className="size-4" aria-hidden />}
                    </Button>
                    {row.everUsed ? (
                      <span className="inline-block w-11" aria-hidden />
                    ) : (
                      <Button size="sm" variant="ghost" onClick={() => setDeleting(row)} aria-label={`Delete ${row.code}`} title="Delete"><Trash2 className="size-4" aria-hidden /></Button>
                    )}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      <Dialog
        open={form !== null}
        onClose={() => setForm(null)}
        title={editing ? `Edit ${editing.code}` : "New promotion"}
        description={preview ? `Customers get ${preview}.` : undefined}
        className="max-w-xl"
        footer={<><Button size="sm" variant="quiet" onClick={() => setForm(null)}>Cancel</Button><Button size="sm" onClick={save} loading={pending} data-testid="promo-save">{editing ? "Save changes" : "Create promotion"}</Button></>}
      >
        {form && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Code" error={errors.code} hint={editing?.everUsed ? "Already used at checkout, so it cannot be renamed." : "Letters, numbers and dashes."}>
              {(p) => <Input {...p} value={form.code} disabled={editing?.everUsed} maxLength={24} className="font-mono uppercase" onChange={(e) => set("code", e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ""))} data-testid="promo-code" />}
            </Field>
            <Field label="Short description" error={errors.description}>{(p) => <Input {...p} value={form.description} maxLength={120} placeholder="Shown to customers at checkout" onChange={(e) => set("description", e.target.value)} />}</Field>
            <div className="sm:col-span-2">
              <span className="mb-1.5 block text-[0.8125rem] font-semibold text-charcoal">Discount type</span>
              <Segmented label="Discount type" value={form.type} onChange={(v) => set("type", v)} options={[{ value: "PERCENT", label: "Percent off" }, { value: "FIXED", label: "Amount off" }]} />
            </div>
            {form.type === "PERCENT" ? (
              <Field label="Percent off" error={errors.percent} hint="Between 1 and 90.">{(p) => <Input {...p} inputMode="decimal" value={form.percent} onChange={(e) => set("percent", e.target.value.replace(/[^\d.]/g, ""))} data-testid="promo-percent" />}</Field>
            ) : (
              <Field label="Amount off ($)" error={errors.amountCents} hint="Never more than the eligible items cost.">{(p) => <Input {...p} inputMode="decimal" value={form.amount} onChange={(e) => set("amount", e.target.value.replace(/[^\d.]/g, ""))} />}</Field>
            )}
            <Field label="Minimum order ($)" optional error={errors.minSubtotalCents} hint="Item subtotal before tax and delivery.">{(p) => <Input {...p} inputMode="decimal" value={form.minSubtotal} placeholder="0.00" onChange={(e) => set("minSubtotal", e.target.value.replace(/[^\d.]/g, ""))} />}</Field>
            <Field label="Applies to" error={errors.productId} className="sm:col-span-2">
              {(p) => (
                <Select {...p} value={form.productId} onChange={(e) => set("productId", e.target.value)}>
                  <option value="">Whole order</option>
                  {products.map((prod) => <option key={prod.id} value={prod.id}>Only {prod.name}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Starts" optional error={errors.startsAt}>{(p) => <Input {...p} type="date" value={form.startsAt} onChange={(e) => set("startsAt", e.target.value)} />}</Field>
            <Field label="Ends" optional error={errors.expiresAt} hint="Valid through the end of this day.">{(p) => <Input {...p} type="date" value={form.expiresAt} onChange={(e) => set("expiresAt", e.target.value)} />}</Field>
            <Field label="Usage limit" optional error={errors.usageLimit} hint="Total uses across all customers. Cancelled orders give their use back.">{(p) => <Input {...p} inputMode="numeric" value={form.usageLimit} placeholder="No limit" onChange={(e) => set("usageLimit", e.target.value.replace(/\D/g, ""))} />}</Field>
            <div className="flex items-end pb-2"><Checkbox label="Active" description="Paused codes are refused at checkout." checked={form.active} onChange={(e) => set("active", e.target.checked)} /></div>
            <div className="sm:col-span-2"><FormError message={error} /></div>
          </div>
        )}
      </Dialog>

      <Dialog
        open={deleting !== null}
        onClose={() => setDeleting(null)}
        title={`Delete ${deleting?.code ?? ""}?`}
        description="Nobody has used this code yet, so deleting it affects no orders. This cannot be undone."
        footer={<><Button size="sm" variant="quiet" onClick={() => setDeleting(null)}>Keep it</Button><Button size="sm" variant="danger" onClick={remove} loading={pending}>Delete promotion</Button></>}
      />
    </>
  );
}
