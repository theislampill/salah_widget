import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
const nativeURL=name=>new URL('real-sky/'+name,process.env.SALAH_WITHDRAWAL_NATIVE_ROOT?pathToFileURL(process.env.SALAH_WITHDRAWAL_NATIVE_ROOT+'/'):new URL('../../',import.meta.url));
const {NativeForegroundCapture,NativeSolarMaskPublication,nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation,nativeClearSolarMask,isNativeClearSolarMask}=await import(nativeURL('native-composition.mjs'));
const {encodeNativeDisplay,encodeNativeDisplayInto,sameNativeCloudAlpha}=await import(nativeURL('native-host.mjs'));
const {encodeNativeFrame}=await import(nativeURL('native-encoding.mjs'));
const {nativeJob,nativeResultCurrent,nativeIdentity,nativeWeatherOnlyMove,nativeSkyEaseAllowed}=await import(nativeURL('native-contract.mjs'));
const {getNativeDisplayedSky,NATIVE_DISPLAY_PAIR_MS}=await import(nativeURL('native-displayed-state.mjs'));
const {nativeStarPreviewSample}=await import(nativeURL('native-star-preview.mjs'));
const {nativeCloudDisplayFrame}=await import(nativeURL('native-cloud-transfer.mjs'));
const require=createRequire(import.meta.url),{fixture,withdrawn}=require('../weather-no-timetable-fixture.cjs');
const hooks=fs.readFileSync(nativeURL('native-host-hooks.js'),'utf8');
const refinedSource=fs.readFileSync(nativeURL('native-host.mjs'),'utf8');
const refined=refinedSource.slice(refinedSource.indexOf(' function presentable('),refinedSource.indexOf('\n function accept('));
const refinedClear=refinedSource.slice(refinedSource.indexOf(' function clear('),refinedSource.indexOf(' // Identity/age fences'));
const refinedFailure=refinedSource.slice(refinedSource.indexOf(' function failure('),refinedSource.indexOf('\n client=new ReferenceRenderClient'));
const preview=fs.readFileSync(nativeURL('native-preview-host.mjs'),'utf8').replace(/^import .*;\r?\n/gm,'').replace('export function startNativeSkyPreview','function startNativeSkyPreview');

// Real admitted native owner, real hooks, real capture and publication owners.
// Canvas readback is a retained-alpha sentinel, not browser pixel qualification.
// Legacy zero-pixel withdrawal rows explicitly exercise reduced motion. Full
// motion has separate bounded-display rows below; its factual guards are equal.
async function boundary(run,{freshnessRoom=false,reduced=true}={}){
 const h=await fixture({reduced,...(freshnessRoom?{fetch:async(u,init,h,payload)=>u.hostname==='api.open-meteo.com'?{ok:true,json:async()=>payload({time:'2026-09-08T23:46'})}:new Promise(()=>{})}:{})});
 if(freshnessRoom){h.at(951000);h.run('render()');assert(h.read().selected);}
 h.run(hooks);const host=h.ctx.window.SalahNativeSkyHost,card=h.select('.c'),draws=[],images=[],errors=[];let cloudAlpha=192;
 card.prepend=()=>{};const classes=card.classList;
 const makeCanvas=()=>{let alpha=0;const c={width:325,height:530,style:{},setAttribute(){},remove(){},getBoundingClientRect:()=>({left:0,top:0,width:325,height:530})};
  const ctx={resetTransform(){},clearRect(){alpha=0;},createLinearGradient:()=>({addColorStop(){}}),fillRect(){},setTransform(){},
   drawImage(source){if(source===h.select('.cloudcanvas'))alpha=h.raster.currentFills?cloudAlpha:0;},
   getImageData(x,y,width,height){const data=new Uint8ClampedArray(width*height*4);data.set([80,90,100,alpha]);return {data};},
   putImageData(image){alpha=image.data[3]??0;if(c===canvas||c.className==='real-sky-preview')draws.push({canvas:c,bytes:image.data.slice()});}};
  c.getContext=()=>ctx;c.toDataURL=()=> 'data:image/png;base64,cloud-'+alpha;return c;};
 const document={createElement:makeCanvas,querySelector:q=>q==='.c'?card:q==='.cloudcanvas'?h.select(q):null};
 const saved={document:globalThis.document,window:globalThis.window,getComputedStyle:globalThis.getComputedStyle,ImageData:globalThis.ImageData};
 const ImageData=class{constructor(data,width,height){assert.equal(data.length,width*height*4);this.data=data;this.width=width;this.height=height;}};
 const window={SalahNativeSkyHost:host,SalahMoonDetail:{clear(){},compose(){}},...{}};
 Object.assign(globalThis,{document,window,ImageData,getComputedStyle:()=>({filter:'none',visibility:'hidden',opacity:'1'})});
 class Publication extends NativeSolarMaskPublication{constructor(){super(()=>{const image={decode(){return new Promise((resolve,reject)=>{image.resolve=resolve;image.reject=reject;});}};images.push(image);return image;});}}
 const canvas=makeCanvas(),capture=new NativeForegroundCapture(canvas),flush=async()=>{for(let i=0;i<6;i++)await Promise.resolve();};
 const replace=async()=>{const before=h.run('weather');h.at(freshnessRoom?951000:900000);h.run('render()');await h.refresh({time:'2026-09-09T00:00'});assert.notEqual(h.run('weather'),before,'real acquisition must replace its previous record');assert.equal(h.read().model,false);};
 // A synchronous already-admitted replacement models a source publication
 // between capture and the final sink without granting freshness or authority.
 h.ctx.__r000bReplacement=h.payload().current;
 const replaceDuringDetail=({withoutModel=true}={})=>{
  const prior=h.run('weather');h.run('weather=admitWeatherRecord(__r000bReplacement,{units,zone:tz,retrievedAt:Date.now(),target:currentWeatherTarget()});');
  assert.notEqual(h.run('weather'),prior,'post-detail boundary admits a different real record');
  if(withoutModel)h.run('today=null;');
  assert.equal(!!h.run('model()'),!withoutModel,'negative boundary revokes the genuine model; healthy companion keeps it');
 };
 try{return await run({h,host,card,classes,document,window,ImageData,Publication,canvas,capture,draws,images,errors,flush,replace,replaceDuringDetail,setCloudAlpha(value){cloudAlpha=value;}});}
 finally{for(const[key,value]of Object.entries(saved))if(value===undefined)delete globalThis[key];else globalThis[key]=value;}
}
function refinedHost(b){
 const linear=new Float64Array(325*530*3).fill(.02),frame={raster:{width:325,height:530,linear,skyBackgroundLinear:linear,stellarLinear:new Float64Array(linear.length),effectiveExposure:24}};
 const s={frame,job:nativeJob(b.host.capture(false),true),pendingJob:null,paintedFrame:null,paintedJob:null,previousPresentation:null,repaintFull:false,scintillationDriver:null,previousSolarMask:null,previousSolarResource:null,previousMoonBottom:0,lastCompose:0,disposed:false,physical:true,host:b.host,display:getNativeDisplayedSky(b.window),
  foreground:b.capture,solarPublication:new b.Publication(),snapshot:()=>b.host.capture(false),lifecycle:{current:(job,state=b.host.capture(false))=>nativeResultCurrent(job,state)},
  publish(){},performance:{now:()=>b.h.clock.now},window:b.window,
  nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation,sameNativeCloudAlpha,encodeNativeDisplay,encodeNativeDisplayInto,nativeIdentity,nativeWeatherOnlyMove,nativeResultCurrent,nativeSkyEaseAllowed,NATIVE_DISPLAY_PAIR_MS,
  calendarGeometry:()=>({key:null,mask:()=>null}),ImageData:b.ImageData,Uint8ClampedArray,ctx:b.canvas.getContext('2d'),card:b.card,canvas:b.canvas,status:{last:{},errors:b.errors,presentationDraws:0,presentationSkips:0,presentationRejections:0}};
 vm.createContext(s);vm.runInContext(refinedClear+'\n'+refined+'\n'+refinedFailure,s);s.compose();return s;
}
function previewHost(b){
 const s={window:b.window,document:b.document,Uint8ClampedArray,Float64Array,structuredClone,ImageData:b.ImageData,performance:{now:()=>b.h.clock.now},requestAnimationFrame:()=>1,cancelAnimationFrame(){},
  NativeForegroundCapture,NativeSolarMaskPublication:b.Publication,nativeForegroundRows,nativeCloudDisplayFrame,encodeNativeFrame,nativeResultCurrent,nativeIdentity,nativeWeatherOnlyMove,getNativeDisplayedSky,NATIVE_DISPLAY_PAIR_MS,nativeClearSolarMask,isNativeClearSolarMask,nativeStarPreviewSample,
  renderNativeBackgroundPreview(snapshot){const job=nativeJob(snapshot,true),linear=new Float64Array(325*530*3).fill(.02);return {job,utcMs:snapshot.utcMs,quality:'controlled independent numerical sky',raster:{width:325,height:530,linear,effectiveExposure:24,physicalState:{sun:{altDeg:-20}}}};}};
 vm.createContext(s);vm.runInContext(preview+'\nstartNativeSkyPreview();',s);return s.window.SalahSkyPreview;
}
const lastAlpha=owner=>owner.status?.last?.composition?.maxCloudAlpha??owner.state?.composition?.maxCloudAlpha;

test('actual foreground capture withdraws expired cloud state before reading raster when render and painter have not run',()=>boundary(async b=>{
 const first=b.capture.capture(183);assert(first.cloudRGBA[3]>0);b.h.at(900000);b.h.run('render()');b.h.at(900077);
 const cleared=b.capture.capture(183);withdrawn(b.h.read());assert.equal(cleared.cloudRGBA[3],0);assert.equal(cleared.native.maxCloudAlpha,0);
 assert.equal(cleared.native.meanCloudAlpha,0);assert.equal(cleared.native.cloudAuthority.state,'withdrawn-unavailable');
}));
test('full-motion foreground capture withdraws authority immediately and clears its bounded visual owner by eight seconds',()=>boundary(async b=>{
 const first=b.capture.capture(183);assert(first.cloudRGBA[3]>0);b.h.at(900000);b.h.run('render()');b.h.at(900077);
 const held=b.capture.capture(183),state=b.h.read();withdrawn(state);
 assert.equal(state.selected,false);assert.equal(held.native.cloudAuthority.state,'withdrawn-unavailable');
 assert.equal(b.host.cloudsCurrent(first.cloudAuthority),false);assert(held.cloudRGBA[3]>0,'only the active withdrawal may retain painted coverage');
 b.h.at(908078);b.h.paint();const clear=b.capture.capture(183);withdrawn(b.h.read());
 assert.equal(clear.cloudRGBA[3],0);assert.equal(clear.native.maxCloudAlpha,0);assert.equal(clear.native.meanCloudAlpha,0);
},{reduced:false}));
for(const reduced of [false,true])test('captured authority is serializable and final-currentness read rejects expiry without repairing cloud state, reduced='+reduced,()=>boundary(async b=>{
 const first=b.capture.capture(183);assert(first.cloudRGBA[3]>0);assert.equal(typeof b.host.cloudsCurrent,'function');
 assert.deepEqual(structuredClone(first.cloudAuthority),JSON.parse(JSON.stringify(first.cloudAuthority)));const before=b.h.read();b.h.at(900077);
 assert.equal(b.host.cloudsCurrent(first.cloudAuthority),false);assert.deepEqual(b.h.read().cov,before.cov);assert.equal(b.h.raster.currentFills,before.raster.currentFills);
 b.capture.capture(183);withdrawn(b.h.read());assert.equal(b.host.cloudsCurrent(first.cloudAuthority),false);
},{reduced}));
for(const kind of ['refined','preview'])for(const path of ['next opportunity','decode completion'])test(kind+' rejects an old cloud capture and publishes clear successor at '+path,()=>boundary(async b=>{
 const owner=kind==='refined'?refinedHost(b):previewHost(b),job=kind==='refined'?owner.job:null;assert.equal(b.images.length,1);assert.equal(b.draws.length,0);
 await b.replace();if(job)assert(nativeResultCurrent(job,b.host.capture(false)),'identical numerical weather cannot hide record replacement');
 if(path==='next opportunity'){if(kind==='refined')owner.compose();else owner.update();}
 else{
  b.images[0].resolve();await b.flush();assert.equal(b.draws.length,0,'invalid decode cannot publish its captured cloud authority');
  // Decode readiness now owns a resource, not a replacement render loop. The
  // next ordinary opportunity publishes clear without another decode.
  if(kind==='refined')owner.compose();else owner.update();
 }
 assert.equal(lastAlpha(owner),0,'cleared successor must publish without awaiting obsolete cloud decode');assert(b.draws.length>0);withdrawn(b.h.read());
 const draws=b.draws.length;b.images[0].resolve();await b.flush();assert.equal(b.draws.length,draws,'obsolete completion cannot re-publish');assert.equal(b.images.length,1,'clear successor has no decode');
 assert.deepEqual(b.errors,[]);
},{freshnessRoom:true}));
for(const kind of ['refined','preview'])test(kind+' checks cloud authority again after detail composition',()=>boundary(async b=>{
 const owner=kind==='refined'?refinedHost(b):previewHost(b);let once=true;
 b.window.SalahMoonDetail.compose=()=>{if(once){once=false;b.replaceDuringDetail();}};
 const receipt=b.h.run('cloudPublicationReceipt()');
 b.images[0].resolve();await b.flush();assert.equal(b.host.cloudsCurrent(receipt),false);
 assert(b.draws.every(draw=>draw.bytes[0]===encodeNativeDisplay(new Float64Array([.02,.02,.02]),24)[0]),'revoked cloud capture cannot reach the sink after detail');
 if(kind==='refined')owner.compose();else owner.update();
 assert.equal(lastAlpha(owner),0);assert(b.draws.length>0);withdrawn(b.h.read());
}));
for(const reduced of [false,true])for(const kind of ['refined','preview'])test(kind+' retains eligible consumed A through a healthy post-detail replacement, reduced='+reduced,()=>boundary(async b=>{
 const owner=kind==='refined'?refinedHost(b):previewHost(b),authority=b.h.run('cloudPublicationReceipt()'),coverage=JSON.stringify(b.h.run('cloudState'));let once=true;
 b.window.SalahMoonDetail.compose=()=>{if(once){once=false;b.replaceDuringDetail({withoutModel:false});}};
 b.images[0].resolve();await b.flush();assert(lastAlpha(owner)>0);assert(b.draws.length>0);
 assert.equal(b.h.run('cloudPublicationReceipt()'),authority);assert.equal(JSON.stringify(b.h.run('cloudState')),coverage);
 assert.equal(b.h.run('_cloudPublication.record===weather'),false);assert(b.host.cloudsCurrent(authority));
},{reduced}));
for(const reduced of [false,true])for(const kind of ['refined','preview'])test(kind+' pending successor decode keeps only a permitted pair, reduced='+reduced,()=>boundary(async b=>{
 const owner=kind==='refined'?refinedHost(b):previewHost(b);b.images[0].resolve();await b.flush();
 const display=getNativeDisplayedSky(b.window),oldPair=display.pairRecord,oldReceipt=b.h.run('cloudPublicationReceipt()'),before=b.draws.at(-1).bytes;
 b.replaceDuringDetail({withoutModel:false});b.h.run('render();paintClouds(simNow()/1000);');b.setCloudAlpha(128);
 const successorReceipt=b.h.run('cloudPublicationReceipt()');assert.notEqual(successorReceipt,oldReceipt);assert.equal(b.host.cloudsCurrent(oldReceipt),false);
 const present=()=>kind==='refined'?owner.compose():owner.update();present();
 assert.equal(b.images.length,2,'a distinct current cloud mask is genuinely pending');
 b.h.clock.now+=250;b.h.clock.wall+=250;present();
 assert(b.draws.length>1,'pending decode preserves a foreground publication opportunity');
 assert.equal(b.h.run('cloudPublicationReceipt()'),successorReceipt);assert.equal(b.h.run('_cloudReady'),true,'the current successor retains its own factual authority');
 if(reduced){
  assert.equal(display.pairRecord.resource,nativeClearSolarMask,'M0 cannot borrow a revoked nonclear pair while its current successor decodes');
  assert.equal(b.draws.at(-1).bytes[0],encodeNativeDisplay(new Float64Array([.02,.02,.02]),24)[0],'matched clear framebuffer publishes with the clear Sun mask');
 }else{
  assert.equal(display.pairRecord.resource,oldPair.resource);assert.equal(display.pairRecord.capturedAt,oldPair.capturedAt,'full-motion hold cannot renew its capture time');
  const foreground=b.draws.at(-1).bytes;
  assert(foreground.length<=before.length,'a retained publication may upload only the foreground prefix');
  assert.equal(Buffer.compare(Buffer.from(foreground),Buffer.from(before.subarray(0,foreground.length))),0,'every uploaded byte still matches the original bounded cloud pair');
 }
 if(reduced){
  // The clear publication is now a real visual acknowledgment. Let the native
  // producer paint its next current candidate before B completes: its decoded
  // mask must join this fresh capture, rather than restore B's old visual token.
  b.h.paint();const visual=b.host.cloudVisual();
  assert(b.host.cloudVisualCurrent(visual));assert(visual.values.slice(0,3).some(value=>value>0));
 }
 b.images[1].resolve();await b.flush();assert.notEqual(display.pairRecord.resource,oldPair.resource,'current decoded successor replaces the old pair');
 assert.equal(display.pairRecord.cloudAuthority,successorReceipt);assert(lastAlpha(owner)>0);
},{reduced}));
for(const kind of ['refined','preview'])for(const boundaryChange of ['pair deadline','M0 receipt'])test(kind+' final held-pair admission rechecks '+boundaryChange+' after successful detail composition',()=>boundary(async b=>{
 const owner=kind==='refined'?refinedHost(b):previewHost(b),present=()=>kind==='refined'?owner.compose():owner.update();
 b.images[0].resolve();await b.flush();assert(lastAlpha(owner)>0);
 const display=getNativeDisplayedSky(b.window),oldPair=display.pairRecord,originalJob=display.record.job;
 const oldReceipt=b.h.run('cloudPublicationReceipt()'),deadline=oldPair.capturedAt+NATIVE_DISPLAY_PAIR_MS;
 b.setCloudAlpha(128);present();
 assert.equal(b.images.length,2,'the successor mask is genuinely pending');assert.equal(display.pairRecord,oldPair);
 const advance=boundaryChange==='pair deadline'?deadline-10-b.h.clock.now:250;
 assert(advance>0);b.h.clock.now+=advance;b.h.clock.wall+=advance;
 assert.equal(display.pairRetainable(b.host.capture(false),b.h.clock.now),true,'pair selection starts with valid permission');
 const before=b.draws.length;let changed=false,detailCalls=0;
 b.window.SalahMoonDetail.compose=()=>{
  detailCalls++;
  if(changed)return;changed=true;
  if(boundaryChange==='pair deadline'){b.h.clock.now+=20;b.h.clock.wall+=20;}
  else{b.replaceDuringDetail({withoutModel:false});b.h.run('render();');assert.equal(b.host.cloudsCurrent(oldReceipt),false);}
 };
 present();
 assert(changed&&detailCalls>0,'successful detail composition exercised the final boundary');
 assert(nativeResultCurrent(originalJob,b.host.capture(false)),'pair rejection is independent of numerical job currentness');
 if(boundaryChange==='pair deadline'){
  assert.equal(b.h.clock.now,deadline+10);assert.equal(b.h.run('cloudPublicationReceipt()'),oldReceipt);assert(b.host.cloudsCurrent(oldReceipt));
 }else{
  assert.notEqual(b.h.run('cloudPublicationReceipt()'),oldReceipt);assert.equal(b.host.cloudsCurrent(oldReceipt),false);
 }
 assert.equal(b.h.run('_cloudReady'),true,'display rejection cannot revoke the current factual cloud owner');
 const published=b.draws.slice(before),clearCode=encodeNativeDisplay(new Float64Array([.02,.02,.02]),24)[0];
 assert(published.length>0,'the same opportunity publishes a complete matched clear fallback');
 assert(published.every(draw=>draw.bytes[0]===clearCode),'no expired or revoked nonclear pair reaches a framebuffer write');
 assert.equal(display.pairRecord.resource,nativeClearSolarMask);
 assert.equal(b.card.style.getPropertyValue('--native-sun-cloud-mask'),nativeClearSolarMask.mask,'the installed Sun mask matches the clear framebuffer');
 assert(display.pairRecord.cloudRGBA.every((value,index)=>index%4!==3||value===0));
 assert.equal(lastAlpha(owner),0);assert.equal(b.images.length,2,'clear fallback does not require another decode');
 assert.deepEqual(b.errors,[]);
},{reduced:boundaryChange==='M0 receipt'}));
test('same-byte refined reuse retains eligible A during a healthy replacement without an extra draw',()=>boundary(async b=>{
 const owner=refinedHost(b);b.images[0].resolve();await b.flush();assert(lastAlpha(owner)>0);
 const authority=b.h.run('cloudPublicationReceipt()'),draws=b.draws.length;let once=true;
 b.window.SalahMoonDetail.compose=()=>{if(once){once=false;b.replaceDuringDetail({withoutModel:false});}};owner.compose();
 assert(lastAlpha(owner)>0);assert.equal(b.draws.length,draws);assert.equal(b.h.run('cloudPublicationReceipt()'),authority);assert(b.host.cloudsCurrent(authority));
}));
test('pending solar context is bounded and released without adding owner references to decoded cache',async()=>{
 const images=[],p=new NativeSolarMaskPublication(()=>{const image={decode:()=>new Promise(resolve=>image.resolve=resolve)};images.push(image);return image;}),context={cloudAuthority:{revision:1}};
 p.publish('url("data:image/png;base64,x")',()=>true,assert.fail,context);assert.equal(p.pendingContext,context);
 p.cancel();assert.equal(p.pendingContext,null);images[0].resolve();await Promise.resolve();assert.equal(p.decoded,null);
 p.publish('linear-gradient(#fff,#fff)',()=>true,assert.fail,{cloudAuthority:{revision:2}});assert.equal(p.pendingContext,null);
 for(const resource of [p.displayed,p.decoded])assert.deepEqual(Object.keys(resource).sort(),['image','mask']);
 p.dispose();assert.equal(p.pendingContext,null);
});

test('same-byte refined reuse still checks consumed cloud authority after detail',()=>boundary(async b=>{
 const owner=refinedHost(b);b.images[0].resolve();await b.flush();assert(lastAlpha(owner)>0);const draws=b.draws.length,authority=owner.previousPresentation.cloudAuthority;let once=true;
 b.window.SalahMoonDetail.compose=()=>{if(once){once=false;b.replaceDuringDetail();}};owner.compose();
 assert.equal(b.host.cloudsCurrent(authority),false);
 assert.equal(b.draws.length,draws+1,'same-byte revocation publishes its matched clear fallback in this opportunity');
 const clearCode=encodeNativeDisplay(new Float64Array([.02,.02,.02]),24)[0];
 assert(b.draws.slice(draws).every(draw=>draw.bytes[0]===clearCode),'same-byte optimization cannot publish the revoked nonclear capture');
 assert.equal(b.card.style.getPropertyValue('--native-sun-cloud-mask'),nativeClearSolarMask.mask);
 owner.compose();
 assert.equal(lastAlpha(owner),0);assert.equal(b.draws.length,draws+1);withdrawn(b.h.read());
}));
test('native failure handoff revokes the raw cloud raster before removing refined ownership',()=>boundary(async b=>{
 const owner=refinedHost(b);b.images[0].resolve();await b.flush();assert(lastAlpha(owner)>0);await b.replace();
 owner.failure(Error('controlled replacement worker failure'));
 assert.equal(b.canvas.style.visibility,'hidden');assert.equal(b.classes.contains('real-sky-composed'),false);withdrawn(b.h.read());
},{freshnessRoom:true}));
for(const kind of ['refined worker failure','refined detail failure','preview detail failure'])test(kind+' cannot retain a revoked decoded pair past its independent five-second deadline',()=>boundary(async b=>{
 const refinedLane=kind.startsWith('refined'),owner=refinedLane?refinedHost(b):previewHost(b);
 b.images[0].resolve();await b.flush();assert(lastAlpha(owner)>0);
 const display=getNativeDisplayedSky(b.window),originalJob=display.record.job,pair=display.pairRecord;
 await b.replace();assert.equal(b.host.cloudsCurrent(refinedLane?owner.previousPresentation.cloudAuthority:b.h.run('_cloudPublication.receipt')),false);
 const tick=kind==='refined worker failure'?()=>owner.failure(Error('controlled bounded worker failure')):()=>{
  b.window.SalahMoonDetail.compose=()=>{throw Error('controlled bounded detail failure');};
  if(refinedLane)owner.compose();else owner.update();
 };
 const draws=b.draws.length;tick();
 assert.equal(b.classes.contains(refinedLane?'real-sky-composed':'real-sky-preview-ready'),true,'the still-bounded full-motion pair remains available through a transient failure');
 assert.equal(display.pairRecord,pair);assert.equal(b.draws.length,draws,'a failed candidate cannot relabel or repaint the retained pair');
 const elapsed=pair.capturedAt+5001-b.h.clock.now;
 assert(elapsed>0);b.h.clock.now+=elapsed;b.h.clock.wall+=elapsed;
 assert(nativeResultCurrent(originalJob,b.host.capture(false)),'numerical job is still current when the independent pair expires');
 tick();
 assert.equal(b.classes.contains(refinedLane?'real-sky-composed':'real-sky-preview-ready'),false,'expired pair cannot keep its displayed owner despite a current numerical job');
 withdrawn(b.h.read());
},{freshnessRoom:true,reduced:false}));
for(const kind of ['refined','preview'])test(kind+' failed detail cannot retain revoked displayed cloud coverage',()=>boundary(async b=>{
 const owner=kind==='refined'?refinedHost(b):previewHost(b);b.images[0].resolve();await b.flush();assert(lastAlpha(owner)>0);await b.replace();
 b.window.SalahMoonDetail.compose=()=>{throw Error('controlled detail failure after cloud revocation');};
 if(kind==='refined'){owner.compose();assert.equal(b.canvas.style.visibility,'hidden');assert.equal(b.classes.contains('real-sky-composed'),false);}
 else{owner.update();assert.equal(owner.state.status,'pending');assert.equal(b.classes.contains('real-sky-preview-ready'),false);}
 withdrawn(b.h.read());
},{freshnessRoom:true}));

test('preview direct withdrawal clears the revoked raw cloud raster before releasing its layer',()=>boundary(async b=>{
 const owner=previewHost(b);b.images[0].resolve();await b.flush();assert(lastAlpha(owner)>0);await b.replace();
 owner.clear('controlled preview handoff');assert.equal(b.classes.contains('real-sky-preview-ready'),false);withdrawn(b.h.read());
},{freshnessRoom:true}));
