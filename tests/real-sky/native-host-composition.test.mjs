import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';
import {encodeNativeDisplay,encodeNativeDisplayInto,sameNativeCloudAlpha} from '../../real-sky/native-host.mjs';
import {nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation,nativeSolarTransmission,NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeMoonPublicationCurrent} from '../../real-sky/native-contract.mjs';
import {NativeScintillationLayer,NativeScintillationDriver} from '../../real-sky/native-scintillation.mjs';

// Execute the authored host's actual composition body, with real pixel operators.
// Only browser capture and framebuffer transport are replaced by owned arrays.
const source=fs.readFileSync(new URL('../../real-sky/native-host.mjs',import.meta.url),'utf8');
const compose=source.slice(source.indexOf(' function compositionFailed('),source.indexOf('\n function accept('));
const aureoleA={factor:.57,distance:22.5,utcMs:10000},aureoleB={factor:.43,distance:25.5,utcMs:20000};
test('new worker acceptance cannot extend the original displayed job while its replacement mask is pending',()=>{
 const animate=source.split('\n').find(line=>line.startsWith(' function animate('));
 const state={utcMs:31000,paused:false,reducedMotion:false},clears=[];
 const s={disposed:false,frame:{},job:{utcMs:28000},paintedJob:{utcMs:0},lastCompose:0,solarPublication:{pending:{}},snapshot:()=>state,
  lifecycle:{current:(job,current)=>Math.abs(current.utcMs-job.utcMs)<=30000,retract(){}},clear(reason){clears.push(reason);s.frame=null;},failure(e){throw e;},requestAnimationFrame:()=>1};
 vm.createContext(s);vm.runInContext(compose+'\n'+animate+'\nanimate(31000)',s);
 assert.equal(clears.length,1,'the 31000 ms displayed job must be withdrawn despite a 3000 ms accepted successor');
});
function fixture(rows,{invalidAt=null,expire=false,maskError=false,deferMask=false,publication=null,detail=null,aureole=null,compositionSource=compose,initialize=true}={}){
 const width=325,height=530,n=width*height*3,sky=new Float64Array(n),stars=new Float64Array(n),diffuse=new Float64Array(n),linear=new Float64Array(n);
 for(let i=0;i<n;i++){sky[i]=.0001+(i%103)/10000;stars[i]=i%79===0?.02:0;diffuse[i]=(i%7)/100000;linear[i]=sky[i]+stars[i]+diffuse[i];}
 const raster={width,height,linear,skyBackgroundLinear:sky,stellarLinear:stars,diffusePhysicalLinear:diffuse,effectiveExposure:24,moonAureole:aureole};
 if(invalidAt!==null)linear[invalidAt]=NaN;
 const cloudRGBA=new Uint8ClampedArray(width*rows*4),moonRGBA=new Uint8ClampedArray(cloudRGBA.length),mask=new Float64Array(width*rows).fill(1);
 for(let p=0;p<mask.length;p++){
  const i=p*4;cloudRGBA.set([63,85,109,p%19===0?88:0],i);
  if(p%127===0){moonRGBA.set([101,120,135,255],i);mask[p]=0;}
 }
 const capture={cloudRGBA,moonRGBA,native:{}},base=nativeCalendarRegion(raster,mask,rows),joined=nativeForeground(base,{...capture,atmosphereLinear:sky.subarray(0,base.length),exposure:24});
 const expected=new Uint8ClampedArray(width*height*4);
 if(invalidAt===null){expected.set(encodeNativeFrame(linear,24));expected.set(encodeNativeFrame(joined.linear,24));}
 const pixels=new Uint8ClampedArray(expected.length).fill(29),retracts=[],draws=[],encoded=[],destinations=[],errors=[],maskCalls=[],pendingMasks=[],classes=new Set();let checks=0;
 const s={frame:{raster},disposed:false,job:{observer:{utcMs:aureole?.utcMs??1},native:{identity:'accepted'}},pendingJob:null,paintedFrame:null,paintedJob:null,previousPresentation:null,repaintFull:false,scintillationDriver:null,previousSolarMask:null,previousMoonBottom:0,lastCompose:0,
  snapshot:()=>({moonTargetEpoch:0}),lifecycle:{current:()=>!expire||++checks===1,retract:(job,immediate=false)=>retracts.push({job,immediate}),commit:()=>true},clear:reason=>errors.push(reason),failure:e=>errors.push(String(e)),performance:{now:()=>1},window:{SalahNativeSkyHost:{reconcileClouds(){},cloudsCurrent:()=>true},...(detail?{SalahMoonDetail:detail}:{})},
  foreground:{bottom:()=>rows-2,capture:()=>({...capture,cloudRGBA:cloudRGBA.slice(),moonRGBA:moonRGBA.slice()}),prepareSolarMask(rgba,count){maskCalls.push({rgba:rgba.slice(),rows:count,bytes:nativeSolarTransmission(rgba)});if(maskError)throw Error('invalid solar mask');return publication?'url("data:image/png;base64,mask-'+maskCalls.length+'")':'mask-'+maskCalls.length;}},calendarGeometry:()=>({key:'geometry',mask:()=>mask}),
  nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation,sameNativeCloudAlpha,nativeMoonPublicationCurrent,
  solarPublication:publication??{pending:null,publish(mask,commit,onError,context){const complete=()=>{try{return commit(mask,context);}catch(e){return onError(e,context);}};if(deferMask){this.pending=complete;pendingMasks.push(complete);}else complete();},cancel(){this.pending=null;}},
  encodeNativeDisplay(a,E){encoded.push(a.length);return encodeNativeDisplay(a,E);},
  encodeNativeDisplayInto(a,E,b,offset){encoded.push(a.length);destinations.push({bytes:b,offset:offset??0,length:a.length});return encodeNativeDisplayInto(a,E,b,offset);},
  ImageData:class{constructor(data,w,h){assert.equal(data.length,w*h*4);this.data=data;this.width=w;this.height=h;}},Uint8ClampedArray,
  ctx:{putImageData(image,x,y){draws.push([image.width,image.height,x,y]);pixels.set(image.data,y*width*4);}},
  card:{style:{setProperty(){}},classList:{add(x){classes.add(x);},remove(x){classes.delete(x);},contains:x=>classes.has(x)}},canvas:{style:{}},status:{last:{},presentationDraws:0,presentationSkips:0}};
 vm.createContext(s);vm.runInContext(compositionSource+(initialize?'\ncompose();':''),s);
 return {s,retracts,classes,pixels,expected,encoded,destinations,draws,errors,capture,maskCalls,finishMask(){s.solarPublication.pending=null;return pendingMasks.shift()();},rerun(){vm.runInContext('compose();',s);}};
}
for(const failure of ['mask decode','detail throw'])test('committed aureole stays with original refined pixels during '+failure,()=>{
 const h=fixture(183,{deferMask:true,aureole:aureoleA}),{s}=h;
 h.finishMask();
 const a=h.pixels.slice();
 h.capture.cloudRGBA[3]++;
 s.frame={raster:{...s.frame.raster,moonAureole:aureoleB}};
 s.job={observer:{utcMs:aureoleB.utcMs},native:{identity:'accepted'}};
 s.status.last={utcMs:aureoleB.utcMs,moonAureole:aureoleB};
 h.rerun();
 if(failure==='detail throw'){
  s.window.SalahMoonDetail={compose(){throw Error('controlled detail');}};
  h.finishMask();
 }
 assert.equal(h.draws.length,1);
 assert.deepEqual(h.pixels,a);
 assert.equal(s.status.displayed.utcMs,10000);
 assert.equal(s.status.displayed.moonAureole,aureoleA);
 assert.equal(s.status.last.moonAureole,aureoleB);
 if(failure==='detail throw'){s.window.SalahMoonDetail=null;h.rerun();}
 h.finishMask();
 assert.equal(s.status.displayed.utcMs,20000);
 assert.equal(s.status.displayed.moonAureole,aureoleB);
});
test('mask decode cannot commit a superseded Moon target epoch; the rejection requests again',()=>{
 const h=fixture(183,{deferMask:true,aureole:aureoleA}),{s}=h;
 h.finishMask();
 const oldFrame=s.paintedFrame,oldJob=s.paintedJob,oldPixels=h.pixels.slice();
 let slot=null,moonTargetEpoch=0;
 s.snapshot=()=>({moonSlot:slot,moonTargetEpoch});
 s.frame={raster:{...s.frame.raster,moonAureole:aureoleB}};
 s.job={observer:{utcMs:20000},native:{identity:'accepted'}};
 const slotless=s.job;
 h.capture.cloudRGBA[3]++;
 h.rerun();
 slot={x:268.1,y:55.1};moonTargetEpoch++;
 h.finishMask();
 assert.equal(h.draws.length,1);
 assert.deepEqual(h.pixels,oldPixels);
 assert.equal(s.frame,oldFrame);
 assert.equal(s.job,oldJob);
 assert.equal(s.status.displayed.moonAureole,aureoleA);
 assert.deepEqual(h.retracts,[{job:slotless,immediate:true}]);
});
test('failed first refined detail cannot publish its background or withdraw the preview class',()=>{
 const h=fixture(183,{detail:{compose(){throw Error('controlled detail readback');}}});
 assert.equal(h.draws.length,0);assert.equal(h.s.paintedJob,null);assert(h.pixels.every(v=>v===29));
 assert.equal(h.classes.has('real-sky-composed'),false);assert.match(h.errors[0],/detail readback/);
});
test('failed replacement detail retains the original complete refined pixels and identity',()=>{
 const h=fixture(183),original=h.pixels.slice(),job=h.s.paintedJob,frame=h.s.paintedFrame;
 h.s.window.SalahMoonDetail={compose(){throw Error('controlled replacement detail');}};
 h.s.frame={...frame};h.s.job={observer:{utcMs:2},native:{identity:'accepted'}};h.capture.cloudRGBA[3]=200;
 h.rerun();assert.equal(h.draws.length,1);assert.deepEqual(h.pixels,original);
 assert.equal(h.s.paintedJob,job);assert.equal(h.s.paintedFrame,frame);assert.equal(h.s.status.displayed.utcMs,1);
 assert.equal(h.s.status.displayed.retained,true);assert.equal(h.classes.has('real-sky-composed'),true);
 h.s.window.SalahMoonDetail={compose(){}};h.rerun();assert.equal(h.draws.length,2);
 assert.equal(h.s.status.displayed.utcMs,2);assert.notDeepEqual(h.pixels,original);
});
test('refined detail cannot spend the original accepted-job fence before background commit',()=>{
 const h=fixture(183),draws=h.draws.length;
 h.s.frame={...h.s.frame};h.s.job={observer:{utcMs:2},native:{identity:'accepted'}};
 h.s.window.SalahMoonDetail={compose(){h.s.lifecycle.current=()=>false;}};
 h.rerun();assert.equal(h.draws.length,draws);assert.match(h.errors.at(-1),/detail/);
});
for(const rows of [183,284,530])test('refined host encodes each final pixel once and preserves composed bytes: '+rows,()=>{
 const h=fixture(rows);assert.deepEqual(h.errors,[]);assert.deepEqual(h.pixels,h.expected);
 assert.equal(h.encoded.reduce((a,b)=>a+b,0),325*530*3,'overwritten raw prefix must not be encoded twice');
 assert.equal(h.destinations.length,2);
 assert.equal(h.destinations[0].bytes,h.destinations[1].bytes,'prefix and tail share exactly one private destination');
 assert.equal(h.destinations[1].offset,325*rows*4);
 assert.equal(h.destinations[0].bytes.length,325*530*4);
 assert.equal(h.draws.length,1,'prepare the complete joined update before one publication');
 h.rerun();assert.equal(h.draws.length,1,'identical foreground retains the presentation guard');
 h.capture.cloudRGBA[3]=200;h.rerun();assert.equal(h.draws.at(-1)[1],rows,'same-frame foreground change remains regional');
 assert.equal(h.destinations.length,3);assert.equal(h.destinations[2].bytes.length,325*rows*4);
});
test('refined host never publishes an expired or failed prepared update',()=>{
 for(const options of [{expire:true},{maskError:true}]){const h=fixture(183,options);assert.equal(h.draws.length,0);assert(h.errors.length);assert(h.pixels.every(v=>v===29));}
});
test('skipped raw prefix and encoded tail retain nonfinite rejection',()=>{
 for(const invalidAt of [0,325*529*3]){const h=fixture(183,{invalidAt});assert.equal(h.draws.length,0);assert(h.errors.length);}
});

test('new accepted frame with exact cloud alpha reuses only published solar mask',()=>{
 const h=fixture(183);assert.equal(h.maskCalls.length,1);const expected=h.pixels.slice(),prior=h.s.frame;
 h.s.frame={...prior};h.rerun();assert.equal(h.maskCalls.length,1);assert.equal(h.draws.length,2);assert.deepEqual(h.pixels,expected);
 h.capture.cloudRGBA[0]++;h.s.frame={...prior};h.rerun();assert.equal(h.maskCalls.length,1,'RGB changes do not alter solar obstruction');
 h.capture.cloudRGBA[3]++;h.s.frame={...prior};h.rerun();assert.equal(h.maskCalls.length,2,'alpha change must regenerate');
 assert.notDeepEqual(h.maskCalls[0].bytes,h.maskCalls[1].bytes);
 h.s.previousPresentation.rows++;h.s.frame={...prior};h.rerun();assert.equal(h.maskCalls.length,3,'row support change must regenerate');
 h.s.previousPresentation=null;h.s.previousSolarMask=null;h.s.frame={...prior};h.rerun();assert.equal(h.maskCalls.length,4,'withdrawn state cannot reuse mask');
});
test('failed publication leaves solar reuse state unpublished',()=>{
 const h=fixture(183,{expire:true});assert.equal(h.maskCalls.length,1);assert.equal(h.s.previousSolarMask,null);assert.equal(h.s.previousPresentation,null);assert.equal(h.draws.length,0);
});
test('refined publication keeps matching immutable foreground private until mask readiness',()=>{
 const h=fixture(183,{deferMask:true});assert.equal(h.draws.length,0);h.capture.cloudRGBA.fill(255);
 h.finishMask();assert.deepEqual(h.pixels,h.expected,'decode completion cannot recapture a different cloud frame');assert.equal(h.draws.length,1);
});
test('late mask readiness cannot publish over a newer accepted frame, changed target or disposal',()=>{
 for(const changed of ['frame','job','expired','disposed']){
  const h=fixture(183,{deferMask:true});
  if(changed==='frame')h.s.frame={...h.s.frame};
  if(changed==='job')h.s.job={...h.s.job};
  if(changed==='expired')h.s.lifecycle.current=()=>false;
  if(changed==='disposed')h.s.disposed=true;
  h.finishMask();assert.equal(h.draws.length,0,changed);assert(h.pixels.every(v=>v===29));
 }
});
test('solar mask comparator validates types, lengths and every alpha boundary',()=>{
 const a=new Uint8ClampedArray(325*183*4),b=a.slice();assert(sameNativeCloudAlpha(a,b));
 for(const i of [3,325*4-1,a.length-1]){b[i]=1;assert(!sameNativeCloudAlpha(a,b));b[i]=0;}
 for(const b of [new Uint8Array(a.length),new Uint8ClampedArray(a.length-1),new Uint8ClampedArray(a.length+4),null])assert(!sameNativeCloudAlpha(a,b));
});
test('actual host clear withdraws the mask cache along with the previous presentation',()=>{
 const h=fixture(183),s=h.s;
 s.card.classList.contains=()=>false;s.card.classList.remove=()=>{};s.card.style.removeProperty=()=>{};
 s.ctx.clearRect=()=>{};s.publish=()=>{};
 const clear=source.slice(source.indexOf(' function clear('),source.indexOf(' // Identity/age fences'));
 vm.runInContext(clear+"\nclear('source-control');",s);
 assert.equal(s.previousSolarMask,null);assert.equal(s.previousPresentation,null);assert.equal(s.frame,null);assert.equal(s.job,null);
});

test('worker failure retains original current pixels while a stale preview and changed mask await replacement',()=>{
 const h=fixture(183),s=h.s,original=h.pixels.slice(),displayed=s.paintedJob;
 let current=true,withdrawals=0,previewUpdates=0;
 s.status.errors=[];s.lifecycle.current=job=>current&&job===displayed;
 s.card.classList.contains=()=>true;s.card.classList.remove=()=>{};s.card.style.removeProperty=()=>{};
 s.ctx.clearRect=()=>{withdrawals++;h.pixels.fill(0);};s.publish=()=>{};
 s.window.SalahSkyPreview={frame:{current:()=>false},clear(){},update(){previewUpdates++;}};
 const clear=source.slice(source.indexOf(' function clear('),source.indexOf(' // Identity/age fences'));
 const failure=source.slice(source.indexOf(' function failure('),source.indexOf('\n client=new ReferenceRenderClient'));
 vm.runInContext(clear+'\n'+failure,s);
 s.pendingJob={observer:{utcMs:2},native:{identity:'accepted'}};s.solarPublication.pending={};
 vm.runInContext("failure(new Error('controlled replacement worker failure'));",s);
 assert.equal(withdrawals,0,'a failed worker cannot expose a stale preview or a pending decode');
 assert.deepEqual(h.pixels,original);assert.equal(s.paintedJob,displayed);assert.equal(s.job,displayed);
 assert.equal(s.pendingJob,null);assert.equal(s.status.status,'unavailable');assert.match(s.status.errors.at(-1),/worker failure/);
 assert.equal(previewUpdates,0);
 current=false;
 vm.runInContext("failure(new Error('expired replacement worker failure'));",s);
 assert.equal(withdrawals,1,'retention cannot extend currentness');assert.equal(s.paintedJob,null);assert.equal(previewUpdates,1);
});
test('ignoring the final alpha difference is killed by the same exact mask discriminator',()=>{
 const fragment=source.slice(source.indexOf('export function sameNativeCloudAlpha'),source.indexOf('/** DOM ownership adapter'));
 const mutant=fragment.replace('export function','function').replace('if(a[i]!==b[i])return false;',';');
 assert.notEqual(fragment.replace('export function','function'),mutant);
 const c={Uint8ClampedArray};vm.createContext(c);vm.runInContext(mutant,c);
 const a=new Uint8ClampedArray(325*183*4),b=a.slice();b[b.length-1]=1;
 assert(!sameNativeCloudAlpha(a,b));assert.throws(()=>assert.equal(c.sameNativeCloudAlpha(a,b),false),assert.AssertionError);
});

for(const terminal of ['clear','dispose'])test('real refined publication retains coherent pixels and releases owned masks on '+terminal,async()=>{
 const images=[];
 class Image {constructor(){images.push(this);}decode(){return new Promise((resolve,reject)=>{this.resolve=resolve;this.reject=reject;});}}
 const publication=new NativeSolarMaskPublication(()=>new Image()),h=fixture(183,{publication}),s=h.s;
 const flush=async()=>{for(let i=0;i<4;i++)await Promise.resolve();};
 const roots=()=>new Set([publication.displayed,publication.decoded,publication.pending].filter(Boolean));
 assert.equal(h.draws.length,0);assert.equal(roots().size,1);
 images[0].resolve();await flush();const displayed=publication.displayed,original=h.pixels.slice();
 assert.equal(h.draws.length,1);assert.deepEqual(h.pixels,h.expected);assert.equal(roots().size,1);

 h.capture.cloudRGBA[3]++;s.frame={...s.frame};h.rerun();
 s.frame={...s.frame}; // The decoded B resource cannot authorize this new frame.
 images[1].resolve();await flush();
 assert.equal(publication.displayed,displayed);assert.notEqual(publication.decoded,displayed);
 assert.equal(roots().size,2);assert.equal(h.draws.length,1);assert.deepEqual(h.pixels,original);
 h.capture.cloudRGBA[3]++;h.rerun();assert.equal(roots().size,3);assert.equal(h.draws.length,1);
 const pending=publication.pending;assert.equal(pending.image,images[2]);

 s.card.classList.contains=()=>true;s.card.classList.remove=()=>{};s.card.style.removeProperty=()=>{};
 s.ctx.clearRect=()=>{};s.publish=()=>{};
 const clear=source.slice(source.indexOf(' function clear('),source.indexOf(' // Identity/age fences'));
 vm.runInContext(clear,s);
 if(terminal==='dispose'){
  // Execute the actual host disposal through its real lifecycle invalidation;
  // replacing that chain with only publication.dispose would miss owned jobs.
  s.lifecycle=new NativeSkyLifecycle({capture:()=>({}),execute:async()=>{},onInvalidate:reason=>s.clear(reason)});
  Object.assign(s,{request(){},timer:1,animationId:2,clearInterval(){},cancelAnimationFrame(){},document:{removeEventListener(){}},visibility(){},client:{dispose(){}},workerUrl:null,badge:{remove(){}}});
  s.canvas.remove=()=>{};
  // R0021: disposal runs the constructor's acquisition-time releases through the
  // real `release` unwinder. Register this fixture's resources in the product's
  // acquisition order (canvas, badge, publication, client, queue, interval, rAF,
  // listener); the disposal chain itself is still the actual exported owner.
  const unwinder=source.split('\n').find(line=>line.startsWith(' function release('));
  assert(unwinder);vm.runInContext(unwinder,s);
  s.owned=[()=>s.canvas.remove(),()=>s.badge.remove(),()=>s.solarPublication?.dispose(),()=>s.client.dispose(),()=>{s.lifecycle.hooks.onInvalidate=()=>{};s.lifecycle.dispose();},()=>s.clearInterval(s.timer),()=>s.cancelAnimationFrame(s.animationId),()=>s.document.removeEventListener('visibilitychange',s.visibility)];
  const exported=source.split('\n').find(line=>line.startsWith(' window.SalahRealSky='));
  assert(exported);vm.runInContext(exported+'\nwindow.SalahRealSky.dispose();',s);
  assert.equal(s.lifecycle.state.disposed,true);assert.equal(publication.disposed,true);assert.equal(roots().size,0);
 }else{
  vm.runInContext("clear('controlled target withdrawal');",s);assert.equal(roots().size,1,'Only the completed decoded cache remains after cancellation');
 }
 assert.equal(pending.image.src,'');assert.equal(publication.pending,null);assert.equal(publication.displayed,null);
 for(const field of ['pendingJob','paintedFrame','paintedJob','frame','job','previousPresentation','previousSolarMask'])assert.equal(s[field],null,field);
 images[2].resolve();await flush();assert.equal(h.draws.length,1,'Late completion cannot restore the withdrawn Sun or framebuffer');
 assert.deepEqual(h.errors,[]);
 // These assertions cover direct owner roots. They do not certify native
 // decoder/Promise/GC lifetime or the browser's whole heap.
});

// Bind the actual scheduler/queue to the actual host functions. Only worker
// transport, browser capture, framebuffer and Image.decode are controlled. The
// existing synthetic raster makes this a publication test, not a sky oracle.
function lifecycleFixture({compositionSource=compose,slot=null,timeScale=0}={}){
 const images=[];
 class Image{constructor(){images.push(this);}decode(){return new Promise((resolve,reject)=>Object.assign(this,{resolve,reject}));}}
 const publication=new NativeSolarMaskPublication(()=>new Image());
 const h=fixture(183,{publication,compositionSource,initialize:false}),s=h.s,raster=s.frame.raster;
 let state={utcMs:10000,lat:28.54,lon:-81.38,heightM:0,generation:1,sceneIdentity:'A',tz:'UTC',timeScale,units:'c',weather:null,lp:0,reducedMotion:false,paused:false,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},moonTargetEpoch:0,moonSlot:slot},now=0;
 const capture=()=>state,jobs=[],turns=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};
 Object.assign(s,{frame:null,job:null,physical:true,publish(){},snapshot:capture,host:{capture},status:{status:'loading',renders:0,rejections:0,presentationDraws:0,presentationSkips:0,presentationRejections:0,errors:[],last:null}});
 s.window.SalahNativeSkyHost.capture=capture;s.performance.now=()=>now;
 s.card.style.removeProperty=()=>{};s.ctx.clearRect=()=>h.pixels.fill(0);s.canvas.width=325;s.canvas.height=530;
 const accepted=source.slice(source.indexOf(' function accept('),source.indexOf('\n function failure('));
 const failed=source.slice(source.indexOf(' function failure('),source.indexOf('\n client=new ReferenceRenderClient'));
 const cleared=source.slice(source.indexOf(' function clear('),source.indexOf(' // Identity/age fences'));
 vm.runInContext(accepted+'\n'+failed+'\n'+cleared,s);
 const lifecycle=new NativeSkyLifecycle({capture,now:()=>now,execute:job=>new Promise((resolve,reject)=>jobs.push({job,resolve,reject})),onResult:(result,id,job)=>s.accept(result,id,job),onError:error=>s.failure(error),onInvalidate:reason=>s.clear(reason)});
 s.lifecycle=lifecycle;
 const request=async(force=false)=>{const count=jobs.length,promise=lifecycle.request(force);await turns();return {promise,work:jobs.length>count?jobs.at(-1):null};};
 const complete=async ticket=>{assert(ticket.work,'the scheduler must have submitted a worker job');const job=ticket.work.job;ticket.work.resolve({status:'ready',utcMs:job.observer.utcMs,native:job.native,raster:{...raster,moonAureole:{factor:job.native.moonTargetEpoch??0,utcMs:job.observer.utcMs}}});await ticket.promise;await turns();};
 const decode=async()=>{const image=publication.pending?.image;if(image){image.resolve();await turns();}return !!image;};
 return {h,s,jobs,lifecycle,publication,images,request,complete,decode,turns,get state(){return state;},set:patch=>{state={...state,...patch};},set now(value){now=value;},get now(){return now;},async finish(ticket){await complete(ticket);await decode();},dispose(){lifecycle.hooks.onInvalidate=()=>{};lifecycle.dispose();publication.dispose();}};
}

for(const slot of [null,{x:268.1,y:55.1,registration:{x:268.1,y:55.1}}])test('a displayed old Moon epoch retains pixels without reuse, then retries at frozen UTC: '+(slot?'slotted':'slotless'),async()=>{
 const r=lifecycleFixture({slot});
 try{
  await r.finish(await r.request());
  const original=r.h.pixels.slice(),painted=r.s.paintedJob,draws=r.h.draws.length;let details=0;
  r.s.window.SalahMoonDetail={clear(){},compose(){details++;}};
  r.set({moonTargetEpoch:1,moonSlot:{x:266.5,y:57.7,registration:{x:266.5,y:57.7}}});
  r.h.capture.moonRGBA[0]++;r.h.rerun();
  assert.equal(r.h.draws.length,draws,'changed foreground cannot republish old-epoch sky');
  assert.equal(details,0,'old-epoch sky cannot be joined into a newly composed detail');
  assert.deepEqual(r.h.pixels,original);assert.equal(r.s.paintedJob,painted);
  const next=await r.request();assert(next.work,'ordinary frozen-UTC request must replace the obsolete epoch');
  await r.finish(next);assert.equal(r.jobs.length,2);assert.equal(r.s.paintedJob.native.moonTargetEpoch,1);
  assert.equal((await r.lifecycle.request()).status,'unchanged');
 }finally{r.dispose();}
});

test('a superseded epoch awaiting mask decode never publishes and leaves its original pixels intact',async()=>{
 const r=lifecycleFixture({slot:{x:269.5,y:57.7}});
 try{
  await r.finish(await r.request());const original=r.h.pixels.slice(),painted=r.s.paintedJob,draws=r.h.draws.length;
  r.h.capture.cloudRGBA[3]++;const next=await r.request(true);await r.complete(next);assert(r.publication.pending);
  r.set({moonTargetEpoch:1,moonSlot:{x:266.5,y:57.7}});await r.decode();
  assert.equal(r.h.draws.length,draws);assert.deepEqual(r.h.pixels,original);assert.equal(r.s.paintedJob,painted);
  assert.equal(r.lifecycle.displayed,null,'the rejected replacement cannot block a frozen retry');
  const retry=await r.request();await r.finish(retry);assert.equal(r.s.paintedJob.native.moonTargetEpoch,1);
 }finally{r.dispose();}
});

for(const skip of [false,true])test('the Moon epoch is rechecked after fallible detail composition: '+(skip?'unchanged foreground':'full publication'),async()=>{
 const r=lifecycleFixture({slot:{x:269.5,y:57.7}});
 try{
  await r.finish(await r.request());const original=r.h.pixels.slice(),painted=r.s.paintedJob,draws=r.h.draws.length;
  r.s.window.SalahMoonDetail={clear(){},compose(){r.set({moonTargetEpoch:1,moonSlot:{x:266.5,y:57.7}});}};
  if(skip)r.h.rerun();else{r.h.capture.cloudRGBA[3]++;const next=await r.request(true);await r.complete(next);await r.decode();}
  assert.equal(r.h.draws.length,draws,'a detail-side target change must fence the final background write');
  assert.deepEqual(r.h.pixels,original);assert.equal(r.s.paintedJob,painted);assert.equal(r.lifecycle.displayed,null);
  r.s.window.SalahMoonDetail=null;await r.finish(await r.request());assert.equal(r.s.paintedJob.native.moonTargetEpoch,1);
 }finally{r.dispose();}
});

async function ordinaryCompositionRejection(compositionSource=compose){
 const r=lifecycleFixture({compositionSource});
 try{
  r.s.window.SalahMoonDetail={clear(){},compose(){throw Error('ordinary detail failure');}};
  await r.finish(await r.request());assert.equal(r.h.draws.length,0);
  assert.equal(r.lifecycle.displayed,null,'failed composition must retract the scheduling memo');
  assert.equal((await r.lifecycle.request()).status,'throttled','external faults keep the ordinary request throttle');
  r.now=4000;r.s.window.SalahMoonDetail=null;await r.finish(await r.request());
  assert.equal(r.jobs.length,2);assert.equal(r.h.draws.length,1);assert.equal((await r.lifecycle.request()).status,'unchanged');
 }finally{r.dispose();}
}
test('ordinary composition failure retracts the real lifecycle and retries at frozen UTC',()=>ordinaryCompositionRejection());
test('deleting ordinary compositionFailed retraction is killed by real lifecycle retry behavior',async()=>{
 const mutant=compose.replace('lifecycle.retract(acceptedJob);','');assert.notEqual(mutant,compose,'mutation anchor must exist');
 await assert.rejects(ordinaryCompositionRejection(mutant),{code:'ERR_ASSERTION'});
});

test('successful same-frame recovery restores the real lifecycle memo without another worker',async()=>{
 const r=lifecycleFixture();
 try{
  await r.finish(await r.request());const painted=r.s.paintedJob,original=r.h.pixels.slice();
  r.s.window.SalahMoonDetail={clear(){},compose(){throw Error('same-frame detail failure');}};r.h.rerun();
  assert.equal(r.lifecycle.displayed,null);assert.deepEqual(r.h.pixels,original);
  r.s.window.SalahMoonDetail=null;r.h.rerun();
  assert.equal(r.lifecycle.displayed,painted,'successful same-frame composition restores scheduling authority');
  assert.equal((await r.lifecycle.request()).status,'unchanged');assert.equal(r.jobs.length,1);
 }finally{r.dispose();}
});

for(const reason of ['age','scene','pause'])test('retained obsolete-epoch pixels still obey their original '+reason+' fence',async()=>{
 const r=lifecycleFixture({timeScale:reason==='age'?1:0});
 try{
  await r.finish(await r.request());const original=r.h.pixels.slice();
  r.set({moonTargetEpoch:1});r.h.rerun();assert.deepEqual(r.h.pixels,original);
  let pendingImage=null;
  if(reason==='age'){
   r.now=4000;r.set({utcMs:14000});r.h.capture.cloudRGBA[3]++;
   await r.complete(await r.request());pendingImage=r.publication.pending.image;
   assert.equal(r.s.paintedJob.observer.utcMs,10000);assert.equal(r.s.job.observer.utcMs,14000);
   for(let t=4500;t<=31000;t+=500){r.now=t;r.set({utcMs:10000+t});r.lifecycle.observe();}
   assert.deepEqual(r.h.pixels,original,'a 27-second candidate must not renew the 31-second displayed owner');
  }else r.set(reason==='scene'?{sceneIdentity:'B',generation:2}:{paused:true});
  r.h.rerun();assert.equal(r.s.paintedJob,null);assert.equal(r.s.status.displayed,null);assert(r.h.pixels.every(v=>v===0));
  if(pendingImage){const draws=r.h.draws.length;pendingImage.resolve();await r.turns();assert.equal(r.h.draws.length,draws,'late decode cannot restore withdrawn pixels');}
 }finally{r.dispose();}
});

test('both host scintillation guards withdraw obsolete epoch plans without repainting retained pixels',async()=>{
 const r=lifecycleFixture();
 try{
  await r.finish(await r.request());const original=r.h.pixels.slice(),draws=r.h.draws.length;
  const previewSource=fs.readFileSync(new URL('../../real-sky/native-preview-host.mjs',import.meta.url),'utf8');
  for(const [owner,text] of [['refined',source],['preview',previewSource]]){
   r.set({moonTargetEpoch:0});
   const value={job:r.s.paintedJob},context={...r.s,nativeMoonPublicationCurrent,shownPreview:{value},value,host:{capture:()=>r.state},card:owner==='refined'?r.s.card:{classList:{contains:()=>false}}};
   const displayed=text.split('\n').find(line=>line.startsWith('  displayed(){'));
   const guard=vm.runInNewContext('({'+displayed+'})',context);
   assert.equal(guard.displayed(),null,'a matching epoch permits the existing modulation plan');
   const layer=new NativeScintillationLayer(owner,{now:()=>0});layer.prepare({});
   const driver=new NativeScintillationDriver(layer,{displayed:()=>guard.displayed(),context:()=>null,repaint(){throw Error('retained pixels must not repaint');},report(){}});
   r.set({moonTargetEpoch:1});driver.tick({...r.state,timeScale:1},0);
   assert.equal(layer.context,null,'obsolete-epoch modulation context must be withdrawn');
   assert.equal(layer.state.active,false);assert.deepEqual(r.h.pixels,original);assert.equal(r.h.draws.length,draws);
  }
 }finally{r.dispose();}
});
