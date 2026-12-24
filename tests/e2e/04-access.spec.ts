import { expect, test } from "@playwright/test";
import { signIn } from "./helpers";

test("18. admin pages and data are closed to guests and customers", async ({ page }) => {
  // Guests are sent to sign in, and come back to where they were going.
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/login\?next=%2Fadmin%2Forders/);

  const guestApi = await page.request.get("/api/admin/reports?type=sales&format=csv");
  expect(guestApi.status()).toBe(403);

  // A signed-in customer is refused, page and API alike.
  await signIn(page, "customer");
  for (const path of ["/admin", "/admin/customers", "/admin/settings"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/unauthorized/);
  }
  const customerApi = await page.request.get("/api/admin/reports?type=customers&format=csv");
  expect(customerApi.status()).toBe(403);
  expect(await customerApi.text()).not.toContain("@example.com");

  // Someone else's order needs its private link.
  const otherOrder = await page.request.get("/order/SU-000000-AAAA");
  expect(otherOrder.status()).toBe(404);
});

test("the production build ignores the demo activation keys", async ({ page, context }) => {
  await page.goto("/");
  for (const key of "demo") await page.keyboard.press(key);
  await page.keyboard.press("Alt+d");
  await expect(page.getByRole("main").getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("dialog", { name: "Demo controls" })).toHaveCount(0);
  expect((await context.cookies()).filter(({ name }) => name.startsWith("suc_presentation"))).toEqual([]);
});
