"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveSettingsAction, type SettingsInput } from "@/lib/actions/admin/settings";
import { Panel } from "@/components/admin/ui";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

type Strings<T> = { [K in keyof T]: T[K] extends number ? string : T[K] };
export type SettingsFormValues = Strings<Required<SettingsInput>>;
export interface MaterialOption { id: string; name: string; category: string }

const NUMERIC: (keyof SettingsFormValues)[] = [
  "deliveryFee", "freeDeliveryThreshold", "taxRate", "defaultLowStockThreshold", "defaultTargetMargin", "safetyStockWeeks", "productionLeadDays",
  "customBasePrice", "customLabor", "customOverhead", "customWaxGrams", "customFragranceLoad", "customMaxIngredients",
];

const SECTIONS = [
  { id: "business", label: "Business details" },
  { id: "fulfillment", label: "Pickup and delivery" },
  { id: "tax", label: "Tax" },
  { id: "inventory", label: "Inventory and forecasting" },
  { id: "custom", label: "Custom candles" },
  { id: "demo", label: "Demonstration data" },
];

function Affixed({ prefix, suffix, ...props }: React.ComponentProps<typeof Input> & { prefix?: string; suffix?: string }) {
  return (
    <div className="relative">
      {prefix && <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-subtle">{prefix}</span>}
      <Input {...props} inputMode="decimal" className={`${prefix ? "pl-7" : ""} ${suffix ? "pr-12" : ""} tabular`} />
      {suffix && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm text-ink-subtle">{suffix}</span>}
    </div>
  );
}

export function SettingsForm({ initial, materials }: { initial: SettingsFormValues; materials: MaterialOption[] }) {
  const router = useRouter();
  const [form, setForm] = useState(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  // After a successful save the server sends back the stored values; show exactly those.
  useEffect(() => setForm(initial), [initial]);

  const set = <K extends keyof SettingsFormValues>(key: K, value: SettingsFormValues[K]) => setForm((f) => ({ ...f, [key]: value }));
  const num = (key: keyof SettingsFormValues) => ({
    value: form[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => set(key, e.target.value.replace(/[^\d.]/g, "") as never),
  });
  const err = (key: keyof SettingsFormValues) => errors[key];
  const materialSelect = (key: keyof SettingsFormValues, category: string, label: string) => (
    <Field label={label} error={err(key)}>
      {(p) => (
        <Select {...p} value={form[key] as string} onChange={(e) => set(key, e.target.value as never)}>
          {materials.filter((m) => m.category === category).map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
        </Select>
      )}
    </Field>
  );

  const save = () => {
    const local: Record<string, string> = {};
    for (const key of NUMERIC) if ((form[key] as string).trim() === "" || !Number.isFinite(Number(form[key]))) local[key] = "Enter a number.";
    if (Object.keys(local).length) {
      setErrors(local);
      setFormError("Please check the highlighted fields.");
      return;
    }
    const payload = Object.fromEntries(Object.entries(form).map(([k, v]) => [k, NUMERIC.includes(k as keyof SettingsFormValues) ? Number(v) : v])) as SettingsInput;
    start(async () => {
      const res = await saveSettingsAction(payload);
      if (res.ok) {
        toast.success(res.message ?? "Settings saved.");
        setErrors({});
        setFormError(null);
        router.refresh();
      } else {
        setErrors(res.fieldErrors ?? {});
        setFormError(res.error);
      }
    });
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="Settings sections" className="hidden lg:block">
        <ul className="sticky top-24 space-y-0.5 text-sm">
          {SECTIONS.map((s) => (
            <li key={s.id}><a href={`#${s.id}`} className="block rounded-md px-3 py-1.5 text-ink-muted hover:bg-panel hover:text-charcoal">{s.label}</a></li>
          ))}
        </ul>
      </nav>

      <div className="min-w-0 max-w-3xl space-y-6">
        <Panel id="business" title="Business details" description="Shown in the storefront footer, on receipts and on invoices.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Business name" error={err("businessName")}>{(p) => <Input {...p} value={form.businessName} maxLength={60} onChange={(e) => set("businessName", e.target.value)} />}</Field>
            <Field label="Tagline" optional error={err("tagline")}>{(p) => <Input {...p} value={form.tagline} maxLength={120} onChange={(e) => set("tagline", e.target.value)} />}</Field>
            <Field label="Contact email" error={err("contactEmail")}>{(p) => <Input {...p} type="email" value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />}</Field>
            <Field label="Contact phone" error={err("contactPhone")}>{(p) => <Input {...p} type="tel" value={form.contactPhone} onChange={(e) => set("contactPhone", e.target.value)} />}</Field>
            <Field label="Pickup address" error={err("addressLine")} className="sm:col-span-2">{(p) => <Input {...p} value={form.addressLine} maxLength={160} onChange={(e) => set("addressLine", e.target.value)} />}</Field>
          </div>
        </Panel>

        <Panel id="fulfillment" title="Pickup and delivery" description="Checkout only offers the methods that are switched on.">
          <div className="space-y-5">
            <Checkbox label="Offer pickup" description="Customers collect from the pickup address." checked={form.pickupEnabled} onChange={(e) => set("pickupEnabled", e.target.checked)} />
            {form.pickupEnabled && (
              <Field label="Pickup instructions" error={err("pickupInstructions")} hint="Shown at checkout and on the order confirmation.">{(p) => <Textarea {...p} rows={3} value={form.pickupInstructions} maxLength={300} onChange={(e) => set("pickupInstructions", e.target.value)} />}</Field>
            )}
            <Checkbox label="Offer local delivery" checked={form.deliveryEnabled} onChange={(e) => set("deliveryEnabled", e.target.checked)} />
            {err("deliveryEnabled") && <p role="alert" className="text-xs font-medium text-danger">{err("deliveryEnabled")}</p>}
            {form.deliveryEnabled && (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Delivery fee" error={err("deliveryFee")}>{(p) => <Affixed {...p} prefix="$" {...num("deliveryFee")} />}</Field>
                <Field label="Free delivery from" error={err("freeDeliveryThreshold")} hint="Order subtotal after discounts. Use 0 to always deliver free.">{(p) => <Affixed {...p} prefix="$" {...num("freeDeliveryThreshold")} />}</Field>
              </div>
            )}
          </div>
        </Panel>

        <Panel id="tax" title="Tax" description="Applied to the subtotal after discounts. Delivery fees are not taxed.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Sales tax rate" error={err("taxRate")}>{(p) => <Affixed {...p} suffix="%" {...num("taxRate")} />}</Field>
          </div>
        </Panel>

        <Panel id="inventory" title="Inventory and forecasting" description="Defaults for new products and the restock plan in Demand Forecasting.">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Default low-stock alert" error={err("defaultLowStockThreshold")} hint="Candles left before a size is flagged. Each size can override it.">{(p) => <Affixed {...p} suffix="units" {...num("defaultLowStockThreshold")} />}</Field>
            <Field label="Target gross margin" error={err("defaultTargetMargin")} hint="Cost Breakdown compares each candle against this.">{(p) => <Affixed {...p} suffix="%" {...num("defaultTargetMargin")} />}</Field>
            <Field label="Safety stock" error={err("safetyStockWeeks")} hint="Extra weeks of demand to keep on hand.">{(p) => <Affixed {...p} suffix="weeks" {...num("safetyStockWeeks")} />}</Field>
            <Field label="Production lead time" error={err("productionLeadDays")} hint="Days from starting a batch to candles ready to sell (curing included).">{(p) => <Affixed {...p} suffix="days" {...num("productionLeadDays")} />}</Field>
          </div>
        </Panel>

        <Panel id="custom" title="Custom candles" description="How Scent Lab blends are priced and made. Changes apply to new blends; carts are re-priced at checkout.">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Base price" error={err("customBasePrice")} hint="Before ingredient premiums.">{(p) => <Affixed {...p} prefix="$" {...num("customBasePrice")} />}</Field>
            <Field label="Labor per candle" error={err("customLabor")}>{(p) => <Affixed {...p} prefix="$" {...num("customLabor")} />}</Field>
            <Field label="Overhead per candle" error={err("customOverhead")}>{(p) => <Affixed {...p} prefix="$" {...num("customOverhead")} />}</Field>
            <Field label="Wax per candle" error={err("customWaxGrams")}>{(p) => <Affixed {...p} suffix="g" {...num("customWaxGrams")} />}</Field>
            <Field label="Fragrance load" error={err("customFragranceLoad")} hint="Oil as a share of wax weight.">{(p) => <Affixed {...p} suffix="%" {...num("customFragranceLoad")} />}</Field>
            <Field label="Oils per blend" error={err("customMaxIngredients")} hint="1 to 3.">
              {(p) => (
                <Select {...p} value={form.customMaxIngredients} onChange={(e) => set("customMaxIngredients", e.target.value)}>
                  {["1", "2", "3"].map((n) => <option key={n} value={n}>Up to {n}</option>)}
                </Select>
              )}
            </Field>
          </div>
          <h3 className="mt-6 text-xs font-semibold text-charcoal">Materials used for every custom candle</h3>
          <div className="mt-3 grid gap-4 sm:grid-cols-2">
            {materialSelect("customWaxMaterialId", "WAX", "Wax")}
            {materialSelect("customContainerMaterialId", "CONTAINER", "Vessel")}
            {materialSelect("customWickMaterialId", "WICK", "Wick")}
            {materialSelect("customLidMaterialId", "LID", "Lid")}
            {materialSelect("customLabelMaterialId", "LABEL", "Label")}
          </div>
        </Panel>

        <Panel id="demo" title="Demonstration data">
          <p className="max-w-prose text-sm leading-relaxed text-ink-muted">
            Every product, customer and order here is sample data, and payments, refunds and campaigns are simulated. To put everything back the way it started, stop the app and run{" "}
            <code className="rounded bg-panel px-1.5 py-0.5 font-mono text-[0.8125rem] text-charcoal">npm run db:reset</code> in the project folder. That erases every change made since, including these settings.
          </p>
        </Panel>

        <div className="sticky bottom-0 z-[var(--z-sticky)] -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur md:mx-0 md:rounded-xl md:border">
          {formError ? <p className="mr-auto text-sm font-medium text-danger" role="alert">{formError}</p> : <p className="mr-auto text-xs text-ink-subtle">{dirty ? "You have unsaved changes." : "All changes saved."}</p>}
          <Button variant="ghost" onClick={() => { setForm(initial); setErrors({}); setFormError(null); }} disabled={!dirty || pending}>Discard</Button>
          <Button onClick={save} loading={pending} disabled={!dirty} data-testid="settings-save">Save settings</Button>
        </div>
      </div>
    </div>
  );
}
