// Offline R0022 diagnostic. It reports the two placements and a whole-lunar
// atmosphere counterfactual. It has no acceptance threshold for the product.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parseArgs, types } from 'node:util';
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
 // R0022 candidate: renderMoon now takes a geometryOnly parameter, so anchor on its name only.
 sourceBlock('const MOON_SCALE_MIN=', 'function renderMoon(') +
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
 return Object.freeze({ utc: '2026-11-30T02:40:00Z', lat: 24.47, lon: 39.61, zone: 'Asia/Riyadh' });
}

function freezeData(value) {
 if (value && typeof value === 'object') {
  for (const child of Object.values(value)) freezeData(child);
  Object.freeze(value);
 }
 return value;
}

function plainError(label) {
 return new TypeError(`${label} must be plain JSON data`);
}

function dataProperty(object, key, label) {
 const descriptor = Object.getOwnPropertyDescriptor(object, key);
 if (typeof key !== 'string' || !descriptor?.enumerable || !Object.hasOwn(descriptor, 'value')) throw plainError(label);
 return descriptor.value;
}

function isBuiltinPrototype(prototype, builtin) {
 if (prototype === null || types.isProxy(prototype)) return false;
 // The intrinsic constructor and its own prototype must point back to each
 // other. Use descriptors so a caller cannot run a constructor getter or proxy.
 const constructor = Object.getOwnPropertyDescriptor(prototype, 'constructor')?.value;
 return typeof constructor === 'function' && !types.isProxy(constructor) &&
  Object.getOwnPropertyDescriptor(constructor, 'prototype')?.value === prototype &&
  Function.prototype.toString.call(constructor) === Function.prototype.toString.call(builtin) &&
  !Object.hasOwn(prototype, 'toJSON');
}

function isObjectPrototype(prototype) {
 return isBuiltinPrototype(prototype, Object) && Object.getPrototypeOf(prototype) === null;
}

function recordFields(value, label, allowed) {
 // Raw JSON has a plain-looking record shape but serializes as its wrapped value.
 if (!value || typeof value !== 'object' || types.isProxy(value) || JSON.isRawJSON?.(value)) {
  throw plainError(label);
 }
 const prototype = Object.getPrototypeOf(value);
 if (prototype !== null && !isObjectPrototype(prototype)) throw plainError(label);
 // Built-in containers can retain internal data after a prototype replacement.
 if (types.isArrayBufferView(value) || types.isAnyArrayBuffer(value) || types.isMap(value) ||
     types.isSet(value) || types.isWeakMap(value) || types.isWeakSet(value) || types.isDate(value) ||
     types.isRegExp(value) || types.isNativeError(value) || types.isBoxedPrimitive(value) ||
     types.isPromise(value)) throw plainError(label);
 return Object.fromEntries(Reflect.ownKeys(value).map(key => {
  if (allowed && !allowed.includes(key)) throw new TypeError(`Unknown ${label} field: ${String(key)}`);
  return [key, dataProperty(value, key, label)];
 }));
}

function copyJsonData(value, label, ancestors = new Set()) {
 if (value === null || typeof value === 'string' || typeof value === 'boolean' ||
     (Number.isFinite(value) && !Object.is(value, -0))) return value;
 if (!value || typeof value !== 'object' || types.isProxy(value) || ancestors.has(value)) throw plainError(label);
 ancestors.add(value);
 let copy;
 if (Array.isArray(value)) {
  const prototype = Object.getPrototypeOf(value);
  if (!isBuiltinPrototype(prototype, Array) || !isObjectPrototype(Object.getPrototypeOf(prototype)) ||
      Reflect.ownKeys(value).length !== value.length + 1) throw plainError(label);
  copy = Array.from({ length: value.length }, (_, i) =>
   copyJsonData(dataProperty(value, String(i), label), label, ancestors));
 } else {
  copy = Object.fromEntries(Object.entries(recordFields(value, label))
   .map(([key, child]) => [key, copyJsonData(child, label, ancestors)]));
 }
 ancestors.delete(value);
 return copy;
}

function validateSite({ lat, lon, zone }, requireZone = false) {
 if (!Number.isFinite(lat) || Math.abs(lat) > 90) throw new RangeError('Invalid native latitude');
 if (!Number.isFinite(lon) || Math.abs(lon) > 180) throw new RangeError('Invalid native longitude');
 if (!requireZone && zone === undefined) return;
 if (typeof zone !== 'string') throw new TypeError('Time zone must be a primitive string');
 new Intl.DateTimeFormat('en', { timeZone: zone });
}

function distance(x, y, point) {
 return Math.hypot(x - point.x, y - point.y);
}

function insideCard(x, y, { width, height, cornerRadiusPx: r }) {
 return x >= 0 && x < width && y >= 0 && y < height &&
  Math.hypot(Math.max(0, r - x, x - width + r), Math.max(0, r - y, y - height + r)) <= r;
}

function snapshotFor({ lat, lon, zone }, utcMs) {
 return Object.freeze({ ...SCENARIO, utcMs, lat, lon, tz: zone });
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

const typedArrayBuffer = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(Uint8Array.prototype), 'buffer').get;

function copyRgba(view) {
 if (!(types.isUint8Array(view) || types.isUint8ClampedArray(view)) ||
     types.isSharedArrayBuffer(typedArrayBuffer.call(view))) {
  throw new TypeError('Expected non-shared RGBA byte views');
 }
 return new Uint8Array(view);
}

export function measureContrast(full, removed, geometry) {
 const spec = copyJsonData(geometry, 'Contrast geometry');
 const { frame, physical, slot } = spec ?? {};
 const { width, height, cornerRadiusPx } = frame ?? {};
 if (!Number.isSafeInteger(width) || width <= 0 || !Number.isSafeInteger(height) || height <= 0 ||
     !Number.isSafeInteger(width * height * 4) || !Number.isFinite(cornerRadiusPx) ||
     cornerRadiusPx < 0 || cornerRadiusPx > Math.min(width, height) / 2 ||
     (physical !== null && (!Number.isFinite(physical?.x) || !Number.isFinite(physical?.y))) ||
     !Number.isFinite(slot?.x) || !Number.isFinite(slot?.y) || !Number.isFinite(slot?.radiusPx) || slot.radiusPx < 0) {
  throw new RangeError('Invalid contrast geometry');
 }
 return freezeData(scoreContrast(copyRgba(full), copyRgba(removed), spec));
}

function scoreContrast(full, removed, { frame, physical, slot }) {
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
 const { utc, lat, lon, zone, context } = recordFields(scene, 'scene', ['utc', 'lat', 'lon', 'zone', 'context']);
 const utcMs = utcInstant(utc);
 const site = { lat, lon, zone };
 validateSite(site);
 const label = context === undefined ? undefined : copyJsonData(context, 'Observer context');
 const g = geometry(snapshotFor(site, utcMs));
 const { sun, moon } = g.state;
 const status = projectionStatus(g);
 const { observer: jobObserver, options } = g.job;
 const observer = { utc: date(jobObserver.utcMs).replace('.000Z', 'Z'), lat: jobObserver.latDeg, lon: jobObserver.lonDeg,
  ...(zone === undefined ? {} : { zone }), ...(label === undefined ? {} : { context: label }) };
 const report = { schema: 'r0022-lunar-aureole/2', observer, method: methodFor(g.snapshot),
  frame: g.frame, status,
  sunAltDeg: sun.altDeg, moonAltDeg: moon.altDeg, moonFraction: moon.illuminatedFraction,
  slot: g.slot, physical: g.physical, separationPx: g.separationPx, tiers: null };
 if (status !== 'measured') return freezeData(report);
 const atmosphere = resolveSkyInputs(jobObserver, options.atmosphere).atmosphere;
 const job = freezeData({ ...g.job, options: { ...options, atmosphere } });
 const raster = await deriveRefinedRaster(job);
 const refinedSky = refinedFields(raster, job, sun.altDeg);
 const previewRaster = renderNativeBackgroundPreview(g.snapshot).raster;
 const previewBytes = encodeNativeFrame(previewRaster.skyBackgroundLinear, previewRaster.effectiveExposure);
 report.atmosphereSha256 = sha256(JSON.stringify(atmosphere));
 report.tiers = {};
 for (const tier of ['refined', 'preview']) {
  const { full, removed, workerPrepared, ...metadata } = atmospherePair({ ...g, job }, tier, tier === 'refined' ? refinedSky : null);
  report.tiers[tier] = { ...metadata, skySha256: sha256(full), counterfactualSha256: sha256(removed),
   ...scoreContrast(full, removed, g) };
  if (tier === 'preview') report.tiers[tier].matchesProductSkyBytes = Buffer.from(full).equals(Buffer.from(previewBytes));
  else report.tiers[tier].workerPrepared = workerPrepared;
 }
 return freezeData(report);
}

const MINUTE = 60_000;
const DAY = 1440 * MINUTE;
const STEP = 10 * MINUTE;
const PERIODS = [['2026-10-01', '2026-11-29'], ['2026-12-01', '2026-12-30']];
const MORNING_SITE = { lat: 40, lon: -75, zone: 'America/New_York', label: 'Illustrative mid-latitude grid point' };
const date = ms => new Date(ms).toISOString();
function utcInstant(utc) {
 const parts = typeof utc === 'string' && /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?([Zz]|[+-]\d{2}:\d{2})$/.exec(utc);
 const invalid = 'Use a valid UTC instant such as 2026-11-30T02:40:00Z';
 if (!parts || parts[0] !== utc) throw new RangeError(invalid);
 const [, year, month, day, hour, minute, second, fraction = '', zone] = parts;
 if (!['Z', 'z', '+00:00', '-00:00'].includes(zone)) {
  throw new RangeError('UTC requires Z or an explicit zero offset (+00:00 or -00:00)');
 }
 if (/[1-9]/.test(fraction.slice(3))) {
  throw new RangeError('UTC instant is not representable at millisecond precision');
 }
 const milliseconds = fraction.slice(0, 3).padEnd(3, '0');
 const instant = new Date(0);
 // setUTCFullYear handles years 0000–0099 without Date.UTC's 1900 offset.
 instant.setUTCFullYear(Number(year), Number(month) - 1, Number(day));
 instant.setUTCHours(Number(hour), Number(minute), Number(second), Number(milliseconds));
 const canonical = `${year}-${month}-${day}T${hour}:${minute}:${second}.${milliseconds}Z`;
 if (instant.toISOString() !== canonical) throw new RangeError(invalid);
 return instant.getTime();
}

function civilDate(value) {
 if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !value.startsWith('0000')) {
  const ms = Date.parse(value);
  if (Number.isFinite(ms) && date(ms).slice(0, 10) === value) return value;
 }
 throw new RangeError('Use a valid civil date (YYYY-MM-DD)');
}

function dateRange(first, last) {
 if (civilDate(first) > civilDate(last)) throw new RangeError('Reversed civil date range');
}

const days = function* (first, last) {
 for (let ms = Date.parse(first); ms <= Date.parse(last); ms += DAY) yield date(ms).slice(0, 10);
};

function civilClock(zone) {
 if (typeof zone !== 'string') throw new TypeError('Time zone must be a primitive string');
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

function noonBounds(clock, day) {
 return [clock(day, '12:00'), clock(date(Date.parse(day) + DAY).slice(0, 10), '12:00')];
}

export function censusSchedule(zone) {
 const { clock } = civilClock(zone);
 return freezeData(PERIODS.map(([first, last]) => ({
  first, last,
  nights: Array.from(days(first, last), openingNoonDate => {
   const [start, end] = noonBounds(clock, openingNoonDate);
   return { openingNoonDate, start, end };
  }),
 })));
}

function screenedContrast(g) {
 const { sun, moon } = g.state;
 if (sun.altDeg >= -6) return { status: 'sun-at-or-above-minus-6', contrast: null };
 if (moon.altDeg <= 0) return { status: 'moon-at-or-below-horizon', contrast: null };
 const status = projectionStatus(g);
 if (status !== 'measured') return { status, contrast: null };
 if (g.separationPx <= 40) return { status: 'separation-at-or-below-40', contrast: null };
 const pair = atmospherePair(g, 'census');
 return { status, contrast: scoreContrast(pair.full, pair.removed, g) };
}

function censusNight(site, { openingNoonDate, start, end }) {
 const counts = { clockSamples: 0, eligible: 0, inCard: 0 };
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
  const peakCodes = contrast.peak?.codes ?? null, outsideSlotCodes = contrast.outsideSlot?.codes ?? null;
  measured.push({ utc: date(ms), sunAltDeg: g.state.sun.altDeg, moonFraction: g.state.moon.illuminatedFraction,
   physical: g.physical, separationPx: g.separationPx, peakCodes, outsideSlotCodes });
 }
 counts.separated = measured.length;
 counts.near20 = measured.filter(row => row.peakCodes >= 20).length;
 counts.outside20 = measured.filter(row => row.outsideSlotCodes >= 20).length;
 return { openingNoonDate, counts, measured };
}

export function censusPeriod(site, period) {
 const { lat, lon, zone, utc, label } = recordFields(site, 'census site', ['lat', 'lon', 'zone', 'utc', 'label']);
 const observer = { lat, lon, zone };
 validateSite(observer, true);
 if (utc !== undefined) utcInstant(utc);
 if (label !== undefined && typeof label !== 'string') throw plainError('Census site label');
 const { first, last, nights: proposed } = recordFields(period, 'census period', ['first', 'last', 'nights']);
 dateRange(first, last);
 const intervals = copyJsonData(proposed, 'Census intervals');
 if (!Array.isArray(intervals) || intervals.length === 0) throw new RangeError('Census period requires observing nights');
 const { clock } = civilClock(zone);
 const seen = new Set();
 for (const interval of intervals) {
  const { openingNoonDate, start, end } = recordFields(interval, 'census interval', ['openingNoonDate', 'start', 'end']);
  civilDate(openingNoonDate);
  if (openingNoonDate < first || openingNoonDate > last) throw new RangeError('Opening-noon date outside declared period');
  if (seen.has(openingNoonDate)) throw new RangeError('Duplicate opening-noon date: ' + openingNoonDate);
  if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start >= end) {
   throw new RangeError('Census interval requires increasing integer bounds');
  }
  const [noon, nextNoon] = noonBounds(clock, openingNoonDate);
  if (start < noon || end > nextNoon) throw new RangeError('Census interval outside local noon-to-noon bounds');
  seen.add(openingNoonDate);
 }
 const nights = intervals.map(interval => censusNight(observer, interval));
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
 return freezeData({ first, last, totals, thresholds, nights });
}

export function morningAlignment(first = '2026-10-01', last = '2026-12-30') {
 dateRange(first, last);
 const site = MORNING_SITE;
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
 const mornings = Array.from(days(first, last), day => {
  const rise = sunrise(day);
  const fixed = fixedTimes.map(time => ({ time, ...measure(clock(day, time)) }));
  const beforeSunrise = sunriseOffsetsMinutes.map(minutes => ({ minutes, ...measure(rise - minutes * MINUTE) }));
  const hourPeak = beforeSunrise.reduce((peak, row) =>
   row.outsideSlotCodes !== null && (!peak || row.outsideSlotCodes > peak.outsideSlotCodes) ? row : peak, null);
  return { day, sunrise: { utc: date(rise), local: local(rise) }, fixed, beforeSunrise, hourPeak };
 });
 return freezeData({ site: { ...site }, sunriseAltitudeDeg: -0.833, fixedTimes, sunriseOffsetsMinutes, mornings });
}

function census() {
 const { lat, lon, zone } = publicScene();
 const site = { lat, lon, zone, label: 'Public synthetic fixture site' };
 return freezeData({ schema: 'r0022-lunar-aureole-census/1', method: methodFor(SCENARIO), site, cadenceMinutes: 10,
  screening: 'Local opening noon to next noon, exclusive. Sun < -6°, Moon > 0°, centre in rounded card, separation > 40 px. Refined lattice with atmosphere-only physical meter.',
  periods: censusSchedule(zone).map(period => censusPeriod(site, period)),
  morningAlignment: morningAlignment() });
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
 const scene = { ...publicScene() };
 if (lat !== undefined) Object.assign(scene, { lat: Number(lat), lon: Number(lon), zone: 'UTC' });
 if (utc !== undefined) scene.utc = utc;
 console.log(JSON.stringify(runCensus ? census() : await sampleScene(scene), null, 2));
}
