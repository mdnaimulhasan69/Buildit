import React, { useCallback, useRef, useState } from 'react';
import { PLANNED_FEATURES } from '../../lib/plannedFeatures.ts';
import { ComingSoonDialog } from './ComingSoonDialog.tsx';
import { FeatureIcon } from './featureUi.tsx';

interface WhatsNextStripProps {
  navigate: (path: string) => void;
}

/** A box at the bottom of the Dashboard: one small button for each feature that is still a preview. */
export const WhatsNextStrip: React.FC<WhatsNextStripProps> = ({ navigate }) => {
  const [active, setActive] = useState<string | null>(null);
  const lastButton = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setActive(null);
    lastButton.current?.focus();
  }, []);

  return (
    <section
      aria-labelledby="whats-next-title"
      data-whats-next
      className="mt-10 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 id="whats-next-title" className="text-base font-bold text-gray-900">
            What&apos;s next in BuildIt
          </h2>
          <p className="mt-0.5 text-sm text-gray-600">
            These features are previews for now. Click one to see what it will do.
          </p>
        </div>
        <a
          href="/roadmap"
          onClick={(e) => {
            e.preventDefault();
            navigate('/roadmap');
          }}
          className="text-sm font-medium text-blue-700 hover:underline"
        >
          See the full roadmap
        </a>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {PLANNED_FEATURES.map((feature) => (
          <button
            key={feature.id}
            type="button"
            data-soon={feature.id}
            aria-haspopup="dialog"
            onClick={(e) => {
              lastButton.current = e.currentTarget;
              setActive(feature.id);
            }}
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-200 bg-slate-50 px-3 py-1.5 text-sm text-gray-700 transition-colors hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
          >
            <FeatureIcon id={feature.id} className="h-4 w-4" />
            <span>{feature.short}</span>
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-800">
              Soon
            </span>
          </button>
        ))}
      </div>

      <ComingSoonDialog featureId={active} onClose={close} navigate={navigate} />
    </section>
  );
};
