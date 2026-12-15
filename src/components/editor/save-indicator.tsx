"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { CloudAlert, CloudCheck, CloudOff, CloudUpload, Loader2 } from "lucide-react";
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
  const reduce = useReducedMotion();
  const Icon =
    status === "saving"
      ? Loader2
      : status === "saved"
        ? CloudCheck
        : status === "error"
          ? CloudOff
          : status === "unsaved"
            ? CloudUpload
            : CloudAlert;
  return (
    <span
      data-status={status}
      className={cn(
        "flex shrink-0 items-center gap-2 text-sm whitespace-nowrap",
        status === "error" || status === "conflict" ? "text-error" : status === "saved" ? "pressed-ink" : "text-ink-3",
      )}
    >
      {/* One live region with only the current status; the animated label is visual only. */}
      <span role="status" aria-live="polite" className="sr-only">
        {COPY[status]}
      </span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={status}
          aria-hidden="true"
          className="flex items-center gap-2"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 2 }}
          animate={{ opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: -2 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          <Icon className={cn("size-[18px]", status === "saving" && "animate-spin")} strokeWidth={1.75} />
          <span className="hidden sm:inline">{COPY[status]}</span>
        </motion.span>
      </AnimatePresence>
      {status === "error" && onRetry && (
        <button type="button" onClick={onRetry} className="font-medium underline underline-offset-2">
          Retry now
        </button>
      )}
    </span>
  );
}
