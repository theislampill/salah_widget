'use strict';

const assert = require('node:assert/strict');
const {test} = require('node:test');
const vm = require('node:vm');
const fixtures = [
  ['R0002 admission', require('./r0002-harness.cjs').harness],
  ['R0003 ownership', require('./r0003-harness.cjs').harness],
  ['R0008 clock', require('./r0008-clock-harness.cjs').modelRealm],
];

const override = 'SALAH_TEST_VM_TIMEOUT_MS';
const timeout = 1200;
const hang = 'for (;;) {}';

function withOverride(value, callback) {
  const previous = process.env[override];
  process.env[override] = value;
  try {
    return callback();
  } finally {
    if (previous === undefined) delete process.env[override];
    else process.env[override] = previous;
  }
}

for (const [name, create] of fixtures) {
  test(`${name} VM watchdog admits finite work and stops a runaway script`, t => {
    const fixture = withOverride(String(timeout), create);
    const original = vm.runInContext;
    const calls = t.mock.method(vm, 'runInContext', (source, context, options) => {
      // Check before handing an infinite script to the VM. A missing or wrong
      // bound must fail this control without hanging the test process.
      assert.equal(options?.timeout, timeout);
      return original(source, context, options);
    });
    assert.equal(fixture.run('40 + 2'), 42);
    assert.throws(() => fixture.run(hang), {code: 'ERR_SCRIPT_EXECUTION_TIMEOUT'});
    assert.equal(fixture.run('40 + 2'), 42);
    assert.equal(calls.mock.callCount(), 3);
  });
}

test('VM watchdog rejects an invalid override before executing fixture code', () => {
  const create = fixtures[0][1];
  for (const value of ['', '0', '-1', '1.5', '1e3', 'Infinity', '2147483648']) {
    assert.throws(() => withOverride(value, create), {name: 'RangeError', message: /SALAH_TEST_VM_TIMEOUT_MS/});
  }
});
