// Photographs the live Shop scene for browsers without 3D. Needs the site running with 3D available:
//   npm run render:cabinet -- http://localhost:3000
// Run it again whenever the cabinet or candle model changes. Writes public/images/cabinet/*.webp.
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const SITE = process.argv[2] ?? "http://localhost:3000";
const OUTPUT_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public/images/cabinet");
const WINDOWS = { wide: { width: 1600, height: 900 }, tall: { width: 450, height: 900 } };
/** Long enough for the models to load, the lid to lift and the camera to come to rest. */
const SETTLE_MS = 9000;

const browser = await chromium.launch({ args: ["--ignore-gpu-blocklist"] });
await mkdir(OUTPUT_DIR, { recursive: true });
for (const [name, viewport] of Object.entries(WINDOWS)) {
  const page = await browser.newPage({ viewport });
  // A canvas can only be read after drawing if it was asked to keep its picture.
  await page.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (type, options) {
      return original.call(this, type, { ...options, preserveDrawingBuffer: true });
    };
  });
  await page.goto(`${SITE}/shop`);
  await page.waitForSelector("canvas");
  await page.waitForTimeout(SETTLE_MS);
  const image = await page.evaluate(() => document.querySelector("canvas").toDataURL("image/webp", 0.88));
  await writeFile(path.join(OUTPUT_DIR, `${name}.webp`), Buffer.from(image.split(",")[1], "base64"));
  console.log(`Photographed ${name}`);
  await page.close();
}
await browser.close();
