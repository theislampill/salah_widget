'use strict';
// Exercise both authored Moon owners through the installed detail handle. Only
// the browser, worker, native host and proposed A2 transaction are fixtures.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const crypto = require('node:crypto');
const {nativeCloudChannel, validateNativeRGBA} = require('../../real-sky/native-cloud-transfer.mjs');
const {encodeNativeDisplay} = require('../../real-sky/native-host.mjs');
const src = process.env.SALAH_MOON_SOURCE_DIR || path.join(__dirname, '../src');
const calendar = fs.readFileSync(path.join(__dirname, '../src/moon-calendar.mjs'), 'utf8');
const blendCalendarBytes = vm.runInNewContext(calendar+'\nblendCalendarBytes;', {Uint8ClampedArray, Float64Array});
const host = fs.readFileSync(path.join(__dirname, 'host.test.cjs'), 'utf8');
const begin = host.indexOf('function rig('), end = host.indexOf('\n}\n', begin) + 3;
assert(begin >= 0 && end > begin);
const loadHost = new Function('fs', 'vm', 'path', 'crypto', 'src', host.slice(begin, end) + '\nreturn rig;');
const effects = ['placement', 'width', 'height', 'pixels', 'left', 'top', 'width-css', 'height-css', 'visibility'];

function rig({record = true, geometry = true} = {}) {
 const s = {now: 0, deadline: 100, armed: false, events: [], writes: 0, surfaces: 0, geometry};
 const bounds = {left: 0, top: 0, width: 325, height: 530};
 function effect(name) {
  if (!s.armed) return;
  s.events.push({name, at: s.now, guard: s.inGuard});
  s.onEffect?.(name);
  if (name === s.expireOn) s.now = s.deadline;
  if (name === s.throwOn) throw s.error;
 }
 const sky = {after(canvas) {
  effect('placement'); canvas.isConnected = true; canvas.previousSibling = sky;
 }};
 const card = {offsetWidth: 325, offsetHeight: 530, clientLeft: 0, clientTop: 0,
  classList: {contains: () => true}, querySelector: () => sky, getBoundingClientRect: () => bounds};
 const photo = {getBoundingClientRect: () => ({width: 46, height: 46}),
  getScreenCTM: () => s.geometry ? {a: 1, b: 0, c: 0, d: 1, e: 0, f: 0} : null,
  getAttribute: k => ({x: 238, y: 44, width: 46, height: 46})[k]};
 const base = {getBoundingClientRect() {
  if (s.armed && s.expireDuringBounds) s.now = s.deadline;
  return {...bounds};
 }};
 const nodes = {'.c': card, '.mphoto': photo, '.moon': {}, '.mfeatures': {},
  '.moon-mask-disc': {classList: {contains: () => true}}, '.real-sky-canvas': base};
 // Reuse the host rig's worker responses, controlled timers and native lifecycle.
 // Install the real inner owner in its VM before it loads precision and runtime.
 let poll;
 const fixtureVM = {...vm, createContext(globals) {
  const setInterval = globals.setInterval;
  globals.setInterval = (fn, ms) => { poll = fn; return setInterval(fn, ms); };
  const doc = globals.document, create = doc.createElement;
  doc.querySelector = selector => nodes[selector] ?? null;
  doc.createElement = tag => {
   const cv = create(tag);
   if (tag !== 'canvas') return cv;
   const isDetail = () => cv.className === 'moon-detail-canvas';
   cv.setAttribute = () => {};
   cv.style = new Proxy({}, {set(target, key, value) {
    if (isDetail()) effect(key === 'width' || key === 'height' ? key+'-css' : key);
    target[key] = value; return true;
   }});
   for (const key of ['width', 'height']) {
    let size = 0;
    Object.defineProperty(cv, key, {get: () => size, set(value) {
     if (isDetail()) { effect(key); s.bytes = null; }
     size = value;
    }});
   }
   cv.getContext = () => ({resetTransform(){}, clearRect(){},
    getImageData: (_x, _y, w, h) => ({data: new Uint8ClampedArray(w*h*4)}),
    putImageData(image) {
     if (isDetail()) { effect('pixels'); s.bytes = image.data.slice(); s.writes++; }
     else cv.pixels = image.data.slice();
    }});
   return cv;
  };
  const context = vm.createContext({...globals, devicePixelRatio: 1, getComputedStyle: () => ({opacity: 1}),
   nativeCloudChannel, validateNativeRGBA, blendCalendarBytes, performance: {now: () => s.now}});
  vm.runInContext(fs.readFileSync(path.join(src, 'moon-detail.mjs'), 'utf8'), context);
  return context;
 }};
 const hostRig = loadHost(fs, fixtureVM, path, crypto, src)();
 Object.assign(hostRig.state, {initialWarranted: true, presentationReady: true, timeScale: 1});
 const {w, workers} = hostRig, api = w.SalahMoonDetail, rt = w.SalahMoonRuntime;
 const surface = rt.surface;
 rt.surface = function() { s.surfaces++; return surface.call(this); };
 workers[0].emit({kind: 'ready'});
 function respond(kind, colours) {
  const message = hostRig.response(kind);
  if (colours) for (let i = 0; i < message.rgba.length; i += 4) {
   message.rgba.fill(colours.upper, i, i+3);
   message.calendarRgba.fill(colours.lower, i, i+3);
   message.rgba[i+3] = message.calendarRgba[i+3] = 255;
  }
  message.surfaceCoverage.fill(1);
  message.surfaceLinear.fill(.08);
  message.calendarLinear.fill(.04);
  workers[0].emit(message);
 }
 if (record) respond('result');
 const capture = () => api.captureComposition({canvas: base, bounds});
 const frame = {preview: false, current: () => true, raster: {width: 1, height: 1, effectiveExposure: 12,
  skyBackgroundLinear: Float64Array.of(.01,.01,.01), stellarLinear: new Float64Array(3), diffusePhysicalLinear: new Float64Array(3)}};
 const current = () => s.now < s.deadline;
 function parentControl(eligible) {
 const control = {write(callback) {
  assert.equal(this, control, 'parent guard lost its receiver');
  if (!eligible()) return false;
  s.inGuard = (s.guards = (s.guards ?? 0) + 1);
  try { callback(); } finally { s.inGuard = null; }
  return eligible();
 }};
 return control;
 }
 const control = parentControl(current);
 function selection(eligible = current) {
  const receipt = capture();
  assert.equal(receipt.mode, 'detail');
  return {schema: 'native-composition-selection/1', frame, canvas: base, moon: receipt.detail,
   cloud: {sampleRaw: ({width, height}) => new Uint8ClampedArray(width*height*4)}, cloudFactor: 1, current: eligible};
 }
 const stage = (selected = selection()) => api.compose(frame, encodeNativeDisplay, selected);
 return {...hostRig, hostRig, poll, s, rt, api, capture, selection, stage, respond, frame, control, parentControl};
}

test('only the omitted argument reaches the live surface through the actual wrapper', () => {
 const r = rig();
 assert.equal(r.api.compose.length, 2);
 assert.equal(r.api.compose(r.frame, encodeNativeDisplay), undefined);
 assert.equal(r.s.surfaces, 1);
 for (const value of [undefined, null, false, 0, '', {}, Symbol()]) {
  assert.equal(r.api.compose(r.frame, encodeNativeDisplay, value), null);
  assert.equal(r.s.surfaces, 1);
 }
});

test('healthy commit guards placement, both resizes, pixels and each style separately', () => {
 const r = rig(), stage = r.stage();
 assert.equal(r.s.writes, 0);
 r.s.armed = true;
 assert.equal(stage.commit(r.control), true);
 assert.deepEqual(r.s.events.map(e => e.name), effects);
 assert.deepEqual(r.s.events.map(e => e.guard), effects.map((_, i) => i+1));
 assert.equal(stage.commit(r.control), false);
});

for (const at of ['bounds', ...effects]) test('expiry during '+at+' stops the remaining Moon effects', () => {
 const r = rig(), stage = r.stage();
 r.s.armed = true;
 r.s.now = 99;
 if (at === 'bounds') r.s.expireDuringBounds = true;
 else r.s.expireOn = at;
 assert.equal(stage.commit(r.control), false);
 const expected = at === 'bounds' ? [] : effects.slice(0, effects.indexOf(at)+1);
 assert.deepEqual(r.s.events.map(e => e.name), expected);
 assert.ok(r.s.events.every(e => e.at < r.s.deadline));
 assert.equal(r.api.state.renders, 0);
 r.s.now = 0;
 assert.equal(stage.commit(r.control), false);
});

test('refused, malformed and throwing authorizations consume their stages', () => {
 const r = rig();
 for (const control of [undefined, {}, {write: () => false}, {write: () => 1}, {write: () => Promise.resolve(true)}]) {
  const stage = r.stage();
  assert.equal(stage.commit(control), false);
  assert.equal(stage.commit(r.control), false);
  assert.equal(r.s.writes, 0);
 }
 const thrown = Symbol('parent guard'), stage = r.stage();
 assert.throws(() => stage.commit({write() { throw thrown; }}), e => e === thrown);
 assert.equal(stage.commit(r.control), false);
 const stale = r.stage();
 r.s.now = r.s.deadline; assert.equal(stale.commit(r.control), false);
 r.s.now = 0; assert.equal(stale.commit(r.control), false);
});

test('a cache hit needs live parent authority and a stable visible owner', () => {
 const r = rig(), selected = r.selection();
 assert.equal(r.stage(selected).commit(r.control), true);
 const cached = r.stage(selected);
 assert.equal(cached.commit({write: () => false}), false);
 assert.equal(cached.commit(r.control), false);
 const guardCount = r.s.guards;
 assert.equal(r.stage(selected).commit(r.control), true);
 assert.equal(r.s.guards, guardCount+1);
 assert.equal(r.api.state.skips, 1);
 assert.equal(r.s.writes, 1);
});

for (const failure of ['exception', 'postguard']) test(failure+' after pixel damage requires an actual predecessor repaint', () => {
 const r = rig(), predecessorCurrent = () => r.s.now < 200;
 const a = r.selection(predecessorCurrent), predecessorControl = r.parentControl(predecessorCurrent);
 assert.equal(r.stage(a).commit(predecessorControl), true);
 const cached = r.stage(a), before = r.s.bytes.slice();
 const b = {...r.selection(), cloud: {sampleRaw: ({width, height}) => new Uint8ClampedArray(width*height*4).fill(255)}};
 const damaged = r.stage(b);
 r.s.armed = true;
 if (failure === 'exception') {
  r.s.throwOn = 'left'; r.s.error = new Error('style refused');
  assert.throws(() => damaged.commit(r.control), e => e === r.s.error);
  r.s.throwOn = null;
 } else {
  r.s.expireOn = 'pixels';
  assert.equal(damaged.commit(r.control), false);
  r.s.expireOn = null;
  assert.equal(b.current(), false); assert.equal(a.current(), true);
 }
 assert.notDeepEqual(r.s.bytes, before);
 assert.equal(damaged.commit(r.control), false);
 assert.equal(cached.current(), false);
 assert.equal(cached.commit(predecessorControl), false);
 assert.equal(r.stage(a).commit(predecessorControl), true);
 assert.deepEqual(r.s.bytes, before);
 assert.equal(r.s.writes, 3);
});

for (const field of ['width','height','effectiveExposure','skyBackgroundLinear','backgroundLinear','stellarLinear','diffusePhysicalLinear'])
 test('replacing raster '+field+' invalidates a prepared stage and its cached pixels', () => {
 const r = rig(), a = r.selection();
 assert.equal(r.stage(a).commit(r.control), true);
 const cached = r.stage(a), raster = r.frame.raster;
 if (field === 'width' || field === 'height') {
  // Keep the replacement frame structurally valid after changing its dimension.
  raster[field] = 2;
  assert.equal(cached.current(), false);
  for (const k of ['skyBackgroundLinear','stellarLinear','diffusePhysicalLinear']) raster[k] = new Float64Array(6);
 } else raster[field] = field === 'effectiveExposure' ? 5 : new Float64Array(3).fill(.05);
 assert.equal(cached.commit(r.control), false);
 assert.equal(r.stage().commit(r.control), true);
 assert.equal(r.s.writes, 2);
});

for (const mode of ['unavailable', 'native', 'detail']) test(mode+' binds the original clock, admission, presentation and lifetime in the actual runtime', () => {
 const r = rig({record: mode !== 'unavailable', geometry: mode === 'detail'});
 const receipt = r.capture();
 assert.equal(receipt.mode, mode);
 assert.equal(receipt.grantsPhysicalLight, false);
 assert.equal(!!receipt.nativeSurface, mode !== 'unavailable');
 assert.equal(!!receipt.detail, mode === 'detail');
 assert.equal(receipt.absence, mode === 'unavailable' ? 'presenter-unavailable' : null);
 assert.ok(Object.isFrozen(receipt.originalClock));
 assert.deepEqual({...receipt.originalClock}, {utcMs: 1000, now: 0, rate: 1});
 const published = r.hostRig.published, fallbacks = r.hostRig.fallbacks;
 for (let i = 0; i < 30; i++) {
  assert.equal(receipt.current(), true);
  if (receipt.detail) assert.equal(receipt.detail.current(), true);
 }
 assert.equal(r.hostRig.published, published);
 assert.equal(r.hostRig.fallbacks, fallbacks);
 for (const [key, changed] of [['initialWarranted', false], ['presentationReady', false], ['timeScale', 2], ['up', .5], ['sceneIdentity', 'B']]) {
  const was = r.state[key]; r.state[key] = changed;
  assert.equal(receipt.current(), false, key); r.state[key] = was;
 }
 // Poll through the actual installed scheduler. Each 600 ms step is legal
 // against its most recent origin; the old receipt still uses its original one.
 r.state.utcMs += 600;
 r.poll();
 assert.equal(receipt.current(), true);
 r.state.utcMs += 400;
 assert.equal(receipt.current(), true, '1000 ms boundary');
 r.state.utcMs++;
 assert.equal(receipt.current(), false, '1001 ms from original, 401 from rebased');
 assert.equal(r.capture().current(), true, 'new receipt sees the rebased clock');
 r.rt.dispose();
 assert.equal(r.api.captureComposition({}), null);
 assert.equal(receipt.current(), false);
});

test('queued preview is observed without adoption and is settled once by acting capture', () => {
 const r = rig({record: false}), old = r.capture();
 const host = r.w.SalahMoonHost, capture = host.capture;
 let reads = 0;
 host.capture = () => { const value = capture(); return ++reads === 2 ? {...value, paused: true} : value; };
 r.respond('preview'); host.capture = capture;
 assert.equal(r.rt.observe().waitingPreview, true);
 const count = r.hostRig.published;
 for (let i = 0; i < 25; i++) assert.equal(old.current(), false);
 assert.equal(r.hostRig.published, count);
 assert.equal(r.rt.observe().waitingPreview, true);
 const preview = r.capture();
 assert.equal(preview.mode, 'detail'); assert.equal(r.hostRig.published, count+1);
 assert.equal(r.rt.observe().waitingPreview, false);
 r.respond('result');
 assert.equal(preview.current(), false);
 assert.equal(preview.detail.current(), false);
 assert.equal(r.capture().current(), true);
});

test('a refused first effect leaves the still-owned predecessor cache available', () => {
 const r = rig(), selected = r.selection();
 assert.equal(r.stage(selected).commit(r.control), true);
 const cached = r.stage(selected);
 const successor = {...selected, cloudFactor: .2};
 assert.equal(r.stage(successor).commit({write: () => false}), false);
 assert.equal(cached.current(), true);
 assert.equal(cached.commit(r.control), true);
 assert.equal(r.s.writes, 1);
});

test('a guard cannot claim a completed write without calling its effect synchronously', () => {
 const r = rig(), stage = r.stage(), deferred = [];
 r.s.armed = true;
 assert.equal(stage.commit({write(callback) { deferred.push(callback); return true; }}), false);
 for (const callback of deferred) callback();
 assert.deepEqual(r.s.events, []);
 assert.equal(r.api.state.renders, 0);
 assert.equal(stage.commit(r.control), false);
});

test('local lunar validity is observed again between individually authorized effects', () => {
 const r = rig(), stage = r.stage();
 r.s.armed = true;
 r.s.onEffect = name => { if (name === 'left') r.state.up = .5; };
 assert.equal(stage.commit(r.control), false);
 assert.deepEqual(r.s.events.map(e => e.name), effects.slice(0, effects.indexOf('left')+1));
 assert.equal(r.api.state.renders, 0);
});

test('commit captures the original write method once and keeps its receiver', () => {
 const r = rig(), stage = r.stage();
 let reads = 0, calls = 0;
 const control = Object.freeze({get write() {
  reads++;
  assert.equal(reads, 1, 'the parent write capability must be captured once per attempt');
  return function(effect) {
   assert.equal(this, control);
   calls++;
   return r.control.write(effect);
  };
 }});
 assert.equal(stage.commit(control), true);
 assert.equal(reads, 1);
 assert.equal(calls, effects.length);
});

for (const changesDuringPublish of [false, true])
 test('native capture binds blended pixels when publication '+(changesDuringPublish ? 'changes up' : 'keeps up stable'), () => {
 const r = rig({record: false, geometry: false});
 r.respond('result', {upper: 200, lower: 20});
 const host = r.w.SalahMoonHost, publish = host.publish;
 const weights = [];
 host.publish = function(...args) {
  weights.push(r.state.up);
  publish.apply(this, args);
  if (changesDuringPublish) r.state.up = .25;
 };
 r.state.up = .5;
 const first = r.capture();
 assert.deepEqual(weights, [.5], 'one acting capture does not republish after callback re-entry');
 if (changesDuringPublish) assert.equal(first === null, true, 'backing is still blended at .5');
 const receipt = changesDuringPublish ? r.capture() : first;
 assert.equal(receipt.mode, 'native');
 assert.equal(receipt.current(), true);
 const expected = blendCalendarBytes(Uint8ClampedArray.of(200,200,200,255), Uint8ClampedArray.of(20,20,20,255), r.state.up);
 assert.deepEqual(Array.from(receipt.nativeSurface.pixels.slice(0,4)), Array.from(expected));
 assert.equal(expected[0], changesDuringPublish ? 108 : 147);
});

test('native capture binds blended pixels after a subsequent publication', () => {
 const r = rig({record: false, geometry: false});
 r.respond('result', {upper: 200, lower: 20});
 r.state.up = .5;
 const receipt = r.capture();
 r.state.up = .75; r.rt.surface();
 r.state.up = .5;
 assert.notEqual(receipt.nativeSurface.pixels[0], 147);
 assert.equal(receipt.current(), false, 'backing no longer matches the selected scene');
});
