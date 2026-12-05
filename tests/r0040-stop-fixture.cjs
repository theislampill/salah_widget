'use strict';

// Run only the registered intentional stops in a separate observed specimen.
// Nothing in this wrapper changes a raw child exit or the normal CP9 classifier.
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {stopWitness} = require('../tools/qa/r0040/owned-process-stop.cjs');
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function stopTest(test, owner, id, title, options, run) {
  if (typeof options === 'function') {
    run = options;
    options = {};
  }
  test(title, options, async t => {
    const {SALAH_EVIDENCE_DIR, SALAH_EVIDENCE_TOKEN, R0040_STOP_SPECIMEN, R0040_STOP_WITNESS} = process.env;
    if (R0040_STOP_SPECIMEN) {
      assert.equal(R0040_STOP_SPECIMEN, id);
      assert.ok(SALAH_EVIDENCE_DIR && SALAH_EVIDENCE_TOKEN && R0040_STOP_WITNESS);
      process[stopWitness] = observed => fs.writeFileSync(R0040_STOP_WITNESS,
        JSON.stringify({id, parentPid:process.pid, ...observed}), {flag:'wx'});
      try { return await run(t); }
      finally { delete process[stopWitness]; }
    }
    if (!SALAH_EVIDENCE_DIR && !SALAH_EVIDENCE_TOKEN) return run(t);
    assert.ok(SALAH_EVIDENCE_DIR && SALAH_EVIDENCE_TOKEN, 'incomplete qualification channel');
    const bridge = path.resolve(__dirname, '../tools/cp9/r0040_stop_fixture.py');
    const input = JSON.stringify({id, node:process.execPath, ownerSha256:sha256(fs.readFileSync(owner()))});
    const child = spawnSync(process.env.SALAH_PYTHON || process.env.PYTHON || 'python', ['-B', bridge], {
      encoding:'utf8', input, timeout:14500, maxBuffer:2*1024*1024,
    });
    assert.ifError(child.error);
    assert.equal(child.signal, null);
    assert.equal(child.status, 0, child.stdout + child.stderr);
    const result = JSON.parse(child.stdout);
    assert.equal(result.id, id);
    assert.equal(result.observed, true);
    assert.equal(sha256(fs.readFileSync(result.receipt.path)), result.receipt.sha256);
    t.diagnostic(JSON.stringify({control:id, receipt:result.receipt, rawIssues:result.rawIssues}));
  });
}

module.exports = {stopTest};
