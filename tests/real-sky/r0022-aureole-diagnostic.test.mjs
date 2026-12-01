import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createContext, runInContext } from 'node:vm';
import { nativeJob } from '../../real-sky/native-contract.mjs';
import { encodeNativeFrame } from '../../real-sky/native-encoding.mjs';
import { NativeSkyEngine } from '../../real-sky/native-engine.mjs';
import { renderNativeBackgroundPreview } from '../../real-sky/native-preview.mjs';
import { resolveSkyInputs } from '../../real-sky/core/src/physical-sky-renderer.mjs';
import { physicalSkyState } from '../../real-sky/core/src/sky-state.mjs';
import { measureContrast, publicScene, sampleScene } from '../../tools/qa/r0022_lunar_aureole.mjs';

import { diagnostic, sampleWithInputDrift, sampleWithFormerEngineDrift, sampleWithDiagnosticDrift, sampleWithDerivedDrift, publicDigests, assertPublicDigests, brighterTwilight } from './r0022-aureole-support.mjs';

test('reference subtraction yields zero sampled RGB contrast for equal bytes', () => {
 const frame = { width: 32, height: 32, cornerRadiusPx: 0 };
 const physical = { x: 16.5, y: 16.5 };
 const slot = { x: 28, y: 16.5, radiusPx: 2 };
 const first = new Uint8Array(frame.width * frame.height * 4).fill(25);
 const reference = Uint8Array.from(first);
 assert.deepEqual(first, reference);
 const result = measureContrast(first, reference, { frame, physical, slot });
 assert.equal(result.peak.codes, 0);
 assert.equal(result.outsideSlot.codes, 0);
});

test('reference preview display and encoder independently reproduce the same bytes', () => {
 const { utc, lat, lon, zone } = publicScene();
 const snapshot = { utcMs: Date.parse(utc), lat, lon, tz: zone, heightM: 0,
  generation: 1, sceneIdentity: 'r0022-reference',
  camera: { azDeg: 180, altDeg: 45, fovYDeg: 90, rollDeg: 0 },
  weather: { vis: 20_000, temp: 72, cloud: 0, code: 0, src: 'sim' }, units: 'f', lp: 0 };
 const encodeReference = () => {
  const { raster } = renderNativeBackgroundPreview(snapshot);
  return encodeNativeFrame(raster.skyBackgroundLinear, raster.effectiveExposure);
 };
 const first = encodeReference();
 const reference = encodeReference();
 assert.ok(first.some((code, index) => index % 4 !== 3 && code > 0));
 assert.notEqual(first.buffer, reference.buffer);
 assert.ok(Buffer.from(first).equals(Buffer.from(reference)), 'independent reference encodings differ');
});

test('a seeded displaced slot exposes the same signal past the limb guard', () => {
 const frame = { width: 32, height: 32, cornerRadiusPx: 0 };
 const physical = { x: 16.5, y: 16.5 };
 const aligned = { x: 16.5, y: 16.5, radiusPx: 10 };
 const displaced = { ...aligned, x: 29.5 };
 const control = new Uint8Array(frame.width * frame.height * 4).fill(25);
 const full = Uint8Array.from(control);
 const green = (16 * frame.width + 16) * 4 + 1;
 for (const codes of [19, 20, 25]) {
  full[green] = control[green] + codes;
  const covered = measureContrast(full, control, { frame, physical, slot: aligned });
  const exposed = measureContrast(full, control, { frame, physical, slot: displaced });
  assert.equal(covered.peak.codes, codes);
  assert.equal(covered.outsideSlot, null, 'the search circle is inside the aligned limb guard');
  assert.deepEqual(exposed.outsideSlot, {
   x: 16.5, y: 16.5, codes, on: [25, 25 + codes, 25], off: [25, 25, 25],
  });
 }
});

test('the rounded card excludes a brighter corner pixel from both maxima', () => {
 const frame = { width: 32, height: 32, cornerRadiusPx: 8 };
 const physical = { x: 6.5, y: 2.5 };
 const slot = { x: 28.5, y: 28.5, radiusPx: 2 };
 const control = new Uint8Array(frame.width * frame.height * 4).fill(25);
 const full = Uint8Array.from(control);
 full[1] += 60; // (0.5, 0.5) is inside the search circle but outside the rounded card.
 full[4 * (frame.width + 8) + 1] += 20;
 const included = { x: 8.5, y: 1.5, codes: 20, on: [25, 45, 25], off: [25, 25, 25] };
 assert.deepEqual(measureContrast(full, control, { frame, physical, slot }), {
  peak: included, outsideSlot: included,
 });
});

test('RGBA boundary rejects wrong-width, signed, and shared views', () => {
 const geometry = { frame: { width: 2, height: 2, cornerRadiusPx: 0 },
  physical: { x: 0.5, y: 0.5 }, slot: { x: 10, y: 10, radiusPx: 0 } };
 const bytes = new Uint8Array(16);
 for (const invalid of [Float32Array.of(600, ...Array(15).fill(0)), new Float64Array(16),
  new Int8Array(16), new Uint8Array(new SharedArrayBuffer(16))]) {
  assert.throws(() => measureContrast(invalid, bytes, geometry), /RGBA byte views/);
  assert.throws(() => measureContrast(bytes, invalid, geometry), /RGBA byte views/);
 }
 assert.throws(() => measureContrast(bytes, new Uint8Array(12), geometry), /RGBA buffer dimensions/);
 const result = measureContrast(Uint8ClampedArray.of(255, ...Array(15).fill(0)), bytes, geometry);
 assert.equal(result.peak.codes, 255);
 assert.throws(() => { result.peak.on[0] = 0; }, TypeError);
});

test('public scene agrees with the recorded logical coordinates and both tier contrasts', async () => {
 const report = await sampleScene(publicScene());
 assert.equal(report.schema, 'r0022-lunar-aureole/2');
 assert.deepEqual([report.slot.x, report.slot.y], [268.1, 55]);
 assert.ok(Math.abs(report.slot.radiusPx - 52.0704) < 1e-6);
 assert.ok(Math.abs(report.physical.x - 178.483) < 0.005);
 assert.ok(Math.abs(report.physical.y - 85.358) < 0.005);
 assert.ok(Math.abs(report.separationPx - 94.6194) < 0.005);
 assert.equal(report.tiers.refined.peak.codes, 85);
 assert.equal(report.tiers.preview.peak.codes, 67);
 assert.equal(report.tiers.refined.outsideSlot?.codes, 85);
 assert.equal(report.tiers.preview.outsideSlot?.codes, 67);
 assert.ok(Math.abs(report.tiers.refined.exposure - 17.3202511254) < 1e-8,
  `refined exposure was ${report.tiers.refined.exposure}`);
 assert.equal(report.tiers.preview.matchesProductSkyBytes, true);
 assert.match(report.method.contrast, /zenith colour gains remain fixed at their full-scene values/);
 assertPublicDigests(report);
});

for (const tier of ['refined', 'preview']) {
 test(`public receipt assertions catch a full-sky digest in the ${tier} lunar-removed arm`, () => {
  const result = sampleWithDiagnosticDrift('counterfactualSha256: sha256(removed)',
   `counterfactualSha256: sha256(tier === '${tier}' ? full : removed)`);
  assert.equal(result.status, 0, result.stderr);
  const report = JSON.parse(result.stdout);
  assert.equal(report.status, 'measured');
  assert.throws(() => assertPublicDigests(report), {
   code: 'ERR_ASSERTION', message: new RegExp(`^${tier}\\.counterfactualSha256\\b`),
   actual: publicDigests[tier].skySha256, expected: publicDigests[tier].counterfactualSha256,
  });
 });
}

test('a projection behind the camera reports unavailable geometry without an RGB claim', async () => {
 const report = await sampleScene({ ...publicScene(), utc: '2026-11-30T14:40:00Z' });
 assert.equal(report.schema, 'r0022-lunar-aureole/2');
 assert.equal(report.status, 'behind-camera');
 assert.equal(report.physical, null);
 assert.equal(report.separationPx, null);
 assert.equal(report.tiers, null);
});

test('an off-card projection reports geometry without emitting either tier', async () => {
 const report = await sampleScene({ ...publicScene(), utc: '2026-11-30T04:20:00Z' });
 assert.ok(report.physical.x > report.frame.width);
 assert.equal(report.status, 'outside-card');
 assert.equal(report.tiers, null);
});

test('deep-night refined contrast consumes the prepared worker raster', async () => {
 const report = await sampleScene({ ...publicScene(), utc: '2026-11-30T01:30:00Z' });
 const { workerPrepared, outsideSlot } = report.tiers.refined;
 assert.deepEqual([workerPrepared, outsideSlot?.codes], [true, 29]);
});


for (const [name, utc, patch, prepared, codes] of [
 ['wrong UTC', brighterTwilight, { utcMs: Date.parse('2026-11-30T04:00:00Z') }, false, 198],
 ['wrong location', '2026-11-30T01:30:00Z', { latDeg: 31.5, lonDeg: 40.97959083646553 }, true, 29],
 ['wrong UTC at identical solar altitude', '2026-11-30T01:30:00Z', {
  utcMs: Date.parse('2026-11-30T00:30:00Z'), latDeg: 30.6, lonDeg: 55.82124816875101,
 }, true, 29],
 ['wrong phase at the requested site', '2026-11-30T01:30:00Z', { utcMs: Date.parse('2026-11-09T01:30:00Z') }, true, 29],
 ['wrong phase with fixed time and direction', '2026-11-30T01:30:00Z', {}, true, 29],
 ['near-new prepared sky at identical solar altitude', '2026-11-30T01:30:00Z', {
  utcMs: Date.parse('2026-11-09T01:30:00Z'), latDeg: 30.1, lonDeg: 37.272112112058934,
 }, true, 29],
 ['donor sky together with its aerosol settings', brighterTwilight, {}, false, 198],
]) {
 test(`the former engine return seam cannot supply ${name}`, () => {
  const result = sampleWithFormerEngineDrift(`async (raster, job, render, engine) => {
   const aerosols = ${name === 'donor sky together with its aerosol settings'};
   const phaseOnly = ${name === 'wrong phase with fixed time and direction'};
   const options = { ...job.options };
   if (aerosols) options.atmosphere = { ...options.atmosphere, aerosolTau550: 0.36 };
   if (phaseOnly) {
    const physicalState = raster.physicalState;
    options.physicalState = { ...physicalState, moon: { ...physicalState.moon,
     phaseAngleDeg: 175, illuminatedFraction: (1 + Math.cos(175 * Math.PI / 180)) / 2 } };
   }
   const donor = await render.call(engine, { ...job, options, observer: { ...job.observer, ...${JSON.stringify(patch)} } });
   assert.equal(donor.status, 'ready');
   assert.equal(donor.diffuseAsset.mode, 'registered');
   assert.notDeepEqual(donor.raster.skyBackgroundLinear, raster.skyBackgroundLinear);
   if (${name.includes('identical solar altitude') || name === 'wrong location'} || phaseOnly) {
    assert.equal(donor.raster.physicalState.sun.altDeg, raster.physicalState.sun.altDeg);
   }
   if (${prepared}) {
    assert.equal(donor.raster.nativeLunarDisplayPrepared, true);
    if (${name === 'wrong phase at the requested site'}) {
     assert.ok(donor.raster.physicalState.moon.illuminatedFraction < 0.003);
     return { ...donor.raster, physicalState: raster.physicalState };
    }
    return donor.raster;
   }
   return { ...raster, skyBackgroundLinear: donor.raster.skyBackgroundLinear,
    atmosphere: aerosols ? donor.raster.atmosphere : raster.atmosphere };
  }`, '--utc', utc);
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stderr, '');
  const report = JSON.parse(result.stdout);
  assert.equal(report.observer.utc, utc);
  assert.deepEqual([report.status, report.tiers.refined.workerPrepared, report.tiers.refined.outsideSlot.codes],
   ['measured', prepared, codes]);
 });
}

