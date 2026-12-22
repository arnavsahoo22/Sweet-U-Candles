import { getPreset } from "@/lib/catalog/candle-presets";
import type { CandleVessel } from "./types";

interface Props {
  presetKey: string;
  vessel?: CandleVessel;
  name?: string;
  lit?: boolean;
  /** Rotation around the vertical axis in radians; moves the label and highlights (2.5D turn). */
  rotation?: number;
  className?: string;
  title?: string;
}

const GEOMETRY: Record<CandleVessel, { x: number; w: number; top: number; bottom: number; radius: number; wicks: number[]; labelY: number; labelH: number }> = {
  classic: { x: 52, w: 136, top: 100, bottom: 262, radius: 22, wicks: [120], labelY: 152, labelH: 72 },
  grand: { x: 30, w: 180, top: 116, bottom: 262, radius: 26, wicks: [96, 144], labelY: 160, labelH: 70 },
  tin: { x: 40, w: 160, top: 176, bottom: 262, radius: 12, wicks: [120], labelY: 196, labelH: 46 },
};

/**
 * Parametric jar-candle illustration (SVG). Server-renderable, scales to any size, and serves as
 * the product "photograph" until real imagery or the 3D model is supplied.
 */
export function CandleIllustration({ presetKey, vessel = "classic", name, lit = true, rotation = 0, className, title }: Props) {
  const p = getPreset(presetKey);
  const g = GEOMETRY[vessel];
  const id = `c-${p.key}-${vessel}`;
  const cx = g.x + g.w / 2;
  const isTin = vessel === "tin";
  // Label wraps around the cylinder: its center moves with sin(rotation) and it narrows with cos.
  const facing = Math.cos(rotation);
  const labelW = g.w * 0.72;
  const round = (n: number) => Math.round(n * 100) / 100; // identical markup on server and client
  const labelCenter = round(cx + Math.sin(rotation) * (g.w * 0.36));
  const labelScale = round(Math.max(0, facing));
  const highlightX = round(g.x + 10 + ((Math.sin(rotation + 0.6) + 1) / 2) * (g.w * 0.18));
  const waxY = g.top + 6;
  const fontSize = name && name.length > 14 ? 11 : 13;
  return (
    <svg viewBox="0 0 240 300" className={className} role="img" aria-label={title ?? (name ? `${name} candle` : "Candle")}>
      <defs>
        <linearGradient id={`${id}-glass`} x1="0" x2="1" y1="0" y2="0">
          {isTin ? (
            <>
              <stop offset="0" stopColor="#8f8a86" />
              <stop offset="0.2" stopColor="#e8e2da" />
              <stop offset="0.5" stopColor="#b9b2aa" />
              <stop offset="0.85" stopColor="#e1dbd2" />
              <stop offset="1" stopColor="#8a847e" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor={p.glass} stopOpacity="0.98" />
              <stop offset="0.22" stopColor={p.glass} stopOpacity="0.78" />
              <stop offset="0.6" stopColor={p.glass} stopOpacity="0.92" />
              <stop offset="1" stopColor={p.glass} />
            </>
          )}
        </linearGradient>
        <linearGradient id={`${id}-shade`} x1="0" x2="1">
          <stop offset="0" stopColor="#000" stopOpacity="0.18" />
          <stop offset="0.35" stopColor="#000" stopOpacity="0" />
          <stop offset="0.75" stopColor="#000" stopOpacity="0.04" />
          <stop offset="1" stopColor="#000" stopOpacity="0.26" />
        </linearGradient>
        <radialGradient id={`${id}-wax`} cx="0.5" cy="0.4" r="0.7">
          <stop offset="0" stopColor={p.wax} />
          <stop offset="1" stopColor={p.waxShadow} />
        </radialGradient>
        <radialGradient id={`${id}-glow`}>
          <stop offset="0" stopColor="#F6D9A6" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#E9B978" stopOpacity="0.22" />
          <stop offset="1" stopColor="#E9B978" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`${id}-flame`} x1="0" x2="0" y1="1" y2="0">
          <stop offset="0" stopColor="#FFF8EA" />
          <stop offset="0.45" stopColor="#F7D79B" />
          <stop offset="1" stopColor="#D9954A" />
        </linearGradient>
        <filter id={`${id}-soft`} x="-20%" y="-50%" width="140%" height="200%">
          <feGaussianBlur stdDeviation="4" />
        </filter>
        <clipPath id={`${id}-body`}>
          <path d={bodyPath(g)} />
        </clipPath>
      </defs>

      <ellipse cx={cx} cy={g.bottom + 6} rx={g.w * 0.52} ry="8" fill="#2B2230" opacity="0.16" filter={`url(#${id}-soft)`} />

      {lit && g.wicks.map((wx) => <circle key={`glow-${wx}`} cx={wx} cy={g.top - 30} r="58" fill={`url(#${id}-glow)`} className="flame-glow" />)}

      <path d={bodyPath(g)} fill={`url(#${id}-glass)`} />
      <g clipPath={`url(#${id}-body)`}>
        {!isTin && <rect x={g.x} y={waxY + 6} width={g.w} height={g.bottom - waxY} fill={p.wax} opacity="0.16" />}
        <rect x={g.x} y={g.top} width={g.w} height={g.bottom - g.top} fill={`url(#${id}-shade)`} />
        {labelScale > 0.02 && (
          <g transform={`translate(${labelCenter} ${g.labelY + g.labelH / 2}) scale(${labelScale} 1)`}>
            <rect x={-labelW / 2} y={-g.labelH / 2} width={labelW} height={g.labelH} rx="2.5" fill={p.label_} />
            <rect x={-labelW / 2 + 5} y={-g.labelH / 2 + 5} width={labelW - 10} height={g.labelH - 10} rx="1.5" fill="none" stroke={p.accent} strokeOpacity="0.55" strokeWidth="0.6" />
            {!isTin && (
              <path d="M-7 -19 q7 -9 14 0 M0 -19 v-7 M-4 -24 q4 -2 4 -2 q0 0 4 2" fill="none" stroke={p.accent} strokeWidth="0.9" strokeLinecap="round" />
            )}
            {name && (
              <text y={isTin ? 4 : 3} textAnchor="middle" fontFamily="var(--font-display)" fontSize={isTin ? 10 : fontSize} fill={p.ink}>
                {name}
              </text>
            )}
            <text y={isTin ? 15 : 19} textAnchor="middle" fontFamily="var(--font-sans)" fontSize="4.6" letterSpacing="1.6" fill={p.ink} opacity="0.75">
              SWEET U CANDLES
            </text>
          </g>
        )}
        <rect x={highlightX} y={g.top + 10} width="8" height={g.bottom - g.top - 28} rx="4" fill="#fff" opacity={isTin ? 0.35 : 0.2} />
        <rect x={highlightX + 12} y={g.top + 16} width="2.5" height={g.bottom - g.top - 44} rx="1.25" fill="#fff" opacity="0.12" />
      </g>

      <ellipse cx={cx} cy={g.top} rx={g.w / 2} ry="9" fill={isTin ? "#cfc8bf" : p.glass} />
      <ellipse cx={cx} cy={waxY} rx={g.w / 2 - 6} ry="7" fill={`url(#${id}-wax)`} />
      <ellipse cx={cx} cy={waxY} rx={g.w / 2 - 6} ry="7" fill="none" stroke={p.waxShadow} strokeWidth="1.2" />
      <ellipse cx={cx} cy={g.top} rx={g.w / 2} ry="9" fill="none" stroke="#fff" strokeOpacity="0.35" strokeWidth="1.2" />

      {g.wicks.map((wx) => (
        <g key={wx}>
          <path d={`M${wx} ${waxY} q-1 -8 1 -15`} stroke="#3B2F35" strokeWidth="2" fill="none" strokeLinecap="round" />
          {lit && (
            <path
              className="flame"
              d={`M${wx + 1} ${waxY - 50} C${wx + 10} ${waxY - 38} ${wx + 13} ${waxY - 28} ${wx + 9} ${waxY - 20} C${wx + 7} ${waxY - 15} ${wx + 4} ${waxY - 13} ${wx + 1} ${waxY - 13} C${wx - 3} ${waxY - 13} ${wx - 7} ${waxY - 16} ${wx - 8} ${waxY - 21} C${wx - 10} ${waxY - 29} ${wx - 6} ${waxY - 39} ${wx + 1} ${waxY - 50} Z`}
              fill={`url(#${id}-flame)`}
            />
          )}
        </g>
      ))}
    </svg>
  );
}

function bodyPath(g: { x: number; w: number; top: number; bottom: number; radius: number }): string {
  const { x, w, top, bottom, radius: r } = g;
  return `M${x} ${top} H${x + w} V${bottom - r} Q${x + w} ${bottom} ${x + w - r} ${bottom} H${x + r} Q${x} ${bottom} ${x} ${bottom - r} Z`;
}
