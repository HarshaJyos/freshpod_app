import { cookies, headers } from "next/headers";
import connectDB from "@/server/db/connect";
import User, { UserRoleType } from "@/server/db/models/user.model";
import {
  verifyAccessToken,
  verifyRefreshToken,
  signAccessToken,
} from "./jwt";

export const ACCESS_COOKIE_NAME = "fp_access_token";
export const REFRESH_COOKIE_NAME = "fp_refresh_token";
export const ROLE_COOKIE_NAME = "fp_role";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRoleType;
  phoneNumber: string;
  location: string;
  state: string;
  country: string;
  isFirstLogin: boolean;
  razorpayKeyId: string;
}

const isProd = process.env.NODE_ENV === "production";

export async function setAuthCookies(
  accessToken: string,
  refreshToken: string,
  role: UserRoleType
) {
  const cookieStore = await cookies();
  cookieStore.set(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 15 * 60,
  });
  cookieStore.set(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
  cookieStore.set(ROLE_COOKIE_NAME, role, {
    httpOnly: true,
    sameSite: "lax",
    secure: isProd,
    path: "/",
    maxAge: 7 * 24 * 60 * 60,
  });
}

export async function clearAuthCookies() {
  const cookieStore = await cookies();
  cookieStore.delete(ACCESS_COOKIE_NAME);
  cookieStore.delete(REFRESH_COOKIE_NAME);
  cookieStore.delete(ROLE_COOKIE_NAME);
}

function toSessionUser(user: any): SessionUser {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    phoneNumber: user.phoneNumber || "",
    location: user.location || "",
    state: user.state || "",
    country: user.country || "India",
    isFirstLogin: Boolean(user.isFirstLogin),
    razorpayKeyId: user.razorpayKeyId || "",
  };
}

/**
 * Resolves the currently authenticated user from either:
 * 1) Authorization: Bearer <token> header (for API / programmatic clients)
 * 2) HttpOnly fp_access_token cookie (auto-falling back to fp_refresh_token)
 */
export async function getSessionUser(options?: {
  allowCookieRefresh?: boolean;
}): Promise<SessionUser | null> {
  const allowCookieRefresh = options?.allowCookieRefresh ?? false;

  try {
    const headerStore = await headers();
    const authHeader = headerStore.get("authorization");

    await connectDB();

    if (authHeader && authHeader.startsWith("Bearer ")) {
      const token = authHeader.slice(7).trim();
      const decoded = verifyAccessToken(token);
      const user = await User.findOne({
        _id: decoded.id,
        isDeleted: { $ne: true },
      })
        .select("-password -refreshToken")
        .lean();
      return user ? toSessionUser(user) : null;
    }

    const cookieStore = await cookies();
    const accessToken = cookieStore.get(ACCESS_COOKIE_NAME)?.value;

    if (accessToken) {
      try {
        const decoded = verifyAccessToken(accessToken);
        const user = await User.findOne({
          _id: decoded.id,
          isDeleted: { $ne: true },
        })
          .select("-password -refreshToken")
          .lean();
        if (user) {
          return toSessionUser(user);
        }
      } catch {
        // Fall through to refresh token check
      }
    }

    const refreshToken = cookieStore.get(REFRESH_COOKIE_NAME)?.value;
    if (!refreshToken) {
      return null;
    }

    const decodedRefresh = verifyRefreshToken(refreshToken);
    const user = await User.findOne({
      _id: decodedRefresh.id,
      refreshToken,
      isDeleted: { $ne: true },
    })
      .select("-password")
      .lean();

    if (!user) {
      return null;
    }

    if (allowCookieRefresh) {
      try {
        const newAccessToken = signAccessToken({
          id: user._id.toString(),
          email: user.email,
          role: user.role,
        });
        cookieStore.set(ACCESS_COOKIE_NAME, newAccessToken, {
          httpOnly: true,
          sameSite: "lax",
          secure: isProd,
          path: "/",
          maxAge: 15 * 60,
        });
      } catch {
        // Cookies cannot be mutated inside Server Component render; ignore silently
      }
    }

    return toSessionUser(user);
  } catch {
    return null;
  }
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function requireSession(options?: {
  allowCookieRefresh?: boolean;
}): Promise<SessionUser> {
  const user = await getSessionUser(options);
  if (!user) {
    throw new AuthError("Unauthorized: Please log in to continue", 401);
  }
  return user;
}

export async function requireRole(
  roles: UserRoleType[],
  options?: { allowCookieRefresh?: boolean }
): Promise<SessionUser> {
  const user = await requireSession(options);
  if (!roles.includes(user.role)) {
    throw new AuthError("Forbidden: Insufficient permissions", 403);
  }
  return user;
}
