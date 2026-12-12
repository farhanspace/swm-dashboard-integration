export type SortDir = "asc" | "desc";

export function nextSort<K extends string>(current: K | null, dir: SortDir, key: K): { key: K; dir: SortDir } {
  if (current === key) return { key, dir: dir === "asc" ? "desc" : "asc" };
  return { key, dir: "asc" };
}

export function sortRows<T>(rows: T[], key: keyof T | null, dir: SortDir) {
  if (!key) return rows;
  const sign = dir === "asc" ? 1 : -1;
  return [...rows].sort((left, right) => {
    const a = left[key];
    const b = right[key];
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    if (typeof a === "number" && typeof b === "number") return (a - b) * sign;
    return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" }) * sign;
  });
}
