import "server-only";
import { cookies } from "next/headers";
import { DEMO_ACCOUNTS, type DemoRole } from "@/lib/demo/accounts";
import { getCurrentUser } from "./auth";

export const DEMO_COOKIE = "suc_presentation_mode";

export async function getDemoStatus() {
  const active = (await cookies()).get(DEMO_COOKIE)?.value === "active";
  const user = await getCurrentUser();
  const role: DemoRole | null = user?.email === DEMO_ACCOUNTS.owner.email && user.isAdmin
    ? "owner"
    : user?.email === DEMO_ACCOUNTS.customer.email && user.role === "CUSTOMER" ? "customer" : null;
  return { active, role };
}
