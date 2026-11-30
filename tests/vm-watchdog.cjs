'use strict';

const vm = require('node:vm');

const DEFAULT_VM_TIMEOUT_MS = 5000;
const OVERRIDE = 'SALAH_TEST_VM_TIMEOUT_MS';

function bindVmWatchdog(context) {
  const configured = process.env[OVERRIDE];
  const timeout = configured === undefined ? DEFAULT_VM_TIMEOUT_MS : Number(configured);
  if ((configured !== undefined && !/^\d+$/.test(configured)) ||
      !Number.isInteger(timeout) || timeout < 1 || timeout > 0x7fffffff) {
    throw new RangeError(`${OVERRIDE} must be a decimal integer from 1 to 2147483647 milliseconds`);
  }
  // Capture the host watchdog once per realm, including for re-entrant calls.
  return source => vm.runInContext(source, context, {timeout});
}

module.exports = {bindVmWatchdog};
