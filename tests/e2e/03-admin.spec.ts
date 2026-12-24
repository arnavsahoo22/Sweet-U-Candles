import { expect, test } from "@playwright/test";
import { addProductToCart, signIn } from "./helpers";

test.beforeEach(async ({ page }) => {
  await signIn(page, "admin");
});

test("12. publishing a draft product makes it appear in the shop", async ({ page, browser }) => {
  const shopper = await browser.newPage();
  await signIn(shopper, "customer");
  const hidden = await shopper.goto("/shop/rainwater-moss");
  expect(hidden?.status()).toBe(404);

  await page.goto("/admin/products");
  await page.getByRole("link", { name: "Rainwater Moss" }).first().click();
  await page.getByRole("button", { name: "Publish" }).click();
  await expect(page.getByRole("button", { name: /Unpublish/ })).toBeVisible();

  await shopper.goto("/shop");
  await expect(shopper.getByTestId("product-card").filter({ hasText: "Rainwater Moss" })).toBeVisible();
  await shopper.close();
});

test("13. cost simulation recalculates margin live and can be reset", async ({ page }) => {
  await page.goto("/admin/products");
  await page.getByRole("link", { name: "Lavender Haze" }).first().click();
  await page.getByRole("link", { name: "Cost Breakdown" }).click();
  const margin = page.getByTestId("sim-margin");
  const cost = page.getByTestId("sim-cost");
  const original = (await margin.textContent())!;
  const originalCost = (await cost.textContent())!;

  await page.getByLabel("Selling price").fill("60");
  await expect(margin).not.toHaveText(original);
  const raised = parseFloat((await margin.textContent())!);
  expect(raised).toBeGreaterThan(parseFloat(original));
  await expect(cost).toHaveText(originalCost); // price does not change cost

  await page.getByLabel("Labor").fill("9.50");
  await expect(cost).not.toHaveText(originalCost);

  await page.getByRole("button", { name: "Reset" }).click();
  await expect(margin).toHaveText(original);
  await expect(cost).toHaveText(originalCost);
});

test("14. demand forecasting shows a backtested forecast and restock plan", async ({ page }) => {
  await page.goto("/admin/analytics/forecast");
  await expect(page.getByTestId("forecast-mae")).toHaveText(/\d/);
  await expect(page.getByRole("heading", { name: /restock/i }).first()).toBeVisible();
  await expect(page.getByRole("table").first().locator("tbody tr").first()).toBeVisible();
});

test("15. Smart CRM sends a consent-aware simulated campaign", async ({ page }) => {
  await page.goto("/admin/customers/crm");
  const history = page.getByTestId("campaign-row");
  const sentBefore = await history.count();

  await page.getByTestId("crm-threshold").fill("95");
  const strict = Number(await page.getByTestId("crm-audience-count").textContent());
  await page.getByTestId("crm-threshold").fill("40");
  const loose = Number(await page.getByTestId("crm-audience-count").textContent());
  expect(loose).toBeGreaterThan(strict);
  // Customers without consent are counted as excluded, never as recipients.
  expect(Number(await page.getByTestId("crm-excluded-NO_CONSENT").textContent())).toBeGreaterThan(0);
  await expect(page.getByTestId("crm-preview")).not.toContainText("{firstName}");

  await page.getByTestId("crm-send").click();
  await page.getByTestId("crm-confirm").click();
  await expect(page.getByText(/Campaign recorded for \d+ customers/)).toBeVisible();
  await expect(history).toHaveCount(sentBefore + 1);
  await expect(history.first()).toContainText(String(loose));
});

test("16. a new promotion works at checkout and stops working when paused", async ({ page, browser }) => {
  const code = `E2E${Date.now().toString().slice(-6)}`;
  await page.goto("/admin/customers/promotions");
  await page.getByTestId("promo-new").click();
  await page.getByTestId("promo-code").fill(code);
  await page.getByLabel("Short description").fill("End-to-end test code");
  await page.getByTestId("promo-percent").fill("20");
  await page.getByTestId("promo-save").click();
  const row = page.getByTestId("promo-row").filter({ hasText: code });
  await expect(row).toContainText("Active");

  const shopper = await (await browser.newContext()).newPage();
  await signIn(shopper, "customer");
  await addProductToCart(shopper, "cedar-cabin");
  await shopper.goto("/cart");
  await shopper.getByLabel("Promotion code").fill(code);
  await shopper.getByRole("button", { name: "Apply" }).click();
  await expect(shopper.getByText(new RegExp(`Discount.*${code}|${code}`)).first()).toBeVisible();
  await expect(shopper.getByText("−$").first()).toBeVisible();
  await shopper.getByRole("button", { name: `Remove code ${code}` }).click();

  await row.getByRole("button", { name: `Pause ${code}` }).click();
  await expect(row).toContainText("Paused");
  await shopper.getByLabel("Promotion code").fill(code);
  await shopper.getByRole("button", { name: "Apply" }).click();
  await expect(shopper.locator("#promo-error")).toContainText(/no longer active/i);
  await shopper.context().close();
});

test("17. reports export as CSV and PDF", async ({ page }) => {
  await page.goto("/admin/analytics/reports");
  const csvHref = await page.getByTestId("export-csv").getAttribute("href");
  const csv = await page.request.get(csvHref!);
  expect(csv.status()).toBe(200);
  expect(csv.headers()["content-type"]).toContain("text/csv");
  expect(csv.headers()["content-disposition"]).toContain("attachment");
  const text = await csv.text();
  expect(text.replace(/^\uFEFF/, "").split("\r\n")[0]).toContain("Net sales");
  expect(text.split("\r\n").length).toBeGreaterThan(3);

  const pdfHref = await page.getByTestId("export-pdf").getAttribute("href");
  const pdf = await page.request.get(pdfHref!);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("17b. the email list shows quiz sign-ups and only offers people who agreed", async ({ page }) => {
  // Test 4b left "Quinn Tester" with the marketing box empty.
  await page.goto("/admin/customers/email-list");
  const rows = page.getByTestId("email-list-row");
  await expect(rows.first()).toContainText("Can email");
  await expect(rows.filter({ hasText: "Quinn Tester" })).toHaveCount(0);

  await page.getByRole("link", { name: /All ScentDNA sign-ups/ }).click();
  await expect(rows.filter({ hasText: "Quinn Tester" }).first()).toContainText("Do not email");
});
