"use client";

import { ExplodedCandle } from "./exploded-candle";
import type { ExplodedCostViewerProps } from "./types";
import { formatCents } from "@/lib/domain/money";

/**
 * Business Cost Breakdown visualization (fallback renderer). Receives structured component data
 * and reports selection through onSelect. The financial logic lives outside this component.
 */
export function ExplodedCostViewer({ components, selectedId, onSelect, limitingComponentId, explode, presetKey, vessel, simulatedIds = [] }: ExplodedCostViewerProps) {
  const byId = new Map(components.map((c) => [c.id, c]));
  return (
    <ExplodedCandle
      presetKey={presetKey}
      vessel={vessel}
      explode={explode}
      selectedId={selectedId}
      highlightedId={limitingComponentId}
      warningIds={components.filter((c) => c.isLowStock).map((c) => c.id)}
      dimmedIds={[]}
      onSelect={onSelect}
      labelFor={(id) => {
        const info = byId.get(id);
        if (!info) return undefined;
        return `${formatCents(info.costCents)} · ${Math.round(info.shareOfMaterialCost * 100)}%${simulatedIds.includes(id) ? " (simulated)" : ""}`;
      }}
      className="h-auto w-full"
    />
  );
}
