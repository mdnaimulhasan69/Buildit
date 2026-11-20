import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  canAddProjects,
  canEditProject,
  canManageTeam,
  cleanId,
  cleanMemberRole,
  cleanTeamDescription,
  cleanTeamName,
  cleanUserIdInput,
  MAX_TEAM_DESCRIPTION,
  MAX_TEAM_NAME
} from './teamRules.ts';

test('team name: trimmed, spaces collapsed, limits kept', () => {
  assert.deepEqual(cleanTeamName('  Team   Alpha '), { ok: true, value: 'Team Alpha' });
  assert.equal(cleanTeamName('   ').ok, false);
  assert.equal(cleanTeamName(undefined).ok, false);
  assert.equal(cleanTeamName(42).ok, false);
  assert.equal(cleanTeamName('x'.repeat(MAX_TEAM_NAME)).ok, true);
  assert.equal(cleanTeamName('x'.repeat(MAX_TEAM_NAME + 1)).ok, false);
});

test('team description is optional but limited', () => {
  assert.deepEqual(cleanTeamDescription(undefined), { ok: true, value: '' });
  assert.equal(cleanTeamDescription('a'.repeat(MAX_TEAM_DESCRIPTION)).ok, true);
  assert.equal(cleanTeamDescription('a'.repeat(MAX_TEAM_DESCRIPTION + 1)).ok, false);
});

test('User ID: 3 to 20 letters, numbers or underscore, "@" allowed in front', () => {
  assert.deepEqual(cleanUserIdInput(' @naimul_01 '), { ok: true, value: 'naimul_01' });
  for (const bad of ['', 'ab', 'a'.repeat(21), 'has space', 'bad-dash', 'a!b', '<script>', null, 5]) {
    assert.equal(cleanUserIdInput(bad).ok, false, String(bad));
  }
});

test('only editor and viewer can be given to a member', () => {
  assert.equal(cleanMemberRole('editor'), 'editor');
  assert.equal(cleanMemberRole('viewer'), 'viewer');
  assert.equal(cleanMemberRole('host'), null);
  assert.equal(cleanMemberRole('admin'), null);
  assert.equal(cleanMemberRole(undefined), null);
});

test('ids from a web address', () => {
  assert.equal(cleanId('12'), 12);
  assert.equal(cleanId(7), 7);
  for (const bad of ['0', '-1', '1.5', 'abc', '', '1;drop', '99999999999', null, undefined, 0, -3, 2.5]) {
    assert.equal(cleanId(bad as any), null, String(bad));
  }
});

test('who can do what', () => {
  assert.equal(canManageTeam('host'), true);
  assert.equal(canManageTeam('editor'), false);
  assert.equal(canManageTeam(null), false);
  assert.equal(canAddProjects('host'), true);
  assert.equal(canAddProjects('editor'), true);
  assert.equal(canAddProjects('viewer'), false);
  assert.equal(canEditProject('owner'), true);
  assert.equal(canEditProject('host'), true);
  assert.equal(canEditProject('editor'), true);
  assert.equal(canEditProject('viewer'), false);
  assert.equal(canEditProject(null), false);
});
