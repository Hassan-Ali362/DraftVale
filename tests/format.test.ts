import { describe, expect, it } from "vitest";
import { fullDate, relativeTime } from "@/lib/format";

const NOW = Date.parse("2026-06-15T12:00:00Z");
const ago = (seconds: number) => new Date(NOW - seconds * 1000).toISOString();

describe("relativeTime", () => {
  it("says just now for the last few seconds", () => {
    expect(relativeTime(ago(10), NOW)).toBe("just now");
  });

  it("picks the largest fitting unit", () => {
    expect(relativeTime(ago(5 * 60), NOW)).toBe("5 minutes ago");
    expect(relativeTime(ago(3 * 3600), NOW)).toBe("3 hours ago");
    expect(relativeTime(ago(86_400), NOW)).toBe("yesterday");
    expect(relativeTime(ago(14 * 86_400), NOW)).toBe("2 weeks ago");
  });

  it("does not throw on an invalid timestamp", () => {
    expect(relativeTime("not a date", NOW)).toBe("Unknown date");
  });
});

describe("fullDate", () => {
  it("formats valid dates", () => {
    expect(fullDate("2026-06-15T12:00:00Z")).toMatch(/2026/);
  });

  it("does not print 'Invalid Date'", () => {
    expect(fullDate("")).toBe("Unknown date");
  });
});
