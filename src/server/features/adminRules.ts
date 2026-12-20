/**
 * The rules of the Administrator panel, kept free of any database code so they are easy to test.
 *
 *  - An administrator is an account with the role "administrator". The account is made from two settings
 *    that only the owner of the site can set (in Render): ADMIN_EMAIL and ADMIN_PASSWORD.
 *  - An administrator can see the numbers of the site, find people, suspend and reinstate accounts,
 *    and read the audit log. Every change is written to the audit log.
 *  - An administrator cannot suspend an administrator, and cannot suspend themselves.
 */
import { validateEmail, validatePassword, validateUserId } from '../../lib/validation.ts';

export const ADMIN_ROLE = 'administrator';
export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 50;
export const MAX_PAGE = 100000;
export const MAX_SEARCH = 60;
export const MAX_REASON = 200;
export const MAX_ADMIN_NAME = 60;
export const DEFAULT_ADMIN_USER_ID = 'admin';
export const DEFAULT_ADMIN_NAME = 'Administrator';

export type Cleaned<T> = { ok: true; value: T } | { ok: false; error: string; field?: string };

export const isAdminRole = (role: unknown): boolean => role === ADMIN_ROLE;

const asWhole = (input: unknown): number =>
  typeof input === 'number' ? input : typeof input === 'string' && /^\d{1,9}$/.test(input.trim()) ? Number(input.trim()) : NaN;

/** A page number from the web address. Anything odd means page 1. */
export function cleanPage(input: unknown): number {
  const n = asWhole(input);
  return Number.isInteger(n) && n >= 1 ? Math.min(n, MAX_PAGE) : 1;
}

/** How many rows a page shows. Anything odd means the usual 20, and 50 is the most. */
export function cleanPageSize(input: unknown): number {
  const n = asWhole(input);
  return Number.isInteger(n) && n >= 1 ? Math.min(n, MAX_PAGE_SIZE) : DEFAULT_PAGE_SIZE;
}

/**
 * One line of plain text: control characters (a NUL byte cannot be stored in the database at all)
 * and line breaks become a space, and runs of spaces become one.
 */
const oneLine = (input: unknown): string =>
  typeof input === 'string' ? input.replace(/[\u0000-\u001F\u007F]+/g, ' ').replace(/\s+/g, ' ').trim() : '';

/** The words typed in the search box: one line, single spaces, at most 60 characters. */
export function cleanSearch(input: unknown): string {
  return oneLine(input).slice(0, MAX_SEARCH);
}

/** Turns search words into a pattern for ILIKE ... ESCAPE '\'. A typed % or _ is just a character. */
export function likePattern(words: string): string {
  return '%' + words.replace(/[\\%_]/g, '\\$&') + '%';
}

/** The optional reason an administrator gives when suspending an account. */
export function cleanReason(input: unknown): Cleaned<string> {
  const value = oneLine(input);
  if (value.length > MAX_REASON) {
    return { ok: false, error: `The reason can have up to ${MAX_REASON} characters.`, field: 'reason' };
  }
  return { ok: true, value };
}

/** Only a positive whole number is a valid id in a web address. */
export function cleanAccountId(input: unknown): number | null {
  const n = typeof input === 'number' ? input : typeof input === 'string' && /^\d{1,9}$/.test(input) ? Number(input) : NaN;
  return Number.isInteger(n) && n > 0 ? n : null;
}

/** Why an account cannot be suspended / reinstated, or null when it can. Used to explain a refused change. */
export function whyCannotChange(
  target: { role: string; status: string } | null | undefined,
  suspend: boolean
): { status: number; error: string } | null {
  if (!target) return { status: 404, error: 'That account does not exist.' };
  if (suspend && isAdminRole(target.role)) return { status: 400, error: 'An administrator account cannot be suspended.' };
  if (suspend && target.status === 'suspended') return { status: 409, error: 'This account is already suspended.' };
  if (!suspend && target.status !== 'suspended') return { status: 409, error: 'This account is not suspended.' };
  return null;
}

export type AdminEnv =
  /** Nothing to do. `reason` is written to the log so the owner can see why. */
  | { mode: 'off'; reason: string }
  /** Only ADMIN_EMAIL is set: an account that already has this email becomes an administrator. */
  | { mode: 'promote'; email: string }
  /** ADMIN_EMAIL and ADMIN_PASSWORD are set: that administrator account is made (or kept in step) at every start. */
  | { mode: 'account'; email: string; password: string; userId: string; name: string };

/**
 * Reads the administrator settings. Values are trimmed, because a pasted setting often carries an
 * invisible space or a new line at the end. The password is never put into a message.
 */
export function readAdminEnv(env: Record<string, string | undefined>): AdminEnv {
  const email = (env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = (env.ADMIN_PASSWORD || '').trim();
  if (!email) return { mode: 'off', reason: 'ADMIN_EMAIL is not set' };
  if (!validateEmail(email).valid) return { mode: 'off', reason: 'ADMIN_EMAIL is not a valid email address' };
  if (!password) return { mode: 'promote', email };
  if (!validatePassword(password).valid) {
    return { mode: 'off', reason: 'ADMIN_PASSWORD needs at least 8 characters with a letter and a number' };
  }
  const userId = (env.ADMIN_USER_ID || '').trim() || DEFAULT_ADMIN_USER_ID;
  if (!validateUserId(userId).valid) {
    return { mode: 'off', reason: 'ADMIN_USER_ID needs 3 to 20 letters, numbers or "_"' };
  }
  const name = ((env.ADMIN_NAME || '').replace(/\s+/g, ' ').trim() || DEFAULT_ADMIN_NAME).slice(0, MAX_ADMIN_NAME);
  return { mode: 'account', email, password, userId, name };
}

/** The words shown for an action in the audit log (the page has its own copy of these). */
export const AUDIT_ACTIONS = {
  provisioned: 'admin.provisioned',
  suspended: 'user.suspended',
  unsuspended: 'user.unsuspended'
} as const;
