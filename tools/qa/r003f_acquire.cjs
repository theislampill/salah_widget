'use strict';

// Current acquisition route. The historical r003f_capture.cjs remains byte-pinned.
// Importing this module starts no browser. runAcquisition accepts a typed
// Playwright implementation so its failure paths can be qualified offline.
const guard = require('./v1_net_guard.cjs');
guard.install();
const isolation = require('./r0033_isolation.cjs');
const fs = require('node:fs');
const http = require('node:http');
const net = require('node:net');
const path = require('node:path');
const { Readable } = require('node:stream');
const { createHash, randomBytes } = require('node:crypto');
const { performance } = require('node:perf_hooks');
const { parseArgs } = require('node:util');
const variants = require('./r003f_variants.cjs');
const rasterReadback = require('./r003f_raster_readback.cjs');
const { indexFor, workerPin, ARMS, SCHEMA_VERSION: variantsVersion } = variants;
const { readState, readPixelContext, createPrayerFixture, ORIGINAL_INSTANT } = require('./r003f/original-page-functions.cjs');

const SCHEMA_VERSION = 'r003f-acquisition-v1';
const MAX_DOCUMENT_BYTES = 8 * 1024 * 1024;
const MOTION_INSTANTS = Object.freeze({ '.314': '2026-11-03T05:42:00Z', '.99': '2026-11-26T23:56:00Z' });
const MOON_GEOMETRY = ['.sky .moon', '.sky .moon-mask-geometry', '.moon-detail-canvas'];
const MOON_ASSETS = new Set(['/moon/assets/dem.bin.gz', '/moon/assets/colour.bin.gz']);
const BASE_FRAGMENT = 'lat=28.54&lon=-81.38&label=Orlando&method=2&tz=America%2FNew_York&seed=1&qa=1';
const NO_FILTER = '.h .e,.h .wt{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}';
// The detail canvas follows the mphoto's transformed geometry when native
// composition is invalidated. Translating that canvas as well would move it
// twice. Its actual 60 px displacement is checked after recomposition below.
const MOON_AWAY = '.sky .moon,.sky .moon-mask-geometry{translate:0 60px!important}';
// The mask child is explicitly included: its separate computed opacity is read
// by the native composition route. Hiding only its parent is not a G0 control.
const HIDE_MOON = '.sky .moon,.sky .moon-mask-geometry,.sky .moon-mask-disc,.moon-detail-canvas{transition:none!important;opacity:0!important}';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.woff2': 'font/woff2' };
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const errorRecord = error => ({ name: error?.name ?? 'Error', code: error?.code ?? null, message: String(error?.message ?? error) });
const jsonEqual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function mismatch(message) { const error = new Error(message); error.code = 'R003F_MISMATCH'; throw error; }
function incomplete(message) { const error = new Error(message); error.code = 'R003F_NOT_RUN'; throw error; }
function check(condition, message) { if (!condition) mismatch(message); }
function writeBytes(file, bytes) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const fd = fs.openSync(file, 'w');
  try { fs.writeFileSync(fd, bytes); fs.fsyncSync(fd); } finally { fs.closeSync(fd); }
}
function writeJson(file, value) {
  const temporary = file + '.pending';
  writeBytes(temporary, JSON.stringify(value, null, 2) + '\n');
  fs.renameSync(temporary, file);
}
async function hashFile(file) {
  const hash = createHash('sha256');
  for await (const chunk of fs.createReadStream(file, { highWaterMark: 64 * 1024 })) hash.update(chunk);
  return hash.digest('hex');
}
function geometryMinute(state) { return state?.truth?.lastConsumed?.observation?.produced?.epochMinute ?? null; }
function observedPhase(state) { return state?.truth?.lastConsumed?.observation?.phaseFraction ?? state?.truth?.phaseFraction ?? null; }
function observedAltitude(state) { return state?.truth?.lastConsumed?.observation?.altitudeDeg ?? state?.truth?.moonAltitudeDeg ?? null; }
function ready(state, cell) {
  if (!state?.composed || !(state?.disc?.width > 0)) return false;
  if (cell.surfaceUnavailable) return state.truth?.displayMode === 'surface-unavailable';
  if (cell.sunAbove || cell.sunOverride != null) return !!state.truth;
  return state.moonReady && state.current !== false && (!cell.reference || state.up === 1)
    && (cell.tier === 'initial' ? state.tier === 'initial-v5' : state.tier === 'refined-terrain' && state.quality === 'empirical-adaptive');
}

function bindCalendarAudit(observations, state, arm = null) {
  const accepted = state?.accepted;
  const binding = { status: 'NOT_RUN', tier: state?.tier ?? null, acceptedIdentity: accepted?.identity ?? null,
    acceptedProfile: accepted?.profile ?? null, acceptedSceneSha256: accepted?.scene ? sha(JSON.stringify(accepted.scene)) : null };
  if (!accepted?.identity || !accepted?.profile || !accepted?.scene) return { audit: null, binding: { ...binding, reason: 'Current accepted surface identity/profile/scene is missing' } };
  const same = audit => audit && (arm == null || audit.arm === arm) && audit.physicalIdentity === accepted.identity
    && audit.profileIdentity === accepted.profile && jsonEqual(audit.scene, accepted.scene);
  if (state.tier === 'initial-v5') {
    const audit = observations?.initial;
    if (same(audit) && audit.source === 'initial-v5') return { audit, binding: { ...binding, status: 'BOUND', source: 'initial-v5', workerMessageIdentityMatched: null } };
  } else if (state.tier === 'refined-terrain') {
    const message = [...observations?.workers ?? []].reverse().find(message => message.kind === 'result' && same(message.audit)
      && message.physicalIdentity === accepted.identity && message.profileIdentity === accepted.profile
      && message.id === message.audit.jobId && jsonEqual(message.identity, message.audit.jobIdentity));
    if (message) return { audit: message.audit, binding: { ...binding, status: 'BOUND', source: 'worker-result', workerMessageIdentityMatched: true } };
  }
  return { audit: null, binding: { ...binding, reason: 'No calendar audit matches the current accepted tier, physical identity, profile and scene' } };
}

// These functions run in the page realm; no Date, performance or rAF replacement
// is installed. In particular, no Playwright clock API is consulted for motion.
const PAGE = Object.freeze({
  setNativeClock({ utcMs, rate, live = false }) {
    if (typeof window.SalahClock?.set !== 'function') throw Error('Public native clock unavailable');
    return window.SalahClock.set({ utcMs, rate, live });
  },
  setProfile(profile) {
    if (typeof window.SalahMoonRuntime?.setProfile !== 'function') throw Error('Public Moon profile unavailable');
    return window.SalahMoonRuntime.setProfile(profile);
  },
  paintBoundary() { return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))); },
  installAbsentRuntime() {
    Object.defineProperty(window, 'SalahMoonRuntime', { configurable: false, get: () => null, set: () => {} });
  },
  installAuditObserver() {
    window.__r003fWorkerAudits = [];
    if (typeof Worker !== 'function') return;
    const NativeWorker = Worker;
    window.Worker = new Proxy(NativeWorker, { construct(Target, args) {
      const worker = Reflect.construct(Target, args, Target);
      worker.addEventListener('message', ({ data }) => {
        if (!data?._r003fCalendarAudit || !['result', 'preview'].includes(data.kind)) return;
        window.__r003fWorkerAudits.push({ kind: data.kind, id: data.id, identity: data.identity,
          physicalIdentity: data.physicalIdentity, profileIdentity: data.profileIdentity, audit: data._r003fCalendarAudit });
        if (window.__r003fWorkerAudits.length > 64) window.__r003fWorkerAudits.shift();
      });
      return worker;
    } });
  },
  readAudit() {
    return { initial: globalThis.__r003fCalendarAudit ?? null, workers: window.__r003fWorkerAudits ?? [] };
  },
  installWeather({ weather = {}, utcMs }) {
    const { code = 0, cover = 0, visibility = 24000, humidity = 70 } = weather;
    const realFetch = window.fetch.bind(window);
    window.fetch = (input, options) => {
      const url = new URL(input?.url ?? input, location.href);
      if (url.hostname === 'api.rainviewer.com') return Promise.reject(new TypeError('Synthetic radar unavailable'));
      if (url.hostname !== 'api.open-meteo.com') return realFetch(input, options);
      const iso = ms => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
      const hour = Math.floor(utcMs / 3600000) * 3600000;
      const arr = value => Array.from({ length: 72 }, () => value);
      // Current-record admission uses the actual browser Date (fixed only in
      // ordinary P1 stills). Native-clock motion consumes the separate hourly
      // track around utcMs; no browser clock is mocked to make it look fresh.
      const currentNow = Date.now();
      const current = { time: iso(Math.floor(currentNow / 60000) * 60000), interval: 900, weather_code: code,
        temperature_2m: 60, apparent_temperature: 60, relative_humidity_2m: humidity, dew_point_2m: 50,
        wind_speed_10m: 4, wind_direction_10m: 90, wind_gusts_10m: 7, cloud_cover: cover,
        precipitation: 0, rain: 0, showers: 0, snowfall: 0, is_day: 0, visibility };
      const hourly = Object.fromEntries(Object.entries(current).map(([key, value]) => [key, arr(value)]));
      hourly.time = arr(0).map((_, index) => iso(hour + (index - 2) * 3600000));
      return Promise.resolve(Response.json({ timezone: 'America/New_York', elevation: 30,
        utc_offset_seconds: -new Date(currentNow).getTimezoneOffset() * 60, current, hourly }));
    };
  },
  weatherText(text) {
    const element = document.querySelector('.wt');
    if (!element) throw Error('Weather strap unavailable');
    const maintain = () => { if (element.textContent !== text) element.textContent = text; };
    new MutationObserver(maintain).observe(element, { childList: true, subtree: true, characterData: true });
    maintain();
  },
  headerNoop(apply) {
    const element = document.querySelector('.h');
    if (!element) throw Error('Header unavailable');
    if (apply) element.style.willChange = 'transform';
    else element.style.removeProperty('will-change');
    return getComputedStyle(element).willChange;
  },
  readPresentationDetails() {
    const card = document.querySelector('.c'), c = card?.getBoundingClientRect();
    const qa = window.qaState?.();
    const rectangle = element => {
      if (!element || !c) return null;
      const r = element.getBoundingClientRect();
      return { x: r.x - c.x, y: r.y - c.y, width: r.width, height: r.height };
    };
    return { devicePixelRatio, runtimeAvailable: !!window.SalahMoonRuntime,
      actualWeather: qa?.wx ?? null, weatherTruth: qa?.wxTruth ?? null,
      // Runtime absence proves non-presentability without consulting an adopting
      // runtime getter. For available runtimes, the consumed truth owns the claim.
      presentable: window.SalahMoonRuntime == null ? false : null,
      moonGeometry: Object.fromEntries(['.sky .moon', '.sky .moon-mask-geometry', '.moon-detail-canvas']
        .map(selector => [selector, rectangle(document.querySelector(selector))])),
      hiddenLayers: ['.sky .moon', '.sky .moon-mask-geometry', '.sky .moon-mask-disc', '.moon-detail-canvas']
        .map(selector => { const element = document.querySelector(selector); return element ? getComputedStyle(element).opacity : 'absent'; }) };
  },
  readCloudPlane(disc) {
    const cloud = document.querySelector('.cloudcanvas');
    if (!cloud) throw Error('Weather capture has no cloud canvas');
    const card = document.querySelector('.c').getBoundingClientRect(), rect = cloud.getBoundingClientRect();
    const { width, height } = cloud, rgba = cloud.getContext('2d').getImageData(0, 0, width, height).data;
    const cx = card.left + disc.x + disc.width / 2, cy = card.top + disc.y + disc.height / 2, radius = disc.width / 2;
    const discRgba = [];
    let opaque = 0, alphaSum = 0;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const dx = rect.left + (x + .5) * rect.width / width - cx, dy = rect.top + (y + .5) * rect.height / height - cy;
      if (Math.hypot(dx, dy) > radius) continue;
      const i = 4 * (y * width + x);
      discRgba.push(rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]);
      alphaSum += rgba[i + 3]; if (rgba[i + 3] >= 128) opaque++;
    }
    const count = discRgba.length / 4;
    return { width, height, count, meanAlpha: count ? alphaSum / (count * 255) : null,
      fractionAlphaAtLeastHalf: count ? opaque / count : null, discRgba };
  },
  async readEnvironment() {
    const begin = performance.now();
    const observed = await new Promise(resolve => requestAnimationFrame(time => resolve(time)));
    return { userAgent: navigator.userAgent, platform: navigator.platform, devicePixelRatio,
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
      rafObserved: Number.isFinite(observed), rafDelayMs: performance.now() - begin };
  },
  async requestNetworkControl(url) {
    try { const response = await fetch(url); return { rejected: false, status: response.status }; }
    catch (error) { return { rejected: true, name: error.name }; }
  },
});

function instantFor(cell) {
  return cell.instant ?? (cell.motion ? MOTION_INSTANTS[String(cell.f).replace(/^0/, '')] : null) ?? ORIGINAL_INSTANT;
}
function fragmentFor(cell) {
  const parameters = new URLSearchParams(BASE_FRAGMENT);
  if (!cell.owner) {
    if (cell.f != null) parameters.set('simMoon', String(cell.f));
    parameters.set('simWax', String(Number(cell.wax !== false)));
    parameters.set('simMoonAlt', String(cell.alt ?? -20));
    parameters.set('simMoonH', String(cell.hour ?? 150));
  } else {
    for (const [key, value] of [['simMoon', cell.f], ['simMoonAlt', cell.alt], ['simWax', cell.wax == null ? null : Number(cell.wax)]])
      if (value != null) parameters.set(key, String(value));
  }
  if (cell.fragment != null) {
    const additions = typeof cell.fragment === 'string' ? new URLSearchParams(cell.fragment.replace(/^[#&]/, '')) : new URLSearchParams(cell.fragment);
    for (const [key, value] of additions) parameters.set(key, value);
  }
  if (cell.motion) {
    if (cell.alt != null || parameters.has('simMoonAlt')) incomplete('Motion must use native changing lunar altitude; simMoonAlt is forbidden');
    parameters.set('timeScale', String(cell.motionKind==='regression'?1:60));
  }
  return '#' + parameters;
}

function weatherAdmission(cell, presentation) {
  const p = new URLSearchParams(fragmentFor(cell).slice(1)), simulated = p.has('simWx');
  const w = { code: 0, cover: 0, humidity: 70, visibility: 24000, ...cell.weather };
  const expected = simulated ? { code: Number(p.get('simWx')), cloud: Number(p.get('simCloud') ?? 0),
    rh: p.has('simHumid') ? Number(p.get('simHumid')) : 45,
    vis: p.has('simHumid') && Number(p.get('simHumid')) > 92 ? 2000 : 20000 }
    : { code: w.code, cloud: w.cover, rh: w.humidity, vis: w.visibility };
  const actual = presentation.actualWeather, truth = presentation.weatherTruth;
  const expectedLane = simulated || cell.motion || cell.motionReplay ? 'preview' : 'live';
  const mismatches = Object.entries(expected).filter(([key, value]) => actual?.[key] !== value).map(([key]) => key);
  if (!truth?.consumed) mismatches.push('consumed weather receipt');
  if (truth?.rawCode !== expected.code) mismatches.push('consumed rawCode');
  if (truth?.lane !== expectedLane) mismatches.push('consumed lane');
  return { requested: w, expected, expectedLane, actual, truth, admitted: mismatches.length === 0,
    provenance: simulated ? 'explicit public simulation fragment' : cell.motion || cell.motionReplay
      ? 'fresh current record plus hourly fixture at native-clock anchor; no Date/rAF mock' : 'provider fixture with Date fixed before navigation',
    reason: mismatches.length ? 'Weather fixture was not actually consumed: ' + mismatches.join(', ') : null };
}

async function createFixtureServer(root, { onResponse = () => {}, audit = true } = {}) {
  root = fs.realpathSync(root);
  const indexFile = path.join(root, 'index.html'), indexStat = fs.statSync(indexFile);
  if (indexStat.size > MAX_DOCUMENT_BYTES) incomplete('index.html exceeds the bounded document-response read; an 80 MB entry is never sent through DevTools');
  const index = fs.readFileSync(indexFile, 'utf8'), productIndexSha256 = sha(index), texts = new Map([['B0/plain', Buffer.from(index)]]);
  const fixture = createPrayerFixture(JSON.parse(fs.readFileSync(path.join(root, 'tests', 'r0002-ordinary.json'), 'utf8')));
  const held = new Set(), responses = [], sockets = new Set();
  let selected = { id: null, arm: 'B0', key: 'B0/plain', audited: false }, hold = false;
  const diagnostic = Buffer.from('<!doctype html><meta charset="utf-8"><title>R003F environment diagnostic</title><canvas width="2" height="2"></canvas>');
  const server = http.createServer((request, response) => {
    let name;
    try { name = decodeURIComponent(new URL(request.url, 'http://127.0.0.1').pathname); } catch { response.writeHead(400).end(); return; }
    if (name === '/') name = '/index.html';
    let file = null, body = null;
    if (name === '/index.html') body = texts.get(selected.key);
    else if (name === '/__r003f_diagnostic.html') body = diagnostic;
    else {
      const candidate = path.resolve(root, '.' + name);
      if (!candidate.startsWith(root + path.sep)) { response.writeHead(404).end(); return; }
      try {
        file = fs.realpathSync(candidate);
        if (!file.startsWith(root + path.sep) || !fs.statSync(file).isFile()) throw Error('outside source tree');
      } catch { response.writeHead(404).end(); return; }
    }
    const item = { n: responses.length, cell: selected.id, arm: selected.arm, audited: selected.audited, path: name, bytes: 0, complete: false, sha256: null };
    responses.push(item);
    const send = () => {
      held.delete(send);
      if (response.destroyed) return;
      const stream = body ? Readable.from([body]) : fs.createReadStream(file, { highWaterMark: 64 * 1024 });
      const hash = createHash('sha256'), size = body?.length ?? fs.statSync(file).size;
      response.writeHead(200, { 'content-type': MIME[path.extname(name)] ?? 'application/octet-stream', 'content-length': size, 'cache-control': 'no-store' });
      stream.on('data', chunk => { hash.update(chunk); item.bytes += chunk.length; });
      stream.on('end', () => { item.sha256 = hash.digest('hex'); });
      stream.on('error', error => { item.error = errorRecord(error); response.destroy(error); });
      response.once('finish', () => { item.complete = item.bytes === size; onResponse(item); });
      response.once('close', () => { stream.destroy(); if (!item.complete) { item.interrupted = true; onResponse(item); } });
      stream.pipe(response);
    };
    if (hold && MOON_ASSETS.has(name)) { held.add(send); response.once('close', () => held.delete(send)); }
    else send();
  });
  server.on('connection', socket => { sockets.add(socket); socket.once('close', () => sockets.delete(socket)); });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { server, root, productIndexSha256, fixture, responses,
    origin: 'http://127.0.0.1:' + server.address().port,
    select(cell) {
      const arm = cell.arm ?? 'B0';
      const audited = audit && !cell.motion && !cell.motionReplay && !cell.surfaceUnavailable;
      const control = cell.control ?? null;
      const controlModule = control == null ? null : require('./r003f_control_variants.cjs');
      if (control != null && !Object.hasOwn(controlModule.CONTROL_METADATA, control)) throw Error('Unknown native control: ' + control);
      const key = arm + '/' + (control ?? 'ordinary') + (audited ? '/audited' : '/plain');
      if (!texts.has(key)) {
        if (audited && typeof variants.auditIndex !== 'function') incomplete('Canonical auditIndex instrumentation is unavailable; D1 source observation cannot be bound');
        texts.set(key, Buffer.from(controlModule ? controlModule.controlIndex(index, arm, control, { audit: audited })
          : audited ? variants.auditIndex(index, arm) : indexFor(index, arm)));
      }
      selected = { id: cell.id, arm, key, audited, control };
      hold = cell.holdInitial ?? (!cell.reference && (cell.tier === 'initial' || cell.tier === 'refined'));
      return { servedIndexSha256: sha(texts.get(key)), productIndexSha256, bytes: texts.get(key).length, audited,
        controlReceipt: controlModule ? { control, schemaVersion: controlModule.schemaVersion,
          metadata: controlModule.CONTROL_METADATA[control], sourceSha256: sha(fs.readFileSync(require.resolve('./r003f_control_variants.cjs'))),
          servedIndexSha256: sha(texts.get(key)), productIndexSha256, audited } : null };
    },
    release() { hold = false; for (const send of [...held]) send(); },
    async close() {
      hold = false; held.clear();
      for (const socket of sockets) socket.destroy();
      await new Promise(resolve => server.close(resolve));
    },
  };
}

function rasterLaunchOptions(engine, requested, options) {
  if (requested === 'default') return options;
  if (engine === 'chromium') return { ...options, args: [...options.args, '--disable-gpu-rasterization'] };
  if (engine === 'firefox') return { ...options, firefoxUserPrefs: { ...options.firefoxUserPrefs, 'gfx.webrender.software': true } };
  return { ...options, args: [...options.args, '--disable-accelerated-compositing'] };
}
async function readRaster(browser, engine, requested) {
  const result = { requested, configured: requested === 'default' ? 'engine-default' : engine === 'chromium'
    ? '--disable-gpu-rasterization' : engine === 'firefox' ? 'gfx.webrender.software=true' : '--disable-accelerated-compositing',
    observed: null, actualMode: 'unverified', modeVerified: false, disabledVerified: false, observationSource: null };
  // A browser-process CDP observation is small and does not open a privileged page.
  // WebGL renderer strings are deliberately not substituted for raster evidence.
  if (engine === 'chromium' && typeof browser.newBrowserCDPSession === 'function') {
    let cdp;
    try {
      cdp = await browser.newBrowserCDPSession();
      const info = await cdp.send('SystemInfo.getInfo'), status = info.gpu?.featureStatus?.rasterization;
      result.observed = { rasterization: status ?? null, features: info.gpu?.featureStatus ?? null };
      result.observationSource = 'CDP.SystemInfo.getInfo';
      if (typeof status === 'string' && /disabled|software/.test(status)) { result.actualMode = 'software'; result.disabledVerified = true; result.modeVerified = true; }
      else if (status === 'enabled' || status === 'enabled_on') {
        result.actualMode = 'enabled-rasterization'; result.enabledVerified = true; result.modeVerified = true;
      }
    } catch (error) { result.observationError = errorRecord(error); }
    finally { await cdp?.detach?.().catch(() => {}); }
  } else result.observationLimit = 'No supported non-privileged raster-status readback for this engine; F-OUT-3 GPU comparison is withheld';
  return result;
}

async function unusedLoopbackPort(){
  const server=net.createServer();
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  const port=server.address().port;await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));
  return port;
}

function validateOptions(options) {
  const result = { engine: 'chromium', dpr: 1, timeout: 150000, raster: 'default', ...options };
  if (!['chromium', 'firefox', 'webkit'].includes(result.engine)) throw Error('engine must be chromium, firefox or webkit');
  if (![1, 2].includes(Number(result.dpr))) throw Error('dpr must be 1 or 2');
  if (!['default', 'disabled'].includes(result.raster)) throw Error('raster must be default or disabled');
  if (!Number.isFinite(Number(result.timeout)) || Number(result.timeout) <= 0) throw Error('timeout must be positive milliseconds');
  result.dpr = Number(result.dpr); result.timeout = Number(result.timeout);
  result.root = path.resolve(result.root); result.out = path.resolve(result.out);
  if (typeof result.cells === 'string') result.cells = JSON.parse(fs.readFileSync(result.cells, 'utf8'));
  if (result.cells && !Array.isArray(result.cells)) result.cells = result.cells.cells;
  result.cells ??= [];
  if (!Array.isArray(result.cells) || (!result.diagnose && !result.cells.length)) throw Error('cells must be a nonempty JSON array (or {cells: [...]})');
  const seen = new Set();
  for (const cell of result.cells) {
    if (!cell || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(cell.id ?? '') || seen.has(cell.id)) throw Error('cell ids must be unique safe basenames');
    seen.add(cell.id);
    if (cell.tier != null && !['initial', 'refined'].includes(cell.tier)) throw Error('unsupported requested tier: ' + cell.tier);
    if (cell.arm != null && ![...ARMS, 'B2', 'control', 'opacity-mutant', 'B4-worker-only'].includes(cell.arm)) throw Error('unsupported arm: ' + cell.arm);
    if (cell.motion && cell.motionKind !== 'regression' && result.dpr !== 1) throw Error('native Moonrise sampling requires DPR 1');
  }
  for (const id of seen) for (const other of seen) if (id !== other &&
    (['.initial', '.same-page-repeat', '.header-noop'].some(suffix => id === other + suffix)
      || id.startsWith(other + '-frame-') || id.startsWith(other + '-minute-')))
    throw Error('cell id collides with another cell\'s derived capture: ' + id);
  return result;
}

async function runAcquisition(input, dependencies = {}) {
  const options = validateOptions(input), now = dependencies.now ?? (() => performance.now());
  const sleep = dependencies.sleep ?? (ms => new Promise(resolve => setTimeout(resolve, ms)));
  const iso = dependencies.isolation ?? isolation;
  fs.mkdirSync(options.out, { recursive: true });
  const recipeSha256 = sha(fs.readFileSync(__filename)), cleanupErrors = [], cells = [], captures = [];
  const manifest = { schemaVersion: SCHEMA_VERSION, variantsVersion, recipeSha256, engine: options.engine, dpr: options.dpr,
    requestedRaster: options.raster, startedAt: new Date().toISOString(), status: 'NOT_RUN', exitCode: 2,
    nativeEvidence: dependencies.playwright ? 'injected-adapter; not a native-browser qualification' : 'native observations require separate adjudication',
    cells, captures, cleanupErrors, network: null };
  let fixture, session, launchError, contextSerial = 0, networkSettled = false, browserServer, firefoxRaster;
  const nativeRaster=dependencies.rasterReadback??rasterReadback;
  const attemptId=options.attempt??'standalone-'+randomBytes(12).toString('hex');
  const groups = new Map(), openPages = new Set(), contexts = [], networkControls = [];
  const emit = () => {
    writeJson(path.join(options.out, 'captures.json'), { schemaVersion: SCHEMA_VERSION, status: manifest.status, cells, captures, network: manifest.network });
    writeJson(path.join(options.out, 'manifest.json'), manifest);
  };
  const noteCleanup = (scope, error) => { cleanupErrors.push({ scope, ...errorRecord(error) }); emit(); };
  const networkSnapshot = () => {
    const ledger = session?.ledger ?? iso.newLedger();
    const verdict = session ? session.verdict() : iso.verdict(ledger, guard.state.refused);
    const seededControlCount = ledger.requests.filter(entry => entry.why === 'R003F scoped negative-control route continue').length;
    const proofComplete = networkSettled && networkControls.every(control => control.classifierRestored)
      && !cleanupErrors.some(error => /browser|session|context/.test(error.scope));
    manifest.network = { ...verdict, seededControlCount, actualAllowedOffLoopback: verdict.allowedOffLoopback,
      routeContinuedOffLoopback: ledger.offLoopbackContinued.length, actualExternalResponses: ledger.offLoopbackResponses.length,
      controls: networkControls, proofComplete, status: !verdict.ok ? 'FAIL' : proofComplete ? 'PASS' : 'NOT_RUN' };
    writeJson(path.join(options.out, 'network.json'), manifest.network);
    writeBytes(path.join(options.out, 'network.jsonl'), [...ledger.requests,
      ...networkControls.map(control => ({ event: 'scoped-route-control', ...control })),
      { verdict: manifest.network }].map(value => JSON.stringify(value)).join('\n') + '\n');
    return manifest.network;
  };
  emit(); networkSnapshot();
  async function budget(deadline, label, operation) {
    const remaining = deadline - now();
    if (remaining <= 0) incomplete('Deadline exceeded before ' + label);
    let timer;
    try {
      return await Promise.race([Promise.resolve().then(operation), new Promise((_, reject) => {
        timer = setTimeout(() => { const error = new Error('Deadline exceeded during ' + label); error.code = 'R003F_NOT_RUN'; reject(error); }, remaining);
      })]);
    } finally { clearTimeout(timer); }
  }
  const evaluate = (page, fn, arg, deadline) => budget(deadline, 'page operation ' + fn.name, () => page.evaluate(fn, arg));
  async function closePage(page, scope) {
    if (!page || !openPages.has(page)) return;
    openPages.delete(page);
    try { await budget(now() + 5000, 'page cleanup', () => page.close()); } catch (error) { noteCleanup(scope + ':page', error); }
  }
  async function contextFor(cell) {
    const group = cell.contextGroup ?? null;
    const reducedMotion = cell.reducedMotion === false ? 'no-preference' : 'reduce';
    if (group && groups.has(group)) {
      const existing = groups.get(group);
      check(existing.reducedMotion === reducedMotion && existing.video === !!cell.motion, 'contextGroup changes reduced-motion or video policy');
      return existing;
    }
    const videoDir = path.join(options.out, 'video-source');
    if (cell.motion) fs.mkdirSync(videoDir, { recursive: true });
    const result = await session.context({ viewport: { width: 325, height: 530 }, deviceScaleFactor: options.dpr,
      timezoneId: 'America/New_York', locale: 'en-US', reducedMotion,
      ...(cell.motion ? { recordVideo: { dir: videoDir, size: { width: 325, height: 530 } } } : {}) },
    { origin: fixture.origin, fixture: fixture.fixture });
    const record = { ...result, serial: ++contextSerial, pages: 0, reducedMotion, video: !!cell.motion };
    contexts.push(record);
    if (group) groups.set(group, record);
    return record;
  }
  async function openPage(cell, context, deadline, pageErrors, crash) {
    deadline = Math.min(deadline, now() + options.timeout);
    const identity = fixture.select(cell), page = await budget(deadline, 'isolated page creation', () => context.newPage());
    context.pages++; openPages.add(page);
    const recordEvents = () => writeJson(path.join(options.out, cell.id + '.events.json'),
      { id: cell.id, pageErrors, crashed: crash.value, engine: options.engine, contextSerial: context.serial, pageNumber: context.pages });
    recordEvents();
    page.on('pageerror', error => { pageErrors.push(String(error)); recordEvents(); emit(); });
    page.on('crash', () => { crash.value = true; recordEvents(); emit(); });
    const movingClock = cell.motion || cell.motionReplay;
    if (!movingClock) await budget(deadline, 'static P1 fixed Date', () => page.clock.setFixedTime(Date.parse(instantFor(cell))));
    if (identity.audited) await budget(deadline, 'passive calendar audit listener', () => page.addInitScript(PAGE.installAuditObserver));
    await budget(deadline, 'weather init script', () => page.addInitScript(PAGE.installWeather, { weather: cell.weather ?? {}, utcMs: Date.parse(instantFor(cell)) }));
    if (cell.surfaceUnavailable) await budget(deadline, 'absent-runtime init script', () => page.addInitScript(PAGE.installAbsentRuntime));
    const sessionNonce=randomBytes(24).toString('hex');
    const url = fixture.origin + '/index.html' + fragmentFor(cell) + '&r003fSession='+sessionNonce;
    const response = await budget(deadline, 'document navigation', () => page.goto(url, { waitUntil: 'domcontentloaded', timeout: Math.max(1, deadline - now()) }));
    check(response && response.status() === 200, 'navigation did not return the selected index bytes');
    const headers = await response.headers();
    const length = Number(headers['content-length']);
    check(identity.bytes <= MAX_DOCUMENT_BYTES && Number.isFinite(length) && length === identity.bytes, 'navigation byte length differs from selected bounded index');
    const body = await budget(deadline, 'bounded index response identity', () => response.body());
    check(body.length <= MAX_DOCUMENT_BYTES && sha(body) === identity.servedIndexSha256, 'navigation bytes differ from selected arm');
    networkSnapshot(); emit();
    await budget(deadline, 'public native clock', () => page.waitForFunction(() => typeof window.SalahClock?.set === 'function', undefined, { timeout: Math.max(1, deadline - now()) }));
    const clock = movingClock ? await evaluate(page, PAGE.setNativeClock, { utcMs: Date.parse(instantFor(cell)), rate: 0 }, deadline)
      : { mechanism: 'page.clock.setFixedTime before navigation; native rAF unchanged', utcMs: Date.parse(instantFor(cell)), nativeOverride: false };
    if (cell.reference) await evaluate(page, PAGE.setProfile, 'reference', deadline);
    return { page, identity, pageNumber: context.pages, url, clock, sessionNonce };
  }
  function baseMeta(cell, context, opened) {
    return { schemaVersion: SCHEMA_VERSION, ...cell, arm: cell.arm ?? 'B0', tier: cell.tier ?? 'refined', requestedTier: cell.requestedTier ?? cell.tier ?? 'refined',
      requestedCaptureStatus: 'CAPTURED', actualCaptureStatus: 'NOT_RUN', status: 'NOT_RUN',
      captureFamily: cell.captureFamily ?? cell.contextGroup ?? cell.id, captureRole: cell.captureRole ?? (cell.reference ? 'same-altitude-reference' : 'requested'),
      engine: options.engine, version: session.browser.version(), dpr: options.dpr, recipeSha256,
      indexSha: opened.identity.servedIndexSha256, servedIndexSha256: opened.identity.servedIndexSha256,
      productIndexSha256: opened.identity.productIndexSha256, variantsVersion, auditInstrumentation: opened.identity.audited,
      controlReceipt: opened.identity.controlReceipt,
      requestedRaster: options.raster, raster: manifest.raster, contextSerial: context.serial, pageNumber: opened.pageNumber,
      attemptId,sessionNonce:opened.sessionNonce,
      contextGroup: cell.contextGroup ?? null, nativeClock: opened.clock, urlFragment: opened.url.slice(opened.url.indexOf('#')),
      interventions: {}, withheldRows: options.raster === 'disabled' && !manifest.raster.disabledVerified ? ['F-OUT-3'] : [] };
  }
  async function captureRecord(page, cell, meta, id, deadline, { initial = false, motion = false, before = null, role = null } = {}) {
    const record = { ...meta, id, ...(initial ? { tier: 'initial', captureRole: 'initial-retained' } : {}), ...(role ? { captureRole: role } : {}) };
    record.status = record.actualCaptureStatus = 'NOT_RUN';
    let png;
    try {
      before ??= await evaluate(page, readState, false, deadline);
      record.beforeState = before;
      const presentation = await evaluate(page, PAGE.readPresentationDetails, undefined, deadline);
      check(presentation.devicePixelRatio === options.dpr, 'actual devicePixelRatio differs from requested DPR');
      const owners = motion ? cell.owners === true : true;
      const pixelContext = await evaluate(page, readPixelContext, { state: before, dpr: options.dpr, owners }, deadline);
      png = await budget(deadline, 'PNG capture', () => page.locator('.c').screenshot({ scale: 'device', timeout: Math.max(1, Math.min(15000, deadline - now())) }));
      writeBytes(path.join(options.out, id + '.png'), png);
      record.sha256 = sha(png); record.png = id + '.png';
      record.capturedAt=new Date().toISOString();
      if(options.engine==='firefox'&&firefoxRaster){
        try{record.raster=await budget(deadline,'native Firefox raster observation',()=>firefoxRaster.read({
          attemptId,captureSha256:record.sha256,capturedAt:record.capturedAt,
          expectedUrl:fixture.origin+'/index.html'+record.urlFragment,sessionNonce:record.sessionNonce,requested:options.raster}));}
        catch(error){record.raster={...manifest.raster,observationError:errorRecord(error),modeVerified:false,disabledVerified:false,actualMode:'unverified'};}
      }
      record.withheldRows=record.raster?.modeVerified!==true||(options.raster==='disabled'&&!record.raster?.disabledVerified)?['F-OUT-3']:[];
      const after = await evaluate(page, readState, false, deadline);
      const censusAfter = await evaluate(page, readState, false, deadline);
      const sameGeometry = jsonEqual(before.disc, after.disc) && jsonEqual(after.disc, censusAfter.disc);
      const sameHeaders = jsonEqual(before.header, after.header) && jsonEqual(after.header, censusAfter.header)
        && jsonEqual(before.strap, after.strap) && jsonEqual(before.strapFilters, after.strapFilters);
      const sameMinute = geometryMinute(before) === geometryMinute(after) && geometryMinute(after) === geometryMinute(censusAfter);
      record.state = after; record.presentation = presentation; record.headers = after.header;
      record.weatherFixture = weatherAdmission(cell, presentation);
      record.tier = after.tier === 'initial-v5' ? 'initial' : after.tier === 'refined-terrain' ? 'refined'
        : after.tier ?? (cell.surfaceUnavailable ? 'surface-unavailable' : cell.sunAbove || cell.sunOverride != null ? 'day-withheld' : 'unavailable');
      record.geometryMinute = geometryMinute(after);
      record.geometryMinuteBefore = geometryMinute(before); record.geometryMinuteAfter = geometryMinute(after);
      record.sameConsumedMinute = Number.isInteger(geometryMinute(after)) && sameMinute;
      record.phaseFraction = observedPhase(after); record.waxing = after.truth?.waxing ?? null; record.altitudeDeg = observedAltitude(after);
      record.requestedTierObserved = ready(after, { ...cell, tier: initial ? 'initial' : cell.tier });
      record.pixelContext = { ...pixelContext, ownersRequested: owners, sameDomVerified: sameGeometry && sameHeaders && sameMinute,
        ownershipScope: owners ? 'every device pixel in this current DOM' : 'sky annulus only; full motion census not requested' };
      // Keep the established metrics reader's fields, and an explicit namespaced
      // census receipt for callers that must prove which DOM supplied the owners.
      Object.assign(record, pixelContext);
      if (record.auditInstrumentation) {
        const observations = await evaluate(page, PAGE.readAudit, undefined, deadline);
        const binding = bindCalendarAudit(observations, after, record.arm);
        record.calendarAudit = binding.audit;
        record.calendarAuditBinding = { ...binding.binding, servedIndexSha256: record.servedIndexSha256 };
        if (binding.binding.status !== 'BOUND') record.withheldRows = [...new Set([...record.withheldRows, 'F-D'])];
      } else {
        record.calendarAudit = null;
        record.calendarAuditBinding = { status: 'NOT_RUN', reason: cell.motion || cell.motionReplay
          ? 'Motion and its replays use plain indexFor without calendar audit instrumentation' : 'Calendar audit instrumentation was not requested for this capture' };
      }
      if (cell.weather) {
        const { discRgba, ...cloud } = await evaluate(page, PAGE.readCloudPlane, after.disc, deadline);
        const bytes = Buffer.from(discRgba), file = id + '.cloud.rgba';
        writeBytes(path.join(options.out, file), bytes);
        record.cloudOverDisc = { ...cloud, file, sha256: sha(bytes), alphaSha256: sha(bytes.filter((_, index) => index % 4 === 3)) };
      }
      if (!motion) {
        check(sameGeometry && sameHeaders && sameMinute, 'geometry, minute or header changed between PNG and current-DOM census');
        check(ready(after, { ...cell, tier: initial ? 'initial' : cell.tier }), 'requested tier/profile was lost during capture');
      }
      if (!initial) check(record.weatherFixture.admitted, record.weatherFixture.reason);
      if (initial && !record.weatherFixture.admitted) {
        record.status = record.actualCaptureStatus = 'NOT_RUN'; record.reason = record.weatherFixture.reason;
        record.pngRetained = true;
      } else record.status = record.actualCaptureStatus = 'CAPTURED';
    } catch (error) {
      record.error = errorRecord(error);
      record.status = record.actualCaptureStatus = error.code === 'R003F_MISMATCH' ? 'FAIL' : 'NOT_RUN';
      writeJson(path.join(options.out, id + '.json'), record);
      if (png) { captures.push({ id, status: record.status, sha256: record.sha256 }); emit(); }
      error.receipt = record; throw error;
    }
    writeJson(path.join(options.out, id + '.json'), record);
    captures.push({ id, status: record.status, sha256: record.sha256, tier: record.tier, captureFamily: record.captureFamily }); emit();
    return record;
  }
  async function waitReady(page, cell, meta, deadline, { retainInitial = true } = {}) {
    deadline = Math.min(deadline, now() + options.timeout);
    const initialDeadline = Math.min(deadline, now() + Math.min(10000, options.timeout / 4));
    let initialRetained = false, released = false;
    while (now() < deadline) {
      const state = await evaluate(page, readState, false, deadline);
      meta.lastObservedState = state;
      if (retainInitial && !cell.reference && !cell.surfaceUnavailable && !cell.sunAbove && cell.sunOverride == null
        && cell.tier !== 'initial' && !initialRetained && state.tier === 'initial-v5' && ready(state, { ...cell, tier: 'initial' })) {
        const initial = await captureRecord(page, cell, meta, cell.id + '.initial', deadline, { initial: true, before: state });
        initialRetained = true; meta.initialRetained = true; meta.initialCapture = { id: initial.id, sha256: initial.sha256 };
        writeJson(path.join(options.out, cell.id + '.json'), meta); emit();
      }
      if (cell.tier !== 'initial' && !released && (initialRetained || now() >= initialDeadline || state.tier === 'refined-terrain')) {
        fixture.release(); released = true;
      }
      if (ready(state, cell)) {
        // Every ordinary P1 still waits the specified 2.5 s after exact readiness.
        await budget(deadline, '2.5-second presentation settling', () => sleep(2500));
        const after = await evaluate(page, readState, false, deadline);
        if (ready(after, cell)) return after;
      }
      await budget(deadline, 'readiness polling', () => sleep(Math.min(200, Math.max(1, deadline - now()))));
    }
    incomplete('Requested ' + cell.tier + ' tier/profile did not become ready within the deadline' + (initialRetained ? '; initial capture retained separately' : ''));
  }
  async function interventions(page, cell, meta, deadline) {
    const away = cell.moonAway === true || /translate\s*:\s*0(?:px)?\s+60px/.test(cell.style ?? '');
    const before = away ? await evaluate(page, PAGE.readPresentationDetails, undefined, deadline) : null;
    if (cell.style) await budget(deadline, 'test-copy style', () => page.addStyleTag({ content: cell.style }));
    if (cell.noStrapFilter) await budget(deadline, 'both header filter removals', () => page.addStyleTag({ content: NO_FILTER }));
    if (away) {
      await budget(deadline, 'complete Moon translation', () => page.addStyleTag({ content: MOON_AWAY }));
      const clockRecomposition = await evaluate(page, PAGE.setNativeClock,
        { utcMs: Date.parse(instantFor(cell)), rate: 0, live: !cell.motion && !cell.motionReplay }, deadline);
      await waitReady(page, cell, meta, deadline, { retainInitial: false });
      await evaluate(page, PAGE.paintBoundary, undefined, deadline);
      const after = await evaluate(page, PAGE.readPresentationDetails, undefined, deadline);
      for (const selector of MOON_GEOMETRY) {
        const a = before.moonGeometry[selector], b = after.moonGeometry[selector];
        check(a && b && Math.abs(b.y - a.y - 60) < .05 && Math.abs(b.x - a.x) < .05, 'Moon-away geometry not translated 60 CSS px: ' + selector);
      }
      meta.interventions.moonAway = { cssPx: 60, before: before.moonGeometry, after: after.moonGeometry,
        clockRecomposition, detailGeometryVerified: true };
    }
    if (cell.weatherText) await evaluate(page, PAGE.weatherText, cell.weatherText, deadline);
    if (cell.skyOnly) {
      await budget(deadline, 'complete hidden-Moon control', () => page.addStyleTag({ content: HIDE_MOON }));
      await evaluate(page, PAGE.paintBoundary, undefined, deadline);
      const details = await evaluate(page, PAGE.readPresentationDetails, undefined, deadline);
      check(details.hiddenLayers[0] === '0' && details.hiddenLayers.every(value => value === '0' || value === 'absent'), 'Moon-hidden control did not hide every native Moon/mask/detail owner');
      meta.interventions.hiddenMoon = { css: HIDE_MOON, actualOpacities: details.hiddenLayers };
    }
    if (cell.surfaceUnavailable) meta.interventions.surfaceUnavailable = { kind: 'runtime-absent-init-property',
      mutationSha256: sha(PAGE.installAbsentRuntime.toString()), scope: 'test-only absent-runtime DG1B fault; product bytes unchanged' };
  }
  async function validateInterventions(page, cell, meta, deadline) {
    const state = await evaluate(page, readState, false, deadline);
    const presentation = await evaluate(page, PAGE.readPresentationDetails, undefined, deadline);
    meta.lastObservedState = state; meta.lastObservedPresentation = presentation;
    const fixtureWeather = weatherAdmission(cell, presentation);
    meta.weatherFixture = fixtureWeather;
    check(fixtureWeather.admitted, fixtureWeather.reason);
    if (cell.noStrapFilter) check(state.strapFilters?.length === 2 && state.strapFilters.every(filter => filter === 'none'), 'both .e/.wt backdrop filters were not removed');
    if (cell.weatherText) check(state.strapText === cell.weatherText && state.strap?.width === 128, 'long weather fixture did not produce the 128 CSS px strap');
    if (cell.sunAbove || cell.sunOverride != null) {
      check(state.solar?.nativeLunarElevation >= -3, 'daylight-ineligibility cell did not observe Sun at or above -3 degrees');
      check(state.truth?.lunarLight?.eligible === false && state.truth.moonlightOpacity === 0 && Number(state.beam) === 0,
        'Sun at or above -3 degrees did not suppress consumed lunar light and beam');
    }
    if (cell.surfaceUnavailable) {
      const details = await evaluate(page, PAGE.readPresentationDetails, undefined, deadline);
      check(details.runtimeAvailable === false && details.presentable === false, 'absent-runtime fault did not establish an unavailable surface');
      const light = state.truth?.lunarLight;
      check(light && light.eligible === false && state.truth.moonlightOpacity === 0 && Number(state.beam) === 0, 'unavailable surface did not suppress consumed lunar light and beam');
      for (const key of ['illumination', 'beam', 'cloudLight', 'localStarWash', 'localGlow', 'halo', 'corona', 'paraselenae'])
        check(light[key] === 0, 'unavailable surface has nonzero/missing consumed lunar ' + key);
    }
    return state;
  }
  async function safeNetworkControl(page, deadline) {
    const url = 'http://r003f-negative.invalid/control', previous = iso.classify;
    check(typeof previous === 'function', 'F-NET scoped classifier fault is unavailable');
    // The existing installed catch-all route calls this export for every
    // request. Only this exact reserved URL is faulted; the refusing loopback
    // proxy remains installed and never opens an outbound socket.
    const scopedClassifier = (raw, policy) => raw === url
      ? { action: 'continue', why: 'R003F scoped negative-control route continue', host: 'r003f-negative.invalid' }
      : previous(raw, policy);
    const start = { continued: session.ledger.offLoopbackContinued.length,
      proxy: session.ledger.proxyRefused.length, responses: session.ledger.offLoopbackResponses.length };
    const control = { url, kind: 'exact-url-classify-continue', mutationSha256: sha(scopedClassifier.toString()),
      classifierRestored: false, status: 'NOT_RUN', boundary: 'installed catch-all route, existing refusing loopback proxy' };
    networkControls.push(control);
    iso.classify = scopedClassifier;
    try {
      control.fetchObservation = await evaluate(page, PAGE.requestNetworkControl, url, deadline);
      await budget(deadline, 'negative-control response-address settlement', () => session.settle());
      control.observedContinues = session.ledger.offLoopbackContinued.slice(start.continued).filter(entry => entry.url === url).length;
      control.observedProxyRefusals = session.ledger.proxyRefused.slice(start.proxy).filter(entry => entry.target === url).length;
      control.actualExternalResponses = session.ledger.offLoopbackResponses.length - start.responses;
      const observed = session.ledger.requests.findLast(item => item.url === url);
      check(observed?.action === 'continue' && control.observedContinues === 1,
        'F-NET negative fault did not exercise the installed route continuation');
      check(control.observedProxyRefusals >= 1 && control.actualExternalResponses === 0,
        'F-NET continued request lacks its matching refusing-proxy proof or has an external response');
      check(control.fetchObservation.rejected || control.fetchObservation.status === 403,
        'F-NET negative request was not refused');
      control.status = 'DETECTED';
    } catch (error) {
      control.error = errorRecord(error);
      if (error.code === 'R003F_MISMATCH') control.status = 'FAIL';
      throw error;
    } finally {
      iso.classify = previous;
      control.classifierRestored = iso.classify === previous;
      networkSnapshot(); emit();
    }
  }
  async function motionSequence(page, cell, meta, context, deadline) {
    const count = Number(cell.motionFrames ?? 50);
    check(Number.isInteger(count) && count > 1 && count <= 120, 'motion frame count must be in [2,120]');
    const frames = [], file = path.join(options.out, cell.id + '.frames.json');
    const utcMs = Date.parse(instantFor(cell));
    const regression = cell.motionKind === 'regression';
    const rate = regression ? 1 : 60;
    check(cell.motionRate == null || cell.motionRate === rate, 'motion rate differs from the filed campaign kind');
    meta.nativeClock = await evaluate(page, PAGE.setNativeClock, { utcMs, rate }, deadline);
    const started = now();
    let sequenceError = null;
    for (let index = 0; index < count; index++) {
      try {
      const due = started + index * 1000, delay = due - now();
      if (delay > 0) await budget(deadline, 'real 1 fps cadence', () => sleep(delay));
      const wallMs = now() - started, capture = cell.id + '-frame-' + String(index).padStart(3, '0');
      const record = await captureRecord(page, cell, meta, capture, deadline, { motion: true, role: 'native-motion-frame' });
      const frame = { index, capture, sha256: record.sha256, scheduledWallMs: index * 1000, wallMs,
        completedWallMs: now() - started, latenessMs: wallMs - index * 1000,
        geometryMinuteBefore: record.geometryMinuteBefore, geometryMinuteAfter: record.geometryMinuteAfter,
        beforeMinute: record.geometryMinuteBefore, produced: record.geometryMinuteAfter,
        sameConsumedMinute: record.sameConsumedMinute, gapFromPreviousMinute: index ? record.geometryMinuteAfter - frames.at(-1).geometryMinuteAfter : null,
        phaseFraction: record.phaseFraction, waxing: record.waxing, altitudeDeg: record.altitudeDeg,
        state: record.state, beforeState: record.beforeState, reference: null, g0: null };
      frames.push(frame); writeJson(file, frames);
      } catch (error) { sequenceError = errorRecord(error); break; }
    }
    const video = page.video?.();
    await closePage(page, cell.id);
    if (video) {
      try {
        const source = await budget(now() + 5000, 'native video finalization', () => video.path());
        const target = path.join(options.out, cell.id + '.webm'); fs.copyFileSync(source, target);
        meta.clip = { file: cell.id + '.webm', sha256: await budget(now() + 5000, 'streamed clip identity', () => hashFile(target)), bytes: fs.statSync(target).size,
          timing: 'native context recording; includes readiness before the 1 fps sample sequence', viewingVerdict: 'NOT_RUN' };
      } catch (error) { meta.clipError = errorRecord(error); }
    } else meta.clipError = { message: 'Browser did not expose a recordVideo clip' };
    if (regression) {
      meta.frames = frames.length; meta.framesFile = cell.id + '.frames.json'; meta.sequenceError = sequenceError;
      meta.motionTiming = { source: 'real wall time and native rAF; SalahClock.set rate 1', mockedClock: false,
        startedUtcMs: utcMs, samplePeriodMs: 1000, expectedFrames: count, purpose: 'AGENTS M0/D/E/I/J viewing, not DB3',
        geometryDeltas: frames.map(frame => frame.gapFromPreviousMinute),
        reducedMotion: cell.reducedMotion === true, fullMotionOverride: (cell.fragment ?? '').includes('motion=full') };
      if (sequenceError?.code === 'R003F_MISMATCH') mismatch('Regression motion has a measured capture mismatch');
      if (sequenceError || meta.clipError || frames.length !== 50) incomplete('Regression live sequence or clip is incomplete');
      return frames;
    }
    // Two replay pages stay in the SAME isolated context. The public native clock
    // is frozen to each accepted geometry minute. G0 changes only phase to .01.
    const replay = [], replayByMinute = new Map(), replayErrors = [];
    for (const [kind, spec] of [['reference', { reference: true }], ['g0', { f: .01, reference: false }]]) {
      try {
        const replayCell = { ...cell, ...spec, id: cell.id + '-' + kind + '-replay', arm: 'B0', control: null,
          captureFamily: meta.captureFamily, parentMotionCell: cell.id, motion: false, motionReplay: true,
          tier: 'refined', holdInitial: false, owners: false, samePageRepeat: false, headerNoop: false, captureRole: 'motion-' + kind };
        const pageErrors = [], crash = { value: false }, opened = await openPage(replayCell, context, deadline, pageErrors, crash);
        replay.push({ kind, cell: replayCell, opened, meta: baseMeta(replayCell, context, opened), pageErrors, crash });
      } catch (error) { replayErrors.push({ kind, ...errorRecord(error) }); }
    }
    for (const frame of frames) {
      const minute = frame.geometryMinuteAfter;
      if (!Number.isInteger(minute)) { frame.replayError = 'No accepted geometry minute; no replay was guessed'; writeJson(file, frames); continue; }
      if (replayByMinute.has(minute)) { Object.assign(frame, replayByMinute.get(minute)); writeJson(file, frames); continue; }
      const links = {};
      for (const item of replay) {
        const id = cell.id + '-minute-' + minute + '-' + item.kind;
        try {
          await evaluate(item.opened.page, PAGE.setNativeClock, { utcMs: minute * 60000, rate: 0 }, deadline);
          await waitReady(item.opened.page, item.cell, item.meta, deadline, { retainInitial: false });
          const receipt = await captureRecord(item.opened.page, item.cell, item.meta, id, deadline, { role: 'motion-' + item.kind });
          check(receipt.geometryMinute === minute, 'replay geometry minute differs from sampled frame');
          check(Math.abs(receipt.altitudeDeg - frame.altitudeDeg) <= .11, 'replay lunar altitude differs from sampled frame');
          check(item.kind !== 'reference' || receipt.state.up === 1, 'motion reference is not the physical same-altitude profile');
          links[item.kind] = { capture: id, sha256: receipt.sha256, geometryMinute: receipt.geometryMinute, contextSerial: receipt.contextSerial };
        } catch (error) { replayErrors.push({ kind: item.kind, minute, ...errorRecord(error) }); links[item.kind] = { status: 'NOT_RUN', reason: String(error.message) }; }
      }
      Object.assign(frame, links); replayByMinute.set(minute, links); writeJson(file, frames);
      const receiptPath = path.join(options.out, frame.capture + '.json');
      const receipt = JSON.parse(fs.readFileSync(receiptPath, 'utf8'));
      Object.assign(receipt, { motionReference: frame.reference, motionG0: frame.g0 }); writeJson(receiptPath, receipt);
      if (now() >= deadline) break;
    }
    for (const item of replay) await closePage(item.opened.page, item.cell.id);
    meta.frames = frames.length; meta.framesFile = cell.id + '.frames.json'; meta.replayErrors = replayErrors; meta.sequenceError = sequenceError;
    meta.motionTiming = { source: 'real wall time and native rAF; SalahClock.set rate 60', mockedClock: false,
      startedUtcMs: utcMs, samplePeriodMs: 1000, expectedFrames: count,
      mismatchedMinutes: frames.filter(frame => !frame.sameConsumedMinute).length,
      gaps: frames.filter(frame => frame.gapFromPreviousMinute != null && frame.gapFromPreviousMinute !== 1).map(frame => ({ index: frame.index, delta: frame.gapFromPreviousMinute })) };
    const missing = frames.filter(frame => !frame.reference?.sha256 || !frame.g0?.sha256);
    if (sequenceError?.code === 'R003F_MISMATCH' || replayErrors.some(error => error.code === 'R003F_MISMATCH'))
      mismatch('Native motion/replay has a measured identity, geometry or presentation mismatch; retained in frame/replay records');
    if (missing.length || meta.clipError || sequenceError || frames.length !== count || meta.motionTiming.mismatchedMinutes || meta.motionTiming.gaps.length || count !== 50)
      incomplete('Native motion is retained but not qualified: ' + [missing.length + ' missing per-minute reference/G0 pairs',
        meta.motionTiming.mismatchedMinutes + ' crossed-minute captures', meta.motionTiming.gaps.length + ' geometry-minute gaps',
        count !== 50 ? 'requested sequence has ' + count + ' frames instead of 50' : null,
        sequenceError ? 'sequence interrupted: ' + sequenceError.message : null, meta.clipError ? 'clip unavailable' : null].filter(Boolean).join('; '));
    return frames;
  }
  try {
    fixture = await createFixtureServer(options.root, { audit: options.audit !== false, onResponse: () => {
      if (fixture) writeJson(path.join(options.out, 'served-responses.json'), fixture.responses);
    } });
    manifest.productIndexSha256 = fixture.productIndexSha256;
    const playwright = dependencies.playwright ?? require(options.playwright ?? process.env.R003F_PLAYWRIGHT ?? 'playwright');
    // r0033_isolation owns its proxy. Returning a cleanup-only browser after a
    // launch rejection lets that existing owner close the proxy before we report
    // the failure. It cannot create pages or qualify a capture.
    const configured = { [options.engine]: { launch: async launchOptions => {
      let browser;
      try {
        const type=playwright[options.engine];
        let launch=rasterLaunchOptions(options.engine,options.raster,{...launchOptions,timeout:Math.min(30000,options.timeout)});
        if(options.engine==='firefox'){
          const port=await unusedLoopbackPort();launch=nativeRaster.firefoxLaunchOptions(launch,{port});
          browserServer=await type.launchServer({...launch,host:'127.0.0.1'});
          browser=await type.connect(browserServer.wsEndpoint(),{timeout:Math.min(30000,options.timeout)});
          try{firefoxRaster=await nativeRaster.connectFirefoxRaster({port,processId:browserServer.process().pid,
            executablePath:type.executablePath(),version:browser.version(),timeoutMs:Math.min(10000,options.timeout)});}
          catch(error){manifest.rasterReadbackError=errorRecord(error);}
        }else browser=await type.launch(launch);
      }
      catch (error) {
        if(browserServer)try{await budget(now()+5000,'failed launch server cleanup',()=>browserServer.close());}catch(cleanup){noteCleanup('failed-browser-server',cleanup);}
        launchError = error;
        return { version: () => null, newContext: async () => { throw error; }, close: async () => {} };
      }
      return new Proxy(browser, { get(target, key) {
        if (key === 'close') return async () => {
          if(firefoxRaster){try{const result=await budget(now()+5000,'native raster session cleanup',()=>firefoxRaster.close());if(result.cleanupError)noteCleanup('native-raster',Error(result.cleanupError));}catch(error){noteCleanup('native-raster',error);}}
          try { await budget(now() + 5000, 'browser cleanup', () => target.close()); } catch (error) { noteCleanup('browser', error); }
          if(browserServer)try{await budget(now()+5000,'browser server cleanup',()=>browserServer.close());}catch(error){noteCleanup('browser-server',error);}
        };
        const value = Reflect.get(target, key); return typeof value === 'function' ? value.bind(target) : value;
      } });
    } } };
    session = await iso.launch(configured, options.engine);
    if (launchError) throw launchError;
    manifest.version = session.browser.version();
    manifest.raster = await budget(now() + Math.min(10000, options.timeout), 'bounded raster observation', () => readRaster(session.browser, options.engine, options.raster));
    emit();
    if (options.diagnose) {
      const diagnostic = { schemaVersion: SCHEMA_VERSION, engine: options.engine, version: manifest.version, status: 'NOT_RUN', raster: manifest.raster };
      try {
        const deadline = now() + options.timeout;
        const context = await budget(deadline, 'diagnostic isolated context', () => contextFor({}));
        const page = await budget(deadline, 'diagnostic isolated page', () => context.newPage()); openPages.add(page);
        await budget(deadline, 'diagnostic navigation', () => page.goto(fixture.origin + '/__r003f_diagnostic.html', { waitUntil: 'domcontentloaded', timeout: options.timeout }));
        diagnostic.environment = await evaluate(page, PAGE.readEnvironment, undefined, deadline);
        check(diagnostic.environment.devicePixelRatio === options.dpr && diagnostic.environment.rafObserved, 'diagnostic DPR/rAF observation differs from request');
        if (options.networkControl) await safeNetworkControl(page, deadline);
        diagnostic.status = 'RECORDED'; await closePage(page, 'diagnostic');
      } catch (error) { diagnostic.error = errorRecord(error); diagnostic.status = error.code === 'R003F_MISMATCH' ? 'FAIL' : 'NOT_RUN'; }
      writeJson(path.join(options.out, 'diagnosis.json'), diagnostic);
      manifest.diagnosis = diagnostic;
    } else for (const source of options.cells) {
      const cell = { tier: 'refined', arm: 'B0', ...source, requestedTier: source.tier ?? 'refined' };
      // The product explicitly reserves reference profile to the refinement
      // worker. An initial candidate still uses that refined physical mask.
      if (cell.reference) cell.tier = 'refined';
      const started = now(), deadline = started + Number(cell.timeoutMs ?? options.timeout);
      let page, context, meta = { schemaVersion: SCHEMA_VERSION, ...cell, requestedCaptureStatus: 'CAPTURED', actualCaptureStatus: 'NOT_RUN', status: 'NOT_RUN',
        reason: 'acquisition has not completed', initialRetained: false, pageErrors: [], crashed: false };
      const result = { id: cell.id, status: 'NOT_RUN', requestedCaptureStatus: 'CAPTURED', actualCaptureStatus: 'NOT_RUN', metadata: cell.id + '.json' };
      const pageErrors = [], crash = { value: false }; cells.push(result);
      writeJson(path.join(options.out, cell.id + '.json'), meta); emit();
      try {
        if (cell.motion && !cell.owner) incomplete('Native motion requires owner:true so lunar altitude is not replaced by a static override');
        context = await budget(deadline, 'isolated context creation', () => contextFor(cell));
        const opened = await openPage(cell, context, deadline, pageErrors, crash); page = opened.page;
        meta = { ...baseMeta(cell, context, opened), initialRetained: false, pageErrors };
        await waitReady(page, cell, meta, deadline);
        await interventions(page, cell, meta, deadline);
        await validateInterventions(page, cell, meta, deadline);
        if (options.networkControl || cell.networkControl) await safeNetworkControl(page, deadline);
        if (cell.motion) {
          await motionSequence(page, cell, meta, context, deadline);
          meta.status = meta.actualCaptureStatus = 'CAPTURED';
        } else {
          meta = await captureRecord(page, cell, meta, cell.id, deadline);
          if (cell.samePageRepeat) {
            await evaluate(page, PAGE.paintBoundary, undefined, deadline);
            const repeat = await captureRecord(page, cell, meta, cell.id + '.same-page-repeat', deadline, { role: 'same-page-repeat' });
            meta.samePageRepeatSha256 = repeat.sha256;
          }
          if (cell.headerNoop) {
            meta.noOpStyleObserved = await evaluate(page, PAGE.headerNoop, true, deadline);
            check(meta.noOpStyleObserved === 'transform', 'header no-op style did not become effective');
            await evaluate(page, PAGE.paintBoundary, undefined, deadline);
            const control = await captureRecord(page, cell, meta, cell.id + '.header-noop', deadline, { role: 'header-noop' });
            check(jsonEqual(control.state.buckle, meta.state.buckle) && jsonEqual(control.state.disc, meta.state.disc)
              && jsonEqual(control.state.header, meta.state.header) && jsonEqual(control.state.strap, meta.state.strap), 'header no-op moved buckle, Moon or header');
            meta.noOpSha256 = control.sha256;
            await evaluate(page, PAGE.headerNoop, false, deadline);
          }
        }
        if (pageErrors.length) mismatch('Page errors occurred during acquisition: ' + pageErrors.join('; '));
        result.status = result.actualCaptureStatus = 'CAPTURED';
      } catch (error) {
        if (error.receipt?.id === cell.id) meta = error.receipt;
        meta.error = errorRecord(error);
        meta.status = meta.actualCaptureStatus = result.status = result.actualCaptureStatus = error.code === 'R003F_MISMATCH' ? 'FAIL' : 'NOT_RUN';
        result.reason = error.message;
      } finally {
        meta.pageErrors = pageErrors; meta.crashed = crash.value; meta.elapsedMs = now() - started;
        meta.state ??= meta.lastObservedState;
        result.initialRetained = meta.initialRetained === true;
        result.sha256 = meta.sha256 ?? null;
        writeJson(path.join(options.out, cell.id + '.json'), meta); networkSnapshot(); emit();
        await closePage(page, cell.id); fixture.release();
        if (context && !cell.contextGroup) {
          try { await budget(now() + 5000, 'context cleanup', () => context.context.close()); context.closed = true; }
          catch (error) { noteCleanup(cell.id + ':context', error); }
        }
      }
    }
  } catch (error) {
    manifest.error = errorRecord(error);
    if (options.diagnose) writeJson(path.join(options.out, 'diagnosis.json'), { schemaVersion: SCHEMA_VERSION, engine: options.engine, status: 'NOT_RUN', error: manifest.error });
  } finally {
    // Save before each potentially failing cleanup. A screenshot or launch crash
    // never bypasses the zero-allowed-request verdict or erases earlier evidence.
    networkSnapshot(); emit();
    for (const page of [...openPages]) await closePage(page, 'remaining');
    for (const context of contexts.filter(value => !value.closed)) {
      try { await budget(now() + 5000, 'remaining context cleanup', () => context.context.close()); }
      catch (error) { noteCleanup('remaining:context', error); }
    }
    if (session) {
      try { await budget(now() + 10000, 'network settle and browser/proxy cleanup', () => session.close()); networkSettled = true; }
      catch (error) { noteCleanup('session', error); }
    } else networkSettled = true;
    networkSnapshot();
    if (fixture) {
      writeJson(path.join(options.out, 'served-responses.json'), fixture.responses);
      try { await fixture.close(); } catch (error) { noteCleanup('fixture', error); }
    }
    const failed = cells.some(cell => cell.status === 'FAIL') || manifest.diagnosis?.status === 'FAIL';
    const unfinished = !!manifest.error || cleanupErrors.length > 0 || (options.diagnose ? manifest.diagnosis?.status !== 'RECORDED' : cells.length !== options.cells.length || cells.some(cell => cell.status !== 'CAPTURED'));
    manifest.exitCode = !manifest.network.ok ? 3 : failed ? 4 : unfinished ? 2 : 0;
    manifest.status = manifest.exitCode === 0 ? 'COMPLETE' : manifest.exitCode === 2 ? 'NOT_RUN' : 'FAIL';
    manifest.finishedAt = new Date().toISOString(); emit();
  }
  return manifest;
}

async function main(argv = process.argv.slice(2)) {
  const { values } = parseArgs({ args: argv, options: {
    root: { type: 'string' }, out: { type: 'string' }, cells: { type: 'string' }, engine: { type: 'string', default: 'chromium' },
    dpr: { type: 'string', default: '1' }, timeout: { type: 'string', default: '150000' }, raster: { type: 'string', default: 'default' },
    playwright: { type: 'string' }, attempt: { type: 'string' }, diagnose: { type: 'boolean' }, 'network-control': { type: 'boolean' },
  } });
  if (!values.root || !values.out) throw Error('--root and --out are required');
  const result = await runAcquisition({ ...values, networkControl: values['network-control'] });
  process.stdout.write(JSON.stringify({ status: result.status, exitCode: result.exitCode, engine: result.engine, network: result.network,
    cells: result.cells.map(cell => ({ id: cell.id, status: cell.status, reason: cell.reason })) }) + '\n');
  process.exitCode = result.exitCode;
}
if (require.main === module) main().catch(error => { process.stderr.write(String(error.stack ?? error) + '\n'); process.exitCode = 2; });
module.exports = Object.freeze({ SCHEMA_VERSION, runAcquisition, createFixtureServer, fragmentFor, rasterLaunchOptions,
  readRaster, geometryMinute, bindCalendarAudit, weatherAdmission, validateOptions, PAGE, main, indexFor, workerPin, ARMS });
