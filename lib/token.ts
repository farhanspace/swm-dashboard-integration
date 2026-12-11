import { SignJWT, jwtVerify } from "jose";

export const COOKIE = "swm_session";

export type SessionClaims = {
  sub: string;
  role: string;
  sv: number;
};

const TRIAL_SECRET = "swm-fill-log-trial-secret-please-change-32";

function secret() {
  const configured = process.env.AUTH_SECRET;
  const usable = configured && configured.length >= 32 && configured !== TRIAL_SECRET ? configured : "";
  if (process.env.NODE_ENV === "production") {
    if (!usable) throw new Error("AUTH_SECRET");
    return new TextEncoder().encode(usable);
  }
  return new TextEncoder().encode(usable || TRIAL_SECRET);
}

export async function signSession(claims: SessionClaims) {
  return new SignJWT({ role: claims.role, sv: claims.sv })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setIssuedAt()
    .setExpirationTime("14h")
    .sign(secret());
}

export async function readSession(token: string) {
  const { payload } = await jwtVerify(token, secret());
  const sub = payload.sub;
  const role = payload.role;
  const sv = payload.sv;
  if (!sub || typeof role !== "string" || typeof sv !== "number") return null;
  return { sub, role, sv };
}
