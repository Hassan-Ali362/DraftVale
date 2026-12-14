import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { expect, type Page } from "@playwright/test";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const admin = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
  auth: { persistSession: false, autoRefreshToken: false },
});

export type TestUser = { id: string; email: string; password: string; name: string };

/** Confirmed throwaway account created through the admin API (no email sent). */
export async function createTestUser(name: string): Promise<TestUser> {
  const email = `e2e-${name.toLowerCase()}-${randomBytes(4).toString("hex")}@example.com`;
  const password = randomBytes(16).toString("base64url");
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { display_name: `${name} Tester` },
  });
  if (error) throw error;
  return { id: data.user.id, email, password, name: `${name} Tester` };
}

export async function deleteTestUser(user?: TestUser) {
  if (user) await admin.auth.admin.deleteUser(user.id);
}

export async function signIn(page: Page, user: { email: string; password: string }) {
  await page.goto("/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/documents$/);
}

export async function waitForSaved(page: Page) {
  // The indicator exposes its real state; "Saved" only appears once the server has confirmed.
  await expect(page.locator('[data-status="saved"]')).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: /^Saved$/ })).toHaveCount(1);
}

/** Removes throwaway accounts left behind by an interrupted earlier run. */
export async function sweepStaleTestUsers() {
  const { data } = await admin.auth.admin.listUsers({ perPage: 1000 });
  for (const u of data?.users ?? []) {
    if (/^e2e-[a-z]+-[0-9a-f]{8}@example\.com$/.test(u.email ?? "")) await admin.auth.admin.deleteUser(u.id);
  }
}
