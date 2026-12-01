import fs from 'node:fs';
import assert from 'node:assert/strict';
import path from 'node:path';
import {HERE,Trajectory,POLICIES,run,compactResult} from './model.mjs';
import {vmRun} from './vm-replay.mjs';
const named=[['feb-primary','2026-02-01T20:30:37Z',30],['feb-turn','2026-02-01T22:30:37Z',30],['nov-control','2026-11-18T16:30:00Z',30]];
const output={evidenceClass:'Exact 250ms host-VM replay versus event-driven finite-fixture model; fake zero buffers; no pixels',rows:[]};
for(const [name,startISO,minutes] of named){
  const start=Date.parse(startISO),tr=new Trajectory({start,end:start+minutes*60000});
  for(const policy of POLICIES){
    const event=run(tr,policy),brute=run(tr,policy,{step:'polls'}),actual=vmRun(tr,policy);
    const projection=r=>r.events.filter(e=>['request','adopt','geometry-cancellation','scope-invalidation'].includes(e.event)).map(e=>({t:e.t,event:e.event,fraction:e.pending?.fraction??e.accepted?.fraction}));
    assert.deepEqual(projection(event),projection(brute),name+' '+policy.name+' event versus exact polls');
    const wanted=event.events.filter(e=>e.event==='request').map(e=>({t:e.t,fraction:e.pending.fraction,capturedFraction:e.pending.capturedFraction,sun:[e.pending.sunX,e.pending.sunY,0]}));
    const observed=actual.requests.map(({t,fraction,capturedFraction,sun})=>({t,fraction,capturedFraction,sun}));
    assert.deepEqual(wanted,observed,name+' '+policy.name+' exact host requests');
    assert.deepEqual(event.events.filter(e=>e.event==='adopt').map(e=>e.t),actual.adoptions.map(e=>e.t),name+' '+policy.name+' host adoptions');
    for(const key of ['submissions','adoptions','cancelled','postFirstRefinedAbsentMs','initialRenders'])assert.equal(event.stats[key],actual.stats[key],name+' '+policy.name+' '+key);
    assert(Math.abs(event.stats.maximumPresentedErrorPx-actual.stats.maximumPresentedErrorPx)<1e-12);
    output.rows.push({case:name,fixture:actual.fixture,event:compactResult(event),vm:actual});
    console.log(JSON.stringify({case:name,policy:policy.name,...actual.stats,eventSteps:event.steps,pollSteps:brute.steps,verified:true}));
  }
}
const feb=output.rows.filter(r=>r.case==='feb-primary');
assert.equal(feb[0].vm.stats.submissions,2);assert.equal(feb[0].vm.stats.adoptions,1);assert.equal(feb[1].vm.stats.submissions,30);assert.equal(feb[1].vm.stats.adoptions,0);assert.equal(feb[1].vm.stats.cancelled,29);
fs.writeFileSync(path.join(HERE,'replays.json'),JSON.stringify(output,null,2)+'\n');
