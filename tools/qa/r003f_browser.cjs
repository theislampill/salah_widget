'use strict';

// Manual P1 recipes share the R0033 refusing proxy, context routes and escape ledger.
require('./v1_net_guard.cjs').install();
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const isolation = require('./r0033_isolation.cjs');
const {decodePng} = require('./r0041/png.cjs');
const V = require('./r003f_variants.cjs');
const {probeSource, initialProbeSource} = require('./r003f_gain.cjs');
const S = require('./r003f_scenes.cjs');

const repo = path.resolve(__dirname, '../..');
const zone = 'America/New_York';
const mainComparator = '004339e4741a4478c49dc963489f4ad50f3cf20d';
const archiveEntries = ['index.html', 'config.js', 'real-sky', 'moon', 'tests/r0002-ordinary.json'];
const prayerKeys = ['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];
const pageTimetables = new WeakMap();
const fixtureHijri = new Intl.DateTimeFormat('en', {calendar: 'islamic-civil', numberingSystem: 'latn', timeZone: 'UTC',
  day: '2-digit', month: 'numeric', year: 'numeric'});
const fixtureHijriMonth = new Intl.DateTimeFormat('en', {calendar: 'islamic-civil', timeZone: 'UTC', month: 'long'});
const fixtureTemperature = 18;
const mime = {'.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.css': 'text/css', '.wasm': 'application/wasm', '.svg': 'image/svg+xml'};

function save(dir, name, value) {
  fs.writeFileSync(path.join(dir, name), JSON.stringify(value, null, 2) + '\n');
}

function checkpoint(dir, value) {
  const target = path.join(dir, 'results.json'), pending = target + '.tmp';
  fs.writeFileSync(pending, JSON.stringify(value, null, 2) + '\n', {flush: true});
  fs.renameSync(pending, target);
}

function sourceDigest(entry) {
  const sources = new Map();
  const visit = loaded => {
    const name = path.relative(__dirname, loaded.filename).split(path.sep).join('/');
    if (!name || name.startsWith('../') || sources.has(name)) return;
    sources.set(name, V.sha(fs.readFileSync(loaded.filename)));
    for (const child of loaded.children) visit(child);
  };
  visit(entry);
  return V.sha(JSON.stringify([...sources].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)));
}

function archive(commit, out) {
  assert.match(commit, /^[a-f0-9]{40}$/, '--commit requires a full local commit ID');
  const tar = path.join(out, 'tree.tar'), root = path.join(out, 'tree');
  execFileSync('git', ['archive', '--format=tar', '--output=' + tar, commit, ...archiveEntries], {cwd: repo});
  fs.mkdirSync(root);
  execFileSync('python', ['-c',
    'import sys, tarfile; t=tarfile.open(sys.argv[1]); t.extractall(sys.argv[2], filter="data")', tar, root]);
  return root;
}

// E(g) in this Phase 0 recipe uses the pinned main runtime, including its served assets.
function mainRuntime(commit) {
  const identity = ref => execFileSync('git', ['rev-parse', ...archiveEntries.map(entry => ref + ':' + entry)],
    {cwd: repo, encoding: 'utf8'});
  return identity(commit) === identity(mainComparator);
}

let stepBlendIdentity;
function mainStepBlendIdentity() {
  if (!stepBlendIdentity) {
    const index = execFileSync('git', ['show', mainComparator + ':index.html'],
      {cwd: repo, encoding: 'utf8', maxBuffer: 16 * 1024 * 1024});
    stepBlendIdentity = Object.freeze({baseline: V.sha(index), seed: V.sha(V.overlay(index, 'B0', {control: 'step-blend'}).html)});
  }
  return stepBlendIdentity;
}

async function serve(root) {
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const variants = new Map();
  const server = http.createServer((req, res) => {
    try {
      assert.ok(['GET', 'HEAD'].includes(req.method));
      const u = new URL(req.url, 'http://127.0.0.1');
      const relative = decodeURIComponent(u.pathname).slice(1);
      assert.ok(relative && !relative.includes('\\') && !relative.split('/').includes('..'));
      const target = path.resolve(root, relative);
      assert.ok(target.startsWith(root + path.sep));
      if (relative === 'index.html') {
        const id = u.searchParams.get('arm') || 'B0';
        const initial = u.searchParams.get('tier') === 'initial';
        const control = u.searchParams.get('control') || null;
        const probe = u.searchParams.get('probe') === 'gain';
        const key = JSON.stringify([id, initial, control, probe]);
        if (!variants.has(key)) {
          let html = index;
          if (id !== 'B0' || initial || control || probe) {
            html = V.overlay(index, id, {initial, control, probeSource: probe && !initial ? probeSource() : null,
              initialProbeSource: probe && initial ? initialProbeSource : null}).html;
          }
          variants.set(key, {html, sha256: V.sha(html)});
        }
        const arm = variants.get(key);
        res.writeHead(200, {'content-type': mime['.html'], 'cache-control': 'no-store', 'x-r003f-sha256': arm.sha256});
        res.end(arm.html);
        return;
      }
      assert.match(relative, /^(config\.js|real-sky\/[^:]+|moon\/[^:]+)$/);
      assert.ok(!path.basename(target).startsWith('.') && fs.statSync(target).isFile());
      assert.ok(fs.realpathSync(target).startsWith(root + path.sep));
      res.writeHead(200, {'content-type': mime[path.extname(target)] || 'application/octet-stream', 'cache-control': 'no-store'});
      const stream = fs.createReadStream(target);
      stream.on('error', () => res.destroy());
      stream.pipe(res);
    } catch {
      res.writeHead(404);
      res.end();
    }
  });
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  return {origin: 'http://127.0.0.1:' + server.address().port,
    stockSha: V.sha(index), close: () => new Promise(resolve => server.close(resolve))};
}

function prayerFixture(ordinary) {
  return url => {
    if (url.origin !== 'https://api.aladhan.com') return null;
    const date = url.pathname.match(/^\/v1\/timings\/(\d{2})-(\d{2})-(\d{4})$/);
    if (!date) return null;
    const [, day, month, year] = date;
    const isoDay = `${year}-${month}-${day}`;
    const civilDay = new Date(isoDay + 'T00:00:00Z');
    if (!Number.isFinite(+civilDay) || civilDay.toISOString().slice(0, 10) !== isoDay) return null;
    const data = structuredClone(ordinary);
    data.meta.timezone = zone;
    const greg = data.date.gregorian;
    Object.assign(greg, {date: `${day}-${month}-${year}`, day, year});
    greg.month = {number: Number(month), en: new Intl.DateTimeFormat('en', {month: 'long', timeZone: 'UTC'})
      .format(civilDay)};
    const lunar = Object.fromEntries(fixtureHijri.formatToParts(civilDay).map(({type, value}) => [type, value]));
    data.date.hijri = {date: `${lunar.day}-${lunar.month.padStart(2, '0')}-${lunar.year}`, day: lunar.day,
      month: {number: Number(lunar.month), en: fixtureHijriMonth.format(civilDay)}, year: lunar.year,
      method: 'synthetic tabular civil calendar'};
    return {code: 200, status: 'OK', data};
  };
}

// Re-dated Open-Meteo current/forecast fixture, same field shape as tests/r0032-fixture.cjs.
function installWeather({wx, zone, temperature}) {
  const nativeFetch = window.fetch.bind(window);
  const fmt = new Intl.DateTimeFormat('en-CA', {timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23'});
  const local = ms => {
    const p = Object.fromEntries(fmt.formatToParts(ms).map(v => [v.type, v.value]));
    return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`;
  };
  window.fetch = (input, init) => {
    const url = new URL(input?.url ?? String(input), location.href);
    if (url.origin !== 'https://api.open-meteo.com') return nativeFetch(input, init);
    const now = Date.now(), step = Math.floor(now / 900000) * 900000;
    const hr = Math.floor(now / 3600000) * 3600000;
    const current = {time: local(step), interval: 900, weather_code: wx.code, temperature_2m: temperature,
      apparent_temperature: temperature, relative_humidity_2m: wx.rh, dew_point_2m: 2, wind_speed_10m: 3,
      wind_direction_10m: 270, wind_gusts_10m: 5, precipitation: 0, rain: 0, showers: 0, snowfall: 0,
      is_day: wx.isDay, cloud_cover: wx.cloud, cloud_cover_low: wx.cloud, cloud_cover_mid: Math.round(wx.cloud * 0.5),
      cloud_cover_high: Math.round(wx.cloud * 0.3), visibility: wx.visibility};
    const hours = [-2, -1, 0, 1, 2, 3, 4, 5];
    const hourly = Object.fromEntries(['temperature_2m', 'weather_code', 'cloud_cover', 'precipitation',
      'relative_humidity_2m', 'wind_speed_10m', 'visibility', 'is_day'].map(k => [k, hours.map(() => current[k])]));
    hourly.time = hours.map(h => local(hr + h * 3600000));
    return Promise.resolve(new Response(JSON.stringify({timezone: zone, elevation: 30, current, hourly}),
      {headers: {'Content-Type': 'application/json'}}));
  };
}

async function context(session, args, site, root, wx, reducedMotion = 'reduce') {
  const ordinary = JSON.parse(fs.readFileSync(path.join(root, 'tests/r0002-ordinary.json'), 'utf8'));
  const C = await session.context({viewport: {width: 420, height: 620}, deviceScaleFactor: args.dpr,
    timezoneId: zone, locale: 'en-US', reducedMotion}, {origin: site.origin, fixture: prayerFixture(ordinary)});
  await C.context.addInitScript(installWeather, {wx, zone, temperature: fixtureTemperature});
  return {...C, newPage: async () => {
    const page = await C.newPage();
    pageTimetables.set(page, ordinary.timings);
    return page;
  }};
}

async function readState(page, cloudGeometry = null) {
  const state = await page.evaluate(cloudGeometry => {
    const card = document.querySelector('.c'), q = window.qaState?.(), mt = q?.moonTruth;
    const runtime = window.SalahMoonRuntime, obs = runtime?.observe?.()?.state;
    const sky = window.realSkyState?.(), displayed = sky?.displayed;
    const displayedJob = displayed && displayed.utcMs === sky.last?.utcMs && displayed.identity === sky.last?.native?.identity;
    const composition = displayedJob ? sky.last.composition : null;
    const detail = window.SalahMoonDetail?.state;
    const producer = q?.clouds?.publication ?? null;
    let cloudFrame = null;
    if (cloudGeometry) {
      const {cx, cy, R} = cloudGeometry, canvas = document.querySelector('.cloudcanvas');
      const {width: cardWidth, height: cardHeight} = card.getBoundingClientRect();
      const bytes = [];
      try {
        const ctx = canvas?.getContext('2d');
        if (ctx && canvas.width && canvas.height) {
          const {width, height} = canvas;
          const rgba = ctx.getImageData(0, 0, width, height).data;
          for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
            if (Math.hypot((x + 0.5) * cardWidth / width - cx, (y + 0.5) * cardHeight / height - cy) >= R) continue;
            const i = 4 * (y * width + x);
            bytes.push(rgba[i], rgba[i + 1], rgba[i + 2], rgba[i + 3]);
          }
        }
      } catch {
        // An unreadable canvas withholds only the cloud comparison.
        bytes.length = 0;
      }
      cloudFrame = {producer, consumed: composition?.cloudAuthority ?? null,
        draw: sky?.presentationDraws ?? null, covered: composition?.updatedRows >= Math.min(cardHeight, cy + R),
        detailDraw: detail?.renders ?? null, bytes};
    }
    const visibility = selector => {
      const element = document.querySelector(selector);
      return element ? getComputedStyle(element).visibility : null;
    };
    const prayer = [...(card?.querySelectorAll('.times .p') ?? [])];
    const expected = new Set(['Fajr', 'Sunrise', 'Dhuhr', 'Asr', 'Maghrib', 'Isha']);
    let populated = prayer.length === expected.size;
    const prayerDisplay = prayer.map(row => {
      const times = row.querySelectorAll('.tm');
      const displayed = times[0]?.textContent.trim() ?? null, key = row.dataset.prayerKey;
      if (!expected.delete(key) || times.length !== 1 ||
          !/^(?:(?:[01]\d|2[0-3]):[0-5]\d|(?:[1-9]|1[0-2]):[0-5]\d (?:AM|PM))$/.test(displayed)) populated = false;
      return [key, displayed];
    });
    const modelNow = typeof model === 'function' ? model() : null;
    const physicalSun = window.SalahNativeSkyHost?.cloudLighting?.()?.sun?.altDeg;
    const href = document.querySelector('.mphoto')?.getAttribute('href') || '';
    let hash = 0;
    for (let i = 0; i < href.length; i++) hash = (Math.imul(31, hash) + href.charCodeAt(i)) | 0;
    return {surface: mt?.surface ?? null, mode: mt?.displayMode ?? null, moonReady: card?.classList.contains('moon-ready'),
      composed: card?.classList.contains('real-sky-composed'), pending: card?.classList.contains('sky-pending'),
      prayerRows: prayer.length, prayerDisplay, prayerReady: q?.cache?.prayerLoaded === true && q.cache.prayerStale === false &&
        populated,
      prayerDate: q?.cache?.prayerDate, className: card?.className,
      fonts: document.fonts.status, hrefHash: hash, hrefLength: href.length,
      runtime: obs ? {status: obs.status, current: obs.current, profile: obs.accepted?.profile,
        scene: obs.accepted?.scene ?? null, up: 1 - obs.calendarProxyWeight} : null,
      moon: mt ?? null, presentable: typeof moonSurfacePresentable === 'function' ? moonSurfacePresentable() : null,
      nativeHourAngle: typeof moonSky === 'object' ? moonSky.H : null, beam: card?.style.getPropertyValue('--moonbeam') ?? null,
      clockMs: typeof simNow === 'function' ? simNow() : null, wallMs: Date.now(),
      sunAltitude: Number.isFinite(physicalSun) ? physicalSun : modelNow ? sunMetrics(modelNow).altDeg : null,
      weather: q?.wxTruth ?? null, cloud: q?.weatherCandidate?.record?.cloud, humidity: q?.weatherCandidate?.record?.rh,
      visibility: q?.weatherCandidate?.record?.vis, weatherDay: q?.weatherCandidate?.record?.isDay,
      weatherCandidate: q?.weatherCandidate?.record ?? null,
      skyPublication: displayed ? {...displayed, render: sky.renders, weather: displayedJob ? sky.last.weather : null,
        observer: displayedJob ? sky.last.observer : null} : null,
      cloudFrame,
      opacityPath: composition ? {moonSurface: composition.moonSurface, moonAlpha: composition.moonAlpha,
        moonPixels: composition.moonPixels, detailOwner: detail?.skyOwner, detailPainted: detail?.visible,
        detailVisibility: visibility('.moon-detail-canvas'), groupVisibility: visibility('.moon'),
        photoVisibility: visibility('.mphoto'), skyVisibility: visibility('.real-sky-canvas')} : null};
  }, cloudGeometry);
  return {...state, prayerFixture: pageTimetables.get(page) ?? null};
}

const profileMode = state => state.runtime?.scene?.profile?.mode;
const geometryKey = state => state.moon?.currentGeometry?.produced;
const stampKey = s => JSON.stringify(s && [s.epochMinute, s.minute, s.context]);

function currentPaint(state) {
  const now = state.moon?.currentGeometry, paint = state.moon?.lastConsumed, read = paint?.observation;
  return now?.fresh === true && now.produced && paint?.status === 'completed' && paint.fresh === true && read?.fresh === true &&
    stampKey(now.produced) === stampKey(now.expected) && stampKey(now.produced) === stampKey(read.produced) &&
    stampKey(now.produced) === stampKey(read.expected) &&
    [now.altitudeDeg, now.phaseFraction].every(Number.isFinite) &&
    now.altitudeDeg === read.altitudeDeg && now.phaseFraction === read.phaseFraction &&
    read.light && JSON.stringify(read.light) === JSON.stringify(state.moon.lunarLight) &&
    typeof read.light.eligible === 'boolean' && read.light.eligible === now.light?.eligible &&
    read.light.reason === now.light.reason ? read : null;
}

function prayerMatches(state, format) {
  if (state.prayerDisplay?.length !== prayerKeys.length) return false;
  return prayerKeys.every((key, i) => {
    const time = state.prayerFixture?.[key];
    if (typeof time !== 'string' || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return false;
    const hour = Number(time.slice(0, 2));
    const expected = format === '12' ? `${hour % 12 || 12}:${time.slice(3)} ${hour < 12 ? 'AM' : 'PM'}` : time;
    const [actualKey, actualTime] = state.prayerDisplay[i];
    return actualKey === key && actualTime === expected;
  });
}

function sceneReady(state, cell, moving = false) {
  const paint = currentPaint(state);
  if (!paint || !state.prayerReady || !state.prayerDate || !Number.isFinite(state.clockMs) ||
      !Number.isFinite(state.sunAltitude) || !Number.isFinite(state.nativeHourAngle) ||
      typeof state.moon.waxing !== 'boolean' || state.fonts !== 'loaded') return false;
  const date = new Intl.DateTimeFormat('en-GB', {timeZone: zone, day: '2-digit', month: '2-digit', year: 'numeric'})
    .format(state.clockMs).replaceAll('/', '-');
  if (date !== state.prayerDate || paint.produced.epochMinute !== Math.floor(state.clockMs / 60000)) return false;
  if (!moving && state.clockMs !== cell.instant) return false;
  if ((cell.alt != null && Math.abs(cell.alt - paint.altitudeDeg) > 1e-9) ||
      (cell.f != null && Math.abs(cell.f - paint.phaseFraction) > 1e-9) ||
      (cell.H != null && Math.abs(cell.H - state.nativeHourAngle) > 1e-9) ||
      (cell.wax != null && Boolean(cell.wax) !== state.moon.waxing)) return false;
  const wx = state.weather, source = wx?.consumed, fixture = cell.wx;
  const sky = state.skyPublication;
  const params = new URLSearchParams(cell.hash?.slice(1));
  if (!prayerMatches(state, params.get('time'))) return false;
  const lat = Number(params.get('lat')), lon = Number(params.get('lon'));
  if (!params.has('lat') || !params.has('lon') || params.get('tz') !== zone ||
      sky?.observer?.latDeg !== lat || sky.observer.lonDeg !== lon ||
      paint.produced.context !== [lat, lon, zone].join('|')) return false;
  if (!source || !fixture || !sky?.identity || sky.retained !== false || !Number.isFinite(sky.utcMs) ||
      Math.abs(sky.utcMs - state.clockMs) > 30000 || wx.rawCode !== fixture.code ||
      state.cloud !== fixture.cloud || state.humidity !== fixture.rh || state.visibility !== fixture.visibility ||
      state.weatherDay !== fixture.isDay || !sky.weather?.accepted) return false;
  // The fixed fixture serves 18 in the URL-selected unit (the widget defaults to Fahrenheit).
  // The physical job maps visibility to an assumed AOD, as in native-contract.mjs.
  const units = params.get('units')?.toLowerCase();
  const temperatureC = units === 'c' ? fixtureTemperature : (fixtureTemperature - 32) * 5 / 9;
  const aerosolTau550 = 0.06 + 0.3 * Math.max(0, Math.min(1, 1 - fixture.visibility / 20000));
  if (sky.weather.temperatureC !== temperatureC || sky.weather.aerosolTau550 !== aerosolTau550) return false;
  if (moving) return wx.lane === 'preview' && source.lane === 'preview' && sky.weather.source === 'forecast' &&
    state.weatherCandidate?.src === 'forecast';
  const step = Math.floor(cell.instant / 900000) * 900000;
  return wx.lane === 'live' && source.lane === 'live' && sky.weather.source === 'current' && state.weatherCandidate?.src === 'current' &&
    wx.requests?.weather?.admission === 'admitted' && source.sourceValidAt === step && wx.model?.sourceValidAt === step &&
    source.retrievedAt === cell.instant && wx.model?.retrievedAt === cell.instant &&
    state.weatherCandidate?.currentValidAt === step && state.weatherCandidate?.retrievedAt === cell.instant;
}

function ready(state, tier, profile) {
  const refined = tier === 'refined';
  return state.composed && state.moonReady && !state.pending && state.prayerReady && state.fonts === 'loaded' &&
    state.runtime?.current === true && state.surface?.identity && state.surface.status === (refined ? 'v5-terrain' : 'v5-initial') &&
    state.surface.visibleSource === (refined ? 'refined-terrain' : 'initial-v5') &&
    (refined ? state.surface.quality === 'empirical-adaptive' : state.runtime.status === 'waiting-refinement-source') &&
    Boolean(state.runtime.profile) && profileMode(state) === profile;
}

const skyKey = s => [s.skyPublication?.identity, s.skyPublication?.utcMs, s.skyPublication?.retained,
  s.skyPublication?.exposure, s.skyPublication?.presentation, s.skyPublication?.weather, s.skyPublication?.observer];
function sceneKey(s, companion, moving = false) {
  const paint = currentPaint(s);
  if (!paint || !s.skyPublication?.identity || !Number.isFinite(s.nativeHourAngle)) return null;
  return JSON.stringify([stampKey(geometryKey(s)), paint.altitudeDeg, s.nativeHourAngle,
    moving ? s.sunAltitude < -3 : s.sunAltitude, s.prayerDate, s.prayerDisplay,
    s.weather?.consumed?.sourceValidAt, s.weather?.consumed?.retrievedAt, s.weather?.rawCode, s.cloud, s.humidity, s.visibility,
    skyKey(s), s.moon.waxing, ...(companion ? [] : [paint.phaseFraction])]);
}
function sameScene(a, b, {companion = false} = {}) {
  const key = sceneKey(a, companion);
  return key !== null && key === sceneKey(b, companion);
}

function settleKey(s, moving = false) {
  const light = s.moon?.lunarLight;
  // Between frames inside a geometry minute the advancing Sun can change the beam continuously.
  const lunarLight = moving ? [light?.eligible, light?.reason] : [s.beam, light];
  return JSON.stringify([s.surface, s.runtime?.profile, s.runtime?.up, s.hrefHash, s.hrefLength, s.className, s.fonts,
    sceneKey(s, false, moving), s.skyPublication?.render, s.weather?.consumed?.lane, s.opacityPath, lunarLight]);
}
function captureAdmission(before, after, settled, tier, profile, cell, {moving = false, stateOnly = false} = {}) {
  const key = settleKey(before, moving);
  const stable = key === settleKey(after, moving);
  if (!stable) return {stable, admitted: false, reason: 'publication or scene changed across PNG'};
  if (settled && (!settled.settled || settleKey(settled.state, moving) !== key)) {
    return {stable, admitted: false, reason: settled.reason || 'captured state differs from settled state'};
  }
  const admissible = state => (stateOnly || ready(state, tier, profile)) && (cell ? sceneReady(state, cell, moving) : !!currentPaint(state));
  if (!admissible(before) || !admissible(after)) return {stable, admitted: false, reason: 'tier, profile or scene not current'};
  return {stable, admitted: true, reason: null};
}

async function settle(page, tier, profile = 'calendar', cell) {
  const start = performance.now(), trail = [];
  let stableSince = null, key = null, state = null;
  while (performance.now() - start < 150000) {
    state = await readState(page);
    const nextKey = settleKey(state), now = performance.now();
    if (nextKey !== key) {
      trail.push({ms: Math.round(now - start), status: state.surface?.status, source: state.surface?.visibleSource,
        identity: state.surface?.identity, hrefHash: state.hrefHash});
      stableSince = null;
    }
    key = nextKey;
    if (!ready(state, tier, profile) || !sceneReady(state, cell)) stableSince = null;
    else {
      stableSince ??= now;
      // Three stable seconds, then the issue's additional 2.5 seconds. Keep sampling through both.
      if (now - stableSince >= 5500) return {settled: true, state, trail};
    }
    await page.waitForTimeout(250);
  }
  return {settled: false, state, trail, reason: state?.surface?.status === 'v5-initial' ? 'initial-only' : 'surface did not settle'};
}

async function open(C, site, cell, {arm = 'B0', tier = 'refined', style = '', moving = false, control = cell.control, probe = false} = {}) {
  const page = await C.newPage();
  if (moving) await page.clock.install({time: new Date(cell.instant)});
  else await page.clock.setFixedTime(new Date(cell.instant));
  const declarations = new Map();
  if (probe) {
    page.on('console', message => {
      const prefix = tier === 'initial' ? 'r003f-initial:' : 'r003f-declared:';
      if (!message.text().startsWith(prefix)) return;
      const row = JSON.parse(message.text().slice(prefix.length));
      declarations.set(row.identity, tier === 'initial' ? row.interventions : row.gains);
    });
  }
  const query = new URLSearchParams();
  if (probe) query.set('probe', 'gain');
  if (arm !== 'B0') query.set('arm', arm);
  if (tier === 'initial') query.set('tier', tier);
  if (control) query.set('control', control);
  const response = await page.goto(site.origin + '/index.html' + (query.size ? '?' + query : '') + cell.hash,
    {waitUntil: 'load'});
  assert.ok(response?.ok(), 'served runtime response');
  const sha256 = await response.headerValue('x-r003f-sha256');
  assert.match(sha256, /^[a-f0-9]{64}$/);
  await page.mouse.move(1, 600);
  if (style) await page.addStyleTag({content: style});
  return {page, sha256, declarations};
}

async function geometry(page, painted = false) {
  return page.evaluate(painted => {
    const card = document.querySelector('.c').getBoundingClientRect();
    const rel = element => {
      const r = element?.getBoundingClientRect();
      return r ? {x: r.left - card.left, y: r.top - card.top, w: r.width, h: r.height} : null;
    };
    const occ = rel(document.querySelector('.moccluder'));
    const ui = [...document.querySelectorAll('.h *')].map(rel).filter(r => r.w > 0 && r.h > 0);
    let footprint = null;
    const detail = document.querySelector('.moon-detail-canvas');
    if (painted && detail && getComputedStyle(detail).visibility === 'visible') {
      const r = rel(detail), {width, height} = detail;
      const alpha = detail.getContext('2d')?.getImageData(0, 0, width, height).data;
      let left = width, right = -1, top = height, bottom = -1;
      for (let p = 0; alpha && p < width * height; p++) {
        if (!alpha[4 * p + 3]) continue;
        const x = p % width, y = Math.floor(p / width);
        left = Math.min(left, x); right = Math.max(right, x);
        top = Math.min(top, y); bottom = Math.max(bottom, y);
      }
      if (right >= left) footprint = {cx: r.x + (left + right + 1) * r.w / (2 * width),
        cy: r.y + (top + bottom + 1) * r.h / (2 * height),
        R: (right - left + 1) * r.w / (2 * width), ry: (bottom - top + 1) * r.h / (2 * height)};
    }
    return {cx: occ.x + occ.w / 2, cy: occ.y + occ.h / 2, R: occ.w / 2, dpr: window.devicePixelRatio, footprint,
      card: {w: card.width, h: card.height}, ui, wt: rel(document.querySelector('.wt')),
      buckle: rel(document.querySelector('.buckle')), photo: rel(document.querySelector('.mphoto'))};
  }, painted);
}

function hitTest(page, points) {
  return page.evaluate(points => {
    const card = document.querySelector('.c'), r = card.getBoundingClientRect();
    const selector = el => {
      const name = el.getAttribute('class')?.trim().split(/\s+/).filter(Boolean).join('.');
      return el.localName + (name ? '.' + name : '');
    };
    return points.map(([x, y]) => document.elementsFromPoint(r.x + x, r.y + y).map(selector));
  }, points);
}

async function skyAllow(page, g, dpr) {
  return page.evaluate(({g, dpr}) => {
    const card = document.querySelector('.c'), r = card.getBoundingClientRect();
    const w = Math.round(r.width * dpr), h = Math.round(r.height * dpr), points = [];
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const dx = (x + 0.5) / dpr, dy = (y + 0.5) / dpr;
        const distance = Math.hypot(dx - g.cx, dy - g.cy) / g.R;
        if (distance < 1.08 || distance > 1.6) continue;
        const el = document.elementsFromPoint(r.x + dx, r.y + dy)[0];
        if (el === card || el?.closest('.sky,.real-sky-canvas,.real-sky-preview,.moon-detail-canvas')) points.push(y * w + x);
      }
    }
    return points;
  }, {g, dpr});
}

async function cleanSkyAllow(page, points) {
  return page.evaluate(points => {
    const card = document.querySelector('.c'), r = card.getBoundingClientRect();
    const shapes = [...card.querySelectorAll('.arc :is(path,circle,line,ellipse,polygon,polyline,rect)')];
    if (shapes.some(el => !el.isPointInStroke || !el.isPointInFill)) return null;
    const shape = shapes.map(el => {
      const matrix = el.getScreenCTM();
      return [el, matrix?.inverse(), getComputedStyle(el)];
    });
    // Text shadow can paint where hit testing only returns the sky. Use
    // conservative CSS-pixel bounds around the text fragments for both tiers.
    const range = document.createRange();
    const prayerPaint = [['.nt', 36], ['.left', 18]].flatMap(([selector, pad]) =>
      [...card.querySelectorAll(selector)].flatMap(el => {
        range.selectNodeContents(el);
        return [...range.getClientRects()].map(rect => ({rect, pad}));
      }));
    return points.filter(([, dx, dy]) => {
      const x = r.x + dx, y = r.y + dy;
      if (document.elementsFromPoint(x, y).some(el => el.closest('.h,.times,.bar,.cn,.nt,.left,.d,.arc text'))) return false;
      if (prayerPaint.some(({rect, pad}) => x >= rect.left - pad && x <= rect.right + pad &&
          y >= rect.top - pad && y <= rect.bottom + pad)) return false;
      return !shape.some(([el, inverse, style]) => {
        if (!inverse || style.visibility !== 'visible' || style.display === 'none') return false;
        const p = new DOMPoint(x, y).matrixTransform(inverse);
        return (style.fill !== 'none' && el.isPointInFill(p)) || (style.stroke !== 'none' && el.isPointInStroke(p));
      });
    }).map(([index]) => index);
  }, points);
}

function cloudWitness(before, after, pngAdmitted) {
  const digest = frame => {
    const {bytes, ...receipt} = frame ?? {bytes: []};
    return {...receipt, rgbaSha256: bytes.length ? V.sha(Buffer.from(bytes)) : null, pixels: bytes.length / 4,
      nonzeroAlpha: bytes.filter((v, i) => i % 4 === 3 && v > 0).length};
  };
  const a = digest(before), b = digest(after);
  const current = frame => frame.producer?.state === 'eligible-published' &&
    Number.isInteger(frame.producer.revision) && frame.producer.revision > 0 &&
    JSON.stringify(frame.producer) === JSON.stringify(frame.consumed) && Number.isInteger(frame.draw) &&
    frame.draw > 0 && frame.covered && frame.pixels > 0;
  const admitted = pngAdmitted && current(a) && current(b) && JSON.stringify(a) === JSON.stringify(b);
  return {status: admitted ? 'ADMITTED' : 'INCONCLUSIVE', before: a, after: b,
    rgbaSha256: admitted ? b.rgbaSha256 : null, pixels: b.pixels, nonzeroAlpha: b.nonzeroAlpha,
    source: 'native cloud canvas, pre-composition',
    reason: admitted ? null : 'PNG, cloud authority, displayed draw or canvas bytes unavailable or changed'};
}

async function capture(page, dir, name, options = {}) {
  const {settled, tier = 'refined', profile = 'calendar', cell, moving, stateOnly, painted, cloud} = options;
  const g = await geometry(page, painted);
  const {cloudFrame: cloudBefore, ...before} = await readState(page, cloud ? g : null);
  const bytes = await page.locator('.c').screenshot({scale: 'device', caret: 'hide'});
  const {cloudFrame: cloudAfter, ...after} = await readState(page, cloud ? g : null);
  const afterGeometry = await geometry(page, painted);
  const img = decodePng(bytes);
  assert.deepEqual([g.card.w, g.card.h, img.width, img.height], [325, 530, 325 * g.dpr, 530 * g.dpr], 'P1 card or device scale');
  const sha256 = V.sha(bytes), admission = captureAdmission(before, after, settled, tier, profile, cell, {moving, stateOnly});
  const domKey = ({cx, cy, R, dpr, card, footprint, wt}) => JSON.stringify([cx, cy, R, dpr, card, footprint, wt]);
  if (domKey(g) !== domKey(afterGeometry)) Object.assign(admission,
    {stable: false, admitted: false, reason: 'registered DOM geometry changed across PNG'});
  const witness = cloud ? cloudWitness(cloudBefore, cloudAfter, admission.admitted) : null;
  fs.writeFileSync(path.join(dir, name + '.png'), bytes);
  save(dir, name + '.json', {sha256, geometry: g, afterGeometry, before, after, cloud: witness, ...admission});
  return {img, sha256, g, state: after, cloud: witness, ...admission};
}

// Close every page. `onError(file, error)` records the failure and returns true when it
// may be absorbed (the run is already stopping); otherwise the error propagates.
async function closePages(pages, onError) {
  for (const {page, file} of pages) {
    try { await page.close(); }
    catch (error) {
      if (!onError?.(file, error)) throw error;
    }
  }
}

module.exports = {archive, mainRuntime, mainComparator, mainStepBlendIdentity, serve, isolation, context, open, settle, ready, readState, currentPaint,
  sceneReady, sameScene, profileMode, captureAdmission, geometry, hitTest, skyAllow, cleanSkyAllow, capture,
  checkpoint, save, sourceDigest, zone, closePages};
