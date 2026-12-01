'use strict';

const M = require('./r003f_metrics.cjs');
const {TR_ALTS} = require('./r003f_scenes.cjs');
const C = require('./r003f_criteria.cjs');
const {currentPaint} = require('./r003f_browser.cjs');
const {hasBlendControl} = require('./r003f_variants.cjs');

const verdict = pass => pass == null ? 'INCONCLUSIVE' : pass ? 'PASS' : 'FAIL';
const lightFields = ['eligibility', 'illumination', 'beam', 'cloudLight', 'localStarWash', 'localGlow',
  'halo', 'corona', 'paraselenae'];

function literal(baseline, ref, img, mask, geometry) {
  const measure = sample => M.cellMetrics(sample, mask, geometry, null);
  const b = measure(baseline), r = measure(ref), c = measure(img);
  const ratio = Number.isFinite(c.litCV / r.litCV) ? c.litCV / r.litCV : null;
  const compareDark = b.nDark > 0 && c.nDark > 0;
  const darkPass = compareDark ? c.darkLsd >= b.darkLsd : null;
  const terrainPass = ratio == null ? null : Math.abs(ratio - 1) <= 0.1;
  const rCross = M.terminatorCrossings(ref, mask, geometry);
  const cCross = new Map(M.terminatorCrossings(img, mask, geometry).map(p => [p.y, p.x]));
  const shifts = rCross.filter(p => cCross.has(p.y)).map(p => Math.abs(p.x - cCross.get(p.y)));
  const mean = shifts.length ? M.mean(shifts) : null, max = shifts.length ? Math.max(...shifts) : null;
  const missingSamples = rCross.length - shifts.length;
  const minimumMean = rCross.length ? shifts.reduce((sum, shift) => sum + shift, 0) / rCross.length : null;
  const geometryPass = max > 1 || minimumMean > 0.25 ? false : shifts.length > 0 && missingSamples === 0 ? true : null;
  return {
    inv4: {ratio, baselineDarkLsd: b.darkLsd, darkLsd: c.darkLsd, terrainPass, darkPass,
      verdict: verdict(terrainPass === false || darkPass === false ? false : terrainPass === true && darkPass === true ? true : null)},
    inv5: {samples: shifts.length, referenceSamples: rCross.length, missingSamples, mean, minimumMean, max, verdict: verdict(geometryPass)}
  };
}

function literalControls(baseline, ref, img, mask, geometry) {
  const model = C.prepare(baseline, ref, geometry, mask.G0, 0);
  const before = literal(baseline, ref, img, mask, geometry).inv4;
  // Fix the floor at the original lit median, then compare CV with the same image before the seed.
  const floor = literal(baseline, ref, C.mutate(model, img, 'floor', {floorQuantile: 0.5}), mask, geometry).inv4;
  const gamma = literal(ref, ref, C.mutate(model, ref, 'gamma'), mask, geometry).inv5;
  const floorReduction = floor.ratio == null || !(before.ratio > 0) ? null : 1 - floor.ratio / before.ratio;
  return {floor, gamma, refSelf: literal(ref, ref, ref, mask, geometry).inv5,
    floorReduction, floorDetected: verdict(floorReduction == null ? null : floorReduction > 0.1 && floor.verdict === 'FAIL'),
    gammaDetected: verdict(gamma.max == null ? null : gamma.max > 0.5)};
}

function skyControlPoints(mask, g, dpr, width) {
  const left = Math.ceil(2.2 * g.R);
  if (!mask.lit.every(p => p % width - left >= 8 * dpr)) return [];
  return mask.lit.map(p => p - left);
}

function skyControl(img, mask, g, dpr, sky, ui, visible) {
  const detector = 'translated lit mask; DOM UI and SVG arc geometry; header bounds +2 CSS px; 1.15× local median';
  const leftMinusLower = Number.isFinite(sky.Lleft) && Number.isFinite(sky.Llower) ? sky.Lleft - sky.Llower : null;
  const w = img.width, sample = skyControlPoints(mask, g, dpr, w);
  if (!sample.length || !Number.isFinite(sky.L)) return {verdict: 'INCONCLUSIVE',
    information: {pixels: 0, deltaL: null, leftMinusLower, detector}};
  const y = M.Yplane(img);
  const raw = M.Lstar(M.mean(sample.map(p => y[p]))) - sky.L;
  const clean = sample.filter(p => {
    if (!visible?.has(p)) return false;
    const x = (p % w + 0.5) / dpr, yy = (Math.floor(p / w) + 0.5) / dpr;
    if (x < 8 || x > w / dpr - 8 || yy < 8 || yy > img.height / dpr - 8) return false;
    if (ui.some(r => x >= r.x - 2 && x <= r.x + r.w + 2 && yy >= r.y - 2 && yy <= r.y + r.h + 2)) return false;
    // Local bright-point detector. This is an information-only sky sample.
    const neighbours = [-w - 1, -w, -w + 1, -1, 1, w - 1, w, w + 1].map(off => y[p + off]);
    return y[p] <= 1.15 * M.median(neighbours);
  });
  return {pixels: sample.length, raw, verdict: verdict(Math.abs(raw) <= 1),
    information: {pixels: clean.length, deltaL: clean.length ? M.Lstar(M.mean(clean.map(p => y[p]))) - sky.L : null,
      leftMinusLower, detector}};
}

function qualify(nominal, controls, refSelf = 0) {
  if (nominal === 'FAIL' || controls.includes('PASS') || (refSelf != null && refSelf !== 0)) return 'FAIL';
  return nominal === 'PASS' && controls.every(control => control === 'FAIL') && refSelf === 0 ? 'PASS' : 'INCONCLUSIVE';
}

function amended(baseline, ref, img, geometry, offset, declared, phase) {
  if (!declared || phase < 0.08) return null;
  if (declared.g0 >= 1) return {limitation: 'E(g) cannot separate foreground and surface at g0=1'};
  const model = C.prepare(baseline, ref, geometry, offset, declared.g0);
  const score = C.evaluate(model, img, declared.g);
  const mutants = {}, controlLimits = {};
  if (model.dark.length <= 20) controlLimits.earthshine = 'dark comparison requires more than 20 registered pixels';
  else if (!Number.isFinite(score.inv4c.baselineR)) controlLimits.earthshine = 'B0 and REF dark correlation is undefined';
  for (const defect of ['floor', 'blur', 'compression', 'earthshine', 'gamma']) {
    if (defect === 'earthshine' && controlLimits.earthshine) continue;
    mutants[defect] = verdict(C.evaluate(model, C.mutate(model, img, defect), declared.g).inv4c.pass);
  }
  if (declared.g > declared.g0) {
    mutants.wrongGain = declared.g * 1.05 <= 1 ? verdict(C.evaluate(model, img, declared.g * 1.05).inv4c.slopePass) : 'INCONCLUSIVE';
  }
  const inBand = phase >= 0.15 && phase <= 0.85;
  if (inBand) mutants.translation = verdict(C.evaluate(model, C.mutate(model, img, 'translation'), declared.g).inv5c.pass);
  const {translation, ...terrainControls} = mutants;
  const nominal4 = verdict(score.inv4c.pass), nominal5 = verdict(score.inv5c.pass);
  const refSelf = inBand ? C.evaluate(model, ref, 1).inv5c.residual : null;
  return {inv4c: {...score.inv4c, verdict: nominal4, qualification: qualify(nominal4, Object.values(terrainControls))}, inv5c: inBand
    ? {...score.inv5c, verdict: nominal5, refSelf, qualification: qualify(nominal5, [translation], refSelf)}
    : null, mutants, controlLimits, baselineIdentity: declared.g === declared.g0};
}

function peakFootprints(values, width, height, mask, threshold) {
  const eligible = new Set(mask), visited = new Uint8Array(values.length), peaks = [];
  for (const start of mask) {
    const value = values[start];
    if (visited[start] || !(value > threshold)) continue;
    const component = [start];
    visited[start] = 1;
    let higher = false, lower = false;
    for (const p of component) {
      const x = p % width, y = Math.floor(p / width);
      for (let yy = Math.max(0, y - 1); yy <= Math.min(height - 1, y + 1); yy++) {
        for (let xx = Math.max(0, x - 1); xx <= Math.min(width - 1, x + 1); xx++) {
          const q = yy * width + xx;
          if (values[q] > value) higher = true;
          else if (values[q] < value) lower = true;
          else if (!visited[q]) {
            visited[q] = 1;
            component.push(q);
          }
        }
      }
    }
    if (!higher && lower) peaks.push(component.filter(p => eligible.has(p)).sort((a, b) => a - b));
  }
  return peaks;
}

function opacity(img, ref, hidden, dark) {
  if (!dark.length) return {verdict: 'INCONCLUSIVE', reason: 'opacity mask is empty'};
  const y = M.Yplane(img), refY = M.Yplane(ref), sky = hidden ? M.Yplane(hidden) : null;
  const ratio = values => {
    const samples = dark.map(p => values[p]), median = M.median(samples);
    return median > 0 ? Math.max(...samples) / median : null;
  };
  const med = M.median(dark.map(p => y[p]));
  const brightPoints = peakFootprints(y, img.width, img.height, dark, 3 * med);
  const skyPeaks = sky ? peakFootprints(sky, img.width, img.height, dark, -Infinity) : [];
  const skyPeakPixels = new Set(skyPeaks.flat());
  const matches = brightPoints.filter(peak => peak.some(p => skyPeakPixels.has(p)));
  const candidateRatio = ratio(y), referenceRatio = ratio(refY);
  const pass = brightPoints.length || (candidateRatio != null && referenceRatio != null && candidateRatio > referenceRatio) ?
    false : !sky || !skyPeaks.length || candidateRatio == null || referenceRatio == null ? null : true;
  return {candidateRatio, referenceRatio, peaks: brightPoints.length, hiddenSkyPeaks: skyPeaks.length,
    coincidentPeaks: matches.length, peakFootprints: brightPoints, coincidentFootprints: matches,
    stellarAttribution: matches.length ? 'unverified' : null, verdict: verdict(pass)};
}

function light(state) {
  const lunar = currentPaint(state)?.light;
  if (!lunar) return null;
  const cssBeam = typeof state.beam === 'string' && state.beam.trim() !== '' && Number.isFinite(+state.beam) ? +state.beam : null;
  const zero = lunar.eligible === false && cssBeam === 0 && state.moon.moonlightOpacity === 0 &&
    lightFields.every(k => lunar[k] === 0);
  return {...lunar, cssBeam, moonlightOpacity: state.moon.moonlightOpacity, zero, displayMode: state.mode,
    calendarLabelWithLight: lunar.eligible === true && state.mode?.endsWith('-calendar')};
}

function db2(state, expectedAltitude, expectedPhase, control) {
  const l = light(state);
  const up = state.runtime?.up;
  const paint = currentPaint(state), alt = paint?.altitudeDeg, f = paint?.phaseFraction;
  if (!l || typeof l.eligible !== 'boolean' || !state.runtime?.current || !Number.isFinite(up) ||
      state.presentable !== true || !(state.sunAltitude < -3) || !(f > 0.02) ||
      !Number.isFinite(expectedAltitude) || Math.abs(alt - expectedAltitude) > 1e-9 ||
      (expectedPhase != null && Math.abs(expectedPhase - f) > 1e-9)) return null;
  const expectedUp = Math.max(0, Math.min(1, (alt + 2) / 6));
  const weightMatches = Math.abs(up - expectedUp) < 1e-10;
  const eligibilityMatches = (up > 0) === l.eligible;
  return {up, expectedUp, alt, f, sunAltitude: state.sunAltitude, minute: paint.produced,
    eligible: l.eligible, displayMode: state.mode, seeded: hasBlendControl(control),
    weightMatches, eligibilityMatches, verdict: verdict(weightMatches && eligibilityMatches)};
}

function inv1(state, expected) {
  const paint = currentPaint(state), measured = light(state);
  // Test all observed prohibitions, in the product's reason precedence.
  const observedGuards = Object.entries({'surface-unavailable': state.presentable === false, daylight: state.sunAltitude >= -3,
    'below-horizon': paint?.altitudeDeg <= -2, 'near-new': paint?.phaseFraction <= 0.02})
    .filter(([, active]) => active).map(([guard]) => guard);
  const effectiveGuard = observedGuards[0] ?? null;
  expected ??= effectiveGuard;
  const expectedExercised = expected !== null && expected === effectiveGuard;
  const nonzero = value => Number.isFinite(value) && value !== 0;
  const forbidden = effectiveGuard && measured && (measured.eligible === true || nonzero(measured.cssBeam) ||
    nonzero(measured.moonlightOpacity) || lightFields.some(k => nonzero(measured[k])));
  const complete = expectedExercised && typeof state.presentable === 'boolean' &&
    measured && typeof measured.eligible === 'boolean' && Number.isFinite(measured.cssBeam) &&
    Number.isFinite(measured.moonlightOpacity) && lightFields.every(k => Number.isFinite(measured[k]));
  return {expected, expectedExercised, observedGuards, effectiveGuard, light: measured,
    verdict: verdict(forbidden ? false : complete ? measured.zero && measured.reason === effectiveGuard : null)};
}

function invariant(state, admitted, cell, control, expected) {
  const geometry = state?.moon?.currentGeometry;
  expected ??= state?.presentable === false ? 'surface-unavailable' : state?.sunAltitude >= -3 ? 'daylight' :
    (cell.alt ?? geometry?.altitudeDeg) <= -2 ? 'below-horizon' : geometry?.phaseFraction <= 0.02 ? 'near-new' : null;
  const score = admitted ? inv1(state, expected) : {expected, expectedExercised: false, verdict: 'INCONCLUSIVE'};
  if (!score.expected) return null;
  return {...score, seeded: control?.split(',').includes('forced-light') === true,
    cause: score.verdict !== 'FAIL' ? null : score.light.zero ? 'unexpected ineligibility reason' : 'forbidden lunar light'};
}

const stopFor = score => score?.verdict === 'FAIL' && !score.seeded;

function lightObservation(capture, cell, file, arm = 'B0', control) {
  return {arm, file, pixelSha256: capture.sha256, state: capture.state,
    captureAdmitted: capture.admitted, settled: capture.admitted,
    inv1: invariant(capture.state, capture.admitted, cell, control)};
}

function opacityStop(score) {
  return score?.verdict === 'FAIL' && score.coincidentPeaks > 0 && !score.seeded;
}

const blendSceneKey = scene => JSON.stringify([scene.f, scene.wax, scene.instant, scene.H, scene.wx]);

function transition(cells, arms, repeats = 1) {
  const groups = new Map();
  for (const cell of cells.filter(c => Number.isFinite(c?.scene?.alt))) {
    const key = blendSceneKey(cell.scene);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(cell);
  }
  const result = [];
  for (const group of groups.values()) {
    const ordered = group.sort((a, b) => a.scene.alt - b.scene.alt);
    const {f, wax} = ordered[0].scene;
    for (const arm of arms) {
      const byRepeat = Array.from({length: repeats}, (_, repeat) => {
        const samples = ordered.map(c => {
          const frame = c.captures?.find(x => x.arm === arm && x.repeat === repeat &&
            x.settled && x.maskRegistered && x.captureAdmitted !== false);
          return {alt: c.scene.alt, litL: frame?.db1?.litL ?? frame?.metrics?.litL ?? null,
            referenceLitL: frame?.db1?.referenceLitL ?? frame?.referenceLitL ?? null,
            lowerLitL: frame?.db1?.lowerLitL ?? null, db1: frame?.db1?.verdict ?? null, db2: frame?.db2 ?? null,
            cell: c.id, file: frame?.file ?? null, pixelSha256: frame?.pixelSha256 ?? null};
        });
        const admitted = samples.filter(sample => Number.isFinite(sample.litL));
        const full = TR_ALTS.every(alt => admitted.filter(s => s.alt === alt).length === 1);
        const steps = admitted.slice(1).map((to, i) => ({from: admitted[i], to, rise: to.litL - admitted[i].litL}));
        const reversals = steps.filter(step => step.from.alt < step.to.alt && step.rise < 0);
        const diffs = samples.slice(1).map((s, i) =>
          Number.isFinite(s.litL) && Number.isFinite(samples[i].litL) ? s.litL - samples[i].litL : null);
        const minusOne = admitted.find(s => s.alt === -1)?.litL, floorLit = admitted.find(s => s.alt === -2)?.litL;
        return {repeat, samples, diffs, reversals, stepMinusTwoToMinusOne: minusOne == null || floorLit == null ? null : minusOne - floorLit,
          monotonic: reversals.length ? 'FAIL' : verdict(full || null)};
      });
      const {samples, diffs, stepMinusTwoToMinusOne} = byRepeat[0];
      const monotonic = byRepeat.some(row => row.monotonic === 'FAIL') ? 'FAIL' :
        byRepeat.every(row => row.monotonic === 'PASS') ? 'PASS' : 'INCONCLUSIVE';
      result.push({arm, f, wax, samples, diffs, stepMinusTwoToMinusOne, monotonic, byRepeat});
    }
  }
  return result;
}

function blackMoon(frame, witness, disc, dark) {
  const nonzero = (image, region) => region.some(p => {
    const i = p * 4, rgb = image.data;
    return rgb[i] || rgb[i + 1] || rgb[i + 2];
  });
  const regions = [['disc', disc], ['dark region', dark]].filter(([, pixels]) => pixels.length);
  const blackRegions = regions.filter(([, pixels]) => !nonzero(frame.img, pixels));
  const failure = blackRegions.find(([, pixels]) => nonzero(witness.img, pixels));
  return {verdict: failure ? 'FAIL' : regions.length && !blackRegions.length ? 'PASS' : 'INCONCLUSIVE',
    region: failure?.[0] ?? null, blackRegions: blackRegions.map(([name]) => name),
    witnessSha256: witness.sha256, visualReview: 'NOT RUN'};
}

const cloudStop = score => score?.verdict === 'FAIL' && score.attribution === 'candidate';

module.exports = {verdict, literal, literalControls, skyControlPoints, skyControl, qualify, amended, opacity, light, db2,
  inv1, invariant, stopFor, lightObservation, opacityStop, cloudStop, blackMoon, blendSceneKey, transition};
