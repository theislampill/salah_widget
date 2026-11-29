'use strict';

// Independent review fixtures. These are Node/VM simulations, not browser events.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { EventEmitter } = require('node:events');
const { attachScriptBoundary, installScriptBoundary } = require('../tools/qa/r003f_script_boundary.cjs');
const ORIGIN = 'http://127.0.0.1:4123';
const TARGET = ORIGIN + '/index.html#qa=1&simMoon=0.85';
const flush = () => new Promise(resolve => setImmediate(resolve));

class EventHub {
  constructor() { this.registrations = []; }
  addEventListener(type, fn, capture) { this.registrations.push({ type, fn, capture }); }
  removeEventListener(type, fn, capture) {
    this.registrations = this.registrations.filter(x => x.type !== type || x.fn !== fn || x.capture !== capture);
  }
  dispatch(event) {
    for (const x of [...this.registrations]) if (x.type === event.type) x.fn(event);
  }
}

class FakePage extends EventEmitter {
  constructor() {
    super(); this.href = 'about:blank'; this.closed = false; this.owner = {};
    this.frame = { url: () => this.href }; this.calls = [];
  }
  url() { return this.href; }
  isClosed() { return this.closed; }
  mainFrame() { return this.frame; }
  context() { return this.owner; }
  async exposeBinding(name, callback) {
    this.calls.push('exposeBinding'); this.binding = { name, callback };
    if (this.exposureAction) await this.exposureAction();
  }
  async addInitScript(script, arg) {
    this.calls.push('addInitScript'); this.init = { script, arg };
    if (this.initAction) await this.initAction();
  }
  navigate(url = TARGET) { this.href = url; this.emit('framenavigated', this.frame); }
  closeForTest() { this.closed = true; this.emit('close'); }
  invoke(message, source = { page: this, frame: this.frame, browserContext: this.owner }) {
    return this.binding.callback(source, message);
  }
}

function options(overrides = {}) {
  let now = 0n;
  return { targetURL: TARGET, contextId: 'independent-context', pageId: 'independent-page',
    bindingName: '__independentBoundary', now: () => ++now, ...overrides };
}

async function setup(overrides = {}) {
  const page = new FakePage();
  const observer = await attachScriptBoundary(page, options(overrides));
  return { page, observer };
}

function payload(page, ordinal = 1, kind = 'installed', overrides = {}) {
  return { schema: 'r003f-script-boundary-message/1', ownerToken: page.init.arg.ownerToken,
    documentURL: page.init.arg.documentURL, ordinal, kind, pageNowMs: ordinal,
    observedResources: kind === 'resource' ? 1 : 0, droppedMessages: 0, bridgeRejections: 0,
    pendingBridgeCalls: 0, overflow: false, faults: [],
    detail: kind === 'installed' ? { readyState: 'loading', documentKind: 'top-level' } : {
      elementId: 'element-1', eventType: 'load', isTrusted: true, tagName: 'SCRIPT',
      path: '/config.js', scriptType: '', asyncAttribute: false, deferAttribute: false, rel: null,
    }, ...overrides };
}

function browser({ arg, bridge = async () => {}, actualURL = TARGET, readyState = 'loading',
  topLevel = true, clock, beforeInstall } = {}) {
  const doc = new EventHub(); doc.readyState = readyState; doc.baseURI = actualURL;
  const win = new EventHub(); win.top = topLevel ? win : {}; win.document = doc;
  const opts = arg || { documentURL: ORIGIN + '/index.html', ownerToken: 'independent-owner',
    bindingName: '__independentBoundary', maxEvents: 8, maxInFlight: 4 };
  win[opts.bindingName] = bridge;
  let now = 0;
  const box = { window: win, document: doc, location: { href: actualURL }, URL,
    performance: { now: clock || (() => ++now) }, options: opts };
  for (const name of ['setTimeout', 'setInterval', 'requestAnimationFrame', 'fetch']) {
    box[name] = () => { throw Error('forbidden diagnostic operation: ' + name); };
  }
  for (const name of ['SalahMoonRuntime', 'localStorage', 'sessionStorage']) {
    Object.defineProperty(win, name, { get() { throw Error('forbidden diagnostic getter: ' + name); } });
  }
  if (beforeInstall) beforeInstall({ doc, win, box, opts });
  vm.createContext(box);
  const control = vm.runInContext('(' + installScriptBoundary.toString() + ')(options)', box);
  return { doc, win, control, box };
}

function node(doc, src = '/config.js', tagName = 'SCRIPT', extra = {}) {
  const attrs = { [tagName === 'SCRIPT' ? 'src' : 'href']: src, ...extra };
  return { ownerDocument: doc, namespaceURI: 'http://www.w3.org/1999/xhtml', tagName, attrs,
    get src() { return new URL(attrs.src, doc.baseURI).href; },
    get href() { return new URL(attrs.href, doc.baseURI).href; },
    getAttribute(key) { return Object.hasOwn(attrs, key) ? attrs[key] : null; },
    hasAttribute(key) { return Object.hasOwn(attrs, key); } };
}

function event(target, type = 'load', extra = {}) {
  return { target, type, isTrusted: true,
    preventDefault() { throw Error('event cancellation'); },
    stopPropagation() { throw Error('event cancellation'); }, ...extra };
}

test('serialized fixture reaches host without touching timer, fetch, storage, or runtime traps', async () => {
  const { page, observer } = await setup(); page.navigate();
  const b = browser({ arg: page.init.arg, bridge: async message => page.invoke(message) });
  await flush();
  b.doc.dispatch(event(node(b.doc))); await flush();
  b.doc.dispatch(event(node(b.doc, '/real-sky/native-sky.css', 'LINK', { rel: 'alternate STYLESHEET' }), 'error'));
  await flush(); page.closeForTest();
  const r = observer.finish();
  assert.deepEqual(r.events.map(x => x.kind), ['installed', 'resource', 'resource']);
  assert.deepEqual(r.events.slice(1).map(x => x.detail.eventType), ['load', 'error']);
  assert.equal(r.hostCollectionComplete, true);
  assert.equal(r.bridgeStreamComplete, false);
  assert.equal(r.scriptEvaluationSuccess, 'NOT_ESTABLISHED');
  assert.equal(r.nativeQualified, false);
});

test('missing, false, and merely truthy event trust cannot become resource observations', async () => {
  const messages = []; const b = browser({ bridge: async x => messages.push(x) });
  for (const trust of [undefined, false, 1, 'true']) b.doc.dispatch(event(node(b.doc), 'load', { isTrusted: trust }));
  await flush(); assert.equal(messages.length, 1); assert.equal(b.control.snapshot().observedResources, 0);
});

test('subframes and other document URLs exit before reading the dedicated binding', () => {
  for (const configuration of [{ topLevel: false }, { actualURL: ORIGIN + '/elsewhere.html' }]) {
    const b = browser({ ...configuration, beforeInstall({ win, opts }) {
      Object.defineProperty(win, opts.bindingName, { get() { throw Error('binding accessed outside owner'); } });
    } });
    assert.equal(b.doc.registrations.length, 0);
    assert.equal(b.win.registrations.length, 0);
    assert.equal(b.control.snapshot().faults.length, 0);
  }
});

test('current resolved URL, query, fragment, namespace and document filters exclude unrelated inputs', async () => {
  const messages = []; const b = browser({ bridge: async x => messages.push(x) });
  const candidates = [node(b.doc, '/config.js?v=1'), node(b.doc, '/config.js#v'),
    node(b.doc, 'https://remote.invalid/config.js'), node({}, '/config.js'),
    { ...node(b.doc), namespaceURI: 'http://www.w3.org/2000/svg' }];
  for (const candidate of candidates) b.doc.dispatch(event(candidate));
  b.doc.baseURI = 'https://remote.invalid/'; b.doc.dispatch(event(node(b.doc, 'config.js')));
  await flush(); assert.equal(messages.length, 1);
});

test('relative resource identity follows the base at event time rather than a historical fetch URL', async () => {
  const messages = []; const b = browser({ bridge: async x => messages.push(x) });
  b.doc.baseURI = 'https://remote.invalid/'; const script = node(b.doc, 'config.js', 'SCRIPT', { async: '' });
  const earlierResolvedURL = script.src;
  b.doc.baseURI = TARGET; // A base change before the later load event.
  b.doc.dispatch(event(script)); await flush();
  assert.equal(earlierResolvedURL, 'https://remote.invalid/config.js');
  assert.equal(script.src, ORIGIN + '/config.js');
  assert.equal(messages[1].detail.path, '/config.js');
  assert.equal(Object.hasOwn(messages[1].detail, 'requestURL'), false);
});

test('unreadable metadata exceptions stay bounded and cannot escape the resource callback', async () => {
  const messages = []; const b = browser({ bridge: async x => messages.push(x) });
  const script = node(b.doc);
  Object.defineProperty(script, 'src', { get() {
    throw Object.defineProperty({}, 'message', { get() { throw Error('unreadable exception'); } });
  } });
  for (let i = 0; i < 12; i++) { assert.doesNotThrow(() => b.doc.dispatch(event(script))); await flush(); }
  const local = b.control.snapshot();
  assert.equal(local.faults.length, 4); assert.equal(local.overflow, true);
  assert.equal(local.faults[0].message, 'unreadable diagnostic error');
  assert.ok(messages.length <= 12); assert.equal(b.doc.registrations.length, 0);
});

test('browser clock reversal becomes a known host collection fault', async () => {
  const { page, observer } = await setup(); page.navigate(); let calls = 0;
  const b = browser({ arg: page.init.arg, bridge: async message => page.invoke(message), clock: () => ++calls === 1 ? 10 : 9 });
  await flush(); b.doc.dispatch(event(node(b.doc))); await flush(); page.closeForTest();
  const r = observer.finish();
  assert.equal(r.hostCollectionComplete, false); assert.match(r.faults[0].message, /page clock/);
  assert.equal(b.control.snapshot().bridgeRejections, 1);
});

test('host clock reversal rejects the message and preserves earlier evidence', async () => {
  let calls = 0;
  const { page, observer } = await setup({ now: () => ++calls === 1 ? 10n : 9n }); page.navigate();
  page.invoke(payload(page));
  assert.throws(() => page.invoke(payload(page, 2, 'resource')), /clock/);
  page.closeForTest(); const r = observer.finish();
  assert.equal(r.events.length, 1); assert.equal(r.events[0].hostNs, '10'); assert.equal(r.hostCollectionComplete, false);
});

test('exposeBinding failure detaches owned host listeners and leaves unrelated listeners intact', async () => {
  const page = new FakePage(); let other = 0; page.on('close', () => other++);
  page.exposureAction = () => { throw Error('exposure failed'); };
  await assert.rejects(attachScriptBoundary(page, options()), /exposure failed/);
  assert.deepEqual(page.calls, ['exposeBinding']);
  assert.equal(page.listenerCount('framenavigated'), 0); assert.equal(page.listenerCount('close'), 1);
  assert.deepEqual(page.invoke({}), { accepted: false, reason: 'page closed' });
  page.closeForTest(); assert.equal(other, 1);
});

test('addInitScript failure closes admission and relies on caller page lifetime for binding cleanup', async () => {
  const page = new FakePage(); page.initAction = () => { throw Error('init registration failed'); };
  await assert.rejects(attachScriptBoundary(page, options()), /init registration failed/);
  assert.deepEqual(page.calls, ['exposeBinding', 'addInitScript']);
  assert.equal(page.listenerCount('close'), 0); assert.equal(page.listenerCount('framenavigated'), 0);
  assert.deepEqual(page.invoke(payload(page)), { accepted: false, reason: 'page closed' });
  assert.equal(page.isClosed(), false); page.closeForTest();
});

test('page close while attachment is pending rejects attachment without leaked host listeners', async () => {
  for (const stage of ['exposureAction', 'initAction']) {
    const page = new FakePage(); page[stage] = () => page.closeForTest();
    await assert.rejects(attachScriptBoundary(page, options()), /close during installation/);
    assert.equal(page.listenerCount('close'), 0); assert.equal(page.listenerCount('framenavigated'), 0);
  }
});

test('partial browser attachment failure removes owned listeners and invalidates the host collection', async () => {
  const { page, observer } = await setup(); page.navigate(); let unrelated = 0;
  const b = browser({ arg: page.init.arg, bridge: async message => page.invoke(message), beforeInstall({ doc }) {
    doc.addEventListener('load', () => unrelated++, false);
    const original = doc.addEventListener.bind(doc);
    doc.addEventListener = (name, fn, capture) => { original(name, fn, capture); if (name === 'error') throw Error('registration failed'); };
  } });
  await flush(); assert.equal(b.doc.registrations.length, 1);
  b.doc.dispatch(event(node(b.doc))); assert.equal(unrelated, 1);
  assert.equal(b.win.registrations.length, 0); page.closeForTest();
  const r = observer.finish(); assert.equal(r.hostCollectionComplete, false); assert.equal(r.events.length, 0);
});

test('installation-only collection remains explicitly incomplete at the end-to-end bridge boundary', async () => {
  const { page, observer } = await setup(); page.navigate(); page.invoke(payload(page)); page.closeForTest();
  const r = observer.finish(); assert.equal(r.hostCollectionComplete, true); assert.equal(r.bridgeStreamComplete, false);
  assert.equal(r.events.length, 1); assert.equal(r.scriptEvaluationSuccess, 'NOT_ESTABLISHED');
});

test('close before any installation message cannot produce a complete host collection', async () => {
  const { page, observer } = await setup(); page.closeForTest();
  const r = observer.finish(); assert.equal(r.hostCollectionComplete, false); assert.equal(r.bridgeStreamComplete, false);
});

test('delayed delivery after close is declined without mutating the frozen receipt', async () => {
  const { page, observer } = await setup(); page.navigate(); page.invoke(payload(page));
  const delayed = payload(page, 2, 'resource'); page.closeForTest(); const r = observer.finish();
  const saved = JSON.stringify(r);
  assert.deepEqual(page.invoke(delayed), { accepted: false, reason: 'page closed' });
  assert.equal(JSON.stringify(r), saved); assert.equal(observer.finish(), r);
  assert.equal(r.hostCollectionComplete, true); assert.equal(r.bridgeStreamComplete, false);
  assert.ok(Object.isFrozen(r.events)); assert.ok(Object.isFrozen(r.events[0].detail));
});

test('an entirely undelivered final browser message does not become an end-to-end completeness claim', async () => {
  const { page, observer } = await setup(); page.navigate();
  const b = browser({ arg: page.init.arg, bridge: message => message.kind === 'installed'
    ? Promise.resolve(page.invoke(message)) : new Promise(() => {}) });
  await flush(); b.doc.dispatch(event(node(b.doc))); page.closeForTest();
  const r = observer.finish(); assert.equal(r.events.length, 1); assert.equal(r.hostCollectionComplete, true);
  assert.equal(r.bridgeStreamComplete, false); assert.equal(b.control.snapshot().pendingBridgeCalls, 1);
});

test('in-flight overflow creates a visible ordinal gap once later traffic resumes', async () => {
  const { page, observer } = await setup({ maxInFlight: 1 }); page.navigate(); let settle;
  const b = browser({ arg: page.init.arg, bridge: message => {
    const result = page.invoke(message);
    return message.kind === 'installed' ? new Promise(resolve => { settle = () => resolve(result); }) : Promise.resolve(result);
  } });
  b.doc.dispatch(event(node(b.doc))); assert.equal(b.control.snapshot().droppedMessages, 1);
  settle(); await flush(); b.doc.dispatch(event(node(b.doc))); await flush();
  page.closeForTest(); const r = observer.finish();
  assert.equal(r.hostCollectionComplete, false); assert.match(r.faults[0].message, /ordinal gap/);
  assert.equal(b.control.snapshot().overflow, true);
});

test('resource bound sends explicit disposal and removes only owned browser registrations', async () => {
  const { page, observer } = await setup({ maxEvents: 1 }); page.navigate();
  const b = browser({ arg: page.init.arg, bridge: async message => page.invoke(message) });
  await flush(); let unrelated = 0; b.doc.addEventListener('load', () => unrelated++, false);
  b.doc.dispatch(event(node(b.doc))); await flush(); b.doc.dispatch(event(node(b.doc))); await flush();
  assert.equal(unrelated, 2); assert.equal(b.doc.registrations.length, 1); assert.equal(b.win.registrations.length, 0);
  page.closeForTest(); const r = observer.finish();
  assert.deepEqual(r.events.map(x => x.kind), ['installed', 'resource', 'disposed']);
  assert.equal(r.events[2].detail.reason, 'resource-bound'); assert.equal(r.hostCollectionComplete, false);
});

test('trusted pagehide disposes while synthetic pagehide leaves observation active', async () => {
  const messages = []; const b = browser({ bridge: async x => messages.push(x) }); await flush();
  b.win.dispatch({ type: 'pagehide', isTrusted: false }); assert.equal(b.doc.registrations.length, 2);
  b.win.dispatch({ type: 'pagehide', isTrusted: true }); await flush();
  assert.equal(b.doc.registrations.length, 0); assert.equal(b.win.registrations.length, 0);
  assert.equal(messages.at(-1).detail.reason, 'pagehide');
  const count = messages.length; b.control.dispose(); await flush(); assert.equal(messages.length, count);
});

test('foreign owner and malformed message floods retain bounded host faults and no resource claims', async () => {
  const { page, observer } = await setup(); page.navigate(); page.invoke(payload(page));
  for (let i = 0; i < 100; i++) assert.throws(() => page.invoke(payload(page, 2, 'resource', { ownerToken: 'wrong-owner' })), /owner/);
  page.closeForTest(); const r = observer.finish();
  assert.equal(r.faults.length, 32); assert.equal(r.overflow, true); assert.equal(r.events.length, 1);
  assert.equal(r.hostCollectionComplete, false);
});

test('legitimate binding source and leaked token alone do not authenticate claimed DOM events', async () => {
  const { page, observer } = await setup(); page.navigate();
  // This is intentionally a forged direct binding call, not installScriptBoundary output.
  page.invoke(payload(page)); page.invoke(payload(page, 2, 'resource')); page.closeForTest();
  const r = observer.finish(); assert.equal(r.hostCollectionComplete, true); assert.equal(r.events.length, 2);
  assert.equal(r.nativeQualified, false); assert.equal(r.bridgeStreamComplete, false);
});

test('maximum-length escaped error strings remain bounded but can exceed the host envelope', async () => {
  const { page, observer } = await setup(); page.navigate(); const lengths = [];
  const b = browser({ arg: page.init.arg, bridge: async message => {
    lengths.push(JSON.stringify(message).length); return page.invoke(message);
  } }); await flush();
  for (let i = 0; i < 4; i++) {
    const script = node(b.doc); script.getAttribute = () => { throw Error('\n'.repeat(1024)); };
    b.doc.dispatch(event(script)); await flush();
  }
  page.closeForTest(); const r = observer.finish();
  assert.ok(Math.max(...lengths) > 8192);
  assert.ok(Math.max(...lengths) < 30000);
  assert.ok(r.faults.some(x => /bounded bridge message/.test(x.message)));
  assert.equal(r.hostCollectionComplete, false); assert.equal(r.bridgeStreamComplete, false);
});

test('long allowed target identity plus bounded fault strings can exceed the host envelope', async () => {
  const longTarget = ORIGIN + '/index.html?fixture=' + 'q'.repeat(3800);
  assert.ok(longTarget.length < 4096);
  const { page, observer } = await setup({ targetURL: longTarget }); page.navigate(longTarget); const lengths = [];
  const b = browser({ actualURL: longTarget, arg: page.init.arg, bridge: async message => {
    lengths.push(JSON.stringify(message).length); return page.invoke(message);
  } }); await flush();
  for (let i = 0; i < 4; i++) {
    const script = node(b.doc); script.getAttribute = () => { throw Error('x'.repeat(1024)); };
    b.doc.dispatch(event(script)); await flush();
  }
  page.closeForTest(); const r = observer.finish();
  assert.ok(Math.max(...lengths) > 8192); assert.equal(r.hostCollectionComplete, false);
  assert.ok(r.faults.some(x => /bounded bridge message/.test(x.message)));
});

test('failure-safe caller placement can preserve pre-failure evidence while retaining the original exception', async () => {
  const page = new FakePage(); const original = Error('simulated unchanged navigation deadline');
  let observer, receipt, caught;
  try {
    observer = await attachScriptBoundary(page, options()); page.navigate(); page.invoke(payload(page));
    throw original;
  } catch (error) { caught = error; }
  finally { page.closeForTest(); if (observer) receipt = observer.finish(); }
  assert.equal(caught, original); assert.equal(receipt.events.length, 1); assert.equal(receipt.bridgeStreamComplete, false);
});
