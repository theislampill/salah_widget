'use strict';

// Source-only extraction controls. The guarded capture is read as bytes only.
// The oracle evaluates exactly four independently pinned spans, never its owner.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const ROOT = path.resolve(__dirname, '..');
const GENERATOR = 'tools/qa/r003f/r003f-extracted-source-generator.cjs';
const MODULE = 'tools/qa/r003f/original-b0-capture-checks.cjs';
const MANIFEST = 'tools/qa/r003f/original-b0-capture-checks.manifest.json';
const read = name => fs.readFileSync(path.join(ROOT, name));
const sha = value => createHash('sha256').update(value).digest('hex');
const plain = value => JSON.parse(JSON.stringify(value));
const PINS = {
  captureSource: { path: 'tools/qa/r003f_capture.cjs', bytes: 54327, sha256: 'bef7d68f46112993d3790e6fa9538668c891ed6d6e694b2553a40a63acfcf662' },
  callerSubject: { path: 'tools/qa/r003f/r003f-firefox-caller-subject.json', bytes: 4136, sha256: 'afec1072f301a03f5eefb2f15257c61c16f68d5193cdb862efd392b2a6c870a8' },
  productManifest: { path: 'docs/rlgwo-execution/r003f-pro-completion/firefox-new-serving-manifest.json', bytes: 15953, sha256: 'fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304' },
};
// Independent custody pins: these are not obtained from the generator/manifest.
const SPANS = [
  { id: 'ready-declaration', firstLine: 489, lastLineInclusive: 492, sourceByteOffset: 25203, bytes: 339, sha256: '8b37e0e5b5da2b58ce221b1c3685c79e289178a7d0fca7c2d2127ce82421fec6' },
  { id: 'before-capture-assertion', firstLine: 558, lastLineInclusive: 558, sourceByteOffset: 28940, bytes: 68, sha256: 'b2dbe2c1987e52493da3f0288fa2bf7abe5e6d720e88086cb4d18c45f7cf200f' },
  { id: 'after-capture-assertions', firstLine: 636, lastLineInclusive: 639, sourceByteOffset: 33755, bytes: 390, sha256: 'c90e138085e714211bd0b4d3b62c8d00f7977c75b7740c2a325c2bd95e1c136b' },
  { id: 'after-census-assertions', firstLine: 683, lastLineInclusive: 684, sourceByteOffset: 36911, bytes: 201, sha256: 'c09fe3a7e0b0a58d47d4da5a8d42e4d0f620b806ce7df0873c121da700de5be7' },
];
const EXPORTS = ['assertB0AfterCapture', 'assertB0AfterCensus', 'assertB0BeforeCapture', 'readyB0'];
const inputs = () => Object.fromEntries(Object.entries(PINS).map(([key, pin]) => [key, read(pin.path)]));
function generator() {
  const api = require(path.join(ROOT, GENERATOR));
  assert.equal(typeof api.buildB0CaptureCheckArtifacts, 'function', 'new generator API is not implemented (availability baseline only)');
  return api;
}
function checkSource() {
  assert.equal(fs.existsSync(path.join(ROOT, MODULE)), true, 'new check module is not implemented (availability baseline only)');
  return read(MODULE).toString('utf8');
}
function evaluate(source) {
  const imports = [];
  const context = {
    module: { exports: {} },
    require(name) { imports.push(name); assert.equal(name, 'node:assert/strict'); return assert; },
  };
  for (const key of ['process', 'window', 'document', 'fetch', 'Date', 'performance', 'setTimeout', 'setInterval', 'queueMicrotask', 'Buffer', 'global']) {
    Object.defineProperty(context, key, { get() { throw new Error(`forbidden check effect: ${key}`); } });
  }
  vm.runInNewContext(source, context, { timeout: 1000 });
  assert.deepEqual(imports, ['node:assert/strict']);
  return context.module.exports;
}
function originalSpans() {
  const source = read(PINS.captureSource.path);
  assert.equal(source.length, PINS.captureSource.bytes);
  assert.equal(sha(source), PINS.captureSource.sha256);
  return SPANS.map(span => {
    const bytes = source.subarray(span.sourceByteOffset, span.sourceByteOffset + span.bytes);
    assert.equal(bytes.length, span.bytes);
    assert.equal(sha(bytes), span.sha256);
    assert.deepEqual(bytes, Buffer.from(source.toString('utf8').split(/(?<=\n)/).slice(span.firstLine - 1, span.lastLineInclusive).join('')));
    return bytes.toString('utf8');
  });
}
function oracle() {
  const [ready, before, after, census] = originalSpans();
  return evaluate("'use strict';\nconst assert = require('node:assert/strict');\nconst cell = Object.freeze({tier:'initial',twilight:false,skyOnly:false});\n" + ready +
    '\nfunction assertB0BeforeCapture(state) {\n' + before + '}\n' +
    'function assertB0AfterCapture(state, after) {\n' + after + '}\n' +
    'function assertB0AfterCensus(after, censusAfter) {\n' + census + '}\n' +
    'module.exports = Object.freeze({readyB0:ready,assertB0BeforeCapture,assertB0AfterCapture,assertB0AfterCensus});\n');
}
const good = () => ({ composed: true, moonReady: true, disc: { width: 2 }, tier: 'initial-v5' });
const stable = () => ({ ...good(), disc: { width: 2, x: 4, height: 3 }, strap: { x: 8, width: 9 }, strapFilters: ['blur(1px)'], header: { x: 1, height: 24 } });
const readyVectors = [
  ['minimal initial state', good, true],
  ['unrequired refined quality and reference up', () => ({ ...good(), quality: 'other', up: 0 }), true],
  ['unrequired twilight fields', () => ({ ...good(), solar: { nativeLunarElevation: 90 }, truth: { moonCalendarOpacity: 0 } }), true],
  ['truthy flags', () => ({ ...good(), composed: 'yes', moonReady: {} }), true],
  ['positive string width retains coercion', () => ({ ...good(), disc: { width: '2' } }), true],
  ['positive infinite width retains original comparison', () => ({ ...good(), disc: { width: Infinity } }), true],
  ['missing disc', () => ({ ...good(), disc: undefined }), false],
  ['null disc', () => ({ ...good(), disc: null }), false],
  ['missing width', () => ({ ...good(), disc: {} }), false],
  ['zero width', () => ({ ...good(), disc: { width: 0 } }), false],
  ['negative width', () => ({ ...good(), disc: { width: -1 } }), false],
  ['NaN width', () => ({ ...good(), disc: { width: NaN } }), false],
  ['nonnumeric width', () => ({ ...good(), disc: { width: 'bad' } }), false],
  ['missing tier', () => ({ ...good(), tier: undefined }), false],
  ['wrong tier', () => ({ ...good(), tier: 'other' }), false],
  ['refined tier even with refined quality', () => ({ ...good(), tier: 'refined-terrain', quality: 'empirical-adaptive' }), false],
  ['empty state retains undefined', () => ({}), undefined],
  ['primitive state does not become healthy', () => 0, undefined],
];
for (const field of ['composed', 'moonReady']) {
  for (const [name, value] of [['false', false], ['zero', 0], ['empty', ''], ['null', null], ['undefined', undefined], ['NaN', NaN]]) {
    readyVectors.push([`${field} ${name} retains the expression result`, () => ({ ...good(), [field]: value }), value]);
  }
}
const readyCheck = (api, vector) => assert.ok(Object.is(api.readyB0(vector[1]()), vector[2]), vector[0]);
const ERROR = {
  before: 'requested tier was lost before capture',
  readiness: 'requested presentation was lost during capture',
  disc: 'lunar geometry moved during capture',
  strap: 'weather strap geometry moved during capture',
  filters: 'strap filters changed during capture',
  censusDisc: 'lunar geometry changed during pixel census',
  header: 'header geometry changed during pixel census',
};
function assertionCheck(run, message, operator) {
  // Node may append a structural diff to an explicit deep-equality message.
  // Check its exact authored line here; full error parity is checked below.
  assert.throws(run, error => error.name === 'AssertionError' && error.code === 'ERR_ASSERTION' && error.message.split('\n')[0] === message && error.operator === operator);
}
const failures = [
  ['before', 'assertB0BeforeCapture', () => [{ ...good(), moonReady: false }], '=='],
  ['readiness', 'assertB0AfterCapture', () => [stable(), { ...stable(), moonReady: false }], '=='],
  ['disc', 'assertB0AfterCapture', () => [stable(), { ...stable(), disc: { ...stable().disc, x: 5 } }], 'deepStrictEqual'],
  ['strap', 'assertB0AfterCapture', () => [stable(), { ...stable(), strap: { x: 9, width: 9 } }], 'deepStrictEqual'],
  ['filters', 'assertB0AfterCapture', () => [stable(), { ...stable(), strapFilters: ['none'] }], 'deepStrictEqual'],
  ['censusDisc', 'assertB0AfterCensus', () => [stable(), { ...stable(), disc: { width: 4 } }], 'deepStrictEqual'],
  ['header', 'assertB0AfterCensus', () => [stable(), { ...stable(), header: { x: 2, height: 24 } }], 'deepStrictEqual'],
];
function failureCheck(api, row) { assertionCheck(() => api[row[1]](...row[2]()), ERROR[row[0]], row[3]); }

// Breaks caught: wrong slice/selection and weaker or stricter readiness semantics.
// Both subjects must independently meet explicit hand-derived vectors.
for (const [label, getApi] of [['original oracle', oracle], ['generated checks', () => evaluate(checkSource())]]) {
  for (const vector of readyVectors) test(`${label}: readiness ${vector[0]}`, () => readyCheck(getApi(), vector));
  for (const [name, value] of [['null', null], ['undefined', undefined]]) test(`${label}: ${name} state throws instead of becoming healthy`, () => {
    assert.throws(() => getApi().readyB0(value), error => error.name === 'TypeError');
  });
  test(`${label}: stable assertions return undefined and do not alter supplied state`, () => {
    const api = getApi(), before = stable(), after = stable(), census = stable(), frozen = JSON.stringify([before, after, census]);
    assert.equal(api.assertB0BeforeCapture(before), undefined);
    assert.equal(api.assertB0AfterCapture(before, after), undefined);
    assert.equal(api.assertB0AfterCensus(after, census), undefined);
    assert.equal(JSON.stringify([before, after, census]), frozen);
  });
  for (const row of failures) test(`${label}: ${row[0]} failure retains original assertion and message`, () => failureCheck(getApi(), row));
  test(`${label}: post-capture failure order is readiness then disc then strap then filters`, () => {
    const api = getApi(), before = stable(), after = { ...stable(), moonReady: false, disc: { width: 3 }, strap: {}, strapFilters: [] };
    assertionCheck(() => api.assertB0AfterCapture(before, after), ERROR.readiness, '==');
    after.moonReady = true; assertionCheck(() => api.assertB0AfterCapture(before, after), ERROR.disc, 'deepStrictEqual');
    after.disc = before.disc; assertionCheck(() => api.assertB0AfterCapture(before, after), ERROR.strap, 'deepStrictEqual');
    after.strap = before.strap; assertionCheck(() => api.assertB0AfterCapture(before, after), ERROR.filters, 'deepStrictEqual');
  });
  test(`${label}: census disc assertion precedes header assertion`, () => {
    const api = getApi(), after = stable(), census = { ...stable(), disc: {}, header: {} };
    assertionCheck(() => api.assertB0AfterCensus(after, census), ERROR.censusDisc, 'deepStrictEqual');
    census.disc = after.disc; assertionCheck(() => api.assertB0AfterCensus(after, census), ERROR.header, 'deepStrictEqual');
  });
  test(`${label}: optional equality fields may both be absent`, () => {
    assert.equal(getApi().assertB0AfterCapture(good(), good()), undefined);
    assert.equal(getApi().assertB0AfterCensus(good(), good()), undefined);
  });
  test(`${label}: deep equality stays strict rather than JSON or coercive equality`, () => {
    const after = { ...stable(), strap: { x: '8', width: 9 } };
    assertionCheck(() => getApi().assertB0AfterCapture(stable(), after), ERROR.strap, 'deepStrictEqual');
    assertionCheck(() => getApi().assertB0AfterCensus({ disc: { width: NaN } }, { disc: { width: null } }), ERROR.censusDisc, 'deepStrictEqual');
  });
  test(`${label}: short circuit and getters preserve original read order`, () => {
    const api = getApi(), reads = [];
    const state = { get composed() { reads.push('composed'); return true; }, get moonReady() { reads.push('moonReady'); return 1; }, get disc() { reads.push('disc'); return { get width() { reads.push('width'); return 2; } }; }, get tier() { reads.push('tier'); return 'initial-v5'; }, get solar() { throw Error('unselected twilight read'); }, get truth() { throw Error('unselected twilight read'); }, get quality() { throw Error('unselected refined read'); } };
    assert.equal(api.readyB0(state), true);
    assert.deepEqual(reads, ['composed', 'moonReady', 'disc', 'width', 'tier']);
    assert.equal(api.readyB0({ composed: 0, get moonReady() { throw Error('short circuit lost'); } }), 0);
  });
  test(`${label}: caller arguments cannot select refined or skyOnly bypasses`, () => {
    const api = getApi(), refined = { ...good(), tier: 'refined-terrain', quality: 'empirical-adaptive' };
    assert.equal(api.readyB0(refined, { tier: 'refined' }), false);
    assertionCheck(() => api.assertB0AfterCapture(stable(), { ...stable(), moonReady: false }, { skyOnly: true }), ERROR.readiness, '==');
  });
}

// Break caught: the promised API is absent. This RED is availability only.
test('new generator API and exactly two artifact paths are available', () => {
  const result = generator().buildB0CaptureCheckArtifacts(inputs());
  assert.deepEqual(result.map(row => row.path), [MODULE, MANIFEST]);
  for (const row of result) { assert.deepEqual(Object.keys(row).sort(), ['content', 'path']); assert.equal(Buffer.isBuffer(row.content), true); }
});
// Breaks caught: hash validation of one subject with generation from another,
// ignored inputs, coercion, partial pins, output aliasing or nondeterminism.
for (const key of Object.keys(PINS)) {
  for (const [label, change] of [['missing', () => undefined], ['string', value => value.toString('utf8')], ['typed array', value => new Uint8Array(value)]]) {
    test(`input custody: ${key} refuses ${label}`, () => {
      const api = generator(), value = inputs(); value[key] = change(value[key]);
      assert.throws(() => api.buildB0CaptureCheckArtifacts(value), { name: 'TypeError', message: `expected Buffer: ${key}` });
    });
  }
  for (const [label, change] of [['same-length drift outside selected spans', value => { value[0] ^= 1; return value; }], ['truncation', value => value.subarray(0, value.length - 1)]]) {
    test(`input custody: ${key} refuses ${label}`, () => {
      const api = generator(), value = inputs(); value[key] = change(value[key]);
      assert.throws(() => api.buildB0CaptureCheckArtifacts(value), { message: `source-drift:${key}` });
    });
  }
  test(`input custody: ${key} alternating getter is read exactly once`, () => {
    const api = generator(), value = inputs(), first = value[key], second = Buffer.from(first); second[0] ^= 1;
    const expected = api.buildB0CaptureCheckArtifacts(inputs()); let reads = 0;
    Object.defineProperty(value, key, { get() { return ++reads === 1 ? first : second; } });
    assert.deepEqual(api.buildB0CaptureCheckArtifacts(value), expected); assert.equal(reads, 1);
  });
}
for (const [earlier, later] of [['captureSource', 'callerSubject'], ['captureSource', 'productManifest'], ['callerSubject', 'productManifest']]) {
  test(`input custody: ${later} cannot mutate already verified ${earlier}`, () => {
    const api = generator(), value = inputs(), ownedByCaller = value[earlier], original = Buffer.from(ownedByCaller), pinnedLater = value[later];
    const expected = api.buildB0CaptureCheckArtifacts(inputs()); let reads = 0;
    Object.defineProperty(value, later, { get() { reads++; ownedByCaller.fill(0); return pinnedLater; } });
    assert.deepEqual(api.buildB0CaptureCheckArtifacts(value), expected);
    assert.equal(reads, 1); assert.notDeepEqual(ownedByCaller, original);
  });
}
test('input custody: later unverified source mutation refuses the entire call', () => {
  const api = generator(), value = inputs(), pinned = value.captureSource;
  Object.defineProperty(value, 'captureSource', { get() { value.callerSubject[0] ^= 1; return pinned; } });
  assert.throws(() => api.buildB0CaptureCheckArtifacts(value), { message: 'source-drift:callerSubject' });
});
test('generation is deterministic and results do not alias earlier output buffers', () => {
  const api = generator(), value = inputs(), first = api.buildB0CaptureCheckArtifacts(value), second = api.buildB0CaptureCheckArtifacts(value);
  assert.deepEqual(first, second);
  first[0].content.fill(0);
  assert.deepEqual(api.buildB0CaptureCheckArtifacts(value), second);
  for (const row of second) assert.deepEqual(row.content, read(row.path));
});
test('generated import has exactly four frozen exports and only the literal Node assertion dependency', () => {
  const api = evaluate(checkSource());
  assert.deepEqual(Object.keys(api).sort(), EXPORTS); assert.equal(Object.isFrozen(api), true);
  assert.deepEqual(EXPORTS.map(key => api[key].length), [2, 2, 1, 1]);
  assert.equal(api.readyB0(good()), true);
  assert.equal(api.assertB0BeforeCapture(good()), undefined);
  assert.equal(api.assertB0AfterCapture(stable(), stable()), undefined);
  assert.equal(api.assertB0AfterCensus(stable(), stable()), undefined);
});
test('generated failures retain the complete original Node error fields and appended diffs', () => {
  const original = oracle(), actual = evaluate(checkSource());
  const failure = (api, row) => {
    try { api[row[1]](...row[2]()); assert.fail('required assertion missing'); }
    catch (error) { return { name: error.name, code: error.code, message: error.message, operator: error.operator, actual: error.actual, expected: error.expected, generatedMessage: error.generatedMessage }; }
  };
  for (const row of failures) assert.deepEqual(failure(actual, row), failure(original, row));
});
test('manifest binds full inputs, selected scene, literal copied spans and gap-free wrapper bytes', () => {
  const output = generator().buildB0CaptureCheckArtifacts(inputs()), moduleBytes = output[0].content, manifest = JSON.parse(output[1].content);
  assert.equal(manifest.schema, 'R003F/original-b0-capture-check-extraction/1');
  assert.equal(manifest.nativeQualified, false); assert.equal(manifest.fullCell1CComplete, false); assert.equal(manifest.productionConstructor, false);
  assert.deepEqual(manifest.inputBindings, PINS);
  const subject = JSON.parse(read(PINS.callerSubject.path)), product = JSON.parse(read(PINS.productManifest.path));
  assert.deepEqual(manifest.selectedScene, subject.scene); assert.deepEqual(manifest.selectedScene, product.scope.scene);
  assert.deepEqual(manifest.privateCell, { tier: 'initial', twilight: false, skyOnly: false });
  assert.deepEqual(manifest.exports.slice().sort(), EXPORTS);
  assert.deepEqual(manifest.generated, { path: MODULE, bytes: moduleBytes.length, sha256: sha(moduleBytes) });
  assert.equal(manifest.source.commit, 'c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f');
  assert.deepEqual(manifest.copiedSpans.map(({ generatedByteOffset, sourcePath, ...span }) => span), SPANS);
  const original = read(PINS.captureSource.path);
  for (const row of manifest.copiedSpans) {
    assert.equal(row.sourcePath, PINS.captureSource.path);
    const actual = moduleBytes.subarray(row.generatedByteOffset, row.generatedByteOffset + row.bytes);
    assert.deepEqual(actual, original.subarray(row.sourceByteOffset, row.sourceByteOffset + row.bytes));
    assert.equal(sha(actual), row.sha256);
  }
  const regions = [...manifest.copiedSpans, ...manifest.newWrappers].sort((a, b) => a.generatedByteOffset - b.generatedByteOffset);
  let cursor = 0; const ids = new Set();
  for (const row of regions) {
    assert.equal(ids.has(row.id), false); ids.add(row.id);
    assert.equal(row.generatedByteOffset, cursor); assert.ok(row.bytes > 0);
    assert.equal(sha(moduleBytes.subarray(cursor, cursor + row.bytes)), row.sha256); cursor += row.bytes;
  }
  assert.equal(cursor, moduleBytes.length);
  assert.equal(manifest.copiedSpans.reduce((sum, row) => sum + row.bytes, 0), 998);
  assert.equal(manifest.referenceOnlySpans.length, 13); assert.equal(manifest.omittedOriginalBranches.length, 24);
  for (const row of [...manifest.referenceOnlySpans, ...manifest.omittedOriginalBranches]) assert.equal(sha(original.subarray(row.sourceByteOffset, row.sourceByteOffset + row.bytes)), row.sha256);
  assert.equal(manifest.closureMap.length, 12);
});
const OLD_OUTPUTS = [
  ['tools/qa/r003f/original-page-functions.cjs', 9284, 'a846837106defa1923764105e22705d411ec30cee46cdd54dcd17bfc9eaada1e'],
  ['tools/qa/r003f/original-source.manifest.json', 10542, '18dacd22a91e5a03c25e7f41ee14d534be5cc3d830a445b941d371224b563a54'],
  ['tools/qa/r003f/firefox-health-bodies.inventory.json', 9149, '81bd99d01abaf9397092a8b403becbd9e89d2f119fbf195793ecdbe629cd8f4f'],
  ['tools/qa/r003f/firefox-health-bodies/health-1.html', 426, '5437cda20148a1f877a19a8920d585dd067dc79699ed184ae02fbc142aaf4ae5'],
  ['tools/qa/r003f/firefox-health-bodies/config.js.body', 44, 'bcb0f939e637a2a1798c989f367b8bf7b19254f4ed4da273f7745da392503042'],
  ['tools/qa/r003f/firefox-health-bodies/native-sky.css.body', 59, 'c546ce2fd7b8ecea5f7754916b95fc0f294a980c019bf07ee5bb92d6b65cf67f'],
  ['tools/qa/r003f/firefox-health-bodies/native-sky.js.body', 92, '31e5be8e72497bb0ccad8fdac50eff4148e6abc6d896c82ebd29f9dbc3b66b71'],
  ['tools/qa/r003f/firefox-health-bodies/native-data-404.empty', 0, 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855'],
  ['tools/qa/r003f/firefox-health-bodies/health-2.html', 339, '5806a7ffcffaa56e84329f0531aba5cfe372179c19d837fddadea8b5068ace32'],
  ['tools/qa/r003f/firefox-health-bodies/native-data-200.js.body', 42, '5c9982733d7326fe6a5625053216350f166847440c3f6bc3953cfdc5600f2f69'],
];
test('old generator body/dependencies, original 23 controls and ten output bytes are preserved', () => {
  const source = read(GENERATOR), bodyStart = source.indexOf('function buildSourceArtifacts(inputs) {');
  assert.ok(bodyStart > 0); assert.equal(sha(source.subarray(bodyStart, bodyStart + 9167)), 'cd65cba54b2b9372226a336f792f7b15f9cb2d0ca89eaca8bf1b3f4a1858bc3b');
  assert.equal(sha(source.subarray(source.indexOf('const { createHash }'), bodyStart)), '651cc3551a7f5cfe6f3e272f07752d97b192040f85b12de4828a444f7dfea256');
  assert.equal(sha(read('tests/r003f-extracted-source.test.cjs')), 'd8c819455fe91453d6b52e72b4a62b4ba934aaf653754d60371664cf178e8148');
  const output = generator().buildSourceArtifacts({ captureSource: read(PINS.captureSource.path), healthFixture: read('tools/qa/r003f/r003f-firefox-health-fixture.json'), productManifest: read(PINS.productManifest.path), prayerTemplate: read('tests/r0002-ordinary.json') });
  assert.deepEqual(output.map(row => row.path), OLD_OUTPUTS.map(row => row[0]));
  for (const [i, row] of output.entries()) {
    assert.equal(row.content.length, OLD_OUTPUTS[i][1]); assert.equal(sha(row.content), OLD_OUTPUTS[i][2]); assert.deepEqual(row.content, read(row.path));
  }
});

// Actual mutations of the generated source; each must make an independent
// semantic control fail. Their rejection is a discriminator, not an owner defect.
function replaceOnce(source, search, replacement) {
  assert.equal(source.split(search).length, 2, 'mutant must replace exactly one actual source region');
  return source.replace(search, replacement);
}
for (const [name, replacement, vector] of [
  ['composed-only', '  const ready = state => state.composed;\n', ['moonReady required', () => ({ ...good(), moonReady: false }), false]],
  ['always-ready', '  const ready = state => true;\n', ['composed required', () => ({ ...good(), composed: false }), false]],
  ['wrong-tier', null, readyVectors[0]],
]) test(`mutation discriminator rejects ${name}`, t => {
  const source = checkSource(), original = originalSpans()[0];
  const mutated = replacement === null ? replaceOnce(source, "cell.tier === 'initial'", "cell.tier === 'refined'") : replaceOnce(source, original, replacement);
  const api = evaluate(mutated);
  assert.throws(() => readyCheck(api, vector), { code: 'ERR_ASSERTION' });
  t.diagnostic(`actual mutant ${name}: independent expected readiness failed as required`);
});
for (const row of failures) test(`mutation discriminator rejects omitted ${row[0]} assertion`, t => {
  const source = checkSource(), line = source.split(/(?<=\n)/).find(line => line.includes(`'${ERROR[row[0]]}'`));
  assert.ok(line); const api = evaluate(replaceOnce(source, line, ''));
  assert.throws(() => failureCheck(api, row), { code: 'ERR_ASSERTION' });
  t.diagnostic(`actual mutant omitted-${row[0]}: original negative assertion control failed as required`);
});
