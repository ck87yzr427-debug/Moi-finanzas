"use strict";

const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const CACHE = "moi-finanzas-v1110-uso-diario";
const BASE = "https://example.test/Moi-finanzas/";
const SOURCE = fs.readFileSync(require.resolve("../sw.js"), "utf8");

// These tests execute the real worker against an in-memory Cache API. They do
// not install a worker in a browser or verify downloadable icon availability.
function response(body, status = 200) {
  return { body, status, clone() { return response(body, status); } };
}

function worker({ initialCaches = {}, fetchImpl = async () => response("network") } = {}) {
  const listeners = new Map();
  const stores = new Map();
  const calls = { fetch: [], open: [], addAll: [], put: [], match: [], delete: [], skipWaiting: 0, claim: 0 };
  const key = request => new URL(typeof request === "string" ? request : request.url, BASE).href;
  for (const [name, entries] of Object.entries(initialCaches)) {
    stores.set(name, new Map(Object.entries(entries).map(([request, value]) => [key(request), value])));
  }
  const caches = {
    async open(name) {
      calls.open.push(name);
      if (!stores.has(name)) stores.set(name, new Map());
      const store = stores.get(name);
      return {
        async addAll(requests) {
          calls.addAll.push({ name, requests: Array.from(requests) });
          for (const request of requests) store.set(key(request), response("precache:" + request));
        },
        async put(request, value) {
          calls.put.push({ name, request, value });
          store.set(key(request), value);
        }
      };
    },
    async keys() { return Array.from(stores.keys()); },
    async delete(name) { calls.delete.push(name); return stores.delete(name); },
    async match(request) {
      calls.match.push(request);
      for (const store of stores.values()) if (store.has(key(request))) return store.get(key(request));
      return undefined;
    }
  };
  const self = {
    addEventListener(type, listener) { listeners.set(type, listener); },
    async skipWaiting() { calls.skipWaiting++; },
    clients: { async claim() { calls.claim++; } }
  };
  vm.runInNewContext(SOURCE, {
    self,
    caches,
    URL,
    fetch: async (request, options) => {
      calls.fetch.push({ request, options });
      return fetchImpl(request, options);
    }
  }, { filename: "sw.js" });

  async function dispatch(type, request) {
    const waiters = [];
    let pendingResponse;
    let intercepted = false;
    const listener = listeners.get(type);
    assert.equal(typeof listener, "function", "worker registers " + type);
    listener({
      request,
      waitUntil(promise) { waiters.push(promise); },
      respondWith(promise) { intercepted = true; pendingResponse = promise; }
    });
    await Promise.all(waiters);
    const result = intercepted ? await pendingResponse : undefined;
    // The production worker writes refreshed responses in a detached promise.
    await new Promise(resolve => setImmediate(resolve));
    return { intercepted, response: result };
  }
  return { calls, stores, dispatch, cached: (name, request) => stores.get(name)?.get(key(request)) };
}

function request(path, { method = "GET", mode = "cors" } = {}) {
  return { url: new URL(path, BASE).href, method, mode };
}

test("installation precaches v1110 including quote and PDF offline dependencies", async () => {
  const app = worker();
  await app.dispatch("install");
  assert.deepEqual(app.calls.open, [CACHE]);
  assert.equal(app.calls.addAll.length, 1);
  assert.equal(app.calls.addAll[0].name, CACHE);
  assert.deepEqual(app.calls.addAll[0].requests, [
    "./", "./index.html", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png",
    "./icon-maskable-512.png", "./apple-touch-icon.png", "./supabase-config.js",
    "./work-assistants.js", "./finance-core.js", "./finance-ui.js", "./quote-core.js", "./revision-core.js", "./revision-ui.js", "./budget-style.js", "./brand-logo.js", "./receipt-core.js", "./receipt-ui.js", "./budget-pdf.js", "./vendor/pdf-lib-1.17.1.min.js"
  ]);
  assert.equal(app.calls.skipWaiting, 1);
});

test("activation deletes old app cache and preserves every data vault", async () => {
  const state = response('{"ownerId":"user-a","projects":[{"id":"p1"}]}');
  const app = worker({ initialCaches: {
    "moi-finanzas-v160-work-assistants": { "./index.html": response("old page") },
    [CACHE]: { "./index.html": response("new page") },
    "moi-finanzas-data-vault": { "./__moi_finanzas_state__.json": state },
    "moi-finanzas-data-recovery": { "./recovery.json": response("backup") }
  } });
  await app.dispatch("activate");
  assert.deepEqual(app.calls.delete, ["moi-finanzas-v160-work-assistants"]);
  assert.equal(app.stores.has(CACHE), true);
  assert.equal(app.stores.has("moi-finanzas-data-vault"), true);
  assert.equal(app.stores.has("moi-finanzas-data-recovery"), true);
  assert.equal(app.cached("moi-finanzas-data-vault", "./__moi_finanzas_state__.json"), state);
  assert.equal(app.calls.claim, 1);
});

for (const file of ["finance-core.js", "finance-ui.js", "quote-core.js", "budget-pdf.js", "budget-style.js", "brand-logo.js", "receipt-core.js", "receipt-ui.js", "revision-core.js", "revision-ui.js"]) {
  test(file + " uses the network first and refreshes its cached copy", async () => {
    const fresh = response("fresh " + file);
    const app = worker({
      initialCaches: { [CACHE]: { ["./" + file]: response("old " + file) } },
      fetchImpl: async () => fresh
    });
    const req = request(file);
    const result = await app.dispatch("fetch", req);
    assert.equal(result.intercepted, true);
    assert.equal(result.response, fresh);
    assert.equal(app.calls.fetch.length, 1);
    assert.equal(app.calls.fetch[0].request, req);
    assert.equal(app.calls.fetch[0].options.cache, "no-store");
    assert.equal(app.calls.match.length, 0);
    assert.equal(app.cached(CACHE, req).body, "fresh " + file);
    assert.notEqual(app.cached(CACHE, req), fresh, "stores a clone of the network response");
  });

  test(file + " falls back to the cached script when the network is offline", async () => {
    const cached = response("offline " + file);
    const app = worker({
      initialCaches: { [CACHE]: { ["./" + file]: cached } },
      fetchImpl: async () => { throw new TypeError("Failed to fetch"); }
    });
    const req = request(file);
    const result = await app.dispatch("fetch", req);
    assert.equal(result.response, cached);
    assert.equal(app.calls.fetch.length, 1);
    assert.equal(app.calls.fetch[0].options.cache, "no-store");
    assert.deepEqual(app.calls.match, [req]);
    assert.equal(app.calls.put.length, 0);
  });
}

test("online navigation refreshes index.html from the network", async () => {
  const fresh = response("<html>version 1.7.0</html>");
  const app = worker({
    initialCaches: { [CACHE]: { "./index.html": response("old page") } },
    fetchImpl: async () => fresh
  });
  const req = request("?screen=projects", { mode: "navigate" });
  const result = await app.dispatch("fetch", req);
  assert.equal(result.response, fresh);
  assert.equal(app.calls.fetch[0].request, req);
  assert.equal(app.calls.fetch[0].options.cache, "no-store");
  assert.equal(app.calls.match.length, 0);
  assert.equal(app.calls.put.length, 1);
  assert.equal(app.calls.put[0].request, "./index.html");
  assert.equal(app.cached(CACHE, "./index.html").body, fresh.body);
  assert.notEqual(app.cached(CACHE, "./index.html"), fresh);
});

test("offline navigation returns the previously cached index.html", async () => {
  const cached = response("<html>cached page</html>");
  const app = worker({
    initialCaches: { [CACHE]: { "./index.html": cached } },
    fetchImpl: async () => { throw new TypeError("Failed to fetch"); }
  });
  const result = await app.dispatch("fetch", request("", { mode: "navigate" }));
  assert.equal(result.response, cached);
  assert.deepEqual(app.calls.match, ["./index.html"]);
  assert.equal(app.calls.put.length, 0);
});

test("POST calls for user data and authentication bypass the worker entirely", async () => {
  const app = worker();
  for (const url of [
    "https://account.supabase.co/rest/v1/rpc/save_my_app_state",
    "https://account.supabase.co/rest/v1/rpc/get_my_app_state",
    "https://account.supabase.co/auth/v1/token?grant_type=password",
    "https://account.supabase.co/auth/v1/logout"
  ]) {
    const result = await app.dispatch("fetch", request(url, { method: "POST" }));
    assert.equal(result.intercepted, false);
    assert.equal(result.response, undefined);
  }
  assert.equal(app.calls.fetch.length, 0);
  assert.equal(app.calls.open.length, 0);
  assert.equal(app.calls.put.length, 0);
  assert.equal(app.calls.match.length, 0);
});

test("other non-GET mutations never enter the worker cache", async () => {
  const app = worker();
  for (const method of ["PUT", "PATCH", "DELETE"]) {
    const result = await app.dispatch("fetch", request("https://account.supabase.co/auth/v1/user", { method }));
    assert.equal(result.intercepted, false);
  }
  assert.equal(app.calls.fetch.length, 0);
  assert.equal(app.calls.put.length, 0);
  assert.equal(app.calls.match.length, 0);
});
