"use client";

import { useSyncExternalStore } from "react";
import { fullDate, relativeTime } from "@/lib/format";
import { cn } from "@/lib/utils";

// One shared clock for every timestamp on the page, refreshed each minute.
// The current time is only read in the browser: reading it while the server
// prerenders would make the HTML depend on when it was rendered, and the
// server's clock and timezone would not match the user's anyway.
let now: number | null = null;
const listeners = new Set<() => void>();
let timer: ReturnType<typeof setInterval> | undefined;

function subscribe(listener: () => void) {
  listeners.add(listener);
  if (!timer) {
    timer = setInterval(() => {
      now = Date.now();
      listeners.forEach((l) => l());
    }, 60_000);
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = undefined;
      now = null;
    }
  };
}

function getSnapshot() {
  if (now === null) now = Date.now();
  return now;
}

const getServerSnapshot = () => null;

/** "3 days ago", with the full local date on hover. Blank until the browser renders it. */
export function RelativeTime({ iso, className }: { iso: string; className?: string }) {
  const current = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
  return (
    <time dateTime={iso} title={current === null ? undefined : fullDate(iso)} className={cn(className)}>
      {current === null ? " " : relativeTime(iso, current)}
    </time>
  );
}
