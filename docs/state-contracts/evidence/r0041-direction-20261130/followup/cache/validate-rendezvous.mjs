import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {HERE,Trajectory,POLICIES,run,compactResult} from './model.mjs';
import {vmRun} from './vm-replay.mjs';
const policy={...POLICIES.find(p=>p.name==='mixed-taper-qualified-dispatch'),name:'mixed-taper-shadow-main-rendezvous',rendezvous:true};
const astronomy=JSON.parse(fs.readFileSync(path.join(HERE,'../astronomy/schlyter-results.json'),'utf8'));
const output={evidenceClass:'Research changed-policy exact250ms VM/event/brute comparison plus monotonic dispatch invalidation test; fake buffers',rows:[]};
for(const c of astronomy.taper.intervals.slice(0,2)){
  const start=Math.floor((c.endMs-900000)/60000)*60000,tr=new Trajectory({start,end:start+1800000,anchor:Date.parse('2026-01-01T00:00:37Z')});
  const base=run(tr,POLICIES[0]),rendezvous={requests:base.events.filter(e=>e.event==='request')};
  const event=run(tr,policy,{rendezvous}),brute=run(tr,policy,{rendezvous,step:'polls'}),actual=vmRun(tr,policy,{rendezvous});
  const project=r=>r.events.filter(e=>['request','adopt','geometry-cancellation','scope-invalidation','rendezvous-armed'].includes(e.event)).map(e=>({t:e.t,event:e.event,fraction:e.pending?.fraction??e.accepted?.fraction}));
  assert.deepEqual(project(event),project(brute));
  assert.deepEqual(event.events.filter(e=>e.event==='request').map(e=>({t:e.t,fraction:e.pending.fraction,capturedFraction:e.pending.capturedFraction,sun:[e.pending.sunX,e.pending.sunY,0]})),actual.requests.map(({t,fraction,capturedFraction,sun})=>({t,fraction,capturedFraction,sun})));
  for(const key of ['submissions','adoptions','cancelled','postFirstRefinedAbsentMs','initialRenders','rendezvousCount'])assert.equal(event.stats[key],actual.stats[key]);
  assert(event.stats.rendezvousCount===1);assert(Math.abs(event.stats.maximumPresentedErrorPx-actual.stats.maximumPresentedErrorPx)<1e-12);
  output.rows.push({case:'taper-exit-'+c.endUtc,event:compactResult(event),vm:actual});console.log(JSON.stringify({case:c.endUtc,...actual.stats,verified:true}));
}
const start=Date.parse('2026-11-18T16:30:00Z'),tr=new Trajectory({start,end:start+180000});
const invalidations=Array.from({length:13},(_,i)=>start+(i+1)*10000),actual=vmRun(tr,{...policy,rendezvous:false},{invalidations});
const times=actual.requests.map(r=>r.t-start);assert.deepEqual(times,[0,70000,140000]);assert.equal(actual.stats.adoptions,0);
output.dispatchInvalidation={fixture:actual.fixture,invalidationSeconds:invalidations.map(t=>(t-start)/1000),dispatchSeconds:times.map(t=>t/1000),deadlineResetOnInvalidation:false,verified:true,vm:actual};
console.log(JSON.stringify({case:'dispatch-deadline-survives13invalidations',dispatchSeconds:times.map(t=>t/1000),verified:true}));
fs.writeFileSync(path.join(HERE,'rendezvous-validation.json'),JSON.stringify(output,null,2)+'\n');
