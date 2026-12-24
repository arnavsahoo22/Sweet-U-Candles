# Testing

| Command | What it runs | Result at hand-off |
| --- | --- | --- |
| `npm run typecheck` | TypeScript in strict mode, whole project | No errors |
| `npm run lint` | ESLint (Next.js rules) | No errors, no warnings |
| `npm test` | 99 unit tests (Vitest) | 99 passed |
| `npm run build` | Production build, 36 routes | Succeeds |
| `npm run test:e2e` | 20 browser flows (Playwright, Chromium) | 20 passed |

`npm run check` runs type-check, lint and unit tests together.

## Unit tests (`tests/unit/`)

They cover the pure logic in `src/lib/domain/`, where every business rule lives.

| File | Covers |
| --- | --- |
| `fragrance.test.ts` | Profile normalization, the compatibility formula and its bounds, blend profiles, percentages that always total 100, ScentDNA aggregation and tampered answers |
| `blend.test.ts` | Slider rebalancing, locks, bounds, add and remove, largest-remainder rounding, blend validation, recipe search (exact match, stock, ingredient limit, determinism), descriptions |
| `commerce.test.ts` | Half-up rounding, order totals, delivery threshold, tax on the discounted amount, custom pricing, every promotion rule, budget mode |
| `operations.test.ts` | Cost breakdown, capacity and limiting material, unit conversion, inventory restoration, forecasting weights, weekly buckets, outlier capping, backtest without future data, restock planning, Smart CRM consent and threshold rules, the order state machine, catalog search |
| `admin.test.ts` | Sales metrics and net-sales definition, comparison periods, chart buckets, product and family performance, CSV quoting and formula protection, customer segments and spend, promotion status labels and descriptions |
| `lab.test.ts` | Pour timing and the liquid color and level in the Scent Lab |
| `journey.test.ts` | Home's scroll timing, frame order and preloading, shop layout choice |
| `scent-leads.test.ts` | The ScentDNA email list and who agreed to be contacted |

## End-to-end tests (`tests/e2e/`)

The flows run against a real production build and a **separate database** (`prisma/e2e.db`),
which `scripts/e2e-server.mjs` migrates and reseeds before each run. The demo database is never
touched. Tests run one at a time because several of them change shared data (stock, orders,
campaigns).

The presentation flow runs via `npm run test:demo` on loopback port 3310. Its server uses
`.presentation-test/`, so the test can reset data without touching either the regular
development database or the presentation instance. Set `PLAYWRIGHT_CHANNEL=chrome` to use
an installed Google Chrome instead of Playwright's bundled Chromium.

| # | Flow | File |
| --- | --- | --- |
| 1 | Register, sign out, wrong password refused, sign in | `01-storefront` |
| 2 | Search, family filter, result counts | `01-storefront` |
| 3 | Signed-in checkout with simulated payment; receipt PDF | `01-storefront` |
| 4 | ScentDNA questionnaire (keyboard path) → profile and six matches | `01-storefront` |
| 4b | Leaving a name and email with the result is confirmed; the marketing box starts empty | `01-storefront` |
| 5 | "Create my scent" imports the profile into the Scent Lab | `01-storefront` |
| 6 | Name and price a custom blend, add it to the cart | `01-storefront` |
| 7 | Check out the custom blend | `01-storefront` |
| 8 | Admin opens an order: details, profitability, invoice PDF | `02-operations` |
| 9 | Admin confirms an order; the customer's tracking page shows it | `02-operations` |
| 10 | Placing an order reserves stock (reserved +1, available −1, on hand unchanged) | `02-operations` |
| 11 | Customer cancels; stock returns exactly to where it started; admin list shows Cancelled | `02-operations` |
| 12 | Publishing a draft makes it appear in the shop (404 before) | `03-admin` |
| 13 | Cost simulation: price changes margin, labor changes cost, Reset restores | `03-admin` |
| 14 | Forecast shows backtest error and a restock plan | `03-admin` |
| 15 | Smart CRM: threshold changes the audience, non-consenting customers excluded, campaign recorded | `03-admin` |
| 16 | New promotion applies at the cart, then is refused once paused | `03-admin` |
| 17 | Report export: CSV (header, rows, attachment) and PDF | `03-admin` |
| 17b | The email list shows quiz sign-ups and keeps out people who did not agree to marketing | `03-admin` |
| 18 | Guests and customers are kept out of admin pages and the admin API | `04-access` |
| 19 | The production build ignores the Demo Mode activation keys | `04-access` |

### Running them

```bash
npm run build                        # once, or after code changes
npx playwright install chromium      # first time only
npm run test:e2e
npx playwright show-report           # HTML report, with traces for any failure
```

The test server uses port 3200; set `E2E_PORT` to change it.

## Visual checks

Pages were reviewed in a real browser at 1440 × 900 (desktop), 1280 × 800 (laptop) and
390 × 844 (phone). A script also measured every storefront and admin page at phone and laptop
widths to confirm nothing scrolls sideways and every table column is visible.
`scripts/screenshot.mjs` captures any page, optionally signed in as a demo account.
