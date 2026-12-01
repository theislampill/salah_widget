'use strict';
const fs=require('node:fs'),path=require('node:path'),h=require('./renderer-harness.cjs');
const filename=path.join(__dirname,'../cache/comparison-samples.json'),text=fs.readFileSync(filename,'utf8'),input=JSON.parse(text);
const policies=['mixed-taper-current-band','mixed-taper-qualified-dispatch','mixed-taper-shadow-main-rendezvous'];
const D=104,cache=new Map(),rows=[];
function render(record){
  const key=JSON.stringify([record.sunX,record.sunY,record.fraction,record.waxing]);
  if(!cache.has(key)){
    const scene={...h.api.canonicalScene({fraction:record.fraction,waxing:record.waxing,size:540}),sun:[record.sunX,record.sunY,0],requestedNativeFraction:record.capturedFraction,leadDirection:record.direction,leadSignal:record.gain};
    cache.set(key,h.project(h.renderRecordedScene(scene,{D}),h.geometry(D)));
  }return cache.get(key);
}
for(const sample of input.samples.filter(s=>policies.includes(s.policy))){
  const a=render(sample.main.accepted),b=render(sample.candidate.accepted),metric=h.difference(a,b);
  const row={...sample,D,DPR:1,...metric};rows.push(row);
  if(sample.targetEqual&&metric.changedPixels)throw Error('Equal target differs');
  if(sample.policy==='mixed-taper-shadow-main-rendezvous'){
    for(const [suffix,frame] of [['before',a],['after',b],['difference-x16',h.differenceFrame(a,b)]])h.writePng(path.join(__dirname,'history-rendezvous-'+sample.label+'-'+suffix+'.png'),frame);
  }
}
const output={evidenceClass:'selected actual accepted model target histories rerendered with unchanged compact initial V5; not real refined payloads or browser observations',sourceHash:h.hash(text),renderer:h.provenance,composition:{gasCodes:[4,8,16],up:1,opacity:1,cloud:[0,0,0,0]},rows};
fs.writeFileSync(path.join(__dirname,'history-witness-results.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify(rows.map(r=>({policy:r.policy,label:r.label,utc:r.utc,targetEqual:r.targetEqual,maxCode:r.maxCode,changedPixels:r.changedPixels})),null,2));
