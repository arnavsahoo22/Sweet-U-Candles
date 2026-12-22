// Starts the production build against a separate, freshly seeded end-to-end database
// (prisma/e2e.db), so browser tests never touch the demo database in prisma/dev.db.
// Playwright runs this automatically (see playwright.config.ts).
import { execSync, spawn } from "node:child_process";
import { existsSync } from "node:fs";

const port = process.env.E2E_PORT ?? "3200";
const env = { ...process.env, DATABASE_URL: "file:./e2e.db" };
const run = (command) => execSync(command, { stdio: "inherit", env });

run("node scripts/ensure-env.mjs");
// Apply migrations (creates the file the first time), then reseed. The seed clears every table first.
run("npx prisma migrate deploy");
run("npx tsx prisma/seed.ts");
if (!existsSync(".next/BUILD_ID")) run("npx next build");

const server = spawn("npx", ["next", "start", "-p", port], { stdio: "inherit", env, shell: true });
const stop = () => server.kill();
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
server.on("exit", (code) => process.exit(code ?? 0));
