// AUTHOR V2 additional controls. The original12 reviewer cases run unchanged in retained-review-controls.mjs.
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
  state.behind = sky;
  const card = {offsetWidth: 325, offsetHeight: 530, clientLeft: 0, clientTop: 0,
    getBoundingClientRect: () => ({...state.bounds}),
    classList: {contains: name => classes.has(name)}, querySelector: () => state.behind,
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
      const style={};if(main)state.style=style;
      return {style, isConnected: false, setAttribute() {}, remove() { this.isConnected = false; },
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
  return {state, api, base, card};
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
    const inner={captureComposition(request){return state.allowDetail?Object.freeze({current:request.current}):null;}},canvas={fixtureNativeBacking:true};
    const wrapper={${producer}};
    ({capture:()=>wrapper.captureComposition({}),
      invalidate(){epoch++;},
      rebaseClock(){clock={utcMs:state.scene.utcMs,now:state.now,rate:state.scene.timeScale??1};},
      loseClock(){clock=null;},
      poisonClock(){clock.utcMs=NaN;},
      accept(){const s=capture();accepted={epoch,scope:scope(s),scene:{mode:'calendar-canonical',fraction:s.fraction,leadDirection:0}};},
      snapshot(){return {epoch,accepted:!!accepted,waiting:!!waitingPreview};}});
  `;
  const api = vm.runInNewContext(source, context);
  return {state, document, api};
}
// V2 additions: fresh immutable buffers, no mutation of any scientific array
// element. A fresh-instance oracle isolates stale cache history in each case.
for(const [variant,change] of [
 ['stellar-field',f=>{f.raster.stellarLinear=field(.12);}],
 ['diffuse-field',f=>{f.raster.diffusePhysicalLinear=field(.14);}],
 ['fallback-atmosphere',f=>{delete f.raster.skyBackgroundLinear;f.raster.backgroundLinear=field(.08);}],
 ['raster-dimensions',f=>{f.raster.width=16;f.raster.height=12;}]
])for(const warm of ['prepared','visible']){
 control(`V2-CACHE-${variant}-${warm}`,`New ${variant} payload recomputes the ${warm} cache`,evidence=>{
  const owner=rig(),f=frame(),before=oracle(f),old=select(owner,f).stage();assert(old);
  if(warm==='visible')assert(old.commit());
  change(f);owner.state.revision++;assert.equal(old.current(),false);
  const next=select(owner,f).stage();assert(next);assert(next.commit());
  evidence.beforeHash=before;evidence.actualHash=pixelHash(owner);evidence.expectedHash=oracle(f);
  assert.notEqual(evidence.expectedHash,before,'Control must change the fresh oracle output');
  assert.equal(evidence.actualHash,evidence.expectedHash);
 });
}
for(const warm of ['prepared','visible']){
 control(`V2-CACHE-encoder-${warm}`,`A different encoding owner cannot reuse the ${warm} bytes`,evidence=>{
  const owner=rig(),f=frame(),old=select(owner,f).stage();assert(old);if(warm==='visible')assert(old.commit());
  owner.state.revision++;
  const encode=(linear,exposure)=>{const bytes=encodeNativeDisplay(linear,exposure);for(let i=0;i<bytes.length;i+=4)bytes[i]=255-bytes[i];return bytes;};
  const selected=select(owner,f),next=owner.api.compose(f,encode,selected.selection);assert(next);assert(next.commit());
  const fresh=rig(),selectedFresh=select(fresh,f);assert(fresh.api.compose(f,encode,selectedFresh.selection).commit());
  evidence.actualHash=pixelHash(owner);evidence.expectedHash=pixelHash(fresh);assert.equal(evidence.actualHash,evidence.expectedHash);assert.notEqual(evidence.actualHash,oracle(f));
 });
}
control('V2-CACHE-preview-mode','A fresh valid preview mode replaces the visible owner classification',evidence=>{
 const owner=rig(),f=frame();assert(select(owner,f).stage().commit());assert.equal(owner.api.state.skyOwner,'refined-sky');
 owner.state.revision++;f.preview=true;assert(select(owner,f).stage().commit());
 evidence.skyOwner=owner.api.state.skyOwner;evidence.writes=owner.state.writes;assert.equal(evidence.skyOwner,'atmospheric-preview');assert.equal(evidence.writes,2);
});
control('V2-CACHE-selected-destination','Equal bounds do not merge different selected destination owners',evidence=>{
 const owner=rig(),f=frame();assert(select(owner,f).stage().commit());owner.state.revision++;
 owner.base={getBoundingClientRect:()=>({...owner.state.bounds})};assert(select(owner,f).stage().commit());
 evidence.writes=owner.state.writes;assert.equal(evidence.writes,2);assert.equal(pixelHash(owner),oracle(f));
});
control('V2-CACHE-placement-owner','A replaced behind-node invalidates the old stage and requires actual placement',evidence=>{
 const owner=rig(),f=frame();assert(select(owner,f).stage().commit());const old=select(owner,f).stage();assert(old);
 owner.state.behind={after(canvas){owner.state.placements++;canvas.previousSibling=this;canvas.isConnected=true;}};
 assert.equal(old.current(),false);owner.state.revision++;assert(select(owner,f).stage().commit());
 evidence.placements=owner.state.placements;evidence.writes=owner.state.writes;assert.equal(evidence.placements,2);assert.equal(evidence.writes,2);
});
control('V2-CACHE-containing-origin','A changed containing-block border updates placement even with equal sampled pixels',evidence=>{
 const owner=rig(),f=frame();assert(select(owner,f).stage().commit());const oldLeft=owner.state.style.left;
 owner.card.clientLeft=1;owner.state.revision++;assert(select(owner,f).stage().commit());
 const fresh=rig();fresh.card.clientLeft=1;assert(select(fresh,f).stage().commit());
 evidence.oldLeft=oldLeft;evidence.newLeft=owner.state.style.left;evidence.expectedLeft=fresh.state.style.left;
 assert.notEqual(evidence.newLeft,oldLeft);assert.equal(evidence.newLeft,evidence.expectedLeft);assert.equal(pixelHash(owner),pixelHash(fresh));assert.equal(owner.state.writes,2);
});
control('V2-CACHE-API-mode','Switching selected and legacy modes does not retain the other mode cache admission',evidence=>{
 const owner=rig(),f=frame();assert(select(owner,f,[0,0,0,0]).stage().commit());const before=owner.state.writes;
 owner.api.compose(f,encodeNativeDisplay);assert.equal(owner.state.writes,before+1);
 assert(select(owner,f,[0,0,0,0]).stage().commit());assert.equal(owner.state.writes,before+2);evidence.writes=owner.state.writes;
});
control('V2-CACHE-fresh-identical-receipt','Fresh eligible capture with identical payload still reuses the visible result',evidence=>{
 const owner=rig(),f=frame();assert(select(owner,f).stage().commit());owner.state.revision++;
 const next=select(owner,f).stage();assert(next);assert(next.commit());evidence.writes=owner.state.writes;evidence.skips=owner.api.state.skips;
 assert.equal(evidence.writes,1);assert.equal(evidence.skips,1);
});

control('V2-ABSENT-original-clock-after-rebase','A newer clock record cannot erase the capture original UTC discontinuity',evidence=>{
 const owner=presenterRig(),capture=owner.api.capture();assert.equal(capture.mode,'unavailable');owner.state.scene.utcMs+=2000;owner.api.rebaseClock();
 evidence.currentAfterRebase=capture.current();assert.equal(evidence.currentAfterRebase,false);
});
control('V2-ABSENT-continuous-clock-rebase','Ordinary progressing time and a continuous poll rebase retain original continuity',evidence=>{
 const owner=presenterRig(),capture=owner.api.capture();owner.state.now+=100;owner.state.scene.utcMs+=100;owner.api.rebaseClock();
 evidence.currentAfterRebase=capture.current();assert.equal(evidence.currentAfterRebase,true);
});
for(const jump of [1000,1001])control(`V2-ABSENT-clock-boundary-${jump}`,'Original owner1000ms continuity boundary stays unchanged',evidence=>{
 const owner=presenterRig(),capture=owner.api.capture();owner.state.scene.utcMs+=jump;evidence.current=capture.current();assert.equal(evidence.current,jump===1000);
});
for(const action of ['loseClock','poisonClock'])control(`V2-ABSENT-${action}`,'Unknown clock state cannot mint or retain a capture',evidence=>{
 const owner=presenterRig(),capture=owner.api.capture();owner.api[action]();assert.equal(capture.current(),false);assert.equal(owner.api.capture(),null);evidence.current=false;
});
for(const field of ['presentationReady','initialWarranted'])control(`V2-ABSENT-admission-${field}`,'The captured native absence admission must remain exact',evidence=>{
 const owner=presenterRig(),capture=owner.api.capture();owner.state.scene[field]=!owner.state.scene[field];assert.equal(capture.current(),false);
 owner.state.scene[field]=undefined;assert.equal(owner.api.capture(),null);evidence.originalAdmission=capture.nativeAdmission;evidence.unknownRejected=true;
});
control('V2-ABSENT-time-scale','A changed native rate rejects before its clock is polled again',evidence=>{
 const owner=presenterRig(),capture=owner.api.capture();owner.state.scene.timeScale=2;assert.equal(capture.current(),false);assert.equal(owner.api.capture(),null);evidence.rejected=true;
});
for(const mode of ['native','detail'])for(const mutation of ['epoch','clock','admission']){
 control(`V2-${mode.toUpperCase()}-${mutation}`,`Original ${mutation} guards also apply in ${mode} mode`,evidence=>{
  const owner=presenterRig();owner.api.accept();owner.state.allowDetail=mode==='detail';const capture=owner.api.capture();assert.equal(capture.mode,mode);assert(capture.current());
  if(mutation==='epoch')owner.api.invalidate();else if(mutation==='clock'){owner.state.scene.utcMs+=2000;owner.api.rebaseClock();}else owner.state.scene.initialWarranted=true;
  evidence.current=capture.current();assert.equal(evidence.current,false);
 });
}
control('V2-ABSENT-hidden-epoch-return','A same-scope null-to-null hide invalidation cannot revive the old token on return',evidence=>{
 const owner=presenterRig(),capture=owner.api.capture();owner.document.hidden=true;assert.equal(capture.current(),false);owner.api.invalidate();owner.document.hidden=false;assert.equal(capture.current(),false);
 const next=owner.api.capture();assert(next);assert(next.current());assert.notEqual(next.epoch,capture.epoch);evidence.oldEpoch=capture.epoch;evidence.newEpoch=next.epoch;
});

const failures = cases.filter(item => item.status === 'FAIL_REQUIREMENT').length;
console.log(JSON.stringify({schema: 'moon-composition-v2-author-additional-controls/1',
  status: failures ? 'GAP_REPRODUCED_BOUNDED_CONTROLS' : 'PASS_BOUNDED_CONTROLS_ONLY',
  candidateSha256: hash(candidate), producerSnippetSha256: hash(producer),
  nativeSourceSha256: hash(native), precisionSourceSha256: hash(precision),
  producerHelperTextSha256: hash(producerHelpers), counts: {total: cases.length, passed: cases.length - failures, failed: failures},
  cases, limitations: 'No browser, actual Canvas filter/transform, native producer publication, terrain-worker, complete transaction, physical, visual, human, or performance qualification. Fresh-instance oracles isolate cache history, not numerical-model correctness. Acting producer operations are controlled in the snippet fixture; the imported admission/capture/scope/matches helpers are exact source.'}, null, 2));
process.exitCode = failures ? 1 : 0;
