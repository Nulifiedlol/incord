// User-facing messages. Error codes come from URL query parameters, so they are
// looked up in a fixed table and never rendered as raw text.
export const AUTH_MESSAGES = {
  "invalid-input": "Check the highlighted fields and try again.",
  "check-email": "Check your email and select the confirmation link to activate your account.",
  "reset-sent": "If an account exists for that email, a reset link is on its way.",
  credentials:
    "Email or password is incorrect. If you have not confirmed your email yet, check your inbox.",
  "signup-failed": "We could not create that account. Try a different username or email.",
  "reset-failed": "We could not send a reset email. Try again later.",
  "link-invalid": "This link is invalid or has expired. Request a new one.",
  "update-failed": "We could not update that. Try again.",
  "password-updated": "Your password has been updated.",
  "others-signed-out": "All other sessions have been signed out.",
  "profile-saved": "Profile saved.",
  "not-signed-in": "Sign in to continue.",
} as const;

export type AuthMessageCode = keyof typeof AUTH_MESSAGES;

export function messageFor(code: string | string[] | undefined): string | null {
  if (typeof code !== "string") return null;
  return Object.hasOwn(AUTH_MESSAGES, code)
    ? AUTH_MESSAGES[code as AuthMessageCode]
    : null;
}
