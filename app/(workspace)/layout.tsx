import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Shell } from "@/components/Shell";
import { getSessionUser, toPublic } from "@/lib/auth";
import { canOpen, homeFor, type Role } from "@/lib/types";

export default async function WorkspaceLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/api/auth/clear");
  const path = (await headers()).get("x-swm-path") || "";
  const role = user.role as Role;
  if (path && !canOpen(role, path)) redirect(homeFor(role));
  return <Shell user={toPublic(user)}>{children}</Shell>;
}
