/** Strict post-analysis of retained annual event histories; no resimulation. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import {HERE,equivalentTarget,nativeAt} from './model.mjs';
import {phaseAtUtcMs} from '../astronomy/schlyter-analytic.mjs';
const annual=JSON.parse(fs.readFileSync(path.join(HERE,'annual-results.json'),'utf8'));
if(annual.rows.length!==10)throw new Error('Complete all ten annual rows before history analysis');
const start=Date.parse(annual.fixture.start),end=Date.parse(annual.fixture.end),iso=t=>new Date(t).toISOString();
const taper=annual.domains.taper.map(x=>({start:Date.parse(x.start),end:Date.parse(x.end)}));
const wrong=annual.domains.wrong.map(x=>({start:Date.parse(x.start),end:Date.parse(x.end)}));
function read(name){return JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(HERE,name+'-events.json.gz'))));}
function union(xs){const out=[];for(const x of xs.sort((a,b)=>a.start-b.start)){const last=out.at(-1);if(last&&x.start<=last.end)last.end=Math.max(last.end,x.end);else out.push({...x});}return out;}
function hours(xs){return xs.reduce((s,x)=>s+x.end-x.start,0)/3600000;}
function insideHours(xs,ys){let sum=0,j=0;for(const x of xs){while(j<ys.length&&ys[j].end<=x.start)j++;for(let k=j;k<ys.length&&ys[k].start<x.end;k++)sum+=Math.max(0,Math.min(x.end,ys[k].end)-Math.max(x.start,ys[k].start));}return sum/3600000;}
function rejoinInQuietWindow(diffs,a,b){
  let last=a;for(const d of diffs){if(d.end<=a)continue;if(d.start>=b)break;if(d.end>=b)return null;last=d.end;}
  return last<b?last:null;
}
function strictTails(forcing,diffs){
  return forcing.map((f,i)=>{
    let joined=null,quietIndex=null;
    for(let j=i;j<forcing.length;j++){
      const candidate=rejoinInQuietWindow(diffs,forcing[j].end,forcing[j+1]?.start??end);
      if(candidate!==null){joined=candidate;quietIndex=j;break;}
    }
    return {entryUtc:iso(f.end),forcingStartUtc:iso(f.start),rejoinedUtc:joined===null?null:iso(joined),durationSeconds:joined===null?null:(joined-f.end)/1000,crossedLaterForcingIntervals:quietIndex===null?forcing.length-i-1:quietIndex-i,yearRightCensored:joined===null,lowerBoundSeconds:joined===null?(end-f.end)/1000:null,firstQuietIntervalAfterExitRejoined:quietIndex===i};
  });
}
const baseline=read('main-native');
function stateAt(events,t){let lo=0,hi=events.length;while(lo<hi){const m=(lo+hi)>>>1;if(events[m].t<=t)lo=m+1;else hi=m;}return events[Math.max(0,lo-1)];}
function pairCounts(a,b){
  const times=[...new Set([start,end,...a.map(e=>e.t),...b.map(e=>e.t)])].sort((a,b)=>a-b);let ai=0,bi=0,intervals=0,changedIntervals=0,changedMs=0;const pairs=new Set();
  let old=null;
  for(let i=0;i<times.length-1;i++){
    const t=times[i];while(ai+1<a.length&&a[ai+1].t<=t)ai++;while(bi+1<b.length&&b[bi+1].t<=t)bi++;
    const aa=a[ai].accepted,bb=b[bi].accepted;
    const target=x=>x?[x.fraction,x.sunX,x.sunY,x.waxing,x.tier,x.capturedFraction]:null;
    const key=JSON.stringify([target(aa),target(bb)]);if(key!==old){intervals++;old=key;if(!equivalentTarget(aa,bb))changedIntervals++;}
    if(!equivalentTarget(aa,bb)){pairs.add(key);changedMs+=times[i+1]-t;}
  }
  return {distinctSequentialPairIntervals:intervals,changedPairIntervals:changedIntervals,uniqueChangedTargetPairs:pairs.size,changedPairHours:changedMs/3600000};
}
function intervalStats(events,a,b){
  const rows=events.filter(e=>e.t>=a&&e.t<b),initialEvents=rows.filter(e=>e.event==='initial');
  let state=stateAt(events,a),at=a,initialMs=0;
  for(const e of rows){if(state.accepted?.tier==='initial')initialMs+=e.t-at;at=e.t;state=e;}
  if(state.accepted?.tier==='initial')initialMs+=b-at;
  return {interval:'half-open; rejoin adoption is counted separately at the endpoint',submissions:rows.filter(e=>e.event==='request').length,adoptions:rows.filter(e=>e.event==='adopt').length,adoptionsAtEnd:events.filter(e=>e.t===b&&e.event==='adopt').length,initialReplacements:initialEvents.length,initialTierSeconds:initialMs/1000};
}
const output={evidenceClass:'Strict durable state reconvergence on the retained finite2026 event trajectories; no pixel comparison',sourceCommit:annual.sourceCommit,fixture:annual.fixture,
  definitions:{entry:'First quarter-second poll at or after each compact taper support exit (|Schlyter rate|>=.01/day). W_S (main effective versus candidate Schlyter direction) lies inside T in this stated held-:37 fixture. Full-lead forcing-origin H starts at W_S exits.',oracleDistinction:'W_S is direct candidate/main target-law forcing, NOT independent-oracle W_DE441. R is candidate Schlyter versus DE441 residual timing; see oracle-domains.json. W_S-exit H does not qualify a W_DE441-only amendment.',exit:'First subsequent instant OUTSIDE forcing where accepted target+tier, pending target+completion instant, record scheduling regime/direction and operative earliest dispatch bound agree with main, and stay equal until the next forcing entry or year end. A coincidental match inside a later T does not end H. Rendezvous mode must have completed.',counterIdentity:'Local serial/token counters and immutable metadata not affecting target or scheduling are excluded. The dispatch gate is max(now,pending completion,monotonic deadline); a redundant I70 gate during a70s pending job is behaviorally identical.',censoring:'Failure to rejoin before next T is a local censored tail; continue across later T intervals to search for a durable quiet-interval rejoin. Failure by2027-01-01 is year-right-censored. Do not report largest finite observation as the maximum when any tail is censored.',coherent:'Different captured-fraction law makes ordinary target disagreement intrinsic, not solely cache history. H is ineligible to authorize that model change.'},rows:[],samples:[]};
for(const row of annual.rows){
  const data=read(row.policy),tails=strictTails(taper,data.comparison.stateDiff),forcing=row.definition.lead==='sign'?wrong:taper;
  const forcingTails=strictTails(forcing,data.comparison.stateDiff),finite=tails.filter(x=>!x.yearRightCensored).sort((a,b)=>b.durationSeconds-a.durationSeconds),censored=tails.filter(x=>x.yearRightCensored);
  const finiteForcing=forcingTails.filter(x=>!x.yearRightCensored).sort((a,b)=>b.durationSeconds-a.durationSeconds),censoredForcing=forcingTails.filter(x=>x.yearRightCensored);
  const h=union(tails.map(x=>({start:Date.parse(x.entryUtc),end:x.rejoinedUtc?Date.parse(x.rejoinedUtc):end}))),hf=union(forcingTails.map(x=>({start:Date.parse(x.entryUtc),end:x.rejoinedUtc?Date.parse(x.rejoinedUtc):end})));
  const summary={policy:row.policy,submissions:row.submissions,adoptions:row.adoptions,geometryCancellations:row.cancelled-row.scopeInvalidations,scopeInvalidations:row.scopeInvalidations,initialRenders:row.initialRenders,postFirstRefinedAbsentSeconds:row.postFirstRefinedAbsentMs/1000,minimumDispatchIntervalSeconds:row.minimumDispatchIntervalMs/1000,maximumPresentedErrorPx:row.maximumPresentedErrorPx,maximumAdoptionErrorPx:row.maximumAdoptionErrorPx,prospectiveBlockedPolls:row.prospectiveBlockedPolls,rendezvousCount:row.rendezvousCount??0,
    acceptedTargetDifferentHours:row.acceptedTargetDifferentHours,stateDifferentHours:row.requestAndAcceptedStateDifferentHours,targetDifferentOutsideTaperHours:row.acceptedTargetDifferentOutsideTaperHours,
    localTailsRejoinedBeforeNextT:tails.filter(x=>x.firstQuietIntervalAfterExitRejoined).length,wholeYearDurableTailsRejoined:finite.length,wholeYearCensoredTails:censored.length,
    historyEntryDomain:row.definition.lead==='sign'?'W_S exit':'T exit',wholeYearForcingTailsRejoined:finiteForcing.length,wholeYearForcingTailsCensored:censoredForcing.length,
    qualifiedMaximumHistorySeconds:row.definition.geometry==='native'&&censoredForcing.length===0?(finiteForcing[0]?.durationSeconds??0):null,
    qualifiedMaxTaperExitHistorySeconds:row.definition.geometry==='native'&&censored.length===0?(finite[0]?.durationSeconds??0):null,
    qualifiedMaxForcingExitHistorySeconds:row.definition.geometry==='native'&&censoredForcing.length===0?(finiteForcing[0]?.durationSeconds??0):null,
    largestObservedFiniteForcingHistorySeconds:finiteForcing[0]?.durationSeconds??null,worstObservedForcingHistory:finiteForcing[0]??null,
    largestObservedFiniteDurableHistorySeconds:finite[0]?.durationSeconds??null,worstObservedDurableHistory:finite[0]??null,
    historyQualification:row.definition.geometry==='schlyter'?'ineligible: ongoing model change':censoredForcing.length?'NOT QUALIFIED: year-right-censored tails':'qualified ONLY for this numerical2026 fixture; may overlap later forcing intervals',
    unionTaperHistoryHours:hours(h),unionTaperHistoryOutsideTHours:hours(h)-insideHours(h,taper),unionForcingHistoryHours:hours(hf),unionForcingHistoryOutsideForcingHours:hours(hf)-insideHours(hf,forcing),
    tails,forcingTails,censoredTailDetails:censored};
  if(['mixed-taper-current-band','mixed-taper-shadow-main-rendezvous'].includes(row.policy))Object.assign(summary,pairCounts(baseline.events,data.events));
  if(row.policy==='mixed-taper-shadow-main-rendezvous'){
    summary.rejoinEpisodes=tails.map(tail=>{
      const a=Date.parse(tail.entryUtc),b=Date.parse(tail.rejoinedUtc),t=Date.parse(tail.forcingStartUtc),main=intervalStats(baseline.events,t,b),candidate=intervalStats(data.events,t,b),H=intervalStats(data.events,a,b);
      return {...tail,H,forcingPlusHistory:{main,candidate,submissionDifference:candidate.submissions-main.submissions}};
    });
    summary.maximumInitialReplacementsWithinOneH=Math.max(...summary.rejoinEpisodes.map(x=>x.H.initialReplacements));
    summary.maximumInitialTierSecondsWithinOneH=Math.max(...summary.rejoinEpisodes.map(x=>x.H.initialTierSeconds));
    summary.forcingPlusHistoryIntervalsWithMoreSubmissionsThanMain=summary.rejoinEpisodes.filter(x=>x.forcingPlusHistory.submissionDifference>0).length;
    summary.maximumForcingPlusHistorySubmissionIncrease=Math.max(...summary.rejoinEpisodes.map(x=>x.forcingPlusHistory.submissionDifference));
  }
  output.rows.push(summary);
  if(row.policy!=='main-native'){
    const worst=finite[0]??censored[0];
    if(worst){const t0=Date.parse(worst.entryUtc),join=worst.rejoinedUtc?Date.parse(worst.rejoinedUtc):end;
      for(const [label,t] of [['at-T-exit',t0],['70s-after-exit',Math.min(t0+70000,end-250)],['last-quarter-second-before-rejoin',Math.max(t0,join-250)],['rejoined-or-year-end',Math.min(join,end-250)]]){
        const main=stateAt(baseline.events,t),candidate=stateAt(data.events,t),heldAt=Math.floor((t-(start+37000))/60000)*60000+start+37000,p=phaseAtUtcMs(t);
        output.samples.push({policy:row.policy,label,t,utc:iso(t),heldNative:nativeAt(heldAt),schlyter:{fraction:p.fraction,ratePerDay:p.ratePerDay,direction:p.direction},main:{accepted:main.accepted,pending:main.pending,nextDispatch:main.nextDispatch},candidate:{accepted:candidate.accepted,pending:candidate.pending,nextDispatch:candidate.nextDispatch,rendezvousActive:candidate.rendezvousActive},targetEqual:equivalentTarget(main.accepted,candidate.accepted)});
      }
    }
  }
  console.log(JSON.stringify({policy:summary.policy,finite:finite.length,censored:censored.length,maxQualifiedSeconds:summary.qualifiedMaximumHistorySeconds,maxObservedSeconds:summary.largestObservedFiniteDurableHistorySeconds,pairCount:summary.uniqueChangedTargetPairs,changedTargetHours:summary.acceptedTargetDifferentHours,historyHoursOutsideT:summary.unionTaperHistoryOutsideTHours}));
}
output.hashes={annualResults:crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE,'annual-results.json'))).digest('hex'),analysisScript:crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE,'history-analysis.mjs'))).digest('hex')};
fs.writeFileSync(path.join(HERE,'history-results.json'),JSON.stringify(output,null,2)+'\n');
fs.writeFileSync(path.join(HERE,'comparison-samples.json'),JSON.stringify({evidenceClass:output.evidenceClass,fixture:output.fixture,samples:output.samples},null,2)+'\n');
