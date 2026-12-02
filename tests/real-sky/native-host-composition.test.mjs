import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';
import {encodeNativeDisplay,encodeNativeDisplayInto,sameNativeCloudAlpha} from '../../real-sky/native-host.mjs';
import {nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation,nativeSolarTransmission,NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
import {NativeSkyLifecycle} from '../../real-sky/native-lifecycle.mjs';
import {nativeJob,nativeIdentity,nativeResultCurrent,nativeSkyEaseAllowed,nativeWeatherOnlyMove} from '../../real-sky/native-contract.mjs';
import {NativeDisplayedSky,NATIVE_DISPLAY_PAIR_MS} from '../../real-sky/native-displayed-state.mjs';

// Execute the authored host's actual composition body, with real pixel operators.
// Only browser capture and framebuffer transport are replaced by owned arrays.
const source=fs.readFileSync(new URL('../../real-sky/native-host.mjs',import.meta.url),'utf8');
const compose=source.slice(source.indexOf(' function presentable('),source.indexOf('\n function accept('));
function fixture(rows,{invalidAt=null,expire=false,maskError=false,deferMask=false,publication=null,detail=null,utcMs=1,jobUtcMs=utcMs,reducedMotion=true}={}){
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
 const pixels=new Uint8ClampedArray(expected.length).fill(29),draws=[],encoded=[],destinations=[],errors=[],maskCalls=[],pendingMasks=[],classes=new Set();
 const state={utcMs,lat:24.47,lon:39.61,heightM:0,sceneIdentity:'composition-fixture',generation:1,timeScale:1,paused:false,reducedMotion,
  camera:{azDeg:180,altDeg:35,fovYDeg:90,rollDeg:0},weather:null,lp:0,units:'c',tz:'UTC'};
 const s={frame:{raster},disposed:false,job:nativeJob({...state,utcMs:jobUtcMs},true),pendingJob:null,paintedFrame:null,paintedJob:null,previousPresentation:null,repaintFull:false,scintillationDriver:null,previousSolarMask:null,previousSolarResource:null,previousMoonBottom:0,lastCompose:0,state,now:1,physical:true,
  snapshot:()=>({...state}),lifecycle:{current:nativeResultCurrent},clear:reason=>errors.push(reason),failure:e=>errors.push(String(e)),performance:{now:()=>s.now},window:{SalahNativeSkyHost:{reconcileClouds(){},cloudsCurrent:()=>true},...(detail?{SalahMoonDetail:detail}:{})},
  foreground:{bottom:()=>rows-2,capture:()=>({...capture,cloudRGBA:cloudRGBA.slice(),moonRGBA:moonRGBA.slice()}),prepareSolarMask(rgba,count){maskCalls.push({rgba:rgba.slice(),rows:count,bytes:nativeSolarTransmission(rgba)});if(maskError)throw Error('invalid solar mask');if(expire)state.utcMs+=30001;return publication?'url("data:image/png;base64,mask-'+maskCalls.length+'")':'mask-'+maskCalls.length;}},calendarGeometry:()=>({key:'geometry',mask:()=>mask}),
  nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation,sameNativeCloudAlpha,
  nativeJob,nativeIdentity,nativeResultCurrent,nativeSkyEaseAllowed,nativeWeatherOnlyMove,NATIVE_DISPLAY_PAIR_MS,
  solarPublication:publication??{pending:null,publish(mask,commit,onError,context){const resource={mask},complete=()=>commit(mask,context,resource);this.pendingContext=context;if(deferMask){this.pending=complete;pendingMasks.push(complete);}else complete();},acknowledge(){},cancel(){this.pending=null;this.pendingContext=null;}},
  encodeNativeDisplay(a,E){encoded.push(a.length);return encodeNativeDisplay(a,E);},
  encodeNativeDisplayInto(a,E,b,offset){encoded.push(a.length);destinations.push({bytes:b,offset:offset??0,length:a.length});return encodeNativeDisplayInto(a,E,b,offset);},
  ImageData:class{constructor(data,w,h){assert.equal(data.length,w*h*4);this.data=data;this.width=w;this.height=h;}},Uint8ClampedArray,
  ctx:{putImageData(image,x,y){draws.push([image.width,image.height,x,y]);pixels.set(image.data,y*width*4);}},
  card:{style:{setProperty(){}},classList:{add(x){classes.add(x);},remove(x){classes.delete(x);},contains:x=>classes.has(x)}},canvas:{style:{},height:530},status:{last:{},presentationDraws:0,presentationSkips:0,presentationRejections:0}};
 s.host=s.window.SalahNativeSkyHost;s.display=new NativeDisplayedSky(s.window);
 vm.createContext(s);vm.runInContext(compose+'\ncompose();',s);
 return {s,classes,pixels,expected,encoded,destinations,draws,errors,capture,maskCalls,finishMask(){s.solarPublication.pending=null;return pendingMasks.shift()();},rerun(){vm.runInContext('compose();',s);}};
}
// R002F-A2/B2 supersedes the old whole-frame freeze. A mask decode may retain
// only the bounded cloud/Sun pair; its original numerical sky never extends a
// factual job fence or prevents publication of a complete current successor.
test('new complete sky publishes through the bounded displayed pair while its replacement mask is pending',()=>{
 const h=fixture(183,{utcMs:28000,jobUtcMs:0}),s=h.s,oldJob=s.paintedJob,oldPixels=h.pixels.slice(),oldPair=s.display.pairRecord;
 const linear=s.frame.raster.linear.slice();linear[linear.length-3]+=.01;
 const next={...s.frame,raster:{...s.frame.raster,linear}},facts={acceptedWeather:'unchanged'};
 s.status.last.weather=facts;s.state.utcMs=31000;s.now=3001;s.frame=next;s.job=nativeJob({...s.state,utcMs:28000},true);
 // The pending resource must actually differ from the already decoded mask.
 // A matching live alpha plane can now publish fresh RGBA immediately and is
 // a new capture; this case specifically proves the old pair's original cap.
 h.capture.cloudRGBA[3]++;
 s.solarPublication.pending={};s.solarPublication.pendingContext={};s.requestAnimationFrame=()=>1;
 const animate=source.split('\n').find(line=>line.startsWith(' function animate('));
 vm.runInContext(animate+'\nanimate(31000)',s);
 assert.deepEqual(h.errors,[]);assert.equal(h.draws.length,2);assert.equal(s.paintedFrame,next);assert.notDeepEqual(h.pixels,oldPixels);
 assert.equal(nativeResultCurrent(oldJob,s.state),false,'the old numerical job remains expired');
 assert.equal(nativeResultCurrent(s.paintedJob,s.state),true,'published sky is the current complete successor');
 assert.equal(s.display.pairRecord.resource,oldPair.resource);assert.equal(s.display.pairRecord.capturedAt,oldPair.capturedAt);
 assert.equal(s.display.state.pairDeadline,5001,'foreground publication cannot extend the pair deadline');
 assert.equal(s.status.last.weather,facts,'display-only continuity does not rewrite factual weather');
});
test('failed first refined detail cannot publish its background or withdraw the preview class',()=>{
 const h=fixture(183,{detail:{compose(){throw Error('controlled detail readback');}}});
 assert.equal(h.draws.length,0);assert.equal(h.s.paintedJob,null);assert(h.pixels.every(v=>v===29));
 assert.equal(h.classes.has('real-sky-composed'),false);assert.match(h.errors[0],/detail readback/);
});
test('failed replacement detail retains the original complete refined pixels and identity',()=>{
 const h=fixture(183),original=h.pixels.slice(),job=h.s.paintedJob,frame=h.s.paintedFrame;
 h.s.window.SalahMoonDetail={compose(){throw Error('controlled replacement detail');}};
 h.s.state.utcMs=2;h.s.frame={...frame};h.s.job=nativeJob(h.s.state,true);h.capture.cloudRGBA[3]=200;
 h.rerun();assert.equal(h.draws.length,1);assert.deepEqual(h.pixels,original);
 assert.equal(h.s.paintedJob,job);assert.equal(h.s.paintedFrame,frame);assert.equal(h.s.status.displayed.utcMs,1);
 assert.equal(h.s.status.displayed.retained,true);assert.equal(h.classes.has('real-sky-composed'),true);
 h.s.window.SalahMoonDetail={compose(){}};h.rerun();assert.equal(h.draws.length,2);
 assert.equal(h.s.status.displayed.utcMs,2);assert.notDeepEqual(h.pixels,original);
});
test('refined detail cannot spend the original accepted-job fence before background commit',()=>{
 const h=fixture(183),draws=h.draws.length,pixels=h.pixels.slice();
 h.s.state.utcMs=2;h.s.frame={...h.s.frame};h.s.job=nativeJob(h.s.state,true);
 h.s.window.SalahMoonDetail={compose(){h.s.state.utcMs+=30001;}};
 h.rerun();assert.equal(h.draws.length,draws);assert.deepEqual(h.pixels,pixels);
 assert.equal(nativeResultCurrent(h.s.job,h.s.state),false,'real accepted-UTC age expired during detail composition');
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
 for(const options of [{expire:true},{maskError:true}]){
  const h=fixture(183,options);assert.equal(h.draws.length,0);assert(h.pixels.every(v=>v===29));
  if(options.expire)assert.equal(nativeResultCurrent(h.s.job,h.s.state),false);else assert.match(h.errors[0],/invalid solar mask/);
 }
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
test('late mask readiness joins the newest complete frame without restoring its captured numerical job',()=>{
 const h=fixture(183,{deferMask:true}),capturedJob=h.s.job,capturedFrame=h.s.frame;
 const linear=capturedFrame.raster.linear.slice();linear[linear.length-3]+=.01;
 h.s.state.utcMs=2;h.s.job=nativeJob(h.s.state,true);h.s.frame={...capturedFrame,raster:{...capturedFrame.raster,linear}};
 h.finishMask();assert.equal(h.draws.length,1);assert.equal(h.s.paintedFrame,h.s.frame);assert.equal(h.s.paintedJob,h.s.job);
 assert.notEqual(h.s.paintedJob,capturedJob);assert.notDeepEqual(h.pixels,h.expected);
 assert.equal(h.s.display.state.stellarUtcMs,2);
});
test('late mask readiness cannot publish across changed factual identity, expiry, pause or disposal',()=>{
 for(const changed of ['scene','generation','weather','expired','paused','disposed']){
  const h=fixture(183,{deferMask:true});
  if(changed==='scene')h.s.state.sceneIdentity='different-scene';
  if(changed==='generation')h.s.state.generation++;
  if(changed==='weather')h.s.state.weather={vis:3000,temp:20};
  if(changed==='expired')h.s.state.utcMs+=30001;
  if(changed==='paused')h.s.state.paused=true;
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
 let withdrawals=0,previewUpdates=0;
 s.status.errors=[];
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
 s.state.utcMs+=30001;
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
 // This resource-count probe needs the legal full-motion display lease: M0
 // must release a revoked pair immediately, which is covered by the actual
 // native-weather-withdrawal publisher tests. The three-root bound, genuine
 // receipt revocation and terminal cleanup assertions below remain exact.
 const publication=new NativeSolarMaskPublication(()=>new Image()),h=fixture(183,{publication,reducedMotion:false}),s=h.s;
 const flush=async()=>{for(let i=0;i<4;i++)await Promise.resolve();};
 const roots=()=>new Set([publication.displayed,publication.decoded,publication.pending].filter(Boolean));
 assert.equal(h.draws.length,0);assert.equal(roots().size,1);
 images[0].resolve();await flush();const displayed=publication.displayed,original=h.pixels.slice();
 assert.equal(h.draws.length,1);assert.deepEqual(h.pixels,h.expected);assert.equal(roots().size,1);

 let cloudRevision=0;
 h.capture.cloudAuthority={revision:cloudRevision};
 s.host.cloudsCurrent=receipt=>!receipt||receipt.revision===cloudRevision;
 h.capture.cloudRGBA[3]++;s.frame={...s.frame};h.rerun();
 // A producer replacement is now independent of this decoded resource. A
 // genuinely revoked cloud receipt must still reject B while pair A remains.
 cloudRevision++;
 images[1].resolve();await flush();
 assert.equal(publication.displayed,displayed);assert.notEqual(publication.decoded,displayed);
 assert.equal(roots().size,2);assert.equal(h.draws.length,2,'current foreground publishes over the bounded pair while decode is pending');assert.deepEqual(h.pixels,original);
 h.capture.cloudAuthority={revision:cloudRevision};
 h.capture.cloudRGBA[3]++;h.rerun();assert.equal(roots().size,3);assert.equal(h.draws.length,3);assert.deepEqual(h.pixels,original);
 const pending=publication.pending;assert.equal(pending.image,images[2]);
 const publishedBeforeRetirement=h.draws.length;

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
 images[2].resolve();await flush();assert.equal(h.draws.length,publishedBeforeRetirement,'Late completion cannot restore the withdrawn Sun or framebuffer');
 assert.deepEqual(h.errors,[]);
 // These assertions cover direct owner roots. They do not certify native
 // decoder/Promise/GC lifetime or the browser's whole heap.
});
