import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jsonLd, templates } from '../src/render/env.js';

test('stored text cannot end the JSON-LD script block', () => {
  const item = { name: '</script><script>alert(1)</script>' };
  assert.ok(!jsonLd(item).includes('<'));
  assert.deepEqual(JSON.parse(jsonLd(item)), item);
  const html = templates().render('layouts/base.njk', { jsonld: [item], site: {}, page: {}, assets: {} });
  assert.ok(html.includes('\\u003c/script>') && !html.includes('<script>alert(1)'));
});
