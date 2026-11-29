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
 const receipts = new WeakMap();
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
   const remove = cv.remove;
   cv.remove = function() {
    if (isDetail()) effect('removal');
    remove.call(this); this.isConnected = false; this.previousSibling = null;
   };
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
   cv.getContext = () => { if (isDetail()) s.canvas = cv; return {resetTransform(){}, clearRect(){},
    getImageData: (_x, _y, w, h) => ({data: new Uint8ClampedArray(w*h*4)}),
    putImageData(image) {
     if (isDetail()) { effect('pixels'); s.bytes = image.data.slice(); s.writes++; }
     else cv.pixels = image.data.slice();
    }}; };
   return cv;
  };
  const context = vm.createContext({...globals, devicePixelRatio: 1, getComputedStyle: () => ({opacity: 1}),
   nativeCloudChannel, validateNativeRGBA, blendCalendarBytes, performance: {now: () => s.onNow ? s.onNow() : s.now}});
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
 function selection(eligible = current, selectedFrame = frame) {
  const receipt = capture();
  assert.equal(receipt.mode, 'detail');
  const selected = {schema: 'native-composition-selection/1', frame: selectedFrame, canvas: base, moon: receipt.detail,
   cloud: {sampleRaw: ({width, height}) => new Uint8ClampedArray(width*height*4)}, cloudFactor: 1, current: eligible};
  receipts.set(selected, receipt); return selected;
 }
 const stage = (selected = selection()) => api.compose(selected.frame, encodeNativeDisplay, selected);
 return {...hostRig, hostRig, poll, s, rt, api, capture, selection, stage, respond, frame, control, parentControl, receipts};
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

// O01–O27 exercise the actual inner owner through the real captured handle.
// These controls catch lost partial custody, wrong-owner cleanup, nested writes
// and stale metadata; fixture hooks expose the actual canvas effects, not a
// second implementation of ownership.
function owns(r, selected, expected = {}) {
 const actual = r.api.observeComposition(selected);
 assert.equal(Object.isFrozen(actual), true);
 assert.deepEqual({...actual}, {schema: 'lunar-composition-ownership/1', known: true,
  owned: false, touched: false, complete: false, retired: false, ...expected});
 return actual;
}
function cleanupControl(r) {
 const control = {};
 for (const name of ['write', 'withdraw']) control[name] = function(effect) {
  assert.equal(this, control);
  r.s.inGuard = name;
  try { effect(); } finally { r.s.inGuard = null; }
  return true;
 };
 return control;
}
function otherFrame(r, preview = false, gas = .03) {
 return {...r.frame, preview, raster: {...r.frame.raster, skyBackgroundLinear: Float64Array.of(gas,gas,gas)}};
}
function material() {
 return {identity: 'replacement-material', size: 1, extent: 1,
  linear: Float32Array.of(.06,.06,.06), calendarLinear: Float32Array.of(.03,.03,.03), coverage: Float32Array.of(1)};
}
function afterVisibleGuard(r, action) {
 return {write(effect) {
  const result = r.control.write(effect);
  if (result === true && r.s.events.at(-1)?.name === 'visibility') {
   r.s.onNow = () => { r.s.onNow = null; return action(); };
  }
  return result;
 }};
}

test('O01 unknown keys are a frozen, effect-free all-false observation', () => {
 const r = rig(), trap = () => { throw new Error('observation acted'); };
 r.s.onNow = trap; r.doc.querySelector = trap;
 const style = r.s.canvas.style;
 r.s.canvas.style = new Proxy(style, {get: trap});
 const proxy = new Proxy({}, {get: trap, ownKeys: trap, getOwnPropertyDescriptor: trap});
 for (const value of [null, undefined, false, 0, '', Symbol('unknown'), {}, proxy]) {
  owns(r, value, {known: false}); owns(r, value, {known: false});
 }
});

test('O02 preparation is known but unowned; only an entered actual commit claims output', () => {
 const r = rig(), a = r.selection();
 owns(r, a, {known: false});
 const first = r.stage(a); owns(r, a);
 assert.equal(first.commit(r.control), true);
 owns(r, a, {owned: true, touched: true, complete: true});
 const cached = r.stage(a), b = r.selection();
 assert.equal(r.stage(b).commit({write: () => true}), false);
 owns(r, b);
 owns(r, a, {owned: true, touched: true, complete: true});
 assert.equal(cached.commit(r.control), true);
 assert.equal(r.s.writes, 1);
});

test('O03 expired exact ownership can hide without source, clock, layout or runtime reads', () => {
 const r = rig(), a = r.selection();
 assert.equal(r.stage(a).commit(r.control), true);
 r.s.now = r.s.deadline;
 const trap = () => { throw new Error('cleanup renewed source authority'); };
 Object.defineProperty(a, 'current', {get: trap});
 r.s.onNow = trap; r.w.SalahMoonHost.capture = trap; r.rt.surface = trap;
 r.doc.querySelector = trap;
 const style = r.s.canvas.style; r.s.canvas.style = new Proxy(style, {get: trap});
 r.s.armed = true;
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), true);
 assert.deepEqual(r.s.events.map(e => e.name), ['visibility']);
 assert.equal(style.visibility, 'hidden');
 owns(r, a, {touched: true, retired: true});
});

test('O04 withdrawal captures withdraw once with its receiver and never falls back to expired write', () => {
 const r = rig(), a = r.selection();
 assert.equal(r.stage(a).commit(r.control), true);
 r.s.now = r.s.deadline;
 let reads = 0, calls = 0, writes = 0;
 const control = {write() { writes++; return false; }, get withdraw() {
  reads++;
  return function(effect) { assert.equal(this, control); calls++; effect(); return true; };
 }};
 assert.equal(r.api.withdrawComposition(a, {write() { writes++; return true; }}), false);
 assert.equal(writes, 0);
 assert.equal(r.api.retireComposition(a, null, control), false);
 assert.equal(writes, 1);
 assert.equal(r.api.withdrawComposition(a, control), true);
 assert.equal(reads, 1); assert.equal(calls, 1);
 owns(r, a, {touched: true, retired: true});
});

for (const effect of ['placement', 'pixels', 'visibility']) test('O05 '+effect+' throw retains the entered exact owner for later cleanup', () => {
 const r = rig(), a = r.selection(), stage = r.stage(a), thrown = Symbol(effect);
 r.s.armed = true; r.s.throwOn = effect; r.s.error = thrown;
 assert.throws(() => stage.commit(r.control), e => e === thrown);
 owns(r, a, {owned: true, touched: true});
 r.s.throwOn = null;
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), true);
 assert.equal(r.s.canvas.style.visibility, 'hidden');
 owns(r, a, {touched: true, retired: true});
});

test('O06 equal cached pixels transfer exact custody to a fresh selection without a visible write', () => {
 const r = rig(), a = r.selection(), b = r.selection();
 assert.equal(r.stage(a).commit(r.control), true);
 r.s.armed = true;
 assert.equal(r.stage(b).commit(r.control), true);
 assert.deepEqual(r.s.events, []); assert.equal(r.s.writes, 1);
 assert.equal(r.api.observeComposition(a).owned, false);
 owns(r, b, {owned: true, complete: true});
});

test('O07 cache refusal keeps A; failed postguard attributes incomplete untouched B and permits original A restoration', () => {
 const r = rig(), a = r.selection(), b = r.selection();
 assert.equal(r.stage(a).commit(r.control), true);
 assert.equal(r.stage(b).commit({write: () => false}), false);
 owns(r, a, {owned: true, touched: true, complete: true});
 assert.equal(r.stage(b).commit({write(effect) { effect(); return false; }}), false);
 owns(r, b, {owned: true});
 assert.equal(r.api.withdrawComposition(b, cleanupControl(r)), true);
 assert.equal(r.stage(a).commit(r.control), true);
 owns(r, a, {owned: true, touched: true, complete: true});
 assert.equal(r.s.writes, 2);
});

for (const previousPreview of [true, false]) test('O08 completed '+(previousPreview?'preview-to-refined':'same-renderer')+' retirement preserves successor output and epoch', () => {
 const r = rig(), a = r.selection(undefined, otherFrame(r, previousPreview, .01)), b = r.selection(undefined, otherFrame(r, false, .03));
 assert.equal(r.stage(a).commit(r.control), true);
 assert.equal(r.stage(b).commit(r.control), true);
 const bytes = r.s.bytes.slice(), receipt = r.receipts.get(b), cached = r.stage(b);
 r.s.armed = true;
 assert.equal(r.api.retireComposition(a, b, cleanupControl(r)), true);
 assert.deepEqual(r.s.events, []); assert.deepEqual(r.s.bytes, bytes);
 assert.equal(receipt.current(), true);
 assert.equal(r.api.observeComposition(a).retired, true);
 owns(r, b, {owned: true, touched: true, complete: true});
 assert.equal(cached.commit(r.control), true); assert.equal(r.s.writes, 2);
});

for (const mode of ['native', 'unavailable']) test('O09 '+mode+' retirement uses explicit null from the fixed outer receipt', () => {
 const r = rig(), a = r.selection();
 assert.equal(r.stage(a).commit(r.control), true);
 for (const successor of [undefined, false, {}, a]) assert.equal(r.api.retireComposition(a, successor, cleanupControl(r)), false);
 if (mode === 'native') r.s.geometry = false;
 else r.rt.invalidate('controlled unavailable successor');
 const receipt = r.capture(); assert.equal(receipt.mode, mode);
 const successor = ['native', 'unavailable'].includes(receipt.mode) ? null : receipt.detail;
 const control = r.parentControl(() => receipt.current());
 r.s.armed = true;
 // The same captured successor predicate refuses at its original 1001 ms
 // clock discontinuity; cleanup must not silently replace that capability.
 const now = r.s.now; r.s.now = receipt.originalClock.now + 1001;
 assert.equal(receipt.current(), false);
 assert.equal(r.api.retireComposition(a, successor, control), false);
 assert.deepEqual(r.s.events, []);
 r.s.now = now;
 assert.equal(r.api.retireComposition(a, successor, control), true);
 assert.equal(r.s.canvas.style.visibility, 'hidden');
 assert.equal(r.api.observeComposition(a).retired, true);
 assert.equal(receipt.current(), true);
});

test('O10 stale A cleanup and wrong detail successor cannot hide B', () => {
 const r = rig(), a = r.selection(), b = r.selection(), c = r.selection();
 assert.equal(r.stage(a).commit(r.control), true);
 assert.equal(r.stage(b).commit(r.control), true);
 r.stage(c); r.s.armed = true;
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), false);
 assert.equal(r.api.retireComposition(a, null, cleanupControl(r)), false);
 assert.equal(r.api.retireComposition(a, c, cleanupControl(r)), false);
 assert.deepEqual(r.s.events, []);
 owns(r, b, {owned: true, complete: true});
});

test('O11 a prepared or partial successor cannot certify detail retirement', () => {
 const r = rig(), a = r.selection(), b = r.selection(undefined, otherFrame(r));
 assert.equal(r.stage(a).commit(r.control), true);
 const next = r.stage(b); r.s.armed = true;
 assert.equal(r.api.retireComposition(a, b, cleanupControl(r)), false);
 assert.deepEqual(r.s.events, []);
 r.s.throwOn = 'pixels'; r.s.error = Symbol('partial successor');
 assert.throws(() => next.commit(r.control), e => e === r.s.error);
 r.s.throwOn = null; r.s.events.length = 0;
 assert.equal(r.api.retireComposition(a, b, cleanupControl(r)), false);
 assert.deepEqual(r.s.events, []);
 owns(r, b, {owned: true, touched: true});
 assert.equal(r.api.observeComposition(a).retired, false);
});

for (const operation of ['withdraw', 'retire']) test('O12 '+operation+' rejects retained/malformed callbacks and preserves exact thrown values', () => {
 const r = rig(), a = r.selection(), method = operation === 'withdraw' ? 'withdraw' : 'write';
 const run = control => operation === 'withdraw' ? r.api.withdrawComposition(a, control) : r.api.retireComposition(a, null, control);
 const cases = ['deferred', 'no-callback', 'non-true', 'promise', 'method-throw', 'post-throw', 'callback-throw', 'duplicate'];
 for (const kind of cases) {
  assert.equal(r.stage(a).commit(r.control), true);
  r.s.armed = true; r.s.events.length = 0;
  let saved; const thrown = Symbol(kind);
  if (kind === 'callback-throw') { r.s.throwOn = 'visibility'; r.s.error = thrown; }
  const control = {[method](effect) {
   if (kind === 'deferred') { saved = effect; return true; }
   if (kind === 'no-callback') return true;
   if (kind === 'method-throw') throw thrown;
   effect();
   if (kind === 'duplicate') effect();
   if (kind === 'post-throw') throw thrown;
   return kind === 'non-true' ? 1 : kind === 'promise' ? Promise.resolve(true) : true;
  }};
  if (kind.includes('throw')) assert.throws(() => run(control), e => e === thrown);
  else assert.equal(run(control), kind === 'duplicate', kind);
  r.s.throwOn = null;
  if (saved) { const count = r.s.events.length; saved(); assert.equal(r.s.events.length, count); }
  assert.equal(r.s.events.length, ['deferred', 'no-callback', 'method-throw'].includes(kind) ? 0 : 1, kind);
  assert.equal(r.api.observeComposition(a).retired, kind === 'duplicate', kind);
  if (kind !== 'duplicate') assert.equal(run(cleanupControl(r)), true);
 }
});

for (const operation of ['withdraw', 'retire']) test('O13 '+operation+' false postguard retains incomplete custody and invalidates the old cache', () => {
 const r = rig(), a = r.selection(), method = operation === 'withdraw' ? 'withdraw' : 'write';
 assert.equal(r.stage(a).commit(r.control), true); const cached = r.stage(a);
 const run = control => operation === 'withdraw' ? r.api.withdrawComposition(a, control) : r.api.retireComposition(a, null, control);
 assert.equal(run({[method](effect) { effect(); return false; }}), false);
 assert.equal(r.s.canvas.style.visibility, 'hidden');
 owns(r, a, {owned: true, touched: true}); assert.equal(cached.current(), false);
 assert.equal(run(cleanupControl(r)), true);
 owns(r, a, {touched: true, retired: true});
 assert.equal(run(cleanupControl(r)), true, 'retirement remains idempotent with no newer owner');
});

test('O14 a throwing owned hide excludes nested selected commit and cleanup without releasing custody', () => {
 const r = rig(), a = r.selection(), b = r.selection(undefined, otherFrame(r));
 assert.equal(r.stage(a).commit(r.control), true); const next = r.stage(b);
 const thrown = Symbol('outer hide'); r.s.armed = true; r.s.throwOn = 'visibility'; r.s.error = thrown;
 r.s.onEffect = name => {
  if (name !== 'visibility') return;
  r.s.onEffect = null;
  assert.equal(next.commit(r.control), false);
  assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), false);
 };
 assert.throws(() => r.api.withdrawComposition(a, cleanupControl(r)), e => e === thrown);
 assert.deepEqual(r.s.events.map(e => e.name), ['visibility']);
 owns(r, a, {owned: true, touched: true}); owns(r, b);
 r.s.throwOn = null;
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), true);
 assert.equal(next.commit(r.control), false, 'nested refusal still consumed its stage');
 assert.equal(r.stage(b).commit(r.control), true, 'exclusion unwinds after a thrown hide');
});

for (const site of ['getter', 'body']) test('O15 '+site+' reentry protects newer selections and same-selection fresh attempts', () => {
 const r = rig();
 for (const same of [false, true]) for (const operation of ['withdraw', 'retire']) {
  const a = r.selection(), b = same ? a : r.selection();
  assert.equal(r.stage(a).commit(r.control), true); const successor = r.stage(b);
  const method = operation === 'withdraw' ? 'withdraw' : 'write';
  let entered = false;
  const publish = () => { assert.equal(successor.commit(r.control), true); entered = true; };
  const control = {get [method]() {
   if (site === 'getter') publish();
   return function(effect) { assert.equal(this, control); if (site === 'body') publish(); effect(); return true; };
  }};
  r.s.armed = true; r.s.events.length = 0;
  assert.equal(operation === 'withdraw' ? r.api.withdrawComposition(a, control) : r.api.retireComposition(a, null, control), false);
  assert.equal(entered, true); assert.deepEqual(r.s.events, []);
  owns(r, b, {owned: true, complete: true});
 }
});

test('O16 adoption keeps cleanup custody; global clear releases only after a successful hide; legacy writes acquire distinct custody', () => {
 const r = rig(); let a = r.selection();
 assert.equal(r.stage(a).commit(r.control), true);
 r.api.adopt(material()); assert.equal(r.receipts.get(a).detail.current(), false);
 assert.equal(r.api.observeComposition(a).owned, true);
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), true);
 a = r.selection(); assert.equal(r.stage(a).commit(r.control), true);
 r.s.armed = true; r.s.throwOn = 'visibility'; r.s.error = Symbol('global hide');
 assert.throws(() => r.api.clear(), e => e === r.s.error);
 owns(r, a, {owned: true, touched: true});
 r.s.throwOn = null; r.api.clear(); owns(r, a, {touched: true, retired: true});
 a = r.selection(); assert.equal(r.stage(a).commit(r.control), true);
 const legacy = otherFrame(r, false, .06);
 assert.equal(r.api.compose(legacy, encodeNativeDisplay), undefined);
 r.s.events.length = 0;
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), false);
 assert.deepEqual(r.s.events, []); assert.equal(r.s.canvas.style.visibility, 'visible');
 const count = r.s.writes; r.api.compose(legacy, encodeNativeDisplay); assert.equal(r.s.writes, count);
});

test('O17 ordinary disposal retires the old output while its captured observation and cleanup remain usable', () => {
 const r = rig(), other = rig(), a = r.selection(), b = other.selection();
 assert.equal(r.stage(a).commit(r.control), true); assert.equal(other.stage(b).commit(other.control), true);
 r.api.dispose(); r.api.dispose();
 owns(r, a, {touched: true, retired: true}); assert.equal(r.s.canvas.removed, true);
 owns(r, b, {known: false});
 assert.equal(r.api.withdrawComposition(b, cleanupControl(r)), false);
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), true);
 owns(other, b, {owned: true, touched: true, complete: true});
 assert.equal(other.s.canvas.style.visibility, 'visible'); assert.equal(other.s.canvas.removed, undefined);
});

test('O18 original eligible restoration obtains fresh ownership without renewing an expired predecessor', () => {
 const r = rig(), eligible = () => r.s.now < 200, a = r.selection(eligible), b = r.selection(undefined, otherFrame(r));
 const restoration = r.parentControl(eligible);
 assert.equal(r.stage(a).commit(restoration), true); const before = r.s.bytes.slice();
 r.s.armed = true; r.s.expireOn = 'pixels';
 assert.equal(r.stage(b).commit(r.control), false); r.s.expireOn = null;
 owns(r, b, {owned: true, touched: true});
 const stage = r.stage(a); assert.equal(stage.commit(restoration), true); assert.equal(stage.commit(restoration), false);
 owns(r, a, {owned: true, touched: true, complete: true}); assert.deepEqual(r.s.bytes, before);
 r.s.now = 200; const count = r.s.writes;
 assert.equal(r.stage(a), null); assert.equal(r.s.writes, count);
});

test('O19 clear inside an entered visibility setter retains the output that reappears on unwind', () => {
 const r = rig(), a = r.selection(), stage = r.stage(a); r.s.armed = true;
 r.s.onEffect = name => { if (name === 'visibility') { r.s.onEffect = null; r.api.clear(); } };
 assert.equal(stage.commit(r.control), false);
 assert.equal(r.s.canvas.style.visibility, 'visible');
 owns(r, a, {owned: true, touched: true}); assert.equal(r.api.state.renders, 0);
 r.s.events.length = 0;
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), true);
 assert.deepEqual(r.s.events.map(e => e.name), ['visibility']); assert.equal(r.s.canvas.style.visibility, 'hidden');
 const b = r.selection(); assert.equal(r.stage(b).commit(r.control), true);
 r.api.clear(); owns(r, b, {touched: true, retired: true}); assert.equal(r.s.canvas.style.visibility, 'hidden');
});

for (const action of ['adopt', 'dispose', 'dispose-throw', 'adopt-clear-throw']) test('O20 entered '+action+' revokes publication without erasing residual custody', () => {
 const r = rig(), a = r.selection(), stage = r.stage(a), thrown = Symbol(action);
 r.s.armed = true;
 const throws = action.endsWith('throw'), seam = throws ? 'pixels' : 'visibility';
 r.s.onEffect = name => {
  if (name !== seam) return; r.s.onEffect = null;
  if (throws) { r.s.throwOn = 'visibility'; r.s.error = thrown; }
  if (action.startsWith('dispose')) r.api.dispose();
  else r.api.adopt(action === 'adopt' ? material() : {size: 0});
 };
 if (throws) assert.throws(() => stage.commit(r.control), e => e === thrown);
 else assert.equal(stage.commit(r.control), false);
 owns(r, a, {owned: true, touched: true}); assert.equal(r.api.state.renders, 0);
 if (!throws) assert.equal(r.s.canvas.style.visibility, 'visible', 'outer visibility resumes after lifecycle work');
 if (action === 'dispose') { assert.equal(r.s.canvas.removed, true); assert.equal(r.s.canvas.isConnected, false); }
 if (action === 'dispose-throw') assert.equal(r.s.canvas.removed, undefined);
 r.s.throwOn = null; r.s.events.length = 0;
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), true);
 assert.deepEqual(r.s.events.map(e => e.name), ['visibility']); assert.equal(r.s.canvas.style.visibility, 'hidden');
 owns(r, a, {touched: true, retired: true});
});

test('O21 legacy inside selected pixels is inert and cannot publish a cache over the resumed selected bytes', () => {
 const r = rig(), a = r.selection(), legacy = otherFrame(r, false, .2);
 assert.equal(r.stage(a).commit(r.control), true); const expected = r.s.bytes.slice();
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), true); const stage = r.stage(a);
 r.s.armed = true;
 r.s.onEffect = name => { if (name === 'pixels') {
  r.s.onEffect = null; const count = r.s.events.length, writes = r.s.writes;
  assert.equal(r.api.compose(legacy, encodeNativeDisplay), undefined);
  assert.equal(r.s.events.length, count); assert.equal(r.s.writes, writes);
 }};
 assert.equal(stage.commit(r.control), true); assert.deepEqual(r.s.bytes, expected);
 owns(r, a, {owned: true, touched: true, complete: true});
 const count = r.s.writes; r.api.compose(legacy, encodeNativeDisplay);
 assert.equal(r.s.writes, count+1); assert.notDeepEqual(r.s.bytes, expected);
 r.api.compose(legacy, encodeNativeDisplay); assert.equal(r.s.writes, count+1);
});

test('O22 legacy effects exclude selected, cleanup and another legacy mutation until unwind', () => {
 const r = rig(), a = r.selection(); assert.equal(r.stage(a).commit(r.control), true);
 const firstLegacy = otherFrame(r, true, .07); r.api.compose(firstLegacy, encodeNativeDisplay);
 const expected = r.s.bytes.slice(), legacy = {...firstLegacy}, b = r.selection(undefined, otherFrame(r, false, .12)), next = r.stage(b);
 r.s.armed = true;
 r.s.onEffect = name => { if (name === 'pixels') {
  r.s.onEffect = null; const count = r.s.events.length;
  assert.equal(next.commit(r.control), false);
  assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), false);
  assert.equal(r.api.compose(otherFrame(r, false, .3), encodeNativeDisplay), undefined);
  assert.equal(r.s.events.length, count);
 }};
 r.api.compose(legacy, encodeNativeDisplay);
 assert.deepEqual(r.s.bytes, expected); assert.equal(r.api.state.skyOwner, 'atmospheric-preview');
 owns(r, b); assert.equal(next.commit(r.control), false);
 const count = r.s.writes; r.api.compose(legacy, encodeNativeDisplay); assert.equal(r.s.writes, count);
 assert.equal(r.stage(b).commit(r.control), true);
 owns(r, b, {owned: true, touched: true, complete: true});
});

for (const operation of ['withdraw', 'retire']) for (const throws of [false, true])
 test('O23 '+operation+' hide '+(throws?'throw':'success')+' excludes nested legacy output', () => {
 const r = rig(), a = r.selection(), legacy = otherFrame(r, true, .2), thrown = Symbol('hide');
 assert.equal(r.stage(a).commit(r.control), true); r.s.armed = true;
 r.s.onEffect = name => { if (name === 'visibility') {
  r.s.onEffect = null; const count = r.s.events.length;
  assert.equal(r.api.compose(legacy, encodeNativeDisplay), undefined); assert.equal(r.s.events.length, count);
 }};
 if (throws) { r.s.throwOn = 'visibility'; r.s.error = thrown; }
 const run = () => operation === 'withdraw' ? r.api.withdrawComposition(a, cleanupControl(r)) : r.api.retireComposition(a, null, cleanupControl(r));
 if (throws) assert.throws(run, e => e === thrown); else assert.equal(run(), true);
 assert.deepEqual(r.s.events.map(e => e.name), ['visibility']);
 owns(r, a, throws ? {owned: true, touched: true} : {touched: true, retired: true});
 r.s.throwOn = null; const count = r.s.writes;
 r.api.compose(legacy, encodeNativeDisplay); assert.equal(r.s.writes, count+1); assert.equal(r.s.canvas.style.visibility, 'visible');
});

for (const site of ['getter', 'body']) test('O24 fresh legacy identity detects L2 installed during selected control '+site, () => {
 const r = rig(), l1 = otherFrame(r, false, .04), l2 = otherFrame(r, false, .14);
 r.api.compose(l1, encodeNativeDisplay);
 const a = r.selection(), stage = r.stage(a); let bytes, writes;
 const publish = () => { r.api.compose(l2, encodeNativeDisplay); bytes = r.s.bytes.slice(); writes = r.s.writes; };
 const control = {get write() {
  if (site === 'getter') publish();
  return function(effect) { assert.equal(this, control); if (site === 'body') publish(); effect(); return true; };
 }};
 assert.equal(stage.commit(control), false);
 assert.deepEqual(r.s.bytes, bytes); assert.equal(r.s.writes, writes); owns(r, a);
 r.api.compose(l2, encodeNativeDisplay); assert.equal(r.s.writes, writes, 'L2 cache still describes the actual surviving bytes');
 const fresh = r.stage(a);
 assert.equal(fresh.commit({get write() {
  r.api.compose(l2, encodeNativeDisplay);
  assert.equal(r.s.writes, writes, 'an unchanged legacy cache hit did not enter a mutation');
  return effect => { effect(); return true; };
 }}), true, 'an unchanged legacy cache hit preserves the existing attempt identity');
 owns(r, a, {owned: true, touched: true, complete: true});
});

for (const writer of ['selected', 'legacy']) test('O25 '+writer+' final timing reentry cannot overwrite completed successor metadata or clearFor label', () => {
 const r = rig(), af = otherFrame(r, true, .01), bf = otherFrame(r, false, .12);
 const a = r.selection(undefined, af), b = r.selection(undefined, bf), astage = r.stage(a), bstage = r.stage(b);
 let metadata, bytes;
 const publishB = () => {
  r.s.now = 17; assert.equal(bstage.commit(r.control), true);
  metadata = r.api.state; bytes = r.s.bytes.slice(); return 999;
 };
 r.s.armed = true;
 if (writer === 'selected') assert.equal(astage.commit(afterVisibleGuard(r, publishB)), false);
 else {
  r.s.onEffect = name => { if (name === 'visibility') {
   r.s.onEffect = null; r.s.onNow = () => { r.s.onNow = null; return publishB(); };
  }};
  assert.equal(r.api.compose(af, encodeNativeDisplay), undefined);
 }
 assert.deepEqual(r.s.bytes, bytes); assert.deepEqual({...r.api.state}, {...metadata});
 assert.equal(metadata.renders, 1); assert.equal(metadata.totalMs, 17); assert.equal(metadata.maxMs, 17);
 assert.equal(metadata.skyOwner, 'refined-sky');
 owns(r, b, {owned: true, touched: true, complete: true});
 assert.equal(r.api.clearFor('atmospheric-preview'), false); assert.equal(r.s.canvas.style.visibility, 'visible');
 const count = r.s.writes; assert.equal(r.stage(b).commit(r.control), true); assert.equal(r.s.writes, count);
 assert.equal(r.api.state.skips, 1);
});

for (const action of ['clear', 'adopt', 'dispose']) test('O26 final timing '+action+' prevents stale publication metadata and completion', () => {
 const r = rig(), a = r.selection(), stage = r.stage(a); r.s.armed = true;
 assert.equal(stage.commit(afterVisibleGuard(r, () => {
  if (action === 'adopt') r.api.adopt(material()); else r.api[action](); return 22;
 })), false);
 assert.equal(r.api.state.renders, 0); assert.equal(r.api.state.totalMs, 0); assert.equal(r.api.state.maxMs, 0);
 assert.equal(r.api.state.skyOwner, undefined);
 assert.equal(r.receipts.get(a).detail.current(), false, 'the original capture remains revoked');
 owns(r, a, action === 'adopt' ? {owned: true, touched: true} : {touched: true, retired: true});
 assert.equal(r.s.canvas.style.visibility, action === 'adopt' ? 'visible' : 'hidden');
 if (action === 'dispose') assert.equal(r.s.canvas.removed, true);
 if (action === 'adopt') assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), true);
});

test('O27 final timing throw precedes every publication assignment and preserves exact exception identity', () => {
 const r = rig(), a = r.selection(), stage = r.stage(a), thrown = Symbol('timing'); r.s.armed = true;
 assert.throws(() => stage.commit(afterVisibleGuard(r, () => { throw thrown; })), e => e === thrown);
 owns(r, a, {owned: true, touched: true}); assert.equal(r.s.canvas.style.visibility, 'visible');
 assert.equal(r.api.state.renders, 0); assert.equal(r.api.state.totalMs, 0); assert.equal(r.api.state.maxMs, 0);
 assert.equal(r.api.state.skyOwner, undefined);
 assert.equal(r.api.withdrawComposition(a, cleanupControl(r)), true);
});

test('O27 publication uses captured mode without a late caller preview getter', () => {
 const r = rig(), frame = otherFrame(r, true), a = r.selection(undefined, frame); let late = false;
 Object.defineProperty(frame, 'preview', {get() { if (late) throw new Error('late preview read'); return true; }});
 const stage = r.stage(a); r.s.armed = true;
 const control = {write(effect) {
  const result = r.control.write(effect);
  if (result === true && r.s.events.at(-1)?.name === 'visibility') late = true;
  return result;
 }};
 assert.equal(stage.commit(control), true);
 owns(r, a, {owned: true, touched: true, complete: true}); assert.equal(r.api.state.skyOwner, 'atmospheric-preview');
});
