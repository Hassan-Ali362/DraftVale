import "server-only";

import { cache } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/documents/data";

export type CurrentUser = { id: string; email: string; displayName: string | null };

/** Verified current user (validated with Supabase Auth). Redirects to /login when signed out. */
export const requireUser = cache(async () => {
  // Supabase checks token expiry against the current time. Under Cache Components
  // that read must happen per request, never in a prerendered shell, so mark it
  // as I/O first. Every caller renders inside a <Suspense> boundary.
  await io();
  const supabase = await createClient();
  const user = await getUser(supabase);
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("email, display_name")
    .eq("id", user.id)
    .maybeSingle();

  const current: CurrentUser = {
    id: user.id,
    email: profile?.email ?? user.email ?? "",
    displayName: profile?.display_name ?? null,
  };
  return { supabase, user: current };
});
