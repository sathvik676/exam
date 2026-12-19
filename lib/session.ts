import { cookies } from "next/headers";
import { verifyToken, TOKEN_COOKIE } from "./jwt";
import { ApiError } from "./http";
import type { Role, SessionPayload } from "./types";

export async function getSession(): Promise<SessionPayload | null> {
  const store = await cookies();
  const token = store.get(TOKEN_COOKIE)?.value;
  if (!token) return null;
  return verifyToken(token);
}

export async function requireSession(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) throw new ApiError(401, "Please sign in to continue.", "UNAUTHORIZED");
  return session;
}

export async function requireRole(role: Role): Promise<SessionPayload> {
  const session = await requireSession();
  if (session.role !== role) {
    throw new ApiError(403, "You do not have permission to do that.", "FORBIDDEN");
  }
  if (session.mustChangePassword) {
    throw new ApiError(403, "Please change your temporary password first.", "PASSWORD_CHANGE_REQUIRED");
  }
  return session;
}
