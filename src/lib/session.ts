import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/documents/data";

export type CurrentUser = { id: string; email: string; displayName: string | null };

/** Verified current user (validated with Supabase Auth). Redirects to /login when signed out. */
export const requireUser = cache(async () => {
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
