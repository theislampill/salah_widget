'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const {bindVmWatchdog} = require('./vm-watchdog.cjs');
const fixtures = [
  ['R0002 admission', require('./r0002-harness.cjs').harness],
  ['R0003 ownership', require('./r0003-harness.cjs').harness],
  ['R0008 clock', require('./r0008-clock-harness.cjs').modelRealm],
];

const override = 'SALAH_TEST_VM_TIMEOUT_MS';

function withOverride(value, callback) {
  const previous = process.env[override];
  if (value === undefined) delete process.env[override];
  else process.env[override] = value;
  try {
    return callback();
  } finally {
    if (previous === undefined) delete process.env[override];
    else process.env[override] = previous;
  }
}

function watchBound(t, timeout) {
  const original = vm.runInContext;
  return t.mock.method(vm, 'runInContext', (source, context, options) => {
    assert.equal(options?.timeout, timeout);
    return original(source, context, options);
  });
}

for (const [name, create] of fixtures) {
  test(`${name} VM watchdog binds the host allowance for finite work`, t => {
    // Exercise a non-default bound without reducing the operator's allowance.
    const timeout = Math.max(10000, Number(process.env[override] ?? 0));
    const calls = watchBound(t, timeout);
    const fixture = withOverride(String(timeout), create);
    const setupCalls = calls.mock.callCount();
    assert.ok(setupCalls > 0, 'fixture setup must reach the bounded VM call');
    assert.equal(withOverride('1', () => fixture.run('40 + 2')), 42);
    assert.equal(calls.mock.callCount(), setupCalls + 1);
  });
}

test('VM watchdog defaults to 5000 ms without an override', t => {
  const run = withOverride(undefined, () => bindVmWatchdog(vm.createContext()));
  const calls = watchBound(t, 5000);
  assert.equal(run('40 + 2'), 42);
  assert.equal(calls.mock.callCount(), 1);
});

test('VM watchdog interrupts a runaway and the same realm recovers', t => {
  const run = withOverride('1200', () => bindVmWatchdog(vm.createContext()));
  const calls = watchBound(t, 1200);
  assert.equal(run('globalThis.watchdogRecoveryMarker = 40 + 2'), 42);
  // A bypassed spy must fail before the infinite expression can run.
  assert.equal(calls.mock.callCount(), 1, 'finite preflight must reach the bounded VM call');
  assert.throws(() => run('for (;;) {}'), {code: 'ERR_SCRIPT_EXECUTION_TIMEOUT'});
  assert.equal(run('globalThis.watchdogRecoveryMarker'), 42);
  assert.equal(calls.mock.callCount(), 3);
});

test('VM watchdog admits both inclusive override endpoints', t => {
  const context = vm.createContext();
  // Inspect the bound without making actual VM execution race the 1 ms endpoint.
  const calls = t.mock.method(vm, 'runInContext', () => 42);
  for (const timeout of [1, 2147483647]) {
    const run = withOverride(String(timeout), () => bindVmWatchdog(context));
    assert.equal(run('40 + 2'), 42);
  }
  assert.deepEqual(calls.mock.calls.map(call => call.arguments), [
    ['40 + 2', context, {timeout: 1}],
    ['40 + 2', context, {timeout: 2147483647}],
  ]);
});

test('VM watchdog rejects an invalid override before executing fixture code', t => {
  const create = fixtures[0][1];
  const calls = t.mock.method(vm, 'runInContext', () => {});
  for (const value of ['', '0', '-1', '1.5', '1e3', 'Infinity', '2147483648']) {
    assert.throws(() => withOverride(value, create), {name: 'RangeError', message: /SALAH_TEST_VM_TIMEOUT_MS/});
    assert.equal(calls.mock.callCount(), 0, `VM evaluated code for ${JSON.stringify(value)}`);
  }
});
