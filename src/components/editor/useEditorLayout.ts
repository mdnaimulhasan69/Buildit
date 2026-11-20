import { useCallback, useEffect, useRef, useState } from 'react';
import { loadPrefs, savePrefs, DEFAULT_PREFS } from '../../lib/editorPrefs.ts';
import type { EditorPrefs, PanelMode } from '../../lib/editorPrefs.ts';

/**
 * The editor's layout settings: where the two side panels are (docked, floating or hidden),
 * and whether "Free move" is on. The choice is remembered in this browser only.
 */
export function useEditorLayout() {
  const [prefs, setPrefs] = useState<EditorPrefs>(() => loadPrefs());
  const previousModes = useRef<{ left: PanelMode; right: PanelMode } | null>(null);

  // "Full canvas" simply means that both side panels are hidden.
  const fullCanvas = prefs.left === 'hidden' && prefs.right === 'hidden';

  const updatePrefs = useCallback((patch: Partial<EditorPrefs>) => {
    setPrefs((p) => ({ ...p, ...patch }));
  }, []);

  const toggleFullCanvas = useCallback(() => {
    if (fullCanvas) {
      // Bring the panels back the way they were (docked if we do not know)
      const back = previousModes.current;
      updatePrefs({
        left: back && back.left !== 'hidden' ? back.left : 'docked',
        right: back && back.right !== 'hidden' ? back.right : 'docked'
      });
    } else {
      previousModes.current = { left: prefs.left, right: prefs.right };
      updatePrefs({ left: 'hidden', right: 'hidden' });
    }
  }, [fullCanvas, prefs.left, prefs.right, updatePrefs]);

  const resetLayout = useCallback(() => {
    setPrefs((p) => ({ ...DEFAULT_PREFS, free: p.free, hintSeen: true }));
  }, []);

  const toggleFree = useCallback(() => {
    setPrefs((p) => ({ ...p, free: !p.free }));
  }, []);

  // Save a moment after the last change (dragging a panel changes it many times a second)
  useEffect(() => {
    const t = setTimeout(() => savePrefs(prefs), 250);
    return () => clearTimeout(t);
  }, [prefs]);

  return { prefs, updatePrefs, fullCanvas, toggleFullCanvas, resetLayout, toggleFree };
}
