import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const testing = process.env.SUC_DEMO_TEST === "1";
export const demoDirectory = resolve(testing ? ".presentation-test" : ".presentation");
export const demoDatabase = resolve(demoDirectory, "candles.db");
export const demoDatabaseUrl = pathToFileURL(demoDatabase).href.replace("file://", "file:");
export const demoUploadDirectory = resolve(demoDirectory, "uploads");

export function localDemoEnabled() {
  return process.env.NODE_ENV === "development"
    && process.env.SUC_LOCAL_DEMO === "1"
    && process.env.DATABASE_URL === demoDatabaseUrl;
}
