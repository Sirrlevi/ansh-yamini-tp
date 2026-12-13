import test from 'node:test';
import assert from 'node:assert/strict';
import { importTs } from './helpers.mjs';

const config = await importTs('supabase/functions/_shared/config.ts');
const templates = await importTs('src/platform/templatePresets.ts');

test('every curated template produces a valid editable proposal config', () => {
  assert.equal(templates.TEMPLATE_PRESETS.length, 8);
  assert.equal(new Set(templates.TEMPLATE_PRESETS.map((item) => item.visualStyle)).size, 8, 'each template has its own visual style');
  for (const template of templates.TEMPLATE_PRESETS) {
    const value = templates.createTemplateConfig(template.id);
    assert.deepEqual(config.validateConfig(value), [], template.id);
    assert.equal(value.templateKey, config.TEMPLATE_KEY);
    assert.equal(value.visualStyle, template.visualStyle);
  }
});

test('template presets keep the required final sections and safe mascot variants', () => {
  for (const template of templates.TEMPLATE_PRESETS) {
    const value = templates.createTemplateConfig(template.id);
    const sections = config.resolveSectionOrder(value.layout).map((section) => section.id);
    assert.deepEqual(sections.slice(-2), ['finale', 'last'], template.id);
    assert.ok(config.MASCOT_VARIANTS.includes(value.mascot.variant), template.id);
  }
});
