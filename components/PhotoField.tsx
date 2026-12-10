"use client";

import { useState } from "react";
import { api, ClientError } from "@/lib/client";
import { errorKey } from "@/lib/i18n";
import { useI18n } from "./Providers";

export type PhotoValue = { url: string; name: string } | null;

export function PhotoField({
  label,
  value,
  onChange,
}: {
  label?: string;
  value: PhotoValue;
  onChange: (value: PhotoValue) => void;
}) {
  const { t } = useI18n();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const body = new FormData();
      body.set("file", file);
      const result = await api<{ url: string; originalName: string }>("/api/uploads", { method: "POST", body });
      onChange({ url: result.url, name: result.originalName || file.name });
    } catch (err) {
      onChange(null);
      setError(err instanceof ClientError ? err.code : "SERVER");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="field-block">
      <span className="field-label">{label ?? t("action.upload")}</span>
      {value ? (
        <img className="proof" src={value.url} alt={t("photo.alt")} />
      ) : null}
      <div className="row">
        <label className="btn">
          {uploading ? t("photo.uploading") : t("action.upload")}
          <input
            className="sr-only"
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            disabled={uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = "";
              void onFile(file);
            }}
          />
        </label>
        {value ? (
          <button type="button" className="btn" onClick={() => onChange(null)}>
            {t("action.removePhoto")}
          </button>
        ) : null}
      </div>
      <span className="field-hint">{value ? t("photo.ready") : t("photo.hint")}</span>
      {value ? <span className="mono muted">{value.name}</span> : null}
      {error ? (
        <span className="field-error" role="alert">
          {t(errorKey(error))}
        </span>
      ) : null}
    </div>
  );
}

export function Proof({ url }: { url: string | null }) {
  const { t } = useI18n();
  if (!url) return <p className="muted">{t("photo.none")}</p>;
  return <img className="proof" src={url} alt={t("photo.alt")} />;
}
