import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RISKY_KEYMAP_IDS,
  removeRiskyKeymaps,
  isTypingTarget,
  shouldDeleteSelected
} from './editorKeys.ts';

// A stand-in for editor.Keymaps: it remembers which shortcuts are still switched on.
function fakeKeymaps(ids: string[]) {
  const on = new Set(ids);
  return {
    on,
    remove(id: string) {
      if (!on.has(id)) return undefined;
      on.delete(id);
      return { id };
    }
  };
}

const ALL_DEFAULTS = [
  'core:undo',
  'core:redo',
  'core:copy',
  'core:paste',
  'core:component-next',
  'core:component-prev',
  'core:component-enter',
  'core:component-exit',
  'core:component-delete'
];

test('the risky list holds the four letter shortcuts and the delete shortcut', () => {
  assert.deepEqual([...RISKY_KEYMAP_IDS].sort(), [
    'core:component-delete',
    'core:component-enter',
    'core:component-exit',
    'core:component-next',
    'core:component-prev'
  ]);
});

test('removeRiskyKeymaps switches off exactly the risky shortcuts and keeps copy and paste', () => {
  const k = fakeKeymaps(ALL_DEFAULTS);
  assert.equal(removeRiskyKeymaps(k), 5);
  for (const id of RISKY_KEYMAP_IDS) assert.equal(k.on.has(id), false, id);
  // the ones we keep (undo and redo are handled by the editor page itself)
  for (const id of ['core:undo', 'core:redo', 'core:copy', 'core:paste']) assert.equal(k.on.has(id), true, id);
});

test('removeRiskyKeymaps can run again, before the shortcuts exist, and with nothing', () => {
  const k = fakeKeymaps(ALL_DEFAULTS);
  removeRiskyKeymaps(k);
  assert.equal(removeRiskyKeymaps(k), 0); // second time: nothing left to switch off
  assert.equal(removeRiskyKeymaps(fakeKeymaps([])), 0); // not registered yet
  assert.equal(removeRiskyKeymaps(null), 0);
  assert.equal(removeRiskyKeymaps(undefined), 0);
  assert.equal(removeRiskyKeymaps({} as never), 0);
});

test('removeRiskyKeymaps does not stop when one removal throws', () => {
  const seen: string[] = [];
  const k = {
    remove(id: string) {
      seen.push(id);
      if (id === 'core:component-next') throw new Error('boom');
      return { id };
    }
  };
  assert.equal(removeRiskyKeymaps(k), 4);
  assert.equal(seen.length, 5);
});

test('isTypingTarget: boxes and edited text are typing places, a normal element is not', () => {
  assert.equal(isTypingTarget({ tagName: 'INPUT' }), true);
  assert.equal(isTypingTarget({ tagName: 'textarea' }), true);
  assert.equal(isTypingTarget({ tagName: 'SELECT' }), true);
  assert.equal(isTypingTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isTypingTarget({ tagName: 'DIV', isContentEditable: false }), false);
  assert.equal(isTypingTarget({ tagName: 'BODY' }), false);
  assert.equal(isTypingTarget(null), false);
  assert.equal(isTypingTarget(undefined), false);
  assert.equal(isTypingTarget({}), false);
});

test('Backspace never removes an element, wherever the cursor is', () => {
  assert.equal(shouldDeleteSelected({ key: 'Backspace', target: { tagName: 'BODY' } }), false);
  assert.equal(shouldDeleteSelected({ key: 'Backspace', target: { tagName: 'DIV' } }), false);
  assert.equal(shouldDeleteSelected({ key: 'Backspace', target: { tagName: 'P', isContentEditable: true } }), false);
  assert.equal(shouldDeleteSelected({ key: 'Backspace', target: { tagName: 'INPUT' } }), false);
  assert.equal(shouldDeleteSelected({ key: 'Backspace', target: null }), false);
});

test('the Delete key removes the selected element, but not while typing', () => {
  assert.equal(shouldDeleteSelected({ key: 'Delete', target: { tagName: 'BODY' } }), true);
  assert.equal(shouldDeleteSelected({ key: 'Delete', target: { tagName: 'DIV' } }), true);
  assert.equal(shouldDeleteSelected({ key: 'Delete', target: { tagName: 'INPUT' } }), false);
  assert.equal(shouldDeleteSelected({ key: 'Delete', target: { tagName: 'TEXTAREA' } }), false);
  assert.equal(shouldDeleteSelected({ key: 'Delete', target: { tagName: 'SELECT' } }), false);
  assert.equal(shouldDeleteSelected({ key: 'Delete', target: { tagName: 'H1', isContentEditable: true } }), false);
});

test('letters and other keys never remove an element', () => {
  for (const key of ['a', 's', 'w', 'd', 'A', 'Enter', 'Escape', 'ArrowLeft', ' ', 'x']) {
    assert.equal(shouldDeleteSelected({ key, target: { tagName: 'BODY' } }), false, key);
  }
});
