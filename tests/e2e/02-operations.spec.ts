import { expect, test, type Browser, type Page } from "@playwright/test";
import { addProductToCart, availableStock, checkout, signIn } from "./helpers";

async function signedInPage(browser: Browser, who: "customer" | "admin") {
  const page = await (await browser.newContext()).newPage();
  await signIn(page, who);
  return page;
}

test("8. an admin can open an order and see its details, profit and documents", async ({ page }) => {
  await signIn(page, "admin");
  await page.goto("/admin/orders");
  const first = page.getByTestId("admin-order-link").first();
  const number = (await first.textContent())!.trim();
  await first.click();
  await expect(page.getByRole("heading", { level: 1, name: number })).toBeVisible();
  await expect(page.getByRole("region", { name: "Profitability" })).toBeVisible();
  const invoice = await page.getByRole("link", { name: "Invoice" }).getAttribute("href");
  const pdf = await page.request.get(invoice!);
  expect(pdf.status()).toBe(200);
  expect((await pdf.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test.describe("order lifecycle across both sides", () => {
  test.describe.configure({ mode: "serial" });
  let customer: Page;
  let admin: Page;
  let order: { number: string; url: string };
  let before: { onHand: number; reserved: number; available: number };

  test.beforeAll(async ({ browser }) => {
    customer = await signedInPage(browser, "customer");
    admin = await signedInPage(browser, "admin");
  });
  test.afterAll(async () => {
    await customer.context().close();
    await admin.context().close();
  });

  test("10. placing an order reserves stock in admin inventory", async () => {
    before = await availableStock(admin, "Lavender Haze", "Classic");
    await addProductToCart(customer, "lavender-haze");
    order = await checkout(customer);
    const after = await availableStock(admin, "Lavender Haze", "Classic");
    expect(after.reserved).toBe(before.reserved + 1);
    expect(after.available).toBe(before.available - 1);
    expect(after.onHand).toBe(before.onHand);
  });

  test("9. an admin status change appears on the customer's tracking page", async () => {
    await admin.goto(`/admin/orders?q=${order.number}`);
    await admin.getByTestId("admin-order-link").filter({ hasText: order.number }).click();
    await admin.getByRole("button", { name: /Confirm order/ }).click();
    await expect(admin.getByText("Order status updated", { exact: false })).toBeVisible();

    await customer.goto(order.url);
    await expect(customer.getByText("Confirmed").first()).toBeVisible();
  });

  test("11. the customer can cancel, and the reserved stock is released", async () => {
    await customer.goto("/account/orders");
    await customer.getByRole("link", { name: new RegExp(order.number) }).click();
    await customer.getByRole("button", { name: "Cancel order" }).click();
    await customer.getByRole("dialog").getByRole("button", { name: "Cancel order" }).click();
    await expect(customer.getByText("Cancelled").first()).toBeVisible();

    const after = await availableStock(admin, "Lavender Haze", "Classic");
    expect(after).toEqual(before);

    await admin.goto(`/admin/orders?q=${order.number}`);
    await expect(admin.getByRole("row").filter({ hasText: order.number })).toContainText("Cancelled");
  });
});
