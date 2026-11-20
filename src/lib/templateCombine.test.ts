import test from 'node:test';
import assert from 'node:assert/strict';
import { combineTemplates, cleanTemplateIds, MAX_COMBINED_TEMPLATES } from './templateCombine.ts';

const a = { id: 'tpl-a', name: 'Alpha', html: '<h1>Alpha</h1>', css: '.a{color:red}' };
const b = { id: 'tpl-b', name: 'Beta', html: '<p>Beta</p>', css: '.b{color:blue}' };

test('combineTemplates puts each template in its own section, in the order given', () => {
  const out = combineTemplates([a, b]);
  assert.equal(out.templateId, 'combined');
  assert.deepEqual(out.templateIds, ['tpl-a', 'tpl-b']);
  assert.equal(out.templateName, 'Combined: Alpha + Beta');
  assert.ok(out.html.indexOf('tpl-a') < out.html.indexOf('tpl-b'));
  assert.ok(out.html.includes('<h1>Alpha</h1>') && out.html.includes('<p>Beta</p>'));
  assert.equal((out.html.match(/<section /g) || []).length, 2);
});

test('combineTemplates follows the order the user chose, not the gallery order', () => {
  const out = combineTemplates([b, a]);
  assert.deepEqual(out.templateIds, ['tpl-b', 'tpl-a']);
  assert.ok(out.html.indexOf('<p>Beta</p>') < out.html.indexOf('<h1>Alpha</h1>'));
});

test('combineTemplates joins the CSS of every template and skips empty CSS', () => {
  const out = combineTemplates([a, { ...b, css: '   ' }, { ...b, id: 'tpl-c', css: '.c{margin:0}' }]);
  assert.equal(out.css, '.a{color:red}\n.c{margin:0}');
});

test('combineTemplates keeps a template id from breaking out of its attribute', () => {
  const out = combineTemplates([{ ...a, id: 'x" onclick="alert(1)' }]);
  assert.ok(!out.html.includes('" onclick="'));
  assert.ok(out.html.includes('&quot;'));
});

test('combineTemplates keeps the project name short', () => {
  const long = Array.from({ length: 12 }, (_, i) => ({ ...a, id: `t${i}`, name: 'N'.repeat(40) }));
  assert.ok(combineTemplates(long).templateName.length <= 160);
});

test('cleanTemplateIds keeps only text ids, without repeats, in order', () => {
  assert.deepEqual(cleanTemplateIds(['a', 'b', 'a', ' c ', '', 5, null, {}, 'b']), ['a', 'b', 'c']);
});

test('cleanTemplateIds refuses anything that is not a list', () => {
  assert.deepEqual(cleanTemplateIds('a'), []);
  assert.deepEqual(cleanTemplateIds(undefined), []);
  assert.deepEqual(cleanTemplateIds({ 0: 'a' }), []);
});

test('cleanTemplateIds stops at the limit and drops very long ids', () => {
  const many = Array.from({ length: 30 }, (_, i) => `id-${i}`);
  assert.equal(cleanTemplateIds(many).length, MAX_COMBINED_TEMPLATES);
  assert.deepEqual(cleanTemplateIds(['x'.repeat(81), 'ok']), ['ok']);
});
