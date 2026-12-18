/**
 * Public Supabase configuration. Both values are safe to ship to the browser:
 * the publishable/anon key only grants what Row Level Security allows.
 * Supports the legacy "anon" key name and the newer "publishable" key name.
 */
export function getSupabaseConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  // `||` rather than `??`: a blank anon key (e.g. an empty dashboard field)
  // should still fall back to the publishable key.
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();

  if (!url || !key) {
    throw new Error(
      "Missing Supabase configuration. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY " +
        "(or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY); see .env.example.",
    );
  }
  return { url, key };
}
