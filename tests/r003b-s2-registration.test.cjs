'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const q=require('../tools/qa/r003b_s2_registration.cjs');
const trace=(mode={})=>({schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',completed:true,frames:Array.from({length:181},(_,i)=>{const elapsedMs=i*1000/60,m=q.exactModel({start:{x:20,y:120},end:{x:30,y:140},time:elapsedMs,representation:'px',...mode});return {t:elapsedMs+100,elapsedMs,body:m.body,settled:elapsedMs>=2500,optics:Object.fromEntries(q.OPTICS.map(k=>[k,{...m.optics,opacity:1,displayed:true}]))};})});
test('timing-only derivation stays distinct from exact rounded raw positional error',()=>{
 assert.ok(Math.abs(q.timingOnly({jump:10,time:1100})-2.423521601)<1e-8);
 for(const [lift,error] of [[40,-.400],[120,-.672],[156,-.768],[216,-.576]])assert.ok(Math.abs(q.exactTargets({y:lift}).static.y-error)<1e-10);
 assert.ok(Math.abs(q.exactTargets({y:120}).static.x-.026)<1e-10);
 const raw=q.exactModel({start:{y:120},end:{y:130},time:1100});
 assert.ok(Math.abs(raw.error.y-1.783521601)<1e-8);
 assert.ok(Math.abs(raw.error.y/raw.timingOnly-1)>.2,'literal old ±20% raw oracle rejects an exact correct baseline');
});
test('absolute candidate bounds reject old timing, wrong easing, percentage and body-timing mutations',()=>{
 assert.equal(q.assessRegistration(trace()).verdict,'PASS');
 for(const mode of [{anchorDuration:1100,anchorEasing:'linear'},{anchorEasing:'ease-in-out'},{representation:'percentage'},{bodyDuration:1100,bodyEasing:'linear'},{representation:'percentage',reduced:true}])assert.equal(q.assessRegistration(trace(mode)).verdict,'FAIL',JSON.stringify(mode));
 const staticOffset=trace();for(const f of staticOffset.frames)for(const o of Object.values(f.optics))o.y-=.4;
 assert.equal(q.assessRegistration(staticOffset).verdict,'FAIL','settled error is not subtracted as a baseline allowance');
});
test('missing, hidden, interrupted and nonmonotonic native traces never pass',()=>{
 for(const mutate of [t=>{t.frames=[];},t=>{delete t.frames[1].optics.godray;},t=>{t.completed=false;},t=>{t.frames[1].t=t.frames[0].t;},t=>{for(const f of t.frames)for(const o of Object.values(f.optics))o.displayed=false;},t=>{t.clock='mock-performance';}]){const t=trace();mutate(t);assert.equal(q.assessRegistration(t).verdict,'NOT RUN');}
});
test('frame acquisition uses actual timestamps and rejects a 25 fps recording labelled 30 fps',()=>{
 assert.equal(q.captureCadence(Array.from({length:121},(_,i)=>i*1000/60)).verdict,'PASS');
 assert.equal(q.captureCadence(Array.from({length:51},(_,i)=>i*40)).verdict,'INCONCLUSIVE');
 assert.equal(q.captureCadence([0,16,16,33]).verdict,'FAIL');
 const gap=Array.from({length:121},(_,i)=>i*1000/60);gap[45]+=40;assert.equal(q.captureCadence(gap).verdict,'FAIL');
});
test('body preservation compares measured elapsed-time curves and rejects changed duration',()=>{
 assert.equal(q.compareBodyTraces(trace(),trace()).verdict,'PASS');
 assert.equal(q.compareBodyTraces(trace(),trace({bodyDuration:1100,bodyEasing:'linear'})).verdict,'FAIL');
});
test('trace admission retains independently readable registration failures before missing later units or completion',()=>{
 const faults=[t=>{t.completed=false;},t=>{delete t.frames[150].optics.sunhalo.x;},t=>{delete t.frames[150].body.y;},t=>{t.frames[150].t=NaN;},t=>{t.frames[150].t=t.frames[149].t;},t=>{t.frames=t.frames.slice(0,2);},t=>{delete t.frames[1].optics.sundogs;}];
 for(const fault of faults){const bad=trace(),healthy=trace();bad.frames[1].optics.sunhalo.x+=2;fault(bad);fault(healthy);assert.equal(q.assessRegistration(bad).verdict,'FAIL');assert.equal(q.assessRegistration(healthy).verdict,'NOT RUN');}
 const settled=trace();settled.frames[170].optics.sunhalo.y+=.3;delete settled.frames[175].optics.sundogs;assert.equal(q.assessRegistration(settled).verdict,'FAIL','settled absolute0.25px limit remains binding');
 for(const mutate of [t=>{t.clock='mock-performance';},t=>{t.schema='unbound';}]){const t=trace();t.frames[1].optics.sunhalo.x+=2;mutate(t);assert.equal(q.assessRegistration(t).verdict,'NOT RUN','global source/clock admission precedes unit adjudication');}
});
test('body trajectory uses admitted pairs before completeness and never treats a wide interpolation gap as a measured defect',()=>{
 for(const fault of [t=>{t.completed=false;},t=>{delete t.frames[150].optics.sunhalo.x;},t=>{t.frames[150].t=NaN;}]){const baseline=trace(),bad=trace(),healthy=trace();bad.frames[20].body.y+=2;fault(bad);fault(healthy);assert.equal(q.compareBodyTraces(baseline,bad).verdict,'FAIL');assert.equal(q.compareBodyTraces(baseline,healthy).verdict,'NOT RUN');}
 const sparse=trace(),candidate=trace();sparse.frames=sparse.frames.filter((_,i)=>i%42===0||i===180);assert.equal(q.compareBodyTraces(sparse,candidate).verdict,'INCONCLUSIVE','same curve with unobserved700ms baseline intervals is not a body response failure');
 candidate.frames[42].body.y+=2;assert.equal(q.compareBodyTraces(sparse,candidate).verdict,'FAIL','an exact observed matching-time pair can still establish a defect');
});
function fixedSnapTrace(){const t=trace();for(const f of t.frames){f.body={x:21,y:121};f.optics=Object.fromEntries(q.OPTICS.map(k=>[k,{x:21,y:121,opacity:1,displayed:true}]));f.card={x:162.5,y:265,width:325,height:530};f.targets={'--sunx2':'20.0px','--sunlift':'120.0px','--sunvx':'20.0px','--sunvy':'120.0px'};}t.stimulus={before:{targets:{...t.frames[0].targets}}};return t;}
test('snap admission preserves independent body/anchor violations while missing targets or coordinates stay unavailable',()=>{
 for(const fault of [t=>{t.completed=false;},t=>{delete t.frames[150].optics.sunhalo.x;},t=>{delete t.frames[150].targets['--sunlift'];},t=>{delete t.frames[150].card;}]){const bad=fixedSnapTrace(),healthy=fixedSnapTrace();bad.frames[20].body.y+=1;fault(bad);fault(healthy);assert.equal(q.assessSnap(bad,{candidate:true}).verdict,'FAIL');assert.equal(q.assessSnap(healthy,{candidate:true}).verdict,'NOT RUN');}
 const independent=fixedSnapTrace();delete independent.frames[20].targets;independent.frames[20].optics.sunhalo.x+=1;assert.equal(q.assessSnap(independent,{candidate:true}).verdict,'FAIL','absolute candidate registration does not depend on a target read');
});
test('frozen-target admission retains an observed excursion before missing siblings without borrowing snap failure',()=>{
 const make=()=>{const t=fixedSnapTrace(),f=t.frames[20];f.targets['--sunlift']=f.targets['--sunvy']='121.0px';f.body.y=122;for(const o of Object.values(f.optics))o.y=122;return t;};
 assert.equal(q.assessSnap(make(),{candidate:true}).verdict,'PASS');
 for(const fault of [t=>{t.completed=false;},t=>{delete t.frames[150].targets['--sunlift'];},t=>{delete t.frames[150].optics.sunhalo.x;},t=>{delete t.stimulus.before.targets['--sunx2'];}]){const bad=make(),healthy=fixedSnapTrace();fault(bad);fault(healthy);assert.equal(q.assessFrozenControl(bad,{candidate:true}).verdict,'FAIL');assert.equal(q.assessFrozenControl(healthy,{candidate:true}).verdict,'NOT RUN');}
});

function gatePacket(){
 const observation=()=>({body:{x:20,y:120},optics:Object.fromEntries(q.OPTICS.map(k=>[k,{x:20,y:120,opacity:1,effectiveOpacity:1,display:'block',visibility:'visible',displayed:true}])),hidden:['.atmo>.sun','.sunhaze','.anticrep'].map(selector=>({selector,display:'none'}))});
 const packet={baseline:observation(),control:observation(),candidate:observation(),mutant:observation(),requiredOptics:['sunhalo']};
 for(const o of Object.values(packet.mutant.optics)){o.x=161.5;o.y=264;}
 return packet;
}
test('Gate C refuses disappearance or ancestor opacity changes even while other optics remain aligned',()=>{
 assert.equal(q.assessGateC(gatePacket()).verdict,'PASS');
 for(const change of [o=>{o.display='none';o.displayed=false;},o=>{o.visibility='hidden';o.displayed=false;},o=>{o.effectiveOpacity=0;o.displayed=false;},o=>{o.effectiveOpacity=.7;}]){
  const p=gatePacket();change(p.candidate.optics.sunhalo);assert.equal(q.assessGateC(p).verdict,'FAIL');
 }
 const interrupted=gatePacket();interrupted.candidate.optics.sunhalo.display='none';interrupted.candidate.optics.sunhalo.displayed=false;delete interrupted.mutant;
 assert.equal(q.assessGateC(interrupted).verdict,'FAIL','already observed disappearance survives a missing later control');
});
test('Gate C measures each opacity envelope separately and withholds unstable display controls',()=>{
 const p=gatePacket();p.control.optics.sundogs.opacity=.7;p.control.optics.sundogs.effectiveOpacity=.7;p.candidate.optics.sunhalo.opacity=.8;p.candidate.optics.sunhalo.effectiveOpacity=.8;
 assert.equal(q.assessGateC(p).verdict,'FAIL','noise in a different optic is not this optic\'s allowance');
 const unstable=gatePacket();unstable.control.optics.sunhalo.display='none';unstable.control.optics.sunhalo.displayed=false;
 assert.equal(q.assessGateC(unstable).verdict,'INCONCLUSIVE');
 unstable.candidate.optics.sundogs.x+=5;assert.equal(q.assessGateC(unstable).verdict,'FAIL','observed failure survives an inconclusive sibling');
});
test('Gate C requires the named physical stimulus and a visible rejected mutant of that optic',()=>{
 const missing=gatePacket();for(const role of ['baseline','control','candidate','mutant']){missing[role].optics.sunhalo.displayed=false;missing[role].optics.sunhalo.opacity=0;missing[role].optics.sunhalo.effectiveOpacity=0;}
 assert.equal(q.assessGateC(missing).verdict,'INCONCLUSIVE','some other visible optic cannot qualify the halo fixture');
 const noDiscriminator=gatePacket();Object.assign(noDiscriminator.mutant.optics.sunhalo,noDiscriminator.candidate.optics.sunhalo);
 assert.equal(q.assessGateC(noDiscriminator).verdict,'FAIL','moving another optic cannot qualify the required halo discriminator');
 const undeclared=gatePacket();delete undeclared.requiredOptics;assert.equal(q.assessGateC(undeclared).verdict,'NOT RUN');
});
test('Gate C rejects unreadable or incomplete appearance observations rather than treating them as equal',()=>{
 for(const change of [p=>{delete p.candidate.optics.sunhalo.effectiveOpacity;},p=>{p.control.optics.sunhalo.opacity=NaN;},p=>{delete p.baseline.optics.godray.display;},p=>{p.candidate.hidden.pop();}]){
  const p=gatePacket();change(p);assert.equal(q.assessGateC(p).verdict,'NOT RUN');
 }
});
test('Gate C scene requirements name the forced or natural optic, with no inferred generic substitute',()=>{
 assert.deepEqual(q.requiredOpticsForScene({optic:'halo'}),['sunhalo']);assert.deepEqual(q.requiredOpticsForScene({optic:'sundogs'}),['sundogs']);assert.deepEqual(q.requiredOpticsForScene({optic:'pillar'}),['sunpillar']);
 assert.deepEqual(q.requiredOpticsForScene({natural:'cirrus'}),['sunhalo']);assert.deepEqual(q.requiredOpticsForScene({natural:'crepuscular'}),['godray']);
 assert.deepEqual(q.requiredOpticsForScene({id:'natural-cirrus'}),['sunhalo']);assert.deepEqual(q.requiredOpticsForScene({id:'crepuscular'}),['godray']);assert.throws(()=>q.requiredOpticsForScene({id:'unlabelled'}),/stimulus/);
});
