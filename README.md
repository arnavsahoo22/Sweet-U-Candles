# Sweet U Candles

A storefront and business management platform for Sweet U Candles, a small-batch, hand-poured
candle business. Built for FBLA Introduction to Programming, 2026–2027.

The homepage is public. Sign in or create an account to open the storefront features. If you open a feature link first, signing in takes you back to that feature.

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

### Presentation Demo Mode

Start the loopback-only presentation instance with `npm run dev:demo`, then open
[localhost:3300](http://localhost:3300). To use port 3000, stop the regular server and run
`SUC_DEMO_PORT=3000 npm run dev:demo`. The launcher enables the local demo flag and
uses its own SQLite database and uploads in `.presentation/`. The normal server and
database are separate. Restarting the presentation instance keeps your demo changes.

Type **D E M O** on the page, outside a text field, to sign in as the seeded demo customer.
Typing it again signs out of Demo Mode. The sequence resets after three seconds of inactivity.

| Shortcut | Destination |
| --- | --- |
| Alt + 1 | Customer homepage |
| Alt + 2 | Shop |
| Alt + 3 | ScentDNA |
| Alt + 4 | Scent Lab |
| Alt + 5 | Cart |
| Alt + 6 | Business overview |
| Alt + 7 | Business orders |
| Alt + 8 | Products |
| Alt + 9 | Analytics |
| Alt + 0 | Customers |
| Alt + D | Demo controls |

On a Mac, use **Option** for Alt. Use **Alt + Shift + D** if the browser takes Alt + D
for its address bar. The destination shortcuts switch to the matching demo
account when needed. You can also switch accounts from Demo controls. Business pages
use the regular owner session and role checks.

Before presenting, open **Alt + D**, choose **Reset Demo Data**, then **Confirm reset**.
This restores the isolated seed, signs in the demo customer, and clears the browser's
in-progress ScentDNA. **Clear Demo Cart** empties just the demo customer's cart and
its budget and promotion. The seeded promo code is **SWEET15** for 15% off. The
classic Cedar Cabin starts with two available units for the stock validation example.

For the two recordings, purchase **Old Library** as the demo customer and end on
the persistent **Order Confirmed** card. For the business recording, use **Alt + 6**
to switch to the owner and open Overview, then type **D E M O** on that page.
The full-screen **Order Received** notification appears immediately. Click it
to open the exact recorded order. Use the same browser viewport for both takes.
Save the ScentDNA result to the customer account if you want the new quiz answers
to be reflected in Smart CRM.

### Reset the regular local development database

```bash
npm run db:reset
```

This rebuilds the database named in your local environment and reloads 31 candles (five on each floor, and one draft), 46 customers and about 30 weeks of
order history. It erases every change made since, including settings. It refuses to run
when `NODE_ENV=production`.

## Checks

```bash
npm run typecheck   # TypeScript, strict mode
npm run lint        # ESLint
npm test            # 100 unit tests (Vitest)
npm run build       # production build
npm run test:e2e    # 21 browser flows (Playwright) against a separate test database
npm run test:demo   # full presentation flow against a throwaway demo instance and database
```

The first Playwright run may need `npx playwright install chromium`. See
[TESTING.md](TESTING.md) for what each suite covers.

If disk space is tight during a build, run `SUC_LOW_DISK=1 npm run build` to keep
Webpack's cache in memory.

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
