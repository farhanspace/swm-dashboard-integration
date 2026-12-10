import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./prisma";
import { COOKIE, readSession } from "./token";
import type { PublicUser, Role } from "./types";
import { homeFor } from "./types";
import { ApiError } from "./errors";

export function toPublic(user: {
  id: string;
  email: string;
  username: string | null;
  name: string;
  role: string;
  active: boolean;
  shiftAssignment: number | null;
  station: string | null;
  hospitalName: string | null;
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    username: user.username ?? user.email.split("@")[0],
    name: user.name,
    role: user.role as Role,
    active: user.active,
    shiftAssignment: user.shiftAssignment,
    station: user.station,
    hospitalName: user.hospitalName,
  };
}

export async function getSessionUser() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const claims = await readSession(token);
    if (!claims) return null;
    const user = await prisma.user.findUnique({ where: { id: claims.sub } });
    if (!user || !user.active) return null;
    if (user.sessionVersion !== claims.sv) return null;
    return user;
  } catch {
    return null;
  }
}

export async function requireUser(roles?: Role[]) {
  const user = await getSessionUser();
  if (!user) throw new ApiError(401, "UNAUTHORIZED");
  if (roles && !roles.includes(user.role as Role)) throw new ApiError(403, "FORBIDDEN");
  return user;
}

export async function requirePage(roles: Role[]) {
  const user = await getSessionUser();
  if (!user) redirect("/api/auth/clear");
  if (!roles.includes(user.role as Role)) redirect(homeFor(user.role as Role));
  return user;
}
