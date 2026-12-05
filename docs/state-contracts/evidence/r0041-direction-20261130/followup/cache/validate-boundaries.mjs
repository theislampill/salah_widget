import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {HERE,Trajectory,POLICIES,run,compactResult} from './model.mjs';
import {vmRun} from './vm-replay.mjs';
const astronomical=JSON.parse(fs.readFileSync(path.join(HERE,'../astronomy/schlyter-results.json'),'utf8'));
const cases=astronomical.taper.boundaries.slice(0,4).map((x,i)=>({name:'taper-'+(x.entering?'entry':'exit')+'-'+i,center:x.ms}));
cases.push({name:'native-waxing-scope-change',center:Date.parse('2026-01-03T07:13:37Z')},{name:'native-zero-and-opposed-motion',center:Date.parse('2026-01-03T09:26:37Z')});
const output={evidenceClass:'Exact250ms host VM versus event and brute models at distinct transition mechanisms; fake buffers',rows:[]};
for(const c of cases){
  const start=Math.floor((c.center-900000)/60000)*60000,end=start+1800000;
  const tr=new Trajectory({start,end,anchor:Date.parse('2026-01-01T00:00:37Z')});
  const policies=POLICIES.filter(p=>['main-native','mixed-full-lead','mixed-taper-current-band','mixed-taper-record-band','mixed-taper-qualified-dispatch','coherent-taper-qualified-dispatch'].includes(p.name));
  for(const policy of policies){
    const event=run(tr,policy),brute=run(tr,policy,{step:'polls'}),actual=vmRun(tr,policy);
    const project=r=>r.events.filter(e=>['request','adopt','geometry-cancellation','scope-invalidation'].includes(e.event)).map(e=>({t:e.t,event:e.event,fraction:e.pending?.fraction??e.accepted?.fraction}));
    assert.deepEqual(project(event),project(brute),c.name+' '+policy.name+' event-poll');
    assert.deepEqual(event.events.filter(e=>e.event==='request').map(e=>({t:e.t,fraction:e.pending.fraction,capturedFraction:e.pending.capturedFraction,sun:[e.pending.sunX,e.pending.sunY,0]})),actual.requests.map(({t,fraction,capturedFraction,sun})=>({t,fraction,capturedFraction,sun})),c.name+' '+policy.name+' host requests');
    assert.deepEqual(event.events.filter(e=>e.event==='adopt').map(e=>e.t),actual.adoptions.map(e=>e.t),c.name+' '+policy.name+' host adoptions');
    for(const key of ['submissions','adoptions','cancelled','postFirstRefinedAbsentMs','initialRenders'])assert.equal(event.stats[key],actual.stats[key],c.name+' '+policy.name+' '+key);
    assert(Math.abs(event.stats.maximumPresentedErrorPx-actual.stats.maximumPresentedErrorPx)<1e-12,c.name+' '+policy.name+' maximum error');
    output.rows.push({case:c.name,transitionAt:new Date(c.center).toISOString(),fixture:actual.fixture,event:compactResult(event),vm:actual});
    console.log(JSON.stringify({case:c.name,policy:policy.name,...actual.stats,eventSteps:event.steps,verified:true}));
  }
}
fs.writeFileSync(path.join(HERE,'boundaries.json'),JSON.stringify(output,null,2)+'\n');
