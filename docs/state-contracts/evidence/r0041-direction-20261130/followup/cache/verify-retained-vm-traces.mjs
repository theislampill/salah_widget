/** Final-source check against already retained exact-host VM traces; no VM rerun. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {HERE,Trajectory,POLICIES,run} from './model.mjs';
const rows=[];
for(const file of ['replays.json','boundaries.json','rendezvous-validation.json']){
  const input=JSON.parse(fs.readFileSync(path.join(HERE,file),'utf8'));
  for(const row of input.rows){
    const v=row.vm,f=v.fixture,isRendezvous=v.policy==='mixed-taper-shadow-main-rendezvous';
    const policy=isRendezvous?{...POLICIES.find(p=>p.name==='mixed-taper-qualified-dispatch'),name:v.policy,rendezvous:true}:POLICIES.find(p=>p.name===v.policy);
    const tr=new Trajectory({start:Date.parse(f.start),end:Date.parse(f.end),anchor:Date.parse(f.anchor)});
    const rendezvous=isRendezvous?{requests:run(tr,POLICIES[0]).events.filter(e=>e.event==='request')}:null;
    const result=run(tr,policy,{rendezvous});
    assert.deepEqual(result.events.filter(e=>e.event==='request').map(e=>({t:e.t,fraction:e.pending.fraction,capturedFraction:e.pending.capturedFraction,sun:[e.pending.sunX,e.pending.sunY,0]})),v.requests.map(({t,fraction,capturedFraction,sun})=>({t,fraction,capturedFraction,sun})));
    assert.deepEqual(result.events.filter(e=>e.event==='adopt').map(e=>e.t),v.adoptions.map(e=>e.t));
    for(const k of ['submissions','adoptions','cancelled','initialRenders','postFirstRefinedAbsentMs'])assert.equal(result.stats[k],v.stats[k]);
    assert(Math.abs(result.stats.maximumPresentedErrorPx-v.stats.maximumPresentedErrorPx)<1e-12);
    rows.push({fixture:row.case,policy:policy.name,matched:true});
  }
}
const output={evidenceClass:'Final event-model source compared with retained exact-host VM traces; no new browser or VM execution',cases:rows.length,allMatched:true,modelSha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE,'model.mjs'))).digest('hex'),rows};
assert.equal(rows.length,65);fs.writeFileSync(path.join(HERE,'final-model-trace-check.json'),JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify({cases:rows.length,allMatched:true,modelSha256:output.modelSha256}));
