'use strict';

// These are byte/source and declaration checks. No browser, peer generator,
// peer caller, canonical admission, server or process adapter is executed.
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PREFIX = 'tools/qa/r0040/fixtures/r003f-health';
const PEER_PREFIX = 'tools/qa/r003f/firefox-health-bodies';
const EMPTY_SHA = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
const BODIES = [
  ['health-1.html', 426, '5437cda20148a1f877a19a8920d585dd067dc79699ed184ae02fbc142aaf4ae5', 'e38c822802bd814d8bbeafa41cef4f31e1dfd288'],
  ['config.js.body', 44, 'bcb0f939e637a2a1798c989f367b8bf7b19254f4ed4da273f7745da392503042', '8703cd14b7fb05d7d512cf9fe6b0dcaa0aee9df3'],
  ['native-sky.css.body', 59, 'c546ce2fd7b8ecea5f7754916b95fc0f294a980c019bf07ee5bb92d6b65cf67f', 'b6fa80deead72c822721a91c79706c1e0d91536a'],
  ['native-sky.js.body', 92, '31e5be8e72497bb0ccad8fdac50eff4148e6abc6d896c82ebd29f9dbc3b66b71', '173588ffd74d26fba4aa8581691cec1f0fe6c3c7'],
  ['native-data-404.empty', 0, EMPTY_SHA, 'e69de29bb2d1d6434b8b29ae775ad8c2e48c5391'],
  ['health-2.html', 339, '5806a7ffcffaa56e84329f0531aba5cfe372179c19d837fddadea8b5068ace32', 'e0524ca2f59e96a02f18cddbe45dcc6a98c31d9c'],
  ['native-data-200.js.body', 42, '5c9982733d7326fe6a5625053216350f166847440c3f6bc3953cfdc5600f2f69', '84ec58e0e1d11169a0019943a522aa3abbbda7ef'],
];
const ORIGINALS = [
  ['r003f-firefox-health-fixture.json', 7123, '2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395', 'c81a5167381a39a371899dff7d08a9101abf6d06'],
  ['firefox-health-bodies.inventory.json', 9149, '81bd99d01abaf9397092a8b403becbd9e89d2f119fbf195793ecdbe629cd8f4f', 'deca83b2e63114642b038b22ac8bdb4628150976'],
];
const ROUTE_KEYS = ['id', 'url', 'method', 'resourceType', 'attempts', 'disposition', 'sourcePath', 'bodySha256', 'responseMime', 'responseStatus'];
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const gitBlob = bytes => crypto.createHash('sha1').update(`blob ${bytes.length}\0`).update(bytes).digest('hex');
const read = name => fs.readFileSync(path.join(ROOT, PREFIX, name));
const json = name => JSON.parse(read(name));

function exactKeys(value, keys) {
  assert.ok(value !== null && typeof value === 'object' && !Array.isArray(value));
  assert.deepEqual(Object.keys(value).sort(), [...keys].sort());
}

test('R0040 receives the exact R003F health sources and canonical route inputs', async t => {
  const required = [
    ...BODIES.map(([name]) => `bodies/${name}`),
    ...ORIGINALS.map(([name]) => name),
    'source-relocation-manifest.json',
    'route-declarations.json',
  ];
  const missing = required.filter(name => !fs.existsSync(path.join(ROOT, PREFIX, name)));
  assert.deepEqual(missing, [], 'canonical receiving inputs are absent: a source-custody gap, not a product failure');

  const fixture = json('r003f-firefox-health-fixture.json');
  const inventory = json('firefox-health-bodies.inventory.json');
  const manifest = json('source-relocation-manifest.json');
  const declarations = json('route-declarations.json');

  // Detects altered, truncated, newline-added or substituted peer bytes, even
  // when a local manifest is edited to agree with the substituted file.
  await t.test('all nine received files retain the frozen public bytes and Git blob identities', () => {
    for (const [name, bytes, hash, blob] of [...BODIES.map(([name, ...pins]) => [`bodies/${name}`, ...pins]), ...ORIGINALS]) {
      const data = read(name);
      assert.ok(fs.lstatSync(path.join(ROOT, PREFIX, name)).isFile(), name);
      assert.equal(data.length, bytes, name);
      assert.equal(sha256(data), hash, name);
      assert.equal(gitBlob(data), blob, name);
    }
    assert.equal(BODIES.reduce((sum, [, bytes]) => sum + bytes, 0), 1002);
  });

  // Detects lost original ownership, invented recipient commit identity,
  // relocation aliases and accidentally serving either provenance JSON file.
  await t.test('relocation preserves original provenance separately from seven canonical source files', () => {
    exactKeys(manifest, ['schema', 'authority', 'repository', 'sourceSubjects', 'receivedFiles', 'sourceFiles', 'routeDeclarations']);
    assert.equal(manifest.schema, 'R0040/health-source-relocation/1');
    assert.equal(manifest.authority, 'SOURCE_AND_ROUTE_INPUTS_ONLY');
    assert.equal(manifest.repository, 'theislampill/salah_widget');
    assert.deepEqual(manifest.sourceSubjects, {
      materialization: { commit: 'b28e699d2fd27e6fc331404d6bb9f752342fbea5', tree: 'bc1ef2f68a161edf184bcbf068058e78e29c052e' },
      inlineFixture: { commit: '7232ab40f4866ffcffbd5b010b30bfd2b745e671', tree: 'd9fd2bbd7debeaa558601e8f851da98315578c25' },
    });
    const expected = [
      ...BODIES.map(([name, bytes, hash, blob]) => ({ kind: 'body', sourceSubject: 'materialization', sourcePath: `${PEER_PREFIX}/${name}`, sourceGitBlob: blob, path: `${PREFIX}/bodies/${name}`, bytes, sha256: hash })),
      { kind: 'inlineFixture', sourceSubject: 'inlineFixture', sourcePath: 'tools/qa/r003f/r003f-firefox-health-fixture.json', sourceGitBlob: ORIGINALS[0][3], path: `${PREFIX}/${ORIGINALS[0][0]}`, bytes: 7123, sha256: ORIGINALS[0][2] },
      { kind: 'inventory', sourceSubject: 'materialization', sourcePath: 'tools/qa/r003f/firefox-health-bodies.inventory.json', sourceGitBlob: ORIGINALS[1][3], path: `${PREFIX}/${ORIGINALS[1][0]}`, bytes: 9149, sha256: ORIGINALS[1][2] },
    ];
    assert.deepEqual(manifest.receivedFiles, expected);
    assert.deepEqual(manifest.sourceFiles, BODIES.map(([name, bytes, hash]) => ({ path: `${PREFIX}/bodies/${name}`, bytes, sha256: hash })));
    assert.equal(new Set(manifest.receivedFiles.map(file => file.path)).size, 9);
    exactKeys(manifest.routeDeclarations, ['path', 'bytes', 'sha256']);
    const bytes = read('route-declarations.json');
    assert.deepEqual(manifest.routeDeclarations, { path: `${PREFIX}/route-declarations.json`, bytes: bytes.length, sha256: sha256(bytes) });
    assert.equal(read('source-relocation-manifest.json').toString('utf8'), JSON.stringify(manifest, null, 2) + '\n');
  });

  // Detects body-source/request association mistakes that can survive a list
  // of individually correct body hashes, including a wrong page association.
  await t.test('the original inventory and inline fixture join each serving body and abort exactly', () => {
    assert.deepEqual(inventory.totals, { uniqueBodyFiles: 7, uniqueBodyBytes: 1002, localRequests: 10, externalAborts: 1 });
    assert.deepEqual(fixture.expectedTotal, { loopback: 10, external: 1 });
    const rows = [...inventory.localRequests, ...inventory.externalAborts];
    assert.equal(rows.length, 11);
    for (const [pageIndex, page] of fixture.pages.entries()) {
      for (const [requestIndex, request] of page.requests.entries()) {
        const matched = rows.filter(row => row.pageIndex === pageIndex && row.requestIndex === requestIndex);
        assert.equal(matched.length, 1);
        const [row] = matched;
        assert.equal(row.pageId, page.id);
        for (const key of ['url', 'method', 'resourceType', 'status', 'mime', 'bytes', 'sha256', 'routeDisposition', 'terminal']) assert.deepEqual(row[key], request[key], `${page.id}/${requestIndex}/${key}`);
        if (row.routeDisposition === 'fulfill-local') {
          const relocation = manifest.receivedFiles.filter(file => file.sourcePath === row.bodySourcePath);
          assert.equal(relocation.length, 1);
          assert.equal(relocation[0].kind, 'body');
          const bytes = fs.readFileSync(path.join(ROOT, relocation[0].path));
          assert.deepEqual(bytes, Buffer.from(request.body, 'utf8'));
          assert.equal(bytes.length, row.bytes);
          assert.equal(sha256(bytes), row.sha256);
        } else {
          assert.equal(row.routeDisposition, 'abort-declared');
          assert.equal(row.bodySourcePath, null);
          assert.equal(request.body, null);
        }
      }
    }
  });

  // Detects accidentally promoting fixture declarations to a complete caller
  // expectation, adding observation fields, changing document order or IDs,
  // duplicating routes, or dropping the external negative request.
  await t.test('route JSON has the exact closed canonical input shapes and ordered populations', () => {
    exactKeys(declarations, ['schema', 'purpose', 'documents']);
    assert.equal(declarations.schema, 'R0040/health-route-declarations/1');
    assert.equal(declarations.purpose, 'health');
    assert.equal(read('route-declarations.json').toString('utf8'), JSON.stringify(declarations, null, 2) + '\n');
    assert.deepEqual(declarations.documents.map(document => document.id), ['new-health-1', 'new-health-2']);
    const expectedIds = [
      ['new-health-1-request-0', 'new-health-1-request-1', 'new-health-1-request-2', 'new-health-1-request-3', 'new-health-1-request-4', 'new-health-1-request-5'],
      ['new-health-2-request-0', 'new-health-2-request-1', 'new-health-2-request-2', 'new-health-2-request-3', 'new-health-2-request-4'],
    ];
    const globalIds = [];
    for (const [index, document] of declarations.documents.entries()) {
      exactKeys(document, ['id', 'url', 'mainRouteId', 'routes']);
      assert.equal(document.url, fixture.pages[index].url);
      assert.equal(document.mainRouteId, expectedIds[index][0]);
      assert.deepEqual(document.routes.map(route => route.id), expectedIds[index]);
      assert.equal(document.routes.filter(route => route.resourceType === 'document').length, 1);
      const main = document.routes.find(route => route.id === document.mainRouteId);
      assert.equal(main.url, document.url);
      assert.equal(main.resourceType, 'document');
      assert.equal(main.responseStatus, 200);
      assert.equal(main.disposition, 'serve');
      const tuples = [];
      for (const route of document.routes) {
        exactKeys(route, ROUTE_KEYS);
        assert.equal(route.attempts, 1);
        globalIds.push(route.id);
        tuples.push(JSON.stringify([route.url, route.method, route.resourceType]));
      }
      assert.equal(new Set(tuples).size, document.routes.length);
    }
    assert.equal(new Set(globalIds).size, 11);
  });

  // Detects translation drift in a full URL, method, resource type, status,
  // MIME, body hash or relocated source pin for any of the eleven instances.
  await t.test('every route retains the original request binding with only the declared translation', () => {
    for (const [pageIndex, document] of declarations.documents.entries()) {
      const page = fixture.pages[pageIndex];
      assert.equal(document.routes.length, page.requests.length);
      for (const [requestIndex, route] of document.routes.entries()) {
        const request = page.requests[requestIndex];
        assert.equal(route.url, request.url);
        assert.equal(route.method, request.method);
        assert.equal(route.resourceType, request.resourceType);
        assert.equal(route.responseStatus, request.status);
        assert.equal(route.responseMime, request.mime);
        assert.equal(route.bodySha256, request.sha256);
        if (request.routeDisposition === 'fulfill-local') {
          assert.equal(route.disposition, 'serve');
          const row = inventory.localRequests.find(row => row.pageIndex === pageIndex && row.requestIndex === requestIndex);
          const source = manifest.receivedFiles.find(file => file.sourcePath === row.bodySourcePath);
          assert.equal(route.sourcePath, source.path);
          assert.deepEqual(manifest.sourceFiles.find(file => file.path === route.sourcePath), { path: source.path, bytes: request.bytes, sha256: request.sha256 });
        } else {
          assert.equal(request.routeDisposition, 'abort-declared');
          assert.equal(route.disposition, 'abort');
          assert.equal(route.sourcePath, null);
        }
      }
    }
  });

  // Detects URL-only deduplication, substituting a successful body for the
  // negative health response, changing its MIME, or adding even one byte.
  await t.test('page1 empty404 and page2 same-URL42-byte200 remain separate document routes', () => {
    const first = declarations.documents[0].routes[4];
    const second = declarations.documents[1].routes[4];
    assert.equal(first.url, 'http://127.0.0.1:43991/real-sky/native-data.js');
    assert.equal(second.url, first.url);
    assert.notEqual(first.id, second.id);
    assert.notEqual(first.sourcePath, second.sourcePath);
    assert.equal(first.responseStatus, 404);
    assert.equal(first.responseMime, 'text/javascript');
    assert.equal(first.resourceType, 'script');
    assert.equal(first.sourcePath, `${PREFIX}/bodies/native-data-404.empty`);
    assert.equal(first.bodySha256, EMPTY_SHA);
    assert.equal(read('bodies/native-data-404.empty').length, 0);
    assert.equal(second.responseStatus, 200);
    assert.equal(second.responseMime, 'text/javascript');
    assert.equal(second.sourcePath, `${PREFIX}/bodies/native-data-200.js.body`);
    assert.equal(second.bodySha256, '5c9982733d7326fe6a5625053216350f166847440c3f6bc3953cfdc5600f2f69');
    assert.equal(read('bodies/native-data-200.js.body').length, 42);
    assert.deepEqual(declarations.documents.flatMap(document => document.routes).filter(route => route.responseStatus === 404), [first]);
  });

  // Detects fabricated response information on an abort, an invented source
  // file for it, or collapsing the deliberate external request out of scope.
  await t.test('the sole external abort has explicit null response and source fields', () => {
    const aborts = declarations.documents.flatMap(document => document.routes).filter(route => route.disposition === 'abort');
    assert.deepEqual(aborts, [{
      id: 'new-health-1-request-5',
      url: 'https://r003f-health.invalid/declared-negative',
      method: 'GET',
      resourceType: 'fetch',
      attempts: 1,
      disposition: 'abort',
      sourcePath: null,
      bodySha256: null,
      responseMime: null,
      responseStatus: null,
    }]);
    assert.equal(inventory.externalAborts[0].terminal, 'requestfailed');
    assert.equal(inventory.localRequests[4].terminal, 'requestfinished');
  });
});
