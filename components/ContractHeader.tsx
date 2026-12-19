"use client";

import { useEffect } from "react";
import { useI18n } from "./Providers";
import { Field } from "./ui";

type Props = {
  intro: string;
  month: string;
  pending: boolean;
  onChange: (month: string) => void;
};

export function ContractHeader({ intro, month, pending, onChange }: Props) {
  const { t } = useI18n();
  useEffect(() => {
    document.title = `${t("contract.title")} · ${month} · SWM`;
  }, [month, t]);

  return (
    <div className="spread">
      <div className="min-w-0 flex-1 basis-80">
        <h1 className="text-[2rem] font-medium tracking-tight">{t("contract.title")}</h1>
        <p className="muted">{intro}</p>
      </div>
      <Field label={t("contract.month")}>
        <input
          className="field"
          type="month"
          value={month}
          disabled={pending}
          required
          onChange={(event) => onChange(event.target.value)}
        />
      </Field>
    </div>
  );
}
