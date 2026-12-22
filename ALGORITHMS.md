# Algorithms

Every rule below is a pure function in `src/lib/domain/` with unit tests in `tests/unit/`.
Nothing uses external AI or randomness at run time: the same inputs always give the same answer.

## 1. Fragrance profiles

A profile is six non-negative weights, one per family: **floral, woody, sweet, fresh, citrus,
earthy**. Products, Scent Lab ingredients, ScentDNA results and custom blends all use this shape.

**Normalization** (`fragrance.ts → normalizeProfile`): divide each weight by the total so the six
add up to 1. Negative, missing or non-numeric values count as 0. An all-zero profile becomes the
uniform profile (1/6 each) instead of dividing by zero.

**Display percentages** (`profileToPercentages`) use the largest-remainder method, so the shown
whole numbers always add up to exactly 100.

## 2. ScentDNA

The questionnaire has 7 questions across the six families, each with 4 picture answers
(`scentdna-questions.ts`). Every answer carries a weight vector, for example a rainy forest walk
weighs mostly fresh and earthy.

```
profile = normalize( Σ vector(selected answer) )
```

Unanswered or unrecognised answers are skipped (`scentdna.ts → aggregateAnswers`). Answers are
checked against the question list before saving, so a tampered request cannot inject weights.
The written explanation comes from fixed templates keyed by the dominant families.

**Dominant families:** the strongest family, plus any other family at least 75% as strong
(and above 15% share), up to two.

## 3. Compatibility (matching)

```
compatibility(a, b) = 100 × (1 − 0.5 × Σ |a[i] − b[i]|)       a, b normalized
```

For normalized profiles the summed difference runs from 0 (identical) to 2 (no overlap), so the
score runs from 100 to 0. It is a heuristic preference score, not a prediction of satisfaction.

**Discover My Matches** (`catalog-search.ts → rankMatches`) sorts candles by compatibility, moves
sold-out candles to the end, and flags candles above the shopper's remaining budget.

## 4. Shop search

Per query word (`catalog-search.ts → relevanceScore`): +6 exact word in the name, +4 partial
match in the name, +3 a fragrance note, +2 the family, +1 the description. A product must match
every word somewhere. Filters (family, price range, size, in stock, minimum match, fits budget)
apply before sorting by relevance, price (either direction), popularity, newest or ScentDNA match.

## 5. Scent Lab blending

A blend is up to 3 ingredients (configurable 1–3) with whole-number percentages that **always
total 100**.

**Moving one slider** (`balancing.ts → setProportion`): the change is absorbed by the other
**unlocked** ingredients in proportion to their current shares, keeping each inside its own
minimum and maximum. If the locks and bounds leave nowhere for the change to go, the request is
clamped to what is possible. Results are rounded with largest remainder so the integers still
sum to 100.

**Adding** gives the new ingredient an equal share taken from the unlocked ingredients.
**Removing** returns its share to the others (unlocked first; if all are locked, they are
unlocked so the blend stays valid).

**Stock limit per ingredient** (`inventory.ts → stockLimitedMaxPct`): one candle uses
`waxGrams × fragranceLoad` grams of oil (200 g × 8% = 16 g by default), so an ingredient can
take at most `floor(oilInStock / 16 g × 100)` percent of the blend, capped at its own maximum.

**Validation** (`validateBlend`) runs in the browser and again on the server: known, active,
in-stock ingredients only; no duplicates; within bounds; total exactly 100.

## 6. Recipe from ScentDNA ("Create My Scent")

`recipe.ts → generateRecipe` searches exhaustively, which is fast because the space is small:

1. Keep ingredients that are active and have enough oil for one candle.
2. Try every group of 1, 2 or 3 ingredients.
3. For each group, try every split in 5% steps within each ingredient's bounds.
4. `score = compatibility(blendProfile, ScentDNA) − 0.5 × premium in dollars`
5. Keep the best; ties prefer fewer ingredients, then the cheaper blend.

`blendProfile = normalize( Σ share × ingredientProfile )`. With 15 oils this checks about
70,000 candidate blends in milliseconds.

## 7. Blend descriptions

`description.ts → describeBlend` builds the text from rules. The opening adjective comes from
the blend's dominant family. The lead ingredient is "-forward" at 45% or more, otherwise the blend
is "evenly balanced". The second ingredient is "balanced by" at 25% or more, otherwise "with a
touch of"; a small third ingredient becomes "subtle … undertones". A second sentence describes the
mood of the one or two dominant families. The same blend always gets the same description.

## 8. Pricing and checkout totals

```
custom price   = base price + Σ (share × ingredient premium)       base $34.00 by default
subtotal       = Σ unit price × quantity
discount       = promotion applied to the eligible subtotal (never more than it)
taxable        = subtotal − discount
delivery fee   = fee if delivery and taxable < free-delivery threshold, else 0
tax            = round_half_up(taxable × tax rate)                 delivery is not taxed
total          = taxable + tax + delivery fee
```

All amounts are integer cents (`pricing.ts → computeOrderTotals`). The cart, checkout, the
budget panel and the server all call this same function.

**Promotions** (`evaluatePromotion`) are checked in a fixed order so the shopper gets the most
useful reason: active → started → not expired → under usage limit → minimum subtotal met →
eligible product present. Cancelled orders give their use back.

**Budget mode** (`budget.ts`): the shopper sets a ceiling; "remaining" is the ceiling minus the
cart's full estimated total, and the cost of adding an item is measured as the change in that
total, so tax and delivery thresholds are counted correctly.

## 9. Cost breakdown and capacity

```
material cost        = Σ quantity per candle × unit cost       (micro-dollars, converted once)
manufacturing cost   = material cost + labor + overhead
gross profit / unit  = selling price − manufacturing cost
gross margin         = gross profit / selling price
recommended price    = manufacturing cost / (1 − target margin)
capacity             = min over materials of floor(stock on hand / quantity per candle)
limiting material    = the material that gives that minimum
```

`costing.ts`. Margins and prices are undefined (shown as "—") when the price is 0 or the target
margin is 100% or more, rather than dividing by zero. The admin's what-if simulation runs the
same function on edited numbers and saves only when confirmed.

## 10. Sales analytics

```
net sales     = subtotal − discount − refunded, floored at 0 per order
gross profit  = net sales − cost of goods (snapshot taken when the order was placed)
gross margin  = gross profit / net sales
average order = net sales / orders
```

Cancelled orders are excluded from every figure (`analytics.ts`). A period is compared with
the equally long period immediately before it. Charts use daily, weekly (Monday start) or
monthly buckets depending on the range, with empty buckets shown as zero.

## 11. Demand forecasting

`forecast.ts`, per product, on weekly units sold:

1. **Bucket** sales into complete weeks (Monday 00:00 UTC). The current unfinished week is left
   out so it cannot drag the forecast down. Weeks with no sales count as 0.
2. **Dampen outliers:** a week above `median + 3 × MAD` (median absolute deviation) is capped at
   that limit, so one large gift order does not dominate.
3. **Forecast** with a weighted moving average:
   `next week = 0.5 × last week + 0.3 × the week before + 0.2 × the week before that`.
   Later weeks feed the forecast back in (a recursive forecast). Forecasts are never negative.
4. **Backtest:** at every past week, predict it from only the three weeks before it and compare
   with what actually sold. Reports mean absolute error (MAE, in candles per week) and weighted
   absolute percent error (WAPE = Σ|error| / Σ actual).
5. **Quality label:** new product (no history), no sales, limited history (under 3 weeks) or OK.

**Restock plan** (`planRestock`), horizon 4 weeks:

```
average weekly    = mean of the forecast weeks
safety stock      = ceil(safety weeks × average weekly)                  1 week by default
reorder point     = ceil(average weekly × lead time days / 7 + safety stock)   7 days by default
recommended make  = max(0, ceil(forecast demand over horizon + safety stock − available))
stock-out date    = the day cumulative forecast demand passes available stock
reorder date      = the day projected stock reaches the reorder point (today if already below)
```

**Raw materials:** forecast units per product × each size's share of recent sales × bill of
materials, plus forecast custom blends × the materials of an average historical blend. Counted
materials (jars, wicks, lids, labels) are rounded up to whole units.

## 12. Smart CRM

`crm.ts → buildAudience`. A customer can be included only if **all** of these hold:

1. they opted in to marketing,
2. they have not unsubscribed since,
3. they have a saved ScentDNA profile,
4. their compatibility with the chosen candle is at or above the threshold (0–100).

Everyone else is counted by the reason they were left out. The audience is rebuilt on the
server when a campaign is recorded, so the browser cannot add recipients. Messages fill
`{firstName}`, `{productName}`, `{match}` and `{code}`. Sending is simulated: the campaign and its
recipients are recorded, and no email leaves the system.

## 13. Customer directory

`customers.ts`. Lifetime spend is the total paid on orders that were not cancelled, minus
refunds. Segments: **repeat** (2+ orders), **new** (joined in the last 30 days), **lapsed**
(has ordered, but not in 60 days), **has ScentDNA**, **can be marketed to** (opted in and not
unsubscribed).

## 14. CSV export

`csv.ts`. RFC 4180 quoting (fields containing commas, quotes or line breaks are quoted, with
quotes doubled), CRLF line endings and a UTF-8 byte order mark so Excel opens it correctly.
Text beginning with `=`, `+`, `-`, `@`, tab or carriage return gets a leading apostrophe so a
spreadsheet treats it as text, not a formula. Numbers stay numeric.
