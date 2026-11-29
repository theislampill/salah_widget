'use strict';

const assert = require('node:assert/strict');

// Pure R003F observation; the exact original recipe and its fixed-SHA validator remain unchanged.
function readHiddenMaskPath() {
  const card = document.querySelector('.c');
  const group = document.querySelector('.sky .moon');
  const child = document.querySelector('.sky .moon-mask-disc');
  const detail = document.querySelector('.moon-detail-canvas');
  const sky = window.SalahRealSky?.state;
  const observed = window.SalahMoonRuntime?.observe?.();
  const composition = sky?.last?.composition;
  const visibility = element => element ? getComputedStyle(element).visibility : null;
  return { childMaskOn: child?.classList.contains('mask-on') ?? null,
    childOpacity: child ? getComputedStyle(child).opacity : null,
    childVisibility: visibility(child), parentMaskVisibility: visibility(child?.parentElement),
    groupOpacity: group ? getComputedStyle(group).opacity : null, groupVisibility: visibility(group),
    runtimeCurrent: observed?.current ?? null,
    runtimeWouldPresent: observed?.wouldPresent ?? null,
    detailAvailable: observed?.detailAvailable ?? null,
    // Report currently accepted detail without adopting a queued surface. The
    // production detailEnabled getter can call presentation(), unlike observe().
    // Missing or malformed observation fields remain unknown, not disabled.
    detailEnabled: typeof observed?.current === 'boolean' && typeof observed?.detailAvailable === 'boolean'
      ? observed.current && observed.detailAvailable : null,
    detailVisibility: visibility(detail),
    skyComposed: card?.classList.contains('real-sky-composed') ?? false,
    skyStatus: sky?.status ?? null, skyDraws: sky?.presentationDraws ?? null,
    skyUtcMs: sky?.presentationUtcMs ?? null, skyIdentity: sky?.displayed?.identity ?? null,
    joinMoonSurface: composition?.moonSurface ?? null, joinMoonAlpha: composition?.moonAlpha ?? null };
}

// A schema precondition only. The expected recipe comes from the receiving
// operator's independently bound registry, never from the receipt being checked.
// It does not admit image identity, native timing, physical lunar light or G-F0.
function validateLunarBracket(receipt, expected) {
  const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
  assert(record(expected) && typeof expected.recipeSha256 === 'string' &&
    /^[0-9a-f]{64}$/.test(expected.recipeSha256), 'independently bound recipe SHA-256 is required');
  assert.equal(typeof expected.expectedDetailEnabled, 'boolean', 'expected detail state must be an explicit Boolean');
  assert(record(receipt), 'receipt must be a JSON object');
  assert.equal(receipt.recipeSha256, expected.recipeSha256, 'receipt recipe differs from the independently bound recipe');
  assert(receipt.error === undefined || receipt.error === null, 'receipt records a capture error');
  const wrappers = ['hiddenMaskReceipt','visibilityHideReceipt'].filter(key => Object.hasOwn(receipt,key));
  assert.equal(wrappers.length, 1, 'Exactly one hidden-mask or visibility-hide receipt wrapper is required');
  const bracketField = wrappers[0], bracket = receipt[bracketField];
  assert(record(bracket), 'PNG bracket must be an object');
  for (const stage of ['beforePng','afterPng']) {
    const observation = bracket[stage];
    assert(record(observation), stage + ' observation is required');
    for (const field of ['runtimeCurrent','runtimeWouldPresent','detailAvailable','detailEnabled'])
      assert.equal(typeof observation[field], 'boolean', stage + '.' + field + ' requires an observed Boolean');
    assert.equal(observation.detailEnabled, observation.runtimeCurrent && observation.detailAvailable,
      stage + '.detailEnabled differs from the observed conjunction');
    assert.equal(observation.detailEnabled, expected.expectedDetailEnabled,
      stage + '.detailEnabled differs from the expected detail state');
  }
  return {schemaValidated:true,nativeQualified:false,
    scope:'Runtime Boolean schema and requested detail state at beforePng/afterPng only',
    recipeSha256:expected.recipeSha256,bracketField,expectedDetailEnabled:expected.expectedDetailEnabled,
    notEvaluated:['image identity','geometry','source/scene equivalence','sky composition/join',
      'timing','network/teardown','exterior guard','P1 controls','native admission']};
}

module.exports = {readHiddenMaskPath,validateLunarBracket};
