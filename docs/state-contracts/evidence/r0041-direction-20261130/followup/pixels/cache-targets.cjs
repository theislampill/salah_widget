'use strict';
// Original accepted target vectors rerendered through healthy initial V5.
// Fake VM refined records are not actual terrain pixel payloads.
const fs=require('node:fs'),path=require('node:path'),h=require('./renderer-harness.cjs');
const source=fs.readFileSync(path.join(__dirname,'../cache/replays.json'),'utf8'),input=JSON.parse(source),rows=[];
const sceneCache=new Map(),D=104,geometry=h.geometry(D),policies=['mixed-full-lead','mixed-taper-qualified-dispatch','coherent-taper-qualified-dispatch'];
const sceneKey=s=>JSON.stringify([s.sun,s.fraction,s.waxing]);
function frame(s){const key=sceneKey(s);if(!sceneCache.has(key))sceneCache.set(key,h.project(h.renderRecordedScene(s,{D}),geometry));return sceneCache.get(key);}
function at(records,t){let found=null;for(const r of records){if(r.t>t)break;found=r;}return found;}
for(const name of ['feb-primary','feb-turn','nov-control']){
  const baseline=input.rows.find(r=>r.case===name&&r.vm.policy==='main-native');
  const start=Date.parse(baseline.fixture.start),end=Date.parse(baseline.fixture.end);
  for(const policy of policies){
    const candidate=input.rows.find(r=>r.case===name&&r.vm.policy===policy);
    const times=[...new Set([start,end,...baseline.vm.records.map(r=>r.t),...candidate.vm.records.map(r=>r.t)])].filter(t=>t>=start&&t<=end).sort((a,b)=>a-b),intervals=[];
    let differentTargetMs=0,differentInitialRasterMs=0,maxCode=0,maxRow=null;
    for(let i=0;i+1<times.length;i++){
      const t=times[i],until=times[i+1],b=at(baseline.vm.records,t),c=at(candidate.vm.records,t);if(!b?.accepted||!c?.accepted)throw Error('Accepted record absent in retained fixture');
      const sameTarget=sceneKey(b.accepted)===sceneKey(c.accepted),pa=frame(b.accepted),pb=frame(c.accepted),metric=h.difference(pa,pb);
      const row={from:new Date(t).toISOString(),to:new Date(until).toISOString(),seconds:(until-t)/1000,baselineTier:b.tier,candidateTier:c.tier,
        baselineRecordAt:new Date(b.t).toISOString(),candidateRecordAt:new Date(c.t).toISOString(),baselineTarget:b.accepted,candidateTarget:c.accepted,sameTarget,...metric};
      intervals.push(row);differentTargetMs+=sameTarget?0:until-t;differentInitialRasterMs+=metric.changedPixels?until-t:0;
      if(!maxRow||metric.maxCode>maxCode||metric.maxCode===maxCode&&metric.changedPixels>maxRow.changedPixels){maxCode=metric.maxCode;maxRow=row;}
    }
    const result={case:name,policy,fixture:baseline.fixture,comparisons:intervals.length,differentTargetSeconds:differentTargetMs/1000,differentInitialRasterSeconds:differentInitialRasterMs/1000,maxCode,maxRow,intervals};rows.push(result);
    if(name==='feb-primary'&&policy==='mixed-taper-qualified-dispatch'){
      const pa=frame(maxRow.baselineTarget),pb=frame(maxRow.candidateTarget);
      for(const [suffix,img] of [['before',pa],['after',pb],['difference-x16',h.differenceFrame(pa,pb)]])h.writePng(path.join(__dirname,'cache-feb-primary-mixed-taper-'+suffix+'.png'),img);
    }
  }
}
const output={evidenceClass:'actual real-host VM accepted target geometry rerendered with unchanged compact initial V5; controlled patch; not actual fake refined buffers or browser history',sourceHash:h.hash(source),renderer:h.provenance,D,DPR:1,composition:{up:1,opacity:1,gasCodes:[4,8,16],cloud:[0,0,0,0]},sceneCount:sceneCache.size,
  restoration:'VM size2 and two-key dummy profile restored to actual size540 / MOON_PROFILE; all retained target sun/fraction/waxing bytes preserved',annualActualCardPixelHours:'UNVERIFIED',rows};
fs.writeFileSync(path.join(__dirname,'cache-target-results.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({sceneCount:sceneCache.size,rows:rows.map(({case:name,policy,differentTargetSeconds,differentInitialRasterSeconds,maxCode,maxRow})=>({case:name,policy,differentTargetSeconds,differentInitialRasterSeconds,maxCode,at:maxRow.from,changed:maxRow.changedPixels}))},null,2));
