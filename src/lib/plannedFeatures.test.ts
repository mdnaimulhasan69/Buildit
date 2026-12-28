import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLANNED_FEATURES,
  WORKING_TODAY,
  STILL_TO_FINISH,
  EDITOR_MENU_IDS,
  GROUP_ORDER,
  GROUP_LABEL,
  STATUS_LABEL,
  ROADMAP_AS_OF,
  findPlannedFeature,
  featuresInGroup
} from './plannedFeatures.ts';

// The ten bullet points of "Big features not built yet" in the progress list, as buttons.
const EXPECTED_IDS = [
  'publish',
  'export-code',
  'forms',
  'confirmation-email',
  'live-editing',
  'chat',
  'notifications',
  'ai-helper',
  'reviews',
  'paid-templates',
  'pdf-tools',
  'delete-account'
];

test('every planned feature of the progress list has a demo entry', () => {
  assert.deepEqual(PLANNED_FEATURES.map((f) => f.id).sort(), [...EXPECTED_IDS].sort());
});

test('feature ids are unique and made only of lowercase letters and dashes', () => {
  const ids = PLANNED_FEATURES.map((f) => f.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const id of ids) assert.match(id, /^[a-z]+(-[a-z]+)*$/);
});

test('every feature has the words the preview needs', () => {
  for (const f of PLANNED_FEATURES) {
    assert.ok(f.name.trim().length >= 3, `${f.id}: name`);
    assert.ok(f.short.trim().length >= 3 && f.short.length <= 22, `${f.id}: short name fits a small button`);
    assert.match(f.part, /^[0-9][A-Z0-9-]*$/, `${f.id}: part looks like 4A`);
    assert.ok(f.summary.trim().endsWith('.'), `${f.id}: summary is a sentence`);
    assert.ok(f.willDo.length >= 3, `${f.id}: at least three points`);
    for (const line of f.willDo) assert.ok(line.trim().length > 10, `${f.id}: point is not empty`);
    assert.ok(STATUS_LABEL[f.status], `${f.id}: status has a label`);
    assert.ok(GROUP_LABEL[f.group], `${f.id}: group has a label`);
  }
});

test('only partly built features say what works today, and they say it', () => {
  for (const f of PLANNED_FEATURES) {
    if (f.status === 'partly') assert.ok(f.today && f.today.length > 20, `${f.id}: needs a "works today" line`);
    else assert.equal(f.today, undefined, `${f.id}: a feature that is not built has nothing that works today`);
  }
});

test('no preview text promises something that is not in the project plan', () => {
  // The words "instantly", "guaranteed" and "real payment" would be promises we cannot keep.
  const all = JSON.stringify(PLANNED_FEATURES).toLowerCase();
  assert.ok(!all.includes('instantly'));
  assert.ok(!all.includes('guaranteed'));
  const paid = findPlannedFeature('paid-templates')!;
  assert.match(paid.summary, /no real payment/i);
});

test('the editor menu only lists features that exist, and never repeats Publish', () => {
  for (const id of EDITOR_MENU_IDS) assert.ok(findPlannedFeature(id), `${id} exists`);
  assert.ok(!(EDITOR_MENU_IDS as readonly string[]).includes('publish'));
  assert.equal(new Set(EDITOR_MENU_IDS).size, EDITOR_MENU_IDS.length);
});

test('findPlannedFeature finds a feature and says nothing for an unknown id', () => {
  assert.equal(findPlannedFeature('chat')?.name, 'Project chat and direct messages');
  assert.equal(findPlannedFeature('nope'), undefined);
  assert.equal(findPlannedFeature(''), undefined);
  assert.equal(findPlannedFeature(null), undefined);
  assert.equal(findPlannedFeature(undefined), undefined);
});

test('the groups cover every feature exactly once, in a fixed order', () => {
  const seen: string[] = [];
  for (const g of GROUP_ORDER) {
    const inGroup = featuresInGroup(g);
    assert.ok(inGroup.length > 0, `${g} is not empty`);
    seen.push(...inGroup.map((f) => f.id));
  }
  assert.equal(seen.length, PLANNED_FEATURES.length);
  assert.equal(new Set(seen).size, seen.length);
});

test('the working-today and still-to-finish lists are filled in and the date is a real date', () => {
  assert.ok(WORKING_TODAY.length >= 8);
  for (const line of WORKING_TODAY) assert.ok(line.trim().length > 10);
  assert.equal(STILL_TO_FINISH.length, 2);
  for (const item of STILL_TO_FINISH) {
    assert.ok(item.name && item.note.includes('Not '), `${item.name}: says it is not done`);
  }
  assert.ok(!Number.isNaN(Date.parse(ROADMAP_AS_OF)), 'ROADMAP_AS_OF can be read as a date');
});
