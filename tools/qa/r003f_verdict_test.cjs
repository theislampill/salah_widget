'use strict';

// R003F verdict module: named regressions for every review finding that was a wrong
// verdict in ordinary use or a refusal of correct input (ANDON diagnosis, families A-E),
// plus a generated fail-closed property test over every filed row.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const V = require('./r003f_verdict.cjs');
const L = require('./r003f_log.cjs');
const S = require('./r003f_scenes.cjs');
const {scoreRun} = require('./r003f_motion.cjs');

// ---- Log builder -----------------------------------------------------------------
// One run's records, numbered as the controller numbers them.
function run({plan, engine = 'chromium', dpr = 1, tier = 'refined', arms = ['B0', 'B4'], control = null, motion = null,
  style = 'shipped', version = '148', index = 'stock', netRed = false, expected = null}) {
  const records = [];
  const push = (kind, body) => records.push({schema: L.SCHEMA, seq: records.length, kind, ...body});
  const scene = id => [...Object.values(S.PLANS)].flat().find(c => c.id === id) ?? null;
  const cells = [];
  push('run', {request: {plan, engine, dpr, tier, style, arms, repeats: 2, control, motion, netRed}, expectedCells: [],
    measurementSha256: 'm'.repeat(64)});
  push('session', {version, indexSha256: index});
  const seed = arm => arm === 'B0' ? null : control;
  const sha = (cell, arm, repeat, role = 'treatment') => `${engine}/${dpr}/${tier}/${cell}/${arm}/${repeat}/${role}`;
  const b = {
    records, sha,
    cell(id, s = scene(id)) { cells.push(id); push('cell', {cell: id, scene: s}); return b; },
    end(id) { push('cell-end', {cell: id}); return b; },
    capture(cell, arm, repeat, {role = 'treatment', stage = 'frame', admitted = true, reason = null, file} = {}) {
      push('capture', {cell, arm, repeat, role, file: file ?? `${arm}-${role}-${repeat}.png`, pixelSha256: sha(cell, arm, repeat, role),
        control: seed(arm), admitted, reason, stage});
      return b;
    },
    obs(cell, arm, repeat, predicate, value, {identities = {}, stage = 'frame', role = 'treatment', file} = {}) {
      const bare = arm == null || stage === 'run';
      push('obs', {cell, arm, repeat, file: bare ? null : file ?? `${arm}-${role}-${repeat}.png`,
        pixelSha256: bare ? null : sha(cell, arm, repeat, role), control: arm == null ? null : seed(arm), predicate, identities, value, stage});
      return b;
    },
    // REF and mask registration for a cell (and the Moon-hidden witness when asked).
    setup(cell, {hidden = false} = {}) {
      b.capture(cell, 'B0', null, {role: 'REF', file: 'REF.png'});
      if (hidden) b.capture(cell, 'B0', null, {role: 'hidden', file: 'Moon-hidden.png'});
      return b.obs(cell, null, null, 'registration', {maskSha256: 'mask:' + cell});
    },
    ids(cell, repeat) {
      return {reference: sha(cell, 'B0', null, 'REF'), mask: 'mask:' + cell, pairedB0: repeat == null ? undefined : sha(cell, 'B0', repeat)};
    },
    final(network = {ok: true, allowedOffLoopback: 0}, isolationFinalized = true) {
      records[0].expectedCells = expected ?? [...new Set(cells)];
      push('final', {isolationFinalized, network, finalizationErrors: null});
      return records;
    },
    fault(cause, message, cell = null) { push('fault', {cause, message, cell}); return b; }
  };
  return b;
}
const combine = (...runs) => runs.flatMap((records, i) => records.map(r => ({...r, run: i})));
const identities = {stepBlend: {baseline: 'stock', seed: 'seed-overlay'}};
const decide = (records, defs = V.filed(identities)) => V.decide(defs, records);
const rowOf = (result, id) => result.rows.find(r => r.row === id);

// Passing measurement values (as the scorers write them).
const PASSING = {
  inv1: {forbidden: false, complete: true, reasonMatches: true, light: {zero: true}},
  inv2: {attribution: null, outsidePixels: 0, skyPixels: []},
  b0repeat: {outsidePixels: 0},
  opacity: {peaks: 0, candidateRatio: 1, referenceRatio: 1.2, hiddenWitness: true, hiddenSkyPeaks: 2, coincidentPeaks: 0},
  blackMoon: {regionCount: 2, region: null, blackRegions: []},
  db1: {litL: 10, referenceLitL: 10, lowerLitL: 9.8},
  db2: {weightMatches: true, eligibilityMatches: true},
  cloud: {byteMatch: true, rgbaSha256: 'cloud'},
  metrics: {dLitSky: 3, litL: 10, disc8: {median: 4}},
  amended: {inv4c: {r: 0.9, expectedR: 0.9, slope: 1, darkApplies: false}, inv5c: {residual: 0.01, expectedResidual: 0.01, refSelf: 0},
    mutants: {floor: 'FAIL', blur: 'FAIL', compression: 'FAIL', gamma: 'FAIL', earthshine: 'FAIL', translation: 'FAIL'}}
};
const PAIRED = new Set(['inv2', 'b0repeat', 'cloud', 'metrics', 'amended']);

// Which identities each measurement cites (as the controller records them).
const CITES = {opacity: ['reference', 'mask', 'hidden'], blackMoon: ['reference', 'mask'], db1: ['reference', 'mask'],
  metrics: ['reference', 'mask', 'pairedB0'], amended: ['reference', 'mask'], b0repeat: ['reference', 'mask'],
  inv2: ['pairedB0'], cloud: ['pairedB0']};
const needsSetup = predicate => (CITES[predicate] ?? []).some(k => k !== 'pairedB0');

// The capture and observation records for one unit repeat.
function unit(b, cell, arm, repeat, predicate, value = PASSING[predicate]) {
  const paired = PAIRED.has(predicate);
  const cites = CITES[predicate] ?? [];
  const has = (a, stage = 'frame') => b.records.some(r => r.kind === 'capture' && r.cell === cell && r.arm === a && r.repeat === repeat &&
    r.stage === stage);
  if (!has(arm)) b.capture(cell, arm, repeat, {role: repeat == null ? 'state' : 'treatment'});
  if (cites.includes('pairedB0') && arm !== 'B0' && !has('B0')) b.capture(cell, 'B0', repeat);
  if (paired && !has(arm, 'paired')) b.capture(cell, arm, repeat, {stage: 'paired'});
  const ids = {...b.ids(cell, repeat ?? 0), hidden: b.sha(cell, 'B0', null, 'hidden')};
  b.obs(cell, arm, repeat, predicate, value, {role: repeat == null ? 'state' : 'treatment',
    stage: paired ? 'paired' : 'frame', identities: Object.fromEntries(cites.map(k => [k, ids[k]]))});
}

// ---- Complete passing logs per filed row, for a given definition set -------------
const armsOf = (req, arms) => Array.isArray(req.arms) ? req.arms : req.arms === 'requested' ? arms : arms.filter(a => a !== 'B0');
const predicateFor = p => p === 'inv4c' || p === 'inv5c' ? 'amended' : p;

function stillsRuns(row, arms = ['B0', 'B4']) {
  const byScope = new Map();
  for (const req of row.requirements) {
    for (const s of req.scopes) {
      const plan = req.from[0];
      const k = JSON.stringify([plan, s.engine, s.dpr ?? 1, s.tier ?? 'refined']);
      if (!byScope.has(k)) byScope.set(k, {plan, s, reqs: []});
      byScope.get(k).reqs.push(req);
    }
  }
  return [...byScope.values()].map(({plan, s, reqs}) => {
    const b = run({plan, engine: s.engine, dpr: s.dpr ?? 1, tier: s.tier ?? 'refined', arms});
    const cells = [...new Set(reqs.flatMap(req => req.predicate === 'monotonic' ?
      S.PLANS.tr1.filter(c => req.cells.includes(V.groupId(c))).map(c => c.id) : req.cells))];
    for (const cell of cells) {
      b.cell(cell);
      const predicates = reqs.map(r => r.predicate === 'monotonic' ? 'metrics' : predicateFor(r.predicate));
      if (predicates.some(needsSetup)) b.setup(cell, {hidden: predicates.includes('opacity')});
      for (const req of reqs) {
        const covered = req.predicate === 'monotonic' ? req.cells.includes(V.groupId(S.PLANS.tr1.find(c => c.id === cell))) : req.cells.includes(cell);
        if (!covered) continue;
        for (const arm of armsOf(req, arms)) for (const repeat of req.repeats) {
          const value = req.predicate === 'monotonic' ? {...PASSING.metrics, litL: 10 + S.PLANS.tr1.find(c => c.id === cell).alt} : undefined;
          unit(b, cell, arm, repeat, req.predicate === 'monotonic' ? 'metrics' : predicateFor(req.predicate), value);
        }
      }
      b.end(cell);
    }
    return b.final();
  });
}

function controlRun(ctl, scope = {engine: 'chromium', dpr: 1, tier: 'refined'}, cells = []) {
  const plan = {'forced-light': 'd-all', 'shifted-blend': 'db2', 'reverse-blend': 'tr1', 'leaky-coverage': 'd-all'}[ctl.seed];
  const b = run({plan, ...scope, arms: ['B0', 'CONTROL'], control: ctl.seed});
  if (ctl.seed === 'reverse-blend') {
    for (const c of S.PLANS.tr1.filter(c => c.f === 0.08 && [1, 2].includes(c.alt))) {
      b.cell(c.id).setup(c.id);
      unit(b, c.id, 'CONTROL', 0, 'metrics', {...PASSING.metrics, litL: c.alt === 2 ? 0 : 10 + c.alt});
      b.end(c.id);
    }
    return b.final();
  }
  const cell = cells[0] ?? S.PLANS[plan][0].id;
  for (const id of ctl.match === 'unit' ? cells : [cell]) {
    b.cell(id);
    if (needsSetup(ctl.predicate)) b.setup(id, {hidden: ctl.predicate === 'opacity'});
    const value = ctl.seed === 'forced-light' ? {forbidden: true, complete: true, light: {zero: false}} :
      ctl.seed === 'shifted-blend' ? {weightMatches: false, eligibilityMatches: true} :
        {...PASSING.opacity, peaks: 1, coincidentPeaks: 1};
    for (const repeat of ctl.match === 'unit' ? [0, 1] : [0]) unit(b, id, 'CONTROL', repeat, ctl.predicate, value);
    b.end(id);
  }
  return b.final();
}

function netRuns() {
  const nominal = run({plan: 'd-all'}).cell('f0.5-wax-a-20-clear').end('f0.5-wax-a-20-clear').final();
  const red = run({plan: 'd-all', netRed: true}).cell('network-red', null).end('network-red')
    .final({ok: false, allowedOffLoopback: 1});
  return [nominal, red];
}

function motionRuns(spec, arms = ['B0', 'B4'], {armScore} = {}) {
  const frames = levels => levels.map((litL, i) => ({minute: 100 + i, altitude: [-3, -1.9, -1, 0, 1, 4][i], stable: true, litL, s: i,
    sha256: `frame-${i}`, surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'}, profileMode: 'calendar',
    light: {eligible: i > 0}, db2: {weightMatches: true, eligibilityMatches: true}}));
  const good = scoreRun(frames([0, 1, 2, 3, 4, 5]));
  const broken = scoreRun(frames([0, 1, 2, 3, 7, 8]));
  const out = [];
  for (const phase of spec.phases) for (const engine of [...spec.engines, spec.anyOf[0]]) for (const motion of spec.preferences) {
    for (const control of [null, 'step-blend']) {
      const b = run({plan: 'tr2', engine, motion, control, arms: control ? ['B0', 'CONTROL'] : arms, index: 'stock'});
      const cell = `motion-${phase}`;
      b.cell(cell, null);
      for (const arm of control ? ['B0', 'CONTROL'] : arms) {
        const score = arm === 'B0' ? good : control ? broken : armScore ?? good;
        b.obs(cell, arm, null, 'motion-run', {...score, sha256: arm === 'B0' ? 'stock' : control ? 'seed-overlay' : 'overlay-' + arm},
          {stage: 'run'});
      }
      out.push(b.end(cell).final());
    }
  }
  return out;
}

function surfaceRuns(row, arms = ['B0', 'B4'], {delta = 0, intervention = {bytesEqualB0: true, g: 0.2, g0: 0.2}} = {}) {
  return row.scopes.flatMap(s => ['refined', 'initial'].map(tier => {
    const b = run({plan: row.from[0], engine: s.engine, dpr: s.dpr ?? 1, tier, arms});
    for (const cell of row.cells) {
      b.cell(cell).setup(cell);
      for (const arm of arms) for (const repeat of row.repeats) {
        unit(b, cell, arm, repeat, 'metrics', {...PASSING.metrics, litL: 10 + (tier === 'initial' ? delta : 0)});
        if (tier === 'initial' && arm !== 'B0') b.obs(cell, arm, repeat, 'initialIntervention', intervention, {stage: 'paired'});
      }
      b.end(cell);
    }
    return b.final();
  }));
}

// A complete passing log for row `id` under definition set `defs`.
function passing(id, defs) {
  const row = defs.rows[id];
  if (row.special === 'net') return combine(...netRuns());
  if (row.special === 'motion') return combine(...motionRuns(defs.motion));
  if (row.special === 'surface') return combine(...surfaceRuns(row));
  const runs = stillsRuns(row);
  for (const ctl of row.controls ?? []) {
    if (ctl.match === 'unit') {
      for (const s of row.requirements[0].scopes) runs.push(controlRun(ctl, {engine: s.engine, dpr: s.dpr, tier: s.tier}, row.requirements[0].cells));
    } else runs.push(controlRun(ctl));
  }
  if (row.special === 'db3') runs.push(...motionRuns(defs.motion));
  return combine(...runs);
}

// Small definitions: the production rows narrowed to one scope and a few cells, so every
// single mutation can be judged. The reduction law does not depend on population size.
function small() {
  const one = [{engine: 'chromium', dpr: 1, tier: 'refined'}];
  const narrow = req => ({...req, scopes: one, cells: req.predicate === 'monotonic' ? [V.groupId(S.PLANS.tr1[0])] : req.cells.slice(0, 1)});
  const rows = {};
  for (const [id, row] of Object.entries(V.ROWS)) {
    rows[id] = row.requirements ? {...row, requirements: row.requirements.map(narrow)} :
      row.special === 'surface' ? {...row, scopes: [{engine: 'chromium', dpr: 1}], cells: row.cells.slice(0, 1)} : row;
  }
  return {rows, motion: {phases: [0.314], engines: ['chromium'], anyOf: ['firefox'], preferences: ['reduce', 'no-preference']},
    identities};
}

// ---- Generated fail-closed test ---------------------------------------------------
const IDENTITY = ['cell', 'arm', 'repeat', 'file', 'pixelSha256', 'control', 'role', 'stage', 'predicate', 'kind'];
function corruptions(record) {
  const out = [];
  const swap = v => typeof v === 'number' ? v + 7 : v == null ? 'x' : typeof v === 'boolean' ? !v : String(v) + '~';
  for (const field of IDENTITY) if (Object.hasOwn(record, field) && !(record.kind === 'obs' && record.arm == null && field !== 'predicate')) {
    out.push([field, {...record, [field]: swap(record[field])}]);
  }
  for (const k of Object.keys(record.identities ?? {})) out.push(['identities.' + k, {...record, identities: {...record.identities, [k]: 'x'}}]);
  if (record.kind === 'capture') out.push(['admitted', {...record, admitted: false}]);
  if (record.predicate === 'registration') out.push(['value.maskSha256', {...record, value: {...record.value, maskSha256: 'x'}}]);
  if (record.kind === 'run') {
    for (const f of ['plan', 'engine', 'dpr', 'tier', 'control', 'style']) out.push(['request.' + f, {...record, request: {...record.request, [f]: swap(record.request[f])}}]);
    out.push(['expectedCells+', {...record, expectedCells: [...record.expectedCells, 'extra-cell']}]);
    if (record.expectedCells.length) out.push(['expectedCells-', {...record, expectedCells: record.expectedCells.slice(1)}]);
  }
  if (record.kind === 'session') out.push(['indexSha256', {...record, indexSha256: 'x'}]);
  if (record.kind === 'final') {
    out.push(['isolationFinalized', {...record, isolationFinalized: false}]);
    out.push(['network.ok', {...record, network: {...record.network, ok: !record.network.ok}}]);
    out.push(['network.allowedOffLoopback', {...record, network: {...record.network, allowedOffLoopback: record.network.allowedOffLoopback + 1}}]);
  }
  return out;
}
const renumber = records => {
  const next = new Map();
  return records.map(r => { const n = next.get(r.run) ?? 0; next.set(r.run, n + 1); return {...r, seq: n}; });
};
const good = (id, defs) => defs.rows[id].kind === 'measurement' ? 'RECORDED' : 'PASS';
// The test's own statement of which fields a row does not depend on. Everything else in
// IDENTITY and the run/session/final fields is load-bearing and must break a pass.
function harmless(id, defs, log, record, field) {
  const runRecord = log.find(r => r.kind === 'run' && r.run === record.run);
  const controlRun = Boolean(runRecord?.request.control);
  if (field === 'file' && record.kind === 'capture' && !log.some(r => r.kind === 'obs' && r.run === record.run &&
      r.cell === record.cell && r.arm === record.arm && r.repeat === record.repeat && r.file === record.file)) return true;
  if (field === 'indexSha256') return runRecord.request.control !== 'step-blend';
  if (id === 'F-NET') return field.startsWith('request.') || field.startsWith('network.') && record.network.allowedOffLoopback > 0;
  if (record.kind === 'run' && controlRun) {
    const ctl = (defs.rows[id].controls ?? []).find(c => c.seed === runRecord.request.control);
    if (ctl?.match === 'any') return ['request.plan', 'request.style', 'request.engine', 'request.dpr', 'request.tier'].includes(field);
    if (ctl?.match === 'unit') return ['request.plan', 'request.style'].includes(field);
  }
  return false;
}

const counts = {};
for (const id of Object.keys(V.ROWS)) {
  test(`R003F generated: ${id} never passes a log that lacks what it requires`, () => {
    const defs = small();
    const log = passing(id, defs);
    const verdict = records => rowOf(decide(records, defs), id).verdict;
    assert.equal(verdict(log), good(id, defs), JSON.stringify(rowOf(decide(log, defs), id).missing.slice(0, 3)));
    const c = counts[id] = {deletions: 0, renumberedDeletions: 0, corruptions: 0, truncations: 0, faults: 0};
    log.forEach((record, i) => {
      const without = log.filter((_, j) => j !== i);
      assert.notEqual(verdict(without), good(id, defs), `raw deletion of ${record.kind} #${i}`);
      c.deletions++;
      // A log that never had the record (renumbered). Only records the row does not need may go.
      const result = verdict(renumber(without));
      const needless = record.kind === 'obs' && ['outside', 'light', 'skyOnly', 'literal'].includes(record.predicate);
      if (!needless) assert.notEqual(result, good(id, defs), `renumbered deletion of ${record.kind} #${i} ${record.predicate ?? ''}`);
      c.renumberedDeletions++;
      for (const [field, changed] of corruptions(record)) {
        const mutated = log.map((r, j) => j === i ? changed : r);
        const out = verdict(mutated);
        if (!harmless(id, defs, log, record, field)) assert.notEqual(out, good(id, defs), `corrupt ${field} of ${record.kind} #${i}`);
        c.corruptions++;
      }
      const truncated = log.slice(0, i);
      assert.notEqual(verdict(truncated), good(id, defs), `truncated at ${i}`);
      c.truncations++;
      const faulted = renumber([...log.slice(0, i), {schema: L.SCHEMA, seq: 0, kind: 'fault', cause: 'error', message: 'x', cell: null, run: record.run}, ...log.slice(i)]);
      assert.notEqual(verdict(faulted), good(id, defs), `fault inserted at ${i}`);
      c.faults++;
    });
  });
}

test('R003F generated: every production row is satisfiable at full population, and a seeded regression fails it', () => {
  const defs = V.filed(identities);
  for (const id of Object.keys(V.ROWS)) {
    const log = passing(id, defs);
    const row = rowOf(decide(log, defs), id);
    assert.equal(row.verdict, good(id, defs), `${id}: ${JSON.stringify(row.missing.slice(0, 2))}`);
  }
});

// Seeded product regressions: each must FAIL its row (F-LEG has no owner threshold yet:
// its regression can only withhold RECORDED).
test('R003F generated: seeded product regressions fail every thresholded row', () => {
  const defs = small();
  const R = require('./r003f_rows.cjs');
  const replace = (log, predicate, value, which = 0) => {
    let n = -1;
    return log.map(r => r.kind === 'obs' && r.predicate === predicate && r.control == null && r.arm !== 'B0' && ++n === which ?
      {...r, value: typeof value === 'function' ? value(r.value) : value} : r);
  };
  // A product state with a near-new Moon whose consumed paint carries moonlight.
  const state = opacity => {
    const light = {eligible: false, reason: 'near-new', eligibility: 0, illumination: 0, beam: 0, cloudLight: 0, localStarWash: 0,
      localGlow: 0, halo: 0, corona: 0, paraselenae: 0};
    const stamp = {epochMinute: 1, minute: 1, context: 'c'};
    const geometry = {fresh: true, produced: stamp, expected: stamp, altitudeDeg: 20, phaseFraction: 0.01, light};
    return {presentable: true, sunAltitude: -20, mode: 'calendar', beam: '0', moon: {moonlightOpacity: opacity, lunarLight: light,
      currentGeometry: geometry, lastConsumed: {status: 'completed', fresh: true, observation: structuredClone(geometry)}}};
  };
  assert.equal(R.inv1(state(0), 'near-new').verdict, 'PASS');
  const cases = {
    'F-NET': () => combine(...netRuns()).map(r => r.kind === 'final' && r.run === 0 ? {...r, network: {ok: false, allowedOffLoopback: 1}} : r),
    'F-INV-1': () => passing('F-INV-1', defs).map(r => r.kind === 'obs' && r.predicate === 'inv1' && r.control == null && r.run === 0 ?
      {...r, value: R.inv1(state(0.4), 'near-new')} : r),
    'F-INV-2': () => replace(passing('F-INV-2', defs), 'inv2', {attribution: 'pending-baseline', outsidePixels: 1, skyPixels: [{x: 1, y: 1}]}),
    'F-INV-3': () => replace(passing('F-INV-3', defs), 'opacity', v => ({...v, peaks: 1, coincidentPeaks: 1})),
    'F-INV-4': () => replace(passing('F-INV-4', defs), 'blackMoon', {regionCount: 2, region: 'disc', blackRegions: ['disc']}),
    'F-INV-5': () => replace(passing('F-INV-5', defs), 'amended', v => ({...v, mutants: {...v.mutants, translation: 'PASS'}})),
    'F-DB': () => replace(passing('F-DB', defs), 'db1', {litL: 12, referenceLitL: 10, lowerLitL: null}),
    'F-TR-1': () => replace(passing('F-TR-1', defs), 'metrics', v => ({...v, litL: -100}), 5),
    'F-TR-2': () => combine(...motionRuns(defs.motion, ['B0', 'B4'], {armScore: scoreRun([0, 1, 2, 3, 7, 8].map((litL, i) => ({minute: 100 + i,
      altitude: [-3, -1.9, -1, 0, 1, 4][i], stable: true, litL, s: i, sha256: `f${i}`, surface: {visibleSource: 'refined-terrain',
        quality: 'empirical-adaptive'}, profileMode: 'calendar', light: {eligible: i > 0}, db2: {weightMatches: true, eligibilityMatches: true}})))})),
    'F-LEG-4': () => {
      const log = replace(passing('F-LEG-4', defs), 'cloud', {byteMatch: false, rgbaSha256: 'changed'});
      // B0 cloud witnesses on both repeats, byte-identical: the change is the candidate's.
      const extra = [];
      for (const repeat of [0, 1]) extra.push({kind: 'capture', cell: S.PLANS['leg-weather'][0].id, arm: 'B0', repeat, role: 'treatment',
        file: `B0-treatment-${repeat}.png`, pixelSha256: `chromium/1/refined/${S.PLANS['leg-weather'][0].id}/B0/${repeat}/treatment`,
        control: null, admitted: true, reason: null, stage: 'paired'},
      {kind: 'obs', cell: S.PLANS['leg-weather'][0].id, arm: 'B0', repeat, file: `B0-treatment-${repeat}.png`,
        pixelSha256: `chromium/1/refined/${S.PLANS['leg-weather'][0].id}/B0/${repeat}/treatment`, control: null, predicate: 'cloud',
        identities: {}, value: {byteMatch: true, rgbaSha256: 'cloud'}, stage: 'paired'});
      const at = log.findIndex(r => r.kind === 'cell-end');
      return renumber([...log.slice(0, at), ...extra.map(r => ({...r, schema: L.SCHEMA, run: 0})), ...log.slice(at)]);
    },
    'F-SURF': () => combine(...surfaceRuns(defs.rows['F-SURF'], ['B0', 'B4'], {delta: 1}))
  };
  for (const [id, make] of Object.entries(cases)) {
    const row = rowOf(decide(make(), defs), id);
    assert.equal(row.verdict, 'FAIL', `${id}: ${JSON.stringify(row.missing.slice(0, 2))}`);
  }
  const leg = replace(passing('F-LEG', defs), 'metrics', v => ({...v, dLitSky: null}));
  assert.notEqual(rowOf(decide(leg, defs), 'F-LEG').verdict, 'RECORDED');
});

test.after(() => {
  const total = Object.values(counts).reduce((sum, c) => sum + Object.values(c).reduce((a, b) => a + b, 0), 0);
  console.log('# generated cases ' + JSON.stringify({total, ...counts}));
});

// ---- Named regressions (ANDON diagnosis §2.2; round#finding) ----------------------
const cellA = 'f0.5-wax-a-20-clear';
function stillsLog({plan = 'd-all', arms = ['B0', 'B4'], control = null, final = true, each = () => {}, cells = [cellA]} = {}) {
  const b = run({plan, arms, control});
  for (const cell of cells) { b.cell(cell).setup(cell, {hidden: true}); each(b, cell); b.end(cell); }
  return final ? b.final() : b.records;
}

test('Family A (stop): every stop predicate stops on its first admitted nominal failure', () => {
  const cases = [
    ['3#1 forbidden moonlight stops', 'inv1', {forbidden: true, complete: true, light: {zero: false}}, 'F-INV-1'],
    ['6#1 DB2 failure stops', 'db2', {weightMatches: false, eligibilityMatches: true}, 'F-DB'],
    ['7#1 DB1 on repeat 1 stops', 'db1', {litL: 13, referenceLitL: 10, lowerLitL: 9}, 'F-DB'],
    ['9#1 black Moon stops', 'blackMoon', {regionCount: 1, region: 'disc', blackRegions: ['disc']}, 'F-INV-4'],
    ['opacity coincidence stops', 'opacity', {...PASSING.opacity, peaks: 1, coincidentPeaks: 1}, 'F-INV-3']
  ];
  for (const [name, predicate, value, row] of cases) {
    const log = stillsLog({final: false, each: (b, cell) => unit(b, cell, 'B4', 1, predicate, value)});
    const stop = V.stop(log);
    assert.equal(stop?.row, row, name);
    assert.equal(stop.repeat, 1, name);
    // The same failure in a seeded CONTROL arm is sensitivity evidence, not a stop.
    const seeded = stillsLog({final: false, arms: ['B0', 'CONTROL'], control: 'x',
      each: (b, cell) => unit(b, cell, 'CONTROL', 1, predicate, value)});
    assert.equal(V.stop(seeded), null, name + ' (seeded)');
  }
  // 4#2: the first of two confirmed stops is the one reported.
  const two = stillsLog({final: false, each: (b, cell) => {
    unit(b, cell, 'B4', 0, 'db2', {weightMatches: false, eligibilityMatches: true});
    unit(b, cell, 'B4', 1, 'inv1', {forbidden: true, complete: true, light: {}});
  }});
  assert.equal(V.stop(two).predicate, 'db2');
  // 5#1-style: a FAIL without a hidden-sky coincidence is a row failure but not an opacity stop.
  const noCoincidence = stillsLog({final: false, each: (b, cell) => unit(b, cell, 'B4', 0, 'opacity', {...PASSING.opacity, peaks: 1})});
  assert.equal(V.stop(noCoincidence), null);
});

test('Family A 8#1 / 5#3: outside and cloud changes stop only against stable B0 repeats', () => {
  const sky = (b0second) => stillsLog({final: false, each: (b, cell) => {
    unit(b, cell, 'B0', 0, 'b0repeat');
    unit(b, cell, 'B4', 0, 'inv2', {attribution: 'pending-baseline', outsidePixels: 1, skyPixels: [{}]});
    if (b0second != null) unit(b, cell, 'B0', 1, 'b0repeat', {outsidePixels: b0second});
  }});
  assert.deepEqual(V.attribution(sky(null), cellA), {pending: true, unconfirmed: false});
  assert.equal(V.stop(sky(null)), null);
  assert.equal(V.stop(sky(0)).row, 'F-INV-2');
  assert.equal(V.stop(sky(3)), null);
  assert.deepEqual(V.attribution(sky(3), cellA), {pending: false, unconfirmed: true});
  // 9#2: a foreground (prayer text) change is never attributed to the sky.
  const foreground = stillsLog({final: false, each: (b, cell) => {
    unit(b, cell, 'B0', 0, 'b0repeat'); unit(b, cell, 'B0', 1, 'b0repeat');
    unit(b, cell, 'B4', 0, 'inv2', {attribution: 'foreground-unresolved', outsidePixels: 1, skyPixels: []});
  }});
  assert.equal(V.stop(foreground), null);
  assert.notEqual(rowOf(decide(foreground), 'F-INV-2').verdict, 'FAIL');
  const cloud = stable => stillsLog({plan: 'leg-weather', final: false, cells: [S.PLANS['leg-weather'][0].id], each: (b, cell) => {
    unit(b, cell, 'B0', 0, 'cloud', {byteMatch: true, rgbaSha256: 'a'});
    unit(b, cell, 'B4', 0, 'cloud', {byteMatch: false, rgbaSha256: 'b'});
    unit(b, cell, 'B0', 1, 'cloud', {byteMatch: true, rgbaSha256: stable ? 'a' : 'c'});
  }});
  assert.equal(V.stop(cloud(true)).row, 'F-LEG-4');
  assert.equal(V.stop(cloud(false)), null);
});

test('Family A/B 9#4, 8#3, 5#6, 2#3: DB3 and motion keep measured violations with missing minutes or endpoints', () => {
  const frames = (levels, drop = []) => levels.map((litL, i) => ({minute: 100 + i, altitude: [-3, -1.9, -1, 0, 1, 4][i], stable: true,
    litL, s: i, sha256: `f${i}`, surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'}, profileMode: 'calendar',
    light: {eligible: i > 0}, db2: {weightMatches: true, eligibilityMatches: true}})).filter((_, i) => !drop.includes(i));
  const base = scoreRun(frames([0, 1, 2, 3, 4, 5]));
  assert.equal(V.compareDb3(base, scoreRun(frames([0, 1, 2, 3, 7, 8], [0]))), 'FAIL', '9#4 no pre-onset');
  assert.equal(V.compareDb3(base, scoreRun(frames([0, 1, 2, 3, 7, 8], [2]))), 'FAIL', '8#3 interior gap');
  assert.equal(V.compareDb3(base, scoreRun(frames([0, 1, 2, 3, 7, 8], [5]))), 'FAIL', 'no physical endpoint');
  assert.equal(V.compareDb3(base, scoreRun(frames([0, 1, 2, 3, 4, 5], [2]))), 'INCONCLUSIVE', 'gap without excess');
  // 2#3: a Moon that never brightens cannot pass F-TR-2.
  const flat = scoreRun(frames([0, 0, 0, 0, 0, 0]));
  assert.notEqual(V.compareRuns(base, flat), 'PASS');
  // 5#6: a DB2 failure in a clip without its physical endpoint still fails co-onset.
  const truncated = frames([0, 1, 2, 3, 4, 5], [5]).map((f, i) => i === 2 ? {...f, db2: {weightMatches: false, eligibilityMatches: true}} : f);
  assert.equal(scoreRun(truncated).coOnset, 'FAIL');
  // A nominal DB3 failure in a tr2 log stops and fails F-DB.
  const b = run({plan: 'tr2', motion: 'reduce'}).cell('motion-0.314', null);
  b.obs('motion-0.314', 'B0', null, 'motion-run', {...base, sha256: 'stock'}, {stage: 'run'});
  b.obs('motion-0.314', 'B4', null, 'motion-run', {...scoreRun(frames([0, 1, 2, 3, 7, 8], [0])), sha256: 'o'}, {stage: 'run'});
  const log = b.end('motion-0.314').final();
  assert.equal(V.stop(log).predicate, 'db3');
  assert.equal(rowOf(decide(log), 'F-DB').verdict, 'FAIL');
  assert.equal(rowOf(decide(log), 'F-TR-2').verdict, 'FAIL');
});

test('Family B: partial or missing evidence never passes and never erases a failure', () => {
  const defs = small();
  // 1#3: a DB2 failure next to otherwise complete evidence fails the row.
  const db = passing('F-DB', defs).map(r => r.kind === 'obs' && r.predicate === 'db2' && r.arm === 'B4' && r.repeat === 1 ?
    {...r, value: {weightMatches: false, eligibilityMatches: true}} : r);
  assert.equal(rowOf(decide(db, defs), 'F-DB').verdict, 'FAIL');
  // 2#4: input order cannot erase an opacity failure.
  const runs = [stillsLog({each: (b, c) => unit(b, c, 'B4', 0, 'opacity', {...PASSING.opacity, peaks: 1})}), stillsLog({each: (b, c) => unit(b, c, 'B4', 0, 'opacity')})];
  assert.equal(rowOf(decide(combine(...runs)), 'F-INV-3').verdict, 'FAIL');
  assert.equal(rowOf(decide(combine(...runs.reverse())), 'F-INV-3').verdict, 'FAIL');
  // 2#5, 3#6: a missing repeat, or a run limited by --only, leaves the population incomplete.
  const leg = passing('F-LEG', defs);
  const lacking = renumber(leg.filter(r => !(r.kind === 'obs' && r.predicate === 'metrics' && r.repeat === 1 && r.arm === 'B4')));
  assert.equal(rowOf(decide(lacking, defs), 'F-LEG').verdict, 'INCOMPLETE');
  assert.equal(rowOf(decide(stillsLog({each: (b, c) => { unit(b, c, 'B0', 0, 'metrics'); unit(b, c, 'B0', 1, 'metrics'); }})), 'F-LEG').verdict,
    'INCOMPLETE');
  // 3#7: a motion failure under one preference fails while the other is absent.
  const one = motionRuns({phases: [0.314], engines: ['chromium'], anyOf: [], preferences: ['reduce']}, ['B0', 'B4'], {armScore:
    scoreRun([0, 1, 2, 3, 7, 8].map((litL, i) => ({minute: 100 + i, altitude: [-3, -1.9, -1, 0, 1, 4][i], stable: true, litL, s: i,
      surface: {visibleSource: 'refined-terrain', quality: 'empirical-adaptive'}, profileMode: 'calendar', light: {eligible: i > 0},
      db2: {weightMatches: true, eligibilityMatches: true}})))});
  assert.equal(rowOf(decide(combine(one[0])), 'F-TR-2').verdict, 'FAIL');
  // 4#5: an empty opacity mask is a missing measurement, not an absent row.
  const empty = rowOf(decide(stillsLog({each: (b, c) => unit(b, c, 'B4', 0, 'opacity', {empty: true})})), 'F-INV-3');
  assert.equal(empty.verdict, 'INCOMPLETE');
  assert.ok(empty.missing.some(m => m.arm === 'B4' && /INCONCLUSIVE/.test(m.reason)));
  // 5#2: opacity cannot pass with scopes missing.
  assert.equal(rowOf(decide(passing('F-INV-3', small())), 'F-INV-3').verdict, 'INCOMPLETE');
  // 5#5: forbidden light under an unexpected guard still fails.
  assert.equal(V.OUTCOME.inv1({forbidden: true, complete: false, reasonMatches: false}), 'FAIL');
  // 6#7, 7#4: one missing crossing cannot hide a measured mean or maximum violation.
  assert.equal(V.OUTCOME.inv5({samples: 1, missingSamples: 1, max: 1, minimumMean: 0.5}), 'FAIL');
  assert.equal(V.OUTCOME.inv5({samples: 1, missingSamples: 1, max: 2, minimumMean: 0.1}), 'FAIL');
  assert.equal(V.OUTCOME.inv5({samples: 2, missingSamples: 1, max: 0.2, minimumMean: 0.1}), 'INCONCLUSIVE');
  // 7#2: DB3 and opacity-control failures reach the overall status.
  // 8#2: DB1 fails on its available upper bound with the floor missing, and on the floor alone.
  assert.equal(V.OUTCOME.db1({litL: 11, referenceLitL: 10, lowerLitL: null}), 'FAIL');
  assert.equal(V.OUTCOME.db1({litL: 8, referenceLitL: null, lowerLitL: 9}), 'FAIL');
  assert.equal(V.OUTCOME.db1({litL: 10, referenceLitL: 10, lowerLitL: null}), 'INCONCLUSIVE');
  // 8#5: a failed amended qualification fails F-INV-4.
  const amended = passing('F-INV-4', defs).map(r => r.kind === 'obs' && r.predicate === 'amended' && r.repeat === 0 ?
    {...r, value: {...r.value, mutants: {...r.value.mutants, blur: 'PASS'}}} : r);
  assert.equal(rowOf(decide(amended, defs), 'F-INV-4').verdict, 'FAIL');
  // 9#3: an admitted reversal in a partial strip fails F-TR-1 and reaches the overall status.
  const b = run({plan: 'tr1', arms: ['B0']});
  for (const c of S.PLANS.tr1.filter(c => c.f === 0.08 && [1, 2].includes(c.alt))) {
    b.cell(c.id).setup(c.id);
    for (const repeat of [0, 1]) unit(b, c.id, 'B0', repeat, 'metrics', {...PASSING.metrics, litL: c.alt === 1 ? 10 : 9});
    b.end(c.id);
  }
  const reversal = decide(b.final());
  assert.equal(rowOf(reversal, 'F-TR-1').verdict, 'FAIL');
  assert.equal(reversal.status, 'FAIL');
});

test('Family B 9#6: claimed cells cannot stand in for cell records', () => {
  // There is no claimed-cells list: cells exist only as cell/cell-end records.
  const ids = S.PLANS['leg-half-full'].map(c => c.id);
  const b = run({plan: 'leg-half-full', expected: ids});
  const result = decide(b.final());
  assert.equal(result.status, 'INCOMPLETE');
  assert.deepEqual(result.runs[0].missingCells, ids);
  assert.equal(result.runs[0].usable, false);
  assert.equal(rowOf(result, 'F-LEG').verdict, 'INCOMPLETE');
});

test('Family C (controls): a control credits only when its prescribed seed discriminated', () => {
  const defs = small();
  // 3#5, 6#6, 8#4: a surviving seed fails its row.
  const leak = passing('F-INV-3', defs).map(r => r.kind === 'obs' && r.predicate === 'opacity' && r.control === 'leaky-coverage' && r.repeat === 0 ?
    {...r, value: PASSING.opacity} : r);
  assert.equal(rowOf(decide(leak, defs), 'F-INV-3').verdict, 'FAIL');
  const surf = combine(...surfaceRuns(defs.rows['F-SURF'], ['B0', 'B4'], {intervention: {bytesEqualB0: false, g: 0.4, g0: 0.2}}));
  assert.match(JSON.stringify(rowOf(decide(surf, defs), 'F-SURF').missing), /worker-only/);
  const step = passing('F-TR-2', defs).map(r => r.kind === 'obs' && r.predicate === 'motion-run' && r.arm === 'CONTROL' ?
    {...r, value: {...motionRuns(defs.motion)[0].find(x => x.predicate === 'motion-run' && x.arm === 'B0').value, sha256: 'seed-overlay'}} : r);
  assert.equal(rowOf(decide(step, defs), 'F-TR-2').verdict, 'FAIL');
  // 5#1: a leak-seed failure with no hidden-sky coincidence does not qualify.
  const unrelated = passing('F-INV-3', defs).map(r => r.kind === 'obs' && r.predicate === 'opacity' && r.control === 'leaky-coverage' ?
    {...r, value: {...PASSING.opacity, peaks: 1, coincidentPeaks: 0}} : r);
  assert.equal(rowOf(decide(unrelated, defs), 'F-INV-3').verdict, 'INCOMPLETE');
  // 1#2: a control capture that failed its own admission does not discriminate.
  const unadmitted = passing('F-INV-1', defs).map(r => r.kind === 'capture' && r.control === 'forced-light' ? {...r, admitted: false} : r);
  assert.equal(rowOf(decide(unadmitted, defs), 'F-INV-1').verdict, 'INCOMPLETE');
  // 9#5: a B6 step-blend arm (wrong seed identity) cannot stand in for the B0-derived control.
  const b6 = passing('F-TR-2', defs).map(r => r.kind === 'obs' && r.predicate === 'motion-run' && r.arm === 'CONTROL' ?
    {...r, value: {...r.value, sha256: 'b6-seed'}} : r);
  const row = rowOf(decide(b6, defs), 'F-TR-2');
  assert.equal(row.verdict, 'INCOMPLETE');
  assert.match(JSON.stringify(row.missing), /step-blend/);
  // 2#6: an amended mutant that survives fails qualification; an undefined one is not a pass.
  assert.equal(V.OUTCOME.amended4({inv4c: PASSING.amended.inv4c, mutants: {floor: 'FAIL', earthshine: 'PASS'}}), 'FAIL');
  assert.equal(V.OUTCOME.amended4({inv4c: PASSING.amended.inv4c, mutants: {floor: 'FAIL', earthshine: 'INCONCLUSIVE'}}), 'INCONCLUSIVE');
});

test('Family D (verdict-relevant admission): identities must reconcile', () => {
  // 4#1: a treatment paired with a B0 that failed its own registration is not admitted.
  const log = stillsLog({each: (b, c) => {
    b.capture(c, 'B0', 0, {admitted: false, reason: 'registration'});
    b.capture(c, 'B4', 0).capture(c, 'B4', 0, {stage: 'paired'});
    b.obs(c, 'B4', 0, 'inv2', PASSING.inv2, {stage: 'paired', identities: {pairedB0: b.sha(c, 'B0', 0)}});
  }});
  const fold = V.fold(log).get(0);
  assert.match(fold.obs.find(o => o.predicate === 'inv2').why, /paired B0/);
  // 3#8: a zero-moonlight +20° comparator is not a passing physical control.
  assert.equal(V.OUTCOME.physicalControl({mode: 'physical', eligible: true, moonlightOpacity: 0}, true), 'FAIL');
  // 7#3 (S2): a byte-identical initial intervention needs no worker-only seed.
  assert.equal(rowOf(decide(combine(...surfaceRuns(small().rows['F-SURF']))), 'F-SURF').verdict, 'INCOMPLETE');
  assert.equal(rowOf(decide(combine(...surfaceRuns(small().rows['F-SURF'])), small()), 'F-SURF').verdict, 'PASS');
});

test('Family E (faults): failures persist through faults; faults withhold every pass', () => {
  // 6#3: a page-close error after a forbidden-light frame keeps the FAIL.
  const b = run({plan: 'd-all'}).cell(cellA).setup(cellA);
  unit(b, cellA, 'B4', 0, 'inv1', {forbidden: true, complete: true, light: {}});
  b.fault('cleanup', 'page close refused', cellA).end(cellA);
  const log = b.final();
  assert.equal(V.stop(log).row, 'F-INV-1');
  assert.equal(rowOf(decide(log), 'F-INV-1').verdict, 'FAIL');
  // 1#8: an interrupted run (no final record) still reports the failure it measured.
  const interrupted = log.filter(r => r.kind !== 'final');
  assert.equal(rowOf(decide(interrupted), 'F-INV-1').verdict, 'FAIL');
  assert.equal(V.disposition(interrupted), 'andon');
  // A truncated last line reads back as a fault record, not as silence.
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r003f-log-'));
  try {
    fs.writeFileSync(path.join(dir, L.FILE), log.map(r => JSON.stringify(r)).join('\n') + '\n{"schema":"r003f-log/1","seq":');
    const read = L.read(dir);
    assert.equal(read.at(-1).cause, 'truncated-log');
    assert.equal(decide(read).status, 'FAIL');
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
  // 5#4: a failed session close leaves the run unfinalized: no pass, no invented failure.
  const closeFailed = stillsLog({each: (b2, c) => unit(b2, c, 'B4', 0, 'inv1')});
  closeFailed[closeFailed.length - 1] = {...closeFailed.at(-1), isolationFinalized: false};
  const result = decide(closeFailed);
  assert.equal(result.status, 'INCOMPLETE');
  assert.ok(result.rows.every(r => r.verdict !== 'FAIL'));
});

test('Log: append-only, schema-checked, fsynced lines with sequence numbers', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r003f-log-'));
  try {
    const log = L.open(dir);
    log.append('run', {request: {}, expectedCells: [], measurementSha256: 'x'});
    assert.throws(() => log.append('obs', {cell: 'c'}), /lacks/);
    assert.throws(() => log.append('mystery', {}), /unknown/);
    const record = log.append('fault', {cause: 'timeout', message: 'm', cell: null});
    assert.equal(record.seq, 1);
    assert.throws(() => { log.records()[0].kind = 'x'; }, TypeError);
    log.close();
    assert.throws(() => L.open(dir), /EEXIST/);
    assert.deepEqual(L.read(dir).map(r => r.seq), [0, 1]);
  } finally { fs.rmSync(dir, {recursive: true, force: true}); }
});

test('Scattered verdict sites are gone from the controller, scorers and reporter', () => {
  for (const file of ['r003f_run.cjs', 'r003f_rows.cjs', 'r003f_report.cjs', 'r003f_motion.cjs', 'r003f_criteria.cjs']) {
    const source = fs.readFileSync(path.join(__dirname, file), 'utf8');
    assert.doesNotMatch(source, /stopFor|opacityStop|cloudStop|=> pass == null \? 'INCONCLUSIVE'|'RECORDED'|'COMPARABLE'/, file);
  }
});

// ---- Reporter over logs -------------------------------------------------------------
test('Reporter: runs measured by different tool sources cannot be RECORDED together', () => {
  const one = stillsLog({each: (b, c) => unit(b, c, 'B0', 0, 'metrics')});
  const other = one.map(r => r.kind === 'run' ? {...r, measurementSha256: 'c'.repeat(64)} : r);
  const result = decide(combine(one, other));
  assert.ok(result.problems.includes('runs used different measurement sources'));
  assert.notEqual(result.status, 'RECORDED');
});

test('Reporter: owner strips bind the +20° slot to a matched physical control with measured moonlight', () => {
  const {ownerStrips} = require('./r003f_report.cjs');
  for (const scene of S.PLANS['leg-weather'].filter(c => c.f === 0.314 && (c.wxName === 'fog' || c.instant === S.TWILIGHT))) {
    const parent = run({plan: 'leg-weather', arms: ['B0']}).cell(scene.id).setup(scene.id);
    unit(parent, scene.id, 'B0', 0, 'metrics');
    const physical = (target, light) => {
      const b = run({plan: 'physical', arms: ['B0']}).cell(target.id, target).setup(target.id);
      unit(b, target.id, 'B0', 0, 'metrics');
      b.obs(target.id, 'B0', 0, 'light', light, {stage: 'paired'});
      return b.end(target.id).final();
    };
    const lit = {displayMode: 'physical', eligible: true, moonlightOpacity: 0.3};
    const strip = runs => ownerStrips(runs.map(records => ({dir: '', records}))).find(s => s.cell === scene.id &&
      s.engine === 'chromium' && s.dpr === 1);
    const parentLog = parent.end(scene.id).final();
    const clear = S.PLANS.physical.find(c => c.f === scene.f && c.wax === scene.wax && c.instant === S.NIGHT && c.wxName === 'clear');
    const matched = S.PLANS.physical.find(c => c.f === scene.f && c.wax === scene.wax && c.wxName === scene.wxName &&
      c.instant === scene.instant && c.comparisonScope === 'stills');
    assert.ok(strip([parentLog, physical(clear, lit)]).missing.includes('+20° physical'));
    assert.equal(strip([parentLog, physical(matched, lit)]).entries.at(-1).sample.cell, matched.id);
    assert.ok(!strip([parentLog]).missing.includes('B0'));
    assert.ok(strip([parentLog]).missing.includes('REF') === false && strip([parentLog]).missing.includes('B4'));
  }
  // 3#8: the owner scene's +20° control needs measured moonlight; zero cannot fill the slot.
  const owner = S.PLANS.owner[0];
  const parent = run({plan: 'owner', arms: ['B0']}).cell(owner.id).setup(owner.id);
  unit(parent, owner.id, 'B0', 0, 'metrics');
  const parentLog = parent.end(owner.id).final();
  const control = moonlightOpacity => {
    const b = run({plan: 'owner-physical-control', arms: ['B0']}).cell('owner-alt20', owner).setup('owner-alt20');
    unit(b, 'owner-alt20', 'B0', 0, 'metrics');
    b.obs('owner-alt20', 'B0', 0, 'light', {displayMode: 'physical', eligible: true, moonlightOpacity}, {stage: 'paired'});
    return b.end('owner-alt20').final();
  };
  const slot = log => ownerStrips([parentLog, log].map(records => ({dir: '', records})))
    .find(s => s.cell === owner.id && s.engine === 'chromium' && s.dpr === 1);
  assert.ok(slot(control(0)).missing.includes('+20° physical'));
  assert.equal(slot(control(0)).physicalControls[0].verdict, 'FAIL');
  assert.ok(!slot(control(0.2)).missing.includes('+20° physical'));
});

test('Reporter: the private sheet reuses one verified local PNG and refuses a changed one', t => {
  const {spawnSync} = require('node:child_process');
  const dir = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), 'r003f-sheet-'));
  t.after(() => fs.rmSync(dir, {recursive: true, force: true}));
  const scene = S.PLANS['d-all'].find(c => c.f === 0.85);
  const image = fs.readFileSync('docs/moon/evidence/post-horizon/moon-http/opacity-control-restored.png');
  const sha = require('./r003f_variants.cjs').sha(image);
  const b = run({plan: 'd-all', arms: ['B0']}).cell(scene.id);
  const push = (kind, body) => b.records.push({schema: L.SCHEMA, seq: b.records.length, kind, ...body});
  push('capture', {cell: scene.id, arm: 'B0', repeat: null, role: 'REF', file: 'frame.png', pixelSha256: sha, control: null,
    admitted: true, reason: null, stage: 'frame'});
  push('obs', {cell: scene.id, arm: null, repeat: null, file: null, pixelSha256: null, control: null, predicate: 'registration',
    identities: {}, value: {maskSha256: 'm'}, stage: 'frame'});
  for (const stage of ['frame', 'paired']) push('capture', {cell: scene.id, arm: 'B0', repeat: 0, role: 'treatment', file: 'frame.png',
    pixelSha256: sha, control: null, admitted: true, reason: null, stage});
  push('obs', {cell: scene.id, arm: 'B0', repeat: 0, file: 'frame.png', pixelSha256: sha, control: null, predicate: 'metrics',
    identities: {reference: sha, mask: 'm', pairedB0: sha}, value: PASSING.metrics, stage: 'paired'});
  const records = b.end(scene.id).final();
  fs.writeFileSync(path.join(dir, L.FILE), records.map(r => JSON.stringify(r)).join('\n') + '\n');
  fs.mkdirSync(path.join(dir, scene.id));
  fs.writeFileSync(path.join(dir, scene.id, 'frame.png'), image);
  const report = destination => spawnSync(process.execPath, [path.join(__dirname, 'r003f_report.cjs'), '--sheet', '--out', destination, dir],
    {encoding: 'utf8'});
  const out = path.join(dir, 'private');
  const result = report(out);
  assert.equal(result.status, 0, result.stderr);
  const html = fs.readFileSync(path.join(out, 'private-sheet.html'), 'utf8');
  assert.ok(html.length < image.length && !html.includes('base64,'));
  assert.equal([...html.matchAll(new RegExp(`src="images/${sha}\.png"`, 'g'))].length, 4);
  assert.deepEqual(fs.readdirSync(path.join(out, 'images')), [sha + '.png']);
  const comparison = JSON.parse(fs.readFileSync(path.join(out, 'comparison.json'), 'utf8'));
  assert.equal(comparison.runs[0].usable, true);
  fs.writeFileSync(path.join(dir, scene.id, 'frame.png'), 'changed');
  const corrupt = report(path.join(dir, 'corrupt'));
  assert.equal(corrupt.status, 1);
  assert.match(corrupt.stderr, /capture digest mismatch/);
});

test('F-SURF (7#3 S2 sibling): an equal-gain tone cue keeps the nominal 0.5 L* bound and needs no worker-only seed', () => {
  const defs = small();
  const tone = {bytesEqualB0: false, g: 0.66, g0: 0.66};
  const row = delta => rowOf(decide(combine(...surfaceRuns(defs.rows['F-SURF'], ['B0', 'B4+T'], {delta, intervention: tone})), defs),
    'F-SURF');
  assert.equal(row(0.5).verdict, 'PASS');
  assert.equal(row(0.501).verdict, 'FAIL');
  assert.equal(V.interventionApplicability(-20, tone, 'B4+T'), 'tone-only');
  assert.equal(V.interventionApplicability(-20, tone, 'B4'), 'unknown');
});

test('F-SURF 6#6, 7#3: the real kernel gain identity decides whether a matched worker-only seed is required', async () => {
  const real = await require('./r003f_gain.cjs').verify({sizes: [160]});
  const base = small();
  const at = (f, wax) => {
    const scene = S.PLANS['d-all'].find(c => c.f === f && c.wax === wax);
    const row = {...base.rows['F-SURF'], cells: [scene.id], from: ['d-all']};
    const {rules} = real.rows.find(r => r.f === f && r.waxing === Boolean(wax));
    const intervention = {g0: rules.B0.g, g: rules.B4.g, bytesEqualB0: rules.B4.bytesEqualB0};
    return {defs: {...base, rows: {'F-SURF': row}}, row, intervention};
  };
  // Seeded runs: B0 runs unmodified; the treatment arm carries the worker-only seed.
  const seed = (row, delta, {mask, repeats = row.repeats, version = '148'} = {}) => row.scopes.flatMap(s => ['refined', 'initial'].map(tier => {
    const b = run({plan: row.from[0], engine: s.engine, dpr: s.dpr, tier, arms: ['B0', 'CONTROL'], control: 'worker-only', version});
    const [cell] = row.cells;
    b.cell(cell).setup(cell);
    for (const repeat of repeats) {
      unit(b, cell, 'CONTROL', repeat, 'metrics', {...PASSING.metrics, litL: 10 + (tier === 'refined' ? delta : 0)});
    }
    const records = b.end(cell).final();
    return mask ? records.map(r => r.predicate === 'registration' ? {...r, value: {maskSha256: mask}} : r) : records;
  }));
  const verdict = (defs, ...runs) => rowOf(decide(combine(...runs.flat()), defs), 'F-SURF');
  // B4 is the nominal arm; the seed pairs with it by scene, scope, build, repeat, mask and initial surface.
  const {defs, row, intervention} = at(0.99, 1);
  assert.ok(intervention.g > intervention.g0, 'full phase raises the gain');
  const nominal = surfaceRuns(row, ['B0', 'B4'], {intervention});
  const asB4 = runs => runs.map(records => records.map(r => r.arm === 'CONTROL' ? {...r, arm: 'B4'} : r)
    .map(r => r.kind === 'run' ? {...r, request: {...r.request, arms: ['B0', 'B4']}} : r));
  assert.match(JSON.stringify(verdict(defs, nominal).missing), /worker-only/);
  assert.equal(verdict(defs, nominal, asB4(seed(row, 0))).verdict, 'FAIL', 'a surviving seed fails the row');
  assert.equal(verdict(defs, nominal, asB4(seed(row, 1))).verdict, 'PASS');
  assert.equal(verdict(defs, nominal, asB4(seed(row, 1, {mask: 'other'}))).verdict, 'INCOMPLETE');
  assert.equal(verdict(defs, nominal, asB4(seed(row, 1, {repeats: [0]}))).verdict, 'INCOMPLETE');
  assert.equal(verdict(defs, nominal, asB4(seed(row, 1, {version: 'another-build'}))).verdict, 'INCOMPLETE');
  // Repeats split across acquisitions cannot qualify the seed.
  const split = [0, 1].flatMap(r => asB4(seed(row, 1, {repeats: [r]})));
  assert.equal(verdict(defs, nominal, split).verdict, 'INCOMPLETE');
  // At the thin crescent the real kernel leaves B4 byte-identical: no seed is needed, but the witness is.
  for (const wax of [0, 1]) {
    const thin = at(0.04, wax);
    assert.equal(thin.intervention.bytesEqualB0, true);
    assert.equal(verdict(thin.defs, surfaceRuns(thin.row, ['B0', 'B4'], {intervention: thin.intervention})).verdict, 'PASS');
    const unwitnessed = surfaceRuns(thin.row, ['B0', 'B4'], {intervention: thin.intervention})
      .map(records => records.filter(r => r.predicate !== 'initialIntervention'));
    assert.equal(verdict(thin.defs, unwitnessed.map(renumber)).verdict, 'INCOMPLETE');
  }
});
