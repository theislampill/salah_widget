'use strict';

// Independent offline boundary probes for the health-404 source delta.
// Uses only the earlier generic synthetic fixture, not health404Fixture().
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {createRequire} = require('node:module');
const repo = path.resolve(process.argv[2] || '/workspace/scratch/03904059ffe0/salah_widget');
const testPath = path.join(repo, 'tests/r0040-caller-contract.test.cjs');
const contractPath = path.join(repo, 'tools/qa/r0040/caller-contract.cjs');
const source = fs.readFileSync(testPath, 'utf8');
const boundary = source.indexOf('function gate(');
if (boundary < 0) throw new Error('Earlier generic fixture boundary is unavailable');
const fixture = new Function('require', source.slice(0, boundary) + '\nreturn fixture;')(createRequire(testPath));
const contract = require(contractPath);
const copy = value => structuredClone(value);
const EMPTY = crypto.createHash('sha256').update(Buffer.alloc(0)).digest('hex');
const emptyPath = 'review/empty-response.bin';
const id = 'review-empty';
const served = input => input.expected.documents[0].routes.find(route => route.id === id);
const observed = input => input.first.document.requests.find(request => request.routeId === id);
function syncSources(input) {
  input.receipt.sourceAfter = copy(input.expected.source);
  for (const document of input.receipt.documents) document.source = copy(input.expected.source);
}
function health() {
  const input = fixture();
  input.expected.purpose = input.receipt.purpose = 'health';
  input.expected.source.files.push({path: emptyPath, bytes: 0, sha256: EMPTY});
  input.expected.documents.forEach((document, index) => {
    const route = {id, attempts: 1, url: 'http://127.0.0.1:8123/review/empty-response.bin',
      method: 'GET', resourceType: 'image', disposition: 'serve', sourcePath: emptyPath,
      bodySha256: EMPTY, responseMime: 'application/octet-stream', responseStatus: index ? 200 : 404};
    document.routes.push(route);
    const {id: routeId, attempts, ...fields} = route;
    input.receipt.documents[index].purpose = 'health';
    input.receipt.documents[index].document.requests.push({
      requestId: 'independent-empty-' + index, routeId, ...copy(fields),
    });
  });
  syncSources(input);
  return input;
}
function declaration(input, changes) {
  Object.assign(served(input), changes);
  Object.assign(observed(input), changes);
}
function freeze(value) {
  if (!value || typeof value !== 'object' || Object.isFrozen(value)) return;
  Object.freeze(value);
  for (const item of Object.values(value)) freeze(item);
}
let passed = 0;
function check(label, make, mutate = () => {}, wantInitial = false, wantTerminal = false) {
  const input = make(); mutate(input);
  const before = copy(input); freeze(input);
  const results = [contract.admitDocument(input.expected, input.first),
    contract.validateTerminal(input.expected, input.receipt, input.witnesses)];
  for (let index = 0; index < results.length; index++) {
    const result = results[index], wanted = index ? wantTerminal : wantInitial;
    assert.equal(result.admitted, wanted, label + ': admission stage ' + index);
    assert.equal(result.continueToNextDocument, index === 0 && wanted, label + ': continuation');
    assert.equal(result.prototypeOnly, true);
    for (const flag of ['runtimeAdmitted', 'nativeQualified', 'physicalDisplayQualified', 'humanAccepted'])
      assert.equal(result[flag], false, label + ': ' + flag);
    if (!wanted) assert(result.errors.length > 0, label + ': rejection diagnostics');
  }
  assert.deepEqual(input, before, label + ': input immutability');
  if (label === 'literal-health-404') assert.equal(observed(input).responseStatus, 404);
  passed++;
  process.stdout.write(JSON.stringify({label, initialAdmitted: results[0].admitted,
    terminalAdmitted: results[1].admitted}) + '\n');
}

check('existing-product-200', fixture, undefined, true, true);
check('literal-health-404', health, undefined, true, true);
check('trusted-product-cannot-use-404', health, input => {
  input.expected.purpose = input.receipt.purpose = 'product';
  input.receipt.documents.forEach(document => { document.purpose = 'product'; });
});
check('observed-health-cannot-relabel-trusted-product', health, input => { input.expected.purpose = 'product'; });
check('observed-product-mismatches-trusted-health', health, input => { input.first.purpose = 'product'; });
check('terminal-purpose-remains-exact', health, input => { input.receipt.purpose = 'product'; }, true, false);
check('unbound-empty-source-rejected', health, input => {
  input.expected.source.files = input.expected.source.files.filter(file => file.path !== emptyPath);
  syncSources(input);
});
check('nonempty-source-rejected', health, input => {
  input.expected.source.files.find(file => file.path === emptyPath).bytes = 1; syncSources(input);
});
check('self-consistent-false-empty-digest-rejected', health, input => {
  const digest = '0'.repeat(64);
  input.expected.source.files.find(file => file.path === emptyPath).sha256 = digest;
  for (const document of input.expected.documents) document.routes.find(route => route.id === id).bodySha256 = digest;
  for (const document of input.receipt.documents) document.document.requests.find(request => request.routeId === id).bodySha256 = digest;
  syncSources(input);
});
check('main-route-id-cannot-use-404', health, input => { input.expected.documents[0].mainRouteId = id; });
check('main-document-cannot-use-404', health, input => {
  const main = input.expected.documents[0].routes.find(route => route.id === 'main');
  const request = input.first.document.requests.find(route => route.routeId === 'main');
  for (const record of [main, request]) Object.assign(record, {sourcePath: emptyPath, bodySha256: EMPTY, responseStatus: 404});
});
check('non-main-document-cannot-use-404', health, input => { declaration(input, {resourceType: 'document'}); });
check('external-positive-css-cannot-use-404', health, input => {
  declaration(input, {resourceType: 'stylesheet', responseMime: 'text/css'});
  for (const sheet of [input.expected.documents[0].appliedCss[0], input.first.document.appliedCss[0]])
    Object.assign(sheet, {sourcePath: emptyPath, bodySha256: EMPTY, routeId: id, inlineStyleIndex: null});
});
check('inline-positive-css-cannot-use-404', health, input => {
  for (const sheet of [input.expected.documents[0].appliedCss[0], input.first.document.appliedCss[0]])
    Object.assign(sheet, {sourcePath: emptyPath, bodySha256: EMPTY, routeId: id, inlineStyleIndex: 0});
});
for (const status of [403, 500, '404', 404.1])
  check('status-' + JSON.stringify(status) + '-rejected', health, input => { declaration(input, {responseStatus: status}); });
for (const [field, value] of [
  ['responseStatus', 200], ['responseMime', 'text/plain'], ['bodySha256', '0'.repeat(64)],
  ['sourcePath', 'index.html'], ['url', 'http://127.0.0.1:8123/review/other.bin'], ['routeId', 'main'],
]) check('observed-' + field + '-drift-rejected', health, input => { observed(input)[field] = value; });
check('missing-404-attempt-rejected', health, input => {
  input.first.document.requests = input.first.document.requests.filter(request => request.routeId !== id);
});
check('extra-404-attempt-rejected', health, input => {
  input.first.document.requests.push({...copy(observed(input)), requestId: 'extra-review-attempt'});
});
check('unknown-aborted-attempt-rejected', health, input => {
  const aborted = input.first.document.requests.find(request => request.disposition === 'abort');
  input.first.document.requests.push({...copy(aborted), requestId: 'extra-review-abort', routeId: 'undeclared'});
});
check('404-cannot-be-normalized-to-abort', health, input => {
  Object.assign(observed(input), {disposition: 'abort', sourcePath: null, bodySha256: null,
    responseMime: null, responseStatus: null});
});
process.stdout.write(JSON.stringify({passed, nodeVersion: process.version, emptySha256: EMPTY}) + '\n');
