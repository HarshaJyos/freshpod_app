import jwt from "jsonwebtoken";
import { getJwtSecret, getJwtRefreshSecret } from "@/lib/env";
import type { UserRoleType } from "@/server/db/models/user.model";

export interface AccessTokenPayload {
  id: string;
  email: string;
  role: UserRoleType;
}

export interface RefreshTokenPayload {
  id: string;
}

export function signAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, getJwtSecret(), { expiresIn: "15m" });
}

export function signRefreshToken(payload: RefreshTokenPayload): string {
  return jwt.sign(payload, getJwtRefreshSecret(), { expiresIn: "7d" });
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  return jwt.verify(token, getJwtSecret()) as AccessTokenPayload;
}

export function verifyRefreshToken(token: string): RefreshTokenPayload {
  return jwt.verify(token, getJwtRefreshSecret()) as RefreshTokenPayload;
}
