import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Clock, ArrowRight } from 'lucide-react';
import { findPlannedFeature } from '../../lib/plannedFeatures.ts';
import { FeatureIcon, StatusChip } from './featureUi.tsx';
import { FeatureMock } from './FeatureMock.tsx';

interface ComingSoonDialogProps {
  /** The feature to show. null means the window is closed. */
  featureId: string | null;
  onClose: () => void;
  /**
   * Where a page can move around inside the app, the "full roadmap" link does that.
   * Without it (the editor) the link opens a new tab, so unsaved work is never lost.
   */
  navigate?: (path: string) => void;
}

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * The window that opens from every "Coming soon" button. It says plainly that the feature is not
 * built yet, what it will do, and shows a picture with sample data. It never saves or sends anything.
 * Esc, the X button, "Got it" and a click outside the box all close it.
 */
export const ComingSoonDialog: React.FC<ComingSoonDialogProps> = ({ featureId, onClose, navigate }) => {
  const feature = findPlannedFeature(featureId);
  const openId = feature ? feature.id : null;
  const boxRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!openId) return;
    closeRef.current?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab') return;
      const box = boxRef.current;
      if (!box) return;
      // Keep the Tab key inside the window while it is open.
      const items = Array.from(box.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (!active || !box.contains(active)) {
        e.preventDefault();
        first.focus();
      } else if (e.shiftKey && active === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && active === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKey, true);
    return () => document.removeEventListener('keydown', onKey, true);
  }, [openId]);

  if (!feature || typeof document === 'undefined') return null;

  const goRoadmap = (e: React.MouseEvent) => {
    if (!navigate) return; // the link opens in a new tab
    e.preventDefault();
    onClose();
    navigate('/roadmap');
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 p-4"
      role="presentation"
      data-coming-soon-backdrop
      onClick={(e) => {
        e.stopPropagation();
        onClose();
      }}
    >
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="coming-soon-title"
        aria-describedby="coming-soon-note"
        data-coming-soon={feature.id}
        className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-gray-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start gap-3 p-5 pb-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <FeatureIcon id={feature.id} className="h-5 w-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h2 id="coming-soon-title" className="text-lg font-bold leading-snug text-gray-900">
              {feature.name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <StatusChip status={feature.status} />
              <span className="text-xs text-gray-500">Part {feature.part} of the project plan</span>
            </div>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1.5 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="px-5 pb-5">
          <p
            id="coming-soon-note"
            role="note"
            className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          >
            <Clock className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Preview only.</strong> This feature is not built yet. Nothing here is saved, sent or published.
            </span>
          </p>

          <p className="mt-4 text-sm leading-relaxed text-gray-700">{feature.summary}</p>

          {feature.today && (
            <p className="mt-3 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm leading-relaxed text-gray-700">
              <strong>Works today:</strong> {feature.today}
            </p>
          )}

          <h3 className="mt-4 text-sm font-semibold text-gray-900">What it will do</h3>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm leading-relaxed text-gray-700">
            {feature.willDo.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>

          <h3 className="mt-5 text-sm font-semibold text-gray-900">Sample preview</h3>
          <div
            data-sample-preview
            aria-hidden="true"
            className="pointer-events-none relative mt-1.5 select-none rounded-xl border border-dashed border-gray-300 bg-slate-50 p-3 pt-6"
          >
            <span className="absolute right-2 top-1.5 text-[10px] font-bold uppercase tracking-wider text-gray-400">
              Sample data
            </span>
            <FeatureMock id={feature.id} />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-b-2xl border-t border-gray-100 bg-gray-50 px-5 py-4">
          <a
            href="/roadmap"
            onClick={goRoadmap}
            target={navigate ? undefined : '_blank'}
            rel={navigate ? undefined : 'noopener noreferrer'}
            className="inline-flex items-center gap-1 text-sm font-medium text-blue-700 hover:underline"
          >
            See the full roadmap
            <ArrowRight className="h-4 w-4" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
          >
            Got it
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
