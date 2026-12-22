import type { Metadata } from "next";
import { Lock } from "lucide-react";
import { ButtonLink } from "@/components/ui/button";

export const metadata: Metadata = { title: "Not available", robots: { index: false } };

export default function UnauthorizedPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col items-start px-5 pb-28 pt-20 md:px-8">
      <span className="grid size-12 place-items-center rounded-full bg-lilac text-amethyst"><Lock className="size-5" aria-hidden /></span>
      <h1 className="display-md mt-6 text-plum">This area is for the Sweet U team</h1>
      <p className="mt-3 text-ink-muted">
        Your account doesn&apos;t have access to the business dashboard. If you work here, sign in with your staff account.
      </p>
      <div className="mt-8 flex flex-wrap gap-2">
        <ButtonLink href="/shop">Back to the shop</ButtonLink>
        <ButtonLink href="/account" variant="secondary">My account</ButtonLink>
      </div>
    </div>
  );
}
