import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as composition from '../../real-sky/native-composition.mjs';
import * as previewStars from '../../real-sky/native-star-preview.mjs';
import * as refined from '../../real-sky/native-host.mjs';
import {startNativeSkyPreview} from '../../real-sky/native-preview-host.mjs';
import {nativeDiscMask,nativeJob,nativeResultCurrent} from '../../real-sky/native-contract.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';
import {nativeCloudDisplayFrame} from '../../real-sky/native-cloud-transfer.mjs';
import {stellarScintillationFactor} from '../../real-sky/native-scintillation.mjs';

// Offline host integration. Both complete product host constructors share one card,
// a deterministic presentation clock and RGBA backing stores. Worker acceptance,
// captured foreground, layout and frame delivery are fixture inputs.
const width=325,height=530,epoch=1733011200000;
const stars=[{id:'hyg:3035',vmag:.4,altDeg:15,x:90,y:52},{id:'hyg:32349',vmag:.8,altDeg:22,x:77,y:260}];
const centre=star=>4*(star.y*width+star.x);
const hostHooks=fs.readFileSync(new URL('../../real-sky/native-host-hooks.js',import.meta.url),'utf8');
const producer=fs.readFileSync(new URL('../../real-sky/native-scintillation.mjs',import.meta.url),'utf8').replace(/^import .*?;$/gm,'').replace(/^export /gm,'');
const measurementSource=fs.readFileSync(new URL('../../real-sky/native-measurement.mjs',import.meta.url),'utf8').replace(/^export /gm,'');
function fixture({measure=false}={}){
 const cardClasses=new Set(),nodes=[],frames=new Map();
 let now=0,nextFrame=0,accept,geometry=[],cloud=0,disc=null,bottom=95,defer=false,finishDecode=null;
 const faults={patch:false,tail:false,capture:false},counts={primary:0,secondary:0};
 const state=()=>window.SalahNativeSkyHost.capture(false);
 const card={classList:{contains:k=>cardClasses.has(k),add:k=>cardClasses.add(k),remove:k=>cardClasses.delete(k)},
  style:{setProperty(){},removeProperty(){},getPropertyValue(){return '';}},prepend:n=>nodes.push(n),append:n=>nodes.push(n)};
 class ImageData{
  constructor(bytes,w,h){
   if(typeof bytes==='number'){h=w;w=bytes;bytes=new Uint8ClampedArray(w*h*4);}
   assert.equal(bytes.length,w*h*4);Object.assign(this,{data:bytes,width:w,height:h});
  }
 }
 function element(){
  let data;
  const el={width:0,height:0,style:{},dataset:{},patches:0,clears:0,setAttribute(){},remove(){},
   get data(){return data??=new Uint8ClampedArray(el.width*el.height*4);},
   getBoundingClientRect:()=>({left:0,top:0,width,height}),getContext:()=>ctx};
  const ctx={
   clearRect(){el.clears++;el.data.fill(0);},
   putImageData(image,x,y){
    if(y>0&&faults.tail&&el.className==='real-sky-preview'){counts.secondary++;throw Error('recovery tail write');}
    for(let j=0;j<image.height;j++)el.data.set(image.data.subarray(4*j*image.width,4*(j+1)*image.width),4*((y+j)*el.width+x));
   },
   drawImage(image,sx,sy,w,h,dx,dy,dw,dh){
    assert.equal(w,dw);assert.equal(h,dh);
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
     const src=4*((j+sy)*image.width+sx+i),dst=4*((j+dy)*el.width+dx+i);
     if(image.data[src+3])el.data.set(image.data.subarray(src,src+4),dst);
    }
    el.patches++;
    if(faults.patch){counts.primary++;throw Error('producer patch write');}
   }
  };
  return el;
 }
 const document={createElement:element,querySelector:s=>s==='.c'?card:s==='.moon-mask-disc'?disc:null,querySelectorAll:()=>geometry,addEventListener(){},removeEventListener(){}};
 const raw=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<raw.length;i+=4)raw.set([19,19,19,255],i);
 const stellar=new Float64Array(width*height*3);
 for(const s of stars)stellar.fill(.012,centre(s)*3/4,centre(s)*3/4+3);
 const window={SalahStarBootstrap:{render:()=>({linear:stellar,diagnostics:{drawn:2},sources:stars})}};
 const physicalState={sun:{altDeg:-30}};
 const atmosphere=s=>({job:nativeJob(s),utcMs:s.utcMs,rgba:raw,raster:{width,height,effectiveExposure:24,physicalState}});
 class Foreground{
  bottom(){return bottom;}
  capture(rows){const cloudRGBA=new Uint8ClampedArray(width*rows*4);cloudRGBA[3]=cloud;return {native:{},cloudRGBA,moonRGBA:new Uint8ClampedArray(cloudRGBA.length),cloudAuthority:1};}
  prepareSolarMask(){return defer?'url("fixture-mask")':'linear-gradient(#fff,#fff)';}
 }
 class Lifecycle{
  constructor(hooks){this.hooks=hooks;accept=hooks.onResult;}
  current(job,s=state()){return !s.paused&&nativeResultCurrent(job,s);}
  request(){} invalidate(reason){this.hooks.onInvalidate(reason);} dispose(){}
 }
 const globals={__salahNativeMeasurementEnabled:measure,window,document,$:s=>s==='.c'?card:null,simulationReady:()=>true,skySceneIdentity:()=>'fixture',selectedWeather:()=>null,
  simNow(){if(faults.capture)throw Error('presentation capture');return epoch+now;},lat:1,lon:1,_runtimeGeneration:1,q:new URLSearchParams(),
  tz:'UTC',TIMESCALE:1,units:'c',LPOLL:0,isMotionReduced:()=>false,today:null,_pbrFailed:false,
  cloudPublicationCurrent:()=>true,reconcileCloudPublication:()=>1,Image:class{decode(){return {then(resolve){finishDecode=resolve;}};}},getComputedStyle:()=>({opacity:1,backdropFilter:'blur(1px)'}),structuredClone,ImageData,Uint8ClampedArray,
  setInterval:()=>1,clearInterval(){},performance:{now:()=>now},requestAnimationFrame:fn=>{frames.set(++nextFrame,fn);return nextFrame;},cancelAnimationFrame:id=>frames.delete(id),
  ...composition,...previewStars,...refined,NativeForegroundCapture:Foreground,NativeSolarMaskPublication:class extends composition.NativeSolarMaskPublication{constructor(){super(()=>new globals.Image());}},NativeSkyLifecycle:Lifecycle,ReferenceRenderClient:class{dispose(){}},
  requireNativeWorker(){},nativeDiscMask,nativeResultCurrent,encodeNativeFrame,nativeCloudDisplayFrame,renderNativeBackgroundPreview:atmosphere};
 const context=vm.createContext(globals);
 // Preview and refinement are separate bundle closures in the generated entry.
 function startOwner(fn,args=''){
  vm.runInContext(['(()=>{',measurementSource,producer,fn.toString(),fn.name+'('+args+');','})()'].join('\n'),context);
 }
 vm.runInContext(hostHooks,context);startOwner(startNativeSkyPreview);
 function canvas(name){return nodes.find(n=>n.className===name);}
 function frame(at){now=at;const queued=[...frames];assert(queued.length,'presentation callback must remain scheduled');for(const [id,fn] of queued)if(frames.delete(id))fn(at);}
 function publishWorker(){
  const sky=new Float64Array(stellar.length).fill(composition.nativeInverseCode(19,24));
  const raster={width,height,skyBackgroundLinear:sky,stellarLinear:stellar,linear:Float64Array.from(sky,(v,i)=>v+stellar[i]),effectiveExposure:24,physicalState,nativeLunarDisplayPrepared:true};
  accept({status:'ready',raster,sources:stars},1,nativeJob(state(),true));
 }
 function startRefined(){startOwner(refined.startNativeSky,"{},'',true");publishWorker();return window.SalahRealSky;}
 return {preview:window.SalahSkyPreview,measurement:context.SalahNativeMeasurement,frame,canvas,startRefined,publishWorker,faults,counts,frames,now:()=>now,cardClasses,
  moveDisc(star){disc={classList:{contains:()=>true},getAttribute:()=>12,getScreenCTM:()=>({a:1,b:0,c:0,d:1,e:star.x,f:star.y})};},
  deferMask(){defer=true;cloud++;bottom=290;},finishMask(){assert(finishDecode,'changed mask is waiting for decode');finishDecode();},
  moveGlass(star){geometry=star?[{getBoundingClientRect:()=>({left:star.x-2,top:star.y-2,width:4,height:4})}]:[];},
  setGate(type,on){if(type==='hidden')document.hidden=on;else if(on)cardClasses.add('paused');else cardClasses.delete('paused');},moveCamera(){context.q.set('skyAz','40');},newScene(){context._runtimeGeneration++;},changeCloud(){cloud++;}};
}
const previewCanvas=h=>h.canvas('real-sky-preview');
function active(host,canvas,time){
 const record=host.scintillation;
 assert.equal(record?.active,true,JSON.stringify(record));assert(canvas.patches>0,'producer wrote to displayed canvas');
 assert.equal(record.brightest.id,stars[0].id);
 assert.equal(record.brightest.factor,stellarScintillationFactor(stars[0].id,(epoch+time)/1000,stars[0].altDeg));
 assert(record.brightest.pixelDelta>0,'modulated display code differs from base');
}
test('VM bootstrap draws a modulated preview and keeps scheduling after a failing presentation',()=>{
 const h=fixture();h.frame(0);h.frame(60);active(h.preview,previewCanvas(h),60);
 h.faults.capture=true;try{h.frame(120);}catch(e){assert.match(e.message,/presentation capture/);}
 assert.equal(h.frames.size,1,'bootstrap schedules the next frame even when present throws');
 assert.match(h.preview.state.bootstrapError,/presentation capture/);
 h.faults.capture=false;h.frame(180);h.frame(240);active(h.preview,previewCanvas(h),240);assert.equal(h.preview.state.bootstrapError,undefined);
});
test('VM preview contains partial writes and secondary recovery failure, restores the tail and bounds retries by scene',()=>{
 const h=fixture(),c=previewCanvas(h),base=stars.map(s=>c.data[centre(s)]);
 h.frame(0);
 // An admitted factor can quantize to the unmodulated byte. Establish a
 // dirty tail from observed canvas bytes before testing its recovery.
 for(let t=60;t<=1200;t+=60){
  h.frame(t);
  if(h.preview.scintillation.active&&h.preview.scintillation.brightest.pixelDelta>0&&c.data[centre(stars[1])]!==base[1])break;
 }
 active(h.preview,c,h.now());
 assert.notEqual(c.data[centre(stars[1])],base[1],'a tail pixel must visibly change within 20 active-cadence frames');
 const changedAt=h.now();
 h.preview.update(); // Keep the next bootstrap sample between ordinary foreground publications.
 h.faults.patch=h.faults.tail=true;
 assert.doesNotThrow(()=>h.frame(changedAt+65),'producer and recovery errors are contained');
 assert.match(h.preview.state.scintillationError,/producer patch write/);assert.match(h.preview.state.scintillationError,/recovery tail write/);
 assert.match(h.preview.scintillation.reason,/recovery tail write/);assert.equal(h.preview.scintillation.active,false);
 assert.equal(c.clears,0);assert.equal(h.preview.state.status,'ready');assert.equal(h.frames.size,1);
 assert.notEqual(c.data[centre(stars[1])],base[1],'failed recovery leaves an observable dirty tail');
 h.faults.tail=false;h.frame(changedAt+130);
 assert.equal(c.data[centre(stars[1])],base[1],'ordinary repaint repairs the untouched tail from the current scene');
 for(let t=changedAt+195;t<=3300;t+=65)h.frame(t);
 assert.equal(h.counts.primary,3,'persistent same-scene failure stops after three attempts');
 assert.equal(h.preview.scintillation.active,false);
 h.faults.patch=false;h.newScene();h.frame(3400);h.frame(3465);h.frame(3530);
 active(h.preview,c,3530);assert.equal(h.preview.state.scintillationError,undefined);assert.equal(c.clears,0);
});
test('VM joined owners follow the same star through handoff, repeated publications and return',()=>{
 const h=fixture(),p=h.preview,pc=previewCanvas(h),base=pc.data[centre(stars[0])];
 h.frame(0);h.frame(60);active(p,pc,60);
 const displayed=pc.data[centre(stars[0])];assert.notEqual(displayed,base);
 for(let i=0;i<6;i++){const prev=p.scintillation.republished??0;p.update();assert.equal(p.scintillation.republished,prev+1);assert.equal(pc.data[centre(stars[0])],displayed);}
 const r=h.startRefined(),rc=h.canvas('real-sky-canvas');assert(h.cardClasses.has('real-sky-composed'));
 active(r,rc,60);assert.equal(rc.data[centre(stars[0])],displayed,'same-turn handoff keeps the presented stellar factor');
 h.frame(120);h.frame(180);active(r,rc,180);assert.equal(p.scintillation.active,false);
 const refinedPixel=rc.data[centre(stars[0])];assert.notEqual(refinedPixel,base);
 for(let i=0;i<6;i++){h.changeCloud();const prev=r.scintillation.republished??0;r.compose();assert.equal(r.scintillation.republished,prev+1);assert.equal(rc.data[centre(stars[0])],refinedPixel);}
 r.invalidate('withdraw refinement');assert.equal(h.cardClasses.has('real-sky-composed'),false);
 assert.equal(r.scintillation.active,false,'withdrawn refinement reports inactive');
 active(p,pc,180);assert.equal(pc.data[centre(stars[0])],refinedPixel,'first visible return uses the displayed sample');
 h.frame(240);h.frame(300);active(p,pc,300);assert.equal(pc.style.visibility,'visible');
});
test('VM fresh geometry on publication restores newly covered stars and re-admits them after glass moves',()=>{
 const h=fixture(),p=h.preview,c=previewCanvas(h),base=c.data[centre(stars[0])];
 h.frame(0);h.frame(60);active(p,c,60);assert.notEqual(c.data[centre(stars[0])],base);
 h.moveGlass(stars[0]);for(let t=120;t<=1260;t+=60)h.frame(t);
 assert.equal(p.scintillation.census.excluded['under-glass'],1);assert.equal(c.data[centre(stars[0])],base);
 assert.equal(p.scintillation.brightest.id,stars[1].id);
 h.moveGlass(null);for(let t=1320;t<=2400;t+=60)h.frame(t);
 active(p,c,2400);assert.notEqual(c.data[centre(stars[0])],base);
});
for(const gate of ['hidden','offscreen'])test('VM paused snapshot from '+gate+' withdraws active preview until visible return',()=>{
 const h=fixture(),p=h.preview,c=previewCanvas(h),base=stars.map(s=>c.data[centre(s)]);
 h.frame(0);h.frame(60);active(p,c,60);p.update();
 h.setGate(gate,true);const draws=c.patches;h.frame(75);
 assert.equal(p.scintillation.active,false);assert.equal(c.style.visibility,'hidden');assert.equal(c.patches,draws);
 h.setGate(gate,false);h.frame(90);
 assert.equal(c.style.visibility,'visible');assert.equal(p.scintillation.active,false);
 assert.deepEqual(stars.map(s=>c.data[centre(s)]),base,'first visible publication is neutral before a cadence is established');
 h.frame(150);h.frame(210);active(p,c,210);

});
test('VM stable refined frame renews geometry even while unchanged compositions are skipped',()=>{
 const h=fixture();h.frame(0);h.frame(60);
 const r=h.startRefined(),c=h.canvas('real-sky-canvas');
 h.frame(120);h.frame(180);active(r,c,180);
 h.moveGlass(stars[0]);for(let t=240;t<=1320;t+=60)h.frame(t);
 assert(r.state.presentationSkips>0);
 assert.equal(r.scintillation.census.excluded['under-glass'],1,'expired layout must renew without waiting for another worker image');
 assert.equal(r.scintillation.brightest.id,stars[1].id);
 assert.equal(c.data[centre(stars[0])],encodeNativeFrame(Float64Array.of(...Array(3).fill(composition.nativeInverseCode(19,24)+.012)),24)[0]);
});

test('VM moved calendar and expanded foreground await decode without modulating old geometry',()=>{
 const h=fixture(),base=previewCanvas(h).data[centre(stars[0])];h.frame(0);h.frame(60);
 const r=h.startRefined(),c=h.canvas('real-sky-canvas');h.frame(120);h.frame(180);active(r,c,180);
 const prior=r.state.presentationDraws;
 h.moveDisc(stars[0]);h.deferMask();r.compose();
 assert.equal(r.state.presentationDraws,prior,'pending decode cannot publish yet');
 assert.equal(r.scintillation.active,false,'old geometry is neutral during pending decode');
 assert.equal(c.data[centre(stars[0])],base);
 const count=c.patches;h.frame(240);assert.equal(c.patches,count);
 h.finishMask();h.frame(300);h.frame(360);
 assert.equal(r.state.presentationDraws,prior+1);assert(r.state.last.composition.updatedRows>stars[1].y);
 assert.equal(r.scintillation.brightest.id,stars[1].id);
 assert.equal(r.scintillation.census.excluded['moon-disc'],1);
 assert.equal(c.data[centre(stars[0])],19,'opaque calendar excludes all stellar light');
});
test('VM new scene rejects a recent but superseded preview sample at handoff',()=>{
 const h=fixture(),base=previewCanvas(h).data[centre(stars[0])];h.frame(0);h.frame(60);active(h.preview,previewCanvas(h),60);
 h.newScene();const r=h.startRefined();assert.equal(r.scintillation.active,false);
 assert.equal(h.canvas('real-sky-canvas').data[centre(stars[0])],base);
 h.frame(120);h.frame(180);active(r,h.canvas('real-sky-canvas'),180);
});

test('VM deferred preview fallback exposes neutral pixels until its own replacement is published',()=>{
 const h=fixture(),pc=previewCanvas(h),base=stars.map(s=>pc.data[centre(s)]);
 h.frame(0);h.frame(60);active(h.preview,pc,60);const r=h.startRefined();
 h.frame(120);h.frame(180);active(r,h.canvas('real-sky-canvas'),180);
 h.deferMask();r.invalidate('fallback while new mask decodes');
 assert.equal(h.cardClasses.has('real-sky-composed'),false);
 assert.equal(h.preview.scintillation.active,false);
 assert.deepEqual(stars.map(s=>pc.data[centre(s)]),base,'withdrawn preview has no stale head or tail factors');
 h.finishMask();active(h.preview,pc,180);
});
test('VM camera replacement within one generation cannot inherit an earlier viewport sample',()=>{
 const h=fixture(),base=previewCanvas(h).data[centre(stars[0])];h.frame(0);h.frame(60);
 active(h.preview,previewCanvas(h),60);h.moveCamera();const r=h.startRefined();
 assert.equal(r.scintillation.active,false,'complete target identity owns the sample');
 assert.equal(h.canvas('real-sky-canvas').data[centre(stars[0])],base);
});

for(const gate of ['hidden','offscreen'])test('VM refined '+gate+' withdrawal and first-visible worker return use a fresh cadence',()=>{
 const h=fixture(),base=previewCanvas(h).data[centre(stars[0])];h.frame(0);h.frame(60);
 const r=h.startRefined(),c=h.canvas('real-sky-canvas');h.frame(120);h.frame(180);active(r,c,180);
 h.setGate(gate,true);const writes=c.patches;h.frame(240);
 assert.equal(r.scintillation.active,false);assert.equal(c.style.visibility,'hidden');assert.equal(c.patches,writes);
 h.setGate(gate,false);h.frame(300);h.publishWorker();
 assert.equal(c.style.visibility,'visible');assert.equal(r.scintillation.active,false);
 assert.equal(c.data[centre(stars[0])],base,'newly visible worker publication is neutral');
 h.frame(360);h.frame(420);active(r,c,420);
});

test('VM opt-in measurement records every joined host compose and preserves displayed bytes',()=>{
 function scenario(measure){
  const h=fixture({measure}),tap=h.measurement,p=h.preview,pc=previewCanvas(h);
  if(measure)assert(tap,'collector installed before host construction');
  else assert.equal(tap,undefined);
  tap?.start();
  h.frame(0);h.frame(60);active(p,pc,60);
  p.update();
  const preview=pc.data.slice(),r=h.startRefined(),rc=h.canvas('real-sky-canvas');
  active(r,rc,60);h.frame(120);h.frame(180);active(r,rc,180);
  const before=tap?.read(),priorDraws=r.state.presentationDraws;
  for(let i=0;i<6;i++){h.changeCloud();r.compose();}
  assert.equal(r.state.presentationDraws-priorDraws,6,'each changed foreground is published');
  const refined=rc.data.slice(),patches=rc.patches;
  if(measure){
   const after=tap.read();
   assert.equal(after.counts.compose-before.counts.compose,6,'one measured compose per real refined call');
   assert.equal(after.counts.publishComposition-before.counts.publishComposition,6);
   assert(after.counts.previewCompose>0,'initial preview owner contributed to the shared measurement window');
   assert.equal(after.counts.scintillation-before.counts.scintillation,6,'every real publication measures its active producer call');
   assert(after.events.some(e=>e.phase==='scintillation'&&e.parentId===null),'standalone active frame work is timed outside compose');
   const calls=after.events.filter(e=>e.id>before.started&&e.phase==='compose');
   assert.equal(calls.length,6);
   for(const call of calls){
    assert.equal(call.parentId,null);
    assert.equal(after.events.filter(e=>e.parentId===call.id&&e.phase==='publishComposition').length,1);
   }
   // Returned records are copies. Neither mutation nor repeated observation
   // can manufacture another span or invoke a renderer.
   const copy=tap.read();copy.counts.compose=-1;copy.events[0].phase='changed';
   assert.deepEqual(tap.read(),after);
   assert.equal(rc.patches,patches);assert.deepEqual(rc.data,refined);
   const sealed=tap.finish();
   assert.equal(sealed.completed,sealed.started);
   assert.equal(sealed.openSpans+sealed.lostEvents+sealed.invalidEvents,0);
   assert.deepEqual(sealed.counts,after.counts);
  }
  return {preview,refined,patches,previewDraws:p.state.draws,refinedDraws:r.state.presentationDraws};
 }
 assert.deepEqual(scenario(true),scenario(false),'opt-in timing and reads preserve rendered pixels and write counts');
});
