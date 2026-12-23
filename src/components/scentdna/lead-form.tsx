"use client";

import { useState, useTransition } from "react";
import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { saveScentLeadAction } from "@/lib/actions/scent-leads";
import type { ScentAnswers } from "@/lib/domain/scentdna";

/** Lets a visitor leave their name and email with their result. The marketing box always starts empty. */
export function LeadForm({ answers }: { answers: ScentAnswers }) {
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [savedAs, setSavedAs] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const name = String(form.get("name") ?? "").trim();
    start(async () => {
      const result = await saveScentLeadAction({ name, email: form.get("email"), marketingConsent: form.get("marketingConsent") === "on" }, answers);
      setErrors(result.ok ? {} : (result.fieldErrors ?? {}));
      setProblem(result.ok || result.fieldErrors ? null : result.error);
      if (result.ok) setSavedAs(name);
    });
  };

  if (savedAs) {
    return (
      <p role="status" className="fade-in flex items-center gap-3 text-lg text-ink">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-ink text-shell"><Check className="size-4" aria-hidden /></span>
        Thank you, {savedAs.split(" ")[0]}. We have your ScentDNA.
      </p>
    );
  }
  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" error={errors.name}>{(props) => <Input {...props} name="name" autoComplete="name" maxLength={80} />}</Field>
        <Field label="Email" error={errors.email}>{(props) => <Input {...props} name="email" type="email" autoComplete="email" maxLength={254} />}</Field>
      </div>
      <label className="flex cursor-pointer items-start gap-3 text-sm text-ink-muted">
        <input type="checkbox" name="marketingConsent" className="mt-0.5 size-4 accent-rose" />
        Email me about new candles and offers that suit my scent. I can ask to stop at any time.
      </label>
      {problem && <p role="alert" className="text-sm font-medium text-danger">{problem}</p>}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <Button type="submit" loading={pending}>Save my ScentDNA</Button>
        <p className="text-xs text-ink-muted">Sweet U keeps your name, email and result. We never sell them.</p>
      </div>
    </form>
  );
}
