"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { todayJakarta } from "@/lib/dates";
import { useI18n } from "./Providers";

function pad(value: number) {
  return String(value).padStart(2, "0");
}

function iso(year: number, month: number, day: number) {
  return `${year}-${pad(month)}-${pad(day)}`;
}

function parts(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

function shiftMonth(year: number, month: number, delta: number) {
  const date = new Date(Date.UTC(year, month - 1 + delta, 1));
  return { year: date.getUTCFullYear(), month: date.getUTCMonth() + 1 };
}

function allowed(value: string, min?: string, max?: string) {
  if (min && value < min) return false;
  if (max && value > max) return false;
  return true;
}

export function DateField({
  value,
  onChange,
  min,
  max,
  required,
}: {
  value: string;
  onChange: (value: string) => void;
  min?: string;
  max?: string;
  required?: boolean;
}) {
  const { lang, t } = useI18n();
  const dialogId = useId();
  const today = todayJakarta();
  const root = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const anchor = value || today;
  const start = parts(anchor);
  const [cursor, setCursor] = useState({ year: start.year, month: start.month });

  useEffect(() => {
    if (!open) return;
    const next = parts(value || todayJakarta());
    setCursor({ year: next.year, month: next.month });
  }, [open, value]);

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    function onPointer(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onPointer);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  const weekdays = useMemo(() => {
    const monday = new Date(Date.UTC(2026, 0, 5));
    return Array.from({ length: 7 }, (_, index) => {
      const day = new Date(monday);
      day.setUTCDate(monday.getUTCDate() + index);
      return new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", { weekday: "short", timeZone: "UTC" }).format(day);
    });
  }, [lang]);

  const cells = useMemo(() => {
    const first = new Date(Date.UTC(cursor.year, cursor.month - 1, 1));
    const mondayOffset = (first.getUTCDay() + 6) % 7;
    const days = new Date(Date.UTC(cursor.year, cursor.month, 0)).getUTCDate();
    const blanks = Array.from({ length: mondayOffset }, () => null);
    const dates = Array.from({ length: days }, (_, index) => iso(cursor.year, cursor.month, index + 1));
    return [...blanks, ...dates];
  }, [cursor]);

  const monthLabel = new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(cursor.year, cursor.month - 1, 1)));

  const todayAllowed = allowed(today, min, max);

  function choose(next: string) {
    if (!next || !allowed(next, min, max)) return;
    onChange(next);
    setOpen(false);
  }

  return (
    <div className="date-field" ref={root}>
      <div className="date-field-row">
        <input
          className="field"
          type="date"
          required={required}
          min={min}
          max={max}
          value={value}
          onChange={(event) => {
            const next = event.target.value;
            if (!next) {
              onChange("");
              return;
            }
            if (allowed(next, min, max)) onChange(next);
          }}
        />
        <button
          type="button"
          className="btn"
          aria-expanded={open}
          aria-controls={dialogId}
          onClick={() => setOpen((current) => !current)}
        >
          {t("date.calendar")}
        </button>
        <button type="button" className="btn" disabled={!todayAllowed} onClick={() => choose(today)}>
          {t("date.today")}
        </button>
      </div>
      {open ? (
        <div className="date-pop" id={dialogId} role="dialog" aria-label={t("date.calendar")}>
          <div className="date-pop-head">
            <button
              type="button"
              className="btn"
              aria-label={t("date.prevMonth")}
              onClick={() => setCursor((current) => shiftMonth(current.year, current.month, -1))}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <path d="M15 5 8 12l7 7" />
              </svg>
            </button>
            <strong>{monthLabel}</strong>
            <button
              type="button"
              className="btn"
              aria-label={t("date.nextMonth")}
              onClick={() => setCursor((current) => shiftMonth(current.year, current.month, 1))}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true">
                <path d="m9 5 7 7-7 7" />
              </svg>
            </button>
          </div>
          <div className="date-week">
            {weekdays.map((day, index) => (
              <span key={index}>{day}</span>
            ))}
          </div>
          <div className="date-grid">
            {cells.map((day, index) =>
              day ? (
                <button
                  key={day}
                  type="button"
                  className={day === value ? "date-day is-selected" : day === today ? "date-day is-today" : "date-day"}
                  disabled={!allowed(day, min, max)}
                  onClick={() => choose(day)}
                >
                  {Number(day.slice(8))}
                </button>
              ) : (
                <span key={`blank-${index}`} />
              ),
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
