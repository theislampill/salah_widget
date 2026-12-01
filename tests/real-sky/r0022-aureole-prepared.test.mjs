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

test('the refined CLI refuses a prepared deep-night result missing its lunar field', () => {
 const result = sampleWithDerivedDrift(raster => {
  assert.equal(raster.nativeLunarDisplayPrepared, true);
  assert.equal(raster.lunarBackgroundLinear.length, 325 * 530 * 3);
  delete raster.lunarBackgroundLinear;
  return raster;
 }, '--utc', '2026-11-30T01:30:00Z');
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Refined sky unavailable: invalid worker lunarBackgroundLinear/);
});

for (const [fault, edit, error] of [
 ['aliased raw and display arrays', raster => {
  raster.physicalSkyBackgroundLinear = raster.skyBackgroundLinear;
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/],
 ['display bytes copied into the raw array', raster => {
  raster.physicalSkyBackgroundLinear = raster.skyBackgroundLinear.slice();
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/],
 ['all shoulder fields removed', raster => {
  delete raster.physicalSkyBackgroundLinear;
  delete raster.lunarDisplayPresentation;
  delete raster.lunarNightDisplayLinear;
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/],
 ['an above-knee unmodified sky with no shoulder fields', raster => {
  raster.skyBackgroundLinear = raster.physicalSkyBackgroundLinear;
  delete raster.physicalSkyBackgroundLinear;
  delete raster.lunarDisplayPresentation;
  delete raster.lunarNightDisplayLinear;
 }, /Refined sky unavailable: worker lunar shoulder requires a separate original sky/],
 ['an above-knee display with a separate copy of the unmodified sky', raster => {
  raster.skyBackgroundLinear = raster.physicalSkyBackgroundLinear.slice();
 }, /Refined sky unavailable: worker lunar display disagrees with original sky/],
 ['a negative lunar channel', (raster, channel) => {
  raster.lunarBackgroundLinear[channel] *= -1;
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/],
 ['a nonfinite lunar channel', (raster, channel) => {
  raster.lunarBackgroundLinear[channel] = NaN;
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/],
 ['a lunar channel larger than its raw sky channel', (raster, channel) => {
  raster.lunarBackgroundLinear[channel] = 2 * raster.physicalSkyBackgroundLinear[channel];
 }, /RangeError: Invalid lunar share of raw non-solar atmosphere/],
]) {
 test(`the refined CLI refuses ${fault} in a prepared deep-night result`, () => {
  const result = sampleWithDerivedDrift(`raster => {
   assert.equal(raster.nativeLunarDisplayPrepared, true);
   assert.ok(raster.lunarDisplayPresentation.pixels > 0);
   assert.notEqual(raster.physicalSkyBackgroundLinear, raster.skyBackgroundLinear);
   const channel = raster.lunarBackgroundLinear.findIndex((value, i) =>
    value > raster.lunarNightDisplayLinear[i]);
   assert.ok(channel >= 0);
   (${edit})(raster, channel);
   return raster;
  }`, '--utc', '2026-11-30T01:30:00Z');
  assert.equal(result.status, 1, result.stderr);
  assert.equal(result.stdout, '');
  assert.match(result.stderr, error);
 });
}

test('a real deep-night worker below the lunar knee can measure without a separate raw sky', () => {
 const result = sampleWithDerivedDrift(async (_raster, job, derive) => {
  const raster = await derive({ ...job, options: { ...job.options, nominalExposure: 0.001 } });
  assert.equal(raster.nativeLunarDisplayPrepared, true);
  assert.ok(raster.lunarBackgroundLinear.some(value => value > 0));
  assert.equal(raster.physicalSkyBackgroundLinear, undefined);
  assert.equal(raster.lunarNightDisplayLinear, undefined);
  assert.equal(raster.lunarDisplayPresentation, undefined);
  return raster;
 }, '--utc', '2026-11-30T01:30:00Z');
 assert.equal(result.status, 0, result.stderr);
 const report = JSON.parse(result.stdout);
 assert.equal(report.status, 'measured');
 assert.deepEqual([report.tiers.refined.workerPrepared, report.tiers.refined.outsideSlot.codes], [true, 3]);
});

for (const overlap of [false, true]) {
 test(`a prepared worker with ${overlap ? 'overlapping' : 'disjoint'} views of one buffer ${overlap ? 'is refused' : 'can measure'}`, () => {
  const result = sampleWithDerivedDrift(`raster => {
   assert.ok(raster.lunarDisplayPresentation.pixels > 0);
   const original = raster.physicalSkyBackgroundLinear;
   const display = raster.skyBackgroundLinear;
   assert.equal(original.length, display.length);
   const offset = original.byteLength - ${overlap ? 'Float64Array.BYTES_PER_ELEMENT' : '0'};
   const shared = new ArrayBuffer(offset + display.byteLength);
   raster.physicalSkyBackgroundLinear = new Float64Array(shared, 0, original.length);
   raster.skyBackgroundLinear = new Float64Array(shared, offset, display.length);
   raster.skyBackgroundLinear.set(display);
   raster.physicalSkyBackgroundLinear.set(original);
   return raster;
  }`, '--utc', '2026-11-30T01:30:00Z');
  if (overlap) {
   assert.equal(result.status, 1, result.stderr);
   assert.equal(result.stdout, '');
   assert.match(result.stderr, /Refined sky unavailable: worker lunar shoulder requires a separate original sky/);
  } else {
   assert.equal(result.status, 0, result.stderr);
   const report = JSON.parse(result.stdout);
   assert.equal(report.status, 'measured');
   assert.deepEqual([report.tiers.refined.workerPrepared, report.tiers.refined.outsideSlot.codes], [true, 29]);
  }
 });
}

