import { DIMENSION_COLORS, DIMENSION_LABELS, SCENT_DIMENSIONS } from "@/lib/domain/constants";
import { profileToPercentages, type ScentProfile } from "@/lib/domain/fragrance";
import { cn } from "@/lib/cn";

/**
 * Fragrance distribution as a petal (radial) diagram: six petals, one per family, each petal's
 * length proportional to that family's share. Includes an accessible table fallback.
 */
export function ProfilePetals({ profile, className, tone = "light", compareTo, labels = true }: { profile: ScentProfile; className?: string; tone?: "light" | "dark"; compareTo?: ScentProfile | null; labels?: boolean }) {
  const pct = profileToPercentages(profile);
  const max = Math.max(...SCENT_DIMENSIONS.map((d) => pct[d]), 1);
  const cx = 160;
  const cy = 160;
  const petal = (value: number, i: number, scaleMax: number) => {
    const angle = (i / SCENT_DIMENSIONS.length) * Math.PI * 2 - Math.PI / 2;
    const length = 26 + (value / scaleMax) * 104;
    const width = 0.42;
    const tip = { x: cx + Math.cos(angle) * length, y: cy + Math.sin(angle) * length };
    const c1 = { x: cx + Math.cos(angle - width) * length * 0.62, y: cy + Math.sin(angle - width) * length * 0.62 };
    const c2 = { x: cx + Math.cos(angle + width) * length * 0.62, y: cy + Math.sin(angle + width) * length * 0.62 };
    // Rounded so server and browser produce identical markup (trig results can differ in the last digit).
    const r = (n: number) => Math.round(n * 100) / 100;
    return `M${cx} ${cy} Q${r(c1.x)} ${r(c1.y)} ${r(tip.x)} ${r(tip.y)} Q${r(c2.x)} ${r(c2.y)} ${cx} ${cy} Z`;
  };
  const comparePct = compareTo ? profileToPercentages(compareTo) : null;
  const ink = tone === "dark" ? "#FAF7F2" : "#2B2230";
  return (
    <figure className={cn("relative", className)}>
      <svg viewBox="0 0 320 320" className="h-auto w-full" role="img" aria-label={`Fragrance profile: ${SCENT_DIMENSIONS.map((d) => `${DIMENSION_LABELS[d]} ${pct[d]}%`).join(", ")}`}>
        {[40, 80, 120].map((r) => (
          <circle key={r} cx={cx} cy={cy} r={r} fill="none" stroke={ink} strokeOpacity="0.1" />
        ))}
        {SCENT_DIMENSIONS.map((d, i) => (
          <path key={d} d={petal(pct[d], i, max)} fill={DIMENSION_COLORS[d]} fillOpacity={tone === "dark" ? 0.85 : 0.75} stroke={tone === "dark" ? "#2E1B2A" : "#FAF7F2"} strokeWidth="1.5" style={{ transition: "d 600ms var(--ease-out-expo)" }} />
        ))}
        {comparePct &&
          SCENT_DIMENSIONS.map((d, i) => <path key={`c-${d}`} d={petal(comparePct[d], i, max)} fill="none" stroke={ink} strokeOpacity="0.55" strokeDasharray="3 3" />)}
        <circle cx={cx} cy={cy} r="6" fill={tone === "dark" ? "#C79A63" : "#78506F"} />
        {labels && SCENT_DIMENSIONS.map((d, i) => {
          const angle = (i / SCENT_DIMENSIONS.length) * Math.PI * 2 - Math.PI / 2;
          const x = Math.round((cx + Math.cos(angle) * 146) * 100) / 100;
          const y = Math.round((cy + Math.sin(angle) * 146) * 100) / 100;
          return (
            <g key={`l-${d}`}>
              <text x={x} y={y - 3} textAnchor="middle" fontFamily="var(--font-sans)" fontSize="11" fontWeight="600" fill={ink}>{DIMENSION_LABELS[d]}</text>
              <text x={x} y={y + 11} textAnchor="middle" fontFamily="var(--font-sans)" fontSize="10.5" fill={ink} fillOpacity="0.7">{pct[d]}%</text>
            </g>
          );
        })}
      </svg>
    </figure>
  );
}

/** Horizontal stacked bar of the six families (compact contexts). */
export function ProfileBar({ profile, className, height = 8 }: { profile: ScentProfile; className?: string; height?: number }) {
  const pct = profileToPercentages(profile);
  return (
    <div className={cn("flex w-full overflow-hidden rounded-full", className)} style={{ height }} role="img" aria-label={SCENT_DIMENSIONS.map((d) => `${DIMENSION_LABELS[d]} ${pct[d]}%`).join(", ")}>
      {SCENT_DIMENSIONS.filter((d) => pct[d] > 0).map((d) => (
        <span key={d} style={{ width: `${pct[d]}%`, background: DIMENSION_COLORS[d], transition: "width 400ms var(--ease-out-quart)" }} />
      ))}
    </div>
  );
}

export function ProfileLegend({ profile, className }: { profile: ScentProfile; className?: string }) {
  const pct = profileToPercentages(profile);
  return (
    <ul className={cn("grid grid-cols-3 gap-x-4 gap-y-2 text-xs", className)}>
      {SCENT_DIMENSIONS.map((d) => (
        <li key={d} className="flex items-center gap-2">
          <span className="size-2.5 rounded-full" style={{ background: DIMENSION_COLORS[d] }} aria-hidden />
          <span className="text-ink-muted">{DIMENSION_LABELS[d]}</span>
          <span className="tabular ml-auto font-semibold text-charcoal">{pct[d]}%</span>
        </li>
      ))}
    </ul>
  );
}
