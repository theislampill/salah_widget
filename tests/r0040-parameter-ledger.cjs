'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const root = path.join(__dirname, '..');
const apiPath = path.join(root, 'tools/qa/r0040/parameter-integrity.cjs');
const source = execFileSync('git', ['show', '7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3:src/native/index.html'], {cwd: root});
function api() { assert(fs.existsSync(apiPath), 'R40-C1 integrity consumer is required'); return require(apiPath); }

test('C1 computes pre-cap gain, post-cap contrast and extinction separately', () => {
  const {gainReport} = api();
  const r = gainReport({physicalAlpha: 0.0097, gain: 100, alphaCap: 0.92, widthFactor: 1,
    strokeRescale: 1, sunKernel: 0, moonKernel: 0, sigmaPerM: 0.001, pathM: 100});
  assert.equal(r.preCapGain, 100);
  assert(Math.abs(r.preCapAlpha - 0.97) < 1e-12);
  assert.equal(r.displayAlpha, 0.92);
  assert(Math.abs(r.postCapEffectiveGain - 94.84536082474227) < 1e-10);
  assert(Math.abs(r.extinctionAlpha - 0.09516258196404043) < 1e-12);
  assert.equal(r.literalPostCapEqualsDeclaredGain, false);
  assert.equal(r.ownerDecisionNeeded, 'C1 gain semantics');
});

test('C1 rejects a restored width floor, per-stroke rescale and invented light', () => {
  const {gainReport} = api();
  const base = {physicalAlpha: 0.004, gain: 100, alphaCap: 0.92, widthFactor: 1,
    strokeRescale: 1, sunKernel: 0, moonKernel: 0, sigmaPerM: 0.001, pathM: 100};
  for (const mutation of [{widthFactor: 1.74}, {strokeRescale: 7.55}, {sunKernel: 0.55}, {moonKernel: 0.35}]) {
    assert.throws(() => gainReport({...base, ...mutation}), /unsupported enhancement/);
  }
  assert.equal(gainReport(base).preCapGain, 100);
});

test('C1 refuses invalid numbers and undeclared inputs instead of dropping them', () => {
  const {gainReport} = api();
  const base = {physicalAlpha: 0.004, gain: 100, alphaCap: 0.92, widthFactor: 1,
    strokeRescale: 1, sunKernel: 0, moonKernel: 0, sigmaPerM: 0, pathM: 100};
  for (const mutation of [{gain: NaN}, {pathM: -1}, {alphaCap: 1.1}, {physicalAlpha: -1}, {gain: 0}, {unknownBoost: 2}]) {
    assert.throws(() => gainReport({...base, ...mutation}), /invalid|undeclared/);
  }
  assert.equal(gainReport({...base, physicalAlpha: 0}).postCapEffectiveGain, null);
});

test('C1 binds all forty filed rows to the exact historical source and rejects incomplete or stale ledgers', () => {
  const {validateLedger} = api();
  const ledger = JSON.parse(fs.readFileSync(path.join(root, 'tools/qa/r0040/parameter-ledger.json')));
  const accepted = validateLedger(ledger, source);
  assert.equal(accepted.rows, 40);
  assert.equal(accepted.status, 'PASS_LEDGER_COVERAGE_ONLY');
  assert.equal(accepted.prototypeQualified, false);
  assert.throws(() => validateLedger(ledger, fs.readFileSync(path.join(root, 'src/native/index.html'))), /source hash/);
  const cli = JSON.parse(execFileSync(process.execPath, [apiPath], {cwd: root, encoding: 'utf8'}));
  assert.deepEqual(cli, accepted);
  assert.throws(() => validateLedger({...ledger, entries: ledger.entries.slice(1)}, source), /forty/);
  const duplicate = structuredClone(ledger); duplicate.entries[1].id = duplicate.entries[0].id;
  assert.throws(() => validateLedger(duplicate, source), /duplicate/);
  assert.throws(() => validateLedger(ledger, Buffer.concat([source, Buffer.from('\n')])), /source hash/);
  const quiet = structuredClone(ledger); quiet.entries[16].currentDisposition = 'adopted';
  assert.throws(() => validateLedger(quiet, source), /disposition/);
});

test('C1 rejects changed filed names, values, units, derivations, classifications and owner gates', () => {
  const {validateLedger} = api();
  const ledger = JSON.parse(fs.readFileSync(path.join(root, 'tools/qa/r0040/parameter-ledger.json')));
  for (const key of ['parameter','filedValue','unit','filedDerivation','filedClass','owner']) {
    const altered=structuredClone(ledger); altered.entries[0][key]+=' changed';
    assert.throws(()=>validateLedger(altered,source), /filed table/);
  }
  assert.throws(()=>validateLedger({...ledger,filedTableSha256:'0'.repeat(64)},source), /filed table/);
});
