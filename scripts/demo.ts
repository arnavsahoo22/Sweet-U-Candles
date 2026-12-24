import { spawn, spawnSync } from "node:child_process";
import { lstatSync, mkdirSync, writeFileSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { demoDatabase, demoDatabaseUrl, demoDirectory } from "../src/lib/demo/config";
import { seedDemoData } from "../prisma/seed-data";
import { DEMO_CANDLE_NAME, DEMO_CANDLE_SLUG } from "../src/lib/demo/featured";

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("The presentation server is development-only.");
  const port = process.env.SUC_DEMO_PORT ?? "3300";
  if (!/^\d{1,5}$/.test(port) || Number(port) < 1024 || Number(port) > 65535) throw new Error("Set SUC_DEMO_PORT to a port between 1024 and 65535.");
  mkdirSync(demoDirectory, { recursive: true });
  if (lstatSync(demoDirectory).isSymbolicLink()) throw new Error("The presentation directory must be local to this project.");
  const file = lstatSync(demoDatabase, { throwIfNoEntry: false });
  if (file && (!file.isFile() || file.nlink !== 1)) throw new Error("The presentation database must be a separate SQLite file.");
  if (!file) writeFileSync(demoDatabase, "", { flag: "wx" });
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    NODE_ENV: "development",
    SUC_LOCAL_DEMO: "1",
    DATABASE_URL: demoDatabaseUrl,
    COOKIE_SECURE: "false",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  delete env.FORCE_COLOR;
  const migration = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", "migrate", "deploy"], { env, stdio: "inherit" });
  if (migration.error || migration.status !== 0) throw new Error("Could not prepare the isolated presentation database.");
  const prisma = new PrismaClient({ datasourceUrl: demoDatabaseUrl });
  try {
    if (!(await prisma.businessSettings.findUnique({ where: { id: 1 } }))) {
      await seedDemoData(prisma, true);
      process.stdout.write("Presentation dataset ready.\n");
    }
    await prisma.product.updateMany({
      where: { slug: DEMO_CANDLE_SLUG, name: "Fireside Library" },
      data: { name: DEMO_CANDLE_NAME, featured: true },
    });
  } finally {
    await prisma.$disconnect();
  }
  const server = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", "--hostname", "localhost", "--port", port], { env, stdio: "inherit" });
  for (const signal of ["SIGINT", "SIGTERM"] as const) process.once(signal, () => server.kill(signal));
  server.on("exit", (code) => { process.exitCode = code ?? 0; });
  server.on("error", (error) => { console.error(error.message); process.exitCode = 1; });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
