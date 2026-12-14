"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { createClient } from "@/lib/supabase/client";
import { signupSchema } from "@/lib/documents/schema";
import { FormField } from "./form-field";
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
        <span className="flex size-10 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <MailCheck className="size-5" />
        </span>
        <h1 className="text-2xl font-semibold tracking-tight">Check your inbox</h1>
        <p className="text-sm text-muted-foreground">
          We sent a confirmation link to <span className="font-medium text-foreground">{sentTo}</span>. Open it to
          activate your account, then sign in.
        </p>
        <Button asChild variant="outline" className="h-10 w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="space-y-5">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-semibold tracking-tight">Create your workspace</h1>
        <p className="text-sm text-muted-foreground">Write, import and share documents with your team.</p>
      </div>

      {errors.form && (
        <p role="alert" className="rounded-md border border-destructive/20 bg-destructive/5 px-3 py-2 text-sm text-destructive">
          {errors.form}
        </p>
      )}

      <FormField id="displayName" label="Name" error={errors.displayName}>
        <Input
          id="displayName"
          name="displayName"
          autoComplete="name"
          required
          autoFocus
          aria-invalid={Boolean(errors.displayName)}
          aria-describedby={errors.displayName ? "displayName-error" : undefined}
          className="h-10"
        />
      </FormField>
      <FormField id="email" label="Work email" error={errors.email}>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          aria-invalid={Boolean(errors.email)}
          aria-describedby={errors.email ? "email-error" : undefined}
          className="h-10"
        />
      </FormField>
      <FormField id="password" label="Password" error={errors.password} hint="At least 8 characters.">
        <PasswordInput
          id="password"
          name="password"
          autoComplete="new-password"
          required
          aria-invalid={Boolean(errors.password)}
          aria-describedby={errors.password ? "password-error" : "password-hint"}
          className="h-10"
        />
      </FormField>

      <Button type="submit" className="h-10 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Creating account…" : "Create account"}
      </Button>

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-foreground underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </form>
  );
}
