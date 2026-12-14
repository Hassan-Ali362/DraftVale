import { z } from "zod";

export const MAX_TITLE_LENGTH = 200;
/** Serialized editor JSON limit (bytes, approximately). Mirrors the DB check. */
export const MAX_CONTENT_BYTES = 1_000_000;
const MAX_DEPTH = 40;

type Node = {
  type: string;
  text?: string;
  attrs?: Record<string, unknown>;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  content?: Node[];
};

const markSchema = z.object({
  type: z.string().min(1).max(40),
  attrs: z.record(z.string(), z.unknown()).optional(),
});

const nodeSchema: z.ZodType<Node> = z.lazy(() =>
  z.object({
    type: z.string().min(1).max(40),
    text: z.string().optional(),
    attrs: z.record(z.string(), z.unknown()).optional(),
    marks: z.array(markSchema).max(20).optional(),
    content: z.array(nodeSchema).optional(),
  }),
);

function depth(node: Node, level = 0): number {
  if (!node.content?.length) return level;
  return Math.max(...node.content.map((child) => depth(child, level + 1)));
}

export const tiptapDocSchema = z
  .object({
    type: z.literal("doc"),
    content: z.array(nodeSchema),
  })
  .refine((doc) => depth(doc as Node) <= MAX_DEPTH, "Document is nested too deeply")
  .refine(
    (doc) => new TextEncoder().encode(JSON.stringify(doc)).length <= MAX_CONTENT_BYTES,
    "Document is too large (1 MB limit)",
  );

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title cannot be empty")
  .max(MAX_TITLE_LENGTH, `Title must be ${MAX_TITLE_LENGTH} characters or fewer`);

export const createDocumentSchema = z.object({
  title: titleSchema.optional(),
  content: tiptapDocSchema.optional(),
});

export const updateDocumentSchema = z
  .object({
    title: titleSchema.optional(),
    content: tiptapDocSchema.optional(),
    /** Optimistic concurrency: the version the client's edits are based on. */
    baseVersion: z.number().int().positive(),
  })
  .refine((v) => v.title !== undefined || v.content !== undefined, {
    message: "Nothing to update",
  });

export const shareSchema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  permission: z.enum(["viewer", "editor"]),
});

export const updateShareSchema = z.object({
  permission: z.enum(["viewer", "editor"]),
});

export const uuidSchema = z.uuid();

export const credentialsSchema = z.object({
  email: z.string().trim().pipe(z.email("Enter a valid email address")),
  password: z.string().min(8, "Use at least 8 characters").max(72, "Use 72 characters or fewer"),
});

export const signupSchema = credentialsSchema.extend({
  displayName: z.string().trim().min(1, "Tell us your name").max(80),
});
