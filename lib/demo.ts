import type { Role } from "@/lib/types";

export const DEMO_PASSWORD = "1234";

export type DemoAccount = {
  username: string;
  email: string;
  role: Role;
  name: string;
  shift?: 1 | 2;
};

export const DEMO_ACCOUNTS: DemoAccount[] = [
  { username: "rina", email: "rina@swm.local", role: "operator", name: "Rina Hartono", shift: 1 },
  { username: "budi", email: "budi@swm.local", role: "operator", name: "Budi Santoso", shift: 2 },
  { username: "sari", email: "sari@rsud.local", role: "hospital_management", name: "Sari Wijaya" },
  { username: "agus", email: "agus@swm.local", role: "company", name: "Agus Pratama" },
  { username: "maya", email: "maya@swm.local", role: "admin", name: "Maya Lestari" },
];

export function demoLoginEnabled() {
  // Production needs an explicit "true" (Netlify). Local stays on unless set to "false".
  if (process.env.NODE_ENV === "production") {
    return process.env.NEXT_PUBLIC_DEMO_LOGIN === "true";
  }
  return process.env.NEXT_PUBLIC_DEMO_LOGIN !== "false";
}

export function resolveDemoAccount(value: string) {
  const raw = value.trim().toLowerCase();
  if (!raw) return null;
  return DEMO_ACCOUNTS.find((account) => account.username === raw || account.email === raw) ?? null;
}
