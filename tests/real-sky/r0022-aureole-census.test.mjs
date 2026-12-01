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

test('the census schedule includes the final local noon-to-noon interval of each period', async () => {
 const { censusSchedule } = await import('../../tools/qa/r0022_lunar_aureole.mjs');
 assert.equal(typeof censusSchedule, 'function', 'the census schedule must be testable without sky rendering');
 const schedule = censusSchedule(publicScene().zone);
 const iso = ms => new Date(ms).toISOString();
 assert.deepEqual(schedule.map(({ nights }) => {
  const first = nights[0], last = nights.at(-1);
  return [nights.length, first.openingNoonDate, iso(first.start), last.openingNoonDate, iso(last.start), iso(last.end)];
 }), [
  [60, '2026-10-01', '2026-10-01T09:00:00.000Z', '2026-11-29', '2026-11-29T09:00:00.000Z', '2026-11-30T09:00:00.000Z'],
  [30, '2026-12-01', '2026-12-01T09:00:00.000Z', '2026-12-30', '2026-12-30T09:00:00.000Z', '2026-12-31T09:00:00.000Z'],
 ]);
 for (const { nights } of schedule) {
  for (const [index, night] of nights.entries()) {
   assert.equal(night.end - night.start, 86_400_000);
   if (index > 0) assert.equal(night.start, nights[index - 1].end);
  }
 }
});

test('the census period consumer emits the opening date and counts each interval', async () => {
 const { censusPeriod, censusSchedule } = await import(diagnostic);
 const site = publicScene();
 const { nights } = censusSchedule(site.zone)[0];
 const intervals = nights.slice(0, 2).map(night => ({ ...night, end: night.start + 600_000 }));
 const period = censusPeriod(site, { first: '2026-10-01', last: '2026-10-02', nights: intervals });
 assert.deepEqual(period.nights.map(night => [night.openingNoonDate, night.counts.clockSamples]),
  [['2026-10-01', 1], ['2026-10-02', 1]]);
 assert.equal(period.totals.clockSamples, 2);
});

test('the census period counts an outside-limb sample exactly at 20 codes', async () => {
 const { censusPeriod } = await import(diagnostic);
 const day = '2026-10-17';
 const start = Date.parse(day + 'T16:10:00Z');
 const period = censusPeriod(publicScene(), { first: day, last: day,
  nights: [{ openingNoonDate: day, start, end: start + 600_000 }] });
 assert.deepEqual(period.nights[0].measured.map(row => row.outsideSlotCodes), [20]);
 assert.equal(period.totals.outside20, 1);
 assert.deepEqual(period.thresholds.find(row => row.codes === 20).all, { samples: 1, nights: 1 });
});

test('the census period includes the published threshold and counts an outside-limb sample exactly at 80 codes', async () => {
 const { censusPeriod } = await import(diagnostic);
 const day = '2026-11-01';
 const start = Date.parse('2026-11-02T02:20:00Z');
 const period = censusPeriod(publicScene(), { first: day, last: day,
  nights: [{ openingNoonDate: day, start, end: start + 600_000 }] });
 assert.deepEqual(period.nights[0].measured.map(row => row.outsideSlotCodes), [80]);
 assert.deepEqual(period.thresholds.map(row => row.codes), [20, 40, 80]);
 assert.deepEqual(period.thresholds.find(row => row.codes === 80).all, { samples: 1, nights: 1 });
});

test('the census period counts two qualifying samples in one opening-noon interval as one night', async () => {
 const { censusPeriod } = await import(diagnostic);
 const day = '2026-11-29';
 const start = Date.parse('2026-11-30T02:30:00Z');
 const period = censusPeriod(publicScene(), { first: day, last: day,
  nights: [{ openingNoonDate: day, start, end: start + 1_200_000 }] });
 assert.deepEqual(period.nights[0].measured.map(row => row.outsideSlotCodes), [40, 85]);
 assert.equal(period.totals.outside20, 2);
 assert.deepEqual(period.thresholds.find(row => row.codes === 20).all, { samples: 2, nights: 1 });
});

const openingDate = '2026-11-29';
const start = Date.parse('2026-11-30T02:30:00Z');
const step = 600_000;
const interval = { openingNoonDate: openingDate, start, end: start + 2 * step };
for (const [name, nights, first, last, message] of [
 ['split rows for the same night', [{ ...interval, end: start + step }, { ...interval, start: start + step }],
  openingDate, openingDate, /Duplicate opening-noon date/],
 ['a November sample labeled February 1971', [{ ...interval, openingNoonDate: '1971-02-04' }],
  '1971-02-04', '1971-02-04', /outside local noon-to-noon/],
 ['reversed bounds', [{ ...interval, end: start - step }], openingDate, openingDate, /increasing integer bounds/],
 ['nonfinite bounds', [{ ...interval, start: Infinity }], openingDate, openingDate, /plain JSON data/],
 ['a date outside the period', [interval], '2026-11-30', '2026-11-30', /outside declared period/],
 ['a normalized but invalid civil date', [{ ...interval, openingNoonDate: '2026-11-31' }],
  openingDate, '2026-12-01', /valid civil date/],
]) {
 test(`census admission rejects ${name}`, async () => {
  const { censusPeriod } = await import(diagnostic);
  assert.throws(() => censusPeriod(publicScene(), { first, last, nights }), message);
 });
}

test('census validates every interval before reading any sample or extraneous row data', async () => {
 const { censusPeriod } = await import(diagnostic);
 const first = openingDate, last = openingDate;
 const nights = [interval, { ...interval, get start() { throw new Error('accessor ran'); } }];
 assert.throws(() => censusPeriod(publicScene(), { first, last, nights }), /plain JSON data/);
 assert.throws(() => censusPeriod(publicScene(), { first, last, nights: [interval], totals: { clockSamples: 9 } }),
  /Unknown census period field: totals/);
 const receipt = censusPeriod(publicScene(), { first, last, nights: [{ ...interval }] });
 assert.throws(() => { receipt.nights[0].measured[0].outsideSlotCodes = 999; }, TypeError);
 assert.throws(() => { receipt.thresholds[0].all.nights++; }, TypeError);
 assert.deepEqual(receipt.thresholds[0].all, { samples: 2, nights: 1 });
});

test('census bounds follow the local noon across the fall DST change', async () => {
 const { censusPeriod } = await import(diagnostic);
 const site = { lat: 40, lon: -75, zone: 'America/New_York' };
 const day = '2026-10-31';
 const end = Date.parse('2026-11-01T17:00:00Z');
 const night = { openingNoonDate: day, start: end - step, end };
 const period = nights => ({ first: day, last: day, nights });
 assert.equal(censusPeriod(site, period([night])).totals.clockSamples, 1);
 assert.throws(() => censusPeriod(site, period([{ ...night, end: end + 1 }])), /outside local noon-to-noon/);
});

for (const [time, codes, hits] of [['02:40', 85, 0], ['03:00', 198, 1]]) {
 test(`the single ${time}Z census cell has ${hits} H1-zero hits at 20 codes`, async () => {
  const { censusPeriod } = await import(diagnostic);
  const start = Date.parse(`2026-11-30T${time}:00Z`);
  const result = censusPeriod(publicScene(), { first: openingDate, last: openingDate,
   nights: [{ openingNoonDate: openingDate, start, end: start + step }] });
  assert.equal(result.nights[0].measured[0].outsideSlotCodes, codes);
  assert.deepEqual(result.thresholds.find(row => row.codes === 20).h1Zero, { samples: hits, nights: hits });
 });
}

test('the illustrative November 30 morning keeps the filed local times, UTCs and outside-limb codes through sunrise', async () => {
 const { morningAlignment } = await import(diagnostic);
 const day = '2026-11-30';
 const { mornings, sunriseOffsetsMinutes } = morningAlignment(day, day);
 assert.deepEqual(mornings.map(row => row.day), [day]);
 assert.deepEqual(mornings[0].fixed.map(row => [row.local, row.utc, row.outsideSlotCodes]), [
  ['2026-11-30T06:00:00', '2026-11-30T11:00:00.000Z', 133],
  ['2026-11-30T06:08:00', '2026-11-30T11:08:00.000Z', 88],
  ['2026-11-30T06:10:00', '2026-11-30T11:10:00.000Z', 62],
 ]);
 const offsets = [60, 55, 50, 45, 40, 35, 30, 25, 20, 15, 10, 5, 0];
 const { beforeSunrise, sunrise } = mornings[0];
 assert.deepEqual(sunriseOffsetsMinutes, offsets);
 assert.deepEqual(beforeSunrise.map(row => row.minutes), offsets);
 assert.deepEqual(beforeSunrise.map(row => (Date.parse(sunrise.utc) - Date.parse(row.utc)) / 60_000), offsets);
 assert.equal(beforeSunrise.at(-1).utc, sunrise.utc);
});

test('the partial census documents the replay inputs absent from a standalone summary', async () => {
 const { censusPeriod } = await import(diagnostic);
 const site = publicScene();
 const day = '2026-11-29';
 const summary = (observer, start, end) => censusPeriod(observer, { first: day, last: day,
  nights: [{ openingNoonDate: day, start: Date.parse(day + start), end: Date.parse(day + end) }] });
 const receipt = summary(site, 'T10:00:00Z', 'T10:01:00Z');
 assert.equal(receipt.totals.clockSamples, 1);
 assert.equal(receipt.nights[0].measured.length, 0);
 assert.deepEqual(summary(site, 'T10:45:00Z', 'T10:55:00Z'), receipt);
 assert.deepEqual(summary({ ...site, lat: 24, lon: 38 }, 'T10:00:00Z', 'T10:01:00Z'), receipt);
 const finding = readFileSync(new URL('../../docs/real-sky/LUNAR_AUREOLE_FINDING.md', import.meta.url), 'utf8');
 const census = finding.split('The census reports ')[1]?.split('| Public-site')[0].replace(/\s+/g, ' ');
 assert.match(census, /retain the site coordinates, time zone and exact interval bounds alongside a standalone summary/i);
});

test('the provisional registry entry distinguishes the open G1 decision from diagnostic binding', () => {
 const registry = readFileSync(new URL('../../IMPLICIT_STATES.md', import.meta.url), 'utf8');
 const entry = registry.split('### ISM-MOON-022')[1]?.split('\n### ')[0];
 assert.match(entry, /Status D \/ I \/ V \*\*not counted\*\* · Disposition \*\*PROPOSED\*\*/);
 assert.match(entry, /G1[^\n]+retain or revisit[^\n]+H1\/A02[^\n]+calendar slot[^\n]+physical direction/);
 assert.match(entry, /ELIMINATED in this diagnostic[^\n]+deriving both tiers from the requested job alone/);
});
