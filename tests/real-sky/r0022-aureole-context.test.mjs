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

test('completed reports own independent snapshots of the scene and method', async () => {
 const ordinaryRecord = Object.freeze(Object.assign(Object.create(null), { rawJSON: '19' }));
 const context = { source: { label: 'fixture' }, flags: [true, null, 3, ordinaryRecord] };
 const scene = { ...publicScene(), context };
 const pending = sampleScene(scene);
 scene.utc = '2026-11-30T14:40:00Z';
 context.source.label = 'changed while pending';
 const first = await pending;
 assert.equal(first.status, 'measured');
 context.flags.push(false);
 context.source.label = 'changed after return';
 assert.equal(first.observer.utc, publicScene().utc);
 const label = { source: { label: 'fixture' }, flags: [true, null, 3, { rawJSON: '19' }] };
 assert.deepEqual(first.observer.context, label);
 assert.deepEqual(JSON.parse(JSON.stringify(first)).observer.context, label);
 assert.throws(() => { first.observer.context.source.label = 'new'; }, TypeError);
 assert.throws(() => { first.tiers.refined.outsideSlot.on[0] = 0; }, TypeError);
 assert.throws(() => { first.method.searchRadiusPx = 3; }, TypeError);
 assert.throws(() => { first.method.weather.sky = 'changed'; }, TypeError);
 const second = await sampleScene({ ...publicScene(), utc: '2026-11-30T14:40:00Z' });
 assert.deepEqual([second.method.searchRadiusPx, second.method.weather.sky], [12, 'clear']);
 assert.throws(() => { second.observer.utc = 'changed'; }, TypeError);
});

const cycle = {};
cycle.self = cycle;
for (const [name, value] of [
 ['shared bytes', new Uint8Array(new SharedArrayBuffer(1))],
 ['shared bytes with a plain prototype', Object.setPrototypeOf(new Uint8Array(new SharedArrayBuffer(1)), Object.prototype)],
 ['a Set with a plain prototype', Object.setPrototypeOf(new Set(['discarded']), Object.prototype)],
 ['a cycle', cycle], ['a Set', new Set(['discarded'])], ['a Map', new Map([['lost', 1]])],
 ['a BigInt', 1n], ['NaN', NaN], ['negative zero', -0], ['undefined', undefined], ['a sparse array', Array(1)],
 ['a branded raw JSON number', JSON.rawJSON('19')],
 ['an array containing a branded raw JSON boolean', [JSON.rawJSON('true')]],
 ['a hidden property', Object.defineProperty({}, 'lost', { value: 1 })],
 ['an accessor', { get label() { throw new Error('accessor ran'); } }],
 ['a proxy', new Proxy({}, { ownKeys() { throw new Error('proxy ran'); } })],
]) {
 test(`observer context refuses ${name} before reporting a measurement`, async () => {
  await assert.rejects(sampleScene({ ...publicScene(), context: { source: value } }),
   { name: 'TypeError', message: /context.*plain JSON data/ });
 });
}

test('sample admission refuses an accessor on the scene without reading it', async () => {
 const scene = { ...publicScene(), get context() { throw new Error('accessor ran'); } };
 await assert.rejects(sampleScene(scene), { name: 'TypeError', message: /scene.*plain JSON data/i });
});

test('equivalent UTC spellings produce identical whole receipts and invalid instants are refused', async () => {
 const site = publicScene();
 const whole = await sampleScene(site);
 assert.equal(whole.status, 'measured');
 assert.equal(whole.observer.utc, '2026-11-30T02:40:00Z');
 for (const suffix of ['z', '+00:00', '-00:00', '.0Z', '.00Z', '.000Z', '.000000+00:00']) {
  const utc = `2026-11-30T02:40:00${suffix}`;
  assert.deepEqual(await sampleScene({ ...site, utc }), whole, utc);
 }
 const fractional = await sampleScene({ ...site, utc: '2026-11-30T14:40:00.100Z' });
 assert.equal(fractional.observer.utc, '2026-11-30T14:40:00.100Z');
 for (const suffix of ['.1Z', '.10z', '.100000-00:00']) {
  const utc = `2026-11-30T14:40:00${suffix}`;
  assert.deepEqual(await sampleScene({ ...site, utc }), fractional, utc);
 }

 const { censusPeriod } = await import(diagnostic);
 const day = '2026-11-29';
 const noonSample = Date.parse(day + 'T10:00:00Z');
 const period = { first: day, last: day,
  nights: [{ openingNoonDate: day, start: noonSample, end: noonSample + 600_000 }] };
 assert.deepEqual(censusPeriod({ ...site, utc: '2026-11-30T02:40:00.0000-00:00' }, period), censusPeriod(site, period));
 for (const [utc, message] of [
  ['2026-11-30T02:40:00+01:00', /UTC.*zero offset/i],
  ['2026-02-30T02:40:00Z', /valid UTC instant/i],
  ['2026-13-01T02:40:00Z', /valid UTC instant/i],
  ['2026-11-30T24:00:00Z', /valid UTC instant/i],
  ['2026-11-30T02:40:60Z', /valid UTC instant/i],
  ['2026-11-30T02:40:00.1234Z', /representable.*millisecond/i],
  ['2026-11-30t02:40:00Z', /valid UTC instant/i],
  ['2026-11-30T02:40:00', /valid UTC instant/i],
  ['2026-11-30T02:40Z', /valid UTC instant/i],
  ['2026-11-30', /valid UTC instant/i],
  ['02:40:00Z', /valid UTC instant/i],
  ['2026-11-30T02:40:00Z\n', /valid UTC instant/i],
 ]) {
  await assert.rejects(sampleScene({ ...site, utc }), { name: 'RangeError', message }, utc);
  assert.throws(() => censusPeriod({ ...site, utc }, period), { name: 'RangeError', message }, utc);
 }
});

test('ordinary cross-realm JSON and the host camera yield the same whole receipts as local copies', async () => {
 const site = { ...publicScene(), utc: '2026-11-30T14:40:00Z' };
 const realm = createContext({
  window: {}, document: { hidden: false }, $: () => null,
  q: new URLSearchParams('skyAlt=32&skyRoll=7'), simulationReady: () => true,
  skySceneIdentity: () => 'aureole-camera-fixture', selectedWeather: () => null,
  simNow: () => Date.parse(site.utc), lat: site.lat, lon: site.lon, tz: site.zone,
  _runtimeGeneration: 1, TIMESCALE: 0, units: 'f', LPOLL: 0,
  isMotionReduced: () => false, today: {}, _pbrFailed: false,
 });
 const hook = readFileSync(new URL('../../real-sky/native-host-hooks.js', import.meta.url), 'utf8');
 runInContext(hook, realm);
 const camera = runInContext('window.SalahNativeSkyHost.capture().camera', realm);
 assert.deepEqual(structuredClone(camera), { azDeg: 180, altDeg: 32, fovYDeg: 90, rollDeg: 7 });

 const foreignRecord = runInContext(`JSON.parse('{"source":{"kind":"fixture"},"flags":[true,null]}')`, realm);
 const foreignArray = runInContext(`JSON.parse('["fixture",{"valid":true}]')`, realm);
 const foreignScene = runInContext(`JSON.parse(${JSON.stringify(JSON.stringify(site))})`, realm);
 assert.notEqual(Object.getPrototypeOf(foreignRecord), Object.prototype);
 assert.notEqual(Object.getPrototypeOf(foreignArray), Array.prototype);
 assert.notEqual(Object.getPrototypeOf(camera), Object.prototype);
 for (const [name, request] of [
  ['scene record', foreignScene], ['context record', { ...site, context: foreignRecord }],
  ['context array', { ...site, context: foreignArray }], ['captured camera', { ...site, context: camera }],
 ]) {
  const report = await sampleScene(request);
  assert.deepEqual(report, await sampleScene(structuredClone(request)), name);
  if (request.context) {
   assert.notEqual(report.observer.context, request.context, name);
   assert.ok(Object.isFrozen(report.observer.context), name);
  }
 }

 for (const expression of [
  'new Map([["lost", 1]])', 'new Date(0)', 'new (class Context { value = 1 })()',
  'new (class ContextArray extends Array {})(1, 2)',
  '({ get label() { throw new Error("getter ran"); } })',
  '(() => { const value = {}; value.self = value; return value; })()',
  'new Proxy({}, { ownKeys() { throw new Error("proxy ran"); } })',
  '({ [Symbol("metadata")]: 1 })', 'JSON.rawJSON("19")',
  'Object.create(Object.assign(Object.create(null), { constructor: Object }))',
  'Object.create(new Proxy(Object.prototype, { getOwnPropertyDescriptor() { throw new Error("proxy ran"); } }))',
  'Object.create(Object.defineProperty(Object.create(null), "constructor", { get() { throw new Error("getter ran"); } }))',
 ]) {
  const context = runInContext(expression, realm);
  await assert.rejects(sampleScene({ ...site, context }), { name: 'TypeError', message: /context.*plain JSON data/i }, expression);
 }
 const customSerialization = runInContext('Object.prototype.toJSON = () => "replacement"; ({ value: 1 })', createContext({}));
 await assert.rejects(sampleScene({ ...site, context: customSerialization }), /context.*plain JSON data/i);
});

test('an authored photo-width change cannot leave a stale modeled limb in a sample', () => {
 const result = sampleWithInputDrift('/src/native/index.html', text =>
  text.replace(/(<image class="mphoto"[^>]* width=")96"/, (_match, prefix) => prefix + '108"'));
 assert.equal(result.status, 1);
 assert.equal(result.stdout, '');
 assert.match(result.stderr, /Initial Moon mask radius 46\.08 disagrees with ordinary painter radius 51\.84/);
});

test('the registered setup names both direct geometry imports', () => {
 const manifest = JSON.parse(readFileSync(new URL('../regression-population.json', import.meta.url), 'utf8'));
 const command = manifest.commands.find(entry => entry.name === 'real-sky-r0022-aureole-diagnostic');
 assert.deepEqual(['real-sky/core/src/projection.mjs', 'real-sky/core/src/sky-state.mjs']
  .filter(path => !command.inputs.includes(path)), []);
});

