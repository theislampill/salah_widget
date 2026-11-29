'use strict';

// Independent reviewer probes. Reads the exact published generic fixture prefix,
// the exact published HEAD validator, and the frozen corrected validator.
// No new author dense-array helper, browser, server, process acquisition or write.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {isProxy} = require('node:util').types;
const repo = path.resolve(process.argv[2] || '/workspace/scratch/03904059ffe0/salah_widget');
const receiving = __dirname;
const baselinePath = path.join(receiving, 'caller-dense-review-head.cjs');
const fixturePath = path.join(receiving, 'caller-dense-review-fixture-head.cjs');
const currentPath = path.join(repo, 'tools/qa/r0040/caller-contract.cjs');
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
assert.equal(hash(baselinePath), 'b3673593921205566ae097f9bd91031e357b710a14f4865ec9b558e77f07f6dd');
assert.equal(hash(fixturePath), 'e1d1c1f03d96ebad4d71fa4546f925fbf803033c391fd4e8f8c55ee2b9a59bd6');
assert.equal(hash(currentPath), 'd8190b1e7bade2138cd815ec2948bedace64f90460e8c8be49eaecc5aa3f4637');
const fixtureSource = fs.readFileSync(fixturePath, 'utf8');
const boundary = fixtureSource.indexOf('function gate(');
assert(boundary > 0);
const fixture = new Function('require', fixtureSource.slice(0, boundary) + '\nreturn fixture;')(
  name => name === '../tools/qa/r0040/caller-contract.cjs' ? {} : require(name));
const baseline = require(baselinePath);
const current = require(currentPath);
const out = value => process.stdout.write(JSON.stringify(value) + '\n');
const counts = {};
let checks = 0;

function snapshot(value) {
  const records = new Map();
  function walk(object) {
    if (!object || typeof object !== 'object' || records.has(object) || isProxy(object)) return;
    const descriptors = Object.getOwnPropertyDescriptors(object);
    records.set(object, {prototype: Object.getPrototypeOf(object), descriptors});
    for (const descriptor of Object.values(descriptors)) if (Object.hasOwn(descriptor, 'value')) walk(descriptor.value);
  }
  walk(value);
  return () => {
    for (const [object, record] of records) {
      assert.equal(Object.getPrototypeOf(object), record.prototype, 'prototype mutation');
      const fresh = Object.getOwnPropertyDescriptors(object);
      assert.deepEqual(Reflect.ownKeys(fresh), Reflect.ownKeys(record.descriptors), 'key mutation');
      for (const key of Reflect.ownKeys(fresh)) {
        const left = fresh[key], right = record.descriptors[key];
        assert.deepEqual(Object.keys(left), Object.keys(right), 'descriptor kind mutation');
        for (const field of Object.keys(left)) assert.equal(left[field], right[field], 'descriptor/value mutation');
      }
    }
  };
}
function outcomes(contract, input) {
  return [contract.admitDocument(input.expected, input.first),
    contract.validateTerminal(input.expected, input.receipt, input.witnesses)];
}
function validateResult(result, wanted, initial, label) {
  assert.equal(result.admitted, wanted, label + ': admitted');
  assert.equal(result.continueToNextDocument, initial && wanted, label + ': continuation');
  assert.equal(result.prototypeOnly, true, label + ': prototype-only');
  for (const flag of ['runtimeAdmitted', 'nativeQualified', 'physicalDisplayQualified', 'humanAccepted'])
    assert.equal(result[flag], false, label + ': ' + flag);
  if (!wanted) assert(result.errors.length > 0, label + ': rejection diagnostic');
}
function check(category, label, mutate, want = [false, false], code = 'DENSE_ARRAY_REQUIRED', inspect = true) {
  const input = fixture();
  const cleanup = mutate ? mutate(input) : null;
  try {
    const verifyUnchanged = inspect ? snapshot(input) : () => {};
    const results = outcomes(current, input);
    results.forEach((result, index) => {
      validateResult(result, want[index], index === 0, label);
      if (!want[index] && code) {
        assert.equal(result.schemaValid, false, label + ': schema');
        assert(result.errors.some(error => error.code === code), label + ': ' + code);
      }
    });
    verifyUnchanged();
    counts[category] = (counts[category] || 0) + 1;
    checks++;
  } finally { if (typeof cleanup === 'function') cleanup(); }
}
function hole(array, index = 0, substitute = '4294967295') {
  delete array[index];
  Object.defineProperty(array, substitute, {value: null, writable: true, enumerable: true, configurable: true});
}

for (const removed of [[], [0], [1], [0, 1]]) {
  const input = fixture();
  for (const index of removed) hole(input.receipt.documents, index, String(4294967295 + index));
  const unchanged = snapshot(input);
  const before = baseline.validateTerminal(input.expected, input.receipt, input.witnesses);
  const after = current.validateTerminal(input.expected, input.receipt, input.witnesses);
  assert.equal(before.admitted, true, 'exact HEAD must reproduce recorded false admission');
  assert.equal(after.admitted, removed.length === 0);
  if (removed.length) {
    assert.equal(after.schemaValid, false);
    assert(after.errors.some(error => error.code === 'DENSE_ARRAY_REQUIRED'));
  }
  unchanged();
  const ownDocuments = Array.from({length: input.receipt.documents.length}, (_, index) => index)
    .filter(index => Object.hasOwn(input.receipt.documents, String(index))).length;
  out({phase: 'exact-head-reproduction', removed, length: input.receipt.documents.length,
    ownDocuments, ownKeys: Reflect.ownKeys(input.receipt.documents),
    headAdmitted: before.admitted, correctedAdmitted: after.admitted});
}

check('valid', 'healthy dense product', null, [true, true], null);
check('valid', 'singleton health and allowed empty populations', input => {
  input.expected.documents.length = input.receipt.documents.length = 1;
  input.expected.purpose = input.receipt.purpose = input.first.purpose = 'health';
  input.expected.authority = input.first.authority = null;
  input.expected.documents[0].appliedCss = [];
  input.first.document.appliedCss = [];
}, [true, true], null);

for (const key of ['01', '-0', '-1', '+0', '0.0', '0e0', '', 'metadata',
  '4294967295', '4294967296', '9007199254740991', '9007199254740992', '2'])
  check('noncanonical-and-range', 'replacement key ' + JSON.stringify(key), input => {
    hole(input.receipt.documents, 0, key);
  }, [true, false]);

for (const enumerable of [false, true]) {
  for (const empty of [false, true]) check('extra-keys', 'extra key ' + enumerable + '/' + empty, input => {
    const array = empty ? input.receipt.cleanup.remainingOwnedProcesses : input.receipt.documents;
    Object.defineProperty(array, '4294967295', {value: null, enumerable, configurable: true});
  }, [true, false]);
}

const expectedArrays = [
  ['documents', input => input.expected.documents],
  ['source files', input => input.expected.source.files],
  ['browser argv', input => input.expected.caller.argv],
  ['driver argv', input => input.expected.caller.driverArgv],
  ['routes', input => input.expected.documents[0].routes],
  ['CSS population', input => input.expected.documents[0].appliedCss],
  ['matched rules', input => input.expected.documents[0].appliedCss[0].matchedRules],
  ['computed properties', input => input.expected.documents[0].appliedCss[0].computed],
  ['placement', input => input.expected.documents[0].appliedCss[0].placement],
];
for (const [label, select] of expectedArrays)
  check('expected-boundaries', label, input => { hole(select(input)); });
const initialArrays = [
  ['source files', input => input.first.source.files],
  ['browser argv', input => input.first.caller.argv],
  ['requests', input => input.first.document.requests],
  ['CSS population', input => input.first.document.appliedCss],
  ['matched rules', input => input.first.document.appliedCss[0].matchedRules],
  ['computed properties', input => input.first.document.appliedCss[0].computed],
  ['placement', input => input.first.document.appliedCss[0].placement],
];
for (const [label, select] of initialArrays)
  check('initial-boundaries', label, input => { hole(select(input)); });
for (const [label, select] of [
  ['caller after argv', input => input.receipt.callerAfter.argv],
  ['source after files', input => input.receipt.sourceAfter.files],
  ['terminal census', input => {
    input.receipt.cleanup.remainingOwnedProcesses = [input.expected.supervision.browser];
    return input.receipt.cleanup.remainingOwnedProcesses;
  }],
]) check('terminal-boundaries', label, input => { hole(select(input)); }, [true, false]);

let inheritedReads = 0;
check('inherited-indices', 'custom prototype with inherited getter', input => {
  const proto = Object.create(Array.prototype);
  Object.defineProperty(proto, '0', {get() { inheritedReads++; throw new Error('must not read inherited index'); }});
  const array = input.receipt.documents; hole(array);
  Object.setPrototypeOf(array, proto);
}, [true, false], 'PLAIN_DATA_REQUIRED');
assert.equal(inheritedReads, 0);
check('inherited-indices', 'plain array prototype cannot supply missing own index', input => {
  const prior = Object.getOwnPropertyDescriptor(Array.prototype, '0');
  const inherited = input.receipt.documents[0];
  Object.defineProperty(Array.prototype, '0', {value: inherited, writable: true, enumerable: false, configurable: true});
  hole(input.receipt.documents);
  return () => {
    if (prior) Object.defineProperty(Array.prototype, '0', prior);
    else delete Array.prototype[0];
  };
}, [true, false]);

let getterReads = 0;
check('descriptor-and-prototype', 'own accessor index', input => {
  Object.defineProperty(input.first.document.requests, '0', {enumerable: true, configurable: true,
    get() { getterReads++; throw new Error('must not execute own index getter'); }});
}, [false, false], 'OWN_ENUMERABLE_DATA_REQUIRED');
assert.equal(getterReads, 0);
check('descriptor-and-prototype', 'own nonenumerable index', input => {
  Object.defineProperty(input.first.document.requests, '0', {enumerable: false});
}, [false, false], 'OWN_ENUMERABLE_DATA_REQUIRED');
check('descriptor-and-prototype', 'null array prototype', input => {
  Object.setPrototypeOf(input.first.document.requests, null);
}, [false, false], 'PLAIN_DATA_REQUIRED');
check('descriptor-and-prototype', 'symbol extra key', input => {
  input.first.document.requests[Symbol('review-extra')] = null;
}, [false, false], 'SYMBOL_FIELD');
let proxyReads = 0;
check('descriptor-and-prototype', 'proxy array', input => {
  input.first.document.requests = new Proxy(input.first.document.requests, {
    getPrototypeOf() { proxyReads++; throw new Error('must not execute proxy trap'); },
    ownKeys() { proxyReads++; throw new Error('must not execute proxy trap'); },
  });
}, [false, false], 'JSON_DATA_REQUIRED');
assert.equal(proxyReads, 0);

check('budgets', 'array member budget', input => {
  input.expected.caller.argv = Array(10001).fill('x');
}, [false, false], 'ARRAY_MEMBER_LIMIT', false);
check('budgets', 'aggregate node budget with dense arrays', input => {
  input.expected = {values: Array.from({length: 10000}, () => Array(10).fill(0))};
}, [false, false], 'DATA_LIMIT', false);
check('budgets', 'depth budget with dense arrays', input => {
  let value = null;
  for (let index = 0; index < 50; index++) value = [value];
  input.expected = value;
}, [false, false], 'DATA_LIMIT');

out({phase: 'independent-corrected-probes', checks, counts,
  inheritedGetterReads: inheritedReads, ownGetterReads: getterReads, proxyTrapReads: proxyReads,
  nodeVersion: process.version});
