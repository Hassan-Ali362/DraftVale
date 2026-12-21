import "server-only";

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getUser } from "@/lib/documents/data";
import { uuidSchema } from "@/lib/documents/schema";
import { checkRateLimit, clientIp } from "@/lib/api/rate-limit";

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public extra?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "HttpError";
  }
}

export const notFound = () => new HttpError(404, "Document not found");
export const forbidden = (message = "You don't have permission to do that") => new HttpError(403, message);

type Ctx = { supabase: SupabaseClient; user: User };

const NO_STORE = { "Cache-Control": "no-store" };

/**
 * Wraps a handler with: session verification (against Supabase Auth, not just
 * the cookie), uniform JSON errors, and no-store caching.
 */
export function withAuth<A extends unknown[]>(handler: (ctx: Ctx, ...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      // Throttle before any auth or database work so floods stay cheap.
      const request = args[0] instanceof Request ? args[0] : null;
      if (request) {
        const limit = checkRateLimit(`${request.method}:${new URL(request.url).pathname.replace(/[0-9a-f-]{36}/gi, ":id")}:${clientIp(request)}`);
        if (!limit.ok) {
          throw new HttpError(429, "Too many requests. Please slow down.", { retryAfterSeconds: limit.retryAfter });
        }
      }
      const supabase = await createClient();
      const user = await getUser(supabase);
      if (!user) throw new HttpError(401, "Please sign in to continue");
      const res = await handler({ supabase, user }, ...args);
      res.headers.set("Cache-Control", NO_STORE["Cache-Control"]);
      return res;
    } catch (err) {
      return errorResponse(err);
    }
  };
}

function jsonError(status: number, body: Record<string, unknown>): Response {
  return Response.json(body, { status, headers: NO_STORE });
}

/** Every error response is uncacheable, whatever produced it. */
export function errorResponse(err: unknown): Response {
  if (err instanceof HttpError) {
    const res = jsonError(err.status, { error: err.message, ...err.extra });
    if (err.status === 429 && typeof err.extra?.retryAfterSeconds === "number") {
      res.headers.set("Retry-After", String(err.extra.retryAfterSeconds));
    }
    return res;
  }
  if (err instanceof z.ZodError) {
    return jsonError(400, { error: err.issues[0]?.message ?? "Invalid request" });
  }
  // Postgres privilege / RLS violation surfaced by PostgREST.
  const code = (err as { code?: string } | null)?.code;
  if (code === "42501") {
    return jsonError(403, { error: "You don't have permission to do that" });
  }
  console.error("[api] unexpected error", err);
  return jsonError(500, { error: "Something went wrong. Please try again." });
}

const MAX_BODY_BYTES = 2_000_000;
const encoder = new TextEncoder();
const tooLarge = () => new HttpError(413, "Request is too large");

export async function readJson<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  // Fast path: reject declared oversize bodies before reading anything.
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) throw tooLarge();
  // Requiring JSON forces a CORS preflight for cross-site callers (CSRF defence in depth).
  // Media types are case-insensitive, so "Application/JSON" is just as valid.
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    throw new HttpError(415, "Content-Type must be application/json");
  }
  // Content-Length can be absent (chunked) or wrong, so check what actually arrived.
  const raw = await request.text();
  if (encoder.encode(raw).length > MAX_BODY_BYTES) throw tooLarge();
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Request body must be JSON");
  }
  return schema.parse(body);
}

export function parseId(value: string): string {
  const parsed = uuidSchema.safeParse(value);
  if (!parsed.success) throw notFound();
  return parsed.data;
}
