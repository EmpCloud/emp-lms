const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const { runInNewContext } = require('node:vm');

function worker() {
  const handlers = {};
  const stores = new Map();
  const origin = 'https://lms.example';
  let online = true;
  let calls = 0;
  const key = (request) => new URL(typeof request === 'string' ? request : request.url, origin).href;
  const caches = {
    keys: async () => [...stores.keys()],
    delete: async (name) => stores.delete(name),
    open: async (name) => {
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        match: async (request) => store.get(key(request))?.clone(),
        put: async (request, response) => store.set(key(request), response.clone()),
        add: async (request) => store.set(key(request), new Response('shell', { headers: { 'content-type': 'text/html' } })),
      };
    },
  };
  const self = {
    location: { origin },
    addEventListener: (name, handler) => { handlers[name] = handler; },
    skipWaiting: async () => {},
    clients: { claim: async () => {} },
  };
  runInNewContext(readFileSync(resolve(__dirname, '../public/sw.js'), 'utf8'), {
    self, caches, URL, Response,
    Request: class extends Request {
      constructor(url, options) { super(new URL(url, origin), options); }
    },
    fetch: async (request) => {
      calls++;
      if (!online) throw new TypeError('offline');
      return new Response('network', { headers: { 'content-type': request.mode === 'navigate' ? 'text/html' : 'application/javascript' } });
    },
  });
  return {
    stores, caches,
    setOnline: (value) => { online = value; },
    calls: () => calls,
    lifecycle: (name) => {
      let pending;
      handlers[name]({ waitUntil: (promise) => { pending = promise; } });
      return pending;
    },
    request: (path, options = {}) => {
      let pending;
      const request = { url: new URL(path, origin).href, method: 'GET', mode: 'cors', headers: new Headers(), ...options };
      handlers.fetch({ request, respondWith: (promise) => { pending = promise; } });
      return pending;
    },
  };
}

test('leaves API, authenticated, cross-origin, mutation and development requests to the network', () => {
  const sw = worker();
  for (const [path, options] of [
    ['/api/v1/courses', {}], ['/api/enrollments', {}],
    ['/assets/app-12345678.js', { headers: new Headers({ Authorization: 'Bearer test' }) }],
    ['https://other.example/assets/app-12345678.js', {}],
    ['/courses', { method: 'POST' }], ['/src/main.tsx', {}],
    ['/sw.js', {}], ['/uploads/private.pdf', {}], ['/uploads/private.html', {mode: 'navigate'}],
  ]) assert.equal(sw.request(path, options), undefined);
  assert.equal(sw.stores.size, 0);
});

test('serves immutable production assets from cache after the first fetch', async () => {
  const sw = worker();
  assert.equal(await (await sw.request('/assets/app-12345678.js')).text(), 'network');
  sw.setOnline(false);
  assert.equal(await (await sw.request('/assets/app-12345678.js')).text(), 'network');
  assert.equal(sw.calls(), 1);
});

test('keeps one canonical shell and falls back to it offline', async () => {
  const sw = worker();
  await sw.lifecycle('install');
  await sw.request('/dashboard?sso_token=test', { mode: 'navigate' });
  const shell = sw.stores.get('app-shell-emp-lms-v3');
  assert.deepEqual([...shell.keys()], ['https://lms.example/index.html']);
  sw.setOnline(false);
  assert.equal(await (await sw.request('/courses', { mode: 'navigate' })).text(), 'network');
});

test('removes obsolete LMS caches and preserves other applications', async () => {
  const sw = worker();
  for (const name of ['api-emp-lms-v1', 'static-emp-lms-v1', 'app-shell-emp-lms-v1', 'other-app']) {
    await sw.caches.open(name);
  }
  await sw.lifecycle('install');
  await sw.lifecycle('activate');
  assert.deepEqual([...sw.stores.keys()].sort(), ['app-shell-emp-lms-v3', 'other-app']);
});

test('returns an explicit offline response when no cached asset exists', async () => {
  const sw = worker();
  sw.setOnline(false);
  assert.equal((await sw.request('/assets/missing-12345678.js')).status, 503);
});

test('a full cache does not discard a successful network response', async () => {
  const sw = worker();
  const open = sw.caches.open;
  sw.caches.open = async (name) => ({
    ...await open(name),
    put: async () => { throw new Error('quota exceeded'); },
  });
  assert.equal((await sw.request('/assets/app-12345678.js')).status, 200);
  assert.equal((await sw.request('/courses', { mode: 'navigate' })).status, 200);
});

test('unavailable cache storage preserves installation and online loading', async () => {
  const sw = worker();
  sw.caches.open = async () => { throw new Error('storage denied'); };
  await sw.lifecycle('install');
  assert.equal((await sw.request('/assets/app-12345678.js')).status, 200);
  assert.equal((await sw.request('/courses', { mode: 'navigate' })).status, 200);
  sw.setOnline(false);
  assert.equal((await sw.request('/courses', { mode: 'navigate' })).status, 503);
});

test('failed cache reads do not block the network', async () => {
  const sw = worker();
  const open = sw.caches.open;
  sw.caches.open = async (name) => ({
    ...await open(name),
    match: async () => { throw new Error('cache read failed'); },
  });
  assert.equal((await sw.request('/assets/app-12345678.js')).status, 200);
});
