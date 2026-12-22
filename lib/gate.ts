const DEFAULT_SLUG = "swm-fill-log";
const DEFAULT_CACHE_MS = 300_000;
const FAILURE_CACHE_MS = 30_000;
const REQUEST_TIMEOUT_MS = 6_000;

type GateCache = { allowed: boolean; ok: boolean; expiresAt: number };
type GateResult = { allowed: boolean; ok: boolean };

let cache: GateCache | null = null;

function readCacheMs() {
  const raw = process.env.EM_GATE_CACHE_MS;
  if (!raw) return DEFAULT_CACHE_MS;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return DEFAULT_CACHE_MS;
  return Math.max(1_000, Math.floor(parsed));
}

async function queryGate(url: string, token: string): Promise<GateResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${token}`,
        accept: "application/json",
      },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) return { allowed: true, ok: false };
    const payload = (await response.json()) as { allowed?: unknown };
    if (typeof payload?.allowed !== "boolean") return { allowed: true, ok: false };
    return { allowed: payload.allowed, ok: true };
  } catch {
    return { allowed: true, ok: false };
  } finally {
    clearTimeout(timer);
  }
}

export async function checkGate(): Promise<{ blocked: boolean }> {
  const baseUrl = (process.env.EM_GATE_URL || "").trim();
  const token = (process.env.EM_GATE_TOKEN || "").trim();
  // Only EM Monitor can trigger a block; never self-block if unconfigured.
  if (!baseUrl || !token) return { blocked: false };

  const now = Date.now();
  if (cache && now < cache.expiresAt) return { blocked: cache.allowed === false };

  const slug = (process.env.EM_GATE_SLUG || "").trim() || DEFAULT_SLUG;
  const url = `${baseUrl.replace(/\/+$/, "")}/api/gate/${encodeURIComponent(slug)}`;
  const result = await queryGate(url, token);
  const cacheMs = readCacheMs();
  // Only EM Monitor controls blocking; transient failures keep prior EM state or allow.
  const allowed = result.ok ? result.allowed : (cache?.ok ? cache.allowed : true);
  const ttl = result.ok && allowed ? cacheMs : Math.min(cacheMs, FAILURE_CACHE_MS);
  cache = { allowed, ok: result.ok || Boolean(cache?.ok), expiresAt: Date.now() + ttl };
  return { blocked: allowed === false };
}
