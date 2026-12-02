'use strict';

// This consumes the real probe's receipt: the old equal-rate-only inventory fails.
const test = require('node:test');
const assert = require('node:assert/strict');
const {spawnSync} = require('node:child_process');
const path = require('node:path');

test('R40-D3 published probe covers every literal body cell and kills interval-ignoring behaviour', () => {
  // A nested Node test process otherwise inherits the parent's binary reporter channel.
  const {NODE_TEST_CONTEXT, ...env} = process.env;
  const run = spawnSync(process.execPath, ['--test-reporter=tap', 'tests/r0040-rain-red.cjs', '--phase1'], {
    cwd: path.join(__dirname, '..'), env, encoding: 'utf8', timeout: 90000, maxBuffer: 4 * 1024 * 1024,
  });
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stdout + run.stderr);
  const records = run.stdout.split(/\r?\n/).filter(line => line.startsWith('# {')).map(line => {
    try { return JSON.parse(line.slice(2)); } catch { return {}; }
  });
  const d3 = records.find(row => row.acceptanceRow === 'R40-D3');
  assert(d3, 'D3 must emit its literal amount/interval inventory, not only equal-rate pairs');
  assert.deepEqual(d3.literalCells.map(x => [x.amount, x.interval, x.rate, x.expected]), [
    [0.3, 900, 1.2, 0.44], [0.3, 3600, 0.3, 0.42],
    [1.25, 900, 5, 0.535], [1.25, 3600, 1.25, 0.44125],
    [3, 900, 12, 0.71], [3, 3600, 3, 0.485],
  ]);
  assert(d3.literalCells.every(x => Math.abs(x.actual - x.expected) < 1e-12));
  assert.equal(d3.equalRateCells.length, 6, 'equal-rate controls remain, alongside literal cells');
  assert.deepEqual(d3.mutations.map(x => [x.name, x.killed]), [['raw-interval-amount', true]]);
  assert(d3.mutations[0].failures.every(x => x.interval === 3600), 'the mutation must fail for interval meaning');
  assert.equal(d3.mutations[0].failures.length, 3);
});
