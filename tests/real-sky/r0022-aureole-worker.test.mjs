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

test('a requested job refuses raster, lunar and atmosphere evidence at the public boundary', async () => {
 for (const extra of [{ raster: {} }, { skyBackgroundLinear: new Float64Array(3) },
  { lunarBackgroundLinear: new Float64Array(3) }, { atmosphere: { aerosolTau550: 0.36 } }]) {
  await assert.rejects(sampleScene({ ...publicScene(), ...extra }), /Unknown scene field/);
 }
});

test('a real prepared donor with matching solar altitude cannot enter as a second argument', async () => {
 const requested = { ...publicScene(), utc: '2026-11-30T01:30:00Z' };
 const readData = path => readFileSync(new URL('../../vendor/real-sky/data/' + path, import.meta.url), 'utf8');
 const engine = new NativeSkyEngine({ catalogueText: readData('bright-stars.json'),
  manifestText: readData('registered-starlight/runtime-manifest.json'),
  assetTexts: { 128: readData('registered-starlight/V-nside128.json') } });
 try {
  const job = nativeJob({ utcMs: Date.parse('2026-11-09T01:30:00Z'), lat: 30.1, lon: 37.272112112058934,
   heightM: 0, generation: 1, sceneIdentity: 'donor', camera: { azDeg: 180, altDeg: 45, fovYDeg: 90, rollDeg: 0 },
   weather: { vis: 20_000, temp: 72, src: 'sim' }, units: 'f', lp: 0 }, true);
  const donor = await engine.render(job);
  assert.equal(donor.status, 'ready');
  assert.equal(donor.diffuseAsset.mode, 'registered');
  assert.ok(donor.raster.nativeLunarDisplayPrepared);
  assert.ok(donor.raster.physicalState.moon.illuminatedFraction < 0.003);
  assert.equal(donor.raster.physicalState.sun.altDeg, -30.695361813136884);
  await assert.rejects(sampleScene(requested, donor.raster), /Expected one scene request/);
 } finally {
  engine.dispose();
 }
});

test('64 seeded pairs cannot supply a second job or raster to a measured request', async () => {
 let seed = 0x34a0022;
 const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32);
 const job = () => ({ ...publicScene(),
  utc: new Date(Date.parse('2026-11-30T01:30:00Z') + Math.floor(random() * 4_800_000)).toISOString(),
  lat: 24 + random(), lon: 39 + random(),
 });
 for (let i = 0; i < 64; i++) {
  const requested = job(), supplied = job();
  assert.notDeepEqual(requested, supplied);
  await assert.rejects(sampleScene(requested, {
   ...supplied, raster: { skyBackgroundLinear: Float64Array.of(random()), atmosphere: { aerosolTau550: random() } },
  }), /Expected one scene request/);
 }
});

test('receipt observer and digests bind to the job that produced the measured sky', async () => {
 const requested = { ...publicScene(), utc: brighterTwilight, lat: 25, lon: 39.9 };
 const pending = sampleScene(requested);
 const original = { ...requested };
 Object.assign(requested, publicScene(), { zone: 'UTC' });
 const report = await pending;
 assert.equal(report.status, 'measured');
 assert.deepEqual(report.observer, original);
 const snapshot = { utcMs: Date.parse(original.utc), lat: original.lat, lon: original.lon, tz: original.zone,
  heightM: 0, generation: 1, sceneIdentity: 'receipt-reference',
  camera: { azDeg: 180, altDeg: 45, fovYDeg: 90, rollDeg: 0 },
  weather: { vis: 20_000, temp: 72, cloud: 0, code: 0, src: 'sim' }, units: 'f', lp: 0 };
 const job = nativeJob(snapshot, true), state = physicalSkyState(job.observer);
 assert.equal(report.sunAltDeg, state.sun.altDeg);
 assert.equal(report.moonFraction, state.moon.illuminatedFraction);
 const hash = value => createHash('sha256').update(value).digest('hex');
 const { raster } = renderNativeBackgroundPreview(snapshot);
 assert.equal(report.atmosphereSha256, hash(JSON.stringify(resolveSkyInputs(job.observer, job.options.atmosphere).atmosphere)));
 assert.equal(report.tiers.preview.skySha256, hash(encodeNativeFrame(raster.skyBackgroundLinear, raster.effectiveExposure)));
 assert.match(report.tiers.refined.skySha256, /^[0-9a-f]{64}$/);
 assert.notEqual(report.tiers.refined.skySha256, report.tiers.preview.skySha256);
 requested.zone = 'America/New_York';
 assert.equal(report.observer.zone, original.zone);
});

test('a caller-owned mutable zone is refused before it can enter a measured receipt', async () => {
 const zone = { name: 'UTC' };
 const pending = sampleScene({ ...publicScene(), zone });
 zone.name = 'Asia/Riyadh';
 await assert.rejects(pending, { name: 'TypeError', message: /time zone.*primitive string/i });
});

test('a supplied zone string must be supported by the runtime', async () => {
 await assert.rejects(sampleScene({ ...publicScene(), zone: 'Bogus/Station' }), RangeError);
});

test('the zone remains optional for a UTC scene', async () => {
 const { lat, lon } = publicScene();
 const report = await sampleScene({ lat, lon, utc: '2026-11-30T14:40:00Z' });
 assert.equal(report.status, 'behind-camera');
 assert.equal(report.observer.zone, undefined);
});

test('brighter twilight measures the intact unprepared worker sky', async () => {
 const report = await sampleScene({ ...publicScene(), utc: brighterTwilight });
 assert.ok(report.sunAltDeg > -12 && report.sunAltDeg < 0);
 assert.equal(report.status, 'measured');
 assert.deepEqual([report.tiers.refined.workerPrepared, report.tiers.refined.outsideSlot.codes], [false, 198]);
});

test('brighter twilight refuses a genuine worker sky rendered for a different UTC', () => {
 const result = sampleWithDerivedDrift(async (raster, job, derive) => {
  assert.notEqual(raster.nativeLunarDisplayPrepared, true);
  const utcMs = Date.parse('2026-11-30T04:00:00Z');
  assert.notEqual(job.observer.utcMs, utcMs);
  const other = await derive({ ...job, observer: { ...job.observer, utcMs } });
  assert.equal(other.physicalState.utcMs, utcMs);
  assert.notEqual(other.nativeLunarDisplayPrepared, true);
  raster.skyBackgroundLinear = other.skyBackgroundLinear;
  return raster;
 }, '--utc', brighterTwilight);
 assert.equal(result.status, 1, result.stderr || result.stdout);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: worker raw sky disagrees with the requested scene/);
});

for (const [fault, edit, error] of [
 ['a zero raw sky', sky => sky.fill(0), /Invalid lunar share of raw non-solar atmosphere/],
 ['an underscaled raw sky', sky => sky.forEach((value, i) => { sky[i] = value * 0.1; }), /Invalid lunar share of raw non-solar atmosphere/],
 ['a negative raw channel', sky => { sky[0] = -1; }, /invalid worker raw sky values/],
 ['a nonfinite raw channel', sky => { sky[0] = NaN; }, /invalid worker raw sky values/],
]) {
 test(`brighter twilight refuses ${fault} before reporting refined contrast`, () => {
  const result = sampleWithDerivedDrift(`raster => {
   assert.ok(raster.physicalState.sun.altDeg > -12);
   assert.notEqual(raster.nativeLunarDisplayPrepared, true);
   const sky = raster.skyBackgroundLinear;
   assert.ok(sky.some(value => value > 0));
   (${edit})(sky);
   return raster;
  }`, '--utc', brighterTwilight);
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, error);
 });
}

test('a one-byte tier-128 asset drift refuses the refined sample without a JSON report', () => {
 const result = sampleWithInputDrift('/registered-starlight/V-nside128.json', text => text + ' ');
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /diffuse tier 128 byte size mismatch/);
});

test('the refined CLI refuses a worker result missing only the exposure', () => {
 const result = sampleWithDerivedDrift(raster => {
  assert.ok(raster.effectiveExposure > 0);
  delete raster.effectiveExposure;
  return raster;
 });
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: invalid worker effectiveExposure/);
});

test('the refined CLI refuses a dimension-mismatched worker sky field', () => {
 const result = sampleWithDerivedDrift(raster => {
  assert.equal(raster.skyBackgroundLinear.length, 325 * 530 * 3);
  raster.skyBackgroundLinear = raster.skyBackgroundLinear.subarray(3);
  return raster;
 });
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: invalid worker skyBackgroundLinear/);
});

test('the refined CLI refuses a worker result missing only the atmosphere', () => {
 const result = sampleWithDerivedDrift(raster => {
  assert.equal(raster.atmosphere.__cp6Atmosphere, true);
  delete raster.atmosphere;
  return raster;
 });
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: invalid worker atmosphere/);
});

test('the refined CLI refuses a deep-night worker result missing only the prepared marker', () => {
 const result = sampleWithDerivedDrift(raster => {
  assert.ok(raster.physicalState.sun.altDeg < -20);
  assert.equal(raster.nativeLunarDisplayPrepared, true);
  delete raster.nativeLunarDisplayPrepared;
  return raster;
 }, '--utc', '2026-11-30T01:30:00Z');
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: missing worker lunar display/);
});

test('the refined CLI refuses a prepared deep-night result missing its original raw sky field', () => {
 const result = sampleWithDerivedDrift(raster => {
  assert.equal(raster.nativeLunarDisplayPrepared, true);
  assert.equal(raster.physicalSkyBackgroundLinear.length, 325 * 530 * 3);
  delete raster.physicalSkyBackgroundLinear;
  return raster;
 }, '--utc', '2026-11-30T01:30:00Z');
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: invalid worker physicalSkyBackgroundLinear/);
});

