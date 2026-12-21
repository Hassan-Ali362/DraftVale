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

/**
 * True when no node is nested deeper than `max`. Iterative with an early exit:
 * spreading a very wide `content` array into Math.max overflowed the stack and
 * turned an invalid document into a 500 instead of a validation error.
 */
function withinDepth(root: Node, max: number): boolean {
  const stack: [Node, number][] = [[root, 0]];
  while (stack.length) {
    const [node, level] = stack.pop()!;
    if (level > max) return false;
    for (const child of node.content ?? []) stack.push([child, level + 1]);
  }
  return true;
}

export const tiptapDocSchema = z
  .object({
    type: z.literal("doc"),
    content: z.array(nodeSchema),
  })
  .refine((doc) => withinDepth(doc as Node, MAX_DEPTH), "Document is nested too deeply")
  .refine(
    (doc) => new TextEncoder().encode(JSON.stringify(doc)).length <= MAX_CONTENT_BYTES,
    "Document is too large (1 MB limit)",
  );

export const titleSchema = z
  .string()
  .trim()
  .min(1, "Title cannot be empty")
  .max(MAX_TITLE_LENGTH, `Title must be ${MAX_TITLE_LENGTH} characters or fewer`);

/**
 * Request schemas are strict: unknown keys (owner_id, version, role, ...) are rejected
 * with a 400 instead of being silently dropped, which blocks mass-assignment attempts.
 */
export const createDocumentSchema = z.strictObject({
  title: titleSchema.optional(),
  content: tiptapDocSchema.optional(),
});

export const updateDocumentSchema = z
  .strictObject({
    title: titleSchema.optional(),
    content: tiptapDocSchema.optional(),
    /** Optimistic concurrency: the version the client's edits are based on. */
    baseVersion: z.number().int().positive(),
  })
  .refine((v) => v.title !== undefined || v.content !== undefined, {
    message: "Nothing to update",
  });

export const shareSchema = z.strictObject({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address")),
  permission: z.enum(["viewer", "editor"]),
});

export const updateShareSchema = z.strictObject({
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
