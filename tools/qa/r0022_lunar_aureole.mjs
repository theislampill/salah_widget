// Offline R0022 diagnostic. It reports the two placements and a whole-lunar
// atmosphere counterfactual. It has no acceptance threshold for the product.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { runInNewContext } from 'node:vm';
import { nativeJob } from '../../real-sky/native-contract.mjs';
import { encodeNativeFrame } from '../../real-sky/native-encoding.mjs';
import { encodeNativeDisplay } from '../../real-sky/native-host.mjs';
import { nativeAtmosphereFields, nativeLunarNightPresentation, nativeSkyPresentation, renderNativeBackgroundPreview } from '../../real-sky/native-preview.mjs';
import { DiffuseAssetStore } from '../../real-sky/core/src/diffuse-assets.mjs';
import { DIFFUSE_MANIFEST_SHA256 } from '../../real-sky/core/src/diffuse-manifest-pin.mjs';
import { renderPhysicalSky, resolveSkyInputs } from '../../real-sky/core/src/physical-sky-renderer.mjs';
import { projectPerspective } from '../../real-sky/core/src/projection.mjs';
import { projectCatalogue } from '../../real-sky/core/src/scene.mjs';
import { physicalSkyState } from '../../real-sky/core/src/sky-state.mjs';

const SCENARIO = Object.freeze({
 heightM: 0, generation: 1, sceneIdentity: 'r0022-lunar-aureole', units: 'f', lp: 0, reducedMotion: false, timeScale: 0,
 camera: Object.freeze({ azDeg: 180, altDeg: 45, fovYDeg: 90, rollDeg: 0 }),
 weather: Object.freeze({ vis: 20_000, temp: 72, cloud: 0, code: 0, src: 'sim' }),
});
const SEARCH_RADIUS = 12;
const LIMB_GUARD = 2;
const readRepo = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const sha256 = value => createHash('sha256').update(value).digest('hex');

// Evaluate the authored calculation, including the exact SVG transform
// rounding, without instantiating the widget or duplicating its ephemeris.
const source = readRepo('src/native/index.html');
function sourceBlock(start, end) {
 const first = source.indexOf(start), last = source.indexOf(end, first + start.length);
 if (first < 0 || last < 0 || source.lastIndexOf(start) !== first || source.lastIndexOf(end) !== last) {
  throw new Error('Native lunar source anchors changed: ' + start);
 }
 return source.slice(first, last);
}
const clamp = /^const clamp=.*$/m.exec(source)?.[0];
if (!clamp) throw new Error('Native clamp source anchor changed');
const lunarSnapshot = runInNewContext(
 clamp + '\n' +
 sourceBlock('const _RAD=Math.PI/180', '// Galactic centre') +
 sourceBlock('const MOON_SCALE_MIN=', 'function renderMoon()') +
 '\nnativeLunarSnapshot',
);
const maskRadius = Number(/class="moon-mask-disc" r="([\d.]+)"/.exec(source)?.[1]);
const photoWidth = Number(/<image class="mphoto"[^>]*\swidth="([\d.]+)"/.exec(source)?.[1]);
const cornerRadiusPx = Number(/width:325px;height:530px;border-radius:(\d+)px/.exec(source)?.[1]);
if (!(maskRadius > 0 && photoWidth > 0 && cornerRadiusPx > 0)) {
 throw new Error('Native Moon mask, photo or card geometry changed');
}

// Compare the boot mask with the ordinary writer using the authored photo's
// nominal width. The diagnostic has no live SVG or actual presented disc.
const textureDimensions = /^const _MTW=.*$/m.exec(source)?.[0];
if (!textureDimensions) throw new Error('Native Moon texture dimensions anchor changed');
let painterRadius;
const maskElements = {
 '.mphoto': { getAttribute: name => name === 'width' ? String(photoWidth) : null },
 '.moon-mask-disc': { setAttribute: (name, value) => { if (name === 'r') painterRadius = Number(value); } },
};
runInNewContext(textureDimensions + '\n' + sourceBlock(
 'const maskDisc=$(".moon-mask-disc"),photo=$(".mphoto");', 'const feat=$(".mfeatures");',
), { $: selector => maskElements[selector] });
if (maskRadius !== painterRadius) {
 throw new Error(`Initial Moon mask radius ${maskRadius} disagrees with ordinary painter radius ${painterRadius}`);
}

export function publicScene() {
 return { utc: '2026-11-30T02:40:00Z', lat: 24.47, lon: 39.61, zone: 'Asia/Riyadh' };
}

function distance(x, y, point) {
 return Math.hypot(x - point.x, y - point.y);
}

function insideCard(x, y, { width, height, cornerRadiusPx: r }) {
 return x >= 0 && x < width && y >= 0 && y < height &&
  Math.hypot(Math.max(0, r - x, x - width + r), Math.max(0, r - y, y - height + r)) <= r;
}

function snapshotFor({ lat, lon, zone, context }, utcMs) {
 return Object.freeze({ ...SCENARIO, utcMs, lat, lon, tz: zone, context: structuredClone(context) });
}

function geometry(snapshot) {
 const job = nativeJob(snapshot, true);
 const state = physicalSkyState(job.observer);
 const native = lunarSnapshot(new Date(job.observer.utcMs), job.observer.latDeg, job.observer.lonDeg, {});
 const transform = /^translate\(([-\d.]+) ([-\d.]+)\) scale\(([\d.]+)\)$/.exec(native.transform);
 if (!native.valid || !transform) throw new Error('Native lunar snapshot has no recognized finite transform');
 const [x, y, scale] = transform.slice(1).map(Number);
 const slot = { x, y, radiusPx: maskRadius * scale, transform: native.transform };
 const physical = projectPerspective(state.moon, job.options.view);
 const { width, height } = job.options.view;
 return { snapshot, job, state, slot, physical, frame: { width, height, cornerRadiusPx },
  separationPx: physical ? distance(x, y, physical) : null };
}

export function measureContrast(full, removed, { frame, physical, slot }) {
 const { width, height } = frame;
 if (full.length !== width * height * 4 || full.length !== removed.length) throw new RangeError('Unmatched RGBA buffer dimensions');
 let peak = null, outsideSlot = null;
 if (!physical) return { peak, outsideSlot };
 for (let y = Math.max(0, Math.floor(physical.y - SEARCH_RADIUS)); y < Math.min(height, Math.ceil(physical.y + SEARCH_RADIUS)); y++) {
  for (let x = Math.max(0, Math.floor(physical.x - SEARCH_RADIUS)); x < Math.min(width, Math.ceil(physical.x + SEARCH_RADIUS)); x++) {
   const cx = x + 0.5, cy = y + 0.5;
   if (distance(cx, cy, physical) > SEARCH_RADIUS || !insideCard(cx, cy, frame)) continue;
   const i = 4 * (y * width + x);
   const codes = Math.max(0, full[i] - removed[i], full[i + 1] - removed[i + 1], full[i + 2] - removed[i + 2]);
   const sample = { x: cx, y: cy, codes, on: Array.from(full.subarray(i, i + 3)), off: Array.from(removed.subarray(i, i + 3)) };
   if (!peak || codes > peak.codes) peak = sample;
   if (distance(cx, cy, slot) > slot.radiusPx + LIMB_GUARD && (!outsideSlot || codes > outsideSlot.codes)) outsideSlot = sample;
  }
 }
 return { peak, outsideSlot };
}

function atmospherePair({ job, state, frame }, mode, refinedSky) {
 const { view, atmosphere, diffuse, nominalExposure, backgroundStepCss } = job.options;
 const grid = mode === 'preview' ? [24, 40] : [Math.ceil(frame.width / backgroundStepCss), Math.ceil(frame.height / backgroundStepCss)];
 const prepared = refinedSky?.prepared ?? false;
 const fields = prepared ? refinedSky.raster : nativeAtmosphereFields(state, atmosphere, view, diffuse.residualNight, ...grid);
 const raw = refinedSky?.raw ?? fields.background;
 const exposure = refinedSky?.raster.effectiveExposure ?? nominalExposure / (1 + nominalExposure * fields.mean / 0.5);
 const { lunarBackgroundLinear, solarBackgroundLinear, solarAerosolLinear, twilightDisplay } = fields;
 // Verify agreement between the authored samplers, including at zero H1 weight.
 if (refinedSky && !prepared) {
  for (let i = 0; i < raw.length; i++) {
   if (!Number.isFinite(raw[i]) || raw[i] < 0) {
    throw new Error('Refined sky unavailable: invalid worker raw sky values');
   }
   const lunar = lunarBackgroundLinear[i];
   if (!Number.isFinite(lunar) || lunar < 0 || lunar > raw[i]) {
    throw new RangeError('Invalid lunar share of raw non-solar atmosphere');
   }
  }
  // The worker divides by the flux constant after multiplying by solid angle.
  // The model multiplies by their quotient. Allow rounding from those operations
  // and interpolation, then measure with the worker's original values.
  const relativeTolerance = 8 * Number.EPSILON;
  if (!raw.every((value, i) => Math.abs(value - fields.background[i]) <=
      relativeTolerance * Math.max(value, fields.background[i]))) {
   throw new Error('Refined sky unavailable: worker raw sky disagrees with the requested scene');
  }
 }
 const display = (sky, lunar) => nativeSkyPresentation({
  ...frame, linear: sky, skyBackgroundLinear: sky, backgroundLinear: sky, physicalState: state,
  atmosphere, nominalExposure, effectiveExposure: exposure, solarBackgroundLinear, solarAerosolLinear, twilightDisplay,
  lunarBackgroundLinear: lunar,
 }, view, { x: 20, y: 40 + 176 * (1 - Math.min(1, Math.max(0, state.sun.altDeg / 40))) });
 const full = prepared ? refinedSky.raster : display(raw, lunarBackgroundLinear);
 // Hold the original numeric exposure, raw non-lunar inputs and full-scene
 // twilight zenith gains. The twilight mapper recomputes its meter and shoulder per arm.
 const removed = display(Float64Array.from(raw, (value, i) => Math.max(0, value - lunarBackgroundLinear[i])), null);
 return { full: encodeNativeDisplay(full.skyBackgroundLinear, exposure),
  removed: encodeNativeDisplay(removed.skyBackgroundLinear, exposure), grid, exposure, workerPrepared: prepared,
  displayExposure: { full: full.displayPresentation?.displayExposure ?? null,
   removed: removed.displayPresentation?.displayExposure ?? null } };
}

// Use the product's asset admission, projection, renderer and lunar mapper
// directly. No worker frame or its atmosphere crosses the diagnostic boundary.
async function deriveRefinedRaster(job) {
 const data = path => readRepo('vendor/real-sky/' + path);
 const store = new DiffuseAssetStore(data('data/registered-starlight/runtime-manifest.json'),
  DIFFUSE_MANIFEST_SHA256, data('data/bright-stars.json'));
 try {
  const tier = String(job.tier);
  const asset = await store.load(tier, data);
  if (asset.status !== 'ready' || asset.tier !== tier) {
   throw new Error(`Refined sky unavailable: ${asset.error ?? `requested diffuse tier ${tier} was not admitted`}`);
  }
  const { view, diffuse, backgroundStepCss } = job.options;
  const { observer, atmosphere } = resolveSkyInputs(job.observer, job.options.atmosphere);
  const sources = projectCatalogue(asset.binding.catalogue, observer, direction => projectPerspective(direction, view));
  const raw = renderPhysicalSky(sources, { ...job.options, observer, atmosphere, diffuse: { ...diffuse, binding: asset.binding } });
  if (raw.physicalState.sun.altDeg >= -20) return raw;
  const prepared = nativeLunarNightPresentation(raw, view, diffuse.residualNight,
   Math.ceil(view.width / backgroundStepCss), Math.ceil(view.height / backgroundStepCss));
  return { ...prepared, nativeLunarDisplayPrepared: true };
 } finally {
  store.dispose();
 }
}

function refinedFields(raster, job, sunAltDeg) {
 const { width, height } = job.options.view;
 if (!Number.isFinite(raster.effectiveExposure) || raster.effectiveExposure <= 0) {
  throw new Error('Refined sky unavailable: invalid worker effectiveExposure');
 }
 if (raster.width !== width || raster.height !== height) throw new Error('Refined sky unavailable: invalid worker raster dimensions');
 if (raster.atmosphere?.__cp6Atmosphere !== true) throw new Error('Refined sky unavailable: invalid worker atmosphere');
 if (raster.physicalState?.sun?.altDeg !== sunAltDeg) throw new Error('Refined sky unavailable: invalid worker solar altitude');
 const requireSkyField = name => {
  const field = raster[name];
  if (!(field instanceof Float64Array) || field.length !== width * height * 3) {
   throw new Error(`Refined sky unavailable: invalid worker ${name}`);
  }
  return field;
 };
 // Match the native host's deep-night admission. The fused worker keeps the
 // unmodified sky field in place when no pixel needs the lunar shoulder.
 const prepared = sunAltDeg < -20;
 if (prepared && raster.nativeLunarDisplayPrepared !== true) {
  throw new Error('Refined sky unavailable: missing worker lunar display');
 }
 const sky = requireSkyField('skyBackgroundLinear');
 let raw = sky;
 if (prepared) {
  const lunar = requireSkyField('lunarBackgroundLinear');
  if (raster.physicalSkyBackgroundLinear || raster.lunarDisplayPresentation || raster.lunarNightDisplayLinear) {
   raw = requireSkyField('physicalSkyBackgroundLinear');
  }
  // Reapply the producer's solar-zero mapping to the proposed original. It
  // validates the lunar share and derives the knee crossing from the fields.
  // Also check raw values for the all-zero lunar case, which skips the mapper's checks.
  if (!raw.every(value => Number.isFinite(value) && value >= 0)) {
   throw new Error('Refined sky unavailable: invalid worker raw sky values');
  }
  const expected = nativeSkyPresentation({
   linear: raw, skyBackgroundLinear: raw, lunarBackgroundLinear: lunar,
   effectiveExposure: raster.effectiveExposure, physicalState: raster.physicalState,
  }, job.options.view);
  const overlapsDisplay = raw.buffer === sky.buffer &&
   raw.byteOffset < sky.byteOffset + sky.byteLength && sky.byteOffset < raw.byteOffset + raw.byteLength;
  if (expected.lunarDisplayPresentation && overlapsDisplay) {
   throw new Error('Refined sky unavailable: worker lunar shoulder requires a separate original sky');
  }
  if (!sky.every((value, i) => value === expected.skyBackgroundLinear[i])) {
   throw new Error('Refined sky unavailable: worker lunar display disagrees with original sky');
  }
 }
 return { raster, raw, prepared };
}

function methodFor({ camera, heightM, weather, lp }) {
 return { camera: { ...camera }, heightM, weather: { visibilityM: weather.vis, temperatureF: weather.temp, sky: 'clear' },
  localLight: lp, searchRadiusPx: SEARCH_RADIUS, limbGuardPx: LIMB_GUARD,
  contrast: 'Maximum positive RGB code delta within the search circle, with a separate maximum outside the modeled slot limb plus guard. The pair subtracts the whole lunar sky term from the raw raster. Twilight zenith colour gains remain fixed at their full-scene values. The twilight mapper re-evaluates its meter and shoulder per arm.',
 };
}

function projectionStatus(g) {
 if (!g.physical) return 'behind-camera';
 if (g.state.moon.altDeg < 0) return 'moon-below-horizon';
 if (!insideCard(g.physical.x, g.physical.y, g.frame)) return 'outside-card';
 return 'measured';
}

export async function sampleScene(scene, ...extra) {
 if (extra.length || !scene || typeof scene !== 'object') throw new TypeError('Expected one scene request');
 for (const key of Reflect.ownKeys(scene)) {
  if (!['utc', 'lat', 'lon', 'zone', 'context'].includes(key)) throw new TypeError(`Unknown scene field: ${String(key)}`);
 }
 const { utc, lat, lon, zone, context } = scene;
 const utcMs = Date.parse(utc);
 if (typeof utc !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{3})?Z$/.test(utc) ||
     !Number.isFinite(utcMs) || new Date(utcMs).toISOString().replace('.000Z', 'Z') !== utc.replace('.000Z', 'Z')) {
  throw new RangeError('Use a valid UTC instant such as 2026-11-30T02:40:00Z');
 }
 if (zone !== undefined) {
  if (typeof zone !== 'string') throw new TypeError('Time zone must be a primitive string');
  new Intl.DateTimeFormat('en', { timeZone: zone });
 }
 const g = geometry(snapshotFor({ lat, lon, zone, context }, utcMs));
 const { sun, moon } = g.state;
 const status = projectionStatus(g);
 const { observer: jobObserver, options } = g.job;
 const observer = { utc: date(jobObserver.utcMs).replace('.000Z', 'Z'), lat: jobObserver.latDeg, lon: jobObserver.lonDeg,
  zone: g.snapshot.tz, ...(g.snapshot.context === undefined ? {} : { context: g.snapshot.context }) };
 const report = { schema: 'r0022-lunar-aureole/2', observer, method: methodFor(g.snapshot),
  frame: g.frame, status,
  sunAltDeg: sun.altDeg, moonAltDeg: moon.altDeg, moonFraction: moon.illuminatedFraction,
  slot: g.slot, physical: g.physical, separationPx: g.separationPx, tiers: null };
 if (status !== 'measured') return report;
 const atmosphere = resolveSkyInputs(jobObserver, options.atmosphere).atmosphere;
 const job = Object.freeze({ ...g.job, observer: Object.freeze(jobObserver),
  options: Object.freeze({ ...options, atmosphere }) });
 const raster = await deriveRefinedRaster(job);
 const refinedSky = refinedFields(raster, job, sun.altDeg);
 const previewRaster = renderNativeBackgroundPreview(g.snapshot).raster;
 const previewBytes = encodeNativeFrame(previewRaster.skyBackgroundLinear, previewRaster.effectiveExposure);
 report.atmosphereSha256 = sha256(JSON.stringify(atmosphere));
 report.tiers = {};
 for (const tier of ['refined', 'preview']) {
  const { full, removed, workerPrepared, ...metadata } = atmospherePair({ ...g, job }, tier, tier === 'refined' ? refinedSky : null);
  report.tiers[tier] = { ...metadata, skySha256: sha256(full), counterfactualSha256: sha256(removed),
   ...measureContrast(full, removed, g) };
  if (tier === 'preview') report.tiers[tier].matchesProductSkyBytes = Buffer.from(full).equals(Buffer.from(previewBytes));
  else report.tiers[tier].workerPrepared = workerPrepared;
 }
 return report;
}

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const STEP = 10 * MINUTE;
const PERIODS = [['2026-10-01', '2026-11-29'], ['2026-12-01', '2026-12-30']];
const MORNING_SITE = { lat: 40, lon: -75, zone: 'America/New_York', label: 'Illustrative mid-latitude grid point' };
const date = ms => new Date(ms).toISOString();
const days = function* (first, last) {
 for (let ms = Date.parse(first); ms <= Date.parse(last); ms += DAY) yield date(ms).slice(0, 10);
};

function civilClock(zone) {
 const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
  hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
 });
 const local = ms => {
  const p = Object.fromEntries(formatter.formatToParts(ms).map(({ type, value }) => [type, value]));
  return p.year + '-' + p.month + '-' + p.day + 'T' + p.hour + ':' + p.minute + ':' + p.second;
 };
 // Only used at local noon and morning hours away from DST gaps/overlaps.
 function clock(day, time) {
  const target = day + 'T' + time + ':00';
  const nominal = Date.parse(target + 'Z');
  let ms = nominal;
  for (let i = 0; i < 3; i++) {
   const resolved = local(ms);
   if (resolved === target) return ms;
   ms += nominal - Date.parse(resolved + 'Z');
  }
  throw new RangeError('Cannot resolve civil time ' + target + ' in ' + zone);
 }
 return { local, clock };
}

export function censusSchedule(zone) {
 const { clock } = civilClock(zone);
 return PERIODS.map(([first, last]) => ({
  first, last,
  nights: Array.from(days(first, last), openingNoonDate => ({
   openingNoonDate,
   start: clock(openingNoonDate, '12:00'),
   end: clock(date(Date.parse(openingNoonDate) + DAY).slice(0, 10), '12:00'),
  })),
 }));
}

function screenedContrast(g) {
 const { sun, moon } = g.state;
 if (sun.altDeg >= -6) return { status: 'sun-at-or-above-minus-6', contrast: null };
 if (moon.altDeg <= 0) return { status: 'moon-at-or-below-horizon', contrast: null };
 const status = projectionStatus(g);
 if (status !== 'measured') return { status, contrast: null };
 if (g.separationPx <= 40) return { status: 'separation-at-or-below-40', contrast: null };
 const pair = atmospherePair(g, 'census');
 return { status, contrast: measureContrast(pair.full, pair.removed, g) };
}

function censusNight(site, { openingNoonDate, start, end }) {
 const counts = { clockSamples: 0, eligible: 0, inCard: 0, separated: 0, near20: 0, outside20: 0 };
 const measured = [];
 for (let ms = start; ms < end; ms += STEP) {
  counts.clockSamples++;
  const g = geometry(snapshotFor(site, ms));
  const { status, contrast } = screenedContrast(g);
  if (status === 'sun-at-or-above-minus-6' || status === 'moon-at-or-below-horizon') continue;
  counts.eligible++;
  if (status === 'behind-camera' || status === 'outside-card') continue;
  counts.inCard++;
  if (!contrast) continue;
  counts.separated++;
  const peakCodes = contrast.peak?.codes ?? null, outsideSlotCodes = contrast.outsideSlot?.codes ?? null;
  if (peakCodes >= 20) counts.near20++;
  if (outsideSlotCodes >= 20) counts.outside20++;
  measured.push({ utc: date(ms), sunAltDeg: g.state.sun.altDeg, moonFraction: g.state.moon.illuminatedFraction,
   physical: g.physical, separationPx: g.separationPx, peakCodes, outsideSlotCodes });
 }
 return { openingNoonDate, counts, measured };
}

export function censusPeriod(site, { first, last, nights: intervals }) {
 const nights = intervals.map(interval => censusNight(site, interval));
 const totals = Object.fromEntries(Object.keys(nights[0].counts)
  .map(key => [key, nights.reduce((sum, night) => sum + night.counts[key], 0)]));
 const summarize = (threshold, band) => {
  const hits = nights.map(night => night.measured.filter(row => row.outsideSlotCodes >= threshold && band(row.sunAltDeg)).length);
  return { samples: hits.reduce((sum, count) => sum + count, 0), nights: hits.filter(Boolean).length };
 };
 const thresholds = [20, 40, 80].map(codes => ({
  codes, all: summarize(codes, () => true), deepNight: summarize(codes, sun => sun <= -18),
  twilight: summarize(codes, sun => sun > -18), h1Zero: summarize(codes, sun => sun >= -12),
 }));
 return { first, last, totals, thresholds, nights };
}

function morningAlignment(site) {
 const { local, clock } = civilClock(site.zone);
 const fixedTimes = ['06:00', '06:08', '06:10'];
 const sunriseOffsetsMinutes = Array.from({ length: 13 }, (_, i) => 60 - 5 * i);
 function sunrise(day) {
  const isDay = ms => geometry(snapshotFor(site, ms)).state.sun.altDeg >= -0.833;
  let low = clock(day, '04:00'), high = clock(day, '09:00');
  if (isDay(low) || !isDay(high)) throw new Error('Illustrative sunrise is not bracketed on ' + day);
  while (high - low > 1000) {
   const mid = Math.floor((low + high) / 2);
   if (isDay(mid)) high = mid;
   else low = mid;
  }
  return high;
 }
 function measure(ms) {
  const g = geometry(snapshotFor(site, ms)), { status, contrast } = screenedContrast(g);
  return { utc: date(ms), local: local(ms), status: contrast && !contrast.outsideSlot ? 'no-pixels-outside-limb' : status,
   sunAltDeg: g.state.sun.altDeg, moonAltDeg: g.state.moon.altDeg, separationPx: g.separationPx,
   outsideSlotCodes: contrast?.outsideSlot?.codes ?? null };
 }
 const mornings = Array.from(days('2026-10-01', '2026-12-30'), day => {
  const rise = sunrise(day);
  const fixed = fixedTimes.map(time => ({ time, ...measure(clock(day, time)) }));
  const beforeSunrise = sunriseOffsetsMinutes.map(minutes => ({ minutes, ...measure(rise - minutes * MINUTE) }));
  const hourPeak = beforeSunrise.reduce((peak, row) =>
   row.outsideSlotCodes !== null && (!peak || row.outsideSlotCodes > peak.outsideSlotCodes) ? row : peak, null);
  return { day, sunrise: { utc: date(rise), local: local(rise) }, fixed, beforeSunrise, hourPeak };
 });
 return { site, sunriseAltitudeDeg: -0.833, fixedTimes, sunriseOffsetsMinutes, mornings };
}

function census() {
 const { lat, lon, zone } = publicScene();
 const site = { lat, lon, zone, label: 'Public synthetic fixture site' };
 return { schema: 'r0022-lunar-aureole-census/1', method: methodFor(SCENARIO), site, cadenceMinutes: 10,
  screening: 'Local opening noon to next noon, exclusive. Sun < -6°, Moon > 0°, centre in rounded card, separation > 40 px. Refined lattice with atmosphere-only physical meter.',
  periods: censusSchedule(zone).map(period => censusPeriod(site, period)),
  morningAlignment: morningAlignment(MORNING_SITE) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
 const { values } = parseArgs({ options: {
  census: { type: 'boolean' }, utc: { type: 'string' }, lat: { type: 'string' }, lon: { type: 'string' },
 } });
 const { census: runCensus, utc, lat, lon } = values;
 if (runCensus && [utc, lat, lon].some(value => value !== undefined)) throw new Error('--census uses fixed sites and dates');
 if ((lat === undefined) !== (lon === undefined) || lat?.trim() === '' || lon?.trim() === '') {
  throw new Error('Supply both --lat and --lon in decimal degrees');
 }
 const scene = publicScene();
 if (lat !== undefined) Object.assign(scene, { lat: Number(lat), lon: Number(lon), zone: 'UTC' });
 if (utc !== undefined) scene.utc = utc;
 console.log(JSON.stringify(runCensus ? census() : await sampleScene(scene), null, 2));
}
