/** Guards for fetching URLs that come from users or from web research. */

const PRIVATE_HOST =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.|0\.|\[?::1\]?$|\[?f[cd][0-9a-f]{2}:|metadata\.google\.internal)/i;

export function isPublicHttpUrl(value: string): boolean {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return false;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  return !PRIVATE_HOST.test(url.hostname);
}

/**
 * fetch() for URLs that come from outside (forms on authority websites): only public
 * http(s) addresses, and every redirect is checked too.
 */
export async function fetchPublic(url: string, init: RequestInit = {}, maxRedirects = 4): Promise<Response> {
  let current = url;
  for (let i = 0; i <= maxRedirects; i++) {
    if (!isPublicHttpUrl(current)) throw new Error("Blocked URL");
    const res = await fetch(current, { ...init, redirect: "manual" });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      current = new URL(location, current).toString();
      continue;
    }
    return res;
  }
  throw new Error("Too many redirects");
}

/** Registrable-ish host of a website URL, without "www.", e.g. https://www.haifa.muni.il/x -> haifa.muni.il */
export function siteDomain(value: string): string | null {
  try {
    const withProtocol = /^https?:\/\//i.test(value) ? value : `https://${value}`;
    const host = new URL(withProtocol).hostname.toLowerCase();
    if (!host.includes(".")) return null;
    return host.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function normalizeUrl(value: string): string {
  const v = value.trim();
  if (!v) return "";
  return /^https?:\/\//i.test(v) ? v : `https://${v}`;
}

/** File name from a Content-Disposition header or from the URL path. */
export function fileNameFromResponse(url: string, contentDisposition: string | null, fallback = "form.pdf"): string {
  if (contentDisposition) {
    const star = contentDisposition.match(/filename\*=(?:UTF-8'')?([^;]+)/i);
    if (star) {
      try {
        return decodeURIComponent(star[1].trim().replace(/^"|"$/g, ""));
      } catch {
        // fall through
      }
    }
    const plain = contentDisposition.match(/filename="?([^";]+)"?/i);
    if (plain) return plain[1].trim();
  }
  try {
    const last = decodeURIComponent(new URL(url).pathname.split("/").pop() ?? "");
    if (last && /\.[a-z0-9]{2,5}$/i.test(last)) return last;
  } catch {
    // ignore
  }
  return fallback;
}
