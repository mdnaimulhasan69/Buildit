import React, { useRef } from 'react';
import { PanelShell } from './PanelShell.tsx';
import type { EditorPrefs, PanelMode, PanelPos } from '../../lib/editorPrefs.ts';

const PANEL_WIDTH = 288;

interface EditorLayoutProps {
  prefs: EditorPrefs;
  onPrefsChange: (patch: Partial<EditorPrefs>) => void;
  workspaceRef: React.RefObject<HTMLDivElement | null>;
  fullCanvas: boolean;
  leftPanel: React.ReactNode;
  rightPanel: React.ReactNode;
  /** The element that GrapesJS draws into. It is only passed through here, so it is never rebuilt. */
  canvas: React.ReactNode;
}

type Side = 'left' | 'right';

/**
 * The editor's work area: two side panels and the canvas.
 * Each panel can be docked at its side, floated anywhere over the canvas, or hidden.
 */
export const EditorLayout: React.FC<EditorLayoutProps> = ({
  prefs,
  onPrefsChange,
  workspaceRef,
  fullCanvas,
  leftPanel,
  rightPanel,
  canvas
}) => {
  // Remembers how a panel was shown before it was hidden, so the small button brings it back the same way
  const lastShown = useRef<{ left: PanelMode; right: PanelMode }>({ left: 'docked', right: 'docked' });
  if (prefs.left !== 'hidden') lastShown.current.left = prefs.left;
  if (prefs.right !== 'hidden') lastShown.current.right = prefs.right;

  const defaultPos = (side: Side): PanelPos => {
    const w = workspaceRef.current?.clientWidth || 1000;
    return side === 'left' ? { x: 12, y: 12 } : { x: Math.max(12, w - PANEL_WIDTH - 12), y: 12 };
  };
  const posFor = (side: Side): PanelPos => (side === 'left' ? prefs.leftPos : prefs.rightPos) ?? defaultPos(side);

  const setMode = (side: Side, mode: PanelMode) => {
    const patch: Partial<EditorPrefs> = side === 'left' ? { left: mode } : { right: mode };
    if (mode === 'floating') {
      if (side === 'left' && !prefs.leftPos) patch.leftPos = defaultPos('left');
      if (side === 'right' && !prefs.rightPos) patch.rightPos = defaultPos('right');
    }
    onPrefsChange(patch);
  };
  const setPos = (side: Side, pos: PanelPos) => onPrefsChange(side === 'left' ? { leftPos: pos } : { rightPos: pos });

  const chip =
    'absolute top-3 z-20 px-3 py-1.5 text-xs font-semibold text-white bg-slate-800/90 hover:bg-slate-900 rounded-full shadow-lg';

  return (
    <div className="flex-1 flex overflow-hidden" data-editor-layout>
      {/* Left panel, docked */}
      <PanelShell
        key="left-docked"
        title="Add to canvas"
        mode={prefs.left === 'docked' ? 'docked' : 'hidden'}
        pos={posFor('left')}
        width={PANEL_WIDTH}
        workspaceRef={workspaceRef}
        onModeChange={(m) => setMode('left', m)}
        onPosChange={(p) => setPos('left', p)}
      >
        {leftPanel}
      </PanelShell>

      {/* Center: the canvas, and the floating panels above it */}
      <main
        ref={workspaceRef}
        className={`flex-1 min-w-0 bg-slate-100 flex flex-col overflow-hidden relative ${fullCanvas ? 'p-1' : 'p-4'}`}
      >
        <div className="relative flex-1 min-w-0 min-h-0 bg-white shadow-md rounded-lg overflow-hidden">{canvas}</div>

        <PanelShell
          key="left-float"
          title="Add to canvas"
          mode={prefs.left === 'floating' ? 'floating' : 'hidden'}
          pos={posFor('left')}
          width={PANEL_WIDTH}
          workspaceRef={workspaceRef}
          onModeChange={(m) => setMode('left', m)}
          onPosChange={(p) => setPos('left', p)}
        >
          {leftPanel}
        </PanelShell>

        <PanelShell
          key="right-float"
          title="Style settings"
          mode={prefs.right === 'floating' ? 'floating' : 'hidden'}
          pos={posFor('right')}
          width={PANEL_WIDTH}
          workspaceRef={workspaceRef}
          onModeChange={(m) => setMode('right', m)}
          onPosChange={(p) => setPos('right', p)}
        >
          {rightPanel}
        </PanelShell>

        {/* Small buttons that bring a hidden panel back */}
        {prefs.left === 'hidden' && (
          <button
            type="button"
            data-show-panel="left"
            onClick={() => setMode('left', lastShown.current.left)}
            className={`${chip} left-3`}
            title="Show the panel with elements to add"
          >
            + Add elements
          </button>
        )}
        {prefs.right === 'hidden' && (
          <button
            type="button"
            data-show-panel="right"
            onClick={() => setMode('right', lastShown.current.right)}
            className={`${chip} right-3`}
            title="Show the style settings panel"
          >
            Style settings
          </button>
        )}

        {/* One-time tip */}
        {!prefs.hintSeen && (
          <div
            data-editor-hint
            className="absolute bottom-3 left-1/2 -translate-x-1/2 z-20 flex items-center gap-3 px-4 py-2 text-xs text-white bg-slate-800/95 rounded-full shadow-lg max-w-[90%]"
          >
            <span>
              Tip: press the pin on a panel's dark bar to float it, then drag it anywhere. "Full canvas" hides both panels.
            </span>
            <button
              type="button"
              onClick={() => onPrefsChange({ hintSeen: true })}
              className="font-semibold text-blue-300 hover:text-blue-200 shrink-0"
            >
              Got it
            </button>
          </div>
        )}
      </main>

      {/* Right panel, docked */}
      <PanelShell
        key="right-docked"
        title="Style settings"
        mode={prefs.right === 'docked' ? 'docked' : 'hidden'}
        pos={posFor('right')}
        width={PANEL_WIDTH}
        workspaceRef={workspaceRef}
        onModeChange={(m) => setMode('right', m)}
        onPosChange={(p) => setPos('right', p)}
      >
        {rightPanel}
      </PanelShell>
    </div>
  );
};
