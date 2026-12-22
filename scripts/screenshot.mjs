// Developer QA helper:
//   node scripts/screenshot.mjs <url> <out.png> [width] [height] [full|viewport] [scrollY]
// Set SHOT_AS=customer or SHOT_AS=admin to sign in with the seeded demo account first.
// Set SHOT_CLICK to click buttons before capturing (see below).
import { chromium } from "@playwright/test";

const DEMO = {
  customer: { email: "customer.demo@example.com", password: "SweetCandles2026" },
  admin: { email: "admin.demo@example.com", password: "SweetAdmin2026" },
};

const [url, out, width = "1440", height = "900", mode = "viewport", scrollY = "0"] = process.argv.slice(2);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: Number(width), height: Number(height) } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
const as = process.env.SHOT_AS;
if (as && DEMO[as]) {
  const origin = new URL(url).origin;
  await page.goto(`${origin}/login`);
  await page.getByLabel("Email").fill(DEMO[as].email);
  await page.getByLabel("Password", { exact: true }).fill(DEMO[as].password);
  await Promise.all([page.waitForURL((u) => !u.pathname.startsWith("/login")), page.getByRole("button", { name: "Sign in" }).click()]);
}
await page.goto(url, { waitUntil: "networkidle" });
if (Number(scrollY)) {
  await page.evaluate((y) => window.scrollTo(0, y), Number(scrollY));
  await page.waitForTimeout(700);
}
// SHOT_CLICK="Button name|Other button" clicks buttons (by accessible name) before the capture.
for (const name of (process.env.SHOT_CLICK ?? "").split("|").filter(Boolean)) {
  await page.getByRole("button", { name, exact: false }).first().click();
  await page.waitForTimeout(400);
}
await page.waitForTimeout(500);
await page.screenshot({ path: out, fullPage: mode === "full" });
if (errors.length) console.log("PAGE ERRORS:\n" + errors.join("\n"));
await browser.close();
