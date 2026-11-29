'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
let contract = {};
try {
  contract = require('../tools/qa/r0040/caller-contract.cjs');
} catch (error) {
  if (error.code !== 'MODULE_NOT_FOUND') throw error;
}

const SUPERVISOR = '68dbadbc9acd36ffc1b191e156fb090109a747ed088a0c9dfa42e9fb8fbeaa2d';
const hash = character => character.repeat(64);
const copy = value => structuredClone(value);
const file = (path, character, bytes = 32) => ({path, bytes, sha256: hash(character)});
const identity = (pid, ppid, executable) => ({
  pid, ppid, pgid: pid === 102 ? 102 : 103, sid: pid === 102 ? 102 : 103,
  startTicks: pid === 102 ? '20000' : '20010',
  bootId: '11111111-2222-3333-4444-555555555555', executable,
});

// Synthetic, independently chosen values. This fixture performs no browser,
// file hashing, process acquisition, or product qualification.
function fixture(engine = 'firefox') {
  const driver = identity(102, 101, '/runtime/node');
  const browser = identity(103, 102, '/runtime/' + engine);
  const authority = {
    clockId: 'fixture-weather-logical-ms', recordSha256: hash('9'),
    currentValidAtMs: 1000, retrievedAtMs: 2000, ttlMs: 900000,
    eligibleThroughMs: 901000, firstIneligibleAtMs: 901001,
    sourceAllowsPrecipitation: true,
  };
  const sheet = {
    id: 'product-layout', sourcePath: 'assets/widget.css', bodySha256: hash('b'),
    routeId: 'style', inlineStyleIndex: null, cssomEnabled: true,
    matchedRules: [{selector: '.c', cssText: '.c { width: 325px; height: 530px; }'}],
    computed: [{target: '.c', property: 'position', value: 'relative'}],
    placement: [{target: '.c', x: 0, y: 0, width: 325, height: 530}],
  };
  const routes = [
    {id: 'main', url: 'http://127.0.0.1:8123/index.html', method: 'GET',
      resourceType: 'document', attempts: 1, disposition: 'serve',
      sourcePath: 'index.html', bodySha256: hash('a'),
      responseMime: 'text/html; charset=utf-8', responseStatus: 200},
    {id: 'style', url: 'http://127.0.0.1:8123/assets/widget.css', method: 'GET',
      resourceType: 'stylesheet', attempts: 1, disposition: 'serve',
      sourcePath: 'assets/widget.css', bodySha256: hash('b'),
      responseMime: 'text/css; charset=utf-8', responseStatus: 200},
    {id: 'negative', url: 'https://r0040-caller.invalid/blocked', method: 'GET',
      resourceType: 'fetch', attempts: 1, disposition: 'abort',
      sourcePath: null, bodySha256: null, responseMime: null, responseStatus: null},
  ];
  const expected = {
    schema: 'r0040-caller-expectation/1', runId: 'fixture-run', purpose: 'product',
    caller: {
      id: 'prospective-fixture', engine,
      recipe: file('/source/prospective-driver.cjs', '1'),
      adapter: file('/source/prospective-adapter.cjs', '2'),
      node: file('/runtime/node', '3'),
      automation: file('/runtime/playwright/package.json', '4'),
      browser: file('/runtime/' + engine, '5'),
      versions: {node: '24.fixture', automation: '1.fixture', browser: 'fixture'},
      argv: ['/runtime/' + engine, '--headless', '--profile', '/output/profile'],
      driverArgv: ['/runtime/node', '/source/prospective-driver.cjs', '--out', '/output/caller'],
      cwd: '/source',
      viewport: {width: 325, height: 530, deviceScaleFactor: 1},
    },
    source: {
      revision: '6'.repeat(40), tree: '7'.repeat(40),
      files: [file('index.html', 'a'), file('assets/widget.css', 'b')],
    },
    authority,
    supervision: {
      supervisorSha256: SUPERVISOR,
      commonLock: {path: '/host/shared-browser.lock',
        ownerFile: '/host/shared-browser.lock/owner.txt', ownerSha256: hash('8')},
      supervisorPid: 101, driver, browser,
      clockId: 'host-boot-monotonic-ms', startedMonotonicMs: 10000,
      deadlineMonotonicMs: 70000,
      termGraceMs: 5000, killVerificationMs: 5000,
      pidFdWitness: {driverBound: true, browserBound: true, sha256: hash('c')},
    },
    documents: [
      {id: 'first', url: routes[0].url, mainRouteId: 'main',
        routes, appliedCss: [sheet]},
      {id: 'after-expiry', url: routes[0].url, mainRouteId: 'main',
        routes: copy(routes), appliedCss: [copy(sheet)]},
    ],
  };
  const observation = (document, index) => ({
    schema: 'r0040-caller-document/1', runId: 'fixture-run', purpose: 'product',
    caller: copy(expected.caller), source: copy(expected.source),
    supervision: copy(expected.supervision),
    observedMonotonicMs: 11000 + index * 1000,
    authority: {original: copy(authority), logicalNowMs: index === 0 ? 901000 : 901001,
      eligible: index === 0, precipitationPermitted: index === 0},
    document: {
      id: document.id, url: document.url,
      requests: document.routes.map(({id, attempts, ...route}, requestIndex) => ({
        requestId: 'd' + index + '-r' + requestIndex, routeId: id, ...copy(route),
      })),
      appliedCss: copy(document.appliedCss),
    },
  });
  const witnesses = {
    supervision: file('/output/supervision/supervision.json', 'd'),
    lease: file('/output/caller/lease.json', 'e'),
    lockTerminal: file('/output/lock-terminal.json', 'f'),
  };
  const receipt = {
    schema: 'r0040-caller-terminal/1', runId: 'fixture-run', purpose: 'product',
    callerAfter: copy(expected.caller), sourceAfter: copy(expected.source),
    documents: expected.documents.map(observation), finishedMonotonicMs: 13000,
    cleanup: {
      supervisorSha256: SUPERVISOR, commonLock: copy(expected.supervision.commonLock),
      supervisorPid: 101, driver: copy(driver), browser: copy(browser),
      pidFdWitnessSha256: hash('c'), witnesses: copy(witnesses),
      leaseReleased: true, lockReleased: true, ownerIntact: true,
      driverExitCode: 0, driverSignal: null, browserExitCode: 0, browserSignal: null,
      cleanTerminal: true, allObservedOwnedProcessesAbsent: true,
      remainingOwnedProcesses: [], remainingLiveOwnedProcesses: [],
      leaseParseError: null, deadlineExceeded: false, cleanupIntervention: false,
      signalsReceived: [], failures: [],
    },
  };
  return {expected, receipt, witnesses, first: receipt.documents[0]};
}

function gate(input) {
  assert.equal(typeof contract.admitDocument, 'function', 'synchronous initial-document gate must exist');
  return contract.admitDocument(input.expected, input.first);
}
function terminal(input) {
  assert.equal(typeof contract.validateTerminal, 'function', 'pure terminal validator must exist');
  return contract.validateTerminal(input.expected, input.receipt, input.witnesses);
}
function rejected(result, path) {
  assert.equal(result.admitted, false);
  assert.equal(result.continueToNextDocument, false);
  assert(result.errors.some(error => error.path.includes(path)),
    'expected diagnostic containing ' + path + '; got ' + JSON.stringify(result.errors));
}

for (const engine of ['chromium', 'firefox', 'webkit']) {
  test('exact ' + engine + ' fixture validates only the prototype contract', () => {
    const input = fixture(engine);
    for (const result of [gate(input), terminal(input)]) {
      assert.equal(result.contractValid, true);
      assert.equal(result.admitted, true);
      assert.equal(result.prototypeOnly, true);
      assert.equal(result.runtimeAdmitted, false);
      assert.equal(result.nativeQualified, false);
      assert.equal(result.physicalDisplayQualified, false);
      assert.equal(result.humanAccepted, false);
      assert.deepEqual(result.errors, []);
    }
    assert.equal(gate(input).continueToNextDocument, true);
    assert.equal(terminal(input).continueToNextDocument, false);
  });
}

test('independent trusted expectations and terminal witness inventory are mandatory', () => {
  const input = fixture();
  rejected(gate({...input, expected: undefined}), 'expected');
  rejected(gate({...input, expected: {}}), 'expected');
  rejected(terminal({...input, witnesses: undefined}), 'trustedTerminalWitnesses');
  rejected(terminal({...input, witnesses: {}}), 'trustedTerminalWitnesses');
});

for (const [label, mutate, path] of [
  ['empty source inventory', f => {f.expected.source.files = [];}, 'source.files'],
  ['duplicate source identity', f => {f.expected.source.files.push(copy(f.expected.source.files[0]));}, 'source.files'],
  ['traversal source path', f => {f.expected.source.files[0].path = '../index.html';}, 'source.files'],
  ['unexpected engine', f => {f.expected.caller.engine = 'generic';}, 'caller.engine'],
  ['string viewport width', f => {f.expected.caller.viewport.width = '325';}, 'caller.viewport.width'],
  ['empty browser arguments', f => {f.expected.caller.argv = [];}, 'caller.argv'],
  ['wrong argv executable', f => {f.expected.caller.argv[0] = '/runtime/webkit';}, 'caller.argv'],
  ['wrong driver invocation', f => {f.expected.caller.driverArgv[1] = '/source/unreviewed.cjs';}, 'caller.driverArgv'],
  ['empty driver invocation', f => {f.expected.caller.driverArgv = [];}, 'caller.driverArgv'],
  ['relative working directory', f => {f.expected.caller.cwd = '.';}, 'caller.cwd'],
  ['source not in inventory', f => {f.expected.documents[0].routes[0].sourcePath = 'other.html';}, 'routes'],
  ['wrong source hash', f => {f.expected.documents[0].routes[0].bodySha256 = hash('0');}, 'routes'],
  ['empty product CSS expectations', f => {f.expected.documents[0].appliedCss = [];}, 'appliedCss'],
  ['empty matched-rule expectation', f => {f.expected.documents[0].appliedCss[0].matchedRules = [];}, 'matchedRules'],
  ['empty placement expectation', f => {f.expected.documents[0].appliedCss[0].placement = [];}, 'placement'],
  ['disabled expected CSSOM', f => {f.expected.documents[0].appliedCss[0].cssomEnabled = false;}, 'cssomEnabled'],
  ['wrong stylesheet source', f => {f.expected.documents[0].appliedCss[0].sourcePath = 'index.html';}, 'appliedCss'],
  ['wrong supervisor pin', f => {f.expected.supervision.supervisorSha256 = hash('0');}, 'supervisorSha256'],
  ['private lock substitute', f => {f.first.supervision.commonLock.path = '/private/lock';}, 'commonLock'],
  ['wrong owner file path', f => {f.expected.supervision.commonLock.ownerFile = '/elsewhere/owner.txt';}, 'ownerFile'],
  ['missing PID-fd binding', f => {f.expected.supervision.pidFdWitness.browserBound = false;}, 'pidFdWitness'],
  ['changed cleanup grace', f => {f.expected.supervision.termGraceMs = 5001;}, 'termGraceMs'],
  ['changed kill verification window', f => {f.expected.supervision.killVerificationMs = 0;}, 'killVerificationMs'],
  ['numeric start ticks', f => {f.expected.supervision.browser.startTicks = 20010;}, 'startTicks'],
  ['wrong browser parent', f => {f.expected.supervision.browser.ppid = 101;}, 'browser.ppid'],
  ['browser born before its driver', f => {
    f.expected.supervision.browser.startTicks = f.first.supervision.browser.startTicks = '19999';
  }, 'browser.startTicks'],
  ['duplicate document identity', f => {f.expected.documents[1].id = 'first';}, 'documents'],
  ['empty document population', f => {f.expected.documents = [];}, 'documents'],
]) {
  test('fails closed on ' + label, () => {
    const input = fixture(); mutate(input); rejected(gate(input), path);
  });
}

for (const [label, mutate, path] of [
  ['another engine', f => {f.first.caller.engine = 'webkit';}, 'caller'],
  ['another executable hash', f => {f.first.caller.browser.sha256 = hash('0');}, 'caller'],
  ['another launch argument', f => {f.first.caller.argv.push('--other');}, 'caller'],
  ['another driver argument', f => {f.first.caller.driverArgv.push('--unreviewed');}, 'caller'],
  ['source byte drift', f => {f.first.source.files[0].sha256 = hash('0');}, 'source'],
  ['wrong document URL', f => {f.first.document.url = 'http://127.0.0.1:8123/other.html';}, 'document.url'],
  ['wrong served document bytes', f => {f.first.document.requests[0].bodySha256 = hash('0');}, 'requests'],
  ['wrong served CSS MIME', f => {f.first.document.requests[1].responseMime = 'application/octet-stream';}, 'requests'],
  ['missing actual response MIME', f => {delete f.first.document.requests[1].responseMime;}, 'responseMime'],
  ['unexpected blocked request', f => {f.first.document.requests.push({
    ...copy(f.first.document.requests[2]), requestId: 'extra', routeId: 'unknown'});}, 'requests'],
  ['wrong blocked URL', f => {f.first.document.requests[2].url = 'https://elsewhere.invalid/';}, 'requests'],
  ['served route aborted', f => {Object.assign(f.first.document.requests[1],
    {disposition: 'abort', sourcePath: null, bodySha256: null, responseMime: null, responseStatus: null});}, 'requests'],
  ['abort invented response', f => {f.first.document.requests[2].responseMime = 'text/plain';}, 'requests'],
  ['missing required route', f => {f.first.document.requests.pop();}, 'requests'],
  ['extra declared attempt', f => {f.first.document.requests.push({
    ...copy(f.first.document.requests[0]), requestId: 'repeated'});}, 'requests'],
  ['duplicate request identity', f => {f.first.document.requests[1].requestId = f.first.document.requests[0].requestId;}, 'requests'],
  ['replaced lease boot identity', f => {f.first.supervision.browser.bootId = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';}, 'supervision'],
  ['reused browser PID', f => {f.first.supervision.browser.startTicks = '30000';}, 'supervision'],
]) {
  test('initial gate blocks continuation for ' + label, () => {
    const input = fixture(); mutate(input);
    rejected(gate(input), path); rejected(terminal(input), path);
  });
}

test('route observation order may interleave but exact attempt counts remain required', () => {
  const input = fixture(); input.first.document.requests.reverse();
  assert.equal(gate(input).admitted, true); assert.equal(terminal(input).admitted, true);
});

for (const [label, mutate, path] of [
  ['disabled CSSOM', f => {f.first.document.appliedCss[0].cssomEnabled = false;}, 'appliedCss'],
  ['no matched rules', f => {f.first.document.appliedCss[0].matchedRules = [];}, 'appliedCss'],
  ['no observed stylesheets', f => {f.first.document.appliedCss = [];}, 'appliedCss'],
  ['wrong computed style', f => {f.first.document.appliedCss[0].computed[0].value = 'static';}, 'appliedCss'],
  ['zero-size product', f => {f.first.document.appliedCss[0].placement[0].width = 0;}, 'appliedCss'],
  ['moved product', f => {f.first.document.appliedCss[0].placement[0].y = 4;}, 'appliedCss'],
]) {
  test('complete ' + label + ' negative evidence stays intact but is not admitted', () => {
    const input = fixture(); mutate(input);
    const before = copy(input.first), result = gate(input);
    assert.equal(result.contractValid, true); rejected(result, path);
    assert.deepEqual(input.first, before);
  });
}

test('health may omit CSS only through its own exact purpose-specific expectation', () => {
  const input = fixture();
  input.expected.purpose = input.receipt.purpose = 'health'; input.expected.authority = null;
  for (const document of input.expected.documents) document.appliedCss = [];
  for (const document of input.receipt.documents) {
    document.purpose = 'health'; document.authority = null; document.document.appliedCss = [];
  }
  assert.equal(gate(input).admitted, true); assert.equal(terminal(input).admitted, true);
  input.first.purpose = 'product'; rejected(gate(input), 'purpose');
});

test('inline CSS binds to containing document bytes and stable source-order index', () => {
  const input = fixture();
  for (const [expected, actual] of input.expected.documents.map((d, i) =>
    [d.appliedCss[0], input.receipt.documents[i].document.appliedCss[0]])) {
    for (const css of [expected, actual]) Object.assign(css, {
      sourcePath: 'index.html', bodySha256: hash('a'), routeId: 'main', inlineStyleIndex: 0,
    });
  }
  assert.equal(terminal(input).admitted, true);
  input.first.document.appliedCss[0].inlineStyleIndex = 1;
  rejected(gate(input), 'appliedCss');
});

test('CSS source identity drift fails evidence integrity, independently of styling negatives', () => {
  const input = fixture();
  input.first.document.appliedCss[0].bodySha256 = hash('0');
  const result = gate(input);
  assert.equal(result.contractValid, false);
  rejected(result, 'appliedCss');
});

test('authority admits the inclusive boundary and honest first-ineligible observation', () => {
  const input = fixture();
  assert.equal(input.first.authority.logicalNowMs, 901000);
  assert.equal(input.receipt.documents[1].authority.logicalNowMs, 901001);
  assert.equal(terminal(input).admitted, true);
});

for (const [label, mutate, path] of [
  ['renewed original receipt timestamp', f => {f.first.authority.original.retrievedAtMs++;}, 'authority.original'],
  ['extended expected TTL', f => {f.expected.authority.ttlMs++;}, 'authority'],
  ['extended expected cutoff', f => {f.expected.authority.eligibleThroughMs++;}, 'authority'],
  ['logical clock changed', f => {f.first.authority.original.clockId = 'new-clock';}, 'authority.original'],
  ['noninteger logical time', f => {f.first.authority.logicalNowMs = 901000.5;}, 'logicalNowMs'],
  ['unsafe expiry arithmetic', f => {f.expected.authority.currentValidAtMs = Number.MAX_SAFE_INTEGER;
    f.expected.authority.retrievedAtMs = Number.MAX_SAFE_INTEGER;}, 'authority'],
]) {
  test('authority identity rejects ' + label, () => {
    const input = fixture(); mutate(input); rejected(gate(input), path);
  });
}

test('false post-expiry authority claims are retained negative observations', () => {
  const input = fixture();
  input.receipt.documents[1].authority.eligible = true;
  input.receipt.documents[1].authority.precipitationPermitted = true;
  const before = copy(input.receipt), result = terminal(input);
  assert.equal(result.contractValid, true); rejected(result, 'authority');
  assert.deepEqual(input.receipt, before);
});

test('pre-expiry eligibility does not force product precipitation permission', () => {
  const input = fixture(); input.first.authority.precipitationPermitted = false;
  assert.equal(gate(input).admitted, true);
});

test('logical observation time may not reverse across the ordered population', () => {
  const input = fixture();
  input.receipt.documents[1].authority.logicalNowMs = 901000 - 1;
  input.receipt.documents[1].authority.eligible = true;
  input.receipt.documents[1].authority.precipitationPermitted = false;
  rejected(terminal(input), 'logicalNowMs');
});

for (const [label, mutate, path] of [
  ['changed source after execution', f => {f.receipt.sourceAfter.files[0].sha256 = hash('0');}, 'sourceAfter'],
  ['changed caller after execution', f => {f.receipt.callerAfter.recipe.sha256 = hash('0');}, 'callerAfter'],
  ['omitted first document', f => {f.receipt.documents.shift();}, 'documents'],
  ['reordered documents', f => {f.receipt.documents.reverse();}, 'documents'],
  ['missing final source inventory', f => {delete f.receipt.sourceAfter;}, 'sourceAfter'],
  ['missing lease witness', f => {delete f.receipt.cleanup.witnesses.lease;}, 'witnesses'],
  ['untrusted terminal witness', f => {f.receipt.cleanup.witnesses.supervision.sha256 = hash('0');}, 'witnesses'],
  ['lease not released', f => {f.receipt.cleanup.leaseReleased = false;}, 'leaseReleased'],
  ['lock not released', f => {f.receipt.cleanup.lockReleased = false;}, 'lockReleased'],
  ['owner changed', f => {f.receipt.cleanup.commonLock.ownerSha256 = hash('0');}, 'commonLock'],
  ['string exit status', f => {f.receipt.cleanup.browserExitCode = '0';}, 'browserExitCode'],
  ['nonzero exit status', f => {f.receipt.cleanup.driverExitCode = 1;}, 'driverExitCode'],
  ['killed browser', f => {f.receipt.cleanup.browserSignal = 'SIGKILL';}, 'browserSignal'],
  ['cleanup intervention', f => {f.receipt.cleanup.cleanupIntervention = true;}, 'cleanupIntervention'],
  ['failed lease parse', f => {f.receipt.cleanup.leaseParseError = 'MalformedLeaseObject';}, 'leaseParseError'],
  ['remaining owned zombie identity', f => {f.receipt.cleanup.remainingOwnedProcesses.push(copy(f.expected.supervision.browser));}, 'remainingOwnedProcesses'],
  ['remaining live identity', f => {f.receipt.cleanup.remainingLiveOwnedProcesses.push(copy(f.expected.supervision.browser));}, 'remainingLiveOwnedProcesses'],
  ['supervisor signal', f => {f.receipt.cleanup.signalsReceived.push('SIGTERM');}, 'signalsReceived'],
  ['supervisor failure', f => {f.receipt.cleanup.failures.push({stage: 'pidfd-open', type: 'OSError'});}, 'failures'],
  ['deadline reached', f => {f.first.observedMonotonicMs = f.expected.supervision.deadlineMonotonicMs;}, 'observedMonotonicMs'],
  ['terminal earlier than final document', f => {f.receipt.finishedMonotonicMs = 11999;}, 'finishedMonotonicMs'],
  ['terminal beyond whole-run deadline', f => {f.receipt.finishedMonotonicMs = 70000;}, 'finishedMonotonicMs'],
]) {
  test('terminal rejects ' + label, () => {
    const input = fixture(); mutate(input); rejected(terminal(input), path);
  });
}

test('unknown, inherited, accessor, sparse, cyclic and non-JSON evidence fail closed', () => {
  for (const make of [
    f => {f.first.extra = true;},
    f => {f.first = Object.create(f.first);},
    f => {Object.defineProperty(f.first, 'runId', {get() {throw new Error('must not execute getter');}, enumerable: true});},
    f => {f.first.document.requests = new Array(3);},
    f => {f.first.document.cycle = f.first;},
    f => {f.first.observedMonotonicMs = Infinity;},
    f => {f.first.document.requests[0].responseStatus = true;},
    f => {f.first.caller.argv = [f.expected.caller.browser.path, undefined];},
    f => {f.first.document.requests[0][Symbol('hidden')] = true;},
    f => {f.first = new Proxy({}, {getPrototypeOf() {throw new Error('proxy trap must not execute');}});},
  ]) {
    const input = fixture(); make(input); const result = gate(input);
    assert.equal(result.schemaValid, false); assert.equal(result.contractValid, false);
    assert.equal(result.admitted, false);
  }
});

test('validators neither mutate nor require writable trusted or observed objects', () => {
  const input = fixture();
  function freeze(value) {
    if (!value || typeof value !== 'object' || Object.isFrozen(value)) return;
    Object.freeze(value);
    for (const nested of Object.values(value)) freeze(nested);
  }
  const before = copy(input); freeze(input);
  assert.equal(gate(input).admitted, true); assert.equal(terminal(input).admitted, true);
  assert.deepEqual(input, before);
});

test('cleanup supervisor PID has a strict integer type', () => {
  const input = fixture();
  input.receipt.cleanup.supervisorPid = '101';
  const result = terminal(input);
  assert.equal(result.schemaValid, false);
  rejected(result, 'supervisorPid');
});

for (const [currentValidAtMs, retrievedAtMs] of [[1000, 2000], [2000, 1000]]) {
  test('both original authority ages must be nonnegative: ' + currentValidAtMs + '/' + retrievedAtMs, () => {
    for (const logicalNowMs of [0, 999, 1000, 1999]) {
      const input = fixture();
      Object.assign(input.expected.authority, {currentValidAtMs, retrievedAtMs});
      input.first.authority.original = copy(input.expected.authority);
      Object.assign(input.first.authority, {logicalNowMs, eligible: true, precipitationPermitted: true});
      const before = copy(input.first), result = gate(input);
      assert.equal(result.contractValid, true);
      rejected(result, 'authority');
      assert(result.errors.some(error => error.path.endsWith('.eligible')));
      assert(result.errors.some(error => error.path.endsWith('.precipitationPermitted')));
      assert.deepEqual(input.first, before);
    }
  });

  test('honest pre-source authority negatives remain admissible: ' + currentValidAtMs + '/' + retrievedAtMs, () => {
    for (const logicalNowMs of [0, 999, 1000, 1999]) {
      const input = fixture();
      Object.assign(input.expected.authority, {currentValidAtMs, retrievedAtMs});
      input.first.authority.original = copy(input.expected.authority);
      Object.assign(input.first.authority, {logicalNowMs, eligible: false, precipitationPermitted: false});
      const before = copy(input.first), result = gate(input);
      assert.equal(result.contractValid, true);
      assert.equal(result.admitted, true);
      assert.deepEqual(result.errors, []);
      assert.deepEqual(input.first, before);
    }
  });

  test('eligibility begins at the later original timestamp inclusively: ' + currentValidAtMs + '/' + retrievedAtMs, () => {
    const input = fixture();
    Object.assign(input.expected.authority, {currentValidAtMs, retrievedAtMs});
    input.first.authority.original = copy(input.expected.authority);
    Object.assign(input.first.authority, {logicalNowMs: 2000, eligible: true, precipitationPermitted: true});
    assert.equal(gate(input).admitted, true);
  });
}

test('oversized object populations reject before per-member diagnostics accumulate', () => {
  const input = fixture();
  input.expected = Object.fromEntries(Array.from({length: 101000}, (_, index) => ['field' + index, 0]));
  const result = gate(input);
  assert.equal(result.admitted, false);
  assert.equal(result.schemaValid, false);
  assert.deepEqual(result.errors.map(error => error.code), ['OBJECT_MEMBER_LIMIT']);
  assert(result.errors.every(error => error.path.length <= 512));
});

test('aggregate node exhaustion stops traversal and produces one limit diagnostic', () => {
  const input = fixture();
  input.expected = {values: Array.from({length: 10000}, () => Array(10).fill(0))};
  Object.defineProperty(input.expected, 'afterBudget', {enumerable: true, get() {
    throw new Error('accessor must never execute');
  }});
  const result = gate(input);
  assert.equal(result.admitted, false);
  assert.equal(result.schemaValid, false);
  assert.deepEqual(result.errors.map(error => error.code), ['DATA_LIMIT']);
});

test('long object keys never become unbounded diagnostic paths', () => {
  const input = fixture();
  input.expected = {['k'.repeat(1000000)]: null};
  const result = gate(input);
  assert.equal(result.admitted, false);
  assert.deepEqual(result.errors.map(error => error.code), ['OBJECT_KEY_LIMIT']);
  assert(result.errors.every(error => error.path.length <= 512));
  assert(JSON.stringify(result).length < 5000);
});

test('schema diagnostics are capped and explicitly disclose truncation', () => {
  const input = fixture();
  input.expected.caller.argv = Array(1000).fill(0);
  const result = gate(input);
  assert.equal(result.schemaValid, false);
  assert.equal(result.admitted, false);
  assert.equal(result.diagnosticsTruncated, true);
  assert(result.errors.length <= 64);
  assert(result.errors.some(error => error.code === 'DIAGNOSTICS_TRUNCATED'));
  assert(result.errors.every(error => error.path.length <= 512));
});

test('deep diagnostic paths are bounded with explicit truncation', () => {
  const input = fixture();
  let nested;
  for (let index = 0; index < 20; index++) nested = {['k'.repeat(200)]: nested};
  input.expected = nested;
  const result = gate(input);
  assert.equal(result.schemaValid, false);
  assert.equal(result.admitted, false);
  assert.equal(result.diagnosticsTruncated, true);
  assert(result.errors.every(error => error.path.length <= 512));
  assert(JSON.stringify(result).length < 5000);
});

const EMPTY_SHA256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
function health404Fixture() {
  const input = fixture();
  input.expected.purpose = input.receipt.purpose = 'health';
  input.expected.source.files.push(
    {path: 'health/empty404', bytes: 0, sha256: EMPTY_SHA256},
    file('health/helper.js', '6'),
    file('health/pixel.png', '7'),
  );
  const extraRoutes = [
    {id: 'health-empty', url: 'http://127.0.0.1:8123/health/empty404', method: 'GET',
      resourceType: 'fetch', attempts: 1, disposition: 'serve', sourcePath: 'health/empty404',
      bodySha256: EMPTY_SHA256, responseMime: 'text/plain; charset=utf-8', responseStatus: 404},
    {id: 'health-script', url: 'http://127.0.0.1:8123/health/helper.js', method: 'GET',
      resourceType: 'script', attempts: 1, disposition: 'serve', sourcePath: 'health/helper.js',
      bodySha256: hash('6'), responseMime: 'application/javascript', responseStatus: 200},
    {id: 'health-pixel', url: 'http://127.0.0.1:8123/health/pixel.png', method: 'GET',
      resourceType: 'image', attempts: 1, disposition: 'serve', sourcePath: 'health/pixel.png',
      bodySha256: hash('7'), responseMime: 'image/png', responseStatus: 200},
  ];
  input.expected.documents.forEach((document, index) => {
    document.routes.push(...copy(extraRoutes));
    if (index === 1) {
      document.routes = document.routes.filter(route => route.disposition !== 'abort');
      document.routes.find(route => route.id === 'health-empty').responseStatus = 200;
    }
    const observed = input.receipt.documents[index];
    observed.purpose = 'health';
    observed.source = copy(input.expected.source);
    observed.document.requests = document.routes.map(({id, attempts, ...route}, requestIndex) => ({
      requestId: 'd' + index + '-r' + requestIndex, routeId: id, ...copy(route),
    }));
  });
  input.receipt.sourceAfter = copy(input.expected.source);
  return input;
}

test('health literal empty 404 admits initial and terminal comparison without rewriting the negative', () => {
  const input = health404Fixture(), before = copy(input);
  assert.equal(input.first.document.requests.filter(request => request.disposition === 'serve').length, 5);
  assert.equal(input.receipt.documents.flatMap(document => document.document.requests)
    .filter(request => request.disposition === 'serve').length, 10);
  assert.equal(input.receipt.documents.flatMap(document => document.document.requests)
    .filter(request => request.disposition === 'abort').length, 1);
  for (const result of [gate(input), terminal(input)]) {
    assert.equal(result.contractValid, true);
    assert.equal(result.admitted, true);
    assert.equal(result.prototypeOnly, true);
    assert.equal(result.runtimeAdmitted, false);
    assert.equal(result.nativeQualified, false);
    assert.equal(result.physicalDisplayQualified, false);
    assert.equal(result.humanAccepted, false);
    assert.deepEqual(result.errors, []);
  }
  assert.equal(input.first.document.requests.find(request => request.routeId === 'health-empty').responseStatus, 404);
  assert.deepEqual(input, before);
});

for (const [field, replacement] of [
  ['responseStatus', 200], ['bodySha256', hash('0')], ['responseMime', 'text/css'],
]) {
  test('health literal empty 404 retains exact observed ' + field + ' binding', () => {
    const input = health404Fixture();
    input.first.document.requests.find(request => request.routeId === 'health-empty')[field] = replacement;
    const before = copy(input);
    for (const result of [gate(input), terminal(input)]) {
      assert.equal(result.schemaValid, true);
      rejected(result, '.document.requests.' + field);
    }
    assert.deepEqual(input, before);
  });
}

for (const [label, mutate] of [
  ['product purpose', input => {
    input.expected.purpose = input.receipt.purpose = 'product';
    input.receipt.documents.forEach(document => {document.purpose = 'product';});
  }],
  ['main document', input => {
    const route = input.expected.documents[0].routes.find(route => route.id === 'main');
    const request = input.first.document.requests.find(request => request.routeId === 'main');
    for (const record of [route, request]) Object.assign(record, {
      sourcePath: 'health/empty404', bodySha256: EMPTY_SHA256, responseStatus: 404,
    });
  }],
  ['non-main document request', input => {
    input.expected.documents[0].routes.find(route => route.id === 'health-empty').resourceType = 'document';
    input.first.document.requests.find(request => request.routeId === 'health-empty').resourceType = 'document';
  }],
  ['nonempty source', input => {
    for (const source of [input.expected.source, input.receipt.sourceAfter,
      ...input.receipt.documents.map(document => document.source)])
      source.files.find(file => file.path === 'health/empty404').bytes = 1;
  }],
  ['self-consistent wrong empty hash', input => {
    for (const source of [input.expected.source, input.receipt.sourceAfter,
      ...input.receipt.documents.map(document => document.source)])
      source.files.find(file => file.path === 'health/empty404').sha256 = hash('0');
    for (const document of input.expected.documents)
      document.routes.find(route => route.id === 'health-empty').bodySha256 = hash('0');
    for (const document of input.receipt.documents)
      document.document.requests.find(request => request.routeId === 'health-empty').bodySha256 = hash('0');
  }],
]) {
  test('health literal empty 404 allowance rejects ' + label, () => {
    const input = health404Fixture(); mutate(input);
    const before = copy(input);
    for (const result of [gate(input), terminal(input)]) rejected(result, 'expected.documents');
    assert.deepEqual(input, before);
  });
}

test('health literal empty 404 cannot satisfy positive applied CSS evidence', () => {
  const input = health404Fixture();
  const route = input.expected.documents[0].routes.find(route => route.id === 'health-empty');
  const request = input.first.document.requests.find(request => request.routeId === 'health-empty');
  for (const record of [route, request]) Object.assign(record, {
    resourceType: 'stylesheet', responseMime: 'text/css; charset=utf-8',
  });
  for (const sheet of [input.expected.documents[0].appliedCss[0], input.first.document.appliedCss[0]])
    Object.assign(sheet, {sourcePath: 'health/empty404', bodySha256: EMPTY_SHA256, routeId: 'health-empty'});
  const before = copy(input);
  for (const result of [gate(input), terminal(input)]) rejected(result, 'appliedCss');
  assert.deepEqual(input, before);
});

test('health literal empty 404 allowance does not admit undesignated error statuses or coerced 404', () => {
  for (const status of [100, 199, 300, 399, 400, 403, 405, 410, 500, 599, 600, '404']) {
    const input = health404Fixture();
    input.expected.documents[0].routes.find(route => route.id === 'health-empty').responseStatus = status;
    input.first.document.requests.find(request => request.routeId === 'health-empty').responseStatus = status;
    const before = copy(input);
    for (const result of [gate(input), terminal(input)]) rejected(result, 'responseStatus');
    assert.deepEqual(input, before);
  }
});

for (const removed of [[0], [1], [0, 1]]) {
  test('dense array preflight rejects missing terminal document indices ' + removed.join(','), () => {
    const input = fixture();
    for (const index of removed) {
      delete input.receipt.documents[index];
      input.receipt.documents[String(4294967295 + index)] = null;
    }
    const before = copy(input);
    assert.equal(input.receipt.documents.length, 2);
    const result = terminal(input);
    assert.equal(result.schemaValid, false);
    rejected(result, 'receipt.documents');
    assert(result.errors.some(error => error.code === 'DENSE_ARRAY_REQUIRED'));
    assert.deepEqual(input, before);
  });
}

test('dense array preflight rejects decimal-looking non-indices and noncanonical keys', () => {
  for (const key of ['01', '-0', '-1', '+1', '1.0', '1e0',
    '4294967295', '4294967296', '9007199254740991', '9007199254740992', 'metadata']) {
    const input = fixture();
    delete input.receipt.documents[1];
    input.receipt.documents[key] = null;
    const result = terminal(input);
    assert.equal(result.schemaValid, false, 'array key ' + key + ' must not replace index 1');
    rejected(result, 'receipt.documents');
    assert(result.errors.some(error => error.code === 'DENSE_ARRAY_REQUIRED'));
  }
});

test('dense array preflight rejects extra keys on otherwise dense or empty arrays', () => {
  for (const select of [
    input => input.receipt.documents,
    input => input.receipt.cleanup.remainingOwnedProcesses,
  ]) {
    const input = fixture(), array = select(input);
    Object.defineProperty(array, '4294967295', {value: null, enumerable: false});
    const result = terminal(input);
    assert.equal(result.schemaValid, false);
    assert.equal(result.admitted, false);
    assert(result.errors.some(error => error.code === 'DENSE_ARRAY_REQUIRED'));
  }
});

for (const [label, select, path] of [
  ['expected documents', input => input.expected.documents, 'expected.documents'],
  ['expected routes', input => input.expected.documents[0].routes, 'expected.documents.0.routes'],
  ['observed requests', input => input.first.document.requests, '.document.requests'],
  ['observed matched rules', input => input.first.document.appliedCss[0].matchedRules, '.document.appliedCss.0.matchedRules'],
]) {
  test('dense array preflight protects both APIs at ' + label, () => {
    const input = fixture(), array = select(input);
    delete array[0];
    array['4294967295'] = null;
    const before = copy(input);
    for (const result of [gate(input), terminal(input)]) {
      assert.equal(result.schemaValid, false);
      rejected(result, path);
      assert(result.errors.some(error => error.code === 'DENSE_ARRAY_REQUIRED'));
    }
    assert.deepEqual(input, before);
  });
}

test('dense array preflight preserves valid singleton populations and allowed empty arrays', () => {
  const input = fixture();
  input.expected.documents.pop(); input.receipt.documents.pop();
  input.expected.purpose = input.receipt.purpose = input.first.purpose = 'health';
  input.expected.authority = input.first.authority = null;
  input.expected.documents[0].appliedCss = [];
  input.first.document.appliedCss = [];
  const before = copy(input);
  for (const result of [gate(input), terminal(input)]) {
    assert.equal(result.schemaValid, true);
    assert.equal(result.contractValid, true);
    assert.equal(result.admitted, true);
    assert.deepEqual(result.errors, []);
    assert.equal(result.runtimeAdmitted, false);
  }
  assert.deepEqual(input, before);
});

test('dense array preflight retains descriptor and plain-prototype rejection without index getters', () => {
  for (const variant of ['accessor', 'nonenumerable', 'custom-prototype']) {
    const input = fixture(), requests = input.first.document.requests;
    let reads = 0;
    if (variant === 'accessor') Object.defineProperty(requests, '0', {
      enumerable: true, get() {reads++; throw new Error('array index accessor must not execute');},
    });
    if (variant === 'nonenumerable') Object.defineProperty(requests, '0', {enumerable: false});
    if (variant === 'custom-prototype') Object.setPrototypeOf(requests, Object.create(Array.prototype));
    for (const result of [gate(input), terminal(input)]) {
      assert.equal(result.schemaValid, false);
      rejected(result, '.document.requests');
    }
    assert.equal(reads, 0);
  }
});
