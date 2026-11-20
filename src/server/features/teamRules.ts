/**
 * The rules of Teams, kept free of any database code so they are easy to test.
 *
 * Roles in a team:
 *  - host:   runs the team. Adds and removes people, changes roles, hands the team over, deletes it. Can edit.
 *  - editor: can open and edit the team's projects.
 *  - viewer: can open the team's projects but cannot save.
 */

export type TeamRole = 'host' | 'editor' | 'viewer';
/** What a person can be to one project: the owner, or their role in the project's team. */
export type ProjectRole = 'owner' | TeamRole;

export const MAX_TEAM_NAME = 60;
export const MAX_TEAM_DESCRIPTION = 300;
export const MAX_TEAMS_AS_HOST = 20;
export const MAX_TEAM_MEMBERS = 30;

export type Cleaned<T> = { ok: true; value: T } | { ok: false; error: string; field?: string };

const collapse = (s: string) => s.replace(/\s+/g, ' ').trim();

export function cleanTeamName(input: unknown): Cleaned<string> {
  const value = collapse(typeof input === 'string' ? input : '');
  if (!value) return { ok: false, error: 'Please give your team a name.', field: 'name' };
  if (value.length > MAX_TEAM_NAME) {
    return { ok: false, error: `The team name can have up to ${MAX_TEAM_NAME} characters.`, field: 'name' };
  }
  return { ok: true, value };
}

export function cleanTeamDescription(input: unknown): Cleaned<string> {
  const value = typeof input === 'string' ? input.replace(/\r\n/g, '\n').trim() : '';
  if (value.length > MAX_TEAM_DESCRIPTION) {
    return { ok: false, error: `The description can have up to ${MAX_TEAM_DESCRIPTION} characters.`, field: 'description' };
  }
  return { ok: true, value };
}

/** The role a host can give when adding or changing a member. The host role moves only by "hand over". */
export function cleanMemberRole(input: unknown): 'editor' | 'viewer' | null {
  return input === 'editor' || input === 'viewer' ? input : null;
}

/** A public User ID as people type it: 3 to 20 letters, numbers or "_". A leading "@" is allowed. */
export function cleanUserIdInput(input: unknown): Cleaned<string> {
  const raw = (typeof input === 'string' ? input : '').trim().replace(/^@/, '');
  if (!raw) return { ok: false, error: 'Please type the User ID of the person.', field: 'userId' };
  if (!/^[a-zA-Z0-9_]{3,20}$/.test(raw)) {
    return {
      ok: false,
      error: 'A User ID has 3 to 20 letters, numbers or "_". Check it and try again.',
      field: 'userId'
    };
  }
  return { ok: true, value: raw };
}

/** Only a positive whole number is a valid id in a web address. */
export function cleanId(input: unknown): number | null {
  const n = typeof input === 'number' ? input : typeof input === 'string' && /^\d{1,9}$/.test(input) ? Number(input) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

export const isTeamRole = (v: unknown): v is TeamRole => v === 'host' || v === 'editor' || v === 'viewer';

export const canManageTeam = (role: TeamRole | null | undefined): boolean => role === 'host';
export const canAddProjects = (role: TeamRole | null | undefined): boolean => role === 'host' || role === 'editor';
export const canSeeTeam = (role: TeamRole | null | undefined): boolean => isTeamRole(role);

/** Who may save changes to a project. */
export const canEditProject = (role: ProjectRole | null | undefined): boolean =>
  role === 'owner' || role === 'host' || role === 'editor';
