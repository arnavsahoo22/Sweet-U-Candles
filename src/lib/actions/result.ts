import type { ZodError } from "zod";
import { fieldErrors } from "@/lib/domain/validation";
import { UserFacingError } from "@/lib/errors";

export type ActionResult<T = undefined> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export function ok<T>(data: T, message?: string): ActionResult<T> {
  return { ok: true, data, message };
}

export function fail(error: string, errors?: Record<string, string>): { ok: false; error: string; fieldErrors?: Record<string, string> } {
  return { ok: false, error, fieldErrors: errors };
}

export function invalid(error: ZodError, message = "Please check the highlighted fields."): { ok: false; error: string; fieldErrors: Record<string, string> } {
  return { ok: false, error: message, fieldErrors: fieldErrors(error) };
}

/** Converts unexpected errors into a safe message (details stay in the server log). */
export function safeError(error: unknown, fallback = "Something went wrong. Please try again."): { ok: false; error: string } {
  if (error instanceof UserFacingError) return { ok: false, error: error.message };
  console.error(error);
  return { ok: false, error: fallback };
}
