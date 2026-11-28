import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {NativeForegroundCapture,NativeSolarMaskPublication,nativeSolarTransmission} from '../../real-sky/native-composition.mjs';

// Exercise the actual host with deterministic stage costs. Foreground capture
// is presentation work, while the astronomical job must keep its original UTC.
const source=fs.readFileSync(new URL('../../real-sky/native-preview-host.mjs',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace('export function startNativeSkyPreview','function startNativeSkyPreview');
const refinedSource=fs.readFileSync(new URL('../../real-sky/native-host.mjs',import.meta.url),'utf8');
const refinedClear=refinedSource.slice(refinedSource.indexOf(' function clear('),refinedSource.indexOf(' // Identity/age fences'));
const refinedFailure=refinedSource.slice(refinedSource.indexOf(' function failure('),refinedSource.indexOf(' client=new ReferenceRenderClient'));
function host({foregroundMs=25,skyMs=30,timeScale=600,parseMs=0,starMs=0,detailMs=0,throwDetail=false,throwForeground=false,bootstrap=false,forbidRasterReadback=false,rasterSize=[325,530],deferMask=false,clearClouds=false,initialHead=null,initialWeather,reducedMotion=false,trialCloudRGBA=null,trialScrim=null,trialPalette=null,trialCloudWeight=null}={}){
 let bounds={left:0,top:0,width:325,height:530};
 let now=0,raf=null,cancelled=0,starRenders=0,headRemovals=0,maskRevision=0;const classes=new Set(),draws=[],pendingMasks=[],canvases=[],visiblePixels=new Uint8ClampedArray(325*530*4),rgba=new Uint8ClampedArray(325*530*4);for(let i=3;i<rgba.length;i+=4)rgba[i]=255;
 const opticalSamples={cloud:null,solar:null},rain=['3%','23%','60%'].map(left=>({
  style:{left},hidden:false,toggleAttribute(name,present){assert.equal(name,'data-a2-optical-rain-hidden');this.hidden=present;}
 }));
 // Real publication owner; only the browser Image decode transport is controlled.
 class MaskPublication extends NativeSolarMaskPublication{constructor(){super(()=>({decode(){return deferMask?new Promise((resolve,reject)=>pendingMasks.push(Object.assign(resolve,{reject}))):{then(resolve){resolve();}};} }));}}
 const ctx={putImageData(image){draws.push(now);visiblePixels.set(image.data);},drawImage(){},getImageData:()=>{if(forbidRasterReadback)throw Error('Unnecessary full-size GPU round trip');return {data:rgba};}};
 const canvas=()=>{const c={style:{},setAttribute(){},getContext:()=>ctx,remove(){},getBoundingClientRect:()=>bounds};canvases.push(c);return c;};
 const styling=new Map(),scrim={};
 const card={prepend(){},dataset:{},querySelector:q=>q==='.scrim'&&trialScrim?scrim:null,
  querySelectorAll:q=>q==='.wfx .drop'?rain:[],style:{setProperty:(k,v)=>styling.set(k,v),removeProperty:k=>styling.delete(k),
   getPropertyValue(key){return styling.get(key)??({
    '--accent':trialPalette?.current[0],'--accent2':trialPalette?.current[1],
    '--a2-neutral-decor-accent':trialPalette?.neutral[0],'--a2-neutral-decor-accent2':trialPalette?.neutral[1]
   }[key]??'');}},classList:{contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x)}};
 const s={window:{},document:{querySelector:q=>q==='.c'?card:q==='#native-first-paint'?{remove(){headRemovals++;}}:null,createElement:canvas},Uint8ClampedArray,Float64Array,structuredClone,
  getComputedStyle(el){
   if(el===scrim&&trialScrim)return {opacity:String(trialScrim.opacity),
    getPropertyValue:k=>k==='--weather-scrim-target'?String(trialScrim.target):''};
   return {getPropertyValue(key){
    if(el!==card||!trialPalette)return '';
    const idx=key.endsWith('2')?1:0;
    if(key.startsWith('--a2-default-decor-accent'))return trialPalette.useNeutral?trialPalette.neutral[idx]:'';
    if(key.startsWith('--decoration-accent'))return styling.get(idx?'--a2-decor-accent2':'--a2-decor-accent')??
      (trialPalette.useNeutral?trialPalette.neutral:trialPalette.displayed)[idx];
    return trialPalette.displayed[idx];
   }};
  },
  performance:{now:()=>now},requestAnimationFrame:fn=>(raf=fn,1),cancelAnimationFrame(){cancelled++;},ImageData:class{constructor(data,w,h){this.data=data;this.width=w;this.height=h;}},
  nativeResultCurrent:(j,c)=>j.generation===c.generation&&j.weather===c.weather&&Math.abs(c.utcMs-j.utcMs)<=30000,
  NativeForegroundCapture:class{bottom(){return 0;}capture(){now+=foregroundMs;if(typeof throwForeground==='function'?throwForeground():throwForeground)throw Error('controlled foreground failure');return {cloudRGBA:trialCloudRGBA??new Uint8ClampedArray(rgba.length),moonRGBA:new Uint8ClampedArray(rgba.length),native:{cloudDisplayWeight:trialCloudWeight?trialCloudWeight():1}};}prepareSolarMask(clouds,rows){if(trialCloudRGBA)opticalSamples.solar=nativeSolarTransmission(clouds);return clearClouds?NativeForegroundCapture.prototype.prepareSolarMask.call(this,clouds,rows):'url("data:image/png;base64,fixture'+maskRevision+'")';}},
  NativeSolarMaskPublication:MaskPublication,
  nativeForegroundRows:()=>530,nativeCloudDisplayFrame(x,cloud){if(trialCloudRGBA)opticalSamples.cloud=cloud;return x;},encodeNativeFrame:()=>{const bytes=rgba.slice();bytes[0]=Math.round(now)%256;return bytes;},
  NativeStarPreview:class{static async create(pack){if(pack.wait)await pack.wait;return new this(pack);}constructor(pack){now+=parseMs;if(pack.invalid)throw new Error('Invalid catalogue');this.identity={sha256:pack.sha256};}render(){now+=starMs;starRenders++;return {diagnostics:this.identity};}},
  joinNativeStarPreview:(next,bytes,stars)=>({...next,rgba:bytes,raster:{...next.raster,starPreview:stars.diagnostics}}),nativeStarPreviewRegion:()=>rgba,
  renderNativeBackgroundPreview(c){now+=Array.isArray(skyMs)?skyMs.shift()??30:skyMs;return {job:{utcMs:c.utcMs,generation:c.generation,weather:c.weather},utcMs:c.utcMs,quality:'test',raster:{linear:new Float64Array(3),width:rasterSize[0],height:rasterSize[1],physicalState:{sun:{altDeg:30}}}};}};
 s.window.SalahNativeSkyHost={reconcileClouds(){},cloudsCurrent:()=>true,capture:()=>({utcMs:now*timeScale,generation:1,timeScale,sceneIdentity:'A',lat:1,lon:2,weather:initialWeather,reducedMotion})};
 s.window.SalahMoonDetail={clear(){},compose(){now+=Array.isArray(detailMs)?detailMs.shift()??0:detailMs;if(Array.isArray(throwDetail)?throwDetail.shift():throwDetail)throw Error('controlled detail readback failure');}};
 s.nativeAppearanceResultCurrent=(job,current)=>!current.paused&&!!current.appearance?.refinedBasis&&s.nativeResultCurrent(job,{...current,...current.appearance.refinedBasis});
 if(bootstrap)s.window.SalahStarBootstrap=new s.NativeStarPreview({sha256:'same-parent',bootstrapSha256:'seed'});
 if(initialHead)s.window.SalahFirstPaint=initialHead;
 vm.createContext(s);vm.runInContext(source+'\nstartNativeSkyPreview();',s);
 return {s,classes,draws,visiblePixels,opticalSamples,rain,styling,card,setBounds(next){bounds=next;},changeMask(){maskRevision++;},get visible(){return canvases[0].style.visibility==='visible'&&classes.has('real-sky-preview-ready');},async finishMask(actual=now){now=actual;pendingMasks.shift()();for(let i=0;i<4;i++)await Promise.resolve();},async rejectMask(actual=now){now=actual;pendingMasks.shift().reject(Error('controlled decode failure'));for(let i=0;i<4;i++)await Promise.resolve();},get pendingCount(){return pendingMasks.length;},get headRemovals(){return headRemovals;},get now(){return now;},get starRenders(){return starRenders;},get cancelled(){return cancelled;},get state(){return s.window.SalahSkyPreview.state;},tick(t,actual){now=actual;raf(t);},present(t,actual){now=actual;s.window.SalahSkyPreview.present(t);},at(actual){now=actual;},withdraw(actual,reason='accepted weather changed'){
  now=actual;
  const instance={};s.window.SalahRealSky=instance;
  Object.assign(s,{instance,holding:false,card,frame:{},job:{},status:{},paintedFrame:{},paintedJob:{},previousPresentation:{},previousMoonBottom:0,ctx:{clearRect(){}},canvas:canvas(),publish(){},solarPublication:{cancel(){}},
   snapshot:()=>s.window.SalahNativeSkyHost.capture(false),nativeHeldResultCurrent:()=>false,nativeResultCurrent:s.nativeResultCurrent,
   reviewedClearReason:reason});
  vm.runInContext(refinedClear+'\nclear(reviewedClearReason);',s);
 },failRefinement(actual){
  now=actual;
  Object.assign(s,{disposed:false,foreground:null});
  s.status.errors=[];
  vm.runInContext(refinedClear+'\n'+refinedFailure+"\nfailure(new Error('controlled worker drain failure'));",s);
 }};
}

function initialHead(){return {value:{job:{generation:1,utcMs:0},utcMs:0,quality:'initial',rgba:new Uint8ClampedArray(325*530*4),raster:{width:325,height:530,physicalState:{sun:{altDeg:30}}}}};}

test('failed changed-mask decode cannot retain a preview after the owner pauses',async()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true});await h.finishMask();
 assert.equal(h.visible,true);h.changeMask();h.present(200,200);assert.equal(h.pendingCount,1);
 const capture=h.s.window.SalahNativeSkyHost.capture;
 h.s.window.SalahNativeSkyHost.capture=()=>({...capture(),paused:true});await h.rejectMask(210);
 assert.equal(h.visible,false);assert.equal(h.state.retained,false);assert.equal(h.state.status,'pending');
});

test('failed preview mask decode retains a current initial head and later publishes a complete retry',async()=>{
 const first=initialHead(),h=host({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true,initialHead:first});
 await h.rejectMask(100);
 assert.equal(h.headRemovals,0,'decode failure cannot withdraw independently current initial pixels');
 assert.equal(h.s.window.SalahFirstPaint,first);assert.equal(h.draws.length,0);
 assert.equal(h.state.retained,true);assert.match(h.state.reason,/decode failure/);
 h.present(101,101);await h.finishMask(110);
 assert.equal(h.state.status,'ready');assert.equal(h.headRemovals,1);assert(h.draws.length>0);
});

test('failed preview preparation retains only a current unpaused initial head',()=>{
 for(const invalidation of ['expiry','generation','paused']){
  let fail=true;const first=initialHead(),h=host({foregroundMs:0,timeScale:1,throwForeground:()=>fail,initialHead:first});
  assert.equal(h.headRemovals,0,'preparation failure must retain the original head');
  assert.equal(h.s.window.SalahFirstPaint,first);assert.equal(h.draws.length,0);
  const capture=h.s.window.SalahNativeSkyHost.capture;
  if(invalidation!=='expiry')h.s.window.SalahNativeSkyHost.capture=()=>({...capture(),...(invalidation==='paused'?{paused:true}:{generation:2})});
  h.present(31001,invalidation==='expiry'?31001:100);
  assert.equal(h.s.window.SalahFirstPaint,null,invalidation+' must still withdraw');
 }
});
test('preview waits for its mask and rejects readiness after owner transfer, clear and disposal',async()=>{
 const ready=host({timeScale:1,deferMask:true});assert.equal(ready.draws.length,0);await ready.finishMask();assert.equal(ready.state.status,'ready');assert(ready.draws.length>0);
 for(const action of ['clear','dispose','refined']){
  const h=host({timeScale:1,deferMask:true});
  if(action==='refined')h.classes.add('real-sky-composed');else h.s.window.SalahSkyPreview[action]('test');
  if(action==='dispose')assert.equal(h.headRemovals,1,'Disposal must retire any still-owned initial CSS scene and its layer withdrawal');
  await h.finishMask();assert.equal(h.draws.length,0,action);
 }
});

test('near-expiry preview cannot remove first paint and wait for a second decode after writing',async()=>{
 const h=host({foregroundMs:0,skyMs:[49.9,30],timeScale:600,deferMask:true});
 assert.equal(h.draws.length,0);assert.equal(h.headRemovals,0);
 await h.finishMask();
 assert.equal(h.state.status,'ready');assert(h.classes.has('real-sky-preview-ready'));
 assert.equal(h.pendingCount,0,'same decoded mask must not introduce an asynchronous hole in the fresh retry');
 assert(h.draws.every(t=>t>=79.9),'near-expiry candidate never reaches framebuffer');
 assert.equal(h.headRemovals,1);assert((h.now+5)*600-h.state.utcMs<=30000);
});

test('an unresolved preview decode cannot block the owner after its prepared job expires',async()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true});
 h.present(31000,31000);assert.equal(h.pendingCount,2,'expired pending job is revoked and fresh preparation starts');
 await h.finishMask();assert.equal(h.draws.length,0,'late expired completion stays private');
 await h.finishMask();assert.equal(h.state.status,'ready');assert(h.state.utcMs>=31000);
});
test('a pending mask may retain only a current initial head, never its expired CSS background',()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true});
 h.s.window.SalahFirstPaint={value:{job:{generation:1,utcMs:0}}};
 h.present(100,100);assert.equal(h.headRemovals,0,'current initial pixels survive the pending decode');
 h.present(31000,31000);assert.equal(h.headRemovals,1,'expired initial pixels have their own withdrawal fence');
 assert.equal(h.s.window.SalahFirstPaint,null);
});

test('revoked initial pixels are replaced in the same turn when captured clouds are exactly clear',()=>{
 const initialHead={value:{job:{generation:0,utcMs:0}}};
 const h=host({foregroundMs:2,skyMs:20,timeScale:1,deferMask:true,clearClouds:true,initialHead});
 assert.equal(h.s.window.SalahFirstPaint,null,'Stale initial identity is still withdrawn');
 assert.equal(h.state.status,'ready','A fully transmitted mask must not open an asynchronous legacy-layer gap');
 assert.equal(h.pendingCount,0);assert(h.draws.length>0);assert(h.classes.has('real-sky-preview-ready'));
 assert.equal(h.state.utcMs,2,'Fresh accepted job keeps its own original capture');
});
test('foreground preparation cannot consume the new astronomical calculation age budget',()=>{
 const h=host();assert.equal(h.state.status,'ready');assert.ok(h.classes.has('real-sky-preview-ready'));
 assert.equal(h.state.utcMs,25*600,'job is captured after presentation-only preparation');
 assert.ok(h.now*600-h.state.utcMs<=30000);assert.ok(h.draws.length>0);
});
test('already native-size pixels need no canvas round trip; smaller fast-clock raster still resamples',()=>{
 const native=host({timeScale:1,forbidRasterReadback:true});assert.equal(native.state.status,'ready');
 const fast=host({rasterSize:[65,106]});assert.equal(fast.state.status,'ready');
 const blocked=host({rasterSize:[65,106],forbidRasterReadback:true});assert.equal(blocked.state.status,'pending','reduced raster must not bypass its resampling owner');
});

test('a near-expiry preview cannot be published without consumer callback headroom',()=>{
 const h=host({foregroundMs:0,skyMs:[49.9,30],timeScale:600});
 assert.equal(h.state.status,'ready','a bounded fresh retry must recover from one transient overrun');
 assert.ok(h.state.utcMs>0,'recovery must use a new actual accepted UTC, never post-date the old calculation');
 assert.ok((h.now+.2)*600-h.state.utcMs<=30000,'observed0.2ms publication-to-consumer tail cannot expire the visible sky');
 assert.equal(h.state.publicationReserveMs,5,'wall-time headroom narrows admission; it does not increase the30s limit');
 assert.equal(h.state.deadlineRetries,1);
});

test('deadline recovery is bounded and cannot turn a persistently slow calculation into a current frame',()=>{
 const h=host({foregroundMs:0,skyMs:55,timeScale:600});
 assert.equal(h.state.status,'pending');assert.ok(!h.classes.has('real-sky-preview-ready'));
 assert.equal(h.now,110,'at most one retry per presentation opportunity');
});

test('a throwing detail compositor cannot bypass publication headroom through retained-frame recovery',()=>{
 const h=host({foregroundMs:0,skyMs:30,detailMs:[19.9,0],throwDetail:[true,false],timeScale:600});
 assert.equal(h.state.status,'ready');assert.ok(h.state.utcMs>0);
 assert.ok((h.now+.2)*600-h.state.utcMs<=30000);assert.equal(h.state.deadlineRetries,1);
});

test('failed first detail composition cannot claim a ready retained preview that was never visible',()=>{
 const h=host({foregroundMs:0,skyMs:30,detailMs:1,throwDetail:true,timeScale:600});
 assert.equal(h.state.status,'pending');assert.equal(h.state.retained,false);
 assert.equal(h.visible,false);assert.equal(h.draws.length,0);assert.equal(h.state.deadlineRetries,0);
});

test('failed replacement detail preserves the displayed preview pixels and identity until a complete retry',()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,throwDetail:[false,true,false]});
 const original=h.visiblePixels.slice(),utc=h.state.utcMs,draws=h.draws.length,frame=h.s.window.SalahSkyPreview.frame;
 assert.equal(h.visible,true);
 h.present(21000,21000);
 assert.equal(h.visible,true);assert.equal(h.state.retained,true);assert.equal(h.state.utcMs,utc);
 assert.equal(h.s.window.SalahSkyPreview.frame,frame);assert.equal(h.draws.length,draws);
 assert.deepEqual(h.visiblePixels,original,'failed candidate must not overwrite the retained background');
 assert.equal(h.state.publication.ageMs,h.now-utc);
 h.present(21100,21100);
 assert.equal(h.visible,true);assert.equal(h.state.retained,false);assert.equal(h.state.utcMs,21100);
 assert.notDeepEqual(h.visiblePixels,original);
});
test('a delayed rAF timestamp never skips the accepted-clock expiry check',()=>{
 const h=host({foregroundMs:0,skyMs:30});const original=h.state.utcMs;
 // The browser rAF timestamp names the frame start; other callbacks can have
 // consumed real time before this callback. The accepted clock is authoritative.
 h.tick(40,51);assert.equal(h.state.status,'ready');assert.ok(h.state.utcMs>original);
 assert.ok(h.now*600-h.state.utcMs<=30000);
});
test('native presentation handoff stops the duplicate loop and timestamps after native painting',()=>{
 const h=host({foregroundMs:2,skyMs:20});assert.equal(typeof h.s.window.SalahSkyPreview.present,'function');
 h.present(32,50);assert.equal(h.cancelled,1);assert.equal(h.state.utcMs,52*600);
 assert.ok(h.now*600-h.state.utcMs<=30000);h.present(66,90);assert.equal(h.cancelled,1,'one permanent loop handoff');
 assert.equal(h.state.utcMs,92*600);
});

test('catalogue admission preserves the current atmosphere and defers first stellar paint to a separate native turn',async()=>{
 const h=host({foregroundMs:20,skyMs:30,timeScale:1,parseMs:125,starMs:41});
 const before=h.now,draws=h.draws.length,utc=h.state.utcMs;
 await h.s.window.SalahSkyPreview.admitCatalogue({sha256:'pinned'});
 assert.equal(h.now-before,125,'Parsing must not synchronously include sky, stars, foreground and detail publication');
 assert.equal(h.starRenders,0);assert.equal(h.draws.length,draws);
 assert.equal(h.state.status,'ready');assert.equal(h.state.utcMs,utc);assert.ok(h.classes.has('real-sky-preview-ready'));
 h.present(h.now+1,h.now+1);
 assert.equal(h.starRenders,1);assert.equal(h.state.catalogue.sha256,'pinned');assert.ok(h.draws.length>draws);
 await h.s.window.SalahSkyPreview.admitCatalogue(null);
 assert.equal(h.state.catalogue.sha256,'pinned','Diagnostics still identify the displayed frame until atomic replacement');
 h.present(h.now+1,h.now+1);assert.equal(h.state.catalogue,null);assert.equal(h.starRenders,1);
});

test('invalid catalogue cannot become the displayed identity or defer currentness validation',async()=>{
 const h=host({foregroundMs:0,skyMs:10,timeScale:1});
 await h.s.window.SalahSkyPreview.admitCatalogue({invalid:true});assert.match(h.state.catalogueError,/Invalid catalogue/);
 h.present(20,20);assert.equal(h.state.catalogue,null);assert.equal(h.starRenders,0);
 h.present(31000,31000);assert.ok(h.state.utcMs>30000,'Deferred admission does not retain an expired original sky');
});

test('late catalogue hash completion cannot resurrect a revoked asset admission',async()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1});let release;
 const late=h.s.window.SalahSkyPreview.admitCatalogue({sha256:'old',wait:new Promise(r=>release=r)});
 await h.s.window.SalahSkyPreview.admitCatalogue(null);release();await late;
 h.present(10,10);assert.equal(h.state.catalogue,null);assert.equal(h.starRenders,0);
});

test('ordinary presentation republishes a fresh preview after weather withdrawal',()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1}),composed=[];
 const original=h.s.window.SalahMoonDetail.compose;
 h.s.window.SalahMoonDetail.compose=(frame,...args)=>{composed.push(frame.current());return original(frame,...args);};
 h.s.window.SalahNativeSkyHost.capture=()=>({utcMs:h.now,generation:2,timeScale:1,sceneIdentity:'A',lat:1,lon:2});
 h.s.window.SalahSkyPreview.clear('accepted weather changed');
 assert.equal(h.classes.has('real-sky-preview-ready'),false);
 h.present(500,500);
 assert.equal(h.state.status,'ready');assert.equal(h.state.utcMs,500);
 assert.equal(h.classes.has('real-sky-preview-ready'),true);assert.deepEqual(composed,[true]);
});

test('refined withdrawal publishes the replacement preview in the same turn without waiting for native paint',()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1}),original=h.state.utcMs,composed=[];
 h.classes.add('real-sky-composed');
 h.s.window.SalahNativeSkyHost.capture=()=>({utcMs:h.now,generation:2,timeScale:1,sceneIdentity:'A',lat:1,lon:2});
 h.s.window.SalahMoonDetail.compose=frame=>composed.push(frame.current());
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),false,'old atmosphere is no longer eligible');
 h.withdraw(500);
 assert.equal(h.classes.has('real-sky-composed'),false);
 assert.equal(h.classes.has('real-sky-preview-ready'),true,'must not expose the CSS background and raw black lunar cutout between paint turns');
 assert.equal(h.state.status,'ready');assert.ok(h.state.utcMs>original);assert.equal(h.state.utcMs,500);
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);assert.deepEqual(composed,[true]);
});

test('same-turn withdrawal cannot fabricate a preview when accepted input is absent',()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1});h.classes.add('real-sky-composed');
 h.s.window.SalahNativeSkyHost.capture=()=>({utcMs:h.now,generation:2,timeScale:1,sceneIdentity:null,lat:null,lon:null});
 h.withdraw(500);
 assert.equal(h.classes.has('real-sky-composed'),false);assert.equal(h.classes.has('real-sky-preview-ready'),false);
 assert.equal(h.state.status,'pending');
});

test('a still-current preview recomposes lunar detail before withdrawal returns without relabelling its UTC',()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1}),original=h.state.utcMs;let visible=true;
 h.classes.add('real-sky-composed');
 h.s.window.SalahMoonDetail={state:{skyOwner:'refined-sky'},clear(){visible=false;},compose(frame){visible=frame.current();}};
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
 h.withdraw(500);
 assert.equal(visible,true,'current preview must own its visible lunar detail before a compositor can present');
 assert.equal(h.state.utcMs,original,'a still-current image retains its original accepted UTC');
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
});

test('withdrawal preserves already-current preview-owned detail and pixels',()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1}),original=h.state.utcMs,draws=h.draws.length;let visible=true;
 h.classes.add('real-sky-composed');
 h.s.window.SalahMoonDetail={state:{skyOwner:'atmospheric-preview'},clear(){visible=false;},compose(frame){visible=frame.current();}};
 h.withdraw(500);
 assert.equal(visible,true);assert.equal(h.state.utcMs,original);assert.equal(h.draws.length,draws);
 assert.equal(h.classes.has('real-sky-preview-ready'),true);
});

test('first frame and full-pack reset/failure retain the independent same-catalogue bootstrap',async()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,bootstrap:true});
 assert.equal(h.starRenders,1);assert.equal(h.state.catalogue.sha256,'same-parent');
 let release;const late=h.s.window.SalahSkyPreview.admitCatalogue({sha256:'old-pack',wait:new Promise(r=>release=r)});
 h.present(200,200);assert.equal(h.state.catalogue.sha256,'same-parent','pending full admission must not remove current stars');
 await h.s.window.SalahSkyPreview.admitCatalogue(null);release();await late;
 h.present(400,400);assert.equal(h.state.catalogue.sha256,'same-parent','stale completion cannot revoke the bootstrap');
 await h.s.window.SalahSkyPreview.admitCatalogue({invalid:true});
 h.present(600,600);assert.equal(h.state.catalogue.sha256,'same-parent','full-pack failure is independent of initial stars');
 assert.match(h.state.catalogueError,/Invalid catalogue/);
});

test('resetting an unchanged bootstrap cancels admission without rebuilding its sky',async()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,bootstrap:true});
 const renders=h.starRenders,utc=h.state.utcMs;
 await h.s.window.SalahSkyPreview.admitCatalogue(null);
 h.present(100,100);
 assert.equal(h.starRenders,renders,'no new catalogue or native target was admitted');
 assert.equal(h.state.utcMs,utc);
});

test('A2 staged preview neither draws before commit nor commits after its generation is superseded',async()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true});
 await h.finishMask();
 const active=h.s.window.SalahNativeSkyHost,capture=active.capture;
 let generation=1;
 active.capture=()=>({...capture(),a2Trial:true,generation});
 h.classes.add('real-sky-composed');
 h.changeMask();
 const preview=h.s.window.SalahSkyPreview,draws=h.draws.length;
 assert.equal(typeof preview.prepareHandoff,'function');
 preview.prepareHandoff();
 assert.equal(h.pendingCount,1);
 await h.finishMask();
 assert.equal(h.draws.length,draws,'staging cannot present');
 generation=2;
 assert.equal(preview.commitHandoff(),false,'generation superseded prepared preview');
 assert.equal(h.draws.length,draws);
 preview.prepareHandoff();
 if(h.pendingCount)await h.finishMask();
 assert.equal(preview.commitHandoff(),true,'current replacement can commit');
 assert.ok(h.draws.length>draws);
});

test('A2 prepared preview cannot commit after its measured viewport moves',async()=>{
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true});
 await h.finishMask();
 const active=h.s.window.SalahNativeSkyHost,capture=active.capture;
 active.capture=()=>({...capture(),a2Trial:true});
 h.classes.add('real-sky-composed');
 h.changeMask();
 const preview=h.s.window.SalahSkyPreview,draws=h.draws.length;
 preview.prepareHandoff();
 assert.equal(h.pendingCount,1);
 await h.finishMask();
 assert.equal(h.draws.length,draws,'prepared image remains private');
 h.setBounds({left:10,top:0,width:325,height:530});
 assert.equal(preview.commitHandoff(),false,'prepared geometry moved');
 assert.match(h.state.handoff.reason,/geometry changed/);
 assert.equal(h.draws.length,draws,'geometry mismatch never draws stale foreground');
 preview.prepareHandoff();
 if(h.pendingCount)await h.finishMask();
 assert.equal(preview.commitHandoff(),true,'new geometry can commit');
});


async function stagedPreview(options={}){
 const h=host({foregroundMs:0,skyMs:0,timeScale:1,deferMask:true,...options});
 await h.finishMask();
 const active=h.s.window.SalahNativeSkyHost,capture=active.capture;
 active.capture=()=>({...capture(),a2Trial:true});
 h.classes.add('real-sky-composed');
 h.changeMask();
 const preview=h.s.window.SalahSkyPreview,started=h.now,draws=h.draws.length;
 assert.equal(preview.prepareHandoff(),false);
 assert.equal(h.pendingCount,1);
 return {h,preview,started,draws};
}

test('A2 stages a 200 ms decoded foreground and rejects a 201 ms one until resampled',async()=>{
 for(const elapsed of [200,201]){
  const {h,preview,started,draws}=await stagedPreview();
  await h.finishMask(started+elapsed);
  assert.equal(h.draws.length,draws,'a decode cannot publish the preview');
  if(elapsed===201)assert.match(h.state.deadlineMisses.at(-1)?.reason??'',/foreground too old/);
  assert.equal(preview.commitHandoff(),elapsed===200,elapsed+' ms since capture');
  if(elapsed===201){
   assert.equal(h.draws.length,draws);
   preview.prepareHandoff();
   if(h.pendingCount)await h.finishMask();
   assert.equal(preview.commitHandoff(),true,'fresh sample recovers after stale decode');
  }
  assert.equal(h.draws.length,draws+2);
 }
});

test('A2 final lunar join shares the original foreground deadline',async()=>{
 for(const elapsed of [200,201]){
  const {h,preview,started,draws}=await stagedPreview({detailMs:[0,elapsed-20,0]});
  const moon=h.s.window.SalahMoonDetail,compose=moon.compose;
  const lunarWrites=[];
  moon.compose=(frame)=>{compose();if(frame.current())lunarWrites.push(h.now);};
  await h.finishMask(started+20);
  assert.equal(preview.commitHandoff(),elapsed===200,elapsed+' ms through final lunar join');
  assert.equal(h.now-started,elapsed);
  if(elapsed===201){
   assert.match(h.state.handoff.reason,/foreground too old/);
   assert.deepEqual(lunarWrites,[],'stale candidate cannot write lunar pixels');
   assert.equal(h.draws.length,draws,'stale candidate cannot write sky pixels');
   preview.prepareHandoff();
   if(h.pendingCount)await h.finishMask();
   assert.equal(preview.commitHandoff(),true,'fresh sample recovers after slow join');
  }
  assert.equal(lunarWrites.length,1);
  assert.equal(h.draws.length,draws+2);
  h.present(h.now+201,h.now+201);
  assert.equal(preview.frame.current(),true,'published frame uses the ordinary result lifetime');
 }
});

test('A2 rejects viewport movement during mask decode, then samples the new bounds',async()=>{
 const {h,preview,started,draws}=await stagedPreview();
 h.setBounds({left:14,top:0,width:325,height:530});
 await h.finishMask(started+20);
 assert.match(h.state.deadlineMisses.at(-1)?.reason??'',/geometry changed/);
 assert.equal(preview.commitHandoff(),false);
 assert.equal(h.draws.length,draws);
 preview.prepareHandoff();
 if(h.pendingCount)await h.finishMask();
 assert.equal(preview.commitHandoff(),true);
 assert.equal(h.draws.length,draws+2);
});

test('A2 does not report a moved cached viewport ready while the fresh mask decodes',async()=>{
 const {h,preview,started,draws}=await stagedPreview();
 await h.finishMask(started+20);
 assert.equal(preview.prepareHandoff(),true,'unchanged prepared sample is reusable');
 h.setBounds({left:14,top:0,width:325,height:530});
 h.changeMask();
 assert.equal(preview.prepareHandoff(),false,'moved cached sample is not ready');
 assert.equal(h.pendingCount,1);
 assert.equal(h.draws.length,draws);
 await h.finishMask(started+40);
 assert.equal(preview.commitHandoff(),true);
 assert.equal(h.draws.length,draws+2);
});


function weatherPreview(options={}){
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,initialWeather:'wet',...options});
 const native=h.s.window.SalahNativeSkyHost,capture=native.capture;
 let weather='wet',generation=1,appearance=null;
 native.capture=()=>({...capture(),a2Trial:true,weather,generation,appearance});
 return Object.assign(h,{setWeather(next,phase,deadline=5000,startAt=null,pendingTransitionAt=null){
  weather=next;
  appearance=phase?{phase,deadline,startAt,pendingTransitionAt,refinedBasis:{weather:'wet'}}:null;
 },nextGeneration(){generation++;}});
}

test('A2 recomposes the foreground over the previously displayed preview within its original lease',async()=>{
 const h=weatherPreview({deferMask:true});
 await h.finishMask();
 const preview=h.s.window.SalahSkyPreview,original=preview.state.utcMs,draws=h.draws.length;
 h.setWeather(null,'held',1000);
 h.changeMask();
 h.present(150,150);
 assert.equal(h.pendingCount,1,'current foreground waits for its mask');
 assert.equal(h.draws.length,draws,'no partial visible update');
 assert.equal(preview.frame.current(),true,'the ordinary loss does not revoke the independent display lease');
 await h.finishMask(185);
 assert.equal(h.draws.length,draws+1,'one foreground-only publication keeps the original backdrop');
 assert.equal(preview.state.utcMs,original,'recomposition never updates the accepted astronomical UTC');
 assert.equal(preview.state.retained,true);
});

test('A2 rejects a delayed held-foreground decode, then recomposes a fresh sample',async()=>{
 const h=weatherPreview({deferMask:true});
 await h.finishMask();
 const original=h.state.utcMs,draws=h.draws.length;
 h.setWeather(null,'held',1000);
 h.changeMask();
 h.present(150,150);
 await h.finishMask(351);
 assert.equal(h.draws.length,draws);
 assert.match(h.state.deadlineMisses.at(-1)?.reason??'',/foreground too old/);
 h.present(360,360);
 if(h.pendingCount)await h.finishMask();
 assert.equal(h.state.utcMs,original);
 assert.equal(h.draws.length,draws+1);
});

test('A2 equivalent renewal normally revalidates the same displayed preview',()=>{
 const h=weatherPreview();
 const original=h.state.utcMs;
 h.setWeather(null,'held');
 h.present(150,150);
 assert.equal(h.state.retained,true);
 h.setWeather('wet');
 h.present(300,300);
 assert.equal(h.state.utcMs,original,'equivalent recovery retains the original exact job');
 assert.equal(h.state.retained,false);
});

test('A2 changed renewal and outage cannot extend the outgoing preview deadline',()=>{
 for(const phase of ['changing','neutralising']){
  const h=weatherPreview(),original=h.state.utcMs;
  h.setWeather(null,'held',1000);
  h.present(150,150);
  h.setWeather(phase==='changing'?'clear':null,phase,350);
  h.present(300,300);
  assert.equal(h.state.utcMs,original);
  assert.equal(h.state.retained,true);
  h.present(350,350);
  assert.equal(h.state.retained,false);
  assert.ok(h.state.utcMs>original,'the original frame is displaced at the earliest deadline');
  assert.equal(h.visible,true,'an eligible ordinary replacement can publish at the deadline');
 }
});

test('A2 an unpublished or scene-superseded preview cannot exercise a weather display lease',async()=>{
 const h=weatherPreview({deferMask:true});
 h.setWeather(null,'held',1000);
 h.present(150,150);
 await h.finishMask(170);
 if(h.pendingCount)await h.finishMask(171);
 assert.equal(h.state.retained,false);
 assert.notEqual(h.state.utcMs,0,'the unpresented wet frame gains no display lease');

 const shown=weatherPreview(),original=shown.state.utcMs;
 shown.setWeather(null,'held',1000);
 shown.present(150,150);
 assert.equal(shown.state.retained,true);
 shown.nextGeneration();
 shown.present(300,300);
 assert.equal(shown.state.retained,false);
 assert.ok(shown.state.utcMs>original,'an old generation cannot survive scene replacement');
});

test('A2 a foreground decode cannot keep the old preview after the display deadline',async()=>{
 const h=weatherPreview({deferMask:true});
 await h.finishMask();
 const preview=h.s.window.SalahSkyPreview,draws=h.draws.length;
 h.setWeather(null,'held',300);
 h.changeMask();
 h.present(150,150);
 await h.finishMask(351);
 assert.equal(preview.state.retained,false);
 assert.equal(preview.state.utcMs,351,'same-task current fallback uses the available decoded mask');
 assert.equal(h.draws.length,draws+2,'only the complete current replacement writes');
});

test('A2 preview hold does not revive a background superseded by refined ownership',()=>{
 const h=weatherPreview(),original=h.state.utcMs;
 h.setWeather(null,'held');
 h.present(150,150);
 assert.equal(h.state.retained,true);
 h.classes.add('real-sky-composed');
 h.present(200,200);
 h.classes.delete('real-sky-composed');
 h.present(220,220);
 assert.equal(h.state.retained,false);
 assert.ok(h.state.utcMs>original,'refined retirement cannot reactivate the discarded preview lease');
});

test('A2 an extended display phase cannot outlive the old preview accepted UTC',()=>{
 const h=weatherPreview(),original=h.state.utcMs;
 const preview=h.s.window.SalahSkyPreview;
 h.setWeather(null,'held',40000);
 h.present(150,150);
 assert.equal(h.state.retained,true);
 const outgoing=preview.frame;
 h.present(30001,30001);
 assert.equal(outgoing.current(),false,'the original background is outside 30 accepted seconds');
 assert.equal(h.state.retained,false);
 assert.ok(h.state.utcMs>original,'the fresh fallback owns its own calculation time');
});

test('A2 a slow held foreground keeps the eligible Moon join in the same task',async()=>{
 const h=weatherPreview({deferMask:true,detailMs:[0,181,0]});
 await h.finishMask();
 const moon=h.s.window.SalahMoonDetail,compose=moon.compose;
 const checks=[],draws=h.draws.length;
 moon.compose=(frame)=>{compose();checks.push(frame.current());};
 h.setWeather(null,'held',1000);
 h.changeMask();
 h.present(150,150);
 await h.finishMask(170);
 assert.deepEqual(checks,[false,true],'stale candidate rejects, then the original Moon can rejoin');
 assert.equal(h.draws.length,draws,'expired foreground did not replace canvas pixels');
});

test('A2 computes the slow staged numerical successor before taking the foreground sample',async()=>{
 const {h,preview,started,draws}=await stagedPreview({skyMs:[0,240]});
 assert.equal(h.now-started,240,'the numerical job used real elapsed time');
 await h.finishMask(h.now+20);
 assert.equal(preview.commitHandoff(),true,'only the genuinely fresh foreground consumed the 200 ms budget');
 assert.equal(h.draws.length,draws+2);
});

test('A2 does not sample foreground for a numerical successor superseded during calculation',async()=>{
 const h=host({foregroundMs:0,skyMs:[0,80],timeScale:1,deferMask:true});
 await h.finishMask();
 const active=h.s.window.SalahNativeSkyHost,capture=active.capture;
 let readbacks=0;
 const old=h.s.NativeForegroundCapture.prototype.capture;
 h.s.NativeForegroundCapture.prototype.capture=function(){readbacks++;return old.call(this);};
 active.capture=()=>({...capture(),a2Trial:true,generation:h.now>=80?2:1});
 h.classes.add('real-sky-composed');
 h.changeMask();
 const preview=h.s.window.SalahSkyPreview;
 assert.equal(preview.prepareHandoff(),false);
 assert.equal(readbacks,0,'superseded work must stay out of the native foreground');
 assert.equal(h.pendingCount,0);
 assert.match(preview.state.deadlineMisses.at(-1).reason,/superseded before publication/);
});

test('A2 genuine change blends from the actual phase onset and keeps both numerical UTCs',()=>{
 const h=weatherPreview(),original=h.state.utcMs;
 h.setWeather(null,'held',5000);
 h.present(150,150);
 assert.equal(h.state.retained,true);
 h.setWeather('clear','changing',1200,200);
 h.present(450,450);
 assert.equal(h.state.blend?.weight,0.251,'one millisecond of calculation advances the original clock');
 assert.equal(h.state.utcMs,original);
 const target=h.state.blend.targetUtcMs;
 assert.ok(target>original);
 h.present(950,950);
 assert.equal(h.state.blend?.weight,0.75);
 assert.equal(h.state.blend?.targetUtcMs,target,'a later render does not redo the numerical job or move the phase');
 h.present(1200,1200);
 assert.equal(h.state.blend,null);
 assert.equal(h.state.utcMs,target,'the complete current successor uses its original UTC');
});

test('A2 late old-blend decode does not publish across a new target or renew the phase',async()=>{
 const h=weatherPreview({deferMask:true});
 await h.finishMask();
 h.setWeather(null,'held',2000);
 h.present(150,150);
 const oldDraws=h.draws.length;
 h.setWeather('clear','changing',1200,200);
 h.changeMask();
 h.present(450,450);
 assert.equal(h.pendingCount,1);
 h.setWeather('overcast','changing',1600,400);
 await h.finishMask(470);
 assert.equal(h.draws.length,oldDraws,'superseded mix cannot write');
 h.present(700,700);
 if(h.pendingCount)await h.finishMask();
 assert.equal(h.state.blend?.deadline,1200,'latest work cannot extend the first active transition');
 assert.ok(h.state.blend?.weight>=0.5,'supersession does not reset progress');
});

test('A2 equal renewal adds no blend and an early outage uses only the offered remaining interval',()=>{
 const same=weatherPreview();
 same.setWeather(null,'held',5000);
 same.present(150,150);
 same.setWeather('wet');
 same.present(300,300);
 assert.equal(same.state.blend,null);
 const outage=weatherPreview(),original=outage.state.utcMs;
 outage.setWeather(null,'held',5000);
 outage.present(150,150);
 outage.setWeather(null,'neutralising',500,300);
 outage.present(400,400);
 assert.equal(outage.state.blend?.weight,0.505);
 outage.present(500,500);
 assert.equal(outage.state.blend,null);
 assert.ok(outage.state.utcMs>original);
});

test('A2 reduced motion uses the same bound and revokes a mixed old-generation preview',()=>{
 const h=weatherPreview({reducedMotion:true,skyMs:0}),original=h.state.utcMs;
 h.setWeather(null,'held',1200);
 h.present(150,150);
 h.setWeather('clear','changing',1200,200);
 h.present(450,450);
 assert.equal(h.state.blend?.weight,0.25);
 const outgoing=h.s.window.SalahSkyPreview.frame;
 h.nextGeneration();
 h.present(600,600);
 assert.equal(outgoing.current(),false);
 assert.equal(h.state.blend,null);
 assert.ok(h.state.utcMs>original);
});

test('A2 late blended foreground goes directly to its current numerical successor',async()=>{
 const h=weatherPreview({deferMask:true,skyMs:0});
 await h.finishMask();
 h.setWeather(null,'held',1000);
 h.present(150,150);
 const draws=h.draws.length;
 h.setWeather('clear','changing',300,150);
 h.changeMask();
 h.present(220,220);
 assert.equal(h.pendingCount,1);
 await h.finishMask(421);
 assert.equal(h.state.blend,null);
 assert.equal(h.state.utcMs,220,'the original staged successor survives only under its own current authority');
 assert.equal(h.draws.length,draws+2,'one complete current frame writes and the mixed sample never writes');
});

async function displayedMix(options={}){
 const h=weatherPreview({skyMs:0,...options});
 if(h.pendingCount)await h.finishMask();
 h.setWeather(null,'held',5000);
 h.present(150,150);
 h.setWeather('clear','changing',1200,200);
 h.present(450,450);
 if(h.pendingCount)await h.finishMask();
 const p=h.s.window.SalahSkyPreview;
 assert.equal(p.state.blend.weight,0.25);
 return {h,p,old:p.frame,draws:h.draws.length};
}

test('A2 a displayed mix validates both endpoints before the 100 ms repaint limit',async()=>{
 const {h,p,old,draws}=await displayedMix();
 h.setWeather('overcast','changing',1600,400);
 assert.equal(old.current(),false);
 h.present(466,466);
 assert.ok(h.draws.length>draws);
 assert.notEqual(p.frame,old);
 assert.equal(p.frame.current(),true);
 assert.equal(p.state.blend.deadline,1200,'a new target cannot extend the original interval');
 assert.equal(p.state.blend.targetUtcMs,466);
});

test('A2 a missing mask cannot keep an invalid displayed mix until the next frame',async()=>{
 const {h,p,old,draws}=await displayedMix({deferMask:true});
 h.setWeather('overcast','changing',1600,400);
 h.changeMask();
 h.present(466,466);
 assert.equal(old.current(),false);
 assert.equal(h.visible,false,'old blended canvas is withdrawn while the current mask decodes');
 assert.equal(p.frame,null);
 assert.equal(h.draws.length,draws);
 if(h.pendingCount)await h.finishMask(480);
 h.present(490,490);
 if(h.pendingCount)await h.finishMask(500);
 assert.equal(h.visible,true);
 assert.equal(p.frame.current(),true);
 assert.equal(p.state.blend,null,'ordinary current successor cannot restart the withdrawn mix');
});

test('A2 failed numerical preparation cannot retain a superseded displayed mix',async()=>{
 const {h,p,old,draws}=await displayedMix();
 h.setWeather('overcast','changing',1600,400);
 h.s.renderNativeBackgroundPreview=()=>{throw Error('controlled numerical failure');};
 h.present(466,466);
 assert.equal(old.current(),false);
 assert.equal(h.visible,false);
 assert.equal(p.frame,null);
 assert.equal(h.draws.length,draws);
});

test('A2 callback for a superseded mix withdraws the old displayed pair even before the next present',async()=>{
 const {h,p,old,draws}=await displayedMix({deferMask:true});
 h.changeMask();
 h.present(570,570);
 assert.equal(h.pendingCount,1);
 h.setWeather('overcast','changing',1600,400);
 await h.finishMask(580);
 assert.equal(old.current(),false);
 assert.equal(h.visible,false);
 assert.equal(p.frame,null);
 assert.equal(h.draws.length,draws);
});


test('A2 prepares the pending neutral numerical endpoint before publishing it',()=>{
 const h=weatherPreview(),original=h.state.utcMs;
 const sample=h.s.renderNativeBackgroundPreview;
 let neutral=0;
 h.s.renderNativeBackgroundPreview=input=>{if(input.weather===null)neutral++;return sample(input);};
 h.setWeather(null,'held',5000,null,3500);
 h.present(3300,3300);
 assert.equal(neutral,0);
 h.present(3450,3450);
 assert.equal(neutral,1,'one ordinary repaint opportunity stages the still-current neutral job');
 assert.equal(h.state.blend,null);
 assert.equal(h.state.utcMs,original,'preparation leaves the displayed outgoing sky intact');
 h.present(3650,3650);
 assert.equal(h.state.blend?.weight,0.1);
 const endpoint=h.state.blend.targetUtcMs;
 assert.equal(endpoint,3450,'reuse the actual neutral job UTC from before onset');
 h.present(5000,5000);
 assert.equal(h.state.blend,null);
 assert.equal(h.state.utcMs,endpoint);
});

test('A2 equal renewal before pending-neutral onset recovers the exact held display without a mix',()=>{
 const h=weatherPreview();
 h.setWeather(null,'held',5000,null,3500);
 h.present(3450,3450);
 assert.equal(h.state.blend,null);
 const original=h.state.utcMs;
 h.setWeather('wet');
 h.present(3470,3470);
 assert.equal(h.state.blend,null);
 assert.equal(h.state.utcMs,original);
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
});

test('A2 late equal and different arrivals revoke the neutral endpoint without renewing its presentation lease',()=>{
 for(const same of [true,false]){
  const h=weatherPreview({reducedMotion:same});
  h.setWeather(null,'held',5000,null,3500);
  h.present(3450,3450);
  h.present(3850,3850);
  assert.ok(h.state.blend?.weight>0);
  const prior=h.s.window.SalahSkyPreview.frame;
  h.setWeather(same?'wet':'clear',same?null:'changing',5351,3851);
  assert.equal(prior.current(),false,'the unavailable endpoint loses currentness on new admission');
  h.present(3852,3852);
  assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
  if(same)assert.equal(h.state.blend,null);
  else{
   assert.equal(h.state.blend?.deadline,5000);
   assert.ok(h.state.blend?.weight>0.23);
  }
  h.present(5000,5000);
  assert.equal(h.state.blend,null);
 }
});

test('A2 early genuine failure can begin the prepared neutral transition sooner',()=>{
 const h=weatherPreview();
 h.setWeather(null,'held',5000,null,3500);
 h.present(3440,3440);
 h.setWeather(null,'neutralising',4900,3400);
 h.present(3700,3700);
 assert.equal(h.state.blend?.deadline,4900);
 assert.equal(h.state.blend?.weight,0.2);
 assert.equal(h.state.blend?.targetUtcMs,3440);
});

function lateReturnFixture(options){
 const h=weatherPreview(options),native=h.s.window.SalahNativeSkyHost,capture=native.capture;
 let notice=null;
 native.capture=(include,neutral=false)=>{
  const s=capture();
  return {...s,...(neutral?{weather:null}:{}),
   appearance:s.appearance?{...s.appearance,equivalenceKey:'exact wet'}:null};
 };
 native.weatherRenewal=()=>notice;
 let currentCalls=0;
 const render=h.s.renderNativeBackgroundPreview;
 h.s.renderNativeBackgroundPreview=s=>{if(s.weather==='wet')currentCalls++;return render(s);};
 return Object.assign(h,{
  pending(){h.setWeather(null,'held',5000,null,3500);h.present(3450,3450);h.present(4800,4800);},
  admit(at,key='exact wet',weather='wet'){
   h.setWeather(weather);
   if(notice?.equivalenceKey!==key)notice={identity:{},admittedAt:at,deadline:at+1500,equivalenceKey:key};
  },
  getCurrentCalls:()=>currentCalls
 });
}
test('late equivalent return uses actual admission and a freshly computed wet endpoint through the old cutoff',()=>{
 const h=lateReturnFixture({reducedMotion:true});
 h.pending();
 const original=h.state.utcMs,neutral=h.state.blend?.weight;
 assert.ok(neutral>0.86&&neutral<0.87);
 h.admit(4822);h.present(4822,4822);
 assert.equal(h.state.blend?.deadline,6322);
 assert.ok(h.state.blend?.weight>0.133&&h.state.blend?.weight<0.136);
 assert.notEqual(h.state.utcMs,original);
 assert.ok(h.state.utcMs>=4822);
 assert.equal(h.getCurrentCalls(),1);
 h.present(5001,5001);
 assert.equal(h.state.blend?.deadline,6322);
 assert.ok(h.state.blend?.weight>0.23&&h.state.blend?.weight<0.24);
 h.admit(5150);h.present(5202,5202);
 assert.equal(h.state.blend?.deadline,6322,'equivalent replacement cannot restart the first return');
 assert.equal(h.getCurrentCalls(),1,'one fresh numerical current endpoint for the return');
 h.present(6322,6322);
 assert.equal(h.state.blend,null);
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
 assert.ok(h.state.utcMs>=4822);
});
test('late equivalent return after the old cutoff may start from an actually published whole neutral endpoint',()=>{
 const h=lateReturnFixture();
 h.pending();
 h.setWeather(null);h.present(5100,5100);
 assert.equal(h.state.blend,null);
 const neutral=h.state.utcMs;
 h.admit(5210);h.present(5210,5210);
 assert.equal(h.state.blend?.deadline,6710);
 assert.ok(h.state.blend?.weight>=0&&h.state.blend?.weight<0.002);
 assert.notEqual(h.state.utcMs,neutral);
 assert.ok(h.state.utcMs>=5210);
});
test('late equivalent return never uses a prepared-only seed or chooses a different decision',()=>{
 for(const check of ['prepared only','changed key']){
  const h=lateReturnFixture();
  h.setWeather(null,'held',5000,null,3500);
  h.present(3450,3450);
  if(check==='changed key')h.present(4800,4800);
  h.admit(4822,check==='changed key'?'different physical weather':'exact wet');
  h.present(4822,4822);
  assert.equal(h.state.blend,null,check);
  assert.equal(h.s.window.SalahSkyPreview.frame.current(),true,check);
 }
});
test('superseded late equivalent mix withdraws independently even on numerically equivalent wet input',()=>{
 const h=lateReturnFixture();
 h.pending();h.admit(4822);h.present(4850,4850);
 const frame=h.s.window.SalahSkyPreview.frame;
 assert.equal(frame.current(),true);
 h.admit(4900,'different physical weather');h.present(4910,4910);
 assert.equal(frame.current(),false);
 assert.equal(h.state.blend,null);
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
});
test('late equivalent changed-mask delay cannot extend the clock or copy a foreground captured too long ago',async()=>{
 const h=lateReturnFixture({deferMask:true});
 await h.finishMask();
 h.pending();
 h.changeMask();
 h.admit(4822);h.present(4822,4822);
 assert.equal(h.pendingCount,1,'true current foreground is prepared separately');
 const count=h.draws.length;
 await h.finishMask(5030);
 assert.equal(h.draws.length,count,'a 207 ms foreground is not adopted');
 h.present(5050,5050);
 assert.ok(h.state.blend?.weight>0.25&&h.state.blend?.weight<0.27);
 assert.equal(h.state.blend?.deadline,6322,'retry retains the original admission clock');
 h.present(6322,6322);
 assert.equal(h.state.blend,null);
});


test('late equivalent return revokes its neutral endpoint on a discontinuous clock step',()=>{
 const h=lateReturnFixture(),native=h.s.window.SalahNativeSkyHost;
 h.pending();h.admit(4822);h.present(4822,4822);
 const prior=h.s.window.SalahSkyPreview.frame;
 assert.equal(prior.current(),true);
 const capture=native.capture;
 native.capture=(...args)=>{const state=capture(...args);return {...state,utcMs:state.utcMs+2000};};
 h.present(5001,5001);
 assert.equal(prior.current(),false);
 assert.equal(h.state.blend,null);
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
});


test('native accepted-scene invalidation carries only the known neutral descriptor and admission clock',()=>{
 const h=lateReturnFixture();
 h.pending();
 const previous=h.s.window.SalahSkyPreview.frame;
 const draws=h.draws.length;
 h.admit(4822);
 h.withdraw(4822,'new accepted native scene');
 assert.equal(previous.current(),false,'earlier display authority is withdrawn');
 assert.ok(h.draws.length>draws,'same product update publishes a genuinely new current endpoint');
 assert.equal(h.state.blend?.deadline,6322);
 assert.ok(h.state.blend?.weight>0.133&&h.state.blend?.weight<0.136);
 assert.ok(h.state.utcMs>=4822);
});
test('normal clear and nonmatching accepted-scene invalidations do not carry a descriptor',()=>{
 for(const cause of ['manual','hidden','changed generation','changed scene','different weather','expired']){
  const h=lateReturnFixture();
  const native=h.s.window.SalahNativeSkyHost,preview=h.s.window.SalahSkyPreview;
  h.pending();h.admit(4822,cause==='different weather'?'different':'exact wet');
  const priorCapture=native.capture;
  if(cause==='changed generation')h.nextGeneration();
  if(cause==='changed scene')native.capture=(...args)=>({...priorCapture(...args),sceneIdentity:'B'});
  if(cause==='hidden')native.capture=(...args)=>({...priorCapture(...args),paused:true});
  if(cause==='manual'){h.at(4822);preview.clear('explicit native clock control');}
  else h.withdraw(cause==='expired'?6323:4822,'new accepted native scene');
  if(cause==='changed scene')native.capture=(...args)=>({...priorCapture(...args),sceneIdentity:'B'});
  if(cause==='hidden')native.capture=priorCapture;
  h.present(cause==='expired'?6330:4830,cause==='expired'?6330:4830);
  assert.equal(h.state.blend,null,cause);
 }
});
test('duplicate accepted-scene clears before a paint preserve the first valid admission time',()=>{
 const h=lateReturnFixture();
 const p=h.s.window.SalahSkyPreview,owner={};
 h.pending();
 h.s.window.SalahRealSky=owner;
 h.admit(4822);h.at(4822);
 assert.equal(p.clearForAcceptedReplacement({}),false,'unowned clear cannot consume the seed');
 assert.equal(p.clearForAcceptedReplacement(owner),true);
 assert.equal(h.visible,false,'old display and mask are withdrawn before the next eligible paint');
 h.admit(4860);h.at(4860);
 p.clearForAcceptedReplacement(owner);
 assert.equal(h.visible,false);
 h.present(4880,4880);
 assert.equal(h.state.blend?.deadline,6322);
 assert.ok(h.state.utcMs>=4880);
});
test('accepted-scene handoff after expiry uses the previously displayed whole neutral without reviving the old wet job',()=>{
 const h=lateReturnFixture();
 h.pending();h.setWeather(null);h.present(5100,5100);
 const earlier=h.s.window.SalahSkyPreview.frame;
 h.admit(5210);h.withdraw(5210,'new accepted native scene');
 assert.equal(earlier.current(),false);
 assert.equal(h.state.blend?.deadline,6710);
 assert.ok(h.state.blend?.weight>=0&&h.state.blend?.weight<0.002);
 assert.ok(h.state.utcMs>=5210);
});



test('accepted-scene bridge cancels the old mask and waits for a freshly guarded foreground',async()=>{
 const h=lateReturnFixture({deferMask:true});
 await h.finishMask();
 h.pending();h.changeMask();h.at(4810);
 h.s.window.SalahSkyPreview.update();
 assert.equal(h.pendingCount,1);
 const before=h.draws.length;
 h.admit(4822);h.withdraw(4822,'new accepted native scene');
 assert.equal(h.pendingCount,2);
 assert.equal(h.visible,false);
 await h.finishMask(4830);
 assert.equal(h.draws.length,before,'old pending mask cannot write after the authorized bridge');
 await h.finishMask(4835);
 assert.equal(h.state.blend?.deadline,6322);
 assert.ok(h.state.utcMs>=4822);
 assert.equal(h.visible,true);
});

test('accepted-scene return stays revoked after an interrupted equal key at the same admission instant',()=>{
 const h=lateReturnFixture();
 h.pending();h.admit(4822);h.withdraw(4822,'new accepted native scene');
 const frame=h.s.window.SalahSkyPreview.frame;
 assert.equal(frame.current(),true);
 h.admit(4822);
 assert.equal(frame.current(),true,'an uninterrupted equivalent duplicate preserves the chain');
 h.admit(4822,'different','clear');
 assert.equal(frame.current(),false);
 h.admit(4822);
 assert.equal(frame.current(),false,'the same key and deadline cannot revive an interrupted frame');
 h.present(4900,4900);
 assert.equal(h.state.blend,null);
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true,'fresh ordinary wet remains eligible');
});

test('an interrupted equal-key return cannot commit its deferred decoded mask',async()=>{
 const h=lateReturnFixture({deferMask:true});
 await h.finishMask();
 h.pending();h.changeMask();h.admit(4822);h.withdraw(4822,'new accepted native scene');
 assert.equal(h.pendingCount,1);
 const before=h.draws.length;
 h.admit(4850,'different','clear');h.admit(4850);
 await h.finishMask(4860);
 assert.equal(h.draws.length,before);
 assert.equal(h.state.blend,null);
 h.present(4900,4900);
 if(h.pendingCount)await h.finishMask(4900);
 assert.equal(h.visible,true);
 assert.equal(h.state.blend,null);
});

test('a different admission during the final lunar join cannot write the old mix',()=>{
 const h=lateReturnFixture();
 h.pending();
 const original=h.draws.length;
 const committed=[];
 h.s.window.SalahMoonDetail={clear(){},compose(frame){
  if(committed.length)return;
  h.admit(4822,'different','clear');h.admit(4822);
  committed.push(frame.current());
 }};
 h.admit(4822);h.withdraw(4822,'new accepted native scene');
 assert.deepEqual(committed,[false]);
 assert.equal(h.state.blend,null);
 assert.ok(h.draws.length<=original+2,'at most one fresh ordinary wet composition');
});

test('at the return deadline fallback publishes whole current endpoint through ordinary authority',()=>{
 const h=lateReturnFixture();
 h.pending();h.admit(4822);h.withdraw(4822,'new accepted native scene');
 const old=h.s.window.SalahSkyPreview.frame;
 h.present(6322,6322);
 assert.equal(old.current(),false);
 assert.equal(h.state.blend,null);
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
});

test('actual repeated refined failure retains only the admitted return through a delayed mask',async()=>{
 const h=lateReturnFixture({deferMask:true});
 await h.finishMask();
 h.pending();const neutral=h.state.blend.weight;h.changeMask();h.admit(4822);h.withdraw(4822,'new accepted native scene');
 assert.equal(h.pendingCount,1);
 const draws=h.draws.length;
 h.failRefinement(4822);h.failRefinement(4822);
 assert.equal(h.visible,false);
 assert.ok(h.pendingCount>=2);
 while(h.pendingCount>1)await h.finishMask(4830);
 assert.equal(h.draws.length,draws,'cancelled masks and stale captures cannot write');
 await h.finishMask(4840);
 assert.equal(h.state.blend?.deadline,6322);
 assert.ok(Math.abs(h.state.blend.weight-(1-neutral))<0.001,'the original admission coordinate is used');
 assert.equal(h.visible,true);
});
test('failure alone cannot start a return from an already displayed neutral seed',()=>{
 const h=lateReturnFixture();
 h.pending();
 const preview=h.s.window.SalahSkyPreview,active={};
 h.s.window.SalahRealSky=active;
 h.admit(4822);h.at(4822);
 assert.equal(preview.clearForFailedReplacement(active),false);
 preview.clear('render failure');
 h.present(4900,4900);
 assert.equal(h.state.blend,null);
});
test('wrong refined owner, manual reason, interrupted admission and expiry never grant failure custody',()=>{
 for(const which of ['wrong owner','manual','interrupted','expired']){
  const h=lateReturnFixture({deferMask:true});
  h.pending();h.changeMask();h.admit(4822);h.withdraw(4822,'new accepted native scene');
  const preview=h.s.window.SalahSkyPreview;
  if(which==='wrong owner'){assert.equal(preview.clearForFailedReplacement({}),false);continue;}
  if(which==='manual'){h.at(4822);preview.clear('render failure');}
  if(which==='interrupted'){h.admit(4840,'different','clear');h.admit(4841);h.failRefinement(4841);}
  if(which==='expired')h.failRefinement(6322);
  const next=which==='expired'?6400:4900;
  h.present(next,next);
  assert.equal(h.state.blend,null,which);
 }
});
test('preview decode failure cannot reuse an expired return or extend its original deadline',async()=>{
 const h=lateReturnFixture({deferMask:true});
 await h.finishMask();
 h.pending();h.changeMask();h.admit(4822);h.withdraw(4822,'new accepted native scene');
 h.failRefinement(4830);
 while(h.pendingCount>1)await h.finishMask(4840);
 await h.rejectMask(6000);
 h.present(6322,6322);
 while(h.pendingCount)await h.finishMask(6330);
 assert.equal(h.state.blend,null);
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
});

function opticalCloudFixture(options={}){
 const raw=new Uint8ClampedArray(325*530*4);
 for(const [x,y,alpha] of [[9,0,64],[9,19,200],[74,0,112],[74,15,252]]){
  const i=(y*325+x)*4;
  raw.set([68,151,201,alpha],i);
 }
 return {h:lateReturnFixture({...options,trialCloudRGBA:raw}),raw};
}
function enterNeutral(h){
 h.pending();h.setWeather(null);h.present(5100,5100);
 assert.equal(h.state.blend,null);
}
for(const reducedMotion of [false,true]){
 test('postcutoff optical return has one spatial alpha for cloud and Sun, reduced='+reducedMotion,()=>{
  const {h,raw}=opticalCloudFixture({reducedMotion});
  enterNeutral(h);
  h.admit(5210);h.withdraw(5210,'new accepted native scene');
  assert.equal(h.state.blend.deadline,6710);
  assert.ok(h.state.composition.opticalCloud.weight<0.002);
  assert.equal(h.state.composition.opticalCloud.columnAlpha.some(Boolean),false);
  assert.deepEqual(h.rain.map(d=>d.hidden),[true,true,true]);
  h.present(5960,5960);
  const optic=h.state.composition.opticalCloud,{cloud,solar}=h.opticalSamples;
  assert.equal(optic.weight,0.5);
  assert.equal(optic.columnAlpha[9],100);
  assert.equal(optic.columnAlpha[74],126);
  assert.equal(optic.columnAlpha[195],0);
  assert.deepEqual(h.rain.map(d=>d.hidden),[false,false,true]);
  for(const [x,y,value] of [[9,0,32],[9,19,100],[74,0,56],[74,15,126],[195,0,0]]){
   const i=(y*325+x)*4+3;
   assert.equal(cloud[i],value);
   assert.equal(solar[i],255-value);
  }
  assert.equal(raw[(19*325+9)*4+3],200,'current raw alpha was not modified');
  h.present(6710,6710);
  assert.equal(h.state.composition.opticalCloud,null);
  assert.equal(h.opticalSamples.cloud,raw,'full ordinary cloud bytes are reused exactly');
  assert.deepEqual(h.rain.map(d=>d.hidden),[false,false,false]);
  assert.equal(h.opticalSamples.solar[(19*325+9)*4+3],55,'current solar occlusion remains');
 });
}
test('late before-cutoff renewal keeps the conventional current cloud and rain',()=>{
 const {h,raw}=opticalCloudFixture();
 h.pending();h.admit(4822);h.withdraw(4822,'new accepted native scene');
 assert.equal(h.state.blend.deadline,6322);
 assert.equal(h.state.composition.opticalCloud,null);
 assert.equal(h.opticalSamples.cloud,raw);
 assert.deepEqual(h.rain.map(d=>d.hidden),[false,false,false]);
});
test('a delayed optical mask cannot display unsupported rain or commit after revocation',async()=>{
 const {h}=opticalCloudFixture({deferMask:true});
 await h.finishMask();
 enterNeutral(h);
 h.changeMask();h.admit(5210);h.withdraw(5210,'new accepted native scene');
 assert.ok(h.pendingCount>0);
 assert.deepEqual(h.rain.map(d=>d.hidden),[true,true,true]);
 const draws=h.draws.length;
 h.admit(5240,'other','clear');
 h.nextGeneration();h.at(5240);
 h.s.window.SalahSkyPreview.clear('manual change');
 while(h.pendingCount)await h.finishMask(5250);
 assert.equal(h.draws.length,draws);
 assert.deepEqual(h.rain.map(d=>d.hidden),[false,false,false]);
 assert.equal(h.visible,false);
});

test('withdrawing a published optical render clears owned support and diagnostics',()=>{
 const {h}=opticalCloudFixture();
 enterNeutral(h);
 h.admit(5210);h.withdraw(5210,'new accepted native scene');
 const old=h.s.window.SalahSkyPreview;
 assert.ok(old.state.composition.opticalCloud);
 assert.deepEqual(h.rain.map(d=>d.hidden),[true,true,true]);
 old.dispose();
 assert.equal(old.state.composition.opticalCloud,null);
 assert.deepEqual(h.rain.map(d=>d.hidden),[false,false,false]);
});

for(const reducedMotion of [false,true]){
 test('weather scrim uses the last actually displayed endpoint through the local return clock, reduced='+reducedMotion,()=>{
   const trialScrim={opacity:0.18,target:0};
   const h=lateReturnFixture({reducedMotion,trialScrim});
   enterNeutral(h);
   trialScrim.opacity=0.83;
   trialScrim.target=1;
   h.admit(5210);h.withdraw(5210,'new accepted native scene');
   assert.equal(h.state.blend.deadline,6710);
   assert.ok(Math.abs(Number(h.styling.get('--a2-scrim-opacity'))-0.18)<0.001);
   assert.equal(h.classes.has('a2-scrim-projected'),true);
   h.present(5960,5960);
   assert.ok(Math.abs(Number(h.styling.get('--a2-scrim-opacity'))-0.59)<1e-12);
   h.present(6710,6710);
   assert.equal(h.styling.has('--a2-scrim-opacity'),false);
   assert.equal(h.classes.has('a2-scrim-projected'),false);
 });
}
test('valid before-cutoff equivalent uses the same scrim clock while numeric weight has a different starting value',()=>{
 const trialScrim={opacity:0.08,target:0};
 const h=lateReturnFixture({trialScrim});
 h.pending();
 trialScrim.target=1;
 h.admit(4822);h.withdraw(4822,'new accepted native scene');
 assert.ok(Math.abs(Number(h.styling.get('--a2-scrim-opacity'))-0.08)<0.001);
 assert.ok(h.state.blend.weight>0.13);
 h.present(5572,5572);
 assert.equal(Number(h.styling.get('--a2-scrim-opacity')),0.54);
});
test('an interrupted or high-contrast scene cannot retain scrim styling',()=>{
 for(const change of ['interrupt','contrast']){
  const trialScrim={opacity:0,target:0};
  const h=lateReturnFixture({trialScrim});
  enterNeutral(h);
  trialScrim.target=1;
  h.admit(5210);h.withdraw(5210,'new accepted native scene');
  assert.equal(h.classes.has('a2-scrim-projected'),true);
  if(change==='interrupt')h.admit(5410,'different','clear');
  else h.card.dataset.appearance='contrast';
  h.present(5410,5410);
  assert.equal(h.styling.has('--a2-scrim-opacity'),false);
  assert.equal(h.classes.has('a2-scrim-projected'),false);
 }
});

test('a deferred neutral write seeds the scrim from the opacity actually displayed at commit',async()=>{
 const trialScrim={opacity:.18,target:0};
 const h=lateReturnFixture({trialScrim,deferMask:true});
 while(h.pendingCount)await h.finishMask();
 h.pending();h.changeMask();h.setWeather(null);h.present(5100,5100);
 assert.ok(h.pendingCount>0);
 trialScrim.opacity=.12;await h.finishMask(5120);
 assert.ok(h.visible);
 trialScrim.target=1;h.admit(5210);h.withdraw(5210,'new accepted native scene');
 while(h.pendingCount)await h.finishMask();
 assert.ok(Math.abs(Number(h.styling.get('--a2-scrim-opacity'))-.12)<.002);
});
test('failed, cancelled or contrast-invalid neutral decode cannot seed a stale scrim endpoint',async()=>{
 for(const action of ['reject','cancel','contrast']){
  const trialScrim={opacity:.18,target:0};
  const h=lateReturnFixture({trialScrim,deferMask:true});
  while(h.pendingCount)await h.finishMask();
  h.pending();h.changeMask();h.setWeather(null);h.present(5100,5100);
  assert.ok(h.pendingCount>0);
  trialScrim.opacity=.12;
  if(action==='reject')await h.rejectMask(5120);
  else{
   if(action==='cancel')h.s.window.SalahSkyPreview.clear('manual control');
   else h.card.dataset.appearance='contrast';
   await h.finishMask(5120);
  }
  delete h.card.dataset.appearance;
  trialScrim.target=1;
  h.admit(5210);h.withdraw(5210,'new accepted native scene');
  while(h.pendingCount)await h.finishMask(5220);
  assert.equal(h.styling.has('--a2-scrim-opacity'),false,action);
 }
});

function paletteFixture(options={}){
 const wet=['rgb(132, 176, 207)','rgb(102, 153, 191)'],neutral=['rgb(255, 226, 150)','rgb(249, 194, 124)'];
 const palette={current:wet,displayed:wet,neutral,useNeutral:false};
 return {h:lateReturnFixture({...options,trialPalette:palette}),palette,wet,neutral};
}
for(const reducedMotion of [false,true]){
 test('decorative palette uses displayed old and current endpoints through both weather clocks, reduced='+reducedMotion,()=>{
  const {h,palette,wet,neutral}=paletteFixture({reducedMotion});
  h.pending();
  const active=h.styling.get('--a2-decor-accent');
  assert.ok(active.includes(wet[0]));
  assert.ok(active.includes(neutral[0]));
  assert.match(h.styling.get('--a2-decor-accent2'),/rgb\(249, 194, 124\)/);
  palette.useNeutral=true;h.setWeather(null);h.present(5100,5100);
  assert.equal(h.styling.has('--a2-decor-accent'),false,'ordinary neutral owns its accepted palette at cutoff');
  assert.equal(h.s.getComputedStyle(h.card).getPropertyValue('--decoration-accent'),neutral[0]);
  palette.useNeutral=false;
  h.admit(5210);h.withdraw(5210,'new accepted native scene');
  assert.equal(h.state.blend.deadline,6710);
  assert.match(h.styling.get('--a2-decor-accent'),/rgb\(255, 226, 150\)/);
  h.present(5960,5960);
  assert.equal(h.styling.get('--a2-decor-accent'),'color-mix(in srgb, '+neutral[0]+' 50%, '+wet[0]+')');
  assert.equal(h.card.style.getPropertyValue('--accent'),wet[0],'ordinary focus and weather emphasis remain native');
  h.present(6710,6710);
  assert.equal(h.styling.has('--a2-decor-accent'),false);
  assert.equal(h.s.getComputedStyle(h.card).getPropertyValue('--decoration-accent'),wet[0]);
 });
}
test('an interrupted appearance or high contrast drops only the optional decorative override',()=>{
 for(const kind of ['interruption','contrast']){
  const {h,palette}=paletteFixture();
  h.pending();
  palette.useNeutral=true;h.setWeather(null);h.present(5100,5100);
  palette.useNeutral=false;
  h.admit(5210);h.withdraw(5210,'new accepted native scene');
  assert.ok(h.styling.has('--a2-decor-accent'));
  if(kind==='contrast')h.card.dataset.appearance='contrast';
  else h.admit(5400,'different','clear');
  h.present(5410,5410);
  assert.equal(h.styling.has('--a2-decor-accent'),false);
  assert.equal(h.styling.has('--a2-decor-accent2'),false);
 }
});
test('delayed neutral paint stores its actual decorative endpoint when it finally displays',async()=>{
 const {h,palette}=paletteFixture({deferMask:true});
 while(h.pendingCount)await h.finishMask();
 h.pending();h.changeMask();palette.useNeutral=true;h.setWeather(null);h.present(5100,5100);
 assert.ok(h.pendingCount>0);
 palette.neutral=['rgb(231, 201, 153)','rgb(236, 196, 150)'];
 await h.finishMask(5120);
 palette.useNeutral=false;
 h.admit(5210);h.withdraw(5210,'new accepted native scene');
 while(h.pendingCount)await h.finishMask(5220);
 assert.match(h.styling.get('--a2-decor-accent'),/rgb\(231, 201, 153\)/);
 assert.doesNotMatch(h.styling.get('--a2-decor-accent'),/rgb\(255, 226, 150\)/);
});

// R002F-A2 optical endpoints: native raster scalar is bound to its guarded visible capture.
function opticalEndpointFixture(options={}){
 let weight=1;const raw=new Uint8ClampedArray(325*530*4),i=(19*325+9)*4;
 const setWeight=w=>{weight=w;raw.set([68,151,201,Math.round(200*w)],i);};setWeight(1);
 const h=lateReturnFixture({...options,trialCloudRGBA:raw,trialCloudWeight:()=>weight,skyMs:0});
 return {h,raw,i,setWeight};
}
for(const reducedMotion of [false,true]){
 test('before-cutoff equal admission starts from the actual displayed cloud scalar, reduced='+reducedMotion,()=>{
  const {h,raw,i,setWeight}=opticalEndpointFixture({reducedMotion});
  setWeight(.27);h.pending();
  assert.equal(h.opticalSamples.cloud[i+3],54);
  // The numerical blend is ~.866 neutral; the actual sampled cloud is .27.
  // An implementation that infers cloud alpha as 1-backgroundWeight is wrong.
  assert.ok(h.state.blend.weight>.86&&h.state.blend.weight<.87);
  setWeight(1);h.admit(4822);h.withdraw(4822,'new accepted native scene');
  assert.equal(h.state.blend.deadline,6322);
  assert.equal(h.opticalSamples.cloud[i+3],54,'equal admission preserves the guarded displayed optical endpoint');
  assert.equal(h.opticalSamples.solar[i+3],201,'Sun uses that same effective cloud alpha');
  assert.equal(raw[i+3],200,'the current raw raster remains intact');
  assert.equal(h.state.composition.opticalCloud.weight,.27);
  h.present(5572,5572);
  assert.equal(h.state.composition.opticalCloud.weight,.635);
  h.admit(5700);h.present(5800,5800);
  assert.equal(h.state.blend.deadline,6322,'repeat admission cannot renew the clock');
  h.present(6322,6322);
  assert.equal(h.state.composition.opticalCloud,null);
  assert.equal(h.opticalSamples.cloud,raw,'original deadline finishes at the full current raster');
 });
}
test('a prepared-only outgoing optical scalar cannot replace the last guarded displayed endpoint',async()=>{
 const {h,i,setWeight}=opticalEndpointFixture({deferMask:true});await h.finishMask();
 setWeight(.27);h.pending();
 assert.equal(h.opticalSamples.cloud[i+3],54);
 const first=h.draws.length;
 // A different raw cloud can be prepared while a changed mask is not ready.
 h.changeMask();setWeight(.12);h.present(4901,4901);
 assert.ok(h.pendingCount>0);assert.equal(h.draws.length,first);
 setWeight(1);h.admit(4922);h.withdraw(4922,'new accepted native scene');
 while(h.pendingCount)await h.finishMask(4930);
 assert.ok(h.state.blend);
 assert.equal(h.state.blend.deadline,6422);
 assert.ok(h.state.composition.opticalCloud,'the current source receives the last displayed cloud endpoint');
 assert.equal(h.state.composition.opticalCloud.weight,.27,'uncommitted .12 capture was never a displayed endpoint');
});
test('fully neutral post-cutoff return retains its original zero endpoint',()=>{
 const {h,i,setWeight}=opticalEndpointFixture();setWeight(.27);h.pending();
 setWeight(0);h.setWeather(null);h.present(5100,5100);
 setWeight(1);h.admit(5210);h.withdraw(5210,'new accepted native scene');
 assert.equal(h.state.composition.opticalCloud.weight,0);
 assert.equal(h.opticalSamples.cloud[i+3],0);
 h.present(5960,5960);assert.equal(h.state.composition.opticalCloud.weight,.5);
 h.present(6710,6710);assert.equal(h.state.composition.opticalCloud,null);
});
test('generation revocation prevents a prepared optical return from publishing',async()=>{
 const {h,setWeight}=opticalEndpointFixture({deferMask:true});await h.finishMask();setWeight(.27);h.pending();
 h.changeMask();setWeight(1);h.admit(4822);h.withdraw(4822,'new accepted native scene');
 const prior=h.draws.length;h.nextGeneration();h.at(4840);h.s.window.SalahSkyPreview.clear('manual change');
 while(h.pendingCount)await h.finishMask(4850);
 assert.equal(h.draws.length,prior);assert.equal(h.visible,false);
});
test('an early 503 neutralisation can seed a current equal return without extending the old cutoff',()=>{
 const {h,i,setWeight}=opticalEndpointFixture();setWeight(.5);h.setWeather(null,'neutralising',4500,3000);h.present(3750,3750);
 assert.equal(h.state.blend.deadline,4500);assert.equal(h.opticalSamples.cloud[i+3],100);
 setWeight(1);h.admit(3800);h.withdraw(3800,'new accepted native scene');
 assert.ok(h.state.blend,'the current equivalent source has a valid displayed neutral endpoint');
 assert.equal(h.state.blend.deadline,5300,'current admission uses its already recorded 1500 ms');
 assert.equal(h.state.composition.opticalCloud.weight,.5);
 h.present(4550,4550);assert.equal(h.state.composition.opticalCloud.weight,.75);
 h.present(5300,5300);assert.equal(h.state.composition.opticalCloud,null);
});
test('an interrupted equivalent admission cannot give its optical endpoint to a different identity',()=>{
 const {h,setWeight}=opticalEndpointFixture();setWeight(.27);h.pending();setWeight(1);h.admit(4822);h.withdraw(4822,'new accepted native scene');
 assert.ok(h.state.composition.opticalCloud,'the first uninterrupted admission owns its displayed endpoint');
 assert.equal(h.state.composition.opticalCloud.weight,.27);
 h.admit(4900,'different','clear');h.admit(4901);h.present(4901,4901);
 assert.equal(h.state.blend,null);assert.equal(h.state.composition.opticalCloud,null);
});
test('native optical cloud support uses captured alpha without a second native attenuation',()=>{
 const raw=new Uint8ClampedArray(325*530*4),i=(19*325+9)*4;
 let weight=1/1500;
 const h=lateReturnFixture({trialCloudRGBA:raw,trialCloudWeight:()=>weight,skyMs:0});
 h.present(101,101);
 assert.ok(h.state.composition.opticalCloud,'the native optical raster owns displayed column support');
 assert.equal(h.state.composition.opticalCloud.weight,weight);
 assert.equal(h.opticalSamples.cloud,raw,'already attenuated native pixels are not copied or multiplied again');
 assert.equal(h.opticalSamples.solar[3],255);
 assert.deepEqual(h.rain.map(drop=>drop.hidden),[true,true,true],'zero captured alpha cannot support visible drops');
 raw.set([68,151,201,1],i);weight=.25;h.present(251,251);
 assert.equal(h.opticalSamples.cloud[i+3],1,'one alpha code remains one alpha code');
 assert.equal(h.opticalSamples.solar[i+3],254);
 assert.deepEqual(h.rain.map(drop=>drop.hidden),[false,true,true]);
 assert.equal(h.state.composition.opticalCloud.columnAlpha[9],1);
 weight=1;h.present(401,401);
 assert.equal(h.state.composition.opticalCloud,null,'the ordinary complete raster returns support to its existing native owner');
 assert.deepEqual(h.rain.map(drop=>drop.hidden),[false,false,false]);
});
test('prepared native optical support waits for its guarded visible commit',async()=>{
 const raw=new Uint8ClampedArray(325*530*4),i=(19*325+9)*4;let weight=1;
 raw.set([68,151,201,200],i);
 const h=lateReturnFixture({trialCloudRGBA:raw,trialCloudWeight:()=>weight,skyMs:0,deferMask:true});await h.finishMask();
 const draws=h.draws.length;h.changeMask();raw.fill(0);weight=1/1500;h.present(150,150);
 assert.equal(h.draws.length,draws);assert.deepEqual(h.rain.map(drop=>drop.hidden),[false,false,false]);
 await h.finishMask(160);
 assert.deepEqual(h.rain.map(drop=>drop.hidden),[true,true,true]);
 h.s.window.SalahSkyPreview.dispose();
 assert.deepEqual(h.rain.map(drop=>drop.hidden),[false,false,false],'only the owning preview removes its projection on disposal');
});
test('a missing completed-raster scalar cannot become a full-opacity neutral return endpoint',()=>{
 const {h,raw,i,setWeight}=opticalEndpointFixture();setWeight(.27);h.pending();
 const draws=h.draws.length;
 setWeight(null);raw[i+3]=200;h.present(4901,4901);
 assert.equal(h.draws.length,draws,'missing completed-raster metadata cannot commit a neutral endpoint');
 assert.equal(h.state.composition.cloudDisplayWeight,.27);
 setWeight(1);h.admit(4922);h.withdraw(4922,'new accepted native scene');
 assert.equal(h.state.composition.opticalCloud.weight,.27,'the actual guarded endpoint survives the rejected candidate');
});


// Complementary return-boundary correction: display retirement and an independently
// current ordinary preparation have distinct custody, but share all existing guards.
async function terminalReturnMaskFixture({changedMask=true}={}){
 const h=lateReturnFixture({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true,trialCloudWeight:()=>1});
 await h.finishMask();h.pending();h.present(5000,5000);
 h.admit(5210);h.withdraw(5210,'new accepted native scene');h.present(6600,6600);
 const old=h.s.window.SalahSkyPreview.frame,utc=h.state.utcMs,draws=h.state.draws;
 assert.equal(h.state.blend.deadline,6710);
 if(changedMask)h.changeMask();
 h.present(6710,6710);
 assert.equal(old.current(),false,'the expired mixture never becomes current again');
 return {h,old,utc,draws};
}

for(const changedMask of [false,true])test('A2 terminal ordinary mask keeps its current endpoint, changed='+changedMask,async()=>{
 const {h,old,utc,draws}=await terminalReturnMaskFixture({changedMask});
 if(changedMask){
  assert.equal(h.visible,false,'the expired display retires while its replacement decodes');
  assert.equal(h.state.draws,draws);
  await h.finishMask(6711);
 }
 assert.equal(h.visible,true,'the first eligible ordinary preparation must publish');
 assert.equal(h.state.blend,null);assert.equal(old.current(),false);
 assert.equal(h.state.utcMs,utc,'decoding is not a reason to recalculate or post-date the current endpoint');
 assert.equal(h.getCurrentCalls(),1);assert.equal(h.state.draws,draws+1);
 assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
});

for(const elapsed of [200,201])test('A2 terminal ordinary mask keeps the first foreground clock at '+elapsed+' ms',async()=>{
 const {h,old,utc,draws}=await terminalReturnMaskFixture();
 await h.finishMask(6710+elapsed);
 assert.equal(old.current(),false);assert.equal(h.getCurrentCalls(),1);
 if(elapsed===200){
  assert.equal(h.visible,true);assert.equal(h.state.utcMs,utc);assert.equal(h.state.draws,draws+1);
 }else{
  assert.equal(h.visible,false);assert.equal(h.state.draws,draws);
  assert.match(h.state.deadlineMisses.at(-1)?.reason??'',/foreground too old/);
 }
});

for(const invalidation of ['generation','paused','cloud','viewport','refined','explicit-clear'])test('A2 terminal ordinary mask cannot survive '+invalidation+' revocation',async()=>{
 const {h,old,draws}=await terminalReturnMaskFixture();
 const native=h.s.window.SalahNativeSkyHost,capture=native.capture;
 if(invalidation==='generation')h.nextGeneration();
 if(invalidation==='paused')native.capture=(...args)=>({...capture(...args),paused:true});
 if(invalidation==='cloud')native.cloudsCurrent=()=>false;
 if(invalidation==='viewport')h.setBounds({left:1,top:0,width:325,height:530});
 if(invalidation==='refined')h.classes.add('real-sky-composed');
 if(invalidation==='explicit-clear')h.s.window.SalahSkyPreview.clear('controlled explicit revocation');
 await h.finishMask(6711);
 assert.equal(old.current(),false);
 if(invalidation==='generation'){
  // The rejected old preparation may use the existing bounded same-task retry
  // and already decoded resource for a newly calculated, eligible generation.
  assert.equal(h.getCurrentCalls(),2);assert(h.state.utcMs>=6711);
  assert.equal(h.state.draws,draws+1);assert.equal(h.visible,true);
  assert.match(h.state.deadlineMisses.at(-1)?.reason??'',/superseded during mask decode/);
  assert.equal(h.s.window.SalahSkyPreview.frame.current(),true);
 }else{
  assert.equal(h.state.draws,draws,'revoked completion cannot write pixels');
  assert.equal(h.visible,false,'no expired display can be restored');
 }
});


test('A2 terminal ordinary mask includes final lunar work in its first foreground clock',async()=>{
 const {h,old,draws}=await terminalReturnMaskFixture();
 h.s.window.SalahMoonDetail.compose=()=>h.at(h.now+2);
 await h.finishMask(6909);
 assert.equal(h.now,6911);assert.equal(old.current(),false);
 assert.equal(h.visible,false);assert.equal(h.state.draws,draws);
 assert.match(h.state.deadlineMisses.at(-1)?.reason??'',/foreground too old/);
});

// Outgoing scrim proposal: actual host execution with an explicit style-state
// model. These are offline source controls, not a WebKit CSS-transition proof.
function outgoingScrimFixture(options={}){
 const trialScrim={opacity:options.opacity??.82,target:1};
 let weight=1,readCost=0,retirementReadCost=0;
 const h=lateReturnFixture({...options,trialScrim,trialCloudWeight:()=>weight});
 const scrim=h.card.querySelector('.scrim'),declarations=new Map(),priorities=new Map();
 let last=trialScrim.opacity,tail=null,settled=null;
 const events=[];
 scrim.style={
  getPropertyValue:k=>declarations.get(k)??'',getPropertyPriority:k=>priorities.get(k)??'',
  setProperty(k,v,p=''){
   events.push({kind:'inline-set',k,v,p,at:h.now});
   if(k==='transition'){
    for(const q of ['transition-property','transition-duration','transition-delay','transition-timing-function','transition-behavior']){declarations.delete(q);priorities.delete(q);}
   }
   declarations.set(k,String(v));priorities.set(k,p);
  },
  removeProperty(k){
   events.push({kind:'inline-remove',k,at:h.now});
   if(k==='transition')for(const q of ['transition-property','transition-duration','transition-delay','transition-timing-function','transition-behavior']){declarations.delete(q);priorities.delete(q);}
   declarations.delete(k);priorities.delete(k);
  }
 };
 const originalStyle=h.s.getComputedStyle;
 h.s.getComputedStyle=el=>{
  if(el!==scrim)return originalStyle(el);
  if(readCost){const cost=readCost;readCost=0;h.at(h.now+cost);events.push({kind:'ordinary-style-read-cost',cost,at:h.now});}
  const none=declarations.get('transition')==='none';
  if(none&&retirementReadCost){const cost=retirementReadCost;retirementReadCost=0;h.at(h.now+cost);events.push({kind:'retirement-style-read-cost',cost,at:h.now});}
  let opacity;
  if(h.classes.has('a2-scrim-projected'))opacity=Number(h.styling.get('--a2-scrim-opacity'));
  else if(none){opacity=trialScrim.target;tail=null;settled=opacity;}
  else opacity=tail??settled??trialScrim.opacity;
  last=opacity;events.push({kind:'computed-style-read',opacity,none,at:h.now});
  return {opacity:String(opacity),getPropertyValue:k=>k==='--weather-scrim-target'?String(trialScrim.target):''};
 };
 const remove=h.card.classList.remove;
 h.card.classList.remove=k=>{
  if(k==='a2-scrim-projected'&&h.classes.has(k)){
   const projected=Number(h.styling.get('--a2-scrim-opacity'));
   const from=Number.isFinite(projected)?projected:last;
   tail=declarations.get('transition')==='none'?null:from;
   events.push({kind:'projection-removed',tail,at:h.now});
  }
  return remove(k);
 };
 const capture=h.s.NativeForegroundCapture.prototype.capture;
 h.s.NativeForegroundCapture.prototype.capture=function(...args){events.push({kind:'foreground-read',at:h.now});return capture.apply(this,args);};
 return Object.assign(h,{trialScrim,events,scrim,declarations,priorities,
  weight(value){weight=value;},slowRead(ms){readCost=ms;},slowRetirement(ms){retirementReadCost=ms;},
  displayedScrim(){return Number(h.s.getComputedStyle(scrim).opacity);},
  hold(at=150){trialScrim.target=0;h.setWeather(null,'held',5000,null,3500);h.present(at,at);},
  ordinaryOpacity(value){trialScrim.opacity=value;},
  neutral(at=5000){weight=0;h.setWeather(null);h.present(at,at);}
 });
}

for(const reducedMotion of [false,true])test('OUTGOING held shading preserves its actual committed endpoint, reduced='+reducedMotion,()=>{
 const h=outgoingScrimFixture({reducedMotion});h.hold();
 assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.82);
 assert.equal(h.classes.has('a2-scrim-projected'),true);
 h.ordinaryOpacity(.21);h.present(262,262);
 assert.equal(h.displayedScrim(),.82,'factual ordinary CSS target cannot fade an unchanged held cloud');
 assert.equal(h.s.window.SalahNativeSkyHost.capture().weather,null,'factual permission remains withdrawn');
 assert.equal(h.state.retained,true);
});

test('OUTGOING decay follows the completed captured scalar once, not numerical neutral fraction',()=>{
 const h=outgoingScrimFixture({opacity:.8});h.hold();h.weight(.6);h.present(4100,4100);
 assert.equal(h.state.blend.weight,601/1500,'existing 1 ms numerical preparation cost remains part of the clock');
 assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.48);
 assert.equal(h.state.composition.cloudDisplayWeight,.6);
 assert.equal(h.state.composition.opticalCloud.weight,.6);
});

test('OUTGOING first capture without completed scalar cannot invent an endpoint',()=>{
 const h=outgoingScrimFixture();h.weight(null);h.hold();
 assert.equal(h.styling.has('--a2-scrim-opacity'),false);
 h.ordinaryOpacity(.31);h.weight(1);h.present(262,262);
 assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.31,'first eligible visible endpoint is read now, never backdated');
});

test('OUTGOING original cutoff removes the owner and leaves no modelled CSS tail',()=>{
 const h=outgoingScrimFixture();h.hold();h.weight(.4);h.present(4400,4400);
 assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.82*.4);
 h.neutral(5000);
 assert.equal(h.styling.has('--a2-scrim-opacity'),false);
 assert.equal(h.classes.has('a2-scrim-projected'),false);
 assert.equal(h.displayedScrim(),0,'cutoff must not start a second ordinary .9s fade');
 assert.equal(h.declarations.size,0,'temporary transition override must be gone');
});

test('OUTGOING shortened original cutoff remains exact without a renewed lease',()=>{
 const h=outgoingScrimFixture();h.hold();
 h.weight(.2);h.setWeather(null,'held',600,null,200);h.present(450,450);
 h.neutral(600);
 assert.equal(h.displayedScrim(),0);assert.equal(h.classes.has('a2-scrim-projected'),false);
});

test('OUTGOING retirement style cost occurs before fresh foreground preparation',()=>{
 const h=outgoingScrimFixture();h.hold();h.weight(.4);h.present(4400,4400);h.events.length=0;
 h.slowRetirement(250);h.neutral(5000);
 const cost=h.events.find(e=>e.kind==='retirement-style-read-cost');assert.ok(cost);
 const captures=h.events.filter(e=>e.kind==='foreground-read');assert.ok(captures.length>0);
 assert.ok(captures.every(e=>e.at>=cost.at),'no fresh foreground snapshot predates retirement flush');
 assert.equal(h.state.status,'ready');assert.equal(h.displayedScrim(),0);
});

test('OUTGOING slow final style read cannot publish foreground or its new opacity',()=>{
 const h=outgoingScrimFixture();h.hold();const count=h.draws.length;
 h.weight(.6);h.slowRead(250);h.present(4100,4100);
 assert.equal(h.draws.length,count,'existing first-read foreground fence rejects the costly candidate');
 assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.82,'failed candidate cannot change visible opacity');
 assert.equal(h.visible,true,'eligible previous frame remains');
});

test('OUTGOING delayed neutral mask cannot retain positive shading beyond cutoff',async()=>{
 const h=outgoingScrimFixture({deferMask:true});await h.finishMask();h.hold();
 h.weight(.2);h.changeMask();h.present(4800,4800);assert.ok(h.pendingCount);
 h.neutral(5000);while(h.pendingCount)await h.finishMask(5050);
 assert.equal(h.classes.has('a2-scrim-projected'),false);assert.equal(h.displayedScrim(),0);
});

test('OUTGOING genuine changed weather and contrast release owned styling',()=>{
 for(const change of ['weather','contrast']){
  const h=outgoingScrimFixture();h.hold();
  if(change==='weather')h.setWeather('clear');else h.card.dataset.appearance='contrast';
  h.ordinaryOpacity(0);h.present(300,300);
  assert.equal(h.classes.has('a2-scrim-projected'),false,change);
  assert.equal(h.styling.has('--a2-scrim-opacity'),false,change);
  assert.equal(h.declarations.size,0,change);
 }
});

test('OUTGOING disposal restores transition declarations and stale cleanup cannot alter a successor',()=>{
 const h=outgoingScrimFixture();
 h.scrim.style.setProperty('transition-duration','2s','important');
 h.scrim.style.setProperty('transition-property','opacity');h.hold();
 const old=h.s.window.SalahSkyPreview;old.dispose();
 assert.equal(h.displayedScrim(),0);assert.equal(h.classes.has('a2-scrim-projected'),false);
 assert.equal(h.declarations.get('transition-duration'),'2s');assert.equal(h.priorities.get('transition-duration'),'important');
 assert.equal(h.declarations.get('transition-property'),'opacity');
 const n=outgoingScrimFixture();n.hold();const retired=n.s.window.SalahSkyPreview,successor={};
 n.s.window.SalahSkyPreview=successor;n.s.testCard=n.card;n.s.testSuccessor=successor;
 vm.runInContext('scrimOwners.set(testCard,testSuccessor)',n.s);
 n.styling.set('--a2-scrim-opacity','.35');const events=n.events.length;retired.dispose();
 assert.equal(n.styling.get('--a2-scrim-opacity'),'.35');assert.equal(n.classes.has('a2-scrim-projected'),true);
 assert.equal(n.events.length,events,'stale instance cannot read/override successor transitions');
});

test('OUTGOING current equivalent renewal before onset retires ownership without changing facts',()=>{
 const h=outgoingScrimFixture({opacity:1});h.hold();h.trialScrim.target=1;h.admit(500);h.present(500,500);
 assert.equal(h.s.window.SalahNativeSkyHost.capture().weather,'wet');assert.equal(h.state.blend,null);
 assert.equal(h.displayedScrim(),1);assert.equal(h.classes.has('a2-scrim-projected'),false);
});

test('OUTGOING delayed first held commit acquires the actually visible style after decode',async()=>{
 const h=outgoingScrimFixture({deferMask:true});await h.finishMask();h.changeMask();h.hold();
 assert.equal(h.styling.has('--a2-scrim-opacity'),false,'uncommitted preparation grants no style');
 h.ordinaryOpacity(.37);await h.finishMask(180);
 assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.37);
 h.ordinaryOpacity(.13);h.present(300,300);assert.equal(h.displayedScrim(),.37);
});

test('OUTGOING changed successor during mask decode cannot receive stale opacity',async()=>{
 const h=outgoingScrimFixture({deferMask:true});await h.finishMask();h.hold();
 h.weight(.6);h.changeMask();h.present(4100,4100);assert.ok(h.pendingCount);
 h.setWeather('clear');h.ordinaryOpacity(0);await h.finishMask(4120);
 while(h.pendingCount)await h.finishMask(4130);
 assert.equal(h.classes.has('a2-scrim-projected'),false);
 assert.equal(h.styling.has('--a2-scrim-opacity'),false);
 assert.equal(h.s.window.SalahNativeSkyHost.capture().weather,'clear');
 assert.equal(h.displayedScrim(),0);
});


test('COLD sub-budget style read crossing original cutoff cannot publish expired foreground or leave a CSS tail',()=>{
 const h=outgoingScrimFixture();h.hold();h.weight(.1);h.slowRead(150);
 const before=h.draws.length;
 h.present(4900,4900);
 const evidence={now:h.now,before,after:h.draws.length,draws:h.draws.slice(before),visible:h.visible,
  projected:h.classes.has('a2-scrim-projected'),scrim:h.displayedScrim(),status:h.state,events:h.events};
 fs.writeFileSync(new URL('../../../cutoff-crossing.json',import.meta.url),JSON.stringify(evidence,null,2));
 assert.equal(h.displayedScrim(),0,'no positive CSS tail may remain at the expired original deadline');
 assert.equal(h.draws.slice(before).some(at=>at>=5000),false,'candidate prepared within the lease cannot publish expired held pixels');
});


test('COLD rejected decode with a genuine current successor retires outgoing style while appearance lease remains valid',async()=>{
 const h=outgoingScrimFixture({deferMask:true});await h.finishMask();h.hold();
 h.changeMask();h.present(262,262);assert.equal(h.pendingCount,1);
 h.setWeather('clear','changing',5000,280);h.trialScrim.target=0;
 await h.rejectMask(280);
 const evidence={now:h.now,projected:h.classes.has('a2-scrim-projected'),authored:h.styling.get('--a2-scrim-opacity'),scrim:h.displayedScrim(),visible:h.visible,state:h.state,events:h.events};
 fs.writeFileSync(new URL('../../../changed-successor-rejected-decode.json',import.meta.url),JSON.stringify(evidence,null,2));
 assert.equal(h.classes.has('a2-scrim-projected'),false,'a rejected decode must also retire an invalid outgoing style owner');
 assert.equal(h.displayedScrim(),0,'current successor receives its ordinary target');
});


test('COLD currentness matrix preserves source boundaries outside the two disclosed gaps',async()=>{
 const findings=[];
 for(const weight of [null,NaN,-1,1.1,0]){
  const h=outgoingScrimFixture();h.weight(weight);h.hold();
  assert.equal(h.classes.has('a2-scrim-projected'),false,'invalid or zero initial scalar cannot acquire a positive endpoint');
  h.weight(.5);h.ordinaryOpacity(.31);h.present(262,262);
  assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.31,'later finite scalar acquires the actual endpoint');
  h.weight(.25);h.present(380,380);
  assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.155,'ratio is relative to the actual acquired scalar');
  findings.push({control:'initial-scalar',weight:Number.isNaN(weight)?'NaN':weight,endpoint:.31,next:.155});
 }
 for(const invalidation of ['generation','paused','cloud','viewport','contrast','disposed','stale-owner']){
  const h=outgoingScrimFixture({deferMask:true});await h.finishMask();h.hold();
  h.changeMask();h.weight(.5);h.present(262,262);const before=h.draws.length;
  const preview=h.s.window.SalahSkyPreview,native=h.s.window.SalahNativeSkyHost,capture=native.capture;
  if(invalidation==='generation')h.nextGeneration();
  if(invalidation==='paused')native.capture=(...a)=>({...capture(...a),paused:true});
  if(invalidation==='cloud')native.cloudsCurrent=()=>false;
  if(invalidation==='viewport')h.setBounds({left:1,top:0,width:325,height:530});
  if(invalidation==='contrast')h.card.dataset.appearance='contrast';
  if(invalidation==='disposed')preview.dispose();
  if(invalidation==='stale-owner'){
   const successor={};h.s.window.SalahSkyPreview=successor;h.s.coldCard=h.card;h.s.coldSuccessor=successor;
   vm.runInContext('scrimOwners.set(coldCard,coldSuccessor)',h.s);h.styling.set('--a2-scrim-opacity','.35');preview.dispose();
  }
  await h.finishMask(280);
  if(invalidation==='viewport'){
   assert.equal(h.draws.length,before);assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.82,'rejected geometry cannot publish the new scalar');
  }else if(invalidation==='stale-owner'){
   assert.equal(h.styling.get('--a2-scrim-opacity'),'.35');assert.equal(h.draws.length,before);
  }else assert.equal(h.classes.has('a2-scrim-projected'),false,invalidation+' must release invalid outgoing style');
  findings.push({control:invalidation,drawDelta:h.draws.length-before,projected:h.classes.has('a2-scrim-projected'),authored:h.styling.get('--a2-scrim-opacity')??null});
 }
 {
  const h=outgoingScrimFixture();h.hold();h.weight(.4);h.present(4400,4400);
  assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.328);
  h.trialScrim.target=1;h.weight(1);h.admit(4500);h.present(4500,4500);
  assert.equal(h.state.blend.deadline,6000);
  h.admit(4700);h.present(5250,5250);
  assert.equal(h.state.blend.deadline,6000);assert.ok(Math.abs(Number(h.styling.get('--a2-scrim-opacity'))-.664)<1e-12);
  const native=h.s.window.SalahNativeSkyHost,capture=native.capture;
  native.capture=(...a)=>({...capture(...a),utcMs:capture(...a).utcMs+5000});h.present(5400,5400);
  assert.equal(h.classes.has('a2-scrim-projected'),false);
  findings.push({control:'return-original-admission-and-clock-discontinuity',deadline:6000,halfOpacity:.664,clockRevoked:true});
 }
 {
  const h=outgoingScrimFixture();h.hold();h.weight(.2);h.setWeather(null,'held',600,null,200);h.present(450,450);
  h.setWeather(null,'held',5000,null,3500);h.present(650,650);
  assert.equal(h.displayedScrim(),0);assert.equal(h.classes.has('a2-scrim-projected'),false);
  findings.push({control:'shortened-deadline-cannot-be-lengthened',originalDeadline:600,observation:650,opacity:0});
 }

 {
  const h=outgoingScrimFixture({deferMask:true});await h.finishMask();h.hold();
  h.changeMask();h.present(262,262);h.setWeather('clear','changing',5000,280);h.trialScrim.target=0;
  await h.finishMask(280);
  assert.equal(h.classes.has('a2-scrim-projected'),false);assert.equal(h.displayedScrim(),0);
  findings.push({control:'changed-successor-successful-decode',projected:false,opacity:0});
 }
 for(const cost of [98,201]){
  const h=outgoingScrimFixture();h.hold();h.weight(.1);h.slowRead(cost);h.present(4900,4900);
  if(cost===98){assert.equal(h.now,4999);assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.082);}
  else {assert.equal(h.classes.has('a2-scrim-projected'),false);assert.equal(h.displayedScrim(),0);}
  findings.push({control:'cutoff-cost-bracket',cost,now:h.now,opacity:h.displayedScrim(),projected:h.classes.has('a2-scrim-projected')});
 }
 fs.writeFileSync(new URL('../../../boundary-matrix.json',import.meta.url),JSON.stringify(findings,null,2));
});


// V2 author controls: exact prior126+3-review prefix is unchanged. CSS state is
// the explicit offline model; actual native shorthand behavior remains separate.
for(const priority of ['', 'important'])test('V2 variable transition shorthand survives retirement, priority='+priority,()=>{
 const h=outgoingScrimFixture();
 h.scrim.style.setProperty('--custom-transition','opacity 1.7s linear');
 h.scrim.style.setProperty('transition','var(--custom-transition)',priority);
 h.hold();h.s.window.SalahSkyPreview.dispose();
 assert.equal(h.scrim.style.getPropertyValue('transition'),'var(--custom-transition)');
 assert.equal(h.scrim.style.getPropertyPriority('transition'),priority);
 assert.equal(h.scrim.style.getPropertyValue('--custom-transition'),'opacity 1.7s linear');
 assert.equal(h.displayedScrim(),0);assert.equal(h.classes.has('a2-scrim-projected'),false);
});

test('V2 final viewport cost under200ms cannot cross the original appearance cutoff',()=>{
 const h=outgoingScrimFixture();h.hold();h.weight(.1);const before=h.draws.length;
 let afterStyle=false,costApplied=false;const read=h.s.getComputedStyle;
 h.s.getComputedStyle=el=>{const result=read(el);if(el===h.scrim)afterStyle=true;return result;};
 h.setBounds({get left(){if(afterStyle&&!costApplied){costApplied=true;h.at(h.now+150);}return 0;},top:0,width:325,height:530});
 h.present(4900,4900);
 assert.equal(costApplied,true);assert.equal(h.now,5051);
 assert.equal(h.draws.length,before,'no held image may publish after its original cutoff');
 assert.equal(h.displayedScrim(),0);assert.equal(h.classes.has('a2-scrim-projected'),false);
 assert.match(h.state.deadlineMisses.at(-1)?.reason??'',/expired during decoration/);
});

test('V2 final currentness capture is included in the first-read foreground budget',()=>{
 const h=outgoingScrimFixture();h.hold();h.weight(.6);const before=h.draws.length;
 let afterStyle=false,afterViewport=false,costApplied=false;const read=h.s.getComputedStyle;
 h.s.getComputedStyle=el=>{const result=read(el);if(el===h.scrim)afterStyle=true;return result;};
 h.setBounds({get left(){if(afterStyle)afterViewport=true;return 0;},top:0,width:325,height:530});
 const native=h.s.window.SalahNativeSkyHost,capture=native.capture;
 native.capture=(...args)=>{if(afterViewport&&!costApplied){costApplied=true;h.at(h.now+250);}return capture(...args);};
 h.present(4100,4100);
 assert.equal(costApplied,true);assert.equal(h.now,4351);
 assert.equal(h.draws.length,before,'costly final currentness work cannot publish an over-age foreground');
 assert.equal(Number(h.styling.get('--a2-scrim-opacity')),.82,'rejected candidate cannot publish its new opacity');
 assert.equal(h.visible,true,'independently current old appearance remains visible');
 assert.match(h.state.deadlineMisses.at(-1)?.reason??'',/foreground too old/);
});
