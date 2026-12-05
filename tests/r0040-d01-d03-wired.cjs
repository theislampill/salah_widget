'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { validatePolicy } = require('../tools/qa/r0040/retained-readout-proposed.cjs');

const root = path.join(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'src', 'native', 'index.html'), 'utf8');
const builtIndex = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const builtOffline = fs.readFileSync(path.join(root, 'offline.html'), 'utf8');

const IIFE_RE = /rainPresentation:\(\(\)=>\{([\s\S]*?)\}\)\(\),/;
const srcMatch = src.match(IIFE_RE);
assert.ok(srcMatch, 'rainPresentation pure IIFE must exist in src/native/index.html');
const iifeBody = srcMatch[1];

const PROPOSED_POLICY = {
  id: 'r0040-retained-diagnostic-regime-v1',
  status: 'PROPOSED',
  expiryPolicy: 'immediate',
  rules: [
    { codes: [51, 53, 55, 56, 57], minRateMmH: 0, maxRateMmH: null, regime: 'drizzle' },
    { codes: [61, 63, 65, 66, 67], minRateMmH: 0, maxRateMmH: 2.5, regime: 'light' },
    { codes: [61, 63, 65, 66, 67], minRateMmH: 2.5, maxRateMmH: 7.6, regime: 'moderate' },
    { codes: [61, 63, 65, 66, 67], minRateMmH: 7.6, maxRateMmH: null, regime: 'heavy' },
    { codes: [80, 81, 82, 95, 96, 99], minRateMmH: 0, maxRateMmH: null, regime: 'showers' },
  ],
};

function evalReadout({
  decision,
  fx = 'rain',
  rainLight = 'day',
  rainProfile = 'ready',
  reduced = false,
  dropDisplays = Array(32).fill(''),
}) {
  const dataset = { fx, rainLight, ...(rainProfile ? { rainProfile } : {}) };
  const drops = dropDisplays.map(display => ({ style: { display } }));
  const $ = () => ({ dataset });
  const document = { querySelectorAll: sel => (sel === '.wfx .drop' ? drops : []) };
  const isMotionReduced = () => reduced;
  const wxClass = c => c == null ? 'clear' : (c >= 95 ? 'thunder' : (c >= 61 && c <= 67) || (c >= 80 && c <= 82) ? 'rain' : (c >= 51 && c <= 57) ? 'drizzle' : 'clear');
  const fn = new Function('decision', '$', 'document', 'isMotionReduced', 'wxClass', iifeBody);
  const before = JSON.stringify({ dataset, drops });
  const res = fn(decision, $, document, isMotionReduced, wxClass);
  assert.equal(JSON.stringify({ dataset, drops }), before, 'R0036 purity: readout must never mutate DOM dataset or drop styles');
  return res;
}

test('D01/D03 pure readout expression is byte-identical across src/native/index.html, index.html, and offline.html', () => {
  const idxMatch = builtIndex.match(IIFE_RE);
  const offMatch = builtOffline.match(IIFE_RE);
  assert.ok(idxMatch, 'built index.html must contain rainPresentation IIFE');
  assert.ok(offMatch, 'built offline.html must contain rainPresentation IIFE');
  assert.equal(idxMatch[0], srcMatch[0], 'built index.html IIFE must match src/native/index.html byte-for-byte');
  assert.equal(offMatch[0], srcMatch[0], 'built offline.html IIFE must match src/native/index.html byte-for-byte');
});

test('D01/D03 finite classification policy passes retained-readout-proposed overlap validation and matches exact boundary inclusivity', () => {
  const policySha256 = validatePolicy(PROPOSED_POLICY);
  assert.equal(policySha256, '5cfdb4c2f39399f574d343f68d2df05082dbe40fab0986642f0cb0369de53d21');
  const sample = evalReadout({
    decision: { visualPermissions: { rain: true }, lane: 'live', appearanceCode: 63, rainRateMmH: 5.0, rainAmountState: 'positive' },
  });
  assert.equal(sample.regimePolicy, 'r0040-retained-diagnostic-regime-v1');
  assert.equal(sample.regimePolicyStatus, 'OWNER_APPROVED');
  assert.equal(sample.regimePolicySha256, policySha256);

  const mk = (code, rate, lane = 'live') => evalReadout({
    decision: { visualPermissions: { rain: true }, lane, appearanceCode: code, rainRateMmH: rate, rainAmountState: 'positive' },
  });

  // Exact drizzle codes
  for (const c of [51, 53, 55, 56, 57]) assert.equal(mk(c, 0.4).regime, 'drizzle', `code ${c}`);
  // Exact stratiform rain codes + exact boundary inclusivity at 2.5 and 7.6 mm/h
  for (const c of [61, 63, 65, 66, 67]) {
    assert.equal(mk(c, 0.01).regime, 'light', `code ${c} @ 0.01`);
    assert.equal(mk(c, 2.4999).regime, 'light', `code ${c} @ 2.4999`);
    assert.equal(mk(c, 2.5).regime, 'moderate', `code ${c} @ 2.5 inclusive`);
    assert.equal(mk(c, 7.5999).regime, 'moderate', `code ${c} @ 7.5999`);
    assert.equal(mk(c, 7.6).regime, 'heavy', `code ${c} @ 7.6 inclusive`);
    assert.equal(mk(c, 25.0).regime, 'heavy', `code ${c} @ 25.0`);
  }
  // Exact showers + convective thunder codes
  for (const c of [80, 81, 82, 95, 96, 99]) assert.equal(mk(c, 4.0).regime, 'showers', `code ${c}`);
  // Non-rain / unsupported codes fail closed to 'none'
  for (const c of [0, 1, 2, 3, 45, 48, 52, 62, 71, 73, 85, 97, 999]) assert.equal(mk(c, 5.0).regime, 'none', `unsupported code ${c}`);

  // Actual product lane provenance (including real 'simulation-fixture' lane!)
  assert.equal(mk(63, 5.0, 'live').authority, 'model-permitted');
  assert.equal(mk(63, 5.0, 'simulation-fixture').authority, 'fixture-supported');
  assert.equal(mk(63, 5.0, 'preview').authority, 'fixture-supported');
});

test('D01/D03 enforces consumed eligible-column emission (reviewer 0-column counterexample) and never collapses unavailable/zero/withheld', () => {
  // Reviewer exact counterexample: permitted rain + rainProfile==='ready' + ALL 32 .wfx .drop hidden -> emission MUST be 'stopped'!
  const zeroEligibleCols = evalReadout({
    decision: { visualPermissions: { rain: true }, lane: 'live', appearanceCode: 63, rainRateMmH: 5.0, rainAmountState: 'positive' },
    rainProfile: 'ready',
    dropDisplays: Array(32).fill('none'),
  });
  assert.equal(zeroEligibleCols.authority, 'model-permitted');
  assert.equal(zeroEligibleCols.regime, 'moderate');
  assert.equal(zeroEligibleCols.sceneGates.cloudAllowsRain, true);
  assert.equal(zeroEligibleCols.sceneGates.eligibleColumnCount, 0);
  assert.equal(zeroEligibleCols.sceneGates.hasEligibleColumn, false);
  assert.equal(zeroEligibleCols.emission, 'stopped');

  // Non-rain consumed fx also stops emission even if rainProfile stale
  const nonRainFx = evalReadout({
    decision: { visualPermissions: { rain: true }, lane: 'live', appearanceCode: 63, rainRateMmH: 5.0, rainAmountState: 'positive' },
    fx: 'overcast',
  });
  assert.equal(nonRainFx.sceneGates.consumedRainFx, false);
  assert.equal(nonRainFx.emission, 'stopped');

  // Unavailable and zero remain strictly distinct and withheld
  const unavail = evalReadout({ decision: { visualPermissions: { rain: false }, lane: 'live', appearanceCode: 63, rainRateMmH: null, rainAmountState: 'unavailable' } });
  assert.equal(unavail.authority, 'withheld');
  assert.equal(unavail.amountState, 'unavailable');
  assert.equal(unavail.regime, 'none');
  assert.equal(unavail.emission, 'stopped');

  const zero = evalReadout({ decision: { visualPermissions: { rain: false }, lane: 'live', appearanceCode: 63, rainRateMmH: 0, rainAmountState: 'zero' } });
  assert.equal(zero.authority, 'withheld');
  assert.equal(zero.amountState, 'zero');
  assert.equal(zero.regime, 'none');
  assert.equal(zero.emission, 'stopped');

  // Light, motion, cloud gates independently stop emission while keeping authority + regime explicit
  const dark = evalReadout({ decision: { visualPermissions: { rain: true }, lane: 'simulation-fixture', appearanceCode: 63, rainRateMmH: 5.0, rainAmountState: 'positive' }, rainLight: 'none' });
  assert.equal(dark.authority, 'fixture-supported');
  assert.equal(dark.regime, 'moderate');
  assert.equal(dark.emission, 'stopped');

  const reduced = evalReadout({ decision: { visualPermissions: { rain: true }, lane: 'live', appearanceCode: 63, rainRateMmH: 5.0, rainAmountState: 'positive' }, reduced: true });
  assert.equal(reduced.reducedMotion, true);
  assert.equal(reduced.reducedMotionState, 'reduced');
  assert.equal(reduced.emission, 'stopped');

  const emitting = evalReadout({ decision: { visualPermissions: { rain: true }, lane: 'simulation-fixture', appearanceCode: 63, rainRateMmH: 5.0, rainAmountState: 'positive' } });
  assert.equal(emitting.authority, 'fixture-supported');
  assert.equal(emitting.emission, 'emitting');
  assert.equal(emitting.sceneGates.eligibleColumnCount, 32);
  assert.equal(emitting.expiryPolicy, 'immediate');
});
