import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {NativeForegroundCapture,NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
import {nativeMoonPublicationCurrent} from '../../real-sky/native-contract.mjs';

// Exercise the actual host with deterministic stage costs. Foreground capture
// is presentation work, while the astronomical job must keep its original UTC.
const source=fs.readFileSync(new URL('../../real-sky/native-preview-host.mjs',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'').replace('export function startNativeSkyPreview','function startNativeSkyPreview');
const refinedSource=fs.readFileSync(new URL('../../real-sky/native-host.mjs',import.meta.url),'utf8');
const refinedClear=refinedSource.slice(refinedSource.indexOf(' function clear('),refinedSource.indexOf(' // Identity/age fences'));
function host({foregroundMs=25,skyMs=30,timeScale=600,parseMs=0,starMs=0,detailMs=0,throwDetail=false,throwForeground=false,bootstrap=false,forbidRasterReadback=false,rasterSize=[325,530],deferMask=false,clearClouds=false,initialHead=null,moonSlot=null,moonTargetEpoch=()=>0}={}){
 let now=0,raf=null,cancelled=0,starRenders=0,headRemovals=0,maskRevision=0;const classes=new Set(),draws=[],pendingMasks=[],canvases=[],visiblePixels=new Uint8ClampedArray(325*530*4),rgba=new Uint8ClampedArray(325*530*4);for(let i=3;i<rgba.length;i+=4)rgba[i]=255;
 // Real publication owner; only the browser Image decode transport is controlled.
 class MaskPublication extends NativeSolarMaskPublication{constructor(){super(()=>({decode(){return deferMask?new Promise((resolve,reject)=>pendingMasks.push(Object.assign(resolve,{reject}))):{then(resolve){resolve();}};} }));}}
 const ctx={putImageData(image){draws.push(now);visiblePixels.set(image.data);},drawImage(){},getImageData:()=>{if(forbidRasterReadback)throw Error('Unnecessary full-size GPU round trip');return {data:rgba};}};
 const canvas=()=>{const c={style:{},setAttribute(){},getContext:()=>ctx,remove(){}};canvases.push(c);return c;};
 const card={prepend(){},style:{setProperty(){},removeProperty(){}},classList:{contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x)}};
 const s={window:{},document:{querySelector:q=>q==='.c'?card:q==='#native-first-paint'?{remove(){headRemovals++;}}:null,createElement:canvas},Uint8ClampedArray,Float64Array,structuredClone,performance:{now:()=>now},requestAnimationFrame:fn=>(raf=fn,1),cancelAnimationFrame(){cancelled++;},ImageData:class{constructor(data,w,h){this.data=data;this.width=w;this.height=h;}},
  nativeResultCurrent:(j,c)=>j.generation===c.generation&&Math.abs(c.utcMs-j.utcMs)<=30000,nativeMoonPublicationCurrent,
  NativeForegroundCapture:class{bottom(){return 0;}capture(){now+=foregroundMs;if(typeof throwForeground==='function'?throwForeground():throwForeground)throw Error('controlled foreground failure');return {cloudRGBA:new Uint8ClampedArray(rgba.length),moonRGBA:new Uint8ClampedArray(rgba.length),native:{}};}prepareSolarMask(clouds,rows){return clearClouds?NativeForegroundCapture.prototype.prepareSolarMask.call(this,clouds,rows):'url("data:image/png;base64,fixture'+maskRevision+'")';}},
  NativeSolarMaskPublication:MaskPublication,
  nativeForegroundRows:()=>530,nativeCloudDisplayFrame:x=>x,encodeNativeFrame:()=>{const bytes=rgba.slice();bytes[0]=Math.round(now)%256;return bytes;},
  NativeStarPreview:class{static async create(pack){if(pack.wait)await pack.wait;return new this(pack);}constructor(pack){now+=parseMs;if(pack.invalid)throw new Error('Invalid catalogue');this.identity={sha256:pack.sha256};}render(){now+=starMs;starRenders++;return {diagnostics:this.identity};}},
  joinNativeStarPreview:(next,bytes,stars)=>({...next,rgba:bytes,raster:{...next.raster,starPreview:stars.diagnostics}}),nativeStarPreviewRegion:()=>rgba,
  renderNativeBackgroundPreview(c){now+=Array.isArray(skyMs)?skyMs.shift()??30:skyMs;return {job:{utcMs:c.utcMs,generation:c.generation,moonSlot:c.moonSlot,native:{moonTargetEpoch:c.moonTargetEpoch}},utcMs:c.utcMs,quality:'test',raster:{linear:new Float64Array(3),width:rasterSize[0],height:rasterSize[1],physicalState:{sun:{altDeg:30}},moonAureole:c.utcMs===0?{factor:.57,distance:22.5}:{factor:.43,distance:25.5}}};}};
 s.window.SalahNativeSkyHost={reconcileClouds(){},cloudsCurrent:()=>true,capture:()=>({utcMs:now*timeScale,generation:1,timeScale,sceneIdentity:'A',lat:1,lon:2,moonSlot:moonSlot?moonSlot():undefined,moonTargetEpoch:moonTargetEpoch()})};
 s.window.SalahMoonDetail={clear(){},compose(){now+=Array.isArray(detailMs)?detailMs.shift()??0:detailMs;if(Array.isArray(throwDetail)?throwDetail.shift():throwDetail)throw Error('controlled detail readback failure');}};
 if(bootstrap)s.window.SalahStarBootstrap=new s.NativeStarPreview({sha256:'same-parent',bootstrapSha256:'seed'});
 if(initialHead)s.window.SalahFirstPaint=initialHead;
 vm.createContext(s);vm.runInContext(source+'\nstartNativeSkyPreview();',s);
 return {s,classes,draws,visiblePixels,changeMask(){maskRevision++;},get visible(){return canvases[0].style.visibility==='visible'&&classes.has('real-sky-preview-ready');},async finishMask(actual=now){now=actual;pendingMasks.shift()();for(let i=0;i<4;i++)await Promise.resolve();},async rejectMask(actual=now){now=actual;pendingMasks.shift().reject(Error('controlled decode failure'));for(let i=0;i<4;i++)await Promise.resolve();},get pendingCount(){return pendingMasks.length;},get headRemovals(){return headRemovals;},get now(){return now;},get starRenders(){return starRenders;},get cancelled(){return cancelled;},get state(){return s.window.SalahSkyPreview.state;},tick(t,actual){now=actual;raf(t);},present(t,actual){now=actual;s.window.SalahSkyPreview.present(t);},withdraw(actual){
  now=actual;
  Object.assign(s,{card,frame:{},job:{},status:{},paintedFrame:{},paintedJob:{},previousPresentation:{},previousMoonBottom:0,ctx:{clearRect(){}},canvas:canvas(),publish(){},solarPublication:{cancel(){}}});
  vm.runInContext(refinedClear+'\nclear("accepted weather changed");',s);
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

test('a preview prepared before the painted slot existed retries once the slot appears during mask decode',async()=>{
 let slot,epoch=0;
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true,moonSlot:()=>slot,moonTargetEpoch:()=>epoch});
 assert.equal(h.pendingCount,1);
 slot={x:268.1,y:55.1};epoch++;
 await h.finishMask(50);
 assert(h.draws.every(t=>t>50),'the slotless prepared frame never reached the canvas');
 assert.equal(h.state.deadlineRetries,1);
 assert.equal(h.state.utcMs,50,'the fresh job carries the painted slot');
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
 assert.equal(h.s.window.SalahSkyPreview.displayed?.moonAureole?.factor,.57);
 assert.equal(h.s.window.SalahSkyPreview.displayed.utcMs,utc);
 h.present(21100,21100);
 assert.equal(h.visible,true);assert.equal(h.state.retained,false);assert.equal(h.state.utcMs,21100);
 assert.equal(h.s.window.SalahSkyPreview.displayed.moonAureole.factor,.43);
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

for(const initiallySlotted of [false,true])test('a committed preview epoch is retained without reuse while its frozen-UTC successor decodes: '+initiallySlotted,async()=>{
 let epoch=0,slot=initiallySlotted?{x:269.5,y:57.7}:null;
 const h=host({foregroundMs:0,skyMs:1,timeScale:0,deferMask:true,moonSlot:()=>slot,moonTargetEpoch:()=>epoch});
 await h.finishMask();const owner=h.s.window.SalahSkyPreview,frame=owner.frame,pixels=h.visiblePixels.slice(),draws=h.draws.length;
 epoch=1;slot={x:266.5,y:57.7};h.changeMask();h.present(200,200);
 assert.equal(h.pendingCount,1);assert.equal(h.visible,true);assert.equal(owner.frame,frame);assert.deepEqual(h.visiblePixels,pixels);
 assert.equal(frame.current(),false,'retained old pixels are not permission to compose that frame again');
 assert.equal(owner.displayed.moonTargetEpoch,0,'observation stays with the committed owner while decode is pending');
 await h.finishMask(210);
 assert.equal(owner.displayed.moonTargetEpoch,1);assert.equal(owner.displayed.utcMs,0);
 assert.notEqual(owner.frame,frame);assert(h.draws.length>draws);assert.notDeepEqual(h.visiblePixels,pixels);
 const current=owner.frame;h.present(400,400);assert.equal(owner.frame,current,'a stable epoch can reuse the ordinary current preview');
});

test('a valid but old preview epoch cannot publish after the native target snaps during mask decode',async()=>{
 let epoch=0,slot={x:269.5,y:57.7};
 const h=host({foregroundMs:0,skyMs:1,timeScale:0,deferMask:true,moonSlot:()=>slot,moonTargetEpoch:()=>epoch});
 epoch=1;slot={x:266.5,y:57.7};await h.finishMask(20);
 assert.equal(h.state.deadlineRetries,1);assert(h.draws.every(t=>t>20),'superseded slotted candidate must remain private');
 assert.equal(h.s.window.SalahSkyPreview.displayed.moonTargetEpoch,1);
});

test('preview publication rechecks the target epoch after fallible lunar detail composition',async()=>{
 let epoch=0;
 const h=host({foregroundMs:0,skyMs:1,timeScale:0,deferMask:true,moonSlot:()=>({x:269.5,y:57.7}),moonTargetEpoch:()=>epoch});
 await h.finishMask();const owner=h.s.window.SalahSkyPreview,original=owner.frame,draws=h.draws.length;
 h.changeMask();h.present(200,200);
 h.s.window.SalahMoonDetail.compose=()=>{epoch=1;};await h.finishMask(210);
 assert.equal(h.state.deadlineRetries,1,'the epoch change inside detail forces one fresh job');
 assert.equal(owner.displayed.moonTargetEpoch,1);assert.notEqual(owner.frame,original);
 assert.equal(h.draws.length,draws+2,'only the fresh full background and foreground may reach the canvas');
});

test('a repeatedly superseded replacement retains only the original preview, without relabelling its epoch',async()=>{
 let epoch=0;
 const h=host({foregroundMs:0,skyMs:1,timeScale:0,deferMask:true,moonTargetEpoch:()=>epoch});
 await h.finishMask();const owner=h.s.window.SalahSkyPreview,original=owner.frame,pixels=h.visiblePixels.slice(),draws=h.draws.length;
 h.changeMask();h.present(200,200);
 h.s.window.SalahMoonDetail.compose=()=>{epoch++;};await h.finishMask(210);
 assert.equal(h.state.deadlineRetries,1,'one presentation opportunity cannot retry indefinitely');
 assert.equal(h.draws.length,draws);assert.equal(owner.frame,original);assert.deepEqual(h.visiblePixels,pixels);
 assert.equal(h.visible,true);assert.equal(owner.displayed.moonTargetEpoch,0);assert.equal(h.state.retained,true);
 h.s.window.SalahMoonDetail.compose=()=>{};h.present(400,400);
 assert.equal(owner.displayed.moonTargetEpoch,2);assert.equal(h.state.retained,false);
});

for(const invalidation of ['expiry','generation','paused'])test('old-epoch preview retention does not extend its original '+invalidation+' fence',async()=>{
 let epoch=0;
 const h=host({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true,moonTargetEpoch:()=>epoch});
 await h.finishMask();const original=h.s.window.SalahSkyPreview.frame;
 epoch=1;h.changeMask();h.present(200,200);assert.equal(h.s.window.SalahSkyPreview.frame,original);
 const capture=h.s.window.SalahNativeSkyHost.capture;
 if(invalidation!=='expiry')h.s.window.SalahNativeSkyHost.capture=()=>({...capture(),...(invalidation==='paused'?{paused:true}:{generation:2})});
 h.present(31001,invalidation==='expiry'?31001:300);
 assert.equal(h.visible,false);assert.equal(h.s.window.SalahSkyPreview.displayed,null);
});
