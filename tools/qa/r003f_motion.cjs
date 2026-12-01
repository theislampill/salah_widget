'use strict';

const assert = require('node:assert/strict');
const {setTimeout: sleep} = require('node:timers/promises');
const B = require('./r003f_browser.cjs');
const M = require('./r003f_metrics.cjs');
const R = require('./r003f_rows.cjs');
const S = require('./r003f_scenes.cjs');

const registered = f => Number.isInteger(f.minute) && Number.isFinite(f.altitude) && Number.isFinite(f.litL) &&
  f.stable && f.surface?.visibleSource === 'refined-terrain' && f.surface.quality === 'empirical-adaptive' &&
  f.profileMode === 'calendar';
const frameIdentity = f => ({minute: f.minute, s: f.s ?? null, sha256: f.sha256 ?? null});

function scoreRun(frames) {
  const physical = frames.findIndex(f => f.altitude >= 4);
  const end = physical < 0 ? frames.length : physical + 1;
  let preOnset = (physical < 0 ? end : physical) - 1;
  while (preOnset >= 0 && !(frames[preOnset].altitude <= -2)) preOnset--;
  const blend = frames.slice(Math.max(0, preOnset), end);
  const endpoints = {preOnsetMinute: preOnset < 0 ? null : frames[preOnset].minute,
    physicalMinute: physical < 0 ? null : frames[physical].minute};
  const minutes = blend.map(f => f.minute);
  const steps = blend.slice(1).map((f, i) => ({minute: f.minute, increment: f.minute - blend[i].minute,
    rise: Number.isFinite(f.litL) && Number.isFinite(blend[i].litL) ? f.litL - blend[i].litL : null}));
  const observedSteps = steps.flatMap((step, i) => {
    const from = blend[i], to = blend[i + 1];
    return step.increment === 1 && registered(from) && registered(to) ?
      [{...step, from: frameIdentity(from), to: frameIdentity(to)}] : [];
  });
  const observedMaximumStep = largestStep(observedSteps);
  const endpointsPresent = preOnset >= 0 && physical >= 0;
  const numericComplete = endpointsPresent && blend.length >= 3 && blend.slice(1, -1).some(f => f.altitude > -2 && f.altitude < 4) &&
    steps.every(s => s.increment === 1) && blend.every(registered);
  // DB2 is scored per admitted frame. Missing clip endpoints block a positive
  // sequence result but cannot erase an observed violation.
  const coOnset = frames.some(f => f.stable && f.db2?.verdict === 'FAIL') ? 'FAIL' :
    R.verdict((endpointsPresent && blend.every(f => f.stable &&
      typeof f.light?.eligible === 'boolean' && f.db2?.verdict === 'PASS')) || null);
  const lightMinute = blend.find((f, i) => i > 0 && f.light?.eligible === true && blend[i - 1].light?.eligible === false)?.minute ?? null;
  const riseMinute = numericComplete ? steps.find(s => s.rise > 0)?.minute ?? null : null;
  const pixelOnset = {lightMinute, riseMinute, verdict: R.verdict(
    coOnset === 'PASS' && lightMinute !== null && riseMinute !== null ? lightMinute === riseMinute : null)};
  const maximumPerMinute = numericComplete ? observedMaximumStep.rise : null;
  const skippedMinuteControl = numericComplete ? Math.max(...blend.slice(2).map((f, i) => f.litL - blend[i].litL)) : null;
  const frameDrop = {verdict: numericComplete && skippedMinuteControl > maximumPerMinute ? 'PASS' : 'INCONCLUSIVE'};
  return {minutes, steps, endpoints, numericComplete, coOnset, pixelOnset, frameDrop, observedSteps,
    complete: coOnset !== 'INCONCLUSIVE' && pixelOnset.verdict !== 'INCONCLUSIVE' && frameDrop.verdict === 'PASS',
    maximumPerMinute, observedMaximumStep, skippedMinuteControl};
}

const largestStep = steps => steps.reduce((max, step) => !max || step.rise > max.rise ? step : max, null);

function db3Violation(base, arm) {
  if (!base?.numericComplete || !Number.isFinite(base.maximumPerMinute) || !arm?.minutes?.length) return null;
  const first = base.minutes[0], last = base.minutes.at(-1);
  const endpoints = arm.endpoints ?? {preOnsetMinute: arm.minutes[0], physicalMinute: arm.minutes.at(-1)};
  if (endpoints.preOnsetMinute != null && endpoints.preOnsetMinute !== first ||
      endpoints.physicalMinute != null && endpoints.physicalMinute !== last) return null;
  const observed = arm.observedSteps ?? (arm.observedMaximumStep ? [arm.observedMaximumStep] : []);
  return largestStep(observed.filter(step => step.rise > base.maximumPerMinute &&
    base.minutes.includes(step.from.minute) && base.minutes.includes(step.to.minute)));
}

function compareDb3(base, arm) {
  if (!base?.numericComplete || !Number.isFinite(base.maximumPerMinute) || !arm?.minutes?.length) return 'INCONCLUSIVE';
  if (JSON.stringify(base.minutes) === JSON.stringify(arm.minutes) && arm.numericComplete &&
      Number.isFinite(arm.maximumPerMinute)) return R.verdict(arm.maximumPerMinute <= base.maximumPerMinute);
  return db3Violation(base, arm) ? 'FAIL' : 'INCONCLUSIVE';
}

function compareRuns(base, arm) {
  const checks = [base, arm].flatMap(run => [run?.coOnset, run?.pixelOnset?.verdict, run?.frameDrop?.verdict]);
  const db3 = compareDb3(base, arm);
  if (db3 === 'FAIL' || checks.includes('FAIL')) return 'FAIL';
  return checks.every(check => check === 'PASS') ? db3 : 'INCONCLUSIVE';
}

function motionResult(result) {
  const {runs} = result, base = runs.find(run => run.arm === 'B0');
  return {...result,
    db3: runs.map(run => ({arm: run.arm, control: run.control, maximumPerMinute: run.maximumPerMinute,
      observedMaximumStep: run.observedMaximumStep, violatingStep: db3Violation(base, run), withinSetting: compareDb3(base, run)})),
    fTr2: runs.map(run => ({arm: run.arm, control: run.control, db2: run.coOnset, pixelOnset: run.pixelOnset, frameDrop: run.frameDrop,
      withinSetting: compareRuns(base, run),
      verdict: compareRuns(base, run) === 'FAIL' ? 'FAIL' : 'INCONCLUSIVE', reason: 'positive qualification requires paired motion preferences'}))};
}

async function motion(C, site, a, dir) {
  const phase = Number(a.phase);
  assert.ok([0.314, 0.99].includes(phase), 'use --phase 0.314 or 0.99');
  assert.ok(a.dpr === 1 && a.tier === 'refined', 'F-TR-2 uses DPR 1 and records the visible tier');
  const start = Date.parse(a.start);
  assert.ok(Number.isFinite(start), '--start requires UTC pre-roll before the selected moonrise');
  const seconds = Number(a.seconds ?? 40);
  assert.ok(Number.isInteger(seconds) && seconds > 25);
  const fixed = {...S.cell('moonrise', {f: phase, instant: start}), alt: null, H: null,
    hash: S.BASE + `&simMoon=${phase}&simWax=1`};

  // Measure G0 and REF while fixed at a fully raised comparison instant.
  // A separate reference date would mix the surface with a different view.
  const runs = [];
  const result = {phase, start: a.start, reducedMotion: a.motion ?? 'reduce', runs};
  for (const arm of a.arms) {
    const control = arm === 'B0' ? null : a.control ?? null;
    const {page, sha256} = await B.open(C, site, {...fixed, hash: fixed.hash + '&timeScale=60'},
      {arm: arm === 'CONTROL' ? 'B0' : arm, control});
    let stop, frameFile;
    try {
      await page.waitForFunction(() => {
        const q = window.qaState?.()?.moonTruth?.currentGeometry;
        return q?.fresh && q.altitudeDeg >= -3 && q.altitudeDeg < -2;
      }, undefined, {timeout: 180000});
      const begun = performance.now(), frames = [];
      for (let s = 0; s < seconds; s++) {
        await sleep(Math.max(0, begun + 1000 * s - performance.now()));
        const name = `${arm}-frame-${String(s).padStart(3, '0')}`;
        frameFile = name + '.png';
        const capture = await B.capture(page, dir, name, {cell: fixed, moving: true});
        const state = capture.state, geometry = state.moon?.currentGeometry;
        const observation = R.lightObservation(capture, fixed, frameFile, arm, control);
        const altitude = geometry?.altitudeDeg;
        observation.db2 = capture.admitted ? R.db2(state, altitude, phase, control) : null;
        if (R.stopFor(observation.inv1) || R.stopFor(observation.db2)) return stop = {...result, stopped: [observation]};
        const minute = geometry?.produced?.epochMinute ?? null;
        frames.push({s, elapsedMs: Math.round(performance.now() - begun), minute,
          stable: capture.admitted, reason: capture.reason, altitude, light: capture.admitted ? R.light(state) : null,
          db2: observation.db2, geometry: capture.g,
          surface: state.surface, profileMode: B.profileMode(state),
          image: capture.img, sha256: capture.sha256});
      }
      const physical = frames.find(f => f.altitude >= 4);
      let masks = null;
      if (physical?.stable) {
        const ms = physical.minute * 60000;
        const at = {...fixed, instant: ms};
        const ref = await B.open(C, site, at);
        const referenceFile = arm + '-motion-REF';
        let reference;
        try {
          await ref.page.evaluate(() => window.SalahMoonRuntime.setProfile('reference'));
          const settled = await B.settle(ref.page, 'refined', 'reference', at);
          reference = await B.capture(ref.page, dir, referenceFile, {settled, profile: 'reference', cell: at});
          const light = R.lightObservation(reference, at, referenceFile + '.png', arm);
          if (R.stopFor(light.inv1)) return stop = {...result, stopped: [light]};
        } finally {
          await B.closePages([{page: ref.page, file: referenceFile + '.png'}], stop);
        }
        const newborn = reference.admitted ? S.g0Cell(at, reference.state) : null;
        if (newborn) {
          const opened = await B.open(C, site, newborn);
          const companionFile = arm + '-motion-G0';
          let g0;
          try {
            const settled = await B.settle(opened.page, 'refined', 'calendar', newborn);
            g0 = await B.capture(opened.page, dir, companionFile, {settled, cell: newborn});
            const light = R.lightObservation(g0, newborn, companionFile + '.png', arm);
            if (R.stopFor(light.inv1)) return stop = {...result, stopped: [light]};
          } finally {
            await B.closePages([{page: opened.page, file: companionFile + '.png'}], stop);
          }
          if (g0.admitted && B.sameScene(reference.state, g0.state, {companion: true})) {
            const mask = M.masks(reference.img, reference.g, M.offsetG0(g0.img, g0.g));
            masks = mask.lit.map(p => [((p % reference.img.width) + 0.5 - reference.g.cx) / reference.g.R,
              (Math.floor(p / reference.img.width) + 0.5 - reference.g.cy) / reference.g.R]);
          }
        }
      }
      for (const f of frames) {
        if (masks?.length && f.stable) {
          const y = M.Yplane(f.image), w = f.image.width, h = f.image.height;
          const samples = masks.map(([x, y]) => [Math.floor(f.geometry.cx + x * f.geometry.R), Math.floor(f.geometry.cy + y * f.geometry.R)]);
          if (samples.every(([x, y]) => x >= 0 && x < w && y >= 0 && y < h)) {
            f.litL = M.Lstar(M.mean(samples.map(([x, yy]) => y[yy * w + x])));
          }
        }
        delete f.image;
      }
      const run = {arm, control, sha256, frames, ...scoreRun(frames)};
      runs.push(run);
      const base = runs[0];
      if (!control && compareDb3(base, run) === 'FAIL') {
        const step = db3Violation(base, run);
        const file = `${arm}-frame-${String(step.to.s).padStart(3, '0')}.png`;
        return stop = {...motionResult(result), stopped: [{arm, file, pixelSha256: step.to.sha256, captureAdmitted: true,
          db3: {verdict: 'FAIL', baseMaximumPerMinute: base.maximumPerMinute, maximumPerMinute: run.maximumPerMinute,
            minutes: run.minutes, step}}]};
      }
    } finally {
      await B.closePages([{page, file: frameFile}], stop);
    }
  }
  return motionResult(result);
}

module.exports = {motion, scoreRun, compareDb3, compareRuns, db3Violation};
