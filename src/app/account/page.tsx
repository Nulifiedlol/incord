import { connection } from "next/server";
import {
  signOutAction,
  signOutOtherSessionsAction,
  updateDisplayNameAction,
  updatePasswordAction,
} from "@/lib/auth/actions";
import { messageFor } from "@/lib/auth/messages";
import { getOwnProfile, listOwnSessions, requireCurrentUser } from "@/lib/auth/session";
import { Notice, PageShell, buttonClass, inputClass } from "@/components/ui";

// Auth pages read cookies and searchParams on every request, so they cannot be prerendered.
export const instant = false;

export default async function AccountPage({
  searchParams,
}: {
  searchParams: Promise<{ message?: string | string[] }>;
}) {
  // Per-request rendering: cookies and searchParams are read here, and the CSP nonce is per request.
  await connection();
  const user = await requireCurrentUser();
  const params = await searchParams;
  const [profile, sessions] = await Promise.all([
    getOwnProfile(user.id),
    listOwnSessions(),
  ]);

  return (
    <PageShell title="Your account">
      <Notice message={messageFor(params.message)} />

      {profile === null ? (
        <p className="mb-6">No profile found. Contact the operator; this should not happen.</p>
      ) : (
        <section className="mb-8">
          <h2 className="mb-2 text-lg font-medium">Profile</h2>
          <p className="text-sm">Username: <span className="font-mono">{profile.username}</span></p>
          <form action={updateDisplayNameAction} className="mt-4 flex flex-col gap-3">
            <label className="flex flex-col gap-1">
              Display name
              <input className={inputClass} name="display_name" defaultValue={profile.display_name ?? ""} maxLength={64} />
            </label>
            <button className={buttonClass} type="submit">Save</button>
          </form>
        </section>
      )}

      <section className="mb-8">
        <h2 className="mb-2 text-lg font-medium">Change password</h2>
        <form action={updatePasswordAction} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            Current password
            <input className={inputClass} name="current_password" type="password" autoComplete="current-password" required maxLength={72} />
          </label>
          <label className="flex flex-col gap-1">
            New password
            <input className={inputClass} name="password" type="password" autoComplete="new-password" required minLength={12} maxLength={72} />
          </label>
          <button className={buttonClass} type="submit">Update password</button>
        </form>
        <p className="mt-2 text-xs opacity-70">Changing your password signs out your other sessions.</p>
      </section>

      <section className="mb-8">
        <h2 className="mb-2 text-lg font-medium">Sessions</h2>
        <ul className="mb-4 flex flex-col gap-2 text-sm">
          {sessions.map((session) => (
            <li key={session.session_id} className="rounded border border-current/20 px-3 py-2">
              <p>Started {new Date(session.created_at).toLocaleString("en-US")}</p>
              <p className="opacity-70">Last active {new Date(session.updated_at).toLocaleString("en-US")}</p>
              {session.user_agent ? <p className="truncate opacity-70">{session.user_agent}</p> : null}
              {session.session_id === user.sessionId ? <p className="font-medium">This session</p> : null}
            </li>
          ))}
        </ul>
        <form action={signOutOtherSessionsAction}>
          <button className={buttonClass} type="submit">Sign out other sessions</button>
        </form>
      </section>

      <form action={signOutAction}>
        <button className={buttonClass} type="submit">Sign out</button>
      </form>
    </PageShell>
  );
}
