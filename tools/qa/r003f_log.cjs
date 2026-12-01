'use strict';

// R003F append-only results log (docs/state-contracts/R003F.md §6).
// Every observation the controller makes is one immutable JSON line, written and
// fsynced before the controller takes its next step. Nothing is rewritten, dropped
// or summarised. The verdict module (r003f_verdict.cjs) reads only these records.
const fs = require('node:fs');
const path = require('node:path');

const SCHEMA = 'r003f-log/1';
const FILE = 'log.jsonl';
// Required fields per record kind. `seq` and `schema` are assigned by append().
const KINDS = Object.freeze({
  run: ['request', 'expectedCells', 'measurementSha256'],
  session: ['version', 'indexSha256'],
  cell: ['cell', 'scene'],
  capture: ['cell', 'arm', 'repeat', 'role', 'file', 'pixelSha256', 'control', 'admitted', 'reason', 'stage'],
  obs: ['cell', 'arm', 'repeat', 'file', 'pixelSha256', 'control', 'predicate', 'identities', 'value', 'stage'],
  'cell-end': ['cell'],
  fault: ['cause', 'message', 'cell'],
  final: ['isolationFinalized', 'network', 'finalizationErrors']
});
const FAULTS = Object.freeze(['error', 'timeout', 'cleanup', 'interrupt', 'finalization', 'truncated-log', 'sequence']);

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    for (const key of Object.keys(value)) freeze(value[key]);
  }
  return value;
}

function check(record) {
  const fields = KINDS[record.kind];
  if (!fields) throw new Error('r003f log: unknown record kind ' + record.kind);
  const absent = fields.filter(field => !Object.hasOwn(record, field));
  if (absent.length) throw new Error(`r003f log: ${record.kind} lacks ${absent.join(', ')}`);
  if (record.kind === 'fault' && !FAULTS.includes(record.cause)) throw new Error('r003f log: unknown fault cause ' + record.cause);
}

// A log persists to `<dir>/log.jsonl` (created fresh; never reopened for writing),
// or stays in memory when `dir` is null (direct scorer tests only).
function open(dir) {
  const records = [];
  const fd = dir == null ? null : fs.openSync(path.join(dir, FILE), 'wx');
  return {
    file: dir == null ? null : path.join(dir, FILE),
    append(kind, body) {
      const record = JSON.parse(JSON.stringify({schema: SCHEMA, seq: records.length, kind, ...body}));
      check(record);
      if (fd !== null) {
        fs.writeSync(fd, JSON.stringify(record) + '\n');
        fs.fsyncSync(fd);
      }
      records.push(freeze(record));
      return record;
    },
    records: () => records.slice(),
    close() { if (fd !== null) fs.closeSync(fd); }
  };
}

// Read a log back. A partial last line (a write cut by a crash) or a sequence gap is
// reported as a fault record at the point it was found, never silently dropped.
function read(dir) {
  const text = fs.readFileSync(path.join(dir, FILE), 'utf8');
  const lines = text.split('\n');
  const records = [];
  lines.forEach((line, i) => {
    if (line === '' && i === lines.length - 1) return;
    let record;
    try { record = JSON.parse(line); }
    catch {
      records.push({schema: SCHEMA, seq: null, kind: 'fault', cause: 'truncated-log', cell: null,
        message: `line ${i + 1} is not a complete record`});
      return;
    }
    records.push(record);
  });
  return records;
}

module.exports = {SCHEMA, FILE, KINDS, FAULTS, open, read};
