import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { addProductToCart, availableStock, checkout } from "../e2e/helpers";

async function typeDemo(page: Page, phrase = "dEmO") {
  await expect(page.locator("html")).toHaveAttribute("data-demo-keyboard", "ready");
  for (const key of phrase) await page.keyboard.press(key);
}

async function shortcut(page: Page, key: string, path: string) {
  await expect(page.locator("html")).toHaveAttribute("data-demo-keyboard", "ready");
  await page.keyboard.press(`Alt+${key}`);
  await page.waitForURL((url) => url.pathname === path);
}

async function resetDemo(page: Page) {
  const controls = page.getByRole("dialog", { name: "Demo controls" });
  if (!(await controls.isVisible())) await page.keyboard.press("Alt+d");
  await expect(controls).toBeVisible();
  await page.getByRole("button", { name: "Reset Demo Data" }).click();
  const confirm = page.getByRole("dialog", { name: "Reset Demo Data?" });
  await expect(confirm).toBeVisible();
  await confirm.getByRole("button", { name: "Confirm reset" }).click();
  await expect(page.getByRole("status").filter({ hasText: "Demo data reset" })).toBeVisible();
  await page.waitForURL((url) => url.pathname === "/");
}

const cents = (value: string) => Math.round(Number(value.replace(/[^\d.]/g, "")) * 100);

test("the isolated customer and owner presentation use the same live order", async ({ page, context }) => {
  const normalBefore = await readFile("prisma/dev.db").catch((error) => {
    if (error.code === "ENOENT") return null;
    throw error;
  });
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(`${page.url()}: ${error.stack ?? error.message}`));
  page.on("console", (message) => { if (message.type() === "error") pageErrors.push(message.text()); });
  const remote: string[] = [];
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.protocol.startsWith("http") && url.hostname !== "localhost") remote.push(url.origin);
  });

  await test.step("activate only from the correct sequence outside editor fields", async () => {
    await page.goto("/login");
    await page.getByLabel("Email").focus();
    await typeDemo(page);
    await expect(page.getByLabel("Email")).toHaveValue("dEmO");
    await expect(page.getByText("Demo Mode Activated")).toHaveCount(0);
    await page.getByRole("heading", { name: "Welcome back" }).click();

    await page.clock.install();
    await typeDemo(page, "de");
    await page.clock.fastForward(3100);
    await typeDemo(page, "mo");
    await expect(page.getByText("Demo Mode Activated")).toHaveCount(0);

    await typeDemo(page);
    await expect(page.getByRole("status").filter({ hasText: "Demo Mode Activated" })).toBeVisible();
    await page.waitForURL((url) => url.pathname === "/");
    await expect(page.getByRole("link", { name: /Account for Maya/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Old Library/ }).first()).toBeVisible();
    expect((await context.cookies()).map(({ name }) => name)).not.toContain("suc_session");
    await page.reload();
    await page.keyboard.press("Alt+d");
    await expect(page.getByRole("dialog", { name: "Demo controls" })).toContainText("Demo customer");
    await resetDemo(page);
    await shortcut(page, "5", "/cart");
    await expect(page.getByTestId("cart-line")).toHaveCount(0);
  });

  let stockBefore: Awaited<ReturnType<typeof availableStock>>;
  await test.step("review the dashboard and collect baseline inventory as the owner", async () => {
    await page.goto("/admin/orders");
    await expect(page).toHaveURL(/\/unauthorized/);
    await shortcut(page, "6", "/admin");
    await expect(page.getByRole("img", { name: /Net sales over time/ })).toBeVisible();
    stockBefore = await availableStock(page, "Old Library", "Classic");
    await shortcut(page, "2", "/shop");
    await expect(page.getByRole("link", { name: /Account for Maya/ })).toBeVisible();
  });

  let order: Awaited<ReturnType<typeof checkout>>;
  let purchaseTotal: string;
  await test.step("shop, budget, take the quiz, blend, apply 15 percent, and check out", async () => {
    await page.getByLabel("Search candles by name or fragrance note").fill("Old Library");
    await expect(page.getByTestId("product-card").filter({ hasText: "Old Library" })).toBeVisible();
    await page.getByLabel("Search candles by name or fragrance note").fill("");
    await page.getByRole("complementary", { name: "Filters" }).getByLabel("Woody").check();
    await expect(page.getByTestId("product-card").filter({ hasText: "Cedar Cabin" })).toBeVisible();
    await page.getByRole("button", { name: "Set budget" }).click();
    await page.getByLabel("Your budget").fill("120");
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByTestId("budget-panel")).toContainText("$120.00");

    await addProductToCart(page, "fireside-library");
    await shortcut(page, "3", "/scentdna");
    const picks = ["forest", "autumn", "mist", "chocolate", "campfire", "reading", "cabin"];
    for (const [step, pick] of picks.entries()) {
      await expect(page.locator("fieldset input:checked")).toHaveCount(0);
      const radio = page.locator(`fieldset input[value="${pick}"]`);
      await expect(radio).toBeEnabled();
      await radio.press("Space");
      await expect(radio).toBeChecked();
      const label = step === 6 ? "Reveal my ScentDNA" : "Continue";
      await page.getByRole("button", { name: label }).click();
    }
    await expect(page.locator("#matches").getByTestId("product-card")).toHaveCount(6);
    await page.getByRole("button", { name: "Save to my account" }).click();
    await expect(page.getByText("Saved to your account", { exact: true })).toBeVisible();
    await page.getByRole("link", { name: /Create my scent/ }).click();
    await expect(page).toHaveURL(/\/scent-lab\?from=dna/);
    await expect(page.getByTestId("lab-match")).toBeVisible();
    await page.getByLabel("Blend name").fill("Presentation Blend");
    await page.getByRole("button", { name: /Add to cart ·/ }).click();
    await expect(page.getByTestId("cart-count")).toHaveText("2");

    await shortcut(page, "5", "/cart");
    await page.getByLabel("Promotion code").fill("SWEET15");
    await page.getByRole("button", { name: "Apply" }).click();
    const subtotal = cents(await page.locator("dt", { hasText: /^Subtotal$/ }).locator("+ dd").innerText());
    const discount = page.locator("dt", { hasText: "Discount (SWEET15)" }).locator("+ dd");
    await expect(discount).toBeVisible();
    expect(cents(await discount.innerText())).toBe(Math.round(subtotal * 0.15));

    await page.goto("/checkout");
    await expect(page.getByLabel("Full name")).toHaveValue(/Maya Ellison/);
    await expect(page.getByLabel("Email")).toHaveValue("customer.demo@example.com");
    await expect(page.getByLabel("Phone")).not.toHaveValue("");
    order = await checkout(page);
    await expect(page.getByText("Presentation Blend").first()).toBeVisible();
    const notice = page.getByTestId("demo-order-notification");
    await expect(notice).toContainText("Order Confirmed");
    await expect(notice).toContainText(order.number);
    await expect(notice).toContainText(/Maya Ellison/);
    purchaseTotal = (await page.getByTestId("order-total").first().innerText()).trim();
    await expect(notice).toContainText(purchaseTotal);
    const confirmationFrame = await notice.boundingBox();
    expect(confirmationFrame).toMatchObject({ x: 0, y: 0, width: page.viewportSize()!.width, height: page.viewportSize()!.height });
    await page.clock.fastForward(1000);
    await expect(notice).toHaveAttribute("aria-hidden", "true");
    await expect(page.getByRole("link", { name: "Cart, 0 items", exact: true })).toBeVisible();
    await page.goto("/account/orders");
    await expect(page.getByRole("link", { name: new RegExp(order.number) })).toBeVisible();
  });

  await test.step("find and confirm the real order, then verify inventory and tracking", async () => {
    await shortcut(page, "6", "/admin");
    const notice = page.getByTestId("demo-order-notification");
    await expect(notice).toHaveCount(0);
    await expect(page.locator("html")).toHaveAttribute("data-demo-keyboard", "ready");
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 500));
    const post = page.waitForResponse((response) => response.request().method() === "POST" && new URL(response.url()).pathname === "/admin");
    await typeDemo(page);
    await (await post).finished();
    await page.clock.runFor(1999);
    await expect(notice).toHaveCount(0);
    await page.clock.runFor(1);
    await expect(notice).toContainText("Order Received");
    await expect(notice).toContainText(order.number);
    await expect(notice).toContainText(purchaseTotal);
    await expect(notice).toContainText(/Maya Ellison/);
    await page.clock.resume();
    await notice.getByRole("link", { name: `Open order ${order.number}` }).click();
    await expect(page.getByRole("heading", { name: order.number })).toBeVisible();
    await expect(notice).toHaveCount(0);
    const reserved = await availableStock(page, "Old Library", "Classic");
    expect(reserved).toEqual({ onHand: stockBefore.onHand, reserved: stockBefore.reserved + 1, available: stockBefore.available - 1 });
    await page.goto(`/admin/orders?q=${order.number}`);
    await page.getByTestId("admin-order-link").filter({ hasText: order.number }).click();
    await expect(page.getByRole("heading", { name: order.number })).toBeVisible();
    await expect(page.getByText("Presentation Blend", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("Old Library", { exact: false }).first()).toBeVisible();
    await expect(page.getByText("Maya Ellison", { exact: false }).first()).toBeVisible();
    await page.getByRole("button", { name: /Confirm order/ }).click();
    await expect(page.getByText("Order status updated", { exact: false })).toBeVisible();
    expect(await availableStock(page, "Old Library", "Classic")).toEqual(reserved);

    await shortcut(page, "1", "/");
    await page.goto(order.url);
    await expect(page.getByText("Confirmed", { exact: true }).first()).toBeVisible();
  });

  await test.step("use costing, forecasting, reporting and CRM as the owner", async () => {
    await shortcut(page, "8", "/admin/products");
    await page.getByRole("link", { name: "Old Library" }).first().click();
    await page.getByRole("link", { name: "Cost Breakdown" }).click();
    const viewer = page.getByTestId("cost-three");
    await expect(viewer).toBeVisible();
    const canvas = viewer.locator("canvas");
    await canvas.scrollIntoViewIfNeeded();
    const frame = await canvas.boundingBox();
    if (!frame) throw new Error("The 3D cost canvas has no layout.");
    await page.mouse.move(frame.x + frame.width / 2, frame.y + frame.height / 2);
    await page.mouse.down();
    await page.mouse.move(frame.x + frame.width * 0.65, frame.y + frame.height / 2, { steps: 5 });
    await page.mouse.up();
    await page.getByRole("list", { name: "Parts" }).getByRole("button", { name: /^Lid/ }).click();
    await expect(viewer).toContainText(/Lid · \$/);
    await page.getByRole("slider", { name: "Explode parts" }).press("Home");
    await expect(page.getByRole("slider", { name: "Explode parts" })).toHaveValue("0");
    await page.getByRole("slider", { name: "Explode parts" }).press("End");
    await expect(page.getByRole("slider", { name: "Explode parts" })).toHaveValue("1");
    const cost = page.getByTestId("sim-cost");
    const original = await cost.innerText();
    await page.getByLabel("Labor").fill("9.50");
    await expect(cost).not.toHaveText(original);
    await page.getByRole("button", { name: "Reset", exact: true }).click();
    await expect(cost).toHaveText(original);

    await shortcut(page, "9", "/admin/analytics");
    await page.goto("/admin/analytics/forecast");
    await expect(page.getByRole("heading", { name: /Old Library/ }).first()).toBeVisible();
    await expect(page.getByTestId("forecast-mae")).toHaveText(/\d+\.\d+ units\/week/);
    await page.goto("/admin/analytics/reports");
    for (const [format, mime] of [["csv", "text/csv"], ["pdf", "application/pdf"]]) {
      const href = await page.getByTestId(`export-${format}`).getAttribute("href");
      const response = await page.request.get(href!);
      expect(response.ok()).toBe(true);
      expect(response.headers()["content-type"]).toContain(mime);
    }

    await shortcut(page, "0", "/admin/customers");
    await page.goto("/admin/customers/crm");
    await expect(page.getByTestId("crm-product").locator("option:checked")).toHaveText("Old Library");
    const count = page.getByTestId("crm-audience-count");
    await page.getByTestId("crm-threshold").fill("95");
    const strict = Number(await count.innerText());
    await page.getByTestId("crm-threshold").fill("40");
    await expect.poll(async () => Number(await count.innerText())).toBeGreaterThan(strict);
    await expect(page.getByTestId("crm-excluded-NO_CONSENT")).not.toHaveText("0");
    const sent = await page.getByTestId("campaign-row").count();
    await page.getByTestId("crm-send").click();
    await page.getByTestId("crm-confirm").click();
    await expect(page.getByTestId("campaign-row")).toHaveCount(sent + 1);
  });

  await test.step("clear the cart, preserve changes across exit, and reset only demo data", async () => {
    await shortcut(page, "4", "/scent-lab");
    await addProductToCart(page, "fireside-library");
    await page.keyboard.press("Alt+d");
    await page.getByRole("button", { name: "Clear Demo Cart" }).click();
    await expect(page.getByRole("status").filter({ hasText: "Demo cart cleared" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Cart, 0 items", exact: true })).toBeVisible();
    await typeDemo(page);
    await page.waitForURL((url) => url.pathname === "/");
    await expect(page.getByRole("link", { name: "Create an account", exact: true })).toBeVisible();
    await page.keyboard.press("Alt+d");
    await expect(page.getByRole("dialog", { name: "Demo controls" })).toHaveCount(0);
    await typeDemo(page);
    await expect(page.getByRole("link", { name: /Account for Maya/ })).toBeVisible();
    await page.goto("/account/orders");
    await expect(page.getByRole("link", { name: new RegExp(order.number) })).toBeVisible();
    await resetDemo(page);
    await page.goto("/account/orders");
    await expect(page.getByRole("link", { name: new RegExp(order.number) })).toHaveCount(0);
    if (normalBefore) expect(await readFile("prisma/dev.db")).toEqual(normalBefore);
    expect(remote).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
