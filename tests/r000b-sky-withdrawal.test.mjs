import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {nativeJob,nativeResultCurrent,nativeSkyEaseAllowed} from '../real-sky/native-contract.mjs';
import {NativeSolarMaskPublication,nativeClearSolarMask} from '../real-sky/native-composition.mjs';
import {NativeDisplayedSky} from '../real-sky/native-displayed-state.mjs';

// Execute both authored withdrawal owners. This checks the publication/class
// contract; it is not a browser-pixel substitute. B16 retains its original frames.
const authored=name=>fs.readFileSync(new URL('../real-sky/'+name,import.meta.url),'utf8');
function region(source,start,end){
  const a=source.indexOf(start),b=source.indexOf(end,a);
  assert.ok(a>=0&&b>a,'authored withdrawal anchors');return source.slice(a,b);
}
const fullClear=region(authored('native-host.mjs'),' function clear(',' // Identity/age fences');
const previewSource=authored('native-preview-host.mjs');
const previewClear=region(previewSource,' function clear(',' function prepareForeground');
const previewFactFences=region(previewSource,' const publishable=',' function retireFirstPaint(');
const previewRetry=region(previewSource,' function retryPreview(',' function paintFailed(');
const previewFailure=region(previewSource,' function paintFailed(',' function rejectPreview(');
const previewUpdate=region(previewSource,' function update(',' function present(');
const initial=()=>({utcMs:1788806700016,lat:24.47,lon:39.61,heightM:0,
  generation:0,sceneIdentity:'24.47|39.61|Asia/Riyadh|wall',
  camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:null,
  lp:0,reducedMotion:false,units:'c',tz:'Asia/Riyadh',timeScale:1});
function fixture(current,{hasPreview=true,hasTerrain=true,detailOwner='refined-sky'}={}){
  const classes=new Set(['real-sky-composed','real-sky-preview-ready']);
  if(hasTerrain)classes.add('moon-ready');
  let detailVisible=hasTerrain,cloudReconciliations=0,previewUpdates=0,successorAttempts=0;
  // Explicit cloud-port double: these cases qualify sky ownership, not weather
  // eligibility or pixels. Receipt equality is exact, never an always-true guard.
  const receipt=Object.freeze({revision:1});
  const card={classList:{contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x)},style:{removeProperty(){}}};
  const host={capture:()=>current,reconcileClouds(){cloudReconciliations++;return receipt;},cloudsCurrent:r=>r===receipt};
  const window={SalahNativeSkyHost:host,SalahMoonDetail:{clear(){detailVisible=false;},get state(){return {skyOwner:detailOwner,visible:detailVisible};}}};
  const accepted=initial(),job=nativeJob(accepted,true),now=()=>Math.max(0,current.utcMs-accepted.utcMs),clock={now};
  const gas=Float64Array.of(.02,.02,.02),stellar=new Float64Array(3);
  const frame={job,utcMs:job.observer.utcMs,raster:{width:1,height:1,linear:gas,skyBackgroundLinear:gas,stellarLinear:stellar,effectiveExposure:24}};
  const display=new NativeDisplayedSky(window),lane=detailOwner==='atmospheric-preview'?'preview':'refined';
  const shown=display.offer(lane,frame,job,accepted,0);
  assert.equal(display.commit(lane,shown,job,{cloudRGBA:new Uint8ClampedArray(4),resource:nativeClearSolarMask,cloudAuthority:receipt,capturedAt:0},accepted,0),true);
  const preview={card,window,host,display,performance:clock,nativeResultCurrent,
    solarPublication:new NativeSolarMaskPublication(),pendingValue:hasPreview?frame:null,value:hasPreview?frame:null,
    previewFrame:hasPreview?{current:()=>display.admissible(shown,job,host.capture(false),now())}:null,
    shownPreview:hasPreview?{shown,value:frame,job}:null,baseBytes:null,awaiting:null,clearedReceipt:null,
    disposed:false,catalogueRevision:0,paintedCatalogueRevision:0,publicationReserveMs:5,
    status:{status:'ready',deadlineRetries:0,deadlineMisses:[]},retireFirstPaint(){},canvas:{style:{visibility:'visible'}},
    // Refined clear now offers the actual preview a same-task replacement.
    // These withdrawal rows contain an unavailable successor capture, so the
    // authored preview failure/awaiting-input owners must retire the old flag.
    // No fixture predicate decides currentness, retention or whether to clear.
    prepareForeground(){successorAttempts++;throw new Error('controlled unavailable preview successor');}};
  vm.createContext(preview);vm.runInContext(previewClear+'\n'+previewFactFences+'\n'+previewRetry+'\n'+previewFailure+'\n'+previewUpdate,preview);
  window.SalahSkyPreview={get frame(){return preview.previewFrame;},get state(){return preview.status;},clear:reason=>preview.clear(reason),update(){previewUpdates++;return preview.update();}};
  const full={card,window,host,display,performance:clock,snapshot:()=>host.capture(false),physical:true,nativeResultCurrent,nativeSkyEaseAllowed,
    solarPublication:new NativeSolarMaskPublication(),pendingJob:{job},frame,job,status:{},paintedFrame:shown,paintedJob:job,
    previousPresentation:{},previousSolarMask:null,previousSolarResource:null,previousMoonBottom:100,
    ctx:{clearRect(){}},canvas:{style:{visibility:'visible'}},publish(){}};
  vm.createContext(full);vm.runInContext(fullClear,full);
  return {classes,preview,full,display,get detailVisible(){return detailVisible;},get cloudReconciliations(){return cloudReconciliations;},
    get previewUpdates(){return previewUpdates;},get successorAttempts(){return successorAttempts;},withdraw(){
    const before=cloudReconciliations;full.clear('accepted weather changed');
    assert.ok(cloudReconciliations>before,'refined withdrawal reconciles native clouds before exposing their canvas');
    assert.equal(full.solarPublication.revision,1,'withdrawal cancels the previous solar publication');
    assert.equal(full.pendingJob,null,'withdrawal drops the pending refined job');
  }};
}

for(const [name,change,hasTerrain=true] of [
  ['ordinary wet recovery',s=>{s.weather={src:'model-current',temp:24,cloud:70,code:63};s.heightM=100;}],
  ['preview age exceeds its unchanged30-second bound',s=>{s.utcMs+=30001;}],
  ['invalid accepted target',s=>{s.lat=null;},false]
])test('refined withdrawal retires obsolete preview ownership: '+name,()=>{
  const current=initial();change(current);const h=fixture(current,{hasTerrain});
  assert.equal(h.preview.previewFrame.current(),false,'negative input reaches actual currentness predicate');
  h.withdraw();
  assert.equal(h.previewUpdates,1,'refined withdrawal gives the actual preview one handoff opportunity');
  assert.equal(h.preview.previewFrame,null,'the unavailable successor cannot preserve an obsolete preview frame');
  assert.equal(h.classes.has('real-sky-composed'),false);
  assert.equal(h.detailVisible,false,'obsolete refined atmosphere cannot remain on the Moon');
  assert.equal(h.classes.has('real-sky-preview-ready'),false,'invalid preview must not become the visible owner or hide the current SVG Moon');
  assert.equal(h.preview.canvas.style.visibility,'hidden');
  assert.equal(h.classes.has('moon-ready'),hasTerrain,'sky withdrawal neither invents nor revokes independent terrain authority');
});

test('withdrawal cannot expose a preview-ready flag without a corresponding frame',()=>{
  const h=fixture(initial(),{hasPreview:false});h.withdraw();
  assert.equal(h.previewUpdates,1);assert.equal(h.successorAttempts,1);
  assert.equal(h.classes.has('real-sky-preview-ready'),false);
});

for(const ageMs of [0,30000])test(`a current preview retains its own visible detail at age${ageMs} when refined sky withdraws`,()=>{
  const current=initial();current.utcMs+=ageMs;
  const h=fixture(current,{detailOwner:'atmospheric-preview'});assert.equal(h.preview.previewFrame.current(),true);h.withdraw();
  assert.equal(h.classes.has('real-sky-preview-ready'),true);
  assert.equal(h.preview.canvas.style.visibility,'visible');
  assert.equal(h.detailVisible,true,'another sky owner cannot erase a current preview-owned Moon');
  assert.equal(h.previewUpdates,0,'an already-current preview keeps its exact presented owner without a replacement attempt');
});

test('an expired preview-owned Moon is still withdrawn',()=>{
  const current=initial();current.utcMs+=30001;const h=fixture(current,{detailOwner:'atmospheric-preview'});h.withdraw();
  assert.equal(h.classes.has('real-sky-preview-ready'),false);assert.equal(h.detailVisible,false);
});

test('a current preview does not invent unavailable lunar terrain',()=>{
  const h=fixture(initial(),{hasTerrain:false,detailOwner:'atmospheric-preview'});h.withdraw();
  assert.equal(h.classes.has('real-sky-preview-ready'),true);assert.equal(h.classes.has('moon-ready'),false);assert.equal(h.detailVisible,false);
});

test('explicit preview withdrawal still removes its own ready flag and detail',()=>{
  const h=fixture(initial());h.preview.clear('native target invalidated');
  assert.equal(h.cloudReconciliations,1,'explicit preview withdrawal reconciles native clouds');
  assert.equal(h.classes.has('real-sky-preview-ready'),false);
  assert.equal(h.preview.canvas.style.visibility,'hidden');assert.equal(h.detailVisible,false);
  assert.equal(h.preview.solarPublication.revision,1);assert.equal(h.preview.pendingValue,null);
});
