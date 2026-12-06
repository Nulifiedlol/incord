import "server-only";

import type { CookieOptions } from "@supabase/ssr";

// Session cookies are readable only by the server. Browser JavaScript never sees
// the tokens, which limits the damage from an XSS bug. The ssr library default is
// httpOnly: false, so these options must be set explicitly.
export const sessionCookieOptions: CookieOptions = {
  path: "/",
  httpOnly: true,
  sameSite: "lax",
  // Browsers accept Secure cookies on http://localhost, so this stays on in dev.
  secure: process.env.NODE_ENV === "production",
  // Limits how long an idle browser keeps a session. Each request that refreshes
  // the session writes this cookie again. Sign-out is the only way to end a
  // session early.
  maxAge: 60 * 60 * 24 * 30,
};
