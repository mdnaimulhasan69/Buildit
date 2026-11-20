import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { X, Pin, PinOff, ChevronUp, ChevronDown, Move } from 'lucide-react';
import type { PanelMode, PanelPos } from '../../lib/editorPrefs.ts';

interface PanelShellProps {
  title: string;
  mode: PanelMode;
  pos: PanelPos;
  width?: number;
  /** The relative box the panel may float in (the editor area under the top bar). */
  workspaceRef: React.RefObject<HTMLDivElement | null>;
  onModeChange: (mode: PanelMode) => void;
  onPosChange: (pos: PanelPos) => void;
  children: React.ReactNode;
}

const clamp = (v: number, min: number, max: number) => Math.min(Math.max(v, min), Math.max(min, max));

/**
 * A frame around one editor panel. Docked: it sits at the side like before.
 * Floating: it lies over the canvas and can be dragged anywhere (left, right, top, bottom, corners).
 */
export const PanelShell: React.FC<PanelShellProps> = ({
  title,
  mode,
  pos,
  width = 288,
  workspaceRef,
  onModeChange,
  onPosChange,
  children
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [, setTick] = useState(0);
  const dragRef = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  // The editor area is not measured yet during the very first render (after a reload, for example).
  // Render once more right after it is on the page, so a remembered position is not squeezed by a guess.
  useLayoutEffect(() => {
    setTick((t) => t + 1);
  }, []);

  // A floating panel has to stay inside the editor when the window is resized.
  useEffect(() => {
    const onResize = () => setTick((t) => t + 1);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  if (mode === 'hidden') return null;
  const floating = mode === 'floating';

  const measured = () => {
    const el = workspaceRef.current;
    return el && el.clientWidth > 0 ? { w: el.clientWidth, h: el.clientHeight } : null;
  };
  const area = () => measured() || { w: 1000, h: 600 };
  const floatHeight = () => Math.max(260, Math.min(640, area().h - 24));

  const onDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!floating) return;
    if (e.button !== 0) return;
    if ((e.target as HTMLElement).closest('button')) return;
    dragRef.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // not supported: dragging still works while the pointer stays on the bar
    }
  };

  const onMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const a = area();
    onPosChange({
      x: clamp(d.x + e.clientX - d.px, 0, a.w - width),
      y: clamp(d.y + e.clientY - d.py, 0, a.h - 44)
    });
  };

  const onUp = (e: React.PointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // ignore
    }
  };

  const jump = (corner: 'tl' | 'tr' | 'bl' | 'br') => {
    const a = area();
    const h = collapsed ? 32 : floatHeight();
    onPosChange({
      x: corner === 'tl' || corner === 'bl' ? 12 : Math.max(0, a.w - width - 12),
      y: corner === 'tl' || corner === 'tr' ? 12 : Math.max(0, a.h - h - 12)
    });
  };

  const cornerBtn = 'w-5 h-5 text-[11px] leading-none rounded hover:bg-white/20 flex items-center justify-center';
  const iconBtn = 'w-6 h-6 rounded hover:bg-white/20 flex items-center justify-center';

  const bar = (
    <div
      data-panel-bar
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerCancel={onUp}
      style={{ touchAction: 'none' }}
      className={`flex items-center gap-1 px-2 h-8 shrink-0 bg-slate-800 text-white select-none ${
        floating ? 'cursor-move' : ''
      }`}
    >
      <Move className="w-3.5 h-3.5 opacity-70 shrink-0" />
      <span className="text-[11px] font-semibold tracking-wide flex-1 truncate">{title}</span>
      {floating && (
        <>
          <button type="button" className={cornerBtn} title="Move to top-left corner" onClick={() => jump('tl')}>
            ↖
          </button>
          <button type="button" className={cornerBtn} title="Move to top-right corner" onClick={() => jump('tr')}>
            ↗
          </button>
          <button type="button" className={cornerBtn} title="Move to bottom-left corner" onClick={() => jump('bl')}>
            ↙
          </button>
          <button type="button" className={cornerBtn} title="Move to bottom-right corner" onClick={() => jump('br')}>
            ↘
          </button>
          <button
            type="button"
            className={iconBtn}
            title={collapsed ? 'Open the panel' : 'Fold the panel'}
            onClick={() => setCollapsed((c) => !c)}
          >
            {collapsed ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          </button>
        </>
      )}
      <button
        type="button"
        className={iconBtn}
        title={floating ? 'Dock it back to the side' : 'Float it: drag it anywhere'}
        onClick={() => onModeChange(floating ? 'docked' : 'floating')}
      >
        {floating ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
      </button>
      <button type="button" className={iconBtn} title="Hide this panel" onClick={() => onModeChange('hidden')}>
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );

  if (floating) {
    const a = measured(); // null until the editor area is on the page: then the remembered place is used as it is
    return (
      <div
        data-panel-mode="floating"
        data-panel-title={title}
        className="absolute z-30 flex flex-col bg-white border border-slate-300 rounded-xl shadow-2xl overflow-hidden"
        style={{
          left: a ? clamp(pos.x, 0, a.w - width) : pos.x,
          top: a ? clamp(pos.y, 0, a.h - 44) : pos.y,
          width,
          height: collapsed ? 32 : floatHeight()
        }}
      >
        {bar}
        {!collapsed && <div className="flex-1 min-h-0 overflow-hidden">{children}</div>}
      </div>
    );
  }

  return (
    <div
      data-panel-mode="docked"
      data-panel-title={title}
      className="shrink-0 flex flex-col h-full bg-white"
      style={{ width }}
    >
      {bar}
      <div className="flex-1 min-h-0 overflow-hidden">{children}</div>
    </div>
  );
};
