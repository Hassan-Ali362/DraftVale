import { afterEach, describe, expect, it, vi } from "vitest";
import { getSupabaseConfig } from "@/lib/env";

const SUPABASE_URL = "https://example.supabase.co";

afterEach(() => {
  vi.unstubAllEnvs();
});

function stub(env: Record<string, string | undefined>) {
  for (const name of [
    "NEXT_PUBLIC_SUPABASE_URL",
    "NEXT_PUBLIC_SUPABASE_ANON_KEY",
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
  ]) {
    vi.stubEnv(name, env[name]);
  }
}

describe("getSupabaseConfig", () => {
  it("prefers the anon key", () => {
    stub({
      NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable",
    });
    expect(getSupabaseConfig()).toEqual({ url: SUPABASE_URL, key: "anon" });
  });

  it("falls back to the publishable key when the anon key is blank", () => {
    stub({
      NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "  ",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable",
    });
    expect(getSupabaseConfig()).toEqual({ url: SUPABASE_URL, key: "publishable" });
  });

  it("trims surrounding whitespace", () => {
    stub({ NEXT_PUBLIC_SUPABASE_URL: ` ${SUPABASE_URL}\n`, NEXT_PUBLIC_SUPABASE_ANON_KEY: " anon " });
    expect(getSupabaseConfig()).toEqual({ url: SUPABASE_URL, key: "anon" });
  });

  it("throws when configuration is missing", () => {
    stub({ NEXT_PUBLIC_SUPABASE_URL: SUPABASE_URL });
    expect(() => getSupabaseConfig()).toThrow(/Missing Supabase configuration/);
  });
});
