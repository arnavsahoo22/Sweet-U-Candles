import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";
import { getCurrentUser, getSafeNext } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Sign in" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = getSafeNext((await searchParams).next);
  const user = await getCurrentUser();
  if (user) redirect(next ?? (user.isAdmin ? "/admin" : "/account"));
  return (
    <AuthShell
      title="Welcome back"
      intro="Sign in to shop, take the ScentDNA quiz or create a custom candle in the Scent Lab."
      aside={<>Demo accounts are listed in the project README.</>}
    >
      <AuthForm mode="login" next={next} />
    </AuthShell>
  );
}
