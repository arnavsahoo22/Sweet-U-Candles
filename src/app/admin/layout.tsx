import type { Metadata } from "next";
import { requireAdminPage } from "@/lib/server/auth";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = { title: { default: "Business dashboard", template: "%s · Sweet U Admin" }, robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAdminPage("/admin");
  return <AdminShell user={{ name: user.name, email: user.email }}>{children}</AdminShell>;
}
