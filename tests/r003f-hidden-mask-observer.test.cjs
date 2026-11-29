'use strict';

// Offline boundary tests: execute the actual capture helper without starting a browser.
// Reintroducing the adopting runtime getter or equating queued availability with
// a current accepted surface must fail these tests.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');

const sourcePath = process.env.R003F_CAPTURE_SOURCE || path.join(__dirname, '../tools/qa/r003f_capture.cjs');
const source = fs.readFileSync(sourcePath, 'utf8');
const start = source.indexOf('function readHiddenMaskPath() {');
assert(start >= 0, 'capture source has no hidden-mask observation helper');
const end = source.indexOf('\n}\n', start) + 2;
assert(end > start, 'hidden-mask observation helper is incomplete');
const helperSource = source.slice(start, end);

function fixture(observation, runtimeAbsent = false, observeAbsent = false) {
  let observeCalls = 0;
  let unsafeReads = 0;
  const surface = { width: 300, height: 300 };
  const runtime = {
    observe() {
      observeCalls++;
      if (observation instanceof Error) throw observation;
      return observation === undefined ? undefined : Object.freeze({
        accepted: observation.current,
        waitingPreview: !observation.current && observation.wouldPresent,
        surface: observation.current ? surface : null,
        state: Object.freeze({ current: observation.current, visibleSource: 'initial-v5' }),
        ...observation,
      });
    },
  };
  for (const key of ['detailEnabled', 'state', 'surface']) {
    Object.defineProperty(runtime, key, { get() {
      unsafeReads++;
      throw new Error('adopting runtime access: ' + key);
    } });
  }
  if (observeAbsent) delete runtime.observe;
  const parent = { css: { opacity: '0', visibility: 'visible' } };
  const selectors = {
    '.c': { classList: { contains: name => name === 'real-sky-composed' } },
    '.sky .moon': { css: { opacity: '0', visibility: 'visible' } },
    '.sky .moon-mask-disc': {
      classList: { contains: name => name === 'mask-on' },
      css: { opacity: '1', visibility: 'visible' }, parentElement: parent,
    },
    '.moon-detail-canvas': { css: { opacity: '0', visibility: 'hidden' } },
  };
  const context = vm.createContext({
    window: {
      SalahMoonRuntime: runtimeAbsent ? undefined : runtime,
      SalahRealSky: { state: {
        status: 'ready', presentationDraws: 2, presentationUtcMs: 1794735720000,
        displayed: { identity: 'fixed-sky-identity' },
        last: { composition: { moonSurface: 'native-300px-backing-canvas', moonAlpha: 0 } },
      } },
    },
    document: { querySelector: selector => selectors[selector] },
    getComputedStyle: element => element.css,
  });
  const observe = vm.runInContext('(' + helperSource + ')', context, { timeout: 1000 });
  return { observe, counts: () => ({ observeCalls, unsafeReads }) };
}

test('current available detail is observed once without touching adopting getters', () => {
  const sample = fixture({ current: true, wouldPresent: true, detailAvailable: true });
  const got = sample.observe();
  assert.equal(got.detailEnabled, true);
  assert.equal(got.runtimeCurrent, true);
  assert.equal(got.runtimeWouldPresent, true);
  assert.equal(got.detailAvailable, true);
  assert.equal(got.childOpacity, '1');
  assert.equal(got.groupOpacity, '0');
  assert.equal(got.detailVisibility, 'hidden');
  assert.equal(got.skyDraws, 2);
  assert.equal(got.joinMoonAlpha, 0);
  assert.deepEqual(sample.counts(), { observeCalls: 1, unsafeReads: 0 });
});

test('a queued presentable surface is recorded without being claimed current', () => {
  const sample = fixture({ current: false, wouldPresent: true, detailAvailable: true });
  const got = sample.observe();
  assert.equal(got.detailEnabled, false);
  assert.equal(got.runtimeCurrent, false);
  assert.equal(got.runtimeWouldPresent, true);
  assert.equal(got.detailAvailable, true);
  assert.deepEqual(sample.counts(), { observeCalls: 1, unsafeReads: 0 });
});

test('unavailable detail stays unavailable despite a current surface', () => {
  for (const current of [true, false]) {
    const sample = fixture({ current, wouldPresent: current, detailAvailable: false });
    const got = sample.observe();
    assert.equal(got.detailEnabled, false);
    assert.equal(got.detailAvailable, false);
    assert.deepEqual(sample.counts(), { observeCalls: 1, unsafeReads: 0 });
  }
});

test('missing runtime observation stays explicitly unknown', () => {
  for (const sample of [fixture(undefined, true), fixture(undefined), fixture(undefined, false, true)]) {
    const got = sample.observe();
    assert.equal(got.detailEnabled, null);
    assert.equal(got.runtimeCurrent, null);
    assert.equal(got.runtimeWouldPresent, null);
    assert.equal(got.detailAvailable, null);
    assert.equal(sample.counts().unsafeReads, 0);
  }
});

test('partial observations never convert unknown availability or currentness to false', () => {
  for (const observation of [{}, { current: false }, { current: true },
      { wouldPresent: true, detailAvailable: true }, { current: null, detailAvailable: false }]) {
    const sample = fixture(observation);
    const got = sample.observe();
    assert.equal(got.detailEnabled, null);
    assert.deepEqual(sample.counts(), { observeCalls: 1, unsafeReads: 0 });
  }
});

test('nonboolean flags remain unqualified rather than being coerced to a known state', () => {
  for (const observation of [
      { current: 1, detailAvailable: true }, { current: 'true', detailAvailable: true },
      { current: true, detailAvailable: 0 }, { current: true, detailAvailable: 'false' },
      { current: false, detailAvailable: null }, { current: false, detailAvailable: undefined }]) {
    const sample = fixture(observation);
    assert.equal(sample.observe().detailEnabled, null);
    assert.deepEqual(sample.counts(), { observeCalls: 1, unsafeReads: 0 });
  }
});

test('observation failure propagates and cannot become an admitted false flag', () => {
  const sample = fixture(new Error('observation unavailable'));
  assert.throws(() => sample.observe(), /observation unavailable/);
  assert.deepEqual(sample.counts(), { observeCalls: 1, unsafeReads: 0 });
});
