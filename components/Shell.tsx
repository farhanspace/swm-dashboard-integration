"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext } from "react";
import { api } from "@/lib/client";
import type { PublicUser, Role } from "@/lib/types";
import { WarningBanner } from "./WarningBanner";
import { Brand, LocaleTools } from "./ui";
import { useI18n } from "./Providers";
import type { MessageKey } from "@/lib/i18n";

const SessionContext = createContext<PublicUser | null>(null);

export function useSession() {
  const value = useContext(SessionContext);
  if (!value) throw new Error("Missing session");
  return value;
}

const LINKS: Record<Role, { href: string; key: MessageKey }[]> = {
  operator: [
    { href: "/operator", key: "nav.workspace" },
    { href: "/operator/fills", key: "nav.fills" },
    { href: "/operator/machines", key: "nav.machines" },
  ],
  hospital_management: [
    { href: "/hospital", key: "nav.verify" },
    { href: "/hospital/contract", key: "nav.contract" },
  ],
  company: [
    { href: "/company", key: "nav.overview" },
    { href: "/company/income", key: "nav.income" },
    { href: "/company/balance", key: "nav.balance" },
    { href: "/company/validation", key: "nav.validation" },
    { href: "/company/operations", key: "nav.operations" },
    { href: "/company/machines", key: "nav.companyMachines" },
    { href: "/company/maintenance", key: "nav.maintenance" },
    { href: "/company/contract", key: "nav.contract" },
    { href: "/company/api-keys", key: "nav.apiKeys" },
    { href: "/company/users", key: "nav.accounts" },
  ],
  admin: [
    { href: "/admin", key: "nav.accounts" },
    { href: "/monitor", key: "nav.monitor" },
    { href: "/company", key: "nav.overview" },
  ],
  monitor: [{ href: "/monitor", key: "nav.monitor" }],
};

const ROLE_KEY: Record<Role, MessageKey> = {
  operator: "role.operator",
  hospital_management: "role.hospital_management",
  company: "role.company",
  admin: "role.admin",
  monitor: "role.monitor",
};

export function Shell({ user, children }: { user: PublicUser; children: React.ReactNode }) {
  const pathname = usePathname();
  const { t } = useI18n();

  async function signOut() {
    await api("/api/auth/logout", { method: "POST" });
    window.location.href = "/login";
  }

  return (
    <SessionContext.Provider value={user}>
      <a className="skip" href="#main">
        {t("nav.skip")}
      </a>
      <div className="app-shell">
        <aside className="side no-print">
          <Link href="/" aria-label="SWM Fill log">
            <Brand />
          </Link>
          <nav aria-label={t("nav.main")}>
            {LINKS[user.role].map((link) => (
              <Link key={link.href} href={link.href} className="nav-link" aria-current={pathname === link.href ? "page" : undefined}>
                {t(link.key)}
              </Link>
            ))}
          </nav>
          <div className="side-foot">
            <LocaleTools />
            <div className="who">
              <strong>{user.name}</strong>
              <span>{t(ROLE_KEY[user.role])}</span>
            </div>
            <button type="button" className="btn" onClick={() => void signOut()}>
              {t("action.signOut")}
            </button>
          </div>
        </aside>
        <main id="main" className="main">
          {user.role === "operator" || user.role === "company" ? <WarningBanner /> : null}
          {children}
        </main>
      </div>
    </SessionContext.Provider>
  );
}
