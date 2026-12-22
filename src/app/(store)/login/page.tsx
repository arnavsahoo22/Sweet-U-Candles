import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";
import { getCurrentUser } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Sign in" };

function safeNext(next?: string) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : undefined;
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  const user = await getCurrentUser();
  if (user) redirect(safeNext(next) ?? (user.role === "ADMIN" ? "/admin" : "/account"));
  return (
    <AuthShell
      title="Welcome back"
      intro="Sign in to see your orders, saved ScentDNA and custom blends."
      aside={<>Demo accounts are listed in the project README.</>}
    >
      <AuthForm mode="login" next={safeNext(next)} />
    </AuthShell>
  );
}
