'use strict';

// Manual Playwright entry point. See docs/state-contracts/R003F.md.
// Every observation is appended to the run's results log (r003f_log.cjs) before the
// next step. Whether to stop, and every verdict, comes from r003f_verdict.cjs over that
// log; this controller only acquires, measures and records.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseArgs} = require('node:util');
const B = require('./r003f_browser.cjs');
const S = require('./r003f_scenes.cjs');
const M = require('./r003f_metrics.cjs');
const R = require('./r003f_rows.cjs');
const L = require('./r003f_log.cjs');
const V = require('./r003f_verdict.cjs');
const {decodePng} = require('./r0041/png.cjs');
const VAR = require('./r003f_variants.cjs');
const {motion} = require('./r003f_motion.cjs');
const {blendSceneKey} = R;
const measurementSha256 = B.sourceDigest(module);
const repeatMinimum = {out2: 10, out3: 20};

const options = Object.fromEntries(['commit', 'out', 'engine', 'dpr', 'tier', 'plan', 'only', 'arms', 'repeat', 'style', 'control',
  'playwright', 'motion', 'start', 'phase', 'seconds'].map(k => [k, {type: 'string'}]));
for (const k of ['gpu-off', 'net-red', 'help']) options[k] = {type: 'boolean'};
function args(argv) {
  const {values: a} = parseArgs({args: argv, options});
  if (a.help) return a;
  a.engine ??= 'chromium';
  a.dpr = Number(a.dpr ?? 1);
  a.tier ??= 'refined';
  a.plan ??= 'd-all';
  a.style ??= 'shipped';
  a.arms = (a.arms ?? 'B0').split(',');
  const minimum = repeatMinimum[a.plan] ?? 2;
  a.repeat = Number(a.repeat ?? minimum);
  assert.ok(a.out && a.commit, '--commit and fresh --out required');
  assert.ok(['chromium', 'firefox', 'webkit'].includes(a.engine) && [1, 2].includes(a.dpr));
  assert.ok(['initial', 'refined'].includes(a.tier) && Object.hasOwn(S.STYLES, a.style));
  assert.ok(Object.hasOwn(S.PLANS, a.plan) || a.plan === 'tr2');
  assert.ok(Number.isInteger(a.repeat) && a.repeat >= minimum, `${a.plan} requires at least ${minimum} repeat pairs`);
  assert.equal(new Set(a.arms).size, a.arms.length, 'duplicate arms');
  assert.ok(a.arms[0] === 'B0' && a.arms.every(id => [...VAR.candidates, 'B2', 'NOCAP', ...(a.control ? ['CONTROL'] : [])].includes(id)));
  if (a.motion) assert.ok(['reduce', 'no-preference'].includes(a.motion));
  if (a['gpu-off']) assert.equal(a.engine, 'chromium', 'GPU-raster toggle implemented only for Chromium');
  return a;
}

// The session seed applies to treatment arms; B0 always runs unmodified.
const seedFor = (a, arm) => arm === 'B0' ? null : a.control ?? null;
function controlsFor(a, cell, arm) {
  return [...new Set([cell.control, seedFor(a, arm)].filter(Boolean))].join(',') || null;
}

// Recording helpers bound to one cell. `halted()` is the verdict module's stop over the log.
function recorder(a, cell, scene = null) {
  a.log ??= L.open(null);
  const log = a.log;
  // main() opens each cell; a direct call (offline tests) opens its own.
  if (!log.records().some(r => r.kind === 'cell' && r.cell === cell)) log.append('cell', {cell, scene});
  const r = {
    capture(capture, {arm = 'B0', repeat = null, role, file, admitted = capture.admitted, reason = capture.reason, stage = 'frame'}) {
      log.append('capture', {cell, arm, repeat, role, file, pixelSha256: capture.sha256 ?? null,
        servedSha256: capture.entrySha256 ?? null, control: seedFor(a, arm), admitted: admitted === true, reason: reason || null, stage});
    },
    obs(predicate, value, {arm = 'B0', repeat = null, file = null, pixelSha256 = null, identities = {}, stage = 'frame'} = {}) {
      if (value == null) return;
      log.append('obs', {cell, arm, repeat, file, pixelSha256, control: arm == null ? null : seedFor(a, arm), predicate,
        identities, value, stage});
    },
    // A light observation: the capture record, then its F-INV-1 measurement.
    light(observation, capture, role, {arm = observation.arm, repeat = null} = {}) {
      r.capture(capture, {arm, repeat, role, file: observation.file});
      r.obs('inv1', observation.inv1, {arm, repeat, file: observation.file, pixelSha256: capture.sha256 ?? null});
    },
    halted: () => V.stop(log.records()),
    // Page-close failures are recorded; they are absorbed only once the run is stopping.
    onClose: (file, error) => {
      log.append('fault', {cause: 'cleanup', message: error.message, cell, file});
      return Boolean(r.halted());
    }
  };
  return r;
}

async function sample(C, site, a, cell, dir, name, options = {}) {
  const open = await B.open(C, site, cell, options);
  const tier = options.tier ?? 'refined';
  const status = await B.settle(open.page, tier, 'calendar', cell);
  const capture = await B.capture(open.page, dir, name, {settled: status, tier, cell, painted: options.painted,
    cloud: options.cloud});
  B.save(dir, name + '.settle.json', {sha256: open.sha256, settled: status.settled, state: status.state, reason: status.reason, trail: status.trail});
  return {...open, ...capture, entrySha256: open.sha256, settled: capture.admitted};
}

function lit(img, mask) {
  const y = M.Yplane(img);
  return mask.lit.length ? M.Lstar(M.mean(mask.lit.map(p => y[p]))) : null;
}

async function outside(page, base, capture, G) {
  const b = base.g.buckle;
  const dpr = base.g.dpr;
  const buckle = [(b.x - 2) * dpr, (b.y - 2) * dpr, (b.x + b.w + 2) * dpr, (b.y + b.h + 2) * dpr];
  const result = M.diff(base.img, capture.img, G, {buckle});
  const ownerPaths = [];
  // Chunk the protocol payload. No truncation of the census.
  for (let at = 0; at < result.outsideList.length; at += 2000) {
    const points = result.outsideList.slice(at, at + 2000).map(p => [(p.x + 0.5) / dpr, (p.y + 0.5) / dpr]);
    ownerPaths.push(...await B.hitTest(page, points));
  }
  result.outsideList.forEach((pixel, i) => { pixel.domStack = ownerPaths[i]; });
  return result;
}

// F-INV-2 measurement: which changed outside pixels both copies call clean sky.
// Attribution against B0 repeats is the verdict module's.
async function outsideInvariant(basePage, page, diff, width, dpr) {
  if (!diff.classes) return {attribution: 'unregistered-image', outsidePixels: null};
  if (!diff.classes.outside106) return {attribution: null, outsidePixels: 0, skyPixels: []};
  const points = diff.outsideList.map(({x, y}) => [y * width + x, (x + 0.5) / dpr, (y + 0.5) / dpr]);
  const sky = new Set();
  for (let at = 0; at < points.length; at += 2000) {
    const chunk = points.slice(at, at + 2000);
    const baseSky = new Set(await B.cleanSkyAllow(basePage, chunk) ?? []);
    for (const p of await B.cleanSkyAllow(page, chunk) ?? []) {
      if (baseSky.has(p)) sky.add(p);
    }
  }
  const skyPixels = diff.outsideList.filter(({x, y}) => sky.has(y * width + x));
  return {attribution: skyPixels.length ? 'pending-baseline' : 'foreground-unresolved', outsidePixels: points.length, skyPixels};
}

async function stateOnly(C, site, a, cell, dir) {
  const rec = recorder(a, cell.id, cell);
  const expected = cell.control === 'surface-unavailable' ? cell.control : cell.wx.isDay ? 'daylight' : 'near-new';
  const captures = [];
  for (const arm of a.arms) {
    const control = controlsFor(a, cell, arm);
    const o = await B.open(C, site, cell, {arm: arm === 'CONTROL' ? 'B0' : arm, tier: a.tier, control});
    const file = arm + '-state.png';
    try {
      const deadline = performance.now() + 150000;
      while (performance.now() < deadline) {
        if (B.sceneReady(await B.readState(o.page), cell)) break;
        await o.page.waitForTimeout(250);
      }
      await o.page.waitForTimeout(2500);
      const capture = await B.capture(o.page, dir, arm + '-state', {cell, stateOnly: true});
      const record = {arm, file, settled: capture.admitted, reason: capture.reason, pixelSha256: capture.sha256,
        servedSha256: o.sha256, state: capture.state};
      record.inv1 = R.invariant(record.state, record.settled, cell, control, expected);
      captures.push(record);
      rec.light(record, {...capture, entrySha256: o.sha256}, 'state', {arm});
    } finally {
      await B.closePages([{page: o.page, file}], rec.onClose);
    }
    if (rec.halted()) return {status: 'andon', captures};
  }
  return {status: 'ended', captures};
}

const repeatBaseline = (samples, repeat) => samples.find(c => c.arm === 'B0' && c.repeat === repeat);
// The physical host omits its stellar cutout only on the separate detail path.
// Zero backing pixels and the painted detail owner witness that same publication.
const detailOwnsDisc = path => path?.moonSurface === 'device-resolution-owned' && path.moonAlpha === 0 &&
  path.moonPixels === 0 && path.detailOwner === 'refined-sky' && path.detailPainted === true && path.skyVisibility === 'visible';
const registered = (a, b) => Math.hypot(a.cx - b.cx, a.cy - b.cy) < 0.05 && Math.abs(a.R - b.R) < 0.05;
function displacement(base, moved) {
  const within = (a, b, tolerance) => Math.abs(a - b) <= tolerance;
  const aligned = g => g?.footprint && within(g.cx, g.footprint.cx, 2) && within(g.cy, g.footprint.cy, 2) &&
    within(g.R, g.footprint.R, 3) && within(g.R, g.footprint.ry, 3);
  const x = moved.cx - base.cx, y = moved.cy - base.cy;
  const from = base.footprint, to = moved.footprint;
  const painted = from && to ? {x: to.cx - from.cx, y: to.cy - from.cy} : null;
  return {x, y, painted, admitted: Boolean(aligned(base) && aligned(moved) &&
    within(x, -60, 0.1) && within(y, 60, 0.1) && within(painted.x, x, 1) && within(painted.y, y, 1))};
}

async function stills(C, site, a, cell, dir) {
  const rec = recorder(a, cell.id, cell);
  const aborted = reason => ({status: 'incomplete', reason, captures: []});
  const style = S.STYLES[a.style], moved = a.style.includes('moonaway');
  // A light-only capture (no repeat): record it, close it, and report whether to stop.
  const lightOnly = async (capture, scene, name, role) => {
    const observation = R.lightObservation(capture, scene, name + '.png');
    rec.light(observation, capture, role);
    await B.closePages([{page: capture.page, file: name + '.png'}], rec.onClose);
    return rec.halted() ? {status: 'andon', captures: [observation]} : null;
  };
  const plain = await sample(C, site, a, cell, dir, 'B0-reference-calendar', {style});
  const plainLight = R.lightObservation(plain, cell, 'B0-reference-calendar.png');
  rec.light(plainLight, plain, 'reference-calendar');
  if (rec.halted()) {
    await B.closePages([{page: plain.page, file: plainLight.file}], rec.onClose);
    return {status: 'andon', captures: [plainLight]};
  }
  const {alt, f, H, wax} = S.observedMoon(cell, plain.state);
  const newborn = S.g0Cell(cell, plain.state);
  if (!plain.settled || !newborn || !Number.isFinite(f)) {
    await plain.page.close();
    return aborted(plain.reason || 'calendar reference or G0 geometry unavailable');
  }

  await plain.page.evaluate(() => window.SalahMoonRuntime.setProfile('reference'));
  const refState = await B.settle(plain.page, 'refined', 'reference', cell);
  const ref = await B.capture(plain.page, dir, 'REF', {settled: refState, profile: 'reference', cell});
  B.save(dir, 'REF.settle.json', {settled: refState.settled, state: refState.state, reason: refState.reason, trail: refState.trail});
  const refAgrees = ref.admitted && B.sameScene(plain.state, ref.state) && registered(plain.g, ref.g) &&
    plain.state.surface.identity === ref.state.surface.identity && plain.state.runtime.profile !== ref.state.runtime.profile;
  const refStop = await lightOnly({...ref, page: plain.page}, cell, 'REF', 'REF');
  if (refStop) return refStop;
  if (!refAgrees) return aborted(ref.reason || 'B0 and REF disagree on physical scene, geometry or profile transition');

  const companion = await sample(C, site, a, newborn, dir, 'G0', {style});
  const companionAgrees = companion.settled && B.sameScene(ref.state, companion.state, {companion: true}) && registered(ref.g, companion.g);
  const companionStop = await lightOnly(companion, newborn, 'G0', 'G0');
  if (companionStop) return companionStop;
  if (!companionAgrees) return aborted(companion.reason || 'G0 and REF disagree on observed geometry or sky');
  const G = M.dev(ref.g, a.dpr), offset = M.offsetG0(companion.img, M.dev(companion.g, a.dpr));
  const mask = M.masks(ref.img, G, offset);
  const radius = M.radiusMap(ref.img, G);
  const disc = Array.from(radius.keys()).filter(p => radius[p] < 0.9);
  const darkOpacity = f <= 0.02 ? disc : mask.dark;
  if (f <= 0.02) { mask.lit = []; mask.dark = []; }

  // A separate B0 replay declares §E.1 gains from the actual V5 inputs. Bind to the B0 surface identity.
  let gains = null;
  if (a.mainRuntime && a.tier === 'refined' && a.style === 'shipped' && alt <= -2 && f >= 0.04) {
    const probe = await B.open(C, site, cell, {probe: true, style});
    const settled = await B.settle(probe.page, 'refined', 'calendar', cell);
    if (settled.settled && B.sameScene(plain.state, settled.state) && settled.state.surface.identity === plain.state.surface.identity &&
        settled.state.runtime.profile === plain.state.runtime.profile) {
      gains = probe.declarations.get(plain.state.surface.identity) ?? null;
    }
    B.save(dir, 'gain-declarations.json', {servedSha256: probe.sha256, identity: plain.state.surface.identity,
      observed: settled.state, gains});
    await probe.page.close();
  }

  let initialProbe = null;
  if (a.tier === 'initial' && a.style === 'shipped' && alt < 4 && f > 0.02 &&
      ['d-all', 'leg-half-full', 'leg-crescent', 'leg-weather', 'owner'].includes(a.plan) &&
      a.arms.some(arm => arm !== 'B0' && VAR.candidates.includes(arm) && !controlsFor(a, cell, arm))) {
    const probe = await B.open(C, site, cell, {probe: true, tier: 'initial'});
    try {
      const settled = await B.settle(probe.page, 'initial', 'calendar', cell);
      const identity = settled.state?.surface?.identity;
      const interventions = settled.settled && identity ? probe.declarations.get(identity) ?? null : null;
      if (interventions) initialProbe = {state: settled.state, servedSha256: probe.sha256, identity, interventions};
      B.save(dir, 'initial-gain-declarations.json', {servedSha256: probe.sha256, identity, observed: settled.state, interventions});
    } finally {
      await probe.page.close();
    }
  }

  let hidden = null, opacityWitness = null;
  if (a.plan === 'd-all' && darkOpacity.length) {
    const o = await sample(C, site, a, cell, dir, 'Moon-hidden', {style: style + S.STYLES.hidden});
    const nominal = ref.state.opacityPath, concealed = o.state.opacityPath;
    const sceneRegistered = o.settled && B.sameScene(ref.state, o.state) && registered(ref.g, o.g);
    const separateDetail = detailOwnsDisc(nominal) && nominal.detailVisibility === 'visible' && detailOwnsDisc(concealed);
    const cssHidden = concealed?.detailVisibility === 'hidden' && concealed?.groupVisibility === 'hidden' &&
      concealed?.photoVisibility === 'hidden';
    const admitted = Boolean(sceneRegistered && separateDetail && cssHidden);
    opacityWitness = {admitted, sceneRegistered, separateDetail, cssHidden, reference: nominal ?? null,
      hidden: concealed ?? null, pixelSha256: o.sha256,
      reason: admitted ? null : !sceneRegistered ? 'hidden capture lacks settled scene or geometry registration' :
        !separateDetail ? 'unmasked separate detail composition unproved; backing path has no hidden witness' :
          'CSS did not hide both lunar layers'};
    const hiddenStop = await lightOnly(o, cell, 'Moon-hidden', 'hidden');
    if (hiddenStop) return hiddenStop;
    if (admitted) hidden = o.img;
  }
  const registration = {geometry: G, width: ref.img.width, lit: mask.lit, dark: mask.dark, opacity: darkOpacity};
  B.save(dir, 'registration.json', registration);
  const maskSha256 = VAR.sha(JSON.stringify(registration));
  rec.obs('registration', {maskSha256, nLit: mask.lit.length, nDark: mask.dark.length, nOpacity: darkOpacity.length}, {arm: null});
  const refIds = {reference: ref.sha256, mask: maskSha256};
  const geometryImages = new Map();
  const captures = [];
  const result = (status, reason = null) => ({status, reason, f, wax, alt, H, offset,
    reference: {file: 'REF.png', pixelSha256: ref.sha256}, opacityWitness, maskSha256,
    nLit: mask.lit.length, nDark: mask.dark.length, captures});
  let undisplaced = null, firstBaseline = null;
  if (moved) {
    const original = await sample(C, site, a, cell, dir, 'B0-undisplaced', {tier: a.tier, painted: true});
    const agrees = original.settled && B.sameScene(ref.state, original.state);
    const originalStop = await lightOnly(original, cell, 'B0-undisplaced', 'undisplaced');
    if (originalStop) return originalStop;
    if (agrees) undisplaced = original.g;
  }
  const pending = () => V.attribution(a.log.records(), cell.id).pending;
  for (let repeat = 0; repeat < a.repeat; repeat++) {
    // Only the B0 witness is needed while attribution is pending.
    const order = pending() ? ['B0'] : repeat % 2 ? [...a.arms].reverse() : a.arms;
    const samples = [];
    let baseline, stopped = false;
    const score = async c => {
      const {arm, geometry, record} = c;
      const at = {arm, repeat, file: record.file, pixelSha256: c.sha256, stage: 'paired'};
      const paired = c === baseline || (baseline.record.settled && B.sameScene(baseline.state, c.state));
      if (!c.registeredFrame || !paired) {
        record.settled = false;
        record.reason ||= !c.registeredFrame ? 'frame scene, registration or painted displacement unproved' : 'paired B0 not accepted';
        rec.capture(c, {...at, role: 'treatment', admitted: false, reason: record.reason});
        return;
      }
      const ids = {...refIds, pairedB0: baseline.sha256};
      const scored = {...record, pairedB0: {file: baseline.record.file, pixelSha256: baseline.sha256}};
      if (c !== baseline && scored.blackMoon?.verdict === 'INCONCLUSIVE' && scored.blackMoon.blackRegions.length) {
        scored.blackMoon = {...R.blackMoon(c, baseline, disc, mask.dark), maskSha256};
        rec.obs('blackMoon', scored.blackMoon, {...at, identities: {pairedB0: baseline.sha256, mask: maskSha256}});
      }
      if (a.plan === 'leg-weather') {
        const both = c.cloud?.status === 'ADMITTED' && baseline.cloud?.status === 'ADMITTED';
        scored.cloudComparison = {pairedB0: baseline.cloud, rgbaSha256: c.cloud?.rgbaSha256 ?? null,
          byteMatch: both ? c.cloud.rgbaSha256 === baseline.cloud.rgbaSha256 : null};
        rec.obs('cloud', scored.cloudComparison, {...at, identities: {pairedB0: baseline.sha256}});
      }
      const diff = await outside(c.page, baseline, c, M.dev(baseline.g, a.dpr));
      if (a.style === 'widetext') {
        scored.styleWitness.pairedB0StrapWidth = baseline.g.wt?.w ?? null;
        const wide = scored.styleWitness.strapWidth === 128 && scored.styleWitness.pairedB0StrapWidth === 128;
        scored.styleWitness.wideText = wide ? 'witnessed' : 'unwitnessed';
        if (wide) scored.diff = diff;
        else scored.observedOutside = diff;
      } else {
        scored.diff = diff;
      }
      rec.obs('outside', {classes: diff.classes ?? null, outsidePixels: diff.classes?.outside106 ?? null,
        styleWitness: scored.styleWitness}, {...at, identities: {pairedB0: baseline.sha256}});
      if (alt <= -2 && scored.diff) {
        scored.inv2 = await outsideInvariant(baseline.page, c.page, diff, c.img.width, a.dpr);
        if (arm !== 'B0') rec.obs('inv2', scored.inv2, {...at, identities: {pairedB0: baseline.sha256}});
      }
      scored.light = R.light(c.state);
      rec.obs('light', scored.light, at);
      scored.referenceLitL = lit(ref.img, mask);
      scored.maskRegistered = true;
      scored.maskSha256 = maskSha256;
      const intervention = initialProbe?.interventions[arm];
      if (intervention && !controlsFor(a, cell, arm) && initialProbe.identity === c.state.surface.identity &&
          initialProbe.identity === baseline.state.surface.identity &&
          initialProbe.state.runtime.profile === c.state.runtime.profile && B.sameScene(initialProbe.state, c.state)) {
        scored.initialIntervention = {...intervention, identity: initialProbe.identity, servedSha256: initialProbe.servedSha256};
        rec.obs('initialIntervention', scored.initialIntervention, at);
      }
      const allow = await B.skyAllow(c.page, c.g, a.dpr);
      scored.sky = M.sky(c.img, geometry, a.dpr, allow, c.g.ui);
      scored.metrics = M.cellMetrics(c.img, mask, geometry, scored.sky);
      scored.physMinusCandidate = scored.referenceLitL == null || scored.metrics.litL == null ? null :
        scored.referenceLitL - scored.metrics.litL;
      rec.obs('metrics', {...scored.metrics, referenceLitL: scored.referenceLitL, physMinusCandidate: scored.physMinusCandidate,
        surfaceIdentity: c.state.surface?.identity ?? null},
        {...at, identities: ids});
      const w = c.img.width;
      const points = R.skyControlPoints(mask, G, a.dpr, w).map(p => [p, (p % w + 0.5) / a.dpr, (Math.floor(p / w) + 0.5) / a.dpr]);
      const visible = new Set(await B.cleanSkyAllow(c.page, points));
      scored.skyOnly = R.skyControl(c.img, mask, G, a.dpr, scored.sky, c.g.ui, visible);
      rec.obs('skyOnly', scored.skyOnly, {...at, identities: ids});
      if (alt <= -2 && f >= 0.04) {
        scored.literal = R.literal(baseline.img, ref.img, c.img, mask, G);
        scored.literalControls = R.literalControls(baseline.img, ref.img, c.img, mask, G);
        if (f < 0.15 || f > 0.85) {
          scored.literal.inv5 = null;
          scored.literalControls.gamma = null;
          scored.literalControls.gammaDetected = null;
          scored.literalControls.refSelf = null;
        }
        rec.obs('literal', {literal: scored.literal, controls: scored.literalControls}, {...at, identities: ids});
        const rule = arm.split('+')[0], g0 = gains?.B0;
        const g = gains?.[rule] ?? (g0 == null ? null : arm === 'B2' ? Math.min(1, 0.057 / 0.020 * g0) : arm === 'NOCAP' ? 2 * g0 : null);
        scored.declared = g == null ? null : {g0, g, identity: plain.state.surface.identity};
        const matchesB0 = c.state.surface.identity === plain.state.surface.identity &&
          c.state.runtime.profile === plain.state.runtime.profile;
        scored.amended = a.tier === 'refined' && matchesB0 && a.style === 'shipped' && VAR.candidates.includes(arm) && !controlsFor(a, cell, arm) ?
          R.amended(plain.img, ref.img, c.img, G, offset, scored.declared, f) : null;
        if (!scored.amended && f >= 0.08) scored.amendedLimit =
          'requires unmodified calendar/reference captures, matched refined identity, and exact declared gain';
        rec.obs('amended', scored.amended ?? {limitation: scored.amendedLimit ?? null}, {...at, identities: ids});
      }
      if (arm === 'B0') {
        firstBaseline ??= c;
        scored.b0RepeatDiff = {firstPixelSha256: firstBaseline.sha256, ...M.diff(firstBaseline.img, c.img, geometry)};
        rec.obs('b0repeat', {firstPixelSha256: firstBaseline.sha256, outsidePixels: scored.b0RepeatDiff.classes?.outside106 ?? null},
          {...at, identities: refIds});
      }
      const after = B.captureAdmission(c.state, await B.readState(c.page), null, a.tier, 'calendar', cell);
      if (!after.admitted) {
        record.settled = false;
        record.reason = 'state drift during pixel witness collection';
      } else {
        if (repeat === 0) geometryImages.set(arm, c.img);
        Object.assign(record, scored);
      }
      rec.capture(c, {...at, role: 'treatment', admitted: after.admitted, reason: after.admitted ? null : record.reason});
    };
    try {
      for (const arm of order) {
        const name = `${arm}-r${repeat}`;
        const control = controlsFor(a, cell, arm);
        const c = await sample(C, site, a, cell, dir, name, {arm: arm === 'CONTROL' ? 'B0' : arm, tier: a.tier,
          style, painted: moved, control, cloud: a.plan === 'leg-weather'});
        const record = {...R.lightObservation(c, cell, name + '.png', arm, control), repeat,
          servedSha256: c.entrySha256, reason: c.reason, geometry: c.g, order, cloud: c.cloud, pairedB0: null};
        const geometry = M.dev(c.g, a.dpr);
        const move = moved && undisplaced ? displacement(undisplaced, c.g) : null;
        record.styleWitness = {moonDisplacement: move, strapWidth: c.g.wt?.w ?? null};
        const registeredFrame = Boolean(c.settled && registered(G, geometry) && B.sameScene(ref.state, c.state) && (!moved || move?.admitted));
        const frame = {...c, arm, repeat, record, geometry, registeredFrame};
        const at = {arm, repeat, file: record.file, pixelSha256: c.sha256};
        samples.push(frame);
        captures.push(record);
        rec.capture(c, {...at, role: 'treatment', admitted: registeredFrame,
          reason: registeredFrame ? null : c.reason || 'frame scene, registration or painted displacement unproved'});
        rec.obs('inv1', record.inv1, at);
        if (rec.halted()) return stopped = true, result('andon');
        if (registeredFrame) {
          if (VAR.candidates.includes(arm) && !control) {
            record.blackMoon = {...R.blackMoon(c, ref, disc, mask.dark), maskSha256};
            rec.obs('blackMoon', record.blackMoon, {...at, identities: refIds});
            if (rec.halted()) return stopped = true, result('andon');
          }
          record.db2 = R.db2(c.state, alt, f, control);
          rec.obs('db2', record.db2, at);
          if (rec.halted()) return stopped = true, result('andon');
          if (a.scoreDb1 && alt > -2 && alt < 4) {
            const bounds = {litL: lit(c.img, mask), referenceLitL: lit(ref.img, mask), maskSha256, referencePixelSha256: ref.sha256};
            record.db1 = a.scoreDb1(record, bounds, registration, cell, control);
            rec.obs('db1', record.db1, {...at, identities: refIds});
            if (rec.halted()) return stopped = true, result('andon');
          }
        }
        if (a.plan === 'd-all' && registeredFrame) {
          record.maskSha256 = maskSha256;
          const candidateDetail = detailOwnsDisc(c.state.opacityPath) && c.state.opacityPath.detailVisibility === 'visible';
          record.opacity = {...R.opacity(c.img, ref.img, candidateDetail ? hidden : null, darkOpacity),
            seeded: control?.split(',').includes('leaky-coverage') === true,
            witnessLimit: !candidateDetail ? 'candidate separate detail composition unproved' : opacityWitness?.reason ?? null};
          rec.obs('opacity', record.opacity, {...at, identities: {...refIds,
            hidden: candidateDetail && hidden ? opacityWitness.pixelSha256 : null}});
          if (rec.halted()) return stopped = true, result('andon');
        }
        if (arm === 'B0') {
          // Reversed repeats retain their acquisition order. Pending frames
          // are scored only after the repeat's B0 passes its later state read.
          baseline = repeatBaseline(samples, repeat);
          await score(baseline);
          if (rec.halted()) return stopped = true, result('andon');
          for (const waiting of samples.slice(0, -1)) {
            await score(waiting);
            if (rec.halted()) return stopped = true, result('andon');
            if (pending()) break;
          }
        } else if (baseline) {
          await score(frame);
          if (rec.halted()) return stopped = true, result('andon');
          if (pending()) break;
        }
      }
      const attribution = V.attribution(a.log.records(), cell.id);
      if (attribution.unconfirmed && !attribution.pending) {
        return result('incomplete', 'outside or cloud difference requires attribution against B0 repeats');
      }
    } finally {
      await B.closePages(samples.map(({page, record}) => ({page, file: record.file})), stopped ? rec.onClose : (file, error) => {
        rec.onClose(file, error);
        return false;
      });
    }
  }
  for (const record of captures) {
    if (record.repeat !== 0 || !record.arm.endsWith('+T')) continue;
    const base = geometryImages.get(record.arm.split('+')[0]), tone = geometryImages.get(record.arm);
    if (base && tone) record.toneDeltaEab = M.deltaE(base, tone, disc);
  }
  return result('ended');
}

async function buckle(C, site, a, cell, dir) {
  const rec = recorder(a, cell.id, cell);
  const pairs = [], observed = [];
  const all = a.arms.slice(1);
  for (let pair = 0; pair < a.repeat; pair++) {
    const treatments = pair % 2 ? [...all].reverse().concat('B0') : ['B0', ...all];
    for (const treatment of treatments) {
      const name = `${treatment}-pair${pair}`;
      const specs = [{arm: 'B0', label: 'baseline'}, {arm: treatment, label: 'treated'}];
      if (pair % 2) specs.reverse();
      const captures = {};
      let stopped = false;
      const light = (capture, file, arm, role) => {
        const observation = R.lightObservation(capture, cell, file, arm);
        observed.push(observation);
        rec.light(observation, capture, role, {arm, repeat: pair});
        return stopped = Boolean(rec.halted());
      };
      try {
        for (const {arm, label} of specs) {
          const sampleName = name + '-' + label;
          const c = captures[label] = await sample(C, site, a, cell, dir, sampleName, {arm, tier: a.tier});
          c.file = sampleName + '.png';
          if (light(c, c.file, arm, label)) return {status: 'andon', pairs, captures: observed.slice(-1)};
        }
        const {baseline, treated} = captures;
        let diff = null, noop = null;
        if (baseline.settled && treated.settled && B.sameScene(baseline.state, treated.state) && registered(baseline.g, treated.g)) {
          const g = M.dev(baseline.g, a.dpr);
          diff = await outside(treated.page, baseline, treated, g);
          const h = treated.page.locator('.h');
          await h.evaluate(e => { e.style.willChange = 'transform'; });
          const toggled = await B.capture(treated.page, dir, name + '-toggle', {tier: a.tier, cell});
          if (light(toggled, name + '-toggle.png', treatment, 'toggle')) return {status: 'andon', pairs, captures: observed.slice(-1)};
          await h.evaluate(e => { e.style.removeProperty('will-change'); });
          const restored = await B.capture(treated.page, dir, name + '-restore', {tier: a.tier, cell});
          if (light(restored, name + '-restore.png', treatment, 'restore')) return {status: 'andon', pairs, captures: observed.slice(-1)};
          noop = {toggle: toggled.admitted && B.sameScene(treated.state, toggled.state) ? await outside(treated.page, treated, toggled, g) : null,
            restore: restored.admitted && B.sameScene(treated.state, restored.state) ? await outside(treated.page, treated, restored, g) : null};
        }
        pairs.push({treatment, pair, order: specs.map(s => s.label), diff, noop});
        rec.obs('buckle', {treatment, pair, outsidePixels: diff?.classes?.outside106 ?? null, buckle: diff?.classes?.buckle ?? null,
          toggle: noop?.toggle?.classes ?? null, restore: noop?.restore?.classes ?? null}, {arm: null});
      } finally {
        await B.closePages(Object.values(captures), stopped ? rec.onClose : (file, error) => { rec.onClose(file, error); return false; });
      }
    }
  }
  // F-OUT-3 statistics (recorded measurement; the two-proportion test is reported, not judged here).
  const signature = diff => {
    const pixels = diff?.outsideList.filter(p => p.x >= 151 * a.dpr && p.x < 174 * a.dpr &&
      p.y >= 17 * a.dpr && p.y < 40 * a.dpr) ?? [];
    return pixels.length === 51 && Math.max(...pixels.map(p => p.d)) === 16;
  };
  const rates = Object.fromEntries(a.arms.map(arm => {
    const group = pairs.filter(p => p.treatment === arm && p.diff);
    return [arm, {n: group.length, affectedBuckle: group.filter(p => p.diff.classes.buckle > 0).length,
      hits: a.dpr === 1 ? group.filter(p => signature(p.diff)).length : null,
      toggles: a.dpr === 1 ? group.filter(p => signature(p.noop?.toggle) || signature(p.noop?.restore)).length : null}];
  }));
  const compare = all.map(arm => ({arm, twoProportionP: twoProportionP(rates.B0, rates[arm])}));
  rec.obs('buckleRates', {rates, compare}, {arm: null});
  return {status: 'ended', pairs, rates, compare};
}

function twoProportionP(a, b) {
  if (a.n < 20 || b.n < 20 || a.hits == null || b.hits == null) return null;
  const p = (a.hits + b.hits) / (a.n + b.n);
  const expected = [a.n * p, a.n * (1 - p), b.n * p, b.n * (1 - p)];
  if (expected.some(count => count < 5)) return null;
  const z = Math.abs(a.hits / a.n - b.hits / b.n) / Math.sqrt(p * (1 - p) * (1 / a.n + 1 / b.n));
  // Two-sided normal tail approximation for the pooled z statistic.
  const t = 1 / (1 + 0.2316419 * z);
  return Math.min(1, 2 * Math.exp(-z * z / 2) / Math.sqrt(2 * Math.PI) *
    t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))));
}

const captureFor = (cell, arm, repeat) => cell?.captures?.find(x => x.arm === arm && x.repeat === repeat && x.settled);

// DB1 measurement: the registered lit L* beside its same-altitude REF and the same-repeat
// −2° floor. Bounds are applied by the verdict module, each independently.
function db1Scorer(dir, cells) {
  const floors = new Map();
  return (frame, bounds, {geometry: g, lit, width}, scene, control) => {
    const endpoint = cells.find(c => c.scene.alt === -2 && blendSceneKey(c.scene) === blendSceneKey(scene));
    const atFloor = captureFor(endpoint, frame.arm, frame.repeat);
    const measured = {...bounds, lowerLitL: null, floor: null, seeded: Boolean(control)};
    const done = value => ({...value, verdict: V.OUTCOME.db1(value)});
    if (!atFloor?.maskRegistered || !lit.length || !Number.isFinite(bounds.litL)) return done(measured);
    const key = JSON.stringify([endpoint.id, atFloor.file]);
    if (!floors.has(key)) {
      const cellDir = path.join(dir, endpoint.id);
      const {geometry} = JSON.parse(fs.readFileSync(path.join(cellDir, 'registration.json')));
      const image = decodePng(fs.readFileSync(path.join(cellDir, atFloor.file)));
      floors.set(key, {geometry, width: image.width, height: image.height, plane: M.Yplane(image)});
    }
    const {geometry: floor, width: w, height: h, plane} = floors.get(key);
    const values = lit.map(p => {
      const x = Math.floor(floor.cx + ((p % width + 0.5 - g.cx) / g.R) * floor.R);
      const y = Math.floor(floor.cy + ((Math.floor(p / width) + 0.5 - g.cy) / g.R) * floor.R);
      return x >= 0 && x < w && y >= 0 && y < h ? plane[y * w + x] : NaN;
    });
    if (!values.every(Number.isFinite)) return done(measured);
    return done({...measured, lowerLitL: M.Lstar(M.mean(values)), floor: {cell: endpoint.id, repeat: atFloor.repeat,
      file: atFloor.file, pixelSha256: atFloor.pixelSha256}});
  };
}

// The derived results.json is a convenience view regenerated from the log at each
// checkpoint. The log (log.jsonl) is the record; the reporter reads only the log.
function view(out, outData, log) {
  const records = log.records();
  const ended = records.filter(r => r.kind === 'cell-end').map(r => r.cell);
  outData.obtainedCells = ended;
  outData.missingCells = outData.expectedCells.filter(id => !ended.includes(id));
  outData.andon = V.stop(records);
  outData.disposition = V.disposition(records);
  outData.faults = records.filter(r => r.kind === 'fault');
  B.checkpoint(out, outData);
}

async function main(argv = process.argv.slice(2)) {
  const a = args(argv);
  if (a.help) {
    console.log('node tools/qa/r003f_run.cjs --commit <sha> --out <new directory> --plan <plan> [--engine chromium|firefox|webkit] [--dpr 1|2] [--tier refined|initial]');
    return;
  }
  const out = path.resolve(a.out);
  let cells = S.PLANS[a.plan] ?? [];
  const planCells = cells.map(cell => cell.id);
  if (a.only) {
    const wanted = a.only.split(',');
    cells = cells.filter(cell => wanted.includes(cell.id));
    assert.equal(cells.length, wanted.length, 'unknown --only cell');
  }
  fs.mkdirSync(out);
  const log = a.log = L.open(out);
  const expectedCells = a['net-red'] ? ['network-red'] : a.plan === 'tr2' ? [`motion-${a.phase}`] : cells.map(cell => cell.id);
  log.append('run', {request: {plan: a.plan, commit: a.commit, engine: a.engine, dpr: a.dpr, tier: a.tier, style: a.style,
    arms: a.arms, repeats: a.repeat, control: a.control ?? null, only: a.only ?? null, motion: a.plan === 'tr2' ? a.motion ?? 'reduce' : null,
    phase: a.phase ?? null, netRed: Boolean(a['net-red']), gpuOff: Boolean(a['gpu-off'])}, expectedCells, measurementSha256});
  const outData = {schema: 'r003f-p1/4', log: L.FILE, commit: a.commit, indexSha256: null, measurementSha256, engine: a.engine,
    zone: B.zone, dpr: a.dpr, tier: a.tier, plan: a.plan, style: a.style, control: a.control ?? null,
    arms: a.arms, repeats: a.repeat, planCells, expectedCells, cells: []};
  if (['tr1', 'db2'].includes(a.plan)) a.scoreDb1 = db1Scorer(out, outData.cells);
  const checkpoint = () => view(out, outData, log);
  let current = null;
  const endCell = (id, scene, row) => {
    outData.cells.push({id, scene, ...row});
    log.append('cell-end', {cell: id});
    current = null;
    checkpoint();
    const stop = V.stop(log.records());
    if (stop) throw new Error(`${stop.row}: ${stop.arm} in ${stop.cell}: ${stop.cause}`);
  };
  const interrupt = () => {
    log.append('fault', {cause: 'interrupt', message: 'SIGINT', cell: current});
    process.exit(130);
  };
  process.once('SIGINT', interrupt);
  checkpoint();
  let site, session;
  try {
    a.mainRuntime = B.mainRuntime(a.commit);
    const tree = B.archive(a.commit, out);
    site = await B.serve(tree);
    outData.indexSha256 = site.stockSha;
    outData.mainRuntime = a.mainRuntime;
    outData.mainComparator = B.mainComparator;
    const PW = require(a.playwright || process.env.PLAYWRIGHT_PKG || 'playwright');
    const engine = a['gpu-off'] ? {launch: opts => PW.chromium.launch({...opts, args: [...opts.args, '--disable-gpu-rasterization']})} : PW[a.engine];
    session = await B.isolation.launch({[a.engine]: engine}, a.engine);
    outData.version = session.browser.version();
    outData.gpuRasterDisabled = Boolean(a['gpu-off']);
    log.append('session', {version: outData.version, indexSha256: site.stockSha, mainRuntime: a.mainRuntime,
      mainComparator: B.mainComparator, gpuRasterDisabled: outData.gpuRasterDisabled});
    checkpoint();
    if (a['net-red']) {
      current = 'network-red';
      log.append('cell', {cell: current, scene: null});
      const classify = B.isolation.classify;
      B.isolation.classify = (raw, policy) => raw === 'https://r003f-control.invalid/' ?
        {action: 'continue', why: 'seeded routing defect', host: 'r003f-control.invalid'} : classify(raw, policy);
      const C = await B.context(session, a, site, tree, S.WX.clear);
      const page = await C.newPage();
      await page.goto('https://r003f-control.invalid/').catch(() => {});
      await C.context.close();
      endCell('network-red', null, {});
      return;
    }
    if (a.plan === 'tr2') {
      current = expectedCells[0];
      const C = await B.context(session, a, site, tree, S.WX.clear, a.motion ?? 'reduce');
      try {
        outData.motion = await motion(C, site, a, out, current);
      } finally { await C.context.close(); }
      endCell(current, null, {});
      return;
    }
    for (const planned of cells) {
      const dir = path.join(out, planned.id);
      fs.mkdirSync(dir);
      current = planned.id;
      log.append('cell', {cell: planned.id, scene: planned});
      const C = await B.context(session, a, site, tree, planned.wx);
      let row;
      try {
        let cell = planned;
        if (a.plan === 'owner-physical-control') {
          const parent = await sample(C, site, a, S.PLANS.owner[0], dir, 'owner-parent');
          const rec = recorder(a, planned.id);
          rec.light(R.lightObservation(parent, S.PLANS.owner[0], 'owner-parent.png'), parent, 'owner-parent');
          await B.closePages([{page: parent.page, file: 'owner-parent.png'}], rec.onClose);
          if (rec.halted()) row = {status: 'andon', captures: []};
          cell = parent.settled ? S.physicalCell(S.PLANS.owner[0], 'stills', parent.state) : null;
        }
        row ??= !cell ? {status: 'incomplete', reason: 'owner parent geometry unavailable', captures: []} :
          a.plan === 'ineligible' ? await stateOnly(C, site, a, cell, dir)
            : a.plan === 'out3' ? await buckle(C, site, a, cell, dir) : await stills(C, site, a, cell, dir);
        if (cell && cell !== planned) row.scene = cell;
      } finally {
        await C.context.close();
      }
      endCell(planned.id, row.scene ?? planned, row);
    }
  } catch (error) {
    outData.error = error.message;
    if (!V.stop(log.records())) log.append('fault', {cause: error.name === 'TimeoutError' ? 'timeout' : 'error', message: error.message, cell: current});
    throw error;
  } finally {
    process.removeListener('SIGINT', interrupt);
    try {
      if (session) {
        const finalizationErrors = {};
        let network = null;
        try { await session.close(); }
        catch (error) { finalizationErrors.sessionClose = error.message; }
        try {
          network = session.verdict();
          const ledger = session.ledger.requests.map(({url, ...row}) => {
            // Port is assigned at launch and has no bearing on the request disposition.
            return JSON.stringify({...row, url: url.replace(/^http:\/\/127\.0\.0\.1:\d+/, 'http://127.0.0.1')});
          });
          fs.writeFileSync(path.join(out, 'network.jsonl'), ledger.join('\n') + (ledger.length ? '\n' : ''), {flush: true});
        }
        catch (error) { finalizationErrors.ledger = error.message; }
        const finalized = !Object.keys(finalizationErrors).length;
        log.append('final', {isolationFinalized: finalized, network, finalizationErrors: finalized ? null : finalizationErrors});
        outData.network = network;
        outData.isolationFinalized = finalized;
        if (!finalized) throw new Error(`F-NET finalization: ${Object.values(finalizationErrors).join(' / ')}`);
        if (!network.ok || network.allowedOffLoopback !== 0) throw new Error('F-NET: isolation escape');
        assert.ok(!a['net-red'], 'F-NET: seeded defect was not detected');
      }
    } finally {
      checkpoint();
      log.close();
      await site?.close();
    }
  }
}

if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = {main, sample, stateOnly, stills, buckle, repeatBaseline, displacement, recorder};
