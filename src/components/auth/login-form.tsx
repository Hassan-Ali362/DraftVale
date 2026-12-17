"use client";

import { useState } from "react";
import Link from "next/link";     

import { useRouter, useSearchParams } from "next/navigation";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { credentialsSchema } from "@/lib/documents/schema";
import { safeNextPath } from "@/lib/safe-redirect";
import { FormField, IconInput } from "./form-field";
import { PasswordInput } from "./password-input";

type Errors = Partial<Record<"email" | "password" | "form", string>>;

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  // With PKCE, Supabase confirms the address before redirecting here; the code
  // exchange only fails if the link was opened in a different browser or expired.
  const notice =
    params.get("error") === "confirm"
      ? "We couldn't finish signing you in from that link. If you just confirmed your email, sign in below."
      : null;

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = credentialsSchema.safeParse({ email: form.get("email"), password: form.get("password") });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as "email" | "password"] ??= issue.message;
      setErrors(next);
      return;
    }

    setPending(true);
    setErrors({});
    const { error } = await createClient().auth.signInWithPassword(parsed.data);
    if (error) {
      setPending(false);
      setErrors({
        form: /confirm/i.test(error.message)
          ? "Please confirm your email first — check your inbox for the link."
          : error.status === 400
            ? "That email and password don't match an account."
            : "We couldn't sign you in right now. Please try again.",
      });
      return;
    }
    router.replace(safeNextPath(params.get("next")));
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <div className="space-y-2.5">
        <h1 className="mx-auto max-w-none text-center text-[2rem] leading-[1.15] font-[640] tracking-[-0.03em] text-ink sm:text-[2.125rem]">Welcome back</h1>
        <p className="text-center text-[0.9375rem] text-ink-3">Sign in to your DraftVale workspace.</p>
      </div>

      {(errors.form || notice) && (
        <p role="alert" className="rounded-[var(--radius-input)] border border-error/20 bg-error-soft px-3.5 py-2.5 text-sm text-error">
          {errors.form ?? notice}
        </p>
      )}

      <FormField id="email" label="Email address" error={errors.email}>
        <IconInput
          icon={Mail}
          placeholder="you@company.com"
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          autoFocus
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
        />
      </FormField>
      <FormField id="password" label="Password" error={errors.password}>
        <PasswordInput
          id="password"
          name="password"
          autoComplete="current-password"
          required
          aria-invalid={Boolean(errors.password)}
          placeholder="Enter your password"
          aria-describedby={errors.password ? "password-error" : undefined}
        />
      </FormField>

      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Signing in…" : "Sign in"}
      </Button>

      <p className="text-center text-[0.9375rem] text-ink-3">
        New to DraftVale?{" "}
        <Link href="/signup" className="ml-1 rounded font-semibold text-blue underline-offset-4 hover:underline">
          Create an account
        </Link>
      </p>
    </form>
  );
}
