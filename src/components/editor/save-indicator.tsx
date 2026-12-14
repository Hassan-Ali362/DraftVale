"use client";

import { AlertCircle, Check, CloudOff, Loader2 } from "lucide-react";
import type { SaveStatus } from "@/lib/autosave";
import { cn } from "@/lib/utils";

const COPY: Record<SaveStatus, string> = {
  saved: "Saved",
  unsaved: "Unsaved changes",
  saving: "Saving…",
  error: "Couldn't save — retrying",
  conflict: "Not saved",
};

export function SaveIndicator({ status, onRetry }: { status: SaveStatus; onRetry?: () => void }) {
  const Icon = status === "saving" ? Loader2 : status === "saved" ? Check : status === "error" ? CloudOff : AlertCircle;
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn(
        "flex shrink-0 items-center gap-1.5 text-xs whitespace-nowrap",
        status === "error" || status === "conflict" ? "text-destructive" : "text-muted-foreground",
      )}
    >
      <Icon className={cn("size-3.5", status === "saving" && "animate-spin", status === "unsaved" && "hidden")} />
      {status === "unsaved" && <span className="size-1.5 rounded-full bg-amber-500" aria-hidden="true" />}
      <span className="hidden sm:inline">{COPY[status]}</span>
      <span className="sr-only sm:hidden">{COPY[status]}</span>
      {status === "error" && onRetry && (
        <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2">
          Retry now
        </button>
      )}
    </span>
  );
}
