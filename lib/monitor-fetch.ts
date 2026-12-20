import { todayJakarta } from "./dates";
import { normalizeSafeBaseUrl } from "./safe-url";

export type HealthPayload = {
  ok: boolean;
  service?: string;
  time?: string;
  latencyMs?: number;
  database?: string;
  cloudflare?: { r2?: boolean; d1?: boolean };
};

export type ProfitPayload = {
  month: string;
  from: string;
  to: string;
  source?: "database" | "r2" | "d1" | "none";
  currency?: string;
  income: { revenue: number; cogs: number; expense: number; profit: number };
  schemaVersion?: number;
  status?: "final" | "provisional" | "not_reported";
  period?: string;
  generatedAt?: string;
  closedThrough?: string | null;
};

const MAX_BODY_CHARS = 100_000;
const REQUEST_TIMEOUT_MS = 8_000;
const REDIRECT_MODE = "manual" as const;

export async function probeClient(baseUrl: string, apiKey: string, month = todayJakarta().slice(0, 7)) {
  const checkedAt = new Date();
  const root = normalizeSafeBaseUrl(baseUrl);
  if (!root) {
    return { health: null, profit: null, error: "invalid base url", checkedAt };
  }

  const headers = {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
  };
  const errors: string[] = [];
  let health: HealthPayload | null = null;
  let profit: ProfitPayload | null = null;

  try {
    const healthRes = await fetch(`${root}/api/health`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      redirect: REDIRECT_MODE,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!healthRes.ok) {
      errors.push(`health ${healthRes.status}`);
    } else {
      const healthText = await healthRes.text();
      if (healthText.length > MAX_BODY_CHARS) {
        health = { ok: false };
        errors.push("health response too large");
      } else {
        try {
          const parsed = JSON.parse(healthText) as HealthPayload;
          health = parsed && typeof parsed === "object" ? parsed : { ok: false };
        } catch {
          health = { ok: false };
        }
      }
    }
  } catch {
    errors.push("health request failed");
  }

  try {
    const profitRes = await fetch(`${root}/api/v1/monitoring/profit?month=${encodeURIComponent(month)}`, {
      headers,
      cache: "no-store",
      redirect: REDIRECT_MODE,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!profitRes.ok) {
      errors.push(`profit ${profitRes.status}`);
    } else {
      const profitText = await profitRes.text();
      if (profitText.length > MAX_BODY_CHARS) {
        errors.push("profit response too large");
      } else {
        try {
          profit = JSON.parse(profitText) as ProfitPayload;
        } catch {
          errors.push("profit response was not JSON");
        }
      }
    }
  } catch {
    errors.push("profit request failed");
  }

  return { health, profit, error: errors.length ? errors.join(" · ") : null, checkedAt };
}
