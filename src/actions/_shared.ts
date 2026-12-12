import { AuthError } from "@/server/auth/session";

export type ActionResult<T = unknown> =
  | { success: true; data: T; message?: string }
  | { success: false; error: string };

export function handleActionError(err: unknown): { success: false; error: string } {
  if (err instanceof AuthError) {
    return { success: false, error: err.message };
  }
  if (err instanceof Error) {
    return { success: false, error: err.message };
  }
  return { success: false, error: "An unexpected error occurred" };
}
