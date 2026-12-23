# Implementation status

Status at hand-off, checked against the master specification. "Done" means built, wired to the
database, and covered by unit tests, browser tests, or a visual check.

## Customer storefront

| Feature | Status | Notes |
| --- | --- | --- |
| Home | Done | A 3D candle that comes apart on scroll and joins the featured candles, then ways into ScentDNA and the Scent Lab |
| Shop | Done | 3D cabinet with a floor per fragrance family; search, family and price filters, sort, result counts, only published products |
| Product page | Done | Scent profile, notes, burn details, stock status, 3D candle to turn, zoom and light |
| ScentDNA questionnaire | Done | Seven questions beside a strand that grows with each answer, keyboard accessible, profile saved to the account, six best matches by the compatibility formula, optional name and email sign-up |
| Scent Lab | Done | A 3D shelf of oils that pour when picked, up to 3 oils, automatic balancing, locks, live price, import from ScentDNA, recipe suggestions within budget |
| Cart and checkout | Done | Guest or signed-in, pickup or delivery, promotion codes, simulated card payment, totals recalculated on the server, double-submit protection |
| Order tracking and receipts | Done | Public tracking by order number, receipt PDF |
| Account | Done | Profile, saved ScentDNA, order history, cancel while Placed or Confirmed, change details while Placed, marketing consent |

## Admin dashboard

The sidebar has exactly five items: Overview, Products, Orders, Analytics, Customers. Settings
and Log out sit in the profile menu.

| Feature | Status | Notes |
| --- | --- | --- |
| Overview | Done | Today's figures, orders needing action, low-stock alerts, recent activity |
| Products: catalog and editor | Done | Draft or published, photos, scent profile, materials recipe |
| Products: cost breakdown | Done | Exploded view of every material, price and labor simulation, production capacity and limiting material |
| Products: inventory | Done | Finished goods (on hand, reserved, available) and raw materials, adjustments with reasons |
| Orders | Done | Filters, status changes that follow the allowed order, invoice PDF, simulated refunds, profitability per order |
| Analytics: sales | Done | Net sales, orders, average order, margin, comparison period, charts with table views |
| Analytics: forecasting | Done | Weighted moving average (0.5 / 0.3 / 0.2), outlier capping, backtest error, four-week restock plan |
| Analytics: reports | Done | Custom date ranges and groupings, CSV and PDF export |
| Customers: directory and detail | Done | Segments, sort, search, order history, campaigns received |
| Customers: Smart CRM | Done | Pick a candle, set a match threshold, customers without marketing consent are always excluded, campaign recorded (no email sent) |
| Customers: promotions | Done | Percent or fixed, minimum spend, single product, dates, usage limits, pause and resume |
| Settings | Done | Business details, pickup and delivery, tax, stock thresholds, custom candle pricing and materials |

## 3D

The five main storefront pages run on one shared 3D canvas, with a flat version of each for browsers
without WebGL. The label on the candle is a placeholder until the final artwork arrives.
`ASSET_INTEGRATION.md` explains how the scenes work and how to replace a model or the label.

## Not built, as the specification asked

Chatbot, Gift Box Builder, physical customization, the admin's extra 3D scenes (order inspector,
forecasting candles, CRM visuals), production dashboard, component substitution,
packaging optimizer, real payments, real email, external AI.

## Known limitations

- **Payments, refunds and campaigns are simulated.** No card is charged and no email is sent.
  The screens say so.
- **No password reset or email verification**, because there is no email service.
- **Login throttling is held in memory.** It resets when the server restarts and would not be
  shared between several servers.
- **SQLite allows one writer at a time.** That is fine for one shop. Many simultaneous admins
  would need a server database such as PostgreSQL (Prisma supports the switch).
- **Uploaded photos are stored on the local disk** in `data/uploads`, not in cloud storage.
- **Secure cookies are off by default** so the app works on plain `http://localhost`. Set
  `COOKIE_SECURE=true` when serving over HTTPS.
- **The forecast does not model seasonality.** The weighted moving average follows recent weeks,
  so holiday peaks show up only after they begin.
- **Time zones:** forecast weeks are counted in UTC, while promotion start and end dates use the
  server's local time. Near midnight this can differ by a day.
- **Accessibility** was built in (keyboard paths, labels, contrast, reduced motion, table views
  for charts) but has not had a formal audit with a screen reader.

## Decisions made without guidance

- **Library versions:** pinned to recent stable releases (Next.js 15, Prisma 6, Zod 3,
  Recharts 2) rather than the newest major versions, for fewer surprises.
- **Separate test database:** browser tests reset their own copy, so the demo data is never
  disturbed.
- **Demo data realism:** customers have join dates before their first order and different
  buying habits (occasional, regular, loyal), so segments, the CRM and forecasts have
  something real to work with.
- **Smart CRM default threshold is 70%.** At 75% the demo audience was too small to show
  how the tool works.
- **Admin background:** a near-white surface instead of the storefront's pink gradient, so tables
  and charts read clearly during long working sessions. The storefront keeps the full brand
  palette.
- **Charts** use the brand's purple and amber shades with labels, rather than many unrelated
  colours, and each chart has a table view.
- **Fonts are self-hosted**, so the site works with no internet connection.
- **Visual checks** were done with automated browser screenshots at desktop, laptop and phone
  sizes.
