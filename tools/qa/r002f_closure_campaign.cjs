#!/usr/bin/env node
'use strict';
/* R002F round 8. One campaign, offline-testable orchestration, native browser clocks.
 * --plan never loads Playwright. --run/--diagnose are Windows execution recipes.
 * CAPTURED is deliberately not acceptance. See R002F-browser-campaign.md. */
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const crypto=require('node:crypto'),os=require('node:os'),cp=require('node:child_process');
const zlib=require('node:zlib');
const ENGINES=Object.freeze(['chromium','firefox','webkit']);
const PINS=Object.freeze({red:'5b84647686c28a3ce557fba2c2e6a801d0c0cb73',main:'7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3',pr182:'1ca9cc10358a4545bb4f4be401ff5ec913d98544',pr186:'2794a648b9543fbc316b6d6776f287d80f4b8f01'});
const SCHEMA='r002f-browser-campaign/2';
// Child protocol only. The outer campaign returns 2 for CAPTURED pending review.
const PRODUCER_EXIT_CODES=Object.freeze({PASS:0,CAPTURED:0,FAIL:1,'NOT RUN':2});
function producerExitCode(status){if(!Object.hasOwn(PRODUCER_EXIT_CODES,status))throw Error('unknown producer status: '+status);return PRODUCER_EXIT_CODES[status];}
function classifyProducerExit(exit,payload){
 const expectedExit=payload?producerExitCode(payload.status):null;
 if(!exit)return {status:'NOT RUN',compatible:null,expectedExit,mode:'unobserved',reason:'producer exit was not observed'};
 if(exit.spawnError||exit.stopError)return {status:'FAIL',compatible:false,expectedExit,mode:'process-error',reason:exit.spawnError||exit.stopError};
 // An observed controller cancellation is an incomplete attempt. Any handler
 // or capture FAIL still dominates when the shared reader combines stages.
 if(exit.deadlineAborted)return {status:'NOT RUN',compatible:null,expectedExit,mode:'deadline-cancelled',reason:'deadline stopped the producer; observed exit retained'};
 if(exit.signal!==null)return {status:'FAIL',compatible:false,expectedExit,mode:'unexpected-signal',reason:'producer ended by an unplanned signal: '+exit.signal};
 if(!payload)return {status:'FAIL',compatible:false,expectedExit,mode:'missing-payload',reason:'producer exited without a complete cell receipt'};
 if(exit.exitCode!==expectedExit)return {status:'FAIL',compatible:false,expectedExit,mode:'exit-mismatch',reason:'producer exit '+exit.exitCode+' disagrees with '+payload.status+' (requires '+expectedExit+')'};
 return {status:payload.status,compatible:true,expectedExit,mode:'declared-exit',...(['FAIL','NOT RUN'].includes(payload.status)?{reason:'producer reported '+payload.status+' (declared exit '+expectedExit+')'}:{})};
}
const BOUNDARY=Date.parse('2026-09-08T09:00:00Z');
const TTL=900000,SCENE_HASH='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1';
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const stable=value=>JSON.stringify(value,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const writeJSON=(file,value)=>{fs.mkdirSync(path.dirname(file),{recursive:true});const tmp=file+'.'+process.pid+'.tmp';fs.writeFileSync(tmp,JSON.stringify(value,null,2)+'\n');fs.renameSync(tmp,file);};
const readJSON=file=>JSON.parse(fs.readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
class NotRun extends Error {constructor(message){super(message);this.name='NotRun';}}

function makePlan(){
 const cells=[];
 const add=(id,kind,engine,subject,rows,extra={})=>cells.push({id,kind,engine,subject,rows,dpr:1,motion:'full',fixture:'madinah-rain63',timeoutSeconds:180,minVideoFps:4,...extra});
 for(const e of ENGINES)add('DIAG-'+e,'diagnostic',e,'candidate',['R2F-14'],{fixture:'bounded-instrument-controls',timeoutSeconds:90,priority:0});
 for(const e of ENGINES)for(const s of ['main','pr182','candidate'])add(`RETURN-${e}-${s}`,'return',e,s,['R2F-03','R2F-06','R2F-14'],{fixture:'rain24-to-clear27-hidden-optional-corona-fault',priority:1,manualPresentation:true});
 for(const e of ENGINES)for(const s of ['main','pr182','pr186','candidate'])for(const m of ['full','reduced'])add(`SUN-${e}-${s}-${m}`,'sun',e,s,['R2F-14','R2F-19'],{motion:m,fixture:'rain63-clear-rain61-three-repeats',repeats:3,priority:2,manualPresentation:true});
 for(const e of ENGINES)for(const limitation of ['decode6500','night-diffuse','held-stars'])add(`LIMIT-${e}-${limitation}`,'limitation',e,'candidate',limitation==='night-diffuse'?['R2F-03','R2F-06','R2F-09','R2F-14']:['R2F-03','R2F-09','R2F-14'],{limitation,fixture:limitation==='decode6500'?'rain63-delayed-solar-decode':'night-clear-preparation',priority:3,manualPresentation:true});
 for(const e of ENGINES)for(const m of ['full','reduced'])add(`PARTICLES-${e}-${m}`,'particles',e,'candidate',['R2F-03','R2F-19'],{motion:m,fixture:'rain63-old-pair-new-profile-pending-decode',priority:4});
 for(const e of ENGINES){
  for(const p of [1,10,25])add(`POLICY-${e}-P${p}-full`,'policy',e,'candidate',['R2F-02','R2F-03','R2F-06','R2F-09'],{phaseSeconds:p,beforeSeconds:5,afterSeconds:15,timeoutSeconds:240,fixture:p===1?'floor900-rain61-zero-lag':'floor900-rain63-zero-lag',priority:5});
  add(`POLICY-${e}-P25-reduced`,'policy',e,'candidate',['R2F-02','R2F-03','R2F-06','R2F-09'],{phaseSeconds:25,motion:'reduced',beforeSeconds:5,afterSeconds:15,timeoutSeconds:240,fixture:'floor900-rain63-zero-lag',priority:5});
 }
 for(const e of ENGINES)for(const p of [1,25])add(`RED-${e}-P${p}`,'red',e,'red',['R2F-01'],{phaseSeconds:p,beforeSeconds:5,afterSeconds:60,timeoutSeconds:300,fixture:p===1?'floor900-rain61-zero-lag':'floor900-rain63-zero-lag',priority:6});
 for(const e of ENGINES)for(const d of [1,1.37,2])add(`LAYOUT-${e}-DPR${Math.round(d*100)}`,'layout',e,'candidate',['R2F-12','R2F-12a','R2F-12b','R2F-14'],{dpr:d,fixture:'day-twilight-night-preview-accessibility-motion',timeoutSeconds:300,priority:7});
 for(const e of ENGINES)for(const route of ['visibility','pagehide','bfcache'])add(`LIFECYCLE-${e}-${route}`,'lifecycle',e,'candidate',['R2F-06','R2F-14'],{route,fixture:'rain63-hidden-age-no-successor',priority:8,manualPresentation:true});
 for(const e of ENGINES)add(`NOTIMETABLE-${e}`,'notimetable',e,'candidate',['R2F-13'],{fixture:'rain63-healthy-aladhan503',beforeSeconds:0,afterSeconds:120,timeoutSeconds:240,priority:9});
 for(const cell of cells){const segments=presentationSegments(cell);if(segments.length){cell.presentationSegments=segments;cell.timeoutSeconds=cell.limitation==='night-diffuse'?720:cell.limitation==='held-stars'?540:420;}}
 return cells;
}

function weatherFixture(now,{code=63,temperature,precipitation,cloud=95,windSpeed=6,windDirection=225,lagMs=0,requiredRain=false}={}){
 if(requiredRain&&![61,63].includes(code))throw Error('prescribed RED fixture requires rain code 61 or 63');
 const q=Math.floor((now-lagMs)/TTL)*TTL,hr=q-q%3600000;
 const local=ms=>new Date(ms+10800000).toISOString().slice(0,16);
 const wet=[51,53,55,61,63,65,71,73,75,95].includes(code);
 const amount=precipitation??(wet?1.5:0),temp=temperature??(code===73?-2:code===0?27:24);
 const current={time:local(q),interval:900,weather_code:code,temperature_2m:temp,apparent_temperature:temp+2,relative_humidity_2m:80,dew_point_2m:18,wind_speed_10m:windSpeed,wind_direction_10m:windDirection,wind_gusts_10m:windSpeed+3,cloud_cover:code===0?0:cloud,cloud_cover_low:code===0?0:90*cloud/95,cloud_cover_mid:code===0?0:70*cloud/95,cloud_cover_high:code===0?0:30*cloud/95,precipitation:amount,rain:code===73?0:amount,showers:0,snowfall:code===73?amount:0,is_day:new Date(now+10800000).getUTCHours()>=6&&new Date(now+10800000).getUTCHours()<18?1:0,visibility:10000};
 const hourly={time:[hr-3600000,hr,hr+3600000,hr+7200000].map(local)};
 for(const [k,v]of Object.entries(current))if(k!=='time'&&k!=='interval')hourly[k]=[v,v,v,v];
 return {timezone:'Asia/Riyadh',elevation:600,current,hourly};
}

function classifyRequest(raw,origin){
 let u;try{u=new URL(raw);}catch{return 'deny';}
 if(u.username||u.password)return 'deny';
 if(u.origin === origin)return 'local';
 if(u.protocol!=='https:'||u.port)return 'deny';
 if(u.hostname==='api.open-meteo.com'&&u.pathname==='/v1/forecast')return 'weather';
 if(u.hostname==='api.aladhan.com'&&/^\/v1\/(?:timings(?:\/|$)|calendar(?:\/|$))/.test(u.pathname))return 'prayer';
 if(u.hostname==='api.rainviewer.com'&&u.pathname==='/public/weather-maps.json')return 'radar';
 return 'deny';
}
function newNetworkLedger(){return {installedBeforeNavigation:false,externalContinued:0,fixtureErrors:[],requests:[],webSocketsBlocked:0};}
async function installIsolation(context,origin,ledger,fixture){
 await context.route('**/*',async route=>{
  const url=route.request().url(),kind=classifyRequest(url,origin),item={url,kind,action:null};ledger.requests.push(item);
  try{
   if(kind==='local'){
    if(new URL(url).origin!==origin){ledger.externalContinued++;throw Error('local classifier admitted an external origin');}
    item.action='continue-loopback';return await route.continue();
   }
   if(kind==='deny'){item.action='abort';return await route.abort('blockedbyclient');}
   const response=await fixture(kind,url);item.action='fulfill-fixture';item.fixtureStatus=response?.__status??200;
   return await route.fulfill({status:response?.__status??200,contentType:'application/json',headers:{'access-control-allow-origin':'*','cache-control':'no-store'},body:JSON.stringify(response?.body??response)});
  }catch(error){item.action='abort-fixture-error';ledger.fixtureErrors.push({kind,message:String(error)});try{await route.abort('failed');}catch{}}
 });
 ledger.installedBeforeNavigation=true;
}
function assertZeroEscape(ledger){
 if(ledger.externalContinued!==0||ledger.requests.some(r=>r.action==='continue-external'))throw Error('external request escaped loopback-only isolation');
 if(!ledger.installedBeforeNavigation)throw Error('isolation was not installed before navigation');return true;
}

async function serve(root){
 root=fs.realpathSync(root);const sockets=new Set();
 const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.css':'text/css','.svg':'image/svg+xml'};
 const server=http.createServer((request,response)=>{
  let pathname;try{pathname=decodeURIComponent(new URL(request.url,'http://127.0.0.1').pathname);}catch{response.writeHead(400);return response.end();}
  if(pathname==='/__r002f_blank'){response.writeHead(200,{'content-type':'text/html','cache-control':'no-store'});return response.end('<!doctype html><title>R002F lifecycle destination</title><p>Return with browser Back.</p>');}
  if(pathname.split(/[\\/]/).some(p=>p==='..'||p==='.git')||pathname.includes('\0')){response.writeHead(403);return response.end();}
  const local=path.resolve(root,'.'+pathname),relative=path.relative(root,local);
  if(relative.startsWith('..')||path.isAbsolute(relative)){response.writeHead(403);return response.end();}
  let actual;try{actual=fs.realpathSync(local);}catch{response.writeHead(404);return response.end();}
  const rel=path.relative(root,actual);
  if(rel.startsWith('..')||path.isAbsolute(rel)){response.writeHead(403);return response.end();}
  if(!fs.statSync(actual).isFile()){response.writeHead(404);return response.end();}
  response.writeHead(200,{'content-type':mime[path.extname(actual)]||'application/octet-stream','cache-control':'no-cache'});
  // Native entry bytes are streamed over HTTP; never sent as a DevTools string.
  fs.createReadStream(actual).on('error',()=>response.destroy()).pipe(response);
 });
 server.on('connection',socket=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket));});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {origin:'http://127.0.0.1:'+server.address().port,close:async()=>{for(const s of sockets)s.destroy();await new Promise(resolve=>server.close(resolve));}};
}

function validateVideo(video,cell){
 const requiredFps=cell.minVideoFps??4,requiredSeconds=(cell.beforeSeconds??0)+(cell.afterSeconds??0);
 const ok=!!video&&video.sizeBytes>0&&video.frames>0&&video.fps >= requiredFps&&video.durationSeconds>=requiredSeconds&&video.frames/video.durationSeconds>=requiredFps;
 return {ok,requiredFps,requiredSeconds,observed:video??null,meaning:'Encoded continuous browser video; cadence is not monitor/compositor first-presentation proof.'};
}
function validateNativeCapture(trace,{startUtc,endUtc,minFps=4,requireCloudAlpha=true}={}){
 const frames=trace?.frames||[],maximumGapMs=1000/minFps,problems=[];
 if(trace?.nativeFrameClock!==true)problems.push('native frame clock was not proven');
 if(trace?.dropped!==0)problems.push('acquisition frames were dropped or the counter is absent');
 if(!Number.isFinite(startUtc)||!Number.isFinite(endUtc)||endUtc<=startUtc)problems.push('required capture interval is absent');
 if(frames.length<2)problems.push('fewer than two native acquisitions');
 if(!(frames[0]?.utc<=startUtc&&frames.at(-1)?.utc>=endUtc))problems.push('native acquisitions do not span the required interval');
 let maxGapMs=0,previous;
 for(const frame of frames){
  if(!Number.isFinite(frame.rt)||!Number.isFinite(frame.utc)||!Number.isInteger(frame.sequence))problems.push('native timestamp/sequence is absent');
  if(previous){
   const gap=frame.rt-previous.rt;maxGapMs=Math.max(maxGapMs,gap);
   if(gap<=0||frame.sequence<=previous.sequence)problems.push('native acquisition order is not strictly increasing');
   if(gap>maximumGapMs)problems.push('native acquisition gap exceeds '+maximumGapMs+' ms');
   if(Math.abs((frame.utc-previous.utc)-gap)>20)problems.push('fixture UTC changed independently inside the capture');
  }
  if(typeof frame.temperature!=='string'||!Object.hasOwn(frame,'condition')||!Object.hasOwn(frame,'aria'))problems.push('per-acquisition header measurement is absent');
  if(requireCloudAlpha&&(!Number.isInteger(frame.cloudPixels)||frame.cloudPixels<0||!Number.isFinite(frame.cloudAlpha)))problems.push('per-acquisition cloud nonzero-alpha measurement is absent');
  previous=frame;
 }
 const jumps=(trace?.fixtureJumps||[]).filter(j=>j.nativeRt>frames[0]?.rt&&j.nativeRt<frames.at(-1)?.rt);
 if(jumps.length)problems.push('fixture age offset changed during the required interval');
 return {ok:problems.length===0,requiredNativeFps:minFps,maximumAllowedGapMs:maximumGapMs,maximumObservedGapMs:maxGapMs,acquisitions:frames.length,startUtc,endUtc,problems:[...new Set(problems)],meaning:'Native acquisition cadence with header and cloud alpha bound to each frame marker. Encoded FPS and monitor presentation are separate observations.'};
}
function validateBoundaryCapture(trace,cell){
 const cadence=validateNativeCapture(trace,{startUtc:BOUNDARY-cell.beforeSeconds*1000,endUtc:BOUNDARY+cell.afterSeconds*1000,minFps:cell.minVideoFps});
 const offsets=(trace.polls||[]).filter(p=>Number.isFinite(p.utc)&&p.utc>=BOUNDARY).map(p=>p.utc-BOUNDARY),observed=offsets[0];
 const phase={prescribedMs:cell.phaseSeconds*1000,observedMs:observed??null,toleranceMs:250,ok:Number.isFinite(observed)&&Math.abs(observed-cell.phaseSeconds*1000)<=250};
 return {ok:cadence.ok&&phase.ok,cadence,phase};
}
function eventsWithinCapture(trace){
 const start=trace?.captureStartNativeAt,end=trace?.captureEndNativeAt,id=trace?.captureId;
 if(typeof id!=='string'||!id||!Number.isFinite(start)||!Number.isFinite(end)||end<start)return [];
 return (trace.events??[]).filter(e=>e.captureId===id&&Number.isFinite(e.nativeAt)&&e.nativeAt>=start&&e.nativeAt<=end);
}
function lifecycleEvidenceForCapture(trace,route,returnedScriptId=null){
 const events=eventsWithinCapture(trace);
 return lifecycleEvidence(returnedScriptId&&route!=='visibility'?events.filter(e=>e.kind!=='pageshow'||e.scriptId===returnedScriptId):events,route);
}
function validateLifecycleCapture(trace,route,returned){
 const lifecycle=lifecycleEvidenceForCapture(trace,route,returned?.scriptId);
 const frames=(trace.frames||[]).filter(f=>f.scriptId===returned?.scriptId&&f.rt>=returned?.rt);
 const cadence=validateNativeCapture({...trace,frames},{startUtc:frames[0]?.utc,endUtc:frames[0]?.utc+3000,minFps:4});
 const marker=frames.some(f=>f.marker==='RESTORE_EXIT'&&f.restore>0)&&eventsWithinCapture(trace).some(e=>e.kind==='restore-listeners-returned'&&e.trusted===true&&e.scriptId===returned?.scriptId);
 return {ok:lifecycle.ok&&cadence.ok&&marker,lifecycle,cadence,postReturnMarkerObserved:marker,postReturnFrames:frames.length,returnedDocument:returned?.scriptId??null};
}
function explicitSimReady(){
 try{const q=window.qaState();return q.weatherCandidate?.record?.src==='sim'&&q.wxTruth?.lane==='preview'&&!!document.querySelector('#weather-information')?.textContent;}catch{return false;}
}
function lifecycleEvidence(events,route){
 const real=events.filter(event=>event.trusted === true);
 const sequence=(a,b)=>{const i=real.findIndex(a);return i>=0&&real.slice(i+1).some(b);};
 const ok=route==='visibility'?sequence(e=>e.kind==='visibilitychange'&&e.state==='hidden',e=>e.kind==='visibilitychange'&&e.state==='visible'):
  route==='pagehide'?sequence(e=>e.kind==='pagehide',e=>e.kind==='pageshow'):
  route==='bfcache'?sequence(e=>e.kind==='pagehide'&&e.persisted===true,e=>e.kind==='pageshow'&&e.persisted===true):false;
 return {ok,route,observedTrusted:real.length,reason:ok?null:'Required native lifecycle event sequence was not observed; synthetic events and ordinary reload are insufficient.'};
}
function classifyPresentedFrame({marker,factsStale}){
 if(marker==='PRE_HIDE')return 'BROWSER_HELD_PREHIDE';
 if(marker==='RESTORE_EXIT')return factsStale?'STALE_DOM_PAINT':'CURRENT_POST_SCRIPT';
 return 'UNVERIFIED';
}
function readyForWetCell(s){return s.rainHeader===true&&s.cloudPixels>0&&s.loopStarted===true&&s.selected===true;}
function readyWithoutTimetable(s){return s.rainHeader===true&&s.temperature==='24°'&&s.selected===true&&s.timetable===false;}
function validatePreviewDisclosure(detail,range,{minimumAgeMs=0}={}){
 const metadata=detail.previewTrack,text=detail.information||'';
 if(range==='omitted')return metadata==null&&!/hourly forecast track|track retrieval age|track retrieval timestamp/.test(text);
 if(!metadata||metadata.range!==range)return false;
 if(range==='no-track')return metadata.state==='unavailable'&&metadata.retrievedAt===null&&metadata.retrievalAgeMs===null&&/hourly forecast track unavailable/.test(text)&&/track retrieval age unavailable/.test(text);
 return metadata.state==='available'&&Number.isFinite(metadata.retrievedAt)&&Number.isFinite(metadata.retrievalAgeMs)&&metadata.retrievalAgeMs>=minimumAgeMs&&text.includes('hourly forecast track '+range)&&/track retrieved /.test(text)&&/track retrieval age \d+ s \(informational; not a validity bound\)/.test(text);
}
function mainControlDiscriminates(frames){return frames.some(f=>f.marker==='RESTORE_EXIT'&&f.factsStale===true&&f.elapsedMs>=500&&f.faultHits>0);}
function acceptanceRows(result){return result.rows.map(id=>({id,status:result.status==='FAIL'?'FAIL':'NOT RUN',softwareObservation:result.status,physical:'NOT RUN',experiential:'NOT RUN',composition:'NOT RUN',ownerAcceptance:'NOT RUN',reason:result.reason??'Captured material requires independent review and separate physical/experiential/owner verdicts.'}));}

async function verifyArtifacts(out,record){
 if(typeof record.attempt!=='string'||path.isAbsolute(record.attempt)||/^[A-Za-z]:/.test(record.attempt)||record.attempt.split(/[\\/]/).includes('..'))throw Error('artifact attempt is outside campaign output');
 for(const artifact of record.artifacts||[]){
  if(!artifact.file||!/^[a-f0-9]{64}$/.test(artifact.sha256||''))throw Error('artifact identity absent for '+record.id);
  const base=path.resolve(out,record.attempt),file=path.resolve(base,artifact.file),relative=path.relative(base,file);
  if(relative.startsWith('..')||path.isAbsolute(relative)||!fs.existsSync(file))throw Error('artifact missing or outside attempt for '+record.id);
  const real=fs.realpathSync(file),actual=path.relative(fs.realpathSync(base),real);
  if(actual.startsWith('..')||path.isAbsolute(actual)||await hashFile(real)!==artifact.sha256)throw Error('artifact hash mismatch for '+record.id);
 }
}

function timedOut(error){return error?.name==='NotRun'||/Timeout/.test(error?.name||'')||error?.code==='ETIMEDOUT';}
function freshOutcome(cell,value){
 const allowed=new Set(['status','reason','observations','artifacts','timedOut','producerExit','signal','stageOutcomes']);
 if(!value||!['PASS','CAPTURED','FAIL','NOT RUN'].includes(value.status)||Object.keys(value).some(k=>!allowed.has(k)))throw Error('invalid terminal result protocol');
 if(value.status==='PASS'&&cell.kind!=='diagnostic')throw Error('visual capture cannot issue an acceptance PASS');
 if(value.artifacts!==undefined&&!Array.isArray(value.artifacts))throw Error('artifact list required');
 // Whitelist into a new object. No preceding attempt participates in this copy.
 return JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(value).filter(([key])=>allowed.has(key)))));
}
function sealStage(attempt,stage,receipt){
 const staging=path.join(attempt,'.'+stage+'-'+crypto.randomUUID()),terminal=path.join(attempt,stage);
 if(fs.existsSync(terminal))throw Error('immutable terminal receipt already exists');
 fs.mkdirSync(staging);const bytes=JSON.stringify(receipt,null,2)+'\n';
 fs.writeFileSync(path.join(staging,'receipt.json'),bytes,{flag:'wx'});fs.writeFileSync(path.join(staging,'receipt.sha256'),sha(bytes)+'\n',{flag:'wx'});
 // Publishing the directory is the single terminal commit; partial staging
 // directories cannot be interpreted as completed receipts after interruption.
 fs.renameSync(staging,terminal);
}
const sealTerminal=(attempt,receipt)=>sealStage(attempt,'terminal',receipt);
function combineStages(cell,stages){
 const entries=stages.filter(s=>s?.outcome),failed=entries.find(s=>s.outcome.status==='FAIL'),incomplete=entries.find(s=>s.outcome.status==='NOT RUN');
 const result={status:failed?'FAIL':incomplete?'NOT RUN':entries[0]?.outcome.status||'NOT RUN',stageOutcomes:entries.map(({stage,outcome:o})=>({stage,status:o.status,...(o.reason?{reason:o.reason}:{}),...(o.stageOutcomes?{stages:o.stageOutcomes}:{})}))};
 const reasons=entries.filter(s=>['FAIL','NOT RUN'].includes(s.outcome.status)&&s.outcome.reason).map(s=>s.stage+': '+s.outcome.reason);if(reasons.length)result.reason=reasons.join('; ');
 const artifacts=new Map();
 for(const {outcome:o}of entries){
  if(o.observations!==undefined)result.observations=o.observations;
  for(const a of o.artifacts||[]){if(artifacts.has(a.file)&&artifacts.get(a.file).sha256!==a.sha256)throw Error('same-attempt artifact changed across stages: '+a.file);artifacts.set(a.file,a);}
  for(const key of ['producerExit','signal'])if(Object.hasOwn(o,key))result[key]=o[key];
  if(o.timedOut)result.timedOut=true;
 }
 if(artifacts.size)result.artifacts=[...artifacts.values()];return freshOutcome(cell,result);
}
function publishHandlerOutcome(cell,attempt,outcome){
 const pendingBytes=fs.readFileSync(path.join(attempt,'pending.json'),'utf8'),pending=JSON.parse(pendingBytes);
 sealStage(attempt,'handler',{schema:SCHEMA+'/handler',cellId:cell.id,attemptId:pending.attemptId,campaignIdentity:pending.campaignIdentity,pendingDigest:sha(pendingBytes),outcome:freshOutcome(cell,outcome)});
}
function readStageReceipt(cell,attempt,stage){
 const directory=path.join(attempt,stage);if(!fs.existsSync(directory))return null;
 const pendingBytes=fs.readFileSync(path.join(attempt,'pending.json'),'utf8'),pending=JSON.parse(pendingBytes);
 for(const name of ['receipt.json','receipt.sha256']){const relative=path.relative(fs.realpathSync(attempt),fs.realpathSync(path.join(directory,name)));if(relative.startsWith('..')||path.isAbsolute(relative))throw Error(stage+' receipt escaped its attempt');}
 const bytes=fs.readFileSync(path.join(directory,'receipt.json'),'utf8'),receipt=JSON.parse(bytes);
 if(sha(bytes)!==fs.readFileSync(path.join(directory,'receipt.sha256'),'utf8').trim()||receipt.schema!==SCHEMA+'/'+stage||receipt.cellId!==cell.id||receipt.attemptId!==pending.attemptId||receipt.campaignIdentity!==pending.campaignIdentity||receipt.pendingDigest!==sha(pendingBytes))throw Error('durable '+stage+' evidence binding mismatch');
 return receipt;
}
function readHandlerOutcome(cell,attempt){const receipt=readStageReceipt(cell,attempt,'handler');return receipt?freshOutcome(cell,receipt.outcome):null;}
function attemptFile(attempt,name){
 const file=path.join(attempt,name);if(!fs.existsSync(file))return null;
 const relative=path.relative(fs.realpathSync(attempt),fs.realpathSync(file));if(relative.startsWith('..')||path.isAbsolute(relative)||!fs.statSync(file).isFile())throw Error('attempt evidence path escaped or is not a file: '+name);return file;
}
function readObservedExit(cell,attempt){
 const file=attemptFile(attempt,'producer-exit.json');if(!file)return null;
 const exit=readJSON(file),pendingBytes=fs.readFileSync(path.join(attempt,'pending.json'),'utf8'),pending=JSON.parse(pendingBytes),startFile=attemptFile(attempt,'producer-start.json'),start=startFile?readJSON(startFile):null;
 if(exit.cellId!==cell.id||exit.attemptId!==pending.attemptId||exit.campaignIdentity!==pending.campaignIdentity||exit.pendingDigest!==sha(pendingBytes)||typeof exit.deadlineAborted!=='boolean'||(exit.exitCode!==null&&!Number.isInteger(exit.exitCode))||(exit.signal!==null&&typeof exit.signal!=='string')||(start&&exit.pid!==start.pid))throw Error('observed producer exit binding mismatch');
 return exit;
}
async function producerArtifacts(attempt,kind='producer-receipt'){
 const artifacts=[];for(const name of ['producer-start.json','producer-exit.json','producer.stdout.log','producer.stderr.log','result.json','handler/receipt.json','handler/receipt.sha256']){const file=attemptFile(attempt,name);if(file)artifacts.push({kind,file:name,sha256:await hashFile(file)});}return artifacts;
}
async function readAttemptEvidence(cell,attempt,{extraStages=[],requireProducer=false}={}){
 // Normal completion, deadlines and interrupted recovery all read this same
 // committed prefix. No path reconstructs a weaker terminal result in memory.
 const stages=[{stage:'handler',outcome:readHandlerOutcome(cell,attempt)}],completion=readStageReceipt(cell,attempt,'producer');
 const resultFile=attemptFile(attempt,'result.json'),payload=resultFile?freshOutcome(cell,readJSON(resultFile)):null,exit=readObservedExit(cell,attempt);
 if(payload)stages.push({stage:'capture',outcome:payload});
 const managed=requireProducer||!!attemptFile(attempt,'producer-start.json')||!!attemptFile(attempt,'producer.stdout.log')||!!attemptFile(attempt,'producer.stderr.log')||!!completion||!!exit;
 let artifacts=[];
 if(completion){
  if(!exit||stable(completion.exit)!==stable(exit)||completion.logsFlushed!==true||!Array.isArray(completion.artifacts))throw Error('producer completion does not certify its observed exit and flushed logs');
  const actual=await producerArtifacts(attempt);for(const artifact of actual)if(!completion.artifacts.some(a=>a.file===artifact.file&&a.sha256===artifact.sha256))throw Error('producer completion artifact binding mismatch: '+artifact.file);
  for(const name of ['producer-exit.json','producer.stdout.log','producer.stderr.log'])if(!completion.artifacts.some(a=>a.file===name))throw Error('producer completion missing '+name);
  await verifyArtifacts(attempt,{id:cell.id,attempt:'.',artifacts:completion.artifacts});artifacts=[...completion.artifacts];
  for(const name of ['producer/receipt.json','producer/receipt.sha256'])artifacts.push({kind:'producer-completion-receipt',file:name,sha256:await hashFile(attemptFile(attempt,name))});
 }else artifacts=await producerArtifacts(attempt,'unsealed-attempt-evidence');
 if(exit){
  const {status,reason}=classifyProducerExit(exit,payload);
  stages.push({stage:'producer-exit',outcome:{status,...(status==='PASS'?{}:{reason}),producerExit:exit.exitCode,signal:exit.signal,...(exit.deadlineAborted?{timedOut:true}:{})}});
 }
 if(managed&&!completion)stages.push({stage:'producer-completion',outcome:{status:'NOT RUN',reason:'producer completion is unsealed; missing exit or log-flush certification remains incomplete'}});
 if(artifacts.length){const owner=stages.findLast(s=>s.outcome);if(owner)owner.outcome={...owner.outcome,artifacts:[...(owner.outcome.artifacts||[]),...artifacts]};}
 return combineStages(cell,[...stages,...extraStages]);
}
function publishPending(out,cell,identity,number,inputs){
 const attemptId='attempt-'+String(number).padStart(6,'0')+'-'+crypto.randomUUID(),directory=path.join(out,cell.id),attempt=path.join(directory,attemptId);
 fs.mkdirSync(directory,{recursive:true});const relative=path.relative(fs.realpathSync(out),fs.realpathSync(directory));if(relative.startsWith('..')||path.isAbsolute(relative))throw Error('cell directory escaped campaign output');
 const staging=path.join(directory,'.pending-'+attemptId);fs.mkdirSync(staging);
 const pending={schema:SCHEMA+'/attempt',campaignIdentity:identity,cellId:cell.id,cell:JSON.parse(stable(cell)),definition:sha(stable(cell)),attemptId,sequence:number,startedAt:new Date().toISOString(),inputFingerprint:inputs===undefined?null:sha(stable(inputs)),inputs:inputs??null};
 fs.writeFileSync(path.join(staging,'pending.json'),JSON.stringify(pending,null,2)+'\n',{flag:'wx'});
 fs.renameSync(staging,attempt);return {attempt,attemptId,pending};
}
function producerAlive(attempt){
 const file=path.join(attempt,'producer-start.json');if(!fs.existsSync(file))return false;
 const start=readJSON(file);if(!Number.isInteger(start.pid)||start.pid<1)return true;
 const pending=readJSON(path.join(attempt,'pending.json'));if(readObservedExit(pending.cell,attempt))return false;
 try{process.kill(start.pid,0);return true;}catch(error){return error.code!=='ESRCH';}
}
function projectAttempt(cell,pending,outcome,attempt){
 const result={...cell,definition:pending.definition,attemptId:pending.attemptId,attempts:pending.sequence,attempt,startedAt:pending.startedAt,inputFingerprint:pending.inputFingerprint,...outcome};
 result.acceptance=acceptanceRows(result);return result;
}
async function validateAttempt(out,cell,attempt,identity,{currentInputs,artifacts=false}={}){
 const root=fs.realpathSync(out),directory=fs.realpathSync(attempt),relative=path.relative(root,directory);
 if(relative.startsWith('..')||path.isAbsolute(relative))throw Error('attempt escaped campaign output');
 const pendingBytes=fs.readFileSync(path.join(directory,'pending.json'),'utf8'),pending=JSON.parse(pendingBytes);
 if(pending.schema!==SCHEMA+'/attempt'||pending.campaignIdentity!==identity||pending.cellId!==cell.id||stable(pending.cell)!==stable(cell)||pending.definition!==sha(stable(cell))||path.basename(directory)!==pending.attemptId||!/^attempt-\d{6}-[a-f0-9-]{36}$/.test(pending.attemptId))throw Error('immutable attempt definition/acceptance identity mismatch');
 if(!Number.isInteger(pending.sequence)||pending.sequence<1||Number(pending.attemptId.split('-')[1])!==pending.sequence)throw Error('attempt ordinal identity mismatch');
 const withinAttempt=file=>{const relativeFile=path.relative(directory,fs.realpathSync(file));if(relativeFile.startsWith('..')||path.isAbsolute(relativeFile))throw Error('receipt metadata escaped its immutable attempt');};
 withinAttempt(path.join(directory,'pending.json'));
 const terminal=path.join(directory,'terminal');if(!fs.existsSync(terminal))return {pending,record:null,directory,relative};
 withinAttempt(path.join(terminal,'receipt.json'));withinAttempt(path.join(terminal,'receipt.sha256'));
 const bytes=fs.readFileSync(path.join(terminal,'receipt.json'),'utf8'),digest=fs.readFileSync(path.join(terminal,'receipt.sha256'),'utf8').trim();
 if(sha(bytes)!==digest)throw Error('terminal receipt digest mismatch');
 const receipt=JSON.parse(bytes);
 if(receipt.schema!==SCHEMA+'/terminal'||receipt.attemptId!==pending.attemptId||receipt.pendingDigest!==sha(pendingBytes)||receipt.campaignIdentity!==identity)throw Error('terminal receipt does not belong to its immutable attempt');
 const outcome=freshOutcome(cell,receipt.outcome),record=projectAttempt(cell,pending,outcome,relative.replaceAll('\\','/'));
 if(currentInputs!==undefined&&pending.inputFingerprint!==sha(stable(currentInputs)))throw Error('current input fingerprint differs from the captured subject');
 if(artifacts)await verifyArtifacts(out,record);
 return {pending,receipt,record,directory,relative};
}
async function acquireOutputLock(out,resume){
 const file=path.join(out,'campaign.lock'),token=crypto.randomUUID();
 try{fs.writeFileSync(file,JSON.stringify({pid:process.pid,token}),{flag:'wx'});}
 catch(error){
  if(error.code!=='EEXIST')throw error;const prior=readJSON(file);let running=true;try{process.kill(prior.pid,0);}catch(e){if(e.code==='ESRCH')running=false;}
  if(!resume||running)throw Error('campaign output has an active or unrecovered writer; use a fresh directory or resume after it stops');
  fs.renameSync(file,path.join(out,'interrupted-lock-'+crypto.randomUUID()+'.json'));fs.writeFileSync(file,JSON.stringify({pid:process.pid,token}),{flag:'wx'});
 }
 return ()=>{if(fs.existsSync(file)&&readJSON(file).token===token)fs.unlinkSync(file);};
}
async function runQueue(cells,{out,identity,execute,inspectInputs,diagnose=false,resume=false,force=false,stopOnFailure=false,operationTimeoutMs,shutdownTimeoutMs=15000}={}){
 if(typeof inspectInputs!=='function')throw Error('current input inspection is required at the attempt/reuse boundary');
 const catalogue=makePlan(),byId=new Map(catalogue.map(c=>[c.id,c]));
 for(const cell of cells)if(!byId.has(cell.id)||stable(cell)!==stable(byId.get(cell.id)))throw Error('requested cell definition differs from the canonical manifest');
 fs.mkdirSync(out,{recursive:true});const release=await acquireOutputLock(out,resume);
 try{
  const manifestFile=path.join(out,'manifest.json'),manifest={schema:SCHEMA+'/manifest',identity,cells:catalogue};
  if(fs.existsSync(manifestFile)){
   if(!resume)throw Error('output already contains a campaign; use --resume or a fresh directory');
   if(stable(readJSON(manifestFile))!==stable(manifest))throw Error('campaign identity or manifest definition mismatch; use a fresh output directory');
  }else{
   if(fs.readdirSync(out).some(name=>name!=='campaign.lock'))throw Error('legacy/unbound campaign output is not a resumable authority; use a fresh output directory');
   fs.writeFileSync(manifestFile,JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
  }
  const latest=new Map(),sequence=new Map(),reuse=new Map(),incompletePublications=[];
  for(const cell of catalogue){
   const directory=path.join(out,cell.id);if(!fs.existsSync(directory))continue;
   for(const entry of fs.readdirSync(directory,{withFileTypes:true}).filter(e=>e.isDirectory()&&e.name.startsWith('.pending-'))){
    const retained='incomplete-pending-'+crypto.randomUUID();fs.renameSync(path.join(directory,entry.name),path.join(directory,retained));
   }
   for(const entry of fs.readdirSync(directory,{withFileTypes:true}).filter(e=>e.isDirectory()&&e.name.startsWith('incomplete-pending-')))incompletePublications.push({cellId:cell.id,path:cell.id+'/'+entry.name,status:'NOT RUN'});
   const attempts=fs.readdirSync(directory,{withFileTypes:true}).filter(d=>d.isDirectory()&&d.name.startsWith('attempt-')).map(d=>d.name).sort();
   for(const name of attempts){
    const attempt=path.join(directory,name);let valid=await validateAttempt(out,cell,attempt,identity);
    if(!valid.record){
     if(producerAlive(attempt))throw Error('interrupted attempt still has a live or unverified producer; stop it before resume: '+cell.id);
     const outcome=await readAttemptEvidence(cell,attempt,{extraStages:[{stage:'interruption',outcome:{status:'NOT RUN',reason:'interrupted attempt; no terminal receipt was published'}}]});
     sealTerminal(attempt,{schema:SCHEMA+'/terminal',campaignIdentity:identity,attemptId:valid.pending.attemptId,pendingDigest:sha(fs.readFileSync(path.join(attempt,'pending.json'),'utf8')),finishedAt:new Date().toISOString(),outcome});valid=await validateAttempt(out,cell,attempt,identity);
    }
    if(valid.pending.sequence<=(sequence.get(cell.id)||0))throw Error('attempt sequence is duplicated or reordered');
    sequence.set(cell.id,valid.pending.sequence);latest.set(cell.id,valid);
   }
  }
  const report=()=>{
   const rows=catalogue.map(cell=>{
    const valid=latest.get(cell.id);if(!valid)return {...cell,status:'NOT RUN',reason:'not attempted',attempts:0,acceptance:acceptanceRows({...cell,status:'NOT RUN'})};
    return {...valid.record,reuseValidation:reuse.get(cell.id)||{currentInputsChecked:false,historicalAttemptOnly:true}};
   });
   const selected=rows.filter(r=>cells.some(c=>c.id===r.id)),summary={};for(const row of rows)summary[row.status]=(summary[row.status]||0)+1;
   const result={schema:SCHEMA,identity,declaredCells:catalogue.length,requestedCells:cells.map(c=>c.id),generatedAt:new Date().toISOString(),cells:rows,summary,incompletePublications,wholeOrderAccepted:false,exitCode:selected.some(r=>r.status==='FAIL')?1:selected.some(r=>['NOT RUN','CAPTURED'].includes(r.status))?2:0};
   writeJSON(path.join(out,'campaign.json'),result);return result;
  };
  report();
  for(const cell of cells){
   let inputs,inputError;try{inputs=await inspectInputs(cell);}catch(error){inputError=error;}
   const previous=latest.get(cell.id);
   if(!inputError&&resume&&!force&&previous&&['PASS','CAPTURED'].includes(previous.record.status)){
    try{
     const valid=await validateAttempt(out,cell,previous.directory,identity,{currentInputs:inputs,artifacts:true});latest.set(cell.id,valid);
     reuse.set(cell.id,{currentInputsChecked:true,checkedAt:new Date().toISOString(),inputFingerprint:sha(stable(inputs)),artifactHashesChecked:true,reusedAttemptId:valid.pending.attemptId});report();continue;
    }catch(error){inputError=error;}
   }
   const number=(sequence.get(cell.id)||0)+1,{attempt,attemptId,pending}=publishPending(out,cell,identity,number,inputs);
   latest.set(cell.id,{pending,directory:attempt,record:projectAttempt(cell,pending,{status:'NOT RUN',reason:'attempt has no terminal receipt yet'},path.relative(out,attempt).replaceAll('\\','/'))});reuse.delete(cell.id);report();
   const controller=new AbortController();let timer,outcome,unsafeShutdown=false;
   try{
    if(inputError)throw inputError;
    const execution=execute(cell,attempt,controller.signal),managed=execution?.kind==='managed-process',completion=Promise.resolve(managed?execution.completion:execution);
    const settled=completion.then(value=>({value}),error=>({error}));
    const winner=await Promise.race([settled,new Promise(resolve=>{timer=setTimeout(()=>resolve({timeout:true}),operationTimeoutMs??cell.timeoutSeconds*1000);})]);
    if(winner.timeout){
     controller.abort();let stopped=null;
     if(managed){
      execution.stop();let stopTimer;
      try{stopped=await Promise.race([settled,new Promise(resolve=>{stopTimer=setTimeout(()=>resolve(null),shutdownTimeoutMs);})]);}finally{clearTimeout(stopTimer);}
      if(!stopped){unsafeShutdown=true;throw new NotRun('producer shutdown was not observed; campaign stopped without publishing a terminal receipt');}
     }
     const stages=[];
     if(stopped?.value)stages.push({stage:'producer',outcome:stopped.value});
     if(stopped?.error)stages.push({stage:'producer',outcome:{status:timedOut(stopped.error)?'NOT RUN':'FAIL',reason:String(stopped.error.message||stopped.error)}});
     stages.push({stage:'deadline',outcome:{status:'NOT RUN',reason:'cell timeout; no pass may be inferred',timedOut:true}});outcome=await readAttemptEvidence(cell,attempt,{extraStages:stages,requireProducer:managed});
    }else{if(winner.error)throw winner.error;outcome=await readAttemptEvidence(cell,attempt,{extraStages:[{stage:'execution',outcome:freshOutcome(cell,winner.value)}],requireProducer:managed});}
   }catch(error){outcome=await readAttemptEvidence(cell,attempt,{extraStages:[{stage:'execution-error',outcome:{status:timedOut(error)?'NOT RUN':'FAIL',reason:String(error.message||error)}}]});}
   finally{clearTimeout(timer);}
   if(unsafeShutdown){latest.set(cell.id,{pending,directory:attempt,record:{...projectAttempt(cell,pending,outcome,path.relative(out,attempt).replaceAll('\\','/')),terminalPublished:false}});report();throw new NotRun(outcome.reason);}
   // The same artifact/current-input admission rules apply to new successes and
   // reuse. A broken producer cannot abort the remaining diagnostic engines.
   if(['PASS','CAPTURED'].includes(outcome.status))try{
    const afterInputs=await inspectInputs(cell);if(sha(stable(afterInputs))!==pending.inputFingerprint)throw Error('current input fingerprint changed during the attempt');
    await verifyArtifacts(out,projectAttempt(cell,pending,outcome,path.relative(out,attempt)));
   }catch(error){outcome={status:timedOut(error)?'NOT RUN':'FAIL',reason:'attempt evidence admission failed: '+String(error.message||error)};}
   const receipt={schema:SCHEMA+'/terminal',campaignIdentity:identity,attemptId,pendingDigest:sha(fs.readFileSync(path.join(attempt,'pending.json'),'utf8')),finishedAt:new Date().toISOString(),outcome};sealTerminal(attempt,receipt);
   const valid=await validateAttempt(out,cell,attempt,identity,{...(inputs===undefined?{}:{currentInputs:inputs}),artifacts:['PASS','CAPTURED'].includes(outcome.status)});
   sequence.set(cell.id,number);latest.set(cell.id,valid);reuse.delete(cell.id);report();
   if(!diagnose&&stopOnFailure&&['FAIL','NOT RUN'].includes(outcome.status))break;
  }
  return report();
 }finally{release();}
}

function parseArgs(argv){
 const flags=new Set(['plan','run','diagnose','resume','stop-on-failure','help']);const values=new Set(['config','out','cell','child']);const options={};
 for(let i=0;i<argv.length;i++){
  const match=/^--([^=]+)(?:=(.*))?$/.exec(argv[i]);if(!match)throw Error('unexpected argument '+argv[i]);const key=match[1];
  if(flags.has(key)){if(match[2]!==undefined)throw Error('flag takes no value: '+key);options[key]=true;}
  else if(values.has(key)){const value=match[2]??argv[++i];if(!value||value.startsWith('--'))throw Error('missing value for '+key);options[key]=value;}
  else throw Error('unknown option '+key);
 }
 if(options.plan&&(options.run||options.diagnose))throw Error('choose either plan or browser execution');
 if(options.diagnose&&options.cell)throw Error('--diagnose always covers all engines; omit --cell');
 if(options.cell&&!makePlan().some(c=>c.id===options.cell))throw Error('unknown cell '+options.cell);
 if(options.child&&!makePlan().some(c=>c.id===options.child))throw Error('unknown child cell '+options.child);
 return options;
}

// Presentation expansion is an observation protocol, never a product authority.
// Every recipe is part of the immutable cell definition used by resume admission.
function presentationSegments(cell){
 const spec=(id,extra={})=>({id,componentProtocol:'r002f-committed-components/1',minComponentFps:4,minimumSpanMs:({'decode-6500':11000,'night-pending':18000,'decode-failure-recovery':19000,'held-stars':12000,'atmosphere-wait':23000,'prepare-unavailable':37000,'night-diffuse':18500,'cold-control':12000,'interrupted-return':23000,'reduced-return':18500,'pending-pair-columns':14000,'night-particles':14000})[id],nativeClock:true,fixtureUtcMs:['night-diffuse','held-stars'].includes(id)?Date.parse('2026-09-08T20:00:00Z'):['decode-6500','decode-failure-recovery','pending-pair-columns'].includes(id)?BOUNDARY-120000:Date.parse('2026-09-21T18:00:00Z'),...extra});
 if(cell.kind==='limitation'&&cell.limitation==='decode6500')return [spec('decode-6500',{pair:true,decode:true}),spec('night-pending',{pair:true,decode:true,nightConsumers:true}),spec('decode-failure-recovery',{pair:true,decodeFailure:true})];
 if(cell.kind==='limitation'&&cell.limitation==='held-stars')return [spec('held-stars',{stellar:true,gas:true,prepare:true}),spec('atmosphere-wait',{stellar:true,gas:true,atmosphere:true}),spec('prepare-unavailable',{stellar:true,unavailable:true,prepareFailure:true})];
 if(cell.kind==='limitation'&&cell.limitation==='night-diffuse')return [spec('night-diffuse',{diffuse:true,visibility:true}),spec('cold-control',{cold:true}),spec('interrupted-return',{diffuse:true,visibility:true,interrupted:true,nightConsumers:true}),spec('reduced-return',{diffuse:true,visibility:true,reduced:true,nightConsumers:true})];
 if(cell.kind==='particles')return [spec('pending-pair-columns',{pair:true,decode:true,particles:true,reduced:cell.motion==='reduced'}),spec('night-particles',{pair:true,decode:true,particles:true,nightConsumers:true,reduced:cell.motion==='reduced'})];
 return [];
}
function workerInjection(message,settings){
 if(message?.kind==='prepare'){
  if(settings.prepareUnavailable)return {kind:'prepare-failure',delayMs:0};
  if(settings.prepareDelayMs>0)return {kind:'prepare-delay',delayMs:settings.prepareDelayMs};
 }
 const view=message?.job?.options?.view;
 if(message?.kind==='render'&&message.job?.native?.identity&&view?.width===325&&view?.height===530&&settings.atmosphereDelayMs>0)return {kind:'atmosphere-delay',delayMs:settings.atmosphereDelayMs};
 return null;
}
// This exact self-contained function is serialized before page navigation and
// is called directly by the offline actual-owner controls. No adopting Moon
// getter, display offer/pair/capture, full catalogue, or full physical raster is
// read. Only fixed small probes of already committed arrays are inspected.
function createPresentationProbe(w){
 const now=()=>w.performance.now(),ids=new WeakMap();let nextId=0,selection=null,lastMoon=null;const committedTransitions=[];let lastTransitionKey=null;
 const id=x=>x&&typeof x==='object'?(ids.has(x)?ids.get(x):(ids.set(x,++nextId),nextId)):null;
 const number=x=>Number.isFinite(x)?x:null;
 const copy=(x,keys)=>x?Object.fromEntries(keys.map(k=>[k,typeof x[k]==='number'?number(x[k]):x[k]??null])):null;
 const counters={successfulCommits:0,refusedCommits:0,moonWrites:0,observerCalls:0,observerMs:0,maxObserverMs:0,errors:[]};
 const methods=new WeakSet();let commitWitness=null,lastBoundMoonWrite=0;
 const telemetry={longTasks:{supported:false,reason:'PerformanceObserver longtask entry type unavailable',count:0,totalMs:0,maxMs:0},cpu:{supported:false,reason:'No portable per-process CPU measure is available from ordinary page APIs'}};
 // Reading a preview's lazy gas getter would allocate/decode the whole card.
 // Only already-owned data properties and nine bounded samples are observed.
 const ownData=(object,key)=>{const d=object&&Object.getOwnPropertyDescriptor(object,key);return d&&Object.hasOwn(d,'value')?d.value:null;};
 function committed(owner,frame,moon){
  const record=owner.record,m=owner.metadata?.get(frame)??frame.nativeDisplay??{},intent=owner.gasProgress?.committed??null;
  const target=intent&&owner.target?.endpoint===intent.to?owner.target:null;
  const targetLinear=intent?.kind==='terminal'&&target?ownData(target.frame?.raster,'skyBackgroundLinear'):null;
  return {record,frame,at:now(),serial:counters.successfulCommits,moon,intent,
   target:intent?{endpoint:intent.to,linear:targetLinear,bound:intent.kind!=='terminal'||!!target,kind:targetLinear?'raw-terminal-numerical':'interpolator-endpoint'}:null,
   meta:{epoch:m.epoch??null,revision:m.revision??null,weight:m.weight??1,waiting:m.waiting??false,
    gasTargetUtcMs:m.gasTargetUtcMs??m.targetUtcMs??record.endpoint?.utcMs??null,
    diffuseUtcMs:m.diffuseUtcMs??null,restoringOmission:m.restoringOmission??false,
    stellarAtmosphere:m.stellarAtmosphere??null,stellarQuality:m.stellarQuality??null}};
 }
 try{if(w.PerformanceObserver?.supportedEntryTypes?.includes('longtask')){const observer=new w.PerformanceObserver(list=>{for(const e of list.getEntries()){telemetry.longTasks.count++;telemetry.longTasks.totalMs+=e.duration;telemetry.longTasks.maxMs=Math.max(telemetry.longTasks.maxMs,e.duration);}});observer.observe({type:'longtask',buffered:true});telemetry.longTasks.supported=true;telemetry.longTasks.reason=null;}}catch(e){telemetry.longTasks.reason=String(e.message);}
 function instrument(name,wrap){
  let value=w[name];if(value)wrap(value);
  const descriptor=Object.getOwnPropertyDescriptor(w,name);
  if(descriptor&&!descriptor.configurable){counters.errors.push('cannot observe owner assignment: '+name);return;}
  Object.defineProperty(w,name,{configurable:true,enumerable:descriptor?.enumerable??true,get(){return value;},set(next){value=next;if(next)wrap(next);}});
 }
 instrument('SalahSkyDisplay',owner=>{
  if(typeof owner.commit!=='function'||methods.has(owner.commit))return;
  const original=owner.commit;
  const wrapper=function(...args){const result=Reflect.apply(original,this,args);try{if(result===true&&this.record?.frame===args[1]){counters.successfulCommits++;const moon=lastMoon?.frame===args[1]&&lastMoon.writeId>lastBoundMoonWrite?lastMoon:null;if(moon)lastBoundMoonWrite=moon.writeId;commitWitness=committed(this,args[1],moon);const r=this.record.frame.raster,m=commitWitness.meta,key=[!!r.diffusePhysicalLinear,r.diffusePresentationGain??1,m?.restoringOmission??false].join(':');if(key!==lastTransitionKey){if(committedTransitions.length<1024)committedTransitions.push({rt:now(),utc:w.Date.now(),recordId:id(this.record),frameId:id(this.record.frame),commitSerial:counters.successfulCommits,rawPresent:!!r.diffusePhysicalLinear,rawUtcMs:r.diffuseUtcMs??m?.diffuseUtcMs??null,gain:r.diffusePresentationGain??1,restoringOmission:!!m?.restoringOmission});else counters.errors.push('committed transition record overflow');lastTransitionKey=key;}}else counters.refusedCommits++;}catch(e){counters.errors.push(String(e.message));}return result;};
  methods.add(wrapper);owner.commit=wrapper;
 });
 instrument('SalahMoonDetail',owner=>{
  if(typeof owner.compose!=='function'||methods.has(owner.compose))return;
  const original=owner.compose;
  const wrapper=function(...args){let before;try{before=this.state?.renders;}catch(e){counters.errors.push(String(e.message));}const result=Reflect.apply(original,this,args);try{const after=this.state;if(after?.renders>before&&after.visible){counters.moonWrites++;lastMoon={frame:args[0],writeId:counters.moonWrites,cloudGain:args[2]?.gain??1,diffuseGain:args[0]?.raster?.diffusePresentationGain??1,renders:after.renders,at:now()};}}catch(e){counters.errors.push(String(e.message));}return result;};
  methods.add(wrapper);owner.compose=wrapper;
 });
 function points(array,width,height,channels,locations){
  if(!array||!Number.isInteger(width)||!Number.isInteger(height)||array.length!==width*height*channels)return null;
  return locations.map(([x,y])=>{const px=Math.max(0,Math.min(width-1,Math.round(x))),py=Math.max(0,Math.min(height-1,Math.round(y))),offset=(py*width+px)*channels;return {x:px,y:py,values:Array.from(array.subarray?array.subarray(offset,offset+channels):array.slice(offset,offset+channels),number)};});
 }
 function gasPoints(endpoint,width,height,locations,linear=null){
  if(linear??endpoint?.gasLinear)return points(linear??endpoint.gasLinear,width,height,3,locations);
  const samples=points(endpoint?.gasRGBA,width,height,4,locations),exposure=endpoint?.exposure;
  if(!samples||!(exposure>0))return null;
  // Exact nativeInverseCode scalar arithmetic, applied only to 27 channels.
  return samples.map(p=>({x:p.x,y:p.y,values:p.values.slice(0,3).map(code=>{const s=code/255,l=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;return -Math.log1p(-Math.min(1-1/131072,l))/exposure;})}));
 }
 function encodePoints(samples,exposure){
  if(!samples||!(exposure>0))return null;
  // Bounded diagnostic encoding, not a pixel capture. The registered control
  // compares this exact leaf arithmetic with the authored native encoder.
  return samples.map(p=>({x:p.x,y:p.y,values:[...p.values.map(v=>{const l=-Math.expm1(-exposure*Math.max(0,v));return Math.round(255*(l<=.0031308?12.92*l:1.055*l**(1/2.4)-.055));}),255]}));
 }
 function canvasPoints(canvas,locations){
  if(!canvas||!(canvas.width>0&&canvas.height>0))return null;
  try{return locations.map(([x,y])=>{x=Math.max(0,Math.min(canvas.width-1,Math.round(x)));y=Math.max(0,Math.min(canvas.height-1,Math.round(y)));return {x,y,rgba:Array.from(canvas.getContext('2d').getImageData(x,y,1,1).data)};});}catch(e){return {unavailable:String(e.message)};}
 }
 function partialMoon(surface){
  if(!surface||surface.width>2048||surface.height>2048)return null;
  try{const context=surface.getContext('2d'),width=surface.width,height=surface.height;
   for(const fraction of [.5,.25,.75]){const y=Math.floor(height*fraction),row=context.getImageData(0,y,width,1).data;for(let x=0;x<width;x++){const alpha=row[4*x+3];if(alpha>0&&alpha<255)return {x,y,alpha,width,height};}}
  }catch(e){return {unavailable:String(e.message)};}return null;
 }
 function sample({consumeTransitions=false}={}){
  const started=now(),owner=w.SalahSkyDisplay,record=owner?.record,frame=record?.frame,raster=frame?.raster,witness=commitWitness?.record===record?commitWitness:null,meta=witness?.meta,state=owner?.state;
  const result={schema:'r002f-committed-components/1',rt:started,utc:w.Date.now(),visibility:w.document?.visibilityState??'unknown',displayed:null,pair:null,diffuse:null,consumers:{},pending:null,timing:null,capabilities:structuredClone(telemetry)};
  if(record&&raster){
   const width=raster.width,height=raster.height,locations=[[.1,.15],[.5,.15],[.9,.15],[.1,.5],[.5,.5],[.9,.5],[.1,.85],[.5,.85],[.9,.85]].map(([x,y])=>[x*(width-1),y*(height-1)]);
   const stellar=record.stellar??null,sources=Array.isArray(stellar?.sources)?stellar.sources:Array.isArray(frame.sources)?frame.sources:[],bounded=sources.slice(0,512);
   const sourceId=s=>s?.id??s?.hygId??s?.hip??null;
   if(!selection){const candidates=bounded.filter(s=>sourceId(s)!==null&&Number.isFinite(s.x)&&Number.isFinite(s.y)&&s.x>=0&&s.x<width&&s.y>=0&&s.y<height).sort((a,b)=>(a.vmag??99)-(b.vmag??99));const faint=candidates.filter(s=>s.vmag>=5).at(-1);selection=[candidates[0],candidates[Math.min(1,candidates.length-1)],faint].filter(Boolean).filter((s,i,a)=>a.findIndex(x=>sourceId(x)===sourceId(s))===i).map(s=>sourceId(s));if(!selection.length)selection=null;}
   const selected=(selection??[]).map(key=>{const s=bounded.find(x=>sourceId(x)===key);return s?{id:key,...copy(s,['vmag','x','y','altDeg','azDeg']),stellar:points(raster.stellarLinear,width,height,3,[[s.x,s.y],[s.x+1,s.y],[s.x,s.y+1]])}:{id:key,missing:true};});
   const endpoint=record.endpoint,gas=endpoint?.gasLinear??endpoint?.gasRGBA??ownData(raster,'skyBackgroundLinear')??ownData(raster,'backgroundLinear')??ownData(raster,'gasRGBA'),gasChannels=gas===endpoint?.gasRGBA||gas===ownData(raster,'gasRGBA')?4:3;
   const sampledGas=gasPoints(endpoint,width,height,locations),intent=witness?.intent,rawTarget=witness?.target,targetPoints=rawTarget&&gasPoints(rawTarget.endpoint,width,height,locations,rawTarget.linear),gasRGBA=frame.atmosphereRGBA??ownData(raster,'gasRGBA');
   const paintedCanvas=w.document?.querySelector(record.lane==='refined'?'.real-sky-canvas':'.real-sky-preview');
   result.displayed={recordId:id(record),frameId:id(frame),commitSerial:commitWitness?.record===record?commitWitness.serial:null,successfulCommitObserved:commitWitness?.record===record&&commitWitness.frame===frame,at:number(record.at),lane:record.lane,epoch:meta?.epoch??frame.nativeDisplay?.epoch??null,revision:meta?.revision??frame.nativeDisplay?.revision??null,
    logicalIdentity:record.job?.native?.identity??null,stellarIdentity:stellar?.identity??null,stellarKind:stellar?.kind??null,stellarUtcMs:number(stellar?.utcMs??record.stellarUtcMs),gasOriginUtcMs:number(endpoint?.utcMs),gasTargetUtcMs:number(intent?.to?.utcMs??meta?.gasTargetUtcMs??endpoint?.utcMs),weight:number(intent?.weight??meta?.weight??1),waitingForAtmosphere:!!meta?.waiting,exposure:number(endpoint?.exposure),
    gasIntent:intent?{...copy(intent,['epoch','revision','serial','sequence','weight','kind','reason']),fromUtcMs:number(intent.from?.utcMs),toUtcMs:number(intent.to?.utcMs),elapsedMs:number(intent.elapsed),preparedAtMs:number(intent.at)}:copy(frame.nativeDisplay?.gasIntent,['epoch','revision','serial','sequence','fromUtcMs','toUtcMs','elapsedMs','weight','preparedAtMs','kind','reason']),gasProgress:copy(state?.gasProgress,['serial','committedWeight','committedElapsedMs','committedAtMs','pendingWeight','completed']),
    gasConvergenceTarget:rawTarget?{binding:rawTarget.bound?'successful-commit':'unbound-terminal-target',endpointId:id(rawTarget.endpoint),kind:rawTarget.kind,utcMs:number(rawTarget.endpoint.utcMs),exposure:number(rawTarget.endpoint.exposure),linearPoints:targetPoints,encodedPoints:encodePoints(targetPoints,rawTarget.endpoint.exposure)}:null,
    gasEncoded:{source:gasRGBA?'actual-produced-buffer':'derived-from-committed-linear',points:gasRGBA?points(gasRGBA,width,height,4,locations):encodePoints(sampledGas,endpoint?.exposure)},
    sourceSelection:{limit:512,available:sources.length,ids:selection??[],fainterRegisteredObserved:selected.some(x=>x.vmag>=5)&&(stellar?.quality??meta?.stellarQuality??frame.nativeDisplay?.stellarQuality)==='registered-catalogue-direct-stars'},sources:selected,
    stellarQuality:stellar?.quality??meta?.stellarQuality??null,atmosphere:copy(record.atmosphere,['elevationM','aerosolTau550','cloudTransmission','cloudGlowCdM2','lightPollutionCdM2']),stellarAtmosphere:copy(stellar?.atmosphere??meta?.stellarAtmosphere??ownData(raster,'atmosphere'),['elevationM','aerosolTau550','cloudTransmission','cloudGlowCdM2','lightPollutionCdM2']),
    paintedPixels:canvasPoints(paintedCanvas,locations),planes:{gas:{id:id(gas),type:gas?.constructor?.name??null,channels:3,sourceChannels:gasChannels,points:sampledGas},stellar:{id:id(stellar?.linear??raster.stellarLinear),points:points(stellar?.linear??raster.stellarLinear,width,height,3,locations)},diffuse:{id:id(raster.diffusePhysicalLinear),points:points(raster.diffusePhysicalLinear,width,height,3,locations)},encoded:{id:id(frame.rgba??raster.encodedRGBA),points:points(frame.rgba??raster.encodedRGBA,width,height,4,locations)}}};
   const pair=owner.pairRecord,css=w.document?.querySelector('.c')?.style.getPropertyValue('--native-sun-cloud-mask')??'';
   if(pair){const gain=pair.gain??1,mask=pair.resource?.mask??'',clear=pair.resource?.image===null;
    const expected=gain<=0||clear?'linear-gradient(#fff,#fff)':gain>=1?mask:`linear-gradient(rgba(255,255,255,${1-gain}),rgba(255,255,255,${1-gain})),${mask}`;
    result.pair={id:id(pair),resourceId:id(pair.resource),cloudId:id(pair.cloudRGBA),capturedAt:number(pair.capturedAt),deadline:number(pair.deadline??state?.pairDeadline),heldAt:number(state?.pairHeldAt),gain:number(gain),mode:pair.gainMode??null,base:copy(pair.cloudStats,['maxCloudAlpha','meanCloudAlpha']),sun:{present:!!css,matchesCommittedGain:css===expected,clear,cssBytes:css.length},cloudRows:pair.cloudRGBA.length/(width*4),points:points(pair.cloudRGBA,width,pair.cloudRGBA.length/(width*4),4,locations.filter(([,y])=>y<pair.cloudRGBA.length/(width*4)))};
   }
   result.diffuse={rawId:id(raster.diffusePhysicalLinear),rawPresent:!!raster.diffusePhysicalLinear,utcMs:number(raster.diffuseUtcMs??frame.nativeDisplay?.diffuseUtcMs??meta?.diffuseUtcMs),gain:number(raster.diffusePresentationGain??1),returning:!!state?.diffuseReturning,restoringOmission:!!meta?.restoringOmission,latestProducer:{rawId:id(owner.latestProducer?.diffusePhysicalLinear),utcMs:number(owner.latestProducer?.diffuseUtcMs),points:points(owner.latestProducer?.diffusePhysicalLinear,width,height,3,locations)}};
   const detail=w.SalahMoonDetail?.state,moon=w.SalahMoonRuntime?.observe?.(),moonCanvas=w.document?.querySelector('.moon-detail-canvas'),partial=partialMoon(moon?.current?moon.surface:null),moonInput=commitWitness?.record===record?commitWitness.moon:null;
   result.consumers.moon={visible:detail?.visible===true,current:moon?.current===true,partialCoverage:partial,inputObserved:!!moonInput,cloudGain:moonInput?.cloudGain??null,diffuseGain:moonInput?.diffuseGain??null,renders:detail?.renders??null,pixels:canvasPoints(moonCanvas,partial?[[partial.x/partial.width*moonCanvas?.width,partial.y/partial.height*moonCanvas?.height]]:[[0,0]])};
   const scint=record.lane==='refined'?w.SalahRealSky?.scintillation:w.SalahSkyPreview?.scintillation,bright=bounded.find(x=>String(sourceId(x))===String(scint?.brightest?.id)),canvas=w.document?.querySelector(record.lane==='refined'?'.real-sky-canvas':'.real-sky-preview');
   result.consumers.scintillation={...copy(scint,['active','reason','applications','restores','sample','lastApplyMs','maxApplyMs','cadenceMs']),brightest:copy(scint?.brightest,['id','vmag','factor','pixelDelta']),pixels:bright?canvasPoints(canvas,[[bright.x,bright.y],[bright.x+1,bright.y],[bright.x,bright.y+1]]):null,gainInput:'not independently exposed; actual patch pixels and committed gains retained for paired review'};
  }
  result.pending={readyFrameId:id(owner?.ready),targetFrameId:id(owner?.target?.frame),targetUtcMs:number(owner?.target?.endpoint?.utcMs),epoch:state?.epoch??null,revision:state?.revision??null,phase:state?.phase??null,preparationFailure:state?.preparationFailure??null};
  result.timing={lightJoin:state?.lightJoin??null,gasOperator:state?.gasOperator??null,worker:state?.worker??null};
  const durationMs=now()-started;counters.observerCalls++;counters.observerMs+=durationMs;counters.maxObserverMs=Math.max(counters.maxObserverMs,durationMs);result.acquisitionMs=durationMs;result.committedTransitions=consumeTransitions?committedTransitions.splice(0):[...committedTransitions];result.instrument={...counters,errors:[...counters.errors]};return result;
 }
 return {sample(options){try{return sample(options);}catch(error){counters.errors.push(String(error.message));return {schema:'r002f-committed-components/1',rt:now(),utc:w.Date.now(),displayed:null,acquisitionMs:0,instrument:{...counters,errors:[...counters.errors]},readbackError:String(error.message)};}},begin(){selection=null;committedTransitions.length=0;lastTransitionKey=null;},telemetry};
}
function validatePresentationTrace(trace,spec){
 const missing=[],failures=[],samples=trace?.components??[],finite=x=>typeof x==='number'&&Number.isFinite(x),eq=(a,b)=>Math.abs(a-b)<=1e-9;
 const fail=message=>failures.push(message),need=(condition,message)=>{if(!condition)missing.push(message);};
 need(trace?.nativeFrameClock===true,'native frame clock is unverified');need(samples.length>=4,'successful-display component acquisition is absent or too short');
 const frames=trace?.frames??[];need(frames.length>=4,'native per-frame acquisitions are absent');need(frames.every(f=>finite(f.cloudAlpha)&&f.cloudAlpha>=0&&finite(f.cloudPixels)&&f.cloudPixels>=0),'per-frame cloud alpha readback is incomplete');need(finite(trace?.captureStartRt)&&finite(trace?.captureEndRt)&&trace.captureEndRt-trace.captureStartRt>=(spec.minimumSpanMs??0),'declared segment capture span is incomplete');
 const scopedEvents=eventsWithinCapture(trace),hiddenBetween=(a,b)=>!!spec.visibility&&scopedEvents.some(e=>e.kind==='visibilitychange'&&e.trusted&&e.state==='hidden'&&e.rt>=a&&e.rt<=b);
 need(samples.length&&samples[0].rt-trace.captureStartRt<=250&&trace.captureEndRt-samples.at(-1).rt<=250,'component acquisition does not cover the capture boundaries');
 const gaps=samples.slice(1).map((s,i)=>({ms:s.rt-samples[i].rt,hidden:hiddenBetween(samples[i].rt,s.rt)}));
 const visibleGaps=gaps.filter(x=>!x.hidden).map(x=>x.ms);need(visibleGaps.every(g=>g>0&&g<=1000/spec.minComponentFps),'native component sampling cadence is incomplete');
 const frameGaps=frames.slice(1).map((f,i)=>({ms:f.rt-frames[i].rt,hidden:hiddenBetween(frames[i].rt,f.rt)})).filter(g=>!g.hidden).map(g=>g.ms);need(frameGaps.every(g=>g>0&&g<=250),'native pixel/header acquisition cadence is incomplete');
 const displayed=samples.filter(s=>s.displayed?.successfulCommitObserved===true&&finite(s.displayed.at)&&s.displayed.commitSerial!==null);
 need(displayed.length===samples.length&&samples.length>0,'component record lacks a witnessed successful owner commit');
 for(const s of displayed){const d=s.displayed;
  if(s.schema!=='r002f-committed-components/1'||!finite(d.epoch)||!finite(d.revision)||!finite(d.stellarUtcMs)||!finite(d.gasOriginUtcMs)||!finite(d.recordId)||!finite(d.frameId)||d.at>s.rt)fail('displayed component provenance is missing or forged');
  if(s.instrument?.errors?.length)need(false,'component observer reported an unavailable owner or readback');
  if(s.capabilities?.cpu?.supported===true&&!s.capabilities.cpu.source)fail('CPU capability claims have no actual source');
  if(!finite(s.acquisitionMs)||s.acquisitionMs<0)fail('observer overhead is not an observed nonnegative duration');
  if(s.pair&&s.pair.sun?.matchesCommittedGain!==true)fail('Sun mask does not match the actual committed cloud gain');
  const moon=s.consumers?.moon;if(moon?.inputObserved&&(!eq(moon.cloudGain,s.pair?.gain??1)||!eq(moon.diffuseGain,s.diffuse?.gain??1)))fail('Moon composition input disagrees with committed component gains');
  const intent=d.gasIntent;if(intent&&(intent.epoch!==d.epoch||intent.revision!==d.revision||intent.weight!==d.weight))fail('gas intention is not bound to the committed frame tuple');
  if(intent&&d.gasProgress?.serial===intent.serial&&!eq(d.gasProgress.committedWeight,intent.weight))fail('committed gas progress disagrees with the successful displayed intention');
 }
 const hits=trace?.injectionHits??{};
 for(const [flag,key]of [['decode','decode-delay'],['decodeFailure','decode-failure'],['prepare','prepare-delay'],['prepareFailure','prepare-failure'],['atmosphere','atmosphere-delay']])if(spec[flag])need((hits[key]??0)>0,'named '+key+' injection was not observed in this segment');
 if(spec.visibility)need(lifecycleEvidenceForCapture(trace,spec.lifecycleRoute??'visibility').ok,'genuine hide/return visibility is missing');
 if(spec.pair){
  const held=displayed.filter(s=>s.pair&&finite(s.pair.deadline));need(held.length>=2,'original held-pair deadline was not observed');
  need(held.every(s=>finite(s.pair.resourceId)&&finite(s.pair.cloudId)&&finite(s.pair.capturedAt)),'held-pair resource and cloud capture identity are absent');
  const groups=new Map();for(const s of held){const key=s.pair.resourceId+':'+s.pair.cloudId;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(s);}
  for(const group of groups.values()){const deadline=group[0].pair.deadline;for(const [i,s]of group.entries()){if(!eq(s.pair.capturedAt,group[0].pair.capturedAt))fail('held-pair original capture was renewed');if(!eq(s.pair.deadline,deadline)||s.pair.deadline>s.pair.capturedAt+5000)fail('held-pair original deadline was renewed');if(s.rt>=deadline&&s.pair.gain!==0)fail('held cloud contribution remained beyond its original deadline');if(i&&s.pair.gain>group[i-1].pair.gain+1e-9)fail('held-pair withdrawal increased before fresh recovery');}}
  need(held.some(s=>s.pair.gain===0),'exact clear at the original held deadline was not captured');
  if(!spec.reduced)need(held.some(s=>s.pair.gain>0&&s.pair.gain<1),'bounded withdrawal had no observed intermediate contribution');
  const lastClear=held.find(s=>s.pair.gain===0),recovery=lastClear&&displayed.filter(s=>s.rt>lastClear.rt&&s.pair?.capturedAt>lastClear.pair.capturedAt);
  need(recovery?.some(s=>s.pair.gain===1),'fresh pair recovery was not observed to completion');
  if(!spec.reduced&&recovery?.length)need(recovery.some(s=>s.pair.gain>0&&s.pair.gain<1),'fresh pair recovery had no committed intermediate contribution');
 }
 const serialize=x=>JSON.stringify(x);
 if(spec.stellar){
  const available=displayed.filter(s=>s.displayed.sources?.length&&s.displayed.sources.every(x=>!x.missing&&x.stellar));need(available.length>=2,'fixed actual stellar sources and plane samples are unavailable');
  need(available.every(s=>typeof s.displayed.stellarIdentity==='string'&&s.displayed.stellarIdentity.length>0&&typeof s.displayed.stellarKind==='string'),'actual committed stellar identity and producer kind are unavailable');
  need(available.some(s=>s.displayed.sourceSelection?.fainterRegisteredObserved),'a fainter registered source was not observed');
  const first=available[0];need(first&&available.some(s=>s.displayed.stellarUtcMs>first.displayed.stellarUtcMs&&s.displayed.sources.some((x,i)=>x.id===first.displayed.sources[i]?.id&&(x.x!==first.displayed.sources[i].x||x.y!==first.displayed.sources[i].y))&&serialize(s.displayed.sources.map(x=>x.stellar))!==serialize(first.displayed.sources.map(x=>x.stellar))),'timestamp-only stellar change is insufficient: actual position and plane samples must advance');
 }
 if(spec.gas){
  const transition=displayed.filter(s=>s.displayed.gasIntent&&s.displayed.gasIntent.fromUtcMs!==s.displayed.gasIntent.toUtcMs);need(transition.length>=3,'flat-endpoint gas intent observations are absent');
  const intermediate=transition.filter(s=>s.displayed.weight>0&&s.displayed.weight<1);need(intermediate.length>=2,'nontrivial committed gas progression was not captured');
  const a=intermediate[0];need(a&&intermediate.some(s=>s.displayed.weight!==a.displayed.weight&&serialize(s.displayed.planes.gas.points)!==serialize(a.displayed.planes.gas.points)&&serialize(s.displayed.planes.encoded.points)!==serialize(a.displayed.planes.encoded.points)),'gas progression requires changing actual gas and encoded samples');
  const terminal=transition.filter(s=>s.displayed.weight===1);need(terminal.length>0,'gas progression did not converge on the exact target');
  const observedPoints=p=>Array.isArray(p)&&p.length>0&&p.every(x=>finite(x.x)&&finite(x.y)&&Array.isArray(x.values)&&x.values.length>0&&x.values.every(finite));
  for(const s of terminal){const d=s.displayed,t=d.gasConvergenceTarget,actual=d.planes?.gas?.points,encoded=d.gasEncoded;
   const observed=t?.binding==='successful-commit'&&finite(t.endpointId)&&finite(t.utcMs)&&finite(t.exposure)&&['raw-terminal-numerical','interpolator-endpoint'].includes(t.kind)&&observedPoints(t.linearPoints)&&observedPoints(t.encodedPoints)&&observedPoints(actual)&&observedPoints(encoded?.points)&&['actual-produced-buffer','derived-from-committed-linear'].includes(encoded?.source);
   need(observed,'exact committed terminal gas target and encoding observations are absent');
   if(observed&&(d.exposure!==t.exposure||t.utcMs!==d.gasIntent.toUtcMs||t.utcMs!==d.gasTargetUtcMs||serialize(actual)!==serialize(t.linearPoints)||serialize(encoded.points)!==serialize(t.encodedPoints)))fail('terminal gas or encoding differs from its exact acknowledged target');
  }
  const groups=new Map();for(const s of transition){const key=[s.displayed.epoch,s.displayed.revision,s.displayed.gasIntent.serial].join(':');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(s);}
  for(const g of groups.values())for(let i=1;i<g.length;i++)if(g[i].displayed.weight<g[i-1].displayed.weight)fail('committed gas progression regressed or restarted');
 }
 if(spec.diffuse){
  const omission=displayed.find(s=>s.diffuse?.restoringOmission&&s.diffuse.rawPresent===false)??samples.flatMap(s=>s.committedTransitions??[]).find(e=>e.commitSerial>0&&e.restoringOmission&&e.rawPresent===false);need(omission,'actually committed restoring diffuse omission was not observed');
  const returning=displayed.filter(s=>s.diffuse?.rawPresent&&s.diffuse.gain>=0&&s.diffuse.gain<=1&&(!omission||s.rt>omission.rt));need(returning.length>=3,'current raw diffuse return samples are absent');
  if(!spec.reduced)need(returning.some(s=>s.diffuse.gain===0)||samples.some(s=>s.committedTransitions?.some(e=>e.rawPresent&&e.gain===0&&e.commitSerial>0)),'return did not begin from the committed omitted contribution');
  if(!spec.reduced)need(returning.some(s=>s.diffuse.gain>0&&s.diffuse.gain<1),'same-weather diffuse return lacks intermediate committed contribution');
  need(returning.some(s=>s.diffuse.gain===1&&!s.diffuse.returning),'diffuse return did not settle at one');
  for(const [i,s]of returning.entries()){if(!finite(s.diffuse.utcMs))fail('raw diffuse producer UTC is absent');const latest=s.diffuse.latestProducer;if(s.diffuse.gain<1&&latest?.rawId&&(s.diffuse.utcMs!==latest.utcMs||serialize(s.displayed.planes.diffuse.points)!==serialize(latest.points)))fail('returning diffuse does not carry the current raw producer samples and UTC');if(i&&s.diffuse.gain<returning[i-1].diffuse.gain&&!spec.interrupted)fail('committed diffuse gain regressed or revived an old partial phase');}
  if(spec.interrupted)need((trace.presentationMarkers??[]).some(x=>x.kind==='interrupt-at-committed-gain'&&x.gain>0&&x.gain<1),'interruption did not occur at an observed intermediate committed gain');
 }
 if(spec.cold){need(trace?.freshContext===true,'cold control did not use a fresh nested context');if(displayed.some(s=>s.diffuse?.restoringOmission))fail('cold control was relabeled restoration evidence');}
 if(spec.nightConsumers){const active=displayed.filter(s=>spec.reduced?true:(spec.diffuse?s.diffuse?.gain:s.pair?.gain)>0&&(spec.diffuse?s.diffuse?.gain:s.pair?.gain)<1);
  need(active.some(s=>s.consumers?.moon?.visible&&s.consumers.moon.current&&s.consumers.moon.inputObserved&&s.consumers.moon.partialCoverage?.alpha>0&&s.consumers.moon.partialCoverage.alpha<255&&Array.isArray(s.consumers.moon.pixels)),'partial lunar edge during intermediate contribution was not observed');
  if(spec.reduced)need(active.some(s=>s.consumers?.scintillation?.active===false&&s.consumers.scintillation.reason==='reduced-motion'),'actual reduced-motion scintillation withdrawal was not observed');else need(active.some(s=>s.consumers?.scintillation?.active===true&&Array.isArray(s.consumers.scintillation.pixels)),'active scintillation patch during intermediate contribution was not observed');
 }
 if(spec.unavailable){need(displayed.some(s=>s.pending?.preparationFailure||['fallback','failed','unavailable'].includes(s.timing?.worker?.mode)),'preparation unavailable did not expose actual bounded failure/fallback state');for(const s of displayed)if(s.utc-s.displayed.gasOriginUtcMs>30000)fail('unavailable preparation retained gas beyond its original source-age bound');}
 if(spec.particles){need(trace?.particlePreColumns?.length>0,'pre-trial particle columns were absent');need(trace?.particlePostColumns?.length>0,'new completed particle columns were absent');need(serialize(trace.particlePreColumns)!==serialize(trace.particlePostColumns),'particle profile did not differ from its older held-pair control');}
 const sorted=[...visibleGaps].sort((a,b)=>a-b),status=failures.length?'FAIL':missing.length?'NOT RUN':'CAPTURED';
 return {status,reason:[...new Set([...failures,...missing])].join('; ')||null,failures:[...new Set(failures)],missing:[...new Set(missing)],metrics:{samples:samples.length,committedSamples:displayed.length,maxNativeComponentGapMs:sorted.at(-1)??null,p50NativeComponentGapMs:sorted[Math.floor(sorted.length*.5)]??null,p95NativeComponentGapMs:sorted[Math.floor(sorted.length*.95)]??null,maxNativeFrameGapMs:Math.max(0,...frameGaps),observerTotalMs:samples.reduce((n,s)=>n+(s.acquisitionMs??0),0),observerMaxMs:Math.max(0,...samples.map(s=>s.acquisitionMs??0))},acceptance:'NOT RUN; native physical and experiential judgements remain separate'};
}
async function recordPresentationSegment(s,spec,operation){
 const cropStart=s.results.componentCrops?.length??0;s.activePresentationSpec=spec;const receipt={id:spec.id,spec,status:'NOT RUN',acceptance:'NOT RUN'};(s.results.presentationSegments??=[]).push(receipt);
 try{const trace=await operation();Object.assign(receipt,validatePresentationTrace(trace,spec));receipt.crops=(s.results.componentCrops??[]).slice(cropStart);if(spec.nightConsumers){const key=spec.diffuse?'diffuse':'cloud',valid=receipt.crops.some(c=>c.moon&&(spec.reduced||c.patch&&c.beforeGains[key]>0&&c.beforeGains[key]<1&&c.afterGains[key]>0&&c.afterGains[key]<1));if(!valid&&receipt.status!=='FAIL'){receipt.status='NOT RUN';receipt.reason=(receipt.reason?receipt.reason+'; ':'')+'required lunar/patch crop interval was not captured';}}}
 catch(error){receipt.status=error instanceof NotRun||timedOut(error)?'NOT RUN':'FAIL';receipt.reason=String(error.message);}
 s.activePresentationSpec=null;
 if(s.out){const file='segment-'+spec.id+'-receipt.json';writeJSON(path.join(s.out,file),receipt);s.results.artifacts.push({kind:'presentation-segment-receipt',file,sha256:await hashFile(path.join(s.out,file))});}
 if(receipt.status==='FAIL')requirePresentationSegments(s);
 return receipt;
}
function requirePresentationSegments(s){
 const expected=presentationSegments(s.cell),actual=s.results.presentationSegments??[];
 for(const spec of expected)if(!actual.some(x=>x.id===spec.id))actual.push({id:spec.id,spec,status:'NOT RUN',reason:'segment was not attempted',acceptance:'NOT RUN'});
 s.results.presentationSegments=actual;
 const combined=combineStages(s.cell,actual.map(x=>({stage:x.id,outcome:{status:x.status,reason:x.reason}})));
 if(combined.status==='FAIL')throw Error('presentation component segment failure: '+combined.reason);
 if(actual.some(x=>x.status!=='CAPTURED'))throw new NotRun('presentation component coverage incomplete: '+actual.filter(x=>x.status!=='CAPTURED').map(x=>x.id+': '+x.reason).join('; '));
 return {status:'CAPTURED'};
}

// Browser implementation below is only reached in an explicitly invoked child.
// It is never reached by --plan or the registered offline test population.

function solarDecodeSites(root){
 return ['/index.html','/real-sky/native-sky.js'].map(pathname=>{
  const lines=fs.readFileSync(path.join(root,pathname.slice(1)),'utf8').split(/\r?\n/);
  const owners=lines.flatMap((text,i)=>text==='class NativeSolarMaskPublication{'?[i]:[]);
  if(owners.length!==1)throw new NotRun('unique solar-mask owner was not found in '+pathname);
  const end=lines.indexOf('}',owners[0]+1);
  const sites=lines.slice(owners[0]+1,end).flatMap((text,i)=>/^\s+image\.decode\(\)\.then\(/.test(text)?[owners[0]+i+2]:[]);
  if(end<0||sites.length!==1)throw new NotRun('unique solar-mask decode callsite was not found in '+pathname);
  return {pathname,line:sites[0]};
 });
}

function isSolarDecodeCall(stack,origin,sites){
 if(typeof stack!=='string')return false;
 const frames=stack.split(/\r?\n/);
 // WebKit reports "publish@URL:line:column"; V8 includes the owner in
 // "at NativeSolarMaskPublication.publish (URL:line:column)".
 const caller=frames[frames[0]==='Error'?2:1]??'';
 const frame=/^(?:NativeSolarMaskPublication\.)?publish@(https?:\/\/.+):(\d+):\d+$/.exec(caller)
  ?? /^\s*at (?:NativeSolarMaskPublication\.)?publish \((https?:\/\/.+):(\d+):\d+\)\s*$/.exec(caller);
 if(!frame)return false;
 let source;
 try{source=new URL(frame[1]);}catch{return false;}
 return source.origin===origin&&sites.some(site=>site.pathname===source.pathname&&site.line===Number(frame[2]));
}

function browserPreload({utcMs,cellId,componentReaderSource=null,workerSelectorSource=null,solarDecodeMatcherSource=null,decodeSites=[]}){
 // Fixture UTC has a separately logged offset. Frame timestamps, performance,
 // rAF, timers and CSS animations remain the browser's native implementations.
 const RealDate=Date,nativeDateNow=Date.now.bind(Date),nativeRAF=requestAnimationFrame,nativePerformanceNow=performance.now;
 let offset=utcMs-nativeDateNow();const nativeAt=()=>performance.timeOrigin+performance.now();
 function FixtureDate(...args){if(new.target)return Reflect.construct(RealDate,args.length?args:[nativeDateNow()+offset],new.target);return new RealDate(nativeDateNow()+offset).toString();}
 Object.setPrototypeOf(FixtureDate,RealDate);FixtureDate.prototype=RealDate.prototype;FixtureDate.now=()=>nativeDateNow()+offset;window.Date=FixtureDate;
 const state={cellId,clock:'native-rAF-performance-timers; independent fixture UTC offset',events:[],frames:[],polls:[],details:[],captureId:null,captureSerial:0,captureStartNativeAt:null,captureEndNativeAt:null,faultHits:0,decodeHits:0,prepareHits:0,capturing:false,dropped:0,marker:'BOOT',sequence:0,restore:0,fixtureJumps:[],decodeUntil:0,prepareDelayMs:0,prepareUnavailable:false,atmosphereDelayMs:0,decodeFailureUntil:0,injectionHits:{},components:[],presentationMarkers:[],optionalFault:false,scriptId:Math.random().toString(16).slice(2)};
 const MAX=24000;
 const solarDecodeMatcher=solarDecodeMatcherSource?(0,eval)(' ('+solarDecodeMatcherSource+')'):null;
 const probe=componentReaderSource?(0,eval)(' ('+componentReaderSource+')')(window):null,selectWorker=workerSelectorSource?(0,eval)(' ('+workerSelectorSource+')'):null;let componentAt=-Infinity;
 const push=(where,value)=>{if(where.length<MAX)where.push(value);else state.dropped++;};
 const read=expression=>{try{return window.eval(expression);}catch{return null;}};
 const card=()=>document.querySelector('.c');
 let lastMask=null,maskToken={kind:'absent',length:0,fingerprint:null};
 const maskSummary=c=>{const value=c?.style.getPropertyValue('--native-sun-cloud-mask')||'';if(value!==lastMask){lastMask=value;let h=2166136261;for(let i=0;i<value.length;i++)h=Math.imul(h^value.charCodeAt(i),16777619)>>>0;maskToken={kind:value?'present':'absent',length:value.length,fingerprint:h.toString(16)};}return maskToken;};
 const cloudAlpha=()=>{const canvas=document.querySelector('.cloudcanvas');if(!canvas)return {cloudPixels:null,cloudAlpha:null};try{const data=canvas.getContext('2d').getImageData(0,0,canvas.width,canvas.height).data;let count=0,sum=0;for(let i=3;i<data.length;i+=4){if(data[i])count++;sum+=data[i];}return {cloudPixels:count,cloudAlpha:sum/Math.max(1,data.length/4)};}catch{return {cloudPixels:-1,cloudAlpha:null};}};
 const basic=()=>{const c=card(),wi=document.querySelector('#wi'),wt=document.querySelector('#wt');return {rt:performance.now(),nativeAt:nativeAt(),captureId:state.captureId,utc:Date.now(),scriptId:state.scriptId,marker:state.marker,sequence:state.sequence,restore:state.restore,visibility:document.visibilityState,selected:read('!!selectedWeather()'),temperature:wt?.textContent??null,condition:wi?.title??null,aria:wi?.getAttribute('aria-label')??null,precip:c?.dataset.precip??null,lightning:c?.dataset.lightning??null,sunMask:maskSummary(c),faultHits:state.faultHits};};
 const event=(kind,e)=>{push(state.events,{kind,rt:performance.now(),nativeAt:nativeAt(),captureId:state.captureId,utc:Date.now(),state:document.visibilityState,persisted:e?.persisted??null,trusted:e?.isTrusted===true,scriptId:state.scriptId});};
 let badge;
 const paintMarker=()=>{if(!badge&&document.body){badge=document.createElement('div');badge.id='r002f-frame-marker';badge.style.cssText='position:fixed;left:0;bottom:0;width:100%;height:28px;z-index:2147483647;background:#101010;color:#fff;font:11px monospace;white-space:pre;pointer-events:none;';document.body.appendChild(badge);}if(badge)badge.textContent=`${cellId} ${state.marker} ${state.restore}:${state.sequence} ${performance.now().toFixed(1)}\n${state.scriptId}`;};
 document.addEventListener('visibilitychange',e=>{event('visibilitychange',e);if(document.visibilityState==='hidden'){state.marker='PRE_HIDE';paintMarker();}else{state.restore++;state.marker='RESTORE_ENTER';paintMarker();setTimeout(()=>{state.marker='RESTORE_EXIT';paintMarker();push(state.events,{kind:'restore-listeners-returned',...basic(),trusted:e.isTrusted===true});},0);}},{capture:true});
 window.addEventListener('pagehide',e=>{event('pagehide',e);try{sessionStorage.setItem('r002f-lifecycle',JSON.stringify(state.events));}catch{}},{capture:true});
 window.addEventListener('pageshow',e=>{event('pageshow',e);state.restore++;state.marker='RESTORE_ENTER';paintMarker();setTimeout(()=>{state.marker='RESTORE_EXIT';paintMarker();push(state.events,{kind:'restore-listeners-returned',...basic(),trusted:e.isTrusted===true});},0);},{capture:true});
 try{const prior=JSON.parse(sessionStorage.getItem('r002f-lifecycle')||'[]');if(Array.isArray(prior))state.events.push(...prior.slice(-100));const windowRecord=JSON.parse(sessionStorage.getItem('r002f-capture-window')||'null');if(windowRecord?.cellId===cellId&&typeof windowRecord.id==='string'&&Number.isFinite(windowRecord.start)){state.captureId=windowRecord.id;state.captureStartNativeAt=windowRecord.start;}}catch{}
 // Register the next observer after this rendering opportunity, so the product
 // loop has already registered its next rAF. The observer reads the completed
 // ordinary DOM update; it does not wrap or replace the product's frame clock.
 const frame=()=>{state.sequence++;paintMarker();if(state.capturing){const acquisition=basic(),started=performance.now();Object.assign(acquisition,cloudAlpha(),{timetable:read('model()!==null')});if(probe&&started-componentAt>=200){componentAt=started;const component=probe.sample({consumeTransitions:true});push(state.components,{...component,marker:state.marker,sequence:state.sequence,restore:state.restore});acquisition.componentIndex=state.components.length-1;}acquisition.instrumentDurationMs=performance.now()-started;push(state.frames,acquisition);}setTimeout(()=>nativeRAF(frame),0);};nativeRAF(frame);
 // Optional setter fault is a labelled test input, removed before recovery.
 const setProperty=CSSStyleDeclaration.prototype.setProperty;
 CSSStyleDeclaration.prototype.setProperty=function(name,...args){if(state.optionalFault&&name==='--mcorona'&&this===card()?.style){state.faultHits++;throw Error('R002F bounded optional-corona fixture fault');}return setProperty.call(this,name,...args);};
 // Match the actual named solar-publication call stack. An unhit injection is
 // NOT RUN; it is never silently broadened to lunar or unrelated image decodes.
 const decode=HTMLImageElement.prototype.decode;
 if(decode&&solarDecodeMatcher)HTMLImageElement.prototype.decode=function(...args){
  const applies=performance.now()<Math.max(state.decodeUntil,state.decodeFailureUntil)&&String(this.src).startsWith('data:image/png')&&solarDecodeMatcher(new Error().stack,location.origin,decodeSites);
  const result=decode.apply(this,args);if(!applies)return result;state.decodeHits++;const failure=performance.now()<state.decodeFailureUntil,key=failure?'decode-failure':'decode-delay';state.injectionHits[key]=(state.injectionHits[key]||0)+1;if(failure)return result.then(()=>{throw Error('R002F named solar decode failure');});const wait=Math.max(0,state.decodeUntil-performance.now());
  return result.then(value=>new Promise(resolve=>setTimeout(()=>resolve(value),wait)));
 };
 // Preparation delay targets only the display worker's 'prepare' RPC. Native
 // astronomical workers, frame clocks and all other message kinds are untouched.
 const post=Worker.prototype.postMessage;
 Worker.prototype.postMessage=function(message,...args){
  const selected=selectWorker?.(message,state);
  if(selected){state.injectionHits[selected.kind]=(state.injectionHits[selected.kind]||0)+1;if(selected.kind.startsWith('prepare'))state.prepareHits++;
   if(selected.kind==='prepare-failure')throw Error('R002F bounded display preparation unavailable');
   return setTimeout(()=>post.call(this,message,...args),selected.delayMs),undefined;
  }
  if(!selectWorker&&state.prepareDelayMs>0&&message?.kind==='prepare'){state.prepareHits++;return setTimeout(()=>post.call(this,message,...args),state.prepareDelayMs),undefined;}
  return post.call(this,message,...args);
 };
 const NativeWebSocket=window.WebSocket;
 if(NativeWebSocket)window.WebSocket=class BlockedCampaignWebSocket extends NativeWebSocket{constructor(){throw Error('R002F blocks WebSocket transport during isolated fixtures');}};
 window.__r002f={state,basic,components:()=>probe?.sample()??null,presentationMark(value){state.presentationMarkers.push({rt:performance.now(),...value});},
  setUtc(value){state.fixtureJumps.push({nativeRt:performance.now(),before:Date.now(),after:value});offset=value-nativeDateNow();return Date.now();},
  start(){state.frames.length=0;state.components.length=0;state.presentationMarkers.length=0;state.injectionHits={};probe?.begin();componentAt=-Infinity;state.capturing=true;state.captureStartRt=performance.now();state.captureStartNativeAt=nativeAt();state.captureId=cellId+':'+state.scriptId+':'+(++state.captureSerial);try{sessionStorage.setItem('r002f-capture-window',JSON.stringify({cellId,id:state.captureId,start:state.captureStartNativeAt}));}catch{}state.marker='CAPTURE';paintMarker();},
  resumeCapture(){state.capturing=true;return {rt:performance.now(),scriptId:state.scriptId};},
  mark(value){state.marker=value;paintMarker();},
  stop(){state.capturing=false;state.captureEndRt=performance.now();state.captureEndNativeAt=nativeAt();try{sessionStorage.removeItem('r002f-capture-window');}catch{}return {nativeFrameClock:requestAnimationFrame===nativeRAF&&performance.now===nativePerformanceNow,...state};},
  observePolls(){const original=window.fetchWeather;if(typeof original!=='function')throw Error('fetchWeather owner unavailable');window.fetchWeather=function(...args){if(!args.length)push(state.polls,{rt:performance.now(),utc:Date.now()});return original.apply(this,args);};},
  detail(){
   const started=performance.now(),c=card(),cloud=document.querySelector('.cloudcanvas');let cloudPixels=null,cloudAlpha=null;
   if(cloud){try{const data=cloud.getContext('2d').getImageData(0,0,cloud.width,cloud.height).data;let count=0,sum=0;for(let i=3;i<data.length;i+=4){if(data[i])count++;sum+=data[i];}cloudPixels=count;cloudAlpha=sum/Math.max(1,data.length/4);}catch(error){cloudPixels=-1;}}
   const rect=c?.getBoundingClientRect();let real=null;try{const s=window.SalahRealSky?.state;real=s?{status:s.status,presentationUtcMs:s.presentationUtcMs,display:s.display,transition:s.transition,scintillation:s.scintillation}:null;}catch{}
   const profile=read('typeof _weatherParticleProfile!=="undefined"&&_weatherParticleProfile?{receipt:_weatherParticleProfile.receipt,origin:_weatherParticleProfile.origin?{state:_weatherParticleProfile.origin.state,mode:_weatherParticleProfile.origin.mode,lane:_weatherParticleProfile.origin.decision?.lane,validAt:_weatherParticleProfile.origin.record?.currentValidAt,retrievedAt:_weatherParticleProfile.origin.record?.retrievedAt}:null,columns:Array.from(_weatherParticleProfile.columns||_weatherParticleProfile.density||[])}:null');
   const result={...basic(),cloudPixels,cloudAlpha,timetable:read('model()!==null'),previewTrack:read('qaState().wxTruth.previewTrack||null'),loopStarted:read('!!_loopStarted'),rainHeader:/Rain|rain|Drizzle|drizzle/.test(document.querySelector('#wi')?.title||''),ready:read('!!_cloudReady'),seed:read('_cloudFieldSeed'),motion:read('JSON.parse(JSON.stringify(_cloudMotion))'),cloudVisual:read('typeof _cloudPresentation!=="undefined"?JSON.parse(JSON.stringify({revision:_cloudPresentation.revision,displayed:_cloudPresentation.displayed,published:_cloudPresentation.published,transition:_cloudPresentation.transition})):null'),source:read('weather?{validAt:weather.currentValidAt,retrievedAt:weather.retrievedAt,code:weather.code,temp:weather.temp}:null'),track:read('weatherTrack?{retrievedAt:weatherTrack.retrievedAt,first:weatherTrack.ep[0],last:weatherTrack.ep.at(-1)}:null'),profile,
    information:document.querySelector('#weather-information')?.textContent??null,descriptionIds:{icon:document.querySelector('#wi')?.getAttribute('aria-describedby'),buckle:document.querySelector('.buckle')?.getAttribute('aria-describedby')},
    geometry:rect?{x:rect.x,y:rect.y,width:rect.width,height:rect.height}:null,
    particles:Array.from(document.querySelectorAll('.drop,.flake')).map(el=>({type:el.className,x:el.style.left,top:el.style.top,opacity:getComputedStyle(el).opacity,display:getComputedStyle(el).display,visibility:getComputedStyle(el).visibility})),real,components:state.components.at(-1)??null};
   result.instrumentDurationMs=performance.now()-started;push(state.details,result);return result;
  }
 };
}

async function hashFile(file){const hash=crypto.createHash('sha256');await new Promise((resolve,reject)=>fs.createReadStream(file).on('data',b=>hash.update(b)).on('end',resolve).on('error',reject));return hash.digest('hex');}
function git(root,args){return cp.execFileSync('git',['-C',root,...args],{encoding:'utf8',maxBuffer:2*1024*1024}).trim();}
async function verifyInputs(config,subjects){
 const identities={};
 for(const subject of [...new Set(subjects)]){
  const input=config.subjects?.[subject];if(!input||!input.root||!/^[a-f0-9]{40}$/.test(input.commit||''))throw Error('missing root/full commit for '+subject);
  const root=fs.realpathSync(input.root),head=git(root,['rev-parse','HEAD']);
  if(head!==input.commit||PINS[subject]&&head!==PINS[subject])throw Error('wrong commit for '+subject);
  if(git(root,['status','--porcelain','--untracked-files=no']))throw Error('tracked modifications in '+subject+'; exact committed product bytes required');
  if(subject==='candidate')git(root,['merge-base','--is-ancestor',PINS.pr186,head]);
  const entries={};for(const entry of ['index.html','offline.html']){const file=path.join(root,entry);if(fs.existsSync(file))entries[entry]={bytes:fs.statSync(file).size,sha256:await hashFile(file)};}
  if(!entries['index.html'])throw Error('missing generated HTTP entry in '+subject);
  identities[subject]={commit:head,tree:git(root,['rev-parse','HEAD^{tree}']),entries};
 }
 return identities;
}
async function inspectRuntime(config,engine){
 const moduleFile=require.resolve(config.playwrightModule||'playwright'),pw=require(moduleFile);
 if(typeof pw[engine]?.executablePath!=='function')throw Error('requested Playwright engine is unavailable: '+engine);
 let directory=path.dirname(moduleFile),packageFile;
 while(directory!==path.dirname(directory)){const file=path.join(directory,'package.json');if(fs.existsSync(file)){packageFile=file;break;}directory=path.dirname(directory);}
 if(!packageFile)throw Error('Playwright package identity unavailable');
 const packageInfo=readJSON(packageFile),browserExecutable=fs.realpathSync(pw[engine].executablePath());
 const probe=config.ffprobe||'ffprobe';
 const probePath=path.isAbsolute(probe)?fs.realpathSync(probe):cp.execFileSync(process.platform==='win32'?'where.exe':'which',[probe],{encoding:'utf8',timeout:10000,maxBuffer:32768}).trim().split(/\r?\n/)[0];
 const probeVersion=cp.execFileSync(probePath,['-version'],{encoding:'utf8',timeout:10000,maxBuffer:131072}).trim();
 return {platform:process.platform,arch:process.arch,osRelease:os.release(),node:process.versions,nodeExecutable:fs.realpathSync(process.execPath),nodeSha256:await hashFile(process.execPath),
  playwright:{name:packageInfo.name,version:packageInfo.version,moduleFile,packageSha256:await hashFile(packageFile),moduleSha256:await hashFile(moduleFile)},
  browser:{engine,executable:browserExecutable,sha256:await hashFile(browserExecutable)},ffprobe:{executable:probePath,version:probeVersion,sha256:await hashFile(probePath)}};
}
function probeVideo(file,ffprobe='ffprobe'){
 const raw=cp.execFileSync(ffprobe,['-v','error','-count_frames','-select_streams','v:0','-show_entries','stream=avg_frame_rate,r_frame_rate,nb_read_frames:format=duration','-of','json',file],{encoding:'utf8',timeout:30000,maxBuffer:1024*1024});
 const data=JSON.parse(raw),stream=data.streams?.[0]||{},rate=String(stream.avg_frame_rate||stream.r_frame_rate||'0/1').split('/').map(Number);
 return {durationSeconds:Number(data.format?.duration),fps:rate[0]/(rate[1]||1),frames:Number(stream.nb_read_frames),sizeBytes:fs.statSync(file).size};
}

function pngPixels(buffer){
 if(!Buffer.isBuffer(buffer)||buffer.subarray(0,8).toString('hex')!=='89504e470d0a1a0a')throw Error('PNG signature unavailable');
 let width,height,channels,idat=[];
 for(let offset=8;offset+12<=buffer.length;){const length=buffer.readUInt32BE(offset),type=buffer.subarray(offset+4,offset+8).toString();if(offset+12+length>buffer.length)throw Error('truncated PNG');const data=buffer.subarray(offset+8,offset+8+length);
  if(type==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);channels={0:1,2:3,4:2,6:4}[data[9]];if(data[8]!==8||!channels||data[10]||data[11]||data[12])throw Error('unsupported browser PNG encoding');}
  if(type==='IDAT')idat.push(data);offset+=length+12;if(type==='IEND')break;
 }
 if(!width||!height||width>4096||height>4096||!channels)throw Error('invalid screenshot geometry');
 const stride=width*channels,raw=zlib.inflateSync(Buffer.concat(idat),{maxOutputLength:(stride+1)*height+1});
 if(raw.length!==(stride+1)*height)throw Error('PNG raster length mismatch');
 const pixels=Buffer.alloc(width*height*4),prior=Buffer.alloc(stride);let current=Buffer.alloc(stride);
 const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
 for(let y=0;y<height;y++){
  const filter=raw[y*(stride+1)];if(filter>4)throw Error('invalid PNG filter');
  for(let x=0;x<stride;x++){const left=x>=channels?current[x-channels]:0,up=prior[x],upperLeft=x>=channels?prior[x-channels]:0;
   const predictor=[0,left,up,Math.floor((left+up)/2),paeth(left,up,upperLeft)][filter];current[x]=(raw[y*(stride+1)+1+x]+predictor)&255;
  }
  for(let x=0;x<width;x++){const source=x*channels,target=(y*width+x)*4;if(channels<=2){pixels[target]=pixels[target+1]=pixels[target+2]=current[source];pixels[target+3]=channels===2?current[source+1]:255;}else{pixels[target]=current[source];pixels[target+1]=current[source+1];pixels[target+2]=current[source+2];pixels[target+3]=channels===4?current[source+3]:255;}}
  current.copy(prior);
 }
 return {width,height,pixels};
}
function pixelDiff(first,second){
 const a=pngPixels(first),b=pngPixels(second);if(a.width!==b.width||a.height!==b.height)throw Error('screenshot geometry mismatch');
 let changed=0,maxChannel=0;for(let i=0;i<a.pixels.length;i+=4){let delta=0;for(let k=0;k<4;k++)delta=Math.max(delta,Math.abs(a.pixels[i+k]-b.pixels[i+k]));if(delta)changed++;maxChannel=Math.max(maxChannel,delta);}
 return {width:a.width,height:a.height,changedPixels:changed,maxChannelDelta:maxChannel};
}

async function openSession(cell,config,out,identity){
 const pw=require(config.playwrightModule||'playwright');if(!pw[cell.engine])throw Error('Playwright engine unavailable: '+cell.engine);
 const root=config.subjects[cell.subject].root;
 const decodeSites=cell.kind==='particles'||cell.kind==='limitation'&&cell.limitation==='decode6500'?solarDecodeSites(root):[];
 const server=await serve(root),ledger=newNetworkLedger();
 let browser,context,page,video,finished=false;
 const results={engine:cell.engine,engineProduct:cell.engine==='webkit'?'Playwright WebKit (not Safari)':cell.engine,os:os.platform(),osRelease:os.release(),dpr:cell.dpr,motion:cell.motion,source:identity,fixture:cell.fixture,events:[],observations:[],artifacts:[],requestFixtures:[],limitations:[],network:ledger};
 const fixtureState={code:cell.fixture.includes('rain61')?61:63,temperature:24,cloud:95,fail:false,...cell.initialWeather};
 try{
  const launch={headless:false,...(cell.engine==='chromium'&&cell.route==='bfcache'?{ignoreDefaultArgs:['--disable-back-forward-cache']}:{})};
  browser=await pw[cell.engine].launch(launch);results.browserVersion=browser.version();results.launch=launch;
  context=await browser.newContext({viewport:{width:405,height:610},deviceScaleFactor:cell.dpr,timezoneId:'Asia/Riyadh',reducedMotion:cell.motion==='reduced'?'reduce':'no-preference',serviceWorkers:'block',recordVideo:{dir:path.join(out,'raw-video'),size:{width:405,height:610}}});
  const prayer=JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','tests','r0002-ordinary.json'),'utf8'));
  await installIsolation(context,server.origin,ledger,async(kind,url)=>{
   const now=page?await page.evaluate(()=>Date.now()):BOUNDARY-120000;
   if(kind==='radar')return {radar:{past:[]}};
   if(kind==='prayer'){
    if(cell.kind==='notimetable')return {__status:503,body:{code:503,status:'controlled Aladhan failure; healthy weather remains independent',data:null}};
    const result=structuredClone(prayer),match=/timings\/(\d\d)-(\d\d)-(\d{4})/.exec(url);result.meta.timezone='Asia/Riyadh';
    if(match){result.date.gregorian.date=match.slice(1).join('-');result.date.gregorian.day=match[1];result.date.gregorian.month.number=Number(match[2]);result.date.gregorian.year=match[3];}
    return {code:200,status:'OK',data:result};
   }
   if(fixtureState.fail)return {__status:503,body:{error:'controlled unavailable renewal'}};
   const start=performance.now(),body=weatherFixture(now,{...fixtureState,requiredRain:cell.kind==='red'||cell.kind==='policy'});
   results.requestFixtures.push({kind,url,fixtureUtc:now,relativeToBoundaryMs:now-BOUNDARY,driverRt:start,body});return body;
  });
  if(typeof context.routeWebSocket!=='function')throw new NotRun('installed Playwright lacks context-wide WebSocket interception; zero-escape isolation cannot be established');
  await context.routeWebSocket('**/*',socket=>{ledger.webSocketsBlocked++;socket.close();});
  if(decodeSites.length)results.solarDecodeSites=decodeSites;
  await context.addInitScript(browserPreload,{decodeSites,solarDecodeMatcherSource:decodeSites.length?isSolarDecodeCall.toString():null,utcMs:cell.fixtureUtc??(cell.kind==='notimetable'?BOUNDARY+3000:BOUNDARY-120000),cellId:cell.id,componentReaderSource:cell.subject==='candidate'&&['limitation','particles','layout'].includes(cell.kind)?createPresentationProbe.toString():null,workerSelectorSource:workerInjection.toString()});
  page=await context.newPage();video=page.video();page.on('pageerror',error=>{results.events.push({kind:'pageerror',message:String(error)});});
  await page.goto(server.origin+'/index.html'+SCENE_HASH,{waitUntil:'domcontentloaded',timeout:60000});
  await page.waitForFunction(()=>typeof window.__r002f==='object'&&!!document.querySelector('.c'),null,{timeout:30000});
  const session={cell,config,out,server,browser,context,get page(){return page;},fixtureState,results,
   async detail(label){const value=await page.evaluate(()=>window.__r002f.detail());results.observations.push({label,...value});return value;},
   async ready({wet=true}={}){await page.waitForFunction(requireWet=>{try{const q=window.__r002f.detail();return q.loopStarted&&q.selected&&(!requireWet||q.rainHeader&&q.cloudPixels>0);}catch{return false;}},wet,{timeout:45000,polling:500});return this.detail('established');},
   async readyNoTimetable(){await page.waitForFunction(()=>{try{const q=window.__r002f.detail();return q.rainHeader&&q.temperature==='24°'&&q.selected&&q.timetable===false;}catch{return false;}},null,{timeout:45000,polling:500});return this.detail('no-timetable-established');},
   async shot(name){const file=path.join(out,name+'.png');await page.locator('.c').screenshot({path:file,animations:'allow',timeout:10000});results.artifacts.push({kind:'whole-card',file:name+'.png',sha256:await hashFile(file)});return file;},
   async crop(name,area){const rect=await page.locator('.c').boundingBox();if(!rect)throw new NotRun('card bounds unavailable');const file=path.join(out,name+'.png');await page.screenshot({path:file,clip:{x:rect.x+area.x,y:rect.y+area.y,width:area.width,height:area.height},animations:'allow',timeout:10000});results.artifacts.push({kind:'crop',file:name+'.png',sha256:await hashFile(file)});},
   async capture(ms,label){await page.evaluate(()=>window.__r002f.start());const started=performance.now();while(performance.now()-started<ms){await delay(Math.min(1000,Math.max(1,ms-(performance.now()-started))));await this.detail(label);}return this.stopTrace(label);},
   async stopTrace(label,extra={}){const trace={...await page.evaluate(()=>window.__r002f.stop()),...extra};if(!trace.nativeFrameClock)throw Error('native frame clock was replaced');if(trace.dropped)throw Error('instrument trace overflow; required observations would be lost');const file=label+'-trace.json';writeJSON(path.join(out,file),trace);results.artifacts.push({kind:'native-frame-and-lifecycle-trace',file,sha256:await hashFile(path.join(out,file))});return trace;},
   async renew(fields){Object.assign(fixtureState,fields);const before=results.requestFixtures.length;
    // This fixture ages existing acquisition timestamps, not the frame clock.
    // The ordinary retry gate, fetch, response admission and publication execute.
    const age=await page.evaluate(()=>window.eval('(()=>{const before={lastWxAt,retry:_wxRetry.weather&&{..._wxRetry.weather}};lastWxAt=Date.now()-900001;if(_wxRetry.weather)_wxRetry.weather={..._wxRetry.weather,startedAt:_RAFNOW()-60001};return before;})()'));
    results.events.push({kind:'synthetic-acquisition-age-offset',before:age,reason:'open the existing ordinary acquisition gate for a bounded fixture transition; no frame clock mocked'});
    await page.evaluate(()=>window.fetchWeather());if(results.requestFixtures.length!==before+1)throw new NotRun('fixture transition did not issue exactly one weather request');return this.detail('admitted-response');},
   async finish(){if(finished)return results;finished=true;
    try{if(page&&!page.isClosed()){results.final=await page.evaluate(()=>{const s=window.__r002f?.stop();return s?{nativeFrameClock:s.nativeFrameClock,clock:s.clock,events:s.events,dropped:s.dropped,faultHits:s.faultHits,decodeHits:s.decodeHits,prepareHits:s.prepareHits,frameCount:s.frames.length,lastFrame:s.frames.at(-1),fixtureJumps:s.fixtureJumps}:null;});}}catch(error){results.limitations.push('final page readback unavailable: '+error.message);}
    try{await context?.close();if(video){const source=await video.path(),target=path.join(out,'continuous.webm');fs.copyFileSync(source,target);const info=probeVideo(target,config.ffprobe||'ffprobe');results.video=validateVideo(info,cell);results.artifacts.push({kind:'browser-video',file:'continuous.webm',sha256:await hashFile(target),...info});}}finally{await browser?.close();await server.close();}
    assertZeroEscape(ledger);writeJSON(path.join(out,'observations.json'),results);return results;
   }
  };return session;
 }catch(error){try{await context?.close();}catch{}try{await browser?.close();}catch{}await server.close();throw error;}
}

async function untilUtc(page,target,timeoutMs=120000){
 const start=performance.now();while(await page.evaluate(()=>Date.now())<target){if(performance.now()-start>timeoutMs)throw new NotRun('fixture UTC target timed out');await delay(40);}
}
async function nativeHide(session){
 const p=session.page;await p.evaluate(()=>new Promise(resolve=>{window.__r002f.mark('PRE_HIDE');requestAnimationFrame(()=>requestAnimationFrame(resolve));}));
 const other=await session.context.newPage();await other.goto(session.server.origin+'/__r002f_blank');
 if(session.config.manualLifecycle){await p.bringToFront();console.log('R002F MANUAL: switch from the widget to the blank tab now; leave it hidden until RETURN NOW.');}else await other.bringToFront();
 try{await p.waitForFunction(()=>document.visibilityState==='hidden',null,{timeout:session.config.manualLifecycle?45000:5000});}
 catch{await other.close();throw new NotRun('automation did not produce native hidden visibility; use the documented manual tab-switch protocol');}
 return other;
}
async function nativeShow(session,other){if(session.config.manualLifecycle)console.log('R002F MANUAL: RETURN NOW to the widget tab.');else await session.page.bringToFront();await session.page.waitForFunction(()=>document.visibilityState==='visible',null,{timeout:session.config.manualLifecycle?45000:5000});await other.close();}

async function boundaryCell(s){
 await s.ready();await s.page.evaluate(()=>window.__r002f.observePolls());
 await s.page.waitForFunction(()=>window.__r002f.state.polls.length>0,null,{timeout:35000});
 const p=await s.page.evaluate(()=>window.__r002f.state.polls[0]);
 const align=await s.page.evaluate(({p,b,phase})=>{const elapsed=performance.now()-p.rt;return {pollRt:p.rt,fixtureUtc:window.__r002f.setUtc(b-(60000-phase*1000)+elapsed),nativeRt:performance.now()};},{p,b:BOUNDARY,phase:s.cell.phaseSeconds});
 s.results.events.push({kind:'phase-alignment',...align,meaning:'An observed ordinary poll anchors two native 30-second intervals; only fixture UTC offset changed.'});
 await untilUtc(s.page,BOUNDARY-5500);
 await s.page.evaluate(()=>window.__r002f.start());
 const before=await s.detail('boundary-minus-5');await s.shot('before-whole');await s.crop('before-header',{x:0,y:0,width:325,height:95});
 let gapShot=false,returnShot=false,nextDetail=0;
 while(true){
  const sample=await s.page.evaluate(()=>window.__r002f.basic());
  // P25 must actually observe the post-boundary ordinary poll, even when the
  // final-policy viewing minimum is only B+15. The requested window is retained.
  if(sample.utc>=BOUNDARY+Math.max(s.cell.afterSeconds,s.cell.phaseSeconds+1)*1000+100)break;
  if(sample.utc>=nextDetail){await s.detail('boundary-sequence');nextDetail=sample.utc+1000;}
  if(!gapShot&&sample.utc>=BOUNDARY+500){gapShot=true;await s.shot('boundary-plus-0p5');}
  if(!returnShot&&sample.utc>BOUNDARY+1000&&sample.selected){returnShot=true;await s.shot('restored-whole');await s.crop('restored-header',{x:0,y:0,width:325,height:95});}
  await delay(40);
 }
 const after=await s.detail('boundary-end'),trace=await s.stopTrace('boundary');
 const gap=trace.frames.filter(f=>f.utc>BOUNDARY&&!f.selected),restored=trace.frames.find(f=>f.utc>BOUNDARY+1&&f.selected);
 const stale=gap.filter(f=>f.temperature!==''&&f.temperature!==null||f.precip==='on'||f.lightning==='on');
 const requests=s.results.requestFixtures.filter(r=>r.fixtureUtc>BOUNDARY);
 const bounds={first:trace.frames[0]?.utc,last:trace.frames.at(-1)?.utc},capture=validateBoundaryCapture(trace,s.cell);s.results.boundaryCapture=capture;
 if(!capture.ok)throw new NotRun('required native boundary acquisition/observed phase is unproven: '+JSON.stringify(capture));
 if(!gap.length||!restored)throw new NotRun('boundary fixture did not demonstrate withdrawal and re-establishment');
 if(stale.length)throw Error('expired factual weather/precipitation survived '+stale.length+' observed native frames');
 if(s.cell.kind==='policy'&&requests.length!==1)throw Error('expected exactly one renewal request in the final-policy boundary window; saw '+requests.length);
 if(before.seed!==after.seed||before.motion?.population!==after.motion?.population)throw Error('cloud population reseeded across renewal');
 s.results.boundary={boundaryUtc:BOUNDARY,prescribedPhaseSeconds:s.cell.phaseSeconds,observedPollOffsetsMs:trace.polls.map(p=>p.utc-BOUNDARY),withdrawalUtc:gap[0].utc,restoredUtc:restored.utc,gapMs:restored.utc-gap[0].utc,requestCount:requests.length,identityPreserved:true,motionComparison:'elapsed native motion; phase equality across different times is not required',rawClockBounds:bounds};
 s.results.limitations.push('Video/clip inspection supplies cloud continuity and composition verdicts; read-only native canvas alpha is producer evidence only.');
 return {status:'CAPTURED'};
}

async function noTimetableCell(s){
 const established=await s.readyNoTimetable();
 if(!readyWithoutTimetable(established))throw new NotRun('healthy wet header with absent timetable was not established');
 const prayers=s.results.network.requests.filter(r=>r.kind==='prayer');
 if(!prayers.length||prayers.some(r=>r.fixtureStatus!==503))throw new NotRun('failing Aladhan fixture was not observed on every prayer request');
 await s.page.evaluate(()=>window.__r002f.start());await s.page.waitForFunction(()=>window.__r002f.state.frames.length>0,null,{timeout:5000});
 const start=await s.page.evaluate(()=>window.__r002f.state.frames[0].utc);
 for(const second of [0,30,60,90,120]){
  await untilUtc(s.page,start+second*1000,35000);await s.detail('no-timetable-'+second);
  await s.shot('no-timetable-'+second+'-whole');
  await s.crop('no-timetable-'+second+'-header',{x:0,y:0,width:325,height:100});
  await s.crop('no-timetable-'+second+'-deck',{x:0,y:40,width:325,height:300});
 }
 await untilUtc(s.page,start+120100,5000);
 const trace=await s.stopTrace('no-timetable-two-minutes'),cadence=validateNativeCapture(trace,{startUtc:start,endUtc:start+120000,minFps:4});
 s.results.noTimetable={cadence,prayerFixture:'503 for every Aladhan request',weatherFixture:'healthy rain63 / 24 C / cloud95',sourceAuthority:'eligible weather facts; no prayer timetable',obligation:'Review header-versus-deck crops and the entire two-minute native clip under the recorded PRA-F-32 policy.'};
 if(!cadence.ok)throw new NotRun('two-minute no-timetable acquisition is incomplete: '+cadence.problems.join('; '));
 if(trace.frames.some(f=>f.timetable!==false||!f.selected||f.temperature!=='24°'||!/rain/i.test(f.condition||'')))throw Error('no-timetable fixture did not preserve the healthy wet header throughout two minutes');
 if(trace.frames.some(f=>f.cloudPixels!==0||f.precip==='on'||f.lightning==='on'))throw Error('no-timetable preservation changed: atmospheric deck/effects were published without the required timetable');
 return {status:'CAPTURED'};
}

async function returnCell(s){
 await s.ready();await s.shot('rain-before-hide');await s.page.evaluate(()=>{window.__r002f.start();window.__r002f.state.optionalFault=true;});
 const other=await nativeHide(s);await s.renew({code:0,temperature:27,cloud:0});await delay(500);
 await nativeShow(s,other);await delay(1500);const after=await s.detail('returned-with-optional-fault');await s.shot('return-with-fault');
 const trace=await s.stopTrace('return-with-fault');const route=lifecycleEvidenceForCapture(trace,'visibility');if(!route.ok)throw new NotRun(route.reason);
 const restore=eventsWithinCapture(trace).findLast(e=>e.kind==='restore-listeners-returned');
 const frames=trace.frames.filter(f=>f.restore===restore?.restore).map(f=>({marker:f.marker,elapsedMs:f.rt-(restore?.rt??f.rt),factsStale:f.temperature!=='27°'||f.precip==='on',faultHits:f.faultHits}));
 if(!trace.faultHits)throw new NotRun('persistent optional-corona discriminator was not hit');
 if(s.cell.subject==='main'&&!mainControlDiscriminates(frames))throw new NotRun('main self-corrected or no stale post-script DOM was observed; control is nondiscriminating, so comparison cannot pass');
 if(s.cell.subject!=='main'&&(after.temperature!=='27°'||after.precip==='on'))throw Error('candidate left stale Rain facts or rain permission after native tab restore');
 s.results.return={route,syntheticFault:'persistent optional --mcorona setter failure, bounded to this trial',faultHits:trace.faultHits,mainStaleControl:mainControlDiscriminates(frames),postScriptFrames:frames,firstMonitorPresentation:'NOT RUN; attach a native-window 60 fps recording and correlate the visible marker before making this claim'};
 await s.page.evaluate(()=>{window.__r002f.state.optionalFault=false;window.eval('_renderDirty=true');});await s.capture(4000,'return-recovery');await s.shot('return-recovered');
 return {status:'CAPTURED'};
}

async function sunCell(s){
 await s.ready();await s.page.evaluate(()=>window.__r002f.start());
 for(let trial=1;trial<=s.cell.repeats;trial++){
  await s.page.evaluate(t=>window.__r002f.mark('SUN_'+t+'_RAIN'),trial);await s.shot('trial-'+trial+'-rain');
  await s.renew({code:0,temperature:27,cloud:0});await s.page.evaluate(t=>window.__r002f.mark('SUN_'+t+'_CLEAR'),trial);await delay(3500);await s.detail('trial-'+trial+'-clear');await s.crop('trial-'+trial+'-sun-clear',{x:0,y:0,width:325,height:210});
  await s.renew({code:trial%2?61:63,temperature:24,cloud:95});await s.page.evaluate(t=>window.__r002f.mark('SUN_'+t+'_WET_RETURN'),trial);await delay(4500);await s.detail('trial-'+trial+'-wet-return');await s.crop('trial-'+trial+'-sun-wet',{x:0,y:0,width:325,height:210});
 }
 const trace=await s.stopTrace('sun-three-repeats');s.results.sun={repeats:s.cell.repeats,mode:s.cell.motion,frameCount:trace.frames.length,maskAbsentFrames:trace.frames.filter(f=>f.sunMask?.kind==='absent').map(f=>({rt:f.rt,marker:f.marker})),firstMonitorPresentation:'NOT RUN; browser video cadence cannot exclude a single approximately 25 ms compositor flash. Native-window 60 fps or faster recording is required.'};
 return {status:'CAPTURED'};
}

async function nightScene(s){
 await s.page.evaluate(t=>{window.__r002f.setUtc(t);window.eval('_renderDirty=true');},Date.parse('2026-09-08T20:00:00Z'));
 await s.renew({code:0,temperature:22,cloud:0});await s.ready({wet:false});
 await s.page.waitForFunction(()=>window.SalahRealSky?.state?.status==='ready',null,{timeout:45000});await delay(1500);return s.detail('clear-night-established');
}
const CONSUMER_NIGHT_UTC=Date.parse('2026-09-21T18:00:00Z');
async function componentScene(s,{night=false,wet=true,consumers=false}={}){
 await s.page.evaluate(t=>{window.__r002f.setUtc(t);window.eval('_renderDirty=true');},night?CONSUMER_NIGHT_UTC:BOUNDARY-120000);
 await s.renew({code:wet?63:0,temperature:wet?24:22,cloud:wet?95:0});await s.ready({wet});
 await s.page.waitForFunction(()=>!!window.SalahSkyDisplay?.record?.frame,null,{timeout:45000});
 if(consumers)await s.page.waitForFunction(()=>{const q=window.__r002f.components();return q?.consumers?.moon?.current&&q.consumers.moon.visible&&q.consumers.moon.partialCoverage?.alpha>0&&q.consumers.moon.partialCoverage.alpha<255;},null,{timeout:120000,polling:500});
 await s.detail(night?'consumer-night-established':'day-component-established');
}
async function componentCrops(s,label){
 const before=await s.page.evaluate(()=>window.__r002f.components()),receipt={label,beforeRt:before?.rt??null,beforeRecordId:before?.displayed?.recordId??null,beforeCommitSerial:before?.displayed?.commitSerial??null,beforeGains:{cloud:before?.pair?.gain??null,diffuse:before?.diffuse?.gain??null},moon:false,patch:false};
 await s.shot(label+'-whole');await s.crop(label+'-sky',{x:0,y:45,width:325,height:360});
 const bounds=await s.page.evaluate(()=>{const c=document.querySelector('.c')?.getBoundingClientRect(),m=document.querySelector('.moon-detail-canvas')?.getBoundingClientRect(),r=window.SalahSkyDisplay?.record,sc=r?.lane==='refined'?window.SalahRealSky?.scintillation:window.SalahSkyPreview?.scintillation,star=(r?.stellar?.sources??r?.frame?.sources)?.slice(0,512).find(x=>String(x.id??x.hygId??x.hip)===String(sc?.brightest?.id));return {moon:c&&m&&m.width>0&&m.height>0?{x:Math.max(0,m.x-c.x-2),y:Math.max(0,m.y-c.y-2),width:Math.min(325,m.width+4),height:Math.min(530,m.height+4)}:null,star:star&&sc?.active?{x:Math.max(0,Math.min(312,star.x-6)),y:Math.max(0,Math.min(517,star.y-6)),width:13,height:13}:null};});
 if(bounds?.moon){const m=bounds.moon;m.width=Math.min(m.width,325-m.x);m.height=Math.min(m.height,530-m.y);if(m.width>0&&m.height>0){await s.crop(label+'-moon',m);receipt.moon=true;receipt.moonBounds=m;}}
 if(bounds?.star){await s.crop(label+'-star-patch',bounds.star);receipt.patch=true;receipt.patchBounds=bounds.star;}
 const after=await s.page.evaluate(()=>window.__r002f.components());receipt.afterRt=after?.rt??null;receipt.afterRecordId=after?.displayed?.recordId??null;receipt.afterCommitSerial=after?.displayed?.commitSerial??null;receipt.afterGains={cloud:after?.pair?.gain??null,diffuse:after?.diffuse?.gain??null};(s.results.componentCrops??=[]).push(receipt);return receipt;
}
async function observeFor(s,ms,label,{crops=true}={}){
 const start=performance.now();let intermediate=false;while(performance.now()-start<ms){await delay(Math.min(1000,Math.max(1,ms-(performance.now()-start))));await s.detail(label);
  const spec=s.activePresentationSpec;if(spec?.nightConsumers&&!spec.reduced&&!intermediate){const q=await s.page.evaluate(()=>window.__r002f.components()),gain=spec.diffuse?q?.diffuse?.gain:q?.pair?.gain;if(gain>0&&gain<1){await componentCrops(s,label+'-intermediate');intermediate=true;}}
 }
 if(crops)await componentCrops(s,label);
}
async function resetInjections(s){await s.page.evaluate(()=>Object.assign(window.__r002f.state,{decodeUntil:0,decodeFailureUntil:0,prepareDelayMs:0,prepareUnavailable:false,atmosphereDelayMs:0}));}
async function limitationCell(s){
 await s.ready();const specs=presentationSegments(s.cell);
 if(s.cell.limitation==='decode6500'){
  await recordPresentationSegment(s,specs[0],async()=>{
   await s.capture(3000,'decode-prelude');await s.shot('decode-before');await s.page.evaluate(()=>{window.__r002f.start();window.__r002f.state.decodeUntil=performance.now()+6500;});
   await s.renew({code:61,temperature:21,cloud:80});
   for(const [ms,label]of [[3500,'decode-held-3p5'],[2000,'decode-past-5'],[2000,'decode-released-7p5'],[3500,'decode-recovery']]){await delay(ms);await s.detail(label);await s.shot(label);}
   const trace=await s.stopTrace('decode-6500');if(!trace.decodeHits)throw new NotRun('named solar-mask decode interceptor was not reached');
   s.results.limitation={kind:s.cell.limitation,decodeHits:trace.decodeHits,holdCandidateMs:5000,heldThresholdAccepted:false,obligation:'Inspect original withdrawal and full recovery; CAPTURED supplies no physical/experiential acceptance.'};return trace;
  });
  if(s.results.presentationSegments[0]?.metrics?.samples===0)return requirePresentationSegments(s);
  await recordPresentationSegment(s,specs[1],async()=>{
   await resetInjections(s);await componentScene(s,{night:true,consumers:true});await s.capture(3000,'night-pending-prelude');await componentCrops(s,'night-pending-before');
   await s.page.evaluate(()=>{window.__r002f.start();window.__r002f.state.decodeUntil=performance.now()+12000;});
   await s.renew({code:61,temperature:19,cloud:80});await observeFor(s,5500,'night-pending-deadline');await observeFor(s,3500,'night-pending-additional-window');await observeFor(s,9000,'night-pending-recovery');return s.stopTrace('night-pending');
  });
  await recordPresentationSegment(s,specs[2],async()=>{
   await resetInjections(s);await componentScene(s);await s.capture(3000,'decode-failure-prelude');
   await s.page.evaluate(()=>{window.__r002f.start();window.__r002f.state.decodeFailureUntil=performance.now()+9000;});
   await s.renew({code:61,temperature:17,cloud:80});await observeFor(s,10000,'decode-failure-expiry');await resetInjections(s);await observeFor(s,9000,'decode-failure-recovery');return s.stopTrace('decode-failure-recovery');
  });
 }else if(s.cell.limitation==='held-stars'){
  await recordPresentationSegment(s,specs[0],async()=>{
   await nightScene(s);await s.capture(3000,'held-stars-prelude');await s.shot('night-before');await s.page.evaluate(()=>{window.__r002f.start();window.__r002f.state.prepareDelayMs=3500;});await s.renew({code:0,temperature:14,cloud:0});
   for(let second=0;second<12;second++){await delay(1000);await s.detail('night-'+second);if([0,3,6,11].includes(second))await s.shot('night-'+second);}
   const trace=await s.stopTrace('held-stars');if(!trace.prepareHits)throw new NotRun('named display-worker preparation RPC was not delayed');await resetInjections(s);await s.capture(4000,'night-recovery');return trace;
  });
  if(s.results.presentationSegments[0]?.metrics?.samples===0)return requirePresentationSegments(s);
  await recordPresentationSegment(s,specs[1],async()=>{
   await resetInjections(s);await componentScene(s,{night:true,wet:false});await s.capture(3000,'atmosphere-wait-prelude');
   await s.page.evaluate(()=>{window.__r002f.start();window.__r002f.state.atmosphereDelayMs=3500;});await s.renew({code:0,temperature:12,cloud:0});
   await observeFor(s,18000,'atmosphere-wait');await resetInjections(s);await observeFor(s,5000,'atmosphere-wait-recovery');return s.stopTrace('atmosphere-wait');
  });
  await recordPresentationSegment(s,specs[2],async()=>{
   await resetInjections(s);await componentScene(s,{night:true,wet:false});await s.capture(3000,'prepare-unavailable-prelude');
   await s.page.evaluate(()=>{window.__r002f.start();window.__r002f.state.prepareUnavailable=true;});await s.renew({code:0,temperature:16,cloud:0});
   await observeFor(s,32000,'prepare-unavailable-bound');await resetInjections(s);await observeFor(s,5000,'prepare-unavailable-recovery');return s.stopTrace('prepare-unavailable');
  });
 }else{
  await recordPresentationSegment(s,specs[0],async()=>{
   await nightScene(s);await s.capture(3000,'night-diffuse-prelude');await s.shot('night-before');await s.page.evaluate(()=>window.__r002f.start());const other=await nativeHide(s);await delay(6500);await nativeShow(s,other);
   for(let second=0;second<12;second++){await delay(1000);await s.detail('night-'+second);if([0,3,6,11].includes(second))await s.shot('night-'+second);}
   const trace=await s.stopTrace('night-diffuse');if(!lifecycleEvidenceForCapture(trace,'visibility').ok)throw new NotRun('native night-return visibility was not observed');await s.capture(4000,'night-recovery');return trace;
  });
  if(s.results.presentationSegments[0]?.metrics?.samples===0)return requirePresentationSegments(s);
  await recordPresentationSegment(s,specs[1],async()=>{
   const controlCell={...s.cell,id:s.cell.id+'-cold-control',fixture:'clear-night-cold-control',fixtureUtc:CONSUMER_NIGHT_UTC,initialWeather:{code:0,temperature:22,cloud:0}},source=(await verifyInputs(s.config,['candidate'])).candidate;
   const control=await openSession(controlCell,s.config,path.join(s.out,'cold-control'),source);let trace,receipt;const stages=[];
   try{await control.ready({wet:false});await control.page.waitForFunction(()=>!!window.SalahSkyDisplay?.record?.frame,null,{timeout:45000});trace=await control.capture(12000,'cold-control');trace.freshContext=true;await componentCrops(control,'cold-control');const file='cold-control-context-trace.json';writeJSON(path.join(control.out,file),trace);control.results.artifacts.push({kind:'native-component-trace',file,sha256:await hashFile(path.join(control.out,file))});const observed=validatePresentationTrace(trace,specs[1]);stages.push({stage:'cold-capture',outcome:{status:observed.status,reason:observed.reason}});}
   catch(error){stages.push({stage:'cold-capture',outcome:{status:error instanceof NotRun||timedOut(error)?'NOT RUN':'FAIL',reason:String(error.message)}});}
   try{receipt=await control.finish();stages.push({stage:'cold-finalization',outcome:{status:'CAPTURED'}});}
   catch(error){stages.push({stage:'cold-finalization',outcome:{status:error instanceof NotRun||timedOut(error)?'NOT RUN':'FAIL',reason:String(error.message)}});}
   finally{s.results.coldControlSource=(receipt??control.results).source;for(const artifact of (receipt??control.results).artifacts)s.results.artifacts.push({...artifact,file:'cold-control/'+artifact.file});}
   const combined=combineStages(s.cell,stages);if(combined.status==='FAIL')throw Error(combined.reason);if(combined.status==='NOT RUN')throw new NotRun(combined.reason);
   await s.page.bringToFront();return trace;
  });
  await recordPresentationSegment(s,specs[2],async()=>{
   await resetInjections(s);await componentScene(s,{night:true,wet:false,consumers:true});await s.capture(3000,'interrupted-return-prelude');await s.page.evaluate(()=>window.__r002f.start());let other=await nativeHide(s);await delay(6500);await nativeShow(s,other);
   await s.page.waitForFunction(()=>{const d=window.SalahSkyDisplay?.record?.frame?.raster;return d?.diffusePhysicalLinear&&d.diffusePresentationGain>0&&d.diffusePresentationGain<1;},null,{timeout:45000,polling:50});
   await componentCrops(s,'interrupted-return-before-hide');other=await nativeHide(s);
   const gain=await s.page.evaluate(()=>{const gain=window.SalahSkyDisplay?.record?.frame?.raster?.diffusePresentationGain;window.__r002f.presentationMark({kind:'interrupt-at-committed-gain',gain});return gain;});
   if(!(gain>0&&gain<1)){await nativeShow(s,other);throw new NotRun('native interruption did not retain an intermediate committed diffuse gain');}
   await delay(1500);await nativeShow(s,other);await observeFor(s,15000,'interrupted-return-recovery');return s.stopTrace('interrupted-return');
  });
  await recordPresentationSegment(s,specs[3],async()=>{
   await s.page.emulateMedia({reducedMotion:'reduce'});await componentScene(s,{night:true,wet:false,consumers:true});await s.capture(3000,'reduced-return-prelude');await s.page.evaluate(()=>window.__r002f.start());const other=await nativeHide(s);await delay(6500);await nativeShow(s,other);await observeFor(s,12000,'reduced-return');const trace=await s.stopTrace('reduced-return');await s.page.emulateMedia({reducedMotion:'no-preference'});return trace;
  });
 }
 await resetInjections(s);return requirePresentationSegments(s);
}
async function particleCell(s){
 await s.ready();const specs=presentationSegments(s.cell);
 for(let segment=0;segment<specs.length;segment++){await recordPresentationSegment(s,specs[segment],async()=>{
  const label=specs[segment].id;if(segment){await resetInjections(s);await componentScene(s,{night:true,consumers:true});await s.capture(3000,'night-particles-prelude');}
  if(!segment)await s.capture(3000,'particles-prelude');const before=await s.detail(segment?'night-pair-and-columns-before':'pair-and-columns-before');await s.shot(segment?'night-particles-before':'particles-before');
  await s.page.evaluate(()=>{window.__r002f.start();window.__r002f.state.decodeUntil=performance.now()+6500;});await s.renew({code:63,temperature:18,cloud:80,windSpeed:12,windDirection:45});
  for(let i=0;i<10;i++){await delay(700);await s.detail(label+'-'+i);if([1,5,9].includes(i)){await s.shot((segment?'night-':'')+'particles-'+i);await s.crop((segment?'night-':'')+'particle-origin-'+i,{x:0,y:40,width:325,height:240});}}
  await observeFor(s,7000,label+'-full-recovery');const after=await s.detail(label+'-columns-after');const trace=await s.stopTrace(label,{particlePreColumns:before.profile?.columns??[],particlePostColumns:after.profile?.columns??[]});
  if(!trace.decodeHits)throw new NotRun('pending-decode particle comparison never hit solar decode');if(!before.profile?.columns?.length)throw new NotRun('completed particle column profile was absent before the trial');
  if(!segment)s.results.particleComparison={decodeHits:trace.decodeHits,prePairSerial:before.cloudVisual?.published?.serial??null,preColumns:before.profile.columns,obligation:'Compare active columns, old displayed pair and new completed profile separately through full recovery; captured pixels require physical and experiential judgement.'};return trace;
 });if(s.results.presentationSegments.at(-1)?.metrics?.samples===0)break;}
 await resetInjections(s);return requirePresentationSegments(s);
}

async function accessibilitySnapshot(s,label){
 const page=s.page,result={computedNames:'NOT RUN',computedDescriptions:'NOT RUN'};
 if(typeof page.locator('.c').ariaSnapshot==='function'){result.ariaSnapshot=await page.locator('.c').ariaSnapshot();result.computedNames='CAPTURED';}
 if(s.cell.engine==='chromium'){
  const session=await s.context.newCDPSession(page);try{await session.send('Accessibility.enable');const ax=await session.send('Accessibility.getFullAXTree');result.tree=ax.nodes;result.computedDescriptions='CAPTURED';}finally{await session.detach();}
 }else result.descriptionProtocol='Use the native accessibility inspector on the ordinary local widget document; capture #wi and local-mode .buckle names/descriptions and their referenced #weather-information text. No privileged browser page is a readback source.';
 const file=label+'-accessibility.json';writeJSON(path.join(s.out,file),result);s.results.artifacts.push({kind:'accessibility',file,sha256:await hashFile(path.join(s.out,file))});return result;
}
async function steadyPair(s){
 const freeze=async session=>{
  await session.page.emulateMedia({reducedMotion:'reduce'});await session.page.evaluate(t=>window.SalahClock.set({rate:0,utcMs:t}),BOUNDARY-600000);
  await session.page.waitForFunction(()=>window.SalahRealSky?.state?.status==='ready',null,{timeout:45000});await delay(6000);
  const first=await session.shot('steady-1');await delay(500);const second=await session.shot('steady-2');const details=await session.detail('steady-frozen-control');
  return {first,second,details};
 };
 const candidate=await freeze(s),source=(await verifyInputs(s.config,['main'])).main;
 const control=await openSession({...s.cell,id:s.cell.id+'-main-control',subject:'main',kind:'steady-control',motion:'reduced',fixture:'madinah-rain63'},s.config,path.join(s.out,'main-control'),source);
 let main;
 try{await control.ready();main=await freeze(control);}finally{const receipt=await control.finish();s.results.steadyMainSource=receipt.source;for(const artifact of receipt.artifacts)s.results.artifacts.push({...artifact,file:'main-control/'+artifact.file});}
 const withinCandidate=pixelDiff(fs.readFileSync(candidate.first),fs.readFileSync(candidate.second)),withinMain=pixelDiff(fs.readFileSync(main.first),fs.readFileSync(main.second)),cross=pixelDiff(fs.readFileSync(main.first),fs.readFileSync(candidate.first));
 s.results.steadyPixels={utcMs:BOUNDARY-600000,clock:'public frozen scene + native performance/rAF; reduced motion',candidate:candidate.details,main:main.details,withinCandidate,withinMain,cross,criterion:'zero changed pixels outside the amended boundary window; no replacement threshold'};
 if(withinCandidate.changedPixels||withinMain.changedPixels)throw new NotRun('same-tree frozen screenshots were not stable; R2F-14 cross-tree pixel verdict is unverified');
 if(cross.changedPixels)throw Error('R2F-14 steady-state pixel identity failed: '+cross.changedPixels+' changed pixels; no difference is silently accepted');
 await s.page.bringToFront();await s.page.emulateMedia({reducedMotion:'no-preference'});await s.page.evaluate(()=>window.SalahClock.set({live:true}));
}
async function layoutCell(s){
 await s.ready();
 await steadyPair(s);
 const scenes=[['day-rain','2026-09-08T09:00:00Z',63],['twilight-overcast','2026-09-08T15:05:00Z',3],['night-clear','2026-09-08T20:00:00Z',0],['night-snow','2026-09-08T20:00:00Z',73]];
 for(const [label,time,code]of scenes){
  await s.page.evaluate(t=>{window.__r002f.setUtc(t);window.eval('_renderDirty=true');},Date.parse(time));await s.renew({code,temperature:code===73?-2:24,cloud:code===0?0:95});
  const componentTrace=await s.capture(['day-rain','night-clear'].includes(label)?15000:4000,label),componentResult=validatePresentationTrace(componentTrace,{id:label,minComponentFps:4});(s.results.presentationTiming??=[]).push({label,...componentResult});if(componentResult.status==='FAIL')throw Error(componentResult.reason);if(componentResult.status==='NOT RUN')throw new NotRun(componentResult.reason);const d=await s.detail(label);
  if(d.geometry?.width!==325||d.geometry?.height!==530)throw Error('325×530 layout invariant failed in '+label);
  await s.shot(label+'-whole');await s.crop(label+'-header',{x:0,y:0,width:325,height:100});await s.crop(label+'-footer',{x:0,y:435,width:325,height:95});await accessibilitySnapshot(s,label);
 }
 // Current native M0 and reduced/full override are distinct real-time clips.
 await s.page.emulateMedia({reducedMotion:'reduce'});await s.capture(5000,'reduced-motion');await s.shot('reduced-motion-whole');
 const reduced=await s.page.evaluate(()=>window.eval('isMotionReduced()'));if(reduced!==true)throw Error('reduced-motion preference not consumed');
 await s.page.goto(s.server.origin+'/index.html?campaign=motion-override'+SCENE_HASH+'&motion=full',{waitUntil:'domcontentloaded',timeout:60000});await s.ready();
 if(await s.page.evaluate(()=>window.eval('isMotionReduced()'))!==false)throw Error('motion=full did not override reduced preference');
 await s.capture(15000,'reduced-preference-full-override');await s.shot('full-override-whole');
 await s.page.emulateMedia({reducedMotion:'no-preference'});
 // A genuine local-mode buckle carries the supplemental description. The
 // fixture saves only the explicit Madinah config in this disposable context.
 await s.page.evaluate(()=>window.eval('SalahConfig.saveLocal(CONFIG)'));
 await s.page.goto(s.server.origin+'/index.html?campaign=local#local=1&units=c&seed=1',{waitUntil:'domcontentloaded',timeout:60000});await s.ready();
 // Explicit preview: inside, outside, old retrieval, no track, same-call live.
 await s.renew({code:63,temperature:24,cloud:95});
 const track=await s.page.evaluate(()=>window.eval('(()=>{window.__r002fSavedTrack=weatherTrack;return {first:weatherTrack.ep[0],last:weatherTrack.ep.at(-1)};})()'));
 const inside=Math.round((track.first+track.last)/2);
 for(const [label,time]of [['preview-inside',inside],['preview-outside',track.last+3600000]]){
  await s.page.evaluate(t=>window.SalahClock.set({rate:0,utcMs:t}),time);await delay(1200);const d=await s.detail(label);await s.shot(label);await accessibilitySnapshot(s,label);
  if(label==='preview-outside'&&d.temperature!=='')throw Error('outside-track preview kept a factual temperature');
  if(!validatePreviewDisclosure(d,label==='preview-inside'?'inside':'after-last'))throw Error('native preview track metadata/disclosure mismatch in '+label);
 }
 await s.page.evaluate(t=>{window.eval('weatherTrack.retrievedAt=Date.now()-4*3600000');window.SalahClock.set({rate:0,utcMs:t});},inside);
 await delay(1200);const old=await s.detail('preview-old-track');await s.shot('preview-old-track');await accessibilitySnapshot(s,'preview-old-track');
 if(old.temperature!=='24°'||!validatePreviewDisclosure(old,'inside',{minimumAgeMs:4*3600000}))throw Error('old usable track lost preview usability or its explicit informational retrieval age');
 await s.page.evaluate(t=>{window.eval('weatherTrack=null');window.SalahClock.set({rate:0,utcMs:t});},inside);
 const missing=await s.detail('preview-no-track-same-call');await s.shot('preview-no-track');await accessibilitySnapshot(s,'preview-no-track');
 if(missing.temperature!==''||missing.precip==='on')throw Error('explicit no-track preview retained current factual weather');
 if(!validatePreviewDisclosure(missing,'no-track'))throw Error('no-track preview metadata/disclosure mismatch');
 const live=await s.page.evaluate(()=>{window.SalahClock.set({live:true});return window.__r002f.detail();});s.results.observations.push({label:'same-call-return-live',...live});
 if(live.temperature==='')throw Error('same-call live return failed to restore eligible current facts');
 if(!validatePreviewDisclosure(live,'omitted'))throw Error('live weather retained hourly-preview retrieval metadata');
 await s.shot('preview-return-live');
 await s.page.goto(s.server.origin+'/index.html?campaign=explicit-simulation'+SCENE_HASH+'&simWx=63&simTemp=24&simPrecip=1.5&simCloud=95',{waitUntil:'domcontentloaded',timeout:60000});
 await s.page.waitForFunction(explicitSimReady,null,{timeout:30000});
 const synthetic=await s.detail('explicit-sim-wx');await s.shot('explicit-sim-wx');await accessibilitySnapshot(s,'explicit-sim-wx');
 if(!validatePreviewDisclosure(synthetic,'omitted'))throw Error('explicit synthetic weather retained hourly-preview retrieval metadata');
 // Standalone generated entry is streamed normally, never pushed through CDP.
 const offline=path.join(s.config.subjects[s.cell.subject].root,'offline.html');
 if(!fs.existsSync(offline))throw new NotRun('offline.html missing; HTTP/standalone layout comparison unexecuted');
 await s.page.goto(s.server.origin+'/offline.html'+SCENE_HASH,{waitUntil:'domcontentloaded',timeout:60000});await s.ready();await s.capture(4000,'offline-http');await s.shot('offline-http-whole');await accessibilitySnapshot(s,'offline-http');
 s.results.limitations.push('offline.html was served over loopback HTTP. This is not a file:// or installer qualification. Firefox/WebKit computed descriptions require the documented native accessibility inspection if the connected Playwright build does not expose them.');
 return {status:'CAPTURED'};
}

async function lifecycleCell(s){
 await s.ready();await s.shot('lifecycle-before');await s.page.evaluate(()=>window.__r002f.start());
 await delay(300);await s.stopTrace('lifecycle-before-route');await s.page.evaluate(()=>window.__r002f.start());
 if(s.cell.route==='visibility'){
  const other=await nativeHide(s);s.fixtureState.fail=true;
  await s.page.evaluate(()=>window.__r002f.setUtc(Date.now()+901000));await delay(1500);await nativeShow(s,other);
 }else{
  await s.page.goto(s.server.origin+'/__r002f_blank',{waitUntil:'load'});await delay(1000);await s.page.goBack({waitUntil:'domcontentloaded',timeout:30000});
 }
 await s.page.waitForFunction(()=>typeof window.__r002f?.resumeCapture==='function',null,{timeout:30000});
 // Ordinary Back can create a new document. Its preload starts with capturing
 // false, so resume explicitly without replacing the native restore marker.
 const returned=await s.page.evaluate(()=>window.__r002f.resumeCapture());
 await delay(3300);await s.detail('lifecycle-post-return');
 const trace=await s.stopTrace('lifecycle'),evidence=validateLifecycleCapture(trace,s.cell.route,returned);s.results.lifecycle=evidence;
 await s.shot('lifecycle-return');await accessibilitySnapshot(s,'lifecycle-return');
 if(!evidence.ok)throw new NotRun('required lifecycle post-return capture/marker/span was not observed: '+JSON.stringify(evidence));
 s.results.limitations.push('Native page events are observed. First monitor-presented surface still needs the marker-correlated external recording; ordinary back navigation cannot substitute for pageshow.persisted=true. OS sleep is not claimed.');
 return {status:'CAPTURED'};
}

async function diagnosticCell(s){
 // Both a positive loopback fetch and a deliberately forbidden external request
 // exercise the installed router before any acceptance capture is credited.
 const positive=await s.page.evaluate(async base=>(await fetch(base+'/__r002f_blank')).ok,s.server.origin);if(!positive)throw Error('loopback positive control failed');
 const denied=await s.page.evaluate(async()=>{try{await fetch('https://r002f-blocked.invalid/probe');return false;}catch{return true;}});if(!denied)throw Error('external request negative control was not blocked');
 await s.ready();await s.capture(2000,'diagnostic-native-clock');
 const trace=s.results.artifacts.find(a=>a.file==='diagnostic-native-clock-trace.json');if(!trace)throw Error('diagnostic capture missing');
 const timing=readJSON(path.join(s.out,trace.file)),cadence=validateNativeCapture(timing,{startUtc:timing.frames[0]?.utc,endUtc:timing.frames[0]?.utc+1000,minFps:4});
 if(!cadence.ok)throw new NotRun('native frame timing/alpha positive control incomplete: '+cadence.problems.join('; '));
 s.results.diagnostic={loopbackPositive:true,externalNegative:true,nativeFrameClock:true,cadence,diagnoseMode:'bounded controls; all engines attempted independently'};
 return {status:'PASS'};
}

const HANDLERS={diagnostic:diagnosticCell,red:boundaryCell,policy:boundaryCell,return:returnCell,sun:sunCell,limitation:limitationCell,particles:particleCell,layout:layoutCell,lifecycle:lifecycleCell,notimetable:noTimetableCell};

async function executeBrowserCell(cell,config,out,source){
 let session,handler={status:'NOT RUN',reason:'not started'};
 try{session=await openSession(cell,config,out,source);handler=await HANDLERS[cell.kind](session);}
 catch(error){handler={status:timedOut(error)?'NOT RUN':'FAIL',reason:String(error.message||error)};}
 if(session?.results){handler={...handler,observations:JSON.parse(JSON.stringify(session.results)),artifacts:[...(session.results.artifacts||[])]};}
 // This immutable stage is published before any potentially slow teardown.
 // An outer deadline can therefore preserve an already-observed required FAIL.
 publishHandlerOutcome(cell,out,handler);
 const stages=[{stage:'handler',outcome:handler}];
 if(session){
  try{
   const observations=await session.finish();let status='PASS',reason;
   if(!observations.video?.ok){status='NOT RUN';reason='required continuous video/cadence proof was not obtained';}
   if(observations.network.fixtureErrors.length){status='FAIL';reason='fixture router failed; see network evidence';}
   stages.push({stage:'finalization',outcome:{status,...(reason?{reason}:{}),observations,artifacts:observations.artifacts}});
  }catch(error){stages.push({stage:'finalization',outcome:{status:timedOut(error)?'NOT RUN':'FAIL',reason:'capture finalization failed: '+error.message}});}
 }
 const result=combineStages(cell,stages);writeJSON(path.join(out,'result.json'),result);return result;
}

function startManagedProducer(cell,attempt,{command=process.execPath,args,identity,signal,stopSignal='SIGKILL'}){
 const pendingBytes=fs.readFileSync(path.join(attempt,'pending.json'),'utf8'),pending=JSON.parse(pendingBytes);
 if(pending.cellId!==cell.id||pending.campaignIdentity!==identity)throw Error('producer launch does not belong to this immutable attempt');
 const child=cp.spawn(command,args,{stdio:['ignore','pipe','pipe'],windowsHide:false});
 const stdout=fs.createWriteStream(path.join(attempt,'producer.stdout.log')),stderr=fs.createWriteStream(path.join(attempt,'producer.stderr.log'));
 if(child.pid)writeJSON(path.join(attempt,'producer-start.json'),{cellId:cell.id,campaignIdentity:identity,attemptId:pending.attemptId,pendingDigest:sha(pendingBytes),pid:child.pid});
 child.stdout?.pipe(stdout);child.stderr?.pipe(stderr);child.stdout?.on('data',chunk=>{for(const line of String(chunk).split(/\r?\n/))if(line.startsWith('R002F MANUAL:'))console.log(line);});
 let stopping=false,stopError,spawnError;
 const stop=()=>{if(stopping)return;stopping=true;try{if(process.platform==='win32')cp.spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',timeout:10000});else child.kill(stopSignal);}catch(error){stopError=String(error.message||error);}};
 signal.addEventListener('abort',stop,{once:true});
 const completion=new Promise((resolve,reject)=>{
  child.on('error',error=>{spawnError=String(error.message||error);});
  child.on('close',async(code,killed)=>{
   signal.removeEventListener('abort',stop);
   try{
    const exit={cellId:cell.id,campaignIdentity:identity,attemptId:pending.attemptId,pendingDigest:sha(pendingBytes),pid:child.pid??null,exitCode:code,signal:killed,deadlineAborted:signal.aborted,spawnError:spawnError??null,stopError:stopError??null};
    writeJSON(path.join(attempt,'producer-exit.json'),exit);
    await Promise.all([stdout,stderr].map(stream=>stream.writableFinished?Promise.resolve():new Promise((done,fail)=>{stream.once('finish',done);stream.once('error',fail);stream.end();})));
    const artifacts=await producerArtifacts(attempt);
    // This commit certifies actual close and flushed bytes. A controller crash
    // before the terminal seal cannot erase the capture outcome or real exit.
    sealStage(attempt,'producer',{schema:SCHEMA+'/producer',cellId:cell.id,attemptId:pending.attemptId,campaignIdentity:identity,pendingDigest:sha(pendingBytes),exit,logsFlushed:true,artifacts});
    resolve(await readAttemptEvidence(cell,attempt,{requireProducer:true}));
   }catch(error){reject(error);}
  });
 });
 return {kind:'managed-process',completion,stop,pid:child.pid};
}
function childExecution(cell,attempt,configFile,identity,signal){
 return startManagedProducer(cell,attempt,{args:[__filename,'--child',cell.id,'--config',configFile,'--out',attempt],identity,signal});
}

async function main(argv=process.argv.slice(2)){
 const args=parseArgs(argv);
 if(args.help){console.log('node tools/qa/r002f_closure_campaign.cjs --plan | --diagnose --config FILE --out DIR | --run --config FILE --out DIR [--cell ID] [--resume] [--stop-on-failure]');return 0;}
 if(args.plan||!args.run&&!args.diagnose&&!args.child){const plan=makePlan().filter(c=>!args.cell||c.id===args.cell);console.log(JSON.stringify({schema:SCHEMA,cells:plan.map(cell=>({...cell,status:'NOT RUN',...(cell.presentationSegments?{presentationSegments:cell.presentationSegments.map(segment=>({...segment,status:'NOT RUN'}))}:{})})),total:plan.length,presentationSegmentCount:plan.reduce((n,c)=>n+(c.presentationSegments?.length??0),0),addedPresentationSegments:plan.reduce((n,c)=>n+Math.max(0,(c.presentationSegments?.length??0)-1),0),browserExecution:false,estimate:'110–180 minutes serial for 90 cells with 27 added segments, plus manual presentation/AX and panel review; unmeasured on owner hardware'},null,2));return 0;}
 if(process.platform!=='win32')throw Error('browser campaign execution is commissioned for the owner Windows host; this environment may run --plan and offline controls only');
 if(!args.config||!args.out)throw Error('browser execution requires --config FILE and --out DIR');
 const configFile=path.resolve(args.config),config=readJSON(configFile),out=path.resolve(args.out);
 if(args.child){const cell=makePlan().find(c=>c.id===args.child),identities=await verifyInputs(config,[cell.subject]);const result=await executeBrowserCell(cell,config,out,identities[cell.subject]);return producerExitCode(result.status);}
 const selected=makePlan().filter(c=>args.diagnose?c.kind==='diagnostic':args.cell?c.id===args.cell:true);
 // Inspect actual source bytes at the shared attempt/reuse boundary. Diagnose
 // retains independent engine attempts when any earlier input/browser fails.
 const pins=Object.fromEntries(Object.entries(config.subjects||{}).map(([s,input])=>[s,input.commit??null]));
 const identity=sha(stable({schema:SCHEMA,pins,config,driver:await hashFile(__filename),fixture:await hashFile(path.join(__dirname,'..','..','tests','r0002-ordinary.json'))}));
 const report=await runQueue(selected,{out,identity,inspectInputs:async cell=>({subjects:await verifyInputs(config,cell.kind==='layout'?[cell.subject,'main']:[cell.subject]),runtime:await inspectRuntime(config,cell.engine)}),diagnose:!!args.diagnose,resume:!!args.resume,force:!!args.cell,stopOnFailure:!!args['stop-on-failure'],execute:(cell,attempt,signal)=>childExecution(cell,attempt,configFile,identity,signal)});
 console.log(JSON.stringify({schema:SCHEMA,summary:report.summary,cells:report.cells.map(c=>({id:c.id,status:c.status,reason:c.reason,rows:c.rows})),wholeOrderAccepted:false},null,2));return report.exitCode;
}

module.exports={solarDecodeSites,isSolarDecodeCall,eventsWithinCapture,lifecycleEvidenceForCapture,presentationSegments,workerInjection,createPresentationProbe,validatePresentationTrace,recordPresentationSegment,requirePresentationSegments,ENGINES,PINS,BOUNDARY,PRODUCER_EXIT_CODES,producerExitCode,classifyProducerExit,makePlan,weatherFixture,classifyRequest,newNetworkLedger,installIsolation,assertZeroEscape,serve,validateVideo,validateNativeCapture,validateBoundaryCapture,validateLifecycleCapture,explicitSimReady,lifecycleEvidence,classifyPresentedFrame,readyForWetCell,readyWithoutTimetable,validatePreviewDisclosure,mainControlDiscriminates,acceptanceRows,runQueue,validateAttempt,combineStages,publishHandlerOutcome,readHandlerOutcome,readAttemptEvidence,startManagedProducer,parseArgs,readJSON,timedOut,verifyInputs,inspectRuntime,verifyArtifacts,pngPixels,pixelDiff,browserPreload,executeBrowserCell,HANDLERS};
if(require.main===module)main().then(code=>{process.exitCode=code;},error=>{console.error(error.stack||String(error));process.exitCode=1;});
