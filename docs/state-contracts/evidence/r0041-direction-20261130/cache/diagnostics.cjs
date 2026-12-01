'use strict';
const fs=require('node:fs');
const path=require('node:path');
const {drive,eph,alpha,B}=require('./replay.cjs');
const write=(name,value)=>fs.writeFileSync(path.join(__dirname,name),JSON.stringify(value,null,2)+'\n');
const brief=r=>({startISO:r.fixture.startISO,diameter:r.fixture.diameter,up:r.fixture.up,variant:r.variant,...r.summary,
  submissionSeconds:r.requests.map(x=>x.elapsedMs/1000),adoptionSeconds:r.completionEvents.filter(x=>x.adopted).map(x=>x.elapsedMs/1000)});
const mode=process.argv[2]??'all';
if(mode==='all'||mode==='fixtures') {
  const fixtures=[{diameter:104,up:1},{diameter:109,up:0},{diameter:108.48,up:1},{diameter:104,up:0}].map(cell=>drive({...cell,variant:{name:'baseline-native-direction'}}));
  write('fixture-sensitivity.json',fixtures);fixtures.forEach(r=>console.log(JSON.stringify(brief(r))));
  const times=[];
  for(const startISO of ['2026-02-01T20:30:00Z','2026-02-01T22:30:00Z'])for(const variant of [{name:'baseline-native-direction'},{name:'forced-plus-one-direction',forcedDirection:1}])times.push(drive({startISO,variant}));
  write('time-sensitivity.json',times);times.forEach(r=>console.log(JSON.stringify(brief(r))));
  const variants=[{name:'baseline-native-direction'},{name:'external-sign-only',forcedDirection:1},{name:'external-sign-half-lead',forcedDirection:1,leadFraction:0.5},{name:'centered-control',forcedDirection:1,leadFraction:0}];
  write('replay-109px.json',{evidenceClass:'Node VM; 109px sensitivity matching the explicit R0041 rig diameter',rows:variants.map(variant=>drive({diameter:109,variant}))});
}
if(mode==='all'||mode==='reserve') {
  const data=JSON.parse(fs.readFileSync(path.join(__dirname,'replay.json'),'utf8'));
  const keyRows=data.rows.map(r=>({variant:r.variant,submissions:r.requests.length,uniqueKeys:new Set(r.requests.map(x=>x.key)).size,uniqueSceneFractions:new Set(r.requests.map(x=>x.sceneFraction)).size,firstRequests:r.requests.slice(0,3)}));
  const start=Date.parse('2026-02-01T20:30:37Z'),reserve=[];
  for(const diameter of [104,109,208,312,416])for(const horizonSeconds of [60,70,90,130]) {
    let max={errorPx:0};
    for(let seconds=0;seconds<1800;seconds++) {
      const t=start+seconds*1000,a=alpha(eph.moonIllum(new Date(t)).fraction),z=alpha(eph.moonIllum(new Date(t+horizonSeconds*1000)).fraction),errorPx=diameter/2*Math.abs(z-a);
      if(errorPx>max.errorPx)max={startISO:new Date(t).toISOString(),deltaAlpha:z-a,errorPx};
    }
    reserve.push({diameter,horizonSeconds,...max,fractionOfBudget:max.errorPx/B,largestWrongWayLeadFractionPermittedAtThatStart:1-max.errorPx/B});
  }
  write('key-and-reserve.json',{method:'Maximum observed over starts at each whole elapsed second in [0,1800); exact source evaluations at start and start+horizon. Sampled evidence, not a certified continuous upper bound.',keyRows,reserve});
  console.log(JSON.stringify({keyRows:keyRows.map(({firstRequests,...r})=>r),reserve:reserve.filter(r=>[104,109].includes(r.diameter)&&[70,90].includes(r.horizonSeconds))},null,2));
}
