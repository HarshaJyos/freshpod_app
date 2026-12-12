"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import {
  clearAuthCookies,
  getSessionUser,
  requireSession,
  setAuthCookies,
  SessionUser,
} from "@/server/auth/session";
import { UserService } from "@/server/services/user.service";
import {
  ChangePasswordSchema,
  LoginSchema,
  UpdateProfileSchema,
} from "@/lib/validators";
import { checkRateLimit } from "@/lib/rateLimit";
import { ActionResult, handleActionError } from "./_shared";

export async function loginAction(input: {
  email: string;
  password: string;
}): Promise<ActionResult<{ user: SessionUser; role: string; isFirstLogin: boolean }>> {
  try {
    const headerStore = await headers();
    const ip =
      headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      headerStore.get("x-real-ip") ||
      "local";

    const rl = checkRateLimit(`login:${ip}`, 15, 15 * 60 * 1000);
    if (!rl.allowed) {
      return {
        success: false,
        error: `Too many login attempts. Try again in ${rl.retryAfterSeconds}s.`,
      };
    }

    const parsed = LoginSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid credentials format",
      };
    }

    const { user, accessToken, refreshToken } =
      await UserService.authenticateUser(parsed.data.email, parsed.data.password);

    await setAuthCookies(accessToken, refreshToken, user.role);

    const sessionUser: SessionUser = {
      id: user._id,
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

    revalidatePath("/");
    return {
      success: true,
      data: {
        user: sessionUser,
        role: user.role,
        isFirstLogin: Boolean(user.isFirstLogin),
      },
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function logoutAction(): Promise<ActionResult<null>> {
  try {
    const user = await getSessionUser();
    if (user) {
      await UserService.logout(user.id);
    }
    await clearAuthCookies();
    revalidatePath("/");
    return { success: true, data: null };
  } catch (err) {
    await clearAuthCookies();
    return handleActionError(err);
  }
}

export async function getCurrentUserAction(): Promise<ActionResult<SessionUser | null>> {
  try {
    const user = await getSessionUser({ allowCookieRefresh: true });
    return { success: true, data: user };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateProfileAction(input: {
  name: string;
  phoneNumber?: string;
  location?: string;
  razorpayKeyId?: string;
  razorpayKeySecret?: string;
}): Promise<ActionResult<SessionUser>> {
  try {
    const session = await requireSession({ allowCookieRefresh: true });
    const parsed = UpdateProfileSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid profile inputs",
      };
    }

    const updated = await UserService.updateProfile(session.id, parsed.data);
    revalidatePath(`/${session.role}/settings`);
    return {
      success: true,
      message: "Profile updated successfully",
      data: {
        id: updated._id,
        name: updated.name,
        email: updated.email,
        role: updated.role,
        phoneNumber: updated.phoneNumber || "",
        location: updated.location || "",
        state: updated.state || "",
        country: updated.country || "India",
        isFirstLogin: session.isFirstLogin,
        razorpayKeyId: updated.razorpayKeyId || "",
      },
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function changePasswordAction(input: {
  oldPassword: string;
  newPassword: string;
}): Promise<ActionResult<null>> {
  try {
    const session = await requireSession({ allowCookieRefresh: true });
    const parsed = ChangePasswordSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid password input",
      };
    }

    await UserService.changePassword(
      session.id,
      parsed.data.oldPassword,
      parsed.data.newPassword
    );
    return {
      success: true,
      data: null,
      message: "Password updated successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}
