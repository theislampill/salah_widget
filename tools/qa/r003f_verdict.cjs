'use strict';

// R003F verdict module: the ONLY place that decides an outcome, a row verdict, the
// overall verdict or a stop (docs/state-contracts/R003F.md §6). It is a pure function
// of (filed row definitions, results log). The controller, scorers and reporter call
// it; none of them decides on its own.
//
// THREAT MODEL. The tools must never return a false affirmative (PASS, RECORDED, a
// credited control) and never lose a measured failure under:
//   - an honest operator following the documented recipe, including a mistyped or
//     conflicting documented option;
//   - real product bytes, and every product outcome the tools exist to detect (forbidden
//     light, a black or transparent disc, a sky or cloud change, a blend violation, a
//     reversal, a surviving seed);
//   - plausible regressions of the product under test;
//   - process faults: timeout, crash, interrupt, page-close or session-close error,
//     partial or truncated output, a missing file.
// OUT of scope, recorded as named known limits and not guarded ad hoc (R003F.md §6.4):
//   - K1 a hand-forged or hand-edited log (any record can be fabricated; nothing here
//     authenticates records);
//   - K2 files swapped or rewritten by a concurrent writer during a run or report;
//   - K3 contrived DOM/CSS spellings that hide prayer paint from the clean-sky callback;
//   - K4 a deliberately inconsistent producer (a scorer edited to emit contradictory
//     numbers and verdicts).
//
// REDUCTION LAW (fail-closed by construction).
//   1. An observation is admitted only if its capture is admitted at its stage, it agrees
//      with the capture's pixel identity, and every identity it cites (paired B0, REF,
//      mask, Moon-hidden witness) is an admitted record of the same run and cell.
//   2. Any admitted nominal FAIL makes its row FAIL, whatever else is missing; nothing
//      later can downgrade it. A failure measured in an interrupted run still counts.
//      Only a run with a confirmed isolation escape has its observations set aside, and
//      that escape is itself an F-NET FAIL.
//   3. PASS (or RECORDED, for rows with no owner threshold yet) requires every unit of
//      the row's required population, derived from the filed plan and scopes, to have an
//      admitted nominal observation with a passing (or finite) outcome, from a finalized
//      run with no fault and a completed cell; plus every required control discriminating
//      with its prescribed seed identity. Anything else is INCOMPLETE and names what is
//      missing.
//   4. A control that survives (its seeded observation passes) is a row FAIL.
//   5. Stop: the first admitted nominal observation on a stop predicate that fails.
const S = require('./r003f_scenes.cjs');

const verdict = pass => pass == null ? 'INCONCLUSIVE' : pass ? 'PASS' : 'FAIL';
const finite = (...xs) => xs.every(Number.isFinite);

function qualify(nominal, controls, refSelf = 0) {
  if (nominal === 'FAIL' || controls.includes('PASS') || (refSelf != null && refSelf !== 0)) return 'FAIL';
  return nominal === 'PASS' && controls.every(control => control === 'FAIL') && refSelf === 0 ? 'PASS' : 'INCONCLUSIVE';
}

// Per-observation outcomes. Every threshold in the R003F tools lives here. Each takes
// the measurement record a scorer wrote and is re-evaluated by decide(); a stored
// `verdict` field is display only.
const OUTCOME = {
  inv1: v => verdict(v.forbidden ? false : v.complete ? v.light?.zero === true && v.reasonMatches === true : null),
  db2: v => verdict(v.weightMatches && v.eligibilityMatches),
  db1(v) {
    const upper = finite(v.litL, v.referenceLitL) ? v.litL <= v.referenceLitL + 0.5 : null;
    const lower = finite(v.litL, v.lowerLitL) ? v.litL >= v.lowerLitL - 0.5 : null;
    return verdict(upper === false || lower === false ? false : upper && lower ? true : null);
  },
  blackMoon: v => v.region ? 'FAIL' : v.regionCount > 0 && v.blackRegions?.length === 0 ? 'PASS' : 'INCONCLUSIVE',
  opacity(v) {
    if (v.empty) return 'INCONCLUSIVE';
    const comparable = finite(v.candidateRatio, v.referenceRatio);
    if (v.peaks > 0 || comparable && v.candidateRatio > v.referenceRatio) return 'FAIL';
    return verdict(!v.hiddenWitness || !(v.hiddenSkyPeaks > 0) || !comparable ? null : true);
  },
  inv2: v => v.attribution === 'unregistered-image' ? 'INCONCLUSIVE' : v.outsidePixels === 0 ? 'PASS' : 'INCONCLUSIVE',
  b0repeat: v => v.outsidePixels === 0 ? 'PASS' : 'INCONCLUSIVE',
  cloud: v => v.byteMatch === true ? 'PASS' : 'INCONCLUSIVE',
  inv4(v) {
    const terrain = v.ratio == null ? null : Math.abs(v.ratio - 1) <= 0.1;
    const dark = v.compareDark ? v.darkLsd >= v.baselineDarkLsd : null;
    return verdict(terrain === false || dark === false ? false : terrain && dark ? true : null);
  },
  inv5: v => verdict(v.max > 1 || v.minimumMean > 0.25 ? false : v.samples > 0 && v.missingSamples === 0 ? true : null),
  floorDetected: v => verdict(v.floorReduction == null ? null : v.floorReduction > 0.1 && v.floorVerdict === 'FAIL'),
  gammaDetected: v => verdict(v.max == null ? null : v.max > 0.5),
  skyOnly: v => verdict(Number.isFinite(v.raw) ? Math.abs(v.raw) <= 1 : null),
  inv4c(v) {
    const terrain = v.expectedR == null ? null : v.r != null && v.r >= v.expectedR - 0.003;
    const slope = v.slope == null ? null : Math.abs(v.slope - 1) <= 0.03;
    const dark = v.baselineR == null ? null : v.darkR != null && v.darkR >= v.baselineR - 0.05;
    const required = [terrain, slope, ...(v.darkApplies ? [dark] : [])];
    return verdict(required.includes(false) ? false : required.every(x => x === true) ? true : null);
  },
  inv5c: v => verdict(v.residual == null || v.expectedResidual == null ? null : v.residual <= v.expectedResidual + 0.003),
  wrongGain: v => verdict(v.slope == null ? null : Math.abs(v.slope - 1) <= 0.03),
  // Amended qualification: the nominal criterion holds and every defined mutant fails.
  amended4: v => v?.inv4c ? qualify(OUTCOME.inv4c(v.inv4c), Object.entries(v.mutants ?? {})
    .filter(([name]) => name !== 'translation').map(([, m]) => m)) : 'INCONCLUSIVE',
  amended5: v => v?.inv5c ? qualify(OUTCOME.inv5c(v.inv5c), [v.mutants?.translation ?? 'INCONCLUSIVE'], v.inv5c.refSelf) :
    'INCONCLUSIVE',
  coOnset: v => v.anyStableFail ? 'FAIL' : verdict(v.allPass || null),
  pixelOnset: v => verdict(v.coOnset === 'PASS' && v.lightMinute !== null && v.riseMinute !== null ?
    v.lightMinute === v.riseMinute : null),
  frameDrop: v => v.numericComplete && v.skippedMinuteControl > v.maximumPerMinute ? 'PASS' : 'INCONCLUSIVE',
  surface: delta => delta == null ? 'INCONCLUSIVE' : Math.abs(delta) <= 0.5 ? 'PASS' : 'FAIL',
  metrics: (v, scene) => finite(scene?.f != null && scene.f <= 0.02 ? v.disc8?.median : v.dLitSky) ? 'RECORDED' : 'INCONCLUSIVE',
  physicalControl(v, owner) {
    if (!owner) return 'PASS';
    if (v.mode == null || v.eligible == null || !Number.isFinite(v.moonlightOpacity)) return 'INCONCLUSIVE';
    return verdict(v.mode === 'physical' && v.eligible === true && v.moonlightOpacity > 0);
  }
};

// Cross-observation motion comparisons (F-DB DB3, F-TR-2).
const largestStep = steps => steps.reduce((max, step) => !max || step.rise > max.rise ? step : max, null);
function db3Violation(base, arm) {
  if (!base?.numericComplete || !Number.isFinite(base.maximumPerMinute) || !arm?.minutes?.length) return null;
  const first = base.minutes[0], last = base.minutes.at(-1);
  const endpoints = arm.endpoints ?? {preOnsetMinute: arm.minutes[0], physicalMinute: arm.minutes.at(-1)};
  if (endpoints.preOnsetMinute != null && endpoints.preOnsetMinute !== first ||
      endpoints.physicalMinute != null && endpoints.physicalMinute !== last) return null;
  return largestStep((arm.observedSteps ?? []).filter(step => step.rise > base.maximumPerMinute &&
    base.minutes.includes(step.from.minute) && base.minutes.includes(step.to.minute)));
}
function compareDb3(base, arm) {
  if (!base?.numericComplete || !Number.isFinite(base.maximumPerMinute) || !arm?.minutes?.length) return 'INCONCLUSIVE';
  if (db3Violation(base, arm)) return 'FAIL';
  if (JSON.stringify(base.minutes) === JSON.stringify(arm.minutes) && arm.numericComplete &&
      Number.isFinite(arm.maximumPerMinute)) return verdict(arm.maximumPerMinute <= base.maximumPerMinute);
  return 'INCONCLUSIVE';
}
function compareRuns(base, arm) {
  const checks = [base, arm].flatMap(run => [run?.coOnset, run?.pixelOnset?.verdict, run?.frameDrop?.verdict]);
  const db3 = compareDb3(base, arm);
  if (db3 === 'FAIL' || checks.includes('FAIL')) return 'FAIL';
  return checks.every(check => check === 'PASS') ? db3 : 'INCONCLUSIVE';
}

// ---- Folding the log -------------------------------------------------------------
const key = (...parts) => JSON.stringify(parts);
// Capture roles the controller writes. Treatment and state captures carry measurements;
// the others are witnesses (REF, hidden sky, companions, motion frames, buckle pairs).
const ROLES = ['treatment', 'state', 'REF', 'hidden', 'reference-calendar', 'G0', 'undisplaced', 'baseline', 'treated', 'toggle',
  'restore', 'motion-frame', 'motion-REF', 'motion-G0', 'owner-parent'];
const seeds = control => control ? String(control).split(',') : [];

function fold(records) {
  const runs = new Map();
  for (const record of records) {
    const id = record.run ?? 0;
    if (!runs.has(id)) runs.set(id, {run: id, count: 0, request: null, expectedCells: [], session: null, final: null,
      faults: [], started: new Map(), ended: new Set(), views: new Map(), cellObs: [], observations: []});
    const run = runs.get(id);
    if (record.seq !== run.count) run.faults.push({cause: 'sequence', message: `expected record ${run.count}, found ${record.seq}`});
    run.count++;
    if (run.count === 1 && record.kind !== 'run') run.faults.push({cause: 'sequence', message: 'log does not begin with its run record'});
    if (run.final && record.kind !== 'fault') run.faults.push({cause: 'sequence', message: `${record.kind} after finalization`});
    switch (record.kind) {
      case 'run':
        if (run.request) run.faults.push({cause: 'sequence', message: 'second run record'});
        else { run.request = record.request; run.expectedCells = record.expectedCells; run.measurementSha256 = record.measurementSha256; }
        break;
      case 'session': run.session = record; break;
      case 'cell': run.started.set(record.cell, record.scene); break;
      case 'cell-end': run.ended.add(record.cell); break;
      case 'fault': run.faults.push(record); break;
      case 'final': run.final = record; break;
      case 'capture': {
        const k = key(record.cell, record.arm, record.repeat, record.file);
        if (!run.views.has(k)) run.views.set(k, {cell: record.cell, arm: record.arm, repeat: record.repeat, file: record.file,
          role: record.role, pixelSha256: record.pixelSha256, control: record.control, frame: [], paired: [], reasons: [],
          conflict: false, obs: []});
        const view = run.views.get(k);
        const seed = record.arm === 'B0' ? null : run.request?.control ?? null;
        if (view.pixelSha256 !== record.pixelSha256 || view.control !== record.control || view.role !== record.role ||
            record.control !== seed || !ROLES.includes(record.role) || !['frame', 'paired'].includes(record.stage) ||
            typeof record.admitted !== 'boolean') view.conflict = true;
        (record.stage === 'paired' ? view.paired : view.frame).push(record.admitted === true);
        if (record.reason) view.reasons.push(record.reason);
        break;
      }
      case 'obs':
        if (record.arm == null) run.cellObs.push(record);
        else run.observations.push(record);
        break;
      default: run.faults.push({cause: 'sequence', message: 'unknown record kind ' + record.kind});
    }
  }
  for (const run of runs.values()) {
    const f = run.final;
    run.escaped = Boolean(f && f.isolationFinalized === true && (f.network?.ok !== true || f.network?.allowedOffLoopback !== 0));
    run.netRed = run.request?.netRed === true;
    run.scope = {engine: run.request?.engine, dpr: run.request?.dpr, tier: run.request?.tier, motion: run.request?.motion ?? null,
      version: run.session?.version ?? null};
    const why = [];
    if (!run.request) why.push('no run record');
    if (!run.session) why.push('no session record (browser build and served entry unknown)');
    const expected = Array.isArray(run.expectedCells) ? run.expectedCells : [];
    const unended = expected.filter(c => !run.started.has(c) || !run.ended.has(c));
    const unexpected = [...new Set([...run.started.keys(), ...run.ended])].filter(c => !expected.includes(c));
    const unstarted = [...run.ended].filter(c => !run.started.has(c));
    if (unended.length) why.push('cells not completed: ' + unended.join(', '));
    if (unexpected.length) why.push('cells outside the request: ' + unexpected.join(', '));
    if (unstarted.length) why.push('cells ended without a start: ' + unstarted.join(', '));
    if (!f) why.push('no finalization record');
    else if (f.isolationFinalized !== true) why.push('isolation not finalized');
    else if (run.escaped) why.push('isolation escape');
    if (run.faults.length) why.push(...run.faults.map(x => `${x.cause}: ${x.message}`));
    run.unusable = why;
    run.usable = !why.length;
    for (const view of run.views.values()) {
      view.frameOk = !view.conflict && view.frame.length > 0 && view.frame.every(Boolean);
      view.pairedOk = view.frameOk && view.paired.length > 0 && view.paired.every(Boolean);
    }
    run.obs = run.observations.map(o => observation(run, o));
  }
  for (const run of runs.values()) run.obs.push(...derive(run));
  return runs;
}

function identityProblem(run, o) {
  const id = o.identities ?? {};
  const view = (pred) => [...run.views.values()].find(pred);
  if (id.pairedB0 != null && !view(v => v.cell === o.cell && v.arm === 'B0' && v.repeat === o.repeat && v.role === 'treatment' &&
      v.frameOk && v.pixelSha256 === id.pairedB0)) return 'paired B0 identity does not match an admitted B0 of the same repeat';
  if (id.reference != null && !view(v => v.cell === o.cell && v.arm === 'B0' && v.repeat === null && v.role === 'REF' && v.frameOk && v.pixelSha256 === id.reference)) {
    return 'REF identity does not match the admitted REF of the cell';
  }
  if (id.hidden != null && !view(v => v.cell === o.cell && v.arm === 'B0' && v.repeat === null && v.role === 'hidden' && v.frameOk && v.pixelSha256 === id.hidden)) {
    return 'Moon-hidden identity does not match the admitted witness of the cell';
  }
  if (id.mask != null && !run.cellObs.some(c => c.cell === o.cell && c.predicate === 'registration' && c.value?.maskSha256 === id.mask)) {
    return 'mask identity does not match the cell registration';
  }
  return null;
}

// Measurements made only after pairing with the repeat's B0 need the paired admission,
// whatever stage their record names.
const PAIRED = new Set(['inv2', 'cloud', 'metrics', 'literal', 'amended', 'b0repeat', 'skyOnly', 'outside', 'light',
  'initialIntervention']);

function observation(run, o) {
  const view = run.views.get(key(o.cell, o.arm, o.repeat, o.file));
  const scene = run.started.get(o.cell);
  const seed = o.arm === 'B0' ? null : run.request?.control ?? null;
  const paired = o.stage === 'paired' || PAIRED.has(o.predicate);
  // A per-arm motion score (stage 'run') aggregates frames whose own admission it records.
  let why = !['frame', 'paired', 'run'].includes(o.stage) ? 'unknown stage' :
    o.control !== seed ? 'control identity differs from the run request' :
    !run.started.has(o.cell) ? 'cell not started' :
      o.stage === 'run' ? (o.predicate === 'motion-run' && o.repeat === null && o.file === null && o.pixelSha256 === null ? null : 'only a per-arm motion score may stand without a capture') :
        !view ? 'no capture record' : view.conflict ? 'conflicting capture records' :
          view.pixelSha256 !== o.pixelSha256 ? 'pixel identity differs from its capture' :
            view.control !== o.control ? 'control identity differs from its capture' :
              paired ? (view.pairedOk ? null : 'pairing refused: ' + (view.reasons.join('; ') || 'not admitted')) :
                view.frameOk ? null : 'capture refused: ' + (view.reasons.join('; ') || 'not admitted');
  why ??= identityProblem(run, o);
  const outcome = o.predicate === 'metrics' ? OUTCOME.metrics(o.value ?? {}, scene) :
    o.predicate === 'amended' ? null : OUTCOME[o.predicate] ? OUTCOME[o.predicate](o.value ?? {}) : null;
  return {run: run.run, seq: o.seq, predicate: o.predicate, cell: o.cell, arm: o.arm, repeat: o.repeat, file: o.file,
    pixelSha256: o.pixelSha256, control: o.control, identities: o.identities ?? {}, value: o.value, scene,
    role: view?.role ?? null, admitted: !why, why, outcome, scope: run.scope};
}

const nominal = o => o.control == null;

// Derived observations: attribution of outside and cloud differences against B0
// repeats, amended qualifications, F-TR-1 monotonicity, motion comparisons.
function derive(run) {
  const out = [];
  const of = (pred, cell) => run.obs.filter(o => o.predicate === pred && (cell == null || o.cell === cell));
  for (const o of run.obs) {
    if (o.predicate === 'inv2' && o.value?.attribution === 'pending-baseline') {
      const baselines = of('b0repeat', o.cell).filter(b => b.admitted).sort((a, b) => a.repeat - b.repeat);
      o.outcome = baselines.length < 2 ? 'INCONCLUSIVE' : baselines.every(b => b.value.outsidePixels === 0) ? 'FAIL' : 'INCONCLUSIVE';
      o.attribution = baselines.length < 2 ? 'pending-baseline' : o.outcome === 'FAIL' ? 'candidate' : 'baseline-unconfirmed';
      o.baselineWitnesses = baselines.map(b => ({repeat: b.repeat, pixelSha256: b.pixelSha256, outsidePixels: b.value.outsidePixels}));
    }
    if (o.predicate === 'cloud' && o.arm !== 'B0' && o.value?.byteMatch === false) {
      const baselines = of('cloud', o.cell).filter(b => b.admitted && b.arm === 'B0' && b.control == null);
      const first = baselines[0]?.value.rgbaSha256;
      o.outcome = baselines.length < 2 ? 'INCONCLUSIVE' :
        first && baselines.every(b => b.value.rgbaSha256 === first) ? 'FAIL' : 'INCONCLUSIVE';
      o.attribution = baselines.length < 2 ? 'pending-baseline' : o.outcome === 'FAIL' ? 'candidate' : 'baseline-unconfirmed';
    }
    if (o.predicate === 'amended') {
      out.push({...o, predicate: 'inv4c', outcome: OUTCOME.amended4(o.value)});
      if (o.value?.inv5c) out.push({...o, predicate: 'inv5c', outcome: OUTCOME.amended5(o.value)});
    }
  }
  if (run.request?.plan === 'tr1') out.push(...monotonic(run));
  if (run.request?.plan === 'tr2') out.push(...motion(run));
  return out;
}

const groupId = scene => `tr-f${scene.f}-${scene.wax ? 'wax' : 'wan'}`;
function monotonic(run) {
  const out = [];
  const groups = new Map();
  for (const [cell, scene] of run.started) {
    if (!scene || !Number.isFinite(scene.alt)) continue;
    const g = groupId(scene);
    if (!groups.has(g)) groups.set(g, []);
    groups.get(g).push({cell, alt: scene.alt});
  }
  const metrics = run.obs.filter(o => o.predicate === 'metrics' && o.admitted && Number.isFinite(o.value?.litL));
  const keys = new Set(metrics.map(o => key(o.arm, o.repeat, o.control)));
  for (const [g, cells] of groups) {
    for (const k of keys) {
      const [arm, repeat, control] = JSON.parse(k);
      const samples = cells.sort((a, b) => a.alt - b.alt).flatMap(({cell, alt}) => {
        const m = metrics.find(o => o.cell === cell && o.arm === arm && o.repeat === repeat);
        return m ? [{alt, cell, litL: m.value.litL, pixelSha256: m.pixelSha256, seq: m.seq}] : [];
      });
      if (!samples.length) continue;
      const reversals = samples.slice(1).map((to, i) => ({from: samples[i], to, rise: to.litL - samples[i].litL}))
        .filter(step => step.rise < 0);
      const full = S.TR_ALTS.every(alt => samples.filter(s => s.alt === alt).length === 1);
      out.push({run: run.run, seq: samples.at(-1).seq, predicate: 'monotonic', cell: g, arm, repeat, control, admitted: true,
        why: null, outcome: reversals.length ? 'FAIL' : verdict(full || null), value: {samples, reversals}, scope: run.scope,
        identities: {}});
    }
  }
  return out;
}

function motion(run) {
  const runs = run.obs.filter(o => o.predicate === 'motion-run');
  const base = runs.find(o => o.arm === 'B0' && o.admitted);
  return runs.flatMap(o => {
    const admitted = o.admitted && Boolean(base);
    const violation = base ? db3Violation(base.value, o.value) : null;
    const common = {run: run.run, seq: o.seq, cell: o.cell, arm: o.arm, repeat: null, control: o.control, admitted,
      why: admitted ? null : o.why ?? 'no admitted B0 motion run', scope: run.scope, identities: {}, file: o.file,
      pixelSha256: violation?.to?.sha256 ?? o.pixelSha256};
    return [{...common, predicate: 'db3', outcome: base ? compareDb3(base.value, o.value) : 'INCONCLUSIVE', value: {violation,
      base: base?.value?.maximumPerMinute ?? null, arm: o.value?.maximumPerMinute ?? null}},
    {...common, predicate: 'motion', outcome: base ? compareRuns(base.value, o.value) : 'INCONCLUSIVE',
      value: {minutes: o.value?.minutes ?? null, served: o.value?.sha256 ?? null, base: base?.value ?? null}}];
  });
}

// ---- Stop ------------------------------------------------------------------------
const STOP = {
  inv1: {row: 'F-INV-1', test: o => o.outcome === 'FAIL', cause: o => o.value?.light?.zero ? 'unexpected ineligibility reason' : 'forbidden lunar light'},
  inv2: {row: 'F-INV-2', test: o => o.outcome === 'FAIL', cause: () => 'clean-sky pixels differ against stable B0 repeats'},
  db1: {row: 'F-DB', test: o => o.outcome === 'FAIL', cause: () => 'DB1 lit lightness is outside the registered floor and reference bounds'},
  db2: {row: 'F-DB', test: o => o.outcome === 'FAIL', cause: () => 'DB2 blend weight or consumed light eligibility predicate failed'},
  db3: {row: 'F-DB', test: o => o.outcome === 'FAIL', cause: () => 'DB3 rise exceeds the matched B0 maximum'},
  monotonic: {row: 'F-TR-1', test: o => o.outcome === 'FAIL', cause: () => 'lit lightness falls as altitude rises'},
  blackMoon: {row: 'F-INV-4', test: o => o.outcome === 'FAIL', cause: o => `exact black Moon ${o.value.region} against a registered nonblack witness`},
  opacity: {row: 'F-INV-3', test: o => o.outcome === 'FAIL' && o.value?.coincidentPeaks > 0,
    cause: () => 'peak coincides with a hidden-sky peak; stellar attribution unverified'},
  cloud: {row: 'F-LEG-4', test: o => o.outcome === 'FAIL', cause: () => 'cloud RGBA differs against stable B0 repeats'}
};

function stopOf(runs) {
  const found = [];
  for (const run of runs.values()) {
    for (const o of run.obs) {
      const rule = STOP[o.predicate];
      if (rule && !run.escaped && o.admitted && nominal(o) && rule.test(o)) found.push({o, rule});
    }
  }
  found.sort((a, b) => a.o.run - b.o.run || a.o.seq - b.o.seq);
  if (!found.length) return null;
  const {o, rule} = found[0];
  return {row: rule.row, predicate: o.predicate, cell: o.cell, arm: o.arm, repeat: o.repeat ?? null, file: o.file ?? null,
    pixelSha256: o.pixelSha256 ?? null, seq: o.seq, cause: rule.cause(o)};
}
const stop = records => stopOf(fold(records));

// Attribution state of one cell, for the controller's B0-only hold.
function attribution(records, cell) {
  const [run] = fold(records).values();
  const pending = (run?.obs ?? []).filter(o => o.cell === cell && o.admitted && nominal(o) && o.attribution);
  return {pending: pending.some(o => o.attribution === 'pending-baseline'),
    unconfirmed: pending.some(o => o.attribution === 'baseline-unconfirmed')};
}

// Acquisition disposition of one run (display; the verdict is decide()).
function disposition(records) {
  const runs = fold(records);
  const [run] = runs.values();
  if (!run) return 'interrupted';
  if (stopOf(runs)) return 'andon';
  if (run.escaped) return 'isolation-failed';
  if (!run.final) return 'interrupted';
  if (!run.usable) return 'faulted';
  return run.expectedCells.every(c => run.ended.has(c)) ? 'completed' : 'incomplete';
}

// ---- Filed rows ------------------------------------------------------------------
const E3 = ['chromium', 'firefox', 'webkit'];
const grid = (engines, dprs = [null], tiers = [null]) =>
  engines.flatMap(engine => dprs.flatMap(dpr => tiers.map(tier => ({engine, dpr, tier}))));
const cellsOf = (plans, keep = () => true) =>
  [...new Map(plans.flatMap(p => S.PLANS[p]).filter(keep).map(c => [c.id, c])).keys()];
const trGroups = () => [...new Set(S.PLANS.tr1.map(groupId))];

// Requirement fields: predicate; from (plans whose nominal shipped runs can satisfy it);
// cells (required cell or group ids); scopes; arms ('requested' | 'treatments' |
// 'candidates' | explicit list); repeats.
const ROWS = {
  'F-NET': {kind: 'threshold', special: 'net'},
  'F-INV-1': {kind: 'threshold', requirements: [{predicate: 'inv1', from: ['ineligible'], cells: cellsOf(['ineligible']),
    scopes: grid(E3), arms: 'requested', repeats: [null]}],
  controls: [{seed: 'forced-light', predicate: 'inv1', match: 'any'}]},
  'F-INV-2': {kind: 'threshold', requirements: [
    {predicate: 'inv2', from: ['d-all'], cells: cellsOf(['d-all']), scopes: grid(E3, [1, 2], ['refined']), arms: 'treatments', repeats: [0, 1]},
    {predicate: 'b0repeat', from: ['d-all'], cells: cellsOf(['d-all']), scopes: grid(E3, [1, 2], ['refined']), arms: ['B0'], repeats: [0, 1]}]},
  'F-INV-3': {kind: 'threshold', requirements: [{predicate: 'opacity', from: ['d-all'], cells: cellsOf(['d-all']),
    scopes: grid(E3, [1, 2], ['refined', 'initial']), arms: 'requested', repeats: [0, 1]}],
  controls: [{seed: 'leaky-coverage', predicate: 'opacity', match: 'unit',
    discriminated: o => o.outcome === 'FAIL' && o.value?.coincidentPeaks > 0}]},
  'F-INV-4': {kind: 'threshold', requirements: [
    {predicate: 'inv4c', from: ['d-all'], cells: cellsOf(['d-all'], c => c.f >= 0.08), scopes: grid(E3, [1, 2], ['refined']),
      arms: 'candidates', repeats: [0, 1]},
    {predicate: 'blackMoon', from: ['d-all'], cells: cellsOf(['d-all']), scopes: grid(E3, [1, 2], ['refined']),
      arms: 'candidates', repeats: [0, 1]}]},
  'F-INV-5': {kind: 'threshold', requirements: [{predicate: 'inv5c', from: ['d-all'],
    cells: cellsOf(['d-all'], c => c.f >= 0.15 && c.f <= 0.85), scopes: grid(E3, [1, 2], ['refined']), arms: 'candidates', repeats: [0, 1]}]},
  'F-DB': {kind: 'threshold', requirements: [
    {predicate: 'db1', from: ['tr1'], cells: cellsOf(['tr1'], c => c.alt > -2 && c.alt < 4), scopes: grid(E3, [1], ['refined']),
      arms: 'requested', repeats: [0, 1]},
    {predicate: 'db2', from: ['db2'], cells: cellsOf(['db2']), scopes: grid(E3, [1], ['refined']), arms: 'requested', repeats: [0, 1]}],
  special: 'db3', controls: [{seed: 'shifted-blend', predicate: 'db2', match: 'any'}]},
  'F-TR-1': {kind: 'threshold', requirements: [{predicate: 'monotonic', from: ['tr1'], cells: trGroups(),
    scopes: grid(E3, [1], ['refined']), arms: 'requested', repeats: [0, 1]}],
  controls: [{seed: 'reverse-blend', predicate: 'monotonic', match: 'any'}]},
  'F-TR-2': {kind: 'threshold', special: 'motion'},
  'F-LEG-4': {kind: 'threshold', requirements: [{predicate: 'cloud', from: ['leg-weather'], cells: cellsOf(['leg-weather']),
    scopes: grid(E3, [1], ['refined']), arms: 'treatments', repeats: [0, 1]}]},
  'F-SURF': {kind: 'threshold', special: 'surface', cells: cellsOf(['leg-half-full', 'leg-crescent']),
    from: ['leg-half-full', 'leg-crescent', 'd-all'], scopes: grid(E3, [1, 2]), repeats: [0, 1]},
  'F-LEG': {kind: 'measurement', requirements: [{predicate: 'metrics', from: ['leg-half-full', 'leg-crescent', 'd-all', 'owner'],
    cells: cellsOf(['leg-half-full', 'leg-crescent', 'owner']), scopes: grid(E3, [1, 2], ['refined', 'initial']),
    arms: 'requested', repeats: [0, 1]}]}
};
// Motion rows: phases, engines (all of `engines`, plus one of `anyOf`) and both preferences.
const MOTION = {phases: [0.314, 0.99], engines: ['chromium'], anyOf: ['firefox', 'webkit'], preferences: ['reduce', 'no-preference']};

function filed(identities = {}) {
  return {rows: ROWS, motion: MOTION, identities};
}

// ---- Judging ---------------------------------------------------------------------
const matchesScope = (run, s) => run.scope.engine === s.engine && (s.dpr == null || run.scope.dpr === s.dpr) &&
  (s.tier == null || run.scope.tier === s.tier);
const shipped = run => (run.request?.style ?? 'shipped') === 'shipped' && !run.request?.gpuOff;
const label = s => Object.entries(s).filter(([, v]) => v != null).map(([k, v]) => `${k}=${v}`).join(' ');
const allObs = runs => [...runs.values()].flatMap(run => run.escaped ? [] : run.obs);

function armsFor(req, runs) {
  if (Array.isArray(req.arms)) return req.arms;
  const requested = [...new Set([...runs.values()].filter(r => r.request && req.from.includes(r.request.plan) && !r.request.control && shipped(r))
    .flatMap(r => r.request.arms ?? []))].filter(a => a !== 'CONTROL');
  if (req.arms === 'treatments') return requested.filter(a => a !== 'B0');
  if (req.arms === 'candidates') return requested.filter(a => a !== 'B0' && /^B(1c|4|6)(\+T)?$|^B0\+T$/.test(a));
  return requested;
}

function failuresOf(predicates, runs) {
  return allObs(runs).filter(o => predicates.includes(o.predicate) && o.admitted && nominal(o) && o.outcome === 'FAIL')
    .map(describe);
}
const describe = o => ({run: o.run, predicate: o.predicate, cell: o.cell, arm: o.arm, repeat: o.repeat ?? null, file: o.file ?? null,
  pixelSha256: o.pixelSha256 ?? null, seq: o.seq, scope: label(o.scope), value: o.value, attribution: o.attribution ?? null,
  baselineWitnesses: o.baselineWitnesses});

// One requirement: every unit (scope × cell × arm) needs one usable nominal shipped run
// whose completed cell holds an admitted passing observation for every required repeat.
function requirement(req, runs, kind) {
  const arms = armsFor(req, runs);
  const missing = [], satisfied = [];
  const good = o => kind === 'measurement' ? o.outcome === 'RECORDED' : o.outcome === 'PASS';
  // No requested arm means no population: never a vacuous pass.
  if (!arms.length) missing.push({predicate: req.predicate, reason: 'no nominal shipped run of ' + req.from.join('/') + ' requested an arm'});
  for (const s of req.scopes) {
    const candidates = [...runs.values()].filter(r => r.request && req.from.includes(r.request.plan) && !r.request.control &&
      shipped(r) && matchesScope(r, s));
    for (const cell of req.cells) {
      for (const arm of arms) {
        let best = null;
        const reasons = [];
        for (const run of candidates) {
          if (!run.usable) { reasons.push(`run ${run.run}: ${run.unusable.join('; ')}`); continue; }
          const groupCell = req.predicate === 'monotonic';
          if (!groupCell && (!run.started.has(cell) || !run.ended.has(cell))) {
            reasons.push(`run ${run.run}: cell ${run.started.has(cell) ? 'not completed' : 'not acquired'}`); continue;
          }
          if (groupCell && ![...run.started.keys()].some(c => groupId(run.started.get(c) ?? {}) === cell)) {
            reasons.push(`run ${run.run}: group not acquired`); continue;
          }
          const per = req.repeats.map(repeat => {
            const role = repeat == null ? 'state' : 'treatment';
            const found = run.obs.filter(o => o.predicate === req.predicate && o.cell === cell && o.arm === arm &&
              o.repeat === repeat && nominal(o) && (req.predicate === 'monotonic' || o.role === role));
            const hit = found.find(o => o.admitted && good(o));
            return hit ? {hit} : {why: `repeat ${repeat}: ` + (found.length ? found.map(o => o.admitted ? o.outcome : o.why).join(', ') : 'absent')};
          });
          if (per.every(p => p.hit)) { best = per.map(p => p.hit); break; }
          reasons.push(`run ${run.run}: ` + per.filter(p => p.why).map(p => p.why).join('; '));
        }
        const unit = {predicate: req.predicate, scope: label(s), cell, arm};
        if (best) satisfied.push({...unit, observations: best});
        else missing.push({...unit, reason: candidates.length ? reasons.join(' | ') : 'no shipped nominal run of ' + req.from.join('/') + ' in this scope'});
      }
    }
  }
  return {missing, satisfied};
}

function controlsOf(row, runs, satisfied) {
  const failures = [], missing = [], evidence = [];
  for (const ctl of row.controls ?? []) {
    const discriminated = ctl.discriminated ?? (o => o.outcome === 'FAIL');
    const seeded = allObs(runs).filter(o => o.predicate === ctl.predicate && seeds(o.control).includes(ctl.seed) && o.admitted &&
      runs.get(o.run).usable && (ctl.predicate === 'monotonic' || ['treatment', 'state'].includes(o.role)));
    for (const o of seeded.filter(o => o.outcome === 'PASS')) {
      failures.push({...describe(o), control: ctl.seed, reason: `control ${ctl.seed} survived (its seeded ${ctl.predicate} passed)`});
    }
    if (ctl.match === 'any') {
      const hit = seeded.find(discriminated);
      if (hit) evidence.push({control: ctl.seed, ...describe(hit)});
      else missing.push({control: ctl.seed, reason: `no admitted ${ctl.seed} control whose ${ctl.predicate} failed`});
    } else {
      const fields = o => key(o.scope.engine, o.scope.dpr, o.scope.tier, o.scope.version, o.cell, o.repeat,
        o.identities.reference, o.identities.mask, o.identities.hidden);
      for (const unit of satisfied.filter(u => u.predicate === ctl.predicate)) {
        for (const o of unit.observations) {
          const matched = seeded.filter(c => fields(c) === fields(o));
          if (matched.some(c => c.outcome === 'PASS')) continue;
          const hit = matched.find(discriminated);
          if (hit) evidence.push({control: ctl.seed, ...describe(hit)});
          else missing.push({control: ctl.seed, cell: o.cell, arm: o.arm, repeat: o.repeat, scope: label(o.scope),
            reason: `no matched ${ctl.seed} control (same scope, build, repeat, REF, mask and hidden witness) that failed`});
        }
      }
    }
  }
  return {failures, missing, evidence};
}

function net(runs) {
  const failures = [], missing = [], evidence = [];
  for (const run of runs.values()) {
    if (run.netRed) {
      if (run.escaped && run.unusable.every(why => why === 'isolation escape')) evidence.push({run: run.run, control: 'net-red'});
      else if (run.final?.isolationFinalized && !run.escaped) failures.push({run: run.run, reason: 'control net-red survived: seeded external host was not detected'});
      else missing.push({run: run.run, reason: 'net-red control incomplete: ' + run.unusable.join('; ')});
    } else if (run.escaped) failures.push({run: run.run, reason: 'isolation escape', network: run.final.network});
    else if (!run.usable) missing.push({run: run.run, reason: run.unusable.join('; ')});
  }
  if (!evidence.length) missing.push({control: 'net-red', reason: 'no finalized net-red control run detected its seeded host'});
  return {failures, missing, evidence};
}

// F-TR-2 (and F-DB's DB3): per phase, engine (chromium + one other) and preference, an
// admitted nominal motion comparison per requested arm, equal minute sequences across
// the two preferences, and the served main B0 step-blend seed failing DB3.
function motionRow(runs, spec, identities, predicate) {
  const failures = failuresOf([predicate], runs), missing = [], evidence = [];
  const tr2 = [...runs.values()].filter(r => r.request?.plan === 'tr2' && shipped(r) && r.scope.dpr === 1 && r.scope.tier === 'refined');
  const nominalRuns = tr2.filter(r => !r.request.control);
  const arms = [...new Set(nominalRuns.flatMap(r => r.request.arms ?? []))].filter(a => a !== 'CONTROL');
  const step = identities.stepBlend;
  for (const phase of spec.phases) {
    const cell = `motion-${phase}`;
    const engineOk = engine => spec.preferences.every(pref => arms.every(arm => nominalRuns.some(r => r.usable &&
      r.scope.engine === engine && r.scope.motion === pref && r.ended.has(cell) &&
      r.obs.some(o => o.predicate === predicate && o.cell === cell && o.arm === arm && o.admitted && o.outcome === 'PASS'))));
    const engines = [...spec.engines, spec.anyOf.find(engineOk) ?? spec.anyOf[0]];
    for (const engine of engines) {
      for (const arm of arms) {
        const passing = spec.preferences.map(pref => nominalRuns.filter(r => r.usable && r.scope.engine === engine &&
          r.scope.motion === pref && r.ended.has(cell)).flatMap(r => r.obs.filter(o => o.predicate === predicate &&
          o.cell === cell && o.arm === arm && o.admitted && o.outcome === 'PASS')));
        spec.preferences.forEach((pref, i) => {
          if (!passing[i].length) missing.push({predicate, cell, arm, scope: `engine=${engine} motion=${pref}`,
            reason: 'no admitted passing comparison from a finalized nominal run'});
        });
        if (predicate === 'motion' && passing.every(p => p.length)) {
          const minutes = passing.map(p => p.map(o => JSON.stringify(o.value?.minutes)));
          if (!minutes[0].some(m => minutes[1].includes(m))) missing.push({predicate, cell, arm, scope: `engine=${engine}`,
            reason: 'the two motion preferences give different minute sequences'});
        }
      }
      for (const pref of spec.preferences) {
        const seeded = tr2.filter(r => r.request.control === 'step-blend' && r.usable && r.scope.engine === engine &&
          r.scope.motion === pref && r.ended.has(cell));
        const prescribed = seeded.flatMap(r => r.obs.filter(o => o.predicate === 'db3' && o.cell === cell && o.arm === 'CONTROL' &&
          o.admitted && step && r.session?.indexSha256 === step.baseline && o.value && r.obs.some(b =>
            b.predicate === 'motion-run' && b.arm === 'B0' && b.value?.sha256 === step.baseline) &&
          r.obs.some(c => c.predicate === 'motion-run' && c.arm === 'CONTROL' && c.value?.sha256 === step.seed)));
        for (const o of prescribed.filter(o => o.outcome === 'PASS')) {
          failures.push({...describe(o), control: 'step-blend', reason: 'control step-blend survived DB3'});
        }
        const hit = prescribed.find(o => o.outcome === 'FAIL');
        if (hit) evidence.push({control: 'step-blend', ...describe(hit)});
        else missing.push({control: 'step-blend', cell, scope: `engine=${engine} motion=${pref}`,
          reason: 'no served main B0-derived step-blend CONTROL whose DB3 failed'});
      }
    }
  }
  return {failures, missing, evidence};
}

// F-SURF: refined minus initial lit L* per (engine, DPR, build, cell, arm, repeat, mask).
// A demonstrated gain change in the initial surface requires the matched worker-only seed.
function surface(row, runs) {
  const failures = [], missing = [], evidence = [];
  // Pairs of one refined and one initial acquisition of the same plan, engine, DPR and build;
  // within them, observations pair by cell, arm, repeat and registered mask.
  const pairs = control => {
    const out = [];
    const byTier = tier => [...runs.values()].filter(r => !r.escaped && r.request && row.from.includes(r.request.plan) &&
      shipped(r) && r.scope.tier === tier && (control ? r.request.control === control : !r.request.control));
    const metrics = run => run.obs.filter(o => o.predicate === 'metrics' && o.admitted && Number.isFinite(o.value?.litL) &&
      (control ? seeds(o.control).includes(control) : nominal(o)));
    for (const refined of byTier('refined')) {
      for (const initial of byTier('initial').filter(r => r.scope.engine === refined.scope.engine && r.scope.dpr === refined.scope.dpr &&
          r.scope.version === refined.scope.version && r.request.plan === refined.request.plan)) {
        for (const m of metrics(refined)) {
          const i = metrics(initial).find(x => x.cell === m.cell && x.arm === m.arm && x.repeat === m.repeat);
          if (!i || !m.identities.mask || i.identities.mask !== m.identities.mask) continue;
          const intervention = initial.obs.find(o => o.predicate === 'initialIntervention' && o.cell === m.cell && o.arm === m.arm &&
            o.repeat === m.repeat && o.admitted)?.value ?? null;
          const delta = m.value.litL - i.value.litL;
          out.push({refined, initial, acquisition: key(refined.run, initial.run), cell: m.cell, arm: m.arm, repeat: m.repeat,
            mask: m.identities.mask, initialIdentity: i.value.surfaceIdentity ?? null, delta, outcome: OUTCOME.surface(delta),
            intervention, usable: refined.usable && initial.usable && refined.ended.has(m.cell) && initial.ended.has(m.cell),
            describe: describe(m)});
        }
      }
    }
    // Every required repeat must come from the same pair of acquisitions.
    const complete = new Set();
    for (const p of out) {
      if (row.repeats.every(r => out.some(q => q.acquisition === p.acquisition && q.cell === p.cell && q.arm === p.arm && q.repeat === r))) {
        complete.add(key(p.acquisition, p.cell, p.arm));
      }
    }
    return out.map(p => ({...p, completeRepeats: complete.has(key(p.acquisition, p.cell, p.arm))}));
  };
  const nominalPairs = pairs(null), seeded = pairs('worker-only');
  for (const p of nominalPairs.filter(p => p.outcome === 'FAIL')) failures.push({...p.describe, predicate: 'surface', delta: p.delta});
  for (const p of seeded.filter(p => p.usable && p.outcome === 'PASS')) {
    failures.push({...p.describe, predicate: 'surface', control: 'worker-only', reason: 'control worker-only survived the 0.5 L* bound'});
  }
  const arms = armsFor({from: row.from, arms: 'requested'}, runs);
  if (!arms.length) missing.push({predicate: 'surface', reason: 'no nominal shipped run of ' + row.from.join('/') + ' requested an arm'});
  for (const s of row.scopes) {
    for (const cell of row.cells) {
      for (const arm of arms) {
        const unit = {predicate: 'surface', scope: label(s), cell, arm};
        const group = nominalPairs.filter(p => p.usable && p.completeRepeats && p.cell === cell && p.arm === arm &&
          p.refined.scope.engine === s.engine && (s.dpr == null || p.refined.scope.dpr === s.dpr));
        const acquisition = [...new Set(group.map(p => p.acquisition))].find(a =>
          row.repeats.every(r => group.some(p => p.acquisition === a && p.repeat === r && p.outcome === 'PASS')));
        if (!acquisition) { missing.push({...unit, reason: 'no refined/initial acquisition pair within 0.5 L* for every repeat'}); continue; }
        for (const p of group.filter(p => p.acquisition === acquisition)) {
          const applicability = arm === 'B0' ? 'baseline' : interventionApplicability(p.refined.started.get(cell)?.alt, p.intervention, arm);
          if (['baseline', 'identical', 'physical-only', 'tone-only'].includes(applicability)) continue;
          if (applicability === 'unknown') { missing.push({...unit, repeat: p.repeat, reason: 'initial intervention applicability unknown'}); continue; }
          const matched = seeded.filter(q => q.usable && q.completeRepeats && q.cell === cell && q.repeat === p.repeat && q.mask === p.mask &&
            q.initialIdentity === p.initialIdentity && q.refined.scope.engine === p.refined.scope.engine &&
            q.refined.scope.dpr === p.refined.scope.dpr && q.refined.scope.version === p.refined.scope.version &&
            q.refined.request.plan === p.refined.request.plan);
          const hit = matched.find(q => q.outcome === 'FAIL');
          if (hit) evidence.push({control: 'worker-only', ...hit.describe});
          else if (!matched.some(q => q.outcome === 'PASS')) missing.push({...unit, repeat: p.repeat, control: 'worker-only',
            reason: 'no matched worker-only seed (same scene, engine, DPR, build, plan, repeat, mask and initial surface, both repeats) that failed the bound'});
        }
      }
    }
  }
  return {failures, missing, evidence};
}

function interventionApplicability(altitude, intervention, arm) {
  if (altitude >= 4) return 'physical-only';
  if (!Number.isFinite(altitude) || !intervention) return 'unknown';
  if (intervention.bytesEqualB0 === true) return 'identical';
  if (intervention.g > intervention.g0) return 'changed';
  return intervention.g === intervention.g0 && arm.endsWith('+T') ? 'tone-only' : 'unknown';
}

function inScope(row, runs) {
  if (row.special === 'net') return runs.size > 0;
  if (row.special === 'motion') return [...runs.values()].some(r => r.request?.plan === 'tr2');
  const plans = row.special === 'surface' ? row.from : row.requirements.flatMap(r => r.from).concat(row.special === 'db3' ? ['tr2'] : []);
  const predicates = row.requirements?.map(r => r.predicate) ?? [];
  return [...runs.values()].some(r => plans.includes(r.request?.plan) || r.obs.some(o => predicates.includes(o.predicate)));
}

function judge(id, row, runs, definitions) {
  if (!inScope(row, runs)) return {row: id, verdict: 'NOT_IN_SUBMISSION', failures: [], missing: [], controls: []};
  let failures = [], missing = [], evidence = [];
  const add = r => { failures.push(...r.failures); missing.push(...r.missing); evidence.push(...(r.evidence ?? [])); };
  if (row.special === 'net') add(net(runs));
  else if (row.special === 'motion') add(motionRow(runs, definitions.motion, definitions.identities, 'motion'));
  else if (row.special === 'surface') add(surface(row, runs));
  else {
    const satisfied = [];
    failures.push(...failuresOf([...new Set(row.requirements.map(r => r.predicate))], runs));
    for (const req of row.requirements) {
      const r = requirement(req, runs, row.kind);
      missing.push(...r.missing);
      satisfied.push(...r.satisfied);
    }
    if (row.special === 'db3') add(motionRow(runs, definitions.motion, definitions.identities, 'db3'));
    add(controlsOf(row, runs, satisfied));
  }
  const dedupe = list => [...new Map(list.map(x => [JSON.stringify(x), x])).values()];
  failures = dedupe(failures);
  missing = dedupe(missing);
  return {row: id, verdict: failures.length ? 'FAIL' : missing.length ? 'INCOMPLETE' : row.kind === 'measurement' ? 'RECORDED' : 'PASS',
    failures, missing, controls: evidence};
}

// decide(definitions, records): per-row verdicts and the overall verdict. Records from
// several logs carry their run index in `run`.
function decide(definitions, records) {
  const runs = fold(records);
  const rows = Object.entries(definitions.rows).map(([id, row]) => judge(id, row, runs, definitions));
  const unusable = [...runs.values()].filter(r => !r.usable && !(r.netRed && r.escaped));
  const digests = new Set([...runs.values()].map(r => r.measurementSha256).filter(Boolean));
  const subjects = new Set([...runs.values()].map(r => r.request?.commit).filter(Boolean));
  const entries = new Set([...runs.values()].map(r => r.session?.indexSha256).filter(Boolean));
  const runSummary = [...runs.values()].map(r => ({run: r.run, plan: r.request?.plan ?? null, scope: r.scope,
    control: r.request?.control ?? null, usable: r.usable, unusable: r.unusable, isolationFailed: r.escaped,
    expectedCells: r.expectedCells, endedCells: [...r.ended], missingCells: r.expectedCells.filter(c => !r.ended.has(c)),
    stop: stopOf(new Map([[r.run, r]]))}));
  const problems = [...unusable.map(r => `run ${r.run}: ${r.unusable.join('; ')}`),
    ...(digests.size > 1 ? ['runs used different measurement sources'] : []),
    ...(subjects.size > 1 ? ['runs measured different subject commits'] : []),
    ...(entries.size > 1 ? ['runs served different B0 entries'] : [])];
  const status = rows.some(r => r.verdict === 'FAIL') ? 'FAIL' :
    problems.length || rows.some(r => r.verdict === 'INCOMPLETE') ? 'INCOMPLETE' : 'RECORDED';
  return {status, problems, rows, runs: runSummary};
}

module.exports = {verdict, qualify, OUTCOME, db3Violation, compareDb3, compareRuns, ROWS, MOTION, STOP, filed, fold, stop,
  attribution, disposition, decide, groupId, interventionApplicability};
