"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { loginAction, registerAction } from "@/lib/actions/auth";
import type { ActionResult } from "@/lib/actions/result";
import { Button } from "@/components/ui/button";
import { Checkbox, Field, FormError, Input } from "@/components/ui/field";

type Mode = "login" | "register";

export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const [state, action, pending] = useActionState<ActionResult | null, FormData>(mode === "login" ? loginAction : registerAction, null);
  // Controlled values so a failed attempt never wipes what the person typed.
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const errors = state && !state.ok ? state.fieldErrors ?? {} : {};
  const formError = state && !state.ok && !state.fieldErrors ? state.error : null;
  const otherHref = `${mode === "login" ? "/register" : "/login"}${next ? `?next=${encodeURIComponent(next)}` : ""}`;

  return (
    <form action={action} noValidate className="space-y-5" aria-describedby={formError ? "auth-error" : undefined}>
      {next && <input type="hidden" name="next" value={next} />}
      <div id="auth-error"><FormError message={formError} /></div>
      {mode === "register" && (
        <Field label="Full name" error={errors.name}>
          {(p) => <Input {...p} name="name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} required />}
        </Field>
      )}
      <Field label="Email" error={errors.email}>
        {(p) => <Input {...p} name="email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} required />}
      </Field>
      <Field label="Password" error={errors.password} hint={mode === "register" ? "At least 8 characters, with a letter and a number." : undefined}>
        {(p) => (
          <div className="relative">
            <Input
              {...p}
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="pr-11"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-r-md text-ink-muted hover:text-charcoal"
              aria-label={showPassword ? "Hide password" : "Show password"}
              aria-pressed={showPassword}
            >
              {showPassword ? <EyeOff className="size-4" aria-hidden /> : <Eye className="size-4" aria-hidden />}
            </button>
          </div>
        )}
      </Field>
      {mode === "register" && (
        <Checkbox
          name="marketingConsent"
          label="Send me new scents and offers"
          description="Optional. You can change this any time from your account."
        />
      )}
      <Button type="submit" size="lg" className="w-full" loading={pending}>
        {mode === "login" ? "Sign in" : "Create account"}
      </Button>
      <p className="text-center text-sm text-ink-muted">
        {mode === "login" ? "New to Sweet U?" : "Already have an account?"}{" "}
        <Link href={otherHref} className="font-semibold text-amethyst underline-offset-4 hover:underline">
          {mode === "login" ? "Create an account" : "Sign in"}
        </Link>
      </p>
    </form>
  );
}
