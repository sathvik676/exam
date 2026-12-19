import { SignJWT, jwtVerify } from "jose";
import type { SessionPayload } from "./types";

// Edge-safe module (no Node APIs) — safe to import from middleware.ts
export const TOKEN_COOKIE = "exam_session";
export const TOKEN_MAX_AGE = 60 * 60 * 24 * 7; // 7 days

const secret = new TextEncoder().encode(
  process.env.JWT_SECRET || "development-only-secret-change-me",
);

export async function signToken(payload: SessionPayload): Promise<string> {
  return new SignJWT({
    role: payload.role,
    username: payload.username,
    name: payload.name,
    mustChangePassword: payload.mustChangePassword,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(secret);
}

export async function verifyToken(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, secret);
    if (!payload.sub) return null;
    return {
      sub: payload.sub,
      role: payload.role as SessionPayload["role"],
      username: payload.username as string,
      name: payload.name as string,
      mustChangePassword: Boolean(payload.mustChangePassword),
    };
  } catch {
    return null;
  }
}
