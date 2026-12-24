import { afterEach, expect, it, vi } from "vitest";
import { demoDatabaseUrl, localDemoEnabled } from "@/lib/demo/config";

afterEach(() => vi.unstubAllEnvs());

it("requires development mode, the explicit flag, and the isolated SQLite database", () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("SUC_LOCAL_DEMO", "1");
  vi.stubEnv("DATABASE_URL", demoDatabaseUrl);
  expect(localDemoEnabled()).toBe(true);
  vi.stubEnv("NODE_ENV", "production");
  expect(localDemoEnabled()).toBe(false);
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("DATABASE_URL", "file:./dev.db");
  expect(localDemoEnabled()).toBe(false);
  vi.stubEnv("DATABASE_URL", demoDatabaseUrl);
  vi.stubEnv("SUC_LOCAL_DEMO", "0");
  expect(localDemoEnabled()).toBe(false);
});
