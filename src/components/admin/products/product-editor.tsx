"use client";

import { useRef, useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { ImageUp, Plus, Trash2, X } from "lucide-react";
import { saveProductAction, uploadProductImageAction, removeProductImageAction, type ProductInput } from "@/lib/actions/admin/products";
import { CANDLE_COMPONENTS, COMPONENT_LABELS, DIMENSION_COLORS, DIMENSION_LABELS, SCENT_DIMENSIONS, type CandleComponentId, type ScentDimension } from "@/lib/domain/constants";
import { formatMicros, parseDollarsToCents } from "@/lib/domain/money";
import { CANDLE_PRESETS } from "@/lib/catalog/candle-presets";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";
import { CandleIllustration } from "@/components/visualization";
import { Panel } from "@/components/admin/ui";
import { cn } from "@/lib/cn";

export interface EditorMaterial {
  id: string;
  name: string;
  category: string;
  unit: string;
  unitCostMicros: number;
}

interface RequirementDraft {
  key: string;
  materialId: string;
  component: CandleComponentId;
  quantity: string;
  unit: string;
}

interface VariantDraft {
  key: string;
  id?: string;
  label: string;
  sizeOz: string;
  sku: string;
  price: string;
  lowStockThreshold: string;
  active: boolean;
  initialStock: string;
  requirements: RequirementDraft[];
}

export interface EditorProduct {
  id?: string;
  name: string;
  slug: string;
  tagline: string;
  description: string;
  topNotes: string;
  heartNotes: string;
  baseNotes: string;
  ingredientsText: string;
  burnTimeHours: number | null;
  burnTimeVerified: boolean;
  imagePreset: string;
  imagePath: string | null;
  featured: boolean;
  laborCostCents: number;
  overheadCents: number;
  profile: Record<ScentDimension, number>;
  variants: {
    id?: string;
    label: string;
    sizeOz: number;
    sku: string;
    priceCents: number;
    lowStockThreshold: number;
    active: boolean;
    requirements: { materialId: string; component: string; quantity: number; unit: string }[];
  }[];
}

const UNITS_FOR: Record<string, string[]> = { g: ["g", "kg", "oz", "lb"], ml: ["ml", "l"], each: ["each"] };
let keySeq = 0;
const nextKey = () => `k${++keySeq}`;
const dollars = (cents: number) => (cents / 100).toFixed(2);
const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

function toDraft(v: EditorProduct["variants"][number]): VariantDraft {
  return {
    key: nextKey(), id: v.id, label: v.label, sizeOz: String(v.sizeOz), sku: v.sku, price: dollars(v.priceCents),
    lowStockThreshold: String(v.lowStockThreshold), active: v.active, initialStock: "0",
    requirements: v.requirements.map((r) => ({ key: nextKey(), materialId: r.materialId, component: r.component as CandleComponentId, quantity: String(r.quantity), unit: r.unit })),
  };
}

export function ProductEditor({ product, materials, defaultThreshold }: { product: EditorProduct; materials: EditorMaterial[]; defaultThreshold: number }) {
  const router = useRouter();
  const isNew = !product.id;
  const [form, setForm] = useState({
    name: product.name, slug: product.slug, tagline: product.tagline, description: product.description,
    topNotes: product.topNotes, heartNotes: product.heartNotes, baseNotes: product.baseNotes, ingredientsText: product.ingredientsText,
    burnTimeHours: product.burnTimeHours ? String(product.burnTimeHours) : "", burnTimeVerified: product.burnTimeVerified,
    imagePreset: product.imagePreset, featured: product.featured, labor: dollars(product.laborCostCents), overhead: dollars(product.overheadCents),
  });
  const [slugTouched, setSlugTouched] = useState(!isNew);
  const [profile, setProfile] = useState(product.profile);
  const [variants, setVariants] = useState<VariantDraft[]>(product.variants.map(toDraft));
  const [imagePath, setImagePath] = useState(product.imagePath);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [uploading, startUpload] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));
  const profileTotal = SCENT_DIMENSIONS.reduce((s, d) => s + profile[d], 0);
  const dominant = profileTotal > 0 ? [...SCENT_DIMENSIONS].sort((a, b) => profile[b] - profile[a])[0] : null;

  const updateVariant = (key: string, patch: Partial<VariantDraft>) => setVariants((vs) => vs.map((v) => (v.key === key ? { ...v, ...patch } : v)));
  const updateReq = (vKey: string, rKey: string, patch: Partial<RequirementDraft>) =>
    setVariants((vs) => vs.map((v) => (v.key === vKey ? { ...v, requirements: v.requirements.map((r) => (r.key === rKey ? { ...r, ...patch } : r)) } : v)));

  const addVariant = () => {
    const template = variants[0];
    setVariants((vs) => [
      ...vs,
      {
        key: nextKey(), label: "", sizeOz: "", sku: "", price: "", lowStockThreshold: String(defaultThreshold), active: true, initialStock: "0",
        requirements: template ? template.requirements.map((r) => ({ ...r, key: nextKey() })) : CANDLE_COMPONENTS.map((c) => ({ key: nextKey(), component: c, materialId: "", quantity: "", unit: "each" })),
      },
    ]);
  };

  const buildInput = (): ProductInput | string => {
    const labor = parseDollarsToCents(form.labor);
    const overhead = parseDollarsToCents(form.overhead);
    if (labor === null || overhead === null) return "Enter labor and overhead as dollar amounts, e.g. 4.50.";
    const built: ProductInput["variants"] = [];
    for (const v of variants) {
      const priceCents = parseDollarsToCents(v.price);
      if (priceCents === null) return `${v.label || "A size"}: enter a price such as 28.00.`;
      const reqs = [];
      for (const r of v.requirements) {
        const quantity = Number(r.quantity);
        if (!r.materialId) return `${v.label || "A size"}: choose a material for ${COMPONENT_LABELS[r.component].toLowerCase()}.`;
        if (!(quantity > 0)) return `${v.label || "A size"}: enter a quantity for ${COMPONENT_LABELS[r.component].toLowerCase()}.`;
        reqs.push({ materialId: r.materialId, component: r.component, quantity, unit: r.unit as "g" });
      }
      built.push({
        id: v.id, label: v.label, sizeOz: Number(v.sizeOz) as unknown as number, sku: v.sku, priceCents,
        lowStockThreshold: Math.max(0, Math.round(Number(v.lowStockThreshold) || 0)), active: v.active,
        initialStock: v.id ? undefined : Math.max(0, Math.round(Number(v.initialStock) || 0)), requirements: reqs,
      });
    }
    return {
      id: product.id,
      product: {
        name: form.name, slug: form.slug, tagline: form.tagline, description: form.description,
        topNotes: form.topNotes, heartNotes: form.heartNotes, baseNotes: form.baseNotes, ingredientsText: form.ingredientsText,
        burnTimeHours: form.burnTimeHours ? Number(form.burnTimeHours) : null, burnTimeVerified: form.burnTimeVerified && Boolean(form.burnTimeHours),
        imagePreset: form.imagePreset, featured: form.featured, laborCostCents: labor, overheadCents: overhead,
      },
      profile,
      variants: built,
    };
  };

  const save = () => {
    const input = buildInput();
    if (typeof input === "string") {
      setFormError(input);
      toast.error(input);
      return;
    }
    setFormError(null);
    start(async () => {
      const result = await saveProductAction(input);
      if (!result.ok) {
        setErrors(result.fieldErrors ?? {});
        setFormError(result.error);
        toast.error(result.error);
        return;
      }
      setErrors({});
      toast.success(result.message ?? "Saved.");
      if (isNew) router.push(`/admin/products/${result.data.id}`);
      else router.refresh();
    });
  };

  const upload = (file: File) => {
    if (!product.id) return;
    const data = new FormData();
    data.set("productId", product.id);
    data.set("file", file);
    startUpload(async () => {
      const result = await uploadProductImageAction(data);
      if (result.ok) {
        setImagePath(result.data.imagePath);
        toast.success(result.message ?? "Uploaded.");
      } else toast.error(result.error);
      if (fileRef.current) fileRef.current.value = "";
    });
  };

  const err = (key: string) => errors[key] ?? errors[`product.${key}`];

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="min-w-0 space-y-6">
        <Panel title="Basics">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Product name" error={err("name")}>
              {(p) => <Input {...p} value={form.name} maxLength={60} onChange={(e) => { set("name", e.target.value); if (!slugTouched) set("slug", slugify(e.target.value)); }} />}
            </Field>
            <Field label="Web address" hint={`/shop/${form.slug || "…"}`} error={err("slug")}>
              {(p) => <Input {...p} value={form.slug} onChange={(e) => { setSlugTouched(true); set("slug", slugify(e.target.value)); }} />}
            </Field>
            <Field label="Tagline" className="sm:col-span-2" error={err("tagline")}>{(p) => <Input {...p} value={form.tagline} maxLength={90} onChange={(e) => set("tagline", e.target.value)} />}</Field>
            <Field label="Description" className="sm:col-span-2" error={err("description")}>{(p) => <Textarea {...p} value={form.description} maxLength={1200} rows={4} onChange={(e) => set("description", e.target.value)} />}</Field>
          </div>
        </Panel>

        <Panel title="Fragrance" description="The profile drives ScentDNA matching, shop sorting and Smart CRM. Values are relative; they are normalized to 100% when saved.">
          <div className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {SCENT_DIMENSIONS.map((d) => {
              const share = profileTotal > 0 ? Math.round((profile[d] / profileTotal) * 100) : 0;
              return (
                <div key={d}>
                  <label htmlFor={`dim-${d}`} className="flex items-center justify-between text-sm font-medium">
                    <span className="flex items-center gap-2"><span className="size-2 rounded-full" style={{ background: DIMENSION_COLORS[d] }} aria-hidden />{DIMENSION_LABELS[d]}</span>
                    <span className="tabular text-ink-muted">{share}%</span>
                  </label>
                  <input id={`dim-${d}`} type="range" min={0} max={100} value={profile[d]} onChange={(e) => setProfile((p) => ({ ...p, [d]: Number(e.target.value) }))} className="range mt-1.5 w-full" style={{ "--range-pct": `${profile[d]}%` } as React.CSSProperties} aria-valuetext={`${share}% of the profile`} />
                </div>
              );
            })}
          </div>
          <p className="mt-4 text-sm text-ink-muted">{dominant ? <>Listed in the shop as <strong className="text-charcoal">{DIMENSION_LABELS[dominant]}</strong> (its strongest family).</> : "Move at least one slider above 0."}</p>
          <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-3">
            <Field label="Top notes" error={err("topNotes")}>{(p) => <Input {...p} value={form.topNotes} onChange={(e) => set("topNotes", e.target.value)} />}</Field>
            <Field label="Heart notes" error={err("heartNotes")}>{(p) => <Input {...p} value={form.heartNotes} onChange={(e) => set("heartNotes", e.target.value)} />}</Field>
            <Field label="Base notes" error={err("baseNotes")}>{(p) => <Input {...p} value={form.baseNotes} onChange={(e) => set("baseNotes", e.target.value)} />}</Field>
            <Field label="Ingredients (shown to customers)" className="sm:col-span-3" error={err("ingredientsText")}>{(p) => <Textarea {...p} rows={2} value={form.ingredientsText} onChange={(e) => set("ingredientsText", e.target.value)} />}</Field>
            <Field label="Burn time (hours)" optional hint="Only shown as tested when verified." error={err("burnTimeHours")}>{(p) => <Input {...p} inputMode="numeric" value={form.burnTimeHours} onChange={(e) => set("burnTimeHours", e.target.value.replace(/\D/g, "").slice(0, 3))} />}</Field>
            <div className="flex items-end pb-2 sm:col-span-2">
              <Checkbox label="Burn time verified by testing" checked={form.burnTimeVerified} disabled={!form.burnTimeHours} onChange={(e) => set("burnTimeVerified", e.target.checked)} />
            </div>
          </div>
        </Panel>

        <Panel title="Sizes and materials" description="Each size lists the materials used to make one candle. Costs, capacity and inventory are calculated from this list." actions={<Button size="sm" variant="secondary" onClick={addVariant}><Plus className="size-4" aria-hidden /> Add size</Button>}>
          {variants.length === 0 && <p className="text-sm text-ink-muted">Add at least one size.</p>}
          <div className="space-y-5">
            {variants.map((v, index) => (
              <fieldset key={v.key} className="rounded-lg border border-line">
                <legend className="sr-only">Size {index + 1}</legend>
                <div className="grid gap-3 border-b border-line bg-canvas p-4 sm:grid-cols-6">
                  <Field label="Size name" className="sm:col-span-2">{(p) => <Input {...p} value={v.label} placeholder="Classic Jar" onChange={(e) => updateVariant(v.key, { label: e.target.value })} />}</Field>
                  <Field label="Ounces">{(p) => <Input {...p} inputMode="decimal" value={v.sizeOz} onChange={(e) => updateVariant(v.key, { sizeOz: e.target.value })} />}</Field>
                  <Field label="SKU" className="sm:col-span-2" error={errors.sku && index === 0 ? errors.sku : undefined}>{(p) => <Input {...p} value={v.sku} onChange={(e) => updateVariant(v.key, { sku: e.target.value.toUpperCase() })} />}</Field>
                  <Field label="Price ($)">{(p) => <Input {...p} inputMode="decimal" value={v.price} onChange={(e) => updateVariant(v.key, { price: e.target.value })} />}</Field>
                  <Field label="Low stock at">{(p) => <Input {...p} inputMode="numeric" value={v.lowStockThreshold} onChange={(e) => updateVariant(v.key, { lowStockThreshold: e.target.value.replace(/\D/g, "") })} />}</Field>
                  {!v.id && <Field label="Opening stock" hint="Later changes go through Inventory.">{(p) => <Input {...p} inputMode="numeric" value={v.initialStock} onChange={(e) => updateVariant(v.key, { initialStock: e.target.value.replace(/\D/g, "") })} />}</Field>}
                  <div className="flex items-end justify-between gap-3 pb-1.5 sm:col-span-6">
                    <Checkbox label="Offered for sale" checked={v.active} onChange={(e) => updateVariant(v.key, { active: e.target.checked })} />
                    <Button size="sm" variant="ghost" onClick={() => setVariants((vs) => vs.filter((x) => x.key !== v.key))} aria-label={`Remove size ${v.label || index + 1}`}><Trash2 className="size-4" aria-hidden /> Remove size</Button>
                  </div>
                </div>
                <div className="relative overflow-x-auto p-4">
                  <table className="w-full min-w-[560px] text-sm">
                    <thead><tr className="text-left text-xs text-ink-muted"><th className="pb-2 font-semibold">Part</th><th className="pb-2 font-semibold">Material</th><th className="pb-2 font-semibold">Quantity</th><th className="pb-2 font-semibold">Unit</th><th className="pb-2" /></tr></thead>
                    <tbody>
                      {v.requirements.map((r) => {
                        const options = materials.filter((m) => m.category === r.component);
                        const material = materials.find((m) => m.id === r.materialId);
                        return (
                          <tr key={r.key} className="align-top">
                            <td className="py-1 pr-2 first:w-36">
                              <Select aria-label="Part" value={r.component} className="h-9" onChange={(e) => updateReq(v.key, r.key, { component: e.target.value as CandleComponentId, materialId: "" })}>
                                {CANDLE_COMPONENTS.map((c) => <option key={c} value={c}>{COMPONENT_LABELS[c]}</option>)}
                              </Select>
                            </td>
                            <td className="py-1 pr-2 first:w-36">
                              <Select aria-label="Material" value={r.materialId} className="h-9" onChange={(e) => { const m = materials.find((x) => x.id === e.target.value); updateReq(v.key, r.key, { materialId: e.target.value, unit: m ? (UNITS_FOR[m.unit] ?? [m.unit])[0] : r.unit }); }}>
                                <option value="">Choose…</option>
                                {options.map((m) => <option key={m.id} value={m.id}>{m.name} ({formatMicros(m.unitCostMicros)}/{m.unit})</option>)}
                              </Select>
                            </td>
                            <td className="w-28 py-1 pr-2"><Input aria-label="Quantity" inputMode="decimal" className="h-9" value={r.quantity} onChange={(e) => updateReq(v.key, r.key, { quantity: e.target.value })} /></td>
                            <td className="w-24 py-1 pr-2">
                              <Select aria-label="Unit" className="h-9" value={r.unit} onChange={(e) => updateReq(v.key, r.key, { unit: e.target.value })}>
                                {(material ? UNITS_FOR[material.unit] ?? [material.unit] : ["g", "kg", "oz", "lb", "ml", "l", "each"]).map((u) => <option key={u} value={u}>{u}</option>)}
                              </Select>
                            </td>
                            <td className="w-10 py-1 text-right">
                              <button type="button" onClick={() => updateVariant(v.key, { requirements: v.requirements.filter((x) => x.key !== r.key) })} className="grid size-9 place-items-center rounded-full text-ink-muted hover:bg-danger-soft hover:text-danger" aria-label="Remove material"><X className="size-4" aria-hidden /></button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <Button size="sm" variant="ghost" className="mt-2" onClick={() => updateVariant(v.key, { requirements: [...v.requirements, { key: nextKey(), component: "FRAGRANCE", materialId: "", quantity: "", unit: "g" }] })}>
                    <Plus className="size-4" aria-hidden /> Add material
                  </Button>
                </div>
              </fieldset>
            ))}
          </div>
        </Panel>
      </div>

      <aside className="space-y-6 xl:sticky xl:top-24 xl:self-start">
        <Panel title="Appearance">
          <div className="relative mx-auto flex aspect-[4/4.4] w-full max-w-[240px] items-end justify-center overflow-hidden rounded-lg bg-lilac-soft p-4">
            {imagePath ? <Image src={imagePath} alt={`${form.name} photo`} fill className="object-cover" unoptimized sizes="240px" /> : <CandleIllustration presetKey={form.imagePreset} name={form.name || "New candle"} lit className="h-auto w-full" title="" />}
          </div>
          <Field label="Illustration style" className="mt-4" hint="Used whenever no photo is uploaded.">
            {(p) => (
              <Select {...p} value={form.imagePreset} onChange={(e) => set("imagePreset", e.target.value)}>
                {CANDLE_PRESETS.map((preset) => <option key={preset.key} value={preset.key}>{preset.label}</option>)}
              </Select>
            )}
          </Field>
          <div className="mt-4">
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" id="photo-upload" onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} disabled={isNew} />
            {isNew ? (
              <p className="text-xs text-ink-subtle">Save the product first to upload a photo.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" loading={uploading} onClick={() => fileRef.current?.click()}><ImageUp className="size-4" aria-hidden /> {imagePath ? "Replace photo" : "Upload photo"}</Button>
                {imagePath && (
                  <Button size="sm" variant="ghost" onClick={() => startUpload(async () => { const r = await removeProductImageAction(product.id!); if (r.ok) { setImagePath(null); toast.success(r.message ?? "Removed."); } else toast.error(r.error); })}>Remove</Button>
                )}
                <p className="w-full text-xs text-ink-subtle">PNG, JPEG or WebP, up to 2 MB. Stored on this computer.</p>
              </div>
            )}
          </div>
        </Panel>
        <Panel title="Production costs" description="Per candle, added to materials in the cost breakdown.">
          <div className="grid grid-cols-2 gap-3">
            <Field label="Labor ($)">{(p) => <Input {...p} inputMode="decimal" value={form.labor} onChange={(e) => set("labor", e.target.value)} />}</Field>
            <Field label="Overhead ($)">{(p) => <Input {...p} inputMode="decimal" value={form.overhead} onChange={(e) => set("overhead", e.target.value)} />}</Field>
          </div>
          <Checkbox className="mt-4" label="Feature on the home page" description="Only applies while published." checked={form.featured} onChange={(e) => set("featured", e.target.checked)} />
        </Panel>
      </aside>

      <div className={cn("sticky bottom-0 z-[var(--z-sticky)] -mx-4 flex flex-wrap items-center justify-end gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur md:-mx-8 md:px-8 xl:col-span-2")}>
        {formError && <p className="mr-auto text-sm font-medium text-danger" role="alert">{formError}</p>}
        <Button variant="ghost" onClick={() => router.back()}>Cancel</Button>
        <Button onClick={save} loading={pending}>{isNew ? "Create draft" : "Save changes"}</Button>
      </div>
    </div>
  );
}
