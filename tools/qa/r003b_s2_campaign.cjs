'use strict';
// Single S2 entry point. --list performs no browser work. Native execution is Windows-only qualification.
const fs=require('node:fs'),path=require('node:path');
const q=require('./r003b_s2_registration.cjs'),n=require('./r003b_s2_native.cjs');
const ENGINES=['chromium','firefox','webkit'];
const MODES=['normal','reduced','motionfull'];
const HASH='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1';
const CIRRUS={code:2,cloud:35,cloudLow:0,cloudMid:20,cloudHigh:30,temperature:-5,rh:80,dewPoint:-8,wind:2};
const CREP={code:2,cloud:50,cloudLow:0,cloudMid:45,cloudHigh:5,temperature:25,rh:80,dewPoint:18,wind:2};
const registrationFiles=['tools/qa/r003b_s2_campaign.cjs','tools/qa/r003b_s2_registration.cjs','tools/qa/r003b_s2_native.cjs','tools/qa/r003b_s2_clip.cjs','tools/qa/r003b_s2_aureole.mjs','tools/qa/r003b_s1_analysis.cjs','tools/qa/r003b_campaign_common.cjs'];
const campaign={id:'R003B-S2',version:'1',driver:__filename,requiredRows:['S2-01','S2-02','S2-03','S2-04','S2-05','S2-07','S2-08','S2-09','S2-10','S2-11','S2-12'],registrationFiles};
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
 for(const scene of ['owner','day','sunset','cirrus'])cell(engine,'healthy','normal',{tag:scene,scene,rowIds:['S2-09'],priority:40,timeoutMs:360000});
 for(const mode of ['normal','reduced'])cell(engine,'performance',mode,{rowIds:['S2-12'],priority:50,timeoutMs:420000});
 cell(engine,'aureole','normal',{rowIds:['S2-11'],priority:55,timeoutMs:900000});
 for(const mode of ['normal','reduced'])for(const optic of ['halo','sundogs'])cell(engine,'clip',mode,{tag:optic,optic,rowIds:['S2-10'],priority:60,timeoutMs:360000});
}
function overrides(cell,extra={}){
 const reducedMotion=cell.mode==='normal'?'no-preference':'reduce';
 return {hash:HASH+'&simTime=12:30'+(cell.mode==='motionfull'?'&motion=full':''),timezone:'Asia/Riyadh',instant:'2026-09-07T09:30:00Z',weather:{code:0,cloud:0},reducedMotion,...extra};
}
function row(id,result,evidence){return {id,verdict:result.verdict,reason:result.reason,evidence,...(result.metrics?{metrics:result.metrics}:{})};}
function combineResults(items){const order=['FAIL','NOT RUN','INCONCLUSIVE','OWNER','PASS'];return {verdict:order.find(x=>items.some(i=>i.verdict===x))??'NOT RUN',reason:items.map(i=>i.reason??i.verdict).join('; ')};}
async function traceSubject(ctx,role,opts,collect,name){const s=await ctx.openSubject(role,opts);try{const trace=await collect(s);await ctx.writeJSON(name,trace);return trace;}finally{await s.close();}}
function tracePlot(traces){
 const colors=['#3b82f6','#ef4444','#a855f7','#16a34a'];let paths='',labels='';const width=900,height=360,maxT=Math.max(...traces.flatMap(t=>t.trace.frames.map(f=>f.elapsedMs))),maxY=Math.max(1,...traces.flatMap(t=>t.trace.frames.flatMap(f=>Object.values(f.optics).map(o=>Math.hypot(o.x-f.body.x,o.y-f.body.y)))));
 traces.forEach((t,j)=>{const points=t.trace.frames.map(f=>{const error=Math.max(...Object.values(f.optics).filter(o=>o.displayed).map(o=>Math.hypot(o.x-f.body.x,o.y-f.body.y)),0);return (60+f.elapsedMs/maxT*800).toFixed(2)+','+(300-error/maxY*250).toFixed(2);}).join(' ');paths+='<polyline fill="none" stroke="'+colors[j%4]+'" points="'+points+'"/>';labels+='<text x="'+(65+j*210)+'" y="25" fill="'+colors[j%4]+'">'+t.label+'</text>';});
 return '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="360" viewBox="0 0 900 360"><rect width="900" height="360" fill="white"/><g font-family="sans-serif" font-size="12">'+labels+'<path d="M60 45V300H860" fill="none" stroke="black"/>'+[.25,.5].map(v=>'<path d="M60 '+(300-v/maxY*250)+'H860" stroke="#999" stroke-dasharray="4 4"/><text x="5" y="'+(300-v/maxY*250)+'">'+v+'px</text>').join('')+paths+'<text x="300" y="340">Native elapsed time (0–'+Math.round(maxT)+'ms); absolute two-axis optic/body distance</text></g></svg>';
}
async function syntheticCell(ctx){
 const {cell}=ctx,retarget=cell.kind==='retarget',evidence=[];
 const collect=s=>n.sampleSynthetic(s,{jump:cell.jump??20,retarget});
 const traces={};for(const role of ['baseline','control','candidate']){const name=role+'-trace.json';traces[role]=await traceSubject(ctx,role,overrides(cell),collect,name);evidence.push(name);}
 const healthy=q.assessRegistration(traces.candidate),body=q.compareBodyTraces(traces.baseline,traces.candidate),repeat=q.compareBodyTraces(traces.baseline,traces.control);
 const mutants=[];
 const names=cell.jump===20&&!retarget?(cell.mode==='normal'?['old-timing','wrong-easing','percentage','body-timing']:['reduced-scope']):[];
 for(const mutant of names){const file='mutant-'+mutant+'.json',trace=await traceSubject(ctx,'candidate',overrides(cell),s=>n.sampleSynthetic(s,{mutant}),file);const detected=mutant==='body-timing'?q.compareBodyTraces(traces.baseline,trace):q.assessRegistration(trace);mutants.push({mutant,result:detected,rejected:detected.verdict==='FAIL'});evidence.push(file);}
 const controls={verdict:mutants.every(m=>m.rejected)?'PASS':'FAIL',reason:'every executed seeded defect must violate its behavioural metric'};
 let reversal=null,reversalBody=null;
 if(retarget){const reverse={};for(const role of ['baseline','candidate']){const file=role+'-reverse.json';reverse[role]=await traceSubject(ctx,role,overrides(cell),s=>n.sampleSynthetic(s,{retarget:'reverse'}),file);evidence.push(file);}reversal=n.assessRetarget(reverse.candidate);reversalBody=q.compareBodyTraces(reverse.baseline,reverse.candidate);}
 const reg=combineResults([healthy,controls,...(retarget?[n.assessRetarget(traces.candidate),reversal]:[])]),bodyResult=combineResults([body,repeat,...(reversalBody?[reversalBody]:[])]);
 const red=retarget?null:n.assessBaselineCurve(traces.baseline);
 fs.writeFileSync(path.join(ctx.outputDir,'registration.svg'),tracePlot([{label:'baseline',trace:traces.baseline},{label:'candidate',trace:traces.candidate}]));evidence.push('registration.svg');
 const rows=[row(cell.mode==='normal'?'S2-03':'S2-04',reg,evidence),row('S2-05',bodyResult,evidence)];if(red)rows.unshift(row('S2-01',red,evidence));
 return {rows,measurements:{healthy,body,repeat,mutants,red,retarget:retarget?n.assessRetarget(traces.candidate):null,reversal,reversalBody,scope:'native trace only; model predictions are identified separately'}};
}
async function naturalCell(ctx){
 const traces={},evidence=[];const opts=overrides(ctx.cell,{hash:HASH+'&debugOptic=halo'+(ctx.cell.mode==='motionfull'?'&motion=full':''),instant:'2026-09-07T03:40:00Z'});
 for(const role of ['baseline','candidate']){const file=role+'-return.json';traces[role]=await traceSubject(ctx,role,opts,async s=>{
  const trace=await n.sampleNatural(s,{captureAureole:true}),png=require('./r003b_s1_analysis.cjs'),crypto=require('node:crypto');
  for(const [i,sample]of trace.aureole.samples.entries()){if(!sample.pixels)continue;const image={...sample.pixels,data:Uint8Array.from(sample.pixels.data)},bytes=png.encodePng(image),name=role+'-compose-'+String(i).padStart(2,'0')+'.png';fs.writeFileSync(path.join(ctx.outputDir,name),bytes,{flag:'wx'});sample.pixelEvidence={file:name,sha256:crypto.createHash('sha256').update(bytes).digest('hex'),rgbaSha256:crypto.createHash('sha256').update(image.data).digest('hex')};delete sample.pixels;evidence.push(name);}
  return trace;
 },file);evidence.push(file);}
 const frozen=await traceSubject(ctx,'baseline',{...opts,hash:opts.hash+'&simTime=06:40'},s=>n.sampleNatural(s,{frozen:true}),'frozen-control.json');evidence.push('frozen-control.json');
 const actual=traces.baseline.stimulus.nonzeroJump&&traces.candidate.stimulus.nonzeroJump,control=!frozen.stimulus.nonzeroJump;
 const baselineStimulus=n.assessNaturalStimulus(traces.baseline,{baseline:true}),candidateStimulus=n.assessNaturalStimulus(traces.candidate);
 const stimulus=combineResults([{verdict:actual&&control?'PASS':'INCONCLUSIVE',reason:actual&&control?'IntersectionObserver paused; live Date-only+30min produced nonzero J; frozen clock did not':'eased return stimulus or frozen negative control not established'},baselineStimulus,candidateStimulus]);
 const registration=q.assessRegistration(traces.candidate),body=q.compareBodyTraces(traces.baseline,traces.candidate);
 const reason=combineResults([stimulus,registration]);
 const aureole=combineResults([traces.baseline.aureole.result,traces.candidate.aureole.result]);
 return {rows:[row('S2-02',reason,evidence),row(ctx.cell.mode==='normal'?'S2-03':'S2-04',reason,evidence),row('S2-05',combineResults([stimulus,body]),evidence),row('S2-11',aureole,evidence)],measurements:{stimulus,baselineStimulus,candidateStimulus,registration,body,aureole,baselineJump:traces.baseline.stimulus.jump,candidateJump:traces.candidate.stimulus.jump,frozenJump:frozen.stimulus.jump}};
}
async function snapCell(ctx){
 const traces={},results=[],evidence=[];
 for(const role of ['baseline','candidate']){
  const opts=overrides(ctx.cell,{hash:HASH+'&simTime=06:40&debugOptic=halo'+(ctx.cell.mode==='motionfull'?'&motion=full':'')});let collect;
  if(ctx.cell.kind==='firstpaint'){opts.initScripts=[n.firstPaintScript()];collect=n.readFirstPaint;}
  else if(ctx.cell.kind==='clockseek')collect=n.sampleClockSeek;
  else {opts.hash+='&timeScale=1800';collect=async s=>{await n.ready(s);return await (await n.startLiveTrace(s,{durationMs:3400})).result;};}
  const file=role+'-snap.json';traces[role]=await traceSubject(ctx,role,opts,collect,file);evidence.push(file);results.push(q.assessSnap(traces[role],{candidate:role==='candidate'}));
 }
 const mutant=await traceSubject(ctx,'candidate',overrides(ctx.cell),s=>n.sampleSynthetic(s,{mutant:'snap-scope',snap:ctx.cell.kind==='firstpaint'?'sky-initializing':'fast'}),'snap-scope-control.json');evidence.push('snap-scope-control.json');
 const detection=q.assessSnap(mutant,{candidate:true});results.push({verdict:detection.verdict==='FAIL'?'PASS':'FAIL',reason:'snap-scope defect must be rejected'});
 return {rows:[row('S2-07',combineResults(results),evidence)],measurements:{results,detection}};
}
async function gateCCell(ctx){
 const {cell}=ctx;let hash=HASH+'&simTime='+cell.time;if(cell.optic)hash+='&debugOptic='+cell.optic;if(cell.natural==='crepuscular')hash+='&simWx=2&simCloud=50&simTemp=25&simHumid=80';
 const values={},evidence=[];
 for(const role of ['baseline','control','candidate','mutant']){
  const s=await ctx.openSubject(role==='mutant'?'candidate':role,overrides(cell,{hash,weather:cell.weather??{code:0,cloud:0}}));
  try{await n.ready(s);await n.rafDelay(s.frame,3200);values[role]=await q.collectGateC(s,{mutant:role==='mutant'?'centre-screen':null});const file=role+'-gatec.json';await ctx.writeJSON(file,values[role]);await s.frame.locator('.c').screenshot({path:path.join(ctx.outputDir,role+'-gatec.png'),animations:'allow'});evidence.push(file,role+'-gatec.png');}finally{await s.close();}
 }
 const result=q.assessGateC(values);if(cell.natural==='crepuscular'&&!values.candidate.optics.godray.displayed){result.verdict='INCONCLUSIVE';result.reason='natural crepuscular fixture did not paint the godray; no invented force admitted';}
 return {rows:[row('S2-08',result,evidence)],measurements:{...result,natural:cell.natural??null}};
}
async function healthyCell(ctx){
 const png=require('./r003b_s1_analysis.cjs'),{cell}=ctx;let opts=overrides(cell),images={},evidence=[];
 if(cell.scene==='owner')opts={...opts,hash:'#lat=28.5383&lon=-81.3792&label=Central%20FL&method=2&tz=America%2FNew_York&units=c&seed=1&simTime=15:15',timezone:'America/New_York',instant:'2026-09-07T19:15:00Z'};
 if(cell.scene==='sunset')opts.hash=HASH+'&simTime=18:20';if(cell.scene==='cirrus'){opts.hash=HASH+'&simTime=07:00';opts.weather=CIRRUS;}
 let regions,anchorControl;
 for(const role of ['baseline','control','candidate','reverted']){const s=await ctx.openSubject(role==='reverted'?'candidate':role,opts);try{await n.ready(s,{refined:true});await n.rafDelay(s.frame,3200);if(role==='reverted'){anchorControl=await n.revertAnchorOnly(s);await n.rafDelay(s.frame,2800);}const filename=role+'-healthy.png';const buffer=await s.frame.locator('.c').screenshot({path:path.join(ctx.outputDir,filename),animations:'allow'});images[role]=png.decodePng(buffer);evidence.push(filename);const state=await q.collectGateC(s);await ctx.writeJSON(role+'-state.json',state);evidence.push(role+'-state.json');if(role==='baseline'){const masks=png.regionMasks({width:images[role].width,height:images[role].height,dpr:1,card:[0,0,325,530],radius:28,boxes:{header:[[0,0,325,64]],footer:[[0,474,325,56]],glass:[[15,270,295,200]],arc:[[15,65,295,180]]}});regions=masks;}}finally{await s.close();}}
 const result=q.attributeStaticOptics({...images,regions});await ctx.writeJSON('per-pixel-attribution.json',result);await ctx.writeJSON('anchor-reversion-control.json',anchorControl);evidence.push('per-pixel-attribution.json','anchor-reversion-control.json');
 return {rows:[row('S2-09',result,evidence)],measurements:{changed:result.changed,attributed:result.attributed,unattributed:result.unattributed,regions:result.regions}};
}
async function perfTrial(subject){
 await n.ready(subject,{refined:true});await n.rafDelay(subject.frame,3000);
 const supported=await subject.frame.evaluate(()=>{window.__r003bLongTasks=[];const yes=typeof PerformanceObserver==='function'&&PerformanceObserver.supportedEntryTypes.includes('longtask');if(yes){window.__r003bLongTaskObserver=new PerformanceObserver(list=>window.__r003bLongTasks.push(...list.getEntries().map(e=>({startTime:e.startTime,duration:e.duration,name:e.name}))));window.__r003bLongTaskObserver.observe({type:'longtask',buffered:false});}return yes;});
 let session=null,events=[];if(subject.browser.browserType().name()==='chromium'){session=await subject.context.newCDPSession(subject.page);session.on('Tracing.dataCollected',e=>events.push(...e.value));await session.send('Tracing.start',{categories:'toplevel,devtools.timeline,blink.user_timing',transferMode:'ReportEvents'});}
 const trace=await n.sampleSynthetic(subject,{jump:20});
 const longTasks=await subject.frame.evaluate(()=>{window.__r003bLongTaskObserver?.disconnect();return window.__r003bLongTasks;});
 if(session){const done=new Promise(resolve=>session.once('Tracing.tracingComplete',resolve));await session.send('Tracing.end');await done;await session.detach();}
 const gaps=trace.frames.slice(1).map((f,i)=>f.t-trace.frames[i].t),styles=events.filter(e=>['UpdateLayoutTree','RecalculateStyles'].includes(e.name)&&Number.isFinite(e.dur));
 return {trace,p95:q.quantile(gaps,.95),maxGap:Math.max(...gaps),longTasks,longTasksSupported:supported,styleP95Ms:q.quantile(styles.map(e=>e.dur/1000),.95),styleTotalMs:styles.reduce((sum,e)=>sum+e.dur/1000,0),events};
}
async function performanceCell(ctx){
 const trials={},evidence=[];for(const role of ['baseline','control','candidate']){trials[role]=[];for(let trial=1;trial<=3;trial++){const s=await ctx.openSubject(role,overrides(ctx.cell));try{const value=await perfTrial(s),file=role+'-performance-'+trial+'.json';trials[role].push(value);await ctx.writeJSON(file,value);evidence.push(file);}finally{await s.close();}}}
 const comparisons=trials.candidate.map((c,i)=>{const b=trials.baseline[i],k=trials.control[i],envelope=Math.abs(k.p95-b.p95),styleEnvelope=b.styleP95Ms===null?null:Math.abs(k.styleP95Ms-b.styleP95Ms);return {p95:c.p95,baselineP95:b.p95,controlP95:k.p95,envelope,frameOkay:c.p95-b.p95<=envelope,longTasks:c.longTasks.length,styleOkay:styleEnvelope===null||c.styleP95Ms-b.styleP95Ms<=styleEnvelope,styleEnvelope,longTasksSupported:c.longTasksSupported};});
 const failure=comparisons.some(c=>!c.frameOkay||!c.styleOkay||c.longTasks),unsupported=comparisons.some(c=>!c.longTasksSupported);
 const result={verdict:failure?'FAIL':unsupported?'INCONCLUSIVE':'PASS',reason:failure?'candidate exceeds same-tree performance envelope or has a long task':unsupported?'rAF/control evidence collected; this engine exposes no Long Tasks API, so the unobserved long-task criterion remains unresolved':'all three trials within measured same-tree envelope with no long tasks'};
 return {rows:[row('S2-12',result,evidence)],measurements:{comparisons}};
}
async function aureoleCell(ctx){
 const all={},evidence=[];for(const role of ['baseline','candidate']){const s=await ctx.openSubject(role,overrides(ctx.cell,{hash:HASH+'&simTime=12:30&debugOptic=halo'}));try{all[role]=await n.assayAureole(s);const file=role+'-aureole.json';await ctx.writeJSON(file,all[role]);evidence.push(file);}finally{await s.close();}}
 const result=combineResults(Object.values(all).map(a=>a.result));return {rows:[row('S2-11',result,evidence)],measurements:all};
}
async function clipCell(ctx){
 const records=[],evidence=[];
 if(!ctx.options.headed||!ctx.options['capture-ffmpeg']||!ctx.options['capture-ffprobe'])return {rows:[row('S2-10',{verdict:'NOT RUN',reason:'Windows headed FFV1 acquisition requires --headed --capture-ffmpeg --capture-ffprobe'},[])],measurements:{}};
 for(const role of ['baseline','candidate']){const opts=overrides(ctx.cell,{hash:HASH+'&debugOptic='+ctx.cell.optic,instant:'2026-09-07T03:40:00Z',host:{syncPanel:true},headless:false}),s=await ctx.openSubject(role,opts);let clip;
  try{await n.ready(s);await n.rafDelay(s.frame,3000);clip=await n.startNativeClip(s,{outputDir:ctx.outputDir,ffmpeg:ctx.options['capture-ffmpeg'],ffprobe:ctx.options['capture-ffprobe'],fps:ctx.options['capture-fps']??60,fixture:{cell:ctx.cell,role,options:opts},headed:true});const trace=await n.sampleNatural(s);const record=await clip.finish(trace);records.push(record);evidence.push(record.filename,record.trace,record.markers,'clip-'+record.nonce+'.json');}finally{try{await clip?.abort();}finally{await s.close();}}}
 const ready=records.every(r=>r.verdict==='PASS'),failed=records.some(r=>r.verdict==='FAIL'),result={verdict:failed?'FAIL':ready?'OWNER':'INCONCLUSIVE',reason:failed?'decoded footage identity, chronology or required capture criterion failed':ready?'pixel-bound lossless>=30fps sequences are ready for separate physical/experiential judge and owner verdicts':'capture, decoded marker coverage or native/host cadence did not qualify; no nominal-video-FPS substitute'};
 return {rows:[row('S2-10',result,evidence)],measurements:{records}};
}
async function runCell(ctx){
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
if(require.main===module){require('./r003b_campaign_common.cjs').runCampaign({campaign,cells,runCell,argv:process.argv.slice(2),registrationFiles}).then(r=>{process.exitCode=r.exitCode;}).catch(e=>{console.error(e.stack||String(e));process.exitCode=1;});}
module.exports={campaign,cells,runCell,overrides,CIRRUS,CREP,tracePlot};
