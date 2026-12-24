// Starts the production build against a separate, freshly seeded end-to-end database
// (prisma/e2e.db), so browser tests never touch the demo database in prisma/dev.db.
// Playwright runs this automatically (see playwright.config.ts).
import { execFileSync, spawn } from "node:child_process";
import { existsSync, lstatSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const port = process.env.E2E_PORT ?? "3200";
const databasePath = resolve("prisma/e2e.db");
const file = lstatSync(databasePath, { throwIfNoEntry: false });
if (file && (!file.isFile() || file.nlink !== 1)) throw new Error("The E2E database must be a separate SQLite file.");
if (!file) writeFileSync(databasePath, "", { flag: "wx" });
const database = pathToFileURL(databasePath).href.replace("file://", "file:");
const env = { ...process.env, NODE_ENV: "production", DATABASE_URL: database, NEXT_TELEMETRY_DISABLED: "1" };
delete env.FORCE_COLOR;
const run = (...args) => execFileSync(process.execPath, args, { stdio: "inherit", env });

run("scripts/ensure-env.mjs");
// Apply migrations (creates the file the first time), then reseed. The seed clears every table first.
run("node_modules/prisma/build/index.js", "migrate", "deploy");
run("--import", "tsx", "prisma/seed.ts");
if (!existsSync(".next/BUILD_ID")) run("node_modules/next/dist/bin/next", "build");

const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "--hostname", "localhost", "-p", port], { stdio: "inherit", env });
const stop = () => server.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
server.on("exit", (code) => process.exit(code ?? 0));
