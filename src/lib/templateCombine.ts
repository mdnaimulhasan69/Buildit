/**
 * Joins several templates into one website (one section under the other, in the order chosen).
 * Used by the server when a project is created from "Select multiple" templates.
 * This file has no browser or server code, so both sides (and the tests) can use it.
 */
export interface CombinableTemplate {
  id: string;
  name: string;
  html: string;
  css: string;
}

export const MAX_COMBINED_TEMPLATES = 12;

const escapeAttr = (s: string): string =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

export function combineTemplates(list: CombinableTemplate[]): {
  templateId: string;
  templateName: string;
  templateIds: string[];
  html: string;
  css: string;
} {
  const sections = list.map(
    (t) => `<section data-template="${escapeAttr(t.id)}" style="margin: 0 0 28px 0;">${t.html}</section>`
  );
  const css = list
    .map((t) => String(t.css || '').trim())
    .filter(Boolean)
    .join('\n');
  return {
    templateId: 'combined',
    templateName: `Combined: ${list.map((t) => t.name).join(' + ')}`.slice(0, 160),
    templateIds: list.map((t) => t.id),
    html: sections.join('\n'),
    css
  };
}

/** Cleans the list of template ids sent by the browser: text only, no repeats, at most 12. */
export function cleanTemplateIds(input: unknown): string[] {
  if (!Array.isArray(input)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of input) {
    if (typeof value !== 'string') continue;
    const id = value.trim();
    if (!id || id.length > 80 || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
    if (out.length >= MAX_COMBINED_TEMPLATES) break;
  }
  return out;
}
