"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Archive, Eye, EyeOff, RotateCcw } from "lucide-react";
import { setProductStatusAction } from "@/lib/actions/admin/products";
import { Button, ButtonLink } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";

export function ProductStatusActions({ productId, status, slug }: { productId: string; status: string; slug: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const change = (next: "DRAFT" | "PUBLISHED" | "ARCHIVED") =>
    start(async () => {
      const result = await setProductStatusAction(productId, next);
      if (result.ok) {
        toast.success(result.message ?? "Updated.");
        router.refresh();
      } else toast.error(result.error);
    });
  return (
    <div className="flex flex-wrap gap-2">
      {status === "PUBLISHED" && <ButtonLink href={`/shop/${slug}`} variant="ghost" size="sm" target="_blank"><Eye className="size-4" aria-hidden /> View in shop</ButtonLink>}
      {status === "PUBLISHED" && <Button size="sm" variant="secondary" loading={pending} onClick={() => change("DRAFT")}><EyeOff className="size-4" aria-hidden /> Unpublish</Button>}
      {status !== "ARCHIVED" && <Button size="sm" variant="secondary" loading={pending} onClick={() => change("ARCHIVED")}><Archive className="size-4" aria-hidden /> Archive</Button>}
      {status === "ARCHIVED" && <Button size="sm" variant="secondary" loading={pending} onClick={() => change("DRAFT")}><RotateCcw className="size-4" aria-hidden /> Restore as draft</Button>}
      {status !== "PUBLISHED" && <Button size="sm" loading={pending} onClick={() => change("PUBLISHED")}><Eye className="size-4" aria-hidden /> Publish</Button>}
    </div>
  );
}
