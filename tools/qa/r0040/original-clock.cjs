'use strict';

// These are different origins. The Linux reader joins an existing supervisor's
// original witness. The Node clock starts a new attempt at this process's birth;
// it never supplies a mapping to a Linux witness or a browser clock.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {spawnSync} = require('node:child_process');
const SUPERVISOR_SHA256 = '7acf335ed825b583bd5a761174cfaa7ee406deabb35356ff9a3ad539723b1a37';
const MILLISECOND = 1000000n;
const birthBefore = process.hrtime.bigint();
const birthUptime = process.uptime();
const birthAfter = process.hrtime.bigint();
// Include a millisecond for runtime uptime conversion/rounding. Taking the
// lower end makes the deadline earlier, never later, than the birth estimate.
const processBirthLowerNs = birthBefore - BigInt(Math.ceil(birthUptime * 1e9)) - MILLISECOND;
const processBirthUpperNs = birthAfter - BigInt(Math.floor(birthUptime * 1e9)) + MILLISECOND;
const processClockId = 'node:hrtime:' + process.pid + ':' + crypto.randomUUID();
const attempts = new Map();
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
function fail(code, message = code) { const e = new Error(message); e.code = code; return e; }
function identity(value, name) {
  if (typeof value !== 'string' || !value.trim() || value.length > 256 || /[\u0000-\u001f\u007f]/.test(value))
    throw fail('INVALID_IDENTITY', name + ' must be a nonempty printable identity');
  return value;
}

function createNodeAttemptClock({runId, budgetSeconds} = {}) {
  identity(runId, 'runId');
  if (budgetSeconds !== 90 && budgetSeconds !== 390) throw fail('INVALID_BUDGET', 'Original budget must be 90 or 390 seconds');
  if (attempts.has(runId)) {
    const existing = attempts.get(runId);
    if (existing.original.budgetSeconds !== budgetSeconds) throw fail('ORIGINAL_BUDGET_CHANGED', 'An original attempt budget cannot change');
    return existing;
  }
  const start = Number(processBirthLowerNs / MILLISECOND);
  const epochBeforeNs = process.hrtime.bigint();
  const epochMs = Date.now();
  const epochAfterNs = process.hrtime.bigint();
  const original = Object.freeze({schema: 'r0040-node-original-window/1', scope: 'original-node-attempt',
    legacyWitnessJoined: false, clockId: processClockId, runId, pid: process.pid,
    startedMonotonicMs: start, deadlineMonotonicMs: start + budgetSeconds * 1000, budgetSeconds,
    origin: 'process-birth-conservative-uptime-bracket',
    processBirthLowerNs: String(processBirthLowerNs), processBirthUpperNs: String(processBirthUpperNs),
    birthMappingUncertaintyMs: Number(processBirthUpperNs - processBirthLowerNs) / 1e6,
    epochMapping: Object.freeze({scope: 'diagnostic-date-now-only', epochMs,
      lowerMonotonicNs: String(epochBeforeNs), upperMonotonicNs: String(epochAfterNs),
      dateQuantizationMs: 1, joinsBrowserClock: false, joinsLegacyWitness: false})});
  const clock = Object.freeze({original, read() {
    const before = process.hrtime.bigint(); const sample = process.hrtime.bigint(); const after = process.hrtime.bigint();
    const lowerMonotonicMs = Number(before / MILLISECOND);
    const upperMonotonicMs = Number((after + MILLISECOND - 1n) / MILLISECOND);
    return {schema: 'r0040-original-clock-sample/1', scope: original.scope, legacyWitnessJoined: false,
      clockId: original.clockId, runId, monotonicMs: Number(sample / MILLISECOND),
      sampledMonotonicNs: String(sample), lowerMonotonicMs, upperMonotonicMs,
      uncertaintyMs: upperMonotonicMs - lowerMonotonicMs,
      withinWindow: lowerMonotonicMs >= original.startedMonotonicMs && upperMonotonicMs < original.deadlineMonotonicMs,
      status: upperMonotonicMs < original.deadlineMonotonicMs ? 'OBSERVED' : 'EXPIRED'};
  }});
  attempts.set(runId, clock); return clock;
}

function boundedFile(file) {
  const fd = fs.openSync(file, fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0) | (fs.constants.O_NONBLOCK || 0));
  try {
    const stat = fs.fstatSync(fd);
    if (!stat.isFile() || stat.size > 1024 * 1024) throw fail('UNBOUNDED_INPUT', 'Bounded regular input required');
    return fs.readFileSync(fd);
  } finally { fs.closeSync(fd); }
}

function createOriginalClockReader({python = process.platform === 'win32' ? 'python' : 'python3', witnessPath,
  witnessSha256, supervisorPath = path.join(__dirname, 'lifecycle/legacy-pidfd-supervisor.py'),
  supervisorSha256 = SUPERVISOR_SHA256, sampleTimeoutMs = 5000} = {}) {
  if (!/^[0-9a-f]{64}$/.test(witnessSha256 || '') || supervisorSha256 !== SUPERVISOR_SHA256)
    throw fail('EXACT_SOURCE_PIN_REQUIRED');
  if (!Number.isSafeInteger(sampleTimeoutMs) || sampleTimeoutMs <= 0 || sampleTimeoutMs > 10000)
    throw fail('BOUNDED_SAMPLE_TIMEOUT_REQUIRED');
  const witnessBytes = boundedFile(witnessPath);
  if (hash(witnessBytes) !== witnessSha256) throw fail('WITNESS_DIGEST_MISMATCH');
  if (hash(boundedFile(supervisorPath)) !== SUPERVISOR_SHA256) throw fail('SUPERVISOR_SOURCE_DIGEST_MISMATCH');
  const witness = JSON.parse(witnessBytes.toString('utf8'));
  const keys = ['clockId', 'runId', 'startedMonotonicSeconds', 'budgetSeconds', 'startedMonotonicMs', 'deadlineMonotonicMs', 'termGraceMs', 'killVerificationMs'];
  if (witness.schema !== 'r0040-supervisor-initial-witness/1' || ![90, 390].includes(witness.budgetSeconds) ||
      !Number.isSafeInteger(witness.startedMonotonicMs) || !Number.isSafeInteger(witness.deadlineMonotonicMs))
    throw fail('INVALID_ORIGINAL_WINDOW');
  const original = Object.freeze(Object.fromEntries(keys.map(key => [key, witness[key]])));
  const expected = JSON.stringify(original);
  function read() {
    // spawnSync's timer bounds the call only. It does not create an attempt or
    // restart the original window. Python checks the witness every time.
    const callBeforeNs = process.hrtime.bigint();
    const child = spawnSync(python, ['-B', path.join(__dirname, 'original-clock.py'), '--witness', witnessPath,
      '--witness-sha256', witnessSha256, '--supervisor', supervisorPath, '--supervisor-sha256', supervisorSha256],
    {encoding: 'utf8', timeout: sampleTimeoutMs, maxBuffer: 1024 * 1024, windowsHide: true});
    const callAfterNs = process.hrtime.bigint();
    if (child.error) throw fail(child.error.code === 'ETIMEDOUT' ? 'ORIGINAL_CLOCK_SAMPLE_TIMEOUT' : 'ORIGINAL_CLOCK_SAMPLER_UNAVAILABLE');
    let value;
    try { value = JSON.parse(child.stdout); } catch { throw fail('ORIGINAL_CLOCK_SAMPLE_INVALID'); }
    if (value.schema !== 'r0040-original-clock-sample/1' || value.legacyWitnessJoined !== true ||
        value.scope !== 'legacy-linux-original' || value.witnessSha256 !== witnessSha256 ||
        value.supervisorSha256 !== supervisorSha256 || JSON.stringify(value.original) !== expected)
      throw fail(value.code || 'ORIGINAL_CLOCK_IDENTITY_CHANGED');
    if (child.status !== 0 && value.status !== 'EXPIRED') throw fail('ORIGINAL_CLOCK_SAMPLE_FAILED');
    // The caller event occurs after the sampled syscall. A conservative upper
    // bound includes the entire call duration, and its comparison uncertainty.
    // No numerical Node epoch is added to the Linux epoch.
    const transportMs = Number(callAfterNs - callBeforeNs) / 1e6;
    const upperMonotonicMs = value.upperMonotonicMs + Math.ceil(transportMs) + 1;
    return {...value, sampledUpperMonotonicMs: value.upperMonotonicMs, upperMonotonicMs,
      uncertaintyMs: upperMonotonicMs - value.lowerMonotonicMs, transportDurationMs: transportMs,
      mapping: 'same-live-linux-clock-with-conservative-call-duration-bound',
      withinWindow: value.withinWindow && upperMonotonicMs < original.deadlineMonotonicMs};
  }
  return Object.freeze({original, read});
}

module.exports = {createNodeAttemptClock, createOriginalClockReader, SUPERVISOR_SHA256};
