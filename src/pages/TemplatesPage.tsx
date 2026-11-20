import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../context/AuthContext.tsx';
import { useAlert } from '../components/AlertBanner.tsx';
import { fetchTemplates, createProjectApi } from '../lib/api-client.ts';
import { STARTER_TEMPLATES } from '../lib/starterTemplates.ts';
import { validateProjectTitle } from '../lib/validation.ts';
import { MAX_COMBINED_TEMPLATES } from '../lib/templateCombine.ts';
import { Eye, Plus, Search, Sparkles, Check, Loader2 } from 'lucide-react';

interface TemplatesPageProps {
  navigate: (path: string) => void;
}

export const TemplatesPage: React.FC<TemplatesPageProps> = ({ navigate }) => {
  const { user } = useAuth();
  const { showSuccess, showError } = useAlert();

  // The seven starter templates are part of the app, so the gallery opens at once.
  // The server list is added when it arrives, so a sleeping or slow server never blocks the page.
  const [templatesList, setTemplatesList] = useState<any[]>(() => [...STARTER_TEMPLATES]);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [cloningId, setCloningId] = useState<string | null>(null);

  // "Select multiple" mode. `picked` holds the template ids in the order they were chosen.
  const [multi, setMulti] = useState(false);
  const [picked, setPicked] = useState<string[]>([]);
  const [typedTitle, setTypedTitle] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const apiTemplates = await fetchTemplates();
      if (cancelled) return;
      // Combine API templates with STARTER_TEMPLATES to ensure all 7 are present with their full SVGs
      const combined = [...STARTER_TEMPLATES];
      for (const t of apiTemplates) {
        if (!combined.some(c => c.id === t.id)) {
          combined.push({
            id: t.id,
            name: t.name,
            description: t.description,
            category: t.category || 'General',
            picture: t.picture,
            price: 0,
            html: '',
            css: ''
          });
        }
      }
      setTemplatesList(combined);
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  const categories = ['All', 'Forms & Registration', 'Forms & Surveys', 'Events & Programs', 'Bookings & Schedule', 'Portfolios'];

  const filteredTemplates = templatesList.filter(t => {
    const matchesCategory = selectedCategory === 'All' || t.category === selectedCategory;
    const matchesSearch =
      t.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      t.description.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const byId = useMemo(
    () => new Map<string, any>(templatesList.map((t): [string, any] => [t.id, t])),
    [templatesList]
  );
  const pickedTemplates = picked.map(id => byId.get(id)).filter(Boolean) as any[];
  const allShownPicked = filteredTemplates.length > 0 && filteredTemplates.every(t => picked.includes(t.id));

  // The title is suggested from the choice, until the user types their own.
  const suggestedTitle =
    pickedTemplates.length === 0
      ? ''
      : pickedTemplates.length === 1
      ? `${pickedTemplates[0].name} Project`
      : `Combined site (${pickedTemplates.length} templates)`;
  const siteTitle = typedTitle ?? suggestedTitle;

  const handleUseTemplate = async (template: any) => {
    if (!user) {
      navigate(`/login?redirect=/templates/preview/${template.id}`);
      return;
    }

    setCloningId(template.id);
    const res = await createProjectApi({
      title: `${template.name} Project`,
      templateId: template.id
    });
    setCloningId(null);

    if (res.ok && res.project) {
      showSuccess(`Created new project from ${template.name}`);
      navigate(`/editor/${res.project.id}`);
    } else {
      showError(res.error || 'Failed to create project from template');
    }
  };

  const togglePick = (id: string) => {
    if (picked.includes(id)) {
      setPicked(picked.filter(x => x !== id));
      return;
    }
    if (picked.length >= MAX_COMBINED_TEMPLATES) {
      showError(`You can join up to ${MAX_COMBINED_TEMPLATES} templates in one website.`);
      return;
    }
    setPicked([...picked, id]);
  };

  // "Select all shown" adds every template that is visible now (after search and category). Pressed again, it removes them.
  const toggleAllShown = () => {
    if (allShownPicked) {
      const shown = new Set(filteredTemplates.map(t => t.id));
      setPicked(picked.filter(id => !shown.has(id)));
      return;
    }
    const next = [...picked];
    for (const t of filteredTemplates) {
      if (!next.includes(t.id) && next.length < MAX_COMBINED_TEMPLATES) next.push(t.id);
    }
    if (filteredTemplates.some(t => !next.includes(t.id))) {
      showError(`Only ${MAX_COMBINED_TEMPLATES} templates can be joined in one website.`);
    }
    setPicked(next);
  };

  const movePick = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= picked.length) return;
    const next = [...picked];
    [next[index], next[target]] = [next[target], next[index]];
    setPicked(next);
  };

  const handleCreateMany = async () => {
    if (picked.length === 0) {
      showError('Pick at least one template first.');
      return;
    }
    if (!user) {
      navigate('/login?redirect=/templates');
      return;
    }
    const check = validateProjectTitle(siteTitle);
    if (!check.valid) {
      setTitleError(check.error || 'Please type a title for your website.');
      return;
    }
    setTitleError(null);
    setCreating(true);
    const res = await createProjectApi({ title: siteTitle.trim(), templateIds: picked });
    setCreating(false);

    if (res.ok && res.project) {
      showSuccess(picked.length > 1 ? `Joined ${picked.length} templates into one project` : 'Project created');
      navigate(`/editor/${res.project.id}`);
    } else if (res.field === 'title' && res.error) {
      setTitleError(res.error);
    } else {
      showError(res.error || 'Could not create the project. Please try again.');
    }
  };

  const trayOpen = multi && picked.length > 0;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full">
      {/* Hero Header */}
      <div className="mb-10 text-center max-w-3xl mx-auto">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-100 text-blue-700 mb-3">
          <Sparkles className="w-3.5 h-3.5" />
          Pre-built University Starter Templates
        </span>
        <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-gray-900">
          Template Gallery
        </h1>
        <p className="mt-3 text-base text-gray-600">
          Jumpstart your campus projects, lab registrations, course surveys, and student portfolios with ready-to-use responsive layouts.
        </p>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 mb-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            placeholder="Search templates..."
            className="w-full pl-9 pr-4 py-2.5 rounded-lg border border-gray-300 bg-white text-sm outline-none focus:ring-2 focus:ring-blue-500 shadow-2xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          {categories.map(cat => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                selectedCategory === cat
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Select multiple: join several templates into one website */}
      <div className="flex flex-wrap items-center gap-2 mb-8">
        <button
          type="button"
          role="switch"
          aria-checked={multi}
          onClick={() => setMulti(!multi)}
          className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-all ${
            multi
              ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
              : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50'
          }`}
        >
          <span
            className={`w-4 h-4 rounded border flex items-center justify-center ${
              multi ? 'bg-white text-blue-600 border-white' : 'border-gray-400'
            }`}
          >
            {multi && <Check className="w-3 h-3" />}
          </span>
          Select multiple
        </button>

        {multi && (
          <>
            <button
              type="button"
              onClick={toggleAllShown}
              disabled={filteredTemplates.length === 0}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 disabled:opacity-40 transition-colors"
            >
              {allShownPicked ? 'Unselect all shown' : 'Select all shown'}
            </button>
            <button
              type="button"
              onClick={() => setPicked([])}
              disabled={picked.length === 0}
              className="px-3 py-2 rounded-lg text-xs font-semibold text-gray-600 bg-white hover:bg-gray-50 border border-gray-300 disabled:opacity-40 transition-colors"
            >
              Clear ({picked.length})
            </button>
            <span className="text-xs text-gray-500">
              Tap the templates you want. They are joined into one website, in the order you pick them (up to{' '}
              {MAX_COMBINED_TEMPLATES}).
            </span>
          </>
        )}
      </div>

      {/* Templates Grid */}
      {filteredTemplates.length === 0 ? (
        <div className="bg-white rounded-xl border border-gray-200 p-12 text-center text-gray-500">
          <p className="text-base font-semibold">No templates found matching your search</p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
            }}
            className="mt-3 text-sm text-blue-600 font-medium hover:underline"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.map(tmpl => {
            const pickIndex = picked.indexOf(tmpl.id);
            const isPicked = pickIndex !== -1;
            return (
              <div
                key={tmpl.id}
                className={`bg-white rounded-xl border overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col justify-between group ${
                  isPicked ? 'border-blue-500 ring-2 ring-blue-500/40' : 'border-gray-200 hover:border-blue-300'
                }`}
              >
                <div>
                  {/* Preview Image Card (in "Select multiple" mode a tap on the picture picks the template) */}
                  <div
                    className="w-full h-48 bg-slate-100 overflow-hidden border-b border-gray-100 cursor-pointer relative"
                    onClick={() => (multi ? togglePick(tmpl.id) : navigate(`/templates/preview/${tmpl.id}`))}
                  >
                    <img
                      src={tmpl.picture}
                      alt={tmpl.name}
                      className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
                    />
                    {multi ? (
                      <span
                        aria-hidden="true"
                        className={`absolute top-3 left-3 w-8 h-8 rounded-lg border-2 flex items-center justify-center text-sm font-bold shadow-sm ${
                          isPicked
                            ? 'bg-blue-600 border-blue-600 text-white'
                            : 'bg-white/90 border-gray-300 text-transparent'
                        }`}
                      >
                        {isPicked ? pickIndex + 1 : '.'}
                      </span>
                    ) : (
                      <div className="absolute inset-0 bg-black/0 group-hover:bg-black/10 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
                        <span className="bg-white/90 text-gray-800 text-xs font-bold px-3 py-1.5 rounded-full shadow-sm flex items-center gap-1.5">
                          <Eye className="w-3.5 h-3.5 text-blue-600" />
                          Live Preview
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Details */}
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2 mb-2">
                      <span className="text-[11px] font-bold text-blue-600 bg-blue-50 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                        {tmpl.category}
                      </span>
                      {tmpl.price > 0 && (
                        <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                          {tmpl.price} BDT
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-gray-900 text-lg mb-1">{tmpl.name}</h3>
                    <p className="text-xs text-gray-600 line-clamp-2 leading-relaxed">
                      {tmpl.description}
                    </p>
                  </div>
                </div>

                {/* Actions Footer */}
                <div className="p-5 pt-0 flex items-center gap-2 border-t border-gray-100 mt-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/templates/preview/${tmpl.id}`)}
                    className="flex-1 py-2 px-3 text-xs font-semibold text-gray-700 bg-gray-50 hover:bg-gray-100 rounded-lg border border-gray-200 transition-colors flex items-center justify-center gap-1"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Preview</span>
                  </button>

                  {multi ? (
                    <button
                      type="button"
                      onClick={() => togglePick(tmpl.id)}
                      aria-pressed={isPicked}
                      className={`flex-1 py-2 px-3 text-xs font-semibold text-white rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1 ${
                        isPicked ? 'bg-emerald-600 hover:bg-emerald-700' : 'bg-blue-600 hover:bg-blue-700'
                      }`}
                    >
                      {isPicked ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Selected #{pickIndex + 1}</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Select</span>
                        </>
                      )}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleUseTemplate(tmpl)}
                      disabled={cloningId === tmpl.id}
                      className="flex-1 py-2 px-3 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-xs transition-colors flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      {cloningId === tmpl.id ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>Creating...</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5" />
                          <span>Use Template</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Keeps the last cards clear of the tray below */}
      {trayOpen && <div className="h-64" aria-hidden="true" />}

      {/* The tray: the chosen templates in order, with a title and the Create button */}
      {trayOpen && (
        <div className="fixed inset-x-0 bottom-0 z-30 bg-white border-t border-gray-200 shadow-[0_-10px_30px_rgba(15,23,42,0.12)]">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-semibold text-gray-900">
                {picked.length} selected
                <span className="ml-2 text-xs font-normal text-gray-500">joined from top to bottom in this order</span>
              </p>
              <button
                type="button"
                onClick={() => setPicked([])}
                className="text-xs font-semibold text-gray-500 hover:text-red-600"
              >
                Clear all
              </button>
            </div>

            <ol className="flex gap-2 overflow-x-auto pb-1">
              {pickedTemplates.map((t, i) => (
                <li
                  key={t.id}
                  className="shrink-0 flex items-center gap-1.5 bg-blue-50 border border-blue-200 rounded-lg pl-2 pr-1 py-1"
                >
                  <span className="w-5 h-5 rounded bg-blue-600 text-white text-[11px] font-bold flex items-center justify-center">
                    {i + 1}
                  </span>
                  <span className="text-xs font-semibold text-blue-900 max-w-[140px] truncate" title={t.name}>
                    {t.name}
                  </span>
                  <button
                    type="button"
                    onClick={() => movePick(i, -1)}
                    disabled={i === 0}
                    aria-label={`Move ${t.name} earlier`}
                    title="Move earlier"
                    className="w-6 h-6 rounded text-blue-700 hover:bg-blue-100 disabled:opacity-30 text-sm leading-none"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => movePick(i, 1)}
                    disabled={i === pickedTemplates.length - 1}
                    aria-label={`Move ${t.name} later`}
                    title="Move later"
                    className="w-6 h-6 rounded text-blue-700 hover:bg-blue-100 disabled:opacity-30 text-sm leading-none"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePick(t.id)}
                    aria-label={`Remove ${t.name}`}
                    title="Remove"
                    className="w-6 h-6 rounded text-red-600 hover:bg-red-50 text-sm leading-none"
                  >
                    ✕
                  </button>
                </li>
              ))}
            </ol>

            <div className="flex flex-col sm:flex-row gap-2">
              <div className="flex-1">
                <input
                  type="text"
                  value={siteTitle}
                  onChange={e => {
                    setTypedTitle(e.target.value);
                    setTitleError(null);
                  }}
                  maxLength={85}
                  aria-label="Project title"
                  placeholder="Project title"
                  className={`w-full px-3.5 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${
                    titleError ? 'border-red-400 bg-red-50/20 text-red-900' : 'border-gray-300 text-gray-900'
                  }`}
                />
                {titleError && (
                  <p className="mt-1 text-xs text-red-600 font-medium" role="alert">
                    {titleError}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={handleCreateMany}
                disabled={creating}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {creating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Creating...</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-4 h-4" />
                    <span>
                      {!user
                        ? 'Log in to create'
                        : picked.length === 1
                        ? 'Create website'
                        : `Join ${picked.length} templates into one website`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
