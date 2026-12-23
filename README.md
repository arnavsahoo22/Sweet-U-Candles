# Sweet U Candles

A storefront and business management platform for Sweet U Candles, a small-batch, hand-poured
candle business. Built for FBLA Introduction to Programming, 2026–2027.

Two interfaces share one database:

- **Storefront** (`/`): shop with search, filters and budget mode; product details; the
  **ScentDNA** questionnaire, which builds a fragrance profile and matches candles to it;
  the **Scent Lab**, where customers blend up to three fragrance oils into a custom candle;
  cart, checkout with a simulated payment, order tracking, and customer accounts.
- **Business dashboard** (`/admin`): Overview, Products (catalog, editor, cost breakdown,
  inventory), Orders, Analytics (sales, demand forecasting, reports with CSV and PDF export)
  and Customers (directory, Smart CRM, promotions). Settings sit in the profile menu.

Everything runs on one computer with no internet connection, no paid services and no
external AI. Payments, refunds, emails and campaigns are simulated and clearly labelled.

## Run it

Requirements: Node.js 20 or newer (tested on 22.17) and npm.

```bash
npm install
npm run setup     # creates .env, builds the database and loads the demonstration data
npm run dev       # http://localhost:3000
```

For a production build:

```bash
npm run build
npm start         # http://localhost:3000
```

### Demonstration accounts

| Role     | Email                       | Password           |
| -------- | --------------------------- | ------------------ |
| Customer | `customer.demo@example.com` | `SweetCandles2026` |
| Owner    | `admin.demo@example.com`    | `SweetAdmin2026`   |

These are sample accounts created by the seed script. New customer accounts can be
registered from the storefront.

### Reset the demonstration data

```bash
npm run db:reset
```

This rebuilds the database and reloads 31 candles (five on each floor, and one draft), 46 customers and about 30 weeks of
order history. It erases every change made since, including settings. It refuses to run
when `NODE_ENV=production`.

## Checks

```bash
npm run typecheck   # TypeScript, strict mode
npm run lint        # ESLint
npm test            # 99 unit tests (Vitest)
npm run build       # production build
npm run test:e2e    # 20 browser flows (Playwright) against a separate test database
```

The first Playwright run may need `npx playwright install chromium`. See
[TESTING.md](TESTING.md) for what each suite covers.

## Documentation

| File | What it covers |
| --- | --- |
| [ARCHITECTURE.md](ARCHITECTURE.md) | Structure, data model, request flow, security decisions |
| [ALGORITHMS.md](ALGORITHMS.md) | Every formula: ScentDNA, matching, blending, pricing, costing, forecasting, CRM |
| [ASSET_INTEGRATION.md](ASSET_INTEGRATION.md) | How the 3D scenes work, and how to replace a model or the label |
| [TESTING.md](TESTING.md) | Unit and end-to-end tests, and how to run them |
| [CREDITS.md](CREDITS.md) | Fonts, icons and libraries, with licences |
| [IMPLEMENTATION_STATUS.md](IMPLEMENTATION_STATUS.md) | Feature checklist, known limitations, decisions made |

## Technology

Next.js 15 (App Router) · React 19 · TypeScript (strict) · Tailwind CSS 4 · SQLite with
Prisma 6 · Zod · Zustand · Three.js with React Three Fiber · Motion · Recharts · Lucide icons · pdf-lib · Vitest · Playwright.
