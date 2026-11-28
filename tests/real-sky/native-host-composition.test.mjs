import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';
import {encodeNativeDisplay,encodeNativeDisplayInto,sameNativeCloudAlpha} from '../../real-sky/native-host.mjs';
import {nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation,nativeSolarTransmission,NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';

// Execute the authored host's actual composition body, with real pixel operators.
// Only browser capture and framebuffer transport are replaced by owned arrays.
const source=fs.readFileSync(new URL('../../real-sky/native-host.mjs',import.meta.url),'utf8');
const guard=source.slice(source.indexOf(' function canCompose('),source.indexOf(' function calendarGeometry('));
const compose=source.slice(source.indexOf(' function compositionFailed('),source.indexOf('\n function accept('));
test('new worker acceptance cannot extend the original displayed job while its replacement mask is pending',()=>{
 const animate=source.slice(source.indexOf(' function animate('),source.indexOf('\n animationId=requestAnimationFrame(animate);'));
 const state={utcMs:31000,paused:false,reducedMotion:false},clears=[];
 const s={holding:false,disposed:false,frame:{},job:{utcMs:28000},paintedJob:{utcMs:0},lastCompose:0,solarPublication:{pending:{}},snapshot:()=>state,
  lifecycle:{current:(job,current)=>Math.abs(current.utcMs-job.utcMs)<=30000},clear(reason){clears.push(reason);s.frame=null;},failure(e){throw e;},requestAnimationFrame:()=>1};
 vm.createContext(s);vm.runInContext(guard+'\n'+compose+'\n'+animate+'\nanimate(31000)',s);
 assert.equal(clears.length,1,'the 31000 ms displayed job must be withdrawn despite a 3000 ms accepted successor');
});
function fixture(rows,{invalidAt=null,expire=false,maskError=false,deferMask=false,publication=null,detail=null}={}){
 const width=325,height=530,n=width*height*3,sky=new Float64Array(n),stars=new Float64Array(n),diffuse=new Float64Array(n),linear=new Float64Array(n);
 for(let i=0;i<n;i++){sky[i]=.0001+(i%103)/10000;stars[i]=i%79===0?.02:0;diffuse[i]=(i%7)/100000;linear[i]=sky[i]+stars[i]+diffuse[i];}
 const raster={width,height,linear,skyBackgroundLinear:sky,stellarLinear:stars,diffusePhysicalLinear:diffuse,effectiveExposure:24};
 if(invalidAt!==null)linear[invalidAt]=NaN;
 const cloudRGBA=new Uint8ClampedArray(width*rows*4),moonRGBA=new Uint8ClampedArray(cloudRGBA.length),mask=new Float64Array(width*rows).fill(1);
 for(let p=0;p<mask.length;p++){
  const i=p*4;cloudRGBA.set([63,85,109,p%19===0?88:0],i);
  if(p%127===0){moonRGBA.set([101,120,135,255],i);mask[p]=0;}
 }
 const capture={cloudRGBA,moonRGBA,native:{}},base=nativeCalendarRegion(raster,mask,rows),joined=nativeForeground(base,{...capture,atmosphereLinear:sky.subarray(0,base.length),exposure:24});
 const expected=new Uint8ClampedArray(width*height*4);
 if(invalidAt===null){expected.set(encodeNativeFrame(linear,24));expected.set(encodeNativeFrame(joined.linear,24));}
 const pixels=new Uint8ClampedArray(expected.length).fill(29),draws=[],encoded=[],destinations=[],errors=[],maskCalls=[],pendingMasks=[],classes=new Set();let checks=0;
 const s={holding:false,waitingForCloudPaint:false,frame:{raster},disposed:false,job:{observer:{utcMs:1},native:{identity:'accepted'}},pendingJob:null,paintedFrame:null,paintedJob:null,previousPresentation:null,previousSolarMask:null,previousMoonBottom:0,lastCompose:0,
  snapshot:()=>({}),lifecycle:{current:()=>!expire||++checks===1},clear:reason=>errors.push(reason),failure:e=>errors.push(String(e)),performance:{now:()=>1},window:{SalahNativeSkyHost:{reconcileClouds(){},cloudsCurrent:()=>true},...(detail?{SalahMoonDetail:detail}:{})},
  foreground:{bottom:()=>rows-2,capture:()=>({...capture,cloudRGBA:cloudRGBA.slice(),moonRGBA:moonRGBA.slice()}),prepareSolarMask(rgba,count){maskCalls.push({rgba:rgba.slice(),rows:count,bytes:nativeSolarTransmission(rgba)});if(maskError)throw Error('invalid solar mask');return publication?'url("data:image/png;base64,mask-'+maskCalls.length+'")':'mask-'+maskCalls.length;}},calendarGeometry:()=>({key:'geometry',mask:()=>mask}),
  nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation,sameNativeCloudAlpha,
  solarPublication:publication??{pending:null,publish(mask,commit,onError,context){const complete=()=>commit(mask,context);if(deferMask){this.pending=complete;pendingMasks.push(complete);}else complete();},cancel(){this.pending=null;}},
  encodeNativeDisplay(a,E){encoded.push(a.length);return encodeNativeDisplay(a,E);},
  encodeNativeDisplayInto(a,E,b,offset){encoded.push(a.length);destinations.push({bytes:b,offset:offset??0,length:a.length});return encodeNativeDisplayInto(a,E,b,offset);},
  ImageData:class{constructor(data,w,h){assert.equal(data.length,w*h*4);this.data=data;this.width=w;this.height=h;}},Uint8ClampedArray,
  ctx:{putImageData(image,x,y){draws.push([image.width,image.height,x,y]);pixels.set(image.data,y*width*4);}},
  card:{style:{setProperty(){}},classList:{add(x){classes.add(x);},remove(x){classes.delete(x);},contains:x=>classes.has(x)}},canvas:{style:{}},status:{last:{},presentationDraws:0,presentationSkips:0}};
 vm.createContext(s);vm.runInContext(guard+'\n'+compose+'\ncompose();',s);
 return {s,classes,pixels,expected,encoded,destinations,draws,errors,capture,maskCalls,finishMask(){s.solarPublication.pending=null;return pendingMasks.shift()();},rerun(){vm.runInContext('compose();',s);}};
}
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
 h.rerun();assert.equal(h.draws.length,draws);assert.equal(h.errors.at(-1),'host target changed or expired');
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
  const handoffStart=source.indexOf(' function afterCloudPaint(');
  const handoff=source.slice(handoffStart,source.indexOf(' function animate(',handoffStart));
  assert(exported);vm.runInContext(handoff+'\n'+exported+'\nwindow.SalahRealSky.dispose();',s);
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

test('A2 refined hold withdraws claims before publishing held status and survives equivalent renewal',()=>{
 const {s}=fixture(183);
 const frame=s.paintedFrame,job=s.paintedJob,events=[];
 let state={appearance:{phase:'held'},paused:false};
 s.snapshot=()=>state;
 s.nativeHeldResultCurrent=(item,view)=>item===job&&view.appearance?.phase==='held';
 s.nativeResultCurrent=(item,view)=>item===job&&view.equivalent===true;
 s.window.SalahNativeSkyHost.reconcileClouds=()=>{events.push('claims');};
 s.ctx.clearRect=()=>events.push('withdrawal');
 s.card.style.removeProperty=()=>{};
 s.publish=()=>events.push(s.status.status);
 const clear=source.slice(source.indexOf(' function clear('),source.indexOf(' // Identity/age fences'));
 vm.runInContext(clear,s);
 s.clear('new accepted native scene');
 assert.deepEqual(events,['claims','held']);
 assert.equal(s.paintedFrame,frame);
 assert.equal(s.status.displayed.retained,true);

 state={paused:false,equivalent:true};
 s.clear('new accepted native scene');
 assert.equal(s.paintedFrame,frame);
 assert.equal(s.paintedJob,job);
 assert.equal(s.status.displayed.retained,false);
 assert.equal(s.status.status,'ready');
 assert.equal(events.includes('withdrawal'),false);
});

test('A2 stages change after native paint and releases refinement only on an eligible commit',()=>{
 const {s}=fixture(183);
 const old=s.paintedJob,events=[];
 let ready=false,commit=false,paints=0;
 s.holding=true;
 s.status.status='held';
 s.snapshot=()=>({appearance:{phase:'changing',refinedBasis:{}},paused:false});
 s.nativeHeldResultCurrent=(job,current)=>job===old&&!!current.appearance?.refinedBasis;
 s.nativeResultCurrent=()=>false;
 s.window.SalahNativeSkyHost.reconcileClouds=()=>events.push('claims');
 s.window.SalahSkyPreview={
  prepareHandoff(){events.push('prepare');assert(paints>0);return ready;},
  commitHandoff(){events.push('commit');return commit;},
  cancelHandoff(){events.push('cancel');},clear(){events.push('preview clear');},
 };
 s.window.SalahMoonDetail={compose:()=>events.push('restore lunar owner'),clear:()=>events.push('moon clear')};
 s.ctx.clearRect=()=>events.push('erase');s.card.style.removeProperty=()=>{};
 s.publish=()=>{};s.encodeNativeDisplay=encodeNativeDisplay;
 const clear=source.slice(source.indexOf(' function clear('),source.indexOf(' // Identity/age fences'));
 const start=source.indexOf(' function afterCloudPaint(');
 assert(start>=0,'authored native-paint handoff owner exists');
 const handoff=source.slice(start,source.indexOf(' function animate(',start));
 vm.runInContext(clear+'\n'+handoff,s);
 const afterPaint=()=>{paints++;s.afterCloudPaint(3020);};
 afterPaint();
 assert.deepEqual(events,['claims','prepare']);
 assert.equal(s.paintedJob,old);
 ready=true;
 afterPaint();
 assert.deepEqual(events.slice(2),['prepare','commit','restore lunar owner']);
 assert.equal(s.paintedJob,old);
 commit=true;
 afterPaint();
 assert.deepEqual(events.slice(5),['prepare','commit','claims','erase']);
 assert.equal(s.paintedJob,null);
 afterPaint();
 assert.equal(events.length,9,'only the still-displayed owner can stage a handoff');
});

test('A2 replacement-worker failure preserves only a current complete outgoing presentation',()=>{
 for(const mode of ['eligible','expired','cloud-revoked']){
  const {s}=fixture(183),original=s.paintedFrame,owner=s.paintedJob,withdrawals=[];
  s.holding=true;
  s.status.status='transitioning';
  s.status.errors=[];
  s.lifecycle.current=()=>false;
  s.snapshot=()=>({appearance:{phase:'changing'},paused:false,mode});
  s.nativeHeldResultCurrent=(job,current)=>job===owner&&current.mode!=='expired';
  s.nativeResultCurrent=()=>false;
  s.window.SalahNativeSkyHost.cloudsCurrent=()=>mode!=='cloud-revoked';
  s.clear=reason=>{withdrawals.push(reason);s.frame=null;};
  s.publish=()=>{};
  const body=source.slice(source.indexOf(' function failure('),source.indexOf('\n client=new ReferenceRenderClient'));
  vm.runInContext(body+"\nfailure(new Error('controlled replacement fault'));",s);
  if(mode==='eligible'){
   assert.deepEqual(withdrawals,[]);
   assert.equal(s.frame,original);
   assert.equal(s.status.status,'transitioning');
   assert.equal(s.status.displayed.retained,true);
  }else{
   assert.deepEqual(withdrawals,['render failure']);
   assert.equal(s.frame,null);
  }
 }
});

test('A2 a successor receipt awaiting native paint cannot recurse in the refined owner',()=>{
 const h=fixture(183);
 const {s}=h,capture=s.foreground.capture;
 let attempts=0;
 s.snapshot=()=>({a2Trial:true});
 s.foreground.capture=(...args)=>{
  attempts++;
  if(attempts>5)throw Error('controlled recursion ceiling');
  return capture(...args);
 };
 s.window.SalahNativeSkyHost.cloudsCurrent=()=>false;
 h.rerun();
 assert(attempts<=2,'allow one same-turn retry while waiting for a new receipt, saw '+attempts);
 const prior=attempts;h.rerun();assert.equal(attempts,prior,'coalesce repeated requests until native canvas publication');
});

// Additive controls for the existing actual refined-host fixture.
import {NativeForegroundCapture as OpticalCapture} from '../../real-sky/native-composition.mjs';
function refinedOpticalFixture(options={}){
 const h=fixture(183,options),s=h.s,projections=[];
 s.instance={};s.window.SalahRealSky=s.instance;
 s.window.SalahNativeSkyHost.solarMaskTrial=true;
 s.window.SalahNativeSkyHost.cloudOpticalSupport=(owner,columns)=>{projections.push({owner,columns:columns?.slice()??null});return true;};
 s.snapshot=()=>({a2Trial:true});
 return {...h,projections};
}
test('refined optical support belongs to its guarded capture and updates on exact-byte reuse',()=>{
 const h=refinedOpticalFixture({deferMask:true}),s=h.s;h.finishMask();
 assert.equal(h.projections.length,1);assert.equal(h.projections[0].columns,null);
 const originalDraws=h.draws.length;
 h.capture.cloudRGBA.fill(0);h.capture.native={cloudDisplayWeight:1/1500,cloudOpticalColumns:new Uint8Array(325)};h.rerun();
 assert.equal(h.projections.length,1,'uncommitted alpha cannot replace visible support');
 // A later producer state cannot alter the prepared capture's owned metadata.
 h.capture.native={cloudDisplayWeight:1,cloudOpticalColumns:null};h.finishMask();
 assert.equal(h.draws.length,originalDraws+1);
 assert.equal(h.projections.at(-1).owner,s.instance);
 assert.ok(h.projections.at(-1).columns.every(v=>v===0));
 const draws=h.draws.length;h.rerun();
 assert.equal(h.draws.length,draws,'exact bytes take the existing reuse branch');
 assert.equal(h.projections.at(-1).columns,null,'the new complete ordinary receipt releases the optical projection even on reuse');
 const count=h.projections.length;
 h.capture.cloudRGBA[3]=1;const columns=new Uint8Array(325);columns[0]=1;
 h.capture.native={cloudDisplayWeight:.25,cloudOpticalColumns:columns};h.rerun();
 s.job={...s.job};h.finishMask();
 assert.equal(h.projections.length,count,'superseded prepared refinement cannot publish support');
});
for(const terminal of ['clear','dispose'])test('refined optical support releases its own projection on '+terminal,()=>{
 const h=refinedOpticalFixture(),s=h.s;
 h.capture.cloudRGBA.fill(0);h.capture.native={cloudDisplayWeight:1/1500,cloudOpticalColumns:new Uint8Array(325)};h.rerun();
 assert.ok(h.projections.at(-1)?.columns);
 s.card.style.removeProperty=()=>{};s.ctx.clearRect=()=>{};s.publish=()=>{};
 const clear=source.slice(source.indexOf(' function clear('),source.indexOf(' // Identity/age fences'));
 vm.runInContext(clear,s);
 if(terminal==='clear')s.clear('controlled optical support withdrawal');
 else{
  s.lifecycle=new NativeSkyLifecycle({capture:()=>({}),execute:async()=>{},onInvalidate:reason=>s.clear(reason)});
  s.lifecycle.current=()=>true;s.release=()=>null;s.request=()=>{};s.afterCloudPaint=()=>{};s.readState=()=>({});
  const exported=source.split('\n').find(line=>line.startsWith(' window.SalahRealSky='));
  assert(exported);vm.runInContext(exported,s);
  // This is now the actual exported owner, rather than the fixture identity.
  h.rerun();assert.equal(h.projections.at(-1).owner,s.instance);
  vm.runInContext('window.SalahRealSky.dispose();',s);
  assert.equal(s.lifecycle.state.disposed,true);
 }
 assert.equal(h.projections.at(-1).columns,null);
 assert.equal(s.card.classList.contains('real-sky-composed'),false);
});
test('actual foreground capture derives optical columns from its filtered RGBA without altering alpha',()=>{
 const rows=3,raw=new Uint8ClampedArray(325*rows*4),receipt={state:'eligible-published'};
 raw[(0*325+9)*4+3]=1;raw[(2*325+9)*4+3]=5;raw[(1*325+74)*4+3]=255;
 const before=raw.slice(),cloud={width:144,height:232};let weight=.25;
 const cx={resetTransform(){},clearRect(){},drawImage(){},fillRect(){},createLinearGradient:()=>({addColorStop(){}}),getImageData:()=>({data:raw.slice()})};
 const mx={resetTransform(){},clearRect(){},getImageData:()=>({data:new Uint8ClampedArray(raw.length)})};
 const saved={document:globalThis.document,window:globalThis.window,getComputedStyle:globalThis.getComputedStyle};
 Object.assign(globalThis,{document:{querySelector:q=>q==='.cloudcanvas'?cloud:null},
  window:{SalahNativeSkyHost:{reconcileClouds:()=>receipt,cloudDisplayWeight:()=>weight,lunarSurface:()=>null}},
  getComputedStyle:()=>({filter:'none',visibility:'visible'})});
 const object={canvas:{getBoundingClientRect:()=>({width:325,height:530})},cloud:{height:rows},moon:{height:rows},cx,mx};
 try{
  const captured=OpticalCapture.prototype.capture.call(object,rows);
  assert.equal(captured.cloudAuthority,receipt);
  assert.ok(captured.native.cloudOpticalColumns,'the completed native optical scalar requires captured support');
  assert.equal(captured.native.cloudOpticalColumns[9],5);assert.equal(captured.native.cloudOpticalColumns[74],255);
  assert.equal(captured.native.cloudOpticalColumns[73],0);
  assert.deepEqual(captured.cloudRGBA,before);assert.deepEqual(raw,before);
  weight=1;assert.equal(OpticalCapture.prototype.capture.call(object,rows).native.cloudOpticalColumns,null);
 }finally{for(const [key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
});
