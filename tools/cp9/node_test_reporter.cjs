'use strict';

// Official TestsStream events are the identity source. In particular, names
// remain JavaScript strings: JSON escapes lone surrogates instead of replacing
// them as a human UTF-8 TAP stream must. No console or TAP text is read here.
// https://nodejs.org/api/test.html#class-testsstream
module.exports = async function* runtimeTestReporter(source) {
  const observer = process[Symbol.for('salah-runtime-evidence.node-test/1')];
  if (!observer || typeof observer.record !== 'function') {
    throw new Error('source-bound Node test evidence observer is unavailable');
  }
  const { randomUUID } = require('node:crypto');
  const { relative, sep } = require('node:path');
  const { types } = require('node:util');
  const ownData = (value, key) => {
    if (!value || !['object', 'function'].includes(typeof value) || types.isProxy(value)) return undefined;
    return Object.getOwnPropertyDescriptor(value, key)?.value;
  };
  const runId = randomUUID();
  const emit = (event, data) => observer.record(event, { runId, ...data });
  const file = value => typeof value === 'string' ? relative(process.cwd(), value).split(sep).join('/') : null;
  const integer = value => Number.isSafeInteger(value) ? value : null;
  const identity = data => ({
    file: file(data.file), entryFile: file(data.entryFile),
    name: typeof data.name === 'string' ? data.name : null,
    nesting: integer(data.nesting), testId: integer(data.testId), parentId: integer(data.parentId),
    line: integer(data.line), column: integer(data.column),
  });
  emit('node.test.run.start', { nodeVersion: process.version,
    mode: process.execArgv.includes('--test') ? 'isolated' : 'direct' });
  for await (const event of source) {
    const data = event.data || {};
    if (event.type === 'test:start') {
      emit('node.test.start', identity(data));
    } else if (event.type === 'test:pass' || event.type === 'test:fail') {
      const error = data.details && data.details.error;
      const cause = ownData(error, 'cause');
      const errorCode = ownData(cause, 'code') ?? ownData(error, 'code');
      emit('node.test.outcome', {
        ...identity(data), outcome: event.type === 'test:pass' ? 'pass' : 'fail',
        type: data.details && data.details.type,
        testNumber: integer(data.testNumber),
        skip: data.skip === undefined ? false : data.skip,
        todo: data.todo === undefined ? false : data.todo,
        failureType: typeof ownData(error, 'failureType') === 'string' ? ownData(error, 'failureType') : null,
        errorCode: typeof errorCode === 'string' ? errorCode : null,
        message: typeof ownData(error, 'message') === 'string' ? ownData(error, 'message') : '',
      });
    } else if (event.type === 'test:plan') {
      emit('node.test.plan', { ...identity(data), count: integer(data.count) });
    } else if (event.type === 'test:summary') {
      const counts = {};
      for (const key of ['cancelled', 'failed', 'passed', 'skipped', 'suites', 'tests', 'todo', 'topLevel']) {
        counts[key] = integer(data.counts && data.counts[key]);
      }
      emit('node.test.summary', { file: file(data.file), counts, success: data.success });
    }
  }
  emit('node.test.run.stop', {});
};
