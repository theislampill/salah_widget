'use strict';

const assert = require('node:assert/strict');
const {setTimeout: sleep} = require('node:timers/promises');
const B = require('./r003f_browser.cjs');
const M = require('./r003f_metrics.cjs');
const R = require('./r003f_rows.cjs');
const S = require('./r003f_scenes.cjs');

function scoreRun(frames) {
  const physical = frames.findIndex(f => f.altitude >= 4);
  let preOnset = physical - 1;
  while (preOnset >= 0 && !(frames[preOnset].altitude <= -2)) preOnset--;
  const blend = preOnset >= 0 ? frames.slice(preOnset, physical + 1) : [];
  const minutes = blend.map(f => f.minute);
  const steps = blend.slice(1).map((f, i) => ({minute: f.minute, increment: f.minute - blend[i].minute,
    rise: Number.isFinite(f.litL) && Number.isFinite(blend[i].litL) ? f.litL - blend[i].litL : null}));
  const numericComplete = blend.length >= 3 && blend.slice(1, -1).some(f => f.altitude > -2 && f.altitude < 4) &&
    steps.every(s => s.increment === 1 && s.rise !== null) &&
    blend.every(f => Number.isInteger(f.minute) && Number.isFinite(f.altitude) && f.stable &&
      f.surface?.visibleSource === 'refined-terrain' && f.surface.quality === 'empirical-adaptive' &&
      f.profileMode === 'calendar');
  // DB2 is scored per admitted frame. Missing clip endpoints block a positive
  // sequence result but cannot erase an observed violation.
  const coOnset = frames.some(f => f.stable && f.db2?.verdict === 'FAIL') ? 'FAIL' :
    R.verdict((blend.length > 0 && blend.every(f => f.stable &&
      typeof f.light?.eligible === 'boolean' && f.db2?.verdict === 'PASS')) || null);
  const lightMinute = blend.find((f, i) => i > 0 && f.light?.eligible === true && blend[i - 1].light?.eligible === false)?.minute ?? null;
  const riseMinute = numericComplete ? steps.find(s => s.rise > 0)?.minute ?? null : null;
  const pixelOnset = {lightMinute, riseMinute, verdict: R.verdict(
    coOnset === 'PASS' && lightMinute !== null && riseMinute !== null ? lightMinute === riseMinute : null)};
  const maximumPerMinute = numericComplete ? Math.max(...steps.map(s => s.rise)) : null;
  const skippedMinuteControl = numericComplete ? Math.max(...blend.slice(2).map((f, i) => f.litL - blend[i].litL)) : null;
  const frameDrop = {verdict: numericComplete && skippedMinuteControl > maximumPerMinute ? 'PASS' : 'INCONCLUSIVE'};
  return {minutes, steps, numericComplete, coOnset, pixelOnset, frameDrop,
    complete: coOnset !== 'INCONCLUSIVE' && pixelOnset.verdict !== 'INCONCLUSIVE' && frameDrop.verdict === 'PASS',
    maximumPerMinute, skippedMinuteControl};
}

function compareDb3(base, arm) {
  return !base?.numericComplete || !arm?.numericComplete || JSON.stringify(base.minutes) !== JSON.stringify(arm.minutes) ?
    'INCONCLUSIVE' : R.verdict(arm.maximumPerMinute <= base.maximumPerMinute);
}

function compareRuns(base, arm) {
  const checks = [base, arm].flatMap(run => [run?.coOnset, run?.pixelOnset?.verdict, run?.frameDrop?.verdict]);
  const db3 = compareDb3(base, arm);
  if (db3 === 'FAIL' || checks.includes('FAIL')) return 'FAIL';
  return checks.every(check => check === 'PASS') ? db3 : 'INCONCLUSIVE';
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
    const control = arm === 'B0' ? null : a.control;
    const {page, sha256} = await B.open(C, site, {...fixed, hash: fixed.hash + '&timeScale=60'},
      {arm: arm === 'CONTROL' ? 'B0' : arm, control});
    try {
      await page.waitForFunction(() => {
        const q = window.qaState?.()?.moonTruth?.currentGeometry;
        return q?.fresh && q.altitudeDeg >= -3 && q.altitudeDeg < -2;
      }, undefined, {timeout: 180000});
      const begun = performance.now(), frames = [];
      for (let s = 0; s < seconds; s++) {
        await sleep(Math.max(0, begun + 1000 * s - performance.now()));
        const name = `${arm}-frame-${String(s).padStart(3, '0')}`;
        const capture = await B.capture(page, dir, name, {cell: fixed, moving: true});
        const state = capture.state, geometry = state.moon?.currentGeometry;
        const inv1 = R.invariant(state, capture.admitted, fixed, control);
        if (R.stopFor(inv1)) return {...result,
          stopped: [{arm, file: name + '.png', pixelSha256: capture.sha256, state, settled: capture.admitted, inv1}]};
        const altitude = geometry?.altitudeDeg;
        const minute = geometry?.produced?.epochMinute ?? null;
        frames.push({s, elapsedMs: Math.round(performance.now() - begun), minute,
          stable: capture.admitted, reason: capture.reason, altitude, light: capture.admitted ? R.light(state) : null,
          db2: capture.admitted ? R.db2(state, altitude, phase) : null, geometry: capture.g,
          surface: state.surface, profileMode: B.profileMode(state),
          image: capture.img, sha256: capture.sha256});
      }
      const physical = frames.find(f => f.altitude >= 4);
      let masks = null;
      if (physical?.stable) {
        const ms = physical.minute * 60000;
        const at = {...fixed, instant: ms};
        const ref = await B.open(C, site, at);
        let reference;
        try {
          await ref.page.evaluate(() => window.SalahMoonRuntime.setProfile('reference'));
          const settled = await B.settle(ref.page, 'refined', 'reference', at);
          reference = await B.capture(ref.page, dir, arm + '-motion-REF', {settled, profile: 'reference', cell: at});
        } finally {
          await ref.page.close();
        }
        const referenceLight = R.lightObservation(reference, at, arm + '-motion-REF.png', arm);
        if (R.stopFor(referenceLight.inv1)) return {...result, stopped: [referenceLight]};
        const newborn = reference.admitted ? S.g0Cell(at, reference.state) : null;
        if (newborn) {
          const opened = await B.open(C, site, newborn);
          let g0;
          try {
            const settled = await B.settle(opened.page, 'refined', 'calendar', newborn);
            g0 = await B.capture(opened.page, dir, arm + '-motion-G0', {settled, cell: newborn});
          } finally {
            await opened.page.close();
          }
          const companionLight = R.lightObservation(g0, newborn, arm + '-motion-G0.png', arm);
          if (R.stopFor(companionLight.inv1)) return {...result, stopped: [companionLight]};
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
      runs.push({arm, sha256, frames, ...scoreRun(frames)});
    } finally {
      await page.close();
    }
  }
  return {...result,
    db3: runs.map(run => ({arm: run.arm, maximumPerMinute: run.maximumPerMinute,
      withinSetting: compareDb3(runs[0], run)})),
    fTr2: runs.map(run => ({arm: run.arm, db2: run.coOnset, pixelOnset: run.pixelOnset, frameDrop: run.frameDrop,
      withinSetting: compareRuns(runs[0], run),
      verdict: 'INCONCLUSIVE', reason: 'requires paired motion preferences'}))};
}

module.exports = {motion, scoreRun, compareDb3, compareRuns};
