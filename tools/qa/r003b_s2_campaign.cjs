'use strict';
// Single S2 entry point. --list performs no browser work. Native execution is Windows-only qualification.
const fs=require('node:fs'),path=require('node:path');
const q=require('./r003b_s2_registration.cjs'),n=require('./r003b_s2_native.cjs');
const Q=require('./r003b_campaign_common.cjs');
const ENGINES=['chromium','firefox','webkit'];
const MODES=['normal','reduced','motionfull'];
const HASH='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1';
const CIRRUS={code:2,cloud:35,cloudLow:0,cloudMid:20,cloudHigh:30,temperature:-5,rh:80,dewPoint:-8,wind:2};
const CREP={code:2,cloud:50,cloudLow:0,cloudMid:45,cloudHigh:5,temperature:25,rh:80,dewPoint:18,wind:2};
const registrationFiles=['tools/qa/r003b_s2_campaign.cjs','tools/qa/r003b_s2_registration.cjs','tools/qa/r003b_s2_native.cjs','tools/qa/r003b_s2_clip.cjs','tools/qa/r003b_s2_aureole.mjs','tools/qa/r003b_s1_analysis.cjs','tools/qa/r003b_s1_capture.cjs','tools/qa/r003b_s1_compare.cjs','tools/qa/r003b_campaign_common.cjs'];
const campaign={id:'R003B-S2',version:'1',driver:__filename,requiredRows:['S2-01','S2-02','S2-03','S2-04','S2-05','S2-07','S2-08','S2-09','S2-10','S2-11','S2-12','X29'],registrationFiles};
const cells=[];
function cell(engine,kind,mode,extra={}){const suffix=extra.tag?'-'+extra.tag:'';cells.push({id:engine+'-'+kind+'-'+mode+suffix,engine,dpr:1,kind,mode,timeoutMs:extra.timeoutMs??240000,priority:extra.priority??50,diagnostic:false,...extra});}
for(const engine of ENGINES){
 for(const mode of MODES){
  const reg=mode==='normal'?'S2-03':'S2-04';
  for(const jump of [20,10])cell(engine,'synthetic',mode,{tag:'j'+jump,jump,rowIds:['S2-01',reg,'S2-05'],diagnostic:jump===20&&mode!=='motionfull',priority:jump===20?1:10,timeoutMs:300000});
  cell(engine,'retarget',mode,{rowIds:[reg,'S2-05'],priority:15});
  cell(engine,'natural',mode,{rowIds:['S2-02',reg,'S2-05','S2-11'],priority:20,timeoutMs:300000});
  for(const kind of ['firstpaint','clockseek','fast'])cell(engine,kind,mode,{rowIds:['S2-07'],priority:25});
 }
 for(const time of ['05:50','12:30','18:55'])for(const optic of ['halo','sundogs','pillar'])cell(engine,'gatec','normal',{tag:time.replace(':','')+'-'+optic,time,optic,rowIds:['S2-08'],priority:30});
 cell(engine,'gatec','normal',{tag:'natural-cirrus',time:'07:00',weather:CIRRUS,natural:'cirrus',rowIds:['S2-08'],priority:31});
 cell(engine,'gatec','normal',{tag:'crepuscular',time:'07:00',weather:CREP,natural:'crepuscular',rowIds:['S2-08'],priority:31});
 for(const scene of ['owner','day','sunset','cirrus'])cell(engine,'healthy','normal',{tag:scene,scene,rowIds:['S2-09',...(scene==='day'?['X29']:[])],priority:40,timeoutMs:scene==='day'?1800000:360000,...(scene==='day'?{viewingSupplement:Q.makeViewingPlan()}:{})});
 for(const mode of ['normal','reduced'])cell(engine,'performance',mode,{rowIds:['S2-12'],priority:50,timeoutMs:420000});
 cell(engine,'aureole','normal',{rowIds:['S2-11'],priority:55,timeoutMs:900000});
 for(const mode of MODES)for(const optic of ['halo','sundogs'])cell(engine,'clip',mode,{tag:optic,optic,rowIds:['S2-02',...(mode==='normal'?[]:['S2-04']),'S2-10'],priority:60,timeoutMs:540000});
}
function overrides(cell,extra={}){
 const reducedMotion=cell.mode==='normal'?'no-preference':'reduce';
 const options={hash:HASH+'&simTime=12:30',timezone:'Asia/Riyadh',instant:'2026-09-07T09:30:00Z',weather:{code:0,cloud:0},reducedMotion,...extra};
 if(cell.mode==='motionfull'){const params=new(require('node:url').URLSearchParams)(options.hash.replace(/^#/,''));params.set('motion','full');options.hash='#'+params.toString();}
 return options;
}
function row(id,result,evidence){return {id,verdict:result.verdict,reason:result.reason,evidence,...(result.metrics?{metrics:result.metrics}:{})};}
function combineResults(items){const order=['FAIL','NOT RUN','INCONCLUSIVE','OWNER','PASS'];return {verdict:order.find(x=>items.some(i=>i.verdict===x))??'NOT RUN',reason:items.map(i=>i.reason??i.verdict).join('; ')};}
const publications=new WeakMap();
function publicationFor(ctx){let publication=publications.get(ctx);if(!publication){publication=n.createMeasurementPublication({adjudicate:value=>value,sink:result=>result.verdict==='FAIL'?ctx.recordRows([result]):undefined});publications.set(ctx,publication);}return publication;}
function checkpoint(ctx,id,result,evidence=[]){const delivered=publicationFor(ctx).publish(row(id,result,evidence));return {...result,verdict:delivered.verdict,reason:delivered.reason};}
function controlResult(result,name){return {verdict:result.verdict==='FAIL'?'PASS':result.verdict==='PASS'?'FAIL':result.verdict,reason:result.verdict==='FAIL'?name+' behavioural defect rejected':result.verdict==='PASS'?name+' behavioural defect escaped its discriminator':name+' discriminator lacks admitted evidence: '+result.reason};}
async function traceSubject(ctx,role,opts,collect,name,observe){if(typeof observe!=='function')throw new Error('trace qualification requires a synchronous measurement sink');const s=await ctx.openSubject(role,opts);let last;const publish=value=>{if(last===value)return;last=value;n.deliverMeasurement(observe,value);};try{const trace=await collect(s,publish);publish(trace);await ctx.writeJSON(name,trace);return trace;}finally{await s.close();}}
function tracePlot(traces){
 const colors=['#3b82f6','#ef4444','#a855f7','#16a34a'];let paths='',labels='';const width=900,height=360,maxT=Math.max(...traces.flatMap(t=>t.trace.frames.map(f=>f.elapsedMs))),maxY=Math.max(1,...traces.flatMap(t=>t.trace.frames.flatMap(f=>Object.values(f.optics).map(o=>Math.hypot(o.x-f.body.x,o.y-f.body.y)))));
 traces.forEach((t,j)=>{const points=t.trace.frames.map(f=>{const error=Math.max(...Object.values(f.optics).filter(o=>o.displayed).map(o=>Math.hypot(o.x-f.body.x,o.y-f.body.y)),0);return (60+f.elapsedMs/maxT*800).toFixed(2)+','+(300-error/maxY*250).toFixed(2);}).join(' ');paths+='<polyline fill="none" stroke="'+colors[j%4]+'" points="'+points+'"/>';labels+='<text x="'+(65+j*210)+'" y="25" fill="'+colors[j%4]+'">'+t.label+'</text>';});
 return '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="360" viewBox="0 0 900 360"><rect width="900" height="360" fill="white"/><g font-family="sans-serif" font-size="12">'+labels+'<path d="M60 45V300H860" fill="none" stroke="black"/>'+[.25,.5].map(v=>'<path d="M60 '+(300-v/maxY*250)+'H860" stroke="#999" stroke-dasharray="4 4"/><text x="5" y="'+(300-v/maxY*250)+'">'+v+'px</text>').join('')+paths+'<text x="300" y="340">Native elapsed time (0–'+Math.round(maxT)+'ms); absolute two-axis optic/body distance</text></g></svg>';
}
async function syntheticCell(ctx){
 const {cell}=ctx,retarget=cell.kind==='retarget',regId=cell.mode==='normal'?'S2-03':'S2-04',evidence=[],traces={};let healthy,body,repeat,red,retargetResult;
 const observe=(role,value,file)=>{traces[role]=value;
  if(role==='baseline'&&!retarget)red=checkpoint(ctx,'S2-01',n.assessBaselineCurve(value),[file]);
  if(role==='control')repeat=checkpoint(ctx,'S2-05',q.compareBodyTraces(traces.baseline,value),['baseline-trace.json',file]);
  if(role==='candidate'){healthy=checkpoint(ctx,regId,q.assessRegistration(value),[file]);body=checkpoint(ctx,'S2-05',q.compareBodyTraces(traces.baseline,value),['baseline-trace.json',file]);if(retarget)retargetResult=checkpoint(ctx,regId,n.assessRetarget(value),[file]);}
 };
 for(const role of ['baseline','control','candidate']){const file=role+'-trace.json';await traceSubject(ctx,role,overrides(cell),(s,onTrace)=>n.sampleSynthetic(s,{jump:cell.jump??20,retarget,onTrace}),file,value=>observe(role,value,file));evidence.push(file);}
 const mutants=[],names=cell.jump===20&&!retarget?(cell.mode==='normal'?['old-timing','wrong-easing','percentage','body-timing']:['reduced-scope']):[];
 for(const mutant of names){const file='mutant-'+mutant+'.json';await traceSubject(ctx,'candidate',overrides(cell),(s,onTrace)=>n.sampleSynthetic(s,{mutant,onTrace}),file,value=>{
  const detected=mutant==='body-timing'?q.compareBodyTraces(traces.baseline,value):q.assessRegistration(value),control=controlResult(detected,mutant);
  mutants.push({mutant,result:detected,control,rejected:detected.verdict==='FAIL'});checkpoint(ctx,regId,control,[file]);if(mutant==='body-timing')checkpoint(ctx,'S2-05',control,[file]);
 });evidence.push(file);}
 const controls=mutants.length?combineResults(mutants.map(m=>m.control)):{verdict:'PASS',reason:'no additional mutant scheduled in this cell'};
 let reversal=null,reversalBody=null;
 if(retarget){const reverse={};for(const role of ['baseline','candidate']){const file=role+'-reverse.json';await traceSubject(ctx,role,overrides(cell),(s,onTrace)=>n.sampleSynthetic(s,{retarget:'reverse',onTrace}),file,value=>{reverse[role]=value;if(role==='candidate'){reversal=checkpoint(ctx,regId,n.assessRetarget(value),[file]);reversalBody=checkpoint(ctx,'S2-05',q.compareBodyTraces(reverse.baseline,value),['baseline-reverse.json',file]);}});evidence.push(file);}}
 const reg=combineResults([healthy,controls,...(retarget?[retargetResult,reversal]:[])]),bodyResult=combineResults([body,repeat,...mutants.filter(m=>m.mutant==='body-timing').map(m=>m.control),...(reversalBody?[reversalBody]:[])]);
 checkpoint(ctx,regId,reg,evidence);checkpoint(ctx,'S2-05',bodyResult,evidence);
 fs.writeFileSync(path.join(ctx.outputDir,'registration.svg'),tracePlot([{label:'baseline',trace:traces.baseline},{label:'candidate',trace:traces.candidate}]));evidence.push('registration.svg');
 const rows=[row(regId,reg,evidence),row('S2-05',bodyResult,evidence)];if(red)rows.unshift(row('S2-01',red,evidence));
 return {rows,measurements:{healthy,body,repeat,mutants,red,retarget:retargetResult,reversal,reversalBody,scope:'native trace only; model predictions are identified separately'}};
}
async function naturalCell(ctx){
 const traces={},frozen={},stimuli={},frozenResults={},evidence=[],regId=ctx.cell.mode==='normal'?'S2-03':'S2-04';let registration,body;
 const opts=overrides(ctx.cell,{hash:HASH+'&debugOptic=halo',instant:'2026-09-07T03:40:00Z',initScripts:[await n.aureolePublicationScript()]});
 const observe=(role,value,file)=>{traces[role]=value;stimuli[role]=checkpoint(ctx,'S2-02',n.assessNaturalStimulus(value,{baseline:role==='baseline'}),[file]);
  if(role==='candidate'){registration=q.assessRegistration(value);checkpoint(ctx,regId,registration,[file]);checkpoint(ctx,'S2-02',registration,[file]);body=checkpoint(ctx,'S2-05',q.compareBodyTraces(traces.baseline,value,{alignment:'target-adoption'}),['baseline-return.json',file]);}
  if(value.aureole)checkpoint(ctx,'S2-11',value.aureole.result,[file]);
 };
 for(const role of ['baseline','candidate']){const file=role+'-return.json';await traceSubject(ctx,role,opts,async(s,onTrace)=>{
  const value=await n.sampleNatural(s,{captureAureole:true,onTrace,onAureoleObservation:result=>checkpoint(ctx,'S2-11',result,[file])});
  const png=require('./r003b_s1_analysis.cjs'),crypto=require('node:crypto');
  for(const [i,sample]of value.aureole.samples.entries()){if(!sample.pixels)continue;const image={...sample.pixels,data:Uint8Array.from(sample.pixels.data)},bytes=png.encodePng(image),name=role+'-compose-'+String(i).padStart(2,'0')+'.png';fs.writeFileSync(path.join(ctx.outputDir,name),bytes,{flag:'wx'});sample.pixelEvidence={file:name,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),rgbaSha256:crypto.createHash('sha256').update(image.data).digest('hex')};delete sample.pixels;evidence.push(name);}
  return value;
 },file,value=>observe(role,value,file));evidence.push(file);}
 for(const role of ['baseline','candidate']){const file=role+'-frozen-control.json',observeFrozen=value=>{frozen[role]=value;frozenResults[role]=q.assessFrozenControl(value,{candidate:role==='candidate'});checkpoint(ctx,'S2-02',frozenResults[role],[file]);checkpoint(ctx,'S2-05',frozenResults[role],[file]);};
  await traceSubject(ctx,role,{...opts,hash:opts.hash+'&simTime=06:40'},(s,onTrace)=>n.sampleNatural(s,{frozen:true,onTrace}),file,observeFrozen);evidence.push(file);
 }
 const stimulus=combineResults([...Object.values(stimuli),...Object.values(frozenResults)]),reason=combineResults([stimulus,registration]),aureole=combineResults([traces.baseline.aureole.result,traces.candidate.aureole.result]),bodyResult=combineResults([stimulus,body]);
 checkpoint(ctx,'S2-02',reason,evidence);checkpoint(ctx,regId,reason,evidence);checkpoint(ctx,'S2-05',bodyResult,evidence);checkpoint(ctx,'S2-11',aureole,evidence);
 return {rows:[row('S2-02',reason,evidence),row(regId,reason,evidence),row('S2-05',bodyResult,evidence),row('S2-11',aureole,evidence)],measurements:{stimulus,baselineStimulus:stimuli.baseline,candidateStimulus:stimuli.candidate,registration,body,aureole,baselineJump:traces.baseline.stimulus.jump,candidateJump:traces.candidate.stimulus.jump,frozen:{baseline:{result:frozenResults.baseline,jump:frozen.baseline.stimulus.jump},candidate:{result:frozenResults.candidate,jump:frozen.candidate.stimulus.jump}}}};
}
async function snapCell(ctx){
 const traces={},results=[],evidence=[];
 for(const role of ['baseline','candidate']){
  const opts=overrides(ctx.cell,{hash:HASH+'&simTime=06:40&debugOptic=halo'});let collect;
  if(ctx.cell.kind==='firstpaint'){opts.initScripts=[n.firstPaintScript()];collect=n.readFirstPaint;}
  else if(ctx.cell.kind==='clockseek')collect=(s,onTrace)=>n.sampleClockSeek(s,{onTrace});
  else {opts.hash+='&timeScale=1800';collect=async(s,onTrace)=>{await n.ready(s);return await (await n.startLiveTrace(s,{durationMs:3400,onTrace})).result;};}
  const file=role+'-snap.json';traces[role]=await traceSubject(ctx,role,opts,collect,file,value=>results.push(checkpoint(ctx,'S2-07',q.assessSnap(value,{candidate:role==='candidate'}),[file])));evidence.push(file);
 }
 let detection;await traceSubject(ctx,'candidate',overrides(ctx.cell),(s,onTrace)=>n.sampleSynthetic(s,{mutant:'snap-scope',snap:ctx.cell.kind==='firstpaint'?'sky-initializing':'fast',onTrace}),'snap-scope-control.json',value=>{detection=q.assessSnap(value,{candidate:true});results.push(checkpoint(ctx,'S2-07',controlResult(detection,'snap-scope'),['snap-scope-control.json']));});evidence.push('snap-scope-control.json');
 return {rows:[row('S2-07',combineResults(results),evidence)],measurements:{results,detection}};
}
async function gateCCell(ctx){
 const {cell}=ctx;let hash=HASH+'&simTime='+cell.time;if(cell.optic)hash+='&debugOptic='+cell.optic;if(cell.natural==='crepuscular')hash+='&simWx=2&simCloud=50&simTemp=25&simHumid=80';
 const values={},evidence=[];
 for(const role of ['baseline','control','candidate','mutant']){
  const s=await ctx.openSubject(role==='mutant'?'candidate':role,overrides(cell,{hash,weather:cell.weather??{code:0,cloud:0}}));
  try{await n.ready(s);await n.rafDelay(s.frame,3200);values[role]=await q.collectGateC(s,{mutant:role==='mutant'?'centre-screen':null});const file=role+'-gatec.json';checkpoint(ctx,'S2-08',q.assessGateC({...values,requiredOptics:q.requiredOpticsForScene(cell)}),[...evidence,file]);await ctx.writeJSON(file,values[role]);await s.frame.locator('.c').screenshot({path:path.join(ctx.outputDir,role+'-gatec.png'),animations:'allow'});evidence.push(file,role+'-gatec.png');}finally{await s.close();}
 }
 const result=q.assessGateC({...values,requiredOptics:q.requiredOpticsForScene(cell)});
 return {rows:[row('S2-08',result,evidence)],measurements:{...result,natural:cell.natural??null}};
}
async function healthyCell(ctx){
 const png=require('./r003b_s1_analysis.cjs'),{cell}=ctx;let opts=overrides(cell),images={},evidence=[];
 if(cell.scene==='owner')opts={...opts,hash:'#lat=28.5383&lon=-81.3792&label=Central%20FL&method=2&tz=America%2FNew_York&units=c&seed=1&simTime=15:15',timezone:'America/New_York',instant:'2026-09-07T19:15:00Z'};
 if(cell.scene==='sunset')opts.hash=HASH+'&simTime=18:20';if(cell.scene==='cirrus'){opts.hash=HASH+'&simTime=07:00';opts.weather=CIRRUS;}
 let regions,anchorControl;
 for(const role of ['baseline','control','candidate','reverted']){const s=await ctx.openSubject(role==='reverted'?'candidate':role,opts);try{await n.ready(s,{refined:true});await n.rafDelay(s.frame,3200);if(role==='reverted'){anchorControl=await n.revertAnchorOnly(s);await n.rafDelay(s.frame,2800);}const filename=role+'-healthy.png';const buffer=await s.frame.locator('.c').screenshot({animations:'allow'});images[role]=png.decodePng(buffer);evidence.push(filename);checkpoint(ctx,'S2-09',q.attributeStaticOptics({...images,regions}),evidence);fs.writeFileSync(path.join(ctx.outputDir,filename),buffer,{flag:'wx'});const state=await q.collectGateC(s);await ctx.writeJSON(role+'-state.json',state);evidence.push(role+'-state.json');if(role==='baseline'){const masks=png.regionMasks({width:images[role].width,height:images[role].height,dpr:1,card:[0,0,325,530],radius:28,boxes:{header:[[0,0,325,64]],footer:[[0,474,325,56]],glass:[[15,270,295,200]],arc:[[15,65,295,180]]}});regions=masks;}}finally{await s.close();}}
 const result=checkpoint(ctx,'S2-09',q.attributeStaticOptics({...images,regions}),evidence);await ctx.writeJSON('per-pixel-attribution.json',result);await ctx.writeJSON('anchor-reversion-control.json',anchorControl);evidence.push('per-pixel-attribution.json','anchor-reversion-control.json');
 return {rows:[row('S2-09',result,evidence)],measurements:{changed:result.changed,attributed:result.attributed,unattributed:result.unattributed,regions:result.regions}};
}
function assessPerformanceTrials(trials,{engine}={}){
 const missing=[],limitations=[],failures=[],comparisons=[];
 function read(value,label){
  const out={frame:null,style:null};if(!value){missing.push(label+' missing trial');return out;}
  const frames=value.trace?.frames,gaps=Array.isArray(frames)?frames.slice(1).map((f,i)=>f.t-frames[i].t):[];
  const frameP95=gaps.length>=2&&gaps.every(g=>Number.isFinite(g)&&g>0)?q.quantile(gaps,.95):null;
  if(value.trace?.completed===true&&value.trace.schema==='r003b-s2-trace/1'&&value.trace.clock==='native-performance-and-rAF'&&Number.isFinite(value.p95)&&Number.isFinite(frameP95)&&Math.abs(value.p95-frameP95)<=1e-6)out.frame=frameP95;else missing.push(label+' finite completed native frame measurement');
  if(!Array.isArray(value.longTasks)||value.longTasks.some(e=>!Number.isFinite(e.duration)||e.duration<0||!Number.isFinite(e.startTime))||value.longTasksComplete!==true)missing.push(label+' complete long-task observation');
  if(value.longTasksSupported!==true)limitations.push(label+' Long Tasks API unavailable');
  if(value.acquisitionErrors?.length)missing.push(label+' acquisition/cleanup: '+value.acquisitionErrors.join('; '));
  if(engine==='chromium'){
   const events=Array.isArray(value.events)?value.events.filter(e=>['UpdateLayoutTree','RecalculateStyles'].includes(e.name)&&e.ph==='X'):[],valid=events.length>0&&events.every(e=>Number.isFinite(e.dur)&&e.dur>=0&&Number.isFinite(e.ts));
   const styleP95=valid?q.quantile(events.map(e=>e.dur/1000),.95):null;
   if(value.styleTrace?.started===true&&value.styleTrace.completed===true&&!value.styleTrace.truncated&&!value.styleTrace.dataLoss&&Number.isFinite(value.styleP95Ms)&&Number.isFinite(styleP95)&&Math.abs(value.styleP95Ms-styleP95)<=1e-6)out.style=styleP95;else missing.push(label+' finite nonempty completed Chromium style trace');
  }
  return out;
 }
 for(let i=0;i<3;i++){
  const values=Object.fromEntries(['baseline','control','candidate'].map(role=>[role,read(trials[role]?.[i],role+' trial '+(i+1))])),candidate=trials.candidate?.[i];
  const longTasks=Array.isArray(candidate?.longTasks)?candidate.longTasks.filter(e=>Number.isFinite(e.startTime)&&Number.isFinite(e.duration)&&e.duration>=50):[];
  if(longTasks.length)failures.push('candidate trial '+(i+1)+' observed '+longTasks.length+' long task(s)');
  const comparison={trial:i+1,longTasks:longTasks.length,frameOkay:null,styleOkay:null};
  for(const [field,label]of [['frame','frame p95'],['style','style p95']]){const b=values.baseline[field],k=values.control[field],c=values.candidate[field];if(![b,k,c].every(Number.isFinite))continue;const envelope=Math.abs(k-b),okay=c-b<=envelope;comparison[field+'Okay']=okay;comparison[field]={baseline:b,control:k,candidate:c,envelope};if(!okay)failures.push('candidate trial '+(i+1)+' '+label+' '+c+'ms exceeds baseline '+b+'ms plus control envelope '+envelope+'ms');}
  comparisons.push(comparison);
 }
 return {verdict:failures.length?'FAIL':missing.length?'NOT RUN':limitations.length?'INCONCLUSIVE':'PASS',reason:failures.length?failures.join('; '):missing.length?'missing required performance evidence: '+missing.join('; '):limitations.length?'native frame comparison complete; '+limitations.join('; '):'three complete trials within the same-tree frame/style envelope and no candidate long task',comparisons,missing,limitations,failures};
}
async function perfTrial(subject,{onObservation}={}){
 if(typeof onObservation!=='function')throw new Error('performance acquisition requires a synchronous measurement sink');
 const engine=subject.browser.browserType().name(),value={engine,trace:null,p95:null,maxGap:null,longTasks:[],longTasksSupported:false,longTasksComplete:false,styleTrace:{required:engine==='chromium',started:false,completed:false},styleP95Ms:null,styleTotalMs:null,events:[],acquisitionErrors:[]};let session=null;
 const emit=()=>n.deliverMeasurement(onObservation,value);
 const receiveTrace=trace=>{if(value.trace===trace)return;value.trace=trace;const gaps=trace.frames.slice(1).map((f,i)=>f.t-trace.frames[i].t);value.p95=q.quantile(gaps,.95);value.maxGap=Math.max(...gaps);emit();};
 const receiveStyles=completion=>{value.styleTrace.completed=true;value.styleTrace.dataLoss=completion?.dataLossOccurred===true;const styles=value.events.filter(e=>['UpdateLayoutTree','RecalculateStyles'].includes(e.name)&&e.ph==='X'&&Number.isFinite(e.dur));value.styleP95Ms=q.quantile(styles.map(e=>e.dur/1000),.95);value.styleTotalMs=styles.length?styles.reduce((sum,e)=>sum+e.dur/1000,0):null;emit();};
 try{
  await n.ready(subject,{refined:true});await n.rafDelay(subject.frame,3000);
  value.longTasksSupported=await subject.frame.evaluate(()=>{window.__r003bLongTasks=[];const yes=typeof PerformanceObserver==='function'&&PerformanceObserver.supportedEntryTypes.includes('longtask');if(yes){window.__r003bLongTaskObserver=new PerformanceObserver(list=>window.__r003bLongTasks.push(...list.getEntries().map(e=>({startTime:e.startTime,duration:e.duration,name:e.name}))));window.__r003bLongTaskObserver.observe({type:'longtask',buffered:false});}return yes;});
  if(engine==='chromium'){session=await subject.context.newCDPSession(subject.page);session.on('Tracing.dataCollected',e=>{if(value.events.length+e.value.length>200000)value.styleTrace.truncated=true;for(const event of e.value){if(value.events.length>=200000)break;value.events.push(event);}});await session.send('Tracing.start',{categories:'toplevel,devtools.timeline,blink.user_timing',transferMode:'ReportEvents'});value.styleTrace.started=true;}
  receiveTrace(await n.sampleSynthetic(subject,{jump:20,onTrace:receiveTrace}));
  const taskObservation=await subject.frame.evaluate(()=>{const observer=window.__r003bLongTaskObserver,queued=observer?observer.takeRecords().map(e=>({startTime:e.startTime,duration:e.duration,name:e.name})):[];return {entries:[...window.__r003bLongTasks,...queued],endedAt:performance.now()};});
  value.longTasks=taskObservation.entries;value.longTasksEndedAt=taskObservation.endedAt;value.longTasksComplete=true;emit();
  if(session){let timer;try{const done=new Promise((resolve,reject)=>{session.once('Tracing.tracingComplete',completion=>{try{receiveStyles(completion);resolve(completion);}catch(error){reject(error);}});timer=setTimeout(()=>reject(new Error('Chromium trace completion deadline')),20000);});await Promise.all([session.send('Tracing.end'),done]);}finally{clearTimeout(timer);}}
 }catch(e){value.acquisitionErrors.push(String(e.message||e));emit();}
 finally{
  try{await subject.frame.evaluate(()=>{window.__r003bLongTaskObserver?.disconnect();delete window.__r003bLongTaskObserver;});}catch(e){value.acquisitionErrors.push('observer cleanup: '+String(e.message||e));}
  if(session)try{await session.detach();}catch(e){value.acquisitionErrors.push('CDP cleanup: '+String(e.message||e));}emit();
 }
 return value;
}
async function performanceCell(ctx){
 const trials={baseline:[],control:[],candidate:[]},evidence=[];
 for(const role of ['baseline','control','candidate'])for(let trial=1;trial<=3;trial++){
  const file=role+'-performance-'+trial+'.json',observe=value=>{trials[role][trial-1]=value;checkpoint(ctx,'S2-12',assessPerformanceTrials(trials,{engine:ctx.cell.engine}),[...evidence,file]);};
  const s=await ctx.openSubject(role,overrides(ctx.cell));try{const value=await perfTrial(s,{onObservation:observe});observe(value);await ctx.writeJSON(file,value);evidence.push(file);}finally{await s.close();}
 }
 const result=assessPerformanceTrials(trials,{engine:ctx.cell.engine});checkpoint(ctx,'S2-12',result,evidence);
 return {rows:[row('S2-12',result,evidence)],measurements:result};
}
async function aureoleCell(ctx){
 const all={},evidence=[];for(const role of ['baseline','candidate']){const s=await ctx.openSubject(role,overrides(ctx.cell,{hash:HASH+'&simTime=12:30&debugOptic=halo',initScripts:[await n.aureolePublicationScript()]}));try{all[role]=await n.assayAureole(s,{onObservation:result=>checkpoint(ctx,'S2-11',result,[role+'-aureole.json'])});const file=role+'-aureole.json';checkpoint(ctx,'S2-11',all[role].result,[file]);await ctx.writeJSON(file,all[role]);evidence.push(file);}finally{await s.close();}}
 const result=combineResults(Object.values(all).map(a=>a.result));return {rows:[row('S2-11',result,evidence)],measurements:all};
}
async function clipCell(ctx){
 const records=[],evidence=[],traceResults={},ids=ctx.cell.rowIds,publish=(result,files=[])=>{for(const id of ids)checkpoint(ctx,id,result,files);};
 if(!ctx.options.headed||!ctx.options['capture-ffmpeg']||!ctx.options['capture-ffprobe'])return {rows:ids.map(id=>row(id,{verdict:'NOT RUN',reason:'required natural clip needs Windows headed FFV1 acquisition with --headed --capture-ffmpeg --capture-ffprobe'},[])),measurements:{}};
 for(const role of ['baseline','control','candidate']){const opts=overrides(ctx.cell,{hash:HASH+'&debugOptic='+ctx.cell.optic,instant:'2026-09-07T03:40:00Z',host:{syncPanel:true},headless:false}),s=await ctx.openSubject(role,opts);let clip,lastTrace;
  try{
   await n.ready(s);await n.rafDelay(s.frame,3000);clip=await n.startNativeClip(s,{outputDir:ctx.outputDir,ffmpeg:ctx.options['capture-ffmpeg'],ffprobe:ctx.options['capture-ffprobe'],fps:ctx.options['capture-fps']??60,fixture:{cell:ctx.cell,role,options:opts,configuration:s.fixture},headed:true,onObservation:result=>publish(result)});
   const observeTrace=value=>{if(lastTrace===value)return;lastTrace=value;clip.observeTrace(value);traceResults[role]=combineResults([n.assessNaturalStimulus(value,{baseline:role!=='candidate'}),...(role==='candidate'?[q.assessRegistration(value)]:[])]);publish(traceResults[role]);};
   const trace=await n.sampleNatural(s,{onTrace:observeTrace});observeTrace(trace);const record=await clip.finish(trace);publish(record,[record.filename,record.trace,record.markers]);records.push(record);evidence.push(record.filename,record.trace,record.markers,'clip-'+record.nonce+'.json');
  }finally{try{await clip?.abort();}finally{await s.close();}}
 }
 const acquisition=combineResults([...records,...Object.values(traceResults)]),viewing=acquisition.verdict==='PASS'?{verdict:'OWNER',reason:'baseline, repeated baseline and candidate natural clips qualify acquisition; separate physical/experiential judges and owner verdicts remain required'}:acquisition;
 return {rows:ids.map(id=>row(id,id==='S2-10'?viewing:acquisition,evidence)),measurements:{records,traceResults}};
}
async function runCellBody(ctx){
 if(['synthetic','retarget'].includes(ctx.cell.kind))return syntheticCell(ctx);
 if(ctx.cell.kind==='natural')return naturalCell(ctx);
 if(['firstpaint','clockseek','fast'].includes(ctx.cell.kind))return snapCell(ctx);
 if(ctx.cell.kind==='gatec')return gateCCell(ctx);
 if(ctx.cell.kind==='healthy')return healthyCell(ctx);
 if(ctx.cell.kind==='performance')return performanceCell(ctx);
 if(ctx.cell.kind==='aureole')return aureoleCell(ctx);
 if(ctx.cell.kind==='clip')return clipCell(ctx);
 throw new Error('unimplemented S2 cell '+ctx.cell.kind);
}
async function runCell(ctx){
 const publication=publicationFor(ctx);
 try{const value=await runCellBody(ctx);
  if(ctx.cell.viewingSupplement){
   // Existing S2 observations reach durable authority before the independent
   // viewing acquisition can fail, time out, or encounter cleanup trouble.
   ctx.recordRows(value.rows.map(result=>publication.resolve(result)));
   const K=require('./r003b_s1_capture.cjs');
   const supplemental=await Q.collectViewingSupplement(ctx,{initScripts:[{script:K.initObservation,arg:{holdMs:0}}],capture:args=>args.meta.viewingTargetUtcMs===null?K.captureRecord({...args,strictLayers:false}):K.captureStable({...args,strictLayers:false})});
   if(!supplemental?.row||supplemental.row.id!=='X29')throw new Error('required X29 viewing result is missing');
   publication.publish(supplemental.row);value.rows.push(supplemental.row);value.measurements={...value.measurements,viewingSupplement:supplemental.packet};
  }
  return {...value,rows:value.rows.map(result=>publication.resolve(result)),measurements:{...value.measurements,publication:publication.snapshot()}};}
 catch(error){error.measurementPublication=publication.incomplete(error);throw error;}
}
if(require.main===module){require('./r003b_campaign_common.cjs').runCampaign({campaign,cells,runCell,argv:process.argv.slice(2),registrationFiles}).then(r=>{process.exitCode=r.exitCode;}).catch(e=>{console.error(e.stack||String(e));process.exitCode=1;});}
module.exports={campaign,cells,runCell,overrides,CIRRUS,CREP,tracePlot,assessPerformanceTrials,perfTrial};
