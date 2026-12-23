// Renders the flat candle stills (shop cards, loading states, no-WebGL fallbacks) from the 3D model.
//   npm run render:stills
// Run it again whenever the candle model or its label changes. Writes public/images/candle/*.webp.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { build } from "esbuild";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT_DIR = path.join(ROOT, "public/images/candle");
const ORIGIN = "http://stills.local";
const SIZE = { width: 960, height: 1200 };
const STILLS = {
  closed: { lit: false, explode: 0 },
  lit: { lit: true, explode: 0 },
  exploded: { lit: false, explode: 1 },
};

const bundle = await build({
  entryPoints: [path.join(ROOT, "scripts/stills/scene.ts")],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "stills",
  alias: { "@": path.join(ROOT, "src") },
});

const browser = await chromium.launch({ args: ["--ignore-gpu-blocklist"] });
const page = await browser.newPage();
page.on("pageerror", (error) => console.error(error));
await page.route(`${ORIGIN}/**`, async (route) => {
  const { pathname } = new URL(route.request().url());
  if (pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Stills</title>" });
  return route.fulfill({ body: await readFile(path.join(ROOT, "public", pathname)) });
});
await page.goto(ORIGIN);
await page.addScriptTag({ content: bundle.outputFiles[0].text });

await mkdir(OUTPUT_DIR, { recursive: true });
for (const [name, options] of Object.entries(STILLS)) {
  const image = await page.evaluate((o) => globalThis.stills.renderStill(o), { ...SIZE, ...options });
  await writeFile(path.join(OUTPUT_DIR, `${name}.webp`), Buffer.from(image.split(",")[1], "base64"));
  console.log(`Rendered ${name}`);
}
await browser.close();
