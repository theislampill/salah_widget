import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import vm from 'node:vm';
import * as cloudTransfer from '../../real-sky/native-cloud-transfer.mjs';

const implementation = await import('../../real-sky/native-measurement.mjs').catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND') return {};
  throw error;
});

function collect({capacity, startedAt = 100} = {}) {
  assert.equal(typeof implementation.createNativeMeasurement, 'function', 'measurement collector exists');
  let now = startedAt;
  const tap = implementation.createNativeMeasurement({now: () => now, capacity});
  const at = (ms, fn) => { now = ms; return fn(); };
  return {tap, at};
}

function record() {
  const {tap, at} = collect();
  tap.start();
  const compose = at(102, () => tap.begin('compose'));
  const capture = at(105, () => tap.begin('capture'));
  at(109, () => tap.end(capture));
  const solar = at(110, () => tap.begin('prepareSolarMask'));
  at(118, () => tap.end(solar));
  at(121, () => tap.end(compose));
  const next = at(124, () => tap.begin('compose'));
  at(128, () => tap.end(next));
  return at(150, () => tap.finish());
}

test('fresh exact-source durations include repeated compose calls and count nested active time once', () => {
  const receipt = record();
  const result = implementation.summarizeNativeMeasurement(receipt);
  assert.equal(result?.durationMs, 50);
  assert.equal(result.busyMs, 23);
  assert.equal(result.busyFraction, 0.46);
  assert.deepEqual(result.phases.compose, {count: 2, p50Ms: 4, p95Ms: 19, maxMs: 19});
  assert.deepEqual(result.phases.capture, {count: 1, p50Ms: 4, p95Ms: 4, maxMs: 4});
  assert.deepEqual(result.phases.prepareSolarMask, {count: 1, p50Ms: 8, p95Ms: 8, maxMs: 8});
  assert.deepEqual(result.phases.toDataURL, {count: 0, p50Ms: null, p95Ms: null, maxMs: null});
});

test('copied diagnostic reads and new windows preserve independent observations', () => {
  const {tap, at} = collect();
  assert.equal(tap.begin('compose'), null, 'idle does not allocate a measurement span');
  tap.start();
  const span = at(101, () => tap.begin('compose'));
  assert.deepEqual(tap.read(), tap.read());
  assert.equal(tap.read().openSpans, 1);
  at(111, () => tap.end(span));
  const changed = tap.read();
  changed.events[0].endMs = 990;
  changed.counts.compose = 99;
  const result = at(120, () => tap.finish());
  assert.equal(implementation.summarizeNativeMeasurement(result).phases.compose.maxMs, 10);
  tap.start();
  assert.equal(tap.read().started, 0);
  assert.equal(result.started, 1);
});

test('missing, duplicate, partial or mismatched spans cannot produce timing metrics', () => {
  const fact = record();
  for (const corrupt of [
    r => { r.events.pop(); },
    r => { r.events[0] = {...r.events[1]}; },
    r => { delete r.events[0].endMs; },
    r => { r.events[0].phase = 'compose'; },
    r => { r.events[0].parentId = null; },
    r => { r.events[0].endMs = r.endMs + 1; },
    r => { r.openSpans = 1; },
    r => { r.state = 'recording'; },
    r => { r.counts.compose--; },
  ]) {
    const changed = structuredClone(fact);
    corrupt(changed);
    assert.throws(() => implementation.summarizeNativeMeasurement(changed), /measurement/);
  }
});

test('capacity or open/invalid spans are explicit and prevent qualification', () => {
  const limited = collect({capacity: 1});
  limited.tap.start();
  for (let index = 0; index < 2; index++) {
    const span = limited.at(101 + 2 * index, () => limited.tap.begin('compose'));
    limited.at(102 + 2 * index, () => limited.tap.end(span));
  }
  const lost = limited.at(110, () => limited.tap.finish());
  assert.equal(lost.lostEvents, 1);
  assert.throws(() => implementation.summarizeNativeMeasurement(lost), /measurement/);

  const unfinished = collect();
  unfinished.tap.start();
  unfinished.at(101, () => unfinished.tap.begin('compose'));
  assert.throws(() => implementation.summarizeNativeMeasurement(unfinished.at(110, () => unfinished.tap.finish())), /measurement/);

  const invalid = collect();
  invalid.tap.start();
  const span = invalid.at(105, () => invalid.tap.begin('compose'));
  invalid.at(104, () => invalid.tap.end(span));
  assert.throws(() => implementation.summarizeNativeMeasurement(invalid.at(110, () => invalid.tap.finish())), /measurement/);
});

test('measurement imports disabled without the explicit pre-navigation flag', () => {
  assert.equal(implementation.nativeMeasurement, null);
  assert.equal(globalThis.SalahNativeMeasurement, undefined);
});

test('preview and refined bundles share the opted-in diagnostic window', async () => {
  globalThis.__salahNativeMeasurementEnabled = true;
  try {
    const preview = await import('../../real-sky/native-measurement.mjs?preview');
    const api = globalThis.SalahNativeMeasurement;
    const windowId = api.start();
    const refined = await import('../../real-sky/native-measurement.mjs?refined');
    assert.equal(globalThis.SalahNativeMeasurement, api);
    const compose = refined.beginNativeMeasurement('compose');
    const previewCapture = preview.beginNativeMeasurement('capture');
    preview.endNativeMeasurement(previewCapture);
    refined.endNativeMeasurement(compose);
    const receipt = api.finish();
    const metrics = refined.summarizeNativeMeasurement(receipt, {expectedWindowId: windowId});
    assert.equal(metrics.phases.compose.count, 1);
    assert.equal(metrics.phases.capture.count, 1);
    assert.throws(() => refined.summarizeNativeMeasurement(receipt,{expectedWindowId:windowId+1}), /window identity/);
  } finally {
    delete globalThis.__salahNativeMeasurementEnabled;
    delete globalThis.SalahNativeMeasurement;
    delete globalThis[Symbol.for('salah.native.measurement')];
  }
});

test('a diagnostic clock fault cannot replace the original product exception', () => {
  let now = 0, clockFault = false;
  const tap = implementation.createNativeMeasurement({now: () => {
    if (clockFault) throw new Error('diagnostic clock fault');
    return now++;
  }});
  const original = new Error('original exception');
  tap.start();
  assert.throws(() => {
    const span = tap.begin('compose');
    try {
      clockFault = true;
      throw original;
    } finally {
      tap.end(span);
    }
  }, error => error === original);
  clockFault = false;
  const receipt = tap.finish();
  assert.equal(receipt.invalidEvents, 1);
  assert.throws(() => implementation.summarizeNativeMeasurement(receipt), /measurement/);
});

const measurementSource=fs.readFileSync(new URL('../../real-sky/native-measurement.mjs',import.meta.url),'utf8');
const captureSource=fs.readFileSync(new URL('../../real-sky/native-composition.mjs',import.meta.url),'utf8');
function actualCapture(source=captureSource){
 let clock=0,created=0,encodeThrows=false;
 const originalError=new Error('controlled encoding failure');
 function canvas(){
  const number=++created;
  const context={resetTransform(){},clearRect(){},fillRect(){},putImageData(){},
   getImageData(x,y,w,h){const data=new Uint8ClampedArray(w*h*4);if(number===1)data[3]=64;return {data};}};
  return {width:325,height:530,getContext:()=>context,toDataURL(){if(encodeThrows)throw originalError;return 'data:image/png;base64,AA==';}};
 }
 const scope={...cloudTransfer,Uint8ClampedArray,Float64Array,Uint8Array,structuredClone,performance:{now:()=>++clock},
  __salahNativeMeasurementEnabled:true,document:{createElement:canvas,querySelector:()=>null},
  window:{SalahNativeSkyHost:{reconcileClouds:()=>({generation:1}),lunarSurface:()=>null}},
  ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height});}},getComputedStyle:()=>({visibility:'hidden'})};
 const realm=vm.createContext(scope),plain=s=>s.replace(/^import .*?;\s*$/gm,'').replace(/\bexport (?=(?:const|let|function|class|async function)\b)/g,'');
 vm.runInContext(plain(measurementSource)+'\n'+plain(source)+'\nglobalThis.Capture=NativeForegroundCapture;',realm);
 const api=scope.SalahNativeMeasurement;
 api.start();
 const owner=new scope.Capture({getBoundingClientRect:()=>({left:0,top:0,width:325,height:530})});
 assert.equal(api.read().invalidEvents,0,'construction must not create an unknown measurement phase');
 const first=owner.capture(2),second=owner.capture(2);
 assert.deepEqual(first,second,'observational wrappers preserve captured bytes and provenance');
 assert.equal(owner.prepareSolarMask(first.cloudRGBA,2),'url("data:image/png;base64,AA==")');
 const before=api.read();assert.deepEqual(api.read(),before);
 encodeThrows=true;
 assert.throws(()=>owner.prepareSolarMask(first.cloudRGBA,2),error=>error===originalError);
 const result=api.finish();
 assert.equal(result.invalidEvents,0);assert.equal(result.openSpans,0);
 assert.equal(result.counts.capture,2,'each actual capture is observed');
 assert.equal(result.counts.prepareSolarMask,2,'success and thrown preparation are both observed');
 assert.equal(result.counts.toDataURL,2,'each actual encoding call is observed');
 assert.equal(result.started,result.completed);
 return result;
}

test('actual foreground methods count captures, solar preparation and thrown encodes without changing bytes',()=>{
 actualCapture();
});
test('removing a real foreground timing call cannot leave a qualified count',()=>{
 const from="beginNativeMeasurement('capture')";
 assert.equal(captureSource.split(from).length,2);
 assert.throws(()=>actualCapture(captureSource.replace(from,'null')),/each actual capture/);
});

const driverSource=fs.readFileSync(new URL('../../real-sky/native-scintillation.mjs',import.meta.url),'utf8');
function actualDriver(source=driverSource,enabled=true){
 let clock=0,calls=0,fault=false;
 const reports=[],scope={performance:{now:()=>++clock},__salahNativeMeasurementEnabled:enabled};
 const realm=vm.createContext(scope),plain=s=>s.replace(/^import .*?;\s*$/gm,'').replace(/\bexport (?=(?:const|let|function|class|async function)\b)/g,'');
 vm.runInContext(plain(measurementSource)+'\n'+plain(source)+'\nglobalThis.Driver=NativeScintillationDriver;',realm);
 // The real driver is exercised with a controlled layer; joined-host controls
 // separately prove active raster writes and standalone animation callbacks.
 const layer={context:null,modulated:false,geometryCache:null,state:{reason:null},
  holdsCanvasBytes:()=>false,prepare(value){this.context=value;},
  idle(){this.context=null;this.modulated=false;},withdraw(){this.context=null;this.modulated=false;},
  apply(snapshot){calls++;if(fault)throw Error('controlled layer failure');this.modulated=true;this.shown={utcMs:snapshot.utcMs,depth:1};}};
 const host={displayed:()=>null,context:()=>({}),targetKey:()=> 'target',sceneKey:()=> 'scene',report:r=>reports.push(r)};
 const driver=new scope.Driver(layer,host),api=scope.SalahNativeMeasurement;
 const snapshot={utcMs:1733011200000,timeScale:1,reducedMotion:false,paused:false,overlay:false};
 api?.start();
 const returned=[driver.run(snapshot,0,false),driver.run({...snapshot,reducedMotion:true},60,false)];
 fault=true;returned.push(driver.run(snapshot,120,false));
 const receipt=api?.finish();
 if(enabled){
  assert.equal(receipt.counts.scintillation,3,'every actual driver opportunity, early gate and caught fault is timed');
  assert.equal(receipt.started,receipt.completed);assert.equal(receipt.openSpans+receipt.invalidEvents+receipt.lostEvents,0);
  assert(receipt.events.every(e=>e.phase==='scintillation'&&e.parentId===null));
 }
 return {returned,calls,reports,modulated:layer.modulated};
}

test('actual scintillation driver records active, gated and failed opportunities without changing outcomes',()=>{
 assert.deepEqual(actualDriver(),actualDriver(driverSource,false));
});
test('removing the actual scintillation timing call is rejected by its call census',()=>{
 const from="beginNativeMeasurement('scintillation')";assert.equal(driverSource.split(from).length,2);
 assert.throws(()=>actualDriver(driverSource.replace(from,'null')),/every actual driver opportunity/);
});
