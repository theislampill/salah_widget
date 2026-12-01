'use strict';

const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {spawnSync} = require('node:child_process');

function card(surfaceGain, shift = 0, skyCode = 26) {
  const width = 128, height = 128;
  const data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = x + 0.5 - 64 - shift, dy = y + 0.5 - 64;
      const i = 4 * (y * width + x);
      const lit = Math.max(0, Math.min(1, (dx + 8) / 18));
      const terrain = 0.16 + 0.055 * Math.sin(x * 1.6 + y * 2.7) + 0.035 * Math.cos(y * 0.7);
      const earth = 0.008 + 0.004 * Math.sin(x * 0.75 + y * 0.41);
      const linear = 0.004 + surfaceGain * (earth + lit * terrain);
      const code = Math.round(255 * (linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055));
      data.fill(Math.hypot(dx, dy) < 40 ? code : skyCode, i, i + 3);
      data[i + 3] = 255;
    }
  }
  return {width, height, data};
}

const geometry = {cx: 64, cy: 64, R: 40};

test('R003F one-code and alpha-only outside changes have an exact census', () => {
  const M = require('./r003f_metrics.cjs');
  const base = card(1);
  for (const [x, y, channel, delta] of [[4, 7, 1, 1], [8, 5, 3, -1]]) {
    const image = {...base, data: Buffer.from(base.data)};
    image.data[4 * (y * image.width + x) + channel] += delta;
    const diff = M.diff(base, image, geometry);
    assert.deepEqual(diff.classes, {disc106: 0, outside106: 1});
    assert.equal(diff.differing, 1);
    assert.deepEqual(diff.outsideList.map(({x, y, d, s}) => [x, y, d, s]), [[x, y, 1, delta]]);
  }
});

const S = require('./r003f_scenes.cjs');
const R = require('./r003f_rows.cjs');
const B = require('./r003f_browser.cjs');
const baseCommit = '349b0e16be16f9aeb1796b0d06bdd31852f44fb9';
const baseCitations = /\]\((?:\.\.\/\.\.\/|https:\/\/github\.com\/theislampill\/salah_widget\/blob\/349b0e16be16f9aeb1796b0d06bdd31852f44fb9\/)([^#)]+)#L(\d+)\) `([^\n`]+)`/g;
const instant = S.NIGHT, epochMinute = instant / 60000;
const fixtureTimings = require('../../tests/r0002-ordinary.json').timings;
const zeroLight = Object.fromEntries(['eligibility', 'illumination', 'beam', 'cloudLight', 'localStarWash', 'localGlow',
  'halo', 'corona', 'paraselenae'].map(k => [k, 0]));
const cell = S.cell('test', {f: 0.85, alt: -1.5});
function observed(altitudeDeg = -1.5, phaseFraction = 0.85, minute = epochMinute) {
  const key = {epochMinute: minute, minute: 282 + minute - epochMinute, context: '28.54|-81.38|America/New_York'};
  const reason = altitudeDeg <= -2 ? 'below-horizon' : phaseFraction <= 0.02 ? 'near-new' : 'eligible';
  const light = {...zeroLight, eligible: reason === 'eligible', reason};
  const geometry = {fresh: true, produced: key, expected: key, altitudeDeg, phaseFraction, light};
  const step = Math.floor(instant / 900000) * 900000;
  const weather = {rawCode: 0, lane: 'live', currentWeatherSource: 'current (Open-Meteo model estimate)',
    requests: {weather: {admission: 'admitted'}},
    consumed: {sourceValidAt: step, retrievedAt: instant, lane: 'live'}, model: {sourceValidAt: step, retrievedAt: instant}};
  return {surface: {identity: 'A', status: 'v5-terrain', visibleSource: 'refined-terrain', quality: 'empirical-adaptive'},
    runtime: {current: true, profile: 'p', scene: {mode: 'calendar-canonical', profile: {mode: 'calendar'}},
      up: Math.max(0, Math.min(1, (altitudeDeg + 2) / 6))},
    composed: true, moonReady: true, pending: false, fonts: 'loaded', prayerRows: 6, prayerReady: true,
    prayerFixture: fixtureTimings, prayerDisplay: Object.entries(fixtureTimings).filter(([key]) => key !== 'Sunset'),
    prayerDate: '15-11-2026', sunAltitude: -17, presentable: true, nativeHourAngle: 150, clockMs: instant,
    weather, cloud: 0, humidity: 30, visibility: 24000, weatherDay: 0, beam: '0',
    weatherCandidate: {src: 'current', currentValidAt: step, retrievedAt: instant},
    skyPublication: {identity: 'sky-A', utcMs: instant, retained: false, observer: {latDeg: 28.54, lonDeg: -81.38},
      weather: {accepted: true, source: 'current', temperatureC: (18 - 32) * 5 / 9, aerosolTau550: 0.06}},
    moon: {waxing: true, moonlightOpacity: 0, lunarLight: light, currentGeometry: geometry,
      lastConsumed: {status: 'completed', fresh: true, observation: structuredClone(geometry)}}};
}

test('R003F capture rejects a stable replacement after settle and publication drift', () => {
  const a = observed(), replacement = observed(), publication = observed();
  replacement.surface.identity = 'B';
  publication.skyPublication.identity = 'sky-B';
  assert.equal(B.captureAdmission(a, a, {settled: true, state: a}, 'refined', 'calendar').admitted, true);
  assert.equal(B.captureAdmission(replacement, replacement, {settled: true, state: a}, 'refined', 'calendar').admitted, false);
  assert.equal(B.captureAdmission(a, publication, {settled: true, state: a}, 'refined', 'calendar').admitted, false);
  assert.equal(B.captureAdmission(a, a, {settled: true, state: a}, 'initial', 'calendar').admitted, false);
  assert.equal(B.captureAdmission(a, a, {settled: true, state: a}, 'refined', 'reference').admitted, false);
  const different = observed(-1.5, 0.85, epochMinute + 1);
  assert.equal(B.sameScene(a, different), false);
  const motion = structuredClone(a), advanced = structuredClone(a);
  for (const state of [motion, advanced]) {
    state.weather.lane = state.weather.consumed.lane = 'preview';
    state.weatherCandidate.src = state.skyPublication.weather.source = 'forecast';
  }
  advanced.clockMs += 300;
  advanced.sunAltitude += 0.001;
  advanced.moon.currentGeometry.light = {...advanced.moon.currentGeometry.light, beam: 0.001};
  assert.equal(B.captureAdmission(motion, advanced, null, 'refined', 'calendar', cell, {moving: true}).admitted, true);
  advanced.moon.currentGeometry.light.eligible = false;
  assert.equal(B.captureAdmission(motion, advanced, null, 'refined', 'calendar', cell, {moving: true}).admitted, false);
});

test('R003F DB2 rejects stale consumption and the wrong unrounded altitude', () => {
  const stale = observed(20);
  stale.runtime.up = 0.5 / 6;
  stale.moon.lastConsumed.observation = observed(-1.5, 0.85, epochMinute - 1).moon.currentGeometry;
  assert.equal(R.db2(stale, -1.5)?.verdict ?? 'INCONCLUSIVE', 'INCONCLUSIVE');
  assert.equal(R.db2(observed(20), -1.5)?.verdict ?? 'INCONCLUSIVE', 'INCONCLUSIVE');
  const shifted = observed(-1.5);
  shifted.runtime.up = 0;
  assert.equal(R.db2(shifted, -1.5).verdict, 'FAIL');
  assert.equal(R.db2(observed(-1.5), -1.5).verdict, 'PASS');
  const sunlit = observed(-1.5);
  sunlit.sunAltitude = 1;
  assert.equal(R.db2(sunlit, -1.5), null);
});

test('R003F F-INV-1 catches actual opacity and forced eligible light', () => {
  const state = observed(-20);
  assert.equal(R.light(state).zero, true);
  state.moon.moonlightOpacity = 0.01;
  assert.equal(R.light(state).zero, false);
  state.moon.moonlightOpacity = 0;
  state.moon.lunarLight.eligible = true;
  state.moon.lastConsumed.observation.light.eligible = true;
  assert.equal(R.light(state).zero, false);
  state.moon.lastConsumed.observation.fresh = false;
  assert.equal(R.light(state), null);
});

test('R003F state-only runner captures every requested arm and preserves a rejected PNG', async t => {
  const {stateOnly} = require('./r003f_run.cjs');
  const target = S.PLANS.ineligible[0], state = observed(20, 0.01);
  state.moon.lunarLight.eligible = false;
  state.moon.lunarLight.reason = 'near-new';
  state.moon.lastConsumed.observation.light = structuredClone(state.moon.lunarLight);
  t.mock.method(B, 'open', async (_ctx, _site, _cell, {arm}) => ({
    sha256: arm, page: {waitForTimeout: async () => {}, close: async () => {}, arm}
  }));
  t.mock.method(B, 'readState', async () => state);
  t.mock.method(B, 'capture', async page => ({state, admitted: page.arm === 'B0',
    reason: page.arm === 'B0' ? null : 'publication changed', sha256: page.arm + '-capture'}));
  const result = await stateOnly({}, {}, {arms: ['B0', 'B4'], tier: 'refined'}, target, '');
  assert.equal(result.status, 'incomplete');
  assert.deepEqual(result.captures.map(c => [c.arm, c.pixelSha256, c.inv1.verdict]),
    [['B0', 'B0-capture', 'PASS'], ['B4', 'B4-capture', 'INCONCLUSIVE']]);
});

test('R003F DB3 requires a continuous blend with stable paint and comparable minutes', () => {
  const {scoreRun, compareRuns} = require('./r003f_motion.cjs');
  const frame = (minute, altitude, litL) => ({minute, altitude, litL, stable: true,
    surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'}, profileMode: 'calendar',
    light: {eligible: altitude > -2}, db2: {verdict: 'PASS'}});
  const missing = [frame(100, -2.5, 2), frame(101, -2.2, 2), frame(132, 6, 20)];
  assert.equal(scoreRun(missing).complete, false);
  const good = [frame(101, -2.2, 2), frame(102, -1, 4), frame(103, 1, 6), frame(104, 4, 8)];
  const baseline = scoreRun(good);
  assert.equal(baseline.maximumPerMinute, 2);
  assert.equal(baseline.skippedMinuteControl, 4);
  const step = scoreRun(good.map((f, i) => ({...f, litL: i ? 8 : 2})));
  assert.equal(compareRuns(baseline, step), 'FAIL');
  assert.equal(compareRuns(baseline, scoreRun(good.map(f => ({...f, minute: f.minute + 1})))), 'INCONCLUSIVE');
  assert.equal(scoreRun(good.map((f, i) => i === 1 ? {...f, stable: false, light: null} : f)).complete, false);
});

test('R003F owner trial gives G0 the observed altitude and hour angle', () => {
  const owner = S.PLANS.owner[0], state = observed(-81.9, 0.314);
  state.nativeHourAngle = 147.1;
  assert.equal(owner.alt, null);
  assert.equal(S.observedMoon(owner, state).alt, -81.9);
  assert.equal(new URLSearchParams(S.g0Cell(owner, state).hash.slice(1)).get('simMoonAlt'), '-81.9');
  assert.equal(S.g0Cell(owner, state).H, 147.1);
  assert.equal(B.sameScene(state, observed(-20, 0.01), {companion: true}), false);
});

test('R003F reverse repeats carry their own B0 and check the painted displacement', () => {
  const {repeatBaseline, displacement} = require('./r003f_run.cjs');
  const samples = [{arm: 'B0', repeat: 0, sha256: 'first'}, {arm: 'B4', repeat: 1}, {arm: 'B0', repeat: 1, sha256: 'second'}];
  assert.equal(repeatBaseline(samples, 1).sha256, 'second');
  assert.equal(repeatBaseline(samples, 2), undefined);
  const base = {cx: 269, cy: 56, R: 50, footprint: {cx: 269, cy: 56, R: 51, ry: 51}};
  const moved = {cx: 209, cy: 116, R: 50, footprint: {cx: 209, cy: 116, R: 51, ry: 51}};
  assert.equal(displacement(base, moved).admitted, true);
  moved.footprint.cx = 149;
  assert.equal(displacement(base, moved).admitted, false);
  assert.ok(!S.STYLES.moonaway.includes('moon-detail-canvas'));
});

test('R003F required mutant survival and missing REF dark median block qualification', () => {
  const C = require('./r003f_criteria.cjs');
  const model = C.prepare(card(0.25), card(1), geometry, 0.004, 0.25);
  assert.equal(C.evaluate({...model, dark: []}, card(0.5), 0.5).inv5c.pass, null);
  assert.equal(R.qualify('PASS', ['PASS']), 'FAIL');
  assert.equal(R.qualify('PASS', ['INCONCLUSIVE']), 'INCONCLUSIVE');
  assert.equal(R.qualify('PASS', ['FAIL'], 0), 'PASS');
  assert.equal(R.qualify('PASS', ['FAIL'], null), 'INCONCLUSIVE');
  const result = R.amended(card(0.25), card(1), card(0.5), geometry, 0.004, {g0: 0.25, g: 0.5}, 0.5);
  assert.equal(result.inv4c.qualification, 'PASS');
  assert.equal(result.inv5c.qualification, 'PASS');
  const literal = R.literalControls(card(0.25), card(1), card(0.5), Mmask(model), geometry);
  assert.equal(literal.refSelf.max, 0);
  assert.ok(literal.floor.ratio < 0.9);
  assert.equal(literal.floorDetected, 'PASS');
  assert.ok(literal.gamma.max > 0.5);
});

function Mmask(model) {
  return {lit: model.lit, dark: model.dark, G0: model.offset};
}

test('R003F reporting keeps partial matrix gaps and overlapping plans with repeat envelopes', () => {
  const {summarize, ownerStrips} = require('./r003f_report.cjs');
  const point = {...cell, alt: -20, hash: S.BASE + S.moon(0.85, 1, -20)};
  const cap = (repeat, value) => ({arm: 'B0', repeat, settled: true, maskRegistered: true,
    pixelSha256: 'frame-' + repeat, metrics: {dLitSky: value}, maskSha256: 'mask'});
  const data = {schema: 'r003f-p1/3', commit: 'a', indexSha256: 'b', measurementSha256: toolDigest, engine: 'chromium', version: '148', dpr: 1,
    tier: 'refined', style: 'shipped', control: null, disposition: 'completed', expectedCells: ['one'], obtainedCells: ['one'], arms: ['B0'],
    isolationFinalized: true, network: {ok: true, allowedOffLoopback: 0},
    cells: [{id: 'one', scene: point, captures: [cap(0, 5), cap(1, 7)]}]};
  const duplicate = {...data, plan: 'leg-half-full'};
  const rows = summarize([{dir: 'a', data}, {dir: 'b', data: duplicate}]);
  assert.equal(rows.rows.length, 1);
  assert.equal(rows.rows[0].spread, null);
  assert.equal(rows.rows[0].missingComparators.length, 11);
  assert.deepEqual(rows.rows[0].repeatEnvelopes[0].spread, {n: 2, min: 5, max: 7});
  const strip = ownerStrips(rows.rows).find(s => s.cell === 'f0.85-wax-a-20-clear' && s.engine === 'chromium' && s.dpr === 1);
  assert.ok(!strip.missing.includes('B0'));
  assert.ok(strip.missing.includes('B4') && strip.missing.includes('REF') && strip.missing.includes('+20° physical'));
  const partial = summarize([{dir: 'a', data: {...data, disposition: 'interrupted', cells: []}}]);
  assert.equal(partial.status, 'INCOMPLETE');
  assert.deepEqual(partial.runs[0].missingCells, ['one']);
});

test('R003F scene admission requires prayer and weather consumption, and sky excludes translated hits', () => {
  const state = observed();
  assert.equal(B.sceneReady(state, cell), true);
  const pending = {...state, prayerReady: false};
  assert.equal(B.sceneReady(pending, cell), false);
  const expired = structuredClone(state);
  expired.weather.consumed.sourceValidAt -= 900000;
  assert.equal(B.sceneReady(expired, cell), false);
  const img = card(0);
  const g = {cx: 64, cy: 64, R: 10};
  const points = [64 * 128 + 62, 64 * 128 + 63];
  const result = R.skyControl(img, {lit: points}, g, 1, {L: 9}, [], new Set([points[0] - 22]));
  assert.equal(result.information.pixels, 1);
  assert.equal(typeof result.information.detector, 'string');
});

test('R003F manual inventory covers owned recipes and helpers exactly once', () => {
  const fs = require('node:fs');
  const manifest = require('../../tests/regression-population.json');
  const expected = fs.readdirSync(__dirname).filter(file => file.startsWith('r003f_'))
    .map(file => 'tools/qa/' + file).sort();
  const entries = [...manifest.commands.flatMap(c => c.covers ?? []),
    ...manifest.modules.map(m => m.path), ...manifest.exclusions.map(e => e.path)];
  assert.deepEqual(entries.filter(p => p.startsWith('tools/qa/r003f_')).sort(), expected);
  for (const name of ['run', 'report', 'gain']) {
    const manual = manifest.exclusions.find(e => e.path === `tools/qa/r003f_${name}.cjs`);
    assert.equal(manual.owner, 'R003F');
    assert.equal(manual.recipe.argv[1], manual.path);
    assert.ok(manual.recipe.protocol.length > 0);
  }
});

function historicalSource(repo, locator) {
  const result = spawnSync('git', ['show', locator], {cwd: repo, encoding: 'utf8'});
  if (result.status !== 0) {
    throw Object.assign(new Error('SETUP_INCOMPLETE: unavailable historical blob ' + locator),
      {code: 'SETUP_INCOMPLETE', cause: result.error ?? result.stderr.trim()});
  }
  return result.stdout.split(/\r?\n/);
}

test('R003F all §B base citations resolve and a deliberately wrong line is rejected', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const repo = path.resolve(__dirname, '../..');
  const doc = fs.readFileSync(path.join(repo, 'docs/state-contracts/R003F.md'), 'utf8');
  const refs = [...doc.matchAll(baseCitations)];
  assert.equal(refs.length, 31);
  const sources = new Map();
  const matches = ([, file, n, token], shift = 0) => {
    if (!sources.has(file)) sources.set(file, historicalSource(repo, baseCommit + ':' + file));
    return sources.get(file)[+n + shift - 1]?.includes(token) === true;
  };
  for (const ref of refs) assert.ok(matches(ref), ref[0]);
  assert.equal(matches(refs[0], 1), false);
});

test('R003F metrics locate lit and dark samples and detect a device-pixel translation', () => {
  const M = require('./r003f_metrics.cjs');
  const ref = card(1);
  const masks = M.masks(ref, geometry, 0.004);
  assert.ok(masks.lit.includes(64 * 128 + 88));
  assert.ok(masks.dark.includes(64 * 128 + 37));
  assert.ok(masks.lit.every(p => !masks.dark.includes(p)));
  const shifted = M.diff(ref, card(1, 1), geometry);
  assert.ok(shifted.classes.disc106 > 0);
  assert.equal(shifted.classes.outside106, 0);
  assert.equal(M.diff(ref, card(1), geometry).differing, 0);
  assert.equal(M.diff(ref, card(1, 0, 27), geometry).outsideList.length,
    M.diff(ref, card(1, 0, 27), geometry).classes.outside106);
});

test('R003F P1 sky and masks measure an independently encoded doubled gain', () => {
  const M = require('./r003f_metrics.cjs');
  const masks = M.masks(card(1), geometry, 0.004);
  const base = card(0.25);
  const raised = card(0.5);
  const sky = M.sky(base, geometry, 1, null, []);
  assert.equal(sky.fallback, 'none');
  assert.ok(Math.abs(sky.Y - M.DEC[26]) < 1e-12);
  const a = M.cellMetrics(base, masks, geometry, sky);
  const b = M.cellMetrics(raised, masks, geometry, sky);
  const baseY = M.Yplane(base);
  const y1 = M.mean(masks.lit.map(p => baseY[p]));
  const raisedY = M.Yplane(raised);
  const y2 = M.mean(masks.lit.map(p => raisedY[p]));
  assert.ok(Math.abs((y2 - 0.004) / (y1 - 0.004) - 2) < 0.02);
  assert.ok(b.dLitSky > a.dLitSky);
});

test('R003F amended criteria accept proportional gain and reject seven specified defects', () => {
  const C = require('./r003f_criteria.cjs');
  const ref = card(1), base = card(0.25), arm = card(0.5);
  const model = C.prepare(base, ref, geometry, 0.004, 0.25);
  const good = C.evaluate(model, arm, 0.5);
  assert.equal(good.inv4c.pass, true);
  assert.equal(good.inv5c.pass, true);
  assert.equal(C.evaluate(model, ref, 1).inv5c.residual, 0);
  assert.equal(C.evaluate(model, base, 0.25).inv4c.pass, true);
  for (const defect of ['floor', 'blur', 'compression', 'earthshine', 'gamma']) {
    assert.equal(C.evaluate(model, C.mutate(model, arm, defect), 0.5).inv4c.pass, false, defect);
  }
  assert.equal(C.evaluate(model, arm, 0.525).inv4c.slopePass, false);
  assert.equal(C.evaluate(model, C.mutate(model, arm, 'translation'), 0.5).inv5c.pass, false);
});

test('R003F missing contrast cannot pass the amended terminator criterion', () => {
  const C = require('./r003f_criteria.cjs');
  const model = C.prepare(card(0.25), card(1), geometry, 0.004, 0.25);
  assert.equal(C.evaluate(model, card(0), 0.5).inv5c.pass, null);
});

test('R003F verifies both served copies and all actual kernel phases and senses', async () => {
  const G = require('./r003f_gain.cjs');
  const result = await G.verify();
  assert.deepEqual(result.sizes, [160, 540]);
  assert.equal(result.rows.length, 36);
  assert.deepEqual(Object.keys(result.controls), ['baseline', 'B2', 'capRemoved', 'floorBelowBaseline', 'senseSwapped']);
  for (const [name, value] of Object.entries(result.controls)) assert.equal(value, true, name);
  assert.ok(result.rows.some(r => r.rules.B4.atCap && r.rules.B4.bytesEqualB0));
});

function scratch(t) {
  const root = fs.realpathSync(require('node:os').tmpdir());
  const dir = fs.mkdtempSync(path.join(root, 'r003f-'));
  assert.equal(path.dirname(fs.realpathSync(dir)), root);
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  return dir;
}

test('R003F review timetable reader requires each shipped event and a displayed time', async () => {
  const native = fs.readFileSync('src/native/index.html', 'utf8');
  const keys = JSON.parse(native.match(/const prayers = (\[[^\n]+\]);/)[1]);
  const times = require('../../tests/r0002-ordinary.json').timings;
  const rows = keys.map((key, i) => {
    const row = {dataset: {prayerKey: key}, querySelectorAll: () => [time]};
    const time = {textContent: i % 2 ? '7:04 AM' : times[key], closest: () => row};
    return row;
  });
  const read = list => B.readState({evaluate: callback => vm.runInNewContext(`(${callback})()`, {
    document: {fonts: {status: 'loaded'}, querySelector: selector => selector === '.c' ? {
      classList: {contains: () => true}, style: {getPropertyValue: () => '0'},
      querySelectorAll: selector => selector.endsWith('.tm') ? list.flatMap(r => r.querySelectorAll('.tm')) : list
    } : null},
    window: {qaState: () => ({cache: {prayerLoaded: true, prayerStale: false}})}
  })});
  assert.equal((await read(rows)).prayerReady, true);
  assert.equal((await read(rows.slice(1))).prayerReady, false);
  assert.equal((await read([rows[1], ...rows.slice(1)])).prayerReady, false);
  assert.equal((await read([{...rows[0], querySelectorAll: () => [{textContent: '—'}]}, ...rows.slice(1)])).prayerReady, false);
  assert.equal((await read([{...rows[0], querySelectorAll: () => [{textContent: '99:00'}]}, ...rows.slice(1)])).prayerReady, false);
  assert.equal((await read([{...rows[0], querySelectorAll: () => [{textContent: '05:00'}, {textContent: '06:00'}]}, ...rows.slice(1)])).prayerReady, false);
});

function blendWitness(html, altitude) {
  const clamp = x => Math.max(0, Math.min(1, x));
  const snapshots = [...html.matchAll(/function nativeLunarSnapshot\([\s\S]*?^}/gm)].map(([code]) =>
    vm.runInNewContext(`const MOON_SCALE_MIN=1.11,MOON_SCALE_MAX=1.13;(${code})(date,0,0,SIM)`,
      {clamp, date: new Date(S.NIGHT), SIM: {moon: 0.85, wax: '1', moonAlt: altitude, moonH: 150}}));
  assert.equal(snapshots.length, 2);
  const [head, moon] = snapshots;
  const capture = html.match(/window.SalahMoonHost=Object.freeze\(\{\s*(capture\(\)\{[\s\S]*?^ \}),/m)[1];
  const native = vm.runInNewContext(`const MOON_SCALE_MIN=1.11,MOON_SCALE_MAX=1.13;({${capture}}).capture()`, {
    skySceneIdentity: () => 'fixture', simNow: () => S.NIGHT, _runtimeGeneration: 0,
    moonSky: moon, nativeLunarPhaseDirection: () => ({}), _skySceneKey: '', _skyMoonPresence: 1,
    clamp, window: {devicePixelRatio: 1}, TIMESCALE: 0, document: {hidden: false}, $: () => null
  });
  return {head, moon, up: native.up, scaleBound: native.maximumPresentationRatio};
}

function mockStills(t, witness, strapWidth = () => 128, observePath = () => {}, hideImage = img => img,
    {afterCapture = () => {}, afterRead = () => {}, close = async () => {}, afterOpen = () => {},
      cleanSky = async () => []} = {}) {
  const phase = (point, reference, options) => {
    const state = observed(point.alt, point.f);
    state.moon.waxing = Boolean(point.wax);
    state.nativeHourAngle = point.H;
    state.weather.rawCode = point.wx.code;
    state.cloud = point.wx.cloud;
    state.humidity = point.wx.rh;
    state.visibility = point.wx.visibility;
    state.weatherDay = point.wx.isDay;
    state.skyPublication.weather.aerosolTau550 = 0.06 + 0.3 * Math.max(0, 1 - point.wx.visibility / 20000);
    state.runtime.up = options.control ? witness.control.up : witness.stock.up;
    observePath(state, options);
    if (reference) {
      state.runtime.profile = 'reference';
      state.runtime.scene.profile.mode = 'reference';
    }
    return state;
  };
  const image = (page, options) => {
    const scale = page.options.control ? witness.control.moon.scale : witness.stock.moon.scale;
    const snapshot = page.options.control ? witness.control.moon : witness.stock.moon;
    const gain = options.profile === 'reference' ? 1 : page.point.f === 0.01 ? 0 : page.options.control ? 0.01 : 0.4;
    const img = card(gain);
    return {img: page.options.style?.includes(S.STYLES.hidden) ? hideImage(img) : img,
      g: {cx: 64, cy: 64 + snapshot.y - witness.stock.moon.y,
      R: 40 * scale / witness.stock.moon.scale, ui: [], buckle: {x: 0, y: 0, w: 1, h: 1},
      dpr: 1, wt: {w: strapWidth(page)}}, sha256: 'png', admitted: true,
    state: phase(page.point, page.reference, page.options)};
  };
  t.mock.method(B, 'open', async (_ctx, _site, point, options = {}) => {
    const page = {point, options, reference: false, close: async function () { await close(this.captureName); },
      evaluate: async function (_fn, rect) { if (rect) return null; this.reference = true; }};
    afterOpen(page);
    return {page, sha256: 'entry', declarations: page.declarations};
  });
  t.mock.method(B, 'settle', async page => ({settled: true, state: phase(page.point, page.reference, page.options)}));
  t.mock.method(B, 'capture', async (page, _dir, name, options) => {
    page.captureName = name;
    const frame = image(page, options);
    afterCapture(frame, name, _dir);
    return frame;
  });
  t.mock.method(B, 'readState', async page => {
    const state = phase(page.point, page.reference, page.options);
    afterRead(state, page.captureName);
    return state;
  });
  t.mock.method(B, 'hitTest', async (_page, points) => points.map(() => ['.c']));
  t.mock.method(B, 'skyAllow', async () => null);
  t.mock.method(B, 'cleanSkyAllow', cleanSky);
}

test('R003F review blend seeds preserve geometry in both snapshots and reach still/transition scoring', async t => {
  const V = require('./r003f_variants.cjs');
  const runner = require('./r003f_run.cjs');
  const stock = fs.readFileSync('index.html', 'utf8');
  const dir = scratch(t);
  for (const [control, altitude] of [['shifted-blend', -1.5], ['reverse-blend', 2]]) {
    const overlaid = V.overlay(stock, 'B0', {control}).html;
    const witness = {stock: blendWitness(stock, altitude), control: blendWitness(overlaid, altitude)};
    for (const role of ['head', 'moon']) {
      assert.deepEqual({...witness.control[role]}, {...witness.stock[role]});
    }
    assert.equal(witness.control.scaleBound, witness.stock.scaleBound);
    assert.notEqual(witness.control.up, witness.stock.up);
    const headUp = /up:([^,]+),phaseDiameter:g.phaseDiameter/.exec(overlaid)[1];
    assert.equal(vm.runInNewContext(headUp, {moon: witness.control.head,
      clamp: x => Math.max(0, Math.min(1, x))}), witness.control.up);
    await t.test(control, async tt => {
      mockStills(tt, witness);
      const point = S.cell(control, {alt: altitude, f: 0.85});
      const captureDir = path.join(dir, point.id);
      fs.mkdirSync(captureDir);
      const result = await runner.stills({}, {}, {style: 'shipped', tier: 'refined', dpr: 1, plan: 'tr1',
        repeat: 2, arms: ['B0', 'CONTROL'], control}, point, captureDir);
      const candidate = result.captures.find(c => c.arm === 'CONTROL');
      assert.equal(candidate.settled, true);
      assert.equal(candidate.maskRegistered, true);
      assert.equal(candidate.db2.verdict, 'FAIL');
      assert.equal(result.status, 'captured');
      if (control === 'reverse-blend') {
        const stockLit = result.captures[0].metrics.litL;
        const cells = S.TR_ALTS.map(alt => alt === altitude ? {id: point.id, scene: point, ...result} :
          {id: 'alt' + alt, scene: {...point, alt}, captures: ['B0', 'CONTROL'].map(arm => ({
            arm, settled: true, maskRegistered: true, repeat: 0, file: 'endpoint.png', metrics: {litL: stockLit + (alt - altitude) * 0.5}
          }))});
        const [stockRow, seedRow] = runner.transition(cells, ['B0', 'CONTROL']);
        assert.equal(stockRow.monotonic, 'PASS');
        assert.equal(seedRow.monotonic, 'FAIL');
        assert.equal(seedRow.samples.find(s => s.alt === altitude).db2.verdict, 'FAIL');
      }
    });
  }
});

const toolDigest = 'a'.repeat(64);
const cardFixture = 'docs/moon/evidence/post-horizon/moon-http/opacity-control-restored.png';
function receipt(scene, {tier = 'refined', plan = 'd-all', engine = 'chromium', dpr = 1,
  mask = 'shared', lightness = 5, control = null, arm = 'B0'} = {}) {
  return {schema: 'r003f-p1/3', commit: 'a', indexSha256: 'b', measurementSha256: toolDigest,
    engine, version: '148', dpr, tier, plan, style: 'shipped', control, disposition: 'completed',
    expectedCells: scene ? [scene.id] : [], obtainedCells: scene ? [scene.id] : [],
    arms: [arm], isolationFinalized: true, network: {ok: true, allowedOffLoopback: 0}, cells: scene ? [{id: scene.id, scene,
      captures: [0, 1].map(repeat => ({arm, repeat, file: 'frame.png', settled: true, maskRegistered: true, maskSha256: mask,
        metrics: {dLitSky: lightness, litL: lightness},
        state: {moon: {currentGeometry: {altitudeDeg: scene.alt, phaseFraction: scene.f}, waxing: Boolean(scene.wax)},
          runtime: {up: 1}}, light: {eligible: true}}))
    }] : []};
}
const wrap = data => ({dir: '', data});

test('R003F follow-up: displayed native job must consume the intended weather', async () => {
  const {nativeJob} = await import('../../real-sky/native-contract.mjs');
  const haze = {...cell, wx: S.WX.haze};
  for (const units of ['f', 'c']) {
    const point = {...haze, hash: haze.hash + '&units=' + units};
    const state = observed();
    state.visibility = haze.wx.visibility;
    state.humidity = haze.wx.rh;
    const publish = (vis, temp) => {
      const job = nativeJob({utcMs: instant, sceneIdentity: 'scene', generation: 0, lat: 28.54, lon: -81.38,
        heightM: 30, camera: {azDeg: 0, altDeg: 0, fovYDeg: 90, rollDeg: 0}, units,
        weather: {vis, temp, src: 'current'}}, true);
      state.skyPublication = {identity: job.native.identity, utcMs: instant, retained: false, observer: job.observer,
        weather: {accepted: true, source: 'current', temperatureC: job.observer.temperatureC,
          aerosolTau550: job.options.atmosphere.aerosolTau550}};
    };
    publish(haze.wx.visibility, 18);
    assert.equal(B.sceneReady(state, point), true);
    publish(S.WX.clear.visibility, 18);
    assert.equal(B.sceneReady(state, point), false, 'clear publication substituted for haze');
    publish(haze.wx.visibility, 19);
    assert.equal(B.sceneReady(state, point), false, 'wrong temperature consumed');
  }
});

test('R003F follow-up: CSS-hidden capture must expose an unmasked detail-path sky', async t => {
  const {stills} = require('./r003f_run.cjs');
  const point = S.PLANS['d-all'].find(c => c.f === 0.85 && c.wax === 1);
  const witness = {stock: blendWitness(fs.readFileSync('index.html', 'utf8'), point.alt)};
  const args = {plan: 'd-all', dpr: 1, tier: 'refined', style: 'shipped', arms: ['B0'], repeat: 2};
  let backing = true, hide = true;
  mockStills(t, witness, undefined, (state, options) => {
    const hidden = options.style?.includes(S.STYLES.hidden);
    state.opacityPath = {moonSurface: backing ? 'native-300px-backing-canvas' : 'device-resolution-owned',
      moonAlpha: backing ? 1 : 0, moonPixels: backing ? 500 : 0, detailOwner: 'refined-sky',
      detailPainted: true, detailVisibility: hidden && hide ? 'hidden' : 'visible',
      groupVisibility: hidden && hide ? 'hidden' : 'visible',
      photoVisibility: hidden && hide ? 'hidden' : 'visible', skyVisibility: 'visible'};
  }, img => {
    const p = 4 * (64 * img.width + 40);
    img.data.fill(120, p, p + 3);
    return img;
  });
  const output = scratch(t);
  const run = () => stills(null, null, args, point, output);
  const denied = await run();
  assert.equal(denied.captures[0].opacity.verdict, 'INCONCLUSIVE');
  assert.equal(denied.opacityWitness.admitted, false);
  backing = false;
  const allowed = await run();
  assert.equal(allowed.opacityWitness.admitted, true);
  assert.equal(allowed.captures[0].opacity.verdict, 'PASS');
  hide = false;
  assert.equal((await run()).opacityWitness.admitted, false);
});

test('R003F follow-up: flat or late rise cannot pass F-TR-2 with correct DB2 state', () => {
  const {scoreRun} = require('./r003f_motion.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const frames = [-3, -1, 1, 4].map((altitude, i) => ({minute: 100 + i, altitude, stable: true,
    surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'},
    profileMode: 'calendar', light: {eligible: i > 0}, db2: {verdict: 'PASS'}}));
  const score = values => scoreRun(frames.map((f, i) => ({...f, litL: values[i]})));
  const base = score([10, 11, 13, 16]);
  const summary = (reduced, full) => summarize(['reduce', 'no-preference'].map((reducedMotion, i) =>
    wrap({...receipt(null, {plan: 'tr2'}), motion: {phase: 0.314, start: 'fixture', reducedMotion,
      runs: [{arm: 'B0', ...base}, {arm: 'CONTROL', ...[reduced, full][i]}]}})))
    .motion.find(row => row.arm === 'CONTROL');
  const flat = score([10, 10, 10, 10]);
  const late = score([10, 10, 11, 12]);
  const isolated = score([10, 12, 12, 12]);
  for (const [arm, verdict, onset, control] of [[flat, 'INCONCLUSIVE', 'INCONCLUSIVE', 'INCONCLUSIVE'],
    [late, 'FAIL', 'FAIL', 'PASS'], [isolated, 'INCONCLUSIVE', 'PASS', 'INCONCLUSIVE'], [base, 'PASS', 'PASS', 'PASS']]) {
    for (const pair of [[base, arm], [arm, base]]) {
      const row = summary(...pair);
      assert.equal(row.verdict, verdict);
      assert.deepEqual(row.pairs[0].db3, ['PASS', 'PASS']);
    }
    assert.equal(arm.pixelOnset.verdict, onset);
    assert.equal(arm.frameDrop.verdict, control);
  }
});

test('R003F follow-up: identical images retain every per-plan opacity finding', () => {
  const {summarize} = require('./r003f_report.cjs');
  const make = (plan, verdict) => {
    const data = receipt(cell, {plan});
    for (const sample of data.cells[0].captures) {
      sample.pixelSha256 = 'duplicate-' + sample.repeat;
      if (verdict) sample.opacity = {verdict};
    }
    return {dir: plan + '-' + verdict, data};
  };
  const runs = [make('leg-half-full'), make('d-all', 'FAIL'), make('d-all', 'PASS')];
  const observations = inputs => {
    const report = summarize(inputs);
    const row = report.rows[0];
    assert.deepEqual(row.repeatEnvelopes[0].spread, {n: 2, min: 5, max: 5});
    return row.samples.map(s => [inputs[s.run].dir, s.repeat, s.opacity?.verdict ?? null]).sort();
  };
  assert.equal(observations(runs).length, 6);
  assert.deepEqual(observations([...runs].reverse()), observations(runs));
});

test('R003F follow-up: each metric needs finite paired repeats within its acquisition', () => {
  const {summarize} = require('./r003f_report.cjs');
  const grid = () => ['chromium', 'firefox', 'webkit'].flatMap(engine => [1, 2].flatMap(dpr =>
    ['initial', 'refined'].map(tier => {
      const data = receipt(cell, {engine, dpr, tier});
      for (const cap of data.cells[0].captures) cap.physMinusCandidate = 5;
      return wrap(data);
    })));
  const row = runs => summarize(runs).rows[0];
  assert.equal(row(grid()).status, 'COMPARABLE');
  const missing = grid();
  for (const {data} of missing) data.cells[0].captures[1].metrics.dLitSky = null;
  assert.equal(row(missing).status, 'INCOMPLETE');
  assert.equal(row(missing).spread, null);
  assert.equal(row(missing).repeatEnvelopes[0].spread.n, 1);
  assert.equal(row(grid()).physicalStatus, 'COMPARABLE');
  assert.equal(row(missing).physicalStatus, 'COMPARABLE');
  const noPhysical = grid();
  for (const {data} of noPhysical) data.cells[0].captures[1].physMinusCandidate = null;
  assert.equal(row(noPhysical).status, 'COMPARABLE');
  assert.equal(row(noPhysical).physicalStatus, 'INCOMPLETE');
  assert.equal(row(noPhysical).physicalSpread, null);
  assert.equal(row(noPhysical).physicalRepeatEnvelopes[0].spread.n, 1);
  for (const splitBuild of [false, true]) {
    const split = grid().flatMap(({data}) => [0, 1].map(repeat => {
      const part = structuredClone(data);
      part.disposition = 'incomplete';
      part.cells[0].captures = [part.cells[0].captures[repeat]];
      if (splitBuild && repeat) part.version = '149';
      return wrap(part);
    }));
    assert.equal(row(split).status, 'INCOMPLETE');
    assert.equal(row(split).surface.verdict, 'INCONCLUSIVE');
  }
});

test('R003F follow-up: Earthshine seed follows the qualifying mask at f=0.99', () => {
  const baseline = card(0.25), ref = card(1), img = card(0.5);
  const C = require('./r003f_criteria.cjs');
  const model = C.prepare(baseline, ref, geometry, 0.004, 0.25);
  assert.ok(model.dark.length > 20);
  assert.equal(C.evaluate(model, C.mutate(model, img, 'earthshine'), 0.5).inv4c.pass, false);
  const result = R.amended(baseline, ref, img, geometry, 0.004, {g0: 0.25, g: 0.5}, 0.99);
  assert.equal(result.mutants.earthshine, 'FAIL');
  assert.equal(result.inv5c, null);
  const absent = R.amended(baseline, ref, img, geometry, -1, {g0: 0.25, g: 0.5}, 0.99);
  assert.equal(absent.mutants.earthshine, undefined);
  assert.match(absent.controlLimits.earthshine, /20/);
});

test('R003F follow-up: short F-OUT populations are refused before acquisition', t => {
  const runner = path.join(__dirname, 'r003f_run.cjs');
  for (const [plan, minimum] of [['out2', 10], ['out3', 20]]) {
    const out = path.join(scratch(t), 'receipt');
    const probe = repeats => spawnSync(process.execPath, [runner, '--commit', 'unavailable', '--out', out,
      '--plan', plan, '--repeat', String(repeats)], {encoding: 'utf8'});
    const short = probe(minimum - 1);
    assert.equal(short.status, 1);
    assert.match(short.stderr, new RegExp(plan + ' requires at least ' + minimum));
    assert.equal(fs.existsSync(out), false);
    assert.equal(probe(minimum).status, 1);
    assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'results.json'))).repeats, minimum);
  }
});

test('R003F follow-up: F-P0 Git inputs are registered as exact historical blobs', () => {
  const doc = fs.readFileSync('docs/state-contracts/R003F.md', 'utf8');
  const paths = [...new Set([...doc.matchAll(baseCitations)].map(m => m[1]))].sort();
  const runner = fs.readFileSync('tools/cp9/run_native_regressions.py', 'utf8');
  const setup = runner.match(/'r003f-phase0-offline': tuple\('([a-f0-9]{40}):' \+ path\s+for path in \(([^)]+)\)\)/);
  assert.ok(setup, 'missing full-SHA F-P0 history registration');
  const [, commit, members] = setup;
  assert.equal(commit, baseCommit);
  assert.deepEqual([...members.matchAll(/'([^']+)'/g)].map(m => m[1]).sort(), paths);
  for (const file of paths) {
    const result = spawnSync('git', ['cat-file', '-t', commit + ':' + file], {encoding: 'utf8'});
    assert.equal(result.stdout.trim(), 'blob', file);
  }
  assert.notEqual(spawnSync('git', ['cat-file', '-t', commit + ':missing-r003f-input']).status, 0);
  assert.throws(() => historicalSource('.', commit + ':missing-r003f-input'), {code: 'SETUP_INCOMPLETE'});
  for (const locator of [
    '004339e4741a4478c49dc963489f4ad50f3cf20d:index.html',
    '004339e4741a4478c49dc963489f4ad50f3cf20d:src/native/index.html',
    'd1ced0a056464ad3bf0eadcdd37df6de9566936a:index.html'
  ]) assert.ok(runner.includes(`'${locator}'`), locator);
});

test('R003F review motion retains numerical DB3 but fails co-onset under either preference', () => {
  const {scoreRun, compareRuns} = require('./r003f_motion.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const frames = [-3, -1, 1, 4].map((altitude, i) => ({minute: 100 + i, altitude, litL: 2 * i, stable: true,
    surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'},
    profileMode: 'calendar', light: {eligible: altitude > -2}, db2: {verdict: 'PASS'}}));
  const base = scoreRun(frames), noLight = scoreRun(frames.map(f =>
    ({...f, light: {eligible: false}, db2: {verdict: f.altitude > -2 ? 'FAIL' : 'PASS'}})));
  assert.equal(noLight.maximumPerMinute, base.maximumPerMinute);
  assert.equal(compareRuns(base, noLight), 'FAIL');
  const unknown = scoreRun(frames.map((f, i) => i === 1 ? {...f, db2: null} : f));
  assert.equal(unknown.maximumPerMinute, base.maximumPerMinute);
  assert.equal(compareRuns(base, unknown), 'INCONCLUSIVE');
  const motion = (reducedMotion, candidate) => wrap({...receipt(null, {plan: 'tr2'}),
    motion: {phase: 0.314, start: 'fixture', reducedMotion,
      runs: [{arm: 'B0', ...base}, {arm: 'CONTROL', ...candidate}]}});
  for (const arms of [[noLight, base], [base, noLight]]) {
    const summary = summarize([motion('reduce', arms[0]), motion('no-preference', arms[1])]);
    assert.equal(summary.motion.find(row => row.arm === 'CONTROL').verdict, 'FAIL');
  }
  assert.equal(summarize([motion('reduce', base), motion('no-preference', unknown)])
    .motion.find(row => row.arm === 'CONTROL').verdict, 'INCONCLUSIVE');
});

test('R003F review opacity detects isolated and connected equal-code star footprints', () => {
  const width = 12, height = 12, dark = [4, 5, 6, 7].flatMap(y => [4, 5, 6, 7].map(x => y * width + x));
  const pixel = (img, p, code) => img.data.fill(code, p * 4, p * 4 + 3);
  const image = () => ({width, height, data: Buffer.alloc(width * height * 4, 25)});
  const ref = image();
  pixel(ref, dark[0], 80);
  for (const points of [[dark[5], dark[6]], [dark[5]], [dark[5], dark[10]]]) {
    const candidate = image(), hidden = image();
    for (const p of points) {
      pixel(candidate, p, 70);
      pixel(hidden, p, 70);
    }
    pixel(hidden, dark[12], 90);
    const score = R.opacity(candidate, ref, hidden, dark);
    assert.ok(score.candidateRatio > 3 && score.candidateRatio <= score.referenceRatio);
    assert.equal(score.peaks, 1);
    assert.equal(score.coincidentPeaks, 1);
    assert.deepEqual(score.peakFootprints, [points]);
    assert.equal(score.verdict, 'FAIL');
    assert.equal(R.opacity(image(), ref, hidden, dark).verdict, 'PASS');
  }
});

test('R003F review phase-only G0 and owner +20 comparator preserve fixture, instant, sense and scope', () => {
  const {summarize, ownerStrips} = require('./r003f_report.cjs');
  const target = S.PLANS['d-all'].find(c => c.f === 0.85 && c.wax === 0);
  const waning = observed(-20, 0.85), newborn = observed(-20, 0.01);
  waning.moon.waxing = newborn.moon.waxing = false;
  assert.equal(S.g0Cell(target, waning).wax, 0);
  assert.equal(B.sameScene(waning, newborn, {companion: true}), true);
  newborn.moon.waxing = true;
  assert.equal(B.sameScene(waning, newborn, {companion: true}), false);
  const owner = S.PLANS.owner[0], actual = observed(-81.9, 0.314);
  actual.nativeHourAngle = 147.1;
  const ownerPhysical = S.physicalCell(owner, 'stills', actual);
  assert.equal(ownerPhysical.H, 147.1);
  assert.equal(ownerPhysical.hash, owner.hash + '&simMoonAlt=20&simMoonH=147.1');
  for (const scene of S.PLANS['leg-weather'].filter(c => c.f === 0.314 &&
    (c.wxName === 'fog' || c.instant === S.TWILIGHT))) {
    const parent = wrap(receipt(scene, {plan: 'leg-weather'}));
    const clear = S.PLANS.physical.find(c => c.f === scene.f && c.wax === scene.wax && c.instant === S.NIGHT && c.wxName === 'clear');
    const sample = runs => ownerStrips(summarize(runs).rows)
      .find(row => row.cell === scene.id && row.engine === 'chromium' && row.dpr === 1).entries.at(-1).sample;
    assert.equal(sample([parent, wrap(receipt(clear, {plan: 'physical'}))]), undefined);
    const matched = S.PLANS.physical.find(c => c.f === scene.f && c.wax === scene.wax &&
      c.wxName === scene.wxName && c.instant === scene.instant && c.comparisonScope === 'stills');
    assert.equal(sample([parent, wrap(receipt({...matched, comparisonScope: 'tr1'}, {plan: 'physical'}))]), undefined);
    assert.equal(sample([parent, wrap(receipt(matched, {plan: 'physical'}))]).id, matched.id);
  }
});

test('R003F review F-SURF requires registered finite pairs and checks the 0.5 L* bound', () => {
  const {summarize} = require('./r003f_report.cjs');
  const scene = S.PLANS['d-all'].find(c => c.f === 0.85);
  const grid = (mask, delta, control = null) => ['chromium', 'firefox', 'webkit'].flatMap(engine =>
    [1, 2].flatMap(dpr => ['initial', 'refined'].map(tier => wrap(receipt(scene, {engine, dpr, tier, control,
      arm: control ? 'B4' : 'B0', mask: tier === 'initial' ? mask : 'shared', lightness: tier === 'initial' ? 5 : 5 + delta})))));
  const missing = summarize(grid('mismatch', 0));
  assert.equal(missing.status, 'INCOMPLETE');
  assert.equal(missing.rows[0].status, 'COMPARABLE');
  assert.equal(missing.rows[0].surface.verdict, 'INCONCLUSIVE');
  assert.ok(missing.rows[0].deltas.every(d => d.verdict === 'INCONCLUSIVE'));
  assert.equal(summarize(grid('shared', 0.5)).rows[0].surface.verdict, 'PASS');
  assert.equal(summarize(grid('shared', -0.501)).rows[0].surface.verdict, 'FAIL');
  const unmeasured = grid('shared', 0);
  unmeasured[0].data.cells[0].captures[0].metrics.litL = null;
  const finiteRequired = summarize(unmeasured).rows[0];
  assert.equal(finiteRequired.status, 'COMPARABLE');
  assert.equal(finiteRequired.surface.verdict, 'INCONCLUSIVE');
  const worker = summarize(grid('shared', 1, 'worker-only'));
  assert.equal(worker.rows.length, 0);
  assert.equal(worker.surfaceControls[0].surface.verdict, 'FAIL');
});

test('R003F review worker-only seed changes only the refined calendar implementation', () => {
  const V = require('./r003f_variants.cjs');
  const stock = fs.readFileSync('index.html', 'utf8');
  const text = V.overlay(stock, 'B4', {control: 'worker-only'}).html;
  const source = (html) => {
    const parsed = V.inspect(html);
    return {initial: V.calendarFunction(html.slice(parsed.initialStart, parsed.initialEnd)), worker: parsed.worker};
  };
  assert.equal(source(text).initial, source(stock).initial);
  assert.notEqual(source(text).worker, source(stock).worker);
  assert.equal(source(text).worker, V.inspect(V.overlay(stock, 'B4').html).worker);
  const initial = V.overlay(stock, 'B4', {control: 'worker-only', initial: true}).html;
  assert.ok(!initial.includes('window.SalahMoonRuntime?.installWorkerSource('));
  assert.ok(initial.includes(source(stock).initial));
});

test('R003F review private sheet reuses one verified local PNG across scales and strips', t => {
  const dir = scratch(t), scene = S.PLANS['d-all'].find(c => c.f === 0.85);
  const image = fs.readFileSync(cardFixture);
  const sha = require('./r003f_variants.cjs').sha(image);
  const data = receipt(scene);
  for (const cap of data.cells[0].captures) cap.pixelSha256 = sha;
  fs.mkdirSync(path.join(dir, scene.id));
  fs.writeFileSync(path.join(dir, scene.id, 'frame.png'), image);
  data.cells[0].reference = {file: 'frame.png', pixelSha256: sha};
  fs.writeFileSync(path.join(dir, 'results.json'), JSON.stringify(data));
  const out = path.join(dir, 'private');
  const run = destination => spawnSync(process.execPath,
    ['tools/qa/r003f_report.cjs', '--sheet', '--out', destination, dir], {encoding: 'utf8'});
  const result = run(out);
  assert.equal(result.status, 0, result.stderr);
  const html = fs.readFileSync(path.join(out, 'private-sheet.html'), 'utf8');
  assert.ok(html.length < image.length && !html.includes('base64,'));
  assert.equal([...html.matchAll(new RegExp(`src="images/${sha}\\.png"`, 'g'))].length, 4);
  assert.deepEqual(fs.readdirSync(path.join(out, 'images')), [sha + '.png']);
  assert.deepEqual(fs.readFileSync(path.join(out, 'images', sha + '.png')), image);
  fs.writeFileSync(path.join(dir, scene.id, 'frame.png'), 'changed');
  const corrupt = run(path.join(dir, 'corrupt'));
  assert.equal(corrupt.status, 1);
  assert.match(corrupt.stderr, /capture digest mismatch/);
});

test('R003F review abrupt stop leaves an inspectable, provisional cell checkpoint', t => {
  const out = path.join(scratch(t), 'capture');
  const probe = `
    const B = require('./tools/qa/r003f_browser.cjs');
    const S = require('./tools/qa/r003f_scenes.cjs');
    const {main} = require('./tools/qa/r003f_run.cjs');
    B.mainRuntime = () => true;
    B.archive = () => '';
    B.serve = async () => ({stockSha: 'stock'});
    B.isolation.launch = async () => ({browser: {version: () => 'fixture'}});
    let opened = 0;
    B.context = async () => {
      if (++opened === 2) process.exit(77);
      return {context: {close: async () => {}}};
    };
    B.open = async () => ({page: {waitForTimeout: async () => {}, close: async () => {}}});
    B.sceneReady = () => true;
    B.readState = async () => ({});
    B.capture = async () => ({admitted: false, state: {}, sha256: 'first-frame'});
    main(['--out', process.argv[1], '--commit', 'a', '--plan', 'ineligible', '--only',
      S.PLANS.ineligible.slice(0, 2).map(c => c.id).join(','), '--playwright', 'node:fs'])
      .catch(e => { console.error(e); process.exit(1); });
  `;
  const child = spawnSync(process.execPath, ['-e', probe, out], {encoding: 'utf8'});
  assert.equal(child.status, 77, child.stderr);
  const data = JSON.parse(fs.readFileSync(path.join(out, 'results.json'), 'utf8'));
  const ids = S.PLANS.ineligible.slice(0, 2).map(c => c.id);
  assert.equal(data.disposition, 'interrupted');
  assert.deepEqual(data.expectedCells, ids);
  assert.deepEqual(data.obtainedCells, ids.slice(0, 1));
  assert.deepEqual(data.missingCells, ids.slice(1));
  assert.equal(data.cells[0].captures[0].pixelSha256, 'first-frame');
  assert.match(data.measurementSha256, /^[a-f0-9]{64}$/);
  const report = out + '-report';
  const summarized = spawnSync(process.execPath, ['tools/qa/r003f_report.cjs', '--out', report, out], {encoding: 'utf8'});
  assert.equal(summarized.status, 0, summarized.stderr);
  const terminal = JSON.parse(fs.readFileSync(path.join(report, 'comparison.json'), 'utf8')).runs[0];
  assert.equal(terminal.usable, false);
  assert.deepEqual(terminal.missingCells, ids.slice(1));
});

test('R003F review F-OUT-2 includes both clear-full extremes and withholds unproved wide-strap scoring', async t => {
  const {stills} = require('./r003f_run.cjs');
  const anglePlan = (f, wx) => S.PLANS.out2.filter(scene => scene.f === f && scene.wxName === wx).map(scene => scene.H).sort((a, b) => a - b);
  assert.deepEqual(anglePlan(0.99, 'clear'), [-180, 150, 180]);
  assert.deepEqual(anglePlan(0.85, 'partly'), [-180, 150, 180]);
  const stock = blendWitness(fs.readFileSync('index.html', 'utf8'), -20);
  const dir = scratch(t), point = S.PLANS.out2[0];
  let narrowArm = 'B4';
  mockStills(t, {stock}, page => page.options.arm === narrowArm ? 127 : 128);
  const capture = () => stills({}, {}, {style: 'widetext', tier: 'refined', dpr: 1, plan: 'out2',
    repeat: 2, arms: ['B0', 'B4']}, point, dir);
  const result = await capture();
  const candidate = result.captures.find(c => c.arm === 'B4');
  assert.equal(result.status, 'incomplete');
  assert.equal(candidate.styleWitness.strapWidth, 127);
  assert.equal(candidate.styleWitness.wideText, 'INCONCLUSIVE');
  assert.equal(candidate.diff, undefined);
  assert.equal(candidate.observedOutside.differing, 0);
  assert.equal(result.captures[0].styleWitness.wideText, 'PASS');
  assert.equal(result.captures[0].diff.differing, 0);
  narrowArm = 'B0';
  const wrongBaseline = (await capture()).captures.find(c => c.arm === 'B4');
  assert.equal(wrongBaseline.styleWitness.strapWidth, 128);
  assert.equal(wrongBaseline.styleWitness.pairedB0StrapWidth, 127);
  assert.equal(wrongBaseline.styleWitness.wideText, 'INCONCLUSIVE');
});

test('R003F review mixed RGBA differences store one signed maximum component', () => {
  const M = require('./r003f_metrics.cjs');
  const base = card(1), image = {...base, data: Buffer.from(base.data)};
  image.data[0]++;
  image.data[1]--;
  assert.deepEqual(M.diff(base, image, geometry).outsideList[0], {x: 0, y: 0, d: 1, s: 1, limbDist: 49.8});
});

test('R003F review rejects cross-run comparisons of different measurement sources', t => {
  const {summarize} = require('./r003f_report.cjs');
  const data = receipt(S.PLANS['d-all'][0]);
  assert.throws(() => summarize([wrap(data), wrap({...data, measurementSha256: 'c'.repeat(64)})]), /measurement source digests differ/);
  const legacy = {...data, schema: 'r003f-p1/2', measurementSha256: undefined};
  assert.equal(summarize([wrap(data), wrap(legacy)]).runs[1].usable, false);
  const dir = scratch(t);
  const loadedPaths = ['r0033_isolation.cjs', 'v1_net_guard.cjs', 'r0041/png.cjs',
    ...fs.readdirSync(__dirname).filter(p => p.startsWith('r003f_') && p !== path.basename(__filename))];
  for (const relative of loadedPaths) {
    const dest = path.join(dir, relative);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.copyFileSync(path.join(__dirname, relative), dest);
  }
  const digest = () => {
    const probe = `
      const run = require.resolve('./r003f_run.cjs');
      require(run);
      console.log(require('./r003f_browser.cjs').sourceDigest(require.cache[run]));
    `;
    const result = spawnSync(process.execPath, ['-e', probe], {cwd: dir, encoding: 'utf8'});
    assert.equal(result.status, 0, result.stderr);
    return result.stdout.trim();
  };
  const before = digest();
  assert.equal(digest(), before);
  fs.appendFileSync(path.join(dir, 'r003f_rows.cjs'), '\n// Changed measurement source.\n');
  assert.match(before, /^[a-f0-9]{64}$/);
  assert.notEqual(digest(), before);
});

test('R003F exact review: nominal forbidden light stops the CLI and survives reporting', async t => {
  const {main} = require('./r003f_run.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const out = path.join(scratch(t), 'run');
  const opened = [];
  let inject = 'B0';
  let failClose = false, ledgerDestination, pageCloseFailure = false;
  t.mock.method(B, 'mainRuntime', () => true);
  t.mock.method(B, 'archive', (_commit, destination) => {
    if (destination === ledgerDestination) fs.mkdirSync(path.join(destination, 'network.jsonl'));
    return '.';
  });
  t.mock.method(B, 'serve', async () => ({stockSha: 'stock', close: async () => {}}));
  t.mock.method(B.isolation, 'launch', async () => ({browser: {version: () => 'fixture'},
    close: async () => { if (failClose) throw new Error('session close refused'); },
    verdict: () => ({ok: true, allowedOffLoopback: 0}),
    ledger: {requests: [{url: 'http://127.0.0.1:8123/index.html', action: 'continue'}]}}));
  t.mock.method(B, 'context', async () => ({context: {close: async () => {}}}));
  t.mock.method(B, 'open', async (_ctx, _site, point, {arm, control}) => {
    const seed = control === 'forced-light';
    opened.push([point.id, seed ? 'CONTROL' : arm]);
    return {page: {point, arm: seed ? 'CONTROL' : arm, waitForTimeout: async () => {}, close: async () => {
      if (pageCloseFailure) throw new Error('state page close refused');
    }}};
  });
  t.mock.method(B, 'sceneReady', () => true);
  t.mock.method(B, 'readState', async () => ({}));
  t.mock.method(B, 'capture', async ({point, arm}) => {
    const state = observed(point.alt, point.f);
    state.moon.lunarLight = {...zeroLight, eligible: false, reason: 'near-new'};
    state.moon.currentGeometry.light = state.moon.lunarLight;
    state.moon.lastConsumed.observation.light = state.moon.lunarLight;
    if (arm === inject) state.moon.moonlightOpacity = 0.2;
    return {admitted: true, state, sha256: 'first-frame'};
  });
  const ids = S.PLANS.ineligible.slice(0, 2).map(c => c.id);
  const run = (dest, arms, extra = []) => main(['--out', dest, '--commit', 'fixture', '--plan', 'ineligible',
    '--only', ids.join(','), '--arms', arms, '--playwright', 'node:fs', ...extra]);
  const read = dest => JSON.parse(fs.readFileSync(path.join(dest, 'results.json')));
  await assert.rejects(run(out, 'B0,B4'), /F-INV-1.*B0.*ineligible-new/);
  assert.deepEqual(opened, [[ids[0], 'B0']]);
  const data = read(out);
  assert.equal(data.disposition, 'andon');
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(out, 'network.jsonl'), 'utf8')),
    {url: 'http://127.0.0.1/index.html', action: 'continue'});
  assert.deepEqual(data.missingCells, ids.slice(1));
  assert.equal(data.cells[0].captures[0].inv1.verdict, 'FAIL');
  await t.test('R003F successor review: page close cannot erase the state-only stop', async () => {
    const destination = path.join(scratch(t), 'run');
    pageCloseFailure = true;
    try { await assert.rejects(run(destination, 'B0,B4'), /F-INV-1.*B0/); }
    finally { pageCloseFailure = false; }
    const row = read(destination);
    assert.deepEqual([row.disposition, row.isolationFinalized, row.andon.pixelSha256, row.missingCells],
      ['andon', true, 'first-frame', ids.slice(1)]);
    assert.deepEqual(row.cells[0].cleanupErrors, [{file: 'B0-state.png', message: 'state page close refused'}]);
    const reported = summarize([wrap(row)]);
    assert.equal(reported.status, 'FAIL');
    assert.deepEqual(reported.runs[0].cleanupErrors, [{cell: ids[0], file: 'B0-state.png', message: 'state page close refused'}]);
  });
  for (const [failure, message] of [['sessionClose', /session close refused/], ['ledger', /EISDIR/]]) {
    await t.test(`R003F current review: ${failure} failure leaves the Andon provisional`, async () => {
      const destination = path.join(scratch(t), 'run');
      failClose = failure === 'sessionClose';
      ledgerDestination = failure === 'ledger' ? destination : undefined;
      await assert.rejects(run(destination, 'B0,B4'), message);
      const rejected = read(destination);
      const comparison = summarize([wrap(rejected)]);
      assert.deepEqual([rejected.disposition, comparison.runs[0].usable, comparison.status,
        comparison.invariantFindings[0].evidence], ['interrupted', false, 'INCOMPLETE', 'PROVISIONAL']);
      assert.equal(rejected.andon.row, 'F-INV-1');
      assert.equal(rejected.network.allowedOffLoopback, 0);
      assert.match(rejected.finalizationErrors[failure], message);
      assert.equal(fs.statSync(path.join(destination, 'network.jsonl')).isFile(), failClose);
    });
  }
  failClose = false;
  const report = summarize([wrap(data)]);
  assert.equal(report.status, 'FAIL');
  assert.deepEqual(report.invariantFindings.map(f => [f.cell, f.arm, f.verdict, f.cause]),
    [[ids[0], 'B0', 'FAIL', 'forbidden lunar light']]);
  const partialLight = structuredClone(data.cells[0].captures[0].state);
  partialLight.beam = '';
  assert.equal(R.inv1(partialLight, 'near-new').verdict, 'FAIL', 'missing CSS evidence cannot erase known forbidden opacity');
  inject = 'CONTROL';
  const seed = out + '-seed';
  await run(seed, 'B0,CONTROL', ['--control', 'forced-light']);
  assert.equal(read(seed).disposition, 'completed');
  const seeded = summarize([wrap(read(seed))]).invariantFindings;
  assert.deepEqual(seeded.filter(f => f.verdict === 'FAIL').map(f => [f.cell, f.arm, f.seeded]),
    ids.map(id => [id, 'CONTROL', true]));
});

test('R003F exact review: reversing the real kernel input must fail F-GAIN', async () => {
  const Module = require('node:module');
  const filename = require.resolve('./r003f_gain.cjs');
  const stock = fs.readFileSync(filename, 'utf8');
  const reversed = stock.replace('canonicalScene({fraction: f, waxing, size})',
    'canonicalScene({fraction: f, waxing: !waxing, size})');
  assert.notEqual(reversed, stock, 'mutation must reach the real call');
  const mutant = new Module(filename, module);
  mutant.filename = filename;
  mutant.paths = module.paths;
  mutant._compile(reversed, filename);
  await assert.rejects(mutant.exports.verify({sizes: [160]}), /kernel waxing sense/);
});

test('R003F exact review: accepted sky observer and native context must both match the plan', async () => {
  const {nativeJob} = await import('../../real-sky/native-contract.mjs');
  const state = observed();
  const publish = (lat, lon) => {
    const job = nativeJob({utcMs: instant, sceneIdentity: 'scene', generation: 0, lat, lon,
      heightM: 30, camera: {azDeg: 0, altDeg: 0, fovYDeg: 90, rollDeg: 0},
      weather: {vis: 24000, temp: 18, src: 'current'}}, true);
    state.skyPublication = {...state.skyPublication, identity: job.native.identity, observer: job.observer};
  };
  const stamp = (lat, lon, tz = B.zone) => {
    for (const g of [state.moon.currentGeometry, state.moon.lastConsumed.observation]) {
      g.produced.context = g.expected.context = [lat, lon, tz].join('|');
    }
  };
  publish(28.54, -81.38);
  assert.equal(B.sceneReady(state, cell), true);
  publish(40.71, -74.01);
  stamp(40.71, -74.01);
  assert.equal(B.sceneReady(state, cell), false, 'both witnesses agree about the wrong city');
  stamp(28.54, -81.38);
  assert.equal(B.sceneReady(state, cell), false, 'sky job alone is wrong');
  publish(28.54, -81.38);
  stamp(28.54, -81.38, 'UTC');
  assert.equal(B.sceneReady(state, cell), false, 'native context alone is wrong');
});

test('R003F exact review: cloud canvas witness is bracketed with the saved PNG', async t => {
  const out = scratch(t), bytes = fs.readFileSync(cardFixture);
  const published = {revision: 7, state: 'eligible-published'};
  let change = () => {};
  const capture = async (initial = published) => {
    let raw = initial, composed = initial, draws = 4, alpha = 50;
    const rect = {width: 325, height: 530, left: 0, top: 0};
    const el = {getBoundingClientRect: () => rect, querySelectorAll: () => [],
      style: {getPropertyValue: () => '0'}, classList: {contains: () => true}};
    const geometry = {getBoundingClientRect: () => ({width: 200, height: 200, left: 0, top: 0})};
    const canvas = {width: 4, height: 4, getContext: () => ({getImageData: () => ({data: Buffer.alloc(64, alpha)})})};
    const obs = observed(), sky = obs.skyPublication;
    const window = {devicePixelRatio: 1, qaState: () => ({clouds: {publication: raw}, moonTruth: obs.moon}),
      realSkyState: () => ({displayed: sky, presentationDraws: draws,
        last: {utcMs: sky.utcMs, native: {identity: sky.identity}, composition: {cloudAuthority: composed, updatedRows: 530}}})};
    return B.capture({
      evaluate: (fn, arg) => vm.runInNewContext(`(${fn})(arg)`, {arg, window,
        document: {fonts: {status: 'loaded'}, querySelectorAll: () => [],
          querySelector: s => ({'.c': el, '.cloudcanvas': canvas, '.moccluder': geometry}[s] ?? null)}}),
      locator: () => ({screenshot: async () => {
        change({raw: v => { raw = v; }, composed: v => { composed = v; }, draw: () => { draws++; }, paint: () => { alpha++; }});
        return bytes;
      }})
    }, out, 'witness', {cloud: true, stateOnly: true});
  };
  const good = await capture();
  assert.equal(good.cloud?.status, 'ADMITTED');
  assert.equal(good.cloud.before.producer.revision, 7);
  for (const mutate of [
    s => s.raw({revision: 8, state: 'withdrawn-unavailable'}),
    s => s.composed(null), s => s.draw(), s => s.paint()
  ]) {
    change = mutate;
    const rejected = await capture();
    assert.equal(rejected.cloud.status, 'INCONCLUSIVE');
    assert.equal(rejected.sha256, good.sha256);
    assert.deepEqual(fs.readFileSync(path.join(out, 'witness.png')), bytes);
  }
  change = () => {};
  assert.equal((await capture({revision: 7, state: 'withdrawn-unavailable'})).cloud.status, 'INCONCLUSIVE');
});

function opacityFixture() {
  const {summarize} = require('./r003f_report.cjs');
  const candidate = card(0, 0, 25), hidden = card(0, 0, 20), ref = card(0, 0, 25);
  const dark = [];
  for (let y = 3; y < 12; y++) for (let x = 3; x < 12; x++) dark.push(y * candidate.width + x);
  const pixel = (im, p, code) => im.data.fill(code, 4 * p, 4 * p + 3);
  pixel(hidden, dark[40], 44);
  pixel(ref, dark[40], 38);
  const seed = {...candidate, data: Buffer.from(candidate.data)};
  pixel(seed, dark[40], 28);
  const nominal = R.opacity(candidate, ref, hidden, dark), survivor = R.opacity(seed, ref, hidden, dark);
  pixel(seed, dark[40], 70);
  const detected = R.opacity(seed, ref, hidden, dark);
  assert.deepEqual([nominal.verdict, survivor.verdict, detected.verdict], ['PASS', 'PASS', 'FAIL']);
  const displacedImage = {...candidate, data: Buffer.from(candidate.data)};
  pixel(displacedImage, dark[60], 70);
  const displaced = R.opacity(displacedImage, ref, hidden, dark);
  const scopes = ['chromium', 'firefox', 'webkit'].flatMap(engine => [1, 2].flatMap(dpr =>
    ['refined', 'initial'].map(tier => ({engine, dpr, tier}))));
  const row = (score, mask = 'shared', admitted = true, coverage = scopes) => summarize(coverage.flatMap(scope => {
    const base = receipt(cell, scope), control = receipt(cell, {...scope, control: 'leaky-coverage', arm: 'CONTROL', mask});
    for (const data of [base, control]) {
      data.cells[0].reference = {pixelSha256: 'ref'};
      data.cells[0].opacityWitness = {admitted: data === base || admitted, pixelSha256: 'hidden'};
      for (const sample of data.cells[0].captures) Object.assign(sample, {opacity: data === base ? nominal : score,
        pixelSha256: data === base ? 'baseline' : 'seed', pairedB0: {pixelSha256: 'baseline'}, physMinusCandidate: 2});
    }
    return [wrap(base), ...(score ? [wrap(control)] : [])];
  }));
  return {row: (...args) => row(...args).rows[0], report: row, nominal, survivor, detected, displaced, scopes};
}

test('R003F exact review: a surviving opacity seed withholds qualification', () => {
  const {row, report, survivor, detected} = opacityFixture();
  assert.equal(row(survivor).opacityQualification.verdict, 'FAIL');
  assert.equal(report(survivor).status, 'FAIL');
  assert.equal(row(survivor).samples[0].opacity.verdict, 'PASS');
  assert.equal(row(detected).opacityQualification.verdict, 'PASS');
  assert.equal(row(detected, 'other-mask').opacityQualification.verdict, 'INCONCLUSIVE');
  assert.equal(row(detected, 'shared', false).opacityQualification.verdict, 'INCONCLUSIVE');
  assert.equal(row(null).opacityQualification.verdict, 'INCONCLUSIVE');
});

test('R003F current review: an opacity seed must fail at the hidden star position', () => {
  const {row, detected, displaced} = opacityFixture();
  assert.deepEqual([displaced.verdict, displaced.peaks, displaced.hiddenSkyPeaks, displaced.coincidentPeaks], ['FAIL', 1, 1, 0]);
  assert.equal(row(detected).opacityQualification.verdict, 'PASS');
  const qualification = row(displaced).opacityQualification;
  assert.equal(qualification.verdict, 'INCONCLUSIVE');
  assert.equal(qualification.observations[0].controls[0].verdict, 'FAIL', 'retain the unrelated defect');
});

test('R003F current review: incomplete opacity coverage withholds PASS and preserves FAIL', () => {
  const {row, detected, survivor, scopes} = opacityFixture();
  const limited = row(detected, 'shared', true, scopes.slice(0, 1)).opacityQualification;
  assert.equal(limited.missingScopes.length, 11);
  assert.equal(limited.verdict, 'INCONCLUSIVE');
  assert.equal(row(survivor, 'shared', true, scopes.slice(0, 1)).opacityQualification.verdict, 'FAIL');
  assert.equal(row(detected).opacityQualification.verdict, 'PASS');
});

test('R003F exact review: F-OUT population and DPR-1 DB2 coverage follow their plans', () => {
  const {summarize} = require('./r003f_report.cjs');
  const grid = (plan, dprs, admit, requested = 2) => ['chromium', 'firefox', 'webkit'].flatMap(engine =>
    dprs.flatMap(dpr => ['refined', 'initial'].map(tier => {
      const data = receipt(S.PLANS[plan][0], {engine, dpr, tier, plan, arm: 'B4'});
      data.repeats = requested;
      data.cells[0].captures = Array.from({length: requested}, (_, repeat) => ({...data.cells[0].captures[0], repeat,
        settled: repeat < admit, physMinusCandidate: 4, pairedB0: {pixelSha256: 'B0-' + repeat},
        diff: {differing: 0, classes: {outside106: 0}}, db2: {verdict: 'PASS'}}));
      return wrap(data);
    })));
  const partial = summarize(grid('out2', [1, 2], 2, 10)).rows[0];
  assert.equal(partial.status, 'INCOMPLETE');
  assert.equal(partial.legibilityEstimate.status, 'COMPARABLE');
  assert.equal(partial.repeatEnvelopes[0].acquisitions[0].missing.length, 8);
  assert.equal(summarize(grid('out2', [1, 2], 10, 10)).rows[0].status, 'COMPARABLE');
  assert.equal(summarize(grid('db2', [1], 2)).rows[0].status, 'COMPARABLE');
  const missingDB2 = grid('db2', [1], 2);
  missingDB2[0].data.cells[0].captures[1].db2 = null;
  assert.equal(summarize(missingDB2).rows[0].status, 'INCOMPLETE');
});

test('R003F exact review: known motion failure holds with one preference absent', () => {
  const {scoreRun} = require('./r003f_motion.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const frames = [-3, -1, 1, 4].map((altitude, i) => ({minute: 100 + i, altitude, stable: true, litL: 2 * i,
    surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'},
    profileMode: 'calendar', light: {eligible: i > 0}, db2: {verdict: 'PASS'}}));
  const bad = scoreRun(frames.map(f => ({...f, db2: {verdict: 'FAIL'}})));
  const data = {...receipt(null, {plan: 'tr2'}), motion: {phase: 0.314, start: 'fixture', reducedMotion: 'reduce',
    runs: [{arm: 'B0', ...scoreRun(frames)}, {arm: 'B4', ...bad}]}};
  const row = summarize([wrap(data)]).motion.find(r => r.arm === 'B4');
  assert.equal(row.verdict, 'FAIL');
  assert.deepEqual(row.missingPreferences, ['no-preference']);
  assert.deepEqual([row.samples[0].db2, row.samples[0].db3], ['FAIL', 'PASS']);
  assert.deepEqual(row.samples[0].pixelOnset, bad.pixelOnset);
  assert.deepEqual(row.samples[0].frameDrop, bad.frameDrop);
});

test('R003F exact review: zero measured light cannot fill the owner plus-20 slot', () => {
  const {summarize, ownerStrips} = require('./r003f_report.cjs');
  const scene = S.PLANS.owner[0];
  const parent = receipt(scene, {plan: 'owner'});
  for (const cap of parent.cells[0].captures) {
    cap.state.moon.currentGeometry = {phaseFraction: 0.314, altitudeDeg: -81.9};
    cap.state.moon.waxing = true;
    cap.state.nativeHourAngle = 150;
  }
  const physical = receipt(S.physicalCell(scene, 'stills', parent.cells[0].captures[0].state), {plan: 'owner-physical-control'});
  for (const cap of physical.cells[0].captures) {
    cap.state.mode = 'physical';
    cap.state.moon.currentGeometry.phaseFraction = 0.314;
    cap.state.moon.waxing = true;
    cap.light = {eligible: true, moonlightOpacity: 0, cssBeam: 0};
  }
  const strip = () => ownerStrips(summarize([wrap(parent), wrap(physical)]).rows)
    .find(r => r.cell === scene.id && r.engine === 'chromium' && r.dpr === 1);
  assert.ok(strip().missing.includes('+20° physical'));
  assert.deepEqual(strip().physicalControls.map(c => [c.verdict, c.moonlightOpacity, c.cssBeam]), [['FAIL', 0, 0]]);
  physical.cells[0].captures[0].light = {eligible: true, moonlightOpacity: 0.2, cssBeam: 0.1};
  assert.ok(!strip().missing.includes('+20° physical'));
  assert.deepEqual(strip().physicalControls.map(c => [c.verdict, c.moonlightOpacity, c.cssBeam]), [['PASS', 0.2, 0.1]]);
});

test('R003F exact review: F-NET text accounts for pre-session checkpoint without a ledger', t => {
  const out = path.join(scratch(t), 'unavailable');
  const result = spawnSync(process.execPath, ['tools/qa/r003f_run.cjs', '--commit', 'unavailable', '--out', out], {encoding: 'utf8'});
  assert.equal(result.status, 1, result.stderr);
  assert.equal(JSON.parse(fs.readFileSync(path.join(out, 'results.json'))).disposition, 'interrupted');
  assert.equal(fs.existsSync(path.join(out, 'network.jsonl')), false);
  const protocol = fs.readFileSync('docs/state-contracts/R003F.md', 'utf8');
  assert.match(protocol, /F-NET \| Session finalization emits the ledger\. Pre-session failures or abrupt termination may leave only a provisional checkpoint\./);
});

test('R003F exact review: first forbidden motion frame ends acquisition before the next frame', async t => {
  const {motion} = require('./r003f_motion.cjs');
  const state = observed(-2.1, 0.314);
  state.moon.moonlightOpacity = 0.2;
  const page = {waitForFunction: async () => {}, close: async () => {}};
  t.mock.method(B, 'open', async () => ({page, sha256: 'entry'}));
  let frames = 0;
  t.mock.method(B, 'capture', async () => {
    assert.equal(++frames, 1, 'acquisition continued past forbidden Moonlight');
    return {admitted: true, state, sha256: 'first-frame'};
  });
  const result = await motion({}, {}, {phase: '0.314', start: new Date(S.NIGHT).toISOString(),
    dpr: 1, tier: 'refined', arms: ['B0', 'B4']}, '');
  assert.equal(B.open.mock.callCount(), 1);
  assert.equal(result.stopped[0].inv1.verdict, 'FAIL');
  assert.equal(result.stopped[0].pixelSha256, 'first-frame');
});

test('R003F exact review: first forbidden buckle capture ends the pair', async t => {
  const {buckle} = require('./r003f_run.cjs');
  const state = observed(-20);
  state.moon.moonlightOpacity = 0.2;
  const opened = t.mock.method(B, 'open', async () => ({page: {close: async () => {}}, sha256: 'entry'}));
  t.mock.method(B, 'settle', async () => ({settled: true, state}));
  t.mock.method(B, 'capture', async () => ({admitted: true, state, sha256: 'first-frame'}));
  const result = await buckle({}, {}, {plan: 'out3', tier: 'refined', repeat: 20, arms: ['B0', 'B4']},
    S.PLANS.out3[0], scratch(t));
  assert.equal(opened.mock.callCount(), 1);
  assert.equal(result.status, 'andon');
  assert.equal(result.captures[0].inv1.verdict, 'FAIL');
});

test('R003F rebased review: rejected repeat baseline withholds paired metrics in both orders', async t => {
  const {stills} = require('./r003f_run.cjs');
  const point = S.PLANS['d-all'].find(c => c.f === 0.85 && c.wax === 1);
  const witness = {stock: blendWitness(fs.readFileSync('index.html', 'utf8'), point.alt)};
  let rejected = 'B0-r0';
  mockStills(t, witness, undefined, undefined, undefined, {
    afterCapture: (frame, name) => { if (name === rejected) frame.g.cx += 12; },
    afterRead: (state, name) => { if (name === 'B0-r1') state.hrefHash = 'replaced after capture'; }
  });
  const args = {plan: 'd-all', dpr: 1, tier: 'refined', style: 'shipped', arms: ['B0', 'B4'], repeat: 2};
  const run = () => stills(null, null, args, point, scratch(t));
  const result = await run();
  assert.equal(result.status, 'incomplete');
  assert.deepEqual(result.captures.map(c => [c.arm, c.repeat, c.settled, Boolean(c.diff), Boolean(c.maskRegistered)]),
    [['B0', 0, false, false, false], ['B4', 0, false, false, false],
      ['B4', 1, false, false, false], ['B0', 1, false, false, false]]);
  rejected = null;
  const accepted = (await run()).captures.find(c => c.arm === 'B4' && c.repeat === 0);
  assert.ok(accepted.settled && accepted.maskRegistered && accepted.diff && accepted.pairedB0.pixelSha256);
});

test('R003F current review: a cloud alpha mismatch pauses treatments until B0 repeat attribution', async t => {
  const {main} = require('./r003f_run.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const {sha} = require('./r003f_variants.cjs');
  const points = S.PLANS['leg-weather'].filter(c => c.wxName === 'partly').slice(0, 2);
  assert.equal(points.length, 2);
  const [point] = points;
  const stock = blendWitness(fs.readFileSync('index.html', 'utf8'), point.alt);
  let seen = [], alpha0, alpha1, alphaB4;
  const hash = alpha => sha(Buffer.from([24, 48, 60, alpha]));
  mockStills(t, {stock}, undefined, undefined, undefined, {afterCapture: (frame, name) => {
    seen.push(name);
    const alpha = name === 'B0-r1' ? alpha1 : name.startsWith('B4-r') ? alphaB4 : alpha0;
    frame.cloud = {status: 'ADMITTED', rgbaSha256: hash(alpha)};
    frame.sha256 = name + '-digest';
  }});
  t.mock.method(B, 'mainRuntime', () => false);
  t.mock.method(B, 'archive', () => '.');
  t.mock.method(B, 'serve', async () => ({stockSha: 'stock', close: async () => {}}));
  t.mock.method(B.isolation, 'launch', async () => ({browser: {version: () => 'fixture'},
    close: async () => {}, verdict: () => ({ok: true, allowedOffLoopback: 0}), ledger: {requests: []}}));
  t.mock.method(B, 'context', async () => ({context: {close: async () => {}}}));
  const run = async (b0RepeatAlpha, treatmentAlpha, stop, arms = 'B0,B4') => {
    seen = []; alpha0 = 128; alpha1 = b0RepeatAlpha; alphaB4 = treatmentAlpha;
    const dest = path.join(scratch(t), 'run');
    const operation = main(['--out', dest, '--commit', 'fixture', '--plan', 'leg-weather', '--only',
      points.map(c => c.id).join(','), '--arms', arms, '--playwright', 'node:fs']);
    if (stop) await assert.rejects(operation, /F-LEG-4.*B4/);
    else await operation;
    return JSON.parse(fs.readFileSync(path.join(dest, 'results.json')));
  };
  await t.test('R003F current review: stable B0 attributes the alpha-only difference and stops acquisition', async () => {
    const receipt = await run(128, 129, true);
    assert.deepEqual(seen.slice(-3), ['B0-r0', 'B4-r0', 'B0-r1']);
    assert.deepEqual(receipt.missingCells, [points[1].id]);
    assert.equal(receipt.andon.row, 'F-LEG-4');
    assert.equal(receipt.andon.file, 'B4-r0.png');
    const candidate = receipt.cells[0].captures.find(c => c.arm === 'B4');
    assert.equal(candidate.cloud.rgbaSha256, hash(129));
    assert.equal(candidate.cloudComparison.pairedB0.rgbaSha256, hash(128));
    assert.equal(candidate.cloudComparison.verdict, 'FAIL');
    assert.equal(summarize([wrap(receipt)]).status, 'FAIL');
  });
  await t.test('R003F current review: B0 variability preserves the mismatch without an attribution', async () => {
    const receipt = await run(129, 130, false);
    assert.equal(receipt.disposition, 'incomplete');
    assert.equal(receipt.andon, undefined);
    assert.deepEqual(receipt.cells[0].captures.map(c => c.file), ['B0-r0.png', 'B4-r0.png', 'B0-r1.png']);
    const candidate = receipt.cells[0].captures.find(c => c.arm === 'B4');
    assert.equal(candidate.cloudComparison.verdict, 'INCONCLUSIVE');
    assert.equal(candidate.cloud.rgbaSha256, hash(130));
    assert.equal(candidate.cloudComparison.pairedB0.rgbaSha256, hash(128));
    assert.equal(receipt.cells[0].captures.at(-1).cloud.rgbaSha256, hash(129));
  });
  const matching = await run(128, 128, false);
  assert.equal(matching.disposition, 'completed');
  assert.deepEqual(seen.slice(-4), ['B0-r0', 'B4-r0', 'B4-r1', 'B0-r1']);
  await t.test('R003F successor review: known cloud mismatch prevents opening a third arm', async () => {
    const stopped = await run(128, 129, true, 'B0,B4,B6');
    assert.deepEqual(seen.filter(name => /-r\d$/.test(name)), ['B0-r0', 'B4-r0', 'B0-r1']);
    assert.deepEqual(stopped.missingCells, [points[1].id]);
    const matched = await run(128, 128, false, 'B0,B4,B6');
    assert.equal(matched.disposition, 'completed');
    assert.deepEqual(seen.slice(-6), ['B0-r0', 'B4-r0', 'B6-r0', 'B6-r1', 'B4-r1', 'B0-r1']);
  });
});

test('R003F current review: overlapping guards cannot hide forbidden light from the state-only plan', async t => {
  const {stateOnly} = require('./r003f_run.cjs');
  const target = S.PLANS.ineligible[0], state = observed(20, 0.01);
  state.presentable = false;
  state.moon.lunarLight.reason = state.moon.lastConsumed.observation.light.reason = 'surface-unavailable';
  state.moon.moonlightOpacity = 0.2;
  const opened = [];
  t.mock.method(B, 'sceneReady', () => true);
  t.mock.method(B, 'open', async (_ctx, _site, _cell, {arm}) => {
    opened.push(arm);
    return {page: {waitForTimeout: async () => {}, close: async () => {}}};
  });
  t.mock.method(B, 'readState', async () => state);
  t.mock.method(B, 'capture', async () => ({state, admitted: true, sha256: 'near-new-frame'}));
  const run = () => stateOnly({}, {}, {arms: ['B0', 'B4'], tier: 'refined'}, target, '');
  const result = await run();
  assert.equal(result.status, 'andon');
  assert.deepEqual(opened, ['B0']);
  const {inv1} = result.captures[0];
  assert.deepEqual([inv1.verdict, inv1.expected, inv1.expectedExercised, inv1.light.reason, inv1.cause],
    ['FAIL', 'near-new', false, 'surface-unavailable', 'forbidden lunar light']);
  assert.deepEqual(inv1.observedGuards, ['surface-unavailable', 'near-new']);
  state.moon.moonlightOpacity = 0;
  assert.equal((await run()).captures[0].inv1.verdict, 'INCONCLUSIVE', 'zero light under the other guard does not qualify near-new');
});

test('R003F current review: a confirmed DB2 failure survives a clip without the physical endpoint', () => {
  const {scoreRun, compareRuns} = require('./r003f_motion.cjs');
  const frames = [-2.1, -1.5, -0.5].map((altitude, i) => ({minute: 100 + i, altitude, litL: 12 + i,
    stable: true, surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'}, profileMode: 'calendar',
    light: {eligible: i > 0}, db2: {verdict: 'PASS'}}));
  assert.equal(scoreRun(frames).coOnset, 'INCONCLUSIVE');
  frames[1].db2.verdict = 'FAIL';
  const score = scoreRun(frames);
  assert.deepEqual([score.coOnset, score.numericComplete, score.maximumPerMinute, score.frameDrop.verdict],
    ['FAIL', false, null, 'INCONCLUSIVE']);
  assert.equal(compareRuns(null, score), 'FAIL');
  frames[1].stable = false;
  assert.equal(scoreRun(frames).coOnset, 'INCONCLUSIVE');
});

test('R003F rebased review: reference and G0 veto, and a nominal opacity coincidence stops the CLI', async t => {
  const {main} = require('./r003f_run.cjs');
  const point = S.PLANS['d-all'].find(c => c.f === 0.85 && c.wax === 1);
  const stock = blendWitness(fs.readFileSync('index.html', 'utf8'), point.alt);
  const witness = {stock, control: stock};
  const hiddenStyle = options => options.style?.includes(S.STYLES.hidden);
  const mark = (img, code) => img.data.fill(code, 4 * (64 * img.width + 40), 4 * (64 * img.width + 40) + 3);
  let inject, seen, aligned = true, failClose;
  mockStills(t, witness, undefined, (state, options) => {
    const visibility = hiddenStyle(options) ? 'hidden' : 'visible';
    state.opacityPath = {moonSurface: 'device-resolution-owned', moonAlpha: 0, moonPixels: 0, detailOwner: 'refined-sky',
      detailPainted: true, detailVisibility: visibility, groupVisibility: visibility, photoVisibility: visibility, skyVisibility: 'visible'};
  }, img => { mark(img, 120); return img; }, {afterCapture: (frame, name) => {
    seen.push(name);
    frame.state.moon.moonlightOpacity = name === inject && ['REF', 'G0'].includes(inject) ? 0.2 : 0;
    if (name === inject && /-r0$/.test(inject)) mark(frame.img, 220);
    if (name === 'Moon-hidden' && !aligned) {
      mark(frame.img, 20);
      frame.img.data.fill(120, 4 * (64 * frame.img.width + 42), 4 * (64 * frame.img.width + 42) + 3);
    }
  }, close: async name => { if (name === failClose) throw new Error('still page close refused'); }});
  t.mock.method(B, 'mainRuntime', () => false);
  t.mock.method(B, 'archive', () => '.');
  t.mock.method(B, 'serve', async () => ({stockSha: 'stock', close: async () => {}}));
  t.mock.method(B.isolation, 'launch', async () => ({browser: {version: () => 'fixture'},
    close: async () => {}, verdict: () => ({ok: true, allowedOffLoopback: 0}), ledger: {requests: []}}));
  t.mock.method(B, 'context', async () => ({context: {close: async () => {}}}));
  const run = async (name, row, arms = 'B0,B4,B6', control = []) => {
    inject = name; seen = [];
    const dest = path.join(scratch(t), 'run');
    const operation = main(['--out', dest, '--commit', 'fixture', '--plan', 'd-all', '--only', point.id,
      '--arms', arms, '--playwright', 'node:fs', ...control]);
    if (row) await assert.rejects(operation, new RegExp(row));
    else await operation;
    return JSON.parse(fs.readFileSync(path.join(dest, 'results.json')));
  };
  for (const frame of ['REF', 'G0']) {
    await t.test(`${frame} forbidden light`, async () => {
      const result = await run(frame, 'F-INV-1');
      assert.equal(seen.at(-1), frame);
      assert.equal(result.andon.file, frame + '.png');
      assert.equal(result.andon.cause, 'forbidden lunar light');
    });
  }
  await t.test('nominal coincident peak', async () => {
    const leak = await run('B4-r0', 'F-INV-3');
    assert.equal(seen.at(-1), 'B4-r0', 'the next treatment must not be acquired');
    assert.equal(leak.andon.file, 'B4-r0.png');
    assert.equal(leak.cells[0].captures.at(-1).opacity.coincidentPeaks, 1);
    assert.equal(require('./r003f_report.cjs').summarize([wrap(leak)]).status, 'FAIL');
  });
  await t.test('R003F successor review: finalized early opacity failure reaches the named row', async () => {
    const {summarize} = require('./r003f_report.cjs');
    const stop = await run('B4-r0', 'F-INV-3');
    const qualify = data => summarize([wrap(data)]).rows.find(row => row.arm === 'B4').opacityQualification;
    const admitted = qualify(stop);
    assert.equal(admitted.verdict, 'FAIL');
    assert.deepEqual(admitted.observations.map(row => [row.repeat, row.nominal, row.verdict]),
      [[0, 'FAIL', 'FAIL'], [1, 'INCONCLUSIVE', 'INCONCLUSIVE']]);
    assert.equal(admitted.missingScopes.length, 11);
    const provisional = {...stop, isolationFinalized: false, disposition: 'interrupted'};
    assert.equal(qualify(provisional).verdict, 'INCONCLUSIVE');
    const wrongFrame = {...stop, andon: {...stop.andon, pixelSha256: 'other-frame'}};
    assert.equal(qualify(wrongFrame).verdict, 'INCONCLUSIVE');
    const wrongMask = {...stop, cells: stop.cells.map(cell => ({...cell, maskSha256: 'other-mask'}))};
    assert.equal(qualify(wrongMask).verdict, 'INCONCLUSIVE');
  });
  await t.test('R003F successor review: still page close cannot erase reference or candidate stop', async () => {
    for (const [frame, row] of [['REF', 'F-INV-1'], ['B4-r0', 'F-INV-3']]) {
      failClose = frame;
      const stop = await run(frame, row).finally(() => { failClose = undefined; });
      assert.equal(stop.disposition, 'andon');
      assert.equal(stop.andon.file, frame + '.png');
      assert.deepEqual(stop.cells[0].cleanupErrors, [{file: frame + '.png', message: 'still page close refused'}]);
      assert.equal(seen.at(-1), frame);
    }
  });
  aligned = false;
  assert.equal((await run('B4-r0', null)).disposition, 'completed', 'a peak at a different location is not a confirmed leak');
  aligned = true;
  const seed = await run('CONTROL-r0', null, 'B0,CONTROL', ['--control', 'leaky-coverage']);
  assert.equal(seed.disposition, 'completed');
  assert.equal(seed.cells[0].captures.find(c => c.arm === 'CONTROL').opacity.coincidentPeaks, 1);
});

test('R003F rebased review: E(g) binds the rebased parent and tools-only subject, with current source citations', () => {
  const parent = '004339e4741a4478c49dc963489f4ad50f3cf20d';
  assert.equal(B.mainRuntime(parent), true);
  assert.equal(B.mainRuntime('d1ced0a056464ad3bf0eadcdd37df6de9566936a'), true);
  assert.equal(B.mainRuntime(baseCommit), false);
  const doc = fs.readFileSync('docs/state-contracts/R003F.md', 'utf8');
  const native = fs.readFileSync('src/native/index.html', 'utf8').split('\n');
  for (const [label, token] of [['moonTruth', 'moonTruth:'], ['physical-label predicate', '(A.moonlightIntensity||0)>0.02']]) {
    const line = Number(doc.match(new RegExp(`\\[${label}\\]\\(\\.\\./\\.\\./src/native/index.html#L(\\d+)\\)`))?.[1]);
    assert.ok(native[line - 1]?.includes(token), `${label} must link to its current source line`);
  }
});

test('R003F rebased review: six valid-looking wrong prayer times cannot settle, pair or span the PNG', async () => {
  const original = observed();
  const times = Object.entries(require('../../tests/r0002-ordinary.json').timings).filter(([key]) => key !== 'Sunset');
  const read = async (rows, point = cell) => {
    const page = {evaluate: (callback, input) => vm.runInNewContext(`(${callback})(input)`, {input,
      document: {fonts: {status: 'loaded'}, querySelector: selector => selector === '.c' ? {
        classList: {contains: () => true}, style: {getPropertyValue: () => '0'},
        querySelectorAll: () => rows.map(([key, textContent]) => ({dataset: {prayerKey: key},
          querySelectorAll: () => [{textContent}]}))} : null},
      window: {qaState: () => ({cache: {prayerLoaded: true, prayerStale: false, prayerDate: original.prayerDate}})} }),
      clock: {setFixedTime: async () => {}}, mouse: {move: async () => {}},
      goto: async () => ({ok: () => true, headerValue: async () => 'a'.repeat(64)})};
    const context = await B.context({context: async () => ({context: {addInitScript: async () => {}}, newPage: async () => page})},
      {dpr: 1}, {origin: 'http://127.0.0.1'}, '.', point.wx);
    await B.open(context, {origin: 'http://127.0.0.1'}, point);
    const state = await B.readState(page);
    return {...original, ...Object.fromEntries(Object.entries(state).filter(([key]) => key.startsWith('prayer')))};
  };
  const correct = await read(times);
  const wrong = await read(times.map(([key]) => [key, '23:59']));
  assert.ok(B.sceneReady(correct, cell));
  assert.deepEqual([B.sceneReady(wrong, cell), B.sameScene(correct, wrong),
    B.captureAdmission(correct, wrong, null, 'refined', 'calendar', cell).stable,
    B.captureAdmission(wrong, wrong, {settled: true, state: correct}, 'refined', 'calendar', cell).admitted],
  [false, false, false, false]);
  assert.deepEqual(JSON.parse(JSON.stringify(correct.prayerDisplay)), times);
  const pm = {...cell, hash: cell.hash + '&time=12'};
  const twelve = ['5:00 AM', '6:00 AM', '12:00 PM', '3:30 PM', '6:00 PM', '7:30 PM'];
  assert.ok(B.sceneReady(await read(times.map(([key], i) => [key, twelve[i]]), pm), pm));
  assert.equal(B.sceneReady(await read(times, pm), pm), false);
});

test('R003F rebased review: every planned opacity scope and repeat retains an unavailable measurement', () => {
  const {summarize} = require('./r003f_report.cjs');
  const point = S.PLANS['d-all'].find(c => c.f === 0.85 && c.wax === 1);
  const img = card(1);
  const runs = ['chromium', 'firefox', 'webkit'].flatMap(engine => [1, 2].flatMap(dpr => ['refined', 'initial'].map(tier =>
    wrap(receipt(point, {engine, dpr, tier})))));
  const opacity = () => summarize(runs).rows[0].opacityQualification;
  assert.deepEqual([R.opacity(img, img, img, [])?.verdict, opacity().verdict, opacity().observations.length],
    ['INCONCLUSIVE', 'INCONCLUSIVE', 24]);
  runs[0].data.cells[0].captures[0].opacity = {verdict: 'PASS'};
  runs[0].data.cells[0].captures.pop();
  assert.equal(opacity().observations.length, 24);
  assert.equal(opacity().observations.filter(s => s.nominal === 'PASS').length, 1);
  assert.equal(opacity().observations.filter(s => s.nominal === 'INCONCLUSIVE').length, 23);
});

test('R003F rebased review: provisional and isolation-failed observations retain stop signals only', () => {
  const {summarize} = require('./r003f_report.cjs');
  const point = S.PLANS.ineligible[0];
  const data = receipt(point, {plan: 'ineligible'});
  data.cells[0].captures = [{arm: 'B0', file: 'B0-state.png', settled: true, inv1: {verdict: 'FAIL', seeded: false}}];
  const cases = [
    ['andon', data.network, true, 'FAIL', 'ADMISSIBLE'],
    ['interrupted', undefined, false, 'INCOMPLETE', 'PROVISIONAL'],
    ['isolation-failed', {ok: false, allowedOffLoopback: 1}, true, 'ISOLATION_FAILED', 'ISOLATION_FAILED'],
    ['andon', data.network, undefined, 'INCOMPLETE', 'PROVISIONAL']
  ];
  const results = cases.map(([disposition, network, isolationFinalized]) =>
    summarize([wrap({...data, disposition, network, isolationFinalized})]));
  assert.deepEqual(results.map(r => r.status), cases.map(([, , , status]) => status));
  for (const [i, result] of results.entries()) {
    assert.deepEqual(result.invariantFindings.map(f => [f.verdict, f.stopSignal, f.evidence]), [['FAIL', true, cases[i][4]]]);
  }
});

test('R003F rebased review: only current native bytes have current authored provenance', () => {
  const adapter = require('../../tests/native-script-contract.js');
  for (const [ref, profile, commit] of [
    [baseCommit, 'retained-historical-native', baseCommit],
    ['004339e4741a4478c49dc963489f4ad50f3cf20d', 'current-authored-native', 'candidate']
  ]) {
    const source = historicalSource(path.resolve(__dirname, '../..'), ref + ':src/native/index.html').join('\n');
    const hash = require('./r003f_variants.cjs').sha;
    const scripts = adapter.parseScripts(source);
    const admitted = adapter.admitScripts(source, scripts, scripts.map(s => hash(s.body)), hash(source));
    assert.equal(admitted.profile, profile);
    assert.equal(admitted.provenance.commit, commit);
  }
});

test('R003F rebased review: retired R0041 rebind cannot overwrite historical provenance', t => {
  const dir = scratch(t), adapter = 'tests/native-script-contract.js', transport = 'tests/r0017-transport.cjs';
  fs.mkdirSync(path.join(dir, 'src/native'), {recursive: true});
  fs.mkdirSync(path.join(dir, 'tests'));
  for (const file of [adapter, transport, 'index.html', 'src/native/index.html']) fs.copyFileSync(file, path.join(dir, file));
  const before = fs.readFileSync(path.join(dir, adapter));
  const result = spawnSync(process.execPath, [path.resolve('tools/qa/r0041/rebind-pins.cjs')], {cwd: dir, encoding: 'utf8'});
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /R0041 pins are retained history/);
  assert.deepEqual(fs.readFileSync(path.join(dir, adapter)), before);
  assert.deepEqual(fs.readFileSync(path.join(dir, transport)), fs.readFileSync(transport));
});

test('R003F rebased review: an interior skipped minute invalidates an otherwise complete blend', () => {
  const {scoreRun} = require('./r003f_motion.cjs');
  const frames = [-3, -1, 1, 4].map((altitude, i) => ({minute: 100 + i, altitude, litL: [10, 11, 13, 16][i],
    stable: true, surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'}, profileMode: 'calendar',
    light: {eligible: altitude > -2}, db2: {verdict: 'PASS'}}));
  assert.equal(scoreRun(frames).complete, true);
  const filename = require.resolve('./r003f_motion.cjs');
  const stock = fs.readFileSync(filename, 'utf8');
  const mutant = stock.replace('s.increment === 1', 's.increment >= 1');
  assert.notEqual(mutant, stock);
  const Module = require('node:module');
  const copy = new Module(filename, module);
  copy.filename = filename;
  copy._compile(mutant, filename);
  const dropped = frames.map((frame, i) => ({...frame, minute: [100, 101, 104, 105][i]}));
  const requireCompletePopulation = score => assert.equal(score(dropped).numericComplete, false);
  requireCompletePopulation(scoreRun);
  assert.throws(() => requireCompletePopulation(copy.exports.scoreRun), {code: 'ERR_ASSERTION'});
});

test('R003F rebased review: registry dates the S1 merge and records one watchdog discovery', () => {
  const doc = fs.readFileSync('IMPLICIT_STATES.md', 'utf8');
  const s1 = doc.split('\n').find(line => line.startsWith('- **R002F-A2 slice S1:'));
  assert.ok(s1.includes('004339e4') && s1.includes('Status: PROPOSED'));
  const watchdog = doc.split('\n').filter(line => line.startsWith('- **PROPOSED (R0028 watchdogs).**'));
  assert.equal(watchdog.length, 1);
  assert.match(watchdog[0], /realm-local state survives interruption/);
});

test('R003F successor review: nominal DB2 stops before a third arm or second cell', async t => {
  const {main} = require('./r003f_run.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const points = S.PLANS.db2.filter(c => c.f === 0.85 && c.alt > -2);
  assert.equal(points.length, 2);
  const seen = [];
  mockStills(t, {stock: blendWitness(fs.readFileSync('index.html', 'utf8'), points[0].alt)},
    undefined, undefined, undefined, {afterCapture: (frame, name) => {
      seen.push(name);
      const alt = frame.state.moon.currentGeometry.altitudeDeg;
      frame.state.runtime.up = name.startsWith('B4-r') ? 0 : (alt + 2) / 6;
      frame.sha256 = name + '-digest';
    }});
  t.mock.method(B, 'mainRuntime', () => false);
  t.mock.method(B, 'archive', () => '.');
  t.mock.method(B, 'serve', async () => ({stockSha: 'stock', close: async () => {}}));
  t.mock.method(B.isolation, 'launch', async () => ({browser: {version: () => 'fixture'},
    close: async () => {}, verdict: () => ({ok: true, allowedOffLoopback: 0}), ledger: {requests: []}}));
  const openedCells = [];
  t.mock.method(B, 'context', async () => {
    openedCells.push(true);
    return {context: {close: async () => {}}};
  });
  const dest = path.join(scratch(t), 'run');
  await assert.rejects(main(['--out', dest, '--commit', 'fixture', '--plan', 'db2', '--only',
    points.map(c => c.id).join(','), '--arms', 'B0,B4,B6', '--playwright', 'node:fs']), /F-DB.*B4/);
  const data = JSON.parse(fs.readFileSync(path.join(dest, 'results.json')));
  assert.deepEqual(seen.filter(name => /-r\d$/.test(name)), ['B0-r0', 'B4-r0']);
  assert.equal(openedCells.length, 1);
  assert.deepEqual(data.missingCells, [points[1].id]);
  assert.deepEqual([data.andon.row, data.andon.arm, data.andon.file, data.andon.pixelSha256],
    ['F-DB', 'B4', 'B4-r0.png', 'B4-r0-digest']);
  const observation = data.cells[0].captures.at(-1).db2;
  assert.deepEqual([observation.verdict, observation.eligible, observation.up, observation.expectedUp],
    ['FAIL', true, 0, (points[0].alt + 2) / 6]);
  assert.deepEqual([observation.weightMatches, observation.eligibilityMatches], [false, false]);
  const report = summarize([wrap(data)]);
  assert.equal(report.status, 'FAIL');
  assert.equal(report.invariantFindings.find(finding => finding.row === 'F-DB').evidence, 'ADMISSIBLE');
});

test('R003F successor review: nominal motion DB2 stops before the next frame', async t => {
  const {motion} = require('./r003f_motion.cjs');
  const state = observed(-1.5, 0.99), opened = [];
  state.runtime.up = 0;
  t.mock.method(B, 'open', async (_context, _site, _scene, {arm}) => {
    opened.push(arm);
    return {page: {waitForFunction: async () => {}, close: async () => { throw new Error('motion page close refused'); }}};
  });
  const capture = t.mock.method(B, 'capture', async (_page, _dir, name) => {
    assert.equal(name, 'B0-frame-000', 'a second frame opened after a known DB2 failure');
    return {admitted: true, state, sha256: 'motion-frame'};
  });
  const stopped = await motion({}, {}, {phase: '0.99', start: new Date(S.NIGHT).toISOString(),
    dpr: 1, tier: 'refined', arms: ['B0', 'B4']}, '');
  assert.deepEqual(opened, ['B0']);
  assert.equal(capture.mock.callCount(), 1);
  assert.equal(stopped.stopped[0].db2.verdict, 'FAIL');
  assert.deepEqual(stopped.cleanupErrors, [{file: 'B0-frame-000.png', message: 'motion page close refused'}]);
});

test('R003F successor review: a buckle-pair page close cannot erase forbidden light', async t => {
  const {buckle} = require('./r003f_run.cjs');
  const [scene] = S.PLANS.out3, seen = [];
  const name = 'B0-pair0-baseline';
  mockStills(t, {stock: blendWitness(fs.readFileSync('index.html', 'utf8'), scene.alt)}, undefined, undefined, undefined,
    {afterCapture: (frame, file) => {
      seen.push(file);
      frame.state.moon.moonlightOpacity = 0.2;
    }, close: async () => { throw new Error('buckle page close refused'); }});
  const result = await buckle({}, {}, {arms: ['B0', 'B4'], repeat: 20, tier: 'refined'}, scene, scratch(t));
  assert.deepEqual(seen, [name]);
  assert.equal(result.status, 'andon');
  assert.equal(result.captures[0].inv1.verdict, 'FAIL');
  assert.deepEqual(result.cleanupErrors, [{file: name + '.png', message: 'buckle page close refused'}]);
});

test('R003F successor review: opaque terrain coincidence leaves stellar attribution unverified', () => {
  const grey = code => ({width: 9, height: 9, data: Buffer.from(Array.from({length: 81}, () => [code, code, code, 255]).flat())});
  const opaque = grey(40), hidden = grey(20), p = 4 * 9 + 4;
  opaque.data.fill(105, 4 * p, 4 * p + 3);
  hidden.data.fill(21, 4 * p, 4 * p + 3);
  const dark = Array.from({length: 81}, (_, i) => i);
  const result = R.opacity(opaque, opaque, hidden, dark);
  assert.equal(result.candidateRatio, result.referenceRatio);
  assert.ok(result.candidateRatio > 3);
  assert.deepEqual([result.verdict, result.coincidentPeaks, R.opacityStop(result), result.stellarAttribution],
    ['FAIL', 1, true, 'unverified']);
});

test('R003F successor review: measured terminator displacement survives a missing crossing', () => {
  const width = 13, height = 9;
  const img = (first, second) => ({width, height, data: Buffer.from(Array.from({length: width * height}, (_, p) => {
    const y = Math.floor(p / width), x = p % width;
    const code = y === 4 && second == null ? 20 : x < (y === 4 ? second : first) ? 20 : 100;
    return [code, code, code, 255];
  }).flat())});
  const ref = img(5, 5), g = {cx: 6.5, cy: 4.5, R: 6};
  const mask = {lit: [3 * width + 10, 4 * width + 10], dark: [3 * width + 2, 4 * width + 2]};
  const score = candidate => R.literal(ref, ref, candidate, mask, g).inv5;
  assert.deepEqual(score(img(7, null)), {samples: 1, referenceSamples: 2, missingSamples: 1, mean: 2, minimumMean: 1,
    max: 2, verdict: 'FAIL'});
  assert.deepEqual(score(img(6, null)), {samples: 1, referenceSamples: 2, missingSamples: 1, mean: 1, minimumMean: 0.5,
    max: 1, verdict: 'FAIL'});
  assert.equal(score(img(5, null)).verdict, 'INCONCLUSIVE');
  assert.equal(score(ref).verdict, 'PASS');
});

test('R003F successor review: F-SURF requires a matched, detected worker-only seed', async t => {
  const {summarize} = require('./r003f_report.cjs');
  const real = await require('./r003f_gain.cjs').verify({sizes: [160]});
  const fullAmended = R.amended(card(0.25), card(1), card(0.5), geometry, 0.004, {g0: 0.25, g: 0.5}, 0.99);
  const grid = (delta, control = null, mask = 'shared', f = 0.99, wax = 1, witnessed = true) => ['chromium', 'firefox', 'webkit'].flatMap(engine =>
    [1, 2].flatMap(dpr => ['initial', 'refined'].map(tier => {
      const scene = S.PLANS['d-all'].find(c => c.f === f && c.wax === wax);
      const {rules} = real.rows.find(row => row.f === f && row.waxing === Boolean(wax));
      const data = receipt(scene, {engine, dpr, tier, control, arm: 'B4', mask,
        plan: f < 0.5 ? 'leg-crescent' : 'leg-half-full', lightness: tier === 'initial' ? 5 : 5 + delta});
      for (const cap of data.cells[0].captures) {
        cap.physMinusCandidate = 2;
        if (tier === 'refined' && f === 0.99 && !control) cap.amended = fullAmended;
        cap.state.surface = {identity: 'fixture-initial'};
        if (tier === 'initial' && witnessed) cap.initialIntervention = {identity: cap.state.surface.identity,
          g0: rules.B0.g, g: rules.B4.g, bytesEqualB0: rules.B4.bytesEqualB0};
      }
      return wrap(data);
    })));
  const nominal = grid(0);
  const rate = (controls, verdict) => {
    const report = summarize([...nominal, ...controls]);
    const [row] = report.rows;
    assert.equal(row.surface.verdict, 'PASS');
    assert.equal(row.surfaceQualification.verdict, verdict);
    assert.equal(row.surfaceQualification.observations.length, 12);
    return report;
  };
  assert.equal(rate([], 'INCONCLUSIVE').status, 'INCOMPLETE');
  assert.equal(rate(grid(0, 'worker-only'), 'FAIL').status, 'FAIL');
  assert.equal(rate(grid(1, 'worker-only'), 'PASS').status, 'RECORDED');
  rate(grid(1, 'worker-only', 'different-mask'), 'INCONCLUSIVE');
  const oneRepeat = grid(1, 'worker-only');
  oneRepeat[0].data.cells[0].captures.pop();
  rate(oneRepeat, 'INCONCLUSIVE');
  const wrongBuild = grid(1, 'worker-only');
  wrongBuild[0].data.version = 'another-browser-build';
  rate(wrongBuild, 'INCONCLUSIVE');
  await t.test('complete repeat numbers split across acquisitions cannot detect the seed', () => {
    const seeds = grid(1, 'worker-only').flatMap(run => [0, 1].map(repeat => {
      const data = structuredClone(run.data);
      data.cells[0].captures = data.cells[0].captures.filter(cap => cap.repeat === repeat);
      return wrap(data);
    }));
    const summary = rate(seeds, 'INCONCLUSIVE');
    assert.ok(summary.rows[0].surfaceQualification.observations.every(o =>
      o.controls.length === 1 && o.controls[0].verdict === 'FAIL' && !o.controls[0].completeRepeats));
    const filename = require.resolve('./r003f_report.cjs');
    const source = fs.readFileSync(filename, 'utf8');
    const mutant = source.replace("seed.verdict === 'FAIL' && seed.completeRepeats", "seed.verdict === 'FAIL'");
    assert.notEqual(mutant, source);
    const Module = require('node:module');
    const copy = new Module(filename, module);
    copy.filename = filename;
    copy._compile(mutant, filename);
    const requireInconclusive = report => assert.equal(report.rows[0].surfaceQualification.verdict, 'INCONCLUSIVE');
    assert.throws(() => requireInconclusive(copy.exports.summarize([...nominal, ...seeds])), {code: 'ERR_ASSERTION'});
  });
  await t.test('real thin crescent gain identity makes the worker-only intervention inapplicable', () => {
    for (const wax of [0, 1]) {
      const thin = grid(0, null, 'shared', 0.04, wax);
      const control = grid(0, 'worker-only', 'shared', 0.04, wax);
      const summary = summarize([...thin, ...control]);
      const [row] = summary.rows;
      assert.equal(row.surface.verdict, 'PASS');
      assert.equal(row.surfaceQualification.verdict, 'PASS');
      assert.equal(row.surfaceQualification.required, false);
      assert.ok(row.surfaceQualification.observations.length > 0 && row.surfaceQualification.observations.every(o => o.applicability === 'identical'));
      assert.equal(summary.status, 'RECORDED');
      assert.equal(summarize(grid(0, null, 'shared', 0.04, wax, false)).rows[0].surfaceQualification.verdict, 'INCONCLUSIVE');
    }
  });
});

test('R003F successor review: offline setup inputs cover the instrument and transport pin fixture', () => {
  const setup = require('../../tests/regression-population.json').commands.find(row => row.name === 'r003f-phase0-offline');
  for (const file of [setup.argv.at(-1), 'tests/r0017-transport.cjs']) {
    assert.ok(setup.inputs.includes(file), 'missing setup input: ' + file);
    assert.ok(fs.statSync(file).isFile());
  }
});

test('R003F newest review: initial probe identifies the actual host intervention without changing its calendar bytes', () => {
  const V = require('./r003f_variants.cjs');
  const stock = fs.readFileSync('index.html', 'utf8');
  const initialProbeSource = require('./r003f_gain.cjs').initialProbeSource;
  const overlaid = V.overlay(stock, 'B0', {initialProbeSource}).html;
  const info = V.inspect(overlaid);
  const host = overlaid.slice(info.initialStart, info.initialEnd);
  const probe = host.match(/(\(function declareInitial\([\s\S]+?\}\);)result\.calendarLinear/);
  assert.ok(probe, 'the initial receiver must emit the intervention witness from its actual render inputs');
  assert.equal(info.worker, V.inspect(stock).worker);
  assert.ok(V.overlay(stock, 'B0', {initial: true, initialProbeSource}).html.includes(probe[1]));
  const gains = new Map();
  for (const [identity, physical] of [['identical', 0.025], ['changed', 0.2]]) {
    const inputs = {material: new Float32Array([1, 1, 1]), coverage: new Float32Array([1]),
      linear: new Float32Array([physical, physical, physical])};
    const calculate = vm.runInNewContext(`(${V.calendarFunction(host)})`);
    const calendarLinear = calculate(inputs.material, inputs.coverage, inputs.linear);
    const before = calendarLinear.slice();
    vm.runInNewContext(probe[1], {...inputs, calendarLinear, result: {physicalIdentity: identity}, console: {
      info: line => {
        assert.ok(line.startsWith('r003f-initial:'));
        const observed = JSON.parse(line.slice('r003f-initial:'.length));
        gains.set(observed.identity, observed.interventions);
      }
    }});
    assert.deepEqual(calendarLinear, before);
  }
  const unchanged = gains.get('identical').B4, raised = gains.get('changed').B4;
  assert.equal(unchanged.g, unchanged.g0);
  assert.equal(unchanged.bytesEqualB0, true);
  assert.ok(raised.g > raised.g0);
  assert.equal(raised.bytesEqualB0, false);
  assert.equal(gains.get('identical')['B4+T'].bytesEqualB0, false);
});

test('R003F newest review: registered initial frames carry an intervention only from the same physical surface', async t => {
  const {stills} = require('./r003f_run.cjs');
  const point = S.PLANS['leg-crescent'].find(c => c.f === 0.04 && c.wax === 1);
  const stock = blendWitness(fs.readFileSync('index.html', 'utf8'), point.alt);
  let probeIdentity = 'initial-A';
  const witness = {g0: 0.66, g: 0.66, bytesEqualB0: true};
  mockStills(t, {stock}, undefined, (state, options) => {
    if (options.tier === 'initial') {
      state.surface = {identity: options.probe ? probeIdentity : 'initial-A', status: 'v5-initial', visibleSource: 'initial-v5'};
      state.runtime.status = 'waiting-refinement-source';
    }
  }, undefined, {afterOpen: page => {
    if (page.options.probe) page.declarations = new Map([[probeIdentity, {B4: witness}]]);
  }});
  const args = {style: 'shipped', tier: 'initial', dpr: 1, plan: 'leg-crescent', repeat: 2, arms: ['B0', 'B4']};
  const collect = async () => (await stills({}, {}, args, point, scratch(t))).captures.filter(cap => cap.arm === 'B4');
  const witnessed = await collect();
  assert.equal(witnessed.length, 2);
  for (const frame of witnessed) {
    assert.equal(frame.settled, true);
    assert.deepEqual(frame.initialIntervention, {...witness, identity: 'initial-A', servedSha256: 'entry'});
  }
  probeIdentity = 'different-surface';
  const unmatched = await collect();
  assert.equal(unmatched.length, 2);
  assert.ok(unmatched.every(frame => frame.settled && !frame.initialIntervention));
});

test('R003F newest review: an equal-gain tone cue keeps the nominal lightness bound', () => {
  const {summarize} = require('./r003f_report.cjs');
  const scene = S.PLANS['leg-crescent'].find(c => c.f === 0.04 && c.wax === 1);
  const grid = delta => ['chromium', 'firefox', 'webkit'].flatMap(engine => [1, 2].flatMap(dpr =>
    ['initial', 'refined'].map(tier => {
      const data = receipt(scene, {engine, dpr, tier, arm: 'B4+T', plan: 'leg-crescent', lightness: tier === 'initial' ? 5 : 5 + delta});
      for (const cap of data.cells[0].captures) {
        cap.physMinusCandidate = 2;
        cap.state.surface = {identity: 'initial-A'};
        if (tier === 'initial') cap.initialIntervention = {identity: 'initial-A', g: 0.66, g0: 0.66, bytesEqualB0: false};
      }
      return wrap(data);
    })));
  const passing = summarize(grid(0.5));
  assert.equal(passing.status, 'RECORDED');
  const qualification = passing.rows[0].surfaceQualification;
  assert.deepEqual([qualification.verdict, qualification.required], ['PASS', false]);
  assert.ok(qualification.observations.every(o => o.applicability === 'tone-only'));
  assert.equal(summarize(grid(0.501)).rows[0].surfaceQualification.verdict, 'FAIL');
});

function mockController(t) {
  t.mock.method(B, 'mainRuntime', () => false);
  t.mock.method(B, 'archive', () => '.');
  t.mock.method(B, 'serve', async () => ({stockSha: 'stock', close: async () => {}}));
  t.mock.method(B.isolation, 'launch', async () => ({browser: {version: () => 'fixture'},
    close: async () => {}, verdict: () => ({ok: true, allowedOffLoopback: 0}), ledger: {requests: []}}));
  t.mock.method(B, 'context', async () => ({context: {close: async () => {}}}));
}

function saveFixturePng(dir, name, img) {
  const {deflateSync, crc32} = require('node:zlib');
  const header = Buffer.alloc(13);
  header.writeUInt32BE(img.width);
  header.writeUInt32BE(img.height, 4);
  header[8] = 8;
  header[9] = 6;
  const stride = img.width * 4;
  const raw = Buffer.alloc((stride + 1) * img.height);
  for (let y = 0; y < img.height; y++) img.data.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  const chunk = (type, bytes) => {
    const out = Buffer.alloc(bytes.length + 12);
    out.writeUInt32BE(bytes.length);
    out.write(type, 4);
    bytes.copy(out, 8);
    out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4);
    return out;
  };
  fs.writeFileSync(path.join(dir, name + '.png'), Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}

test('R003F newest review: DB1 checkpoints either violating repeat before the next treatment', async t => {
  const {main} = require('./r003f_run.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const source = fs.readFileSync('index.html', 'utf8');
  const points = S.PLANS.tr1.filter(c => c.f === 0.85 && [-2, -1.5, -1].includes(c.alt));
  for (const badRepeat of [0, 1]) {
    await t.test(`violating repeat ${badRepeat}`, async tt => {
      const seen = [];
      mockController(tt);
      mockStills(tt, {stock: blendWitness(source, -1.5)}, undefined, undefined, undefined, {
        afterCapture: (frame, name, dir) => {
          const alt = frame.state.moon.currentGeometry.altitudeDeg;
          frame.state.runtime.up = Math.max(0, (alt + 2) / 6);
          const bad = alt === -1.5 && name === `B4-r${badRepeat}`;
          if (bad) frame.img = card(2);
          frame.sha256 = `${alt}:${name}`;
          seen.push([alt, name]);
          if (alt === -2 && /-r\d$/.test(name)) saveFixturePng(dir, name, frame.img);
        },
        afterRead: state => {
          state.runtime.up = Math.max(0, (state.moon.currentGeometry.altitudeDeg + 2) / 6);
        }
      });
      const dest = path.join(scratch(tt), 'run');
      const error = await main(['--out', dest, '--commit', 'fixture', '--plan', 'tr1', '--only',
        points.map(c => c.id).join(','), '--arms', 'B0,B4,B6', '--playwright', 'node:fs']).catch(e => e.message);
      const data = JSON.parse(fs.readFileSync(path.join(dest, 'results.json')));
      assert.match(error ?? '', /F-DB.*B4.*DB1/);
      assert.equal(data.disposition, 'andon');
      assert.deepEqual(data.missingCells, [points[2].id]);
      assert.deepEqual(seen.filter(([alt, name]) => alt === -1.5 && /-r\d$/.test(name)).map(([, name]) => name),
        badRepeat === 0 ? ['B0-r0', 'B4-r0'] : ['B0-r0', 'B4-r0', 'B6-r0', 'B6-r1', 'B4-r1']);
      assert.deepEqual([data.andon.row, data.andon.repeat, data.andon.pixelSha256], ['F-DB', badRepeat, `-1.5:B4-r${badRepeat}`]);
      const comparison = summarize([wrap(data)]);
      assert.equal(comparison.status, 'FAIL');
      const observed = comparison.invariantFindings.find(f => f.predicate === 'DB1' && f.verdict === 'FAIL');
      assert.equal(observed.evidence, 'ADMISSIBLE');
      assert.ok(observed.litL > observed.referenceLitL + 0.5);
      assert.equal(observed.floor.repeat, badRepeat);
    });
  }
});

test('R003F newest review: DB3 failure propagates only for finalized nominal motion', () => {
  const {scoreRun} = require('./r003f_motion.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const score = levels => scoreRun([-3, -1, 1, 4].map((altitude, i) => ({minute: 100 + i, altitude,
    stable: true, litL: levels[i], surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'},
    profileMode: 'calendar', light: {eligible: i > 0}, db2: {verdict: 'PASS'}})));
  const compare = (control, isolationFinalized = true) => summarize(['reduce', 'no-preference'].map(reducedMotion => wrap({
    ...receipt(null, {plan: 'tr2', control}), isolationFinalized,
    motion: {phase: 0.314, start: 'fixture', reducedMotion, runs: [
      {arm: 'B0', ...score([0, 1, 2, 3])}, {arm: 'B4', ...score([0, 1, 3, 5])}]
    }
  })));
  const nominal = compare(null), row = nominal.motion.find(r => r.arm === 'B4');
  assert.equal(row.verdict, 'FAIL');
  assert.deepEqual(row.pairs[0].db3, ['FAIL', 'FAIL']);
  assert.equal(nominal.status, 'FAIL');
  const seed = compare('step-blend');
  const seededRow = seed.motion.find(r => r.arm === 'B4');
  assert.equal(seededRow.verdict, 'FAIL');
  assert.equal(seededRow.control, 'step-blend');
  assert.equal(seed.status, 'RECORDED');
  assert.equal(compare(null, false).status, 'INCOMPLETE');
});

test('R003F newest review: a proven DB3 failure checkpoints before opening another arm', async t => {
  const {main} = require('./r003f_run.cjs');
  const {summarize} = require('./r003f_report.cjs');
  mockController(t);
  let now = 0;
  t.mock.method(performance, 'now', () => (now += 30000));
  const seen = [];
  let gap = false;
  let missingPreOnset = false;
  const stock = blendWitness(fs.readFileSync('index.html', 'utf8'), 4);
  mockStills(t, {stock, control: stock}, undefined, undefined, undefined, {
    afterOpen: page => { page.waitForFunction = async () => { seen.push(page.options.arm); }; },
    afterCapture: (frame, name) => {
      const [, arm, index] = /^(\w+)-frame-(\d+)$/.exec(name) ?? [];
      if (arm) {
        if (gap) {
          const minute = Number(index) + Number(arm === 'B4' && (missingPreOnset || Number(index) >= 2));
          const i = Math.min(minute, 5);
          frame.state = observed([-3, -1.9, -1, 0, 1, 4][i], 0.99, epochMinute + minute);
          frame.img = card((arm === 'B4' ? [0.1, 0.15, 0.2, 0.25, 0.9, 1] : [0.1, 0.15, 0.2, 0.25, 0.3, 0.35])[i]);
        } else {
          const i = Math.min(Number(index), 3);
          frame.state = observed([-3, -1, 1, 4][i], 0.99, epochMinute + Number(index));
          frame.img = card((arm === 'B4' ? [0.1, 0.15, 0.7, 1] : [0.1, 0.15, 0.2, 0.26])[i]);
        }
      }
      if (name.endsWith('motion-REF')) frame.state = observed(4, 0.99, epochMinute + (gap ? 5 : 3));
      frame.sha256 = name + '-digest';
    }
  });
  t.mock.method(B, 'sameScene', () => true);
  const acquire = async (dir, control = []) => {
    const error = await main(['--out', dir, '--commit', 'fixture', '--plan', 'tr2', '--phase', '0.99', '--start',
      new Date(S.NIGHT).toISOString(), '--seconds', '26', '--arms', 'B0,B4,B6', '--playwright', 'node:fs', ...control])
      .catch(e => e.message);
    const data = JSON.parse(fs.readFileSync(path.join(dir, 'results.json')));
    return {error, data};
  };
  const dir = scratch(t);
  const {error, data} = await acquire(path.join(dir, 'nominal'));
  assert.ok(data.motion, error);
  assert.equal(data.motion.db3.find(r => r.arm === 'B4').withinSetting, 'FAIL');
  assert.match(error ?? '', /F-DB.*B4.*DB3/);
  assert.deepEqual(seen, ['B0', 'B4']);
  assert.deepEqual([data.disposition, data.isolationFinalized, data.andon.row, data.andon.arm], ['andon', true, 'F-DB', 'B4']);
  assert.equal(summarize([wrap(data)]).status, 'FAIL');
  seen.length = 0;
  const seed = await acquire(path.join(dir, 'seed'), ['--control', 'step-blend']);
  assert.equal(seed.error, undefined);
  assert.deepEqual(seen, ['B0', 'B4', 'B6']);
  const report = summarize([wrap(seed.data)]);
  const row = report.motion.find(r => r.arm === 'B4');
  assert.deepEqual([row.verdict, row.control], ['FAIL', 'step-blend']);
  assert.notEqual(report.status, 'FAIL');
  seen.length = 0;
  gap = true;
  const partial = await acquire(path.join(dir, 'gapped'));
  assert.match(partial.error ?? '', /F-DB.*B4.*DB3/);
  assert.deepEqual(seen, ['B0', 'B4']);
  const observedStep = partial.data.motion.stopped[0].db3.step;
  assert.equal(partial.data.motion.db3.find(r => r.arm === 'B4').maximumPerMinute, null);
  assert.deepEqual([observedStep.from.minute, observedStep.to.minute], [epochMinute + 3, epochMinute + 4]);
  assert.deepEqual([observedStep.from.sha256, observedStep.to.sha256], ['B4-frame-002-digest', 'B4-frame-003-digest']);
  seen.length = 0;
  missingPreOnset = true;
  const endpoint = await acquire(path.join(dir, 'missing-pre-onset'));
  assert.match(endpoint.error ?? '', /F-DB.*B4.*DB3/);
  assert.deepEqual(seen, ['B0', 'B4']);
  assert.deepEqual(endpoint.data.motion.runs.find(r => r.arm === 'B4').endpoints,
    {preOnsetMinute: null, physicalMinute: epochMinute + 5});
  assert.deepEqual(endpoint.data.motion.stopped[0].db3.step, observedStep);
});

test('R003F current review: one-code clean-sky change holds treatments for B0 and checkpoints', async t => {
  const {main} = require('./r003f_run.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const points = S.PLANS['leg-crescent'].filter(c => c.f === 0.04);
  const stock = blendWitness(fs.readFileSync('index.html', 'utf8'), -20);
  for (const scenario of ['sky', 'variable B0', 'strap']) {
    await t.test(scenario, async tt => {
      const seen = [];
      mockController(tt);
      mockStills(tt, {stock}, undefined, undefined, undefined, {
        afterCapture: (frame, name) => {
          seen.push(name);
          frame.sha256 = name;
          if (name.startsWith('B4-r') || scenario === 'variable B0' && name === 'B0-r1') {
            frame.img.data[4 * (12 * frame.img.width + 12)]++;
          }
        },
        cleanSky: async (page, points) =>
          scenario === 'strap' && page.options.arm === 'B0' ? [] : points.map(([p]) => p)
      });
      const dest = path.join(scratch(tt), 'run');
      const error = await main(['--out', dest, '--commit', 'fixture', '--plan', 'leg-crescent', '--only',
        points.map(c => c.id).join(','), '--arms', 'B0,B4,B6', '--playwright', 'node:fs']).catch(e => e.message);
      const data = JSON.parse(fs.readFileSync(path.join(dest, 'results.json')));
      const row = data.cells[0].captures.find(c => c.arm === 'B4');
      assert.equal(row.diff.outsideList[0].s, 1);
      if (scenario === 'strap') {
        assert.equal(error, undefined);
        assert.equal(row.inv2.verdict, 'INCONCLUSIVE');
        assert.equal(row.inv2.attribution, 'foreground-unresolved');
        assert.ok(seen.includes('B6-r0'));
      } else {
        assert.deepEqual(seen.filter(name => /-r\d$/.test(name)).slice(0, 3), ['B0-r0', 'B4-r0', 'B0-r1']);
        if (scenario === 'sky') {
          assert.match(error ?? '', /F-INV-2.*B4/);
          assert.equal(row.inv2.verdict, 'FAIL');
          assert.deepEqual(data.missingCells, [points[1].id]);
          assert.deepEqual([data.disposition, data.isolationFinalized, data.andon.row], ['andon', true, 'F-INV-2']);
          assert.equal(summarize([wrap(data)]).status, 'FAIL');
        } else {
          assert.equal(error, undefined);
          assert.equal(row.inv2.attribution, 'baseline-unconfirmed');
          assert.equal(row.inv2.verdict, 'INCONCLUSIVE');
        }
      }
    });
  }
});

test('R003F current review: available DB1 bounds veto independently of a missing opposite bound', async t => {
  const {main} = require('./r003f_run.cjs');
  const points = S.PLANS.tr1.filter(c => c.f === 0.85 && [-1.5, -1].includes(c.alt));
  mockController(t);
  const seen = [];
  mockStills(t, {stock: blendWitness(fs.readFileSync('index.html', 'utf8'), -1.5)}, undefined, undefined, undefined, {
    afterCapture: (frame, name) => {
      frame.state.runtime.up = (frame.state.moon.currentGeometry.altitudeDeg + 2) / 6;
      if (name === 'B4-r0') frame.img = card(2);
      seen.push(name);
    }
  });
  const dest = path.join(scratch(t), 'run');
  const error = await main(['--out', dest, '--commit', 'fixture', '--plan', 'tr1', '--only',
    points.map(c => c.id).join(','), '--arms', 'B0,B4,B6', '--playwright', 'node:fs']).catch(e => e.message);
  const data = JSON.parse(fs.readFileSync(path.join(dest, 'results.json')));
  assert.match(error ?? '', /F-DB.*B4.*DB1/);
  assert.deepEqual(data.missingCells, [points[1].id]);
  assert.deepEqual(seen.filter(name => /-r\d$/.test(name)), ['B0-r0', 'B4-r0']);
  const [baseline, bad] = data.cells[0].captures.map(c => c.db1);
  assert.equal(baseline.verdict, 'INCONCLUSIVE');
  assert.deepEqual([bad.floor, bad.lowerLitL, bad.verdict], [null, null, 'FAIL']);
  assert.deepEqual([bad.lowerVerdict, bad.upperVerdict], ['INCONCLUSIVE', 'FAIL']);
  assert.ok(bad.litL > bad.referenceLitL + 0.5);
});

function reviewMotionFrames(levels) {
  return levels.map((litL, i) => ({minute: 100 + i, altitude: [-3, -1.9, -1, 0, 1, 4][i],
    stable: true, litL, s: i, sha256: `frame-${i}`, surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'},
    profileMode: 'calendar', light: {eligible: i > 0}, db2: {verdict: 'PASS'}}));
}

test('R003F current review: registered DB3 pair proves a violation despite a missing minute', () => {
  const {scoreRun, compareDb3} = require('./r003f_motion.cjs');
  const base = scoreRun(reviewMotionFrames([0, 1, 2, 3, 4, 5]));
  const gap = frames => frames.filter(f => f.minute !== 102);
  const candidate = gap(reviewMotionFrames([0, 1, 2, 3, 7, 8]));
  const result = scoreRun(candidate);
  assert.equal(result.maximumPerMinute, null);
  assert.equal(compareDb3(base, result), 'FAIL');
  assert.deepEqual(result.observedMaximumStep, {minute: 104, increment: 1, rise: 4,
    from: {minute: 103, s: 3, sha256: 'frame-3'}, to: {minute: 104, s: 4, sha256: 'frame-4'}});
  assert.equal(compareDb3(base, scoreRun(candidate.map(f => f.minute === 103 ? {...f, stable: false} : f))), 'INCONCLUSIVE');
  assert.equal(compareDb3(base, scoreRun(gap(reviewMotionFrames([0, 1, 2, 3, 4, 5])))), 'INCONCLUSIVE');
  assert.equal(compareDb3(result, base), 'INCONCLUSIVE');
  assert.equal(compareDb3(base, scoreRun(candidate.map(f => ({...f, minute: f.minute + 1})))), 'INCONCLUSIVE');
});

test('R003F current review: matched step blend must fail DB3 in both preferences', () => {
  const {scoreRun} = require('./r003f_motion.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const base = scoreRun(reviewMotionFrames([0, 1, 2, 3, 4, 5]));
  const broken = scoreRun(reviewMotionFrames([0, 1, 2, 3, 7, 8]));
  const preferences = ['reduce', 'no-preference'];
  const identity = B.mainStepBlendIdentity();
  const series = (reducedMotion, control, score, start = 'fixture') => wrap({
    ...receipt(null, {plan: 'tr2', control}), indexSha256: identity.baseline, mainRuntime: true, mainComparator: B.mainComparator,
    motion: {phase: 0.314, start, reducedMotion,
      runs: [{arm: 'B0', sha256: identity.baseline, ...base}, {arm: control ? 'CONTROL' : 'B4', sha256: control ? identity.seed : null, ...score}]}
  });
  const nominal = preferences.map(p => series(p, null, base));
  const seeds = score => preferences.map(p => series(p, 'step-blend', score));
  const check = (runs, status, verdicts) => {
    const report = summarize(runs);
    const row = report.motion.find(r => r.arm === 'B4');
    assert.equal(row.verdict, 'PASS');
    assert.equal(report.status, status);
    assert.deepEqual(row.stepBlendQualification.preferences.map(p => p.verdict), verdicts);
  };
  check([...nominal, ...seeds(base)], 'FAIL', ['FAIL', 'FAIL']);
  check([...nominal, ...seeds(broken)], 'RECORDED', ['PASS', 'PASS']);
  check([...nominal, series('reduce', 'step-blend', broken)], 'INCOMPLETE', ['PASS', 'INCONCLUSIVE']);
  const wrongBuild = seeds(broken);
  wrongBuild[0].data.version = '149';
  check([...nominal, ...wrongBuild], 'INCOMPLETE', ['INCONCLUSIVE', 'PASS']);
  const provisional = seeds(broken);
  provisional[1].data.isolationFinalized = false;
  check([...nominal, ...provisional], 'INCOMPLETE', ['PASS', 'INCONCLUSIVE']);
});

test('R003F current review: amended row failures propagate only from admitted nominal evidence', () => {
  const C = require('./r003f_criteria.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const scene = S.PLANS.tr1.find(c => c.f === 0.314 && c.alt === -30);
  const baseline = card(0.25), ref = card(1), candidate = card(0.5), g0 = 0.25, g = 0.5;
  const model = C.prepare(baseline, ref, geometry, 0.004, g0);
  const score = R.amended(baseline, ref, C.mutate(model, candidate, 'blur'), geometry, 0.004, {g0, g}, scene.f);
  assert.deepEqual([score.inv4c.qualification, score.inv5c.qualification], ['FAIL', 'FAIL']);
  const grid = () => ['chromium', 'firefox', 'webkit'].flatMap(engine => ['refined', 'initial'].map(tier => {
    const data = receipt(scene, {engine, tier, plan: 'tr1', arm: 'B1c'});
    for (const cap of data.cells[0].captures) cap.physMinusCandidate = 2;
    return wrap(data);
  }));
  for (const [key, other] of [['inv4c', 'inv5c'], ['inv5c', 'inv4c']]) {
    const runs = grid();
    const [run] = runs;
    const [cap] = run.data.cells[0].captures;
    cap.amended = {...score, [other]: null};
    cap.literal = {inv4: {verdict: 'FAIL'}, inv5: {verdict: 'FAIL'}};
    const admitted = summarize(runs);
    assert.equal(admitted.status, 'FAIL');
    assert.equal(admitted.rows[0].amendedQualification[key].verdict, 'FAIL');
    assert.equal(admitted.rows[0].amendedQualification[other].verdict, 'INCONCLUSIVE');
    assert.deepEqual(admitted.rows[0].samples[0].literal, cap.literal);
    cap.maskRegistered = false;
    assert.equal(summarize(runs).status, 'INCOMPLETE');
    cap.maskRegistered = true;
    run.data.isolationFinalized = false;
    assert.equal(summarize(runs).status, 'INCOMPLETE');
    run.data.network.ok = false;
    assert.equal(summarize(runs).status, 'ISOLATION_FAILED');
  }
});

test('R003F current review: prayer fixture advances both calendars for the next-day preview', async () => {
  let fixture;
  const session = {context: async (_args, options) => {
    fixture = options.fixture;
    return {context: {addInitScript: async () => {}}};
  }};
  await B.context(session, {dpr: 1}, {}, '.', S.WX.clear);
  const day = d => fixture(new URL(`https://api.aladhan.com/v1/timings/${d}`)).data;
  const today = day('15-11-2026'), tomorrow = day('16-11-2026');
  assert.deepEqual([today.date.gregorian.date, tomorrow.date.gregorian.date], ['15-11-2026', '16-11-2026']);
  assert.notEqual(today.date.hijri.date, tomorrow.date.hijri.date);
  assert.equal(Number(tomorrow.date.hijri.day), Number(today.date.hijri.day) + 1);
  assert.equal(fixture(new URL('https://api.aladhan.com/v1/timings/31-11-2026')), null);
  const source = fs.readFileSync('src/native/index.html', 'utf8');
  const calendar = source.slice(source.indexOf('function calendarFields('), source.indexOf('function selectCalendarDisplay(')) +
    source.slice(source.indexOf('function selectCalendarDisplay('), source.indexOf('\n}', source.indexOf('function selectCalendarDisplay(')) + 2);
  const context = {today, tomorrow, tz: B.zone, partsInTz: () => ({y: 2026, mo: 11, d: 15, dateStr: '15-11-2026'}),
    calendarInteger: value => Number(value), recordObject: value => value && typeof value === 'object',
    pad: value => String(value).padStart(2, '0'), datefmtStr: 'DD MMMM YYYY',
    mins: () => 1080, phaseEmoji: () => 'moon', moonNow: () => ({phase: 0.314}), _prayerStale: false};
  const select = minute => vm.runInNewContext(calendar + `\nselectCalendarDisplay({nowEpoch: 0, nowMin: ${minute}, t: today.timings})`, {...context});
  assert.equal(select(1079).previewDay, tomorrow.date.hijri.day);
  assert.notEqual(select(1079).hijriText, select(1080).hijriText);
  assert.equal(select(1080).selectedGregorianDay, '16-11-2026');
});

test('R003F 02552a91 review: an exact black Moon or dark region stops the next treatment', async t => {
  const {main} = require('./r003f_run.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const stock = blendWitness(fs.readFileSync('index.html', 'utf8'), -20);
  const points = S.PLANS['leg-half-full'].filter(c => c.f === 0.85);
  for (const scenario of ['disc', 'dark region', 'near-black']) {
    await t.test(scenario, async tt => {
      mockController(tt);
      const seen = [];
      const M = require('./r003f_metrics.cjs');
      let dark;
      mockStills(tt, {stock}, undefined, undefined, undefined, {afterCapture: (frame, name) => {
        seen.push(name);
        frame.sha256 = name;
        if (name === 'REF') dark = M.masks(frame.img, geometry, M.offsetG0(card(0), geometry)).dark;
        if (name !== 'B4-r0') return;
        const radii = M.radiusMap(frame.img, geometry);
        const indices = scenario === 'dark region' ? dark : Array.from(radii.keys()).filter(i => radii[i] < 0.95);
        assert.ok(indices.length);
        for (const i of indices) frame.img.data.fill(scenario === 'near-black' ? 1 : 0, i * 4, i * 4 + 3);
      }});
      const dest = path.join(scratch(tt), 'run');
      const error = await main(['--out', dest, '--commit', 'fixture', '--plan', 'leg-half-full',
        '--only', points.map(c => c.id).join(','), '--arms', 'B0,B4,B6', '--playwright', 'node:fs']).catch(e => e.message);
      const data = JSON.parse(fs.readFileSync(path.join(dest, 'results.json')));
      if (scenario === 'near-black') {
        assert.equal(error, undefined);
        assert.ok(seen.includes('B6-r0'));
        return;
      }
      assert.deepEqual(seen.filter(name => /-r\d$/.test(name)), ['B0-r0', 'B4-r0']);
      assert.match(error ?? '', /F-INV-4.*B4.*black/i);
      assert.deepEqual(data.missingCells, [points[1].id]);
      assert.deepEqual([data.andon.file, data.andon.pixelSha256], ['B4-r0.png', 'B4-r0']);
      const finding = summarize([wrap(data)]).invariantFindings.find(f => f.stopSignal);
      assert.deepEqual([finding.row, finding.evidence, finding.region], ['F-INV-4', 'ADMISSIBLE', scenario]);
    });
  }
});

test('R003F 02552a91 review: the real clean-sky callback excludes prayer paint and shadow', async () => {
  const rect = (left, top, right, bottom) => ({left, top, right, bottom});
  const time = {closest: sel => sel.includes('.nt') ? true : null, rect: rect(90, 107, 120, 130)};
  const countdown = {closest: sel => sel.includes('.left') ? true : null, rect: rect(90, 210, 121, 230)};
  const child = {closest: countdown.closest};
  const cardNode = {getBoundingClientRect: () => ({x: 0, y: 0}), closest: () => null,
    querySelectorAll: sel => sel === '.nt' ? [time] : sel === '.left' ? [countdown] : []};
  const document = {querySelector: () => cardNode, createRange: () => ({
    selectNodeContents(el) { this.el = el; }, getClientRects() { return [this.el.rect]; }
  }), elementsFromPoint: (x, y) => x === 108 && y === 118 ? [time, cardNode] :
    x === 109 && y === 218 ? [child, countdown, cardNode] : [cardNode]};
  const page = {evaluate: (fn, points) => vm.runInNewContext('(' + fn.toString() + ')(points)', {points, document})};
  assert.deepEqual(Array.from(await B.cleanSkyAllow(page, [
    [0, 108, 118], [1, 109, 218], [2, 110, 143], [3, 127, 234], [4, 174, 160]
  ])), [4]);
});

test('R003F 02552a91 review: admitted partial and complete reversals survive finalized reporting', () => {
  const {transition} = require('./r003f_run.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const points = S.PLANS.tr1.filter(c => c.f === 0.08);
  const runs = (selected, control = null, isolationFinalized = true) => ['chromium', 'firefox', 'webkit'].flatMap(engine =>
    ['refined', 'initial'].map(tier => {
      const data = receipt(null, {engine, tier, plan: 'tr1', control, arm: 'B4'});
      const ids = selected.map(c => c.id);
      const cells = selected.map(scene => {
        const row = receipt(scene, {arm: 'B4', lightness: scene.alt === 1 ? 10 : scene.alt === 2 ? 9 : scene.alt > 2 ? 10 + scene.alt / 10 : 4 + scene.alt / 10}).cells[0];
        row.status = 'captured';
        return row;
      });
      return wrap({...data, isolationFinalized, cells, expectedCells: ids, obtainedCells: ids,
        transition: transition(cells, ['B4'], 2)});
    }));
  for (const selected of [points, points.filter(c => [1, 2].includes(c.alt))]) {
    const input = runs(selected);
    assert.equal(input[0].data.transition[0].monotonic, 'FAIL');
    const report = summarize(input);
    assert.equal(report.status, 'FAIL');
    for (const row of report.transition) {
      assert.equal(row.monotonic, 'FAIL');
      assert.deepEqual(row.byRepeat.map(p => p.reversals.map(r => [r.from.alt, r.to.alt, r.rise])),
        [[[1, 2, -1]], [[1, 2, -1]]]);
    }
  }
  const seeded = summarize(runs(points, 'reverse-blend'));
  assert.equal(seeded.status, 'RECORDED');
  assert.ok(seeded.transition.every(row => row.control === 'reverse-blend' && row.monotonic === 'FAIL'));
  const provisional = summarize(runs(points, null, false));
  assert.equal(provisional.status, 'INCOMPLETE');
  assert.ok(provisional.transition.every(row => !row.usable));
  const data = runs(points.filter(c => [1, 2].includes(c.alt)))[0].data;
  data.cells[1].captures.forEach(frame => { frame.maskRegistered = false; });
  assert.equal(summarize([wrap(data)]).transition[0].monotonic, 'INCONCLUSIVE');
});

test('R003F 02552a91 review: DB3 retains a matched violating pair without pre-onset', () => {
  const {scoreRun, compareDb3} = require('./r003f_motion.cjs');
  const baseFrames = reviewMotionFrames([0, 1, 2, 3, 4, 5]);
  const base = scoreRun(baseFrames);
  const frames = reviewMotionFrames([0, 1, 2, 3, 7, 8]).slice(1);
  const candidate = scoreRun(frames);
  assert.deepEqual([candidate.maximumPerMinute, candidate.pixelOnset.verdict], [null, 'INCONCLUSIVE']);
  assert.equal(candidate.observedMaximumStep?.rise, 4);
  assert.equal(compareDb3(base, candidate), 'FAIL');
  assert.equal(compareDb3(base, scoreRun(frames.map(f => f.minute === 103 ? {...f, stable: false} : f))), 'INCONCLUSIVE');
  assert.equal(compareDb3(base, scoreRun(baseFrames.slice(1))), 'INCONCLUSIVE');
  assert.equal(compareDb3(base, scoreRun(frames.map(f => ({...f, minute: f.minute + 10})))), 'INCONCLUSIVE');
});

test('R003F 02552a91 review: only the served main B0 step-blend seed qualifies motion', () => {
  const {scoreRun} = require('./r003f_motion.cjs');
  const {summarize} = require('./r003f_report.cjs');
  const V = require('./r003f_variants.cjs');
  const {execFileSync} = require('node:child_process');
  const stock = execFileSync('git', ['show', B.mainComparator + ':index.html'], {encoding: 'utf8', maxBuffer: 16 * 1024 * 1024});
  const stockSha = V.sha(stock);
  const b0Seed = V.sha(V.overlay(stock, 'B0', {control: 'step-blend'}).html);
  const b6Seed = V.sha(V.overlay(stock, 'B6', {control: 'step-blend'}).html);
  assert.notEqual(b0Seed, b6Seed);
  const base = scoreRun(reviewMotionFrames([0, 1, 2, 3, 4, 5]));
  const broken = scoreRun(reviewMotionFrames([0, 1, 2, 3, 7, 8]));
  const preferences = ['reduce', 'no-preference'];
  const runs = (arm, sha256, control = 'step-blend') => preferences.map(reducedMotion => wrap({
    ...receipt(null, {plan: 'tr2', control}), indexSha256: stockSha, mainRuntime: true, mainComparator: B.mainComparator,
    motion: {phase: 0.314, start: 'fixture', reducedMotion, runs: [
      {arm: 'B0', sha256: stockSha, ...base}, {arm, sha256, ...(control ? broken : base)}]}
  }));
  const nominal = runs('B4', V.sha(V.overlay(stock, 'B4').html), null);
  const check = (seeds, expected, verdict) => {
    const report = summarize([...nominal, ...seeds]);
    assert.equal(report.status, expected);
    assert.equal(report.motion.find(r => r.arm === 'B4').stepBlendQualification.verdict, verdict);
  };
  check(runs('B6', b6Seed), 'INCOMPLETE', 'INCONCLUSIVE');
  check(runs('CONTROL', b6Seed), 'INCOMPLETE', 'INCONCLUSIVE');
  check(runs('CONTROL', b0Seed), 'RECORDED', 'PASS');
});

test('R003F 02552a91 review: finalized stills require unique receipt and payload cell IDs', () => {
  const {summarize} = require('./r003f_report.cjs');
  const ids = S.PLANS['leg-half-full'].map(c => c.id);
  const data = {...receipt(null, {plan: 'leg-half-full'}), expectedCells: ids, obtainedCells: ids, cells: []};
  const report = summarize([wrap(data)]);
  assert.equal(report.status, 'INCOMPLETE');
  assert.deepEqual(report.runs[0].missingCells, ids);
  assert.equal(report.runs[0].usable, false);
  assert.deepEqual(report.runs[0].cellReconciliation.unbackedObtained, ids);
  const populated = S.PLANS['leg-half-full'].map(scene => ({id: scene.id, scene, status: 'captured', captures: []}));
  for (const changed of [{cells: undefined}, {expectedCells: [...ids, ids[0]]}, {obtainedCells: [...ids, ids[0]]},
    {cells: [...populated, populated[0]]}, {obtainedCells: ids.slice(1)},
    {expectedCells: ids.slice(1)}]) {
    assert.equal(summarize([wrap({...data, cells: populated, ...changed})]).runs[0].usable, false);
  }
});

test('R003F 02552a91 review: the historical R0041 comment matches its immutable pin owner', () => {
  const source = fs.readFileSync('tests/native-script-contract.js', 'utf8');
  const comment = source.slice(source.indexOf('// R0041 (issue 143)'), source.indexOf("'7f9eb1514f8d"));
  assert.match(comment, /retained historical/i);
  assert.match(comment, /current pair/i);
  assert.doesNotMatch(comment, /rebound by/i);
});
