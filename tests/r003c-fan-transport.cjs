'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const { createHash } = require('node:crypto');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// Only the small generated stylesheet uses this in-band fulfillment path.
async function boundResponse(raw, expected, { timeout = 12000 } = {}) {
  const url = new URL(raw);
  assert.ok(url.protocol === 'http:' && url.hostname === '127.0.0.1' && !url.username && !url.password,
    'served-byte transport requires literal HTTP loopback without credentials');
  assert.match(expected, /^[a-f0-9]{64}$/, 'expected rebuilt SHA-256 is required');
  return new Promise((resolve, reject) => {
    const request = http.get(url, { headers: { 'accept-encoding': 'identity', 'cache-control': 'no-cache' } }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.once('error', reject);
      response.once('aborted', () => reject(new Error('served response aborted: ' + url.pathname)));
      response.once('end', () => {
        try {
          assert.equal(response.statusCode, 200, 'served response HTTP ' + response.statusCode + ': ' + url.pathname);
          assert.ok(!response.headers['content-encoding'] || response.headers['content-encoding'] === 'identity',
            'served response must be unencoded bytes');
          const body = Buffer.concat(chunks);
          const sha256 = digest(body);
          assert.equal(sha256, expected, 'served-byte digest mismatch: ' + url.pathname);
          resolve({ body, headers: { 'content-type': response.headers['content-type'] ?? 'application/octet-stream',
            'cache-control': 'no-store', 'access-control-allow-origin': '*' },
          receipt: { url:url.href, sha256, expectedSha256:expected, bytes:body.length, status:200 } });
        } catch (error) { reject(error); }
      });
    });
    request.setTimeout(timeout, () => request.destroy(new Error('served response timed out: ' + url.pathname)));
    request.once('error', reject);
  });
}
function entryDelivery(readEntry) {
  let active;
  return {
    bind(entry, expectedSha256, receipts) {
      assert.ok(!active, 'an entry delivery is already bound');
      assert.match(expectedSha256, /^[a-f0-9]{64}$/, 'expected rebuilt SHA-256 is required');
      const binding = active = { entry, expectedSha256, receipts };
      return {
        allow(url) {
          assert.equal(active, binding, 'stale entry delivery');
          assert.equal(url.pathname, '/' + entry, 'entry route does not match delivery');
          assert.ok(url.protocol === 'http:' && url.hostname === '127.0.0.1' && !url.username && !url.password,
            'entry delivery requires literal HTTP loopback without credentials');
          assert.ok(!binding.url, 'entry route is already authorized');
          binding.url = url;
          return true;
        },
        settle: () => binding.pending,
        release() {
          if (active === binding) active = undefined;
        }
      };
    },
    serve(req, res, entry) {
      const binding = active;
      const url = binding?.url;
      if (!url || binding.entry !== entry || binding.pending || req.method !== 'GET' ||
        req.headers.host !== url.host || req.url !== url.pathname + url.search) return false;
      binding.pending = sendEntry(binding, res, readEntry);
      return binding.pending;
    }
  };
}

async function sendEntry({ entry, url, expectedSha256, receipts }, res, readEntry) {
  // Hash the same private snapshot we send. Reopening the file after verification
  // would permit a different entry to reach the browser.
  const body = readEntry(entry);
  const sha256 = digest(body);
  assert.equal(sha256, expectedSha256, 'served-byte digest mismatch: ' + url.pathname);
  const chunks = function* () {
    const chunkSize = 64 * 1024;
    for (let offset = 0; offset < body.length; offset += chunkSize) yield body.subarray(offset, offset + chunkSize);
  };
  res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-length': body.length,
    'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  res.setTimeout(12000, () => res.destroy(new Error('entry response timed out: ' + url.pathname)));
  await pipeline(Readable.from(chunks(), { objectMode: false }), res);
  receipts.push({ url:url.href, sha256, expectedSha256, bytes:body.length, status:200 });
}

module.exports = { boundResponse, digest, entryDelivery };
