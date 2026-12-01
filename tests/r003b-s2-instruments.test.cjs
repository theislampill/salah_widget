'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const q=require('../tools/qa/r003b_s2_registration.cjs'),n=require('../tools/qa/r003b_s2_native.cjs');
const clip=require('../tools/qa/r003b_s2_clip.cjs');
const point=(x=20,y=120)=>({x,y,opacity:1,displayed:true});
const sample=(t=0)=>({t:t+100,elapsedMs:t,body:point(),optics:Object.fromEntries(q.OPTICS.map(k=>[k,point()])),settled:t>=2500});
const trace=()=>({schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',completed:true,frames:Array.from({length:181},(_,i)=>sample(i*1000/60)),events:[{type:'retarget',before:sample(700),after:sample(700)}]});
test('retarget control rejects a new transition starting away from the identical presented value',()=>{
 assert.equal(n.assessRetarget(trace()).verdict,'PASS');
 const jumped=trace();jumped.events[0].after.optics.sunhalo.x+=1;assert.equal(n.assessRetarget(jumped).verdict,'FAIL');
 const bothJump=trace();bothJump.events[0].after.body.y+=.2;for(const o of Object.values(bothJump.events[0].after.optics))o.y+=.2;assert.equal(n.assessRetarget(bothJump).verdict,'FAIL','common jump is still a continuity violation');
 assert.equal(n.assessRetarget({...trace(),events:[]}).verdict,'NOT RUN');
});
test('natural stimulus rejects a snapped nonzero target instead of passing it as an eased return',()=>{
 const snapped=trace();snapped.stimulus={before:{...sample(),targets:{'--sunlift':'100.0px'}},jump:{x:0,y:20},nonzeroJump:true};snapped.stimulus.before.body.y=100;
 assert.equal(n.assessNaturalStimulus(snapped).verdict,'INCONCLUSIVE');
});
test('a sample gap withholds an otherwise good bound and cannot hide an observed failure',()=>{
 const a=trace();a.frames=a.frames.filter((_,i)=>i<30||i>35);assert.equal(q.assessRegistration(a).verdict,'INCONCLUSIVE');
 a.frames[10].optics.sunhalo.x+=2;assert.equal(q.assessRegistration(a).verdict,'FAIL');
});
test('healthy pixels require the repeated baseline and actual anchor-reverted composite at every changed pixel',()=>{
 const image=()=>({width:2,height:2,data:Uint8Array.from([10,10,10,255,20,20,20,255,30,30,30,255,40,40,40,255])});
 const baseline=image(),control=image(),candidate=image(),reverted=image();candidate.data[0]+=5;
 let result=q.attributeStaticOptics({baseline,control,candidate,reverted,regions:{sky:Uint8Array.from([1,1,1,1])}});assert.equal(result.verdict,'PASS');assert.equal(result.attributed,1);assert.equal(result.excess[0].controlEnvelope,0);
 candidate.data[8]+=7;reverted.data[8]+=7;result=q.attributeStaticOptics({baseline,control,candidate,reverted});assert.equal(result.verdict,'FAIL');assert.equal(result.unattributed,1);
 assert.equal(q.attributeStaticOptics({baseline,candidate,reverted}).verdict,'NOT RUN');
});
test('Gate C detects centre-screen anchors and opacity changes, and refuses missing controls',()=>{
 const value=()=>({...sample(),hidden:['.atmo>.sun','.sunhaze','.anticrep'].map(selector=>({selector,display:'none'}))});
 const baseline=value(),control=value(),candidate=value(),mutant=value();for(const o of Object.values(mutant.optics)){o.x=161.5;o.y=264;}
 assert.equal(q.assessGateC({baseline,control,candidate,mutant}).verdict,'PASS');
 candidate.optics.sunhalo.opacity=.7;assert.equal(q.assessGateC({baseline,control,candidate,mutant}).verdict,'FAIL');candidate.optics.sunhalo.opacity=1;
 candidate.optics.sunhalo.x=160;assert.equal(q.assessGateC({baseline,control,candidate,mutant}).verdict,'FAIL');
 assert.equal(q.assessGateC({baseline,control,candidate}).verdict,'NOT RUN');
});
test('clip identity refuses a tree label without exact runtime bytes',()=>{
 assert.throws(()=>n.sourceBoundClipIdentity({identity:{commit:'a'.repeat(40),tree:'b'.repeat(40)}},{scene:'sunrise'},'nonce'),/runtime digest/);
 const identity={commit:'a'.repeat(40),tree:'b'.repeat(40),runtimeDigest:'c'.repeat(64)};
 const bound=n.sourceBoundClipIdentity({identity},{scene:'sunrise'},'unique');assert.deepEqual(bound.identity,identity);assert.equal(bound.nonce,'unique');assert.equal(bound.codec,'ffv1');
});
test('clip acquisition cannot pass wrong-window, frozen, or stale decoded frames behind healthy timing logs',()=>{
 const clocks={codecOkay:true,cadence:{verdict:'PASS'},nativeCadence:{verdict:'PASS'},hostCadence:{verdict:'PASS'}};
 for(const reason of ['decoded nonce differs from live capture','one frozen frame repeated while host log advances','decoded frame index regresses to stale footage']){
  const result=n.assessClipAcquisition({...clocks,markerMatch:{verdict:'FAIL',reason}});
  assert.equal(result.verdict,'FAIL',reason);
 }
});
test('Windows owned-title discovery tolerates a bounded native title-update delay',async()=>{
 let attempts=0,elapsed=0;const title='R003B_S2_0123456789abcdef0123';
 const found=await clip.waitForOwnedWindow({title,readWindows:async()=>++attempts<3?[]:[{Id:7,MainWindowTitle:title+' - Chromium'}],now:()=>elapsed,wait:async ms=>{elapsed+=ms;},timeoutMs:500,pollMs:100});
 assert.equal(found.Id,7);assert.equal(attempts,3);assert.equal(elapsed,200);
});
const markerNonce='0123456789abcdef0123';
function markerImage(bytes,{scale=1,x=9,y=7,width=Math.ceil(136*scale)+24,height=Math.ceil(44*scale)+20}={}){
 const base=new Uint8Array(136*44*3),ctx={fillStyle:'',fillRect(left,top,w,h){const colour=this.fillStyle==='#ff00ff'?[255,0,255]:this.fillStyle==='#ffffff'?[255,255,255]:[0,0,0];for(let yy=top;yy<top+h;yy++)for(let xx=left;xx<left+w;xx++)base.set(colour,(yy*136+xx)*3);}};
 clip.drawPanelMarker(ctx,bytes);const data=new Uint8Array(width*height*3).fill(32);
 for(let yy=0;yy<Math.ceil(44*scale);yy++)for(let xx=0;xx<Math.ceil(136*scale);xx++){const from=(Math.min(43,Math.floor(yy/scale))*136+Math.min(135,Math.floor(xx/scale)))*3;data.set(base.subarray(from,from+3),((y+yy)*width+x+xx)*3);}
 return {width,height,data};
}
function pixelCapture(){
 const hostFrames=Array.from({length:61},(_,i)=>({index:i+100,hostTime:5000+i*1000/60,nativeTime:4000+i*1000/60,ready:true}));
 const paintLog=hostFrames.map(f=>({nonce:markerNonce,index:f.index,hostMicros:Math.round(f.hostTime*1000),nativeMicros:Math.round(f.nativeTime*1000)}));
 const decodedFrames=hostFrames.map((f,i)=>({videoIndex:i,ptsMs:i*1000/60,marker:clip.decodePanelMarker(markerImage(clip.encodePanelMarker(markerNonce,f.index,f.hostTime,f.nativeTime)))}));
 return {nonce:markerNonce,decodedFrames,hostFrames,paintLog,traceFrames:hostFrames.slice(3,-3).map(f=>({t:f.nativeTime}))};
}
test('actual RGB marker decoding recovers nonce/index/microtimestamps across offsets and DPI, and rejects corruption or ambiguity',()=>{
 const bytes=clip.encodePanelMarker(markerNonce,0x12345678,12345.678,9876.543);
 for(const scale of [1,1.25,1.5,2]){const value=clip.decodePanelMarker(markerImage(bytes,{scale}));assert.equal(value.valid,true,JSON.stringify(value));assert.equal(value.nonce,markerNonce);assert.equal(value.index,0x12345678);assert.equal(value.hostMicros,12345678);assert.equal(value.nativeMicros,9876543);}
 const corrupt=Uint8Array.from(bytes);corrupt[20]^=1;assert.equal(clip.decodePanelMarker(markerImage(corrupt)).valid,false,'CRC rejects a changed timestamp bit');
 const blank={width:400,height:80,data:new Uint8Array(400*80*3)};assert.equal(clip.decodePanelMarker(blank).valid,false);
 const a=markerImage(bytes,{width:400,height:80}),b=markerImage(bytes,{x:220,y:7,width:400,height:80});
 for(let y=7;y<51;y++)for(let x=220;x<356;x++)a.data.set(b.data.subarray((y*400+x)*3,(y*400+x)*3+3),(y*400+x)*3);
 assert.match(clip.decodePanelMarker(a).reason,/ambiguous/);
});
test('decoded video pixels bind acquisition to the live nonce and exact native samples; seeded wrong, frozen and stale footage fail',()=>{
 const healthy=pixelCapture(),clocks={codecOkay:true,cadence:{verdict:'PASS'},nativeCadence:{verdict:'PASS'},hostCadence:{verdict:'PASS'}};
 const verdict=value=>n.assessClipAcquisition({...clocks,markerMatch:clip.qualifyClipFrames(value)});
 assert.equal(verdict(healthy).verdict,'PASS');
 const changed=()=>structuredClone(healthy);
 const wrong=changed();wrong.decodedFrames[4].marker=clip.decodePanelMarker(markerImage(clip.encodePanelMarker('f'.repeat(20),104,healthy.hostFrames[4].hostTime,healthy.hostFrames[4].nativeTime)));assert.equal(verdict(wrong).verdict,'FAIL');
 const frozen=changed();for(const f of frozen.decodedFrames)f.marker=frozen.decodedFrames[0].marker;assert.match(verdict(frozen).reason,/frozen|duplicated/);
 const stale=changed();stale.decodedFrames[30].marker=stale.decodedFrames[2].marker;assert.match(verdict(stale).reason,/stale footage/);
 const altered=changed();altered.decodedFrames[4].marker=clip.decodePanelMarker(markerImage(clip.encodePanelMarker(markerNonce,104,healthy.hostFrames[4].hostTime+1,healthy.hostFrames[4].nativeTime)));assert.match(verdict(altered).reason,/timestamps do not match/);
 const unpainted=changed();unpainted.paintLog.splice(4,1);assert.match(verdict(unpainted).reason,/not painted/);
 const twentyFPS=changed();for(let i=0;i<twentyFPS.decodedFrames.length;i++)twentyFPS.decodedFrames[i].marker=healthy.decodedFrames[i-i%3].marker;assert.equal(verdict(twentyFPS).verdict,'INCONCLUSIVE','60fps encoding of20fps displayed samples cannot qualify');
 const missingCoverage=changed();missingCoverage.traceFrames.at(-1).t+=200;assert.match(verdict(missingCoverage).reason,/does not cover/);
});
test('owned-window lookup rejects ambiguity and stops at its bounded deadline',async()=>{
 const title='R003B_S2_'+markerNonce;let elapsed=0,attempts=0;
 await assert.rejects(clip.waitForOwnedWindow({title,readWindows:async()=>{attempts++;return [];},now:()=>elapsed,wait:async ms=>{elapsed+=ms;},timeoutMs:300,pollMs:100}),/deadline/);
 assert.equal(attempts,3);assert.equal(elapsed,300);
 await assert.rejects(clip.waitForOwnedWindow({title,readWindows:async()=>[{MainWindowTitle:title+' A'},{MainWindowTitle:title+' B'}]}),/ambiguous/);
 await assert.rejects(clip.waitForOwnedWindow({title,readWindows:()=>new Promise(()=>{}),timeoutMs:15}),/inventory timed out/);
});
test('marker disposal stops the actual installed host rAF and removes its surfaces after a failed capture',()=>{
 const vm=require('node:vm'),callbacks=new Map(),elements=new Map();let next=0,cancelled=0;
 const document={body:{append(e){elements.set(e.id,e);}},createElement(){return {style:{},getContext:()=>({fillRect(){}}),remove(){elements.delete(this.id);}};},querySelector(selector){return elements.get(selector.slice(1))??null;}};
 const context={window:{__r003bFrames:[{index:1,hostTime:100,nativeTime:80,ready:true}]},document,performance:{now:()=>100},requestAnimationFrame(fn){const id=++next;callbacks.set(id,fn);return id;},cancelAnimationFrame(id){callbacks.delete(id);cancelled++;}};
 vm.runInNewContext('('+clip.installPanelMarker.toString()+')('+JSON.stringify({nonce:markerNonce,encodeSource:clip.encodePanelMarker.toString(),drawSource:clip.drawPanelMarker.toString()})+')',context);
 const [id,tick]=callbacks.entries().next().value;callbacks.delete(id);tick();assert.equal(context.window.__r003bClipMarker.log.length,1);assert.equal(callbacks.size,1);
 vm.runInNewContext('('+clip.disposePanelMarker.toString()+')()',context);
 assert.equal(callbacks.size,0);assert.equal(cancelled,1);assert.equal(elements.size,0);assert.equal(context.window.__r003bClipMarker,undefined);
});
test('campaign exports executable bounded cells without browser import or implicit unsupported omissions',()=>{
 const {campaign,cells}=require('../tools/qa/r003b_s2_campaign.cjs');
 for(const engine of ['chromium','firefox','webkit'])assert.ok(cells.some(c=>c.engine===engine&&c.diagnostic));
 for(const row of campaign.requiredRows)assert.ok(cells.some(c=>c.rowIds.includes(row)),'missing campaign row '+row);
 assert.ok(cells.every(c=>c.timeoutMs>0&&c.dpr===1));
 assert.ok(cells.some(c=>c.kind==='clip'));assert.ok(cells.some(c=>c.kind==='aureole'));
});
