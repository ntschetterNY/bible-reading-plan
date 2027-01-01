import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { PGlite } from "@electric-sql/pglite";

// Approved plan: group_progress returns only members of the caller's groups,
// and a non-member sees only their own progress.

const NATHAN = "11111111-1111-4111-8111-111111111111";
const SARAH = "22222222-2222-4222-8222-222222222222";
const GRACE = "33333333-3333-4333-8333-333333333333";
const MARK = "44444444-4444-4444-8444-444444444444";
const LEAH = "55555555-5555-4555-8555-555555555555";

async function database() {
  const db = new PGlite();
  await db.exec(`
    create schema auth;
    create table auth.users (id uuid primary key, email text);
    create function auth.uid() returns uuid language sql stable as $$
      select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
    $$;
    create role anon;
    create role authenticated;
  `);
  await db.exec(readFileSync("supabase/migrations/0001_init.sql", "utf8"));
  await db.exec(readFileSync("supabase/migrations/0002_reading_app.sql", "utf8"));
  await db.exec(`
    insert into auth.users (id, email) values
      ('${NATHAN}', 'nathan@example.com'),
      ('${SARAH}', 'sarah@example.com'),
      ('${GRACE}', 'grace@example.com');
    update public.profiles set display_name = 'Nathan', share_progress = true, created_at = '2026-01-01' where id = '${NATHAN}';
    update public.profiles set display_name = 'Sarah', share_progress = true, created_at = '2026-02-01' where id = '${SARAH}';
    update public.profiles set display_name = 'Grace', share_progress = false, created_at = '2026-03-01' where id = '${GRACE}';
    insert into public.reading_progress (user_id, plan_year, day_key) values
      ('${NATHAN}', 2027, '06-14'),
      ('${SARAH}', 2027, '06-13'),
      ('${SARAH}', 2027, '06-14'),
      ('${GRACE}', 2027, '01-01');
  `);
  await db.exec(readFileSync("supabase/migrations/0003_groups.sql", "utf8"));
  await db.exec(`
    insert into auth.users (id, email) values
      ('${MARK}', 'mark@example.com'),
      ('${LEAH}', 'leah@example.com');
    update public.profiles set display_name = 'Mark', share_progress = true where id = '${MARK}';
    update public.profiles set display_name = 'Leah', share_progress = true where id = '${LEAH}';
    insert into public.reading_progress (user_id, plan_year, day_key) values
      ('${MARK}', 2027, '12-25'),
      ('${LEAH}', 2027, '03-03');
    insert into public.groups (id, name, invite_code, owner_id)
      values ('66666666-6666-4666-8666-666666666666', 'Other group', 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '${MARK}');
    insert into public.group_members (group_id, user_id)
      values ('66666666-6666-4666-8666-666666666666', '${MARK}');
  `);
  return db;
}

async function asUser(db: PGlite, userId: string) {
  await db.exec(`select set_config('request.jwt.claim.sub', '${userId}', false)`);
  const { rows } = await db.query<{ is_me: boolean; display_name: string; day_keys: string[] }>(
    "select is_me, display_name, day_keys from public.group_progress(2027) order by display_name",
  );
  return rows.map((row) => ({
    name: row.display_name,
    me: row.is_me,
    days: [...row.day_keys].sort(),
  }));
}

test("a non-member cannot read another group's progress", async () => {
  const db = await database();
  try {
    const seeded = await db.query<{ groups: number; members: number; owner: string }>(`
      select (select count(*)::int from public.groups) as groups,
             (select count(*)::int from public.group_members m join public.groups g on g.id = m.group_id where g.invite_code <> 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb') as members,
             (select owner_id::text from public.groups where invite_code <> 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb') as owner
    `);
    assert.equal(seeded.rows[0].groups, 2);
    assert.equal(seeded.rows[0].members, 3);
    assert.equal(seeded.rows[0].owner, NATHAN);

    const nathan = await asUser(db, NATHAN);
    assert.deepEqual(nathan, [
      { name: "Nathan", me: true, days: ["06-14"] },
      { name: "Sarah", me: false, days: ["06-13", "06-14"] },
    ]);
    assert.equal(JSON.stringify(nathan).includes("12-25"), false);
    assert.equal(JSON.stringify(nathan).includes("03-03"), false);
    assert.equal(JSON.stringify(nathan).includes("Grace"), false);

    const leah = await asUser(db, LEAH);
    assert.deepEqual(leah, [{ name: "Leah", me: true, days: ["03-03"] }]);

    const mark = await asUser(db, MARK);
    assert.deepEqual(mark, [{ name: "Mark", me: true, days: ["12-25"] }]);
    assert.equal(JSON.stringify(mark).includes("06-14"), false);
  } finally {
    await db.close();
  }
});

// The groups table holds the invite code. Row-level security must hide it from a non-member.

test("a non-member cannot read a group's invite code", async () => {
  const db = await database();
  try {
    await db.exec("set role authenticated");
    await db.exec(`select set_config('request.jwt.claim.sub', '${LEAH}', false)`);
    const hidden = await db.query("select invite_code from public.groups");
    assert.equal(hidden.rows.length, 0);

    await db.exec(`select set_config('request.jwt.claim.sub', '${SARAH}', false)`);
    const visible = await db.query<{ invite_code: string }>("select invite_code from public.groups");
    assert.equal(visible.rows.length, 1);
    assert.match(visible.rows[0].invite_code, /^[0-9a-f]{32}$/);
    assert.notEqual(visible.rows[0].invite_code, "bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb");
  } finally {
    await db.exec("reset role");
    await db.close();
  }
});

test("join_group adds only the caller, and only the owner can replace the invite code", async () => {
  const db = await database();
  try {
    const code = await db.query<{ invite_code: string; id: string }>(
      `select id::text, invite_code from public.groups where owner_id = '${NATHAN}'`,
    );
    await db.exec(`select set_config('request.jwt.claim.sub', '${LEAH}', false)`);
    await assert.rejects(db.query(`select public.join_group('not-a-real-code')`), /not valid/);
    const joined = await db.query<{ join_group: string }>(
      `select public.join_group('${code.rows[0].invite_code}')::text as join_group`,
    );
    assert.equal(joined.rows[0].join_group, code.rows[0].id);
    const after = await asUser(db, LEAH);
    assert.deepEqual(after.map((row) => row.name), ["Leah", "Nathan", "Sarah"]);

    await assert.rejects(
      db.query(`select public.rotate_invite_code('${code.rows[0].id}')`),
      /owner/,
    );
    await db.exec(`select set_config('request.jwt.claim.sub', '${NATHAN}', false)`);
    const rotated = await db.query<{ rotate_invite_code: string }>(
      `select public.rotate_invite_code('${code.rows[0].id}') as rotate_invite_code`,
    );
    assert.match(rotated.rows[0].rotate_invite_code, /^[0-9a-f]{32}$/);
    assert.notEqual(rotated.rows[0].rotate_invite_code, code.rows[0].invite_code);
  } finally {
    await db.close();
  }
});
