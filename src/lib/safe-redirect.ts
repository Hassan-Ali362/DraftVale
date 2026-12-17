const BASE = "http://same-origin.invalid";

/**
 * Only allow same-origin relative paths as post-auth destinations.
 *
 * Browsers strip tabs/newlines and treat "\" like "/" when parsing URLs, so a
 * value such as "/\t/evil.com" would otherwise become "//evil.com". Control
 * characters and backslashes are rejected outright, and the result is resolved
 * against a fixed origin to confirm it cannot leave the site.
 */
export function safeNextPath(next: string | null | undefined, fallback = "/documents") {
  if (!next || !next.startsWith("/")) return fallback;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001F\u007F\\]/.test(next)) return fallback;

  let url: URL;
  try {
    url = new URL(next, BASE);
  } catch {
    return fallback;
  }
  if (url.origin !== BASE) return fallback;
  return url.pathname + url.search + url.hash;
}
