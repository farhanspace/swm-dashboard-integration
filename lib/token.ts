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
  if (usable) return new TextEncoder().encode(usable);
  // Trial Netlify builds can sign sessions without a custom secret when demo login is on.
  if (process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_DEMO_LOGIN === "true") {
    return new TextEncoder().encode(TRIAL_SECRET);
  }
  throw new Error("AUTH_SECRET");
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
