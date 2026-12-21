// Creates .env from .env.example on first setup so the app runs with zero manual configuration.
import { existsSync, copyFileSync } from "node:fs";

if (!existsSync(".env")) {
  copyFileSync(".env.example", ".env");
  console.log("Created .env from .env.example");
}
