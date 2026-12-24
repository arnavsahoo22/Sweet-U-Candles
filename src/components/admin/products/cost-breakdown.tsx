"use client";

import { useMemo, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AlertTriangle, Info, RotateCcw, Save } from "lucide-react";
import { computeCostBreakdown, type CostMaterialInput } from "@/lib/domain/costing";
import { COMPONENT_LABELS, CANDLE_COMPONENTS, type CandleComponentId } from "@/lib/domain/constants";
import { formatCents, formatPercent, parseDollarsToCents } from "@/lib/domain/money";
import { formatQuantity } from "@/lib/domain/units";
import { saveCostSimulationAction } from "@/lib/actions/admin/products";
import { ExplodedCostViewer } from "@/components/visualization";
import type { CandleVessel } from "@/components/visualization";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Segmented } from "@/components/ui/sub-nav";
import { StatusTag } from "@/components/ui/status";
import { toast } from "@/components/ui/toast";
import { Panel } from "@/components/admin/ui";
import { cn } from "@/lib/cn";

interface Saved {
  priceCents: number;
  laborCostCents: number;
  overheadCents: number;
  targetMarginBps: number;
}

// Bulk materials are edited per kg / per litre (friendlier than per gram); counted parts per unit.
const scaleFor = (unit: string) => (unit === "each" ? { factor: 1, label: "each" } : { factor: 1000, label: unit === "ml" ? "L" : "kg" });

function vesselFor(label: string, sizeOz: number): CandleVessel {
  if (/tin/i.test(label) || sizeOz <= 5) return "tin";
  if (sizeOz >= 12) return "grand";
  return "classic";
}

export function CostBreakdownClient({
  presetKey, productName, presentation, variants, variant, inputs, saved, forecastUnits, horizonWeeks, materialUsage,
}: {
  presetKey: string;
  productName: string;
  presentation: boolean;
  variants: { id: string; label: string; sizeOz: number }[];
  variant: { id: string; label: string; available: number };
  inputs: CostMaterialInput[];
  saved: Saved;
  forecastUnits: number;
  horizonWeeks: number;
  materialUsage: Record<string, number>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const savedCosts = useMemo(() => Object.fromEntries(inputs.map((i) => [i.materialId, i.unitCostMicros])), [inputs]);
  const toField = (micros: number, unit: string) => {
    const value = (micros * scaleFor(unit).factor) / 1_000_000;
    return value.toFixed(Math.abs(value * 100 - Math.round(value * 100)) < 1e-9 ? 2 : 4);
  };
  const initialFields = useMemo(() => Object.fromEntries(inputs.map((i) => [i.materialId, toField(i.unitCostMicros, i.baseUnit)])), [inputs]);

  const [costFields, setCostFields] = useState<Record<string, string>>(initialFields);
  const [price, setPrice] = useState((saved.priceCents / 100).toFixed(2));
  const [labor, setLabor] = useState((saved.laborCostCents / 100).toFixed(2));
  const [overhead, setOverhead] = useState((saved.overheadCents / 100).toFixed(2));
  const [margin, setMargin] = useState(String(saved.targetMarginBps / 100));
  const [selected, setSelected] = useState<CandleComponentId | null>("WAX");
  const [explode, setExplode] = useState(1);
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();

  // Parse simulation fields; invalid entries fall back to saved values and are flagged.
  const fieldErrors: string[] = [];
  const simulatedMicros: Record<string, number> = {};
  for (const i of inputs) {
    const value = Number(costFields[i.materialId]);
    // An untouched field keeps the exact saved cost (display rounding never counts as a change).
    if (costFields[i.materialId] === initialFields[i.materialId]) simulatedMicros[i.materialId] = i.unitCostMicros;
    else if (!Number.isFinite(value) || value < 0 || costFields[i.materialId].trim() === "") {
      fieldErrors.push(`${i.name}: enter a cost of 0 or more.`);
      simulatedMicros[i.materialId] = i.unitCostMicros;
    } else simulatedMicros[i.materialId] = Math.round((value / scaleFor(i.baseUnit).factor) * 1_000_000);
  }
  const priceCents = parseDollarsToCents(price);
  const laborCents = parseDollarsToCents(labor);
  const overheadCents = parseDollarsToCents(overhead);
  const marginBps = Math.round(Number(margin) * 100);
  if (priceCents === null) fieldErrors.push("Selling price must be a dollar amount.");
  if (laborCents === null) fieldErrors.push("Labor must be a dollar amount.");
  if (overheadCents === null) fieldErrors.push("Overhead must be a dollar amount.");
  if (!Number.isFinite(marginBps) || margin.trim() === "") fieldErrors.push("Target margin must be a number.");

  const baseline = useMemo(
    () => computeCostBreakdown(inputs, { sellingPriceCents: saved.priceCents, laborCostCents: saved.laborCostCents, overheadCents: saved.overheadCents, targetMarginBps: saved.targetMarginBps }),
    [inputs, saved],
  );
  const sim = computeCostBreakdown(
    inputs.map((i) => ({ ...i, unitCostMicros: simulatedMicros[i.materialId] })),
    { sellingPriceCents: priceCents ?? saved.priceCents, laborCostCents: laborCents ?? saved.laborCostCents, overheadCents: overheadCents ?? saved.overheadCents, targetMarginBps: Number.isFinite(marginBps) ? marginBps : saved.targetMarginBps },
  );
  const errors = [...fieldErrors, ...sim.errors];

  const changedMaterials = inputs.filter((i) => simulatedMicros[i.materialId] !== savedCosts[i.materialId]);
  const changedComponents = [...new Set(changedMaterials.map((m) => m.component))];
  const dirty = changedMaterials.length > 0 || priceCents !== saved.priceCents || laborCents !== saved.laborCostCents || overheadCents !== saved.overheadCents || marginBps !== saved.targetMarginBps;
  const sharedElsewhere = changedMaterials.filter((m) => (materialUsage[m.materialId] ?? 0) > 1);

  const sellable = Math.min(forecastUnits, variant.available + (sim.capacity ?? 0));
  const projectedProfit = Math.round(sellable * sim.grossProfitCents);
  const baselineProfit = Math.round(Math.min(forecastUnits, variant.available + (baseline.capacity ?? 0)) * baseline.grossProfitCents);

  const components = CANDLE_COMPONENTS.flatMap((id) => {
    const c = sim.components.find((x) => x.component === id);
    return c ? [{ id, label: COMPONENT_LABELS[id], costCents: c.costCents, shareOfMaterialCost: c.shareOfMaterialCost, capacity: c.capacity, isLowStock: c.isLowStock, materialNames: c.lines.map((l) => l.name) }] : [];
  });
  const selectedSummary = sim.components.find((c) => c.component === selected) ?? null;
  const limitingLine = sim.lines.find((l) => l.materialId === sim.limitingMaterialId) ?? null;
  const current = variants.find((v) => v.id === variant.id)!;

  const reset = () => {
    setCostFields(initialFields);
    setPrice((saved.priceCents / 100).toFixed(2));
    setLabor((saved.laborCostCents / 100).toFixed(2));
    setOverhead((saved.overheadCents / 100).toFixed(2));
    setMargin(String(saved.targetMarginBps / 100));
    toast.info("Simulation reset to saved values.");
  };

  const save = () =>
    start(async () => {
      const result = await saveCostSimulationAction({
        variantId: variant.id,
        priceCents: priceCents!,
        laborCostCents: laborCents!,
        overheadCents: overheadCents!,
        materialCosts: changedMaterials.map((m) => ({ materialId: m.materialId, unitCostMicros: simulatedMicros[m.materialId] })),
      });
      setConfirming(false);
      if (result.ok) {
        toast.success(result.message ?? "Saved.");
        router.refresh();
      } else toast.error(result.error);
    });

  const delta = (now: number, before: number, money = true) => {
    const d = now - before;
    if (d === 0) return null;
    return <span className={cn("ml-1.5 text-xs font-semibold", d > 0 ? "text-success" : "text-danger")}>{d > 0 ? "+" : "−"}{money ? formatCents(Math.abs(d)) : Math.abs(d)}</span>;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {variants.length > 1 ? (
          <Segmented label="Size" value={variant.id} options={variants.map((v) => ({ value: v.id, label: v.label }))} onChange={(id) => router.push(`${pathname}?variant=${id}`)} />
        ) : <span className="text-sm font-medium">{variant.label}</span>}
        <div className="flex items-center gap-2">
          {dirty && <StatusTag tone="info">Simulation: not saved</StatusTag>}
          <Button size="sm" variant="ghost" onClick={reset} disabled={!dirty}><RotateCcw className="size-4" aria-hidden /> Reset</Button>
          <Button size="sm" onClick={() => setConfirming(true)} disabled={!dirty || errors.length > 0}><Save className="size-4" aria-hidden /> Save changes</Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Panel title="Exploded view" description="Select a part to see its materials. Labels show cost per candle and share of material cost." actions={
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            Assembled
            <input type="range" min={0} max={1} step={0.05} value={explode} onChange={(e) => setExplode(Number(e.target.value))} className="range w-28" style={{ "--range-pct": `${explode * 100}%` } as React.CSSProperties} aria-label="Explode parts" />
            Exploded
          </label>
        }>
          <div className="mx-auto max-w-[560px]">
            <ExplodedCostViewer components={components} selectedId={selected} onSelect={setSelected} limitingComponentId={sim.limitingComponent} explode={explode} productName={productName} presetKey={presetKey} vessel={vesselFor(current.label, current.sizeOz)} simulatedIds={changedComponents} presentation={presentation} />
          </div>
          <ul className="mt-4 flex flex-wrap gap-2" aria-label="Parts">
            {components.map((c) => (
              <li key={c.id}>
                <button type="button" onClick={() => setSelected(c.id)} aria-pressed={selected === c.id} className={cn("rounded-full border px-3 py-1 text-xs font-medium transition-colors", selected === c.id ? "border-rose bg-rose text-white" : "border-line-strong text-ink-muted hover:border-rose hover:text-ink")}>
                  {c.label} · <span className="tabular">{formatCents(c.costCents)}</span>
                  {sim.limitingComponent === c.id && <span className="ml-1">(limits capacity)</span>}
                </button>
              </li>
            ))}
          </ul>
        </Panel>

        <div className="space-y-6">
          <Panel title={selectedSummary ? `${COMPONENT_LABELS[selectedSummary.component]} · ${formatCents(selectedSummary.costCents)} per candle` : "Select a part"} description={selectedSummary ? `${formatPercent(selectedSummary.shareOfMaterialCost)} of material cost${selectedSummary.capacity !== null ? ` · enough stock for ${selectedSummary.capacity.toLocaleString("en-US")} candles` : ""}` : undefined} bodyClassName="p-0">
            {selectedSummary ? (
              <ul className="divide-y divide-line">
                {selectedSummary.lines.map((line) => {
                  const scale = scaleFor(line.baseUnit);
                  return (
                    <li key={line.materialId} className="px-5 py-4 text-sm">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-semibold">{line.name}</p>
                          <p className="text-xs text-ink-muted">{formatQuantity(line.requiredQuantity, line.requiredUnit)} per candle · {line.supplierName} · {line.leadTimeDays}-day lead time</p>
                        </div>
                        <p className="tabular font-semibold">{formatCents(line.lineCostCents)}</p>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2">
                        <label className="flex items-center gap-2 text-xs text-ink-muted">
                          Unit cost
                          <span className="relative">
                            <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-ink-subtle">$</span>
                            <input inputMode="decimal" value={costFields[line.materialId]} onChange={(e) => setCostFields((f) => ({ ...f, [line.materialId]: e.target.value }))} className={cn("tabular h-8 w-24 rounded-md border bg-surface pl-5 pr-2 text-sm text-ink focus:border-rose focus:outline-none focus:ring-3 focus:ring-rose/15", simulatedMicros[line.materialId] !== savedCosts[line.materialId] ? "border-rose bg-blush-soft" : "border-line-strong")} aria-label={`${line.name} cost per ${scale.label}`} />
                          </span>
                          per {scale.label}
                        </label>
                        <span className="text-xs text-ink-muted">On hand <span className="tabular font-medium text-ink">{formatQuantity(line.availableQuantity, line.baseUnit)}</span></span>
                        <span className="text-xs text-ink-muted">Capacity <span className="tabular font-medium text-ink">{Number.isFinite(line.capacity) ? line.capacity.toLocaleString("en-US") : "∞"}</span></span>
                        {line.isLowStock && <StatusTag tone="warning">Low stock</StatusTag>}
                        {(materialUsage[line.materialId] ?? 0) > 1 && <span className="text-xs text-ink-subtle">Used by {materialUsage[line.materialId]} sizes</span>}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : <p className="p-5 text-sm text-ink-muted">Choose a part in the diagram.</p>}
          </Panel>

          <Panel title="Financial simulation" description="Change any value to see the effect instantly. Nothing is saved until you choose Save changes.">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { label: "Selling price", value: price, set: setPrice, prefix: "$" },
                { label: "Labor", value: labor, set: setLabor, prefix: "$" },
                { label: "Overhead", value: overhead, set: setOverhead, prefix: "$" },
                { label: "Target margin", value: margin, set: setMargin, suffix: "%" },
              ].map((f) => (
                <label key={f.label} className="text-xs font-semibold text-ink">
                  {f.label}
                  <span className="relative mt-1 block">
                    {f.prefix && <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-sm font-normal text-ink-subtle">{f.prefix}</span>}
                    <input inputMode="decimal" value={f.value} onChange={(e) => f.set(e.target.value)} className={cn("tabular h-9 w-full rounded-md border border-line-strong bg-surface text-sm font-normal focus:border-rose focus:outline-none focus:ring-3 focus:ring-rose/15", f.prefix ? "pl-6 pr-2" : "pl-2.5 pr-6")} />
                    {f.suffix && <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-sm font-normal text-ink-subtle">{f.suffix}</span>}
                  </span>
                </label>
              ))}
            </div>

            <dl className="tabular mt-5 grid grid-cols-2 gap-x-6 gap-y-2.5 border-t border-line pt-4 text-sm">
              <dt className="text-ink-muted">Materials</dt><dd className="text-right">{formatCents(sim.materialCostCents)}{delta(sim.materialCostCents, baseline.materialCostCents)}</dd>
              <dt className="text-ink-muted">Manufacturing cost</dt><dd className="text-right" data-testid="sim-cost">{formatCents(sim.manufacturingCostCents)}{delta(sim.manufacturingCostCents, baseline.manufacturingCostCents)}</dd>
              <dt className="text-ink-muted">Gross profit per candle</dt><dd className={cn("text-right font-semibold", sim.grossProfitCents < 0 && "text-danger")}>{formatCents(sim.grossProfitCents)}{delta(sim.grossProfitCents, baseline.grossProfitCents)}</dd>
              <dt className="text-ink-muted">Gross margin</dt><dd className="text-right font-semibold" data-testid="sim-margin">{sim.grossMargin !== null ? formatPercent(sim.grossMargin) : "—"}</dd>
              <dt className="text-ink-muted">Price for {Number.isFinite(marginBps) ? marginBps / 100 : "—"}% margin</dt><dd className="text-right">{sim.recommendedPriceCents !== null ? formatCents(sim.recommendedPriceCents) : "—"}</dd>
            </dl>

            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg bg-panel px-4 py-3 text-sm">
                <p className="text-xs font-medium text-ink-muted">Production capacity</p>
                <p className="tabular mt-1 text-lg font-semibold">{sim.capacity !== null ? `${sim.capacity.toLocaleString("en-US")} candles` : "Unlimited"}</p>
                {limitingLine && <p className="mt-0.5 text-xs text-ink-muted">Limited by <strong className="text-ink">{limitingLine.name}</strong> ({formatQuantity(limitingLine.availableQuantity, limitingLine.baseUnit)} on hand)</p>}
              </div>
              <div className="rounded-lg bg-panel px-4 py-3 text-sm">
                <p className="text-xs font-medium text-ink-muted">Projected profit, next {horizonWeeks} weeks</p>
                <p className="tabular mt-1 text-lg font-semibold">{formatCents(projectedProfit)}{delta(projectedProfit, baselineProfit)}</p>
                <p className="mt-0.5 text-xs text-ink-muted">{forecastUnits} units forecast · {variant.available} in stock</p>
              </div>
            </div>

            {errors.length > 0 && (
              <ul className="mt-4 space-y-1 text-sm text-danger" role="alert">
                {errors.slice(0, 3).map((e) => <li key={e} className="flex gap-2"><AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />{e}</li>)}
              </ul>
            )}
            {sim.grossMargin !== null && sim.grossMargin < 0.3 && errors.length === 0 && (
              <p className="mt-4 flex gap-2 rounded-lg bg-warning-soft px-4 py-3 text-sm text-warning"><Info className="mt-0.5 size-4 shrink-0" aria-hidden />Margin is below 30%. Consider the recommended price or lower-cost materials.</p>
            )}
          </Panel>
        </div>
      </div>

      <Dialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title="Save cost changes?"
        description={`${variant.label} price, labor and overhead will be updated.`}
        footer={<><Button size="sm" variant="quiet" onClick={() => setConfirming(false)}>Keep editing</Button><Button size="sm" onClick={save} loading={pending}>Save changes</Button></>}
      >
        <div className="space-y-2 text-sm text-ink-muted">
          {changedMaterials.length > 0 && <p>{changedMaterials.length} material cost{changedMaterials.length === 1 ? "" : "s"} will change: {changedMaterials.map((m) => m.name).join(", ")}.</p>}
          {sharedElsewhere.length > 0 && <p className="text-warning">{sharedElsewhere.map((m) => m.name).join(", ")} {sharedElsewhere.length === 1 ? "is" : "are"} also used by other products, so their costs and margins will update too.</p>}
          <p>Orders already placed keep the costs recorded when they were placed.</p>
        </div>
      </Dialog>
    </div>
  );
}
