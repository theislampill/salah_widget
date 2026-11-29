'use strict';

const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const installed = path.join(__dirname, '../tools/qa/r0040/lifecycle/r002f-a2');
const manifestPath = 'PUBLIC-MANIFEST.json';
const manifestSha256 = '7455a2d3e30733e23abdb299eab7b4fc290f7605e9aba5ffec51373a519308c8';
const afterDecoder = 'a2-transition/after-cutoff-v7/decode-mask-v6.py';
const beforeDecoder = 'a2-transition/before-cutoff-early-v5/decode-mask-v6.py';
const shim = 'a2-transition/webkit-with-local-libs.sh';
const caseMode = { skip: process.platform === 'win32' && 'Windows does not expose the Git executable mode' };

function sha256(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

function verifyPublicPayload(root) {
  assert.ok(fs.lstatSync(root).isDirectory(), 'payload root must be a directory');
  const manifest = path.join(root, manifestPath);
  assert.ok(fs.lstatSync(manifest).isFile(), `${manifestPath} must be a regular file`);
  const manifestBytes = fs.readFileSync(manifest);
  assert.equal(sha256(manifestBytes), manifestSha256, `${manifestPath} SHA-256`);
  const { files } = JSON.parse(manifestBytes);
  const members = new Map(files.map(row => [row.path, row]));
  members.set(manifestPath, { mode: '0o644' });
  assert.equal(members.size, 18, 'V4 public payload member count');

  const directories = new Set();
  for (const relative of members.keys()) {
    for (let parent = path.posix.dirname(relative); parent !== '.'; parent = path.posix.dirname(parent)) {
      directories.add(parent);
    }
  }
  function visit(relativeDir) {
    for (const entry of fs.readdirSync(path.join(root, relativeDir), { withFileTypes: true })) {
      const relative = path.posix.join(relativeDir, entry.name);
      if (entry.isDirectory()) {
        assert.ok(directories.has(relative), `unexpected directory ${relative}`);
        visit(relative);
        continue;
      }
      const row = members.get(relative);
      assert.ok(row, `unexpected member ${relative}`);
      assert.ok(entry.isFile(), `${relative} must be a regular file`);
      const member = path.join(root, relative);
      if (process.platform !== 'win32') {
        assert.equal(fs.statSync(member).mode & 0o777, Number(row.mode), `${relative} mode`);
      }
      if (relative !== manifestPath) {
        const bytes = fs.readFileSync(member);
        assert.equal(bytes.length, row.bytes, `${relative} byte count`);
        assert.equal(sha256(bytes), row.sha256, `${relative} SHA-256`);
      }
      members.delete(relative);
    }
  }
  visit('');
  assert.deepEqual([...members.keys()], [], 'missing payload members');
}

function copyPayload(t) {
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'r0040-a2-receiving-'));
  t.after(() => fs.rmSync(temp, { recursive: true, force: true }));
  const copy = path.join(temp, 'portable copy');
  fs.cpSync(installed, copy, { recursive: true });
  return copy;
}

test('R0040 A2 installs the reviewed 18-member public payload in its relative layout', () => {
  verifyPublicPayload(installed);
});

test('R0040 A2 rejects a changed public manifest', t => {
  const root = copyPayload(t);
  fs.appendFileSync(path.join(root, manifestPath), '\n');
  assert.throws(() => verifyPublicPayload(root), /PUBLIC-MANIFEST\.json SHA-256/);
});

test('R0040 A2 rejects a content change of the same length', t => {
  const root = copyPayload(t);
  const member = path.join(root, afterDecoder);
  const bytes = fs.readFileSync(member);
  bytes[0] ^= 1;
  fs.writeFileSync(member, bytes);
  assert.throws(() => verifyPublicPayload(root), /after-cutoff-v7\/decode-mask-v6\.py SHA-256/);
});

test('R0040 A2 rejects a missing sibling shim', t => {
  const root = copyPayload(t);
  fs.unlinkSync(path.join(root, shim));
  assert.throws(() => verifyPublicPayload(root), /missing payload members/);
});

test('R0040 A2 rejects an unmanifested member', t => {
  const root = copyPayload(t);
  fs.writeFileSync(path.join(root, 'a2-transition/unreviewed.cjs'), '');
  assert.throws(() => verifyPublicPayload(root), /unexpected member a2-transition\/unreviewed\.cjs/);
});

test('R0040 A2 rejects the early decoder in the after-cutoff lane', t => {
  const root = copyPayload(t);
  fs.copyFileSync(path.join(root, beforeDecoder), path.join(root, afterDecoder));
  assert.throws(() => verifyPublicPayload(root), /after-cutoff-v7\/decode-mask-v6\.py byte count/);
});

test('R0040 A2 rejects a non-executable sibling shim', caseMode, t => {
  const root = copyPayload(t);
  fs.chmodSync(path.join(root, shim), 0o644);
  assert.throws(() => verifyPublicPayload(root), /webkit-with-local-libs\.sh mode/);
});

test('R0040 A2 rejects a payload member replaced with a symlink', { skip: process.platform === 'win32' }, t => {
  const root = copyPayload(t);
  fs.unlinkSync(path.join(root, afterDecoder));
  fs.symlinkSync(path.join(installed, afterDecoder), path.join(root, afterDecoder));
  assert.throws(() => verifyPublicPayload(root), /after-cutoff-v7\/decode-mask-v6\.py must be a regular file/);
});
