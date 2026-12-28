import React, { useCallback, useRef, useState } from 'react';
import { CheckCircle } from 'lucide-react';
import {
  GROUP_LABEL,
  GROUP_ORDER,
  ROADMAP_AS_OF,
  STILL_TO_FINISH,
  WORKING_TODAY,
  featuresInGroup
} from '../lib/plannedFeatures.ts';
import { ComingSoonDialog } from '../components/features/ComingSoonDialog.tsx';
import { FeatureIcon, StatusChip } from '../components/features/featureUi.tsx';

interface RoadmapPageProps {
  navigate: (path: string) => void;
}

/** One honest page: what works today, what is only a preview, and what is still to write or measure. */
export const RoadmapPage: React.FC<RoadmapPageProps> = ({ navigate }) => {
  const [active, setActive] = useState<string | null>(null);
  const lastButton = useRef<HTMLElement | null>(null);

  const close = useCallback(() => {
    setActive(null);
    lastButton.current?.focus();
  }, []);

  const go = (path: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(path);
  };

  return (
    <div className="w-full flex-1 bg-slate-50 px-4 py-10" data-roadmap>
      <article className="mx-auto w-full max-w-4xl rounded-2xl border border-gray-200 bg-white p-6 shadow-sm sm:p-10">
        <h1 className="text-3xl font-bold text-gray-900">Roadmap</h1>
        <p className="mt-1 text-sm text-gray-500">Status on {ROADMAP_AS_OF}</p>
        <p className="mt-4 leading-relaxed text-gray-700">
          BuildIt is a student project, so this page says clearly what is real. <strong>Working today</strong> means you
          can use it now. <strong>Coming soon</strong> features are shown as a preview with sample data. Nothing in a
          preview is saved, sent or published.
        </p>

        <section className="mt-8" aria-labelledby="roadmap-working">
          <h2 id="roadmap-working" className="text-xl font-semibold text-gray-900">
            Working today
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-working-list>
            {WORKING_TODAY.map((line) => (
              <li key={line} className="flex items-start gap-2 text-sm leading-relaxed text-gray-700">
                <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-10" aria-labelledby="roadmap-next">
          <h2 id="roadmap-next" className="text-xl font-semibold text-gray-900">
            Coming soon
          </h2>
          <p className="mt-1 text-sm text-gray-600">Click &ldquo;See preview&rdquo; on a card to see what the feature will do.</p>

          {GROUP_ORDER.map((group) => (
            <div key={group} className="mt-6" data-group={group}>
              <h3 className="text-sm font-semibold uppercase tracking-wider text-gray-500">{GROUP_LABEL[group]}</h3>
              <div className="mt-2 grid gap-3 sm:grid-cols-2">
                {featuresInGroup(group).map((feature) => (
                  <div
                    key={feature.id}
                    data-feature={feature.id}
                    className="flex flex-col rounded-xl border border-gray-200 bg-white p-4"
                  >
                    <div className="flex items-start gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-600">
                        <FeatureIcon id={feature.id} className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-sm font-bold leading-snug text-gray-900">{feature.name}</h4>
                        <div className="mt-1">
                          <StatusChip status={feature.status} />
                        </div>
                      </div>
                    </div>
                    <p className="mt-3 flex-1 text-sm leading-relaxed text-gray-600">{feature.summary}</p>
                    <button
                      type="button"
                      data-soon={feature.id}
                      aria-haspopup="dialog"
                      onClick={(e) => {
                        lastButton.current = e.currentTarget;
                        setActive(feature.id);
                      }}
                      className="mt-3 self-start rounded-lg border border-blue-200 bg-blue-50 px-3 py-1.5 text-sm font-semibold text-blue-700 transition-colors hover:bg-blue-100"
                    >
                      See preview
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </section>

        <section className="mt-10" aria-labelledby="roadmap-finish">
          <h2 id="roadmap-finish" className="text-xl font-semibold text-gray-900">
            Still to finish
          </h2>
          <p className="mt-1 text-sm text-gray-600">These are documents and measurements, not buttons.</p>
          <ul className="mt-3 space-y-2" data-finish-list>
            {STILL_TO_FINISH.map((item) => (
              <li key={item.name} className="rounded-lg border border-gray-200 bg-slate-50 px-4 py-3 text-sm text-gray-700">
                <span className="font-semibold text-gray-900">{item.name}.</span> {item.note}
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-10 flex flex-wrap gap-x-6 gap-y-2 border-t border-gray-200 pt-6 text-sm">
          <a href="/" onClick={go('/')} className="font-medium text-blue-700 hover:underline">
            Back to the home page
          </a>
          <a href="/dashboard" onClick={go('/dashboard')} className="font-medium text-blue-700 hover:underline">
            Go to my dashboard
          </a>
        </div>
      </article>

      <ComingSoonDialog featureId={active} onClose={close} navigate={navigate} />
    </div>
  );
};
