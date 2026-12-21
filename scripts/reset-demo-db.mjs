// Development-only: rebuilds the demonstration database from migrations and reseeds it.
// Refuses to run when NODE_ENV=production so a real deployment can never be wiped by accident.
import { execSync } from "node:child_process";

if (process.env.NODE_ENV === "production") {
  console.error("Refusing to reset the database while NODE_ENV=production.");
  process.exit(1);
}
execSync("node scripts/ensure-env.mjs", { stdio: "inherit" });
execSync("npx prisma migrate reset --force --skip-seed", { stdio: "inherit" });
execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
