import { todayJakarta } from "./dates";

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

function normalizeBase(baseUrl: string) {
  return baseUrl.replace(/\/+$/, "");
}

export async function probeClient(baseUrl: string, apiKey: string, month = todayJakarta().slice(0, 7)) {
  const root = normalizeBase(baseUrl);
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    Accept: "application/json",
  };

  const healthRes = await fetch(`${root}/api/health`, { headers: { Accept: "application/json" }, cache: "no-store" });
  const healthText = await healthRes.text();
  let health: HealthPayload | null = null;
  try {
    health = JSON.parse(healthText) as HealthPayload;
  } catch {
    health = { ok: false };
  }

  const profitRes = await fetch(`${root}/api/v1/monitoring/profit?month=${encodeURIComponent(month)}`, {
    headers,
    cache: "no-store",
  });
  const profitText = await profitRes.text();
  let profit: ProfitPayload | null = null;
  let error: string | null = null;
  if (!profitRes.ok) {
    error = `profit ${profitRes.status}: ${profitText.slice(0, 160)}`;
  } else {
    try {
      profit = JSON.parse(profitText) as ProfitPayload;
    } catch {
      error = "profit response was not JSON";
    }
  }
  if (!healthRes.ok) {
    error = [error, `health ${healthRes.status}`].filter(Boolean).join(" · ");
  }

  return { health, profit, error, checkedAt: new Date() };
}
