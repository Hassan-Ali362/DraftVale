import { describe, expect, it, vi } from "vitest";
import { z } from "zod";

vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));
vi.mock("@/lib/documents/data", () => ({ getUser: vi.fn() }));

const { HttpError, errorResponse, readJson } = await import("@/lib/api/http");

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

describe("readJson", () => {
  const schema = z.object({ title: z.string() });
  const post = (body: BodyInit, headers: Record<string, string> = { "content-type": "application/json" }) =>
    new Request("http://localhost/api", { method: "POST", body, headers });

  it("parses and validates a JSON body", async () => {
    await expect(readJson(post('{"title":"Plan"}'), schema)).resolves.toEqual({ title: "Plan" });
  });

  it("rejects non-JSON content types", async () => {
    await expect(readJson(post("{}", { "content-type": "text/plain" }), schema)).rejects.toMatchObject({ status: 415 });
  });

  it("accepts a JSON content type in any letter case", async () => {
    const req = post('{"title":"Plan"}', { "content-type": "Application/JSON; charset=UTF-8" });
    await expect(readJson(req, schema)).resolves.toEqual({ title: "Plan" });
  });

  it("rejects malformed JSON", async () => {
    await expect(readJson(post("{nope"), schema)).rejects.toMatchObject({ status: 400 });
  });

  it("rejects an oversize body even without Content-Length", async () => {
    const big = JSON.stringify({ title: "x".repeat(2_000_001) });
    const req = post(big);
    req.headers.delete("content-length");
    await expect(readJson(req, schema)).rejects.toMatchObject({ status: 413 });
  });
});
