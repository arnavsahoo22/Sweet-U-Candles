# Architecture

## Overview

One Next.js application serves both the storefront and the business dashboard. Both read
and write the same SQLite database through Prisma, so a change on one side (an order status,
a stock count, a published product) is visible on the other on the next request. There is
no separate API server and no external service.

```
Browser ──► Next.js App Router
             ├─ Server Components (pages)   → read via src/lib/server/*
             ├─ Server Actions (forms)      → src/lib/actions/*  → src/lib/server/*
             └─ Route Handlers (files)      → src/app/api/*      (PDF, CSV, uploads)
                                   │
                    src/lib/domain/* (pure logic: pricing, blending, forecasting …)
                                   │
                         Prisma ──► SQLite (prisma/dev.db)
```

## Folder structure

| Path | Contents |
| --- | --- |
| `src/app/(store)/` | Storefront routes: home, shop, product, ScentDNA, Scent Lab, cart, checkout, order, account, login, register |
| `src/app/admin/` | Dashboard routes. The layout calls `requireAdminPage()` before rendering anything |
| `src/app/api/` | Route handlers that return files: receipts, invoices, packing slips, report exports, uploaded photos |
| `src/lib/domain/` | Pure TypeScript with no database or framework imports. Every algorithm lives here and is unit-tested |
| `src/lib/server/` | Database access and multi-step operations (checkout, cancellation, refunds). Marked `server-only` |
| `src/lib/actions/` | Server Actions: validate input with Zod, check the user, call `lib/server`, return a typed result |
| `src/components/` | UI: `ui/` (design-system primitives), `store/`, `scentdna/`, `lab/`, `account/`, `admin/`, `visualization/` |
| `prisma/` | Schema, migrations and the demonstration seed |
| `tests/unit/`, `tests/e2e/` | Vitest and Playwright suites |
| `scripts/` | Setup, reset, the end-to-end server and a screenshot helper |

The rule that keeps this maintainable: **`lib/domain` decides, `lib/server` stores.** For
example, `domain/inventory.ts` says what a cancellation should give back; `server/orders.ts`
applies that plan inside a database transaction.

## Data model

28 tables. The important groups:

- **People:** `User`, `Role` (CUSTOMER or ADMIN), `Session`, `CustomerProfile` (marketing
  consent, unsubscribe date, saved ScentDNA, address).
- **Fragrance:** `FragranceProfile` (six family weights: floral, woody, sweet, fresh, citrus,
  earthy) is shared by products, ingredients, customer profiles, quiz responses and custom recipes.
  `ScentDnaResponse` and `ScentDnaAnswer` keep each quiz attempt.
- **Catalog:** `Product` → `ProductVariant` (size, price, stock on hand, stock reserved) →
  `ProductMaterialRequirement` (bill of materials). `FragranceIngredient` describes each Scent
  Lab oil and links to its `Material`.
- **Materials:** `Material` (unit cost in micro-dollars per gram, millilitre or each) and `Supplier`
  (lead time).
- **Commerce:** `Cart`/`CartItem`, `Order`/`OrderItem`, `OrderStatusEvent`, `CustomRecipe`.
- **Ledger:** `InventoryTransaction` records every stock movement (INITIAL, RESERVE, RELEASE,
  FULFILL, CONSUME, RESTORE, RESTOCK, ADJUSTMENT) with the balance after it.
- **Marketing:** `Promotion`, `PromotionRedemption`, `Campaign`, `CampaignRecipient`.
- **Operations:** `BusinessSettings` (one row) and `ActivityLog`.

### Money and quantities

- Prices and totals are **integer cents**. Material unit costs are **integer micro-dollars**
  (one millionth of a dollar) because a gram of wax costs fractions of a cent. Conversion to
  cents happens once, with half-up rounding (`domain/money.ts`).
- Percentages that are stored use **basis points** (700 = 7.00%).
- Units are normalized to a base unit (g, ml or each) before any arithmetic (`domain/units.ts`).

### Orders are snapshots

An `OrderItem` copies the name, size, unit price, unit cost and, for custom blends, the full
recipe at the moment of purchase. Editing or deleting a product later never changes a past
order, receipt or sales report.

## Key flows

### Checkout (`server/orders.ts → placeOrder`)

1. The browser sends contact details, the fulfillment method and an **idempotency key**
   generated when the checkout page loaded. Prices are never accepted from the browser.
2. If an order already exists for that key, it is returned unchanged. Double-clicking or
   resubmitting can never create a second order.
3. The server reloads the cart, re-prices every line, re-checks the promotion and recomputes
   tax and delivery with the same `computeOrderTotals` the cart uses.
4. Inside one transaction it reserves finished candles and consumes custom-blend materials
   with **conditional updates** (`UPDATE … WHERE stock is sufficient`). If any update changes
   zero rows, the whole transaction rolls back and the customer sees which item ran out. Two
   shoppers can never both buy the last candle.
5. It records the order, its items, the first status event, the simulated payment reference,
   the promotion redemption and the inventory ledger rows, then empties the cart.

### Order status

`PLACED → CONFIRMED → PREPARING → READY (pickup) or SHIPPED (delivery) → COMPLETED`, with
`CANCELLED` reachable from PLACED, CONFIRMED or PREPARING. The allowed moves live in
`domain/order-status.ts` and are enforced on the server for every change. Customers may
cancel while PLACED or CONFIRMED and change details while PLACED.

### Inventory policy

| Event | Finished candles | Custom blends |
| --- | --- | --- |
| Order placed | Reserve (on hand unchanged) | Consume wax, oils, jar, wick, lid, label |
| Ready or shipped | Fulfill (on hand and reserved both drop) | — |
| Cancelled | Release what is still reserved | Restore materials only if still PLACED or CONFIRMED |

Cancellation reads the order's own ledger rows and gives back only what is still held, so
running it twice cannot create stock.

## Security

- **Passwords** are hashed with bcrypt (cost 10). Failed sign-ins are limited to 8 per email
  per 10 minutes.
- **Sessions:** a random token in an httpOnly, SameSite=Lax cookie (`suc_session`). The database
  stores only its SHA-256 hash, so a copied database cannot be used to sign in. Sessions last 30 days.
- **Authorization** is checked on the server for every protected page, action and file:
  `requireAdminPage()` in the admin layout, `assertAdmin()` / `assertUser()` in every Server
  Action, and an explicit role check in each admin route handler (which return 403). The
  middleware only redirects visitors without a cookie; it is a convenience, not the guard.
- **Ownership:** customers can only see, change or cancel their own orders. A guest opens
  their order through a link containing a random access token.
- **Input:** every action validates with Zod. Uploaded photos are checked by their first bytes
  (PNG, JPEG or WebP), limited to 2 MB, stored under random names and served with `nosniff`.
- **CSV exports** prefix text that starts with `=`, `+`, `-` or `@` so spreadsheets cannot run it
  as a formula.
- **Redirects** after sign-in accept only same-site relative paths.

## Visualizations

Home, Shop, product pages, the Scent Lab and ScentDNA share one Three.js canvas in the store layout.
Each page asks it for a scene and lays ordinary HTML over it. The props of every scene are typed in
`components/visualization/types.ts`, so a renderer can be replaced without touching pages, data or
algorithms, and each page has a flat version for browsers without WebGL. See
[ASSET_INTEGRATION.md](ASSET_INTEGRATION.md).

## Design system

Brand tokens are CSS variables in `src/app/globals.css` (Tailwind 4 `@theme`): shell, blush, petal
and rose pinks, a dark ink for text and buttons, and an oak accent from the candle's lid, plus line
and status colours. Imbue is used for headings, Hanken Grotesk for body text and data. Both are self-hosted, so the app works offline. Buttons are pills (primary, secondary,
tertiary, ghost, quiet, danger). The storefront stands on a pink-to-white gradient; the dashboard uses a
near-white canvas so data reads clearly.
