// AUTHOR RERUN of retained reviewer discriminators against V2; not a new independent review.
// Only the two candidate identity pins below differ from the frozen original program.
// Independent reviewer controls for the immutable composition-contract-v1.
// Simulated DOM/canvas and extracted producer predicates; not native evidence.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const [root, proposal] = process.argv.slice(2);
if (!root || !proposal) throw new Error('Exact source and immutable proposal roots required');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const candidate = fs.readFileSync(proposal + '/proposed/moon/src/moon-detail.mjs', 'utf8');
const producer = fs.readFileSync(proposal + '/moon-producer-adapter.snippet.js', 'utf8');
const native = fs.readFileSync(root + '/moon/src/moon-native.mjs', 'utf8');
const precision = fs.readFileSync(root + '/moon/src/moon-precision.mjs', 'utf8');
assert.equal(hash(candidate), '6eb55cfa74c6abc0f18f7c37eb272a7368c13680581fe94fafd23b06b9cdae9b');
assert.equal(hash(producer), '759e40b47d1b31e150e3dc1389bbe344106e9da13dfa810b60eccfe4c93908b5');
assert.equal(hash(native), 'ab635bb82c62985f851c7fc55360668b659b24945dadc51344dc5626c93f03b8');
const {nativeCloudChannel, validateNativeRGBA} = await import(pathToFileURL(root + '/real-sky/native-cloud-transfer.mjs'));
const {encodeNativeDisplay} = await import(pathToFileURL(root + '/real-sky/native-host.mjs'));

const cases = [];
function control(id, title, fn) {
  const evidence = {};
  try {
    fn(evidence);
    cases.push({id, title, status: 'PASS_BOUNDED_CONTROL', evidence});
  } catch (error) {
    cases.push({id, title, status: 'FAIL_REQUIREMENT', evidence,
      error: {name: error.name, message: error.message, actual: error.actual, expected: error.expected}});
  }
}

function material() {
  const size = 20;
  const coverage = new Float64Array(size * size);
  const linear = new Float64Array(size * size * 3);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x;
    const a = Math.max(0, Math.min(1, 9.5 - Math.hypot(x - 9.5, y - 9.5)));
    coverage[i] = a;
    for (let k = 0; k < 3; k++) linear[3 * i + k] = a * (.06 + .002 * x + .001 * y + .01 * k);
  }
  return {identity: 'reviewer-material', size, extent: 1, coverage, linear};
}
function field(level, n = 12 * 16 * 3) {
  return Float64Array.from({length: n}, (_, i) => level * (1 + (i % 23) / 50));
}
function frame(level = 1) {
  return {preview: false, current: () => true, raster: {
    width: 12, height: 16, effectiveExposure: 12,
    skyBackgroundLinear: field(.007 * level),
    stellarLinear: field(.003 * level), diffusePhysicalLinear: field(.002 * level)
  }};
}
function rig() {
  const state = {revision: 0, opacity: .85, up: 1, dpr: 1,
    bounds: {left: 0, top: 0, width: 325, height: 530},
    writes: 0, placements: 0, liveSurfaceReads: 0, pixels: null,
    failAfterPut: false, width: 0, height: 0};
  const classes = new Set(['moon-ready', 'real-sky-composed']);
  const sky = {after(canvas) { state.placements++; canvas.previousSibling = sky; canvas.isConnected = true; }};
  const card = {offsetWidth: 325, offsetHeight: 530, clientLeft: 0, clientTop: 0,
    getBoundingClientRect: () => ({...state.bounds}),
    classList: {contains: name => classes.has(name)}, querySelector: () => sky,
    prepend(canvas) { state.placements++; canvas.isConnected = true; }};
  const photo = {getScreenCTM: () => ({a: 1, b: 0, c: 0, d: 1, e: 0, f: 0}),
    getAttribute: name => ({x: 238.25, y: 43.75, width: 63, height: 63})[name]};
  const group = {}, features = {}, disc = {classList: {contains: () => true}};
  const base = {getBoundingClientRect: () => ({...state.bounds})};
  const nodes = {'.c': card, '.mphoto': photo, '.moon': group, '.mfeatures': features,
    '.moon-mask-disc': disc, '.real-sky-canvas': base, '.real-sky-preview': base};
  let created = 0;
  const document = {
    querySelector: name => nodes[name] ?? null,
    createElement(name) {
      assert.equal(name, 'canvas');
      const main = created++ === 0;
      let width = 0, height = 0;
      const context = {
        resetTransform() {}, clearRect() {}, drawImage() {}, fillRect() {},
        createLinearGradient: () => ({addColorStop() {}}),
        getImageData: (_x, _y, w, h) => ({data: new Uint8ClampedArray(w * h * 4)}),
        putImageData(image) {
          if (!main) return;
          state.writes++;
          state.pixels = new Uint8ClampedArray(image.data);
          state.width = image.width; state.height = image.height;
          // Unlike the author's earlier throw-before-write fixture, this has
          // already changed the simulated visible framebuffer when it throws.
          if (state.failAfterPut) { state.failAfterPut = false; throw new Error('reviewer failure AFTER visible put'); }
        }
      };
      return {style: {}, isConnected: false, setAttribute() {}, remove() { this.isConnected = false; },
        get width() { return width; }, set width(value) { width = value; if (main) state.pixels = null; },
        get height() { return height; }, set height(value) { height = value; if (main) state.pixels = null; },
        getContext: () => context};
    }
  };
  const context = {document, performance, Float64Array, Uint8Array, Uint8ClampedArray,
    ImageData: class { constructor(data, width, height) { Object.assign(this, {data, width, height}); } },
    nativeCloudChannel, validateNativeRGBA,
    getComputedStyle: node => ({opacity: node === group ? state.opacity : 1, filter: 'none'}),
    get devicePixelRatio() { return state.dpr; },
    window: {SalahMoonRuntime: {surface() { state.liveSurfaceReads++; return true; },
      get presentationUp() { return state.up; }}}};
  const api = vm.runInNewContext(candidate + '\nstartMoonDetail();', context);
  api.adopt(material());
  return {state, api, base};
}
function select(owner, f, cloud = [61, 84, 117, 55]) {
  const revision = owner.state.revision;
  const current = () => owner.state.revision === revision;
  const moon = owner.api.captureComposition({canvas: owner.base, bounds: {...owner.state.bounds}, up: owner.state.up, current});
  assert(moon);
  const cloudCopy = Uint8ClampedArray.from(cloud);
  const selection = Object.freeze({schema: 'native-composition-selection/1', frame: f,
    canvas: owner.base, moon, current, cloudFactor: 1,
    cloud: Object.freeze({sampleRaw({width, height}) {
      const bytes = new Uint8ClampedArray(width * height * 4);
      for (let i = 0; i < width * height; i++) bytes.set(cloudCopy, i * 4);
      return bytes;
    }})});
  return {selection, stage: () => owner.api.compose(f, encodeNativeDisplay, selection)};
}
const pixelHash = owner => owner.state.pixels ? hash(owner.state.pixels) : null;
function oracle(f, cloud) {
  const owner = rig(); const stage = select(owner, f, cloud).stage();
  assert(stage); assert.equal(stage.commit(), true);
  return pixelHash(owner);
}
for (const [variant, change] of [
  ['raster-object', f => { f.raster = frame(4).raster; }],
  ['sky-field-reference', f => { f.raster.skyBackgroundLinear = field(.07); }]
]) for (const warm of ['prepared', 'visible']) {
  control(`CACHE-${variant}-${warm}`, `Fresh selection after ${variant} replacement rejects stale ${warm} cache`, evidence => {
    const owner = rig(), f = frame();
    const old = select(owner, f).stage(); assert(old);
    if (warm === 'visible') assert.equal(old.commit(), true);
    evidence.beforeHash = pixelHash(owner);
    change(f); owner.state.revision++;
    // The producer revokes the old receipt. No typed-array element is mutated.
    evidence.oldStageCurrent = old.current(); assert.equal(evidence.oldStageCurrent, false);
    const fresh = select(owner, f).stage(); assert(fresh);
    evidence.freshStageCurrent = fresh.current(); assert.equal(evidence.freshStageCurrent, true);
    evidence.freshCommit = fresh.commit(); assert.equal(evidence.freshCommit, true);
    evidence.actualHash = pixelHash(owner); evidence.expectedHash = oracle(f);
    evidence.writes = owner.state.writes; evidence.skips = owner.api.state.skips;
    assert.equal(evidence.actualHash, evidence.expectedHash, 'A fresh current selection must match a fresh-instance join of its current fields');
  });
}
control('CACHE-new-frame-positive', 'A new frame identity recomputes the changed atmosphere', evidence => {
  const owner = rig(); assert(select(owner, frame()).stage().commit());
  owner.state.revision++; const next = frame(4);
  assert(select(owner, next).stage().commit());
  evidence.actualHash = pixelHash(owner); evidence.expectedHash = oracle(next);
  assert.equal(evidence.actualHash, evidence.expectedHash);
});
control('CACHE-exposure-positive', 'Exposure replacement enters a distinct prepared key', evidence => {
  const owner = rig(), f = frame(); select(owner, f).stage();
  owner.state.revision++; f.raster.effectiveExposure = 19;
  assert(select(owner, f).stage().commit());
  evidence.actualHash = pixelHash(owner); evidence.expectedHash = oracle(f);
  assert.equal(evidence.actualHash, evidence.expectedHash);
});
control('PARTIAL-write-restore-positive', 'A selected put which changes bytes then throws revokes cached A and permits exact eligible restoration', evidence => {
  const owner = rig(), f = frame(), old = select(owner, f);
  assert(old.stage().commit()); const originalHash = pixelHash(owner);
  const cachedA = old.stage(); const next = select(owner, f, [221, 22, 33, 211]).stage();
  owner.state.failAfterPut = true;
  assert.throws(() => next.commit(), /AFTER visible put/);
  evidence.damagedHash = pixelHash(owner); evidence.originalHash = originalHash;
  assert.notEqual(evidence.damagedHash, originalHash);
  evidence.failedStageSecondCommit = next.commit(); assert.equal(evidence.failedStageSecondCommit, false);
  evidence.cachedAStillCurrent = cachedA.current(); assert.equal(evidence.cachedAStillCurrent, false);
  assert.equal(cachedA.commit(), false);
  const restored = old.stage(); assert(restored); assert(restored.commit());
  evidence.restoredHash = pixelHash(owner); evidence.writes = owner.state.writes;
  assert.equal(evidence.restoredHash, originalHash); assert.equal(evidence.writes, 3);
  assert.equal(restored.commit(), false);
});

function exactLine(prefix) {
  const lines = native.split('\n').filter(line => line.startsWith(prefix));
  assert.equal(lines.length, 1, `one exact source line for ${prefix}`); return lines[0];
}
function exactSlice(start, stop) {
  const a = native.indexOf(start), b = native.indexOf(stop, a + start.length);
  assert(a >= 0 && b > a); assert.equal(native.indexOf(start, a + 1), -1);
  return native.slice(a, b);
}
const producerHelpers = [precision,
  exactLine(' const admitted='), exactSlice(' function capture(withGeometry=true){', '\n const key='),
  exactLine(' const scope='), exactLine(' const phaseDrift='), exactLine(' const phaseError='),
  exactLine(' const clockDiscontinuous='), exactLine(' const sameScope='),
  exactLine(' const matches='), exactLine(' const presentableAt=')].join('\n');
function presenterRig() {
  const state = {now: 100, nativeReads: 0, presentCalls: 0, presentationCalls: 0, syncCalls: 0,
    scene: {utcMs: 1000000, generation: 0, sceneIdentity: 'fixed-native-location-wall', fraction: .2,
      waxing: true, up: 0, dpr: 1, timeScale: 1, paused: false,
      presentationReady: true, initialWarranted: false}};
  const document = {hidden: false, querySelector: () => ({getBoundingClientRect: () => ({width: 64, height: 64})})};
  const context = {state, document, performance: {now: () => state.now},
    window: {SalahMoonHost: {capture() { state.nativeReads++; return {...state.scene}; }}}};
  const source = `
    let retired=false,disposed=false,accepted=null,waitingPreview=null,epoch=0,nativeRead=null;
    let profileMode='calendar',referenceScene=null,clock={utcMs:state.scene.utcMs,now:state.now,rate:1};
    ${producerHelpers}
    // Only acting operations are controlled. Admission/capture/scope and all
    // original record-currentness helpers above are exact source text.
    function presentForCompose(){state.presentCalls++;}
    function presentation(s){state.presentationCalls++;return matches(accepted,s);}
    function syncTexture(){state.syncCalls++;}
    const inner={captureComposition(){return null;}},canvas={fixtureNativeBacking:true};
    const wrapper={${producer}};
    ({capture:()=>wrapper.captureComposition({}),
      invalidate(){epoch++;},
      accept(){const s=capture();accepted={epoch,scope:scope(s),scene:{mode:'calendar-canonical',fraction:s.fraction,leadDirection:0}};},
      snapshot(){return {epoch,accepted:!!accepted,waiting:!!waitingPreview};}});
  `;
  const api = vm.runInNewContext(source, context);
  return {state, document, api};
}
control('ABSENT-epoch', 'Unavailable capture is irrevocably invalid after a runtime epoch change with null records', evidence => {
  const owner = presenterRig(), capture = owner.api.capture(); assert.equal(capture.mode, 'unavailable');
  assert.equal(capture.current(), true); evidence.before = owner.api.snapshot();
  owner.api.invalidate(); evidence.after = owner.api.snapshot();
  evidence.currentAfterEpoch = capture.current(); assert.equal(evidence.currentAfterEpoch, false);
});
control('ABSENT-clock', 'Unavailable capture refuses original-clock discontinuity before the next producer poll', evidence => {
  const owner = presenterRig(), capture = owner.api.capture(); assert.equal(capture.mode, 'unavailable');
  owner.state.scene.utcMs += 2000;
  evidence.currentAfterJump = capture.current(); assert.equal(evidence.currentAfterJump, false);
});
control('ABSENT-native-admission', 'A day/unwarranted absence is re-prepared when the native scene first warrants Moon presence', evidence => {
  const owner = presenterRig(), capture = owner.api.capture(); assert.equal(capture.mode, 'unavailable');
  owner.state.scene.initialWarranted = true;
  evidence.currentAfterWarrant = capture.current(); assert.equal(evidence.currentAfterWarrant, false);
});
control('NATIVE-epoch-positive', 'Current native record uses the real matches epoch guard', evidence => {
  const owner = presenterRig(); owner.api.accept();
  const capture = owner.api.capture(); assert.equal(capture.mode, 'native'); assert.equal(capture.current(), true);
  owner.api.invalidate(); evidence.currentAfterEpoch = capture.current(); assert.equal(evidence.currentAfterEpoch, false);
});
control('ABSENT-pure-and-up-positive', 'Unavailable observational guards call no controlled producer and reject changed up', evidence => {
  const owner = presenterRig(), capture = owner.api.capture();
  const before = [owner.state.presentCalls, owner.state.presentationCalls, owner.state.syncCalls];
  for (let i = 0; i < 5; i++) assert.equal(capture.current(), true);
  const after = [owner.state.presentCalls, owner.state.presentationCalls, owner.state.syncCalls];
  evidence.producerCountersBefore = before; evidence.producerCountersAfter = after;
  assert.deepEqual(after, before);
  owner.state.scene.up = .1; assert.equal(capture.current(), false);
});

const failures = cases.filter(item => item.status === 'FAIL_REQUIREMENT').length;
console.log(JSON.stringify({schema: 'moon-composition-independent-controls/1',
  status: failures ? 'GAP_REPRODUCED_BOUNDED_CONTROLS' : 'PASS_BOUNDED_CONTROLS_ONLY',
  candidateSha256: hash(candidate), producerSnippetSha256: hash(producer),
  nativeSourceSha256: hash(native), precisionSourceSha256: hash(precision),
  producerHelperTextSha256: hash(producerHelpers), counts: {total: cases.length, passed: cases.length - failures, failed: failures},
  cases, limitations: 'No browser, actual Canvas filter/transform, native producer publication, terrain-worker, complete transaction, physical, visual, human, or performance qualification. Fresh-instance oracles isolate cache history, not numerical-model correctness. Acting producer operations are controlled in the snippet fixture; the imported admission/capture/scope/matches helpers are exact source.'}, null, 2));
process.exitCode = failures ? 1 : 0;
