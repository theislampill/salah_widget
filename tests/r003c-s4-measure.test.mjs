import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {SCENES, recordScene, measureCensus, checkCensus, compareCoefficient, measureAll, normalisedHG, compactForwardWeight, assessForwardShape} from '../tools/qa/r003c_s4_measure.mjs';

const source = fs.readFileSync(new URL('../src/native/index.html', import.meta.url), 'utf8');
const clone = value => JSON.parse(JSON.stringify(value));

test('S4-01 observes actual per-puff locals and Canvas gradient colours for every scene', async () => {
  for (const scene of SCENES) {
    const r = await recordScene(scene);
    assert.equal(r.snapshot.utcMs, Date.parse(scene.utc));
    assert.deepEqual(r.decks.map(d => d.bandY), [0.205, 0.135, 0.07]);
    assert.ok(r.puffs.length > 0, scene.id);
    assert.ok(r.commands.length > r.puffs.length, 'recorded actual Canvas commands');
    assert.equal(r.puffs.filter(p => p.drawn).length, r.gradients.length);
    for (const p of r.puffs) {
      assert.ok(Number.isFinite(p.facing) && Number.isFinite(p.sCos));
      assert.ok(Math.abs(p.rim - p.facing * r.state.sunUp * Math.max(0, p.sCos) * 0.85) < 1e-12);
      assert.equal(p.color.length, 3);
      assert.ok(p.color.every(Number.isFinite));
    }
  }
});

test('S4-01 observer is transparent to real Canvas calls and rain density', async () => {
  const observed = await recordScene(SCENES[1]);
  const plain = await recordScene(SCENES[1], {observe: false});
  assert.deepEqual(observed.commands, plain.commands);
  assert.deepEqual(observed.rainDensity, plain.rainDensity);
  assert.deepEqual(observed.state, plain.state);
});

test('S4-01 coefficient seed reaches executed rim and encoded gradient colours', async () => {
  const result = await compareCoefficient(SCENES[1]);
  assert.equal(result.seed, '0.85 -> 0.425 in the executed authored rim expression');
  assert.ok(result.changedRim > 0);
  assert.ok(result.changedGradientColours > 0);
  assert.equal(result.changedAlpha, 0);
  assert.equal(result.maxHalfRimError, 0);
});

test('equivalent arithmetic and comments are valid source, and observations stay identical', async () => {
  assert.equal(source.split('rim=sl*Math.max(0,sCos)*0.85').length, 2);
  const equivalent = source.replace('rim=sl*Math.max(0,sCos)*0.85', 'rim = sl * Math.max(0, sCos) * (85 /* coefficient */ / 100)');
  const baseline = await recordScene(SCENES[1]);
  const candidate = await recordScene(SCENES[1], {source: equivalent});
  assert.deepEqual(candidate.puffs, baseline.puffs);
  assert.deepEqual(candidate.commands, baseline.commands);
  const control = await compareCoefficient(SCENES[1], {source: equivalent});
  assert.equal(control.sourceSha256, crypto.createHash('sha256').update(equivalent).digest('hex'));
  assert.ok(control.changedRim > 0 && control.changedGradientColours > 0);
  assert.equal(control.maxHalfRimError, 0);
});

test('S4-02 all 984 signed rays reproduce all 24 body minima within one degree', async () => {
  const census = await measureCensus();
  assert.equal(census.rays.length, 8 * 3 * 41);
  assert.equal(census.summary.length, 24);
  assert.equal(checkCensus(census).pass, true);
  for (const r of census.rays) assert.ok(Math.abs(r.facing - Math.max(0, r.dot)) < 1e-12);
});

test('S4-02 wrong Sun sign reverses each ray and fails the actual table oracle', async () => {
  const right = await measureCensus();
  const wrong = await measureCensus({sunSign: -1});
  assert.equal(checkCensus(wrong).pass, false);
  assert.ok(checkCensus(wrong).failures.length > 0);
  for (let i = 0; i < right.rays.length; i++) {
    assert.ok(Math.abs(right.rays[i].thetaDeg + wrong.rays[i].thetaDeg - 180) < 1e-9);
  }
  for (let i = 0; i < right.summary.length; i++) {
    assert.ok(Math.abs(wrong.summary[i].thetaMinDeg - (180 - right.summary[i].thetaMaxDeg)) < 1e-9);
  }
});

test('S4-02 camera defaults are consumed from the authored host, not copied constants', async () => {
  const hooks = fs.readFileSync(new URL('../real-sky/native-host-hooks.js', import.meta.url), 'utf8');
  assert.equal(hooks.split("cameraNumber('skyAlt',45)").length, 2);
  const wrong = await measureCensus({hostSource: hooks.replace("cameraNumber('skyAlt',45)", "cameraNumber('skyAlt',20)")});
  assert.equal(wrong.scenes[0].snapshot.camera.altDeg, 20);
  assert.equal(checkCensus(wrong).pass, false);
});

test('S4-02 missing, duplicate, and nonfinite observations cannot pass', async () => {
  const good = await measureCensus();
  for (const mutate of [r => r.rays.pop(), r => r.rays[0] = r.rays[1], r => {r.summary[0].thetaMinDeg = NaN;}, r => r.summary.pop(), r => {r.rays[0].dot = 0;}, r => {r.rays[0].thetaDeg += 1;}]) {
    const invalid = clone(good); mutate(invalid);
    assert.equal(checkCensus(invalid).pass, false);
  }
});

test('S4-R HG comparison has real tails; compact display proposal has its stated support', () => {
  for (const g of [0.76, 0.85]) {
    assert.equal(normalisedHG(0, g), 1);
    const values = [0, 5, 10, 20, 30, 45, 60, 90, 180].map(theta => normalisedHG(theta, g));
    for (let i = 1; i < values.length; i++) assert.ok(values[i] > 0 && values[i] < values[i - 1]);
    // Independent 50-digit Decimal evaluation at cos(30 degrees)=sqrt(3)/2.
    assert.ok(Math.abs(normalisedHG(30, g) - (g === 0.76 ? 0.10353108268150404 : 0.026958449560382297)) < 1e-12);
  }
  assert.equal(compactForwardWeight(0), 1);
  assert.equal(compactForwardWeight(15), 1);
  assert.equal(compactForwardWeight(25), 0);
  assert.equal(compactForwardWeight(180), 0);
  let previous = 1;
  for (let theta = 0; theta <= 180; theta += 0.125) {
    const w = compactForwardWeight(theta);
    assert.ok(w >= 0 && w <= previous); previous = w;
  }
});

test('S4-R shape review rejects real noncompact and nonmonotone weight defects', () => {
  const compact = theta => normalisedHG(theta, 0.85) * compactForwardWeight(theta);
  assert.equal(assessForwardShape(compact).pass, true);
  assert.ok(assessForwardShape(theta => normalisedHG(theta, 0.85)).failures.includes('noncompact'));
  const secondaryLobe = theta => compact(theta) + 0.2 * Math.exp(-(((theta - 20) / 2) ** 2));
  assert.ok(assessForwardShape(secondaryLobe).failures.includes('nonmonotone'));
});

test('fixed evidence reruns exactly and binds all consumed source identities', async () => {
  const a = await measureAll(), b = await measureAll();
  assert.deepEqual(b, a);
  for (const path of ['src/native/index.html', 'src/native/config.js', 'real-sky/native-host-hooks.js', 'real-sky/native-preview.mjs', 'real-sky/core/src/atmosphere.mjs']) {
    assert.match(a.sources[path], /^[0-9a-f]{64}$/);
  }
  assert.equal(a.scope.nativePixels, false);
  assert.equal(a.scope.productionChanged, false);
  assert.equal(a.research.provisionalBounds?.length, 2);
  for (const r of a.research.provisionalBounds) {
    assert.ok(Math.abs(r.maxDelta - 0.07352941176470588) < 1e-12);
    assert.ok(Math.abs(r.maxTotalRim - 0.8875) < 1e-12);
    assert.equal(r.thetaAtDeltaMaxDeg, 0);
    assert.ok(Math.abs(r.sideAtDeltaMax - 0.5882352941176471) < 1e-12);
  }
});
