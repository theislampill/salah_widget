'use strict';

// Issue 140 P1 native capture. The served archive stays read-only.
const guard = require('./v1_net_guard.cjs');
guard.install();
const isolation = require('./r0033_isolation.cjs');
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { setTimeout: wait } = require('node:timers/promises');
const { parseArgs } = require('node:util');

const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const recipeSha256 = sha(fs.readFileSync(__filename));
const browserContexts = new WeakMap();
let contextSerial = 0;
const gainLine = 'const gain=total>0?Math.min(1,ceiling/total):0;';
const outputLine = 'for(let i=0;i<out.length;i++)out[i]=refined[i]*gain;';
const gains = {
  B0: '',
  B1c: 'gain=Math.max(gain,Math.min(.6,2*gain));',
  B4: [
    'const yy=Float64Array.from(coverage,(_,i)=>Y[0]*refined[3*i]+Y[1]*refined[3*i+1]+Y[2]*refined[3*i+2]);',
    'const sorted=yy.slice().sort(), p=sorted[Math.min(yy.length-1,Math.floor(.995*yy.length))];',
    'let sum=0,count=0;',
    'for(let i=0;i<yy.length;i++)if(yy[i]>=.25*p&&coverage[i]>.5){sum+=yy[i]/coverage[i];count++;}',
    'if(count&&sum>0)gain=Math.max(gain,Math.min(.5,.055/(sum/count)));',
  ].join('\n'),
  B6: 'gain=Math.max(gain,Math.min(.6,Math.max(1.5*gain,.19)));',
};
const tone = [
  'const tint=[.94,1,1.10], ty=Y.reduce((sum,w,k)=>sum+w*tint[k],0);',
  'for(let i=0;i<out.length;i+=3){',
  ' const yl=gain*(Y[0]*refined[i]+Y[1]*refined[i+1]+Y[2]*refined[i+2]);',
  ' for(let k=0;k<3;k++)out[i+k]=Math.max(0,.4*refined[i+k]*gain+.6*yl*tint[k]/ty);',
  '}',
].join('\n');

function replaceOne(text, anchor, next) {
  const at = text.indexOf(anchor);
  assert(at >= 0 && text.indexOf(anchor, at + anchor.length) < 0, 'missing or ambiguous anchor: ' + anchor);
  return text.slice(0, at) + next + text.slice(at + anchor.length);
}

function workerPin(source) {
  return 'MOON_WORKER_PIN=' + JSON.stringify({ bytes: Buffer.byteLength(source), sha256: sha(source) });
}

function indexFor(index, arm) {
  if (arm === 'B0') return index;
  const call = /<script id="moon-refinement-code">window\.SalahMoonRuntime(?:\?\.|\.)installWorkerSource\(("(?:(?:\\[\s\S])|[^"\\])*")\)/;
  const match = call.exec(index);
  assert(match, 'inline Moon worker literal missing');
  const oldHost = index.slice(0, match.index);
  if (arm === 'opacity-mutant') {
    return replaceOne(oldHost, 'premult:sp,coverage:a,opacity:g.opacity',
      'premult:sp.map(value=>.9*value),coverage:.9*a,opacity:g.opacity') + index.slice(match.index);
  }
  const workerOnly = arm === 'B4-worker-only';
  const [rule, cue, extra] = workerOnly ? ['B4'] : arm.split('-');
  assert((Object.hasOwn(gains, rule) || rule === 'control') && (!cue || cue === 'T') && !extra, 'unknown arm: ' + arm);
  function edit(source) {
    if (rule === 'control') return replaceOne(source, gainLine, 'const gain=total>0?1:0;');
    if (gains[rule]) source = replaceOne(source, gainLine, gainLine.replace('const', 'let') + '\n' + gains[rule]);
    return cue ? replaceOne(source, outputLine, tone) : source;
  }

  const oldWorker = JSON.parse(match[1]);
  const newWorker = edit(oldWorker);
  assert.notEqual(newWorker, oldWorker, 'worker arm made no change');
  const newHost = workerOnly ? oldHost : edit(oldHost);
  if (!workerOnly) assert.notEqual(newHost, oldHost, 'initial arm made no change');
  return replaceOne(newHost, workerPin(oldWorker), workerPin(newWorker))
    + match[0].replace(match[1], () => JSON.stringify(newWorker)) + index.slice(match.index + match[0].length);
}

const zone = 'America/New_York';
const instant = '2026-11-15T09:42:00Z';
const hash = '#lat=28.54&lon=-81.38&label=Orlando&method=2&tz=America%2FNew_York&seed=1&qa=1';
const moonAssets = new Set(['/moon/assets/dem.bin.gz', '/moon/assets/colour.bin.gz']);
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript',
  '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.wasm': 'application/wasm', '.woff2': 'font/woff2' };

function serve(root, assetTrace) {
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const texts = new Map();
  const synthetic = JSON.parse(fs.readFileSync(path.join(root, 'tests/r0002-ordinary.json'), 'utf8'));
  const heldAssets = new Set();
  let arm = 'B0';
  let hold = false;
  let activeCell = null;
  let assetRequests = 0;
  const nativeDataPath = '/real-sky/native-data.js';
  if (assetTrace) {
    const bytes = fs.readFileSync(path.join(root, 'real-sky', 'native-data.js'));
    assetTrace('source-identity', { path: nativeDataPath, bytes: bytes.length, sha256: sha(bytes) });
  }
  const server = http.createServer((request, response) => {
    const name = new URL(request.url, 'http://127.0.0.1').pathname;
    if (name === '/index.html') {
      response.writeHead(200, { 'content-type': mime['.html'], 'cache-control': 'no-store' });
      return response.end(texts.get(arm));
    }
    if (hold && moonAssets.has(name)) {
      heldAssets.add(response);
      response.once('close', () => heldAssets.delete(response));
      return;
    }
    const file = path.resolve(root, '.' + decodeURIComponent(name));
    if (!file.startsWith(root + path.sep) || !fs.statSync(file, { throwIfNoEntry: false })?.isFile()) {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { 'content-type': mime[path.extname(file)] ?? 'application/octet-stream' });
    const stream = fs.createReadStream(file);
    if (assetTrace && name === nativeDataPath) {
      const info = { requestId: ++assetRequests, cell: activeCell, url: request.url };
      assetTrace('response-start', info);
      response.once('finish', () => assetTrace('response-finish', { ...info, bytesRead: stream.bytesRead }));
      response.once('close', () => assetTrace('response-close', { ...info, bytesRead: stream.bytesRead,
        finished: response.writableFinished }));
    }
    stream.pipe(response);
  });
  return {
    server,
    select(nextArm, tier, cellId) {
      if (!texts.has(nextArm)) texts.set(nextArm, indexFor(index, nextArm));
      arm = nextArm;
      hold = tier === 'initial';
      activeCell = cellId;
      return sha(texts.get(arm));
    },
    fixture(url) {
      const match = /^\/v1\/timings\/(\d\d)-(\d\d)-(\d{4})$/.exec(url.pathname);
      if (url.hostname !== 'api.aladhan.com' || !match) return null;
      const [, day, month, year] = match;
      const record = structuredClone(synthetic);
      record.meta.timezone = zone;
      Object.assign(record.date.gregorian, { date: match[0].split('/').at(-1), day, year,
        month: { number: +month, en: new Date(Date.UTC(+year, +month - 1, 1)).toLocaleString('en-US', { month: 'long', timeZone: 'UTC' }) } });
      return { code: 200, status: 'OK', data: record };
    },
    release() {
      for (const response of heldAssets) response.destroy();
    },
  };
}

function traceMoonWorker() {
  const post = Worker.prototype.postMessage;
  const moon = new WeakSet();
  window.__r003fMoonTrace = [];
  Worker.prototype.postMessage = function (message, ...args) {
    const kind = message?.kind;
    const trace = window.__r003fMoonTrace;
    if (kind === 'boot' && typeof message.workerSource === 'string') {
      moon.add(this);
      this.addEventListener('message', ({ data }) => {
        if (['ready', 'preview', 'progress', 'result', 'error', 'boot-error'].includes(data?.kind)) {
          const { kind, id, stage, row, total, sourceSamples, selected, error } = data;
          trace.push({ event: 'receive', kind, id, stage, row, total, sourceSamples, selected, error, ms: performance.now() });
        }
      });
    }
    if (moon.has(this) && ['boot', 'render', 'cancel'].includes(kind)) {
      trace.push({ event: 'send', kind, id: message.id, ms: performance.now() });
    }
    return post.call(this, message, ...args);
  };
}


function weatherFixture({ code = 0, cover = 0, visibility = 24000, humidity = 70 }) {
  const realFetch = window.fetch.bind(window);
  window.fetch = (input, options) => {
    const url = new URL(input?.url ?? input, location.href);
    if (url.hostname === 'api.rainviewer.com') return Promise.reject(new TypeError('Synthetic radar unavailable'));
    if (url.hostname !== 'api.open-meteo.com') return realFetch(input, options);
    const now = Date.now();
    const iso = ms => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    const minute = Math.floor(now / 60000) * 60000;
    const hour = Math.floor(now / 3600000) * 3600000;
    const arr = value => Array.from({ length: 72 }, () => value);
    const current = { time: iso(minute), interval: 900, weather_code: code, temperature_2m: 60,
      apparent_temperature: 60, relative_humidity_2m: humidity, dew_point_2m: 50, wind_speed_10m: 4,
      wind_direction_10m: 90, wind_gusts_10m: 7, cloud_cover: cover, precipitation: 0, rain: 0,
      showers: 0, snowfall: 0, is_day: 0, visibility };
    const hourly = Object.fromEntries(Object.entries(current).map(([k,v]) => [k,arr(v)]));
    hourly.time = arr(0).map((_, i) => iso(hour + (i - 2) * 3600000));
    return Promise.resolve(Response.json({ timezone: 'America/New_York', elevation: 30,
      utc_offset_seconds: -new Date(now).getTimezoneOffset() * 60, current, hourly }));
  };
}

function readState(traceAssets = false) {
  const card = document.querySelector('.c');
  const {
    left: x, top: y, width: cardWidth, height: cardHeight,
  } = card.getBoundingClientRect();
  function rect(element) {
    if (!element) return null;
    const { left, top, width, height } = element.getBoundingClientRect();
    return { x: left - x, y: top - y, width, height };
  }
  const runtime = window.SalahMoonRuntime;
  const s = runtime?.observe?.()?.state;
  const qa = window.qaState?.();
  const m = window.model?.();
  const solar = m ? { timetableElevation: window.solarElevationDeg(m, m.nowAbs), nativeLunarElevation: qa?.sunEl, minute: m.nowMin,
    sunrise: m.sunrise, sunset: m.sunset, refinedPreviewElevation: window.SalahSkyPreview?.state?.solarAltitudeDeg } : null;
  const disc = rect(document.querySelector('.moccluder'));
  const detail = document.querySelector('.moon-detail-canvas');
  const header = [...document.querySelectorAll('.h *')].map(rect);
  return { card: { x, y, width: cardWidth, height: cardHeight }, disc, header,
    buckle: rect(document.querySelector('.buckle')), strap: rect(document.querySelector('.wt')), strapText: document.querySelector('.wt')?.textContent,
    strapFilters: ['.h .e', '.h .wt'].map(selector => {
      const element = document.querySelector(selector);
      if (!element) return null;
      const css = getComputedStyle(element);
      return css.backdropFilter || css.webkitBackdropFilter;
    }),
    tier: s?.visibleSource, quality: s?.quality, current: s?.current, status: s?.status,
    errors: s?.errors, reason: s?.reason, accepted: s?.accepted,
    up: s?.accepted?.scene?.profile?.mode === 'reference' ? 1 : 1 - (s?.calendarProxyWeight ?? 1),
    calendarWeight: s?.calendarProxyWeight, solar,
    composed: card.classList.contains('real-sky-composed'), moonReady: card.classList.contains('moon-ready'),
    detail: detail ? { width: detail.width, height: detail.height, visibility: getComputedStyle(detail).visibility } : null,
    truth: qa?.moonTruth, weather: qa?.wxTruth, acceptedUtcMs: qa?.render?.acceptedUtcMs,
    beam: getComputedStyle(card).getPropertyValue('--moonbeam').trim(),
    nativeSkyAssets: traceAssets ? window.SalahRealSkyAssets?.state ?? null : undefined };
}

function readTurnoverSky(traceAssets) {
  const card = document.querySelector('.c');
  const sky = window.SalahRealSky?.state;
  const preview = window.SalahSkyPreview?.state;
  const assetResources = traceAssets ? performance.getEntriesByType('resource')
    .filter(entry => new URL(entry.name).pathname === '/real-sky/native-data.js')
    .map(({ name, startTime, responseStart, responseEnd, transferSize, encodedBodySize, decodedBodySize }) =>
      ({ name, startTime, responseStart, responseEnd, transferSize, encodedBodySize, decodedBodySize })) : undefined;
  return { readyState: document.readyState, assets: window.SalahRealSkyAssets?.state ?? null, assetResources,
    sky: sky ? { status: sky.status, reason: sky.reason, errors: sky.errors, renders: sky.renders,
      draws: sky.presentationDraws, publishedUtcMs: sky.presentationUtcMs } : null,
    preview: preview ? { status: preview.status, reason: preview.reason } : null,
    composed: card?.classList.contains('real-sky-composed') ?? false,
    moonReady: card?.classList.contains('moon-ready') ?? false };
}

function readHiddenMaskPath() {
  const card = document.querySelector('.c');
  const group = document.querySelector('.sky .moon');
  const child = document.querySelector('.sky .moon-mask-disc');
  const detail = document.querySelector('.moon-detail-canvas');
  const sky = window.SalahRealSky?.state;
  const observed = window.SalahMoonRuntime?.observe?.();
  const composition = sky?.last?.composition;
  const visibility = element => element ? getComputedStyle(element).visibility : null;
  return { childMaskOn: child?.classList.contains('mask-on') ?? null,
    childOpacity: child ? getComputedStyle(child).opacity : null,
    childVisibility: visibility(child), parentMaskVisibility: visibility(child?.parentElement),
    groupOpacity: group ? getComputedStyle(group).opacity : null, groupVisibility: visibility(group),
    runtimeCurrent: observed?.current ?? null,
    runtimeWouldPresent: observed?.wouldPresent ?? null,
    detailAvailable: observed?.detailAvailable ?? null,
    // Report currently accepted detail without adopting a queued surface. The
    // production detailEnabled getter can call presentation(), unlike observe().
    // Missing or malformed observation fields remain unknown, not disabled.
    detailEnabled: typeof observed?.current === 'boolean' && typeof observed?.detailAvailable === 'boolean'
      ? observed.current && observed.detailAvailable : null,
    detailVisibility: visibility(detail),
    skyComposed: card?.classList.contains('real-sky-composed') ?? false,
    skyStatus: sky?.status ?? null, skyDraws: sky?.presentationDraws ?? null,
    skyUtcMs: sky?.presentationUtcMs ?? null, skyIdentity: sky?.displayed?.identity ?? null,
    joinMoonSurface: composition?.moonSurface ?? null, joinMoonAlpha: composition?.moonAlpha ?? null };
}

function seedNativeStar({ x, y }) {
  const card = document.querySelector('.c').getBoundingClientRect();
  const canvas = document.querySelector('.real-sky-canvas')?.getBoundingClientRect();
  const frame = window.realSkyFrame?.();
  const r = frame?.raster;
  const detail = window.SalahMoonDetail;
  if (!canvas?.width || !canvas?.height || !r?.stellarLinear || !detail?.state.visible || !(r.effectiveExposure > 0)) {
    throw new Error('Native star raster or joined lunar detail unavailable');
  }
  const rx = Math.round((card.left + x + .5 - canvas.left) * r.width / canvas.width - .5);
  const ry = Math.round((card.top + y + .5 - canvas.top) * r.height / canvas.height - .5);
  if (rx < 0 || rx >= r.width || ry < 0 || ry >= r.height) throw new Error('Fixed star seed lies outside the sky raster');
  const index = 3 * (ry * r.width + rx);
  const before = Array.from(r.stellarLinear.slice(index, index + 3));
  const addedRadiance = 1.25 / r.effectiveExposure;
  const after = before.map(value => value + addedRadiance);
  r.stellarLinear.set(after, index);
  const rendersBefore = detail.state.renders;
  detail.clear();
  window.SalahRealSky.compose();
  return { x, y, rasterX: rx, rasterY: ry, index, addedRadiance, before, after, rendersBefore };
}

function readPixelContext({ state, dpr, owners }) {
  const { card, disc } = state;
  const width = 325 * dpr;
  const skyIndices = [];
  const ownerLabels = [];
  const ownerRuns = [];
  const cx = disc.x + disc.width / 2;
  const cy = disc.y + disc.height / 2;
  const radius = disc.width / 2;
  let previous = null;
  function hit(x, y) {
    return document.elementsFromPoint(card.x + x, card.y + y)[0];
  }
  for (let yi = 0; yi < 530 * dpr; yi++) {
    const y = (yi + .5) / dpr;
    for (let xi = 0; xi < width; xi++) {
      const x = (xi + .5) / dpr;
      const r = Math.hypot(x - cx, y - cy) / radius;
      const inSkyRange = x >= 8 && x < 317 && y >= 8 && y < 522 && r >= 1.08 && r <= 1.6;
      if (!inSkyRange && !owners) continue;
      const el = hit(x, y);
      // Decorative canvas layers are pointer-transparent in the shipped card.
      // A card-root hit with no UI above it denotes the sky stack.
      if (inSkyRange && (el?.matches('.c') || el?.closest('.sky,.moon,.real-sky-canvas,.moon-detail-canvas'))) {
        skyIndices.push(yi * width + xi);
      }
      if (owners) {
        const label = el ? [el.localName, el.id, ...el.classList].filter(Boolean).join('.') : null;
        if (!previous || previous[2] !== label || previous[0] + previous[1] !== yi * width + xi) {
          previous = [yi * width + xi, 0, label];
          ownerRuns.push(previous);
        }
        previous[1]++;
        if (!ownerLabels.includes(label)) ownerLabels.push(label);
      }
    }
  }
  return { skyIndices, ownerRuns, ownerLabels };
}

function readCloudPlane(disc) {
  const cloud = document.querySelector('.cloudcanvas');
  const card = document.querySelector('.c').getBoundingClientRect();
  const rect = cloud.getBoundingClientRect();
  const { width, height } = cloud;
  const rgba = cloud.getContext('2d').getImageData(0, 0, width, height).data;
  const cx = card.left + disc.x + disc.width / 2;
  const cy = card.top + disc.y + disc.height / 2;
  const radius = disc.width / 2;
  const discRgba = [];
  let opaque = 0, alphaSum = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = rect.left + (x + .5) * rect.width / width - cx;
      const dy = rect.top + (y + .5) * rect.height / height - cy;
      if (Math.hypot(dx, dy) > radius) continue;
      const i = 4 * (y * width + x);
      discRgba.push(rgba[i], rgba[i+1], rgba[i+2], rgba[i+3]);
      alphaSum += rgba[i+3];
      if (rgba[i+3] >= 128) opaque++;
    }
  }
  const count = discRgba.length / 4;
  return { width, height, count, meanAlpha: count ? alphaSum / (count * 255) : null,
    fractionAlphaAtLeastHalf: count ? opaque / count : null, discRgba };
}

function readUiSignature() {
  const rows = {};
  const card = document.querySelector('.c');
  for (const selector of ['.nt', '.cn', '.left', '.h', '.wt', '.buckle']) {
    const element = card.querySelector(selector);
    const css = getComputedStyle(element);
    const rect = element.getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(element);
    const ink = range.getBoundingClientRect();
    rows[selector] = { text: element.textContent, rect: [rect.x, rect.y, rect.width, rect.height],
      ink: [ink.x, ink.y, ink.width, ink.height], font: css.font, opacity: css.opacity,
      color: css.color, fontLoaded: document.fonts.check(`${css.fontWeight} ${css.fontSize} ${css.fontFamily}`, element.textContent),
      transform: css.transform, filter: css.backdropFilter || css.webkitBackdropFilter };
  }
  const arc = card.querySelector('.arc');
  const arcMarkup = arc.cloneNode(true);
  arcMarkup.style.removeProperty('will-change');
  if (!arcMarkup.getAttribute('style')) arcMarkup.removeAttribute('style');
  return { fontStatus: document.fonts.status, accent: getComputedStyle(card).getPropertyValue('--accent'), rows,
    arc: { markup: arcMarkup.outerHTML, transform: getComputedStyle(arc).transform, opacity: getComputedStyle(arc).opacity } };
}

async function bracketedCompositorControl(page, cell, file, after, ready, meta) {
  const selector = cell.compositorNoop;
  assert(['.h', '.arc', 'untreated'].includes(selector), 'unsupported compositor-only probe');
  const element = page.locator(selector === 'untreated' ? '.h' : selector);
  meta.noOpStateBefore = await page.evaluate(readState);
  await element.evaluate((node, apply) => {
    if (apply) node.style.willChange = 'transform';
    return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }, selector !== 'untreated');
  meta.noOpCommitted = await element.evaluate(node => getComputedStyle(node).willChange);
  const png = await page.locator('.c').screenshot({ scale: 'device', timeout: 15000 });
  fs.writeFileSync(file('header-noop.png'), png);
  meta.noOpSha256 = sha(png);
  meta.noOpStateAfter = await page.evaluate(readState);
  meta.noOpUI = await page.evaluate(readUiSignature);
  const compatible = state => JSON.stringify([state.disc, state.header, state.buckle, state.strap, state.strapFilters,
    state.solar, state.beam, state.acceptedUtcMs, state.truth?.lastConsumed?.observation?.produced]);
  meta.noOpTierQualified = [meta.noOpStateBefore, meta.noOpStateAfter].every(state => ready(state)
    && state.tier === after.tier && state.quality === after.quality && state.current === after.current
    && compatible(state) === compatible(after));
  if (selector !== 'untreated') {
    assert.equal(meta.noOpCommitted, 'transform', 'compositor-only setting did not become effective');
    await element.evaluate(node => node.style.removeProperty('will-change'));
  }
}


function servedHash(cell) {
  if (cell.owner) {
    const overrides = new URLSearchParams();
    if (cell.f != null) overrides.set('simMoon', cell.f);
    if (cell.alt != null) overrides.set('simMoonAlt', cell.alt);
    if (cell.wax != null) overrides.set('simWax', Number(cell.wax));
    return overrides.size ? hash + '&' + overrides : hash;
  }
  return hash + '&simMoon=' + cell.f + '&simWax=' + Number(cell.wax !== false)
    + '&simMoonAlt=' + (cell.alt ?? -20) + '&simMoonH=' + (cell.hour ?? 150);
}

async function captureMotion(page, file, env) {
  const frames = [];
  const started = performance.now();
  for (let index = 0; index < 50; index++) {
    const wait = started + index * 1000 - performance.now();
    if (wait > 0) await page.waitForTimeout(wait);
    const wallMs = performance.now() - started;
    const before = await page.evaluate(readState);
    const png = await page.screenshot({ timeout: 4000, scale: 'device' });
    const after = await page.evaluate(readState);
    const produced = after.truth?.lastConsumed?.observation?.produced?.epochMinute;
    const beforeMinute = before.truth?.lastConsumed?.observation?.produced?.epochMinute;
    fs.writeFileSync(file('frame-' + String(index).padStart(3, '0') + '.png'), png);
    frames.push({ index, wallMs, elapsedMs: performance.now() - started, beforeMinute, produced,
      sameConsumedMinute: produced != null && produced === beforeMinute,
      state: after, sha256: sha(png) });
  }
  fs.writeFileSync(file('frames.json'), JSON.stringify(frames) + '\n');
  const usable = frames.filter(f => f.sameConsumedMinute && f.state.moonReady);
  const alts = usable.map(f => f.state.truth?.lastConsumed?.observation?.altitudeDeg);
  assert(alts.some(a => a <= -2) && alts.some(a => a >= 4), 'captured sequence does not bracket −2° to +4°');
  assert.equal(env.dpr, 1, 'P1 motion requires DPR 1');
  return { frames: frames.length, sameConsumedMinuteWithMoon: usable.length };
}


async function captureContext(session, origin, fixture, cell, dpr) {
  const ctx = await session.context({ viewport: { width: 325, height: 530 }, deviceScaleFactor: dpr,
    timezoneId: zone, locale: 'en-US', reducedMotion: cell.reducedMotion === false ? 'no-preference' : 'reduce' },
    { origin, fixture: fixture.fixture });
  browserContexts.set(ctx, { id: ++contextSerial, pages: 0 });
  return ctx;
}

async function capture(session, origin, fixture, cell, env, shared) {
  const indexSha = fixture.select(cell.arm ?? 'B0', cell.tier, cell.id);
  const ctx = shared ?? await captureContext(session, origin, fixture, cell, env.dpr);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error)));
  const browserContext = browserContexts.get(ctx);
  const meta = { ...cell, engine: env.engine, dpr: env.dpr, version: session.browser.version(), indexSha,
    recipeSha256, requestedRaster: env.raster, contextSerial: browserContext.id, pageNumber: ++browserContext.pages };
  const file = name => path.join(env.out, cell.id + '.' + name);
  const turnover = cell.turnoverProbe ? (event, detail) => fs.appendFileSync(path.join(env.out, 'turnover.jsonl'),
    JSON.stringify({ id: cell.id, ordinal: meta.pageNumber, at: new Date().toISOString(), event, detail }) + '\n') : null;
  if (cell.assetTiming) {
    for (const event of ['request', 'requestfinished', 'requestfailed']) {
      page.on(event, request => {
        const url = new URL(request.url());
        if (url.origin === origin && url.pathname === '/real-sky/native-data.js') {
          turnover('browser-' + event, { url: url.href, timing: request.timing(), failure: request.failure() });
        }
      });
    }
  }
  const ready = state => state.composed && state.moonReady && state.disc?.width > 0
    && (!cell.twilight || (state.solar?.nativeLunarElevation < -3 && state.truth?.moonCalendarOpacity > 0))
    && (cell.tier === 'initial' ? state.tier === 'initial-v5'
      : state.tier === 'refined-terrain' && state.quality === 'empirical-adaptive');
  const started = Date.now();
  let state;
  try {
    turnover?.('clock-setup-start');
    await page.clock.setFixedTime(Date.parse(cell.instant ?? instant));
    await page.addInitScript(weatherFixture, cell.weather ?? {});
    if (cell.turnoverProbe === true) {
      const prefix = 'R003F_TURNOVER ';
      page.on('console', message => {
        const text = message.text();
        if (text.startsWith(prefix)) turnover('pagehide-observed', text.slice(prefix.length));
      });
      await page.addInitScript(label => {
        window.addEventListener('pagehide', event => console.info(label + JSON.stringify({ persisted: event.persisted,
          visibility: document.visibilityState, trusted: event.isTrusted })), { capture: true });
      }, prefix);
    }
    if (cell.trackProgress) await page.addInitScript(traceMoonWorker);
    const url = origin + '/index.html' + servedHash(cell) + (cell.motion ? '&timeScale=60' : '');
    turnover?.('navigation-start');
    const response = await page.goto(url, { waitUntil: 'domcontentloaded' });
    assert.equal(sha(await response.body()), indexSha, 'navigation bytes differ from selected arm');
    turnover?.('loaded-document-verified', indexSha);
    if (cell.startupDiagnostic) {
      const deadline = started + env.timeout;
      let refusal;
      do {
        refusal = session.ledger.proxyRefused.find(entry => entry.target.toLowerCase().includes('aus5.mozilla.org:443'));
        if (!refusal) await page.waitForTimeout(250);
      } while (!refusal && Date.now() < deadline);
      if (refusal) await page.waitForTimeout(2500);
      Object.assign(meta, { diagnosticOnly: true, refusal: refusal ?? null, elapsedMs: Date.now() - started,
        state: await page.evaluate(readState) });
      return true;
    }
    if (cell.motion) {
      Object.assign(meta, await captureMotion(page, file, env));
      return true;
    }
    if (cell.reference) {
      await page.waitForFunction(() => typeof window.SalahMoonRuntime?.setProfile === 'function');
      await page.evaluate(() => window.SalahMoonRuntime.setProfile('reference'));
    }
    if (cell.style) await page.addStyleTag({ content: cell.style });
    const deadline = started + env.timeout;
    let lastAssetState;
    do {
      state = await page.evaluate(readState, cell.assetTiming ?? false);
      if (cell.assetTiming) {
        const currentAssetState = JSON.stringify(state.nativeSkyAssets);
        if (currentAssetState !== lastAssetState) turnover('asset-loader-observed', state.nativeSkyAssets);
        lastAssetState = currentAssetState;
      }
      if (ready(state) && (!cell.reference || state.up === 1)) break;
      await page.waitForTimeout(200);
    } while (Date.now() < deadline);
    if (!ready(state) || (cell.reference && state.up !== 1)) throw new Error('Requested tier/profile did not become ready');
    if (cell.weatherText) await page.locator('.wt').evaluate((element, text) => {
      const maintain = () => { if (element.textContent !== text) element.textContent = text; };
      new MutationObserver(maintain).observe(element, { childList: true, subtree: true, characterData: true });
      maintain();
    }, cell.weatherText);
    if (cell.uiSignature) await page.waitForFunction(() => document.fonts.status === 'loaded', undefined, { timeout: 5000 });
    await page.waitForTimeout(2500);
    state = await page.evaluate(readState);
    assert(ready(state), 'requested tier was lost before capture');
    if (cell.weatherText) assert(state.strapText === cell.weatherText && state.strap.width === 128, 'wide strap fixture not present');
    if (cell.noStrapFilter) assert(state.strapFilters.every(filter => filter === 'none'), 'strap filter removal did not take effect');
    if (cell.seedStar) {
      assert(env.engine === 'chromium' && env.dpr === 1 && ['B0', 'opacity-mutant'].includes(cell.arm),
        'native star seed is limited to the bounded coverage control');
      const seed = await page.evaluate(seedNativeStar, cell.seedStar);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      const accepted = await page.evaluate(index => ({
        raster: Array.from(window.realSkyFrame()?.raster?.stellarLinear?.slice(index, index + 3) ?? []),
        renders: window.SalahMoonDetail?.state.renders,
      }), seed.index);
      assert.deepEqual(accepted.raster, seed.after, 'seeded stellar source no longer current');
      assert(accepted.renders > seed.rendersBefore, 'native lunar detail did not join the seeded source');
      meta.seededStar = { ...seed, rendersAfter: accepted.renders };
    }
    if (cell.skyOnly) {
      meta.preHideTier = state.tier;
      const selectors = ['.sky .moon', '.sky .moon-mask-geometry', '.moon-detail-canvas'];
      if (cell.hiddenMaskAudit === 'child-zero') selectors.push('.sky .moon-mask-disc');
      const hideCss = `
        ${selectors.join(', ')} {
          transition: none !important;
          opacity: 0 !important;
        }
      `;
      if (cell.hiddenMaskAudit) {
        assert(['parent-only', 'child-zero'].includes(cell.hiddenMaskAudit), 'unknown hidden mask audit');
        const beforeCss = await page.evaluate(readHiddenMaskPath);
        const drawsAtInsertion = await page.evaluate(content => {
          const draws = window.SalahRealSky?.state?.presentationDraws ?? null;
          const style = document.createElement('style');
          style.textContent = content;
          document.head.append(style);
          return draws;
        }, hideCss);
        assert(Number.isInteger(drawsAtInsertion), 'native sky draw counter unavailable at hide');
        meta.hiddenMaskReceipt = { beforeCss, drawsAtInsertion };
        try {
          await page.waitForFunction(draws => document.querySelector('.c').classList.contains('real-sky-composed')
            && window.SalahRealSky?.state?.presentationDraws > draws, drawsAtInsertion, { timeout: 2500, polling: 50 });
        } catch (error) {
          meta.hiddenMaskReceipt.afterWait = await page.evaluate(readHiddenMaskPath);
          throw error;
        }
      } else {
        await page.addStyleTag({ content: hideCss });
      }
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      meta.hiddenLayers = await page.evaluate(() => Object.fromEntries(
        ['.sky .moon', '.sky .moon-mask-geometry', '.moon-detail-canvas'].map(selector => {
          const element = document.querySelector(selector);
          return [selector, element ? getComputedStyle(element).opacity : 'absent'];
        })
      ));
      assert(meta.hiddenLayers['.sky .moon'] === '0'
        && Object.values(meta.hiddenLayers).every(opacity => ['0', 'absent'].includes(opacity)), 'lunar layers are not hidden in the sky control');
      if (cell.hiddenMaskAudit) meta.hiddenMaskReceipt.beforePng = await page.evaluate(readHiddenMaskPath);
    }
    if (cell.visibilityHide) {
      assert(env.engine === 'chromium' && env.dpr === 1 && cell.arm === 'B0' && !cell.skyOnly,
        'Presentation-only hide is limited to the approved stock Chromium fixture');
      meta.visibilityHideReceipt = { beforeCss: await page.evaluate(readHiddenMaskPath) };
      await page.addStyleTag({ content: `
        .sky .moon, .sky .moon *, .sky .moon-mask-geometry,
        .sky .moon-mask-geometry *, .moon-detail-canvas {
          visibility: hidden !important;
        }
      ` });
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      meta.visibilityHideReceipt.beforePng = await page.evaluate(readHiddenMaskPath);
    }
    if (cell.uiSignature) meta.uiBefore = await page.evaluate(readUiSignature);
    const png = await page.locator('.c').screenshot({ scale: 'device', timeout: 15000 });
    const after = await page.evaluate(readState);
    if (cell.hiddenMaskAudit) meta.hiddenMaskReceipt.afterPng = await page.evaluate(readHiddenMaskPath);
    if (cell.visibilityHide) meta.visibilityHideReceipt.afterPng = await page.evaluate(readHiddenMaskPath);
    if (cell.uiSignature) meta.uiAfter = await page.evaluate(readUiSignature);
    assert(cell.skyOnly ? after.composed : ready(after), 'requested presentation was lost during capture');
    assert.deepEqual(after.disc, state.disc, 'lunar geometry moved during capture');
    assert.deepEqual(after.strap, state.strap, 'weather strap geometry moved during capture');
    assert.deepEqual(after.strapFilters, state.strapFilters, 'strap filters changed during capture');
    if (cell.weatherText) assert.equal(after.strapText, cell.weatherText, 'weather override changed during capture');
    fs.writeFileSync(file('png'), png);
    Object.assign(meta, { sha256: sha(png), state: after, elapsedMs: Date.now() - started });
    if (cell.samePageRepeat) {
      try {
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        const repeatState = await page.evaluate(readState);
        meta.repeatBefore = { composed: repeatState.composed, moonReady: repeatState.moonReady,
          tier: repeatState.tier, quality: repeatState.quality, up: repeatState.up };
        assert.deepEqual(repeatState.disc, after.disc, 'same-page repeat changed Moon geometry');
        assert(ready(repeatState), 'requested tier was lost before the same-page repeat');
        const repeatPng = await page.locator('.c').screenshot({ scale: 'device', timeout: 15000 });
        const repeatAfter = await page.evaluate(readState);
        meta.repeatAfter = { composed: repeatAfter.composed, moonReady: repeatAfter.moonReady,
          tier: repeatAfter.tier, quality: repeatAfter.quality, up: repeatAfter.up };
        assert(ready(repeatAfter), 'requested tier was lost during the same-page repeat');
        fs.writeFileSync(file('same-page-repeat.png'), repeatPng);
        meta.samePageRepeatSha256 = sha(repeatPng);
      } catch (error) {
        meta.samePageRepeatError = String(error);
      }
    }
    if (cell.compositorNoop) await bracketedCompositorControl(page, cell, file, after, ready, meta);
    const pixelContext = await page.evaluate(readPixelContext, { state: after, dpr: env.dpr, owners: !!cell.owners });
    if (cell.weather) {
      const { discRgba, ...cloud } = await page.evaluate(readCloudPlane, after.disc);
      const rawCloud = Buffer.from(discRgba);
      fs.writeFileSync(file('cloud.rgba'), rawCloud);
      meta.cloudOverDisc = { ...cloud, sha256: sha(rawCloud), alphaSha256: sha(rawCloud.filter((_, i) => i % 4 === 3)) };
    }
    if (cell.headerNoop) {
      await page.locator('.h').evaluate(element => {
        element.style.willChange = 'transform';
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
      const noOpState = await page.evaluate(readState);
      assert.deepEqual(noOpState.disc, after.disc, 'header no-op changed Moon geometry');
      assert.deepEqual(noOpState.buckle, after.buckle, 'header no-op moved buckle');
      const noOpPng = await page.locator('.c').screenshot({ scale: 'device', timeout: 15000 });
      fs.writeFileSync(file('header-noop.png'), noOpPng);
      meta.noOpSha256 = sha(noOpPng);
    }
    const censusAfter = await page.evaluate(readState);
    assert.deepEqual(censusAfter.disc, after.disc, 'lunar geometry changed during pixel census');
    assert.deepEqual(censusAfter.header, after.header, 'header geometry changed during pixel census');
    Object.assign(meta, pixelContext);
  } catch (error) {
    Object.assign(meta, { error: String(error), state, elapsedMs: Date.now() - started });
    try {
      const diagnostic = await page.screenshot({ timeout: 5000 });
      fs.writeFileSync(file('diagnostic.png'), diagnostic);
      meta.diagnosticSha256 = sha(diagnostic);
    } catch {}
  } finally {
    if (cell.trackProgress) meta.workerTimeline = await page.evaluate(() => window.__r003fMoonTrace).catch(() => null);
    if (turnover) {
      meta.turnoverSky = await Promise.race([
        page.evaluate(readTurnoverSky, cell.assetTiming ?? false).catch(error => ({ readError: String(error) })),
        wait(2500, { readError: 'Sky-state read exceeded 2.5 seconds' }, { ref: false }),
      ]);
      turnover('pre-close-sky-state', meta.turnoverSky);
    }
    fs.writeFileSync(file('json'), JSON.stringify({ ...meta, pageErrors: errors }, null, 2) + '\n');
    console.log(JSON.stringify({ id: cell.id, tier: meta.state?.tier, error: meta.error, sha256: meta.sha256 }));
    turnover?.('close-start');
    if (shared) await page.close();
    else await ctx.context.close();
    turnover?.('close-returned');
    fixture.release();
  }
  return !meta.error;
}

function controlCells() {
  return ['initial', 'refined'].flatMap(tier => [
    { id: tier + '-b0-a', f: .85, wax: false, tier },
    { id: tier + '-control', f: .85, wax: false, tier, arm: 'control' },
    { id: tier + '-b0-b', f: .85, wax: false, tier },
  ]);
}

function rasterOptions(engine, mode, options = {}) {
  if (mode === 'default') return options;
  if (mode === 'disabled' && engine === 'chromium') {
    return { ...options, args: [...(options.args ?? []), '--disable-gpu-rasterization'] };
  }
  if (mode === 'disabled' && engine === 'firefox') {
    return { ...options, firefoxUserPrefs: { ...options.firefoxUserPrefs, 'gfx.webrender.software': true } };
  }
  if (engine === 'webkit' && process.platform === 'win32') {
    // Playwright 1.60.0 supplies this flag by default on Windows. Removing only
    // this argument permits acceleration but does not prove hardware use.
    if (mode === 'disabled') return options;
    if (mode === 'allow-webkit-compositing') {
      return { ...options, ignoreDefaultArgs: ['--disable-accelerated-compositing'] };
    }
  }
  throw new Error('Unsupported browser raster request: ' + engine + '/' + mode);
}

function configuredPlaywright(playwright, engine, mode, { firefoxPolicy, firefoxCopy, firefoxTrace, firefoxBiDi, fullChromium, headlessGpu }) {
  rasterOptions(engine, mode);
  if (!firefoxPolicy && !firefoxCopy && !fullChromium && !headlessGpu && mode === 'default') return playwright;
  return {
    [engine]: {
      launch: options => {
        if (fullChromium) options = { ...options, channel: 'chromium' };
        if (headlessGpu) options = { ...options, args: [...options.args, '--enable-gpu'] };
        if (firefoxCopy) options = { ...options, executablePath: firefoxCopy };
        if (firefoxPolicy || firefoxCopy) {
          const prefs = { ...options.firefoxUserPrefs,
            'browser.policies.loglevel': 'debug', 'browser.dom.window.dump.enabled': true,
          };
          if (!firefoxCopy) prefs['browser.policies.alternatePath'] = firefoxPolicy;
          if (firefoxTrace || firefoxBiDi) prefs['app.update.log'] = true;
          if (firefoxBiDi) prefs['remote.prefs.recommended'] = false;
          options = { ...options, firefoxUserPrefs: prefs };
        }
        if (firefoxTrace) {
          const env = { ...process.env, MOZ_LOG: 'timestamp,nsHttp:5,nsSocketTransport:3' };
          delete env.MOZ_LOG_FILE;
          options = { ...options, env };
        }
        if (firefoxBiDi) {
          const env = { ...process.env };
          delete env.MOZ_REMOTE_ALLOW_SYSTEM_ACCESS;
          options = { ...options, env, args: [...options.args, '--remote-debugging-port', '0'] };
        }
        return playwright[engine].launch(rasterOptions(engine, mode, options));
      },
    },
  };
}

async function verifyFirefoxPolicy(session, origin, firefoxPolicy) {
  const policy = JSON.parse(fs.readFileSync(firefoxPolicy, 'utf8')).policies;
  const context = await session.context({ locale: 'en-US' }, { origin });
  try {
    const page = await context.newPage();
    const names = Object.keys(policy);
    const result = { expectedSha256: sha(fs.readFileSync(firefoxPolicy)), effective: null, status: 'NOT_VERIFIED' };
    try {
      await page.goto('about:policies', { waitUntil: 'domcontentloaded', timeout: 5000 });
    } catch (error) {
      result.navigationError = String(error);
    }
    try {
      await page.waitForFunction(() => document.querySelector('#activeContent tr, .no-specified-policies'),
        undefined, { timeout: 6000 });
      const rows = await page.locator('#activeContent tr').evaluateAll(items => items.map(tr =>
        Array.from(tr.cells, cell => cell.textContent.trim())));
      result.effective = Object.fromEntries(rows.filter(row => names.includes(row[0])).map(([name, value]) => [name, JSON.parse(value)]));
      result.status = names.every(name => result.effective[name] === policy[name]) ? 'VERIFIED' : 'READ_NO_MATCH';
    } catch (error) {
      result.observationError = String(error);
    }
    result.url = page.url();
    return result;
  } finally {
    await context.context.close();
  }
}


async function gpuFeatures(session, engine, origin) {
  if (engine === 'chromium') {
    const context = await session.context({ viewport: { width: 325, height: 530 } }, { origin });
    try {
      const page = await context.newPage();
      await page.setContent('<canvas width="128" height="128" style="transform:translateZ(0)"></canvas>');
      await page.evaluate(() => {
        const painter = document.querySelector('canvas').getContext('2d');
        painter.fillStyle = 'rebeccapurple';
        painter.fillRect(0, 0, 128, 128);
      });
      const probe = await page.screenshot({ timeout: 10000 });
      return { ...await chromiumRaster(session), probeSha256: sha(probe) };
    } finally {
      await context.context.close();
    }
  }
  if (engine === 'firefox') {
    const context = await session.context({ locale: 'en-US' }, { origin });
    try {
      const page = await context.newPage();
      await page.goto('about:support');
      await page.locator('#graphics-features-tbody tr').first().waitFor({ timeout: 10000 });
      return { graphics: await page.locator('#graphics-features-tbody').innerText() };
    } finally {
      await context.context.close();
    }
  }
  return { status: 'UNVERIFIED', reason: 'No confirmed Playwright WebKit compositor readout' };
}

async function chromiumRaster(session) {
  const cdp = await session.browser.newBrowserCDPSession();
  try {
    const { gpu } = await cdp.send('SystemInfo.getInfo');
    return { features: gpu.featureStatus, devices: gpu.devices, renderer: gpu.auxAttributes?.glRenderer };
  } finally {
    await cdp.detach();
  }
}

async function verifyFirefoxBindings(receiptPath) {
  for (let check = 0; check < 80; check++) {
    let raw;
    try {
      raw = fs.readFileSync(receiptPath, 'utf8');
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
      await new Promise(resolve => setTimeout(resolve, 250));
      continue;
    }
    const result = JSON.parse(raw);
    assert.equal(result.nodePid, process.pid, 'Firefox binding receipt belongs to another launch');
    assert(result.accepted && Array.isArray(result.bindings) && result.bindings.length > 0
      && result.bindings.every(binding => ['127.0.0.1', '::1'].includes(binding.LocalAddress)
        && binding.OwningProcess === result.firefoxPid), 'Firefox BiDi listener is not verified local to the QA process');
    return;
  }
  throw new Error('Firefox BiDi listener was not verified before the diagnostic deadline');
}

function verifyFirefoxGibbousInputs({ root, manifest, pins, cells, dpr }) {
  const receipt = JSON.parse(fs.readFileSync(pins, 'utf8'));
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const arms = ['B0', 'B0-T', 'B1c', 'B1c-T', 'B4', 'B4-T', 'B6', 'B6-T'];
  const reciprocal = {
    'b0-first': ['B0', 'B1c', 'B0'],
    'b1c-first': ['B1c', 'B0', 'B0'],
  };
  assert.equal(dpr, 1, 'approved Firefox gibbous scope requires DPR 1');
  if (receipt.reciprocal) {
    assert(Object.hasOwn(reciprocal, receipt.reciprocal), 'unknown approved Firefox reciprocal order');
    if (cells.some(cell => cell.assetTiming)) assert.equal(receipt.reciprocal, 'b0-first');
    assert.deepEqual(cells.map(cell => cell.arm), reciprocal[receipt.reciprocal]);
    assert(cells.every((cell, i) => cell.id === `gibbous-ordinal-${i + 1}` && cell.turnoverProbe === 'host-only'
      && cell.owners === (i === 0) && cell.samePageRepeat === (i === 0)), 'unexpected Firefox reciprocal observation');
  } else {
    assert.deepEqual(cells.slice(0, 8).map(cell => cell.arm), arms);
    assert.deepEqual(cells.slice(8).map(cell => cell.id),
      ['gibbous-b0-repeat', 'gibbous-reference', 'gibbous-offset', 'gibbous-physical', 'gibbous-sky-only']);
    assert(cells.slice(8).every(cell => cell.arm === 'B0'), 'Firefox comparison controls must be B0');
  }
  assert(cells.every(cell => cell.contextGroup === 'gibbous' && cell.wax === false
    && cell.f === (cell.id === 'gibbous-offset' ? .01 : .85)
    && cell.tier === (cell.id === 'gibbous-reference' ? 'refined' : 'initial')
    && !cell.startupDiagnostic && !cell.seedStar), 'unexpected Firefox candidate cell');
  assert.equal(sha(fs.readFileSync(manifest)), receipt.cellsSha256, 'approved Firefox gibbous manifest changed');
  assert.equal(sha(index), receipt.indexSha256, 'archived Firefox gibbous source changed');
  assert.equal(recipeSha256, receipt.recipeSha256, 'approved Firefox gibbous recipe changed');
  const used = new Set(cells.map(cell => cell.arm));
  assert.deepEqual(Object.fromEntries([...used].map(arm => [arm, sha(indexFor(index, arm))])),
    receipt.servedIndexSha256, 'approved Firefox candidate bytes changed');
}


async function main() {
  const { values: a } = parseArgs({ options: {
    root: { type: 'string' }, out: { type: 'string' }, cells: { type: 'string' },
    engine: { type: 'string', default: 'chromium' }, dpr: { type: 'string', default: '1' },
    playwright: { type: 'string', default: 'playwright' }, lock: { type: 'string' },
    owner: { type: 'string' }, timeout: { type: 'string', default: '150000' },
    raster: { type: 'string', default: 'default' }, 'gpu-info-only': { type: 'boolean' },
    'batch-ms': { type: 'string', default: '1440000' }, 'firefox-policy': { type: 'string' },
    'full-chromium': { type: 'boolean' }, 'headless-gpu': { type: 'boolean' }, 'firefox-copy': { type: 'string' },
    'record-raster': { type: 'boolean' },
    'firefox-startup-trace': { type: 'boolean' },
    'firefox-bidi-bindings': { type: 'string' }, 'firefox-gibbous-pins': { type: 'string' },
  } });
  assert(a.root && a.out && a.lock && a.owner, 'required: --root --out --lock --owner');
  assert(fs.readFileSync(path.join(a.lock, 'owner.txt'), 'utf8').trim() === a.owner, 'shared browser lock owner differs');
  const dpr = Number(a.dpr);
  const budget = Number(a['batch-ms']);
  assert(Number.isInteger(budget) && budget > 0 && budget <= 1440000, 'invalid browser batch duration');
  const expires = Date.now() + budget;
  assert([1, 2].includes(dpr) && ['chromium', 'firefox', 'webkit'].includes(a.engine), 'invalid engine or DPR');
  const cells = a.cells ? JSON.parse(fs.readFileSync(a.cells, 'utf8')) : controlCells();
  assert(cells.length && new Set(cells.map(cell => cell.id)).size === cells.length
    && cells.every(cell => /^[a-z0-9][a-z0-9_-]*$/.test(cell.id)), 'bad capture identifiers');
  const assetTiming = cells.some(cell => cell.assetTiming);
  if (assetTiming) {
    assert(a.engine === 'firefox' && a['firefox-bidi-bindings'] && cells.every(cell => cell.assetTiming === true
      && cell.turnoverProbe === 'host-only' && cell.contextGroup === 'gibbous'),
    'Asset timing is limited to the approved Firefox gibbous sequences');
    if (!a['firefox-gibbous-pins']) {
      assert.deepEqual(cells.map(cell => cell.arm), ['B0', 'B0', 'B0']);
      assert(cells.every(cell => cell.tier === 'initial' && cell.f === .85 && cell.wax === false),
        'Unexpected Firefox stock asset timing fixture');
    }
  }
  fs.mkdirSync(a.out);
  const assetTrace = assetTiming ? (event, details) => fs.appendFileSync(path.join(a.out, 'native-asset-timing.jsonl'),
    JSON.stringify({ event, at: new Date().toISOString(), ...details }) + '\n') : null;
  const fixture = serve(path.resolve(a.root), assetTrace);
  await new Promise(resolve => fixture.server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + fixture.server.address().port;
  let session;
  let shared = null;
  let group = null;
  const startedGroups = new Set();
  try {
    const firefoxPolicy = a['firefox-policy'] ? path.resolve(a['firefox-policy']) : null;
    const firefoxCopy = a['firefox-copy'] ? path.resolve(a['firefox-copy']) : null;
    const firefoxTrace = a['firefox-startup-trace'] ?? false;
    const firefoxBiDi = a['firefox-bidi-bindings'] ? path.resolve(a['firefox-bidi-bindings']) : null;
    const firefoxGibbousPins = a['firefox-gibbous-pins'];
    const fullChromium = a['full-chromium'] ?? false;
    const headlessGpu = a['headless-gpu'] ?? false;
    if (firefoxPolicy || firefoxCopy) assert.equal(a.engine, 'firefox', 'disposable Firefox policy is only for Firefox');
    if (firefoxTrace) assert(a.engine === 'firefox' && firefoxCopy && cells.length === 1 && cells[0].startupDiagnostic,
      'Firefox startup tracing requires one diagnostic-only cell in a private Firefox copy');
    if (firefoxBiDi) assert(a.engine === 'firefox' && firefoxCopy && !firefoxPolicy && !firefoxTrace
      && cells.every(cell => !cell.startupDiagnostic && (firefoxGibbousPins || (cell.arm ?? 'B0') === 'B0')),
      'Firefox BiDi qualification requires B0 cells or the pinned gibbous comparison, with no policy treatment');
    if (firefoxGibbousPins) {
      assert(firefoxBiDi && a.cells, 'Firefox candidate pins require the verified BiDi launch and a manifest');
      verifyFirefoxGibbousInputs({ root: a.root, manifest: a.cells, pins: firefoxGibbousPins, cells, dpr });
    }
    if (fullChromium || headlessGpu || a['record-raster']) assert.equal(a.engine, 'chromium', 'Chromium raster flag requires the Chromium engine');
    assert(!(fullChromium && headlessGpu), 'headless shell and full browser are separate controls');
    const launch = { firefoxPolicy, firefoxCopy, firefoxTrace, firefoxBiDi, fullChromium, headlessGpu };
    session = await isolation.launch(configuredPlaywright(require(a.playwright), a.engine, a.raster, launch), a.engine);
    if (firefoxBiDi) await verifyFirefoxBindings(firefoxBiDi);
    if (firefoxPolicy) {
      const policy = await verifyFirefoxPolicy(session, origin, firefoxPolicy);
      fs.writeFileSync(path.join(a.out, 'active-firefox-policy.json'), JSON.stringify(policy) + '\n');
    }
    if (a['gpu-info-only']) {
      const gpu = await gpuFeatures(session, a.engine, origin);
      fs.writeFileSync(path.join(a.out, 'gpu.json'), JSON.stringify({ engine: a.engine, requested: a.raster, fullChromium, headlessGpu, gpu }, null, 2) + '\n');
      console.log(JSON.stringify({ gpu }));
      return;
    }
    for (const cell of cells) {
      const remaining = expires - Date.now();
      if (remaining < 25000) {
        console.error('Capture batch reached its time box before ' + cell.id);
        process.exitCode = 2;
        break;
      }
      const timeout = Math.min(remaining - 20000, Number(a.timeout));
      const next = cell.contextGroup ?? null;
      if (next !== group) {
        if (shared) await shared.context.close();
        shared = null;
        group = next;
        if (group) {
          assert(!startedGroups.has(group), 'groups must be contiguous');
          startedGroups.add(group);
          shared = await captureContext(session, origin, fixture, cell, dpr);
        }
      }
      if (!await capture(session, origin, fixture, cell, { ...a, dpr, timeout }, shared)) process.exitCode = 2;
    }
    if (a['record-raster']) {
      const gpu = await chromiumRaster(session);
      fs.writeFileSync(path.join(a.out, 'gpu.json'), JSON.stringify({ engine: a.engine, requested: a.raster,
        fullChromium, headlessGpu, gpu }, null, 2) + '\n');
    }
  } finally {
    if (shared) await shared.context.close();
    if (session) {
      await session.close();
      const verdict = session.verdict();
      fs.writeFileSync(path.join(a.out, 'network.jsonl'),
        [...session.ledger.requests, { verdict }].map(item => JSON.stringify(item)).join('\n') + '\n');
      console.log(JSON.stringify({ network: verdict }));
      if (!verdict.ok) process.exitCode = 3;
    }
    fixture.release();
    fixture.server.close();
  }
}

if (require.main === module) main().catch(error => {
  process.stderr.write(String(error.stack ?? error) + '\n', () => process.exit(1));
});
module.exports = { indexFor, workerPin, rasterOptions, verifyFirefoxGibbousInputs };

