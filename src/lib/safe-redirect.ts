/** Only allow same-origin relative paths as post-auth destinations. */
export function safeNextPath(next: string | null | undefined, fallback = "/documents") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
