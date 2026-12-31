import test from 'node:test'; import assert from 'node:assert'; import { createRequire } from 'node:module';
const { address } = createRequire(import.meta.url)('../src/services.js');
test('only opens web pages', () => { assert.equal(address({ id: 'site', url: 'https://a.b/c d' }), ''); assert.equal(address({ id: 'site', url: 'file:///c:/x' }), ''); assert.equal(address({ id: 'site', url: 'https://archive.org' }), 'https://archive.org/'); assert.match(address({ id: 'tubi' }), /tubitv/); });
