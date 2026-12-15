"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Mail, MailCheck, User } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { signupSchema } from "@/lib/documents/schema";
import { FormField, IconInput } from "./form-field";
import { PasswordInput } from "./password-input";

type Field = "displayName" | "email" | "password";
type Errors = Partial<Record<Field | "form", string>>;

export function SignupForm() {
  const router = useRouter();
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [sentTo, setSentTo] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = signupSchema.safeParse({
      displayName: form.get("displayName"),
      email: form.get("email"),
      password: form.get("password"),
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as Field] ??= issue.message;
      setErrors(next);
      return;
    }

    setPending(true);
    setErrors({});
    const { data, error } = await createClient().auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: { display_name: parsed.data.displayName },
        emailRedirectTo: `${window.location.origin}/auth/confirm?next=/documents`,
      },
    });
    setPending(false);

    if (error) {
      setErrors({
        form: /rate limit/i.test(error.message)
          ? "Too many sign-up attempts right now. Please wait a few minutes and try again."
          : /password/i.test(error.message)
            ? error.message
            : "We couldn't create your account. Please try again.",
      });
      return;
    }
    if (data.session) {
      router.replace("/documents");
      router.refresh();
      return;
    }
    // Email confirmation is required (or the address is already registered —
    // we intentionally show the same message so emails can't be probed).
    setSentTo(parsed.data.email);
  }

  if (sentTo) {
    return (
      <div className="space-y-4" role="status">
        <span className="mx-auto flex size-12 items-center justify-center rounded-full bg-blue-soft text-blue">
          <MailCheck className="size-6" />
        </span>
        <h1 className="mx-auto max-w-none text-center text-[2rem] leading-[1.15] font-[640] tracking-[-0.03em] text-ink sm:text-[2.125rem]">Check your inbox</h1>
        <p className="text-center text-[0.9375rem] text-ink-3">
          We sent a confirmation link to <span className="font-medium text-ink">{sentTo}</span>. Open it to
          activate your account, then sign in.
        </p>
        <Button asChild variant="outline" size="lg" className="h-12 w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-6">
      <div className="space-y-2.5">
        <h1 className="mx-auto max-w-none text-center text-[2rem] leading-[1.15] font-[640] tracking-[-0.03em] text-ink sm:text-[2.125rem]">Create your account</h1>
        <p className="text-center text-[0.9375rem] text-ink-3">Write and share drafts with your team.</p>
      </div>

      {errors.form && (
        <p role="alert" className="rounded-[var(--radius-input)] border border-error/20 bg-error-soft px-3.5 py-2.5 text-sm text-error">
          {errors.form}
        </p>
      )}

      <FormField id="displayName" label="Full name" error={errors.displayName}>
        <IconInput
          icon={User}
          placeholder="Your full name"
          id="displayName"
          name="displayName"
          autoComplete="name"
          required
          autoFocus
          aria-invalid={Boolean(errors.displayName)}
          aria-describedby={errors.displayName ? "displayName-error" : undefined}
        />
      </FormField>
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
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
        />
      </FormField>
      <FormField id="password" label="Password" error={errors.password} hint="At least 8 characters">
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          required
          aria-invalid={Boolean(errors.password)}
          placeholder="Create a password"
          aria-describedby={errors.password ? "password-error password-hint" : "password-hint"}
        />
      </FormField>

      <Button type="submit" size="lg" className="h-12 w-full text-base" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Creating account…" : "Create account"}
      </Button>

      <p className="text-center text-[0.9375rem] text-ink-3">
        Already have an account?{" "}
        <Link href="/login" className="ml-1 rounded font-semibold text-blue underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
