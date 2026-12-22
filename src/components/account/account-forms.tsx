"use client";

import { useState, useTransition } from "react";
import { updateProfileAction, setMarketingConsentAction } from "@/lib/actions/account";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { toast } from "@/components/ui/toast";

export function ProfileForm({ name: initialName, phone: initialPhone }: { name: string; phone: string }) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [pending, start] = useTransition();
  const dirty = name !== initialName || phone !== initialPhone;
  return (
    <form
      className="mt-4 space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const result = await updateProfileAction({ name, phone });
          if (result.ok) {
            setErrors({});
            toast.success(result.message ?? "Saved.");
          } else {
            setErrors(result.fieldErrors ?? {});
            toast.error(result.error);
          }
        });
      }}
    >
      <Field label="Name" error={errors.name}>{(p) => <Input {...p} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />}</Field>
      <Field label="Phone" optional error={errors.phone}>{(p) => <Input {...p} value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" autoComplete="tel" />}</Field>
      <Button type="submit" size="sm" variant="secondary" disabled={!dirty} loading={pending}>Save details</Button>
    </form>
  );
}

export function ConsentToggle({ initial, unsubscribedAt }: { initial: boolean; unsubscribedAt: string | null }) {
  const [consent, setConsent] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <div className="mt-3">
      <label className="flex cursor-pointer items-start justify-between gap-4">
        <span className="text-sm">
          <span className="font-medium">Scent recommendations</span>
          <span className="mt-0.5 block text-xs text-ink-muted">Occasional emails when a new candle matches your ScentDNA. Simulated in this demo; nothing is sent.</span>
        </span>
        <input
          type="checkbox"
          role="switch"
          checked={consent}
          disabled={pending}
          onChange={(e) => {
            const next = e.target.checked;
            setConsent(next);
            start(async () => {
              const result = await setMarketingConsentAction(next);
              if (result.ok) toast.success(result.message ?? "Saved.");
              else {
                setConsent(!next);
                toast.error(result.error);
              }
            });
          }}
          className="peer sr-only"
        />
        <span aria-hidden className="relative mt-0.5 h-6 w-11 shrink-0 rounded-full bg-line-strong transition-colors duration-200 peer-checked:bg-amethyst peer-focus-visible:ring-3 peer-focus-visible:ring-amethyst/30 after:absolute after:left-0.5 after:top-0.5 after:size-5 after:rounded-full after:bg-white after:shadow after:transition-transform after:duration-200 peer-checked:after:translate-x-5" />
      </label>
      {!consent && unsubscribedAt && <p className="mt-3 text-xs text-ink-subtle">Unsubscribed {new Date(unsubscribedAt).toLocaleDateString("en-US", { dateStyle: "medium" })}.</p>}
    </div>
  );
}
