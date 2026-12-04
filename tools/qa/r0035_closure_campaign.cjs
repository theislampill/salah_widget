'use strict';
// Offline qualification and serial Windows campaign for Refs #102. No browser dependency at import.
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const crypto = require('node:crypto');
const cp = require('node:child_process');
const {parseArgs} = require('node:util');
const assert = require('node:assert/strict');
const SCHEMA = 'r0035-native-campaign/v1';
const BASE = '7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3';
const engines = ['chromium','firefox','webkit'];
const rows = (...ids) => ids.map(n => 'ES35-i-'+String(n).padStart(2,'0'));
const tDay = '2026-11-13T17:00:00Z', tNight = '2026-11-14T03:00:00Z';
const phases = {'moon-crescent':0.08,'moon-half':0.50,'moon-gibbous':0.82,'moon-full':0.98,'new-moon':0.01};
const perfNames = ['clear-day','broken','overcast','clear-night','reduced-day'];
const core = ['night','motion','motion-full','broken-night','fajr','day','lifecycle','elapsed',...Object.keys(phases)];
const extra = ['sunrise','sunset','overcast','parhelia','halo','pillar','crepuscular','anticrepuscular','lunar-corona','lunar-halo','paraselene','rain','thunder'];
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
function digestFile(file) {
  const fd=fs.openSync(file,'r'), buf=Buffer.alloc(1024*1024), h=crypto.createHash('sha256');
  try { for(let n;(n=fs.readSync(fd,buf,0,buf.length,null));) h.update(buf.subarray(0,n)); }
  finally {fs.closeSync(fd);}
  return h.digest('hex');
}
function options(argv) {
  const spec={};
  for(const k of ['root','base','perf-base','out','playwright','engines','dpr','cell']) spec[k]={type:'string',multiple:['cell','engines','dpr'].includes(k)};
  for(const k of ['diagnose','resume','list','self-test']) spec[k]={type:'boolean'};
  const args=[];
  for(let i=0;i<argv.length;i++){
    const x=argv[i],multi=/^--(engines|dpr|cell)(?:=(.*))?$/.exec(x);
    if(!multi){args.push(x);continue;}
    const values=multi[2]===undefined?[]:[multi[2]];
    while(i+1<argv.length&&!argv[i+1].startsWith('--'))values.push(argv[++i]);
    assert(values.length,'missing '+multi[1]);args.push('--'+multi[1]+'='+values.join(','));
  }
  const {values:v}=parseArgs({args,options:spec});
  const list=(x,def)=>[...new Set((x||def).flatMap(s=>s.split(',')).map(s=>s.trim()))];
  v.engines=list(v.engines,engines);v.dpr=list(v.dpr,['1']).map(Number);
  assert(v.engines.every(e=>engines.includes(e)) && v.dpr.every(d=>Number.isFinite(d)&&d>=0.5&&d<=4),'invalid engine/DPR');
  v.engines=engines.filter(e=>v.engines.includes(e));v.dpr=[...new Set(v.dpr)].sort((a,b)=>a-b);v.cell=v.cell?list(v.cell,[]):null;
  return v;
}
function inventory(v) {
  const result=[];
  for(const engine of v.engines) for(const dpr of v.dpr) {
    const add=(name,kind,accepted)=>result.push({id:engine+'-d'+dpr+'-'+name,engine,dpr,name,kind,rows:accepted});
    add('diagnose','diagnose',['B06','ES35-ii-03']);
    for(const name of [...core,...extra,'baseline-night-reference']) {
      const accepted = rows(8,10,11,...(name.includes('moon-')?[4]:['night','baseline-night-reference'].includes(name)?[5]:name==='lifecycle'?[1,3]:name.startsWith('motion')?[6]:['broken-night','fajr','day'].includes(name)?[7]:[]));
      accepted.push('B06','ES35-ii-03');add(name,'visual',accepted);
      if(!name.startsWith('baseline')) add('baseline-'+name,'visual',accepted);
    }
    for(const name of perfNames) add('perf-'+name,'performance',rows(9));
  }
  return result;
}
function fixture(name) {
  name=name.replace(/^baseline-/,'').replace(/^perf-/,'').replace(/^night-reference$/,'night');
  const night=['night','clear-night','cloud-reference','broken-night','motion','motion-full','lifecycle','elapsed','lunar-corona','lunar-halo','paraselene'].includes(name)||name in phases;
  const instants={fajr:'2026-11-13T10:30:00Z',sunrise:'2026-11-13T11:45:00Z',sunset:'2026-11-13T22:30:00Z',pillar:'2026-11-13T22:30:00Z',crepuscular:'2026-11-13T22:30:00Z',anticrepuscular:'2026-11-13T22:30:00Z'};
  const lunar=['lunar-corona','lunar-halo','paraselene'].includes(name);
  const instant=Date.parse(instants[name] || (lunar?'2026-11-25T03:00:00Z':night?tNight:tDay));
  const wx=({broken:2,'broken-night':2,overcast:3,rain:63,thunder:95,crepuscular:2,'lunar-corona':2,'lunar-halo':2,paraselene:2})[name]||0;
  const cover=({broken:50,'broken-night':50,overcast:100,rain:90,thunder:100,crepuscular:50,'lunar-corona':30,'lunar-halo':30,paraselene:30})[name]||0;
  const q=new URLSearchParams({lat:'28.5383',lon:'-81.3792',label:'Central FL',method:'2',tz:'America/New_York',seed:'1',simWx:String(wx),simCloud:String(cover)});
  if(['broken-night','cloud-reference'].includes(name)){q.set('skyAz','52');q.set('skyAlt','5');}
  if(name in phases) for(const [key,val] of Object.entries({simMoon:phases[name],simWax:1,simMoonAlt:20,simMoonH:42})) q.set(key,String(val));
  const optic=({parhelia:'sundogs',halo:'halo',pillar:'pillar',anticrepuscular:'anticrep','lunar-halo':'lunarhalo',paraselene:'paraselene'})[name];
  if(optic) q.set('debugOptic',optic);
  if(wx>=60) q.set('simPrecip','5');
  if(name==='night') q.set('debugMotion','1');
  if(name==='motion-full') q.set('motion','full');
  return {name,instant,fragment:q.toString(),reduced:['reduced-day','motion-full'].includes(name),wx,cover};
}
function atomic(file,value) {
  const tmp=file+'.'+crypto.randomUUID()+'.tmp';
  const fd=fs.openSync(tmp,'wx');try{fs.writeFileSync(fd,JSON.stringify(value,null,2)+'\n');fs.fsyncSync(fd);}finally{fs.closeSync(fd);}
  fs.renameSync(tmp,file);
}
function subject(root) {
  const git=(...args)=>cp.execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
  const files=['offline.html','index.html','GENERATED.json','moon/BUILD.json','real-sky/native-sky.js','tests/r0002-ordinary.json'];
  assert.equal(git('status','--porcelain','--untracked-files=no'),'','use a clean tracked checkout');
  const hashes={};for(const f of files) {
    assert.equal(git('hash-object','--no-filters',f),git('rev-parse','HEAD:'+f),'checkout bytes differ from Git: '+f);
    hashes[f]=digestFile(path.join(root,f));
  }
  return {commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),hashes};
}
const CONTROL='bd2e59d14679c56f5c90bdb40d17eda6594ec5e5';
const CONTROL_TREE='ed997ce89520ed41a80fbaca274fa14c1b26bc70';
const CONTROL_FILE='docs/state-contracts/evidence/R0035/closure-offline/measurement-control.json';
const CONTROL_RECORD_REVISION='8bbed65a5886d086f03a6181207bb138a327b055';
const CONTROL_MANIFEST_SHA='7f7c63db92776bb13597bb907cd8fad0d49d045c96e465de4ff873b238f9d17f';
function controlRecordBytes(root) {
  // The public v1 driver keeps its original control even when the receiving tree records a v2 control.
  return cp.execFileSync('git',['-C',root,'show',CONTROL_RECORD_REVISION+':'+CONTROL_FILE]);
}
function controlRecord(bytes){
  assert.equal(hash(bytes),CONTROL_MANIFEST_SHA,'wrong measurement-control manifest digest');
  const r=JSON.parse(bytes);
  assert(r.schema==='r0035-measurement-control/1'&&r.commit===CONTROL&&r.tree===CONTROL_TREE&&r.parent===BASE&&r.instrumentationEnabledByDefault===false,'invalid measurement-control identity');
  return r;
}
async function gitBlobDigest(repo,commit,name){
  const child=cp.spawn('git',['-C',repo,'cat-file','blob',commit+':'+name],{windowsHide:true,stdio:['ignore','pipe','inherit']});
  const finished=new Promise((resolve,reject)=>{child.once('error',reject);child.once('close',code=>code===0?resolve():reject(Error('missing control blob '+name)));});
  const h=crypto.createHash('sha256');let bytes=0;
  const drain=(async()=>{for await(const block of child.stdout){bytes+=block.length;h.update(block);}})();
  await Promise.all([finished,drain]);return {sha256:h.digest('hex'),bytes};
}
function matchControlFiles(record,actual){
  assert.deepEqual(actual,record.files,'incomplete or mismatched measurement-control file inventory');
}
async function measurementControl(root,repo,provided){
  const git=(...args)=>cp.execFileSync('git',['-C',repo,...args],{encoding:'utf8'}).trim();
  const manifest=controlRecord(controlRecordBytes(root));
  if(provided)assert.equal(git('rev-parse','HEAD'),CONTROL,'wrong --perf-base checkout');
  assert.equal(git('rev-parse',CONTROL+'^{tree}'),manifest.tree,'wrong measurement-control tree');
  assert.equal(git('rev-parse',CONTROL+'^'),manifest.parent,'wrong measurement-control parent');
  assert.equal(git('rev-parse',BASE+'^{tree}'),manifest.parentTree,'wrong original baseline tree');
  const changed=git('diff','--name-only',BASE,CONTROL).split(/\r?\n/).sort();
  assert.deepEqual(changed,Object.keys(manifest.files).sort(),'unexpected measurement-control change set');
  const actual={};for(const file of changed)actual[file]=await gitBlobDigest(repo,CONTROL,file);
  matchControlFiles(manifest,actual);
  assert.equal(digestFile(path.join(root,'real-sky/native-measurement.mjs')),actual['real-sky/native-measurement.mjs'].sha256,'asymmetric timing tap');
  const fixture='tests/r0002-ordinary.json';
  return {commit:CONTROL,tree:CONTROL_TREE,parent:BASE,manifestSha256:CONTROL_MANIFEST_SHA,files:actual,fixture:await gitBlobDigest(repo,CONTROL,fixture),
    qualification:manifest.localQualification};
}
function prayer(u,ordinary) {
  if(u.origin!=='https://api.aladhan.com')return null;
  const m=/^\/v1\/timings\/(\d\d)-(\d\d)-(\d{4})$/.exec(u.pathname);
  if(!m)return null;
  const [day,month,year]=m.slice(1),r=structuredClone(ordinary);
  r.meta.timezone='America/New_York';r.timings.Fajr='05:30';r.timings.Sunrise='06:47';
  r.date.gregorian={...r.date.gregorian,date:[day,month,year].join('-'),day,month:{number:+month,en:new Intl.DateTimeFormat('en',{month:'long',timeZone:'UTC'}).format(new Date(Date.UTC(+year,+month-1,+day)))},year};
  return {code:200,status:'OK',data:r};
}
function exactRoute(raw,policy,classify){
  const decision=classify(raw,policy);
  if(decision.why==='fixture-origin'){
    const u=new URL(raw);
    if(u.search||!['/offline.html','/control','/readback'].includes(u.pathname))return {action:'abort',why:'outside-local-route',host:u.hostname};
  }
  return decision;
}
async function serve(root,commit) {
  const srv=http.createServer((req,res)=>{
    if(req.method!=='GET'||!['/offline.html','/control','/readback'].includes(req.url)){res.writeHead(404);return res.end();}
    if(req.url==='/offline.html'){
      const file=cp.spawn('git',['-C',root,'cat-file','blob',commit+':offline.html'],{stdio:['ignore','pipe','ignore'],windowsHide:true});
      res.writeHead(200,{'content-type':'text/html','cache-control':'no-store'});
      file.on('error',()=>res.destroy());file.stdout.on('error',()=>res.destroy());
      file.stdout.pipe(res,{end:false});file.on('close',code=>{if(code===0)res.end();else res.destroy();});
      res.on('close',()=>{if(file.exitCode===null)file.kill();});return;
    }
    res.writeHead(200,{'content-type':req.url==='/control'?'text/html':'text/plain'});
    res.end(req.url==='/control'?'<!doctype html><canvas width="8" height="8"></canvas>':'r0035-local');
  });
  await new Promise((r,j)=>srv.once('error',j).listen(0,'127.0.0.1',r));
  return {origin:'http://127.0.0.1:'+srv.address().port,close:()=>srv.close()};
}
let failureFile=null; // Set only in the isolated native worker. Keep observed failures through teardown/timeouts.
function preserveFailure(reason){if(failureFile&&!fs.existsSync(failureFile))atomic(failureFile,{reason});}
function checked(ok,why){if(!ok){preserveFailure(why);throw Object.assign(Error(why),{verdict:'FAIL'});}}
function requireData(ok,why){if(!ok)throw Object.assign(Error(why),{verdict:'INCOMPLETE'});}
function pct(xs,p) {if(!xs.length)return null;const sorted=[...xs].sort((a,b)=>a-b);return sorted[Math.floor((sorted.length-1)*p)];}
function perfProbe() {
  window.__salahNativeMeasurementEnabled=true;
  const data=window.__perf={put:[],url:[],long:[],late:[],supported:globalThis.PerformanceObserver?.supportedEntryTypes?.includes('longtask')===true};
  for(const [obj,key,out] of [[CanvasRenderingContext2D.prototype,'putImageData','put'],[HTMLCanvasElement.prototype,'toDataURL','url']]){
    const original=obj[key];obj[key]=function(...args){const start=performance.now();try{return original.apply(this,args);}finally{data[out].push(performance.now()-start);}};
  }
  if(data.supported)new PerformanceObserver(l=>{for(const e of l.getEntries())data.long.push({start:e.startTime,duration:e.duration,attribution:(e.attribution||[]).map(a=>({name:a.name,containerType:a.containerType}))});}).observe({type:'longtask'});
  let previous=performance.now();setInterval(()=>{const now=performance.now();data.late.push(now-previous-20);previous=now;},20);
}
async function perfCapture(page) {
  await page.waitForTimeout(5000);
  return page.evaluate(async()=>{
    const m=window.__perf,start=performance.now(),timeOriginMs=performance.timeOrigin,wallStartUtcMs=Date.now();for(const k of ['put','url','long','late'])m[k].length=0;
    const samples=[],tap=window.SalahNativeMeasurement,windowId=tap.start();
    while(performance.now()-start<60000){const c=document.querySelector('.c'),s=window.SalahRealSky?.state;
      samples.push({t:performance.now()-start,composed:c.classList.contains('real-sky-composed'),producerActive:s?.scintillation?.active===true,producerApplications:s?.scintillation?.applications??null,producerDelta:s?.scintillation?.brightest?.pixelDelta??null,ms:s?.last?.composition?.lastComposeMs??null,draws:s?.presentationDraws??null,skips:s?.presentationSkips??null});
      await new Promise(r=>setTimeout(r,250));}
    const raw=tap.finish(),elapsed=performance.now()-start,wallEndUtcMs=Date.now();
    await new Promise(r=>setTimeout(r,0)); // deliver queued observation entries for the final measured task
    return {start,elapsed,timeOriginMs,wallStartUtcMs,wallEndUtcMs,windowId,raw,samples,...m,long:m.long.filter(e=>e.start+e.duration>raw.startMs&&e.start<raw.endMs)};
  });
}
// The validated census owns the phase inventory. Every synchronous phase participates,
// including preview, producer and encoding spans; nested time is charged only once.
function timingArm(d,scene) {
  const failures=[],reviews=[],missing=[];
  const phases=d.census?.phases||{};
  const observedTasks=Array.isArray(d.long)?d.long:[],rawSpans=d.raw?.events;
  if(typeof d.supported!=='boolean'||!Array.isArray(d.long)||!Array.isArray(rawSpans))missing.push('incomplete native task/census records');
  if(observedTasks.some(t=>!Number.isFinite(t.start)||!Number.isFinite(t.duration)||t.duration<0))missing.push('invalid whole-task timing');
  for(const [phase,p] of Object.entries(phases)){
    if(p.maxMs>=50)failures.push({phase,duration:p.maxMs,reason:'blocking synchronous phase'});
  }
  const tasks=observedTasks.filter(t=>t.duration>=50).map(t=>attributeTask(t,rawSpans||[]));
  for(const t of tasks){
    if(t.measuredMs>=50){t.disposition='ATTRIBUTED';failures.push({start:t.start,duration:t.duration,reason:'blocking phase union'});}
    else {t.disposition='UNRESOLVED';reviews.push({start:t.start,duration:t.duration,reason:'whole-task cause unresolved'});}
  }
  if(!d.supported)reviews.push({reason:'whole-task observer unsupported'});
  const active=(d.samples||[]).some(s=>s.composed&&s.producerActive&&s.producerDelta>0);
  const callsAdvanced=(d.samples||[]).some((s,i,a)=>i>0&&s.composed&&Number.isFinite(a[i-1].producerApplications)&&s.producerApplications>a[i-1].producerApplications);
  if(scene==='clear-night'&&(!active||!callsAdvanced))missing.push('no observed advancing active clear-night star producer');
  if(active&&!(phases.scintillation?.count>0))missing.push('active producer without recorded scintillation spans');
  return {arm:d.arm,status:failures.length?'FAIL':reviews.length||missing.length?'INCOMPLETE':'PASS',active,tasks,failures,reviews,missing};
}
function perfJudge(data,scene) {
  const observations=data.map(d=>timingArm(d,scene));
  const blockers=observations.filter(a=>a.arm==='candidate').flatMap(a=>a.failures);
  checked(!blockers.length,'attributable blocking phase or phase union: '+JSON.stringify(blockers));
  requireData(data.length===4,'four serial measurements required');
  const arms=['base','candidate','candidate','base'];
  const sampledP95=[];
  const p95=data.map((d,i)=>{
    requireData(d.arm===arms[i]&&d.elapsed>=60000&&d.samples.length>=2&&d.samples.at(-1).t>=59000,'incomplete 60s matched arm');
    const values=[...new Set(d.samples.filter(s=>s.composed&&Number.isFinite(s.ms)&&s.ms>=0).map(s=>s.ms))];
    requireData(values.length>0,'no actual lastComposeMs observations');sampledP95.push(pct(values,.95));
    const phase=d.census?.phases?.compose;
    requireData(d.census?.durationMs>=59990&&phase?.count>0&&Number.isFinite(phase.p95Ms),'missing complete compose census');
    return phase.p95Ms;
  });
  const pairs=[p95[1]-p95[0],p95[2]-p95[3]],median=(pairs[0]+pairs[1])/2;
  checked(median<=2,'PROPOSED +2 ms threshold exceeded: '+median);
  const reviews=observations.flatMap((a,i)=>a.reviews.map(r=>({...r,arm:a.arm,repeatIndex:i})));
  const missing=observations.flatMap(a=>a.missing);
  return {status:reviews.length||missing.length?'INCOMPLETE':'PASS',observations,reviews,missing,p95,sampledP95,pairs,median,longTaskReview:'PENDING owner budget and reviewer attribution; unsupported engines require a profile or owner disposition'};
}
// Capture-only: read the product's filtered/masked cloud canvas and stellar patch alpha.
function pixelProbe(withCloud) {
  const p=CanvasRenderingContext2D.prototype,draw=p.drawImage,read=p.getImageData,cloud=new WeakSet();
  window.__pixels={patches:0,discHits:0,cloud:null,base:null};
  const put=p.putImageData;
  p.putImageData=function(im,...args){
    const result=put.call(this,im,...args);
    if(this.canvas.classList.contains('real-sky-canvas')&&args.length===2&&args[0]===0&&args[1]===0&&im.width===this.canvas.width){
      const q=window.__pixels;
      if(im.height===this.canvas.height)q.base=new Uint8ClampedArray(im.data);
      else if(q.base&&im.data.length<=q.base.length)q.base.set(im.data);
    }
    return result;
  };
  if(withCloud){
    const images=new WeakMap(),put=p.putImageData,Original=window.ImageData;
    window.ImageData=new Proxy(Original,{construct(target,args){const im=Reflect.construct(target,args);if(im.width===325&&window.__pixels.cloud)images.set(im,window.__pixels.cloud);return im;}});
    p.putImageData=function(im,...args){const result=put.call(this,im,...args);
      if(this.canvas.classList.contains('real-sky-canvas')&&args.length===2&&args[0]===0&&args[1]===0&&im.width===this.canvas.width)
        window.__pixels.shown=images.has(im)?{cloud:images.get(im),frame:window.__moonInput?.frame}:null;
      return result;};
  }
  p.getImageData=function(...args){const result=read.apply(this,args);if(cloud.has(this)&&args[0]===0&&args[1]===0&&args[2]===325)window.__pixels.cloud=result;return result;};
  p.drawImage=function(src,...a){
    if(src?.classList?.contains('cloudcanvas'))cloud.add(this);
    if(a.length===8 && this.canvas.matches('.real-sky-preview,.real-sky-canvas') && src instanceof HTMLCanvasElement){
      const el=document.querySelector('.moon-mask-disc.mask-on'),m=el?.getScreenCTM();
      window.__pixels.patches++;
      if(m&&Number(getComputedStyle(el).opacity)>0){
        const rect=this.canvas.getBoundingClientRect(),scale=this.canvas.width/rect.width;
        const cx=(m.e-rect.left)*scale,cy=(m.f-rect.top)*scale,r=Number(el.getAttribute('r'))*Math.hypot(m.a,m.b)*scale;
        const [sx,sy,sw,sh,x,y,w,h]=a;
        if(Math.hypot(Math.max(x-cx,0,cx-x-w),Math.max(y-cy,0,cy-y-h))<r){
          const bytes=read.call(src.getContext('2d'),sx,sy,sw,sh).data;
          for(let j=0;j<sh;j++)for(let i=0;i<sw;i++)if(bytes[(j*sw+i)*4+3]&&Math.hypot(x+(i+.5)*w/sw-cx,y+(j+.5)*h/sh-cy)<r)window.__pixels.discHits++;
        }
      }
    }
    return draw.call(this,src,...a);
  };
}
function installMoonControl() {
  const detail=window.SalahMoonDetail,compose=detail.compose.bind(detail);
  detail.compose=function(frame,encode){const result=compose(frame,encode);if(!frame?.preview&&frame?.raster)window.__moonInput={frame,encode,detail,compose};return result;};
}
// Read the normal publication, exercise the actual same-frame lunar join twice and restore it in one JS turn.
// Bright catalogue flood and foreground-gas positive control are synthetic, separate from the ordinary PNG.
function compareMoonPixels() {
  const input=window.__moonInput,cv=document.querySelector('.moon-detail-canvas'),el=document.querySelector('.moon-mask-disc.mask-on');
  if(!input||!cv||!el||getComputedStyle(cv).visibility!=='visible')return null;
  const {frame,encode,compose}=input,r=frame.raster,rect=cv.getBoundingClientRect(),m=el.getScreenCTM();
  const radius=Number(el.getAttribute('r'))*Math.hypot(m.a,m.b),sx=rect.width/cv.width,sy=rect.height/cv.height;
  const ctx=cv.getContext('2d'),read=()=>ctx.getImageData(0,0,cv.width,cv.height).data;
  const normal=read(),bright=new Float64Array(r.stellarLinear.length).fill(1);
  const paint=fields=>{compose({...frame,raster:{...r,...fields}},encode);return read();};
  let stars,gas;
  try{stars=paint({stellarLinear:bright});gas=paint({skyBackgroundLinear:bright});}
  finally{compose(frame,encode);}
  const restored=read();let interior=0,leaks=0,residual=0,positive=0,transparent=0;
  for(let y=0;y<cv.height;y++)for(let x=0;x<cv.width;x++){
    // Exclude only pixels with any support outside the geometric disc. Limb crops retain all pixels.
    const dx=Math.abs(rect.x+(x+.5)*sx-m.e)+sx/2,dy=Math.abs(rect.y+(y+.5)*sy-m.f)+sy/2;
    if(Math.hypot(dx,dy)>=radius)continue;
    const k=4*(y*cv.width+x);interior++;if(normal[k+3]!==255)transparent++;
    if([0,1,2].some(c=>normal[k+c]!==stars[k+c]))leaks++;
    if([0,1,2].some(c=>normal[k+c]!==gas[k+c]))positive++;
    if([0,1,2,3].some(c=>normal[k+c]!==restored[k+c]))residual++;
  }
  return {interior,leaks,residual,positive,transparent,utcMs:frame.utcMs};
}

// Counterfactual uses this publication's own accepted raster and captured cloud at the observed
// admitted star. Run outside the product operator. Compare the predicted byte against the visible canvas.
function cloudEvidence() {
  const q=window.__pixels,p=window.SalahRealSky?.scintillation,star=p?.brightest;
  const s=p?.eligibleStars?.find(x=>x.id===star?.id),cv=document.querySelector('.real-sky-canvas');
  if(!s||!p.active||!q.shown?.frame||!q.shown.cloud||!document.querySelector('.c.real-sky-composed'))return null;
  const r=q.shown.frame.raster,x=Math.floor(s.x),y=Math.floor(s.y),i=r.width*y+x,c=q.shown.cloud;
  if(y>=c.height||c.data[4*i+3]<1||c.data[4*i+3]>=255)return null;
  const channels=[0,1,2].map(k=>({gas:(r.skyBackgroundLinear??r.backgroundLinear)[3*i+k],
    diffuse:r.diffusePhysicalLinear?.[3*i+k]??0,stellar:r.stellarLinear[3*i+k],cloud:c.data[4*i+k]}));
  return {id:s.id,x,y,observedMs:performance.now(),frameUtc:q.shown.frame.utcMs,alpha:c.data[i*4+3],channels,exposure:r.effectiveExposure,
    baseActual:q.base?Array.from(q.base.subarray(4*i,4*i+3)):null,factor:star.factor,contrast:s.contrast,patch:(()=>{const t=document.createElement('canvas');t.width=t.height=11;t.getContext('2d').drawImage(cv,x-5,y-5,11,11,0,0,11,11);return t.toDataURL('image/png').split(',')[1];})(),actual:Array.from(cv.getContext('2d').getImageData(x,y,1,1).data).slice(0,3)};
}
function cloudWitness(clear,samples) {
  const key=t=>JSON.stringify([t.id,t.x,t.y]);
  const seen=new Set(clear.filter(s=>s.refined&&s.active&&s.star?.alpha===0).map(s=>key(s.star)));
  const decode=code=>{const x=code/255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4;};
  const encode=l=>Math.round(255*(l<=.0031308?12.92*l:1.055*l**(1/2.4)-.055));
  const prior=new Map();
  for(const s of samples){
    const b=s.cloudEvidence;if(!b||!Number.isFinite(b.observedMs)||!Number.isInteger(b.x)||!Number.isInteger(b.y)||!seen.has(key(b))||b.contrast<2||!(b.alpha>0&&b.alpha<255))continue;
    const T=1-b.alpha/255;
    for(const [k,c] of b.channels.entries()){
      const dry=g=>-Math.expm1(-b.exposure*(c.gas+c.diffuse+c.stellar*g)),wet=g=>dry(g)*T+decode(c.cloud)*(1-T);
      const actual=b.actual[k],normal=encode(wet(1)),dryStep=Math.abs(dry(b.factor)-dry(1));
      if(b.baseActual?.[k]!==normal||actual!==encode(wet(b.factor))||!dryStep||actual===normal)continue;
      const low=Math.max(0,Math.abs(decode(actual)-decode(normal))-
        Math.max(decode(actual+.5)-decode(actual),decode(actual)-decode(actual-.5))-
        Math.max(decode(normal+.5)-decode(normal),decode(normal)-decode(normal-.5)));
      const high=2*Math.abs(decode(actual)-decode(normal))-low;
      const expected=T*dryStep;
      if(low>0&&high<dryStep&&expected>=low&&expected<=high && encode(wet(1))-encode(wet(0)) < encode(dry(1))-encode(dry(0))){
        const w={id:b.id,k,x:b.x,y:b.y,normal,actual,observedMs:b.observedMs,frameUtc:b.frameUtc,clearContrast:encode(dry(1))-encode(dry(0)),brokenContrast:encode(wet(1))-encode(wet(0)),T,expected,observedBounds:[low,high],clearStep:dryStep};
        const group=JSON.stringify([b.id,b.x,b.y,k,b.frameUtc]),earlier=prior.get(group)||[];
        const first=earlier.find(p=>p.observedMs<w.observedMs&&p.actual!==actual&&p.actual-p.normal!==actual-normal);
        if(first)return {...w,first};
        earlier.push(w);prior.set(group,earlier);
      }
    }
  }
  checked(false,'no matched admitted star with measured attenuation and proportional response');
}

function installSyntheticCounter(){
  window.__r35CountSynthetic=()=>['.stars *','.milkyway *','.starglints *'].map(selector=>document.querySelectorAll(selector).length);
}
function syntheticControl(){
  const before=window.__r35CountSynthetic(),inserted=[];
  let challenged;
  try{
    for(const selector of ['.stars','.milkyway','.starglints']){
      const group=document.querySelector(selector);
      if(!group)throw Error('missing synthetic group '+selector);
      const node=document.createElementNS('http://www.w3.org/2000/svg','path');
      group.appendChild(node);inserted.push(node);
    }
    challenged=window.__r35CountSynthetic();
  }finally{for(const node of inserted)node.remove();}
  return {before,challenged,restored:window.__r35CountSynthetic()};
}
function syntheticJudge({before,challenged,restored}){
  for(const counts of [before,restored])checked(counts?.length===3&&counts.every(n=>n===0),'non-empty synthetic groups');
  checked(challenged?.length===3&&challenged.every(n=>n===1),'non-circle synthetic challenge missed');
}
// Reconstruct clear-star response from the *published* raster, before looking at the
// modulated canvas. Source positions are independently joined by catalogue ID.
function stellarCalibration(frame,cloud,s,width,height){
  const r=frame?.raster,source=frame?.sources?.find(a=>a.id===s.id);
  if(!source||source.x!==s.x||source.y!==s.y||r?.width!==width||r?.height!==height||
     cloud?.width!==width||!Number.isInteger(cloud.height)||cloud.height<0||cloud.height>height||
     cloud.data?.length!==width*cloud.height*4)return null;
  const E=r.effectiveExposure,sky=r.skyBackgroundLinear??r.backgroundLinear,star=r.stellarLinear;
  if(!(E>0)||!Number.isFinite(E)||!Number.isFinite(frame.utcMs)||!sky||!star||!r.linear)return null;
  const x=Math.floor(source.x),y=Math.floor(source.y);
  if(x<5||y<5||x+5>=width||y+5>=height)return null;
  // A brighter but ineligible source can already own part of a square. Its
  // unchanged pixels cannot constrain the admitted star's gain. Admission owns the centre.
  const neighbours=frame.sources.filter(a=>a!==source&&
    (a.vmag<source.vmag||a.vmag===source.vmag&&String(a.id)<String(source.id))&&
    Math.abs(Math.floor(a.x)-x)<=10&&Math.abs(Math.floor(a.y)-y)<=10);
  const dark=[],signal=[],ambiguous=[];
  for(let row=y-5;row<=y+5;row++)for(let col=x-5;col<=x+5;col++){
    const i=row*width+col,head=row<cloud.height;
    if(head&&cloud.data[i*4+3]!==0)return null; // this assay is for the clear fixture
    ambiguous.push((row!==y||col!==x)&&neighbours.some(a=>Math.abs(Math.floor(a.x)-col)<=5&&Math.abs(Math.floor(a.y)-row)<=5));
    for(let k=3*i;k<3*i+3;k++){
      // Foreground-free head and raw tail follow the two native publication paths.
      dark.push(E*(head?sky[k]+(r.diffusePhysicalLinear?.[k]??0):r.linear[k]-star[k]));
      signal.push(E*star[k]);
    }
  }
  return {id:source.id,projectedX:source.x,projectedY:source.y,frameUtc:frame.utcMs,exposure:E,dark,signal,ambiguous};
}
function observe() {
  const card=document.querySelector('.c'),refined=card.classList.contains('real-sky-composed');
  const p=(refined?window.SalahRealSky:window.SalahSkyPreview)?.scintillation;
  const star=p?.brightest,s=p?.eligibleStars?.find(s=>s.id===star?.id),canvas=card.querySelector(refined?'.real-sky-canvas':'.real-sky-preview');
  const x=Math.floor(s?.x),y=Math.floor(s?.y),cloud=window.__pixels?.cloud;
  const rgb=s?Array.from(canvas.getContext('2d').getImageData(x,y,1,1).data).slice(0,3):null;
  let patch=null,readback=null;if(s&&x>=5&&y>=5&&x+5<canvas.width&&y+5<canvas.height){
    const pixels=canvas.getContext('2d').getImageData(x-5,y-5,11,11);
    const thumb=document.createElement('canvas');thumb.width=thumb.height=11;thumb.getContext('2d').putImageData(pixels,0,0);patch=thumb.toDataURL('image/png').split(',')[1];
    if(refined&&window.__pixels?.base){
      const base=new Uint8Array(11*11*4);for(let row=0;row<11;row++){
        const i=4*((y-5+row)*canvas.width+x-5);base.set(window.__pixels.base.subarray(i,i+44),44*row);
      }
      const shown=window.__pixels.shown;
      const calibration=window.__r35Calibrate?.(shown?.frame,shown?.cloud,s,canvas.width,canvas.height)??null;
      readback={width:canvas.width,height:canvas.height,dpr:devicePixelRatio,calibration,rgba:btoa(String.fromCharCode(...pixels.data)),base:btoa(String.fromCharCode(...base))};
    }
  }
  const crop=el=>{if(!el)return null;const {x,y,width,height}=el.getBoundingClientRect();return {x,y,width,height};};
  const el=document.querySelector('.moon-mask-disc.mask-on'),m=el?.getScreenCTM();
  const rad=m?Number(el.getAttribute('r'))*Math.hypot(m.a,m.b):0;
  const moon=rad>0?{x:m.e-rad,y:m.f-rad,width:2*rad,height:2*rad}:null;
  return {t:performance.now(),utc:window.SalahMoonHost.capture().utcMs,refined,active:p?.active??null,reason:p?.reason??null,
    star:star?{...star,x,y,rgb,alpha:cloud&&s?(y<cloud.height?cloud.data[(y*cloud.width+x)*4+3]:0):null}:null,
    patch,readback,sample:p?.sample,applications:p?.applications??null,republished:p?.republished??0,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
    paused:card.classList.contains('paused'),hidden:document.hidden,overlay:document.querySelector('.dbgmotion')?.textContent,
    synthetic:window.__r35CountSynthetic(),
    rect:crop(card),moon,moonReady:card.classList.contains('moon-ready'),discHits:window.__pixels?.discHits??0,patches:window.__pixels?.patches??0};
}
function commonJudge(samples) {
  requireData(samples.length>0,'no native samples');
  for(const s of samples){checked(s.synthetic?.length===3&&s.synthetic.every(n=>n===0),'synthetic star nodes');checked(s.rect?.width===325&&s.rect?.height===530,'card geometry');checked(s.discHits===0,'stellar patch touched opaque disc');}
}
// Every byte denotes a quantization bin. Invert display sRGB and the exposure
// tone curve at the half-code boundaries, keeping a saturated upper end open.
const opticalEdge=Array.from({length:257},(_,i)=>{
  if(i===0)return 0;
  if(i===256)return Infinity;
  const x=(i-.5)/255,linear=x<=.04045?x/12.92:((x+.055)/1.055)**2.4;
  return -Math.log1p(-linear);
});
function patchRecord(s){
  const r=s.readback,c=r?.calibration;
  if(!s.active||!s.refined||!s.star?.id||!c||c.id!==s.star.id||!Number.isFinite(c.frameUtc)||
     !(c.exposure>0)||!Number.isFinite(c.exposure)||!Number.isFinite(c.projectedX)||!Number.isFinite(c.projectedY)||
     Math.floor(c.projectedX)!==s.star.x||Math.floor(c.projectedY)!==s.star.y)return null;
  if(!Number.isInteger(r.width)||!Number.isInteger(r.height)||!Number.isFinite(r.dpr)||r.dpr<=0||
     s.star.x<5||s.star.y<5||s.star.x+5>=r.width||s.star.y+5>=r.height||
     c.signal?.length!==363||c.dark?.length!==363||c.ambiguous?.length!==121)return null;
  const frames=[r.rgba,r.base].map(raw=>typeof raw==='string'?Buffer.from(raw,'base64'):Buffer.alloc(0));
  if(frames.some((b,i)=>b.length!==484||b.toString('base64')!==[r.rgba,r.base][i]))return null;
  const [rgba,base]=frames;
  if(![0,1,2].every(k=>s.star.rgb?.[k]===rgba[240+k]))return null;
  let lower=0,upper=Infinity,constraining=0;
  for(let p=0;p<121;p++){
    const j=p*4;
    if(rgba[j+3]!==255||base[j+3]!==255||typeof c.ambiguous[p]!=='boolean')return null;
    const altered=[0,1,2].some(k=>rgba[j+k]!==base[j+k]);
    for(let k=0;k<3;k++){
      const i=3*p+k,S=c.signal[i],D=c.dark[i],normal=base[j+k],shown=rgba[j+k];
      if(!Number.isFinite(S)||S<0||!Number.isFinite(D))return null;
      // Outward floating-point padding is in optical-energy units, not display
      // codes or a new visibility threshold. A common gain must remain feasible.
      const pad=64*Number.EPSILON*Math.max(1,Math.abs(D),S,opticalEdge[shown],opticalEdge[normal]);
      if(D< -pad||D+S<opticalEdge[normal]-pad||D+S>opticalEdge[normal+1]+pad)return null;
      if(!S){if(shown!==normal)return null;continue;}
      if(c.ambiguous[p]&&!altered)continue;
      lower=Math.max(lower,(opticalEdge[shown]-pad-D)/S);
      upper=Math.min(upper,(opticalEdge[shown+1]+pad-D)/S);
      constraining++;
    }
  }
  if(!constraining||!Number.isFinite(lower)||lower>upper)return null;
  return {rgba,id:c.id,frameUtc:c.frameUtc,x:c.projectedX,y:c.projectedY,width:r.width,height:r.height,dpr:r.dpr,lower,upper,constraining};
}
function patchDelta(a,b){
  if(!a||!b||a.id!==b.id||a.frameUtc>b.frameUtc||a.width!==b.width||a.height!==b.height||a.dpr!==b.dpr)return null;
  if(a.frameUtc===b.frameUtc&&(a.x!==b.x||a.y!==b.y))return null;
  // Intersecting intervals admit a constant gain across the two publications.
  // This stays true while a constant-gain PSF drifts through pixel boundaries.
  if(a.lower<=b.upper&&b.lower<=a.upper)return null;
  let actual=0;
  for(let i=0;i<a.rgba.length;i++)if(i%4!==3)actual+=Math.abs(a.rgba[i]-b.rgba[i]);
  const describe=r=>({frameUtc:r.frameUtc,projected:[r.x,r.y],gainLower:r.lower,gainUpper:Number.isFinite(r.upper)?r.upper:null,channels:r.constraining});
  return actual>0?{id:a.id,actualRgbL1:actual,start:describe(a),end:describe(b)}:null;
}
function nightJudge(samples) {
  const times=samples.map(s=>s.t).filter(Number.isFinite);
  const covered=times.length>1&&Math.max(...times)-Math.min(...times)>=60000;
  checked(covered,'incomplete 60s same-star observation window');
  const records=samples.map(s=>({s,raw:patchRecord(s)}));
  for(const {s,raw} of records){
    const overlay=/starΔ 10s (-?\d+)\s+60s (-?\d+)/.exec(s.overlay||'');
    if(!raw||s.star.pixelDelta<=0||!overlay||Number(overlay[1])===0||Number(overlay[2])===0)continue;
    const witnesses=[];
    for(const seconds of [10,60]){
      for(const prior of records){
        const elapsed=s.t-prior.s.t;
        if(!Number.isFinite(elapsed)||Math.abs(elapsed-seconds*1000)>500||!Number.isFinite(prior.s.sample)||!Number.isFinite(s.sample)||s.sample===prior.s.sample)continue;
        const delta=patchDelta(prior.raw,raw);if(delta){witnesses.push({seconds,startMs:prior.s.t,endMs:s.t,...delta});break;}
      }
    }
    if(witnesses.length===2)return {...s,witnesses};
  }
  checked(false,'no simultaneous 10s/60s same-star rendered patch, disjoint measured gain intervals and overlay deltas');
}
function phaseJudge(name,frames) {
  requireData(frames.length===60&&new Set(frames.map(f=>f.t)).size===60,'missing/duplicate Moon observation');
  commonJudge(frames);
  for(const f of frames)checked(f.moon?.width>0&&f.moon?.height>0&&f.moonReady&&Math.abs(f.fraction-phases[name])<.005,'wrong phase or missing Moon');
  for(const {control:c} of frames){requireData(c?.interior>0&&c.positive>0,'no illuminated Moon readback positive control');checked(c.leaks===0&&c.transparent===0&&c.residual===0,'star signal inside Moon, transparent disc or failed restoration');}
  checked(frames.at(-1).patches>frames[0].patches,'no stellar patch writes across sampled frames');
}
function motionJudge(segments,full) {
  requireData(segments.length===3,'missing motion segment');
  for(const [i,seg] of segments.entries()) {
    checked(seg.length>=2&&seg.every(s=>s.reduced===(full?i!==1:i===1)),'unobserved OS motion transition');
    if(full||i!==1){
      const records=seg.map(patchRecord);
      checked(seg.some(s=>s.active&&s.star?.pixelDelta>0)&&records.some((a,j)=>records.slice(j+1).some(b=>patchDelta(a,b))),'no measured modulated full-motion patch');
    }
    else checked(seg.every(s=>s.active===false&&s.reason==='reduced-motion')&&new Set(seg.map(s=>s.applications)).size===1&&seg.every(s=>Number.isFinite(s.patches)&&s.patches===seg[0].patches),'producer modulation under reduce');
  }
}
async function series(page,ms,step=220) {
  const start=Date.now(),out=[];do{out.push(await page.evaluate(observe));await page.waitForTimeout(step);}while(Date.now()-start<ms);return out;
}
function clipFromVideo(raw,dir,wanted) {
  const info=file=>JSON.parse(cp.execFileSync('ffprobe',['-v','error','-show_entries','format=duration:stream=width,height','-of','json',file],{encoding:'utf8'}));
  let duration=Number(info(raw).format.duration);
  if(!Number.isFinite(duration)){const packets=cp.execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','packet=pts_time,duration_time','-of','json',raw],{encoding:'utf8'});const last=JSON.parse(packets).packets.at(-1);duration=Number(last.pts_time)+Number(last.duration_time||0);}requireData(duration>=15,'video shorter than 15 seconds');
  const length=Math.min(60,duration,Math.max(15,wanted));
  cp.execFileSync('ffmpeg',['-nostdin','-v','error','-ss',String(duration-length),'-i',raw,'-t',String(length),'-an','-c:v','libvpx','-deadline','realtime','-y',path.join(dir,'clip.webm')]);
  const clip=info(path.join(dir,'clip.webm'));requireData(Number(clip.format.duration)>=14.95&&clip.streams[0]?.width>=325,'truncated video');fs.renameSync(raw,path.join(dir,'session.webm'));return {rawDuration:duration,clip,startPts:duration-length,source:'session.webm'};
}
async function diagnose(page,origin) {
  await page.goto(origin+'/control');
  const result=await page.evaluate(async()=>{
    const t=performance.now(),wt=Date.now();
    const blocked=await fetch('https://denied.invalid/r0035').then(()=>false,()=>true);
    const local=await(await fetch('/readback')).text();
    const fixture=await(await fetch('https://api.aladhan.com/v1/timings/13-11-2026')).json();
    const c=document.querySelector('canvas'),ctx=c.getContext('2d');ctx.fillStyle='#123456';ctx.fillRect(0,0,8,8);
    const rgb=Array.from(ctx.getImageData(3,3,1,1).data);
    const timer=await new Promise(r=>setTimeout(()=>requestAnimationFrame(r),120));
    return {blocked,local,date:fixture.data?.date?.gregorian?.date,rgb,raf:timer-t,wall:Date.now()-wt};
  });
  checked(result.blocked&&result.local==='r0035-local'&&result.date==='13-11-2026'&&String(result.rgb)==='18,52,86,255'&&result.raf>=90&&result.wall>=90,'diagnostic controls failed');
  return result;
}
async function openProduct(page,origin,f) {
  await page.goto(origin+'/offline.html#'+f.fragment,{waitUntil:'domcontentloaded',timeout:90000});
  await page.waitForFunction(()=>window.SalahClock && window.qaState && document.querySelector('.times .p'),null,{timeout:45000});
  await page.evaluate(utcMs=>window.SalahClock.set({utcMs,rate:1}),f.instant);
  await page.waitForFunction(()=>document.querySelector('.c.real-sky-composed')&&window.SalahRealSky?.state?.status==='ready',null,{timeout:60000});
}
async function crop(page,selector,dir,name) {
  const loc=page.locator(selector).first(),box=await loc.boundingBox();
  requireData(box&&box.width>0&&box.height>0,'missing crop '+name);
  await loc.screenshot({path:path.join(dir,name+'.png')});return box;
}
async function visual(page,ctx,srv,f,dir,e) {
  e.crops={};e.samples=[];
  if(f.name==='broken-night'){
    // Matched independent scenario acquired before the broken arm on this same page.
    await openProduct(page,srv.origin,fixture('cloud-reference'));e.clear=await series(page,20000,70);await page.screenshot({path:path.join(dir,'clear-card.png')});await page.goto(srv.origin+'/control');
  }
  await openProduct(page,srv.origin,f);
  e.before=await page.evaluate(()=>window.qaState());
  if(f.name==='broken-night'||f.name==='night'||f.name.startsWith('motion')){await page.evaluate(installMoonControl);await page.waitForFunction(()=>!!window.__pixels.shown?.frame);}
  
  if(f.name==='night')e.samples=await series(page,76000,350);
  else if(f.name.startsWith('motion')){
    e.segments=[];
    for(const reduced of [f.reduced,!f.reduced,f.reduced]){
      await page.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'});
      await page.waitForTimeout(1800);const s=await series(page,5000);e.segments.push(s);e.samples.push(...s);
    }
  } else if(f.name in phases && f.name!=='new-moon'){
    await page.waitForFunction(()=>document.querySelector('.c.moon-ready .moon-mask-disc.mask-on'));
    await page.evaluate(installMoonControl);
    await page.waitForFunction(()=>!!window.__moonInput);
    e.frames=[];
    for(let i=1;i<=60;i++){
      await page.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));
      const sample=await page.evaluate(observe);sample.fraction=await page.evaluate(()=>window.qaState().moonTruth.phaseFraction);
      const b=sample.moon;requireData(b&&b.width>0&&b.height>0,'absent Moon geometry');
      const x=Math.max(0,Math.floor(b.x-4)),y=Math.max(0,Math.floor(b.y-4));
      const clip={x,y,width:Math.min(325-x,Math.ceil(b.width+8)),height:Math.min(530-y,Math.ceil(b.height+8))};
      await page.screenshot({clip,path:path.join(dir,'moon-'+String(i).padStart(3,'0')+'.png')});
      sample.control=await page.evaluate(compareMoonPixels);e.frames.push({...sample,clip});await page.waitForTimeout(230);
    }e.samples=e.frames;
  } else if(f.name==='elapsed'){
    for(const [label,ms] of Object.entries({'0':0,'5m':3e5,'15m':9e5,'60m':36e5,day:864e5})){
      await page.evaluate(utcMs=>window.SalahClock.set({utcMs,rate:1}),f.instant+ms);
      await page.waitForTimeout(3200);const sample=await page.evaluate(observe);e.samples.push(sample);
      requireData(Math.abs(sample.utc-f.instant-ms)<30000,'wrong elapsed scene');
      await page.screenshot({path:path.join(dir,'elapsed-'+label+'.png')});
    }
  } else if(f.name==='lifecycle'){
    e.segments=[];
    const add=async()=>{const s=await series(page,3500,300);e.segments.push(s);e.samples.push(...s);};
    await add();await page.locator('.c').evaluate(el=>el.style.transform='translateY(200vh)');
    await page.waitForTimeout(1000);await add();
    await page.locator('.c').evaluate(el=>el.style.removeProperty('transform'));
    await page.waitForTimeout(1000);await add();
    const other=await ctx.newPage();await other.goto(srv.origin+'/control');await other.bringToFront();
    await page.waitForFunction(()=>document.hidden,null,{polling:200,timeout:10000});
    await add();await page.bringToFront();await other.close();await page.waitForFunction(()=>!document.hidden);await add();
  } else if(f.name==='broken-night'){
    const start=Date.now();while(Date.now()-start<30000){const s=await page.evaluate(observe);s.cloudEvidence=await page.evaluate(cloudEvidence);e.samples.push(s);await page.waitForTimeout(70);}
  }else e.samples=await series(page,16000,300);
  e.after=await page.evaluate(()=>window.qaState());
  for(const [name,selector] of Object.entries({card:'.c',header:'.h',footer:'.d',glass:'.times'}))e.crops[name]=await crop(page,selector,dir,name);
}
function assessVisual(baseline,judge){
  const latch=failureFile;
  if(baseline)failureFile=null; // a baseline product comparison is never a candidate verdict
  try{judge();return {status:'PASS'};}
  catch(error){if(error.verdict!=='FAIL')throw error;return {status:'FAIL',reason:error.message};}
  finally{failureFile=latch;}
}
function baselineCrops(f,e,dir) {
  if(!['night','broken-night'].includes(f.name))return;
  const current=e.samples.find(s=>s.patch&&s.star?.id&&(f.name==='night'||e.clear.some(c=>c.patch&&c.star?.id===s.star.id)));
  if(!current)return; // required media validation will withhold comparison release
  const write=(name,patch)=>fs.writeFileSync(path.join(dir,name),Buffer.from(patch,'base64'));
  write('star.png',current.patch);e.comparisonCrop={id:current.star.id,x:current.star.x,y:current.star.y,t:current.t};
  if(f.name==='broken-night'){
    const c=e.clear.find(s=>s.patch&&s.star?.id===current.star.id);
    write('clear-star.png',c.patch);e.comparisonCrop.clear={x:c.star.x,y:c.star.y,t:c.t};
  }
}
function judgeVisual(f,e,dir) {
  commonJudge(e.samples);
  requireData(e.samples.every(s=>s.active!==null),'producer unavailable');
  requireData(e.after?.wx?.code===f.wx,'weather fixture not observed');
  if(f.name==='night'){
    e.sameStar=nightJudge(e.samples);requireData(e.sameStar.patch,'missing night patch');
    fs.writeFileSync(path.join(dir,'star.png'),Buffer.from(e.sameStar.patch,'base64'));
  }
  if(f.name.startsWith('motion'))motionJudge(e.segments,f.reduced);
  if(f.name==='broken-night'){
    e.attenuation=cloudWitness(e.clear,e.samples);
    const b=e.samples.find(a=>a.cloudEvidence?.id===e.attenuation.id&&a.cloudEvidence.observedMs===e.attenuation.observedMs&&a.cloudEvidence.frameUtc===e.attenuation.frameUtc&&a.cloudEvidence.actual[e.attenuation.k]===e.attenuation.actual)?.cloudEvidence;
    const clear=e.clear.find(a=>a.star?.id===b?.id&&a.star.x===b.x&&a.star.y===b.y&&a.patch);
    requireData(clear&&b?.patch,'missing paired star crop');
    fs.writeFileSync(path.join(dir,'clear-star.png'),Buffer.from(clear.patch,'base64'));
    fs.writeFileSync(path.join(dir,'star.png'),Buffer.from(b.patch,'base64'));
  }
  if(f.name==='day')checked(e.after.sunEl>0&&e.samples.every(s=>s.active===false),'daylight modulation or wrong solar elevation');
  if(f.name==='fajr')checked(e.after.sunEl<0 && e.after.sunEl>=-24,'absent pre-sunrise twilight');
  if(f.name in phases && f.name!=='new-moon')phaseJudge(f.name,e.frames);
  if(f.name==='lifecycle'){
    for(const [i,s] of e.segments.entries()){
      if(i%2)checked(s.every(a=>a.paused&&(i!==3||a.hidden))&&new Set(s.map(a=>a.applications)).size===1,'modulation advancing while paused');
      else checked(s.some(a=>!a.paused&&!a.hidden&&a.active&&a.star?.pixelDelta>0)&&new Set(s.map(a=>a.applications)).size>1,'missing active return');
    }
    checked(e.samples.at(-1).republished>=2,'repeated publications unobserved');
  }
}
function attributeTask(task,events) {
  const regions=events.filter(s=>s.startMs<task.start+task.duration&&s.endMs>task.start)
    .map(s=>({id:s.id,start:Math.max(s.startMs,task.start),end:Math.min(s.endMs,task.start+task.duration)})).sort((a,b)=>a.start-b.start);
  let cursor=task.start,measuredMs=0;
  for(const r of regions){measuredMs+=Math.max(0,r.end-Math.max(cursor,r.start));cursor=Math.max(cursor,r.end);}
  return {start:task.start,duration:task.duration,spanIds:regions.map(s=>s.id),measuredMs};
}
function perfSummary(d) {
  const describe=a=>({count:a.length,p50:pct(a,.5),p95:pct(a,.95),max:pct(a,1)});
  const distinct=[...new Set(d.samples.filter(s=>s.composed&&Number.isFinite(s.ms)).map(s=>s.ms))];
  return {lastComposeMs:describe(distinct),composeCalls:'NOT OBSERVABLE from lastComposeMs',putImageData:describe(d.put),toDataURL:describe(d.url),
    encodesPerMinute:d.url.length*60000/d.elapsed,timerLatenessMs:describe(d.late),longTaskSupported:d.supported,
    longTasks:d.supported?describe(d.long.map(e=>e.duration)):null,busyFraction:d.supported?d.long.reduce((n,e)=>n+e.duration,0)/d.elapsed:null,
    attribution:'NOT OBSERVABLE from Long Tasks API or diagnostic scalar alone'};
}
async function nativeJob(job) {
  const {cell,dir}=job,f=fixture(cell.name);failureFile=path.join(dir,'required-failure.json');
  require(path.join(job.root,'tools/qa/v1_net_guard.cjs')).install();
  const iso=require(path.join(job.root,'tools/qa/r0033_isolation.cjs')),pw=require(job.module);
  const classify=iso.classify;iso.classify=(raw,policy)=>exactRoute(raw,policy,classify);
  const baselineVisual=cell.kind==='visual'&&cell.name.startsWith('baseline-'),subject=baselineVisual?'baseline':cell.kind==='performance'?'paired':'candidate';
  const e={schema:SCHEMA,cell,subject,fixture:f,headless:f.name!=='lifecycle',startedUtc:new Date().toISOString(),clock:'native SalahClock UTC seek, rate 1; platform Date/timers/performance/rAF untouched',arms:[],errors:[],reviews:cell.rows.map(row=>({row,status:'PENDING'}))};
  let status='PASS',reason=null,isolated;
  try{
    const type=pw[cell.engine],exactBinary={launch:opts=>type.launch({...opts,executablePath:type.executablePath()})};
    isolated=await iso.launch({[cell.engine]:exactBinary},cell.engine,{headless:f.name!=='lifecycle'});
    e.version=isolated.browser.version();
    const arms=cell.kind==='performance'?['base','candidate','candidate','base']:[cell.name.startsWith('baseline-')?'base':'candidate'];
    for(const arm of arms){
      const key=arm!=='base'?'candidate':cell.kind==='performance'?'performanceBaseline':'baseline';
      const root=key==='candidate'?job.root:key==='performanceBaseline'?job.perfBase:job.base,commit=job.subjects[key];
      const srv=await serve(root,commit);
      let ctx;
      try{
        const ordinary=JSON.parse(cp.execFileSync('git',['-C',root,'cat-file','blob',commit+':tests/r0002-ordinary.json'],{encoding:'utf8'}));
        const rec=cell.kind==='visual'?{recordVideo:{dir,size:{width:326,height:530}}}:{};
        ({context:ctx}=await isolated.context({viewport:{width:325,height:530},deviceScaleFactor:cell.dpr,timezoneId:'America/New_York',locale:'en-US',reducedMotion:f.reduced?'reduce':'no-preference',...rec},{origin:srv.origin,fixture:u=>prayer(u,ordinary)}));
        if(cell.kind!=='performance')await ctx.addInitScript(installSyntheticCounter);
        if(cell.kind==='visual'){
          const stellar=f.name==='night'||f.name.startsWith('motion');
          await ctx.addInitScript(pixelProbe,f.name==='broken-night'||stellar);
          if(stellar)await ctx.addInitScript({content:'window.__r35Calibrate = ('+stellarCalibration.toString()+');'});
        }
        if(cell.kind==='performance')await ctx.addInitScript(perfProbe);
        const page=await ctx.newPage();page.setDefaultTimeout(20000);page.on('pageerror',x=>{e.errors.push(x.message);if(!baselineVisual)preserveFailure('uncaught product error: '+x.message);});
        const dpr=await page.evaluate(()=>devicePixelRatio);checked(dpr===cell.dpr,'effective DPR differs');
        if(cell.kind==='diagnose'){
          e.control=await diagnose(page,srv.origin);await page.screenshot({path:path.join(dir,'control.png')});
          await openProduct(page,srv.origin,fixture('night'));e.synthetic=await page.evaluate(syntheticControl);syntheticJudge(e.synthetic);e.product=await page.evaluate(observe);
          commonJudge([e.product]);await page.screenshot({path:path.join(dir,'product.png')});
          for(const cmd of ['ffmpeg','ffprobe'])cp.execFileSync(cmd,['-version'],{stdio:'ignore'});
        }else if(cell.kind==='performance'){
          await openProduct(page,srv.origin,f);
          const d=await perfCapture(page);e.arms.push({...d,arm,summary:perfSummary(d)});
          const {summarizeNativeMeasurement}=await import(require('node:url').pathToFileURL(path.join(job.root,'real-sky/native-measurement.mjs')).href);
          e.arms.at(-1).census=summarizeNativeMeasurement(d.raw,{expectedWindowId:d.windowId});
          const observed=timingArm(e.arms.at(-1),f.name);e.arms.at(-1).adjudication=observed;
          if(arm==='candidate'&&observed.failures.length)preserveFailure(JSON.stringify(observed.failures));
          atomic(path.join(dir,'arm-'+e.arms.length+'.json'),e.arms.at(-1));
          const unresolved=e.arms.flatMap((a,i)=>a.adjudication.reviews.map(r=>({...r,arm:a.arm,repeatIndex:i})));
          if(unresolved.length)atomic(path.join(dir,'open-reviews.json'),unresolved);
          requireData(e.arms.at(-1).census.phases.capture.count>0,'foreground capture not observed');
        }else {
          const video=page.video();await visual(page,ctx,srv,f,dir,e);
          e.productObservation=assessVisual(baselineVisual,()=>judgeVisual(f,e,dir));
          if(baselineVisual&&e.productObservation.status==='FAIL')baselineCrops(f,e,dir);
          await ctx.close();ctx=null;e.video=clipFromVideo(await video.path(),dir,(e.samples.at(-1).t-e.samples[0].t)/1000+1);
        }
      } finally {try{if(ctx)await ctx.close();}finally{srv.close();}}
    }
    if(cell.kind==='performance'){
      e.performance=perfJudge(e.arms,f.name);status=e.performance.status;
      if(status!=='PASS')reason=JSON.stringify([...e.performance.reviews,...e.performance.missing]);
    }
    if(baselineVisual&&e.errors.length)e.productObservation={status:'FAIL',reason:e.errors.join(', '),prior:e.productObservation};
    else checked(!e.errors.length,'uncaught product error: '+e.errors.join(', '));
  }catch(err){status=err.verdict||(/timeout|timed out|crash|closed/i.test(err.message)?'NOT RUN':'INCOMPLETE');reason=err.message;}
  finally{
    if(isolated){try{await isolated.close();await isolated.settle();}catch(err){e.teardownError=err.message;if(status==='PASS'){status='INCOMPLETE';reason='teardown: '+err.message;}}
      e.isolation=isolated.verdict();e.requests=isolated.ledger.requests;
      if(!e.isolation.ok||e.isolation.allowedOffLoopback!==0){status='FAIL';reason='network isolation violation';preserveFailure(reason);}
      if(cell.kind==='diagnose'&&status==='PASS'&&!(e.requests.some(r=>r.host==='denied.invalid'&&r.action==='abort')&&e.requests.some(r=>r.host==='api.aladhan.com'&&r.action==='fulfill'))){status='FAIL';reason='missing routed negative or fixture control';}
    }
    if(fs.existsSync(failureFile)){status='FAIL';reason=read(failureFile).reason;}
    e.endedUtc=new Date().toISOString();atomic(path.join(dir,'evidence.json'),e);
  }
  return {status,reason,subject,productObservation:e.productObservation??null,measured:!!e.performance,acceptance:cell.kind==='performance'?'PENDING attribution review and owner budget decision':'PENDING visual/owner review'};
}
const read=file=>JSON.parse(fs.readFileSync(file,'utf8'));
function requiredAssets(c) {
  const a=['evidence.json'];
  if(c.kind==='diagnose')return [...a,'control.png','product.png'];
  if(c.kind==='performance')return a;
  a.push('card.png','header.png','footer.png','glass.png','clip.webm','session.webm');
  const f=fixture(c.name);
  if(f.name==='night')a.push('star.png');
  if(f.name==='broken-night')a.push('star.png','clear-star.png','clear-card.png');
  if(f.name in phases && f.name!=='new-moon')for(let i=1;i<=60;i++)a.push('moon-'+String(i).padStart(3,'0')+'.png');
  if(f.name==='elapsed')for(const t of ['0','5m','15m','60m','day'])a.push('elapsed-'+t+'.png');
  return a;
}
function validatePng(file){
  const b=fs.readFileSync(file);assert.equal(b.subarray(0,8).toString('hex'),'89504e470d0a1a0a','invalid PNG signature');
  let w=0,h=0,ended=false,i=8;const compressed=[];
  while(i+12<=b.length){const n=b.readUInt32BE(i),tag=b.toString('ascii',i+4,i+8),end=i+12+n;
    assert(end<=b.length,'truncated PNG chunk');
    if(tag==='IHDR'){assert(i===8&&n===13);w=b.readUInt32BE(i+8);h=b.readUInt32BE(i+12);}
    if(tag==='IDAT')compressed.push(b.subarray(i+8,i+8+n));
    if(tag==='IEND'){assert.equal(n,0);ended=true;i=end;break;}
    i=end;
  }
  assert(w>0&&h>0&&ended&&i===b.length&&compressed.length,'incomplete PNG');
  assert(require('node:zlib').inflateSync(Buffer.concat(compressed)).length>=h,'corrupt PNG scanlines');
}
function filesDigest(dir,c) {
  const evidence=read(path.join(dir,'evidence.json'));
  assert(evidence.schema===SCHEMA&&evidence.cell?.id===c.id&&evidence.version&&evidence.isolation?.ok===true&&evidence.isolation.allowedOffLoopback===0,'missing cell identity, engine version or isolation controls');
  if(c.kind==='diagnose'){
    assert(evidence.control?.blocked===true&&evidence.product?.refined===true,'missing diagnostic control');
    syntheticJudge(evidence.synthetic);
  }
  return Object.fromEntries(requiredAssets(c).map(name=>{
    const file=path.join(dir,name),st=fs.statSync(file);assert(st.isFile()&&st.size>0,'empty '+name);
    if(name.endsWith('.png'))validatePng(file);
    return [name,{bytes:st.size,sha256:digestFile(file)}];
  }));
}
const states=['PASS','FAIL','NOT RUN','INCOMPLETE'];
function attempts(out,c,identity) {
  const parent=path.join(out,'attempts',c.id),journal=path.join(out,'journal',c.id);
  for(const file of fs.existsSync(journal)?fs.readdirSync(journal).filter(n=>n.endsWith('.json')):[]){
    const local=path.join(parent,file.slice(0,-5),'finished.json');
    assert(fs.existsSync(local)&&digestFile(local)===read(path.join(journal,file)).sha256,'lost/corrupt committed attempt');
  }
  if(!fs.existsSync(parent))return [];
  return fs.readdirSync(parent).sort().map((n,i)=>{
    assert.equal(n,String(i+1).padStart(4,'0'),'missing/unexpected attempt');
    const dir=path.join(parent,n),start=read(path.join(dir,'started.json'));assert.equal(start.identity,identity,'stale attempt subject');assert.equal(start.cell,c.id);
    const reviewsFile=path.join(dir,'open-reviews.json'),openReviews=fs.existsSync(reviewsFile)?read(reviewsFile):[];
    const file=path.join(dir,'finished.json');if(!fs.existsSync(file)){
      const fail=path.join(dir,'required-failure.json');
      return fs.existsSync(fail)?{attempt:n,status:'FAIL',openReviews,reason:read(fail).reason,workerOutcome:'interrupted'}:{attempt:n,status:'NOT RUN',openReviews,reason:'interrupted before durable completion'};
    }
    const record=read(file),{seal,...body}=record;
    assert.equal(seal,hash(JSON.stringify(body)),'corrupt attempt receipt');assert.equal(body.identity,identity);assert.equal(body.cell,c.id);
    assert(states.includes(body.status),'unknown verdict');
    const failFile=path.join(dir,'required-failure.json'),latched=fs.existsSync(failFile)?read(failFile).reason:null;
    if(!fs.existsSync(path.join(journal,n+'.json'))){
      const failed=latched||body.status==='FAIL';
      return {attempt:n,...body,status:failed?'FAIL':'INCOMPLETE',reason:latched||body.reason||'attempt not durably indexed',
        priorVerdict:body.status,integrityStatus:'INCOMPLETE',captureStatus:'INCOMPLETE'};
    }
    if(body.assets||body.status==='PASS')assert.deepEqual(body.assets,filesDigest(dir,c),'capture extent/digest mismatch');
    return latched?{attempt:n,...body,status:'FAIL',reason:latched}:{attempt:n,...body};
  });
}
async function runAttempt(out,c,identity,acquire) {
  const previous=attempts(out,c,identity),n=String(previous.length+1).padStart(4,'0'),dir=path.join(out,'attempts',c.id,n);
  fs.mkdirSync(path.dirname(dir),{recursive:true});
  const staging=path.join(out,'opening-'+crypto.randomUUID());fs.mkdirSync(staging);
  atomic(path.join(staging,'started.json'),{cell:c.id,identity,startedAt:new Date().toISOString()});fs.renameSync(staging,dir);
  let result;
  try{result=await acquire(dir);assert(states.includes(result.status),'worker omitted verdict');
    if(result.status==='PASS'||result.measured||result.productObservation){
      try{result.assets=filesDigest(dir,c);}catch(err){
        if(result.status!=='FAIL')result.status='INCOMPLETE';result.captureError=err.message;result.reason??=err.message;
      }
    }
  }catch(err){result={status:'INCOMPLETE',reason:err.message};}
  const requiredFailure=path.join(dir,'required-failure.json');
  if(result.status==='FAIL'&&!fs.existsSync(requiredFailure))atomic(requiredFailure,{reason:result.reason||'required observation failed'});
  const open=path.join(dir,'open-reviews.json');if(fs.existsSync(open))result.openReviews=read(open);
  if(fs.existsSync(requiredFailure))result={...result,status:'FAIL',reason:read(requiredFailure).reason,workerOutcome:result.status};
  const body={identity,cell:c.id,...result,captureStatus:result.assets?'COMPLETE':'INCOMPLETE',endedAt:new Date().toISOString()};atomic(path.join(dir,'finished.json'),{...body,seal:hash(JSON.stringify(body))});
  const journal=path.join(out,'journal',c.id);fs.mkdirSync(journal,{recursive:true});
  atomic(path.join(journal,n+'.json'),{sha256:digestFile(path.join(dir,'finished.json')),status:body.status,reason:body.reason??null});
  return body;
}
function runChild(job,timeout,{worker='--internal-job',windowsStop='taskkill'}={}) {
  return new Promise(resolve=>{
    const log=fs.openSync(path.join(job.dir,'worker.log'),'wx');
    let child;try{child=cp.spawn(process.execPath,[__filename,worker],{stdio:['pipe',log,log],detached:process.platform!=='win32'});
      child.stdin.on('error',()=>{});child.stdin.end(JSON.stringify(job));}
    finally{fs.closeSync(log);}
    let expired=false;
    const timer=setTimeout(()=>{
      expired=true;
      if(process.platform==='win32')cp.spawnSync(windowsStop,['/PID',String(child.pid),'/T','/F'],{stdio:'ignore'});
      else try{process.kill(-child.pid,'SIGKILL');}catch{}
    },timeout);
    child.once('error',err=>{clearTimeout(timer);resolve({status:'INCOMPLETE',reason:err.message});});
    child.once('close',(code,signal)=>{clearTimeout(timer);
      if(expired||code!==0||signal)return resolve({status:'NOT RUN',reason:expired?'cell timeout':'worker exited '+code+'/'+signal});
      try{resolve(read(path.join(job.dir,'worker-result.json')));}catch(err){resolve({status:'INCOMPLETE',reason:err.message});}
    });
  });
}
function packageInfo(v) {
  const mod=require.resolve(v.playwright && (path.isAbsolute(v.playwright)||v.playwright.startsWith('.'))?path.resolve(v.playwright):v.playwright||'playwright',{paths:[process.cwd(),__dirname]});
  const pw=require(mod);let dir=path.dirname(mod);
  while(!fs.existsSync(path.join(dir,'package.json'))){const next=path.dirname(dir);assert.notEqual(next,dir);dir=next;}
  const version=read(path.join(dir,'package.json')).version;
  const binaries=Object.fromEntries(v.engines.map(engine=>{
    const exe=pw[engine].executablePath();return [engine,fs.existsSync(exe)?digestFile(exe):'NOT INSTALLED'];
  }));
  return {mod,version,binaries};
}
// Adjudicate *all* durable attempts, independently of the current selection. A new capture
// can supply missing bytes. It cannot change an observation made on the same subject.
function adjudicateCell(c,log) {
  const latest=log.at(-1),failures=[],openReviews=[],productFailures=[];
  for(const a of log){
    if(a.productObservation?.status==='FAIL')productFailures.push({attempt:a.attempt,reason:a.productObservation.reason});
    const baselineComparison=c.kind==='visual'&&c.name.startsWith('baseline-');
    if(a.status==='FAIL'||a.priorVerdict==='FAIL'||(!baselineComparison&&a.productObservation?.status==='FAIL')){
      failures.push({attempt:a.attempt,reason:a.productObservation?.reason||a.reason||'required failure'});
    }
    for(const r of a.openReviews||[])openReviews.push({attempt:a.attempt,...r});
  }
  const latestStatus=latest?.status||'NOT RUN';
  const status=failures.length?'FAIL':openReviews.length?'INCOMPLETE':latestStatus;
  return {cell:c.id,rows:c.rows,status,latestStatus,failures,openReviews,subject:latest?.subject??null,
    productObservation:productFailures.length?{status:'FAIL',observations:productFailures}:latest?.productObservation??null,
    latestProductObservation:latest?.productObservation??null,captureStatus:latest?.captureStatus??'INCOMPLETE',
    attempts:log.map(({attempt,status,reason,priorVerdict,integrityStatus,productObservation,captureStatus})=>({attempt,status,reason,priorVerdict,integrityStatus,productObservation,captureStatus}))};
}
// Integrity and product observation are independent. A broken receipt forbids use of its
// captures. Independently durable failure markers still have to be reported.
function knownFailures(out,cells){
  const facts=[];
  for(const c of cells){
    for(const source of ['attempts','journal']){
      const dir=path.join(out,source,c.id);if(!fs.existsSync(dir))continue;
      for(const n of fs.readdirSync(dir)){
        const marker=source==='attempts'?path.join(dir,n,'required-failure.json'):path.join(dir,n);
        if(!fs.existsSync(marker)||source==='journal'&&!n.endsWith('.json'))continue;
        let record;try{record=read(marker);}catch{record={reason:'independently retained failure marker has damaged content'};}
        if(source==='attempts'||record.status==='FAIL')facts.push({cell:c.id,attempt:n.split('.')[0],source,reason:record.reason});
      }
    }
  }
  return facts;
}
async function controller(cells,options,acquire){
  try{return await collectCells(cells,options,acquire);}
  catch(error){
    const retained=knownFailures(options.out,cells);
    atomic(path.join(options.out,'results.json'),{schema:SCHEMA,identity:options.identity,measurementExit:2,status:retained.length?'FAIL':'INCOMPLETE',
      integrityStatus:'INCOMPLETE',integrityOrStorageError:error.message,knownFailures:retained});
    throw error;
  }
}
async function collectCells(cells,{out,identity,selected,resume,diagnoseMode},acquire) {
  const ledger=new Map(cells.map(c=>[c.id,adjudicateCell(c,attempts(out,c,identity))]));
  const blockedSelections=[];
  for(const c of cells.filter(c=>selected.has(c.id))){
    if(resume&&ledger.get(c.id).latestStatus==='PASS')continue;
    if(c.kind!=='diagnose'){
      const d=cells.find(x=>x.engine===c.engine&&x.dpr===c.dpr&&x.kind==='diagnose');
      if(ledger.get(d.id).status!=='PASS'){blockedSelections.push(c.id);console.error(c.id+' requires passing '+d.id);continue;}
    }
    const r=await runAttempt(out,c,identity,dir=>acquire(c,dir));
    ledger.set(c.id,adjudicateCell(c,attempts(out,c,identity)));
    if(!diagnoseMode)console.log(c.id+' '+r.status+(r.reason?' '+r.reason:''));
  }
  const summary=[...ledger.values()],unresolved=summary.filter(s=>s.failures.length||s.openReviews.length);
  const bad=blockedSelections.length>0||unresolved.length>0||summary.some(s=>selected.has(s.cell)&&s.status!=='PASS');
  atomic(path.join(out,'results.json'),{schema:SCHEMA,identity,selected:[...selected],blockedSelections,unresolvedCells:unresolved.map(s=>s.cell),
    measurementExit:bad?2:0,acceptance:'INCOMPLETE until row reviews, attribution, owner decisions and delivery',summary});
  if(diagnoseMode)console.log(JSON.stringify({schema:SCHEMA,mode:'diagnose',exit:bad?2:0,controls:summary.filter(c=>selected.has(c.cell)).map(({cell,status,latestStatus,failures})=>({cell,status,latestStatus,failures}))}));
  return bad?2:0;
}
async function main(argv) {
  if(argv[0]==='--internal-timeout-worker'){
    const job=JSON.parse(fs.readFileSync(0,'utf8'));
    fs.writeFileSync(path.join(job.dir,'timeout-worker-ready.json'),JSON.stringify({pid:process.pid}),{flag:'wx'});
    return new Promise(resolve=>setTimeout(()=>resolve(98),5000));
  }
  if(argv[0]==='--internal-timeout-control'){
    const [,dir,windowsStop]=argv;
    assert(path.isAbsolute(dir));
    if(process.platform==='win32')assert(path.isAbsolute(windowsStop));
    const outcome=await runChild({dir},1200,{worker:'--internal-timeout-worker',windowsStop});
    assert.deepEqual(outcome,{status:'NOT RUN',reason:'cell timeout'});
    const ready=read(path.join(dir,'timeout-worker-ready.json'));
    console.log(JSON.stringify({case:'r0035-managed-timeout',pid:ready.pid,...outcome}));
    return 0;
  }
  if(argv[0]==='--internal-job'){
    const job=JSON.parse(fs.readFileSync(0,'utf8'));const r=await nativeJob(job);atomic(path.join(job.dir,'worker-result.json'),r);return 0;
  }
  const v=options(argv),cells=inventory(v);
  if(v['self-test'])return selfTest();
  if(v.list){console.log(JSON.stringify(cells.map(c=>({...c,fixture:c.kind==='diagnose'?null:fixture(c.name)})),null,2));return 0;}
  assert(v.root&&v.base&&v.out,'--root --base --out required');
  const selected=new Set(v.cell||cells.filter(c=>v.diagnose?c.kind==='diagnose':c.kind!=='diagnose').map(c=>c.id));
  for(const id of selected)assert(cells.some(c=>c.id===id&&(!v.diagnose||c.kind==='diagnose')),'unknown or incompatible cell '+id);
  const root=fs.realpathSync(v.root),base=fs.realpathSync(v.base),out=path.resolve(v.out),pkg=packageInfo(v);
  cp.execFileSync('git',['-C',root,'merge-base','--is-ancestor',BASE,'HEAD']);
  cp.execFileSync('git',['-C',root,'merge-base','--is-ancestor',CONTROL,'HEAD']);
  const perfBase=v['perf-base']?fs.realpathSync(v['perf-base']):root;
  const control=await measurementControl(root,perfBase,!!v['perf-base']);
  const cfg={schema:SCHEMA,performanceBaseline:control,candidate:subject(root),baseline:subject(base),driver:digestFile(__filename),package:pkg.version,binaries:pkg.binaries,
    machine:{platform:process.platform,arch:process.arch,release:require('node:os').release(),hostHash:hash(require('node:os').hostname()),node:process.version},
    cells:cells.map(c=>({...c,fixture:c.kind==='diagnose'?null:fixture(c.name)}))};
  assert.equal(cfg.baseline.commit,BASE,'wrong baseline');assert.notEqual(cfg.candidate.commit,BASE,'baseline supplied as candidate');assert.notEqual(cfg.candidate.commit,CONTROL,'timing control supplied as candidate');
  assert.equal(cfg.driver,digestFile(path.join(root,'tools/qa/r0035_closure_campaign.cjs')),'driver differs from target');
  const identity=hash(JSON.stringify(cfg));fs.mkdirSync(out,{recursive:true});
  // A named pipe is kernel-owned on Windows and disappears even after a controller crash.
  const lock=http.createServer(),address=process.platform==='win32'?'\\\\.\\pipe\\r0035-'+hash(out.toLowerCase()).slice(0,20):{port:20000+parseInt(hash(out).slice(0,4),16)%30000,host:'127.0.0.1'};
  await new Promise((r,j)=>lock.once('error',j).listen(address,r));
  try{
    const manifest=path.join(out,'campaign.json');
    if(v.resume){const saved=read(manifest);assert.equal(saved.identity,identity,'resume identity mismatch');assert.deepEqual(saved.config,cfg,'corrupt campaign manifest');}
    else{assert.equal(fs.readdirSync(out).length,0,'fresh output or --resume required');atomic(manifest,{identity,config:cfg});}
    const subjects=Object.fromEntries(['candidate','baseline','performanceBaseline'].map(k=>[k,cfg[k]?.commit??null]));
    return await controller(cells,{out,identity,selected,diagnoseMode:!!v.diagnose,resume:!!v.resume},(cell,dir)=>runChild({cell,dir,base,perfBase,root,subjects,module:pkg.mod},cell.kind==='diagnose'?150000:cell.kind==='performance'?680000:300000));
  }finally{lock.close();}
}
async function selfTest() {
  const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'r0035-test-'));
  const rejected=(fn,pattern)=>assert.throws(fn,pattern);
  try{
    const root=path.resolve(__dirname,'../..'),manifestBytes=controlRecordBytes(root),manifest=controlRecord(manifestBytes);
    rejected(()=>controlRecord(Buffer.from(manifestBytes.toString().replace(CONTROL_TREE,BASE))),/manifest digest/);
    matchControlFiles(manifest,structuredClone(manifest.files));
    const missingFile=structuredClone(manifest.files);delete missingFile['offline.html'];rejected(()=>matchControlFiles(manifest,missingFile),/inventory/);
    const corrupt=structuredClone(manifest.files);corrupt['index.html'].bytes++;rejected(()=>matchControlFiles(manifest,corrupt),/inventory/);
    const v=options(['--engines=webkit,firefox','--engines','chromium','--dpr=2,1','--cell=x','--cell','y,z']);
    assert.deepEqual(options(['--engines','webkit','chromium','--dpr','2','1']).dpr,[1,2]);assert.deepEqual(v.engines,engines);assert.deepEqual(v.dpr,[1,2]);assert.deepEqual(v.cell,['x','y','z']);rejected(()=>options(['--dpr','NaN']),/DPR/);
    const route=()=>({action:'continue',why:'fixture-origin'});
    for(const uri of ['/escape','/offline.html?edit=1'])assert.equal(exactRoute('http://127.0.0.1'+uri,{},route).action,'abort');
    assert.equal(exactRoute('http://127.0.0.1/offline.html',{},route).action,'continue');
    // A moving sampled PSF with a saturated centre and observable halo. The
    // producer diagnostics vary for every arm, including the constant-gain mutants.
    const encodeOptical=y=>{const v=-Math.expm1(-y);return Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055));};
    const starSeries=(gain,background=i=>.003+.00002*i)=>{
      return Array.from({length:62},(_,i)=>{
        const projectedX=20.18+.032*i,x=Math.floor(projectedX),y=30,source={id:'A',x:projectedX,y,vmag:2.8};
        const w=50,h=45,star=new Float64Array(w*h*3),dark=new Float64Array(star.length).fill(background(i));
        const actual=Buffer.alloc(484),base=Buffer.alloc(484);
        for(let py=0;py<11;py++)for(let px=0;px<11;px++){
          const j=px+11*py,P=(y+py-5)*w+x+px-5;
          const psf=20*Math.exp(-((x+px-5-projectedX)**2+(py-5)**2)/1.4);
          for(let k=0;k<3;k++){
            const S=psf*(1-.1*k);star[3*P+k]=S;actual[4*j+k]=encodeOptical(background(i)+S*gain(i));base[4*j+k]=encodeOptical(background(i)+S);
          }
          base[4*j+3]=actual[4*j+3]=255;
        }
        const frame={utcMs:100000+i*1000,sources:[source],raster:{width:w,height:h,effectiveExposure:1,stellarLinear:star,skyBackgroundLinear:dark,linear:star.map((v,k)=>v+dark[k])}};
        // One aperture straddles the foreground join and raw tail; zero measured cloud.
        const rows=y+1,cloud={width:w,height:rows,data:new Uint8ClampedArray(rows*w*4)};
        const calibration=stellarCalibration(frame,cloud,source,w,h);
        return {t:i*1000,active:true,refined:true,star:{id:'A',x,y,rgb:[...actual.subarray(240,243)],pixelDelta:2},
          readback:{width:w,height:h,dpr:1,rgba:actual.toString('base64'),base:base.toString('base64'),calibration},sample:i,overlay:'starΔ 10s 10  60s 60'};
      });
    };
    const tr=starSeries(i=>.84+.24*Math.sin(i*.8)),measured=nightJudge(tr);
    assert.equal(measured.witnesses.length,2);
    assert(measured.witnesses.some(w=>w.seconds===60&&Math.floor(w.start.projected[0])!==Math.floor(w.end.projected[0])));
    assert(tr.every(s=>s.star.rgb.every(x=>x===255))); // all evidence must come from halo
    const jitter=tr.map((s,i)=>({...s,t:s.t+(i===0?0:150)}));
    assert(nightJudge(jitter).witnesses.some(w=>w.seconds===60&&w.endMs-w.startMs===60150));rejected(()=>nightJudge(tr.slice(0,60)),/same-star/);
    rejected(()=>nightJudge(tr.map(s=>({...s,readback:{...s.readback,dpr:undefined}}))),/same-star/);rejected(()=>nightJudge(tr.slice(0,50)),/same-star/);
    rejected(()=>nightJudge(tr.map((s,i)=>({...s,star:{...s.star,id:String(i)}}))),/same-star/);
    rejected(()=>nightJudge(tr.map(s=>({...s,star:{...s.star,x:s.star.x+1}}))),/same-star/);
    rejected(()=>nightJudge(tr.map(s=>({...s,readback:{...s.readback,rgba:tr[0].readback.rgba},star:{...s.star,rgb:tr[0].star.rgb}}))),/same-star/);
    for(const gain of [.82,1,1.19]){
      const constant=starSeries(()=>gain,i=>.003+.0003*i);
      assert(new Set(constant.map(s=>s.readback.rgba)).size>50);
      assert(constant.every(s=>{const r=patchRecord(s);return r&&r.lower<=gain&&r.upper>=gain;}));
      rejected(()=>nightJudge(constant),/same-star/);
    }
    rejected(()=>nightJudge(tr.map(s=>({...s,readback:{...s.readback,calibration:null}}))),/same-star/);
    rejected(()=>nightJudge(tr.map(s=>({...s,overlay:'starΔ 10s 0  60s 60'}))),/same-star/);
    const groups={};for(const key of ['.stars','.milkyway','.starglints'])groups[key]={children:[],appendChild(node){this.children.push(node);node.remove=()=>this.children.splice(this.children.indexOf(node),1);}};
    const realm={window:{},document:{querySelector:s=>groups[s],createElementNS:()=>({}),querySelectorAll:s=>s.endsWith(' *')?groups[s.slice(0,-2)].children:[]}};
    const vm=require('node:vm');vm.runInNewContext('('+installSyntheticCounter.toString()+')()',realm);
    const synthetic=vm.runInNewContext('('+syntheticControl.toString()+')()',realm);syntheticJudge(synthetic);
    rejected(()=>syntheticJudge({...synthetic,challenged:[0,1,1]}),/challenge/);
    rejected(()=>syntheticJudge({...synthetic,restored:[0,1,0]}),/non-empty/);
    const frames=Array.from({length:60},(_,t)=>({t,patches:t,discHits:0,synthetic:[0,0,0],rect:{width:325,height:530},moon:{width:52,height:52},moonReady:true,fraction:.5,control:{interior:240,positive:200,leaks:0,residual:0,transparent:0}}));
    phaseJudge('moon-half',frames);rejected(()=>phaseJudge('moon-full',frames),/phase/);rejected(()=>phaseJudge('moon-half',frames.map(f=>({...f,control:{...f.control,leaks:1}}))),/star signal/);
    rejected(()=>phaseJudge('moon-half',[...frames.slice(1),frames[1]]),/duplicate/);
    rejected(()=>phaseJudge('moon-half',frames.map(x=>({...x,discHits:1}))),/stellar patch/);
    rejected(()=>commonJudge([{...frames[0],synthetic:[0,0,1]}]),/synthetic/);
    // Exercise the same init-script and detail/put hooks used by native visual
    // acquisition. Deferred A must keep A's foreground after B was prepared.
    const captureRealm={};
    vm.runInNewContext(`
      const window=globalThis;
      class ImageData{constructor(data,width,height){Object.assign(this,{data,width,height});}}
      window.ImageData=ImageData;
      class CanvasRenderingContext2D{
        constructor(canvas){this.canvas=canvas;}
        putImageData(){} drawImage(){} getImageData(){return this.readback;}
      }
      const cv={width:325,height:530,classList:{contains:n=>n==='real-sky-canvas'}};
      const ctx=new CanvasRenderingContext2D(cv),foreground=new CanvasRenderingContext2D({});
      const painter={classList:{contains:n=>n==='cloudcanvas'}};
      const frameA={utcMs:1,raster:{}},frameB={utcMs:2,raster:{}};
      window.SalahMoonDetail={compose(){}};
      (${pixelProbe.toString()})(true);(${installMoonControl.toString()})();
      const prep=(rows,code)=>{
        foreground.drawImage(painter,0,0,325,530);
        foreground.readback={width:325,height:rows,data:new Uint8ClampedArray(325*rows*4).fill(code)};
        foreground.getImageData(0,0,325,rows);
        return new window.ImageData(new Uint8ClampedArray(325*rows*4).fill(code),325,rows);
      };
      const a=prep(530,1),b=prep(70,2);
      SalahMoonDetail.compose(frameA);ctx.putImageData(a,0,0);
      window.first=__pixels.shown.frame===frameA&&__pixels.shown.cloud.data[0]===1&&__pixels.base[0]===1;
      SalahMoonDetail.compose(frameB);ctx.putImageData(b,0,0);
      window.second=__pixels.shown.frame===frameB&&__pixels.shown.cloud.data[0]===2&&__pixels.base[0]===2&&__pixels.base.at(-1)===1;
      ctx.putImageData(new ImageData(a.data,325,530),0,0);window.unknown=__pixels.shown===null;
    `,captureRealm);
    assert(captureRealm.first&&captureRealm.second&&captureRealm.unknown);
    const full=tr.slice(0,2).map(s=>({...s,reduced:false,patches:5})),red=full.map(s=>({...s,reduced:true,active:false,reason:'reduced-motion',applications:3}));
    motionJudge([full,red,full],false);motionJudge([full.map(s=>({...s,reduced:true})),full,full.map(s=>({...s,reduced:true}))],true);
    rejected(()=>motionJudge([full,red.map((s,i)=>({...s,applications:i})),full],false),/modulation under/);
    const c0={refined:true,active:true,star:{id:'A',x:10,y:12,alpha:0}};
    const channels=[0,1,2].map(()=>({gas:.002,diffuse:0,stellar:.085,cloud:60}));
    const b={id:'A',x:10,y:12,frameUtc:1000,observedMs:100,contrast:55,alpha:161,channels,exposure:4,factor:1.29,actual:[0,0,0]};
    const a=1-b.alpha/255,L=a*(-Math.expm1(-4*(.002+.085*1.29)))+(1-a)*((60/255+.055)/1.055)**2.4;
    b.actual.fill(Math.round(255*(1.055*L**(1/2.4)-.055)));
    const normalL=a*(-Math.expm1(-4*(.002+.085)))+(1-a)*((60/255+.055)/1.055)**2.4;
    b.baseActual=Array(3).fill(Math.round(255*(1.055*normalL**(1/2.4)-.055)));
    const b2={...b,observedMs:220,factor:.78,actual:[]};
    const dim=a*(-Math.expm1(-4*(.002+.085*b2.factor)))+(1-a)*((60/255+.055)/1.055)**2.4;
    b2.actual=Array(3).fill(Math.round(255*(1.055*dim**(1/2.4)-.055)));
    assert(cloudWitness([c0],[{cloudEvidence:b},{cloudEvidence:b2}]).T>0);
    rejected(()=>cloudWitness([c0],[{cloudEvidence:b},{cloudEvidence:{...b,observedMs:220}}]),/proportional/);
    rejected(()=>cloudWitness([c0],[{cloudEvidence:{...b,baseActual:b.actual}}]),/proportional/);
    rejected(()=>cloudWitness([c0],[{cloudEvidence:{...b,actual:[10,10,10]}}]),/proportional/);
    rejected(()=>cloudWitness([c0],[{cloudEvidence:{...b,alpha:0}}]),/proportional/);
    const perf=['base','candidate','candidate','base'].map(arm=>({arm,supported:true,long:[],raw:{events:[]},census:{durationMs:60000,
      phases:{compose:{count:2,p95Ms:10,maxMs:10},scintillation:{count:1,maxMs:1}}},elapsed:60000,samples:[{t:0,composed:true,ms:10,producerActive:true,producerDelta:4,producerApplications:1},{t:59750,composed:true,ms:10,producerApplications:10}]}));
    const event=(id,phase,startMs,endMs)=>({id,phase,startMs,endMs});
    const task={start:0,duration:85};
    const spans=[event(1,'previewCompose',1,45),event(2,'capture',2,39),event(3,'scintillation',48,62)];
    assert.equal(attributeTask(task,spans).measuredMs,58);
    rejected(()=>perfJudge(perf.map(d=>({...d,long:[task],raw:{events:spans}})),'clear-night'),/blocking/);
    for(const phase of ['compose','publishComposition','capture','prepareSolarMask','previewCompose','scintillation','toDataURL']){
      rejected(()=>perfJudge(perf.map(d=>({...d,census:{...d.census,phases:{...d.census.phases,[phase]:{count:1,maxMs:50,p95Ms:50}}}})),'clear-night'),/blocking/);
    }
    for(const events of [[],[event(1,'previewCompose',1,25)]]){
      const r=perfJudge(perf.map(d=>({...d,long:[task],raw:{events}})),'clear-night');
      assert.equal(r.status,'INCOMPLETE');assert.equal(r.observations[1].tasks[0].disposition,'UNRESOLVED');
    }
    assert.equal(perfJudge(perf.map(d=>({...d,supported:false})),'clear-night').status,'INCOMPLETE');
    const absent=perf.map(d=>({...d,census:{...d.census,phases:{...d.census.phases,scintillation:{count:0,maxMs:null}}}}));
    assert.equal(perfJudge(absent,'clear-night').status,'INCOMPLETE');
    const inactive=absent.map(d=>({...d,samples:d.samples.map(s=>({...s,producerActive:false,producerDelta:0}))}));
    assert.equal(perfJudge(inactive,'clear-night').status,'INCOMPLETE');assert.equal(perfJudge(inactive,'reduced-day').status,'PASS');
    assert.equal(perfJudge(perf,'clear-night').status,'PASS');rejected(()=>perfJudge(perf.slice(0,3),'clear-night'),/four/);
    rejected(()=>perfJudge(perf.map(d=>({...d,census:{...d.census,phases:{...d.census.phases,compose:{count:2,p95Ms:d.arm==='candidate'?14:10,maxMs:14}}}})),'clear-night'),/threshold/);
    rejected(()=>perfJudge(perf.map(d=>({...d,elapsed:3500})),'clear-night'),/60s/);
    const cells=inventory(v).filter(c=>c.kind==='diagnose'&&c.dpr===1),identity='unit',selected=new Set(cells.map(c=>c.id));
    // The controlled transport only acquires bytes. Verdicts, attempt IO, manifest checks and controller are real.
    let calls=[];
    const good=async(c,dir)=>{calls.push(c.id);
      const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/Vh8AAAAASUVORK5CYII=','base64');
      for(const name of requiredAssets(c))if(name.endsWith('.png')||name.endsWith('.webm'))fs.writeFileSync(path.join(dir,name),png);
      atomic(path.join(dir,'evidence.json'),{schema:SCHEMA,cell:c,version:'controlled',isolation:{ok:true,allowedOffLoopback:0},control:{blocked:true},product:{refined:true},synthetic});
      return {status:'PASS'};};
    const opts={out:tmp,identity,selected,diagnoseMode:true,resume:false};
    const failed=await controller(cells,opts,async(c,dir)=>c===cells[0]?(calls.push(c.id),{status:'FAIL',reason:'route escaped'}):good(c,dir));
    assert.equal(failed,2);assert.equal(calls.length,3);assert.equal(attempts(tmp,cells[0],identity)[0].status,'FAIL');
    calls=[];assert.equal(await controller(cells,{...opts,resume:true},good),2);assert.deepEqual(calls,[cells[0].id]);
    assert.deepEqual(attempts(tmp,cells[0],identity).map(r=>r.status),['FAIL','PASS']);
    rejected(()=>attempts(tmp,cells[0],'stale'),/stale/);
    // Real controller receipts: a retry supplies media but can never discharge a required failure.
    for(const sequence of [['FAIL','PASS'],['FAIL','NOT RUN','PASS'],['NOT RUN','PASS']]){
      const out=fs.mkdtempSync(path.join(tmp,'case-')),c=inventory(v).find(c=>c.id==='chromium-d1-day'),all=[cells[0],cells[1],c];
      const run=(ids,acquire)=>controller(all,{out,identity,selected:new Set(ids),resume:true,diagnoseMode:false},acquire);
      assert.equal(await run([cells[0].id],good),0);
      for(const state of sequence){
        const rc=await run([c.id],(cell,dir)=>state==='PASS'?good(cell,dir):{status:state,reason:'controlled '+state});
        assert.equal(rc,sequence[0]==='NOT RUN'&&state==='PASS'?0:2);
      }
      const sticky=sequence[0]==='FAIL';assert.equal(await run([cells[1].id],good),sticky?2:0);
      const row=read(path.join(out,'results.json')).summary.find(s=>s.cell===c.id);
      assert.equal(row.status,sticky?'FAIL':'PASS');assert.equal(row.latestStatus,'PASS');assert.equal(row.captureStatus,'COMPLETE');
      assert.deepEqual(row.attempts.map(s=>s.status),sequence);
      const prior=path.join(out,'attempts',c.id,'0001','finished.json');fs.appendFileSync(prior,' ');
      await assert.rejects(run([cells[1].id],good),/corrupt/);
      const damaged=read(path.join(out,'results.json'));assert.equal(damaged.measurementExit,2);assert.equal(damaged.integrityStatus,'INCOMPLETE');
      assert.equal(damaged.knownFailures.some(f=>f.cell===c.id),sticky);
    }
    const crash=fs.mkdtempSync(path.join(tmp,'index-crash-')),renameBefore=fs.renameSync;
    try{
      fs.renameSync=(a,b)=>{if(b.includes(path.sep+'journal'+path.sep))throw Error('controlled before journal');return renameBefore(a,b);};
      await assert.rejects(runAttempt(crash,cells[0],identity,async()=>({status:'FAIL',reason:'failure before interruption'})),/before journal/);
    }finally{fs.renameSync=renameBefore;}
    const recovered=attempts(crash,cells[0],identity)[0];
    assert.equal(recovered.status,'FAIL');assert.equal(recovered.integrityStatus,'INCOMPLETE');assert.equal(recovered.priorVerdict,'FAIL');
    assert.equal(await controller(cells,{out:crash,identity,selected:new Set([cells[0].id]),resume:true,diagnoseMode:true},good),2);
    const retainedSummary=read(path.join(crash,'results.json')).summary[0];assert.equal(retainedSummary.status,'FAIL');assert.equal(retainedSummary.latestStatus,'PASS');
    const openCell=adjudicateCell(cells[0],[{attempt:'0001',status:'INCOMPLETE',openReviews:[{reason:'unattributed 85 ms task'}]},{attempt:'0002',status:'PASS'}]);
    assert.equal(openCell.status,'INCOMPLETE');assert.equal(openCell.openReviews.length,1);
    const artifact=path.join(tmp,'attempts',cells[0].id,'0002','control.png'),saved=fs.readFileSync(artifact);
    fs.truncateSync(artifact,1);rejected(()=>attempts(tmp,cells[0],identity),/extent|PNG/);fs.unlinkSync(artifact);rejected(()=>attempts(tmp,cells[0],identity),/ENOENT/);fs.writeFileSync(artifact,saved);
    const incomplete=await runAttempt(tmp,cells[0],identity,async()=>({status:'PASS'}));assert.equal(incomplete.status,'INCOMPLETE');
    const verdictFile=path.join(tmp,'primary-control.json');failureFile=verdictFile;
    const control=assessVisual(true,()=>checked(false,'baseline defect'));
    assert.equal(control.status,'FAIL');assert(!fs.existsSync(verdictFile));
    assert.equal(assessVisual(false,()=>checked(false,'candidate defect')).status,'FAIL');assert(fs.existsSync(verdictFile));failureFile=null;
    const baseRecord=await runAttempt(tmp,cells[1],identity,async dir=>({...await good(cells[1],dir),subject:'baseline',productObservation:control}));
    assert.equal(baseRecord.status,'PASS');assert.equal(baseRecord.captureStatus,'COMPLETE');assert.equal(baseRecord.productObservation.status,'FAIL');
    const parentRow=adjudicateCell({kind:'visual',name:'baseline-night'},[{attempt:'0001',status:'PASS',productObservation:{status:'FAIL',reason:'parent product observation'}},{attempt:'0002',status:'PASS',productObservation:{status:'PASS'}}]);
    assert.equal(parentRow.status,'PASS');assert.equal(parentRow.productObservation.status,'FAIL');assert.equal(parentRow.latestProductObservation.status,'PASS');
    const missing=await runAttempt(tmp,cells[1],identity,async()=>({status:'PASS',subject:'baseline',productObservation:control}));
    assert.equal(missing.status,'INCOMPLETE');assert.equal(missing.productObservation.status,'FAIL');
    const fall=await runAttempt(tmp,cells[2],identity,async dir=>{atomic(path.join(dir,'required-failure.json'),{reason:'real failure before timeout'});return {status:'NOT RUN',reason:'timeout'};});
    assert.equal(fall.status,'FAIL');assert.equal(fall.workerOutcome,'NOT RUN');
    const timed=await runAttempt(tmp,cells[0],identity,async()=>({status:'NOT RUN',reason:'timeout'}));assert.equal(timed.status,'NOT RUN');
    const name=path.join(tmp,'attempts',cells[0].id,'0004','finished.json');const stored=read(name);
    fs.writeFileSync(name,JSON.stringify({...stored,status:'PASS'}));rejected(()=>attempts(tmp,cells[0],identity),/corrupt/);
    fs.unlinkSync(name);rejected(()=>attempts(tmp,cells[0],identity),/lost/);
    atomic(name,stored);
    // Destination write fault after acquisition: durable start survives, next run appends instead of overwriting.
    const rename=fs.renameSync;try{fs.renameSync=(a,b)=>{if(b.endsWith('finished.json'))throw Error('controlled disk fault');return rename(a,b);};
      await assert.rejects(runAttempt(tmp,cells[0],identity,dir=>good(cells[0],dir)),/disk fault/);
    }finally{fs.renameSync=rename;}
    assert.match(attempts(tmp,cells[0],identity).at(-1).reason,/interrupted/);
    const job={dir:path.join(tmp,'crash')};fs.mkdirSync(job.dir);assert.equal((await runChild(job,5000)).status,'NOT RUN');
    const bridge=path.join(root,'tools/cp9/mutation_child_evidence.py');
    const timeoutControl=cp.spawnSync(process.env.SALAH_REGRESSION_PYTHON||'python',[bridge,'r0035-timeout'],{
      input:JSON.stringify({node:process.execPath,ownerSha256:digestFile(__filename),standaloneRoot:tmp}),
      encoding:'utf8',timeout:20000,maxBuffer:1024*1024
    });
    assert.equal(timeoutControl.error,undefined,'start the scoped timeout observer');
    assert.equal(timeoutControl.status,0,'scoped timeout observer refused: '+timeoutControl.stderr);
    const timeoutEvidence=JSON.parse(timeoutControl.stdout);
    assert.equal(timeoutEvidence.managedStopVerified,true);
    assert.equal(digestFile(timeoutEvidence.receipt.path),timeoutEvidence.receipt.sha256,'scoped timeout receipt changed');
    const repo=path.join(tmp,'transport');fs.mkdirSync(repo);
    const git=(args,input)=>cp.execFileSync('git',['-C',repo,...args],{input,encoding:'utf8'}).trim();
    git(['init','-q']);const bytes='<html>pinned loopback bytes</html>';
    const obj=git(['hash-object','-w','--stdin'],bytes);
    const tree=git(['mktree'],'100644 blob '+obj+'\toffline.html\n');
    fs.writeFileSync(path.join(repo,'offline.html'),'changed working copy');
    assert.deepEqual(await gitBlobDigest(repo,tree,'offline.html'),{sha256:hash(bytes),bytes:Buffer.byteLength(bytes)});
    const server=await serve(repo,tree);try{
      assert.equal(await(await fetch(server.origin+'/offline.html')).text(),bytes);
      assert.equal(await(await fetch(server.origin+'/readback')).text(),'r0035-local');
      assert.equal((await fetch(server.origin+'/readback?outside')).status,404);
      assert.equal((await fetch(server.origin+'/control',{method:'POST'})).status,404);
    }finally{server.close();}
    console.log('PASS R0035 offline controller, pixel/time verdicts, durable retry and isolation transport controls. Native Windows cells NOT RUN.');
    return 0;
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
}
module.exports={measurementControl};
if(require.main===module)main(process.argv.slice(2)).then(code=>{if(process.argv[2]==='--internal-job')process.exit(code);process.exitCode=code;},err=>{console.error(err.stack||err);process.exitCode=2;});
