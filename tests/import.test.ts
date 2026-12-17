import { describe, expect, it } from "vitest";
import { markdownToDoc, textToDoc } from "@/lib/import/convert";
import { readImportFile, validateImportFile, titleFromFilename } from "@/lib/import/file";
import { tiptapDocSchema } from "@/lib/documents/schema";

const fileFrom = (name: string, body: string | Uint8Array) => {
  const bytes = typeof body === "string" ? new TextEncoder().encode(body) : body;
  return {
    name,
    size: bytes.byteLength,
    arrayBuffer: async () => bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer,
  };
};

describe("markdownToDoc", () => {
  it("maps headings, marks and lists to Tiptap nodes", () => {
    const doc = markdownToDoc("# Plan\n\nShip **bold** and *calm* work.\n\n- one\n- two\n\n1. first\n2. second\n");
    expect(doc.content[0]).toEqual({
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "Plan" }],
    });
    expect(doc.content[1].content).toEqual([
      { type: "text", text: "Ship " },
      { type: "text", text: "bold", marks: [{ type: "bold" }] },
      { type: "text", text: " and " },
      { type: "text", text: "calm", marks: [{ type: "italic" }] },
      { type: "text", text: " work." },
    ]);
    expect(doc.content[2].type).toBe("bulletList");
    expect(doc.content[2].content).toHaveLength(2);
    expect(doc.content[2].content?.[0]).toEqual({
      type: "listItem",
      content: [{ type: "paragraph", content: [{ type: "text", text: "one" }] }],
    });
    expect(doc.content[3]).toMatchObject({ type: "orderedList", attrs: { start: 1 } });
  });

  it("keeps raw HTML as literal text instead of markup", () => {
    const doc = markdownToDoc('<script>alert("x")</script>\n\nHello <img src=x onerror=alert(1)>');
    const json = JSON.stringify(doc);
    expect(json).not.toContain('"type":"html"');
    expect(json).toContain("<script>");
    // Every node type is one the editor schema knows.
    const types = new Set<string>();
    const walk = (n: { type: string; content?: unknown[] }) => {
      types.add(n.type);
      (n.content as typeof n[] | undefined)?.forEach(walk);
    };
    walk(doc);
    expect([...types].every((t) => ["doc", "paragraph", "text"].includes(t))).toBe(true);
  });

  it("drops unsafe link protocols but keeps the text", () => {
    const doc = markdownToDoc("[click](javascript:alert(1)) and [site](https://draftvale.example)");
    const json = JSON.stringify(doc);
    expect(json).not.toContain("javascript:");
    expect(json).toContain('"href":"https://draftvale.example"');
    expect(json).toContain("click");
  });

  it("clamps deep headings and produces a schema-valid document", () => {
    const doc = markdownToDoc("###### Deep\n\n> quote\n\n```ts\nconst a = 1;\n```\n\n---");
    expect(doc.content[0].attrs).toEqual({ level: 3 });
    expect(doc.content.map((n) => n.type)).toEqual(["heading", "blockquote", "codeBlock", "horizontalRule"]);
    expect(tiptapDocSchema.safeParse(doc).success).toBe(true);
  });

  it("never emits empty text nodes", () => {
    const doc = markdownToDoc("#\n\n**\n\n- \n");
    expect(JSON.stringify(doc)).not.toContain('"text":""');
  });
});

describe("textToDoc", () => {
  it("splits paragraphs on blank lines and keeps single line breaks", () => {
    const doc = textToDoc("Line one\r\nLine two\r\n\r\n\r\nSecond paragraph");
    expect(doc.content).toEqual([
      {
        type: "paragraph",
        content: [{ type: "text", text: "Line one" }, { type: "hardBreak" }, { type: "text", text: "Line two" }],
      },
      { type: "paragraph", content: [{ type: "text", text: "Second paragraph" }] },
    ]);
  });

  it("does not interpret markdown syntax in .txt files", () => {
    expect(textToDoc("# not a heading").content[0].type).toBe("paragraph");
  });
});

describe("file validation", () => {
  it("rejects unsupported extensions, empty and oversized files", () => {
    expect(validateImportFile({ name: "deck.pdf", size: 10 })).toMatch(/isn't supported/);
    expect(validateImportFile({ name: "notes.md", size: 0 })).toMatch(/empty/);
    expect(validateImportFile({ name: "notes.txt", size: 2 * 1024 * 1024 })).toMatch(/1 MB/);
    expect(validateImportFile({ name: "NOTES.MD", size: 10 })).toBeNull();
  });

  it("rejects binary content even with a .txt extension", async () => {
    const result = await readImportFile(fileFrom("photo.txt", new Uint8Array([0xff, 0xd8, 0xff, 0x00])));
    expect(result.ok).toBe(false);
  });

  it("reads a markdown file into a titled document", async () => {
    const result = await readImportFile(fileFrom("Q3_launch-plan.md", "# Launch\n\nBody"));
    expect(result).toMatchObject({ ok: true, title: "Q3 launch-plan", format: "markdown" });
  });

  it("derives a title from the filename", () => {
    expect(titleFromFilename("meeting_notes.txt")).toBe("meeting notes");
    expect(titleFromFilename(".md")).toBe("Imported document");
  });

  it("truncates long titles without splitting an emoji", () => {
    const title = titleFromFilename(`${"a".repeat(199)}🚀rest.md`);
    expect(title).toBe("a".repeat(199));
    expect(title.length).toBeLessThanOrEqual(200);
    expect(titleFromFilename(`${"🚀".repeat(150)}.md`)).toBe("🚀".repeat(100));
  });
});
