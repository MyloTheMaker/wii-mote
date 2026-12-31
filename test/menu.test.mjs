import test from 'node:test'; import assert from 'node:assert'; import { createRequire } from 'node:module';
const { address } = createRequire(import.meta.url)('../src/services.js');
test('only opens web pages', () => { assert.equal(address({ id: 'site', url: 'https://a.b/c d' }), ''); assert.equal(address({ id: 'site', url: 'file:///c:/x' }), ''); assert.equal(address({ id: 'site', url: 'https://archive.org' }), 'https://archive.org/'); assert.match(address({ id: 'tubi' }), /tubitv/); });
import { readFileSync } from 'node:fs';
test('every free service has an address', () => { const l = [...readFileSync(new URL('../ui/apps/services.js', import.meta.url), 'utf8').split('GROUPS = {')[1].split('\n};')[0].matchAll(/(\w+): '[^']+'/g)].map(m => m[1]); assert.ok(l.length > 20); for (const id of l) assert.match(address({ id }) || '', /^https:/, id); });
