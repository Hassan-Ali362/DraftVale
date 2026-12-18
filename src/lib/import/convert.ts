import { Lexer, type Token, type Tokens } from "marked";
import type { TiptapDoc, TiptapNode } from "@/lib/documents/types";

type Mark = NonNullable<TiptapNode["marks"]>[number];

const MAX_HEADING_LEVEL = 3;
const SAFE_LINK = /^(https?:|mailto:)/i;

/**
 * Converts Markdown into Tiptap JSON by walking marked's token tree.
 * No HTML is ever produced or parsed, so imported files cannot inject markup:
 * raw HTML in the source is kept as literal text.
 */
export function markdownToDoc(markdown: string): TiptapDoc {
  const tokens = new Lexer({ gfm: true }).lex(normalizeNewlines(markdown));
  return finalize(blocks(tokens));
}

/** Plain text: blank lines separate paragraphs; single newlines become line breaks. */
export function textToDoc(text: string): TiptapDoc {
  const paragraphs = normalizeNewlines(text)
    .split(/\n{2,}/)
    .map((p) => p.replace(/^\n+|\n+$/g, ""))
    .filter((p) => p.trim().length > 0);

  return finalize(
    paragraphs.map((p) => ({
      type: "paragraph",
      content: p.split("\n").flatMap((line, i): TiptapNode[] => {
        const parts: TiptapNode[] = i > 0 ? [{ type: "hardBreak" }] : [];
        if (line.length) parts.push({ type: "text", text: line });
        return parts;
      }),
    })),
  );
}

function normalizeNewlines(input: string) {
  return input.replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
}

function finalize(content: TiptapNode[]): TiptapDoc {
  return { type: "doc", content: content.length ? content : [{ type: "paragraph" }] };
}

function blocks(tokens: Token[]): TiptapNode[] {
  return tokens.flatMap((token): TiptapNode[] => {
    switch (token.type) {
      case "heading": {
        const t = token as Tokens.Heading;
        const content = inline(t.tokens);
        return [
          {
            type: "heading",
            attrs: { level: Math.min(t.depth, MAX_HEADING_LEVEL) },
            ...(content.length ? { content } : {}),
          },
        ];
      }
      case "paragraph":
        return paragraph(inline((token as Tokens.Paragraph).tokens));
      case "text": {
        const t = token as Tokens.Text;
        return paragraph(t.tokens ? inline(t.tokens) : textNodes(t.text));
      }
      case "list": {
        const t = token as Tokens.List;
        const items = t.items.map(listItem);
        if (!items.length) return [];
        return [
          t.ordered
            ? {
                type: "orderedList",
                attrs: { start: typeof t.start === "number" ? t.start : 1 },
                content: items,
              }
            : { type: "bulletList", content: items },
        ];
      }
      case "blockquote": {
        const inner = blocks((token as Tokens.Blockquote).tokens);
        return inner.length ? [{ type: "blockquote", content: inner }] : [];
      }
      case "code": {
        const t = token as Tokens.Code;
        return [
          {
            type: "codeBlock",
            attrs: { language: t.lang || null },
            ...(t.text ? { content: [{ type: "text", text: t.text }] } : {}),
          },
        ];
      }
      case "hr":
        return [{ type: "horizontalRule" }];
      case "table": {
        // Tables are out of scope for the editor; keep the data as readable rows.
        const t = token as Tokens.Table;
        const rows = [t.header, ...t.rows];
        return rows.flatMap((row) =>
          paragraph(
            row.flatMap((cell, i) => [
              ...(i > 0 ? textNodes(" | ") : []),
              ...inline(cell.tokens),
            ]),
          ),
        );
      }
      case "html":
        return paragraph(textNodes((token as Tokens.HTML).text.trim()));
      case "space":
      case "def":
        return [];
      default:
        return "raw" in token && typeof token.raw === "string"
          ? paragraph(textNodes(token.raw.trim()))
          : [];
    }
  });
}

function listItem(item: Tokens.ListItem): TiptapNode {
  const content = blocks(item.tokens);
  // A list item must start with a paragraph in the Tiptap schema.
  if (!content.length || content[0].type !== "paragraph") {
    content.unshift({ type: "paragraph" });
  }
  return { type: "listItem", content };
}

function paragraph(content: TiptapNode[]): TiptapNode[] {
  return content.length ? [{ type: "paragraph", content }] : [];
}

function textNodes(text: string, marks: Mark[] = []): TiptapNode[] {
  if (!text) return [];
  return [{ type: "text", text, ...(marks.length ? { marks } : {}) }];
}

function inline(tokens: Token[] | undefined, marks: Mark[] = []): TiptapNode[] {
  if (!tokens) return [];
  return tokens.flatMap((token): TiptapNode[] => {
    switch (token.type) {
      case "strong":
        return inline((token as Tokens.Strong).tokens, [...marks, { type: "bold" }]);
      case "em":
        return inline((token as Tokens.Em).tokens, [...marks, { type: "italic" }]);
      case "del":
        return inline((token as Tokens.Del).tokens, [...marks, { type: "strike" }]);
      case "codespan":
        return textNodes(decodeEntities((token as Tokens.Codespan).text), [...marks, { type: "code" }]);
      case "link": {
        const t = token as Tokens.Link;
        const linkMarks = SAFE_LINK.test(t.href)
          ? [...marks, { type: "link", attrs: { href: t.href } }]
          : marks;
        return inline(t.tokens, linkMarks);
      }
      case "image":
        return textNodes((token as Tokens.Image).text, marks);
      case "br":
        return [{ type: "hardBreak" }];
      case "text": {
        const t = token as Tokens.Text;
        return t.tokens ? inline(t.tokens, marks) : textNodes(decodeEntities(t.text), marks);
      }
      case "escape":
        return textNodes((token as Tokens.Escape).text, marks);
      case "html":
        return textNodes((token as Tokens.HTML).text, marks);
      default:
        return "raw" in token && typeof token.raw === "string" ? textNodes(token.raw, marks) : [];
    }
  });
}

/** marked escapes a few characters in text tokens; restore them as literal text. */
function decodeEntities(text: string) {
  return text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}
