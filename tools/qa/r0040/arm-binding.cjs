'use strict';

const assert = require('node:assert/strict');
const crypto = require('node:crypto');

const digest = /^[0-9a-f]{64}$/;
const localAsset = /^\/(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]+$/;
const canonical = value => {
  if (Array.isArray(value)) return '['+value.map(canonical).join(',')+']';
  if (value !== null && typeof value === 'object') {
    return '{'+Object.keys(value).sort().map(key=>JSON.stringify(key)+':'+canonical(value[key])).join(',')+'}';
  }
  assert(value === null || ['string','boolean'].includes(typeof value) || Number.isFinite(value),'JSON arm configuration');
  return JSON.stringify(value);
};
const hash = value => crypto.createHash('sha256').update(canonical(value)).digest('hex');

function checkExpected(arms, presentationIds) {
  assert(arms && Object.getPrototypeOf(arms) === Object.prototype,'preregistered renderer identities');
  assert.deepEqual(Object.keys(arms).sort(), [...presentationIds].sort(),'arm identities must cover the declared arms');
  const identities = [];
  for (const spec of Object.values(arms)) {
    assert(digest.test(spec?.productSha256),'exact renderer product SHA-256');
    assert(spec.assets && Object.getPrototypeOf(spec.assets) === Object.prototype,'asset identity map');
    for (const [path,sha256] of Object.entries(spec.assets)) {
      assert(localAsset.test(path) && !path.split('/').some(s=>s==='.'||s==='..') &&
        digest.test(sha256),'exact local arm asset SHA-256');
    }
    assert(['css-drops','canvas-rain'].includes(spec.runtime.renderer),'effective renderer family');
    assert(typeof spec.runtime.adapter === 'string' && spec.runtime.adapter.length,'observable renderer adapter');
    assert(spec.runtime.configuration && Object.getPrototypeOf(spec.runtime.configuration) === Object.prototype,'frozen runtime options');
    assert(spec.runtime.hasSourceFreeOutput === false,'G-3 requires source-free precipitation output to be off');
    identities.push(hash(spec));
  }
  assert.equal(new Set(identities).size,identities.length,'two labels identify the same renderer and runtime configuration');
}

function checkObserved(arm, evidence, {condition,block}) {
  const {productSha256,assets,runtime} = arm;
  assert.equal(evidence.productSha256,productSha256,'served product differs from expected arm');
  assert.equal(hash(evidence.assets),hash(assets),'served arm assets differ from expected arm');
  assert.equal(hash(evidence.runtime),hash(runtime),'effective renderer or configuration differs from expected arm');
  assert(evidence.samples.length >= 2,'need distinct runtime observations bracketing this exposure');
  evidence.samples.forEach((sample,i) => {
    assert(Number.isInteger(sample.marker) && (i===0 || sample.marker > evidence.samples[i-1].marker) &&
      Number.isInteger(sample.visualElements) && sample.visualElements >= 0 && sample.installationHealthy === true,
      'need renderer activity observed at an associated marker');
    assert.equal(sample.permission, condition !== 'dry','arm uses the admitted precipitation permission');
  });
  if (condition === 'dry' || (block === 'moonless' && !runtime.hasSourceFreeOutput)) {
    assert(evidence.samples.every(sample=>sample.visualElements===0),'forbidden dry or source-free renderer output');
  } else if (condition === 'moderate' && block === 'day-windy') {
    assert(evidence.samples.some(sample=>sample.visualElements>0),'declared renderer inactive in positive lit control');
  }
  return hash(arm);
}

module.exports = {checkExpected,checkObserved};
