import { beforeEach, describe, expect, it } from "vitest";
import { checkRateLimit, resetRateLimits } from "@/lib/api/rate-limit";
import { createDocumentSchema, shareSchema, updateDocumentSchema, updateShareSchema } from "@/lib/documents/schema";

describe("rate limiter", () => {
  beforeEach(resetRateLimits);

  it("allows up to the limit then blocks with a retry hint", () => {
    for (let i = 0; i < 3; i++) expect(checkRateLimit("k", 3, 1000, 0).ok).toBe(true);
    const blocked = checkRateLimit("k", 3, 1000, 10);
    expect(blocked).toEqual({ ok: false, retryAfter: 1 });
  });

  it("tracks keys separately and resets after the window", () => {
    for (let i = 0; i < 4; i++) checkRateLimit("a", 3, 1000, 0);
    expect(checkRateLimit("b", 3, 1000, 0).ok).toBe(true);
    expect(checkRateLimit("a", 3, 1000, 1001).ok).toBe(true);
  });
});

describe("strict request schemas (mass assignment)", () => {
  it("rejects unknown keys", () => {
    expect(createDocumentSchema.safeParse({ title: "x", owner_id: "evil" }).success).toBe(false);
    expect(updateDocumentSchema.safeParse({ title: "x", baseVersion: 1, version: 99 }).success).toBe(false);
    expect(shareSchema.safeParse({ email: "a@b.co", permission: "viewer", role: "owner" }).success).toBe(false);
    expect(updateShareSchema.safeParse({ permission: "viewer", document_id: "x" }).success).toBe(false);
  });

  it("still accepts valid bodies", () => {
    expect(createDocumentSchema.safeParse({ title: "ok" }).success).toBe(true);
    expect(updateDocumentSchema.safeParse({ title: "ok", baseVersion: 1 }).success).toBe(true);
  });
});
