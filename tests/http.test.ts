import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/documents/data", () => ({ getUser: vi.fn() }));

const { HttpError, errorResponse } = await import("@/lib/api/http");

describe("errorResponse", () => {
  it.each([
    ["HttpError", new HttpError(404, "Document not found"), 404, "Document not found"],
    ["ZodError", z.string().safeParse(1).error, 400, undefined],
    ["RLS violation", { code: "42501" }, 403, "You don't have permission to do that"],
    ["unexpected error", new Error("boom"), 500, "Something went wrong. Please try again."],
  ])("maps %s with a no-store header", async (_name, err, status, message) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const res = errorResponse(err);
    expect(res.status).toBe(status);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as { error: string };
    if (message) expect(body.error).toBe(message);
    else expect(typeof body.error).toBe("string");
  });

  it("does not leak internal error details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const body = await errorResponse(new Error("password=hunter2")).text();
    expect(body).not.toContain("hunter2");
  });

  it("includes extra fields from HttpError", async () => {
    const res = errorResponse(new HttpError(409, "Conflict", { version: 7 }));
    expect(await res.json()).toEqual({ error: "Conflict", version: 7 });
  });
});
