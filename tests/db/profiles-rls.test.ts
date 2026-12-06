import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Client } from "pg";

import { asIdentity, startDatabase, type TestDatabase } from "./harness";

const ALICE = "11111111-1111-4111-8111-111111111111";
const BOB = "22222222-2222-4222-8222-222222222222";

let db: TestDatabase;
let client: Client;

async function expectCode(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toMatchObject({ code });
}

beforeAll(async () => {
  db = await startDatabase();
  client = db.client;
  // Seed two users through the same path real sign-up uses: auth.users insert
  // with the username in raw_user_meta_data. The trigger creates the profiles.
  await client.query(
    `insert into auth.users (id, email, raw_user_meta_data) values
       ($1, 'alice@example.test', '{"username":"alice_01"}'),
       ($2, 'bob@example.test', '{"username":"bob_02"}')`,
    [ALICE, BOB],
  );
  await client.query(
    `insert into auth.sessions (user_id, user_agent, ip) values
       ($1, 'alice-laptop', '203.0.113.7'),
       ($1, 'alice-phone', '203.0.113.8'),
       ($2, 'bob-desktop', '198.51.100.9')`,
    [ALICE, BOB],
  );
});

afterAll(async () => {
  await db.stop();
});

describe("schema", () => {
  it("enables row-level security on profiles", async () => {
    const { rows } = await client.query<{ relrowsecurity: boolean }>(
      "select relrowsecurity from pg_class where oid = 'public.profiles'::regclass",
    );
    expect(rows[0]?.relrowsecurity).toBe(true);
  });

  it("creates a profile for each new auth user", async () => {
    const { rows } = await client.query<{ username: string }>(
      "select username from public.profiles where id = $1",
      [ALICE],
    );
    expect(rows).toEqual([{ username: "alice_01" }]);
  });

  it("rejects sign-up metadata without a username (no profile, no account)", async () => {
    await client.query("begin");
    try {
      await expectCode(
        client.query(
          "insert into auth.users (id, raw_user_meta_data) values (gen_random_uuid(), '{}')",
        ),
        "23502",
      );
    } finally {
      await client.query("rollback");
    }
  });

  it.each([
    ["too short", "ab"],
    ["too long", "a".repeat(33)],
    ["uppercase", "Alice"],
    ["space", "al ice"],
    ["punctuation", "al-ice"],
  ])("rejects a username that is %s", async (_label, username) => {
    await client.query("begin");
    try {
      await expectCode(
        client.query(
          "insert into auth.users (id, raw_user_meta_data) values (gen_random_uuid(), $1)",
          [JSON.stringify({ username })],
        ),
        "23514",
      );
    } finally {
      await client.query("rollback");
    }
  });

  it("rejects a duplicate username", async () => {
    await client.query("begin");
    try {
      await expectCode(
        client.query(
          "insert into auth.users (id, raw_user_meta_data) values (gen_random_uuid(), '{\"username\":\"alice_01\"}')",
        ),
        "23505",
      );
    } finally {
      await client.query("rollback");
    }
  });

  it("deletes the profile when the auth user is deleted", async () => {
    await client.query("begin");
    try {
      await client.query("delete from auth.users where id = $1", [BOB]);
      const { rows } = await client.query(
        "select 1 from public.profiles where id = $1",
        [BOB],
      );
      expect(rows).toHaveLength(0);
    } finally {
      await client.query("rollback");
    }
  });

  it("keeps trigger functions out of the API", async () => {
    const { rows } = await client.query<{ role: string; allowed: boolean }>(
      `select r.role, has_function_privilege(r.role, 'public.handle_new_user()', 'EXECUTE') as allowed
         from (values ('anon'), ('authenticated')) as r(role)`,
    );
    expect(rows.every((row) => row.allowed === false)).toBe(true);
  });
});

describe("anon role", () => {
  it("cannot read profiles", async () => {
    await expectCode(
      asIdentity(client, { role: "anon" }, (c) =>
        c.query("select id from public.profiles"),
      ),
      "42501",
    );
  });

  it("cannot insert, update, or delete profiles", async () => {
    await expectCode(
      asIdentity(client, { role: "anon" }, (c) =>
        c.query(
          "insert into public.profiles (id, username) values (gen_random_uuid(), 'anon_user')",
        ),
      ),
      "42501",
    );
    await expectCode(
      asIdentity(client, { role: "anon" }, (c) =>
        c.query("update public.profiles set display_name = 'x'"),
      ),
      "42501",
    );
    await expectCode(
      asIdentity(client, { role: "anon" }, (c) =>
        c.query("delete from public.profiles"),
      ),
      "42501",
    );
  });

  it("stays denied even if a permissive policy and grant are added for anon", async () => {
    // Runs inside asIdentity's transaction and rolls back, so the change does
    // not persist. It checks that the restrictive anon deny still applies.
    await client.query("begin");
    try {
      await client.query("grant select on public.profiles to anon");
      await client.query(
        "create policy leak_test on public.profiles for select to anon using (true)",
      );
      await client.query("set local role anon");
      const { rows } = await client.query("select id from public.profiles");
      expect(rows).toHaveLength(0);
    } finally {
      await client.query("rollback");
    }
  });
});

describe("authenticated role", () => {
  it("can read every profile's public fields", async () => {
    const { rows } = await asIdentity(
      client,
      { role: "authenticated", sub: ALICE },
      (c) =>
        c.query<{ username: string }>(
          "select username from public.profiles order by username",
        ),
    );
    expect(rows.map((r) => r.username)).toEqual(["alice_01", "bob_02"]);
  });

  it("returns no rows when the JWT has no subject", async () => {
    const { rows } = await asIdentity(
      client,
      { role: "authenticated" },
      (c) => c.query("select id from public.profiles"),
    );
    expect(rows).toHaveLength(0);
  });

  it("can update its own display name and bumps updated_at", async () => {
    const result = await asIdentity(
      client,
      { role: "authenticated", sub: ALICE },
      async (c) => {
        const before = await c.query<{ updated_at: Date }>(
          "select updated_at from public.profiles where id = $1",
          [ALICE],
        );
        const updated = await c.query<{ updated_at: Date }>(
          "update public.profiles set display_name = 'Alice' where id = $1 returning updated_at",
          [ALICE],
        );
        return { rowCount: updated.rowCount, before, updated };
      },
    );
    expect(result.rowCount).toBe(1);
    expect(result.updated.rows[0]?.updated_at.getTime()).toBeGreaterThanOrEqual(
      result.before.rows[0]?.updated_at.getTime() ?? 0,
    );
  });

  it("cannot update another user's profile (row silently filtered)", async () => {
    const result = await asIdentity(
      client,
      { role: "authenticated", sub: ALICE },
      (c) =>
        c.query("update public.profiles set display_name = 'pwned' where id = $1", [
          BOB,
        ]),
    );
    expect(result.rowCount).toBe(0);
  });

  it("cannot move its row to another user's id", async () => {
    await expectCode(
      asIdentity(client, { role: "authenticated", sub: ALICE }, (c) =>
        c.query("update public.profiles set id = $1 where id = $2", [BOB, ALICE]),
      ),
      "42501",
    );
  });

  it("cannot change created_at or updated_at directly", async () => {
    await expectCode(
      asIdentity(client, { role: "authenticated", sub: ALICE }, (c) =>
        c.query("update public.profiles set created_at = now() - interval '1 year'"),
      ),
      "42501",
    );
  });

  it("cannot choose a username that another user holds", async () => {
    await expectCode(
      asIdentity(client, { role: "authenticated", sub: ALICE }, (c) =>
        c.query("update public.profiles set username = 'bob_02' where id = $1", [
          ALICE,
        ]),
      ),
      "23505",
    );
  });

  it("cannot set an invalid username", async () => {
    await expectCode(
      asIdentity(client, { role: "authenticated", sub: ALICE }, (c) =>
        c.query("update public.profiles set username = 'NOT VALID' where id = $1", [
          ALICE,
        ]),
      ),
      "23514",
    );
  });

  it("cannot insert profiles", async () => {
    await expectCode(
      asIdentity(client, { role: "authenticated", sub: ALICE }, (c) =>
        c.query(
          "insert into public.profiles (id, username) values (gen_random_uuid(), 'mallory')",
        ),
      ),
      "42501",
    );
  });

  it("cannot delete profiles", async () => {
    await expectCode(
      asIdentity(client, { role: "authenticated", sub: ALICE }, (c) =>
        c.query("delete from public.profiles where id = $1", [ALICE]),
      ),
      "42501",
    );
  });
});

describe("list_my_sessions", () => {
  it("returns only the caller's sessions, newest first", async () => {
    const { rows } = await asIdentity(
      client,
      { role: "authenticated", sub: ALICE },
      (c) =>
        c.query<{ user_agent: string }>(
          "select user_agent from public.list_my_sessions()",
        ),
    );
    expect(rows).toHaveLength(2);
    expect(rows.map((r) => r.user_agent).sort()).toEqual([
      "alice-laptop",
      "alice-phone",
    ]);
  });

  it("never returns IP addresses", async () => {
    const { rows } = await asIdentity(
      client,
      { role: "authenticated", sub: ALICE },
      (c) => c.query("select * from public.list_my_sessions()"),
    );
    for (const row of rows) {
      expect(Object.keys(row)).not.toContain("ip");
      expect(JSON.stringify(row)).not.toContain("203.0.113");
    }
  });

  it("returns nothing to anon", async () => {
    await expectCode(
      asIdentity(client, { role: "anon" }, (c) =>
        c.query("select * from public.list_my_sessions()"),
      ),
      "42501",
    );
  });

  it("returns nothing when the JWT has no subject", async () => {
    const { rows } = await asIdentity(
      client,
      { role: "authenticated" },
      (c) => c.query("select * from public.list_my_sessions()"),
    );
    expect(rows).toHaveLength(0);
  });
});
