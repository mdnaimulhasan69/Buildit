/**
 * Free move for the editor canvas.
 *
 *  - Drag any element with the mouse. Nothing else on the page moves: the element keeps its place in the
 *    layout and is shifted with left/top (position: relative). Elements that are already positioned
 *    (position: absolute) simply change their left/top.
 *  - A block dropped from the left panel stays exactly where it was dropped (position: absolute).
 *  - Every change is written with one addStyle call, so one Ctrl+Z undoes one move.
 *
 * Every entry point is wrapped in try/catch. If something unexpected happens the editor keeps working
 * the normal way (the move handle in the element toolbar still reorders elements).
 */

type Ed = any;
type Comp = any;

export type PlacePreset = 'tl' | 't' | 'tr' | 'l' | 'c' | 'r' | 'bl' | 'b' | 'br';

const PAGE_MARGIN = 16;
const DRAG_THRESHOLD = 4;
const DROP_FRESH_MS = 1500;

const px = (n: number): string => `${Math.round(n)}px`;
const num = (v: string | null | undefined): number => {
  const f = parseFloat(v || '');
  return isFinite(f) ? f : 0;
};
const clamp = (v: number, lo: number, hi: number): number => Math.min(Math.max(v, lo), Math.max(lo, hi));

/* ------------------------------------------------------------------ small helpers */

/** The GrapesJS component that belongs to a canvas element (looks at the element and its parents). */
function modelFromEl(start: any): Comp | null {
  let n = start;
  let guard = 0;
  while (n && n.nodeType === 1 && guard++ < 300) {
    const m = n.__gjsv?.model || n.__cashData?.model;
    if (m) return m;
    n = n.parentNode;
  }
  return null;
}

const isWrapper = (c: Comp): boolean => {
  try {
    return !c || Boolean(c.is?.('wrapper'));
  } catch {
    return true;
  }
};

const elOf = (c: Comp): HTMLElement | null => {
  try {
    return c?.getEl?.() || c?.view?.el || null;
  } catch {
    return null;
  }
};

const winOf = (el: Element): Window => el.ownerDocument.defaultView as Window;

const ownStyle = (c: Comp): Record<string, string> => {
  try {
    return { ...(c.getStyle() || {}) };
  } catch {
    return {};
  }
};

/** With box-sizing: content-box the CSS width/height leave out the padding and the border. */
function extraSize(cs: CSSStyleDeclaration): { w: number; h: number } {
  if (cs.boxSizing !== 'content-box') return { w: 0, h: 0 };
  return {
    w: num(cs.paddingLeft) + num(cs.paddingRight) + num(cs.borderLeftWidth) + num(cs.borderRightWidth),
    h: num(cs.paddingTop) + num(cs.paddingBottom) + num(cs.borderTopWidth) + num(cs.borderBottomWidth)
  };
}

function refreshTools(ed: Ed): void {
  try {
    ed.refresh?.({ tools: true });
  } catch {
    try {
      ed.refresh?.();
    } catch {
      // the editor is closing
    }
  }
}

/** The style that moves an element by dx/dy from where it is now (as the browser shows it). */
function moveStyle(comp: Comp, el: HTMLElement, dx: number, dy: number): Record<string, string> {
  const cs = winOf(el).getComputedStyle(el);
  const pos = cs.position;
  const patch: Record<string, string> = {
    left: px(num(cs.left) + dx),
    top: px(num(cs.top) + dy)
  };
  if (pos === 'static' || pos === 'sticky') {
    patch.position = 'relative';
  } else if (pos === 'absolute' || pos === 'fixed') {
    // An element pinned with right/bottom would stretch when left/top change: keep its size instead.
    const own = ownStyle(comp);
    const extra = extraSize(cs);
    if (own.right && own.right !== 'auto') {
      patch.right = 'auto';
      if (!own.width) patch.width = px(el.offsetWidth - extra.w);
    }
    if (own.bottom && own.bottom !== 'auto') {
      patch.bottom = 'auto';
      if (!own.height) patch.height = px(el.offsetHeight - extra.h);
    }
  }
  return patch;
}

/** Swallow the click that the browser sends right after a drag, so nothing is selected or opened by accident. */
function swallowNextClick(doc: Document): void {
  const stop = (e: Event) => {
    e.stopPropagation();
    e.preventDefault();
  };
  doc.addEventListener('click', stop, { capture: true, once: true });
  setTimeout(() => doc.removeEventListener('click', stop, true), 150);
}

/* ------------------------------------------------------------------ actions on the selected element */

const selectedMovable = (ed: Ed): { comp: Comp; el: HTMLElement } | null => {
  const comp = ed?.getSelected?.();
  if (isWrapper(comp)) return null;
  const el = elOf(comp);
  return el && el.ownerDocument ? { comp, el } : null;
};

/** Move the selected element by a few pixels (arrow keys and the nudge buttons). */
export function nudgeSelected(ed: Ed, dx: number, dy: number): boolean {
  try {
    const s = selectedMovable(ed);
    if (!s) return false;
    s.comp.addStyle(moveStyle(s.comp, s.el, dx, dy));
    refreshTools(ed);
    return true;
  } catch {
    return false;
  }
}

const SPOTS: Record<PlacePreset, [number, number]> = {
  tl: [0, 0],
  t: [1, 0],
  tr: [2, 0],
  l: [0, 1],
  c: [1, 1],
  r: [2, 1],
  bl: [0, 2],
  b: [1, 2],
  br: [2, 2]
};

/** Send the selected element to a corner, an edge or the middle of the page. */
export function placeSelected(ed: Ed, preset: PlacePreset): boolean {
  try {
    const s = selectedMovable(ed);
    const spot = SPOTS[preset];
    if (!s || !spot) return false;
    const doc = s.el.ownerDocument;
    const win = winOf(s.el);
    const page = doc.body.getBoundingClientRect();
    const r = s.el.getBoundingClientRect();
    // The part of the page that is on screen right now
    const left = Math.max(page.left, 0);
    const right = Math.min(page.right, win.innerWidth);
    const top = Math.max(page.top, 0);
    const bottom = Math.min(page.bottom, win.innerHeight);
    const x = spot[0] === 0 ? left + PAGE_MARGIN : spot[0] === 1 ? left + (right - left - r.width) / 2 : right - r.width - PAGE_MARGIN;
    const y = spot[1] === 0 ? top + PAGE_MARGIN : spot[1] === 1 ? top + (bottom - top - r.height) / 2 : bottom - r.height - PAGE_MARGIN;
    s.comp.addStyle(moveStyle(s.comp, s.el, x - r.left, y - r.top));
    refreshTools(ed);
    return true;
  } catch {
    return false;
  }
}

/** Put the selected element in front of, or behind, everything else that is positioned. */
export function zOrderSelected(ed: Ed, which: 'front' | 'back'): boolean {
  try {
    const s = selectedMovable(ed);
    if (!s) return false;
    const doc = s.el.ownerDocument;
    const win = winOf(s.el);
    let max = 0;
    let min = 0;
    doc.body.querySelectorAll('*').forEach((n) => {
      if (n === s.el) return;
      const z = parseInt(win.getComputedStyle(n).zIndex, 10);
      if (isFinite(z)) {
        max = Math.max(max, z);
        min = Math.min(min, z);
      }
    });
    const patch: Record<string, string> = { 'z-index': String(which === 'front' ? max + 1 : min - 1) };
    if (win.getComputedStyle(s.el).position === 'static') patch.position = 'relative';
    s.comp.addStyle(patch);
    refreshTools(ed);
    return true;
  } catch {
    return false;
  }
}

/** Take the selected element back to its normal place in the layout. */
export function resetPositionSelected(ed: Ed): boolean {
  try {
    const s = selectedMovable(ed);
    if (!s) return false;
    const patch: Record<string, string> = { position: '', left: '', top: '', right: '', bottom: '', 'z-index': '' };
    const orig = s.comp.get?.('freeOrig');
    if (orig) {
      patch.width = orig.width || '';
      patch.margin = orig.margin || '';
      s.comp.set('freeOrig', null, { silent: true });
    }
    s.comp.addStyle(patch);
    refreshTools(ed);
    return true;
  } catch {
    return false;
  }
}

/** A block that was just dropped: pin it where the mouse let go of it. */
function dropAbsolute(comp: Comp, el: HTMLElement, x: number, y: number): boolean {
  const cs = winOf(el).getComputedStyle(el);
  if (cs.position === 'absolute' || cs.position === 'fixed') return false; // its own CSS already places it
  const op = (el.offsetParent as HTMLElement | null) || el.ownerDocument.body;
  const pr = op.getBoundingClientRect();
  const left = clamp(x - pr.left - (op.clientLeft || 0), 0, op.clientWidth - el.offsetWidth);
  const top = Math.max(0, y - pr.top - (op.clientTop || 0));
  const own = ownStyle(comp);
  comp.set?.('freeOrig', { width: own.width || '', margin: own.margin || '' }, { silent: true });
  comp.addStyle({
    position: 'absolute',
    left: px(left),
    top: px(top),
    width: px(el.offsetWidth - extraSize(cs).w),
    margin: '0'
  });
  return true;
}

/* ------------------------------------------------------------------ mouse dragging */

interface Session {
  pointerId: number;
  comp: Comp;
  el: HTMLElement;
  doc: Document;
  sx: number;
  sy: number;
  moved: boolean;
  baseLeft: number;
  baseTop: number;
  dxMin: number;
  dxMax: number;
  dyMin: number;
  plan: Record<string, string>;
  saved: Record<string, string>;
  dx: number;
  dy: number;
  target: HTMLElement;
  captured: Element | null;
  styleTag: HTMLStyleElement | null;
}

/**
 * Turns on dragging inside the canvas. Returns a function that turns it off again.
 *  - isFree: asked at every mouse press, so the "Free move" switch takes effect at once
 *  - onChanged: called after every change that was written to the page
 */
export function attachFreeMove(ed: Ed, isFree: () => boolean, onChanged: () => void): () => void {
  let session: Session | null = null;
  let lastOver: { x: number; y: number; t: number } | null = null;
  let disposed = false;
  let raf = 0;
  const bound = new Map<Document, { root: Element; unbind: () => void }>();

  const finish = (s: Session, commit: boolean) => {
    if (session === s) session = null;
    try {
      s.captured?.releasePointerCapture?.(s.pointerId);
    } catch {
      // not captured any more
    }
    if (!s.moved) return;
    try {
      // remove the live preview, then write the result once
      Object.keys(s.saved).forEach((k) => {
        if (s.saved[k]) s.el.style.setProperty(k, s.saved[k]);
        else s.el.style.removeProperty(k);
      });
      s.styleTag?.remove();
      swallowNextClick(s.doc);
      if (commit && (s.dx || s.dy)) {
        s.comp.addStyle(s.plan);
        refreshTools(ed);
        onChanged();
      } else {
        refreshTools(ed);
      }
    } catch (err) {
      console.warn('Free move could not finish:', err);
    }
  };

  const bindDoc = (doc: Document): (() => void) => {
    const win = doc.defaultView as Window;

    const onDown = (ev: PointerEvent) => {
      try {
        if (!isFree() || session) return;
        if (ev.button !== 0 || ev.ctrlKey || ev.metaKey || ev.shiftKey || ev.altKey) return;
        const target = ev.target as HTMLElement | null;
        if (!target || target.nodeType !== 1) return;
        if (target.closest('[contenteditable="true"],[contenteditable=""]')) return; // the user is typing in it
        // A press inside the selected element drags the selected element; otherwise the element under the mouse.
        const selected = ed.getSelected?.();
        const selEl = selected && !isWrapper(selected) ? elOf(selected) : null;
        const comp = selEl && selEl.contains(target) ? selected : modelFromEl(target);
        if (!comp || isWrapper(comp)) return;
        if (comp.get?.('draggable') === false) return;
        const el = elOf(comp);
        if (!el || el.ownerDocument !== doc) return;
        const cs = win.getComputedStyle(el);
        const rect = el.getBoundingClientRect();
        const page = doc.body.getBoundingClientRect();
        const a = page.left - rect.left;
        const b = page.right - rect.right;
        session = {
          pointerId: ev.pointerId,
          comp,
          el,
          doc,
          sx: ev.clientX,
          sy: ev.clientY,
          moved: false,
          baseLeft: num(cs.left),
          baseTop: num(cs.top),
          dxMin: Math.min(a, b),
          dxMax: Math.max(a, b),
          dyMin: page.top - rect.top,
          plan: {},
          saved: {},
          dx: 0,
          dy: 0,
          target,
          captured: null,
          styleTag: null
        };
      } catch {
        session = null;
      }
    };

    const onMove = (ev: PointerEvent) => {
      const s = session;
      if (!s || s.doc !== doc || ev.pointerId !== s.pointerId) return;
      try {
        const rawX = ev.clientX - s.sx;
        const rawY = ev.clientY - s.sy;
        if (!s.moved) {
          if (Math.hypot(rawX, rawY) < DRAG_THRESHOLD) return;
          s.moved = true;
          // Keep receiving the mouse even when it leaves the canvas. Only now, so a plain click is never touched.
          try {
            s.target.setPointerCapture(ev.pointerId);
            s.captured = s.target;
          } catch {
            // dragging still works while the mouse stays over the canvas
          }
          s.plan = moveStyle(s.comp, s.el, 0, 0);
          Object.keys(s.plan).forEach((k) => {
            s.saved[k] = s.el.style.getPropertyValue(k);
          });
          if (ed.getSelected?.() !== s.comp) ed.select?.(s.comp);
          const tag = doc.createElement('style');
          tag.textContent = '*{cursor:move !important;user-select:none !important;-webkit-user-select:none !important}';
          doc.head?.appendChild(tag);
          s.styleTag = tag;
        }
        s.dx = clamp(rawX, s.dxMin, s.dxMax);
        s.dy = Math.max(rawY, s.dyMin);
        s.plan.left = px(s.baseLeft + s.dx);
        s.plan.top = px(s.baseTop + s.dy);
        Object.keys(s.plan).forEach((k) => s.el.style.setProperty(k, s.plan[k]));
        if (!raf) {
          raf = win.requestAnimationFrame(() => {
            raf = 0;
            refreshTools(ed);
          });
        }
      } catch {
        // keep the editor usable
      }
    };

    const onUp = (ev: PointerEvent) => {
      const s = session;
      if (!s || s.doc !== doc || ev.pointerId !== s.pointerId) return;
      finish(s, ev.type !== 'pointercancel');
    };

    const onKey = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape' && session && session.doc === doc) finish(session, false);
    };

    // Without this, pressing on a picture or a link starts the browser's own drag and cancels ours.
    const onDragStart = (ev: Event) => {
      if (isFree()) ev.preventDefault();
    };
    const onSelectStart = (ev: Event) => {
      if (session?.moved) ev.preventDefault();
    };
    const onDragOver = (ev: DragEvent) => {
      lastOver = { x: ev.clientX, y: ev.clientY, t: Date.now() };
    };

    doc.addEventListener('pointerdown', onDown, true);
    doc.addEventListener('pointermove', onMove, true);
    doc.addEventListener('pointerup', onUp, true);
    doc.addEventListener('pointercancel', onUp, true);
    doc.addEventListener('keydown', onKey, true);
    doc.addEventListener('dragstart', onDragStart, true);
    doc.addEventListener('selectstart', onSelectStart, true);
    doc.addEventListener('dragover', onDragOver, { capture: true, passive: true });

    return () => {
      doc.removeEventListener('pointerdown', onDown, true);
      doc.removeEventListener('pointermove', onMove, true);
      doc.removeEventListener('pointerup', onUp, true);
      doc.removeEventListener('pointercancel', onUp, true);
      doc.removeEventListener('keydown', onKey, true);
      doc.removeEventListener('dragstart', onDragStart, true);
      doc.removeEventListener('selectstart', onSelectStart, true);
      doc.removeEventListener('dragover', onDragOver, true);
    };
  };

  // GrapesJS rewrites the canvas page on some events, which erases listeners. The page's root element is new
  // after a rewrite, so a changed root tells us to listen again.
  const sync = () => {
    if (disposed) return;
    try {
      const doc: Document | undefined = ed.Canvas?.getDocument?.();
      const root = doc?.documentElement;
      if (!doc || !root || !doc.defaultView) return;
      const prev = bound.get(doc);
      if (prev && prev.root === root) return;
      prev?.unbind();
      bound.set(doc, { root, unbind: bindDoc(doc) });
    } catch {
      // the canvas is not ready yet: the next event or timer tick tries again
    }
  };

  // A block that was dropped from the left panel stays where it was dropped
  const onBlockStop = (comp: Comp) => {
    try {
      if (!isFree() || !comp || isWrapper(comp)) return;
      const over = lastOver;
      lastOver = null;
      if (!over || Date.now() - over.t > DROP_FRESH_MS) return;
      const place = (tries: number) => {
        const el = elOf(comp);
        if (!el) {
          if (tries > 0) setTimeout(() => place(tries - 1), 60);
          return;
        }
        if (dropAbsolute(comp, el, over.x, over.y)) {
          refreshTools(ed);
          onChanged();
        }
      };
      setTimeout(() => place(3), 0);
    } catch {
      // the block stays where the editor put it
    }
  };

  const syncEvents = 'canvas:frame:load canvas:frame:load:body canvas:load load';
  ed.on?.(syncEvents, sync);
  ed.on?.('block:drag:stop', onBlockStop);
  sync();
  const timer = setInterval(sync, 1500);

  return () => {
    disposed = true;
    clearInterval(timer);
    try {
      ed.off?.(syncEvents, sync);
      ed.off?.('block:drag:stop', onBlockStop);
    } catch {
      // the editor is already gone
    }
    bound.forEach((b) => {
      try {
        b.unbind();
      } catch {
        // ignore
      }
    });
    bound.clear();
    if (session) finish(session, false);
  };
}
