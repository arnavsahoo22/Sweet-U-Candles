"use client";

import { useState, useTransition } from "react";
import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toast } from "@/components/ui/toast";
import { removeScentLeadAction } from "@/lib/actions/scent-leads";

export function CopyAddresses({ addresses }: { addresses: string[] }) {
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(addresses.join(", "));
      toast.success(`${addresses.length} addresses copied. Paste them into the Bcc line of an email.`);
    } catch {
      toast.error("Your browser blocked copying. Download the list instead.");
    }
  };
  return (
    <Button variant="secondary" size="sm" onClick={copy}>
      <Copy className="size-4" aria-hidden /> Copy addresses
    </Button>
  );
}

/** Asks once more in place, because removing a sign-up cannot be undone. */
export function RemoveLead({ id, name }: { id: string; name: string }) {
  const [asking, setAsking] = useState(false);
  const [pending, start] = useTransition();
  const remove = () =>
    start(async () => {
      const result = await removeScentLeadAction(id);
      if (result.ok) toast.success(result.message ?? "Removed.");
      else toast.error(result.error);
    });
  if (!asking) return <Button variant="ghost" size="sm" onClick={() => setAsking(true)} aria-label={`Remove ${name}`}>Remove</Button>;
  return (
    <span className="inline-flex items-center gap-2">
      <span className="text-xs text-ink-muted">Remove for good?</span>
      <Button variant="danger" size="sm" onClick={remove} loading={pending}>Remove</Button>
      <Button variant="ghost" size="sm" onClick={() => setAsking(false)} disabled={pending}>Keep</Button>
    </span>
  );
}
