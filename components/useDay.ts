"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ClientError } from "@/lib/client";
import type { DayPayload } from "@/lib/types";

export function useDay() {
  const [override, setOverride] = useState<string | null>(null);
  const [data, setData] = useState<DayPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    try {
      const next = await api<DayPayload>(override ? `/api/day?date=${override}` : "/api/day");
      setData(next);
      setError(null);
    } catch (err) {
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setLoading(false);
    }
  }, [override]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return {
    data,
    error,
    loading,
    reload,
    setDate: (value: string) => setOverride(value),
  };
}
