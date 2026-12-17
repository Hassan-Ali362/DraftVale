import { describe, expect, it } from "vitest";
import { capabilitiesFor } from "@/lib/documents/permissions";
import { shareSchema, tiptapDocSchema, updateDocumentSchema } from "@/lib/documents/schema";

describe("capabilitiesFor", () => {
  it("gives viewers read-only access", () => {
    expect(capabilitiesFor("viewer")).toEqual({
      canRead: true,
      canEdit: false,
      canRename: false,
      canShare: false,
      canDelete: false,
    });
  });
  it("lets editors edit but never share or delete", () => {
    const c = capabilitiesFor("editor");
    expect(c.canEdit && c.canRename).toBe(true);
    expect(c.canShare || c.canDelete).toBe(false);
  });
  it("denies everything without a role", () => {
    expect(Object.values(capabilitiesFor(null)).some(Boolean)).toBe(false);
  });
});

describe("request schemas", () => {
  it("requires a base version and at least one field on update", () => {
    expect(updateDocumentSchema.safeParse({ title: "x" }).success).toBe(false);
    expect(updateDocumentSchema.safeParse({ baseVersion: 1 }).success).toBe(false);
    expect(updateDocumentSchema.safeParse({ baseVersion: 1, title: "  Plan  " }).data?.title).toBe("Plan");
  });

  it("rejects content that isn't a Tiptap doc", () => {
    expect(tiptapDocSchema.safeParse({ type: "paragraph", content: [] }).success).toBe(false);
    expect(tiptapDocSchema.safeParse("<p>hi</p>").success).toBe(false);
    expect(tiptapDocSchema.safeParse({ type: "doc", content: [{ type: "paragraph" }] }).success).toBe(true);
  });

  it("rejects oversized documents", () => {
    const huge = { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "a".repeat(1_100_000) }] }] };
    expect(tiptapDocSchema.safeParse(huge).success).toBe(false);
  });

  it("normalizes share emails and restricts permissions", () => {
    expect(shareSchema.parse({ email: " Ada@Example.COM ", permission: "editor" }).email).toBe("ada@example.com");
    expect(shareSchema.safeParse({ email: "ada@example.com", permission: "owner" }).success).toBe(false);
  });
});

describe("tiptapDocSchema limits", () => {
  const nested = (levels: number) => {
    let node: { type: string; content?: unknown[] } = { type: "paragraph" };
    for (let i = 1; i < levels; i++) node = { type: "blockquote", content: [node] };
    return { type: "doc", content: [node] };
  };

  it("accepts nesting up to the limit and rejects one level more", () => {
    expect(tiptapDocSchema.safeParse(nested(40)).success).toBe(true);
    const tooDeep = tiptapDocSchema.safeParse(nested(41));
    expect(tooDeep.success).toBe(false);
    expect(tooDeep.error?.issues[0]?.message).toBe("Document is nested too deeply");
  });

  it("rejects a very wide document with a validation error instead of throwing", () => {
    const wide = { type: "doc", content: Array.from({ length: 150_000 }, () => ({ type: "horizontalRule" })) };
    const result = tiptapDocSchema.safeParse(wide);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toBe("Document is too large (1 MB limit)");
  });
});
