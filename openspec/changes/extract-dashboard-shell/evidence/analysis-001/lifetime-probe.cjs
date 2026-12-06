/* Isolated source-derived probe; framework DI/reactivity and HTTP are synthetic.
 * Run from repository root with: node openspec/changes/extract-dashboard-shell/evidence/analysis-001/lifetime-probe.cjs
 * No server, personal data, browser, or product-file edits are used.
 */
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const ts = require(path.resolve('dashboard/node_modules/typescript'));

function loadSource(file, dependencies) {
  const module = { exports: {} };
  const javascript = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, experimentalDecorators: true },
  }).outputText;
  vm.runInNewContext(javascript, {
    module, exports: module.exports, URL, URLSearchParams, console,
    require: (id) => {
      if (!(id in dependencies)) throw new Error('Unmocked dependency: ' + id);
      return dependencies[id];
    },
  }, { filename: file });
  return module.exports;
}

(async () => {
  const values = { timezone: 'UTC', ready: false, startupRetrying: false, sessionDisposed: false };
  const postDisposalWrites = [];
  let probeStarted;
  const started = new Promise((resolve) => { probeStarted = resolve; });
  let completeProbe;
  const probe = new Promise((resolve) => { completeProbe = resolve; });
  const write = (fields) => {
    Object.assign(values, fields);
    if (values.sessionDisposed) postDisposalWrites.push(JSON.parse(JSON.stringify(fields)));
  };
  const core = { Injectable: () => (target) => target, inject: () => ({}), computed: (fn) => fn };
  const api = {
    ApiError: class ApiError extends Error {},
    api: async (operation) => {
      if (operation === 'catalog') return { repositories: [], changes: [], sources: [] };
      if (operation === 'state') return { schemaVersion: 1, history: { timezone: 'Europe/Warsaw', ticket: 'SYNTHETIC' } };
      if (operation === 'info') return { timezone: 'UTC' };
      if (operation === 'timeline') { probeStarted(); return probe; }
      throw new Error('Unexpected request: ' + operation);
    },
    localDate: () => '2026-12-06',
    addDays: (day) => day,
    boundary: (day) => day + 'T00:00:00Z',
  };
  const range = {
    validTimezone: () => true,
    normalizeRange: () => ({ kind: 'relative', days: 30 }),
    effectiveRange: () => ({ from: '2026-11-07', to: '2026-12-06' }),
  };
  const store = new Proxy({
    selectedRepos: () => [], timezone: () => values.timezone,
    ready: () => values.ready, sessionDisposed: () => values.sessionDisposed,
    now: () => new Date('2026-12-06T12:00:00Z'), historyFocusedDay: () => null,
    historyRange: () => ({ kind: 'relative', days: 30 }), theme: () => 'dark',
    setTimezone: (value) => write({ timezone: value }),
    setReady: (value) => write({ ready: value }),
    setStartupRetrying: (value) => write({ startupRetrying: value }),
    reportError: (error) => { throw error; },
  }, { get: (target, key) => key in target ? target[key] : () => {} });
  const signals = {
    type: () => ({}), patchState: (_store, fields) => write(fields),
    withState: (state) => ({ state }), withMethods: (factory) => ({ factory }),
    withComputed: () => ({}), withHooks: () => ({}), signalStoreFeature: (...parts) => parts,
  };
  const history = loadSource('dashboard/src/state/with-history.ts', {
    '@angular/core': core, '@ngrx/signals': signals,
    '../api': api, '../range': range, './newest-loads': {},
  });
  const historyFeature = history.withHistory();
  Object.assign(store, historyFeature.find((part) => part.factory).factory(store, {}));
  const router = { events: { subscribe: () => ({ unsubscribe() {} }) } };
  const live = {};
  const routerToken = {}, storeToken = {}, liveToken = {};
  core.inject = (token) => token === routerToken ? router : token === storeToken ? store : live;
  const { DashboardCoordinator } = loadSource('dashboard/src/dashboard-coordinator.ts', {
    '@angular/core': core, '@angular/router': { Router: routerToken, NavigationEnd: class {} },
    './api': api, './state/app-store': { AppStore: storeToken },
    './state/live-sync': { LiveSyncService: liveToken }, './range': range,
  });
  const coordinator = new DashboardCoordinator();
  coordinator.attach({ readLaunchLocation: () => ({ hash: '', pathname: '/ongoing', search: '' }), applyTheme() {} });
  const startup = coordinator.start();
  await started;
  values.sessionDisposed = true;
  coordinator.dispose();
  postDisposalWrites.length = 0;
  const before = { timezone: values.timezone, ready: values.ready };
  completeProbe({ rows: [] });
  await startup;
  assert.equal(before.timezone, 'UTC');
  assert.equal(values.timezone, 'Europe/Warsaw');
  assert.equal(values.ready, false);
  assert(postDisposalWrites.some((fields) => fields.historyTicket === 'SYNTHETIC'));
  console.log(JSON.stringify({ probe: 'startup saved-zone response after disposal', before, after: { timezone: values.timezone, ready: values.ready }, postDisposalWrites }, null, 2));
})().catch((error) => { console.error(error.message); process.exitCode = 1; });
