import { MAX_TITLE_LENGTH } from "@/lib/documents/schema";
import type { TiptapDoc } from "@/lib/documents/types";
import { markdownToDoc, textToDoc } from "./convert";

export const MAX_IMPORT_MB = 1;
export const MAX_IMPORT_BYTES = MAX_IMPORT_MB * 1024 * 1024;
export const SUPPORTED_EXTENSIONS = [".txt", ".md", ".markdown"] as const;
export const ACCEPT_ATTRIBUTE = [...SUPPORTED_EXTENSIONS, "text/plain", "text/markdown"].join(",");

export type ImportResult =
  | { ok: true; title: string; content: TiptapDoc; format: "markdown" | "text" }
  | { ok: false; error: string };

type FileLike = Pick<File, "name" | "size"> & { arrayBuffer(): Promise<ArrayBuffer> };

export function getExtension(name: string) {
  const dot = name.lastIndexOf(".");
  return dot === -1 ? "" : name.slice(dot).toLowerCase();
}

/** Cheap checks that don't need to read the file. */
export function validateImportFile(file: Pick<File, "name" | "size">): string | null {
  const ext = getExtension(file.name);
  if (!(SUPPORTED_EXTENSIONS as readonly string[]).includes(ext)) {
    return `“${file.name}” isn't supported. Import a .txt or .md file.`;
  }
  if (file.size === 0) return `“${file.name}” is empty.`;
  if (file.size > MAX_IMPORT_BYTES) return `“${file.name}” is larger than ${MAX_IMPORT_MB} MB.`;
  return null;
}

export function titleFromFilename(name: string) {
  const base = name.replace(/\.[^.]+$/, "").replace(/_+/g, " ").trim();
  // Truncate by whole characters so an emoji is never split into a lone
  // surrogate, while staying within the schema's UTF-16 length limit.
  let title = "";
  for (const ch of base || "Imported document") {
    if (title.length + ch.length > MAX_TITLE_LENGTH) break;
    title += ch;
  }
  return title;
}

/** Validates, decodes (strict UTF-8) and converts a file into editor JSON. */
export async function readImportFile(file: FileLike): Promise<ImportResult> {
  const problem = validateImportFile(file);
  if (problem) return { ok: false, error: problem };

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
  } catch {
    return { ok: false, error: `“${file.name}” isn't valid UTF-8 text.` };
  }
  if (text.includes("\u0000")) {
    return { ok: false, error: `“${file.name}” looks like a binary file.` };
  }
  if (!text.trim()) return { ok: false, error: `“${file.name}” is empty.` };

  const isMarkdown = getExtension(file.name) !== ".txt";
  return {
    ok: true,
    title: titleFromFilename(file.name),
    content: isMarkdown ? markdownToDoc(text) : textToDoc(text),
    format: isMarkdown ? "markdown" : "text",
  };
}
