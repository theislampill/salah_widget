'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { readFileSync } = require('node:fs');
const { createRequire } = require('node:module');
const { PassThrough } = require('node:stream');
const vm = require('node:vm');
const { setImmediate: turn } = require('node:timers/promises');

const proxy = 'http://127.0.0.1:8310';
const response = { headers: { 'content-type': 'text/css' }, body: '@font-face{}' };

function lifecycleDouble(hooks) {
  const { pageLifecycle } = require('./r003c-fan-lifecycle.cjs');
  return { pageLifecycle: options => pageLifecycle({ ...options, timeoutMs: hooks.timeoutMs }) };
}

function loadAdapter(file, doubles, globals = {}) {
  const filename = require.resolve('./' + file);
  const load = createRequire(filename);
  const module = { exports: {} };
  vm.runInNewContext(readFileSync(filename, 'utf8'), {
    module, require: name => doubles[name] ?? load(name), Buffer,
    process: { env: { R003C_CHROMIUM: 'test-double' } }, setTimeout, clearTimeout, ...globals
  }, { filename });
  return module.exports;
}

// These doubles control protocol delivery and cleanup. An evaluate reply is
// only a sentinel for the moment the caller finished observing the page.
async function chromiumFixture(hooks) {
  const input = new EventEmitter();
  const output = new EventEmitter();
  output.setEncoding = () => output;
  const child = new EventEmitter();
  const stderr = new EventEmitter();
  stderr.setEncoding = () => stderr;
  child.stdio = [null, null, stderr, input, output];
  child.pid = 43210;
  function exitProcess(code, signal) {
    child.emit('exit', code, signal);
    child.emit('close', code, signal);
  }
  child.kill = () => exitProcess(null, 'SIGTERM');
  const frame = message => output.emit('data', JSON.stringify(message) + '\0');
  const deadlines = new Set();
  let contexts = 0;
  let disposals = 0;
  let pageEnabled = false;
  function emit(url, networkId) {
    frame({ method: 'Fetch.requestPaused', sessionId: 'session-' + contexts,
      params: { requestId: url, request: { url }, networkId } });
  }
  function frameEvent(method, params) {
    frame({ method, sessionId: 'session-' + contexts, params });
  }
  input.write = bytes => {
    const { id, method, params } = JSON.parse(bytes.slice(0, -1));
    queueMicrotask(async () => {
      let result = {};
      try {
        switch (method) {
        case 'Browser.close': await hooks.closeCommand?.(); break;
        case 'Browser.getVersion': result = { product: 'pipe double' }; break;
        case 'Target.createBrowserContext': result = { browserContextId: 'context-' + ++contexts }; break;
        case 'Target.createTarget': result = { targetId: 'target-' + contexts }; break;
        case 'Target.attachToTarget': result = { sessionId: 'session-' + contexts }; break;
        case 'Emulation.setTimezoneOverride': await hooks.setup?.(); break;
        case 'Page.enable': pageEnabled = true; break;
        case 'Page.navigate':
          assert.ok(pageEnabled);
          result = await hooks.navigate?.(params.url) ?? { frameId: 'main', loaderId: 'entry' };
          break;
        case 'Runtime.evaluate':
          result = { result: { value: await hooks.evaluate?.() ?? 'observed' } };
          break;
        case 'Fetch.fulfillRequest':
          if (hooks.dropFulfillment === params.requestId) return;
          await hooks.fulfill?.(params.requestId);
          break;
        case 'Target.disposeBrowserContext':
          disposals++;
          await hooks.dispose?.();
          break;
        }
        frame({ id, result });
        if (method === 'Browser.close') {
          const [code, signal] = await hooks.exitStatus?.() ?? [0, null];
          exitProcess(code, signal);
        }
      } catch (error) {
        frame({ id, error: { message: error.message } });
      }
    });
  };
  const adapter = loadAdapter('r003c-chromium.cjs', {
    './r003c-fan-lifecycle.cjs': lifecycleDouble(hooks),
    'node:child_process': { spawn: () => child }, 'node:fs': { existsSync: () => true }
  }, {
    setTimeout(callback, ms) {
      if (ms !== 12000) return setTimeout(callback, ms);
      deadlines.add(callback);
      return callback;
    },
    clearTimeout(handle) { if (!deadlines.delete(handle)) clearTimeout(handle); }
  });
  const browser = await adapter.launch('profile', proxy);
  return { browser, emit, contexts: () => contexts, disposals: () => disposals,
    commit(frame = { id: 'main', loaderId: 'entry' }) {
      frameEvent('Page.frameNavigated', { frame });
    },
    sameDocument(frameId, url) { frameEvent('Page.navigatedWithinDocument', { frameId, url }); },
    start(url, correlated = true) {
      frame({ method: 'Network.requestWillBeSent', sessionId: 'session-' + contexts,
        params: { requestId: 'network-' + url, request: { url } } });
      emit(url, correlated ? 'network-' + url : undefined);
    },
    finish(url, reason) {
      frame({ method: reason ? 'Network.loadingFailed' : 'Network.loadingFinished', sessionId: 'session-' + contexts,
        params: { requestId: 'network-' + url, errorText: reason } });
    },
    expireOnlyDeadline() {
      assert.equal(deadlines.size, 1, 'exactly one driver deadline is outstanding');
      for (const callback of deadlines) callback();
      deadlines.clear();
    },
    stderr: text => stderr.emit('data', text),
    pipeError: error => output.emit('error', error) };
}

async function playwrightFixture(hooks) {
  let handler;
  let events;
  const requests = new Map();
  let contexts = 0;
  let disposals = 0;
  const browserDouble = Object.assign(new EventEmitter(), {
    version: () => 'playwright double', async close() {},
    async newContext() {
      contexts++;
      events = new EventEmitter();
      return Object.assign(events, {
        async route(pattern, callback) { handler = callback; },
        async routeWebSocket() {},
        async newPage() {
          await hooks.setup?.();
          return { goto: async url => hooks.navigate?.(url),
            evaluate: async () => await hooks.evaluate?.() ?? 'observed' };
        },
        async close() { disposals++; await hooks.dispose?.(); }
      });
    }
  });
  const adapter = loadAdapter('r003c-fan-playwright.cjs', {
    './r003c-fan-lifecycle.cjs': lifecycleDouble(hooks),
    ...(hooks.startup ? { './r003c-firefox-startup.cjs': hooks.startup } : {}),
    playwright: { firefox: { executablePath: () => '/fixture/firefox',
      launch: async options => { hooks.launched?.(options); return browserDouble; } } }
  });
  const browser = await adapter.launch('firefox', proxy, {scratch:hooks.scratch,onDiagnostic:hooks.onDiagnostic});
  return { browser, contexts: () => contexts, disposals: () => disposals,
    disconnect: () => browserDouble.emit('disconnected'),
    start(url) {
      const request = { url: () => url, resourceType: () => 'script' };
      requests.set(url, request);
      events.emit('request', request);
      return handler({ request: () => request, continue: async () => {}, abort: async () => {},
        fulfill: () => hooks.fulfill?.(url) });
    },
    finish(url, reason) {
      const request = requests.get(url);
      request.failure = () => ({ errorText: reason });
      events.emit(reason ? 'requestfailed' : 'requestfinished', request);
      requests.delete(url);
    },
    emit(url) {
      const request = { url: () => url };
      return handler({ request: () => request, fulfill: () => hooks.fulfill?.(url) })
        .finally(() => events.emit('requestfinished', request));
    } };
}

function hasCauses(...messages) {
  return error => {
    assert.equal(error.name, 'AggregateError');
    const causes = error.errors.map(cause => cause.message);
    assert.equal(causes.length, messages.length, causes.join('\n'));
    for (const message of messages) assert.ok(causes.some(cause => cause.includes(message)), causes.join('\n'));
    return true;
  };
}

for (const commitFirst of [true, false]) {
  test('Chromium awaits a matching main-frame commit ' + (commitFirst ? 'before' : 'after') + ' navigation reply', async () => {
    const ack = Promise.withResolvers();
    const fixture = await chromiumFixture({ navigate: () => ack.promise });
    try {
      const page = await fixture.browser.page(() => true);
      let navigated = false;
      const navigation = page.goto(proxy + '/index.html').then(() => { navigated = true; });
      await turn();
      if (commitFirst) fixture.commit();
      ack.resolve({ frameId: 'main', loaderId: 'entry' });
      if (!commitFirst) {
        fixture.commit({ id: 'main', loaderId: 'stale' });
        fixture.commit({ id: 'other', loaderId: 'entry' });
        fixture.commit({ id: 'main', parentId: 'parent', loaderId: 'entry' });
        await turn();
        assert.equal(navigated, false);
        fixture.commit();
      }
      await navigation;
      assert.equal(await page.evaluate(() => true), 'observed');
      await page.close();
    } finally { await fixture.browser.close(); }
  });
}

test('Chromium same-document navigation requires the matching frame and requested URL', async () => {
  const fixture = await chromiumFixture({ navigate: () => ({ frameId: 'main' }) });
  try {
    const page = await fixture.browser.page(() => true);
    const url = proxy + '/index.html#phase';
    let navigated = false;
    const navigation = page.goto(url).then(() => { navigated = true; });
    await turn();
    fixture.sameDocument('main', url + '-wrong');
    fixture.sameDocument('child', url);
    await turn();
    assert.equal(navigated, false);
    fixture.sameDocument('main', url);
    await navigation;
    await page.close();
  } finally { await fixture.browser.close(); }
});

test('Chromium retains a missing navigation commit as a bounded sample failure', async () => {
  const fixture = await chromiumFixture({});
  try {
    const page = await fixture.browser.page(() => true);
    const url = proxy + '/index.html';
    const navigation = page.goto(url);
    await turn();
    fixture.expireOnlyDeadline();
    await assert.rejects(navigation, /timeout waiting for navigation commit/);
    await assert.rejects(page.close(), hasCauses('timeout waiting for navigation commit: ' + url));
    assert.equal(fixture.disposals(), 1);
  } finally { await fixture.browser.close(); }
});

test('a dropped Chromium font fulfillment reply after the last observation rejects page settlement', async () => {
  const gate = Promise.withResolvers();
  const font = 'https://fonts.googleapis.com/css2';
  const fixture = await chromiumFixture({ dropFulfillment: font });
  const { browser } = fixture;
  try {
    const page = await browser.page(async () => { await gate.promise; return response; });
    fixture.emit(font);
    assert.equal(await page.evaluate(() => 1), 'observed');
    assert.equal(await page.evaluate(() => 2), 'observed');
    gate.resolve();
    const closing = page.close();
    await turn();
    assert.equal(fixture.disposals(), 0, 'font protocol reply is still outstanding');
    fixture.expireOnlyDeadline();
    await assert.rejects(closing, hasCauses('Chromium protocol timeout: Fetch.fulfillRequest'));
    assert.equal(page.close(), closing);
    assert.equal(fixture.disposals(), 1);
    const next = await browser.page(() => false);
    await next.close();
    assert.equal(fixture.disposals(), 2);
  } finally { await browser.close(); }
});

test('Chromium tracks network events independently of an optional interception networkId', async () => {
  const fixture = await chromiumFixture({});
  try {
    const page = await fixture.browser.page(() => true);
    fixture.emit('http://127.0.0.1/uncorrelated');
    fixture.start('http://127.0.0.1/also-uncorrelated', false);
    assert.equal(await page.evaluate(() => 1), 'observed');
    const closing = page.close();
    await turn();
    assert.equal(fixture.disposals(), 0);
    fixture.finish('http://127.0.0.1/also-uncorrelated');
    await closing;
    assert.equal(fixture.disposals(), 1);
  } finally { await fixture.browser.close(); }
});

for (const [name, makeFixture] of [['Chromium', chromiumFixture], ['Playwright', playwrightFixture]]) {
  test(name + ' waits for a continued response to finish after the interception ack', async () => {
    const fixture = await makeFixture({});
    try {
      const page = await fixture.browser.page(() => true);
      fixture.start('local-module');
      assert.equal(await page.evaluate(() => 1), 'observed');
      const closing = page.close();
      await turn();
      assert.equal(fixture.disposals(), 0);
      fixture.finish('local-module');
      await closing;
      assert.equal(fixture.disposals(), 1);
    } finally { await fixture.browser.close(); }
  });

  test(name + ' retains failed and canceled active requests across context disposal', async () => {
    const fixture = await makeFixture({ dispose() { fixture.start('during-dispose'); } });
    try {
      const page = await fixture.browser.page(url => url !== 'deliberate-refusal');
      for (const url of ['deliberate-refusal', 'partially-delivered', 'canceled']) fixture.start(url);
      assert.equal(await page.evaluate(() => 1), 'observed');
      await turn();
      const closing = page.close();
      fixture.finish('deliberate-refusal', 'blocked by client');
      fixture.finish('partially-delivered', 'connection reset');
      fixture.finish('canceled', 'load canceled by engine');
      await turn();
      assert.equal(fixture.disposals(), 1);
      fixture.finish('during-dispose', 'body truncated');
      await assert.rejects(closing, hasCauses('connection reset', 'load canceled by engine', 'body truncated'));
    } finally { await fixture.browser.close(); }
  });

  test(name + ' bounds an absent request completion and rejects reuse after unsettled disposal', async () => {
    const fixture = await makeFixture({ timeoutMs: 50 });
    try {
      const page = await fixture.browser.page(() => true);
      fixture.start('never-finished');
      assert.equal(await page.evaluate(() => 1), 'observed');
      let failure;
      await assert.rejects(page.close(), error => {
        failure = error;
        return hasCauses('before disposal: never-finished', 'after disposal: never-finished')(error);
      });
      assert.equal(fixture.disposals(), 1);
      await assert.rejects(fixture.browser.page(() => true), error => error === failure);
      assert.equal(fixture.contexts(), 1);
    } finally { await fixture.browser.close(); }
  });

  test(name + ' drains routes arriving during settlement and disposal, then detaches', async () => {
    const gates = new Map(['first', 'second', 'during disposal', 'after disposal']
      .map(key => [key, Promise.withResolvers()]));
    const started = [];
    const hooks = {
      fulfill: async key => {
        started.push(key);
        await gates.get(key).promise;
        if (key !== 'first') throw new Error('rejected ' + key);
      },
      dispose() { fixture.emit('during disposal'); }
    };
    const fixture = await makeFixture(hooks);
    try {
      const page = await fixture.browser.page(() => response);
      fixture.emit('first');
      const closing = page.close();
      await turn();
      fixture.emit('second');
      gates.get('first').resolve();
      await turn();
      assert.equal(fixture.disposals(), 0, 'the second route joined the first drain');
      gates.get('second').resolve();
      await turn();
      assert.equal(fixture.disposals(), 1);
      assert.deepEqual(started, ['first', 'second', 'during disposal']);
      fixture.emit('after disposal');
      gates.get('during disposal').resolve();
      await turn();
      gates.get('after disposal').resolve();
      await assert.rejects(closing, hasCauses('rejected second', 'rejected during disposal', 'rejected after disposal'));
      assert.equal(page.close(), closing);
      fixture.emit('stale');
      await turn();
      assert.equal(started.includes('stale'), false);
      delete hooks.dispose;
      const next = await fixture.browser.page(() => response);
      await next.close();
      assert.equal(fixture.disposals(), 2);
    } finally { await fixture.browser.close(); }
  });

  test(name + ' releases a parked setup route and preserves setup, route and disposal errors', async () => {
    const gate = Promise.withResolvers();
    let routed = 0;
    const fixture = await makeFixture({
      setup() { fixture.emit('font'); throw new Error('failed setup'); },
      fulfill() { throw new Error('failed parked fulfillment'); },
      dispose() { throw new Error('failed disposal'); }
    });
    try {
      let failure;
      await assert.rejects(fixture.browser.page(async () => {
        routed++;
        await gate.promise;
        return response;
      }, () => gate.resolve()), error => {
        failure = error;
        return hasCauses('failed setup', 'failed parked fulfillment', 'failed disposal')(error);
      });
      fixture.emit('stale');
      await turn();
      assert.equal(routed, 1);
      await assert.rejects(fixture.browser.page(() => false), error => error === failure);
      assert.equal(fixture.contexts(), 1);
      assert.equal(fixture.disposals(), 1);
    } finally { await fixture.browser.close(); }
  });

  test(name + ' retains a rejected evaluation, a later route failure and failed disposal', async () => {
    const fixture = await makeFixture({
      evaluate() { throw new Error('failed evaluation'); },
      dispose() { throw new Error('failed disposal'); }
    });
    try {
      const page = await fixture.browser.page(() => { throw new Error('failed route'); });
      await assert.rejects(page.evaluate(() => 1), /failed evaluation/);
      fixture.emit('late');
      let failure;
      await assert.rejects(page.close(), error => {
        failure = error;
        return hasCauses('failed evaluation', 'failed route', 'failed disposal')(error);
      });
      await assert.rejects(fixture.browser.page(() => false), error => error === failure);
      assert.equal(fixture.disposals(), 1);
    } finally { await fixture.browser.close(); }
  });
}

test('Chromium shutdown waits for a zero process exit after the close acknowledgement', async () => {
  const status = Promise.withResolvers();
  const fixture = await chromiumFixture({ exitStatus: () => status.promise });
  let finished = false;
  const closed = fixture.browser.close().then(() => { finished = true; });
  await turn();
  assert.equal(finished, false);
  status.resolve([0, null]);
  await closed;
  assert.equal(finished, true);
});

for (const [status, reason] of [
  [[1, null], 'Chromium exited with code 1'],
  [[null, 'SIGKILL'], 'Chromium exited on signal SIGKILL']
]) {
  test('Chromium rejects acknowledged shutdown when ' + reason, async () => {
    const fixture = await chromiumFixture({ exitStatus: () => status });
    await assert.rejects(fixture.browser.close(), { message: reason });
  });
}

test('Chromium retains both a rejected Browser.close and the process termination signal', async () => {
  const fixture = await chromiumFixture({ closeCommand() { throw new Error('close denied'); } });
  const closing = fixture.browser.close();
  await assert.rejects(closing, hasCauses('Browser.close: close denied', 'Chromium exited on signal SIGTERM'));
  assert.equal(fixture.browser.close(), closing);
});

test('an idle Chromium pipe error survives a successful evaluation and prevents engine reuse', async () => {
  const fixture = await chromiumFixture({});
  const page = await fixture.browser.page(() => response);
  assert.equal(await page.evaluate(() => 0), 'observed');
  fixture.pipeError(new Error('broken pipe'));
  await assert.rejects(page.close(), hasCauses('broken pipe'));
  await assert.rejects(fixture.browser.page(() => response), /broken pipe/);
  await assert.rejects(fixture.browser.close(), /broken pipe/);
});

function typedLifecycle(hooks = {}) {
  const { pageLifecycle } = require('./r003c-fan-lifecycle.cjs');
  const state = { disposals: 0, poisoned: [] };
  const lifecycle = pageLifecycle({ driver: 'typed control', owner: 'context-A',
    origin: 'http://127.0.0.1:8310', timeoutMs: 25,
    async dispose() { state.disposals++; await hooks.dispose?.(); },
    poison(error) { state.poisoned.push(error); }
  });
  return { lifecycle, state };
}

test('an in-origin blob stays provisional until its own context disposal acknowledges cancellation', async () => {
  const acknowledgement = Promise.withResolvers();
  const { lifecycle, state } = typedLifecycle({ dispose: () => acknowledgement.promise });
  lifecycle.requestStarted('blob-1', 'blob:http://127.0.0.1:8310/local-worker',
    { owner: 'context-A', resourceType: 'script' });
  let settled = false;
  const closing = lifecycle.close().then(() => { settled = true; });
  closing.catch(() => {});
  try {
    await turn();
    assert.equal(state.disposals, 1, 'local blob lifetime is owned by context disposal');
    assert.equal(settled, false, 'unacknowledged teardown cannot credit the sample');
  } finally { acknowledgement.resolve(); }
  await closing;
  const trace = lifecycle.diagnostics();
  const acknowledged = trace.events.findIndex(event => event.event === 'disposal-acknowledged');
  const cancelled = trace.events.findIndex(event => event.event === 'request-cancelled-by-disposal');
  assert.ok(acknowledged >= 0 && cancelled > acknowledged);
  assert.equal(trace.events[cancelled].owner, 'context-A');
  assert.equal(trace.events[cancelled].resourceType, 'script');
  assert.equal(trace.events[cancelled].networkId, 'blob-1');
  assert.equal(trace.pendingRequests.length, 0);
});

test('a late in-origin blob is explicitly cancelled after disposal while late HTTP still needs its terminal event', async () => {
  const { lifecycle } = typedLifecycle({ dispose() {
    lifecycle.requestStarted('blob-late', 'blob:http://127.0.0.1:8310/late-worker', { owner:'context-A',resourceType:'script' });
    lifecycle.requestStarted('http-late', 'http://127.0.0.1:8310/fixture.ttf', { owner:'context-A',resourceType:'font' });
  } });
  const closing = lifecycle.close();
  await assert.rejects(closing, /after disposal: http:\/\/127\.0\.0\.1:8310\/fixture\.ttf/);
  const trace = lifecycle.diagnostics();
  assert.ok(trace.events.some(event => event.event === 'request-cancelled-by-disposal' && event.networkId === 'blob-late'));
  assert.ok(trace.pendingRequests.some(request => request.networkId === 'http-late'));
  assert.ok(!trace.pendingRequests.some(request => request.networkId === 'blob-late'));
});

test('a blob loading failure while the context is live remains a sample failure', async () => {
  const { lifecycle } = typedLifecycle();
  lifecycle.requestStarted('blob-failed', 'blob:http://127.0.0.1:8310/broken-worker', { owner:'context-A',resourceType:'script' });
  lifecycle.requestEnded('blob-failed', 'worker source unavailable');
  await assert.rejects(lifecycle.close(), /worker source unavailable/);
  const trace = lifecycle.diagnostics();
  assert.ok(trace.events.some(event => event.event === 'request-failed' && event.networkId === 'blob-failed'));
  assert.ok(!trace.events.some(event => event.event === 'request-cancelled-by-disposal'));
});

for (const [name, url, owner] of [
  ['another origin', 'blob:http://127.0.0.1:9999/worker', 'context-A'],
  ['another context', 'blob:http://127.0.0.1:8310/worker', 'context-B'],
  ['an ordinary HTTP response', 'http://127.0.0.1:8310/fixture.ttf', 'context-A']
]) {
  test('confirmed disposal does not cancel ' + name, async () => {
    const { lifecycle, state } = typedLifecycle();
    lifecycle.requestStarted('unresolved', url, { owner,resourceType:'script' });
    await assert.rejects(lifecycle.close(), error => {
      assert.match(error.message, /before disposal/);
      assert.match(error.message, /after disposal/);
      assert.ok(error.diagnostics.pendingRequests.some(request => request.networkId === 'unresolved'));
      return true;
    });
    assert.equal(state.disposals, 1);
    assert.ok(state.poisoned.length > 0);
  });
}

test('a missing context-close acknowledgement cannot cancel its pending local blob', async () => {
  const { lifecycle, state } = typedLifecycle({ dispose: () => new Promise(() => {}) });
  lifecycle.requestStarted('local', 'blob:http://127.0.0.1:8310/worker', { owner:'context-A',resourceType:'script' });
  await assert.rejects(lifecycle.close(), error => {
    assert.match(error.message, /disposing context/);
    assert.match(error.message, /after disposal/);
    assert.ok(!error.diagnostics.events.some(event => event.event === 'request-cancelled-by-disposal'));
    return true;
  });
  assert.ok(state.poisoned.length > 0);
});

for (const [name, makeFixture] of [['Chromium', chromiumFixture], ['Playwright', playwrightFixture]]) {
  test(name + ' binds blob cancellation and route diagnostics to its admitted navigation and context', async () => {
    const fixture = await makeFixture({ timeoutMs: 25 });
    try {
      const page = await fixture.browser.page(() => true);
      const navigation = page.goto(proxy + '/index.html');
      if (fixture.commit) { await turn(); fixture.commit(); }
      await navigation;
      fixture.start('blob:' + proxy + '/worker');
      await turn();
      await page.close();
      const trace = page.diagnostics();
      assert.equal(trace.origin, proxy);
      assert.ok(trace.owner);
      assert.equal(trace.pendingRequests.length, 0);
      const cancellation = trace.events.find(event => event.event === 'request-cancelled-by-disposal');
      assert.equal(cancellation.owner, trace.owner);
      assert.equal(cancellation.url, 'blob:' + proxy + '/worker');
      assert.equal(cancellation.routeOutcome, 'continued');
      assert.ok(trace.events.some(event => event.event === 'route-continued'));
    } finally { await fixture.browser.close(); }
  });
}

test('Chromium identity retains its selected executable, process, profile and drained stderr tail', async () => {
  const fixture = await chromiumFixture({});
  try {
    fixture.stderr('native service diagnostic\n');
    assert.equal(fixture.browser.identity.executable, 'test-double');
    assert.equal(fixture.browser.identity.selectedBy, 'R003C_CHROMIUM');
    assert.equal(fixture.browser.identity.pid, 43210);
    assert.equal(fixture.browser.identity.profile, 'profile');
    assert.match(fixture.browser.identity.stderrTail, /native service diagnostic/);
  } finally { await fixture.browser.close(); }
});

function chromiumVersionFixture(version, replyPipe) {
  const child = new EventEmitter();
  const input = new EventEmitter();
  const output = replyPipe ?? new EventEmitter();
  const diagnostics = [];
  const methods = [];
  let deadline;
  let kills = 0;
  child.pid = 123;
  child.stdio = [null, null, null, input, output];
  if (!replyPipe) output.setEncoding = () => output;
  const data = bytes => replyPipe ? replyPipe.write(bytes) : output.emit('data', bytes);
  const frame = message => data(JSON.stringify(message) + '\0');
  const exit = (code, signal) => {
    if (replyPipe) replyPipe.destroy();
    else output.emit('end');
    child.emit('exit', code, signal);
    child.emit('close', code, signal);
  };
  child.kill = () => { kills++; exit(null, 'SIGTERM'); };
  input.write = (bytes, callback = () => {}) => {
    assert.equal(bytes.at(-1), '\0');
    const { id, method } = JSON.parse(bytes.slice(0, -1));
    methods.push(method);
    queueMicrotask(() => {
      if (method === 'Browser.getVersion') {
        version({ id, callback, data, frame, end: () => output.emit('end'),
          readError: error => output.emit('error', error), expire: () => deadline?.() });
      } else {
        assert.equal(method, 'Browser.close');
        frame({ id, result: {} });
        exit(0, null);
      }
    });
  };
  const adapter = loadAdapter('r003c-chromium.cjs', {
    'node:child_process': { spawn: () => child }, 'node:fs': { existsSync: () => true }
  }, {
    setTimeout(callback, ms) {
      if (ms !== 12000) return setTimeout(callback, ms);
      deadline = callback;
      return callback;
    },
    clearTimeout(handle) {
      if (handle === deadline) deadline = undefined;
      else clearTimeout(handle);
    }
  });
  return { launched: adapter.launch('profile', proxy, { onDiagnostic: row => diagnostics.push(row) }),
    diagnostics, methods, kills: () => kills };
}

test('Chromium startup distinguishes unrelated frames from a matching split version reply', async () => {
  const fixture = chromiumVersionFixture(({ id, callback, data, frame }) => {
    callback();
    frame({ id: id + 10, result: {} });
    const version = JSON.stringify({ id, result: { product: 'Chrome/version-fixture' } });
    data(version.slice(0, 6));
    data(version.slice(6) + '\0');
  });
  const browser = await fixture.launched;
  try {
    const reading = browser.identity.versionHandshake;
    assert.ok(reading, 'startup evidence is required');
    assert.equal(browser.product, 'Chrome/version-fixture');
    assert.equal(reading.requestId, 1);
    assert.equal(reading.outcome, 'ready');
    assert.equal(reading.replyFrames, 2);
    assert.equal(reading.unmatchedReplies, 1);
    assert.ok(reading.replyChars > 0);
    assert.ok(Number.isFinite(reading.writeCompletedMs));
    assert.ok(Number.isFinite(reading.matchedReplyMs));
  } finally { await browser.close(); }
  assert.equal(browser.identity.versionHandshake.readEndedMs, null, 'ordinary close cannot change startup evidence');
});

test('Chromium startup admits a matching reply on an intact real FD4 stream', async () => {
  const replyPipe = new PassThrough();
  const fixture = chromiumVersionFixture(({ id, callback, frame }) => {
    callback();
    frame({ id, result:{ product:'Chrome/version-fixture' } });
  }, replyPipe);
  const browser = await fixture.launched;
  try {
    assert.equal(replyPipe.readable, true);
    assert.equal(replyPipe.destroyed, false);
    assert.equal(browser.identity.versionHandshake.outcome, 'ready');
    assert.ok(fixture.diagnostics.some(row => row.event === 'launched'));
  } finally { await browser.close(); }
});

test('Chromium startup rejects real FD4 destruction after a matching reply without EOF', async () => {
  const replyPipe = new PassThrough();
  let ended = false;
  replyPipe.on('end', () => { ended = true; });
  const fixture = chromiumVersionFixture(({ id, callback, frame }) => {
    callback();
    frame({ id, result:{ product:'Chrome/version-fixture' } });
    replyPipe.destroy();
  }, replyPipe);
  await assert.rejects(fixture.launched, error => {
    assert.match(error.message, /reply pipe (destroyed|closed) before Browser.getVersion admission/);
    const reading = error.browserIdentity.versionHandshake;
    assert.equal(reading.outcome, 'failed');
    assert.ok(Number.isFinite(reading.matchedReplyMs));
    assert.equal(reading.readEndedMs, null);
    assert.ok(['destroyed', 'closed'].includes(reading.readTerminal));
    return true;
  });
  assert.equal(ended, false);
  assert.equal(replyPipe.destroyed, true);
  assert.equal(replyPipe.readable, false);
  assert.deepEqual(fixture.methods, ['Browser.getVersion']);
  assert.equal(fixture.kills(), 1);
  assert.ok(!fixture.diagnostics.some(row => row.event === 'launched'));
});

for (const [name, drive, expected, fields] of [
  ['successful local write with no reply', ({ callback, expire }) => { callback(); expire(); },
    /Chromium protocol timeout: Browser.getVersion/, { replyChars:0, replyFrames:0, readEndedMs:null, writeError:null }],
  ['local write callback error', ({ callback, expire }) => {
    callback(Object.assign(new Error('seeded FD3 write error'), { code:'EPIPE' })); expire();
  }, /seeded FD3 write error/, { writeError:'EPIPE', replyFrames:0, readEndedMs:null, readTerminal:null }],
  ['reply stream error followed by EOF', ({ callback, readError, end }) => {
    callback(); readError(Object.assign(new Error('seeded FD4 read error'), { code:'EIO' })); end();
  }, /seeded FD4 read error/, { writeError:null, readError:'EIO', replyFrames:0, readTerminal:'error' }],
  ['reply EOF with a partial frame', ({ callback, data, end, expire }) => {
    callback(); data('{"id":'); end(); expire();
  }, /reply pipe ended before Browser.getVersion/, { replyChars:6, replyFrames:0, matchedReplyMs:null, readTerminal:'ended' }],
  ['reply EOF immediately after a matching frame', ({ id, callback, frame, end }) => {
    callback(); frame({ id, result:{ product:'Chrome/version-fixture' } }); end();
  }, /reply pipe ended before Browser.getVersion/, { replyFrames:1, unmatchedReplies:0 }],
  ['complete frames with the wrong ID', ({ id, callback, frame, expire }) => {
    callback(); frame({ id:id+1, result:{ product:'unrelated' } }); expire();
  }, /Chromium protocol timeout: Browser.getVersion/, { replyFrames:1, unmatchedReplies:1, matchedReplyMs:null }],
  ['matching reply without a product', ({ id, callback, frame }) => { callback(); frame({ id, result:{} }); },
    /Browser.getVersion requires a nonempty product/, { replyFrames:1, unmatchedReplies:0 }]
]) {
  test('Chromium startup retains pre-cleanup evidence for ' + name, async () => {
    const fixture = chromiumVersionFixture(drive);
    await assert.rejects(fixture.launched, error => {
      assert.match(error.message, expected);
      const reading = error.browserIdentity.versionHandshake;
      assert.ok(reading, 'startup evidence is required');
      assert.equal(reading.outcome, 'failed');
      assert.ok(Number.isFinite(reading.writeStartedMs));
      assert.ok(Number.isFinite(reading.writeCompletedMs));
      assert.ok(Number.isFinite(reading.outcomeMs));
      for (const [field, value] of Object.entries(fields)) assert.equal(reading[field], value, field);
      return true;
    });
    assert.deepEqual(fixture.methods, ['Browser.getVersion']);
    assert.equal(fixture.kills(), 1);
    assert.ok(!fixture.diagnostics.some(row => row.event === 'launched'));
  });
}

test('Firefox startup applies its scratch policy before launch and disposes the effective-readback context', async () => {
  const events = [];
  const prepared = { launchOptions:{env:{POLICY:'scratch-only'},firefoxUserPrefs:{update:false}},
    identity:{policyFile:'/fixture/scratch/policy.json'} };
  const fixture = await playwrightFixture({ scratch:'/fixture/scratch',
    startup:{
      prepareFirefoxStartup(scratch) { assert.equal(scratch,'/fixture/scratch');events.push('prepared');return prepared; },
      async captureFirefoxReadback(page, selected) {
        assert.equal(selected, prepared);events.push('readback');
        await page.goto('about:policies');
        return {policy:{disableAppUpdate:true},profile:{processId:123,directory:'profile'}};
      }
    },
    launched(options) {
      assert.equal(options.env.POLICY,'scratch-only');assert.equal(options.firefoxUserPrefs.update,false);
      events.push('launched');
    }
  });
  try {
    const result = await fixture.browser.startupReadback();
    assert.deepEqual(events,['prepared','launched','readback']);
    assert.equal(result.lifecycle.phase,'settled');
    assert.equal(fixture.disposals(),1);
    assert.equal(fixture.browser.identity.executable,'/fixture/firefox');
    assert.equal(fixture.browser.identity.startupConfiguration.policyFile,prepared.identity.policyFile);
  } finally { await fixture.browser.close(); }
});

test('Firefox startup retains both unavailable effective readback and context cleanup failure', async () => {
  const diagnostics = [];
  const fixture = await playwrightFixture({ scratch:'/fixture/scratch',
    startup:{ prepareFirefoxStartup:() => ({launchOptions:{},identity:{}}),
      async captureFirefoxReadback() {
        const error=new Error('policy observation unavailable');
        error.failedTerms=['policy unavailable'];error.firefoxReadback={unmeasured:'Services unavailable'};
        throw error;
      }
    },
    dispose() { throw new Error('startup context close denied'); },
    onDiagnostic:diagnostic => diagnostics.push(diagnostic)
  });
  try {
    await assert.rejects(fixture.browser.startupReadback(),hasCauses('policy observation unavailable','startup context close denied'));
    assert.equal(fixture.disposals(),1);
    const failed=diagnostics.find(diagnostic=>diagnostic.event==='effective-readback');
    assert.equal(failed.errors[0].firefoxReadback.unmeasured,'Services unavailable');
    assert.deepEqual(failed.errors[0].failedTerms,['policy unavailable']);
    await assert.rejects(fixture.browser.page(() => true),/startup context close denied/);
  } finally { await fixture.browser.close(); }
});

test('an idle Playwright browser disconnection remains a command failure after its last context settled', async () => {
  const fixture = await playwrightFixture({});
  const page = await fixture.browser.page(() => true);
  await page.close();
  fixture.disconnect();
  await assert.rejects(fixture.browser.page(() => true), /unexpectedly disconnected/);
  await assert.rejects(fixture.browser.close(), /unexpectedly disconnected/);
  assert.equal(fixture.contexts(),1);
});
