"use client";

import type { SortDir } from "@/lib/sort-rows";

export function SortableTh({
  label,
  active,
  dir,
  align = "left",
  onSort,
}: {
  label: string;
  active: boolean;
  dir: SortDir;
  align?: "left" | "right";
  onSort: () => void;
}) {
  return (
    <th className={align === "right" ? "num sortable" : "sortable"} aria-sort={active ? (dir === "asc" ? "ascending" : "descending") : "none"}>
      <button type="button" className="sort-btn" onClick={onSort}>
        {label}
        <span aria-hidden="true">{active ? (dir === "asc" ? " ↑" : " ↓") : ""}</span>
      </button>
    </th>
  );
}
