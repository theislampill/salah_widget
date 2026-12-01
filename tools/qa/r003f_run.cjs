'use strict';

// Manual Playwright entry point. See docs/state-contracts/R003F.md.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseArgs} = require('node:util');
const B = require('./r003f_browser.cjs');
const S = require('./r003f_scenes.cjs');
const M = require('./r003f_metrics.cjs');
const R = require('./r003f_rows.cjs');
const {decodePng} = require('./r0041/png.cjs');
const V = require('./r003f_variants.cjs');
const {motion} = require('./r003f_motion.cjs');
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
  assert.ok(a.arms[0] === 'B0' && a.arms.every(id => [...V.candidates, 'B2', 'NOCAP', ...(a.control ? ['CONTROL'] : [])].includes(id)));
  if (a.motion) assert.ok(['reduce', 'no-preference'].includes(a.motion));
  if (a['gpu-off']) assert.equal(a.engine, 'chromium', 'GPU-raster toggle implemented only for Chromium');
  return a;
}

function controlsFor(a, cell, arm) {
  return [...new Set([cell.control, arm === 'B0' ? null : a.control].filter(Boolean))].join(',') || null;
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

async function outsideInvariant(basePage, page, diff, width, dpr, control) {
  const seeded = Boolean(control);
  if (!diff.classes) return {verdict: 'INCONCLUSIVE', attribution: 'unregistered-image', seeded};
  if (!diff.classes.outside106) return {verdict: 'PASS', outsidePixels: 0, seeded};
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
  return {verdict: 'INCONCLUSIVE', attribution: skyPixels.length ? 'pending-baseline' : 'foreground-unresolved',
    outsidePixels: points.length, skyPixels, seeded};
}

async function closeObservation(page, observation) {
  const stop = R.stopFor(observation.inv1) ? {status: 'andon', captures: [observation]} : null;
  await B.closePages([{page, file: observation.file}], stop);
  return stop;
}

async function stateOnly(C, site, a, cell, dir) {
  const expected = cell.control === 'surface-unavailable' ? cell.control : cell.wx.isDay ? 'daylight' : 'near-new';
  const captures = [];
  for (const arm of a.arms) {
    const control = controlsFor(a, cell, arm);
    const o = await B.open(C, site, cell, {arm: arm === 'CONTROL' ? 'B0' : arm, tier: a.tier, control});
    const file = arm + '-state.png';
    let stop;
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
      if (R.stopFor(record.inv1)) return stop = {status: 'andon', captures};
    } finally {
      await B.closePages([{page: o.page, file}], stop);
    }
  }
  return {status: captures.every(c => c.settled && c.inv1.verdict !== 'INCONCLUSIVE') ? 'captured' : 'incomplete', captures};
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
  const incomplete = reason => ({status: 'incomplete', reason, captures: []});
  const style = S.STYLES[a.style], moved = a.style.includes('moonaway');
  const plain = await sample(C, site, a, cell, dir, 'B0-reference-calendar', {style});
  const plainLight = R.lightObservation(plain, cell, 'B0-reference-calendar.png');
  if (R.stopFor(plainLight.inv1)) {
    return closeObservation(plain.page, plainLight);
  }
  const {alt, f, H, wax} = S.observedMoon(cell, plain.state);
  const newborn = S.g0Cell(cell, plain.state);
  if (!plain.settled || !newborn || !Number.isFinite(f)) {
    await plain.page.close();
    return incomplete(plain.reason || 'calendar reference or G0 geometry unavailable');
  }

  await plain.page.evaluate(() => window.SalahMoonRuntime.setProfile('reference'));
  const refState = await B.settle(plain.page, 'refined', 'reference', cell);
  const ref = await B.capture(plain.page, dir, 'REF', {settled: refState, profile: 'reference', cell});
  B.save(dir, 'REF.settle.json', {settled: refState.settled, state: refState.state, reason: refState.reason, trail: refState.trail});
  const referenceStop = await closeObservation(plain.page, R.lightObservation(ref, cell, 'REF.png'));
  if (referenceStop) return referenceStop;
  if (!ref.admitted || !B.sameScene(plain.state, ref.state) || !registered(plain.g, ref.g) ||
      plain.state.surface.identity !== ref.state.surface.identity || plain.state.runtime.profile === ref.state.runtime.profile) {
    return incomplete(ref.reason || 'B0 and REF disagree on physical scene, geometry or profile transition');
  }

  const companion = await sample(C, site, a, newborn, dir, 'G0', {style});
  const companionStop = await closeObservation(companion.page, R.lightObservation(companion, newborn, 'G0.png'));
  if (companionStop) return companionStop;
  if (!companion.settled || !B.sameScene(ref.state, companion.state, {companion: true}) || !registered(ref.g, companion.g)) {
    return incomplete(companion.reason || 'G0 and REF disagree on observed geometry or sky');
  }
  const G = M.dev(ref.g, a.dpr), offset = M.offsetG0(companion.img, M.dev(companion.g, a.dpr));
  const mask = M.masks(ref.img, G, offset);
  const radius = M.radiusMap(ref.img, G);
  const disc = Array.from(radius.keys()).filter(p => radius[p] < 0.9);
  const darkOpacity = f <= 0.02 ? disc : mask.dark;
  if (f <= 0.02) { mask.lit = []; mask.dark = []; }

  // A separate B0 replay declares Â§E.1 gains from the actual V5 inputs. Bind to the B0 surface identity.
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
      a.arms.some(arm => arm !== 'B0' && V.candidates.includes(arm) && !controlsFor(a, cell, arm))) {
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
    const hiddenStop = await closeObservation(o.page, R.lightObservation(o, cell, 'Moon-hidden.png'));
    if (hiddenStop) return hiddenStop;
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
    if (admitted) hidden = o.img;
  }
  const registration = {geometry: G, width: ref.img.width, lit: mask.lit, dark: mask.dark, opacity: darkOpacity};
  B.save(dir, 'registration.json', registration);
  const maskSha256 = V.sha(JSON.stringify(registration));
  const geometryImages = new Map();
  const captures = [];
  const result = (status, reason = null) => ({status, reason, f, wax, alt, H, offset,
    reference: {file: 'REF.png', pixelSha256: ref.sha256}, opacityWitness, maskSha256,
    nLit: mask.lit.length, nDark: mask.dark.length, captures});
  const baselines = [];
  let pendingCloudChange = null, pendingSkyChange = null;
  const pendingChange = () => pendingCloudChange || pendingSkyChange;
  let undisplaced = null, firstBaseline = null;
  if (moved) {
    const original = await sample(C, site, a, cell, dir, 'B0-undisplaced', {tier: a.tier, painted: true});
    const originalStop = await closeObservation(original.page, R.lightObservation(original, cell, 'B0-undisplaced.png'));
    if (originalStop) return originalStop;
    if (original.settled && B.sameScene(ref.state, original.state)) undisplaced = original.g;
  }
  for (let repeat = 0; repeat < a.repeat; repeat++) {
    // Only the B0 witness is needed while attribution is pending.
    const order = pendingChange() ? ['B0'] : repeat % 2 ? [...a.arms].reverse() : a.arms;
    const samples = [];
    let baseline, stop;
    const score = async c => {
      const {arm, geometry, record} = c;
      const paired = c === baseline || (baseline.record.settled && B.sameScene(baseline.state, c.state));
      if (!c.registeredFrame || !paired) {
        record.settled = false;
        record.reason ||= !c.registeredFrame ? 'frame scene, registration or painted displacement unproved' : 'paired B0 not accepted';
        return;
      }
      const scored = {...record, pairedB0: {file: baseline.record.file, pixelSha256: baseline.sha256}};
      if (a.plan === 'leg-weather') scored.cloudComparison = {verdict: 'INCONCLUSIVE', pairedB0: baseline.cloud};
      const diff = await outside(c.page, baseline, c, M.dev(baseline.g, a.dpr));
      if (a.style === 'widetext') {
        scored.styleWitness.pairedB0StrapWidth = baseline.g.wt?.w ?? null;
        const wide = scored.styleWitness.strapWidth === 128 && scored.styleWitness.pairedB0StrapWidth === 128;
        scored.styleWitness.wideText = wide ? 'PASS' : 'INCONCLUSIVE';
        if (wide) scored.diff = diff;
        else scored.observedOutside = diff;
      } else {
        scored.diff = diff;
      }
      if (alt <= -2 && scored.diff) {
        scored.inv2 = await outsideInvariant(baseline.page, c.page, diff, c.img.width, a.dpr, controlsFor(a, cell, arm));
      }
      scored.light = R.light(c.state);
      scored.referenceLitL = lit(ref.img, mask);
      scored.maskRegistered = true;
      scored.maskSha256 = maskSha256;
      const intervention = initialProbe?.interventions[arm];
      if (intervention && !controlsFor(a, cell, arm) && initialProbe.identity === c.state.surface.identity &&
          initialProbe.identity === baseline.state.surface.identity &&
          initialProbe.state.runtime.profile === c.state.runtime.profile && B.sameScene(initialProbe.state, c.state)) {
        scored.initialIntervention = {...intervention, identity: initialProbe.identity, servedSha256: initialProbe.servedSha256};
      }
      {
        const allow = await B.skyAllow(c.page, c.g, a.dpr);
        scored.sky = M.sky(c.img, geometry, a.dpr, allow, c.g.ui);
        scored.metrics = M.cellMetrics(c.img, mask, geometry, scored.sky);
        scored.physMinusCandidate = scored.referenceLitL == null || scored.metrics.litL == null ? null :
          scored.referenceLitL - scored.metrics.litL;
        const w = c.img.width;
        const points = R.skyControlPoints(mask, G, a.dpr, w).map(p => [p, (p % w + 0.5) / a.dpr, (Math.floor(p / w) + 0.5) / a.dpr]);
        const visible = new Set(await B.cleanSkyAllow(c.page, points));
        scored.skyOnly = R.skyControl(c.img, mask, G, a.dpr, scored.sky, c.g.ui, visible);
        if (alt <= -2 && f >= 0.04) {
          scored.literal = R.literal(baseline.img, ref.img, c.img, mask, G);
          scored.literalControls = R.literalControls(baseline.img, ref.img, c.img, mask, G);
          if (f < 0.15 || f > 0.85) {
            scored.literal.inv5 = null;
            scored.literalControls.gamma = null;
            scored.literalControls.gammaDetected = null;
            scored.literalControls.refSelf = null;
          }
          const rule = arm.split('+')[0], g0 = gains?.B0;
          const g = gains?.[rule] ?? (g0 == null ? null : arm === 'B2' ? Math.min(1, 0.057 / 0.020 * g0) : arm === 'NOCAP' ? 2 * g0 : null);
          scored.declared = g == null ? null : {g0, g, identity: plain.state.surface.identity};
          const matchesB0 = c.state.surface.identity === plain.state.surface.identity &&
            c.state.runtime.profile === plain.state.runtime.profile;
          scored.amended = a.tier === 'refined' && matchesB0 && a.style === 'shipped' && V.candidates.includes(arm) && !controlsFor(a, cell, arm) ?
            R.amended(plain.img, ref.img, c.img, G, offset, scored.declared, f) : null;
          if (!scored.amended && f >= 0.08) scored.amendedLimit =
            'requires unmodified calendar/reference captures, matched refined identity, and exact declared gain';
        }
      }
      const after = B.captureAdmission(c.state, await B.readState(c.page), null, a.tier, 'calendar', cell);
      if (!after.admitted) {
        record.settled = false;
        record.reason = 'state drift during pixel witness collection';
      } else {
        if (repeat === 0) geometryImages.set(arm, c.img);
        if (scored.cloudComparison && c.cloud?.status === 'ADMITTED' && baseline.cloud?.status === 'ADMITTED') {
          const comparison = scored.cloudComparison;
          comparison.byteMatch = c.cloud.rgbaSha256 === baseline.cloud.rgbaSha256;
          const nominalChange = !comparison.byteMatch && V.candidates.includes(arm) && !controlsFor(a, cell, arm);
          if (nominalChange) {
            comparison.attribution = 'pending-baseline';
            pendingCloudChange = comparison;
          } else {
            comparison.verdict = R.verdict(comparison.byteMatch);
          }
        }
        if (arm === 'B0') {
          firstBaseline ??= c;
          scored.b0RepeatDiff = {firstPixelSha256: firstBaseline.sha256, ...M.diff(firstBaseline.img, c.img, geometry)};
        } else if (scored.inv2?.attribution === 'pending-baseline') {
          pendingSkyChange = scored.inv2;
        }
        Object.assign(record, scored);
      }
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
        const registeredFrame = c.settled && registered(G, geometry) && B.sameScene(ref.state, c.state) && (!moved || move?.admitted);
        const frame = {...c, arm, repeat, record, geometry, registeredFrame};
        samples.push(frame);
        captures.push(record);
        if (R.stopFor(record.inv1)) return stop = result('andon');
        if (registeredFrame) {
          record.db2 = R.db2(c.state, alt, f, control);
          if (R.stopFor(record.db2)) return stop = result('andon');
          if (a.scoreDb1 && alt > -2 && alt < 4) {
            const bounds = {litL: lit(c.img, mask), referenceLitL: lit(ref.img, mask), maskSha256, referencePixelSha256: ref.sha256};
            record.db1 = a.scoreDb1(record, bounds, registration, cell, control);
            if (R.stopFor(record.db1)) return stop = result('andon');
          }
        }
        if (a.plan === 'd-all' && registeredFrame) {
          record.maskSha256 = maskSha256;
          const candidateDetail = detailOwnsDisc(c.state.opacityPath) && c.state.opacityPath.detailVisibility === 'visible';
          record.opacity = {...R.opacity(c.img, ref.img, candidateDetail ? hidden : null, darkOpacity),
            seeded: control?.split(',').includes('leaky-coverage') === true,
            witnessLimit: !candidateDetail ? 'candidate separate detail composition unproved' : opacityWitness?.reason ?? null};
          if (R.opacityStop(record.opacity)) return stop = result('andon');
        }
        if (arm === 'B0') {
          // Reversed repeats retain their acquisition order. Pending frames
          // are scored only after the repeat's B0 passes its later state read.
          baseline = repeatBaseline(samples, repeat);
          await score(baseline);
          for (const pending of samples.slice(0, -1)) {
            await score(pending);
            if (pendingChange()) break;
          }
        } else if (baseline) {
          await score(frame);
          if (pendingChange()) break;
        }
      }
      const {record} = baseline;
      baselines.push({repeat, file: record.file, pixelSha256: record.pixelSha256,
        rgbaSha256: record.cloudComparison?.byteMatch === true ? record.cloud.rgbaSha256 : null,
        outsidePixels: record.b0RepeatDiff?.classes?.outside106 ?? null});
      if (pendingChange() && baselines.length >= 2) {
        const resolve = (finding, stable) => {
          if (finding) Object.assign(finding, {baselineWitnesses: baselines,
            verdict: stable ? 'FAIL' : 'INCONCLUSIVE', attribution: stable ? 'candidate' : 'baseline-unconfirmed'});
        };
        const firstHash = baselines[0].rgbaSha256;
        resolve(pendingCloudChange, Boolean(firstHash && baselines.every(base => base.rgbaSha256 === firstHash)));
        resolve(pendingSkyChange, baselines.every(base => base.outsidePixels === 0));
        if (R.cloudStop(pendingCloudChange) || R.stopFor(pendingSkyChange)) return stop = result('andon');
        return result('incomplete', 'outside or cloud difference requires attribution against B0 repeats');
      }
    } finally {
      await B.closePages(samples.map(({page, record}) => ({page, file: record.file})), stop);
    }
  }
  for (const rec of captures) {
    if (rec.repeat !== 0 || !rec.arm.endsWith('+T')) continue;
    const base = geometryImages.get(rec.arm.split('+')[0]), tone = geometryImages.get(rec.arm);
    if (base && tone) rec.toneDeltaEab = M.deltaE(base, tone, disc);
  }
  return result(captures.every(c => c.settled && c.styleWitness.wideText !== 'INCONCLUSIVE' &&
    c.cloudComparison?.verdict !== 'INCONCLUSIVE') ? 'captured' : 'incomplete');
}

async function buckle(C, site, a, cell, dir) {
  const pairs = [];
  const all = a.arms.slice(1);
  for (let pair = 0; pair < a.repeat; pair++) {
    const treatments = pair % 2 ? [...all].reverse().concat('B0') : ['B0', ...all];
    for (const treatment of treatments) {
      const name = `${treatment}-pair${pair}`;
      const specs = [{arm: 'B0', label: 'baseline'}, {arm: treatment, label: 'treated'}];
      if (pair % 2) specs.reverse();
      const captures = {};
      let stop;
      try {
        for (const {arm, label} of specs) {
          const sampleName = name + '-' + label;
          const c = captures[label] = await sample(C, site, a, cell, dir, sampleName, {arm, tier: a.tier});
          c.file = sampleName + '.png';
          const observation = R.lightObservation(c, cell, c.file, arm);
          if (R.stopFor(observation.inv1)) return stop = {status: 'andon', pairs, captures: [observation]};
        }
        const {baseline, treated} = captures;
        let diff = null, noop = null;
        if (baseline.settled && treated.settled && B.sameScene(baseline.state, treated.state) && registered(baseline.g, treated.g)) {
          const g = M.dev(baseline.g, a.dpr);
          diff = await outside(treated.page, baseline, treated, g);
          const h = treated.page.locator('.h');
          await h.evaluate(e => { e.style.willChange = 'transform'; });
          const toggled = await B.capture(treated.page, dir, name + '-toggle', {tier: a.tier, cell});
          const toggleLight = R.lightObservation(toggled, cell, name + '-toggle.png', treatment);
          if (R.stopFor(toggleLight.inv1)) return stop = {status: 'andon', pairs, captures: [toggleLight]};
          await h.evaluate(e => { e.style.removeProperty('will-change'); });
          const restored = await B.capture(treated.page, dir, name + '-restore', {tier: a.tier, cell});
          const restoreLight = R.lightObservation(restored, cell, name + '-restore.png', treatment);
          if (R.stopFor(restoreLight.inv1)) return stop = {status: 'andon', pairs, captures: [restoreLight]};
          noop = {toggle: toggled.admitted && B.sameScene(treated.state, toggled.state) ? await outside(treated.page, treated, toggled, g) : null,
            restore: restored.admitted && B.sameScene(treated.state, restored.state) ? await outside(treated.page, treated, restored, g) : null};
        }
        pairs.push({treatment, pair, order: specs.map(s => s.label), diff, noop});
      } finally {
        await B.closePages(Object.values(captures), stop);
      }
    }
  }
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
  return {status: pairs.every(pair => pair.diff && pair.noop?.toggle && pair.noop?.restore) ? 'captured' : 'incomplete', pairs, rates, compare};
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

const blendSceneKey = scene => JSON.stringify([scene.f, scene.wax, scene.instant, scene.H, scene.wx]);
const captureFor = (cell, arm, repeat) => cell?.captures?.find(x => x.arm === arm && x.repeat === repeat && x.settled);

function db1Scorer(dir, cells) {
  const floors = new Map();
  return (frame, bounds, {geometry: g, lit, width}, scene, control) => {
    const endpoint = cells.find(c => c.scene.alt === -2 && blendSceneKey(c.scene) === blendSceneKey(scene));
    const atFloor = captureFor(endpoint, frame.arm, frame.repeat);
    const {litL, referenceLitL} = bounds;
    const upperVerdict = R.verdict([litL, referenceLitL].every(Number.isFinite) ? litL <= referenceLitL + 0.5 : null);
    const scored = {...bounds, lowerLitL: null, floor: null, seeded: Boolean(control), upperVerdict,
      lowerVerdict: 'INCONCLUSIVE', verdict: upperVerdict === 'FAIL' ? 'FAIL' : 'INCONCLUSIVE'};
    if (!atFloor?.maskRegistered || !lit.length || !Number.isFinite(litL)) return scored;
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
    if (!values.every(Number.isFinite)) return scored;
    const lowerLitL = M.Lstar(M.mean(values));
    const lowerVerdict = R.verdict(litL >= lowerLitL - 0.5);
    return {...scored, lowerLitL, floor: {cell: endpoint.id, repeat: atFloor.repeat, file: atFloor.file,
      pixelSha256: atFloor.pixelSha256}, lowerVerdict,
      verdict: lowerVerdict === 'FAIL' ? 'FAIL' : upperVerdict};
  };
}

function transition(cells, arms, repeats = 1) {
  const result = [];
  const sceneKeys = cells.map(cell => blendSceneKey(cell.scene));
  for (const key of new Set(sceneKeys)) {
    const ordered = cells.filter((_, i) => sceneKeys[i] === key).sort((a, b) => a.scene.alt - b.scene.alt);
    const {f, wax} = ordered[0].scene;
    for (const arm of arms) {
      const byRepeat = Array.from({length: repeats}, (_, repeat) => {
        const samples = ordered.map(c => {
          const frame = captureFor(c, arm, repeat);
          return {alt: c.scene.alt, litL: frame?.db1?.litL ?? frame?.metrics?.litL ?? null,
            referenceLitL: frame?.db1?.referenceLitL ?? frame?.referenceLitL ?? null,
            lowerLitL: frame?.db1?.lowerLitL ?? null, db1: frame?.db1?.verdict ?? null, db2: frame?.db2 ?? null};
        });
        const full = S.TR_ALTS.every(alt => samples.some(s => s.alt === alt && s.litL != null));
        const diffs = samples.slice(1).map((s, i) => s.litL == null || samples[i].litL == null ? null : s.litL - samples[i].litL);
        const minusOne = samples.find(s => s.alt === -1)?.litL, floorLit = samples.find(s => s.alt === -2)?.litL;
        return {repeat, samples, diffs, stepMinusTwoToMinusOne: minusOne == null || floorLit == null ? null : minusOne - floorLit,
          monotonic: full ? R.verdict(diffs.every(v => v >= 0)) : 'INCONCLUSIVE'};
      });
      const {samples, diffs, stepMinusTwoToMinusOne} = byRepeat[0];
      const monotonic = byRepeat.some(row => row.monotonic === 'FAIL') ? 'FAIL' :
        byRepeat.every(row => row.monotonic === 'PASS') ? 'PASS' : 'INCONCLUSIVE';
      result.push({arm, f, wax, samples, diffs, stepMinusTwoToMinusOne, monotonic, byRepeat});
    }
  }
  return result;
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
  const expectedCells = a['net-red'] ? ['network-red'] : a.plan === 'tr2' ? [`motion-${a.phase}`] : cells.map(cell => cell.id);
  const outData = {schema: 'r003f-p1/3', commit: a.commit, indexSha256: null, measurementSha256, engine: a.engine,
    zone: B.zone, dpr: a.dpr, tier: a.tier, plan: a.plan, style: a.style, control: a.control ?? null,
    arms: a.arms, repeats: a.repeat, planCells, expectedCells, obtainedCells: [], disposition: 'interrupted',
    isolationFinalized: false, cells: []};
  if (['tr1', 'db2'].includes(a.plan)) a.scoreDb1 = db1Scorer(out, outData.cells);
  const checkpoint = () => {
    outData.missingCells = expectedCells.filter(id => !outData.obtainedCells.includes(id));
    outData.incompleteCells = outData.cells.filter(cell => cell.status !== 'captured').map(cell => cell.id);
    B.checkpoint(out, outData);
  };
  const recordCell = (id, scene, row) => {
    outData.cells.push({id, scene, ...row});
    outData.obtainedCells.push(id);
    if (a.scoreDb1) outData.transition = transition(outData.cells, a.arms, a.repeat);
    const forbidden = row.captures?.find(cap =>
      R.stopFor(cap.inv1) || R.stopFor(cap.inv2) || R.stopFor(cap.db1) || R.stopFor(cap.db2) || R.stopFor(cap.db3) ||
      R.opacityStop(cap.opacity) || R.cloudStop(cap.cloudComparison));
    if (forbidden) {
      const light = R.stopFor(forbidden.inv1);
      const outside = R.stopFor(forbidden.inv2);
      const blend = (['db1', 'db2', 'db3']).find(name => R.stopFor(forbidden[name]));
      const cloud = R.cloudStop(forbidden.cloudComparison);
      const blendCauses = {db1: 'DB1 lit lightness is outside the registered floor and reference bounds',
        db2: 'DB2 blend weight or consumed light eligibility predicate failed', db3: 'DB3 rise exceeds the matched B0 maximum'};
      const cause = light ? forbidden.inv1.cause : outside ? 'clean-sky pixels differ against stable B0 repeats' : blend ? blendCauses[blend] :
        cloud ? 'cloud RGBA differs against stable B0 repeats' : 'peak coincides with a hidden-sky peak; stellar attribution unverified';
      outData.andon = {row: light ? 'F-INV-1' : outside ? 'F-INV-2' : blend ? 'F-DB' : cloud ? 'F-LEG-4' : 'F-INV-3',
        cell: id, arm: forbidden.arm, file: forbidden.file,
        pixelSha256: forbidden.pixelSha256, repeat: forbidden.repeat ?? null,
        cause};
    }
    checkpoint();
    if (forbidden) throw new Error(`${outData.andon.row}: ${forbidden.arm} in ${id}: ${outData.andon.cause}`);
  };
  checkpoint();
  let site, session, finished = false;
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
    checkpoint();
    if (a['net-red']) {
      const classify = B.isolation.classify;
      B.isolation.classify = (raw, policy) => raw === 'https://r003f-control.invalid/' ?
        {action: 'continue', why: 'seeded routing defect', host: 'r003f-control.invalid'} : classify(raw, policy);
      const C = await B.context(session, a, site, tree, S.WX.clear);
      const page = await C.newPage();
      await page.goto('https://r003f-control.invalid/').catch(() => {});
      await C.context.close();
      outData.obtainedCells.push('network-red');
      checkpoint();
      finished = true;
      return;
    }
    if (a.plan === 'tr2') {
      const C = await B.context(session, a, site, tree, S.WX.clear, a.motion ?? 'reduce');
      try {
        outData.motion = await motion(C, site, a, out);
        if (outData.motion.stopped) recordCell(expectedCells[0], null, {status: 'andon', captures: outData.motion.stopped,
          cleanupErrors: outData.motion.cleanupErrors});
        outData.obtainedCells.push(...expectedCells);
        checkpoint();
      }
      finally { await C.context.close(); }
      finished = true;
      return;
    }
    for (const planned of cells) {
      const dir = path.join(out, planned.id);
      fs.mkdirSync(dir);
      const C = await B.context(session, a, site, tree, planned.wx);
      try {
        let cell = planned;
        if (a.plan === 'owner-physical-control') {
          const parent = await sample(C, site, a, S.PLANS.owner[0], dir, 'owner-parent');
          const stop = await closeObservation(parent.page, R.lightObservation(parent, S.PLANS.owner[0], 'owner-parent.png'));
          if (stop) recordCell(planned.id, planned, stop);
          cell = parent.settled ? S.physicalCell(S.PLANS.owner[0], 'stills', parent.state) : null;
        }
        const row = !cell ? {status: 'incomplete', reason: 'owner parent geometry unavailable', captures: []} :
          a.plan === 'ineligible' ? await stateOnly(C, site, a, cell, dir)
            : a.plan === 'out3' ? await buckle(C, site, a, cell, dir) : await stills(C, site, a, cell, dir);
        recordCell(planned.id, cell ?? planned, row);
      } finally {
        await C.context.close();
      }
    }
    finished = true;
  } catch (error) {
    outData.error = error.message;
    throw error;
  } finally {
    try {
      if (session) {
        const finalizationErrors = {};
        try { await session.close(); }
        catch (error) { finalizationErrors.sessionClose = error.message; }
        try {
          outData.network = session.verdict();
          const log = session.ledger.requests.map(({url, ...row}) => {
            // Port is assigned at launch and has no bearing on the request disposition.
            return JSON.stringify({...row, url: url.replace(/^http:\/\/127\.0\.0\.1:\d+/, 'http://127.0.0.1')});
          });
          fs.writeFileSync(path.join(out, 'network.jsonl'), log.join('\n') + (log.length ? '\n' : ''), {flush: true});
        }
        catch (error) { finalizationErrors.ledger = error.message; }
        if (Object.keys(finalizationErrors).length) {
          outData.finalizationErrors = finalizationErrors;
          throw new Error(`F-NET finalization: ${Object.values(finalizationErrors).join(' / ')}`);
        }
        outData.isolationFinalized = true;
        if (!outData.network.ok || outData.network.allowedOffLoopback !== 0) {
          outData.disposition = 'isolation-failed';
          throw new Error('F-NET: isolation escape');
        }
        assert.ok(!a['net-red'], 'F-NET: seeded defect was not detected');
      }
      if (outData.andon) outData.disposition = 'andon';
      else if (finished) {
        outData.disposition = outData.cells.some(cell => cell.status !== 'captured') ||
          outData.motion?.runs.some(run => !run.complete) ? 'incomplete' : 'completed';
      }
    } finally {
      checkpoint();
      await site?.close();
    }
  }
}

if (require.main === module) main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
module.exports = {main, sample, stateOnly, stills, buckle, transition, repeatBaseline, displacement};
