/** Read-only instrumented copy of the existing host rig. Fake buffers, no pixels. */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import crypto from 'node:crypto';
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {ROOT,B,R,D,A,POLL,JOB,HORIZON,alpha} from './model.mjs';
const require=createRequire(import.meta.url),sourceDir=path.join(ROOT,'moon/src'),testDir=path.join(ROOT,'moon/tests');
const hostTest=fs.readFileSync(path.join(testDir,'host.test.cjs'),'utf8');
const from=hostTest.indexOf('function rig('),to=hostTest.indexOf('\n}\n',from)+3;
const rigSource=hostTest.slice(from,to);
function replace(s,a,b){assert.equal(s.split(a).length,2,'unique instrumentation: '+a.slice(0,70));return s.replace(a,b);}
function makeRig(policy){
  const reads=Object.create(fs);
  reads.readFileSync=(file,...rest)=>{
    let s=fs.readFileSync(file,...rest);
    if(path.resolve(file)!==path.join(sourceDir,'moon-native.mjs'))return s;
    if(policy.lead==='taper'){
      s=replace(s,'const d=s.phaseDirection;if((s.timeScale??1)<=0||(d!==1&&d!==-1))return nativeCalendarMoonScene(s,p);','const d=s.phaseDirection;if((s.timeScale??1)<=0||![-1,0,1].includes(d))return nativeCalendarMoonScene(s,p);');
      s=replace(s,'const out=nativeCalendarMoonScene({...s,waxing:d===1},p);out.sun=[out.sun[0],(s.waxing?1:-1)*Math.abs(out.sun[1]),out.sun[2]];out.waxing=s.waxing;out.leadDirection=d;return out;',
        'const out=nativeCalendarMoonScene({...s,waxing:d===1},p);const a0=Math.acos(2*s.fraction-1),signal=s.phaseLeadSignal,a=Math.max(0,Math.min(Math.PI,a0-(2*PHASE_POSITION_BUDGET/s.maximumPhaseDiameter)*(1-1e-9)*signal));out.fraction=(1+Math.cos(a))/2;out.sun=[Math.cos(a),(s.waxing?1:-1)*Math.sin(a),0];out.waxing=s.waxing;out.leadDirection=d;out.leadSignal=signal;return out;');
    }
    if(policy.scheduler!=='legacy'){
      const oldRegime=policy.scheduler==='record-band'?'&&Math.abs(record.scene.leadSignal??record.scene.leadDirection??(record.scene.waxing?1:-1))===1':'';
      s=replace(s,'const phaseError=(record,s)=>Math.abs(phaseDrift(record,s));',
        `const phaseError=(record,s)=>Math.abs(phaseDrift(record,s));\nconst cacheRefreshDue=(record,s)=>Math.abs(s.phaseLeadSignal)===1${oldRegime}?phaseDrift(record,s)>=PHASE_POSITION_BUDGET/4:s.cacheForecastFractions.some(f=>s.phaseDiameter/2*Math.abs(Math.acos(2*f-1)-Math.acos(2*record.scene.fraction-1))>=PHASE_POSITION_BUDGET);`);
      assert.equal(s.split('phaseDrift(accepted,s)<PHASE_POSITION_BUDGET/4').length,3);
      s=s.replaceAll('phaseDrift(accepted,s)<PHASE_POSITION_BUDGET/4','!cacheRefreshDue(accepted,s)');
    }
    if(policy.interval||policy.prospective){
      s=replace(s,"let initialHeadEligible=true,bootCache='force-cache',adoptions=0,publishedToken=null;", "let initialHeadEligible=true,bootCache='force-cache',adoptions=0,publishedToken=null;let researchNextDispatch=-Infinity;");
      s=replace(s,'const id=++serial,geometry=scene(s);pending={id,key:key(s),scope:scope(s),epoch};',
        `if(now<researchNextDispatch)return;const geometry=scene(s);${policy.prospective?'if(s.cacheForecastFractions.some(f=>s.phaseDiameter/2*Math.abs(Math.acos(2*f-1)-Math.acos(2*geometry.fraction-1))>=PHASE_POSITION_BUDGET))return;':''}researchNextDispatch=now+${policy.interval??0};const id=++serial;pending={id,key:key(s),scope:scope(s),epoch};`);
    }
    if(policy.rendezvous){
      s=replace(s,'if(matches(pending,s)||(!force&&matches(accepted,s)&&!accepted.initial&&!cacheRefreshDue(accepted,s)))return;',
        'if(matches(pending,s)||(!force&&!s.researchForceRendezvous&&matches(accepted,s)&&!accepted.initial&&!cacheRefreshDue(accepted,s)))return;');
      s=replace(s,'if(matches(accepted,s)&&!cacheRefreshDue(accepted,s)){','if(!s.researchForceRendezvous&&matches(accepted,s)&&!cacheRefreshDue(accepted,s)){');
      s=replace(s,'if(now<researchNextDispatch)return;','if(s.researchHoldOrdinary||now<researchNextDispatch)return;');
    }
    return s;
  };
  return new Function('require','__dirname','process','fs','vm','path','crypto','const src=path.join(__dirname,"../src");'+rigSource+';return rig;')(require,testDir,process,reads,vm,path,crypto)({initial:true,diameter:D});
}
export function vmRun(trajectory,policy,{observeEveryPoll=false,rendezvous=null,invalidations=[]}={}){
  const r=makeRig(policy),rt=r.w.SalahMoonRuntime,worker=r.workers.at(-1),start=trajectory.start,end=trajectory.end;
  Object.assign(r.state,{timeScale:1,up:1,dpr:1});
  const records=[],requests=[],adoptions=[],cancellations=[];
  let lastId=null,reply=null,lastCancelled=0,lastAcceptedSignature=null,previousTime=start,postFirstRefinedAbsentMs=0,maximumPresentedErrorPx=0;
  const exits=new Set(trajectory.taperEdges.filter(x=>!x.enter).map(x=>x.at)),rendezvousRequests=new Set(rendezvous?.requests.map(x=>x.t)??[]),invalidateTimes=new Set(invalidations);
  let rendezvousActive=false,rendezvousId=null,rendezvousCount=0;
  function set(t){
    r.advance(t-previousTime);previousTime=t;
    const c=trajectory.capture(t,policy);Object.assign(r.state,{utcMs:t,fraction:c.fraction,waxing:c.waxing,phaseDirection:policy.lead==='native'?c.n.direction:c.p.direction,phaseLeadSignal:trajectory.gain(c,policy)});
    if(rendezvous&&exits.has(t))rendezvousActive=true;
    if(rendezvous)Object.assign(r.state,{researchForceRendezvous:rendezvousActive&&rendezvousRequests.has(t),researchHoldOrdinary:rendezvousActive&&!rendezvousRequests.has(t)});
    if(policy.scheduler!=='legacy'||policy.prospective){
      // Exact original quarter-second future grid, independently of the event
      // model's endpoint/extremum optimization.
      const points=[];
      if(policy.geometry==='native'){
        points.push(c.fraction);for(let u=Math.floor((t-trajectory.anchor)/60000)*60000+trajectory.anchor+60000;u<=t+HORIZON;u+=60000)points.push(trajectory.snapshot(u).fraction);
      }else for(let u=t;u<=t+HORIZON;u+=POLL)points.push(trajectory.phase(u).fraction);
      r.state.cacheForecastFractions=points;
    }
  }
  set(start);worker.emit({kind:'ready'});
  for(let t=start;t<end;t+=POLL){
    set(t);if(invalidateTimes.has(t))rt.invalidate('research repeated invalidation');rt.request();
    const req=r.request();
    if(req&&req.id!==lastId){
      lastId=req.id;requests.push({t,fraction:req.scene.fraction,sun:[...req.scene.sun],capturedFraction:req.scene.requestedNativeFraction,direction:req.scene.leadDirection??(req.scene.waxing?1:-1),gain:req.scene.leadSignal??req.scene.leadDirection??(req.scene.waxing?1:-1),id:req.id});
      if(rendezvousActive&&rendezvousRequests.has(t))rendezvousId=req.id;
      reply={at:t+JOB,id:req.id,message:r.response('result')};
    }
    if(reply&&reply.at<=t&&r.request()?.id===reply.id){
      const before=rt.observe().state.renders;worker.emit(reply.message);const after=rt.observe().state;
      if(after.renders>before){adoptions.push({t,fraction:after.accepted.scene.fraction,errorPx:after.phasePrecision.targetPositionErrorBound});if(reply.id===rendezvousId){rendezvousActive=false;rendezvousCount++;}}reply=null;
    }
    const s=rt.observe().state;
    if(s.cancelled!==lastCancelled){cancellations.push({t,cancelled:s.cancelled,reason:s.reason});lastCancelled=s.cancelled;}
    if(adoptions.length&&s.visibleSource!=='refined-terrain')postFirstRefinedAbsentMs+=POLL;
    if(s.current)maximumPresentedErrorPx=Math.max(maximumPresentedErrorPx,s.phasePrecision.targetPositionErrorBound);
    const sig=JSON.stringify([s.accepted?.scene,s.visibleSource,s.pending]);
    if(observeEveryPoll||sig!==lastAcceptedSignature){records.push({t,accepted:s.accepted?.scene,tier:s.visibleSource,pending:s.pending});lastAcceptedSignature=sig;}
  }
  return {policy:policy.name,fixture:{start:new Date(start).toISOString(),end:new Date(end).toISOString(),anchor:new Date(trajectory.anchor).toISOString(),pollMs:POLL,jobMs:JOB,D,dpr:1,up:1},stats:{submissions:requests.length,adoptions:adoptions.length,cancelled:lastCancelled,postFirstRefinedAbsentMs,maximumPresentedErrorPx,initialRenders:r.initialRenders,fallbacks:r.fallbacks,rendezvousCount},requests,adoptions,cancellations,records};
}
