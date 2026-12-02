'use strict';

// Intentional failing specimens are evaluated by registered test owners. Raw
// Node execution without the private qualification channel retains the tests'
// original assertions, but grants no runtime-evidence qualification credit.
exports.begin = function begin(contract) {
  if (!process.env.SALAH_EVIDENCE_DIR && !process.env.SALAH_EVIDENCE_TOKEN) {
    return Object.freeze({ environment: Object.freeze({}), consume() {} });
  }
  const observer = process[Symbol.for('salah-runtime-evidence.fixture-evaluation/1')];
  if (!observer || typeof observer.begin !== 'function') {
    throw new Error('Fixture evaluation requires its private runtime observer');
  }
  return observer.begin(contract);
};
