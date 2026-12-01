'use strict';
const assert = require('node:assert/strict');
const http = require('node:http');
const { createHash } = require('node:crypto');
const digest = bytes => createHash('sha256').update(bytes).digest('hex');

// Fulfil the browser request with this same digest-checked response buffer.
// A second fetch could observe different bytes and is not an identity proof.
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
module.exports = { boundResponse, digest };
