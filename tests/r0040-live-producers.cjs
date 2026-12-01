'use strict';

// Source controls: real clocks, child HTTP clients and loopback sockets. The page
// adapter below is not a browser and gives no native or process-lease acceptance.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const http = require('node:http');
const {EventEmitter, once} = require('node:events');
const {spawn, spawnSync} = require('node:child_process');
const vm = require('node:vm');
const ROOT = path.resolve(__dirname, '..');
const QA = path.join(ROOT, 'tools/qa/r0040');
const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
function api(name) {
  const file = path.join(QA, name);
  assert.ok(fs.existsSync(file), 'required live producer is implemented: ' + name);
  return require(file);
}
const CLIENT = [
  "const http=require('node:http'); const requests=new Map();",
  "process.on('message', m=>{ if(m.op==='request'){",
  "const req=http.request(m.url,{method:'GET',headers:m.headers,agent:false},res=>{res.resume();res.on('end',()=>process.send({event:'finished',id:m.id,status:res.statusCode}));});",
  "requests.set(m.id,req);req.on('error',e=>process.send({event:'failed',id:m.id,error:e.code}));",
  "req.on('finish',()=>process.send({event:'continued',id:m.id}));req.end();",
  "}else if(m.op==='close'){for(const req of requests.values())req.destroy();process.send({event:'closed'});}",
  "else if(m.op==='exit'){for(const req of requests.values())req.destroy();process.disconnect();}});"
].join('\n');
class LoopbackPage extends EventEmitter {
  constructor(context = null) {
    super(); this.sharedContext = context; this.child = spawn(process.execPath, ['-e', CLIENT], {stdio: ['ignore', 'pipe', 'pipe', 'ipc']});
    this.requests = new Map(); this.serial = 0; this.closed = false;
    this.child.on('message', msg => {
      const record = this.requests.get(msg.id);
      if (msg.event === 'continued') record.continued();
      if (msg.event === 'failed') { this.emit('requestfailed', record.request); record.terminal = true; }
      if (msg.event === 'finished') { this.emit('requestfinished', record.request); record.terminal = true; }
      if (msg.event === 'closed') { this.closed = true; this.emit('close'); this.emit('closed-message'); }
    });
  }
  url() { return 'about:blank'; }
  isClosed() { return this.closed; }
  context() { return this.sharedContext || this; }
  async close() { const done = once(this, 'closed-message'); this.child.send({op: 'close'}); await done; }
  async request(url, handle, transform = value => value, wireUrl = url) {
    const id = ++this.serial;
    const request = {url: () => url, method: () => 'GET', resourceType: () => 'fetch', allHeaders: async () => ({})};
    const record = {request}; this.requests.set(id, record);
    this.emit('request', request);
    const route = {request: () => request, continue: ({headers}) => new Promise(resolve => {
      record.continued = resolve; record.headers = transform(headers);
      this.child.send({op: 'request', id, url: wireUrl, headers: record.headers});
    })};
    await handle.hold(route); return record;
  }
  async dispose() {
    if (!this.child.connected) return;
    const exit = once(this.child, 'exit'); this.child.send({op: 'exit'}); await exit;
  }
}
function routes(origin, attempts = 1) {
  return [{id: 'dem', url: origin + '/moon/assets/dem.bin.gz?case=one', method: 'GET', resourceType: 'fetch',
    attempts, disposition: 'hold', sourcePath: 'moon/assets/dem.bin.gz', intendedSourceSha256: 'a'.repeat(64)}];
}
async function fixture(t, options = {}) {
  const {createNodeAttemptClock} = api('original-clock.cjs');
  const {createHeldResponseProducer} = api('held-response-producer.cjs');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'r0040-live-'));
  const clock = options.clock || createNodeAttemptClock({runId: 'source-control', budgetSeconds: 90});
  const journalPath = path.join(out, 'held.jsonl');
  const producer = createHeldResponseProducer({runId: 'source-control', serverId: 'fixture', clock, journalPath,
    serve: (_req, res) => { res.writeHead(200, {'Content-Type': 'text/plain'}); res.end('control'); }});
  const origin = await producer.listen();
  const page = new LoopbackPage(options.context);
  const doc = producer.observePage(page, {documentId: 'one', contextId: 'context', pageId: 'page-one',
    closeMethod: 'page.close', heldRoutes: routes(origin, options.attempts || 1)});
  t.after(async () => {
    await page.dispose(); const result = await producer.abort('TEST_CLEANUP');
    if (process.env.R0040_PRODUCER_CONTROL_OUT) {
      const retained = path.resolve(process.env.R0040_PRODUCER_CONTROL_OUT); fs.mkdirSync(retained, {recursive: true});
      const name = t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 70) + '-' + crypto.createHash('sha256').update(t.name).digest('hex').slice(0, 8);
      fs.copyFileSync(journalPath, path.join(retained, name + '.jsonl'), fs.constants.COPYFILE_EXCL);
      fs.writeFileSync(path.join(retained, name + '.json'), JSON.stringify({scope: 'source-control-only',
        nativeQualified: false, test: t.name, result, document: doc.receipt()}, null, 2) + '\n', {flag: 'wx'});
    }
    fs.rmSync(out, {recursive: true, force: true});
  });
  return {out, clock, producer, origin, page, doc, journalPath};
}
async function waitFor(predicate) {
  const until = Date.now() + 3000;
  while (!predicate()) { assert.ok(Date.now() < until, 'actual loopback event arrived'); await pause(5); }
}

function contractFixture(f, result) {
  // Only held chronology comes from the real producer. All surrounding process,
  // CSS/source and browser metadata here is declared pure-validator fixture
  // input. A schema PASS must retain the predecessor's runtimeAdmitted:false.
  const clone = value => JSON.parse(JSON.stringify(value));
  const h = digit => digit.repeat(64);
  const file = (name, sha256 = h('c')) => ({path: '/declared/' + name, bytes: 1, sha256});
  const caller = {id: 'declared-caller', engine: 'chromium', recipe: file('recipe.cjs'), adapter: file('adapter.cjs'),
    node: file('node'), automation: file('automation.cjs'), browser: file('browser'),
    versions: {node: 'declared', automation: 'declared', browser: 'declared'}, argv: ['/declared/browser'],
    driverArgv: ['/declared/node', '/declared/recipe.cjs'], cwd: '/declared', viewport: {width: 800, height: 600, deviceScaleFactor: 1}};
  const processId = (pid, ppid, startTicks, executable) => ({pid, ppid, pgid: 102, sid: 102, startTicks,
    bootId: '11111111-2222-3333-4444-555555555555', executable});
  const supervision = {supervisorSha256: api('original-clock.cjs').SUPERVISOR_SHA256,
    commonLock: {path: '/declared/lock', ownerFile: '/declared/lock/owner.txt', ownerSha256: h('d')}, supervisorPid: 101,
    driver: processId(102, 101, '100', '/declared/node'), browser: processId(103, 102, '101', '/declared/browser'),
    clockId: f.clock.original.clockId, startedMonotonicMs: f.clock.original.startedMonotonicMs,
    deadlineMonotonicMs: f.clock.original.deadlineMonotonicMs, termGraceMs: 5000, killVerificationMs: 5000,
    pidFdWitness: {driverBound: true, browserBound: true, sha256: h('e')}};
  const held = f.doc.receipt(); const url = f.origin + '/health.html';
  const main = {id: 'main', attempts: 1, url, method: 'GET', resourceType: 'document', disposition: 'serve',
    sourcePath: 'health.html', bodySha256: h('b'), responseMime: 'text/html', responseStatus: 200};
  const source = {revision: 'a'.repeat(40), tree: 'b'.repeat(40), files: [
    {path: 'health.html', bytes: 1, sha256: h('b')}, {path: 'moon/assets/dem.bin.gz', bytes: 1, sha256: h('a')}]};
  const expected = {schema: 'r0040-caller-expectation/1', runId: 'source-control', purpose: 'health', caller, source,
    authority: null, supervision, documents: [{id: 'one', url, mainRouteId: 'main',
      routes: [main, ...routes(f.origin, held.heldRequests.length)], appliedCss: [], holdPolicy: held.holdPolicy}]};
  const {id, attempts, ...mainObserved} = main;
  const observation = {schema: 'r0040-caller-document/1', runId: expected.runId, purpose: expected.purpose,
    caller: clone(caller), source: clone(source), authority: null, supervision: clone(supervision),
    observedMonotonicMs: held.holdLifecycle.checkpoint.at.monotonicMs,
    document: {id: 'one', url, requests: [{requestId: 'main-request', routeId: id, ...mainObserved}, ...held.heldRequests],
      appliedCss: [], holdLifecycle: held.holdLifecycle}};
  const witnesses = {supervision: file('supervision.json'), lease: file('lease.json'), lockTerminal: file('lock.json'),
    heldResponses: {path: '/declared/held.jsonl', ...result.transcript}};
  const cleanup = Object.fromEntries(['supervisorSha256', 'commonLock', 'supervisorPid', 'driver', 'browser'].map(key => [key, clone(supervision[key])]));
  Object.assign(cleanup, {pidFdWitnessSha256: supervision.pidFdWitness.sha256, witnesses, leaseReleased: true,
    lockReleased: true, ownerIntact: true, driverExitCode: 0, driverSignal: null, browserExitCode: 0, browserSignal: null,
    cleanTerminal: true, allObservedOwnedProcessesAbsent: true, remainingOwnedProcesses: [], remainingLiveOwnedProcesses: [],
    leaseParseError: null, deadlineExceeded: false, cleanupIntervention: false, signalsReceived: [], failures: []});
  const receipt = {schema: 'r0040-caller-terminal/1', runId: expected.runId, purpose: expected.purpose,
    callerAfter: clone(caller), sourceAfter: clone(source), documents: [observation],
    finishedMonotonicMs: result.heldServer.finalCheckpoint.at.monotonicMs, cleanup, heldServer: clone(result.heldServer)};
  return {expected, observation, receipt, witnesses};
}

test('new attempt clocks retain one 90/390-second window and advance on the real Node clock', async () => {
  const {createNodeAttemptClock} = api('original-clock.cjs');
  for (const budgetSeconds of [90, 390]) {
    const clock = createNodeAttemptClock({runId: 'clock-' + budgetSeconds, budgetSeconds});
    const original = {...clock.original}; const first = clock.read(); await pause(8); const later = clock.read();
    assert.equal(original.deadlineMonotonicMs - original.startedMonotonicMs, budgetSeconds * 1000);
    assert.ok(later.monotonicMs > first.monotonicMs);
    assert.deepEqual(clock.original, original);
    assert.equal(later.scope, 'original-node-attempt');
    assert.equal(later.legacyWitnessJoined, false);
    assert.equal(later.withinWindow, true);
  }
  assert.throws(() => createNodeAttemptClock({runId: 'bad', budgetSeconds: 91}), /budget/i);
});

test('an already named attempt cannot obtain a longer budget by calling the clock constructor again', () => {
  const {createNodeAttemptClock} = api('original-clock.cjs');
  const first = createNodeAttemptClock({runId: 'same-original-attempt', budgetSeconds: 90});
  assert.equal(createNodeAttemptClock({runId: 'same-original-attempt', budgetSeconds: 90}), first);
  assert.throws(() => createNodeAttemptClock({runId: 'same-original-attempt', budgetSeconds: 390}), /original.*budget|budget.*original/i);
});

test('reported clock uncertainty contains both integer-millisecond envelope endpoints', () => {
  // Controlled syscall-boundary input qualifies projection arithmetic only.
  // The real-clock tests above are separate and this is not a live clock proof.
  const readings = [1000000000n, 1000000100n, 1000000200n, 1000000300n, 1000999999n, 1001000000n, 1001000001n];
  const controlled = {pid: 1234, platform: process.platform, uptime: () => 0.1,
    hrtime: {bigint: () => { assert.ok(readings.length, 'bounded syscall input'); return readings.shift(); }}};
  const module = {exports: {}};
  vm.runInNewContext(fs.readFileSync(path.join(QA, 'original-clock.cjs'), 'utf8'),
    {process: controlled, require, module, __dirname: QA});
  const sample = module.exports.createNodeAttemptClock({runId: 'boundary-control', budgetSeconds: 90}).read();
  assert.equal(sample.lowerMonotonicMs, 1000); assert.equal(sample.upperMonotonicMs, 1002);
  assert.ok(sample.uncertaintyMs >= sample.upperMonotonicMs - sample.lowerMonotonicMs);
});

test('the Python probe reads the live kernel clock and reports absent namespace without inventing identity', () => {
  const file = path.join(QA, 'original-clock.py');
  const direct = () => BigInt(spawnSync('python', ['-c', 'import time;print(time.monotonic_ns())'], {encoding: 'utf8'}).stdout.trim());
  const before = direct();
  const run = spawnSync('python', ['-B', file, '--probe'], {encoding: 'utf8'});
  assert.ok(run.stdout.trim(), 'live clock probe emits its bounded observation');
  const value = JSON.parse(run.stdout); const after = direct();
  assert.ok(BigInt(value.sampledMonotonicNs) >= before && BigInt(value.sampledMonotonicNs) <= after);
  assert.equal(typeof value.clockImplementation, 'string');
  assert.equal(value.monotonic, true); assert.equal(value.adjustable, false);
  if (process.platform === 'linux') assert.equal(value.clockImplementation, 'clock_gettime(CLOCK_MONOTONIC)');
  assert.equal(value.scope, 'clock-facts-only');
  assert.equal(value.legacyWitnessJoined, false);
  if (process.platform === 'linux' && fs.existsSync('/proc/self/ns/time')) assert.match(value.timeNamespace, /^time:\[/);
  else { assert.equal(value.timeNamespace, null); assert.equal(value.status, 'UNSUPPORTED'); assert.equal(run.status, 2); }
});

test('real held sockets produce distinct live, page, response, socket and terminal observations', async t => {
  const f = await fixture(t, {attempts: 2});
  const [a, b] = await Promise.all([f.page.request(routes(f.origin)[0].url, f.doc), f.page.request(routes(f.origin)[0].url, f.doc)]);
  await waitFor(() => f.doc.receipt().holdLifecycle.events.filter(e => e.kind === 'server-hold').length === 2);
  const live = f.doc.checkpoint();
  assert.equal(live.responses.length, 2);
  assert.equal(new Set(live.responses.map(row => row.responseId)).size, 2);
  assert.equal(new Set(live.responses.map(row => row.socketId)).size, 2);
  assert.notEqual(a.headers['x-r0040-held-request'], b.headers['x-r0040-held-request']);
  assert.ok(live.responses.every(row => !row.headersSent && row.bodyBytesSubmitted === 0 && !row.responseClosed));
  await f.doc.closeAndRelease(); const result = await f.producer.finish();
  assert.equal(result.status, 'PASS'); assert.equal(result.nativeQualified, false);
  const life = f.doc.receipt().holdLifecycle;
  for (const kind of ['page-close-requested', 'page-close-observed', 'close-call-fulfilled', 'fixture-release-called', 'fixture-release-returned'])
    assert.equal(life.events.filter(e => e.kind === kind).length, 1, kind);
  assert.equal(life.events.filter(e => e.kind === 'browser-request-failed').length, 2);
  assert.equal(life.events.filter(e => e.kind === 'server-response-close').length, 2);
  assert.deepEqual(life.finalCheckpoint.pendingBrowserRequestIds, []);
  assert.deepEqual(result.heldServer.finalCheckpoint.openHeldSocketIds, []);
  assert.equal(result.heldServer.events.filter(e => e.kind === 'socket-close').length, 2);
  assert.equal(result.heldServer.events.filter(e => e.kind === 'server-close-callback').length, 1);
  const raw = fs.readFileSync(f.journalPath);
  assert.equal(result.transcript.bytes, raw.length);
  assert.equal(result.transcript.sha256, crypto.createHash('sha256').update(raw).digest('hex'));
  const declared = contractFixture(f, result); const caller = api('caller-contract.cjs');
  const accepted = caller.validateTerminal(declared.expected, declared.receipt, declared.witnesses);
  assert.deepEqual(accepted.errors, []); assert.equal(accepted.admitted, true);
  assert.equal(accepted.runtimeAdmitted, false); assert.equal(accepted.nativeQualified, false);
  assert.equal(caller.admitDocument(declared.expected, declared.observation).continueToNextDocument, true);
  declared.receipt.heldServer.events = declared.receipt.heldServer.events.filter(row => row.kind !== 'server-close-callback');
  assert.equal(caller.validateTerminal(declared.expected, declared.receipt, declared.witnesses).admitted, false);
});

test('a wrong one-use token is rejected even for the correct URL and first request', async t => {
  const f = await fixture(t);
  await f.page.request(routes(f.origin)[0].url, f.doc, headers => ({...headers, 'x-r0040-held-request': 'wrong-token'}));
  await waitFor(() => [...f.page.requests.values()].every(row => row.terminal));
  await f.doc.closeAndRelease(); const result = await f.producer.finish();
  assert.equal(result.status, 'FAIL');
  assert.ok(result.failures.some(row => row.code === 'UNKNOWN_CORRELATION_TOKEN'));
  assert.equal(f.doc.receipt().holdLifecycle.events.filter(e => e.kind === 'server-hold').length, 0);
});

test('a token cannot be reused on a second connection with an identical URL', async t => {
  const f = await fixture(t);
  const record = await f.page.request(routes(f.origin)[0].url, f.doc);
  await waitFor(() => f.doc.receipt().holdLifecycle.events.some(e => e.kind === 'server-hold'));
  const status = await new Promise((resolve, reject) => {
    const request = http.get(routes(f.origin)[0].url, {headers: record.headers, agent: false}, response => { response.resume(); response.on('end', () => resolve(response.statusCode)); });
    request.on('error', reject);
  });
  assert.equal(status, 400);
  f.doc.checkpoint(); await f.doc.closeAndRelease(); const result = await f.producer.finish();
  assert.equal(result.status, 'FAIL'); assert.ok(result.failures.some(row => row.code === 'REUSED_CORRELATION_TOKEN'));
});

test('close promise fulfillment without a page-close event cannot produce a successful lifecycle', async t => {
  const f = await fixture(t);
  await f.page.request(routes(f.origin)[0].url, f.doc);
  await waitFor(() => f.doc.receipt().holdLifecycle.events.some(e => e.kind === 'server-hold'));
  f.doc.checkpoint();
  f.page.close = async () => {};
  await f.doc.closeAndRelease(); const result = await f.producer.finish();
  assert.equal(result.status, 'FAIL'); assert.ok(result.failures.some(row => row.code === 'PAGE_CLOSE_EVENT_MISSING'));
  assert.equal(f.doc.receipt().holdLifecycle.events.some(e => e.kind === 'page-close-observed'), false);
});

test('a late original-clock observation remains outside the attempt and cannot renew its budget', async t => {
  const {createNodeAttemptClock} = api('original-clock.cjs');
  const actual = createNodeAttemptClock({runId: 'source-control', budgetSeconds: 90});
  const original = actual.original;
  const clock = {original, read: () => ({...actual.read(), monotonicMs: original.deadlineMonotonicMs,
    lowerMonotonicMs: original.deadlineMonotonicMs, upperMonotonicMs: original.deadlineMonotonicMs, withinWindow: false})};
  const {createHeldResponseProducer} = api('held-response-producer.cjs');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'r0040-late-'));
  t.after(() => fs.rmSync(out, {recursive: true, force: true}));
  const producer = createHeldResponseProducer({runId: 'source-control', serverId: 'late', clock, journalPath: path.join(out, 'raw.jsonl')});
  await assert.rejects(producer.listen(), /deadline/i);
  const result = await producer.abort('LATE_CONTROL');
  assert.equal(result.status, 'FAIL'); assert.equal(clock.original, original);
  assert.ok(result.failures.some(row => row.code === 'ORIGINAL_DEADLINE_EXCEEDED'));
});

test('a correct token cannot authorize another exact request target', async t => {
  const f = await fixture(t);
  await f.page.request(routes(f.origin)[0].url, f.doc, headers => headers, f.origin + '/moon/assets/dem.bin.gz?case=other');
  await waitFor(() => [...f.page.requests.values()].every(row => row.terminal));
  await f.doc.closeAndRelease(); const result = await f.producer.finish();
  assert.equal(result.status, 'FAIL');
  assert.ok(result.failures.some(row => row.code === 'CORRELATION_TARGET_MISMATCH'));
  assert.equal(f.doc.receipt().holdLifecycle.events.filter(row => row.kind === 'server-hold').length, 0);
});

test('a route object with only matching URL fields is not the observed request object', async t => {
  const f = await fixture(t);
  const request = {url: () => routes(f.origin)[0].url, method: () => 'GET', resourceType: () => 'fetch', allHeaders: async () => ({})};
  await assert.rejects(f.doc.hold({request: () => request, continue: async () => { throw new Error('must not continue'); }}), /not observed/);
  const result = await f.producer.abort('CONTROL');
  assert.ok(result.failures.some(row => row.code === 'UNOBSERVED_REQUEST_OBJECT'));
});

test('two closed-page prefixes use one context and original clock without renewing identity', async t => {
  const context = {}; const f = await fixture(t, {context});
  await f.page.request(routes(f.origin)[0].url, f.doc);
  await waitFor(() => f.doc.receipt().holdLifecycle.events.some(e => e.kind === 'server-hold'));
  f.doc.checkpoint(); await f.doc.closeAndRelease();
  const page = new LoopbackPage(context); t.after(() => page.dispose());
  const second = f.producer.observePage(page, {documentId: 'two', contextId: 'context', pageId: 'page-two',
    closeMethod: 'page.close', heldRoutes: routes(f.origin)});
  await page.request(routes(f.origin)[0].url, second);
  await waitFor(() => second.receipt().holdLifecycle.events.some(e => e.kind === 'server-hold'));
  second.checkpoint(); await second.closeAndRelease(); const result = await f.producer.finish();
  assert.equal(result.status, 'PASS');
  assert.equal(result.original.clockId, f.clock.original.clockId);
  assert.equal(result.original.deadlineMonotonicMs, f.clock.original.deadlineMonotonicMs);
  const firstFinal = f.doc.receipt().holdLifecycle.finalCheckpoint.at;
  assert.ok(second.receipt().holdLifecycle.events.every(e => e.at.ordinal > firstFinal.ordinal && e.at.monotonicMs >= firstFinal.monotonicMs));
  assert.notEqual(f.doc.receipt().heldRequests[0].requestId, second.receipt().heldRequests[0].requestId);
  assert.equal(result.heldServer.events.filter(e => e.kind === 'socket-close').length, 2);
});

test('a finished held request after close cannot be relabelled a failed cancellation', async t => {
  const f = await fixture(t);
  await f.page.request(routes(f.origin)[0].url, f.doc);
  await waitFor(() => f.doc.receipt().holdLifecycle.events.some(e => e.kind === 'server-hold'));
  f.doc.checkpoint();
  const emit = f.page.emit.bind(f.page);
  f.page.emit = (name, ...args) => emit(name === 'requestfailed' ? 'requestfinished' : name, ...args);
  await f.doc.closeAndRelease(); const result = await f.producer.finish();
  assert.equal(result.status, 'FAIL');
  assert.ok(result.failures.some(row => row.code === 'HELD_REQUEST_FINISHED'));
  assert.equal(f.doc.receipt().holdLifecycle.events.filter(e => e.kind === 'browser-request-finished').length, 1);
});

test('late real close and promise settlement remain in the failed transcript during bounded cleanup', async t => {
  const {createNodeAttemptClock} = api('original-clock.cjs');
  const live = createNodeAttemptClock({runId: 'source-control', budgetSeconds: 90}); let expired = false;
  const clock = {original: live.original, read: () => {
    const actual = live.read(); if (!expired) return actual;
    return {...actual, monotonicMs: live.original.deadlineMonotonicMs, lowerMonotonicMs: live.original.deadlineMonotonicMs,
      upperMonotonicMs: live.original.deadlineMonotonicMs, withinWindow: false};
  }};
  const f = await fixture(t, {clock});
  await f.page.request(routes(f.origin)[0].url, f.doc);
  await waitFor(() => f.doc.receipt().holdLifecycle.events.some(e => e.kind === 'server-hold'));
  f.doc.checkpoint(); const close = f.page.close.bind(f.page);
  f.page.close = async () => { expired = true; await pause(30); await close(); };
  await f.doc.closeAndRelease(); const result = await f.producer.finish();
  assert.equal(result.status, 'FAIL');
  assert.ok(result.failures.some(row => row.code === 'PAGE_CLOSE_CALL_UNSETTLED'));
  const raw = fs.readFileSync(f.journalPath, 'utf8').trim().split('\n').map(JSON.parse);
  assert.equal(raw.filter(row => row.event?.kind === 'page-close-observed').length, 1);
  assert.equal(raw.filter(row => row.event?.kind === 'close-call-fulfilled').length, 1);
  assert.ok(result.failures.some(row => row.code === 'LATE_PAGE_CLOSE_SETTLEMENT'));
});

test('the legacy bridge rejects changed exact source and witness bytes before any clock credit', t => {
  const {createOriginalClockReader, SUPERVISOR_SHA256} = api('original-clock.cjs');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'r0040-clock-pins-'));
  t.after(() => fs.rmSync(out, {recursive: true, force: true}));
  const witnessPath = path.join(out, 'witness.json');
  const witness = {schema: 'r0040-supervisor-initial-witness/1', budgetSeconds: 90,
    clockId: 'declared-fixture-only', startedMonotonicMs: 1, deadlineMonotonicMs: 90001};
  fs.writeFileSync(witnessPath, JSON.stringify(witness));
  const witnessSha256 = crypto.createHash('sha256').update(fs.readFileSync(witnessPath)).digest('hex');
  assert.throws(() => createOriginalClockReader({witnessPath, witnessSha256: '0'.repeat(64)}), {code: 'WITNESS_DIGEST_MISMATCH'});
  const changed = path.join(out, 'changed.py'); fs.writeFileSync(changed, '# changed exact supervisor\n');
  assert.throws(() => createOriginalClockReader({witnessPath, witnessSha256, supervisorPath: changed}), {code: 'SUPERVISOR_SOURCE_DIGEST_MISMATCH'});
  const reader = createOriginalClockReader({witnessPath, witnessSha256});
  assert.throws(() => reader.read(), error => ['UNSUPPORTED_ORIGINAL_CLOCK_NAMESPACE', 'SUPERVISOR_SOURCE_NOT_PINNED'].includes(error.code));
  assert.equal(SUPERVISOR_SHA256, crypto.createHash('sha256').update(fs.readFileSync(path.join(QA, 'lifecycle/legacy-pidfd-supervisor.py'))).digest('hex'));
});

test('legacy metadata refusals independently preserve namespace, raw original window and duplicate-key rules', t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'r0040-legacy-refusal-'));
  t.after(() => fs.rmSync(out, {recursive: true, force: true}));
  // Injecting a namespace fact permits testing these early metadata branches on
  // a venue without /proc/self/ns/time. No case reaches or claims a live join.
  const script = String.raw`
import copy, hashlib, importlib.util, json, pathlib, sys, types
spec=importlib.util.spec_from_file_location('clock_reader', sys.argv[1]); reader=importlib.util.module_from_spec(spec); spec.loader.exec_module(reader)
root=pathlib.Path(sys.argv[3]); path=root/'witness.json'
original={'schema':'r0040-supervisor-initial-witness/1','supervisorSha256':reader.SUPERVISOR_SHA256,
 'clockId':'declared-kernel:time:[111]','runId':'refusal-control','driverBound':True,'browserBound':True,
 'startedMonotonicSeconds':1.25,'budgetSeconds':90,'startedMonotonicMs':1250,'deadlineMonotonicMs':91250,
 'termGraceMs':5000,'killVerificationMs':5000,'witnessedMonotonicSeconds':1.5,
 'driverRetainedMonotonicSeconds':1.3,'browserRetainedMonotonicSeconds':1.4}
cases=[]
for name, change, clock_id, expected in [
 ('wrong-namespace',{},'declared-kernel:time:[222]','ORIGINAL_CLOCK_IDENTITY_MISMATCH'),
 ('renewed-window',{'deadlineMonotonicMs':91251},original['clockId'],'ORIGINAL_WINDOW_RESTARTED'),
 ('changed-budget',{'budgetSeconds':91},original['clockId'],'ORIGINAL_BUDGET_INVALID'),
 ('changed-cleanup-grace',{'termGraceMs':6000},original['clockId'],'ORIGINAL_CLEANUP_BOUNDS_INVALID'),
 ('late-witness',{'witnessedMonotonicSeconds':91.25},original['clockId'],'INITIAL_WITNESS_OUTSIDE_WINDOW'),
 ('late-projected-witness',{'startedMonotonicSeconds':1.2501,'startedMonotonicMs':1251,'witnessedMonotonicSeconds':91.25001},original['clockId'],'INITIAL_WITNESS_OUTSIDE_WINDOW'),
 ('duplicate-key',{},original['clockId'],'DUPLICATE_JSON_KEY')]:
 value={**copy.deepcopy(original),**change}; raw=json.dumps(value).encode()
 if name=='duplicate-key': raw=raw[:-1]+b',"budgetSeconds":90}'
 path.write_bytes(raw)
 reader.facts=lambda: {'status':'OBSERVED','clockId':clock_id}
 args=types.SimpleNamespace(witness=str(path), witness_sha256=hashlib.sha256(raw).hexdigest(),
   supervisor=sys.argv[2],supervisor_sha256=reader.SUPERVISOR_SHA256)
 try:
  reader.read_original(args)
  raise AssertionError('refusal control reached a live sample')
 except reader.Refusal as error:
  assert error.code==expected, (name,error.code,expected)
  cases.append({'name':name,'code':error.code})
print(json.dumps({'scope':'metadata-refusal-control-only','legacyWitnessJoined':False,'cases':cases}))
`;
  const run = spawnSync('python', ['-B', '-c', script, path.join(QA, 'original-clock.py'),
    path.join(QA, 'lifecycle/legacy-pidfd-supervisor.py'), out], {encoding: 'utf8'});
  assert.equal(run.status, 0, run.stderr);
  const result = JSON.parse(run.stdout); assert.equal(result.cases.length, 7); assert.equal(result.legacyWitnessJoined, false);
});

test('an unresolved close promise retains failure even after actual socket cleanup', async t => {
  const {createNodeAttemptClock} = api('original-clock.cjs');
  const live = createNodeAttemptClock({runId: 'source-control', budgetSeconds: 90}); let expired = false;
  const clock = {original: live.original, read: () => {
    const actual = live.read(); if (!expired) return actual;
    return {...actual, monotonicMs: live.original.deadlineMonotonicMs, lowerMonotonicMs: live.original.deadlineMonotonicMs,
      upperMonotonicMs: live.original.deadlineMonotonicMs, withinWindow: false};
  }};
  const f = await fixture(t, {clock});
  await f.page.request(routes(f.origin)[0].url, f.doc);
  await waitFor(() => f.doc.receipt().holdLifecycle.events.some(e => e.kind === 'server-hold'));
  f.doc.checkpoint(); f.page.close = () => { expired = true; return new Promise(() => {}); };
  await f.doc.closeAndRelease(); const result = await f.producer.finish();
  assert.equal(result.status, 'FAIL');
  assert.ok(result.failures.some(row => row.code === 'PAGE_CLOSE_CALL_UNSETTLED'));
  assert.ok(result.failures.some(row => row.code === 'OWNED_CLEANUP_UNSETTLED'));
  assert.deepEqual(result.heldServer.finalCheckpoint.openHeldSocketIds, []);
  assert.equal(f.doc.receipt().holdLifecycle.events.some(row => row.kind === 'close-call-fulfilled'), false);
});

test('abort ends admission waits while retaining a subsequently observed close settlement', async t => {
  const f = await fixture(t);
  await f.page.request(routes(f.origin)[0].url, f.doc);
  await waitFor(() => f.doc.receipt().holdLifecycle.events.some(e => e.kind === 'server-hold'));
  f.doc.checkpoint(); const close = f.page.close.bind(f.page);
  f.page.close = async () => { await pause(120); await close(); };
  const closing = f.doc.closeAndRelease(); await pause(10);
  const result = await f.producer.abort('OPERATOR_INTERRUPT'); await closing;
  assert.equal(result.status, 'FAIL');
  assert.ok(result.failures.some(row => row.code === 'PAGE_CLOSE_CALL_UNSETTLED'));
  assert.ok(result.failures.some(row => row.code === 'LATE_PAGE_CLOSE_SETTLEMENT'));
  assert.equal(f.doc.receipt().holdLifecycle.events.filter(row => row.kind === 'close-call-fulfilled').length, 1);
});

test('the producer accepts the inherited non-document resource-type syntax without loosening literal paths', async t => {
  const {createNodeAttemptClock} = api('original-clock.cjs');
  const {createHeldResponseProducer} = api('held-response-producer.cjs');
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'r0040-alternate-'));
  const clock = createNodeAttemptClock({runId: 'source-control', budgetSeconds: 90});
  const producer = createHeldResponseProducer({runId: 'source-control', serverId: 'alternate', clock,
    journalPath: path.join(out, 'alternate.jsonl')});
  const origin = await producer.listen(); const page = new LoopbackPage();
  t.after(async () => { await page.dispose(); await producer.abort('CONTROL'); fs.rmSync(out, {recursive: true, force: true}); });
  assert.doesNotThrow(() => producer.observePage(page, {documentId: 'alternate', contextId: 'other-context', pageId: 'other-page',
    closeMethod: 'page.close', heldRoutes: [{...routes(origin)[0], resourceType: 'other'}]}));
});
