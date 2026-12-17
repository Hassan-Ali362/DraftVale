import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/lib/safe-redirect";

describe("safeNextPath", () => {
  it("keeps same-origin paths with query and hash", () => {
    expect(safeNextPath("/documents/abc?tab=share#top")).toBe("/documents/abc?tab=share#top");
  });

  it("falls back when missing or relative", () => {
    expect(safeNextPath(null)).toBe("/documents");
    expect(safeNextPath("")).toBe("/documents");
    expect(safeNextPath("documents")).toBe("/documents");
    expect(safeNextPath(undefined, "/home")).toBe("/home");
  });

  it.each([
    "//evil.com",
    "/\\evil.com",
    "/\t/evil.com",
    "/\n/evil.com",
    "/\r/evil.com",
    "/docs\\..\\..\\evil",
    "https://evil.com",
    "javascript:alert(1)",
  ])("rejects off-site destination %j", (value) => {
    expect(safeNextPath(value)).toBe("/documents");
  });
});
