'use strict';

// Summarize completed manual captures and assemble a same-scale private contact sheet.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseArgs} = require('node:util');
const {sourceDigest, mainComparator, mainStepBlendIdentity} = require('./r003f_browser.cjs');
const {sha, candidates} = require('./r003f_variants.cjs');
const {PLANS, physicalCell} = require('./r003f_scenes.cjs');
const {compareDb3, compareRuns, db3Violation} = require('./r003f_motion.cjs');
const {stopFor, opacityStop, cloudStop, transition} = require('./r003f_rows.cjs');
const measurementSha256 = sourceDigest(module);

const escape = text => String(text).replace(/[&<>"']/g, c => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
}[c]));

function spread(values) {
  const finite = values.filter(Number.isFinite);
  return finite.length ? {n: finite.length, min: Math.min(...finite), max: Math.max(...finite)} : null;
}

const engines = ['chromium', 'firefox', 'webkit'];
const tiers = ['refined', 'initial'];
const physicalKey = scene => JSON.stringify([scene.instant, scene.hash, scene.wx]);
const scopeKey = s => JSON.stringify([s.engine, s.dpr, s.tier]);
const qualified = s => s.usable && s.version && s.settled && s.maskRegistered && s.metrics;
const protocol = (data, scene) => scene?.comparisonScope ?? (['tr1', 'db2', 'out2'].includes(data.plan) ? data.plan : 'stills');
const legibilityPlans = ['d-all', 'leg-half-full', 'leg-crescent', 'leg-weather', 'owner'];

function repeatCoverage(good, expected, metric, requiredCount = () => 2) {
  const missingComparators = [], missingRepeats = [], envelopes = [], complete = [];
  const distinctValues = samples => {
    const seen = new Set();
    return samples.flatMap(s => {
      const key = JSON.stringify([s.version, s.repeat, s.pixelSha256, s.servedSha256, s.pairedB0?.pixelSha256,
        s.maskSha256, s.reference?.pixelSha256, metric(s)]);
      if (s.pixelSha256 && seen.has(key)) return [];
      seen.add(key);
      return [metric(s)];
    });
  };
  for (const scope of expected) {
    const matches = good.filter(s => scopeKey(s) === scopeKey(scope));
    const byAcquisition = new Map();
    const finite = matches.filter(s => Number.isFinite(metric(s)));
    for (const s of matches) {
      const key = JSON.stringify([s.run, s.id]);
      if (!byAcquisition.has(key)) byAcquisition.set(key, []);
      byAcquisition.get(key).push(s);
    }
    const acquisitions = [], paired = [];
    for (const samples of byAcquisition.values()) {
      const [first] = samples;
      const measured = samples.filter(s => Number.isFinite(metric(s)));
      const repeats = measured.map(s => s.repeat).sort((a, b) => a - b);
      const required = requiredCount(first);
      const missing = Array.from({length: required}, (_, repeat) => repeat).filter(repeat => !repeats.includes(repeat));
      const duplicate = new Set(repeats).size !== repeats.length;
      acquisitions.push({run: first.run, id: first.id, version: first.version, required, repeats, missing, duplicate});
      if (!missing.length && !duplicate) paired.push(...measured);
    }
    if (!finite.length) missingComparators.push(scope);
    else if (!paired.length) missingRepeats.push(scope);
    if (matches.length) envelopes.push({...scope, acquisitions,
      repeats: [...new Set(finite.map(s => s.repeat))].sort((a, b) => a - b),
      spread: spread(distinctValues(finite))});
    if (paired.length) complete.push({...scope, values: distinctValues(paired)});
  }
  const gaps = [...missingComparators, ...missingRepeats];
  return {status: gaps.length ? 'INCOMPLETE' : 'COMPARABLE', missingComparators, missingRepeats, envelopes,
    refinedSpread: gaps.some(s => s.tier === 'refined') ? null : spread(
      complete.filter(s => s.tier === 'refined').flatMap(s => s.values))};
}

function opacityKey(sample) {
  const baseline = sample.pairedB0?.pixelSha256;
  const reference = sample.reference?.pixelSha256;
  const hidden = sample.opacityWitness?.admitted && sample.opacityWitness.pixelSha256;
  if (!qualified(sample) || !baseline || !reference || !hidden || !sample.maskSha256 || !sample.pixelSha256) return null;
  return JSON.stringify([physicalKey(sample.scene), sample.protocol, scopeKey(sample), sample.version, sample.repeat,
    sample.maskSha256, baseline, reference, hidden]);
}

function qualifyOpacity(samples, controls, acquisitions, expected) {
  if (!acquisitions.length) return {verdict: 'NOT_APPLICABLE', observations: [], missingScopes: []};
  const measured = samples.filter(s => s.plan === 'd-all');
  const observations = acquisitions.flatMap(acquisition => {
    const matches = measured.filter(s => s.run === acquisition.run && s.id === acquisition.id);
    const missing = Array.from({length: acquisition.repeats}, (_, repeat) => repeat)
      .filter(repeat => !matches.some(s => s.repeat === repeat));
    return [...matches, ...missing.map(repeat => ({...acquisition, repeat}))];
  });
  const evidence = observations.map(sample => {
    const admitted = qualified(sample);
    const earlyFailure = sample.usable && sample.earlyOpacityStop && opacityStop(sample.opacity) &&
      sample.captureAdmitted === true && sample.maskSha256 && sample.maskSha256 === sample.cellMaskSha256 &&
      sample.reference?.pixelSha256 &&
      sample.opacityWitness?.admitted && sample.opacityWitness.pixelSha256;
    const key = admitted ? opacityKey(sample) : null;
    const matches = key ? controls.get(key) ?? [] : [];
    const nominal = earlyFailure ? 'FAIL' : admitted ? sample.opacity?.verdict ?? 'INCONCLUSIVE' : 'INCONCLUSIVE';
    const verdict = nominal === 'FAIL' || matches.some(s => s.opacity.verdict === 'PASS') ? 'FAIL' :
      nominal === 'PASS' && matches.length && matches.every(s => s.opacity.verdict === 'FAIL' && s.opacity.coincidentPeaks > 0) ?
        'PASS' : 'INCONCLUSIVE';
    const reason = earlyFailure && !admitted ? 'admitted opacity stop before paired photometry' :
      !sample.file ? 'capture missing' : !admitted ? 'capture or pairing not admitted' :
      !sample.opacity ? 'opacity measurement missing' : sample.opacity.reason ?? sample.opacity.witnessLimit ?? null;
    return {run: sample.run, id: sample.id, engine: sample.engine, dpr: sample.dpr, tier: sample.tier, repeat: sample.repeat,
      nominal, observedVerdict: sample.opacity?.verdict ?? null, verdict, reason,
      controls: matches.map(s => ({run: s.run, id: s.id, repeat: s.repeat, verdict: s.opacity.verdict,
        coincidentPeaks: s.opacity.coincidentPeaks}))};
  });
  const missingScopes = expected.filter(scope => !acquisitions.some(a => scopeKey(a) === scopeKey(scope)));
  return {verdict: evidence.some(s => s.verdict === 'FAIL') ? 'FAIL' :
    !missingScopes.length && evidence.every(s => s.verdict === 'PASS') ? 'PASS' : 'INCONCLUSIVE',
    observations: evidence, missingScopes};
}

function qualifyAmended(row, samples, expected) {
  const result = {};
  if (row.style !== 'shipped' || !candidates.includes(row.arm)) return result;
  const phase = row.scene.f ?? samples.find(s => qualified(s) && Number.isFinite(s.state?.moon?.currentGeometry?.phaseFraction))
    ?.state.moon.currentGeometry.phaseFraction;
  const altitude = row.scene.alt ?? samples.find(s => qualified(s) && Number.isFinite(s.state?.moon?.currentGeometry?.altitudeDeg))
    ?.state.moon.currentGeometry.altitudeDeg;
  if (!(altitude <= -2 && phase >= 0.08)) return result;
  const refined = samples.filter(s => s.tier === 'refined');
  for (const [name, applicable] of [['inv4c', true], ['inv5c', phase >= 0.15 && phase <= 0.85]]) {
    if (!applicable) continue;
    const assessment = s => s.amended?.[name]?.qualification ?? 'INCONCLUSIVE';
    const observations = refined.map(s => ({run: s.run, id: s.id, engine: s.engine, version: s.version, dpr: s.dpr, repeat: s.repeat,
      pixelSha256: s.pixelSha256 ?? null, observed: assessment(s), verdict: qualified(s) ? assessment(s) : 'INCONCLUSIVE',
      limit: s.amendedLimit ?? null}));
    const coverage = repeatCoverage(refined.filter(qualified), expected.filter(s => s.tier === 'refined'),
      s => assessment(s) === 'PASS' ? 1 : null);
    result[name] = {verdict: observations.some(s => s.verdict === 'FAIL') ? 'FAIL' :
      coverage.status === 'COMPARABLE' && observations.every(s => s.verdict === 'PASS') ? 'PASS' : 'INCONCLUSIVE',
    missingComparators: coverage.missingComparators, missingRepeats: coverage.missingRepeats, observations};
  }
  return result;
}

const cellRecords = data => Array.isArray(data.cells) ? data.cells : [];

function reconcileCells(data, expected, obtained, recorded) {
  const duplicates = ids => [...new Set(ids.filter((id, i) => ids.indexOf(id) !== i))];
  const difference = (a, b) => [...new Set(a.filter(id => !b.includes(id)))];
  const checks = {
    duplicateExpected: duplicates(expected), duplicateObtained: duplicates(obtained), duplicateRecords: duplicates(recorded),
    unbackedObtained: difference(obtained, recorded), unlistedRecords: difference(recorded, obtained),
    unexpectedCells: difference([...obtained, ...recorded], expected),
    missingAtCompletion: data.disposition === 'completed' ? difference(expected, recorded) : [],
    invalidIds: [...expected, ...obtained, ...recorded].filter(id => typeof id !== 'string' || !id.trim())
  };
  return {valid: Array.isArray(data.cells) && Array.isArray(data.expectedCells) &&
    Array.isArray(data.obtainedCells) && expected.length > 0 &&
    Object.values(checks).every(ids => ids.length === 0), ...checks};
}

function summarize(runs) {
  const rows = new Map();
  const opacityControls = [], controlsByKey = new Map(), invariantFindings = [];
  const digests = new Set(runs.map(({data}) => data.indexSha256).filter(Boolean));
  assert.ok(digests.size <= 1, 'B0 entry digests differ');
  const toolDigests = new Set(runs.map(({data}) => data.measurementSha256).filter(Boolean));
  assert.ok(toolDigests.size <= 1, 'measurement source digests differ');
  const terminals = runs.map(({data, dir}, run) => {
    assert.ok(['r003f-p1/1', 'r003f-p1/2', 'r003f-p1/3'].includes(data.schema), 'unknown P1 receipt schema');
    assert.equal(data.commit, runs[0].data.commit, 'run subjects differ');
    const cells = cellRecords(data);
    const recordedCells = cells.map(c => c?.id);
    const expectedCells = Array.isArray(data.expectedCells) ? data.expectedCells : [];
    const obtainedCells = Array.isArray(data.obtainedCells) ? data.obtainedCells : recordedCells;
    const networkOnly = expectedCells.length === 1 && expectedCells[0] === 'network-red';
    const cellReconciliation = data.schema === 'r003f-p1/3' && !networkOnly && data.plan !== 'tr2' ?
      reconcileCells(data, expectedCells, obtainedCells, recordedCells) : null;
    const missingCells = expectedCells.filter(id => !obtainedCells.includes(id) ||
      cellReconciliation && !recordedCells.includes(id));
    const incompleteCells = cells.filter(cell => cell?.status === 'incomplete').map(cell => cell.id);
    const usable = data.schema === 'r003f-p1/3' && Boolean(data.indexSha256) &&
      /^[a-f0-9]{64}$/.test(data.measurementSha256) && data.isolationFinalized === true &&
      data.network?.ok === true && data.network.allowedOffLoopback === 0 &&
      ['completed', 'incomplete', 'andon'].includes(data.disposition) &&
      !networkOnly && cellReconciliation?.valid !== false;
    const isolationFailed = data.disposition === 'isolation-failed' || data.network?.ok === false || data.network?.allowedOffLoopback > 0;
    return {run, source: dir, plan: data.plan, commit: data.commit, measurementSha256: data.measurementSha256 ?? null,
      disposition: data.disposition ?? 'unrecorded', usable, isolationFailed,
      expectedCells, obtainedCells, missingCells, incompleteCells, cellReconciliation,
      andon: data.andon ?? null, error: data.error ?? null,
      cleanupErrors: cells.flatMap(cell => (cell?.cleanupErrors ?? []).map(error => ({cell: cell.id, ...error}))),
      isolationFinalized: data.isolationFinalized === true, finalizationErrors: data.finalizationErrors ?? null};
  });
  for (const [run, {data}] of runs.entries()) {
    const workerOnly = data.control === 'worker-only';
    for (const cell of cellRecords(data)) {
      if (!cell || typeof cell !== 'object') continue;
      const rowProtocol = protocol(data, cell.scene);
      const stop = terminals[run].andon;
      const sample = cap => ({...cap, run, id: cell.id, scene: cell.scene, protocol: rowProtocol, reference: cell.reference,
        opacityWitness: cell.opacityWitness, cellMaskSha256: cell.maskSha256, plan: data.plan,
        usable: terminals[run].usable, requestedRepeats: data.repeats,
        earlyOpacityStop: data.disposition === 'andon' && stop?.row === 'F-INV-3' && stop.cell === cell.id && stop.arm === cap.arm &&
          stop.repeat === cap.repeat && stop.file === cap.file && Boolean(cap.pixelSha256) && stop.pixelSha256 === cap.pixelSha256,
        engine: data.engine, version: data.version, dpr: data.dpr, tier: data.tier});
      const captures = [];
      for (const cap of cell.captures ?? []) {
        const terminal = terminals[run];
        const evidence = terminal.isolationFailed ? 'ISOLATION_FAILED' : !terminal.usable ? 'PROVISIONAL' :
          (cap.captureAdmitted ?? cap.settled) ? 'ADMISSIBLE' : 'UNADMITTED';
        const provenance = {run, cell: cell.id, arm: cap.arm, repeat: cap.repeat ?? null, file: cap.file ?? null,
          pixelSha256: cap.pixelSha256 ?? null, evidence};
        if (cap.inv1) invariantFindings.push({...provenance, ...cap.inv1, row: 'F-INV-1', stopSignal: Boolean(stopFor(cap.inv1))});
        if (cap.inv2) invariantFindings.push({...provenance, ...cap.inv2, row: 'F-INV-2', stopSignal: Boolean(stopFor(cap.inv2))});
        for (const predicate of ['DB1', 'DB2', 'DB3']) {
          const score = cap[predicate.toLowerCase()];
          if (score) invariantFindings.push({...provenance, ...score, row: 'F-DB', predicate, stopSignal: Boolean(stopFor(score))});
        }
        if (cap.opacity) invariantFindings.push({...provenance, ...cap.opacity, row: 'F-INV-3', stopSignal: Boolean(opacityStop(cap.opacity))});
        if (cap.blackMoon) invariantFindings.push({...provenance, ...cap.blackMoon, row: 'F-INV-4', stopSignal: Boolean(stopFor(cap.blackMoon))});
        if (cap.cloudComparison) invariantFindings.push({...provenance, ...cap.cloudComparison, cloud: cap.cloud,
          row: 'F-LEG-4', stopSignal: Boolean(cloudStop(cap.cloudComparison))});
        if (Number.isInteger(cap.repeat)) captures.push(cap);
      }
      if (data.plan === 'd-all' && data.style === 'shipped' && data.control === 'leaky-coverage' && !data.gpuRasterDisabled) {
        for (const cap of captures.filter(c => c.arm === 'CONTROL')) {
          const control = sample(cap), key = opacityKey(control);
          opacityControls.push(control);
          if (key && cap.opacity?.hiddenSkyPeaks > 0) {
            if (!controlsByKey.has(key)) controlsByKey.set(key, []);
            controlsByKey.get(key).push(control);
          }
        }
      }
      if (!cell.scene || (data.style !== 'shipped' && data.plan !== 'out2') || (!workerOnly && data.control !== null) ||
          data.gpuRasterDisabled || data.motion) continue;
      if (!captures.length && !['d-all', 'leg-half-full', 'leg-crescent', 'leg-weather', 'owner',
        'physical', 'owner-physical-control', 'tr1', 'db2', 'out2'].includes(data.plan)) continue;
      for (const arm of new Set([...(data.arms ?? []), ...captures.map(cap => cap.arm)])) {
        // B0 runs unmodified even in a worker-only session. The seed applies to treatment arms.
        if (workerOnly && (arm === 'B0' || !candidates.includes(arm))) continue;
        const key = comparisonKey({scene: cell.scene, protocol: rowProtocol, arm, style: data.style}, workerOnly);
        if (!rows.has(key)) rows.set(key, {cell: cell.id, scene: cell.scene, protocol: rowProtocol,
          arm, workerOnly, style: data.style, samples: [], opacityAcquisitions: [], weatherOnly: true, surfaceApplicable: false});
        const row = rows.get(key);
        row.weatherOnly &&= data.plan === 'leg-weather' && (cell.scene.wxName !== 'clear' || cell.scene.instant !== PLANS.owner[0].instant);
        row.surfaceApplicable ||= legibilityPlans.includes(data.plan) && (cell.scene.f == null || cell.scene.f > 0.02);
        if (data.plan === 'd-all') row.opacityAcquisitions.push({run, id: cell.id, engine: data.engine, dpr: data.dpr, tier: data.tier,
          repeats: Math.max(2, data.repeats ?? 2)});
        row.samples.push(...captures.filter(cap => cap.arm === arm).map(sample));
      }
    }
  }
  const compared = [...rows.values()].map(({samples, opacityAcquisitions, weatherOnly, surfaceApplicable, ...row}) => {
    const good = samples.filter(qualified);
    const refined = good.filter(s => s.tier === 'refined');
    const dprs = ['tr1', 'db2'].includes(row.protocol) || weatherOnly ? [1] : [1, 2];
    const expected = engines.flatMap(engine => dprs.flatMap(dpr => tiers.map(tier => ({engine, dpr, tier}))));
    const metricName = row.scene.f != null && row.scene.f <= 0.02 ? 'disc8.median' : 'dLitSky';
    const metric = s => metricName === 'disc8.median' ? s.metrics.disc8?.median : s.metrics.dLitSky;
    const legibility = repeatCoverage(good, expected, metric);
    const out2 = row.protocol === 'out2' ? repeatCoverage(good, expected,
      s => s.pairedB0?.pixelSha256 ? s.diff?.classes?.outside106 : null,
      s => Math.max(10, s.requestedRepeats ?? 10)) : null;
    const db2 = row.protocol === 'db2' ? repeatCoverage(good, expected, s =>
      s.db2?.verdict === 'PASS' ? 1 : s.db2?.verdict === 'FAIL' ? 0 : null) : null;
    const coverage = out2 ?? db2 ?? legibility;
    const physical = metricName === 'dLitSky' ?
      repeatCoverage(refined, expected.filter(s => s.tier === 'refined'), s => s.physMinusCandidate) : null;
    const {deltas, surface} = compareSurfaces(good, refined, expected, surfaceApplicable);
    return {...row, status: coverage.status, metric: out2 ? 'paired outside pixel changes' : db2 ? 'DB2 (1=PASS, 0=FAIL)' : metricName,
      spread: coverage.refinedSpread,
      legibilityEstimate: out2 ? {metric: metricName, ...legibility} : null,
      missingComparators: coverage.missingComparators, missingRepeats: coverage.missingRepeats,
      repeatEnvelopes: coverage.envelopes, physicalStatus: physical?.status ?? 'NOT_APPLICABLE',
      physicalSpread: physical?.refinedSpread ?? null, physicalMissingComparators: physical?.missingComparators ?? [],
      physicalMissingRepeats: physical?.missingRepeats ?? [], physicalRepeatEnvelopes: physical?.envelopes ?? [],
      deltas, surface, amendedQualification: row.workerOnly ? {} : qualifyAmended(row, samples, expected),
      opacityQualification: qualifyOpacity(samples, controlsByKey, opacityAcquisitions, expected), samples};
  });
  const motion = motionComparisons(runs, terminals);
  const transitions = runs.flatMap(({data}, run) => {
    if (data.plan !== 'tr1') return [];
    const {control, engine, dpr, tier, version} = data;
    return transition(cellRecords(data), data.arms ?? [], data.repeats ?? 2).map(row =>
      ({...row, run, control, engine, dpr, tier, version, usable: terminals[run].usable}));
  });
  const nominalTransitions = transitions.filter(row => row.control === null && row.usable);
  const nominal = compared.filter(row => !row.workerOnly), surfaceControls = compared.filter(row => row.workerOnly);
  const workerByRow = new Map(surfaceControls.map(row => [comparisonKey(row, true), row]));
  for (const row of nominal) {
    row.surfaceQualification = qualifySurface(row, workerByRow.get(comparisonKey(row, true)));
  }
  const amended = nominal.flatMap(row => Object.values(row.amendedQualification));
  const sensitivity = motion.flatMap(row => row.stepBlendQualification ? [row.stepBlendQualification.verdict] : []);
  return {status: invariantFindings.some(f => f.stopSignal && f.evidence === 'ADMISSIBLE') ||
    nominal.some(row => row.surfaceQualification.verdict === 'FAIL' || row.opacityQualification.verdict === 'FAIL') ||
    amended.some(row => row.verdict === 'FAIL') || sensitivity.includes('FAIL') ||
    nominalTransitions.some(row => row.monotonic === 'FAIL') ||
    motion.some(row => row.control === null && row.verdict === 'FAIL') ? 'FAIL' :
    terminals.some(r => r.isolationFailed) ? 'ISOLATION_FAILED' :
    terminals.some(r => r.disposition !== 'completed' || !r.usable || r.missingCells.length || r.incompleteCells.length) ||
    nominal.some(row => row.status === 'INCOMPLETE' || row.physicalStatus === 'INCOMPLETE' || row.surface.verdict === 'INCONCLUSIVE' ||
      row.surfaceQualification.verdict === 'INCONCLUSIVE' ||
      row.opacityQualification.verdict === 'INCONCLUSIVE' || row.opacityQualification.missingScopes.length) ||
    surfaceControls.some(row => row.status === 'INCOMPLETE' || row.surface.verdict === 'INCONCLUSIVE') ||
    amended.some(row => row.verdict === 'INCONCLUSIVE') || sensitivity.includes('INCONCLUSIVE') ||
    nominalTransitions.some(row => row.monotonic === 'INCONCLUSIVE') ||
    invariantFindings.some(f => f.row === 'F-INV-2' && !f.seeded && f.verdict === 'INCONCLUSIVE') ||
    motion.some(row => row.verdict === 'INCONCLUSIVE') ? 'INCOMPLETE' : 'RECORDED',
    measurementSha256: [...toolDigests][0] ?? null, reporterSha256: measurementSha256,
    runs: terminals, rows: nominal, invariantFindings, opacityControls, surfaceControls, transition: transitions, motion};
}

function comparisonKey(row, workerOnly) {
  return JSON.stringify([physicalKey(row.scene), row.protocol, row.arm, workerOnly, row.style]);
}

function compareSurfaces(good, refined, expected, applicable) {
  const samePair = (r, i) => i.engine === r.engine && i.dpr === r.dpr && i.version === r.version &&
    i.plan === r.plan && i.repeat === r.repeat && Boolean(r.maskSha256) && i.maskSha256 === r.maskSha256;
  const initial = good.filter(s => s.tier === 'initial');
  const deltas = refined.map(r => {
    const pairs = initial.filter(i => samePair(r, i)).map(i => {
      const delta = Number.isFinite(r.metrics.litL) && Number.isFinite(i.metrics.litL) ? r.metrics.litL - i.metrics.litL : null;
      const initialIdentity = i.state?.surface?.identity ?? null;
      const witness = i.initialIntervention;
      const initialIntervention = initialIdentity && witness?.identity === initialIdentity &&
        Number.isFinite(witness.g0) && Number.isFinite(witness.g) && typeof witness.bytesEqualB0 === 'boolean' ? witness : null;
      return {initialRun: i.run, initialId: i.id, initialIdentity, initialIntervention,
        altitude: i.state?.moon?.currentGeometry?.altitudeDeg ?? null,
        delta, verdict: delta == null ? 'INCONCLUSIVE' : Math.abs(delta) <= 0.5 ? 'PASS' : 'FAIL'};
    });
    const verdict = pairs.some(p => p.verdict === 'FAIL') ? 'FAIL' :
      pairs.length && pairs.every(p => p.verdict === 'PASS') ? 'PASS' : 'INCONCLUSIVE';
    return {engine: r.engine, dpr: r.dpr, repeat: r.repeat, refinedRun: r.run, refinedId: r.id, initialRuns: pairs.map(p => p.initialRun),
      version: r.version, plan: r.plan, maskSha256: r.maskSha256, refinedMinusInitial: spread(pairs.map(p => p.delta)), pairs, verdict};
  });
  const pairKey = (d, pair) => JSON.stringify([d.engine, d.dpr, d.refinedRun, d.refinedId, pair.initialRun, pair.initialId]);
  const pairedRepeats = new Map();
  for (const d of deltas) {
    for (const pair of d.pairs.filter(p => p.verdict !== 'INCONCLUSIVE')) {
      const key = pairKey(d, pair);
      if (!pairedRepeats.has(key)) pairedRepeats.set(key, {engine: d.engine, dpr: d.dpr, repeats: []});
      pairedRepeats.get(key).repeats.push(d.repeat);
    }
  }
  const completePair = p => p && p.repeats.includes(0) && p.repeats.includes(1) &&
    new Set(p.repeats).size === p.repeats.length;
  for (const d of deltas) {
    for (const pair of d.pairs) {
      pair.completeRepeats = Boolean(completePair(pairedRepeats.get(pairKey(d, pair))));
    }
  }
  const missingScopes = expected.filter(s => s.tier === 'refined' && ![...pairedRepeats.values()].some(p =>
    p.engine === s.engine && p.dpr === s.dpr && completePair(p)));
  const unmatchedInitial = initial.filter(i => !refined.some(r => samePair(r, i)))
    .map(i => ({run: i.run, engine: i.engine, dpr: i.dpr, repeat: i.repeat}));
  return {deltas, surface: {verdict: !applicable ? 'NOT_APPLICABLE' : deltas.some(d => d.verdict === 'FAIL') ? 'FAIL' :
    missingScopes.length || unmatchedInitial.length || deltas.some(d => d.verdict === 'INCONCLUSIVE') ? 'INCONCLUSIVE' : 'PASS',
    missingScopes: applicable ? missingScopes : [], unmatchedInitial: applicable ? unmatchedInitial : []}};
}

function interventionApplicability(altitude, intervention, arm) {
  if (altitude >= 4) return 'physical-only';
  if (!Number.isFinite(altitude) || !intervention) return 'unknown';
  if (intervention.bytesEqualB0) return 'identical';
  if (intervention.g > intervention.g0) return 'changed';
  return intervention.g === intervention.g0 && arm.endsWith('+T') ? 'tone-only' : 'unknown';
}

function qualifySurface(row, control) {
  if (row.surface.verdict === 'NOT_APPLICABLE' || row.arm === 'B0' || !candidates.includes(row.arm)) {
    return {verdict: row.surface.verdict, required: false, observations: []};
  }
  const key = d => JSON.stringify([d.engine, d.dpr, d.version, d.plan, d.repeat, d.maskSha256]);
  const observations = row.deltas.flatMap(d => (d.pairs.length ? d.pairs : [null]).map(pair => {
    const altitude = row.scene.alt ?? pair?.altitude;
    const intervention = pair?.initialIntervention ?? null;
    const applicability = interventionApplicability(altitude, intervention, row.arm);
    const controls = applicability === 'changed' ? (control?.deltas ?? []).filter(seed => key(seed) === key(d)).flatMap(seed =>
      seed.pairs.filter(p => p.initialIdentity === pair.initialIdentity)
        .map(p => ({...p, refinedRun: seed.refinedRun, refinedId: seed.refinedId}))) : [];
    const nominal = pair?.verdict ?? 'INCONCLUSIVE';
    const verdict = nominal === 'FAIL' || controls.some(seed => seed.verdict === 'PASS') ? 'FAIL' :
      nominal === 'PASS' && (['identical', 'physical-only', 'tone-only'].includes(applicability) ||
        controls.length && controls.every(seed => seed.verdict === 'FAIL' && seed.completeRepeats)) ? 'PASS' : 'INCONCLUSIVE';
    return {engine: d.engine, dpr: d.dpr, repeat: d.repeat, refinedRun: d.refinedRun, refinedId: d.refinedId,
      initialRun: pair?.initialRun ?? null, nominal, applicability, intervention, verdict, controls};
  }));
  const verdict = row.surface.verdict === 'FAIL' || observations.some(o => o.verdict === 'FAIL') ? 'FAIL' :
    row.surface.verdict === 'PASS' && observations.every(o => o.verdict === 'PASS') ? 'PASS' : 'INCONCLUSIVE';
  const required = observations.some(o => o.applicability === 'changed') ? true :
    row.scene.alt >= 4 || row.surface.verdict === 'PASS' && observations.every(o => o.applicability !== 'unknown') ? false : null;
  return {verdict, required, observations};
}

const motionScope = ({phase, start, engine, version, dpr, tier}) => JSON.stringify([phase, start, engine, version, dpr, tier]);

function qualifyStepBlend(group, seeds) {
  const preferences = ['reduce', 'no-preference'].map(reducedMotion => {
    const nominal = group.samples.filter(s => !s.seededSession && s.usable && s.reducedMotion === reducedMotion &&
      s.base?.numericComplete);
    const matches = seeds.filter(s => s.usable && s.reducedMotion === reducedMotion &&
      nominal.some(n => JSON.stringify(n.base.minutes) === JSON.stringify(s.base?.minutes)));
    const controls = matches.map(s => ({run: s.run, arm: s.arm.arm, servedSha256: s.arm.sha256, db3: compareDb3(s.base, s.arm)}));
    const verdict = controls.some(s => s.db3 === 'PASS') ? 'FAIL' :
      controls.length && controls.every(s => s.db3 === 'FAIL') ? 'PASS' : 'INCONCLUSIVE';
    return {reducedMotion, verdict, controls};
  });
  return {preferences, verdict: preferences.some(p => p.verdict === 'FAIL') ? 'FAIL' :
    preferences.every(p => p.verdict === 'PASS') ? 'PASS' : 'INCONCLUSIVE'};
}

function motionComparisons(runs, terminals) {
  const groups = new Map();
  for (const [run, {data}] of runs.entries()) {
    if (!data.motion) continue;
    const {phase, start, reducedMotion, runs: series} = data.motion;
    const scope = {phase, start, engine: data.engine, version: data.version, dpr: data.dpr, tier: data.tier};
    for (const arm of series) {
      const control = arm.arm === 'B0' ? null : arm.control ?? data.control ?? null;
      const key = JSON.stringify([motionScope(scope), control, arm.arm]);
      if (!groups.has(key)) groups.set(key, {...scope, arm: arm.arm, control, samples: []});
      groups.get(key).samples.push({run, reducedMotion, arm, base: series.find(r => r.arm === 'B0'),
        usable: terminals[run].usable, seededSession: Boolean(data.control), indexSha256: data.indexSha256,
        mainRuntime: data.mainRuntime === true && data.mainComparator === mainComparator});
    }
  }
  const seedsByScope = new Map();
  for (const group of groups.values()) {
    if (group.arm !== 'CONTROL' || group.control !== 'step-blend') continue;
    const identity = mainStepBlendIdentity();
    const key = motionScope(group);
    if (!seedsByScope.has(key)) seedsByScope.set(key, []);
    seedsByScope.get(key).push(...group.samples.filter(s => s.mainRuntime && s.indexSha256 === identity.baseline &&
      s.base?.sha256 === identity.baseline && s.arm.sha256 === identity.seed));
  }
  return [...groups.values()].map(group => {
    const reduced = group.samples.filter(s => s.usable && s.reducedMotion === 'reduce');
    const full = group.samples.filter(s => s.usable && s.reducedMotion === 'no-preference');
    const individual = group.samples.map(s => ({run: s.run, reducedMotion: s.reducedMotion, usable: s.usable,
      minutes: s.arm.minutes, db2: s.arm.coOnset, db3: compareDb3(s.base, s.arm), db3Violation: db3Violation(s.base, s.arm),
      servedSha256: s.arm.sha256 ?? null, pixelOnset: s.arm.pixelOnset,
      frameDrop: s.arm.frameDrop, verdict: s.usable ? compareRuns(s.base, s.arm) : 'INCONCLUSIVE'}));
    const pairs = reduced.flatMap(r => full.map(f => {
      const comparable = JSON.stringify(r.arm.minutes) === JSON.stringify(f.arm.minutes);
      const verdicts = [compareRuns(r.base, r.arm), compareRuns(f.base, f.arm)];
      return {runs: [r.run, f.run], minutes: comparable ? r.arm.minutes : null,
        db3: [compareDb3(r.base, r.arm), compareDb3(f.base, f.arm)], db2: [r.arm.coOnset, f.arm.coOnset],
        pixelOnset: [r.arm.pixelOnset, f.arm.pixelOnset], frameDrop: [r.arm.frameDrop, f.arm.frameDrop],
        verdict: verdicts.includes('FAIL') ? 'FAIL' : !comparable || verdicts.includes('INCONCLUSIVE') ? 'INCONCLUSIVE' : 'PASS'};
    }));
    const {samples, ...scope} = group;
    const stepBlendQualification = group.control === null && samples.some(s => !s.seededSession) ?
      qualifyStepBlend(group, seedsByScope.get(motionScope(group)) ?? []) : null;
    return {...scope, stepBlendQualification,
      samples: individual, pairs, missingPreferences: [!reduced.length && 'reduce', !full.length && 'no-preference'].filter(Boolean),
      verdict: individual.some(s => s.verdict === 'FAIL') ? 'FAIL' :
        pairs.length && pairs.every(p => p.verdict === 'PASS') ? 'PASS' : 'INCONCLUSIVE'};
  });
}

function ownerStrips(rows) {
  const strips = [];
  const specs = [
    ...PLANS['d-all'].map(scene => ({scene, protocol: 'stills', dprs: [1, 2]})),
    ...PLANS.owner.map(scene => ({scene, protocol: 'stills', dprs: [1, 2]})),
    ...PLANS['leg-weather'].map(scene => ({scene, protocol: 'stills', dprs: [1]})),
    ...PLANS.tr1.map(scene => ({scene, protocol: 'tr1', dprs: [1]}))
  ];
  const seen = new Set();
  const available = (scene, protocol, arm, engine, dpr) => rows.find(row =>
    row.protocol === protocol && row.arm === arm && physicalKey(row.scene) === physicalKey(scene))
    ?.samples.filter(s => qualified(s) && s.repeat === 0 && s.engine === engine && s.dpr === dpr && s.tier === 'refined') ?? [];
  for (const {scene, protocol, dprs} of specs) {
    for (const engine of engines) for (const dpr of dprs) {
      const key = JSON.stringify([physicalKey(scene), protocol, engine, dpr]);
      if (seen.has(key)) continue;
      seen.add(key);
      const options = candidates.map(arm => available(scene, protocol, arm, engine, dpr));
      const matches = (base, candidate) => base.version === candidate.version && base.maskSha256 === candidate.maskSha256 &&
        base.reference?.pixelSha256 && base.reference.pixelSha256 === candidate.reference?.pixelSha256 &&
        base.pixelSha256 === candidate.pairedB0?.pixelSha256;
      const sets = options[0].map(base => [base, ...options.slice(1).map(samples => samples.find(s => matches(base, s)))]);
      const best = sets.sort((a, b) => b.filter(Boolean).length - a.filter(Boolean).length)[0] ?? [];
      const arms = candidates.map((arm, i) => ({label: arm, sample: best[i]}));
      const base = best[0];
      const comparator = base && physicalCell(scene, protocol, base.state);
      const phase = base?.state?.moon?.currentGeometry?.phaseFraction ?? scene.f;
      const sense = base?.state?.moon?.waxing ?? (scene.wax == null ? null : Boolean(scene.wax));
      const matched = comparator ? available(comparator, protocol, 'B0', engine, dpr).filter(s =>
        s.plan === (scene.owner ? 'owner-physical-control' : 'physical') && s.version === base.version &&
        s.state?.moon?.currentGeometry?.altitudeDeg === 20 && s.state.moon.currentGeometry.phaseFraction === phase &&
        s.state.moon.waxing === sense && s.state?.runtime?.up === 1) : [];
      const physicalControls = matched.map(s => {
        const {moonlightOpacity = null, cssBeam = null, eligible = null} = s.light ?? {};
        const verdict = !scene.owner || (s.state.mode === 'physical' && eligible === true &&
          Number.isFinite(moonlightOpacity) && moonlightOpacity > 0) ? 'PASS' :
          s.state.mode == null || eligible == null || !Number.isFinite(moonlightOpacity) ? 'INCONCLUSIVE' : 'FAIL';
        return {run: s.run, id: s.id, pixelSha256: s.pixelSha256, mode: s.state.mode ?? null, eligible,
          moonlightOpacity, cssBeam, verdict};
      });
      const plus20 = matched[physicalControls.findIndex(c => c.verdict === 'PASS')];
      const reference = base?.reference && {...base, file: base.reference.file, pixelSha256: base.reference.pixelSha256};
      const entries = [...arms, {label: 'REF', sample: reference}, {label: '+20° physical', sample: plus20}];
      const missing = entries.filter(entry => !entry.sample).map(entry => entry.label);
      strips.push({cell: scene.id, phase, sense,
        altitude: base?.state?.moon?.currentGeometry?.altitudeDeg ?? scene.alt, engine, dpr, missing, physicalControls, entries});
    }
  }
  return strips;
}

function sheet(runs, strips, out) {
  const images = path.join(out, 'images');
  fs.mkdirSync(images);
  const stored = new Set(), verified = new Map();
  const card = (file, expected, caption) => {
    if (!verified.has(file)) {
      const bytes = fs.readFileSync(file), digest = sha(bytes);
      assert.equal(digest, expected, 'capture digest mismatch');
      if (!stored.has(digest)) fs.writeFileSync(path.join(images, digest + '.png'), bytes, {flag: 'wx'});
      stored.add(digest);
      verified.set(file, digest);
    }
    assert.equal(verified.get(file), expected, 'capture digest mismatch');
    return {caption, sha256: expected, src: 'images/' + expected + '.png'};
  };
  const render = (card, scale) => `<figure><img width="${325 * scale}" height="${530 * scale}" src="${card.src}"><figcaption>${escape(card.caption)}<br><code>${escape(card.sha256)}</code></figcaption></figure>`;
  return '<!doctype html><html lang="en"><meta charset="utf-8"><title>R003F private contact sheet</title>' +
    '<style>body{font:14px system-ui}section{display:flex;gap:12px;overflow-x:auto}figure{margin:0}img{image-rendering:pixelated}figcaption{max-width:325px;overflow-wrap:anywhere}</style>' +
    `<h1>${strips.some(s => s.missing.length) ? 'Incomplete' : 'Complete'} · R003F owner strips</h1>` +
    strips.filter(strip => strip.entries.some(e => e.sample)).map(strip => {
      const label = `${strip.cell} · ${strip.engine} · DPR ${strip.dpr}`;
      const cards = strip.entries.filter(e => e.sample).map(({label: arm, sample}) =>
        card(path.join(runs[sample.run].dir, sample.id, sample.file), sample.pixelSha256, `${arm} · ${sample.version}`));
      return `<h2>${escape(label)}</h2><p>${strip.missing.length ? 'Missing ' + escape(strip.missing.join(', ')) : 'All comparators captured'}</p>` +
        [1, 3].map(scale => `<h3>${scale}×</h3><section>${cards.map(c => render(c, scale * strip.dpr)).join('')}</section>`).join('');
    }).join('') + '</html>\n';
}

function main(argv) {
  const {values, positionals} = parseArgs({args: argv, allowPositionals: true,
    options: {out: {type: 'string'}, sheet: {type: 'boolean'}}});
  assert.ok(values.out && positionals.length, '--out <fresh directory> <run directory> ...');
  const runs = positionals.map(dir => ({dir, data: JSON.parse(fs.readFileSync(path.join(dir, 'results.json'), 'utf8'))}));
  const report = summarize(runs);
  fs.mkdirSync(values.out);
  if (values.sheet) {
    const strips = ownerStrips(report.rows);
    report.ownerSheet = {status: strips.some(s => s.missing.length) ? 'INCOMPLETE' : 'COMPLETE',
      strips: strips.map(({entries, ...strip}) => strip)};
    fs.writeFileSync(path.join(values.out, 'private-sheet.html'), sheet(runs, strips, values.out));
  }
  fs.writeFileSync(path.join(values.out, 'comparison.json'), JSON.stringify(report, null, 2) + '\n');
}

if (require.main === module) {
  try { main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}

module.exports = {main, summarize, ownerStrips};
