// R003C S3-03. Computed correspondence only; the DOM below is a declared fixture,
// not an engine observation. Full authored model/atmosphere/paint remain real.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { physicalSkyState } from '../../real-sky/core/src/sky-state.mjs';
import { projectPerspective } from '../../real-sky/core/src/projection.mjs';
import { nativeJob } from '../../real-sky/native-contract.mjs';
import vmFixture from '../../tests/weather-no-timetable-fixture.cjs';

const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
// The unprotected ordinary JSON fixture and builder may be checked out with
// CRLF on Windows. Bind their text without treating that valid checkout form
// as a different computation; the VM still executes the supplied source bytes.
export const sourceTextDigest = value => createHash('sha256').update(value.replace(/\r\n/g, '\n')).digest('hex');
const round = value => Number(value.toFixed(9));
const clone = value => JSON.parse(JSON.stringify(value));
export const dates = ['2026-03-20', '2026-06-21', '2026-09-23', '2026-12-21'];
export const sites = [
  { site: 'Madinah', latDeg: 24.47, lonDeg: 39.61, zone: 'Asia/Riyadh', offsets: [3, 3, 3, 3] },
  { site: 'London', latDeg: 51.5074, lonDeg: -0.1278, zone: 'Europe/London', offsets: [0, 1, 1, 0] },
  { site: 'Sydney', latDeg: -33.8688, lonDeg: 151.2093, zone: 'Australia/Sydney', offsets: [11, 10, 10, 11] }
];
export const layout = Object.freeze({ borderWidth: 1, paddingWidth: 323, paddingHeight: 528,
  arcHorizonY: 216, fanTopPercent: 122 });
const defaultCamera = { azDeg: 180, altDeg: 45, fovYDeg: 90, rollDeg: 0 };
const cameraInputs = { default: defaultCamera, low: { ...defaultCamera, altDeg: 10 },
  north: { ...defaultCamera, azDeg: 0 }, northLow: { ...defaultCamera, azDeg: 0, altDeg: 10 } };
export const views = Object.fromEntries(Object.entries(cameraInputs).map(([name, camera]) => [name,
  nativeJob({ utcMs: 0, lat: 0, lon: 0, heightM: 0, sceneIdentity: 'S3-03 computed fixture',
    generation: 0, camera }).options.view]));

export function sceneAt(site, dateIndex, minute) {
  const date = dates[dateIndex], utcOffsetHours = site.offsets[dateIndex];
  const utcMs = Date.parse(date + 'T00:00:00Z') - utcOffsetHours * 3_600_000 + minute * 60_000;
  const { sun } = physicalSkyState({ utcMs, latDeg: site.latDeg, lonDeg: site.lonDeg, heightM: 0 });
  return { site: site.site, zone: site.zone, latDeg: site.latDeg, lonDeg: site.lonDeg, heightM: 0,
    date, minute, utcOffsetHours, utcMs, sun: { altDeg: sun.altDeg, azDeg: sun.azDeg } };
}

function prayerForDay(template, date, zone) {
  const [year, month, day] = date.split('-');
  return { ...clone(template), meta: { ...template.meta, timezone: zone }, date: {
    ...clone(template.date), gregorian: { date: `${day}-${month}-${year}`, day,
      month: { number: +month, en: new Date(date + 'T12:00Z').toLocaleString('en', { month: 'long', timeZone: 'UTC' }) }, year }
  } };
}

export async function nativeSampler({ source = read('src/native/index.html') } = {}) {
  const h = await vmFixture.fixture({ source });
  const template = JSON.parse(read('tests/r0002-ordinary.json'));
  assert.equal(template.timings.Dhuhr, '12:00', 'declared synthetic timetable noon');
  // One explicitly declared layout for source target arithmetic. Actual horizon,
  // transitions, clipping and settled used coordinates belong to the native run.
  h.select('.arc .horizon').getBoundingClientRect = () => ({ top: layout.arcHorizonY, width: 295 });
  h.select('.atmo').getBoundingClientRect = () => ({ top: 0, width: layout.paddingWidth, height: layout.paddingHeight });
  h.run(`
    window.SalahNativeSkyHost.cloudLighting = () => ({sun: __r003cInput.sun});
    window.__r003cReadGeometry = () => {
      const M = model();
      if (!M) throw new Error('corresponding prayer model unavailable');
      const style = document.querySelector('.c').style;
      for (const key of ['--antix', '--sunx2', '--sunlift']) style.removeProperty(key);
      const A = atmosphere(M); paint(A);
      return {utcMs:M.nowEpoch, minute:M.nowMin, nowAbs:M.nowAbs, noon:M.noon,
        zone:tz, latDeg:lat, lonDeg:lon, dateStr:M.nowWall.dateStr,
        solarElevationDeg:A.solarElevationDeg, antix:style.getPropertyValue('--antix'),
        sunx2:style.getPropertyValue('--sunx2'), sunlift:style.getPropertyValue('--sunlift')};
    };
  `);
  let dayIdentity = '';
  return scene => {
    h.ctx.__r003cInput = scene;
    h.clock.wall = scene.utcMs;
    const identity = [scene.site, scene.date, scene.zone].join('/');
    if (identity !== dayIdentity) {
      h.ctx.__r003cToday = prayerForDay(template, scene.date, scene.zone);
      const tomorrow = new Date(Date.parse(scene.date + 'T12:00:00Z') + 86_400_000).toISOString().slice(0, 10);
      h.ctx.__r003cTomorrow = prayerForDay(template, tomorrow, scene.zone);
      h.run(`tz=__r003cInput.zone; lat=__r003cInput.latDeg; lon=__r003cInput.lonDeg;
        today=__r003cToday; tomorrow=__r003cTomorrow; _prayerRecordsGeneration=_runtimeGeneration;`);
      dayIdentity = identity;
    }
    return clone(h.ctx.__r003cReadGeometry());
  };
}

export function requireCorrespondence(scene, reading) {
  assert.equal(reading.utcMs, scene.utcMs, 'native and physical UTC must correspond');
  assert.equal(reading.zone, scene.zone, 'native zone must correspond');
  assert.equal(reading.latDeg, scene.latDeg, 'native observer latitude must correspond');
  assert.equal(reading.lonDeg, scene.lonDeg, 'native observer longitude must correspond');
  const [year, month, day] = scene.date.split('-');
  assert.equal(reading.dateStr, `${day}-${month}-${year}`, 'native prayer day must correspond');
  assert.equal(reading.minute, scene.minute, 'native civil clock must correspond to site/date/zone');
  assert.equal(reading.nowAbs, scene.minute, '12:00 fixture Dhuhr normalizes this civil day at midnight');
  assert.equal(reading.noon, 720, 'the CSS x clock is fixture Dhuhr, not computed solar transit');
  assert.equal(reading.solarElevationDeg, scene.sun.altDeg, 'paint and projection must use the same physical Sun');
  // Independent expected position from the documented 6%-94% timetable span,
  // including the actual one-decimal publisher quantization.
  const expectedX = 94 - 88 * scene.minute / 1440;
  assert.match(reading.antix, /^\d+\.\d%$/, 'fresh one-decimal --antix publication');
  assert.ok(Math.abs(parseFloat(reading.antix) - expectedX) <= 0.050000000001,
    'published --antix must match the corresponding timetable minute within its half-step quantization');
  assert.equal(reading.sunx2, '20.0px', 'declared corner Sun target x');
  const noon = Math.max(0, Math.min(1, scene.sun.altDeg / 40));
  assert.equal(reading.sunlift, (40 + (layout.arcHorizonY - 40) * (1 - noon)).toFixed(1) + 'px',
    'corner Sun target must use the corresponding physical elevation and fixture horizon');
}

export function compareGeometry(scene, reading, camera, anti = {
  altDeg: -scene.sun.altDeg, azDeg: (scene.sun.azDeg + 180) % 360
}) {
  requireCorrespondence(scene, reading);
  assert.equal(anti.altDeg, -scene.sun.altDeg, 'antisolar altitude must negate the corresponding Sun');
  assert.equal(anti.azDeg, (scene.sun.azDeg + 180) % 360, 'antisolar azimuth must oppose the corresponding Sun');
  const cssApex = { x: layout.paddingWidth * parseFloat(reading.antix) / 100,
    y: layout.paddingHeight * layout.fanTopPercent / 100 };
  const cornerTarget = { x: parseFloat(reading.sunx2), y: parseFloat(reading.sunlift) };
  const oppositeCorner = { x: layout.paddingWidth - cornerTarget.x, y: layout.paddingHeight - cornerTarget.y };
  const nominal = projectPerspective(anti, camera);
  // The 325x530 logical sky canvas is declared to fill the 323x528 padding box.
  // Apply that mapping to physical points before comparing them to CSS targets.
  const physical = nominal && { x: nominal.x * layout.paddingWidth / camera.width,
    y: nominal.y * layout.paddingHeight / camera.height };
  return { anti, cssApex, cornerTarget, oppositeCorner,
    physicalClass: !nominal ? 'behind-camera' : nominal.inFrame ? 'in-frame' : 'outside-frame',
    physicalNominal: nominal && { x: nominal.x, y: nominal.y }, physicalPadding: physical,
    distanceToPhysicalPx: physical && Math.hypot(cssApex.x - physical.x, cssApex.y - physical.y),
    distanceToOppositeCornerPx: Math.hypot(cssApex.x - oppositeCorner.x, cssApex.y - oppositeCorner.y) };
}

function finiteRecord(value) {
  if (typeof value === 'number') { assert.ok(Number.isFinite(value), 'finite retained geometry'); return round(value); }
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(finiteRecord);
  return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, finiteRecord(child)]));
}

export function requireCompleteReceipt(receipt) {
  assert.equal(receipt.sampleCount, 8637, 'every census minute needs its own corresponding native clock, Sun and CSS input');
  assert.equal(receipt.cameraQueries, receipt.sampleCount * 4, 'all four cameras must use the same sample population');
  assert.equal(receipt.groups.length, 48, 'all site/date/camera combinations are retained');
  for (const group of receipt.groups) {
    assert.equal(group.daylight, group.behindCamera + group.outsideFrame + group.inFrame);
    assert.equal(group.equalToCss, 0, 'no finite physical apex coincides with the fan at the stated numerical tolerance');
    assert.ok(group.minimumOppositeCornerDistancePx > 116, 'corresponding screen-space opposite differs from CSS apex');
    if (group.closestPhysical) assert.ok(group.closestPhysical.distanceToPhysicalPx > receipt.equalityTolerancePx);
  }
  assert.equal(receipt.cssPresentation, 'UNMEASURED — engine required');
}

export async function correspondenceReceipt({ retainSample = () => {} } = {}) {
  const sample = await nativeSampler();
  const hashes = Object.fromEntries([
    'src/native/index.html', 'src/native/config.js', 'tests/r0002-ordinary.json',
    'real-sky/native-contract.mjs', 'real-sky/native-first-paint.mjs', 'real-sky/native-host-hooks.js',
    'real-sky/native-host.mjs', 'tools/build_native.py', 'real-sky/core/src/sky-state.mjs',
    'real-sky/core/src/projection.mjs'
  ].map(path => [path, sourceTextDigest(read(path))]));
  const equalityTolerancePx = 0.000001, groups = [], allRows = createHash('sha256');
  let sampleCount = 0, cameraQueries = 0;
  for (const site of sites) for (let dateIndex = 0; dateIndex < dates.length; dateIndex++) {
    const counters = Object.fromEntries(Object.keys(views).map(camera => [camera, {
      site: site.site, date: dates[dateIndex], zone: site.zone, utcOffsetHours: site.offsets[dateIndex],
      camera, daylight: 0, behindCamera: 0, outsideFrame: 0, inFrame: 0, equalToCss: 0,
      closestPhysical: null, minimumOppositeCornerDistancePx: Infinity,
      xPercentRange: [Infinity, -Infinity]
    }]));
    for (let minute = 0; minute < 1440; minute++) {
      const scene = sceneAt(site, dateIndex, minute);
      if (!(scene.sun.altDeg > 0)) continue;
      const reading = sample(scene);
      requireCorrespondence(scene, reading); sampleCount++;
      for (const [cameraName, camera] of Object.entries(views)) {
        const comparison = compareGeometry(scene, reading, camera), group = counters[cameraName];
        const row = finiteRecord({ scene, camera: cameraName, reading, ...comparison });
        allRows.update(JSON.stringify(row) + '\n'); retainSample(row); cameraQueries++;
        group.daylight++;
        group[comparison.physicalClass === 'behind-camera' ? 'behindCamera' : comparison.physicalClass === 'in-frame' ? 'inFrame' : 'outsideFrame']++;
        if (comparison.physicalPadding) {
          if (comparison.distanceToPhysicalPx <= equalityTolerancePx) group.equalToCss++;
          if (!group.closestPhysical || comparison.distanceToPhysicalPx < group.closestPhysical.distanceToPhysicalPx) group.closestPhysical = row;
        }
        group.minimumOppositeCornerDistancePx = Math.min(group.minimumOppositeCornerDistancePx, comparison.distanceToOppositeCornerPx);
        const x = parseFloat(reading.antix);
        group.xPercentRange[0] = Math.min(group.xPercentRange[0], x);
        group.xPercentRange[1] = Math.max(group.xPercentRange[1], x);
      }
    }
    for (const group of Object.values(counters)) groups.push(finiteRecord(group));
  }
  const receipt = { schema: 'r003c-s3-correspondence-v1', scope: 'source execution and analytic geometry; synthetic timetable and layout',
    cssPresentation: 'UNMEASURED — engine required',
    sourceHashEncoding: 'UTF-8 text with CRLF normalized to LF; actual supplied native source is executed', sourceSha256: hashes,
    timetable: { path: 'tests/r0002-ordinary.json', Dhuhr: '12:00', datesAndZones: 'cloned per corresponding civil day/site; not a solar-transit or live-provider claim' },
    coordinateFrame: { name: 'declared card padding box', ...layout,
      mapping: 'physical x * 323 / 325, physical y * 528 / 530; no border-origin mixing',
      nativeBoundary: 'computed target positions only; no used layout, transition, visibility or pixel claim' },
    views, equalityTolerancePx, sampleCount, cameraQueries, groups,
    sampleDigest: { encoding: 'UTF-8 JSON per site/date/minute/camera row, numeric values rounded to 9 decimal places, LF after every row', sha256: allRows.digest('hex') } };
  requireCompleteReceipt(receipt);
  return receipt;
}
