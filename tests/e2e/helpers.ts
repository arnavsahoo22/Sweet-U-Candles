import { expect, type Page } from "@playwright/test";

// Demonstration accounts created by prisma/seed.ts (sample data only).
export const DEMO = {
  customer: { email: "customer.demo@example.com", password: "SweetCandles2026" },
  admin: { email: "admin.demo@example.com", password: "SweetAdmin2026" },
} as const;

export function uniqueEmail(prefix = "e2e") {
  return `${prefix}.${Date.now()}.${Math.floor(Math.random() * 1e6)}@example.com`;
}

export async function signIn(page: Page, who: keyof typeof DEMO, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("Email").fill(DEMO[who].email);
  await page.getByLabel("Password", { exact: true }).fill(DEMO[who].password);
  await Promise.all([page.waitForURL((url) => !url.pathname.startsWith("/login")), page.getByRole("button", { name: "Sign in" }).click()]);
}

/** Adds the default (first) size of a candle to the cart from its product page. */
export async function addProductToCart(page: Page, slug: string) {
  await page.goto(`/shop/${slug}`);
  const before = await cartCount(page);
  await page.getByRole("button", { name: /Add to cart/ }).click();
  await expect(page.getByTestId("cart-count")).toHaveText(String(before + 1));
}

export async function cartCount(page: Page) {
  const badge = page.getByTestId("cart-count");
  return (await badge.count()) ? Number(await badge.textContent()) : 0;
}

/** Completes checkout with pickup and the simulated payment; returns the order number. */
export async function checkout(page: Page, contact?: { name: string; email: string }) {
  await page.goto("/checkout");
  if (contact) {
    await page.getByLabel("Full name").fill(contact.name);
    await page.getByLabel("Email").fill(contact.email);
  }
  const phone = page.getByLabel("Phone");
  if (!(await phone.inputValue())) await phone.fill("(555) 123-4567");
  await page.getByRole("radio", { name: /^Pickup/ }).click();
  await page.getByLabel("I understand this payment is simulated").check();
  await page.getByTestId("place-order").click();
  await page.waitForURL(/\/order\/[^/?]+\?.*placed=1/);
  const number = (await page.getByTestId("order-number").first().textContent())?.trim() ?? "";
  expect(number).toMatch(/^SU-\d{6}-[A-Z0-9]{4,6}$/);
  return { number, url: page.url() };
}

/** Available count for one candle size in the admin inventory table. */
export async function availableStock(page: Page, productName: string, sizeLabel: string) {
  await page.goto(`/admin/products/inventory?view=goods&q=${encodeURIComponent(productName)}`);
  const row = page.locator("tbody tr").filter({ hasText: productName }).filter({ hasText: sizeLabel }).first();
  const cells = row.locator("td");
  return { onHand: Number(await cells.nth(2).textContent()), reserved: Number(await cells.nth(3).textContent()), available: Number(await cells.nth(4).textContent()) };
}
