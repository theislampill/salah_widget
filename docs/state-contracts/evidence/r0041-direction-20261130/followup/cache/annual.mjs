import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {HERE,ROOT,Trajectory,POLICIES,run,POLL,equivalentTarget,equivalentState} from './model.mjs';
const start=Date.parse('2026-01-01T00:00:00Z'),end=Date.parse('2027-01-01T00:00:00Z');
const sourceFiles=['moon/src/moon-native.mjs','moon/src/moon-precision.mjs','moon/tests/host.test.cjs','src/native/index.html','docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/schlyter-analytic.mjs','docs/state-contracts/evidence/r0041-direction-20261130/followup/cache/model.mjs','docs/state-contracts/evidence/r0041-direction-20261130/followup/cache/annual.mjs'];
const sourceHashes=Object.fromEntries(sourceFiles.map(file=>[file,crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,file))).digest('hex')]));
const tr=new Trajectory({start,end,anchor:start+37000});
const iso=t=>new Date(t).toISOString();
const clipped=xs=>xs.filter(x=>x.end>start&&x.start<end).map(x=>({start:Math.max(start,x.start),end:Math.min(end,x.end)}));
function intervalsFromEvents(times,predicate){
  const out=[];let active=null;
  for(let i=0;i<times.length-1;i++){const t=times[i];if(predicate(t)){if(active===null)active=t;}else if(active!==null){out.push({start:active,end:t});active=null;}}
  if(active!==null)out.push({start:active,end:times.at(-1)});return out;
}
function merge(xs){const out=[];for(const x of xs.sort((a,b)=>a.start-b.start)){const last=out.at(-1);if(last&&x.start<=last.end)last.end=Math.max(last.end,x.end);else out.push({...x});}return out;}
const overlap=(a,b)=>Math.max(0,Math.min(a.end,b.end)-Math.max(a.start,b.start));
function intersectHours(xs,ys){let total=0,j=0;for(const a of xs){while(j<ys.length&&ys[j].end<=a.start)j++;for(let k=j;k<ys.length&&ys[k].start<a.end;k++)total+=overlap(a,ys[k]);}return total/3600000;}
const hours=xs=>xs.reduce((s,x)=>s+x.end-x.start,0)/3600000;
const rootPolls=tr.boundaries.roots.map(x=>Math.ceil((x.at-start)/POLL)*POLL+start);
const taperPolls=tr.boundaries.taper.map(x=>({at:Math.ceil((x.at-start)/POLL)*POLL+start,enter:x.enter}));
const taper=[];let active=Math.abs(tr.phase(start).ratePerDay)<.01?start:null;
for(const x of taperPolls){if(x.enter)active=x.at;else if(active!==null){taper.push({start:active,end:x.at});active=null;}}
if(active!==null)taper.push({start:active,end});
const times=new Set([start,end,...rootPolls]);for(let t=start+37000;t<end;t+=60000)times.add(t);
let rootIndex=0,physicalDirection=tr.phase(start).direction;
const wrong=intervalsFromEvents([...times].sort((a,b)=>a-b),t=>{while(rootIndex<rootPolls.length&&rootPolls[rootIndex]<=t){physicalDirection*=-1;rootIndex++;}return tr.snapshot(t).effectiveDirection!==physicalDirection;});
const taperOrWrong=merge([...taper,...wrong]);
function statesAtEvents(result){
  const states=[];for(const e of result.events){const s={t:e.t,accepted:e.accepted,pending:e.pending,nextDispatch:e.nextDispatch,rendezvousActive:e.rendezvousActive};if(states.at(-1)?.t===e.t)states[states.length-1]=s;else states.push(s);}return states;
}
function compare(main,other){
  const a=statesAtEvents(main),b=statesAtEvents(other);
  const knots=new Set([start,end,...a.map(x=>x.t),...b.map(x=>x.t)]);
  for(const s of b)if(s.nextDispatch>start&&s.nextDispatch<end)knots.add(s.nextDispatch);
  const ts=[...knots].sort((a,b)=>a-b);let ai=0,bi=0;
  const targetDiff=[],stateDiff=[];let td=null,sd=null;
  for(let k=0;k<ts.length-1;k++){
    const t=ts[k];while(ai+1<a.length&&a[ai+1].t<=t)ai++;while(bi+1<b.length&&b[bi+1].t<=t)bi++;
    const teq=equivalentTarget(a[ai].accepted,b[bi].accepted),seq=equivalentState(a[ai],b[bi],t);
    if(!teq){if(td===null)td=t;}else if(td!==null){targetDiff.push({start:td,end:t});td=null;}
    if(!seq){if(sd===null)sd=t;}else if(sd!==null){stateDiff.push({start:sd,end:t});sd=null;}
  }
  if(td!==null)targetDiff.push({start:td,end});if(sd!==null)stateDiff.push({start:sd,end});
  return {targetDiff,stateDiff};
}
function firstEqualityAfter(t,diffs,limit=end){const hit=diffs.find(x=>x.start<=t&&x.end>t);const equal=hit?hit.end:t;return equal<limit?equal:null;}
function tails(forcing,diffs,roots){
  return forcing.map((f,i)=>{
    const horizon=forcing[i+1]?.start??end,first=firstEqualityAfter(f.end,diffs,horizon);
    const last=diffs.filter(x=>x.end>f.end&&x.start<horizon).at(-1);
    const durable=last?last.end<horizon?last.end:null:f.end;
    const associated=roots.filter(t=>t>=f.start&&t<=f.end),firstYear=firstEqualityAfter(f.end,diffs,end);
    return {forcingEntry:iso(f.start),forcingExit:iso(f.end),nextForcingEntry:iso(horizon),associatedRoots:associated.map(iso),firstRejoinedAt:first===null?null:iso(first),durableRejoinedAt:durable===null?null:iso(durable),durationSeconds:durable===null?null:(durable-f.end)/1000,censored:durable===null,censorReason:durable===null?(horizon===end?'year endpoint':'next forcing interval'):null,lowerBoundSeconds:durable===null?(horizon-f.end)/1000:null,firstRejoinedAcrossWholeYearAt:firstYear===null?null:iso(firstYear),firstRejoinAcrossWholeYearSeconds:firstYear===null?null:(firstYear-f.end)/1000,crossedSubsequentForcingEntries:firstYear===null?forcing.slice(i+1).length:forcing.slice(i+1).filter(x=>x.start<firstYear).length,wholeYearRightCensored:firstYear===null,wholeYearLowerBoundSeconds:firstYear===null?(end-f.end)/1000:null};
  });
}
const output={evidenceClass:'Numerical event-driven census validated against exact250ms VM windows; no rendered pixel claim',sourceCommit:'004339e4741a4478c49dc963489f4ad50f3cf20d',fixture:{start:iso(start),end:iso(end),coldStart:true,nativeSnapshotAnchor:'each UTC minute at :37; initial held capture 2025-12-31T23:59:37Z',timeScale:1,up:1,dpr:1,currentAndMaximumDiameterPx:104,pollMs:250,workerMs:70000,forecastMs:90000},domains:{taperHours:hours(taper),wrongEffectiveLeadHours:hours(wrong),wrongOrTaperHours:hours(taperOrWrong),taper:clipped(taper).map(x=>({start:iso(x.start),end:iso(x.end)})),wrong:clipped(wrong).map(x=>({start:iso(x.start),end:iso(x.end)}))},rows:[],hashes:{...sourceHashes}};
let baseline=null;
const rendezvousPolicy={...POLICIES.find(p=>p.name==='mixed-taper-qualified-dispatch'),name:'mixed-taper-shadow-main-rendezvous',rendezvous:true};
for(const policy of [...POLICIES,rendezvousPolicy]){
  const began=performance.now();tr.phases.clear();
  const result=run(tr,policy,{rendezvous:policy.rendezvous?{requests:baseline.events.filter(x=>x.event==='request')}:null});
  if(!baseline)baseline=result;
  const compared=compare(baseline,result),forcing=policy.lead==='sign'?wrong:taperOrWrong;
  const rootTails=tails(taper,compared.stateDiff,rootPolls),forcingTails=tails(forcing,compared.stateDiff,rootPolls);
  const finite=rootTails.filter(x=>!x.censored).sort((a,b)=>b.durationSeconds-a.durationSeconds);
  const finiteYear=rootTails.filter(x=>!x.wholeYearRightCensored).sort((a,b)=>b.firstRejoinAcrossWholeYearSeconds-a.firstRejoinAcrossWholeYearSeconds);
  const row={policy:policy.name,definition:policy,...result.stats,eventEvaluations:result.steps,elapsedSeconds:(performance.now()-began)/1000,
    acceptedTargetDifferentHours:hours(compared.targetDiff),requestAndAcceptedStateDifferentHours:hours(compared.stateDiff),
    acceptedTargetDifferentOutsideTaperHours:hours(compared.targetDiff)-intersectHours(compared.targetDiff,taper),
    acceptedTargetDifferentOutsideWrongOrTaperHours:hours(compared.targetDiff)-intersectHours(compared.targetDiff,taperOrWrong),
    stateDifferentOutsideForcingHours:hours(compared.stateDiff)-intersectHours(compared.stateDiff,forcing),
    historyScope:policy.geometry==='schlyter'?'NOT HISTORY ONLY: ordinary captured-fraction model is different; no W/T/H compatibility claim':'same rendered native fraction; history compared to unchanged main',
    taperExitTails:rootTails,forcingExitTails:forcingTails,finiteTaperTails:finite.length,censoredTaperTails:rootTails.length-finite.length,maximumObservedFiniteTaperTailSeconds:finite[0]?.durationSeconds??null,worstFiniteTaperTail:finite[0]??null,
    wholeYearFiniteTaperTails:finiteYear.length,wholeYearCensoredTaperTails:rootTails.length-finiteYear.length,maximumObservedWholeYearFirstRejoinSeconds:finiteYear[0]?.firstRejoinAcrossWholeYearSeconds??null,worstWholeYearFirstRejoin:finiteYear[0]??null,
    maximumTaperTailQualified:policy.geometry==='native'&&rootTails.every(x=>!x.censored),
    limits:['Finite2026 fixture only; no clock/latency/footprint or production forecast theorem.','Scene-target equality is not byte-identical rendered pixels.','No fake-buffer presence or opacity claim.']};
  const filename=policy.name+'-events.json.gz',bytes=zlib.gzipSync(JSON.stringify({policy,events:result.events,comparison:compared}),{level:6});fs.writeFileSync(path.join(HERE,filename),bytes);output.hashes[filename]=crypto.createHash('sha256').update(bytes).digest('hex');
  output.rows.push(row);fs.writeFileSync(path.join(HERE,'annual-results.json'),JSON.stringify(output,null,2)+'\n');
  console.log(JSON.stringify({policy:row.policy,submissions:row.submissions,adoptions:row.adoptions,cancelled:row.cancelled,scopeInvalidations:row.scopeInvalidations,postFirstRefinedAbsentHours:row.postFirstRefinedAbsentMs/3600000,acceptedDifferentHours:row.acceptedTargetDifferentHours,stateDifferentHours:row.requestAndAcceptedStateDifferentHours,finiteTails:row.finiteTaperTails,censoredTails:row.censoredTaperTails,maxObservedSeconds:row.maximumObservedFiniteTaperTailSeconds,qualified:row.maximumTaperTailQualified,elapsedSeconds:row.elapsedSeconds,events:result.events.length}));
}
for(const file of sourceFiles){const now=crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT,file))).digest('hex');if(now!==sourceHashes[file])throw new Error('Research source changed during census: '+file);}
fs.writeFileSync(path.join(HERE,'annual-results.json'),JSON.stringify(output,null,2)+'\n');
