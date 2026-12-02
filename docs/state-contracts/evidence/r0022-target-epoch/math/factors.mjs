import fs from 'node:fs';
import {track,factors} from './support.mjs';
const start=Date.parse(process.argv[2]??'2026-09-02T10:00Z'),count=+(process.argv[3]??272),sec=+(process.argv[4]??21),host=track(start),rows=[];
for(let n=0;n<count;n++){
 const t=start+n*sec*1000,s=host.capture(t),f=factors(s),c=f.current;
 const row={n,t:new Date(t).toISOString(),sun:f.sun,slot:s.moonSlot,fresh:s.freshSlot,paintedAt:new Date(s.paintedAt).toISOString(),d:c.distance,factor:c.factor,targetEpoch:s.moonTargetEpoch??null,coldPainted:f.coldPainted.factor,coldFresh:f.coldFresh.factor,accepted:f.accepted.factor,lag:f.lag,gap:Math.abs(c.factor-f.coldFresh.factor),samePaintedBound:1.5/32*f.lag,coldGeometryDisplacement:Math.hypot(s.moonSlot.x-s.freshSlot.x,s.moonSlot.y-s.freshSlot.y),actualColdBound:1.5/32*Math.hypot(s.moonSlot.registration.x-s.freshSlot.x,s.moonSlot.registration.y-s.freshSlot.y),triangleColdBound:1.5/32*(f.lag+Math.hypot(s.moonSlot.x-s.freshSlot.x,s.moonSlot.y-s.freshSlot.y))};
 rows.push(row);console.log(JSON.stringify(row));
}
const maxBy=k=>rows.reduce((a,b)=>b[k]>a[k]?b:a);
const full=rows.filter(r=>r.d<=8),zero=rows.filter(r=>r.d>=40);
const summary={kind:'summary',start:new Date(start).toISOString(),count,sec,maxLag:maxBy('lag'),maxGap:maxBy('gap'),full:{count:full.length,first:full[0],last:full.at(-1),bad:full.filter(r=>r.factor!==1).length},zero:{count:zero.length,bad:zero.filter(r=>r.factor!==0).length},maxStep:rows.slice(1).map((r,i)=>({from:rows[i].t,to:r.t,before:rows[i].factor,after:r.factor,step:Math.abs(r.factor-rows[i].factor)})).sort((a,b)=>b.step-a.step)[0]};
console.log(JSON.stringify(summary));
