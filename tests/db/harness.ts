import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import EmbeddedPostgres from "embedded-postgres";
import type { Client } from "pg";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

export type Identity =
  | { role: "anon" }
  | { role: "authenticated"; sub?: string };

export interface TestDatabase {
  client: Client;
  stop: () => Promise<void>;
}

/**
 * Starts a throwaway PostgreSQL 17 cluster, loads the Supabase auth stand-in,
 * and applies every migration in supabase/migrations in order.
 * The cluster is deleted when stop() is called (persistent: false).
 */
export async function startDatabase(): Promise<TestDatabase> {
  const workDir = await mkdtemp(join(tmpdir(), "incord-pg-"));
  const port = 54400 + Math.floor(Math.random() * 500);
  const pg = new EmbeddedPostgres({
    databaseDir: join(workDir, "data"),
    user: "postgres",
    password: "postgres",
    port,
    persistent: false,
  });

  await pg.initialise();
  await pg.start();

  const client = pg.getPgClient();
  await client.connect();

  await client.query(
    await readFile(join(ROOT, "tests/db/auth-emulation.sql"), "utf8"),
  );
  await client.query(
    await readFile(
      join(ROOT, "supabase/migrations/20261206000000_stage1_profiles_rls.sql"),
      "utf8",
    ),
  );

  return {
    client,
    stop: async () => {
      await client.end();
      await pg.stop();
    },
  };
}

/**
 * Runs fn inside a transaction as the given API role, with the JWT claims
 * PostgREST would set. The transaction is always rolled back, so tests do
 * not affect each other.
 */
export async function asIdentity<T>(
  client: Client,
  identity: Identity,
  fn: (c: Client) => Promise<T>,
): Promise<T> {
  const claims =
    identity.role === "anon"
      ? {}
      : identity.sub
        ? { sub: identity.sub, role: "authenticated" }
        : { role: "authenticated" };

  await client.query("begin");
  try {
    // identity.role is a fixed union, never user input.
    await client.query(`set local role ${identity.role}`);
    await client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(claims),
    ]);
    return await fn(client);
  } finally {
    await client.query("rollback");
  }
}
