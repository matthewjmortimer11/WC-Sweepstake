import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import test from 'node:test';
import assert from 'node:assert/strict';

const origin = 'https://qa.invalid';
function handlers(path, caches) {
  const hooks = {};
  const self = {
    location: {origin}, clients: {claim() {}},
    addEventListener(type, fn) { hooks[type] = fn; },
  };
  runInNewContext(readFileSync(path, 'utf8'), {self, URL, caches, Response});
  return hooks;
}

test('Dethrone retires only older known versions in shared CacheStorage', async () => {
  const keep = ['dethrone-20260701-p47','dethrone-20260701-p100','dethrone-20261102-p1',
    'dethrone-custom', 'cipher-pwa-test-static', 'wheesht-pwa-test-pages',
    'riffpop-guest-test', 'party-test', 'unrelated'];
  const keys = new Set([...keep, 'dethrone-20260701-p9', 'dethrone-20260630-p99']);
  const hooks = handlers('static/dethrone/sw.js', {
    keys: async () => [...keys], delete: async key => keys.delete(key)
  });
  let done;
  hooks.activate({waitUntil(promise) { done = promise; }});
  await done;
  assert.deepEqual([...keys], keep);
});

test('Root drops legacy Riffpop navigation only from its page cache', async () => {
  const keep = ['/games','/riffpop-other','/play','/dethrone','https://other.invalid/riffpop/'];
  const entries = new Set([...keep, '/riffpop', '/riffpop/?a=2', '/riffpop/index.html']);
  const hooks = handlers('static/sw.js', {
    keys: async () => ['riffpop-guest-test','dethrone-20260701-p47','cipher-pwa-test-static'],
    delete() { assert.fail('unexpected cache deletion'); },
    async open(name) {
      assert.match(name,/^wheesht-pwa-.*-pages$/);
      return {
        keys: async () => [...entries].map(path => ({url:new URL(path,origin).href, path})),
        delete: async req => entries.delete(req.path),
      };
    },
  });
  let done;
  hooks.activate({ waitUntil(promise) { done = promise; } });
  await done;
  assert.deepEqual([...entries],keep);
});

test('Root and Dethrone leave guest navigations, other origins, API assets and writes alone', () => {
  for (const path of ['static/sw.js','static/dethrone/sw.js']) {
    const hooks = handlers(path, {});
    for (const p of ['/riffpop','/riffpop/?a=1','/riffpop/sw.js','https://other.invalid/dethrone/js/app.js?v=20260701-p47',
                     '/play/api/rooms','/dethrone/api/rooms','/dethrone/ws/test','/play/assets/app.js']) {
      const request = {
        url:new URL(p, origin).href, method:p==='/play/assets/app.js'?'POST':'GET',
        mode:p.startsWith('/riffpop')?'navigate':'cors'
      };
      hooks.fetch({request,respondWith(){assert.fail('unexpected interception '+p);}});
    }
  }
});
