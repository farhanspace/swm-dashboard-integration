"use client";

import Link from "next/link";
import { useI18n } from "./Providers";

export type MachineDuty = {
  shift: number;
  startDone: boolean;
  endDone: boolean;
  hasFill: boolean;
};

export function MachineDutyNotice({ duty, finishing }: { duty: MachineDuty | null; finishing?: boolean }) {
  const { t } = useI18n();
  if (!duty) return null;
  const start = !duty.startDone;
  const end = duty.startDone && !duty.endDone && (finishing || duty.hasFill);
  if (!start && !end) return null;
  return (
    <div className="banner" role="status">
      <p>{start ? t("machineRun.needStart") : t("machineRun.needEnd")}</p>
      <Link href="/operator/machines">{t("machineRun.open")}</Link>
    </div>
  );
}
