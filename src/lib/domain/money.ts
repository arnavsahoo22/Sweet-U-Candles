// Exact money helpers. All totals are integer cents; fractional values only exist briefly
// inside a calculation and are always resolved with roundHalfUp at a documented point.

/** Rounds to the nearest integer, with .5 always rounding away from zero (deterministic). */
export function roundHalfUp(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const sign = value < 0 ? -1 : 1;
  // The small epsilon protects against binary artifacts such as 2.4999999999 for 2.5.
  return sign * Math.floor(Math.abs(value) + 0.5 + 1e-9);
}

/** Applies a rate expressed in basis points (1 bps = 0.01%) to an amount of cents. */
export function applyBps(cents: number, bps: number): number {
  return roundHalfUp((cents * bps) / 10_000);
}

export function microsToCents(micros: number): number {
  return roundHalfUp(micros / 10_000);
}

export function centsToMicros(cents: number): number {
  return Math.round(cents * 10_000);
}

export function dollarsToCents(dollars: number): number {
  return roundHalfUp(dollars * 100);
}

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const usdWhole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatCents(cents: number): string {
  return usd.format(cents / 100);
}

export function formatCentsWhole(cents: number): string {
  return usdWhole.format(cents / 100);
}

/** Formats a micro-dollar unit cost, keeping extra precision for sub-cent values (e.g. $0.0055). */
export function formatMicros(micros: number): string {
  const dollars = micros / 1_000_000;
  if (dollars >= 0.1) return `$${dollars.toFixed(2)}`;
  return `$${dollars.toFixed(4)}`;
}

/** Parses "12.50" / "$12.50" into cents. Returns null for anything that is not a valid amount. */
export function parseDollarsToCents(input: string): number | null {
  const cleaned = input.trim().replace(/^\$/, "");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return dollarsToCents(Number(cleaned));
}

export function formatPercent(fraction: number, digits = 1): string {
  if (!Number.isFinite(fraction)) return "—";
  return `${(fraction * 100).toFixed(digits)}%`;
}
