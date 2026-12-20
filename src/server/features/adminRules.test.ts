import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_PAGE,
  MAX_PAGE_SIZE,
  MAX_REASON,
  MAX_SEARCH,
  cleanAccountId,
  cleanPage,
  cleanPageSize,
  cleanReason,
  cleanSearch,
  isAdminRole,
  likePattern,
  readAdminEnv,
  whyCannotChange
} from './adminRules.ts';

test('only the role "administrator" is an administrator', () => {
  assert.equal(isAdminRole('administrator'), true);
  for (const r of ['user', 'admin', 'Administrator', '', undefined, null, 1]) assert.equal(isAdminRole(r), false, String(r));
});

test('page numbers: odd values mean page 1, the top is capped', () => {
  assert.equal(cleanPage('3'), 3);
  assert.equal(cleanPage(' 4 '), 4);
  assert.equal(cleanPage(2), 2);
  for (const v of [undefined, null, '', 'abc', '0', '-1', '1.5', ['2'], {}, NaN, 0]) assert.equal(cleanPage(v), 1, String(v));
  assert.equal(cleanPage('999999999'), MAX_PAGE);
});

test('page size: default 20, at most 50', () => {
  assert.equal(cleanPageSize(undefined), 20);
  assert.equal(cleanPageSize('abc'), 20);
  assert.equal(cleanPageSize('0'), 20);
  assert.equal(cleanPageSize('10'), 10);
  assert.equal(cleanPageSize('500'), MAX_PAGE_SIZE);
});

test('search words: one line, single spaces, 60 characters at most, text only', () => {
  assert.equal(cleanSearch('  naimul   hasan \n'), 'naimul hasan');
  assert.equal(cleanSearch('x'.repeat(200)).length, MAX_SEARCH);
  for (const v of [undefined, null, 5, ['a'], {}]) assert.equal(cleanSearch(v), '');
});

test('search words and reasons: control characters (even a NUL byte) are removed', () => {
  assert.equal(cleanSearch('ali\u0000ce'), 'ali ce');
  assert.equal(cleanSearch('\u0000\u0007'), '');
  assert.equal(cleanSearch('a\tb\r\nc\u007fd'), 'a b c d');
  assert.deepEqual(cleanReason('spam\u0000 pages'), { ok: true, value: 'spam pages' });
});

test('search pattern: % _ and backslash are just characters', () => {
  assert.equal(likePattern('ali'), '%ali%');
  assert.equal(likePattern('100%'), '%100\\%%');
  assert.equal(likePattern('a_b'), '%a\\_b%');
  assert.equal(likePattern('a\\b'), '%a\\\\b%');
});

test('suspend reason: optional, trimmed, limited', () => {
  assert.deepEqual(cleanReason(undefined), { ok: true, value: '' });
  assert.deepEqual(cleanReason(null), { ok: true, value: '' });
  assert.deepEqual(cleanReason('  spam   and\nabuse '), { ok: true, value: 'spam and abuse' });
  assert.deepEqual(cleanReason(42), { ok: true, value: '' });
  assert.equal(cleanReason('x'.repeat(MAX_REASON)).ok, true);
  const long = cleanReason('x'.repeat(MAX_REASON + 1));
  assert.equal(long.ok, false);
  if (!long.ok) assert.equal(long.field, 'reason');
});

test('account ids in a web address: only positive whole numbers', () => {
  assert.equal(cleanAccountId('12'), 12);
  assert.equal(cleanAccountId(7), 7);
  for (const v of ['0', '-3', '1.5', 'abc', '', '1;drop', '99999999999', undefined, null, 0]) assert.equal(cleanAccountId(v), null, String(v));
});

test('who can be suspended or reinstated, and the exact reason when not', () => {
  const user = { role: 'user', status: 'active' };
  const gone = { role: 'user', status: 'suspended' };
  const boss = { role: 'administrator', status: 'active' };
  assert.equal(whyCannotChange(user, true), null);
  assert.equal(whyCannotChange(gone, false), null);
  assert.equal(whyCannotChange(undefined, true)?.status, 404);
  assert.equal(whyCannotChange(null, false)?.status, 404);
  assert.equal(whyCannotChange(boss, true)?.status, 400);
  assert.match(whyCannotChange(boss, true)!.error, /administrator/);
  assert.equal(whyCannotChange(gone, true)?.status, 409);
  assert.equal(whyCannotChange(user, false)?.status, 409);
});

test('settings: nothing set means nothing happens', () => {
  assert.equal(readAdminEnv({}).mode, 'off');
  assert.equal(readAdminEnv({ ADMIN_EMAIL: '  ' }).mode, 'off');
  assert.equal(readAdminEnv({ ADMIN_PASSWORD: 'Secret123' }).mode, 'off');
});

test('settings: only ADMIN_EMAIL promotes an existing account', () => {
  assert.deepEqual(readAdminEnv({ ADMIN_EMAIL: ' Admin@Buildit.test \n' }), { mode: 'promote', email: 'admin@buildit.test' });
  assert.equal(readAdminEnv({ ADMIN_EMAIL: 'not an email' }).mode, 'off');
});

test('settings: both set makes the account, with defaults', () => {
  const r = readAdminEnv({ ADMIN_EMAIL: 'admin@buildit.test', ADMIN_PASSWORD: ' Pass1234word\n' });
  assert.deepEqual(r, { mode: 'account', email: 'admin@buildit.test', password: 'Pass1234word', userId: 'admin', name: 'Administrator' });
});

test('settings: own User ID and name are used, a long name is cut', () => {
  const r = readAdminEnv({
    ADMIN_EMAIL: 'boss@site.test',
    ADMIN_PASSWORD: 'Pass1234word',
    ADMIN_USER_ID: 'site_boss',
    ADMIN_NAME: 'N'.repeat(100)
  });
  assert.equal(r.mode, 'account');
  if (r.mode === 'account') {
    assert.equal(r.userId, 'site_boss');
    assert.equal(r.name.length, 60);
  }
});

test('settings: a weak password or a bad User ID switches it off, and the password is never in the message', () => {
  for (const pw of ['short1', 'onlyletters', '12345678']) {
    const r = readAdminEnv({ ADMIN_EMAIL: 'a@b.test', ADMIN_PASSWORD: pw });
    assert.equal(r.mode, 'off', pw);
    if (r.mode === 'off') assert.ok(!r.reason.includes(pw), 'the password must not be in the message');
  }
  assert.equal(readAdminEnv({ ADMIN_EMAIL: 'a@b.test', ADMIN_PASSWORD: 'Pass1234word', ADMIN_USER_ID: 'a!' }).mode, 'off');
});
