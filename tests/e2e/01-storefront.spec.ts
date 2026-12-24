import { expect, test, type Page } from "@playwright/test";
import { addProductToCart, cartCount, checkout, signIn, uniqueEmail } from "./helpers";

test("1. a new customer can register, sign out and sign back in", async ({ page }) => {
  const email = uniqueEmail("register");
  const password = "CandleLight2026";
  await page.goto("/register");
  await page.getByLabel("Full name").fill("Robin Testwell");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await page.waitForURL(/\/account/);
  await expect(page.getByText("Robin", { exact: false }).first()).toBeVisible();

  await page.getByRole("button", { name: "Sign out" }).click();
  await page.waitForURL((url) => url.pathname === "/");

  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("wrong-password-1");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert").first()).toBeVisible();
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.waitForURL(/\/account/);
});

test("2. shoppers can search, filter and sort the catalog", async ({ page }) => {
  await signIn(page, "customer", "/shop");
  const count = page.getByTestId("result-count");
  await expect(count).toBeVisible();
  const total = Number((await count.textContent())?.match(/\d+/)?.[0]);
  expect(total).toBeGreaterThan(5);

  await page.getByLabel("Search candles by name or fragrance note").fill("lavender");
  await expect(page.getByTestId("product-card").filter({ hasText: "Lavender Haze" })).toBeVisible();
  await expect(page.getByTestId("product-card").filter({ hasText: "Cedar Cabin" })).toHaveCount(0);

  await page.getByLabel("Search candles by name or fragrance note").fill("");
  await page.getByRole("complementary", { name: "Filters" }).getByLabel("Woody").check();
  await expect(page.getByTestId("product-card").filter({ hasText: "Cedar Cabin" })).toBeVisible();
  await expect(page.getByTestId("product-card").filter({ hasText: "Lavender Haze" })).toHaveCount(0);
  const woody = Number((await count.textContent())?.match(/\d+/)?.[0]);
  expect(woody).toBeLessThan(total);
});

test("3. a signed-in customer can buy a candle with the simulated payment", async ({ page }) => {
  await signIn(page, "customer");
  await addProductToCart(page, "vanilla-hearth");
  await page.goto("/cart");
  await expect(page.getByTestId("cart-line").filter({ hasText: "Vanilla Hearth" })).toBeVisible();
  const { number } = await checkout(page);
  await expect(page.getByRole("heading", { name: /thank you|order placed|confirmed/i }).first()).toBeVisible();
  await expect(page.getByTestId("order-total").first()).toContainText("$");
  expect(await cartCount(page)).toBe(0);
  // The receipt is a real PDF document.
  const receipt = page.getByRole("link", { name: /receipt/i }).first();
  const response = await page.request.get((await receipt.getAttribute("href"))!);
  expect(response.headers()["content-type"]).toContain("application/pdf");
  expect(number).toBeTruthy();
});

test.describe("ScentDNA to custom candle", () => {
  test.describe.configure({ mode: "serial" });
  let page: Page;
  test.beforeAll(async ({ browser }) => {
    page = await browser.newPage();
    await signIn(page, "customer", "/scentdna");
  });
  test.afterAll(async () => page.close());

  test("4. ScentDNA questionnaire produces a profile and matches", async () => {
    await page.goto("/scentdna");
    for (let i = 0; i < 7; i++) {
      await expect(page.getByText(`Question ${i + 1} of 7`, { exact: true })).toBeVisible();
      const radio = page.getByRole("radio").nth(i % 4);
      await expect(radio).toBeEnabled();
      await radio.press("Space");
      const next = page.getByRole("button", { name: i === 6 ? "Reveal my ScentDNA" : "Continue" }).filter({ visible: true });
      await expect(next).toBeEnabled();
      await next.click();
    }
    await page.waitForURL(/\/scentdna\/results/);
    await expect(page.getByRole("link", { name: /Discover my matches/ })).toBeVisible();
    const matches = page.locator("#matches").getByTestId("product-card");
    await expect(matches).toHaveCount(6);
    await expect(matches.first()).toContainText("%");
  });

  test("4b. leaving a name and email with the result is confirmed", async () => {
    await page.getByText("Share my quiz result with Sweet U").click();
    await page.getByLabel("Name", { exact: true }).fill("Quinn Tester");
    await page.getByLabel("Email", { exact: true }).fill(uniqueEmail("dna"));
    await expect(page.getByRole("checkbox", { name: /Email me about new candles/ })).not.toBeChecked();
    await page.getByRole("button", { name: "Save my ScentDNA" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Thank you, Quinn" })).toBeVisible();
  });

  test("5. Create my scent imports the profile into the Scent Lab", async () => {
    await page.getByRole("link", { name: /Create my scent/ }).first().click();
    await page.waitForURL(/\/scent-lab\?from=dna/);
    await expect(page.getByTestId("lab-match")).toContainText("%");
    await expect(page.getByRole("heading", { name: /Your blend/ })).toContainText(/[1-3] of 3/);
    await expect(page.getByTestId("lab-description")).not.toBeEmpty();
  });

  test("6. a custom blend can be named, priced and added to the cart", async () => {
    await expect(page.getByTestId("lab-price")).toContainText("$");
    await page.getByLabel("Blend name").fill("Moonlit Study");
    await page.getByRole("button", { name: /Add to cart ·/ }).click();
    await expect(page.getByTestId("cart-count")).toHaveText("1");
  });

  test("7. the custom blend goes through checkout with its recipe", async () => {
    await page.goto("/cart");
    await expect(page.getByTestId("cart-line").filter({ hasText: "Moonlit Study" })).toBeVisible();
    await checkout(page, { name: "Blend Maker", email: uniqueEmail("blend") });
    await expect(page.getByText("Moonlit Study").first()).toBeVisible();
  });
});
