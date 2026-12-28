import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, ArrowRight, Rocket } from 'lucide-react';
import { EDITOR_MENU_IDS, findPlannedFeature } from '../../lib/plannedFeatures.ts';
import { ComingSoonDialog } from './ComingSoonDialog.tsx';
import { FeatureIcon } from './featureUi.tsx';

/** The Publish button of the editor. Publish is not built yet, so it opens the "Coming soon" window. */
export const EditorPublishButton: React.FC = () => {
  const [open, setOpen] = useState(false);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    buttonRef.current?.focus();
  }, []);

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        data-soon-publish
        aria-haspopup="dialog"
        aria-label="Publish (coming soon)"
        title="Publish (coming soon)"
        onClick={() => setOpen(true)}
        className="flex items-center gap-1.5 rounded-lg border border-dashed border-indigo-300 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition-colors hover:bg-indigo-100"
      >
        <Rocket className="h-3.5 w-3.5" />
        <span className="max-2xl:sr-only">Publish</span>
      </button>
      <ComingSoonDialog featureId={open ? 'publish' : null} onClose={close} />
    </>
  );
};

/**
 * The "More" menu of the editor: Download code, Forms, Live editing, Chat and the AI assistant.
 * None of them are built yet. Each one opens the "Coming soon" window.
 * The list is drawn on the page itself (not inside the toolbar) so the editor's side panels never cover it.
 */
export const EditorMoreMenu: React.FC = () => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; right: number } | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const openMenu = () => {
    const rect = toggleRef.current?.getBoundingClientRect();
    if (!rect) return;
    setPos({ top: rect.bottom + 6, right: Math.max(8, window.innerWidth - rect.right) });
    setMenuOpen(true);
  };

  const closeMenu = useCallback((giveFocusBack: boolean) => {
    setMenuOpen(false);
    if (giveFocusBack) toggleRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    menuRef.current?.querySelector<HTMLElement>('[role="menuitem"]')?.focus();

    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current?.contains(target) || toggleRef.current?.contains(target)) return;
      setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeMenu(true);
      }
    };
    // Clicking inside the editor canvas (a frame) moves the focus away from this window.
    const onAway = () => setMenuOpen(false);

    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey, true);
    window.addEventListener('resize', onAway);
    window.addEventListener('blur', onAway);
    document.addEventListener('scroll', onAway, true);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey, true);
      window.removeEventListener('resize', onAway);
      window.removeEventListener('blur', onAway);
      document.removeEventListener('scroll', onAway, true);
    };
  }, [menuOpen, closeMenu]);

  const choose = (id: string) => {
    setMenuOpen(false);
    setActive(id);
  };

  const closeDialog = useCallback(() => {
    setActive(null);
    toggleRef.current?.focus();
  }, []);

  const onMenuKey = (e: React.KeyboardEvent) => {
    const items = Array.from(menuRef.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') || []);
    if (items.length === 0) return;
    const index = items.indexOf(document.activeElement as HTMLElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      items[(index + 1) % items.length].focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      items[(index - 1 + items.length) % items.length].focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      items[0].focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      items[items.length - 1].focus();
    } else if (e.key === 'Tab') {
      setMenuOpen(false);
    }
  };

  return (
    <>
      <button
        ref={toggleRef}
        type="button"
        data-soon-menu
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        title="More tools. They are coming soon."
        onClick={() => (menuOpen ? closeMenu(false) : openMenu())}
        className="flex items-center gap-1 rounded-lg border border-gray-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-gray-700 shadow-2xs transition-colors hover:bg-gray-50"
      >
        <span>More</span>
        <ChevronDown className="h-3.5 w-3.5 text-gray-500" />
      </button>

      {menuOpen &&
        pos &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            aria-label="More tools, coming soon"
            data-soon-menu-list
            style={{ position: 'fixed', top: pos.top, right: pos.right }}
            onKeyDown={onMenuKey}
            className="z-[90] w-72 rounded-xl border border-gray-200 bg-white p-1.5 shadow-xl"
          >
            <div role="presentation" className="px-2.5 pb-1 pt-1.5 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
              Coming soon
            </div>
            {EDITOR_MENU_IDS.map((id) => {
              const feature = findPlannedFeature(id);
              if (!feature) return null;
              return (
                <button
                  key={id}
                  type="button"
                  role="menuitem"
                  data-soon={id}
                  onClick={() => choose(id)}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-gray-800 hover:bg-blue-50 focus:bg-blue-50 focus:outline-none"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-blue-50 text-blue-600">
                    <FeatureIcon id={id} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0 flex-1 truncate">{feature.short}</span>
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
                    Soon
                  </span>
                </button>
              );
            })}
            <a
              role="menuitem"
              href="/roadmap"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuOpen(false)}
              className="mt-1 flex items-center gap-1 border-t border-gray-100 px-2.5 pb-1.5 pt-2.5 text-sm font-medium text-blue-700 hover:underline focus:underline focus:outline-none"
            >
              See the full roadmap
              <ArrowRight className="h-4 w-4" />
            </a>
          </div>,
          document.body
        )}

      <ComingSoonDialog featureId={active} onClose={closeDialog} />
    </>
  );
};
