import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Autosaver, SaveConflictError, type SavePayload, type SaveStatus } from "@/lib/autosave";

const doc = (text: string) => ({ type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text }] }] });

function deferred<T>() {
  let resolve!: (v: T) => void;
  let reject!: (e: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("Autosaver", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("debounces rapid edits into a single save of the latest content", async () => {
    const save = vi.fn(async (_p: SavePayload, base: number) => ({ version: base + 1 }));
    const saver = new Autosaver(save, 1, { title: "T", content: doc("") }, { debounceMs: 500 });
    saver.update({ content: doc("a") });
    saver.update({ content: doc("ab") });
    saver.update({ content: doc("abc") });
    await vi.advanceTimersByTimeAsync(500);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ content: doc("abc") }, 1);
    expect(saver.version).toBe(2);
    expect(saver.currentStatus).toBe("saved");
  });

  it("never runs two saves at once and sends newer edits with the newer version", async () => {
    const first = deferred<{ version: number }>();
    const save = vi
      .fn<(p: SavePayload, base: number) => Promise<{ version: number }>>()
      .mockReturnValueOnce(first.promise)
      .mockResolvedValueOnce({ version: 3 });
    const saver = new Autosaver(save, 1, { title: "T", content: doc("") }, { debounceMs: 100 });

    saver.update({ content: doc("first") });
    await vi.advanceTimersByTimeAsync(100);
    expect(save).toHaveBeenCalledTimes(1);

    saver.update({ content: doc("second") });
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1); // still waiting on the first request
    expect(saver.currentStatus).toBe("saving");

    first.resolve({ version: 2 });
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(2);
    expect(save).toHaveBeenLastCalledWith({ content: doc("second") }, 2);
    await vi.runAllTimersAsync();
    expect(saver.currentStatus).toBe("saved");
    expect(saver.version).toBe(3);
  });

  it("does not report saved before the server confirms, and keeps edits after a failure", async () => {
    const statuses: SaveStatus[] = [];
    const save = vi
      .fn<(p: SavePayload, base: number) => Promise<{ version: number }>>()
      .mockRejectedValueOnce(new Error("offline"))
      .mockResolvedValueOnce({ version: 2 });
    const saver = new Autosaver(save, 1, { title: "T", content: doc("") }, {
      debounceMs: 100,
      retryMs: 1000,
      onStatus: (s) => statuses.push(s),
    });

    saver.update({ title: "New title" });
    await vi.advanceTimersByTimeAsync(100);
    expect(saver.currentStatus).toBe("error");
    expect(saver.isDirty).toBe(true);
    expect(statuses).not.toContain("saved");

    await vi.advanceTimersByTimeAsync(1000); // automatic retry
    expect(save).toHaveBeenLastCalledWith({ title: "New title" }, 1);
    expect(saver.currentStatus).toBe("saved");
    expect(saver.isDirty).toBe(false);
  });

  it("skips writes when nothing actually changed", async () => {
    const save = vi.fn(async () => ({ version: 2 }));
    const saver = new Autosaver(save, 1, { title: "Same", content: doc("x") }, { debounceMs: 100 });
    saver.update({ title: "Same", content: doc("x") });
    await vi.advanceTimersByTimeAsync(500);
    expect(save).not.toHaveBeenCalled();
    expect(saver.currentStatus).toBe("saved");
  });

  it("stops and reports a conflict instead of overwriting newer content", async () => {
    const save = vi.fn(async () => {
      throw new SaveConflictError();
    });
    const saver = new Autosaver(save, 1, { title: "T", content: doc("") }, { debounceMs: 100, retryMs: 100 });
    saver.update({ content: doc("mine") });
    await vi.advanceTimersByTimeAsync(1000);
    expect(save).toHaveBeenCalledTimes(1); // no retry loop
    expect(saver.currentStatus).toBe("conflict");
  });

  it("flush() saves immediately without waiting for the debounce", async () => {
    const save = vi.fn(async () => ({ version: 2 }));
    const saver = new Autosaver(save, 1, { title: "T", content: doc("") }, { debounceMs: 10_000 });
    saver.update({ content: doc("now") });
    await saver.flush();
    expect(save).toHaveBeenCalledTimes(1);
    expect(saver.isDirty).toBe(false);
  });
});
