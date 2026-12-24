"use client";

import { getPreset } from "@/lib/catalog/candle-presets";
import { CANDLE_COMPONENTS, COMPONENT_LABELS, type CandleComponentId } from "@/lib/domain/constants";
import { EXPLODE_OFFSETS } from "./asset-config";
import type { CandleVessel } from "./types";

export interface ExplodedCandleProps {
  presetKey: string;
  productName?: string;
  vessel?: CandleVessel;
  explode: number; // 0 assembled → 1 exploded
  selectedId?: CandleComponentId | null;
  highlightedId?: CandleComponentId | null; // e.g. the limiting material
  warningIds?: CandleComponentId[];
  dimmedIds?: CandleComponentId[];
  onSelect?: (id: CandleComponentId) => void;
  showLabels?: boolean;
  labelFor?: (id: CandleComponentId) => string | undefined;
  className?: string;
}

const CX = 170;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/**
 * 2D exploded candle used by the homepage craftsmanship sequence and the business Cost Breakdown.
 * Each part is a <g> keyed by a stable component id (the same ids the future GLB meshes map to).
 */
export function ExplodedCandle({ presetKey, productName, vessel = "classic", explode, selectedId, highlightedId, warningIds = [], dimmedIds = [], onSelect, showLabels = true, labelFor, className }: ExplodedCandleProps) {
  const p = getPreset(presetKey);
  const e = easeInOut(Math.min(1, Math.max(0, explode)));
  const wide = vessel === "grand";
  const W = wide ? 172 : 140;
  const top = 214;
  const bottom = 384;
  const x = CX - W / 2;
  const interactive = Boolean(onSelect);
  const id = `x-${p.key}`;

  const offset = (c: CandleComponentId) => ({ x: EXPLODE_OFFSETS[c].x * e, y: EXPLODE_OFFSETS[c].y * e });

  const partProps = (c: CandleComponentId) => {
    const selected = selectedId === c;
    const dimmed = dimmedIds.includes(c) || (selectedId && !selected && e > 0.3);
    return {
      transform: `translate(${offset(c).x} ${offset(c).y})`,
      style: { transition: "opacity 200ms", opacity: dimmed ? 0.45 : 1, cursor: interactive ? "pointer" : undefined, outline: "none" },
      ...(interactive
        ? {
            role: "button",
            tabIndex: 0,
            "aria-pressed": selected,
            "aria-label": `${COMPONENT_LABELS[c]}${labelFor?.(c) ? `, ${labelFor(c)}` : ""}`,
            onClick: () => onSelect?.(c),
            onKeyDown: (event: React.KeyboardEvent) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect?.(c);
              }
            },
            className: "group/part focus-visible:[&_.focus-ring]:opacity-100",
          }
        : {}),
    };
  };

  const ring = (c: CandleComponentId, d: { x: number; y: number; w: number; h: number; rx?: number }) => {
    const selected = selectedId === c;
    const limiting = highlightedId === c;
    return (
      <>
        <rect
          className="focus-ring"
          x={d.x - 6}
          y={d.y - 6}
          width={d.w + 12}
          height={d.h + 12}
          rx={(d.rx ?? 6) + 4}
          fill="none"
          stroke={selected ? "#8a2550" : limiting ? "#C79A63" : "#8a2550"}
          strokeWidth={selected ? 2 : 1.5}
          strokeDasharray={limiting && !selected ? "5 4" : undefined}
          opacity={selected || limiting ? 1 : 0}
          style={{ transition: "opacity 150ms" }}
        />
        {interactive && <rect x={d.x - 6} y={d.y - 6} width={d.w + 12} height={d.h + 12} fill="transparent" />}
      </>
    );
  };

  const labelText = (c: CandleComponentId) => labelFor?.(c);
  // Label anchors sit beside each part's assembled center; they travel with the part.
  const labelPositions: Record<CandleComponentId, { x: number; y: number; edge: number }> = {
    LID: { x: x + W + 30, y: top - 14, edge: x + W + 6 },
    WICK: { x: x + W + 30, y: top - 2, edge: CX + 10 },
    FRAGRANCE: { x: x - 30, y: top + 18, edge: CX - 40 },
    WAX: { x: x - 30, y: top + 92, edge: x + 4 },
    LABEL: { x: x + W - 10, y: 360, edge: CX + 6 },
    CONTAINER: { x: x - 30, y: bottom - 26, edge: x - 2 },
  };

  return (
    <svg viewBox="0 0 420 430" className={className} role={interactive ? "group" : "img"} aria-label="Exploded view of a candle showing container, wax, fragrance, wick, lid and label">
      <defs>
        <linearGradient id={`${id}-glass`} x1="0" x2="1">
          <stop offset="0" stopColor={p.glass} stopOpacity="0.55" />
          <stop offset="0.25" stopColor={p.glass} stopOpacity="0.28" />
          <stop offset="0.7" stopColor={p.glass} stopOpacity="0.38" />
          <stop offset="1" stopColor={p.glass} stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id={`${id}-wax`} x1="0" x2="1">
          <stop offset="0" stopColor={p.waxShadow} />
          <stop offset="0.4" stopColor={p.wax} />
          <stop offset="1" stopColor={p.waxShadow} />
        </linearGradient>
        <linearGradient id={`${id}-lid`} x1="0" x2="1">
          <stop offset="0" stopColor="#B88B5E" />
          <stop offset="0.45" stopColor="#D9B488" />
          <stop offset="1" stopColor="#A47A50" />
        </linearGradient>
        <filter id={`${id}-blur`}>
          <feGaussianBlur stdDeviation="5" />
        </filter>
      </defs>

      <ellipse cx={CX} cy={bottom + 12} rx={W * 0.6} ry="9" fill="#2B2230" opacity="0.12" filter={`url(#${id}-blur)`} />

      {/* CONTAINER (drawn first: back wall) */}
      <g {...partProps("CONTAINER")}>
        {ring("CONTAINER", { x, y: top, w: W, h: bottom - top, rx: 18 })}
        <path d={`M${x} ${top} H${x + W} V${bottom - 20} Q${x + W} ${bottom} ${x + W - 20} ${bottom} H${x + 20} Q${x} ${bottom} ${x} ${bottom - 20} Z`} fill={`url(#${id}-glass)`} stroke={p.glass} strokeOpacity="0.5" />
        <ellipse cx={CX} cy={top} rx={W / 2} ry="10" fill="none" stroke={p.glass} strokeOpacity="0.7" strokeWidth="1.4" />
        <rect x={x + 10} y={top + 14} width="7" height={bottom - top - 40} rx="3.5" fill="#fff" opacity="0.35" />
      </g>

      {/* WAX */}
      <g {...partProps("WAX")}>
        {ring("WAX", { x: x + 7, y: top + 6, w: W - 14, h: bottom - top - 16, rx: 14 })}
        <path d={`M${x + 7} ${top + 12} V${bottom - 22} Q${x + 7} ${bottom - 9} ${x + 22} ${bottom - 9} H${x + W - 22} Q${x + W - 7} ${bottom - 9} ${x + W - 7} ${bottom - 22} V${top + 12} Z`} fill={`url(#${id}-wax)`} />
        <ellipse cx={CX} cy={top + 12} rx={W / 2 - 7} ry="8.5" fill={p.wax} stroke={p.waxShadow} />
      </g>

      {/* FRAGRANCE: oil droplets that are blended into the wax */}
      <g {...partProps("FRAGRANCE")} >
        {ring("FRAGRANCE", { x: CX - 46, y: top - 4, w: 92, h: 38, rx: 18 })}
        <g opacity={0.35 + e * 0.65}>
          {[[-30, 22, 7], [-10, 12, 9], [12, 20, 6.5], [30, 10, 8], [0, 28, 5]].map(([dx, dy, r], i) => (
            <path key={i} d={`M${CX + dx} ${top + dy - r * 1.6} C${CX + dx + r} ${top + dy - r * 0.4} ${CX + dx + r} ${top + dy + r} ${CX + dx} ${top + dy + r} C${CX + dx - r} ${top + dy + r} ${CX + dx - r} ${top + dy - r * 0.4} ${CX + dx} ${top + dy - r * 1.6} Z`} fill={i % 2 ? p.accent : "#C79A63"} opacity="0.85" />
          ))}
        </g>
      </g>

      {/* WICK */}
      <g {...partProps("WICK")}>
        {(wide ? [CX - 34, CX + 34] : [CX]).map((wx) => (
          <g key={wx}>
            {ring("WICK", { x: wx - 8, y: top - 34, w: 16, h: 56, rx: 6 })}
            <path d={`M${wx} ${top + 18} V${top - 22} q1 -6 -2 -10`} stroke="#3B2F35" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            <rect x={wx - 6} y={top + 16} width="12" height="4" rx="1.5" fill="#9B9389" />
          </g>
        ))}
      </g>

      {/* LID */}
      <g {...partProps("LID")}>
        {ring("LID", { x: x - 4, y: top - 26, w: W + 8, h: 24, rx: 10 })}
        <path d={`M${x - 4} ${top - 16} V${top - 8} Q${CX} ${top + 4} ${x + W + 4} ${top - 8} V${top - 16} Z`} fill={`url(#${id}-lid)`} />
        <ellipse cx={CX} cy={top - 16} rx={W / 2 + 4} ry="9.5" fill="#E2C49D" stroke="#B88B5E" strokeWidth="0.8" />
        <ellipse cx={CX} cy={top - 16} rx={W / 2 - 14} ry="6" fill="none" stroke="#B88B5E" strokeOpacity="0.5" />
      </g>

      {/* LABEL (front of the glass) */}
      <g {...partProps("LABEL")}>
        {ring("LABEL", { x: x + 18, y: 270, w: W - 36, h: 74, rx: 3 })}
        <rect x={x + 18} y={270} width={W - 36} height={74} rx="3" fill={p.label_} stroke={p.accent} strokeOpacity="0.4" />
        <text x={CX} y={304} textAnchor="middle" fontFamily="var(--font-display)" fontSize="14" fill={p.ink}>Sweet U</text>
        <text x={CX} y={320} textAnchor="middle" fontFamily="var(--font-sans)" fontSize="5.5" letterSpacing="2" fill={p.ink} opacity="0.7">CANDLES</text>
        {productName && <text x={CX} y={334} textAnchor="middle" fontFamily="var(--font-display)" fontSize={Math.min(11, 125 / productName.length)} fill={p.ink}>{productName}</text>}
      </g>

      {/* Leader labels appear as the candle opens */}
      {showLabels &&
        CANDLE_COMPONENTS.map((c) => {
          const pos = labelPositions[c];
          const o = offset(c);
          const left = pos.x < CX;
          const text = labelText(c);
          return (
            <g key={`label-${c}`} transform={`translate(${o.x * (c === "LABEL" ? 1 : 0)} ${o.y})`} opacity={Math.max(0, (e - 0.55) / 0.45)} style={{ pointerEvents: "none" }}>
              <line x1={left ? pos.x + 6 : pos.x - 6} y1={pos.y - 4} x2={pos.edge} y2={pos.y - 4} stroke="#2B2230" strokeOpacity="0.25" strokeWidth="0.8" />
              <text x={pos.x} y={pos.y} textAnchor={left ? "end" : "start"} fontFamily="var(--font-sans)" fontSize="11.5" fontWeight="600" fill={highlightedId === c ? "#8A6232" : "#2B2230"}>
                {COMPONENT_LABELS[c]}
              </text>
              {text && (
                <text x={pos.x} y={pos.y + 14} textAnchor={left ? "end" : "start"} fontFamily="var(--font-sans)" fontSize="10" fill="#5C5160">
                  {text}
                </text>
              )}
              {warningIds.includes(c) && (
                <circle cx={left ? pos.x + 8 : pos.x - 8} cy={pos.y - 4} r="3.5" fill="#C79A63" />
              )}
            </g>
          );
        })}
    </svg>
  );
}
