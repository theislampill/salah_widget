'use strict';

// R0040 Phase 2 capture and native RED controls; use the shared browser lock.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {createHash} = require('node:crypto');
const {serialize} = require('node:v8');
const {createEnv, launch, prayerFixture} = require('../r0041/iso.cjs');
const {decodePng8:decodePng} = require('./shared-instrument.cjs');

const CARD = {width:325, height:530};
const VIEWPORT = {width:392, height:530};
const markerX = 327;
const markerScale = 4;
const markerBits = 16;
const date = '2026-11-15';
const base = '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1&qa=1';
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

const blocks = {
  'day-calm': {time:'12:00', wind:0, moon:'0.01', moonAlt:-40},
  'day-windy': {time:'12:00', wind:5, moon:'0.01', moonAlt:-40},
  twilight: {time:'17:57', wind:5, moon:'0.01', moonAlt:-40},
  moonlit: {time:'22:00', wind:5, moon:'0.98', moonAlt:45},
  moonless: {time:'22:00', wind:5, moon:'0.01', moonAlt:-40},
};
const conditions = {
  dry: {code:3, amount:0, rate:0},
  drizzle: {code:51, amount:0.3, rate:1.2},
  light: {code:63, amount:0.5, rate:2},
  moderate: {code:63, amount:1.25, rate:5},
  heavy: {code:63, amount:3, rate:12},
  showers: {code:81, amount:0.75, rate:3},
};

async function open(native, env, scene, condition, {reduced = false, full = false, direction = 270, az = 180} = {}) {
  const ctx = await native.newContext({reducedMotion:reduced ? 'reduce' : 'no-preference'});
  // The inherited proxy contains browser/worker traffic. This last-added route
  // makes R0040's stricter all-external-abort rule explicit before page creation.
  await ctx.route('**/*', route => {
    const u = new URL(route.request().url());
    return ['127.0.0.1','localhost'].includes(u.hostname) || ['blob:', 'data:'].includes(u.protocol)
      ? route.fallback() : route.abort('blockedbyclient');
  });
  await ctx.addInitScript(({utc,frozen}) => {
    const NativeDate = Date;
    const delta = utc - NativeDate.now();
    window.Date = class FixtureDate extends NativeDate {
      constructor(...args) { super(...(args.length ? args : [FixtureDate.now()])); }
      static now() { return frozen ? utc : NativeDate.now() + delta; }
    };
  }, {utc:Date.parse(date + 'T' + scene.time + (scene.time.length === 5 ? ':00' : '') + '+03:00'),frozen:!!scene.frozen});
  if (scene.live) {
    await ctx.addInitScript(({amount,prayer}) => {
      window.__ISO_SHIM__ = true;
      const original = window.fetch.bind(window);
      let weatherCalls = 0;
      window.__r0040Provider = [];
      const json = (body,status=200) => Promise.resolve(new Response(JSON.stringify(body),{
        status,headers:{'Content-Type':'application/json'},
      }));
      window.fetch = (input,init) => {
        const url = new URL(String(input?.url || input),location.href);
        if (url.hostname === 'api.aladhan.com') return json(prayer);
        if (url.hostname === 'api.rainviewer.com') return json({radar:{past:[]}});
        if (url.hostname !== 'api.open-meteo.com') return original(input,init);
        weatherCalls++;
        window.__r0040Provider.push({t:performance.now(),wall:Date.now(),call:weatherCalls});
        if (weatherCalls !== 1) return json({error:'synthetic renewal outage'},503);
        return json({timezone:'Asia/Riyadh',utc_offset_seconds:10800,latitude:24.47,longitude:39.61,
          current:{time:'2026-11-15T12:00',interval:900,precipitation:amount,weather_code:63,
            temperature_2m:24,apparent_temperature:24,relative_humidity_2m:85,dew_point_2m:19,
            wind_speed_10m:5,wind_direction_10m:270,cloud_cover:95,cloud_cover_low:95,cloud_cover_mid:95,
            cloud_cover_high:70,visibility:10000,is_day:1},
          hourly:{time:['2026-11-15T11:00','2026-11-15T12:00','2026-11-15T13:00','2026-11-15T14:00'],
            temperature_2m:[24,24,24,24],weather_code:[63,63,63,63],
            precipitation:[amount,amount,amount,amount],cloud_cover:[95,95,95,95]}});

      };
    }, {amount:condition.amount,prayer:prayerFixture('15-11-2026')});
  }
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(String(error.message)));
  const fragment = scene.live ? base : base + '&simWx=' + condition.code + '&simPrecip=' + condition.amount +
    '&simWind=' + scene.wind + '&simWindDir=' + direction + '&simCloud=95&simHumid=85' +
    '&simMoon=' + scene.moon + '&simWax=1&simMoonAlt=' + scene.moonAlt + '&simMoonH=15&lp=0&skyAz=' + az +
    (full ? '&motion=full' : '');
  try {
    await page.goto(env.origins.url('127.0.0.1','/index.html') + fragment, {timeout:15000});
    await page.waitForFunction(supported => {
      const q = window.qaState?.();
      const c = document.querySelector('.c');
      return q?.cache?.prayerLoaded && q?.clouds?.ready && c?.dataset.precip === (supported ? 'on' : 'off');
    }, condition.amount > 0, {timeout:12000});
    const state = await page.evaluate(() => {
      const q = window.qaState(), c = document.querySelector('.c'), r = c.getBoundingClientRect();
      return {card:{x:r.x,y:r.y,width:r.width,height:r.height}, precipitation:c.dataset.precip,
        fx:c.dataset.fx, moon:q.moonTruth?.moonlightOpacity, phase:q.moonTruth?.illumination,
        realSky:q.realSky?.status ?? null, wx:q.wx, sunEl:q.sunEl, light:c.dataset.rainLight ?? null,
        atmosphere:{sunAmount:getComputedStyle(c).getPropertyValue('--sunamt'), lp:0}};
    });
    assert.deepEqual(state.card, {x:0,y:0,...CARD}, 'view must retain the 325×530 card and the off-card marker strip');
    return {ctx,page,errors,state};
  } catch(error) {
    await ctx.close();
    throw error;
  }
}

function installMarker({x, scale, bits, ms, observeExpiry}) {
  const marker = document.createElement('canvas');
  marker.width = scale * bits;
  marker.height = scale;
  marker.style.cssText = 'position:fixed;top:0;left:' + x + 'px;z-index:2147483647;pointer-events:none';
  document.body.append(marker);
  const ctx = marker.getContext('2d', {alpha:false});
  const frames = [];
  let timer;
  const clockWindow = {start:null,deadline:null,end:null};
  const claims = [];
  const card = document.querySelector('.c');
  const chip = document.querySelector('#wi');
  const drops = observeExpiry ? Array.from(card.querySelectorAll('.drop')) : [];
  if (observeExpiry) timer = setInterval(() => claims.push({
    t:performance.now(),wall:Date.now(),label:chip.title,precip:card.dataset.precip,
  }),50);
  function tick(t) {
    const frame = frames.length + 1;
    if (clockWindow.start === null) {
      clockWindow.start = t;
      clockWindow.deadline = t + ms;
    }
    if (t >= clockWindow.deadline) {
      clockWindow.end = t;
      if (timer) clearInterval(timer);
      ctx.fillStyle = '#fff';
      ctx.fillRect(0,0,marker.width,marker.height);
      return;
    }
    const state = observeExpiry ? {wall:Date.now(),label:chip.title,precip:card.dataset.precip,
      visible:drops.some(drop => {
        const css = getComputedStyle(drop);
        return css.display !== 'none' && css.visibility === 'visible' && Number(css.opacity) > 0;
      })} : {};
    frames.push({frame,t,...state});
    for (let bit = 0; bit < bits; bit++) {
      ctx.fillStyle = ((frame >> bit) & 1) ? '#fff' : '#000';
      ctx.fillRect(bit * scale, 0, scale, scale);
    }
    requestAnimationFrame(tick);
  }
  window.__r0040 = {frames,claims,clockWindow,timeOrigin:performance.timeOrigin};
  requestAnimationFrame(tick);
}

function readMarker(bytes) {
  const {width,height,data} = decodePng(bytes);
  assert.deepEqual({width,height}, VIEWPORT, 'capture must be CSS pixel exact');
  for (let y = 0; y < markerScale; y++) for (let x = markerX; x < markerX + markerBits * markerScale; x++) {
    assert.equal(data[(y * width + x) * 4 + 3], 255, 'timing marker must be opaque');
  }
  let frame = 0;
  for (let bit = 0; bit < markerBits; bit++) {
    const i = ((Math.floor(markerScale / 2) * width) + markerX + bit * markerScale + 2) * 4;
    const [r,g,b] = data.subarray(i, i + 3);
    if (r > 240 && g > 240 && b > 240) frame |= 1 << bit;
    else if (r >= 15 || g >= 15 || b >= 15) return null;
  }
  return frame === 65535 ? -1 : frame || null;
}

function everyOwnRow(rows, predicate) {
  // Array.every skips holes and visits inherited indices. Neither is an
  // observed page row, so inspect each own slot without repairing the input.
  for (let i = 0; i < rows.length; i++) {
    if (!Object.hasOwn(rows, i) || !predicate(rows[i])) return false;
  }
  return true;
}

function analyseCadence(rows, images, duration, clockWindow) {
  const ids = images.map(image => image.frame);
  const matched = ids.filter(id => Number.isInteger(id) && id >= 1 && id <= rows.length &&
    Object.hasOwn(rows, id - 1) && rows[id - 1]?.frame === id && Number.isFinite(rows[id - 1].t));
  const unique = new Set(matched);
  const missing = rows.filter(row => !unique.has(row.frame)).map(row => row.frame);
  const duplicate = matched.length - unique.size;
  const orderOkay = ids.every((id,i) => i === 0 || id > ids[i - 1]);
  const times = [...unique].map(id => rows[id - 1].t);
  const maxGapMs = times.length < 2 ? null : Math.max(...times.slice(1).map((time,i) => time - times[i]));
  const fps = times.length < 2 ? null : (times.length - 1) * 1000 / (times.at(-1) - times[0]);
  const minimumFrames = Math.ceil(duration * 60 / 1000);
  const {start,deadline,end} = clockWindow || {};
  const boundaryToleranceMs = 25;
  const last = times.at(-1);
  const tailMs = Number.isFinite(last) && Number.isFinite(deadline) ? deadline - last : null;
  const coverage = [start,deadline,end].every(Number.isFinite) &&
    Math.abs(deadline - start - duration) < 0.001 &&
    times[0] === start && tailMs > 0 && tailMs <= boundaryToleranceMs &&
    end >= deadline && end - last <= boundaryToleranceMs;
  // A plausible cadence among the matched subset cannot qualify an unmatched
  // selected image, even when duplicate row IDs hide it from the missing list.
  const eligible = coverage && rows.length >= minimumFrames && ids.length === rows.length && matched.length === ids.length && missing.length === 0 &&
    duplicate === 0 && orderOkay && fps >= 60 && maxGapMs <= boundaryToleranceMs;
  return {applicationFrames:rows.length, imageCount:ids.length, matched:matched.length, distinctMatched:unique.size, missing,
    duplicate, orderOkay, fps, maxGapMs, minimumFrames, tailMs, coverage, eligible};
}

// These host observations deliberately do not map the fixture-adjusted page clock
// or CDP metadata to physical presentation. A wall-clock read is bracketed by
// monotonic reads so clock-read cost and any later wall-clock discontinuity stay visible.
function hostClockSample() {
  const monotonicBeforeMs = performance.now();
  const wallEpochMs = Date.now();
  return {monotonicBeforeMs, wallEpochMs, monotonicAfterMs:performance.now()};
}

async function capture(native, run, engine, folder, duration, observeExpiry = false) {
  const {ctx,page} = run;
  const raw = [], acquisitionFailures = [];
  const cdp = engine === 'chromium' ? await ctx.newCDPSession(page) : null;
  let collectionError = null, acknowledgementsPending = 0;
  const failed = error => { if (!collectionError) collectionError = String(error.message || error); };
  const received = frame => {
    const observation = {kind:'cdp-receive', received:hostClockSample(),
      protocol:{sessionId:frame.sessionId, metadata:structuredClone(frame.metadata ?? null)}};
    // Preserve raw arrival order and protocol data. A receive time is not a
    // capture-time or physical-presentation timestamp, and is never labelled one.
    raw.push({bytes:Buffer.from(frame.data, 'base64'), observation});
    acknowledgementsPending++;
    cdp.send('Page.screencastFrameAck', {sessionId:frame.sessionId})
      .catch(failed).finally(() => { acknowledgementsPending--; });
  };
  try {
    if (cdp) {
      cdp.on('Page.screencastFrame', received);
      await cdp.send('Page.startScreencast', {format:'png', everyNthFrame:1, maxWidth:VIEWPORT.width,maxHeight:VIEWPORT.height});
    }
    await page.evaluate(installMarker, {x:markerX, scale:markerScale, bits:markerBits, ms:duration, observeExpiry});
    if (cdp) {
      await page.waitForTimeout(duration + 200);
    } else {
      const end = performance.now() + duration + 100;
      while (performance.now() < end) {
        const before = hostClockSample();
        try {
          const bytes = await page.screenshot({type:'png', timeout:3000});
          raw.push({bytes, observation:{kind:'screenshot-call',before,after:hostClockSample(),protocol:null}});
        } catch (error) {
          acquisitionFailures.push({kind:'screenshot-call',before,after:hostClockSample(),error:String(error.message || error)});
          throw error;
        }
      }
    }
  } catch (error) { failed(error); }
  finally {
    if (cdp) {
      try { await cdp.send('Page.stopScreencast'); } catch (error) { failed(error); }
      try { await cdp.detach(); } catch (error) { failed(error); }
      // The transport can still deliver a queued frame while detach is pending.
      // Keep its original bytes and observation through the session-close boundary.
      cdp.off('Page.screencastFrame', received);
      if (acknowledgementsPending) failed(new Error('CDP acknowledgements unresolved at collection close'));
    }
  }
  // Save every received byte string before decoding or reading page state.
  // This includes pre-roll, duplicates, malformed images and complete stop bytes.
  fs.mkdirSync(folder, {recursive:true});
  const rawFrames = raw.map(({bytes,observation}, ordinal) => {
    const file = 'frame-' + String(ordinal).padStart(4,'0') + '.png';
    fs.writeFileSync(path.join(folder,file), bytes, {flag:'wx'});
    return {ordinal,file,bytes:bytes.length,sha256:sha(bytes),observation};
  });
  const images = [];
  let stopped = false;
  for (let i = 0; i < raw.length; i++) {
    let frame;
    try { frame = readMarker(raw[i].bytes); rawFrames[i].marker = frame; }
    catch (error) { rawFrames[i].decodeError = String(error.message || error); failed(error); continue; }
    // Preserve the original selected-interval semantics. Unselected originals
    // are now retained in rawFrames; no deduplication or retrospective repair.
    if (stopped) continue;
    if ((frame === null || frame === -1) && images.length === 0) continue;
    if (frame === -1) { stopped = true; continue; }
    const {file,sha256,observation} = rawFrames[i];
    images.push({frame,file,sha256,rawOrdinal:i,observation});
  }
  let pageState = {frames:[],timeOrigin:null,claims:[],clockWindow:{}};
  let observed, rejectedPageClockObservation = null;
  try {
    observed = await page.evaluate(() => window.__r0040);
    assert(observed && Array.isArray(observed.frames) && Array.isArray(observed.claims) &&
      Number.isFinite(observed.timeOrigin) && observed.clockWindow && typeof observed.clockWindow === 'object',
      'page clock observation is missing or malformed');
    assert(everyOwnRow(observed.frames, row => row && Number.isInteger(row.frame) && Number.isFinite(row.t) &&
      (!observeExpiry || (Number.isFinite(row.wall) && typeof row.label === 'string' &&
        typeof row.precip === 'string' && typeof row.visible === 'boolean'))) &&
      everyOwnRow(observed.claims, row => row && Number.isFinite(row.t) && Number.isFinite(row.wall) &&
        typeof row.label === 'string' && typeof row.precip === 'string'),
      'page clock row is malformed');
    // Page evaluation can return BigInt or circular data. A malformed record
    // must not make the final JSON receipt disappear during serialization.
    JSON.stringify(observed);
    pageState = observed;
  }
  catch (error) {
    failed(error);
    if (observed !== undefined) {
      try {
        const bytes = serialize(observed), file = 'page-clock-rejected.bin';
        fs.writeFileSync(path.join(folder,file),bytes,{flag:'wx'});
        rejectedPageClockObservation = {encoding:'node:v8.serialize',file,bytes:bytes.length,sha256:sha(bytes)};
      } catch (saveError) {
        rejectedPageClockObservation = {encoding:'unavailable',error:String(saveError.message || saveError)};
      }
    }
  }
  const {frames:rows,timeOrigin,claims,clockWindow} = pageState;
  const cadence = analyseCadence(rows, images, duration, clockWindow);
  return {engine, browserVersion:native.browser.version(), method:cdp ? 'Chromium compositor PNG' : 'Playwright page PNG sequence',
    clock:'page rAF timestamp decoded via off-card pixel frame ID', timeOrigin, rows, claims, clockWindow, images, cadence, duration,
    rawFrames, acquisitionFailures, acknowledgementsPending, rejectedPageClockObservation,
    imageTimingSchema:'r0040-point-png-observation/1',
    imageTimingScope:'Host screenshot-call bounds or CDP receive observations; not page exposure or physical presentation times. Raw CDP metadata is uninterpreted.',
    hostClock:{wall:'unadjusted Node Date.now epoch milliseconds',monotonic:'Node performance.now milliseconds',timeOrigin:performance.timeOrigin},
    evidenceScope:'point-png-diagnostic',nativeScoredPackEligible:false,
    errors:run.errors, collectionError, state:run.state, crop:{x:0,y:0,...CARD}};
}

async function stylesAt(page) {
  return page.evaluate(async () => {
    const c = document.querySelector('.c');
    const visible = [...c.querySelectorAll('.drop')].filter(e => getComputedStyle(e).display !== 'none');
    const transforms = [];
    const snapshots = [];
    for (const e of visible) {
      const s = getComputedStyle(e);
      const a = e.getAnimations()[0];
      if (a) {
        a.pause();
        const duration = a.effect.getTiming().duration;
        a.currentTime = duration * 0.30 + (a.effect.getTiming().delay || 0);
        const first = new DOMMatrixReadOnly(s.transform === 'none' ? undefined : s.transform);
        a.currentTime = duration * 0.50 + (a.effect.getTiming().delay || 0);
        const last = new DOMMatrixReadOnly(s.transform === 'none' ? undefined : s.transform);
        const axis = Math.atan2(last.c,last.d);
        const velocity = Math.atan2(last.e-first.e,last.f-first.f);
        const separation = Math.acos(Math.min(1,Math.abs(Math.cos(axis - velocity))))*180/Math.PI;
        transforms.push({dx:last.e-first.e,dy:last.f-first.f,axisDeg:axis*180/Math.PI,separation});
      }
      snapshots.push({duration:s.animationDuration, animation:s.animationName, opacity:+s.opacity,
        width:s.width,height:s.height, background:s.backgroundImage, top:e.getBoundingClientRect().top});
    }
    // Keep cloud, Sun, Moon and background still for present/hidden screenshot pairs.
    document.querySelector('.c').getAnimations({subtree:true}).forEach(a => a.pause());
    return {count:visible.length,drops:snapshots,transforms,fx:c.dataset.fx,permissions:c.dataset.precip};
  });
}

function luminanceDelta(withRain, reference) {
  const a = decodePng(withRain), b = decodePng(reference);
  let positivePixels = 0, maxIncrease = 0;
  const linear = x => x <= 10 ? x / (255 * 12.92) : ((x/255+0.055)/1.055)**2.4;
  const y = (px,i) => 0.2126*linear(px[i])+0.7152*linear(px[i+1])+0.0722*linear(px[i+2]);
  for (let i = 0; i < a.data.length; i += 4) {
    const delta = y(a.data,i) - y(b.data,i);
    if (delta > 0) positivePixels++;
    maxIncrease = Math.max(delta,maxIncrease);
  }
  return {positivePixels,maxIncrease};
}

async function red(native, env, out) {
  const records = [];
  const scenes = [
    ['wind', blocks['day-windy'], conditions.moderate, {direction:270}],
    ['wind-east', blocks['day-windy'], conditions.moderate, {direction:90}],
    ['wind-north-az90', blocks['day-windy'], conditions.moderate, {direction:0,az:90}],
    ['orientation', {...blocks['day-windy'],wind:20}, conditions.moderate, {}],
    ['drizzle', blocks['day-calm'], conditions.drizzle, {}],
    ['thunder', blocks.twilight, {code:95,amount:5}, {}],
    ['reduce-drizzle', blocks['day-calm'], conditions.drizzle, {reduced:true}],
    ['reduce-rain', blocks['day-windy'], conditions.moderate, {reduced:true}],
    ['reduce-thunder', blocks.twilight, {code:95,amount:5}, {reduced:true}],
    ['override', blocks['day-windy'], conditions.moderate, {reduced:true,full:true}],
    ['moonless', blocks.moonless, conditions.moderate, {}],
    ['twilight', blocks.twilight, conditions.moderate, {}],
    ['moonlit', blocks.moonlit, conditions.moderate, {}],
  ];
  for (const [id, scene, condition, options] of scenes) {
    let run;
    try {
      run = await open(native,env,scene,condition,options);
      const styles = await stylesAt(run.page);
      const png = await run.page.screenshot({clip:{x:0,y:62,width:CARD.width,height:256},type:'png'});
      fs.writeFileSync(path.join(out,id+'.png'),png);
      let delta = null;
      if (['moonless','twilight','moonlit','thunder'].includes(id)) {
        await run.page.addStyleTag({content:'.wfx .drop{visibility:hidden!important}'});
        const ref = await run.page.screenshot({clip:{x:0,y:62,width:CARD.width,height:256},type:'png'});
        fs.writeFileSync(path.join(out,id+'-drops-hidden.png'),ref);
        delta = luminanceDelta(png,ref);
      }
      records.push({id,state:run.state,styles,delta,errors:run.errors});
    } catch(error) {
      records.push({id,error:String(error.message)});
    } finally {
      if (run) await run.ctx.close();
    }
  }
  return records;
}

async function nightComparison(run, out, id) {
  const {page} = run;
  const clip = {x:0,y:62,width:CARD.width,height:256};
  const shot = async label => {
    const bytes = await page.screenshot({clip,type:'png'});
    fs.writeFileSync(path.join(out,id+'-'+label+'.png'),bytes);
    return bytes;
  };
  // Hold the already-painted local scene. The rendered images alone establish
  // whether its baseline repeat is stable enough to attribute a pixel change.
  await page.evaluate(() => { window.requestAnimationFrame = () => 0; });
  await page.waitForTimeout(80);
  const styles = await stylesAt(page);
  const present = await shot('present');
  const guard = await page.addStyleTag({content:'.wfx .drop{visibility:hidden!important}'});
  const hidden = await shot('hidden');
  await guard.evaluate(e => {e.sheet.disabled = true;});
  const repeat = await shot('repeat');
  await guard.evaluate(e=>e.remove());
  const mutant = await page.addStyleTag({content:'.c[data-precip=on] .wfx .drop {display:block!important;visibility:visible!important;opacity:1!important;background:#b9dcf5!important;animation:none!important;}'});
  const forced = await shot('sensitivity');
  await mutant.evaluate(e=>e.remove());
  const hashPixels = bytes => sha(decodePng(bytes).data);
  return {id,state:run.state,styles,errors:run.errors,
    repeatExact:hashPixels(present) === hashPixels(repeat),
    noRainExact:hashPixels(present) === hashPixels(hidden),
    addedLight:luminanceDelta(present,hidden),sensitivity:luminanceDelta(forced,hidden)};
}

function inspectExpiry(rows,images,expiresAt) {
  const ownsClaim = row => row.label.startsWith('Rain — Open-Meteo current model estimate');
  const previous = rows.findLast(row => row.wall <= expiresAt && ownsClaim(row) && row.visible);
  const firstExpired = rows.find(row => row.wall > expiresAt);
  const withdraw = firstExpired && !ownsClaim(firstExpired) && firstExpired.precip === 'off' && !firstExpired.visible;
  const violations = rows.filter(row => row.wall > expiresAt &&
    (ownsClaim(row) || row.precip !== 'off' || row.visible));
  const imageIds = new Set(images.map(image => image.frame));
  return {positiveFrame:previous?.frame ?? null,withdrawalFrame:firstExpired?.frame ?? null,
    violations:violations.map(row=>row.frame),domPass:!!previous && withdraw && violations.length === 0,
    pixelsAssociated:!!previous && !!firstExpired && imageIds.has(previous.frame) && imageIds.has(firstExpired.frame)};
}

async function main() {
  const [mode, engine, output, block = 'moonless', condition = 'moderate', presentation = 'main'] = process.argv.slice(2);
  assert(['capture','red','dry','expiry','night'].includes(mode) && ['chromium','firefox','webkit'].includes(engine) && output,
    'usage: node capture.cjs <capture|red|dry|expiry|night> <chromium|firefox|webkit> <fresh-out-dir> [block] [condition]');
  assert(Object.hasOwn(blocks,block) && Object.hasOwn(conditions,condition), 'registered block and condition required');
  assert(process.env.R0040_BROWSER_LOCK_OWNER &&
    fs.readFileSync(process.env.R0040_BROWSER_LOCK_OWNER,'utf8').startsWith('R0040 '),
    'acquire the shared browser lock and export the path to its owner.txt for this batch');
  fs.mkdirSync(output);
  const root = path.resolve(process.env.R0040_SERVED_ROOT || path.join(__dirname,'../../..'));
  const candidate = fs.readFileSync(path.join(root,'index.html'));
  const instrumentSha256 = sha(fs.readFileSync(__filename));
  const baseline = mode === 'dry' ? fs.readFileSync(process.env.R0040_BASELINE_INDEX) : null;
  let index = candidate;
  const env = await createEnv({root,extra:baseline ? {'/index.html':() => ({body:index})} : undefined});
  let native, receipt = {};
  const retainError = (stage,error) => {
    const detail = String(error.stack || error);
    if (!receipt.error) receipt.error = detail;
    (receipt.terminalErrors ||= []).push({stage,error:detail});
  };
  const closeContext = async ctx => {
    try { await ctx.close(); } catch (error) { retainError('context-close',error); }
  };
  try {
    native = await launch(env,{engine,mode:'route',viewport:VIEWPORT});
    if (mode === 'red') receipt = {rows:await red(native,env,output),productSha256:sha(candidate)};
    else if (mode === 'dry') {
      const rows = [];
      const selected = process.env.R0040_DRY_BLOCKS?.split(',');
      assert(!selected || selected.every(id => Object.hasOwn(blocks,id)),'dry blocks must name the registered fixtures');
      for (const [name, scene] of Object.entries(blocks)) {
        if (selected && !selected.includes(name)) continue;
        const samples = [];
        for (const [label,bytes] of [['A',baseline],['B',candidate],['A2',baseline]]) {
          index = bytes;
          const run = await open(native,env,{...scene,frozen:true},conditions.dry,{reduced:true});
          try {
            await run.page.waitForFunction(() => window.qaState().realSky?.status === 'ready',null,{timeout:9000});
            await run.page.addStyleTag({content:'.c,.c *{transition:none!important}'});
            await run.page.evaluate(() => { window.requestAnimationFrame = () => 0; });
            await run.page.waitForTimeout(160);
            const shot = await run.page.screenshot({clip:{x:0,y:0,...CARD},type:'png'});
            const held = await run.page.screenshot({clip:{x:0,y:0,...CARD},type:'png'});
            const still = sha(decodePng(shot).data) === sha(decodePng(held).data);
            fs.writeFileSync(path.join(output,name+'-'+label+'.png'),shot);
            const geometry = await run.page.evaluate(() => {
              const measure = selector => {
                const e = document.querySelector(selector);
                if (!e) return null;
                const r = e.getBoundingClientRect(), s = getComputedStyle(e);
                return {rect:[r.x,r.y,r.width,r.height],glass:s.backdropFilter || s.webkitBackdropFilter};
              };
              return ['.c','.h','.buckle','.panel','.times','.arc','.d'].map(measure);
            });
            samples.push({label,geometry,still,pixels:sha(decodePng(shot).data),state:run.state,errors:run.errors});
          } finally { await run.ctx.close(); }
        }
        const [a,b,a2] = samples;
        rows.push({id:name,samples,bytesSame:samples.every(s=>s.still) && a.pixels === b.pixels && a.pixels === a2.pixels,
          repeatSame:a.pixels === a2.pixels,geometrySame:JSON.stringify(a.geometry) === JSON.stringify(b.geometry)});
      }
      receipt = {rows,baselineSha256:sha(baseline),productSha256:sha(candidate)};
    } else if (mode === 'night') {
      const rows = [];
      for (const name of ['moonless','twilight','moonlit']) {
        const run = await open(native,env,{...blocks[name],frozen:true},conditions.moderate);
        try {
          rows.push(await nightComparison(run,output,name));
        } finally {await run.ctx.close();}
      }
      receipt = {rows,productSha256:sha(candidate)};
    } else if (mode === 'expiry') {
      assert(['moderate','heavy'].includes(condition),'expiry uses moderate and heavy');
      // Admit one record more than the ordinary retry spacing before expiry.
      // Start frame acquisition close to expiry, allowing the real renewal guard
      // to reach the contained 503 after the existing margin.
      const run = await open(native,env,{...blocks['day-windy'],time:'12:13:50',live:true},conditions[condition]);
      try {
        const expiresAt = Date.parse(date+'T12:15:00+03:00');
        await run.page.waitForFunction(at => Date.now() >= at, expiresAt - 5000,
          {polling:100,timeout:75000});
        const record = await capture(native,run,engine,output,12000,true);
        // Commit the collected evidence before any later provider/reduction/cleanup
        // operation can fail. Such failures supplement this record, never replace it.
        receipt = {condition,expiresAt,productSha256:sha(candidate),...record};
        receipt.provider = await run.page.evaluate(()=>window.__r0040Provider);
        receipt.effect = inspectExpiry(record.rows,record.images,expiresAt);
      } finally {await closeContext(run.ctx);}
    } else {
      const run = await open(native,env,blocks[block],conditions[condition]);
      try {
        receipt = {block,condition,presentation,fixture:blocks[block],amount:conditions[condition].amount,
          fixtureRateLabelMmH:conditions[condition].rate, productSha256:sha(candidate),
          evidenceScope:'point-png-diagnostic',nativeScoredPackEligible:false,
          ...await capture(native,run,engine,output,3000)};
      } finally {
        await closeContext(run.ctx);
      }
    }
  } catch(error) {
    retainError('collection',error);
  } finally {
    try {
      if (native) await native.close();
    } catch (error) { retainError('browser-close',error); }
    try { receipt.isolation = env.summary(); }
    catch (error) { retainError('isolation-summary',error); receipt.isolation = {summaryFailed:true}; }
    try { await env.finish(); } catch (error) { retainError('isolation-finish',error); }
    fs.writeFileSync(path.join(output,'receipt.json'),JSON.stringify({schema:'salah-r0040-capture/2',engine,mode,instrumentSha256,...receipt},null,2)+'\n');
  }
  if (receipt.error || receipt.collectionError || receipt.rows?.some(row => row.error || row.errors?.length)) process.exitCode = 2;
  if (mode === 'dry' && receipt.rows?.some(row => !row.bytesSame || !row.geometrySame || row.samples.some(s => s.errors.length))) process.exitCode = 2;
  if (mode === 'night') {
    const dark = receipt.rows?.find(row=>row.id==='moonless');
    if (!dark?.repeatExact || !dark.noRainExact || dark.state.moon!==0 ||
      dark.styles.count!==0 || dark.sensitivity.positivePixels===0) process.exitCode = 2;
  }
  if (mode === 'expiry' && (!receipt.effect?.domPass || !receipt.effect?.pixelsAssociated ||
    !receipt.provider?.some(call=>call.call>1))) process.exitCode = 2;
  if (mode === 'capture' && (!receipt.cadence?.eligible || receipt.collectionError || receipt.errors?.length)) process.exitCode = 2;
  console.log(JSON.stringify({engine,mode,allowedExternal:receipt.isolation.allowedExternal,
    cadence:receipt.cadence,effect:receipt.effect,error:receipt.error,rows:['capture','expiry'].includes(mode)?undefined:receipt.rows?.map(row=>({id:row.id,error:row.error,
      count:row.styles?.count, dx:row.styles?.transforms[0]?.dx, angleDelta:row.styles?.transforms[0]?.separation,
      delta:row.delta,bytesSame:row.bytesSame,repeatSame:row.repeatSame,geometrySame:row.geometrySame}))}));
}
if (require.main === module) main().catch(error => { console.error(error); process.exitCode = 2; });
module.exports = {analyseCadence, inspectExpiry, readMarker, blocks, conditions, capture, hostClockSample};
