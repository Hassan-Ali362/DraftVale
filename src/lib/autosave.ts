export type SaveStatus = "saved" | "unsaved" | "saving" | "error" | "conflict";

export type SavePayload = { title?: string; content?: unknown };

export type SaveResult = { version: number; updatedAt?: string };

export class SaveConflictError extends Error {
  constructor(message = "Document changed elsewhere") {
    super(message);
    this.name = "SaveConflictError";
  }
}

export type SaveFn = (payload: SavePayload, baseVersion: number) => Promise<SaveResult>;

type Options = {
  debounceMs?: number;
  retryMs?: number;
  onStatus?: (status: SaveStatus, info: { error?: string; savedAt?: string }) => void;
};

/**
 * Debounced, serialized autosave.
 *
 * Guarantees:
 * - At most one save request is in flight; edits made meanwhile are merged and
 *   sent afterwards, so an older request can never land after a newer one.
 * - Every request carries the version it was based on; the server rejects it
 *   (409) if someone else saved in between, rather than silently overwriting.
 * - "saved" is only reported after the server confirms and nothing is pending.
 * - Unchanged content is not re-sent.
 */
export class Autosaver {
  private pending: SavePayload = {};
  private hasPending = false;
  private inFlight: Promise<void> | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private lastSent: { title?: string; content?: string } = {};
  private status: SaveStatus = "saved";
  private disposed = false;
  private readonly debounceMs: number;
  private readonly retryMs: number;

  constructor(
    private readonly save: SaveFn,
    public version: number,
    initial: { title: string; content: unknown },
    private readonly options: Options = {},
  ) {
    this.debounceMs = options.debounceMs ?? 800;
    this.retryMs = options.retryMs ?? 4000;
    this.lastSent = { title: initial.title, content: JSON.stringify(initial.content) };
  }

  get currentStatus() {
    return this.status;
  }

  /** True while there are edits the server hasn't confirmed. */
  get isDirty() {
    return this.hasPending || this.inFlight !== null || this.status === "error";
  }

  /** Pending payload, for a best-effort keepalive save when the page unloads. */
  get pendingPayload(): SavePayload | null {
    return this.hasPending ? { ...this.pending } : null;
  }

  update(change: SavePayload) {
    if (this.disposed || this.status === "conflict") return;
    if (change.title !== undefined) this.pending.title = change.title;
    if (change.content !== undefined) this.pending.content = change.content;
    this.prune();
    if (!this.hasPending) {
      if (!this.inFlight && this.status !== "error") this.setStatus("saved");
      return;
    }
    this.setStatus(this.inFlight ? "saving" : "unsaved");
    this.schedule(this.debounceMs);
  }

  /** Save immediately and resolve once everything pending is confirmed (or failed). */
  async flush(): Promise<void> {
    this.clearTimer();
    while (!this.disposed) {
      if (this.inFlight) {
        await this.inFlight;
        continue;
      }
      if (!this.hasPending || this.status === "conflict") return;
      await this.run();
      if (this.status === "error") return;
    }
  }

  dispose() {
    this.disposed = true;
    this.clearTimer();
  }

  private prune() {
    if (this.pending.title !== undefined && this.pending.title === this.lastSent.title) {
      delete this.pending.title;
    }
    if (this.pending.content !== undefined && JSON.stringify(this.pending.content) === this.lastSent.content) {
      delete this.pending.content;
    }
    this.hasPending = this.pending.title !== undefined || this.pending.content !== undefined;
  }

  private schedule(ms: number) {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, ms);
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private run(): Promise<void> {
    const payload = this.pending;
    this.pending = {};
    this.hasPending = false;
    this.setStatus("saving");

    const sent = {
      title: payload.title,
      content: payload.content !== undefined ? JSON.stringify(payload.content) : undefined,
    };

    this.inFlight = this.save(payload, this.version)
      .then((result) => {
        this.version = result.version;
        if (sent.title !== undefined) this.lastSent.title = sent.title;
        if (sent.content !== undefined) this.lastSent.content = sent.content;
        this.prune();
        if (this.hasPending) {
          this.setStatus("unsaved");
          this.schedule(0);
        } else {
          this.setStatus("saved", { savedAt: result.updatedAt });
        }
      })
      .catch((err: unknown) => {
        // Put the failed edits back underneath anything typed since.
        this.pending = { ...payload, ...this.pending };
        this.prune();
        if (err instanceof SaveConflictError) {
          this.setStatus("conflict", { error: err.message });
          return;
        }
        this.setStatus("error", { error: err instanceof Error ? err.message : "Save failed" });
        if (!this.disposed) this.schedule(this.retryMs);
      })
      .finally(() => {
        this.inFlight = null;
      });
    return this.inFlight;
  }

  private setStatus(status: SaveStatus, info: { error?: string; savedAt?: string } = {}) {
    this.status = status;
    this.options.onStatus?.(status, info);
  }
}
