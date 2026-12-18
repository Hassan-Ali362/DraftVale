const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
const dtf = new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short" });
const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ["year", 31_536_000],
  ["month", 2_592_000],
  ["week", 604_800],
  ["day", 86_400],
  ["hour", 3_600],
  ["minute", 60],
];

const UNKNOWN_DATE = "Unknown date";

export function relativeTime(iso: string, now = Date.now()) {
  const time = new Date(iso).getTime();
  // Intl.RelativeTimeFormat throws on NaN, which would crash the whole list.
  if (!Number.isFinite(time) || !Number.isFinite(now)) return UNKNOWN_DATE;
  const seconds = Math.round((time - now) / 1000);
  if (Math.abs(seconds) < 45) return "just now";
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size || unit === "minute") {
      return rtf.format(Math.round(seconds / size), unit);
    }
  }
  return "just now";
}

export function fullDate(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return UNKNOWN_DATE;
  return dtf.format(date);
}

export function personName(p: { displayName: string | null; email: string }) {
  return p.displayName?.trim() || p.email.split("@")[0] || "Unknown";
}

export function initials(p: { displayName: string | null; email: string }) {
  const name = personName(p);
  // Email-derived names like "jane.doe" or "jane_doe" split into words too.
  const parts = name.split(/[\s._-]+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1][0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}
