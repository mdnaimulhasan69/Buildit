/** Editor layout settings, kept in this browser only (nothing is sent to the server). */
export type PanelMode = 'docked' | 'floating' | 'hidden';

export interface PanelPos {
  x: number;
  y: number;
}

export interface EditorPrefs {
  free: boolean;
  left: PanelMode;
  right: PanelMode;
  leftPos: PanelPos | null;
  rightPos: PanelPos | null;
  hintSeen: boolean;
}

const KEY = 'buildit.editor.prefs.v1';

export const DEFAULT_PREFS: EditorPrefs = {
  free: true,
  left: 'docked',
  right: 'docked',
  leftPos: null,
  rightPos: null,
  hintSeen: false
};

const isMode = (v: unknown): v is PanelMode => v === 'docked' || v === 'floating' || v === 'hidden';
const isPos = (v: any): v is PanelPos =>
  !!v && typeof v.x === 'number' && typeof v.y === 'number' && isFinite(v.x) && isFinite(v.y);

export function loadPrefs(): EditorPrefs {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    if (!raw) return { ...DEFAULT_PREFS };
    const p = JSON.parse(raw);
    return {
      free: typeof p.free === 'boolean' ? p.free : DEFAULT_PREFS.free,
      left: isMode(p.left) ? p.left : DEFAULT_PREFS.left,
      right: isMode(p.right) ? p.right : DEFAULT_PREFS.right,
      leftPos: isPos(p.leftPos) ? p.leftPos : null,
      rightPos: isPos(p.rightPos) ? p.rightPos : null,
      hintSeen: Boolean(p.hintSeen)
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export function savePrefs(prefs: EditorPrefs): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(prefs));
  } catch {
    // private window or blocked storage: the editor still works, it just forgets the layout
  }
}
