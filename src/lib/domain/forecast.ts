// Demand forecasting: an explainable weighted moving average over weekly unit sales.
//
//   forecast = 0.5 × mostRecentWeek + 0.3 × previousWeek + 0.2 × weekBeforeThat
//
// Steps
//   1. Bucket sales into complete calendar weeks (Monday 00:00 UTC). Weeks with no sales are 0.
//      The current, unfinished week is excluded so it cannot drag the forecast down.
//   2. Dampen outliers: a week above median + 3 × MAD (median absolute deviation) is capped to
//      that limit, so one unusually large order does not dominate the next forecast.
//   3. Forecast week by week. For later weeks the forecast itself is fed back in as the
//      "most recent" value (a recursive forecast), which is standard for moving averages.
//   4. Backtest: re-run the method at every past week using only the three weeks BEFORE it
//      (never future data) and report the mean absolute error.
// Forecasts are never negative.

export const WMA_WEIGHTS = [0.2, 0.3, 0.5] as const; // oldest → newest
const DAY_MS = 86_400_000;
const WEEK_MS = 7 * DAY_MS;

export function startOfWeekUTC(date: Date): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0 = Sunday
  const diff = (day + 6) % 7; // days since Monday
  return new Date(d.getTime() - diff * DAY_MS);
}

export interface SalePoint {
  date: Date;
  quantity: number;
}

export interface WeeklySeries {
  weekStarts: Date[];
  values: number[];
}

/** Complete weeks from `firstWeek` up to (but not including) the week containing `now`. */
export function bucketWeekly(sales: SalePoint[], firstDate: Date, now: Date): WeeklySeries {
  const first = startOfWeekUTC(firstDate);
  const current = startOfWeekUTC(now);
  const weekStarts: Date[] = [];
  for (let t = first.getTime(); t < current.getTime(); t += WEEK_MS) weekStarts.push(new Date(t));
  const values = weekStarts.map(() => 0);
  for (const sale of sales) {
    const index = Math.floor((startOfWeekUTC(sale.date).getTime() - first.getTime()) / WEEK_MS);
    if (index >= 0 && index < values.length) values[index] += Math.max(0, sale.quantity);
  }
  return { weekStarts, values };
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function dampenOutliers(values: number[]): { values: number[]; cappedIndexes: number[]; cap: number | null } {
  if (values.length < 4) return { values: [...values], cappedIndexes: [], cap: null };
  const med = median(values);
  const mad = median(values.map((v) => Math.abs(v - med)));
  if (mad === 0) return { values: [...values], cappedIndexes: [], cap: null };
  const cap = med + 3 * mad;
  const cappedIndexes: number[] = [];
  const result = values.map((v, i) => {
    if (v > cap) {
      cappedIndexes.push(i);
      return cap;
    }
    return v;
  });
  return { values: result, cappedIndexes, cap };
}

/** One-step forecast from the most recent observations (up to three, newest last). */
export function weightedMovingAverage(recent: number[]): number | null {
  const window = recent.slice(-3);
  if (window.length === 0) return null;
  const weights = WMA_WEIGHTS.slice(3 - window.length); // keep the newest weights
  const weightSum = weights.reduce((a, b) => a + b, 0);
  const value = window.reduce((sum, v, i) => sum + v * weights[i], 0) / weightSum;
  return Math.max(0, value);
}

export function forecastAhead(history: number[], horizon: number): number[] {
  const working = [...history];
  const out: number[] = [];
  for (let i = 0; i < horizon; i++) {
    const next = weightedMovingAverage(working) ?? 0;
    out.push(next);
    working.push(next);
  }
  return out;
}

export interface BacktestResult {
  points: { index: number; actual: number; predicted: number }[];
  meanAbsoluteError: number;
  /** Σ|error| ÷ Σ actual — robust to weeks with zero sales, unlike MAPE. Null when Σ actual = 0. */
  weightedAbsolutePercentError: number | null;
}

/** Rolling-origin backtest: week t is predicted only from weeks t-3, t-2 and t-1. */
export function backtest(history: number[]): BacktestResult | null {
  if (history.length < 4) return null;
  const points: BacktestResult["points"] = [];
  for (let t = 3; t < history.length; t++) {
    const predicted = weightedMovingAverage(history.slice(t - 3, t)) ?? 0;
    points.push({ index: t, actual: history[t], predicted });
  }
  const absErrors = points.map((p) => Math.abs(p.actual - p.predicted));
  const totalActual = points.reduce((s, p) => s + p.actual, 0);
  return {
    points,
    meanAbsoluteError: absErrors.reduce((a, b) => a + b, 0) / points.length,
    weightedAbsolutePercentError: totalActual > 0 ? absErrors.reduce((a, b) => a + b, 0) / totalActual : null,
  };
}

export type ForecastQuality = "OK" | "LIMITED_HISTORY" | "NEW_PRODUCT" | "NO_SALES";

export interface RestockInputs {
  available: number;
  weeklyForecast: number[];
  leadTimeDays: number;
  safetyStockWeeks: number;
  now: Date;
}

export interface RestockPlan {
  expectedUnits: number;
  projectedRemaining: number;
  stockoutDate: Date | null;
  reorderDate: Date | null;
  reorderPoint: number;
  safetyStockUnits: number;
  recommendedQuantity: number;
  averageWeeklyDemand: number;
}

/**
 * averageWeekly    = mean of the forecast weeks
 * safetyStock      = ceil(safetyStockWeeks × averageWeekly)
 * reorderPoint     = ceil(averageWeekly × leadTimeDays / 7 + safetyStock)
 * recommendedQty   = max(0, ceil(expected demand over the horizon + safetyStock − available))
 * stockoutDate     = the day cumulative forecast demand exceeds available stock (interpolated)
 * reorderDate      = the day projected stock falls to the reorder point (today if already below)
 */
export function planRestock(input: RestockInputs): RestockPlan {
  const weeks = input.weeklyForecast;
  const expected = weeks.reduce((a, b) => a + b, 0);
  const averageWeekly = weeks.length ? expected / weeks.length : 0;
  const safetyStockUnits = Math.ceil(input.safetyStockWeeks * averageWeekly);
  const reorderPoint = Math.ceil((averageWeekly * input.leadTimeDays) / 7 + safetyStockUnits);
  const recommendedQuantity = Math.max(0, Math.ceil(expected + safetyStockUnits - input.available));

  const dateWhenStockReaches = (level: number): Date | null => {
    let stock = input.available;
    if (stock <= level) return new Date(input.now);
    for (let w = 0; w < weeks.length; w++) {
      const demand = weeks[w];
      if (demand > 0 && stock - demand <= level) {
        const fraction = (stock - level) / demand;
        return new Date(input.now.getTime() + (w + fraction) * WEEK_MS);
      }
      stock -= demand;
    }
    return null;
  };

  const stockoutDate = averageWeekly > 0 ? dateWhenStockReaches(0) : null;
  const reorderMoment = averageWeekly > 0 ? dateWhenStockReaches(reorderPoint) : null;
  return {
    expectedUnits: expected,
    projectedRemaining: Math.max(0, input.available - expected),
    stockoutDate: input.available <= 0 ? new Date(input.now) : stockoutDate,
    reorderDate: reorderMoment,
    reorderPoint,
    safetyStockUnits,
    recommendedQuantity,
    averageWeeklyDemand: averageWeekly,
  };
}

export interface ProductForecast {
  quality: ForecastQuality;
  history: WeeklySeries;
  dampened: number[];
  cappedIndexes: number[];
  forecast: number[];
  backtest: BacktestResult | null;
}

/** Full pipeline for one product. `firstAvailable` is when the product could first be bought. */
export function forecastProduct(sales: SalePoint[], firstAvailable: Date, now: Date, horizonWeeks: number): ProductForecast {
  const history = bucketWeekly(sales, firstAvailable, now);
  const { values: dampened, cappedIndexes } = dampenOutliers(history.values);
  let quality: ForecastQuality = "OK";
  if (history.values.length === 0) quality = "NEW_PRODUCT";
  else if (history.values.every((v) => v === 0)) quality = "NO_SALES";
  else if (history.values.length < 3) quality = "LIMITED_HISTORY";
  const forecast = quality === "NEW_PRODUCT" ? Array(horizonWeeks).fill(0) : forecastAhead(dampened, horizonWeeks);
  return { quality, history, dampened, cappedIndexes, forecast, backtest: backtest(dampened) };
}
