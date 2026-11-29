'use strict';

// Source-only controls. No browser, server, provider, Playwright or original
// capture owner is imported. CLI inputs are read as bytes, never evaluated.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHash } = require('node:crypto');

const ROOT = path.resolve(__dirname, '..');
const SOURCE = path.join(ROOT, 'tools/qa/r003f/original-page-functions.cjs');
const GENERATOR = path.join(ROOT, 'tools/qa/r003f/r003f-extracted-source-generator.cjs');
const MANIFEST = path.join(ROOT, 'tools/qa/r003f/original-source.manifest.json');
const HEALTH = path.join(ROOT, 'tools/qa/r003f/firefox-health-bodies.inventory.json');
const args = Object.create(null);
for (let i = 2; i < process.argv.length; i += 2) {
  assert.ok(['--capture-source', '--health-fixture', '--product-manifest', '--prayer-template'].includes(process.argv[i]));
  assert.ok(process.argv[i + 1]);
  assert.equal(args[process.argv[i]], undefined);
  args[process.argv[i]] = process.argv[i + 1];
}
const inputPaths = {
  captureSource: args['--capture-source'] || path.join(ROOT, 'tools/qa/r003f_capture.cjs'),
  healthFixture: args['--health-fixture'] || path.join(ROOT, 'tools/qa/r003f/r003f-firefox-health-fixture.json'),
  productManifest: args['--product-manifest'] || path.join(ROOT, 'docs/rlgwo-execution/r003f-pro-completion/firefox-new-serving-manifest.json'),
  prayerTemplate: args['--prayer-template'] || path.join(ROOT, 'tests/r0002-ordinary.json'),
};
const read = file => fs.readFileSync(file);
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
function required(file) {
  assert.equal(fs.existsSync(file), true, `required source artifact is not implemented: ${path.relative(ROOT, file)}`);
  return file;
}
function helpers() { return require(required(SOURCE)); }
function generator() { return require(required(GENERATOR)); }
function inputs() { return Object.fromEntries(Object.entries(inputPaths).map(([key, file]) => [key, read(file)])); }
function json(file) { return JSON.parse(read(required(file))); }
function runPageFunction(fn, argument, context) {
  context.__argument = argument;
  return vm.runInNewContext(`(${fn.toString()})(__argument)`, context, { timeout: 1000 });
}
const plain = value => JSON.parse(JSON.stringify(value));

// Break caught: an extraction silently edits an original body, changes an input
// identity, or grows into the full controller rather than the approved helpers.
test('copied bodies and original constants retain exact byte ownership', () => {
  const manifest = json(MANIFEST);
  const original = read(inputPaths.captureSource);
  const produced = read(required(SOURCE));
  assert.equal(original.length, 54327);
  assert.equal(sha(original), 'bef7d68f46112993d3790e6fa9538668c891ed6d6e694b2553a40a63acfcf662');
  assert.equal(manifest.source.commit, 'c6927a66d3e46ff7bbe6378106d707f4c3ee8c8f');
  assert.equal(manifest.source.sha256, sha(original));
  assert.equal(manifest.generated.sha256, sha(produced));
  assert.deepEqual(manifest.copiedSpans.map(row => row.id), [
    'original-zone', 'original-instant', 'original-fragment',
    'weather-fixture', 'passive-state', 'terminal-sky', 'pixel-census',
    'prayer-fixture', 'held-release', 'served-fragment',
  ]);
  for (const row of manifest.copiedSpans) {
    const ownerBytes = original.subarray(row.sourceByteOffset, row.sourceByteOffset + row.bytes);
    const resultBytes = produced.subarray(row.generatedByteOffset, row.generatedByteOffset + row.bytes);
    assert.deepEqual(resultBytes, ownerBytes, row.id);
    assert.equal(sha(resultBytes), row.sha256, row.id);
    assert.deepEqual(ownerBytes, Buffer.from(original.toString('utf8').split(/(?<=\n)/)
      .slice(row.firstLine - 1, row.lastLineInclusive).join('')), row.id);
  }
});

// Break caught: module import installs the original guard, touches the browser
// realm, schedules work, performs I/O, or exports the blocked orchestrator.
test('helper import is inert without original owner, guard or browser globals', () => {
  const source = read(required(SOURCE)).toString('utf8');
  const context = { module: { exports: {} } };
  for (const key of ['require', 'process', 'window', 'document', 'fetch', 'setTimeout', 'setInterval']) {
    Object.defineProperty(context, key, { get() { throw new Error(`forbidden import effect: ${key}`); } });
  }
  vm.runInNewContext(source, context, { timeout: 1000 });
  assert.deepEqual(Object.keys(context.module.exports).sort(), [
    'ORIGINAL_CONTEXT_OPTIONS', 'ORIGINAL_INSTANT', 'createHeldRelease', 'createPrayerFixture',
    'readPixelContext', 'readState', 'readTurnoverSky', 'servedHashB0', 'weatherFixture',
  ]);
  assert.equal(Object.isFrozen(context.module.exports), true);
});

// Break caught: the original prayer closure is missing its zone/template, mutates
// its input, aliases prior results, or broadens the original hostname/path match.
test('prayer fulfillment retains date, timezone and cloned template semantics', () => {
  const templateBytes = read(inputPaths.prayerTemplate);
  assert.equal(sha(templateBytes), '40c6412a36a4644ec9db9a5c92ae2e682aa22dfd6bac45be249886cfe7e76282');
  const template = JSON.parse(templateBytes);
  const before = JSON.stringify(template);
  const fixture = helpers().createPrayerFixture(template);
  const response = fixture(new URL('https://api.aladhan.com/v1/timings/15-11-2026?method=2'));
  assert.equal(response.code, 200);
  assert.equal(response.status, 'OK');
  assert.equal(response.data.meta.timezone, 'America/New_York');
  assert.deepEqual(response.data.date.gregorian, {
    date: '15-11-2026', day: '15', year: '2026', month: { number: 11, en: 'November' },
  });
  assert.deepEqual(response.data.timings, {
    Fajr: '05:00', Sunrise: '06:00', Dhuhr: '12:00', Asr: '15:30',
    Sunset: '18:00', Maghrib: '18:00', Isha: '19:30',
  });
  assert.equal(JSON.stringify(template), before);
  response.data.timings.Fajr = 'mutated prior result';
  assert.equal(fixture(new URL('https://api.aladhan.com/v1/timings/01-01-2027')).data.timings.Fajr, '05:00');
  assert.deepEqual(fixture(new URL('https://api.aladhan.com/v1/timings/01-01-2027')).data.date.gregorian,
    { date: '01-01-2027', day: '01', year: '2027', month: { number: 1, en: 'January' } });
  for (const url of [
    'https://api.aladhan.com.evil.invalid/v1/timings/15-11-2026',
    'https://api.aladhan.com/v1/timings/5-11-2026',
    'https://api.aladhan.com/v1/timings/15-11-2026/extra',
  ]) assert.equal(fixture(new URL(url)), null);
});

// Break caught: construction releases responses, release copies a stale set,
// calls a different terminal operation, or swallows the original destroy error.
test('held release acts only when invoked and uses the explicit live collection', () => {
  const calls = [];
  const held = new Set();
  const first = { destroyed: false, destroy() { this.destroyed = true; calls.push('first'); held.delete(this); } };
  const second = { destroyed: false, destroy() { this.destroyed = true; calls.push('second'); held.delete(this); } };
  held.add(first);
  const release = helpers().createHeldRelease(held);
  held.add(second);
  assert.deepEqual(calls, []);
  release();
  assert.deepEqual(calls, ['first', 'second']);
  assert.equal(first.destroyed && second.destroyed, true);
  assert.equal(held.size, 0);
  release();
  assert.deepEqual(calls, ['first', 'second']);
  const failure = new Error('inert owned response destroy failed');
  assert.throws(helpers().createHeldRelease(new Set([{ destroy() { throw failure; } }])), error => error === failure);
});

// Break caught: a new public cell argument enables an unreviewed owner/simulation
// scene; context allocation or mutable context settings sneak into the data cell.
test('B0 URL and context options expose only the frozen data selection', () => {
  const h = helpers();
  assert.equal(h.servedHashB0(), '#lat=28.54&lon=-81.38&label=Orlando&method=2&tz=America%2FNew_York&seed=1&qa=1&simMoon=0.85&simWax=0&simMoonAlt=-20&simMoonH=150');
  assert.throws(() => h.servedHashB0({ owner: true, f: 0.1 }), /does not accept scene arguments/);
  assert.equal(h.ORIGINAL_INSTANT, '2026-11-15T09:42:00Z');
  assert.deepEqual(h.ORIGINAL_CONTEXT_OPTIONS, {
    viewport: { width: 325, height: 530 }, deviceScaleFactor: 1,
    timezoneId: 'America/New_York', locale: 'en-US', reducedMotion: 'reduce',
  });
  assert.equal(Object.isFrozen(h.ORIGINAL_CONTEXT_OPTIONS), true);
  assert.equal(Object.isFrozen(h.ORIGINAL_CONTEXT_OPTIONS.viewport), true);
  assert.throws(() => { h.ORIGINAL_CONTEXT_OPTIONS.viewport.width = 326; }, TypeError);
});

function weatherRealm() {
  class FrozenDate extends Date {
    constructor(...values) { super(...(values.length ? values : ['2026-11-15T09:42:00Z'])); }
    static now() { return Date.parse('2026-11-15T09:42:00Z'); }
    getTimezoneOffset() { return 300; }
  }
  const passed = [];
  const window = { fetch(input, options) { passed.push({ input, options, bound: this === window }); return 'inert-original-fetch-result'; } };
  return { passed, window, location: { href: 'http://127.0.0.1:43991/index.html' }, URL, Date: FrozenDate, Response };
}

// Break caught: an extracted weather function starts provider traffic, loses the
// fixed local-time sampling, changes defaults, or alters nonfixture pass-through.
test('weather fixture retains synthetic defaults and original pass-through', async () => {
  const realm = weatherRealm();
  runPageFunction(helpers().weatherFixture, {}, realm);
  const response = await realm.window.fetch('https://api.open-meteo.com/v1/forecast');
  const body = await response.json();
  assert.equal(body.timezone, 'America/New_York');
  assert.equal(body.utc_offset_seconds, -18000);
  assert.equal(body.current.time, '2026-11-15T04:42');
  assert.equal(body.current.weather_code, 0);
  assert.equal(body.current.cloud_cover, 0);
  assert.equal(body.current.visibility, 24000);
  assert.equal(body.current.relative_humidity_2m, 70);
  assert.equal(body.hourly.time.length, 72);
  assert.equal(body.hourly.time[0], '2026-11-15T02:00');
  assert.equal(body.hourly.time[71], '2026-11-18T01:00');
  assert.deepEqual(realm.passed, []);
  const input = { url: '/config.js' }, options = { cache: 'no-store' };
  assert.equal(realm.window.fetch(input, options), 'inert-original-fetch-result');
  assert.equal(realm.passed[0].input, input);
  assert.equal(realm.passed[0].options, options);
  assert.equal(realm.passed[0].bound, true);
});

test('weather fixture retains explicit weather inputs and radar rejection', async () => {
  const realm = weatherRealm();
  runPageFunction(helpers().weatherFixture, { code: 63, cover: 85, visibility: 1200, humidity: 90 }, realm);
  const body = await (await realm.window.fetch({ url: 'https://api.open-meteo.com/v1/forecast' })).json();
  assert.deepEqual([body.current.weather_code, body.current.cloud_cover, body.current.visibility, body.current.relative_humidity_2m], [63, 85, 1200, 90]);
  assert.equal(body.hourly.weather_code.length, 72);
  assert.equal(body.hourly.weather_code.every(value => value === 63), true);
  await assert.rejects(realm.window.fetch('https://api.rainviewer.com/public/weather-maps.json'),
    error => error.name === 'TypeError' && error.message === 'Synthetic radar unavailable');
  assert.deepEqual(realm.passed, []);
});

function stateRealm() {
  const counts = { observe: 0, resources: 0 };
  const element = (left, top, width, height, extra = {}) => ({
    getBoundingClientRect: () => ({ left, top, width, height }), ...extra,
  });
  const card = element(100, 200, 325, 530, { classList: new Set(['real-sky-composed', 'moon-ready']) });
  card.classList.contains = value => card.classList.has(value);
  const disc = element(120, 225, 50, 50);
  const strap = element(102, 203, 70, 10, { textContent: 'Prayer strap' });
  const detail = { width: 325, height: 530 };
  const elements = new Map([
    ['.c', card], ['.moccluder', disc], ['.moon-detail-canvas', detail],
    ['.wt', strap], ['.h .wt', strap], ['.h .e', strap], ['.buckle', element(110, 202, 15, 12)],
  ]);
  const runtime = { observe() { counts.observe++; return { state: {
    visibleSource: 'initial-v5', quality: 'source-fixture', current: true, status: 'ready',
    errors: [], reason: null, accepted: { scene: { profile: { mode: 'reference' } } }, calendarProxyWeight: 0.25,
  } }; } };
  for (const name of ['surface', 'state', 'detailEnabled']) {
    Object.defineProperty(runtime, name, { get() { throw new Error(`adopting diagnostic: ${name}`); } });
  }
  const window = {
    SalahMoonRuntime: runtime,
    qaState: () => ({ sunEl: -19, moonTruth: { kind: 'synthetic' }, wxTruth: { kind: 'synthetic-weather' }, render: { acceptedUtcMs: 123 } }),
    model: () => ({ nowAbs: 100, nowMin: 282, sunrise: 360, sunset: 1080 }),
    solarElevationDeg: (model, nowAbs) => { assert.equal(nowAbs, model.nowAbs); return -17; },
    SalahSkyPreview: { state: { solarAltitudeDeg: -20, status: 'ready', reason: null } },
    SalahRealSky: { state: { status: 'ready', reason: null, errors: [], renders: 2, presentationDraws: 3, presentationUtcMs: 123 } },
    SalahRealSkyAssets: { state: { status: 'source-fixture' } },
  };
  return {
    counts, window, URL,
    document: { readyState: 'complete', querySelector: selector => elements.get(selector) || null,
      querySelectorAll: selector => { assert.equal(selector, '.h *'); return [strap]; } },
    getComputedStyle: element => element === card ? { getPropertyValue: name => { assert.equal(name, '--moonbeam'); return ' 0.3 '; } }
      : element === detail ? { visibility: 'visible' } : { backdropFilter: 'blur(4px)', webkitBackdropFilter: '' },
    performance: { getEntriesByType(type) {
      counts.resources++;
      assert.equal(type, 'resource');
      return [{ name: 'http://127.0.0.1:43991/config.js', startTime: 1 },
        { name: 'http://127.0.0.1:43991/real-sky/native-data.js?nativeSkyGeneration=2', startTime: 2, responseStart: 3, responseEnd: 4, transferSize: 5, encodedBodySize: 6, decodedBodySize: 7 }];
    } },
  };
}

// Break caught: reads adopt Moon state, omit browser-realm dependencies, lose card
// coordinates, or unconditionally expose optional asset state.
test('state reader observes passively and retains the original geometry/data mapping', () => {
  const realm = stateRealm();
  const value = plain(runPageFunction(helpers().readState, false, realm));
  assert.equal(realm.counts.observe, 1);
  assert.deepEqual(value.card, { x: 100, y: 200, width: 325, height: 530 });
  assert.deepEqual(value.disc, { x: 20, y: 25, width: 50, height: 50 });
  assert.equal(value.tier, 'initial-v5');
  assert.equal(value.up, 1);
  assert.equal(value.beam, '0.3');
  assert.deepEqual(value.detail, { width: 325, height: 530, visibility: 'visible' });
  assert.deepEqual(value.strapFilters, ['blur(4px)', 'blur(4px)']);
  assert.deepEqual(value.solar, { timetableElevation: -17, nativeLunarElevation: -19, minute: 282, sunrise: 360, sunset: 1080, refinedPreviewElevation: -20 });
  assert.equal(Object.hasOwn(value, 'nativeSkyAssets'), false);
  assert.deepEqual(plain(runPageFunction(helpers().readState, true, realm)).nativeSkyAssets, { status: 'source-fixture' });
});

// Break caught: optional resource tracing becomes an unconditional resource read,
// query matching changes, or the helper invents timeout/cancellation behavior.
test('terminal sky reader retains optional resource attribution and null fallbacks', () => {
  const realm = stateRealm();
  const h = helpers();
  const without = plain(runPageFunction(h.readTurnoverSky, false, realm));
  assert.equal(realm.counts.resources, 0);
  assert.equal(Object.hasOwn(without, 'assetResources'), false);
  assert.deepEqual(without.sky, { status: 'ready', reason: null, errors: [], renders: 2, draws: 3, publishedUtcMs: 123 });
  const withTrace = plain(runPageFunction(h.readTurnoverSky, true, realm));
  assert.deepEqual(withTrace.assetResources, [{ name: 'http://127.0.0.1:43991/real-sky/native-data.js?nativeSkyGeneration=2', startTime: 2, responseStart: 3, responseEnd: 4, transferSize: 5, encodedBodySize: 6, decodedBodySize: 7 }]);
  assert.equal(realm.counts.resources, 1);
  realm.window = {};
  realm.document.querySelector = () => null;
  assert.deepEqual(plain(runPageFunction(h.readTurnoverSky, false, realm)), {
    readyState: 'complete', assets: null, sky: null, preview: null, composed: false, moonReady: false,
  });
});

// Break caught: sampled dimensions, card offsets, the annulus predicate or owner
// run preservation drift during extraction. DOM hits are inert deterministic data.
test('pixel context retains 325 by 530 sampling and optional owner runs', () => {
  const root = { localName: 'div', id: 'card', classList: ['c'], matches: value => value === '.c', closest: () => null };
  const positions = [];
  const context = { document: { elementsFromPoint(x, y) { positions.push([x, y]); return [root]; } } };
  const state = { card: { x: 10, y: 20 }, disc: { x: 90.5, y: 90.5, width: 20, height: 20 } };
  const skyOnly = plain(runPageFunction(helpers().readPixelContext, { state, dpr: 1, owners: false }, context));
  assert.equal(skyOnly.skyIndices.includes(100 * 325 + 111), true);
  assert.equal(skyOnly.skyIndices.includes(100 * 325 + 100), false);
  assert.equal(skyOnly.skyIndices.includes(100 * 325 + 117), false);
  assert.deepEqual(skyOnly.ownerRuns, []);
  assert.deepEqual(skyOnly.ownerLabels, []);
  assert.equal(positions.some(([x, y]) => x === 121.5 && y === 120.5), true);
  positions.length = 0;
  const owners = plain(runPageFunction(helpers().readPixelContext, { state, dpr: 1, owners: true }, context));
  assert.equal(positions.length, 172250);
  assert.deepEqual(positions[0], [10.5, 20.5]);
  assert.deepEqual(positions.at(-1), [334.5, 549.5]);
  assert.deepEqual(owners.ownerRuns, [[0, 172250, 'div.card.c']]);
  assert.deepEqual(owners.ownerLabels, ['div.card.c']);
});

// Break caught: materialization rewrites bytes, strips the newline, invents a
// nonempty 404, deduplicates requests, or confuses body files with product assets.
test('health inventory contains seven exact bodies and ten distinct local requests', () => {
  const inventory = json(HEALTH);
  const fixtureBytes = read(inputPaths.healthFixture);
  assert.equal(sha(fixtureBytes), '2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395');
  const fixture = JSON.parse(fixtureBytes);
  assert.equal(inventory.origin, 'http://127.0.0.1:43991');
  assert.equal(inventory.nativeQualified, false);
  assert.equal(inventory.files.length, 7);
  assert.equal(inventory.files.reduce((n, file) => n + file.bytes, 0), 1002);
  assert.equal(inventory.localRequests.length, 10);
  assert.equal(inventory.externalAborts.length, 1);
  assert.equal(new Set(inventory.localRequests.map(row => `${row.pageId}/${row.requestIndex}`)).size, 10);
  for (const row of inventory.localRequests) {
    const page = fixture.pages[row.pageIndex];
    const expected = page.requests[row.requestIndex];
    assert.equal(row.pageId, page.id);
    for (const key of ['url', 'method', 'resourceType', 'status', 'mime', 'bytes', 'sha256', 'routeDisposition', 'terminal']) {
      assert.deepEqual(row[key], expected[key], `${row.pageId}/${row.requestIndex}/${key}`);
    }
    const file = inventory.files.find(file => file.path === row.bodySourcePath);
    assert.ok(file);
    const body = read(path.join(ROOT, row.bodySourcePath));
    assert.deepEqual(body, Buffer.from(expected.body, 'utf8'));
    assert.equal(body.length, file.bytes);
    assert.equal(sha(body), file.sha256);
    assert.equal(file.sha256, row.sha256);
  }
  assert.deepEqual(inventory.pages.map(row => ({ id: row.id, url: row.url, documentSha256: row.documentSha256,
    markers: row.markers, pageErrors: row.pageErrors, style: row.style })),
  fixture.pages.map(({ id, url, documentSha256, markers, pageErrors, style }) => ({ id, url, documentSha256, markers, pageErrors, style })));
});

test('same native-data URL preserves page-specific empty404 and nonempty200', () => {
  const inventory = json(HEALTH);
  const first = inventory.localRequests.find(row => row.pageId === 'new-health-1' && row.requestIndex === 4);
  const second = inventory.localRequests.find(row => row.pageId === 'new-health-2' && row.requestIndex === 4);
  assert.equal(first.url, second.url);
  assert.equal(first.status, 404);
  assert.equal(first.mime, 'text/javascript');
  assert.equal(first.resourceType, 'script');
  assert.equal(first.terminal, 'requestfinished');
  assert.equal(first.bytes, 0);
  assert.equal(sha(read(path.join(ROOT, first.bodySourcePath))), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
  assert.equal(read(path.join(ROOT, first.bodySourcePath)).length, 0);
  assert.equal(second.status, 200);
  assert.equal(second.bytes, 42);
  assert.notEqual(first.bodySourcePath, second.bodySourcePath);
});

test('declared external abort stays separate with no response body or status', () => {
  const [row] = json(HEALTH).externalAborts;
  assert.deepEqual(row, {
    pageId: 'new-health-1', pageIndex: 0, requestIndex: 5,
    url: 'https://r003f-health.invalid/declared-negative', method: 'GET', resourceType: 'fetch',
    status: null, mime: null, bytes: 0, sha256: null, bodySourcePath: null,
    routeDisposition: 'abort-declared', terminal: 'requestfailed',
  });
});

// Break caught: the generator depends on local paths, writes as an import effect,
// or fails to recreate the reviewed source/body inventory from frozen byte inputs.
test('pure generator reproduces every generated artifact deterministically', () => {
  const { buildSourceArtifacts } = generator();
  const values = inputs();
  const first = buildSourceArtifacts(values);
  const second = buildSourceArtifacts(values);
  assert.equal(first.length, 10);
  assert.deepEqual(first.map(row => row.path), second.map(row => row.path));
  for (let i = 0; i < first.length; i++) {
    assert.deepEqual(first[i].content, second[i].content);
    assert.deepEqual(first[i].content, read(path.join(ROOT, first[i].path)), first[i].path);
    assert.equal(path.isAbsolute(first[i].path), false);
    assert.equal(first[i].path.split('/').includes('..'), false);
  }
});

for (const input of ['captureSource', 'healthFixture', 'productManifest', 'prayerTemplate']) {
  // Break caught: a changed input is silently accepted under an old source claim.
  test(`generator refuses source drift in ${input} before returning artifacts`, () => {
    const values = inputs();
    const drift = Buffer.from(values[input]);
    drift[0] ^= 1;
    values[input] = drift;
    assert.throws(() => generator().buildSourceArtifacts(values), new RegExp(`source-drift:${input}`));
  });
}

test('generator refuses non-byte input instead of coercing it', () => {
  const values = inputs();
  values.captureSource = values.captureSource.toString('utf8');
  assert.throws(() => generator().buildSourceArtifacts(values), /expected Buffer: captureSource/);
});

// F1 revision controls begin here. The complete original 19-control prefix above
// is unchanged. These four regressions exercise the generator's input boundary,
// not native execution, process ownership or canonical route admission.
function artifactJson(rows, suffix) {
  const row = rows.find(item => item.path.endsWith(suffix));
  assert.ok(row, `missing artifact ${suffix}`);
  return JSON.parse(row.content);
}

// Break caught: healthFixture's second getter result changes 404 to 200 while
// output continues to carry the digest of the first, pinned fixture.
test('F1 health getter is read once and cannot replace admitted status bytes', () => {
  const values = inputs();
  const pinned = values.healthFixture;
  const changed = JSON.parse(pinned);
  changed.pages[0].requests[4].status = 200;
  const substituted = Buffer.from(JSON.stringify(changed, null, 2) + '\n');
  let reads = 0;
  Object.defineProperty(values, 'healthFixture', {
    enumerable: true, get() { return ++reads === 1 ? pinned : substituted; },
  });
  const output = generator().buildSourceArtifacts(values);
  const inventory = artifactJson(output, '/firefox-health-bodies.inventory.json');
  const row = inventory.localRequests.find(item => item.pageId === 'new-health-1' && item.requestIndex === 4);
  assert.equal(row.status, 404, 'output must use the admitted fixture, not a later getter result');
  assert.equal(inventory.sourceFixture.sha256, '2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395');
  assert.equal(reads, 1);
});

// Break caught: productManifest's second getter result changes the recorded
// selected scene after the original full manifest digest has been admitted.
test('F1 product getter is read once and cannot replace admitted scene bytes', () => {
  const values = inputs();
  const pinned = values.productManifest;
  const changed = JSON.parse(pinned);
  changed.scope.scene.f = 0.1;
  const substituted = Buffer.from(JSON.stringify(changed, null, 2) + '\n');
  let reads = 0;
  Object.defineProperty(values, 'productManifest', {
    enumerable: true, get() { return ++reads === 1 ? pinned : substituted; },
  });
  const output = generator().buildSourceArtifacts(values);
  const manifest = artifactJson(output, '/original-source.manifest.json');
  assert.equal(manifest.selectedScene.f, 0.85, 'selected scene must come from the admitted manifest');
  assert.equal(manifest.inputBindings.productManifest.sha256, 'fc29743b1f40d19b6b5cd043ecfff3a16ca8adb1c952f8aab41e3e1a77d34304');
  assert.equal(reads, 1);
});

// Break caught: extraction rereads captureSource on every span, even when a
// substituted complete source happens to retain all included span bytes.
test('F1 capture getter is read once across every copied source span', () => {
  const values = inputs();
  const pinned = values.captureSource;
  const substituted = Buffer.from(pinned);
  substituted[0] ^= 1; // Outside the included spans; whole-owner pin still differs.
  let reads = 0;
  Object.defineProperty(values, 'captureSource', {
    enumerable: true, get() { return ++reads === 1 ? pinned : substituted; },
  });
  const output = generator().buildSourceArtifacts(values);
  const helper = output.find(item => item.path.endsWith('/original-page-functions.cjs'));
  assert.ok(helper);
  assert.equal(sha(helper.content), 'a846837106defa1923764105e22705d411ec30cee46cdd54dcd17bfc9eaada1e');
  assert.equal(reads, 1, 'later extraction must not reread the caller property');
});

// Break caught: merely retaining a Buffer reference leaves its bytes writable by
// a later input getter after the earlier Buffer's hash has already passed.
test('F1 later getter cannot mutate a previously validated caller-owned buffer', () => {
  const values = inputs();
  const callerHealth = values.healthFixture;
  const pinnedProduct = values.productManifest;
  const token = Buffer.from('"status": 404');
  const statusOffset = callerHealth.indexOf(token) + token.length - 3;
  assert.ok(statusOffset >= token.length - 3);
  let productReads = 0;
  Object.defineProperty(values, 'productManifest', {
    enumerable: true,
    get() {
      productReads++;
      callerHealth.write('200', statusOffset, 'utf8');
      return pinnedProduct;
    },
  });
  const output = generator().buildSourceArtifacts(values);
  assert.equal(JSON.parse(callerHealth).pages[0].requests[4].status, 200, 'the caller-owned bytes really changed during the call');
  const inventory = artifactJson(output, '/firefox-health-bodies.inventory.json');
  const row = inventory.localRequests.find(item => item.pageId === 'new-health-1' && item.requestIndex === 4);
  assert.equal(row.status, 404, 'validated owned bytes must be isolated from later caller mutations');
  assert.equal(row.bytes, 0);
  assert.equal(inventory.sourceFixture.sha256, '2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395');
  assert.equal(productReads, 1);
});
