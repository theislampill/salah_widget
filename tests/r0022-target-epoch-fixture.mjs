import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {createRequire} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';

// R0022 production integration fixture. The whole native inline owner, actual
// lifecycle/queue, preview owner and refined publication functions execute.
// DOM/framebuffer, Image.decode and worker delivery are controlled transports.
// A source-root override runs the SAME behavioral assertions on a retained tree;
// it does not install an alternate implementation of the target state machine.
export const root=path.resolve(process.env.R0022_SOURCE_ROOT??fileURLToPath(new URL('../',import.meta.url)));
export const read=file=>fs.readFileSync(path.join(root,file),'utf8');
const moduleAt=file=>import(pathToFileURL(path.join(root,file)).href);
export const [contract,preview,composition,encoding,hostEncoding,lifecycleModule,engineModule,cloudTransfer,physical]=await Promise.all([
 moduleAt('real-sky/native-contract.mjs'),moduleAt('real-sky/native-preview.mjs'),moduleAt('real-sky/native-composition.mjs'),
 moduleAt('real-sky/native-encoding.mjs'),moduleAt('real-sky/native-host.mjs'),moduleAt('real-sky/native-lifecycle.mjs'),
 moduleAt('real-sky/native-engine.mjs'),moduleAt('real-sky/native-cloud-transfer.mjs'),moduleAt('real-sky/core/src/sky-state.mjs')
]);
const {load}=createRequire(import.meta.url)(path.join(root,'tests/r001d-harness.cjs'));
export const ORLANDO='#lat=28.54&lon=-81.38&tz=America%2FNew_York';
export const POLAR='#lat=80&lon=0&tz=UTC&skyAz=341.1053759472153&skyAlt=-17.845838052307514&skyFov=70&skyRoll=0';
export const turns=async(n=12)=>{for(let i=0;i<n;i++)await Promise.resolve();};
export const plain=value=>JSON.parse(JSON.stringify(value));
export const targetEpoch=s=>s?.moonTargetEpoch??0;
export const jobEpoch=j=>j?.native?.moonTargetEpoch??0;
export const factor=value=>value?.moonAureole?.factor??value?.raster?.moonAureole?.factor??1;

export function native({utcMs=Date.parse('2026-11-30T11:08:20Z'),hash=ORLANDO,slot=true,rate=0,source}={}){
 const h=load({hash,source});
 h.windowEvents=new Map();
 h.ctx.addEventListener=(type,fn)=>{const list=h.windowEvents.get(type)??[];list.push(fn);h.windowEvents.set(type,list);};
 h.ctx.removeEventListener=(type,fn)=>{const list=h.windowEvents.get(type)??[],at=list.indexOf(fn);if(at>=0)list.splice(at,1);};
 h.dispatchWindow=(type,event={})=>{for(const fn of h.windowEvents.get(type)??[])fn(event);};
 h.ctx.SalahNativeCloudLighting=preview.nativeCloudSolarLighting;
 h.ctx.__epochInitialUTC=utcMs;h.ctx.__epochInitialRate=rate;h.clock.wall=utcMs;
 h.run('_simBase=__epochInitialUTC;_simTz=tz;_rafT0=0;TIMESCALE=__epochInitialRate;FOLLOW_WALL_CLOCK=false;today=null;tomorrow=null;weather=null;renderMoonPBR=()=>{};');
 h.capture=(includePresentation=false)=>h.run(`window.SalahNativeSkyHost.capture(${!!includePresentation})`);
 h.setUTC=t=>{h.clock.wall=t;h.ctx.__epochNextUTC=t;h.run('_simBase=__epochNextUTC;_rafT0=_RAFNOW();');};
 if(slot)h.run('renderMoon();render();');
 return h;
}

export function installTimetable(h){
 const s=h.capture(),date=new Intl.DateTimeFormat('en-GB',{timeZone:h.run('tz')}).format(new Date(s.utcMs)).replaceAll('/','-');
 const [day,month,year]=date.split('-').map(Number);
 h.ctx.__epochTimetable={timings:{Fajr:'05:55',Sunrise:'07:00',Dhuhr:'12:13',Asr:'15:07',Maghrib:'17:26',Sunset:'17:26',Isha:'18:39'},date:{gregorian:{date,day,month:{number:month},year},hijri:{day:8,month:{number:6},year:1448}},meta:{timezone:h.run('tz')}};
 h.run('today=__epochTimetable;lastDate=today.date.gregorian.date;_prayerRecordsGeneration=_runtimeGeneration;render();');
}

export function failGeometry(h){
 const moon=h.select('.moon'),write=moon.setAttribute.bind(moon);
 moon.setAttribute=(key,value)=>{if(key==='transform')throw Error('controlled native geometry writer failure');return write(key,value);};
 return ()=>{moon.setAttribute=write;};
}

export function visibility(h){
 const listeners=[];
 const old=h.ctx.document.addEventListener;
 h.ctx.document.addEventListener=(type,fn)=>{if(type==='visibilitychange')listeners.push(fn);else old(type,fn);};
 h.run('startRenderLoop();');
 assert.equal(listeners.length,1,'the actual native visibility owner is installed');
 return hidden=>{
  h.ctx.document.hidden=hidden;h.ctx.document.visibilityState=hidden?'hidden':'visible';
  listeners[0]();
 };
}

export function world(h){
 const nativeHost=h.ctx.SalahNativeSkyHost;
 const host={capture:include=>h.capture(include),prepareMoonTarget:()=>nativeHost.prepareMoonTarget?.(),
  // Cloud authority is an independent boundary. These tests introduce no cloud
  // transition; actual native foreground algebra still executes on clear input.
  reconcileClouds(){},cloudsCurrent:()=>true};
 return {h,card:h.select('.c'),window:{SalahNativeSkyHost:host},commits:[],admissions:[],requestAdmissions:[],acceptances:[],previewAdmissions:[]};
}

function section(source,start,end){
 const a=source.indexOf(start),b=source.indexOf(end,a);
 assert(a>=0&&b>a,`production extraction anchors: ${start} / ${end}`);
 return source.slice(a,b);
}

export function engine(){
 return new engineModule.NativeSkyEngine({catalogueText:read('vendor/real-sky/data/bright-stars.json'),manifestText:read('vendor/real-sky/data/registered-starlight/runtime-manifest.json'),assetTexts:{128:read('vendor/real-sky/data/registered-starlight/V-nside128.json')}});
}

// Explicit numerical boundary double for scheduling/interleaving tests only.
// Currentness, job construction, accepted physical state and the distance law
// stay production functions; no claim about these constant test pixels is made.
export function schedulingResult(job){
 const state=physical.physicalSkyState(job.observer),n=325*530*3;
 const sky=new Float64Array(n).fill(.001),zero=new Float64Array(n);
 return {status:'ready',utcMs:job.observer.utcMs,observer:job.observer,native:job.native,
  raster:{width:325,height:530,linear:sky,skyBackgroundLinear:sky,backgroundLinear:sky,stellarLinear:zero,diffusePhysicalLinear:zero,
   effectiveExposure:1,physicalState:{sun:{altDeg:NaN}},moonAureole:preview.nativeMoonAureole(job.moonSlot,state,job.options.view)}};
}

export function refined(w,{execute=null,source=read('real-sky/native-host.mjs'),Lifecycle=lifecycleModule.NativeSkyLifecycle,publicationCurrent=contract.nativeMoonPublicationCurrent}={}){
 const {h,card}=w,window=w.window,images=[],executions=[],writes=[],errors=[];
 const rows=183,cloudRGBA=new Uint8ClampedArray(325*rows*4),moonRGBA=new Uint8ClampedArray(cloudRGBA.length);
 const pixels=new Uint8ClampedArray(325*530*4),mask=new Float64Array(325*rows).fill(1);
 class Image {constructor(){images.push(this);}decode(){return new Promise((resolve,reject)=>Object.assign(this,{resolve,reject}));}}
 const solarPublication=new composition.NativeSolarMaskPublication(()=>new Image());
 let now=0,maskRevision=0;
 const s={...contract,...preview,...composition,...encoding,...hostEncoding,
  frame:null,job:null,pendingJob:null,paintedFrame:null,paintedJob:null,previousPresentation:null,repaintFull:false,
  previousSolarMask:null,previousMoonBottom:0,lastCompose:-Infinity,scintillationDriver:null,disposed:false,physical:true,
  host:window.SalahNativeSkyHost,window,card,canvas:{height:530,style:{}},solarPublication,
  status:{renders:0,presentationDraws:0,presentationSkips:0,presentationRejections:0,rejections:0,errors:[],last:null,status:'loading'},
  snapshot:()=>h.capture(),performance:{now:()=>now},structuredClone,Uint8ClampedArray,Float64Array,
  nativeMoonPublicationCurrent:publicationCurrent,
  foreground:{bottom:()=>rows-2,capture:()=>({cloudRGBA:cloudRGBA.slice(),moonRGBA:moonRGBA.slice(),native:{}}),prepareSolarMask:()=>`url("data:image/png;base64,epoch-${maskRevision}")`},
  calendarGeometry:()=>({key:'epoch-fixture-clear',mask:()=>mask}),
  ImageData:class{constructor(data,width,height){assert.equal(data.length,width*height*4);Object.assign(this,{data,width,height});}},
  ctx:{putImageData(image,x,y){pixels.set(image.data,y*325*4);writes.push({job:s.job,snapshot:h.capture()});w.commits.push({owner:'refined',job:s.job,current:h.capture()});},clearRect(){pixels.fill(0);}},
  publish(){},requestAnimationFrame:()=>1};
 vm.createContext(s);
 const accept=section(source,' function accept(','\n function failure('),failure=section(source,' function failure(','\n client=new');
 const clear=section(source,' function clear(','\n // Identity/age fences');
 const compose=section(source,' function compositionFailed(','\n function accept(');
 const numerical=execute??engine(),solve=execute??(job=>numerical.render(job));
 const lc=new Lifecycle({capture:()=>h.capture(),now:()=>now,execute:job=>new Promise((resolve,reject)=>{
  const item={job,settled:false,resolve:async()=>{if(item.settled)return;item.settled=true;try{resolve(await solve(job));}catch(error){reject(error);}},reject:()=>{if(item.settled)return;item.settled=true;reject(Error('controlled worker rejection'));}};
  executions.push(item);w.admissions.push({job,current:h.capture()});
 }),onResult:(result,id,job)=>{w.acceptances.push({job,current:h.capture()});s.accept(result,id,job);},onInvalidate:reason=>s.clear(reason),onError:error=>{errors.push(error);s.failure(error);},onAvailability:value=>{s.status.availability=value;}});
 s.lifecycle=lc;
 vm.runInContext(clear+'\n'+compose+'\n'+accept+'\n'+failure,s);
 const requestBlock=section(source,' const request=','\n // R0035');
 vm.runInContext(requestBlock+'\nglobalThis.fixtureRequest=request;',s);
 const exported=source.split('\n').find(line=>line.includes('get displayed(){const d=status.displayed'));
 const publicOwner={request:force=>{const count=lc.state.requests,result=s.fixtureRequest(force);if(lc.state.requests>count)w.requestAdmissions.push({job:lc.latest,current:h.capture()});return result;},compose:()=>s.compose(),invalidate:reason=>lc.invalidate(reason),
  get state(){return {...s.status,lifecycle:lc.state};}};
 // f090 did not expose a displayed accessor. Preserve that absence during
 // historical replay; tests can observe its actual internal committed record
 // independently, while the old native QA still consumes its shipped API.
 if(exported){
  vm.runInContext('globalThis.fixtureDisplayed=({'+exported.slice(exported.indexOf('get displayed()'),exported.indexOf(',dispose('))+'});',s);
  Object.defineProperty(publicOwner,'displayed',{get:()=>s.fixtureDisplayed.displayed});
 }
 window.SalahRealSky=publicOwner;h.ctx.SalahRealSky=publicOwner;h.ctx.realSkyState=()=>publicOwner.state;
 const resolveMask=async()=>{const pending=solarPublication.pending?.image;if(!pending)return false;pending.resolve();await turns();return true;};
 const rejectMask=async()=>{const pending=solarPublication.pending?.image;if(!pending)return false;pending.reject(Error('controlled mask rejection'));await turns();return true;};
 const submit=async(force=false)=>{const before=executions.length,promise=publicOwner.request(force);await turns();return {promise,execution:executions.length>before?executions.at(-1):null};};
 const finish=async(q)=>{if(q?.execution)await q.execution.resolve();if(q?.promise)await q.promise;await resolveMask();await turns();};
 return {s,lc,publicOwner,images,executions,writes,pixels,errors,solarPublication,submit,finish,resolveMask,rejectMask,
  changeMask(){maskRevision++;cloudRGBA[3]=(cloudRGBA[3]+1)%256;},
  get now(){return now;},set now(value){now=value;},
  async finishOutstanding(){for(let i=0;i<8;i++){const item=executions.find(x=>!x.settled);if(item)await item.resolve();await turns();const decoded=await resolveMask();if(!item&&!decoded&&!lc.pending)break;}},
  dispose(){lc.hooks.onInvalidate=()=>{};lc.dispose();solarPublication.dispose();if(!execute)numerical.dispose();if(window.SalahRealSky===publicOwner)delete window.SalahRealSky;delete h.ctx.SalahRealSky;}
 };
}

export function previewHost(w,{numerical=false,source=read('real-sky/native-preview-host.mjs'),publicationCurrent=contract.nativeMoonPublicationCurrent}={}){
 const {h,card}=w,window=w.window,images=[],writes=[],canvases=[],pixels=new Uint8ClampedArray(325*530*4);
 let now=0,maskRevision=0,raf=null,solarPublication;
 const rgba=new Uint8ClampedArray(pixels.length);for(let i=3;i<rgba.length;i+=4)rgba[i]=255;
 class Image{constructor(){images.push(this);}decode(){return new Promise((resolve,reject)=>Object.assign(this,{resolve,reject}));}}
 class Publication extends composition.NativeSolarMaskPublication{constructor(){super(()=>new Image());solarPublication=this;}}
 const context={putImageData(image,x=0,y=0){pixels.set(image.data,y*325*4);writes.push({at:now});},drawImage(){},getImageData:()=>({data:rgba.slice()})};
 const canvas=()=>{const c={style:{},setAttribute(){},remove(){},getContext:()=>context};canvases.push(c);return c;};
 const actualRender=input=>{
  const result=numerical?(()=>{const job=contract.nativeJob(input,true),r=schedulingResult(job);r.raster.physicalState=physical.physicalSkyState(job.observer);return {job,utcMs:input.utcMs,native:job.native,quality:'scheduling-boundary',raster:r.raster};})():preview.renderNativeBackgroundPreview(input);
  w.previewAdmissions.push({job:result.job,current:h.capture()});return result;
 };
 const s={...contract,...preview,...composition,...encoding,...cloudTransfer,
  window,document:{querySelector:q=>q==='.c'?card:null,createElement:canvas},performance:{now:()=>now},
  structuredClone,Uint8ClampedArray,Float64Array,requestAnimationFrame:fn=>(raf=fn,1),cancelAnimationFrame(){raf=null;},
  ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height});}},
  NativeSolarMaskPublication:Publication,nativeMoonPublicationCurrent:publicationCurrent,renderNativeBackgroundPreview:actualRender,
  NativeForegroundCapture:class{bottom(){return 0;}capture(rows){return {cloudRGBA:new Uint8ClampedArray(325*rows*4),moonRGBA:new Uint8ClampedArray(325*rows*4),native:{}};}prepareSolarMask(){return `url("data:image/png;base64,preview-epoch-${maskRevision}")`;}}
 };
 card.prepend??=()=>{};
 vm.createContext(s);vm.runInContext(source.replace(/^import .*;\r?\n/gm,'').replace('export function startNativeSkyPreview','function startNativeSkyPreview')+'\nstartNativeSkyPreview();',s);
 const owner=window.SalahSkyPreview;assert(owner,'actual preview owner registered');h.ctx.SalahSkyPreview=owner;
 let lastDraws=0;
 const record=()=>{const d=owner.state.draws;if(d>lastDraws){w.commits.push({owner:'preview',displayed:owner.displayed,job:owner.frame?.job??null,current:h.capture(),draws:d-lastDraws});lastDraws=d;}};
 const finishMask=async()=>{const image=solarPublication.pending?.image;if(!image)return false;image.resolve();await turns();record();return true;};
 const rejectMask=async()=>{const image=solarPublication.pending?.image;if(!image)return false;image.reject(Error('controlled preview mask failure'));await turns();record();return true;};
 const present=t=>{now=t;owner.present(t);record();};
 record();
 return {s,owner,images,writes,pixels,finishMask,rejectMask,present,record,
  get solarPublication(){return solarPublication;},get pending(){return !!solarPublication.pending;},get state(){return owner.state;},get now(){return now;},
  changeMask(){maskRevision++;},tick(t){now=t;raf?.(t);record();},
  dispose(){owner.dispose();if(h.ctx.SalahSkyPreview===owner)delete h.ctx.SalahSkyPreview;}
 };
}

export function byteDelta(a,b){
 assert.equal(a.length,b.length);let changed=0,max=0;
 for(let i=0;i<a.length;i+=4){const delta=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(delta)changed++;max=Math.max(max,delta);}
 return {changed,max};
}

export function lawAt(snapshot){
 const job=contract.nativeJob(snapshot,true);return preview.nativeMoonAureole(job.moonSlot,physical.physicalSkyState(job.observer),job.options.view);
}

export function random(seed){let x=seed>>>0;return ()=>{x^=x<<13;x^=x>>>17;x^=x<<5;return (x>>>0)/0x100000000;};}

const dataURL=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
function importsAtRoot(source,replacements={}){return source.replace(/from '(\.\/[^']+)'/g,(_,relative)=>`from '${replacements[relative]??pathToFileURL(path.join(root,'real-sky',relative)).href}'`);}
export async function admissionMutant(){
 // The exact former non-null-slot acceptance rule, not a simulated scheduler.
 const contractURL=dataURL(`export * from '${pathToFileURL(path.join(root,'real-sky/native-contract.mjs')).href}';\nexport function nativeMoonPublicationCurrent(job,current){return !!job.moonSlot||!current?.moonSlot;}`);
 const [mutatedContract,mutatedLifecycle]=await Promise.all([
  import(contractURL),import(dataURL(importsAtRoot(read('real-sky/native-lifecycle.mjs'),{'./native-contract.mjs':contractURL})))
 ]);
 return {Lifecycle:mutatedLifecycle.NativeSkyLifecycle,publicationCurrent:mutatedContract.nativeMoonPublicationCurrent};
}
export async function schedulingMutant(){
 const source=read('real-sky/native-lifecycle.mjs'),pattern=/const changed=[^\n]+;/g;
 assert.equal([...source.matchAll(pattern)].length,1,'one actual scheduling decision');
 const changed=source.replace(pattern,'const changed=!this.latest||this.latest.native.lifecycleEpoch!==this.epoch;')
  .replace('&&nativeMoonPublicationCurrent(this.displayed,state)','');
 assert.notEqual(changed,source,'the current target epoch participates in reuse scheduling');
 const module=await import(dataURL(importsAtRoot(changed)));
 return {Lifecycle:module.NativeSkyLifecycle};
}

