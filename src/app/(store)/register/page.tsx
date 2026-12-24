import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthForm } from "@/components/auth/auth-form";
import { getCurrentUser, getSafeNext } from "@/lib/server/auth";

export const metadata: Metadata = { title: "Create an account" };

export default async function RegisterPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = getSafeNext((await searchParams).next);
  if (await getCurrentUser()) redirect(next ?? "/account");
  return (
    <AuthShell
      title="Create your account"
      intro="Keep your ScentDNA profile, track orders and reorder your favourite blends in one tap."
      aside={<>Your scent profile stays private. We only use it to recommend candles you&apos;ll love.</>}
    >
      <AuthForm mode="register" next={next} />
    </AuthShell>
  );
}
