'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const { once } = require('node:events');
const test = require('node:test');
const { boundResponse, digest } = require('./r003c-fan-transport.cjs');
async function serverFor(t, handler) {
  const server = http.createServer(handler);
  server.listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  return 'http://127.0.0.1:' + server.address().port + '/index.html';
}
test('the response sent to the browser is exactly the digest-checked served body', async t => {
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
