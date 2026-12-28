// Keyboard rules of the editor, written as small plain functions so they can be tested without a browser.
//
// Why this file exists: GrapesJS (the editor engine) ships with one-key shortcuts that are risky for people who
// are typing. Backspace removes the selected element, and the letters W, A, S and D move the selection to
// another element (A selects the parent, the whole "bar"). When a text is only selected (one click) and not in
// typing mode (double-click), typing a letter and then pressing Backspace removed a whole bar.
// Now: the letter shortcuts are switched off, Backspace never removes an element, and only the Delete key
// (or the Delete button) removes the selected element, and never while the person is typing.

/** GrapesJS shortcuts that are switched off in BuildIt. */
export const RISKY_KEYMAP_IDS = [
  'core:component-next', // S: select the next element
  'core:component-prev', // W: select the previous element
  'core:component-enter', // D: select the first element inside
  'core:component-exit', // A: select the parent element (the whole bar)
  'core:component-delete' // Backspace and Delete: remove the selected element (we handle Delete ourselves)
] as const;

interface KeymapsLike {
  remove: (id: string) => unknown;
}

/**
 * Switches off the risky shortcuts. Safe to call more than once and before the shortcuts exist.
 * Returns how many shortcuts were switched off by this call.
 */
export function removeRiskyKeymaps(keymaps: KeymapsLike | null | undefined): number {
  if (!keymaps || typeof keymaps.remove !== 'function') return 0;
  let removed = 0;
  for (const id of RISKY_KEYMAP_IDS) {
    try {
      if (keymaps.remove(id)) removed += 1;
    } catch {
      // not registered (yet): nothing to switch off
    }
  }
  return removed;
}

interface KeyTargetLike {
  tagName?: string;
  isContentEditable?: boolean;
}

/** True when the key press goes into a place where the person is typing (a box, or a text being edited). */
export function isTypingTarget(target: KeyTargetLike | null | undefined): boolean {
  if (!target) return false;
  const tag = String(target.tagName || '').toUpperCase();
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable === true;
}

interface KeyEventLike {
  key: string;
  target?: KeyTargetLike | null;
}

/**
 * True when this key press should remove the selected element.
 * Only the Delete key does. Backspace never does, and nothing is removed while the person is typing.
 */
export function shouldDeleteSelected(e: KeyEventLike): boolean {
  if (e.key !== 'Delete') return false;
  return !isTypingTarget(e.target);
}
