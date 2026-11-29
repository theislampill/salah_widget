'use strict';

// Reviewer-only offline probes. Reads the reviewed fixture and pure validator;
// creates no browser, server, child process, file, lock, or runtime witness.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {createRequire} = require('node:module');
const repo = path.resolve(process.argv[2] || '/workspace/scratch/03904059ffe0/salah_widget');
const testPath = path.join(repo, 'tests/r0040-caller-contract.test.cjs');
const contractPath = path.join(repo, 'tools/qa/r0040/caller-contract.cjs');
const testSource = fs.readFileSync(testPath, 'utf8');
const boundary = testSource.indexOf('function gate(');
if (boundary < 0) throw new Error('Reviewed fixture boundary is unavailable');
const fixture = new Function('require', testSource.slice(0, boundary) + '\nreturn fixture;')(createRequire(testPath));
const {admitDocument, validateTerminal} = require(contractPath);
const out = value => process.stdout.write(JSON.stringify(value) + '\n');
const result = value => ({schemaValid: value.schemaValid, contractValid: value.contractValid,
  admitted: value.admitted, continueToNextDocument: value.continueToNextDocument, errors: value.errors});
for (const sourcePath of [contractPath, testPath]) out({sourcePath,
  sha256: crypto.createHash('sha256').update(fs.readFileSync(sourcePath)).digest('hex')});
out({nodeVersion: process.version});

for (const now of [0, 999, 1000, 1999, 2000, 901000, 901001]) {
  const input = fixture();
  input.first.authority.logicalNowMs = now;
  input.first.authority.eligible = now <= 901000;
  input.first.authority.precipitationPermitted = now <= 901000;
  const correctEligibility = now >= 1000 && now >= 2000 && now <= 901000;
  out({probe: 'claimed-authority-boundary', now, sourceAge: now - 1000, receiptAge: now - 2000,
    correctEligibility, expectedAdmission: input.first.authority.eligible === correctEligibility,
    initial: result(admitDocument(input.expected, input.first))});
}

const honest = fixture();
honest.first.authority.logicalNowMs = 1999;
honest.first.authority.eligible = false;
honest.first.authority.precipitationPermitted = false;
out({probe: 'truthful-future-negative', expectedAdmission: true,
  initial: result(admitDocument(honest.expected, honest.first)),
  terminal: result(validateTerminal(honest.expected, honest.receipt, honest.witnesses))});

const input = fixture();
const wide = {};
for (let index = 0; index < 101000; index++) wide['k' + index] = 0;
const wideResult = admitDocument(wide, input.first);
out({probe: 'node-budget', inputFields: 101000, errorCount: wideResult.errors.length,
  first: wideResult.errors[0], last: wideResult.errors.at(-1)});
const longKey = 'q'.repeat(1000001);
const keyed = {}; keyed[longKey] = 0;
const keyResult = admitDocument(keyed, input.first);
out({probe: 'field-name-budget', keyLength: longKey.length, errorCount: keyResult.errors.length,
  maxErrorPathLength: Math.max(0, ...keyResult.errors.map(error => error.path.length)),
  codes: keyResult.errors.map(error => error.code)});
