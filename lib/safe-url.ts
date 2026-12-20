/**
 * Validates and normalises a monitored client's base URL.
 * Only public HTTPS hosts are accepted: no credentials, no non-default port,
 * no IP literals (IPv4 or IPv6), and no local/internal hostnames.
 * Returns the base URL without trailing slashes, or null when rejected.
 */
export function normalizeSafeBaseUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 300) return null;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return null;
  }
  if (url.protocol !== "https:") return null;
  if (url.username || url.password) return null;
  if (url.port && url.port !== "443") return null;
  const host = url.hostname.toLowerCase().replace(/\.$/, "");
  if (!host) return null;
  if (host.includes(":") || host.startsWith("[")) return null;
  if (/^\d+(\.\d+){3}$/.test(host)) return null;
  if (!host.includes(".") || !/[a-z]/.test(host)) return null;
  if (host === "localhost" || host.endsWith(".localhost")) return null;
  if (host.endsWith(".local") || host.endsWith(".internal")) return null;
  const normalized = `${url.origin}${url.pathname}`.replace(/\/+$/, "");
  return normalized || null;
}
