'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const m=require('./r002f-weather-decision-model.cjs');
const view=s=>m.decideWeatherFacts(s.stored,s.sample,s.rules,s.simulation);
const step=(s,e)=>m.afterOptional(m.advance(s,e));
const start=(name='rain',policy='independent')=>m.seed(name,policy);

test('pure immutable decision, current lease endpoints, future fields and target ownership',()=>{
  const s=start(), copy=structuredClone(s);
  const d=view(s);assert.deepEqual(s,copy);assert.deepEqual(view(s),d);
  assert.ok(Object.isFrozen(d.authority.basis) && Object.isFrozen(d.metadata));
  assert.ok(!Object.isFrozen(s.stored),'never freeze caller-owned inputs');
  for(const field of ['source','receipt']){
    for(const [suffix,accepted] of [['-TTL-1',true],['-TTL',true],['-TTL+1',false],['-future',false]]){
      const q=view(step(s,field+suffix));assert.equal(q.header.available,accepted);
      assert.equal(q.precipitation.gate,accepted);
      if(accepted) assert.equal(q.authority.realUntilExclusive,m.BASE+(suffix==='-TTL'?1:2));
    }
  }
  assert.equal(view(step(s,'target-change')).header.available,false);
  assert.equal(view(step(s,'zone-gap')).header.available,false);
  assert.throws(()=>view({...s,rules:{...s.rules,activation:null}}),/explicit/);
});

test('rain light, motion, threshold, opacity, lightning and origin have distinct permissions',()=>{
  const s=start(), d=view(s);
  assert.equal(d.precipitation.type,'rain');assert.equal(d.precipitation.rateMmH,4);
  assert.equal(d.precipitation.opacityTarget,0.51);
  for(const [name,want] of [['night',false],['reduced',false],['no-timetable',false],['no-scene',false],
    ['origin-partial',false],['origin-expired',false],['origin-foreign',false],['origin-masked',false],
    ['origin-weak',true],['origin-none',true],['origin-handoff',true]]){
    assert.equal(view(step(s,name)).precipitation.gate,want,name);
  }
  const handoff=step(s,'origin-handoff');
  handoff.stored={...m.snow,sourceUtcMs:m.BASE,receiptUtcMs:m.BASE};
  assert.equal(view(handoff).precipitation.originMask,'11010','overlapping same-target authority may reuse the accepted mask');
  handoff.sample.realUtcMs=m.BASE+20;
  assert.equal(view(handoff).precipitation.gate,false,'expiry of origin alone withdraws particles');
  for(const input of ['night','reduced']){
    const p=view(step(start('snow'),input)).precipitation;
    assert.equal(p.gate,true);assert.equal(p.opacityTarget.toFixed(3),'0.560','numeric target of --rain-op, not measured snow opacity');
  }
  assert.equal(view(step(s,'rain-unknown')).metadata.amountState,'unavailable');
  assert.equal(view(step(s,'rain-unknown')).header.condition,'rain');
  assert.equal(view(step(s,'rain-zero')).header.condition,'cloud');
  assert.equal(view(step(s,'rain-small')).precipitation.gate,false);
  const thunder={...s,stored:{...m.rain,code:95}};
  assert.equal(view(thunder).header.condition,'thunder');
  assert.equal(view(thunder).precipitation.lightning,false);
  assert.equal(view(step(s,'explicit-sim')).precipitation.lightning,true);
  for(const fields of [{amountMm:Number.MAX_VALUE},{intervalSec:Number.MIN_VALUE}]){
    const overflowing=view({...s,stored:{...s.stored,...fields}});
    assert.equal(overflowing.metadata.intervalAverageRateMmH,null,'non-finite derived rate is unavailable');
    assert.equal(overflowing.precipitation.rateMmH,null);
    assert.equal(overflowing.precipitation.gate,false);
  }
});

test('admitted preview and accessible forecast/fixture summaries keep their distinct leases',()=>{
  const s=start();
  for(const name of ['held-inside','advancing-inside','preview-first','preview-last']){
    const d=view(step(s,name));
    assert.equal(d.authority.lane,'forecast-preview');assert.equal(d.header.temperature,-2);
    assert.equal(d.metadata.directLocalObservation,false);assert.equal(d.precipitation.lightning,false);
  }
  for(const name of ['preview-before','preview-after']) assert.equal(view(step(s,name)).header.available,false);
  const noTrack=view(step(step(s,'candidate-expired'),'held-no-track'));
  assert.equal(noTrack.authority.lane,'unavailable');
  assert.equal(noTrack.header.available,false);assert.equal(noTrack.precipitation.gate,false);
  const held=step(s,'held-inside');held.simulation.explicit={...m.clear};
  assert.equal(view(held).authority.lane,'simulation');
  const mixed=step(step(s,'fixture-wet'),'forecast-metadata');
  assert.equal(view(mixed).metadata.nearby,'synthetic nearby');
  assert.ok(view(mixed).metadata.forecast);assert.equal(view(mixed).precipitation.lightning,true);
  mixed.sample.realUtcMs+=100;assert.equal(view(mixed).metadata.approach,null);
  mixed.sample.realUtcMs+=900;assert.equal(view(mixed).metadata.nearby,null);
  mixed.sample.realUtcMs+=2000;assert.equal(view(mixed).precipitation.lightning,false);
  assert.equal(view(mixed).metadata.basis.presentId,null);
  mixed.sample.realUtcMs+=27000;assert.equal(view(mixed).metadata.forecast,null);
  const invalid=view(step(mixed,'zone-gap'));
  assert.equal(invalid.header.available,false);assert.equal(invalid.metadata.forecast,null);
});

test('Snow activation question and completion receipt across early and late failures',()=>{
  for(const policy of m.policies){
    const decisions=['--accent','--mcorona'].map(site=>view(step(start('snow',policy),'paint/'+site)));
    assert.deepEqual(decisions.map(d=>d.precipitation.gate),policy==='independent'?[true,true]:[false,false]);
    assert.deepEqual(decisions.map(d=>d.precipitation.opacityTarget.toFixed(3)),
      policy==='independent'?['0.560','0.560']:['0.000','0.000']);
    assert.ok(decisions.every(d=>d.header.temperature===-2 && d.header.available));
    assert.deepEqual(decisions[0].accessibility,decisions[1].accessibility);
    const s=start('rain',policy);
    assert.equal(view(step(s,'advance-one-ms')).precipitation.gate,true,'same semantic window');
    for(const change of ['successor','zone-valid','clock-reanchored']){
      const changed=step(s,change);
      assert.equal(view(changed).precipitation.gate,policy==='independent',change);
      assert.equal(view(step(changed,'atmosphere-complete')).precipitation.gate,true);
    }
    const modeChange=step(step(s,'held-inside'),'origin-publish');
    assert.equal(view(modeChange).precipitation.gate,policy==='independent');
    const begun=m.completeAtmosphere(m.advance(s,'long-final-preview'));
    assert.equal(view(m.afterOptional(begun)).header.available,false);
    assert.equal(view(m.afterOptional(begun)).precipitation.gate,false);
  }
});
test('no-track preview cannot label a retained current record, and solar light does not choose header day',()=>{
  const missing=step(start(),'rain-no-interval');
  assert.equal(view(missing).header.available,false);
  const retained=view(step(missing,'held-no-track'));
  assert.equal(retained.header.condition,null);assert.equal(retained.header.available,false);
  assert.equal(retained.metadata.intervalAverageRateMmH,null);
  assert.equal(retained.precipitation.rateMmH,null);assert.equal(retained.precipitation.gate,false);
  assert.match(view(step(start(),'night')).header.icon,/@day$/);
  assert.equal(view(step(start(),'night')).precipitation.gate,false);
  assert.match(view(step(start(),'header-night')).header.icon,/@night$/);
  assert.equal(view(step(start(),'header-night')).precipitation.gate,true);
});
test('fixture expiry cannot revive a retained current record in no-track forecast preview',()=>{
  for(const name of ['rain','clear']){
    const s=step(start(),'fixture-wet');
    if(name==='clear') s.stored=m.clear;
    assert.equal(view(s).header.available,true,'valid explicit fixture remains separately admitted');
    s.sample.realUtcMs+=3000;
    const d=view(s);
    assert.equal(d.metadata.presentState,'unknown');assert.equal(d.metadata.quantity,null);
    assert.equal(d.metadata.modelFallback,null);assert.equal(d.header.available,false);
    assert.equal(d.metadata.presentEvidence,'direct present evidence unavailable');
    assert.equal(d.metadata.directLocalObservation,false);assert.equal(d.metadata.basis.presentId,null);
    assert.equal(d.precipitation.gate,false);assert.equal(d.precipitation.lightning,false);
  }
  const s=step(start(),'fixture-wet');
  for(const [offset,eligible] of [[0,true],[99,true],[100,false]]){
    s.sample.realUtcMs=m.BASE+offset;
    const a=view(s).metadata.approach;
    assert.equal(!!a,eligible);
    if(a){assert.equal(a.arrivalFrom,m.BASE+50);assert.equal(a.arrivalTo,m.BASE+99);}
  }
});
test('scene, mode, evidence, origin leases and particle-specific geometry have independent eligibility',()=>{
  const s=start();
  for(const event of ['new-scene','held-inside','fixture-wet']){
    const changed=step(s,event);
    assert.equal(view(changed).precipitation.gate,false,event);
    assert.equal(view(step(changed,'origin-publish')).precipitation.gate,true,event);
  }
  const fixture=step(step(s,'fixture-wet'),'origin-publish');
  fixture.simulation.present={...fixture.simulation.present,id:'other direct fixture'};
  assert.equal(view(fixture).precipitation.gate,false);
  const handoff=step(s,'origin-handoff');handoff.stored=m.snow;
  assert.equal(view(handoff).precipitation.gate,true);
  handoff.stored={...m.snow,id:'unwarranted C'};
  assert.equal(view(handoff).precipitation.gate,false);
  for(const event of ['rain-geometry-missing','light-stale','motion-unknown']){
    assert.equal(view(step(s,event)).precipitation.gate,false,event);
    assert.equal(view(step(start('snow'),event)).precipitation.gate,true,event);
  }
  assert.equal(view(step(s,'snow-geometry-missing')).precipitation.gate,true);
  assert.equal(view(step(start('snow'),'snow-geometry-missing')).precipitation.gate,false);
});
test('per-sink readback contains before/partial/after faults; persistent faults stay pending, including required associations',()=>{
  const s=step(start(),'successor'),d=view(s), wanted=m.expectedSinks(d);
  for(const site of m.sinkNames){
    // Simulate an independently observed stale value, including a missing constant role/association.
    const actual={...wanted,[site]:'old'};
    for(const mode of ['before','partial','after']){
      const fault={site,mode}, p=m.publish(d,actual,fault);
      m.verify({...s,fault},d,p,wanted);
      assert.deepEqual(p.pending,mode==='after'?[]:[site]);
      assert.equal(site in p.exposed,mode==='after');
      const still=m.publish(d,p.actual,fault);
      assert.deepEqual(still.pending,p.pending);
      assert.equal(m.publish(d,still.actual).pending.length,0);
      assert.equal(m.publish(d,wanted).writes,0);
    }
  }
});

test('negative controls detect crossed final-stage deadline, false receipts, and failed safety gate',()=>{
  const initial=start(), begun=m.advance(initial,'long-final-preview'), ended=m.afterOptional(begun);
  const premature=view(begun),latest=view(ended);assert.ok(premature.header.available && !latest.header.available);
  const obsolete=m.publish(premature,{});
  assert.throws(()=>m.verify(ended,premature,obsolete),/model invariant/);
  const current=view(step(initial,'successor')), wrong=m.expectedSinks(view(initial));
  const fault={site:'#wt.textContent',mode:'before'},s={...step(initial,'successor'),fault};
  assert.throws(()=>m.verify(s,current,m.publish(current,wrong,fault,{lie:true})),/truthful receipts/);
  assert.throws(()=>m.verify(s,current,m.publish(current,wrong,fault,{gateWorks:false})),/exposed sinks match/);
  const hidden=s=>m.publish(view(s),wrong,fault,{visible:false});
  assert.equal(Object.keys(hidden(s).exposed).length,0);
  const revealed=m.publish(current,hidden(s).actual,fault,{visible:true});
  assert.ok(!('#wt.textContent' in revealed.exposed));
  assert.ok(revealed.exposed['#wi.title'].includes('snow'));
});

test('exhaustive bounded decision traces and healthy convergence',t=>{
  const spec=m.plan(), counts=m.exercisePlan();
  assert.equal(counts.pairs,spec.counts.orderedPairSequences);
  assert.equal(counts.triples,spec.counts.tripleSequences);
  assert.equal(counts.logicalTransitions,spec.counts.logicalTransitions);
  t.diagnostic(JSON.stringify(counts));
});
