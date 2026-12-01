/** Research-only finite-fixture scheduler model; no product writes. */
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {phaseAtUtcMs,compactLeadGain} from '../astronomy/schlyter-analytic.mjs';
export const HERE=path.dirname(fileURLToPath(import.meta.url));
export const ROOT=path.resolve(HERE,'../../../../../..');
export const B=.0416,R=52,D=104,A=(2*B/D)*(1-1e-9),POLL=250,JOB=70000,HORIZON=90000;
export const alpha=f=>Math.acos(Math.max(-1,Math.min(1,2*f-1)));
const html=fs.readFileSync(path.join(ROOT,'src/native/index.html'),'utf8');
const begin=html.indexOf('const _RAD=Math.PI/180'),end=html.indexOf('// Galactic centre',begin);
const native=vm.runInNewContext(html.slice(begin,end)+'\nmoonIllum',{Date,Math});
export function nativeAt(ms){
  const f=native(new Date(ms)),minute=Math.floor(ms/60000)*60000;
  const da=alpha(native(new Date(minute+60000)).fraction)-alpha(native(new Date(minute)).fraction);
  const direction=Math.abs(da)<=1e-6?0:da<0?1:-1;
  return {fraction:f.fraction,alpha:alpha(f.fraction),waxing:f.waxing,direction,effectiveDirection:direction|| (f.waxing?1:-1),capturedAt:ms};
}
export const POLICIES=[
  {name:'main-native',geometry:'native',lead:'native',scheduler:'legacy'},
  {name:'mixed-full-lead',geometry:'native',lead:'sign',scheduler:'legacy'},
  {name:'mixed-taper-legacy',geometry:'native',lead:'taper',scheduler:'legacy'},
  {name:'mixed-taper-current-band',geometry:'native',lead:'taper',scheduler:'current-band'},
  {name:'mixed-taper-record-band',geometry:'native',lead:'taper',scheduler:'record-band'},
  {name:'mixed-taper-qualified-dispatch',geometry:'native',lead:'taper',scheduler:'record-band',interval:JOB,prospective:true},
  {name:'coherent-full-lead',geometry:'schlyter',lead:'sign',scheduler:'legacy'},
  {name:'coherent-taper-current-band',geometry:'schlyter',lead:'taper',scheduler:'current-band'},
  {name:'coherent-taper-qualified-dispatch',geometry:'schlyter',lead:'taper',scheduler:'record-band',interval:JOB,prospective:true},
];
function searchRoot(fn,a,b){let fa=fn(a);for(let k=0;k<45&&b-a>.01;k++){const m=(a+b)/2,fm=fn(m);if(Math.sign(fm)===Math.sign(fa)){a=m;fa=fm;}else b=m;}return (a+b)/2;}
export function phaseBoundaries(start,end){
  const out={roots:[],taper:[]};
  for(const level of [-.01,0,.01]){
    let a=start,fa=phaseAtUtcMs(a).ratePerDay-level;
    for(let b=Math.min(a+6*3600000,end);a<end;b=Math.min(b+6*3600000,end)){
      const fb=phaseAtUtcMs(b).ratePerDay-level;
      if(Math.sign(fa)!==Math.sign(fb)){
        const at=searchRoot(t=>phaseAtUtcMs(t).ratePerDay-level,a,b);
        (level===0?out.roots:out.taper).push({at,level,enter:level!==0&&Math.abs(phaseAtUtcMs(at+1000).ratePerDay)<.01});
      }
      a=b;fa=fb;
    }
  }
  for(const a of Object.values(out))a.sort((a,b)=>a.at-b.at);
  return out;
}
/** Shared trajectory cache is bounded to this one finite census, never product state. */
export class Trajectory {
  constructor({start,end,anchor=start,boundaries=null}){
    Object.assign(this,{start,end,anchor});this.native=new Map();this.phases=new Map();
    this.boundaries=boundaries??phaseBoundaries(start-120000,end+120000);
    this.critical=[...this.boundaries.roots,...this.boundaries.taper].map(x=>Math.ceil((x.at-start)/POLL)*POLL+start).filter(t=>t>start&&t<end).sort((a,b)=>a-b);
    this.rootSamples=[...new Set(this.boundaries.roots.flatMap(x=>[Math.floor((x.at-start)/POLL)*POLL+start,Math.ceil((x.at-start)/POLL)*POLL+start]))].sort((a,b)=>a-b);
    this.taperEdges=this.boundaries.taper.map(x=>({at:Math.ceil((x.at-start)/POLL)*POLL+start,enter:x.enter}));
    this.startsInTaper=Math.abs(phaseAtUtcMs(start).ratePerDay)<.01;
  }
  phase(t){let p=this.phases.get(t);if(!p){const a=phaseAtUtcMs(t);p={fraction:a.fraction,alpha:alpha(a.fraction),gain:compactLeadGain(a.ratePerDay),ratePerDay:a.ratePerDay,direction:a.direction};this.phases.set(t,p);}return p;}
  snapshot(t){const at=Math.floor((t-this.anchor)/60000)*60000+this.anchor;let n=this.native.get(at);if(!n){n=nativeAt(at);this.native.set(at,n);}return n;}
  capture(t,policy){const n=this.snapshot(t),p=policy.lead==='native'&&policy.geometry==='native'?null:this.phase(t);return {t,n,p,fraction:policy.geometry==='native'?n.fraction:p.fraction,alpha:policy.geometry==='native'?n.alpha:p.alpha,waxing:n.waxing};}
  gain(c,policy){return policy.lead==='native'?c.n.effectiveDirection:policy.lead==='taper'?c.p.gain:c.p.direction||(c.waxing?1:-1);}
  record(t,policy,tier='refined'){
    const c=this.capture(t,policy),gain=this.gain(c,policy),targetRaw=Math.max(0,Math.min(Math.PI,c.alpha-A*gain)),fraction=(1+Math.cos(targetRaw))/2;
    return {createdAt:t,tier,fraction,alpha:alpha(fraction),sunX:Math.cos(targetRaw),sunY:(c.waxing?1:-1)*Math.sin(targetRaw),waxing:c.waxing,capturedFraction:c.fraction,direction:policy.lead==='native'?c.n.effectiveDirection:c.p.direction,gain,regime:Math.abs(gain)<1?'taper':'full'};
  }
  inTaper(t){let lo=0,hi=this.taperEdges.length;while(lo<hi){const m=(lo+hi)>>>1;if(this.taperEdges[m].at<=t)lo=m+1;else hi=m;}return lo?this.taperEdges[lo-1].enter:this.startsInTaper;}
  captureAlpha(t,policy){return policy.geometry==='native'?this.snapshot(t).alpha:this.phase(t).alpha;}
  error(record,t,policy){return R*Math.abs(this.captureAlpha(t,policy)-record.alpha);}
  matches(record,t,policy){return !!record&&record.waxing===this.snapshot(t).waxing&&this.error(record,t,policy)<=B;}
  drift(record,t,policy){const x=R*(this.captureAlpha(t,policy)-record.alpha);return record.direction===0?Math.abs(x):-record.direction*x;}
  forecastError(record,t,policy,horizon=HORIZON){
    let max=this.error(record,t,policy),end=t+horizon;
    if(policy.geometry==='native'){
      for(let u=Math.floor((t-this.anchor)/60000)*60000+this.anchor+60000;u<=end;u+=60000)max=Math.max(max,R*Math.abs(this.snapshot(u).alpha-record.alpha));
    }else{
      max=Math.max(max,R*Math.abs(this.phase(end).alpha-record.alpha));
      for(const u of this.rootSamples)if(u>t&&u<end)max=Math.max(max,R*Math.abs(this.phase(u).alpha-record.alpha));
    }
    return max;
  }
  refreshDue(record,t,policy){
    if(policy.scheduler==='legacy')return this.drift(record,t,policy)>=B/4;
    const currentFull=!this.inTaper(t);
    const legacy=currentFull&&(policy.scheduler==='current-band'||record.regime==='full');
    return legacy?this.drift(record,t,policy)>=B/4:this.forecastError(record,t,policy)>=B;
  }
  feasible(t,policy){return !policy.prospective||this.forecastError(this.record(t,policy),t,policy)<B;}
  nextKnot(t,end){
    let next=Math.min(end,Math.floor((t-this.anchor)/30000)*30000+this.anchor+30000);
    // Roots and taper boundaries, and the times at which roots enter the lookahead.
    for(const u of this.critical)if(u>t&&u<next)next=u;
    for(const u of this.rootSamples){const v=u-HORIZON;if(v>t&&v<next)next=v;}
    return next;
  }
}
export function equivalentTarget(a,b){
  if(!a||!b)return a===b;
  return a.fraction===b.fraction&&a.sunX===b.sunX&&a.sunY===b.sunY&&a.waxing===b.waxing&&a.capturedFraction===b.capturedFraction&&a.tier===b.tier;
}
export function equivalentState(a,b,t){
  // Serial/token counters are transport-local; compare behavioral identity,
  // actual original target, pending deadline, and any unexpired dispatch gate.
  return equivalentTarget(a.accepted,b.accepted)&&equivalentTarget(a.pending,b.pending)&&
    (a.accepted?.direction??null)===(b.accepted?.direction??null)&&
    (a.accepted?.regime??null)===(b.accepted?.regime??null)&&
    (a.pending?.direction??null)===(b.pending?.direction??null)&&
    (a.pending?.regime??null)===(b.pending?.regime??null)&&
    (a.pending?.due??null)===(b.pending?.due??null)&&
    !!a.rendezvousActive===!!b.rendezvousActive&&
    Math.max(t,a.pending?.due??t,a.nextDispatch)===Math.max(t,b.pending?.due??t,b.nextDispatch);
}
export class Simulation {
  constructor(trajectory,policy,{retain=true,rendezvous=null}={}){
    Object.assign(this,{trajectory,policy,retain,rendezvous});this.rendezvousActive=false;this.rendezvousExits=new Set(trajectory.taperEdges.filter(x=>!x.enter).map(x=>x.at));this.rendezvousRequests=new Map(rendezvous?.requests.map(x=>[x.t,x])??[]);this.accepted=null;this.pending=null;this.nextDispatch=-Infinity;this.serial=0;this.epoch=0;this.stats={submissions:0,adoptions:0,cancelled:0,scopeInvalidations:0,initialRenders:0,postFirstRefinedAbsentMs:0,maximumPresentedErrorPx:0,maximumAdoptionErrorPx:0,maximumForecastAtLaunchPx:0,minimumDispatchIntervalMs:null,prospectiveBlockedPolls:0,rendezvousCount:0};this.events=[];this.lastDispatch=null;this.adoptedOnce=false;
  }
  emit(t,event,details={}){if(this.retain)this.events.push({t,event,...details,accepted:this.accepted?{...this.accepted}:null,pending:this.pending?{...this.pending}:null,nextDispatch:this.nextDispatch,rendezvousActive:this.rendezvousActive});}
  due(t){return !this.pending&&(this.rendezvousActive?this.rendezvousRequests.has(t):(!this.accepted||this.accepted.tier==='initial'||this.trajectory.refreshDue(this.accepted,t,this.policy)));}
  actionAt(t){
    const q=this.trajectory,p=this.policy;
    // Locate the first DISPATCH OPPORTUNITY independently of prospective
    // feasibility. The latter may be nonmonotone and is evaluated by step(); a
    // blocked opportunity switches to exact polling until it becomes feasible.
    return (!!this.pending&&!q.matches(this.pending,t,p))|| (!!this.accepted&&!q.matches(this.accepted,t,p)) || (this.due(t)&&t>=this.nextDispatch);
  }
  step(t){
    const q=this.trajectory,p=this.policy,c=q.snapshot(t);
    if(this.rendezvous&&this.rendezvousExits.has(t)){this.rendezvousActive=true;this.emit(t,'rendezvous-armed');}
    if((this.accepted&&this.accepted.waxing!==c.waxing)||(this.pending&&this.pending.waxing!==c.waxing)){
      this.epoch++;this.serial++;this.pending=null;this.accepted=null;this.stats.cancelled++;this.stats.scopeInvalidations++;this.emit(t,'scope-invalidation');
    }
    if(this.pending&&!q.matches(this.pending,t,p)){this.serial++;this.pending=null;this.stats.cancelled++;this.emit(t,'geometry-cancellation');}
    if(!q.matches(this.accepted,t,p)){
      this.accepted={...q.record(t,p,'initial'),epoch:this.epoch};this.stats.initialRenders++;this.emit(t,'initial');
    }
    if(this.due(t)&&t>=this.nextDispatch){
      if(q.feasible(t,p)){
        this.pending={...q.record(t,p),id:++this.serial,epoch:this.epoch,due:t+JOB};
        if(this.rendezvousActive){
          assert(equivalentTarget(this.pending,this.rendezvousRequests.get(t).pending),'rendezvous target must equal the actual shadow-main target under selected Schlyter authority');
          this.pending.rendezvous=true;
        }
        this.stats.submissions++;
        if(this.lastDispatch!==null)this.stats.minimumDispatchIntervalMs=Math.min(this.stats.minimumDispatchIntervalMs??Infinity,t-this.lastDispatch);
        this.lastDispatch=t;this.nextDispatch=t+(p.interval??0);
        this.stats.maximumForecastAtLaunchPx=Math.max(this.stats.maximumForecastAtLaunchPx,q.forecastError(this.pending,t,p));
        this.emit(t,'request');
      }else this.stats.prospectiveBlockedPolls++;
    }
    // Existing replay ordering: request/currentness poll precedes a same-tick reply.
    if(this.pending&&this.pending.due<=t){
      assert(q.matches(this.pending,t,p),'completion admission remains unchanged');
      const joined=this.pending.rendezvous;this.accepted={...this.pending};delete this.accepted.due;delete this.accepted.rendezvous;this.pending=null;this.stats.adoptions++;this.adoptedOnce=true;
      if(joined){this.rendezvousActive=false;this.stats.rendezvousCount++;}
      this.stats.maximumAdoptionErrorPx=Math.max(this.stats.maximumAdoptionErrorPx,q.error(this.accepted,t,p));this.emit(t,'adopt');
    }
    this.stats.maximumPresentedErrorPx=Math.max(this.stats.maximumPresentedErrorPx,q.error(this.accepted,t,p));
  }
  next(t,end){
    const q=this.trajectory,p=this.policy;
    let next=q.nextKnot(t,end);
    if(this.rendezvousActive){
      const times=this.rendezvous.requests;let lo=0,hi=times.length;while(lo<hi){const m=(lo+hi)>>>1;if(times[m].t<=t)lo=m+1;else hi=m;}if(lo<times.length)next=Math.min(next,times[lo].t);
    }
    if(this.pending)next=Math.min(next,this.pending.due);
    if(this.nextDispatch>t)next=Math.min(next,this.nextDispatch);
    if(next<=t)next=t+POLL;
    // Infeasible prospective-target periods are evaluated at each poll. This
    // avoids assuming the target's changing gain has a monotone feasibility set.
    if(p.prospective&&this.due(t)&&t>=this.nextDispatch&&!q.feasible(t,p))next=Math.min(next,t+POLL);
    if(next>t+POLL&&this.actionAt(next-POLL)){
      // Between knots the capture alpha is monotone; existing-record validity
      // and its forecast have at most one false-to-true boundary. Binary search
      // the actual integer poll, not an interpolated approximation.
      let lo=1,hi=Math.round((next-t)/POLL)-1;
      if(this.actionAt(t+POLL))return t+POLL;
      while(lo<hi){const m=Math.floor((lo+hi)/2);if(this.actionAt(t+m*POLL))hi=m;else lo=m+1;}
      next=t+lo*POLL;
    }
    return next;
  }
}
export function run(trajectory,policy,{step='events',retain=true,rendezvous=null}={}){
  const sim=new Simulation(trajectory,policy,{retain,rendezvous}),start=trajectory.start,end=trajectory.end;
  let steps=0;
  for(let t=start;t<end;){
    sim.step(t);steps++;
    const next=step==='polls'?Math.min(end,t+POLL):sim.next(t,end);
    if(sim.adoptedOnce&&sim.accepted.tier!=='refined')sim.stats.postFirstRefinedAbsentMs+=next-t;
    // Record extrema across the skipped interval immediately before the event;
    // all phase extrema and held captures are already event knots.
    if(next-t>POLL&&sim.accepted)sim.stats.maximumPresentedErrorPx=Math.max(sim.stats.maximumPresentedErrorPx,trajectory.error(sim.accepted,next-POLL,policy));
    t=next;
  }
  return {policy:policy.name,stats:sim.stats,steps,events:sim.events,final:{accepted:sim.accepted,pending:sim.pending,nextDispatch:sim.nextDispatch}};
}
export function compactResult(result){return {policy:result.policy,stats:result.stats,steps:result.steps,requests:result.events.filter(e=>e.event==='request').map(e=>({t:e.t,...e.pending})),adoptions:result.events.filter(e=>e.event==='adopt').map(e=>({t:e.t,...e.accepted})),cancellations:result.events.filter(e=>e.event.endsWith('cancellation')||e.event==='scope-invalidation').map(e=>({t:e.t,event:e.event})),final:result.final};}
