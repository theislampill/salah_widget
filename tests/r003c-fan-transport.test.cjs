'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const { once } = require('node:events');
const os = require('node:os');
const path = require('node:path');
const { Writable } = require('node:stream');
const test = require('node:test');
const { boundResponse, digest, entryDelivery } = require('./r003c-fan-transport.cjs');
const { createSite, listen, routeFor } = require('./r003c-fan-browser.cjs');

const document = Buffer.from('<!doctype html><title>loopback α</title>' + 'x'.repeat(4096));

async function entrySite(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'r003c-transport-test-'));
  const filename = path.join(directory, 'offline.html');
  const site = createSite(Buffer.alloc(0));
  t.after(async () => {
    try { await site.close(); }
    finally { await fs.rm(directory, { recursive: true, force: true }); }
  });
  await fs.writeFile(filename, document);
  site.use(directory);
  const origin = await listen(site.server);
  return { site, origin, filename, url: origin + '/offline.html' };
}

async function get(url, options) {
  const response = await new Promise((resolve, reject) => {
    http.get(url, options, resolve).once('error', reject);
  });
  const chunks = [];
  for await (const chunk of response) chunks.push(chunk);
  return { status: response.statusCode, headers: response.headers, body: Buffer.concat(chunks) };
}

function entryRoute(site, origin, sha256 = digest(document)) {
  const counts = { entry: 0, aborted: 0, served: [] };
  const delivery = site.bindEntry('offline.html', sha256, counts.served);
  const route = routeFor(origin, 'offline.html', Promise.resolve('empty'), counts,
    { entrySha256: sha256 }, delivery);
  return { counts, delivery, route };
}

test('a small CDP receive cap permits navigation data only over the guarded loopback route', async t => {
  const { site, origin, url } = await entrySite(t);
  const { counts, delivery, route } = entryRoute(site, origin);
  t.after(() => delivery.release());
  const cap = 512;
  assert.ok(Buffer.byteLength(JSON.stringify({body:document.toString('base64')})) > cap);
  const routed = await route(url);
  const frame = routed === true
    ? {method:'Fetch.continueRequest',params:{requestId:'entry'}}
    : {method:'Fetch.fulfillRequest',params:{requestId:'entry',body:routed.body.toString('base64')}};
  assert.ok(Buffer.byteLength(JSON.stringify(frame) + '\0') <= cap, 'entry exceeds synthetic CDP receive cap');
  const received = await get(url);
  await delivery.settle();
  assert.equal(received.status, 200);
  assert.equal(received.headers['content-length'], String(document.length));
  assert.deepEqual(received.body, document);
  assert.deepEqual(counts.served, [{
    url, sha256: digest(received.body), expectedSha256: digest(document), bytes: document.length, status: 200
  }]);
  site.assertHealthy();
});

test('the entry listener requires one authorized GET from the exact loopback origin', async t => {
  const { site, origin, url } = await entrySite(t);
  const { counts, delivery, route } = entryRoute(site, origin);
  t.after(() => delivery.release());
  const { host, port } = new URL(origin);
  assert.deepEqual(site.server.address(), { address:'127.0.0.1', family:'IPv4', port:Number(port) });
  assert.equal(await route('https://example.test/offline.html'), false);
  assert.equal(await route('http://127.0.0.1:' + (Number(port) === 65535 ? 65534 : Number(port) + 1) + '/offline.html'), false);
  assert.equal(await route('http://user@' + host + '/offline.html'), false);
  assert.equal(await route(origin + '/index.html'), false);
  assert.equal((await get(url)).status, 403, 'unrouted entry is refused');
  assert.equal(await route(url), true);
  assert.equal((await get(url, { headers:{ host:'example.test' } })).status, 403);
  assert.equal((await get(origin + '/fixture.ttf', { headers:{ host:'example.test' } })).status, 403);
  assert.equal((await get(url, { method:'HEAD' })).status, 403);
  assert.equal((await get(url + '?unexpected=1')).status, 403);
  assert.equal((await get(url, { path:url })).status, 403, 'absolute-form request target is refused');
  assert.equal(counts.served.length, 0);
  assert.equal((await get(url)).status, 200);
  await delivery.settle();
  assert.equal((await get(url)).status, 403, 'authorization is consumed exactly once');
  assert.equal(counts.served.length, 1);
  site.assertHealthy();
});

test('stale entry bytes fail before the HTTP response sends product bytes', async t => {
  const { site, origin, url, filename } = await entrySite(t);
  const { counts, delivery, route } = entryRoute(site, origin);
  t.after(() => delivery.release());
  await route(url);
  await fs.writeFile(filename, Buffer.from('stale entry'));
  const response = await get(url);
  assert.equal(response.status, 500);
  assert.equal(response.body.length, 0);
  await assert.rejects(delivery.settle(), /served-byte digest mismatch/);
  assert.equal(counts.served.length, 0);
  assert.throws(() => site.assertHealthy(), /served-byte digest mismatch/);
});

test('an interrupted entry stream has no successful receipt', async () => {
  const transport = entryDelivery(() => document);
  const receipts = [];
  const delivery = transport.bind('offline.html', digest(document), receipts);
  const url = new URL('http://127.0.0.1:8310/offline.html');
  const failure = new Error('injected response interruption');
  const response = new Writable({ write(_chunk, _encoding, callback) { callback(failure); } });
  response.writeHead = status => assert.equal(status, 200);
  response.setTimeout = () => {};
  assert.equal(delivery.allow(url), true);
  transport.serve({ method:'GET', url:url.pathname, headers:{ host:url.host } }, response, 'offline.html');
  await assert.rejects(delivery.settle(), failure);
  delivery.release();
  assert.deepEqual(receipts, []);
  assert.equal(response.destroyed, true);
});

test('one sample cannot overlap or reuse a released entry authorization', () => {
  const transport = entryDelivery(() => assert.fail('a refused request cannot read an entry'));
  const url = new URL('http://127.0.0.1:8310/offline.html');
  const prior = transport.bind('offline.html', digest(document), []);
  assert.throws(() => transport.bind('index.html', digest(document), []), /already bound/);
  prior.allow(url);
  prior.release();
  const next = transport.bind('offline.html', digest(document), []);
  assert.throws(() => prior.allow(url), /stale entry delivery/);
  assert.equal(transport.serve({ method:'GET', url:url.pathname, headers:{ host:url.host } }, {}, 'offline.html'), false);
  next.release();
});
async function serverFor(t, handler) {
  const server = http.createServer(handler);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  return 'http://127.0.0.1:' + server.address().port + '/native-sky.css';
}
test('the in-band stylesheet is exactly the digest-checked served body', async t => {
  const body = Buffer.from('<!doctype html><title>served α</title>');
  const url = await serverFor(t, (_,res) => res.end(body));
  const response = await boundResponse(url,digest(body));
  assert.deepEqual(response.body,body);
  assert.equal(response.receipt.sha256,digest(body));
  assert.equal(response.receipt.bytes,body.length);
  assert.equal(response.receipt.url,url);
});
test('stale served bytes cannot use the expected disk digest as their identity', async t => {
  const url = await serverFor(t, (_,res) => res.end('stale entry'));
  await assert.rejects(boundResponse(url,digest('rebuilt entry')), /served-byte digest mismatch/);
});
test('an HTTP error or interrupted response cannot produce a receipt', async t => {
  const bad = await serverFor(t, (_,res) => res.writeHead(404).end('missing'));
  await assert.rejects(boundResponse(bad,digest('missing')), /HTTP 404/);
  const interrupted = await serverFor(t, (_,res) => {
    res.writeHead(200,{'content-length':100});res.write('partial');setImmediate(() => res.destroy());
  });
  await assert.rejects(boundResponse(interrupted,digest('partial')), /aborted|reset|socket/i);
});
test('a late response timeout is an error, never a served receipt', async t => {
  const url = await serverFor(t, () => {});
  await assert.rejects(boundResponse(url,digest(''),{timeout:20}), /served response timed out/);
});
test('transport refuses non-loopback destinations before making a request', async () => {
  for (const url of ['http://localhost/a','http://127.0.0.1.example/a','https://127.0.0.1/a',
    'http://example.com/a','http://user:password@127.0.0.1/a']) {
    await assert.rejects(boundResponse(url,digest('')), /literal HTTP loopback/);
  }
});
