/**
 * Teams: everything that talks to the database. Each function gets the database as an argument
 * (anything with a pg-style query method), so the same code runs on the real site and in tests.
 *
 * Every function answers { ok: true, data } or { ok: false, status, error } with a message
 * that is safe to show to the person.
 */
import {
  MAX_TEAMS_AS_HOST,
  MAX_TEAM_MEMBERS,
  canAddProjects,
  canManageTeam,
  cleanMemberRole,
  cleanTeamDescription,
  cleanTeamName,
  cleanUserIdInput,
  isTeamRole
} from './teamRules.ts';
import type { ProjectRole, TeamRole } from './teamRules.ts';

export interface Queryable {
  query(text: string, values?: any[]): Promise<{ rows: any[]; rowCount?: number | null }>;
}

export type Result<T> = { ok: true; data: T } | { ok: false; status: number; error: string; field?: string };

const fail = (status: number, error: string, field?: string): { ok: false; status: number; error: string; field?: string } => ({
  ok: false,
  status,
  error,
  ...(field ? { field } : {})
});
const good = <T>(data: T): Result<T> => ({ ok: true, data });
const iso = (v: any): string => (v instanceof Date ? v.toISOString() : new Date(v).toISOString());

export const NOT_IN_TEAM = 'This team does not exist, or you are not in it.';
const NOT_HOST = 'Only the host of the team can do this.';

/* ------------------------------------------------------------------ tables */

/** Creates the Teams tables if they are missing. Safe to run at every start. */
export async function ensureTeamTables(db: Queryable): Promise<void> {
  await db.query(`
    CREATE TABLE IF NOT EXISTS teams (
      id serial PRIMARY KEY,
      name text NOT NULL,
      description text,
      created_by integer REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamp NOT NULL DEFAULT now()
    )
  `);
  await db.query(`
    CREATE TABLE IF NOT EXISTS team_members (
      team_id integer NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role text NOT NULL DEFAULT 'viewer' CHECK (role IN ('host', 'editor', 'viewer')),
      added_at timestamp NOT NULL DEFAULT now(),
      PRIMARY KEY (team_id, user_id)
    )
  `);
  await db.query('CREATE INDEX IF NOT EXISTS team_members_user_idx ON team_members (user_id)');
  await db.query('CREATE INDEX IF NOT EXISTS projects_team_idx ON projects (team_id)');
}

/* ------------------------------------------------------------------ who is who */

/** My role in a team, or null when I am not in it. */
export async function getTeamRole(db: Queryable, userId: number, teamId: number): Promise<TeamRole | null> {
  const r = await db.query('SELECT role FROM team_members WHERE team_id = $1 AND user_id = $2', [teamId, userId]);
  const role = r.rows[0]?.role;
  return isTeamRole(role) ? role : null;
}

/** What a person is to a project: its owner, a member of its team, or nothing (null). */
export async function getProjectRole(
  db: Queryable,
  userId: number,
  project: { ownerId: number | string; teamId?: number | string | null }
): Promise<ProjectRole | null> {
  if (String(project.ownerId) === String(userId)) return 'owner';
  const teamId = Number(project.teamId);
  if (!Number.isInteger(teamId) || teamId <= 0) return null;
  return getTeamRole(db, userId, teamId);
}

/* ------------------------------------------------------------------ teams */

export interface TeamSummary {
  id: number;
  name: string;
  description: string;
  myRole: TeamRole;
  memberCount: number;
  projectCount: number;
  createdAt: string;
}

export async function listMyTeams(db: Queryable, me: number): Promise<Result<TeamSummary[]>> {
  const r = await db.query(
    `SELECT t.id, t.name, t.description, t.created_at, m.role AS my_role,
            (SELECT count(*) FROM team_members x WHERE x.team_id = t.id) AS member_count,
            (SELECT count(*) FROM projects p WHERE p.team_id = t.id) AS project_count
       FROM team_members m
       JOIN teams t ON t.id = m.team_id
      WHERE m.user_id = $1
      ORDER BY t.created_at DESC, t.id DESC`,
    [me]
  );
  return good(
    r.rows.map((row) => ({
      id: Number(row.id),
      name: row.name,
      description: row.description || '',
      myRole: row.my_role as TeamRole,
      memberCount: Number(row.member_count),
      projectCount: Number(row.project_count),
      createdAt: iso(row.created_at)
    }))
  );
}

export async function createTeam(
  db: Queryable,
  me: number,
  input: { name?: unknown; description?: unknown }
): Promise<Result<TeamSummary>> {
  const name = cleanTeamName(input.name);
  if (!name.ok) return fail(400, name.error, name.field);
  const description = cleanTeamDescription(input.description);
  if (!description.ok) return fail(400, description.error, description.field);

  const owned = await db.query(`SELECT count(*) AS n FROM team_members WHERE user_id = $1 AND role = 'host'`, [me]);
  if (Number(owned.rows[0]?.n) >= MAX_TEAMS_AS_HOST) {
    return fail(400, `You can host up to ${MAX_TEAMS_AS_HOST} teams. Delete one you no longer need first.`);
  }

  // The team and its host are written in one statement, so there is never a team without a host.
  const r = await db.query(
    `WITH t AS (
       INSERT INTO teams (name, description, created_by) VALUES ($1, $2, $3)
       RETURNING id, name, description, created_at
     ), m AS (
       INSERT INTO team_members (team_id, user_id, role) SELECT id, $3, 'host' FROM t RETURNING team_id
     )
     SELECT t.id, t.name, t.description, t.created_at FROM t`,
    [name.value, description.value, me]
  );
  const row = r.rows[0];
  return good({
    id: Number(row.id),
    name: row.name,
    description: row.description || '',
    myRole: 'host',
    memberCount: 1,
    projectCount: 0,
    createdAt: iso(row.created_at)
  });
}

export interface TeamMember {
  id: number;
  userId: string;
  name: string;
  role: TeamRole;
  addedAt: string;
}
export interface TeamProject {
  id: number;
  title: string;
  status: string;
  updatedAt: string;
  ownerId: number;
  ownerName: string;
  ownerUserId: string;
}
export interface TeamDetail {
  team: { id: number; name: string; description: string; createdAt: string };
  myRole: TeamRole;
  members: TeamMember[];
  projects: TeamProject[];
}

export async function getTeam(db: Queryable, me: number, teamId: number): Promise<Result<TeamDetail>> {
  const myRole = await getTeamRole(db, me, teamId);
  if (!myRole) return fail(404, NOT_IN_TEAM);

  const t = await db.query('SELECT id, name, description, created_at FROM teams WHERE id = $1', [teamId]);
  if (!t.rows[0]) return fail(404, NOT_IN_TEAM);

  const members = await db.query(
    `SELECT u.id, u.user_id, u.name, m.role, m.added_at
       FROM team_members m
       JOIN users u ON u.id = m.user_id
      WHERE m.team_id = $1
      ORDER BY CASE m.role WHEN 'host' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END, lower(u.name), u.id`,
    [teamId]
  );
  const projects = await db.query(
    `SELECT p.id, p.title, p.status, p.updated_at, p.owner_id, u.name AS owner_name, u.user_id AS owner_user_id
       FROM projects p
       JOIN users u ON u.id = p.owner_id
      WHERE p.team_id = $1
      ORDER BY p.updated_at DESC, p.id DESC`,
    [teamId]
  );

  return good({
    team: {
      id: Number(t.rows[0].id),
      name: t.rows[0].name,
      description: t.rows[0].description || '',
      createdAt: iso(t.rows[0].created_at)
    },
    myRole,
    members: members.rows.map((m) => ({
      id: Number(m.id),
      userId: m.user_id,
      name: m.name,
      role: m.role as TeamRole,
      addedAt: iso(m.added_at)
    })),
    projects: projects.rows.map((p) => ({
      id: Number(p.id),
      title: p.title,
      status: p.status,
      updatedAt: iso(p.updated_at),
      ownerId: Number(p.owner_id),
      ownerName: p.owner_name,
      ownerUserId: p.owner_user_id
    }))
  });
}

/** Deleting a team removes its member list. The projects stay with their owners, outside any team. */
export async function deleteTeam(db: Queryable, me: number, teamId: number): Promise<Result<{ deleted: true }>> {
  const role = await getTeamRole(db, me, teamId);
  if (!role) return fail(404, NOT_IN_TEAM);
  if (!canManageTeam(role)) return fail(403, NOT_HOST);
  await db.query(
    `WITH p AS (UPDATE projects SET team_id = NULL WHERE team_id = $1 RETURNING id)
     DELETE FROM teams WHERE id = $1`,
    [teamId]
  );
  return good({ deleted: true });
}

/* ------------------------------------------------------------------ members */

export async function addMember(
  db: Queryable,
  me: number,
  teamId: number,
  input: { userId?: unknown; role?: unknown }
): Promise<Result<TeamMember>> {
  const myRole = await getTeamRole(db, me, teamId);
  if (!myRole) return fail(404, NOT_IN_TEAM);
  if (!canManageTeam(myRole)) return fail(403, NOT_HOST);

  const wanted = cleanUserIdInput(input.userId);
  if (!wanted.ok) return fail(400, wanted.error, wanted.field);
  const role = cleanMemberRole(input.role ?? 'editor');
  if (!role) return fail(400, 'Choose Editor or Viewer.', 'role');

  // Exact User ID first. If nobody has it, accept a different capital letters only when it is unambiguous.
  let found = await db.query('SELECT id, user_id, name, status FROM users WHERE user_id = $1', [wanted.value]);
  if (found.rows.length === 0) {
    const loose = await db.query('SELECT id, user_id, name, status FROM users WHERE lower(user_id) = lower($1)', [wanted.value]);
    if (loose.rows.length === 1) found = loose;
  }
  const person = found.rows[0];
  if (!person) return fail(404, 'No one has that User ID. Ask your teammate for the User ID shown on their profile.', 'userId');
  if (person.status && person.status !== 'active') return fail(400, 'That account is not available right now.', 'userId');

  const size = await db.query('SELECT count(*) AS n FROM team_members WHERE team_id = $1', [teamId]);
  if (Number(size.rows[0]?.n) >= MAX_TEAM_MEMBERS) {
    return fail(400, `A team can have up to ${MAX_TEAM_MEMBERS} people.`);
  }

  const added = await db.query(
    `INSERT INTO team_members (team_id, user_id, role) VALUES ($1, $2, $3)
     ON CONFLICT (team_id, user_id) DO NOTHING
     RETURNING user_id, role, added_at`,
    [teamId, Number(person.id), role]
  );
  if (added.rows.length === 0) return fail(409, `${person.name} is already in this team.`, 'userId');

  return good({
    id: Number(person.id),
    userId: person.user_id,
    name: person.name,
    role,
    addedAt: iso(added.rows[0].added_at)
  });
}

export async function setMemberRole(
  db: Queryable,
  me: number,
  teamId: number,
  memberId: number,
  roleInput: unknown
): Promise<Result<{ id: number; role: TeamRole }>> {
  const myRole = await getTeamRole(db, me, teamId);
  if (!myRole) return fail(404, NOT_IN_TEAM);
  if (!canManageTeam(myRole)) return fail(403, NOT_HOST);
  const role = cleanMemberRole(roleInput);
  if (!role) return fail(400, 'Choose Editor or Viewer.', 'role');

  const r = await db.query(
    `UPDATE team_members SET role = $3
      WHERE team_id = $1 AND user_id = $2 AND role <> 'host'
      RETURNING user_id`,
    [teamId, memberId, role]
  );
  if (r.rows.length === 0) {
    const current = await getTeamRole(db, memberId, teamId);
    if (current === 'host') return fail(400, 'The host role can only be handed over to another member.');
    return fail(404, 'That person is not in this team.');
  }
  return good({ id: memberId, role });
}

/**
 * The host removes a person, or a person leaves (memberId is me). The host cannot leave:
 * hand the team over first, or delete it. The projects of the person who goes stay theirs,
 * but they are taken out of the team.
 */
export async function removeMember(
  db: Queryable,
  me: number,
  teamId: number,
  memberId: number
): Promise<Result<{ removed: true; left: boolean; projectsTakenOut: number }>> {
  const myRole = await getTeamRole(db, me, teamId);
  if (!myRole) return fail(404, NOT_IN_TEAM);

  const leaving = memberId === me;
  if (leaving && myRole === 'host') {
    return fail(400, 'You are the host. Hand the team over to someone else first, or delete the team.');
  }
  if (!leaving && !canManageTeam(myRole)) return fail(403, NOT_HOST);

  const r = await db.query(
    `WITH d AS (
       DELETE FROM team_members WHERE team_id = $1 AND user_id = $2 AND role <> 'host' RETURNING user_id
     ), p AS (
       UPDATE projects SET team_id = NULL
        WHERE team_id = $1 AND owner_id IN (SELECT user_id FROM d)
        RETURNING id
     )
     SELECT (SELECT count(*) FROM d) AS removed, (SELECT count(*) FROM p) AS taken_out`,
    [teamId, memberId]
  );
  if (Number(r.rows[0]?.removed) === 0) {
    const current = await getTeamRole(db, memberId, teamId);
    if (current === 'host') return fail(400, 'The host cannot be removed. Hand the team over first.');
    return fail(404, 'That person is not in this team.');
  }
  return good({ removed: true, left: leaving, projectsTakenOut: Number(r.rows[0].taken_out) });
}

/** The host becomes an editor and the chosen member becomes the host, in one step. */
export async function transferHost(
  db: Queryable,
  me: number,
  teamId: number,
  newHostId: number | null
): Promise<Result<{ hostId: number }>> {
  const myRole = await getTeamRole(db, me, teamId);
  if (!myRole) return fail(404, NOT_IN_TEAM);
  if (!canManageTeam(myRole)) return fail(403, NOT_HOST);
  if (!newHostId) return fail(400, 'Choose a person who is already in this team.');
  if (newHostId === me) return fail(400, 'You are already the host.');

  const r = await db.query(
    `UPDATE team_members
        SET role = CASE WHEN user_id = $2 THEN 'host' ELSE 'editor' END
      WHERE team_id = $1 AND user_id IN ($2, $3)
        AND (SELECT count(*) FROM team_members WHERE team_id = $1 AND user_id = $3 AND role = 'host') = 1
        AND (SELECT count(*) FROM team_members WHERE team_id = $1 AND user_id = $2) = 1
      RETURNING user_id`,
    [teamId, newHostId, me]
  );
  if (r.rows.length !== 2) return fail(404, 'Choose a person who is already in this team.');
  return good({ hostId: newHostId });
}

/* ------------------------------------------------------------------ projects in a team */

/** Put one of my own projects into a team. Hosts and editors can do it. */
export async function addProjectToTeam(
  db: Queryable,
  me: number,
  teamId: number,
  projectId: number
): Promise<Result<{ projectId: number }>> {
  const role = await getTeamRole(db, me, teamId);
  if (!role) return fail(404, NOT_IN_TEAM);
  if (!canAddProjects(role)) return fail(403, 'Viewers cannot add projects to the team.');

  const r = await db.query('UPDATE projects SET team_id = $1 WHERE id = $2 AND owner_id = $3 RETURNING id', [
    teamId,
    projectId,
    me
  ]);
  if (r.rows.length === 0) return fail(404, 'You can only add your own projects.');
  return good({ projectId });
}

/** Take a project out of its team. Its owner can do it, and so can the host. */
export async function removeProjectFromTeam(
  db: Queryable,
  me: number,
  teamId: number,
  projectId: number
): Promise<Result<{ projectId: number }>> {
  const role = await getTeamRole(db, me, teamId);
  if (!role) return fail(404, NOT_IN_TEAM);

  const r = await db.query(
    `UPDATE projects SET team_id = NULL
      WHERE id = $2 AND team_id = $1 AND (owner_id = $3 OR $4)
      RETURNING id`,
    [teamId, projectId, me, canManageTeam(role)]
  );
  if (r.rows.length === 0) {
    const inTeam = await db.query('SELECT 1 AS x FROM projects WHERE id = $1 AND team_id = $2', [projectId, teamId]);
    if (inTeam.rows.length === 0) return fail(404, 'That project is not in this team.');
    return fail(403, 'Only the owner of the project or the host can take it out of the team.');
  }
  return good({ projectId });
}
