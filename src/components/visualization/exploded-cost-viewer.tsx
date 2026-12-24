"use client";

import dynamic from "next/dynamic";
import { Component, useCallback, useEffect, useState, type ReactNode } from "react";
import { ExplodedCandle } from "./exploded-candle";
import type { ExplodedCostViewerProps } from "./types";
import { COMPONENT_LABELS } from "@/lib/domain/constants";
import { formatCents } from "@/lib/domain/money";
import { cn } from "@/lib/cn";

const CostModel = dynamic(() => import("./three/cost-model"), { ssr: false });

class CostModelBoundary extends Component<{ children: ReactNode; onUnavailable: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onUnavailable(); }
  render() { return this.state.failed ? null : this.props.children; }
}

export function ExplodedCostViewer({ components, selectedId, onSelect, limitingComponentId, explode, productName, presetKey, vessel, simulatedIds = [], presentation = false }: ExplodedCostViewerProps & { presentation?: boolean }) {
  const [supported, setSupported] = useState(false);
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => setReady(true), []);
  const onUnavailable = useCallback(() => setSupported(false), []);
  useEffect(() => {
    if (!presentation) return;
    const context = document.createElement("canvas").getContext("webgl2");
    if (context) {
      context.getExtension("WEBGL_lose_context")?.loseContext();
      setSupported(true);
    }
  }, [presentation]);

  const byId = new Map(components.map((c) => [c.id, c]));
  const summarize = (id: keyof typeof COMPONENT_LABELS) => {
    const info = byId.get(id);
    if (!info) return undefined;
    return `${formatCents(info.costCents)} · ${Math.round(info.shareOfMaterialCost * 100)}%${simulatedIds.includes(id) ? " (simulated)" : ""}`;
  };
  const showModel = presentation && supported;
  const showFallback = !showModel || !ready;
  const fallback = (
    <ExplodedCandle
      presetKey={presetKey}
      productName={productName}
      vessel={vessel}
      explode={explode}
      selectedId={selectedId}
      highlightedId={limitingComponentId}
      warningIds={components.filter((c) => c.isLowStock).map((c) => c.id)}
      dimmedIds={[]}
      onSelect={onSelect}
      labelFor={summarize}
      className="h-auto w-full"
    />
  );
  if (!showModel) return fallback;

  return (
    <div className="relative aspect-[420/430]">
      {showFallback && fallback}
      <div
        data-testid={ready ? "cost-three" : undefined}
        className={cn("absolute inset-0 overflow-hidden rounded-xl bg-canvas", !ready && "pointer-events-none opacity-0")}
      >
        <CostModelBoundary onUnavailable={onUnavailable}>
          <CostModel
            presetKey={presetKey}
            productName={productName}
            vessel={vessel}
            explode={explode}
            selectedId={selectedId}
            onSelect={(id) => { if (byId.has(id)) onSelect?.(id); }}
            onReady={onReady}
            onUnavailable={onUnavailable}
          />
        </CostModelBoundary>
        {ready && selectedId && (
          <p className="pointer-events-none absolute inset-x-2 bottom-2 text-center text-xs font-medium text-ink">
            {COMPONENT_LABELS[selectedId]} · {summarize(selectedId)}
          </p>
        )}
      </div>
    </div>
  );
}
