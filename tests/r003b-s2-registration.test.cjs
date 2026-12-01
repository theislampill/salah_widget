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
