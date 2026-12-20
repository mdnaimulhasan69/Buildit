/**
 * Administrator panel: everything that talks to the database. Each function gets the database as an
 * argument (anything with a pg-style query method), so the same code runs on the real site and in tests.
 *
 * Every function that answers a web request returns { ok: true, data } or { ok: false, status, error }
 * with a message that is safe to show to the person.
 */
import { ADMIN_ROLE, AUDIT_ACTIONS, cleanReason, likePattern, readAdminEnv, whyCannotChange } from './adminRules.ts';
import type { AdminEnv } from './adminRules.ts';
import type { Queryable, Result } from './teamsService.ts';

const fail = (status: number, error: string, field?: string): { ok: false; status: number; error: string; field?: string } => ({
  ok: false,
  status,
  error,
  ...(field ? { field } : {})
});
const good = <T>(data: T): Result<T> => ({ ok: true, data });
const iso = (v: any): string => (v instanceof Date ? v.toISOString() : new Date(v).toISOString());
const num = (v: any): number => Number(v ?? 0);

export interface Actor {
  id: number;
  userId: string;
}

/* ------------------------------------------------------------------ tables */

/** Creates the audit log table if it is missing. Safe to run at every start. */
export async function ensureAdminTables(db: Queryable): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS admin_audit_log (
      id serial PRIMARY KEY,
      actor_id integer REFERENCES users(id) ON DELETE SET NULL,
      actor_user_id text NOT NULL,
      action text NOT NULL,
      target_type text,
      target_id text,
      target_label text,
      detail text,
      created_at timestamp NOT NULL DEFAULT now()
    )
  `);
  await db.query('CREATE INDEX IF NOT EXISTS admin_audit_created_idx ON admin_audit_log (created_at DESC, id DESC)');
}

interface AuditEntry {
  actorId: number | null;
  actorUserId: string;
  action: string;
  targetType?: string | null;
  targetId?: string | number | null;
  targetLabel?: string | null;
  detail?: string | null;
}

async function writeAudit(db: Queryable, e: AuditEntry): Promise<void> {
  await db.query(
    `INSERT INTO admin_audit_log (actor_id, actor_user_id, action, target_type, target_id, target_label, detail)
     VALUES ($1::integer, $2::text, $3::text, $4::text, $5::text, $6::text, $7::text)`,
    [
      e.actorId,
      e.actorUserId,
      e.action,
      e.targetType ?? null,
      e.targetId === undefined || e.targetId === null ? null : String(e.targetId),
      e.targetLabel ?? null,
      e.detail ?? null
    ]
  );
}

/* ------------------------------------------------------------------ the administrator account */

export interface PasswordTools {
  hash(password: string): Promise<string>;
  compare(password: string, hash: string): Promise<boolean>;
}

export type ProvisionOutcome = 'created' | 'promoted' | 'password-updated' | 'unchanged' | 'no-such-account';

const SYSTEM = 'system';

/**
 * Makes the administrator account from the settings. Safe to run at every start: when everything
 * is already in order nothing changes and nothing is written to the audit log.
 *
 * Mode "promote": the account that already has ADMIN_EMAIL becomes an administrator.
 * Mode "account": the account is created if missing, made an administrator and active, and its
 * password is set to ADMIN_PASSWORD (only when it differs, so the slow hashing runs once).
 */
export async function provisionAdmin(
  db: Queryable,
  cfg: Exclude<AdminEnv, { mode: 'off' }>,
  tools?: PasswordTools
): Promise<ProvisionOutcome> {
  const found = await db.query('SELECT id, user_id, role, status, password_hash FROM users WHERE email = $1', [cfg.email]);
  const row = found.rows[0];

  if (cfg.mode === 'promote') {
    if (!row) return 'no-such-account';
    if (row.role === ADMIN_ROLE && row.status === 'active') return 'unchanged';
    await db.query(`UPDATE users SET role = '${ADMIN_ROLE}', status = 'active' WHERE id = $1`, [num(row.id)]);
    await writeAudit(db, {
      actorId: null,
      actorUserId: SYSTEM,
      action: AUDIT_ACTIONS.provisioned,
      targetType: 'user',
      targetId: num(row.id),
      targetLabel: row.user_id,
      detail: 'An existing account became an administrator (ADMIN_EMAIL).'
    });
    return 'promoted';
  }

  if (!tools) throw new Error('Password tools are needed to make the administrator account.');

  if (row) {
    const samePassword = await tools.compare(cfg.password, row.password_hash);
    const alreadyAdmin = row.role === ADMIN_ROLE && row.status === 'active';
    if (samePassword && alreadyAdmin) return 'unchanged';
    const hash = samePassword ? row.password_hash : await tools.hash(cfg.password);
    await db.query(`UPDATE users SET role = '${ADMIN_ROLE}', status = 'active', password_hash = $2 WHERE id = $1`, [num(row.id), hash]);
    await writeAudit(db, {
      actorId: null,
      actorUserId: SYSTEM,
      action: AUDIT_ACTIONS.provisioned,
      targetType: 'user',
      targetId: num(row.id),
      targetLabel: row.user_id,
      detail: alreadyAdmin
        ? 'The administrator password was set from ADMIN_PASSWORD.'
        : samePassword
          ? 'An existing account became an administrator (ADMIN_EMAIL).'
          : 'An existing account became an administrator and its password was set from ADMIN_PASSWORD.'
    });
    return alreadyAdmin ? 'password-updated' : 'promoted';
  }

  // A new account. If the wanted User ID is taken by somebody else, admin_1, admin_2 ... is used.
  const hash = await tools.hash(cfg.password);
  let userId = cfg.userId;
  for (let n = 1; n <= 50; n++) {
    const taken = await db.query('SELECT 1 FROM users WHERE user_id = $1', [userId]);
    if (!taken.rows[0]) break;
    const suffix = `_${n}`;
    userId = cfg.userId.slice(0, 20 - suffix.length) + suffix;
  }
  const made = await db.query(
    `INSERT INTO users (user_id, name, email, password_hash, role, status)
     VALUES ($1, $2, $3, $4, '${ADMIN_ROLE}', 'active') RETURNING id`,
    [userId, cfg.name, cfg.email, hash]
  );
  await writeAudit(db, {
    actorId: null,
    actorUserId: SYSTEM,
    action: AUDIT_ACTIONS.provisioned,
    targetType: 'user',
    targetId: num(made.rows[0]?.id),
    targetLabel: userId,
    detail: 'The administrator account was created (ADMIN_EMAIL and ADMIN_PASSWORD).'
  });
  return 'created';
}

/**
 * Called at every start: reads ADMIN_EMAIL / ADMIN_PASSWORD and sets the administrator account up.
 * `tools` is only given by tests; the site uses the same password code as the login.
 */
export async function setUpAdminAccount(
  db: Queryable,
  env: Record<string, string | undefined> = process.env,
  tools?: PasswordTools
): Promise<ProvisionOutcome | 'off'> {
  const cfg = readAdminEnv(env);
  if (cfg.mode === 'off') {
    console.log(`[BuildIt] Admin account is not set up (${cfg.reason}).`);
    return 'off';
  }
  let useTools = tools;
  if (!useTools && cfg.mode === 'account') {
    const auth = await import('../auth-logic.ts');
    useTools = { hash: auth.hashPassword, compare: auth.comparePassword };
  }
  const outcome = await provisionAdmin(db, cfg, useTools);
  console.log(`[BuildIt] Admin account: ${outcome} (${cfg.email}).`);
  return outcome;
}

/* ------------------------------------------------------------------ the numbers */

export interface Overview {
  users: number;
  suspendedUsers: number;
  administrators: number;
  newUsersLast7Days: number;
  projects: number;
  publishedProjects: number;
  teams: number | null;
  auditEntries: number;
}

export async function getOverview(db: Queryable): Promise<Result<Overview>> {
  const r = await db.query(`
    SELECT
      (SELECT count(*) FROM users)::int AS users,
      (SELECT count(*) FROM users WHERE status = 'suspended')::int AS suspended,
      (SELECT count(*) FROM users WHERE role = '${ADMIN_ROLE}')::int AS administrators,
      (SELECT count(*) FROM users WHERE created_at > now() - interval '7 days')::int AS new_users,
      (SELECT count(*) FROM projects)::int AS projects,
      (SELECT count(*) FROM projects WHERE status = 'published')::int AS published,
      (SELECT count(*) FROM admin_audit_log)::int AS audit
  `);
  const row = r.rows[0] || {};
  let teams: number | null = null;
  try {
    const t = await db.query('SELECT count(*)::int AS n FROM teams');
    teams = num(t.rows[0]?.n);
  } catch {
    teams = null; // the Teams tables are missing: the other numbers still show
  }
  return good({
    users: num(row.users),
    suspendedUsers: num(row.suspended),
    administrators: num(row.administrators),
    newUsersLast7Days: num(row.new_users),
    projects: num(row.projects),
    publishedProjects: num(row.published),
    teams,
    auditEntries: num(row.audit)
  });
}

/* ------------------------------------------------------------------ people */

export interface AdminUserRow {
  id: number;
  userId: string;
  name: string;
  email: string;
  role: string;
  status: string;
  createdAt: string;
  projectCount: number;
}

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

/** All accounts, newest first. `words` searches the User ID, the name and the email. */
export async function listUsers(
  db: Queryable,
  opts: { words: string; page: number; pageSize: number }
): Promise<Result<Page<AdminUserRow>>> {
  const { words, page, pageSize } = opts;
  const offset = (page - 1) * pageSize;
  const search = words
    ? `WHERE (u.user_id ILIKE $1 ESCAPE '\\' OR u.name ILIKE $1 ESCAPE '\\' OR u.email ILIKE $1 ESCAPE '\\')`
    : '';
  const searchValues = words ? [likePattern(words)] : [];

  const total = await db.query(`SELECT count(*)::int AS n FROM users u ${search}`, searchValues);
  const rows = await db.query(
    `SELECT u.id, u.user_id, u.name, u.email, u.role, u.status, u.created_at,
            (SELECT count(*) FROM projects p WHERE p.owner_id = u.id)::int AS project_count
     FROM users u ${search}
     ORDER BY u.created_at DESC, u.id DESC
     LIMIT $${searchValues.length + 1} OFFSET $${searchValues.length + 2}`,
    [...searchValues, pageSize, offset]
  );
  return good({
    items: rows.rows.map((r) => ({
      id: num(r.id),
      userId: r.user_id,
      name: r.name,
      email: r.email,
      role: r.role,
      status: r.status,
      createdAt: iso(r.created_at),
      projectCount: num(r.project_count)
    })),
    total: num(total.rows[0]?.n),
    page,
    pageSize
  });
}

/**
 * Suspends or reinstates an account. The change and its audit log line are ONE statement, so
 * either both happen or neither does. A suspended person cannot log in or use the site.
 */
export async function setUserSuspended(
  db: Queryable,
  actor: Actor,
  targetId: number,
  suspend: boolean,
  reasonInput: unknown
): Promise<Result<{ id: number; userId: string; status: string }>> {
  const reason = cleanReason(reasonInput);
  if (!reason.ok) return fail(400, reason.error, reason.field);
  if (targetId === actor.id) {
    return fail(400, suspend ? 'You cannot suspend your own account.' : 'Your own account is not suspended.');
  }

  const change = suspend
    ? `UPDATE users SET status = 'suspended'
       WHERE id = $1 AND role <> '${ADMIN_ROLE}' AND status <> 'suspended'
       RETURNING id, user_id, status`
    : `UPDATE users SET status = 'active'
       WHERE id = $1 AND status = 'suspended'
       RETURNING id, user_id, status`;
  const action = suspend ? AUDIT_ACTIONS.suspended : AUDIT_ACTIONS.unsuspended;

  const r = await db.query(
    `WITH changed AS (${change}),
     logged AS (
       INSERT INTO admin_audit_log (actor_id, actor_user_id, action, target_type, target_id, target_label, detail)
       SELECT $2::integer, $3::text, '${action}', 'user', changed.id::text, changed.user_id, $4::text FROM changed
     )
     SELECT id, user_id, status FROM changed`,
    [targetId, actor.id, actor.userId, reason.value || null]
  );
  const row = r.rows[0];
  if (row) return good({ id: num(row.id), userId: row.user_id, status: row.status });

  // Nothing changed: find out why, so the message is exact.
  const t = await db.query('SELECT role, status FROM users WHERE id = $1', [targetId]);
  const why = whyCannotChange(t.rows[0], suspend);
  return why ? fail(why.status, why.error) : fail(409, 'Nothing changed. Please refresh the page and try again.');
}

/* ------------------------------------------------------------------ audit log */

export interface AuditRow {
  id: number;
  actor: string;
  action: string;
  targetType: string | null;
  targetId: string | null;
  target: string | null;
  detail: string | null;
  createdAt: string;
}

/** The audit log, newest first. */
export async function listAudit(db: Queryable, opts: { page: number; pageSize: number }): Promise<Result<Page<AuditRow>>> {
  const { page, pageSize } = opts;
  const total = await db.query('SELECT count(*)::int AS n FROM admin_audit_log');
  const rows = await db.query(
    `SELECT id, actor_user_id, action, target_type, target_id, target_label, detail, created_at
     FROM admin_audit_log
     ORDER BY created_at DESC, id DESC
     LIMIT $1 OFFSET $2`,
    [pageSize, (page - 1) * pageSize]
  );
  return good({
    items: rows.rows.map((r) => ({
      id: num(r.id),
      actor: r.actor_user_id,
      action: r.action,
      targetType: r.target_type ?? null,
      targetId: r.target_id ?? null,
      target: r.target_label ?? null,
      detail: r.detail ?? null,
      createdAt: iso(r.created_at)
    })),
    total: num(total.rows[0]?.n),
    page,
    pageSize
  });
}
