"use client";

import { useState } from "react";
import { api, ClientError } from "@/lib/client";
import { errorKey } from "@/lib/i18n";
import { useI18n } from "./Providers";

export type PhotoValue = { url: string; name: string } | null;

async function shrinkPhoto(file: File) {
  const decoded = await decodePhoto(file);
  if (!decoded) return file;
  const sourceWidth = decoded instanceof HTMLImageElement ? decoded.naturalWidth : decoded.width;
  const sourceHeight = decoded instanceof HTMLImageElement ? decoded.naturalHeight : decoded.height;
  if (!sourceWidth || !sourceHeight) return file;
  const scale = Math.min(1, 1600 / Math.max(sourceWidth, sourceHeight));
  const width = Math.max(1, Math.round(sourceWidth * scale));
  const height = Math.max(1, Math.round(sourceHeight * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return file;
  ctx.drawImage(decoded, 0, 0, width, height);
  if ("close" in decoded) decoded.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
  if (!blob) return file;
  const base = file.name.replace(/\.[^.]+$/, "") || "photo";
  return new File([blob], `${base}.jpg`, { type: "image/jpeg" });
}

async function decodePhoto(file: File): Promise<ImageBitmap | HTMLImageElement | null> {
  try {
    return await createImageBitmap(file);
  } catch {
    return await new Promise((resolve) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  }
}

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
      const prepared = await shrinkPhoto(file);
      const body = new FormData();
      body.set("file", prepared);
      const result = await api<{ url: string; originalName: string }>("/api/uploads", { method: "POST", body });
      onChange({ url: result.url, name: result.originalName || prepared.name });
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
