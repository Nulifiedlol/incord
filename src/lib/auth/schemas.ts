import { z } from "zod";

// Every value below comes from the browser, a URL, or a database response.
// Each one is validated before use.

export const USERNAME_PATTERN = /^[a-z0-9_]{3,32}$/;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email());

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_PATTERN, "Use 3-32 letters, digits, or underscores.");

// Minimum length matches supabase/config.jsonc (minimum_password_length = 12).
// The 72-byte cap is bcrypt's limit, which Supabase Auth uses.
export const newPasswordSchema = z
  .string()
  .min(12, "Use at least 12 characters.")
  .max(72, "Use at most 72 characters.");

// Sign-in only checks the shape. The server decides whether the password is correct.
export const existingPasswordSchema = z.string().min(1).max(72);

export const displayNameSchema = z
  .string()
  .trim()
  .max(64)
  .transform((value) => (value === "" ? null : value));

export const profileRowSchema = z.object({
  id: z.uuid(),
  username: z.string(),
  display_name: z.string().nullable(),
  created_at: z.string(),
  updated_at: z.string(),
});

export const sessionRowSchema = z.object({
  session_id: z.uuid(),
  created_at: z.string(),
  updated_at: z.string(),
  not_after: z.string().nullable(),
  user_agent: z.string().nullable(),
});

export const sessionRowsSchema = z.array(sessionRowSchema);

// Only fixed paths are allowed after sign-in or email verification, which blocks
// open redirects such as ?next=https://evil.example.
const ALLOWED_NEXT_PATHS = ["/account", "/reset-password"] as const;

export function safeNextPath(value: string | null | undefined): string {
  const parsed = z.enum(ALLOWED_NEXT_PATHS).safeParse(value);
  return parsed.success ? parsed.data : "/account";
}

export const emailOtpTypeSchema = z.enum(["signup", "recovery"]);

export const tokenHashSchema = z.string().min(1).max(256);
