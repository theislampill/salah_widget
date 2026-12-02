'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const q=require('../tools/qa/r003b_s2_registration.cjs'),n=require('../tools/qa/r003b_s2_native.cjs');
const clip=require('../tools/qa/r003b_s2_clip.cjs');
const point=(x=20,y=120)=>({x,y,opacity:1,effectiveOpacity:1,display:'block',visibility:'visible',displayed:true});
const sample=(t=0)=>({t:t+100,elapsedMs:t,body:point(),optics:Object.fromEntries(q.OPTICS.map(k=>[k,point()])),settled:t>=2500});
const trace=()=>({schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',completed:true,frames:Array.from({length:181},(_,i)=>sample(i*1000/60)),events:[{type:'retarget',before:sample(700),after:sample(700)}]});
test('retarget control rejects a new transition starting away from the identical presented value',()=>{
 assert.equal(n.assessRetarget(trace()).verdict,'PASS');
 const jumped=trace();jumped.events[0].after.optics.sunhalo.x+=1;assert.equal(n.assessRetarget(jumped).verdict,'FAIL');
 const bothJump=trace();bothJump.events[0].after.body.y+=.2;for(const o of Object.values(bothJump.events[0].after.optics))o.y+=.2;assert.equal(n.assessRetarget(bothJump).verdict,'FAIL','common jump is still a continuity violation');
 assert.equal(n.assessRetarget({...trace(),events:[]}).verdict,'NOT RUN');
});
test('IA-13 retarget preserves incomplete and slow-coverage verdicts without inventing a measured defect',()=>{
 const healthy=trace(),slow=trace(),incomplete=trace(),unsettled=trace();
 slow.frames=Array.from({length:76},(_,i)=>sample(i*50));incomplete.completed=false;for(const f of unsettled.frames)f.settled=false;
 for(const [name,value,want]of [['healthy',healthy,'PASS'],['50ms gaps',slow,'INCONCLUSIVE'],['incomplete',incomplete,'NOT RUN'],['no settled observation',unsettled,'NOT RUN']]){
  const result=n.assessRetarget(value);assert.equal(result.verdict,want,name);assert.equal(result.discontinuity,0,name);assert.equal(result.anchorStartError,0,name);
 }
});
test('IA-13 conclusive retarget or registration violations survive incomplete sibling evidence',()=>{
 const slow=trace();slow.frames=Array.from({length:76},(_,i)=>sample(i*50));slow.frames[20].optics.sunhalo.x+=2;
 const discontinuous=trace();discontinuous.completed=false;discontinuous.events[0].after.body.y+=.2;for(const o of Object.values(discontinuous.events[0].after.optics))o.y+=.2;
 const offAnchor=trace();offAnchor.completed=false;for(const state of ['before','after'])offAnchor.events[0][state].optics.sunhalo.x+=.6;
 const absentEvent=trace();absentEvent.events=[];absentEvent.frames[20].optics.sunhalo.x+=2;
 for(const [name,value]of [['registration error amid gaps',slow],['body discontinuity with incomplete continuation',discontinuous],['off-anchor start with incomplete continuation',offAnchor],['registration error without retarget event',absentEvent]])assert.equal(n.assessRetarget(value).verdict,'FAIL',name);
});
test('IA-13 missing retarget coordinates are unavailable evidence while another observed violation remains FAIL',()=>{
 for(const change of [value=>{delete value.events[0].before.optics.sunhalo;},value=>{value.events[0].after.body.x=NaN;}]){
  const missing=trace();change(missing);assert.equal(n.assessRetarget(missing).verdict,'NOT RUN');
  missing.events[0].after.optics.sundogs.y+=2;assert.equal(n.assessRetarget(missing).verdict,'FAIL');
 }
});
test('natural stimulus rejects a snapped nonzero target instead of passing it as an eased return',()=>{
 const snapped=trace();snapped.stimulus={before:{...sample(),targets:{'--sunlift':'100.0px'}},jump:{x:0,y:20},nonzeroJump:true};snapped.stimulus.before.body.y=100;
 assert.equal(n.assessNaturalStimulus(snapped).verdict,'INCONCLUSIVE');
});
test('a sample gap withholds an otherwise good bound and cannot hide an observed failure',()=>{
 const a=trace();a.frames=a.frames.filter((_,i)=>i<30||i>35);assert.equal(q.assessRegistration(a).verdict,'INCONCLUSIVE');
 a.frames[10].optics.sunhalo.x+=2;assert.equal(q.assessRegistration(a).verdict,'FAIL');
});
function baselinePeakFixture(step=1000/60){
 const start={x:20,y:120},end={x:20,y:140},frames=Array.from({length:Math.ceil(3500/step)+1},(_,i)=>{const elapsedMs=i*step,model=q.exactModel({start,end,time:elapsedMs});return {...sample(elapsedMs),body:point(model.body.x,model.body.y),optics:Object.fromEntries(q.OPTICS.map(k=>[k,point(model.optics.x,model.optics.y)])),reduced:false,classes:'c'};});
 const synthetic={schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',completed:true,frames,stimulus:{start,end,jump:20}},natural={...synthetic,stimulus:{before:structuredClone(frames[0]),jump:{x:0,y:20},nonzeroJump:true,targetAdoption:{type:'body-target-write',clock:'native-performance',t:100}}};
 return {synthetic,natural};
}
test('IA-13 baseline peak qualification cannot substitute a sparse sampled maximum for the unobserved continuous maximum',()=>{
 for(const [step,want]of [[1000/60,'PASS'],[50,'INCONCLUSIVE'],[700,'INCONCLUSIVE']]){
  const {synthetic,natural}=baselinePeakFixture(step);
  for(const result of [n.assessBaselineCurve(synthetic),n.assessNaturalStimulus(natural,{baseline:true})]){assert.equal(result.verdict,want,'sampling interval '+step);assert.ok(result.maxRawResidual<1e-10,'the measured positions exactly satisfy the rounded model');}
 }
});
test('IA-13 baseline measured contradictions survive sparse or incomplete coverage while missing measurements withhold a verdict',()=>{
 for(const step of [1000/60,700])for(const complete of [true,false]){
  const {synthetic,natural}=baselinePeakFixture(step);synthetic.completed=natural.completed=complete;synthetic.frames[1].optics.sunhalo.y+=2;
  assert.equal(n.assessBaselineCurve(synthetic).verdict,'FAIL');assert.equal(n.assessNaturalStimulus(natural,{baseline:true}).verdict,'FAIL');
 }
 const {synthetic,natural}=baselinePeakFixture();synthetic.completed=natural.completed=false;
 assert.equal(n.assessBaselineCurve(synthetic).verdict,'NOT RUN');assert.equal(n.assessNaturalStimulus(natural,{baseline:true}).verdict,'NOT RUN');
 assert.equal(n.assessBaselineCurve({...synthetic,frames:[]}).verdict,'NOT RUN');assert.equal(n.assessNaturalStimulus({...natural,frames:[]},{baseline:true}).verdict,'NOT RUN');
});
test('partial trace admission preserves baseline model failures across later unreadable frame or optic units',()=>{
 for(const fault of [t=>{delete t.frames[150].optics.sunhalo.x;},t=>{delete t.frames[150].body.y;},t=>{t.frames[150].t=NaN;},t=>{t.frames[150].t=t.frames[149].t;}]){
  for(const bad of [false,true]){const {synthetic,natural}=baselinePeakFixture();if(bad)synthetic.frames[20].optics.sunhalo.y+=2;fault(synthetic);assert.equal(n.assessBaselineCurve(synthetic).verdict,bad?'FAIL':'NOT RUN');assert.equal(n.assessNaturalStimulus(natural,{baseline:true}).verdict,bad?'FAIL':'NOT RUN');}
 }
});
test('partial trace retarget admission retains readable registration defects but never admits a globally unbound event',()=>{
 for(const fault of [t=>{t.completed=false;},t=>{delete t.frames[150].optics.sunhalo.x;}])for(const event of [true,false]){const t=trace();t.frames[20].optics.sunhalo.x+=2;fault(t);if(!event)t.events=[];assert.equal(n.assessRetarget(t).verdict,'FAIL');}
 for(const field of ['schema','clock']){const t=trace();t[field]='unbound';t.events[0].after.body.y+=2;assert.equal(n.assessRetarget(t).verdict,'NOT RUN');}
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
 const requiredOptics=['sunhalo'];assert.equal(q.assessGateC({baseline,control,candidate,mutant,requiredOptics}).verdict,'PASS');
 candidate.optics.sunhalo.opacity=.7;assert.equal(q.assessGateC({baseline,control,candidate,mutant,requiredOptics}).verdict,'FAIL');candidate.optics.sunhalo.opacity=1;
 candidate.optics.sunhalo.x=160;assert.equal(q.assessGateC({baseline,control,candidate,mutant,requiredOptics}).verdict,'FAIL');candidate.optics.sunhalo.x=20;
 assert.equal(q.assessGateC({baseline,control,candidate,requiredOptics}).verdict,'NOT RUN');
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
test('IA-13 clip acquisition retains missing evidence and any independent measured contradiction',()=>{
 const healthy={codecOkay:true,cadence:{verdict:'PASS'},nativeCadence:{verdict:'PASS'},hostCadence:{verdict:'PASS'},markerMatch:{verdict:'PASS'}};
 for(const key of ['cadence','nativeCadence','hostCadence','markerMatch']){
  const missing={...healthy,[key]:{verdict:'NOT RUN',reason:'required observation missing'}};assert.equal(n.assessClipAcquisition(missing).verdict,'NOT RUN',key);
  const known={...missing,markerMatch:{verdict:'FAIL',reason:'observed wrong nonce'}};assert.equal(n.assessClipAcquisition(known).verdict,'FAIL');
 }
 assert.equal(n.assessClipAcquisition({...healthy,nativeCadence:{verdict:'INCONCLUSIVE'}}).verdict,'INCONCLUSIVE');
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
 const paintLog=hostFrames.map(f=>({nonce:markerNonce,index:f.index,hostMicros:Math.round(f.hostTime*1000),nativeMicros:Math.round(f.nativeTime*1000),paintHostTime:f.hostTime}));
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
test('IA-13 decoded backwards native time is a contradiction while equal or slow clocks cannot qualify coverage',()=>{
 const healthy=pixelCapture(),replaceTime=(value,index,time)=>{value.hostFrames[index].nativeTime=time;value.paintLog[index].nativeMicros=Math.round(time*1000);value.decodedFrames[index].marker=clip.decodePanelMarker(markerImage(clip.encodePanelMarker(value.nonce,value.hostFrames[index].index,value.hostFrames[index].hostTime,time)));};
 assert.equal(clip.qualifyClipFrames(healthy).verdict,'PASS');
 const backwards=structuredClone(healthy);replaceTime(backwards,30,backwards.hostFrames[29].nativeTime-100);
 for(const traceFrames of [backwards.traceFrames,undefined])assert.equal(clip.qualifyClipFrames({...backwards,traceFrames}).verdict,'FAIL','a decreasing identified native clock cannot become a coverage limitation');
 const equal=structuredClone(healthy);replaceTime(equal,30,equal.hostFrames[29].nativeTime);assert.equal(clip.qualifyClipFrames(equal).verdict,'INCONCLUSIVE');
 const slow=structuredClone(healthy);for(let i=0;i<slow.hostFrames.length;i++){const f=slow.hostFrames[i];f.hostTime=5000+i*50;replaceTime(slow,i,4000+i*50);slow.paintLog[i].hostMicros=Math.round(f.hostTime*1000);slow.paintLog[i].paintHostTime=f.hostTime;slow.decodedFrames[i].ptsMs=i*50;}slow.traceFrames=slow.hostFrames.slice(3,-3).map(f=>({t:f.nativeTime}));assert.equal(clip.qualifyClipFrames(slow).verdict,'INCONCLUSIVE');
 assert.equal(clip.qualifyClipFrames({...healthy,traceFrames:undefined}).verdict,'NOT RUN');
 const missingTime=structuredClone(healthy);delete missingTime.traceFrames[0].t;assert.equal(clip.qualifyClipFrames(missingTime).verdict,'NOT RUN','missing raw trace timestamps do not prove a coverage violation');
 const missingPaint=structuredClone(healthy);delete missingPaint.paintLog[30].paintHostTime;assert.equal(clip.qualifyClipFrames(missingPaint).verdict,'NOT RUN','a host sample timestamp cannot substitute for the actual marker paint interval');
 missingPaint.decodedFrames[0].marker.nonce='f'.repeat(20);assert.equal(clip.qualifyClipFrames(missingPaint).verdict,'FAIL','an independent nonce contradiction survives the missing paint observation');
 const rawBackwards=structuredClone(healthy);rawBackwards.traceFrames[5].t=rawBackwards.traceFrames[4].t-100;delete rawBackwards.traceFrames.at(-1).t;assert.equal(clip.qualifyClipFrames(rawBackwards).verdict,'FAIL','an observed raw clock contradiction survives another missing timestamp');
 const partial=clip.createClipFrameAdmission(backwards);for(const f of backwards.decodedFrames.slice(0,31))partial.accept(f);assert.equal(partial.current().verdict,'FAIL','the contradiction is published before later frames or cleanup');
});
test('IA-13 faithful video of a slow or paused native panel is incomplete coverage while frozen footage against advancing paints fails',()=>{
 function capture(hostTimes){
  const hostFrames=hostTimes.map((t,i)=>({index:i+100,hostTime:5000+t,nativeTime:4000+t,ready:true})),paintLog=hostFrames.map(f=>({nonce:markerNonce,index:f.index,hostMicros:Math.round(f.hostTime*1000),nativeMicros:Math.round(f.nativeTime*1000),paintHostTime:f.hostTime}));let visible=0;
  const decodedFrames=Array.from({length:Math.floor(hostTimes.at(-1)/(1000/60))+1},(_,i)=>{const t=i*1000/60;while(visible+1<hostTimes.length&&hostTimes[visible+1]<=t+1e-8)visible++;const f=hostFrames[visible];return {videoIndex:i,ptsMs:t,marker:clip.decodePanelMarker(markerImage(clip.encodePanelMarker(markerNonce,f.index,f.hostTime,f.nativeTime)))};});
  return {nonce:markerNonce,hostFrames,paintLog,decodedFrames,traceFrames:hostFrames.slice(1,-1).map(f=>({t:f.nativeTime}))};
 }
 for(const [name,times,want]of [['60Hz',Array.from({length:61},(_,i)=>i*1000/60),'PASS'],['20Hz',Array.from({length:21},(_,i)=>i*50),'INCONCLUSIVE'],['10Hz',Array.from({length:11},(_,i)=>i*100),'INCONCLUSIVE'],['native pause',[0,16,32,48,64,80,700,716,732,748,764,780,1000],'INCONCLUSIVE']]){
  const value=capture(times),result=clip.qualifyClipFrames(value);assert.equal(result.verdict,want,name);const prefix=clip.createClipFrameAdmission(value);for(const frame of value.decodedFrames)assert.notEqual(prefix.accept(frame).verdict,'FAIL',name+' must not checkpoint a false contradiction');
 }
 const frozen=capture(Array.from({length:61},(_,i)=>i*1000/60));for(const frame of frozen.decodedFrames)frame.marker=frozen.decodedFrames[0].marker;assert.equal(clip.qualifyClipFrames(frozen).verdict,'FAIL');
 const wrong=capture(Array.from({length:61},(_,i)=>i*1000/60));wrong.decodedFrames[0].marker.nonce='f'.repeat(20);assert.equal(clip.qualifyClipFrames(wrong).verdict,'FAIL');
});
test('IA-13 exact clip collector never checkpoints equal or slow native-clock coverage as a conclusive failure',async()=>{
 const vm=require('node:vm'),{EventEmitter}=require('node:events'),crypto=require('node:crypto'),path=require('node:path');
 for(const [name,times,want]of [['equal',[100,116,116,150],'INCONCLUSIVE'],['slow',[100,150,200,250],'INCONCLUSIVE'],['backwards',[100,116,110,150],'FAIL'],['missing',undefined,'NOT RUN']]){
  const observed=[],inner={process:{platform:'win32'},Buffer,setTimeout,clearTimeout,fs:{existsSync:()=>false},path,crypto:{...crypto,randomBytes:()=>Buffer.from(markerNonce,'hex')},q,clipPixels:{...clip,waitForOwnedWindow:async()=>({MainWindowTitle:'owned'})},createMeasurementPublication:n.createMeasurementPublication,assessClipAcquisition:n.assessClipAcquisition,sourceBoundClipIdentity:n.sourceBoundClipIdentity,
   spawn(){const proc=new EventEmitter();proc.stderr=new EventEmitter();proc.stdin=new EventEmitter();proc.kill=()=>queueMicrotask(()=>proc.emit('close',0));return proc;}};
  vm.runInNewContext('this.start=('+n.startNativeClip.toString()+');',inner);
  const subject={identity:{commit:'a'.repeat(40),tree:'b'.repeat(40),runtimeDigest:'c'.repeat(64)},page:{async waitForFunction(){},async waitForTimeout(){},async evaluate(fn){if(fn.toString().includes('count:'))return {t:0,count:0};}}};
  const capture=await inner.start(subject,{outputDir:__dirname,ffmpeg:'unused',ffprobe:'unused',fixture:{scene:'bounded stub'},headed:true,onObservation:(result,measurement)=>observed.push({result,measurement})});
  try{capture.observeTrace({frames:times?.map(t=>({t}))});assert.equal(observed.at(-1).measurement.nativeCadence.verdict,want,name);assert.equal(observed.at(-1).result.verdict,want==='FAIL'?'FAIL':'NOT RUN',name+' requires its missing video siblings');}finally{await capture.abort();}
 }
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
test('IA-16 natural clips cover halo and sundogs in all three engines and all three motion modes',()=>{
 const {cells}=require('../tools/qa/r003b_s2_campaign.cjs'),clips=cells.filter(c=>c.kind==='clip');assert.equal(clips.length,18);
 for(const engine of ['chromium','firefox','webkit'])for(const mode of ['normal','reduced','motionfull'])for(const optic of ['halo','sundogs'])assert.equal(clips.filter(c=>c.engine===engine&&c.mode===mode&&c.optic===optic).length,1,[engine,mode,optic].join('/'));
});
test('IA-16 a custom scene hash preserves the reduced-motion full override at every owned callsite',()=>{
 const {overrides}=require('../tools/qa/r003b_s2_campaign.cjs');
 for(const suffix of ['&debugOptic=halo','&simTime=06:40&debugOptic=halo','&simTime=12:30&debugOptic=pillar','&simTime=12:30&debugOptic=halo','&debugOptic=sundogs','&motion=other&debugOptic=halo']){
  const opts=overrides({mode:'motionfull'},{hash:'#lat=24.47&lon=39.61'+suffix}),params=new URLSearchParams(opts.hash.slice(1));assert.equal(opts.reducedMotion,'reduce');assert.deepEqual(params.getAll('motion'),['full']);assert.equal(params.get('lat'),'24.47');assert.equal(params.get('debugOptic'),suffix.includes('pillar')?'pillar':suffix.includes('sundogs')?'sundogs':'halo');
 }
});
test('IA-16 the common report cannot promote natural or reduced-motion rows from traces without required clips',()=>{
 const {campaign,cells}=require('../tools/qa/r003b_s2_campaign.cjs'),common=require('../tools/qa/r003b_campaign_common.cjs');
 const attempt=(cell,i)=>{const id='fixture-'+i,tokenDigest=common.sha256(id),terminal={schema:'r003b-observation-terminal/1',attemptId:id,cellId:cell.id,tokenDigest,proof:{kind:'exclusive-kernel-lease'}};terminal.digest=common.sha256(common.stable(terminal));return {id,cellId:cell.id,status:'COMPLETED',failureCustody:{tokenDigest},observationStream:{state:'TERMINAL',terminal},rows:cell.rowIds.map(id=>({id,verdict:id==='S2-10'?'OWNER':'PASS',reason:'synthetic admitted report fixture',evidence:[]}))};};
 const all=cells.map(attempt),report=attempts=>common.aggregateReport({cells,requiredRows:campaign.requiredRows,attempts}),row=(r,id)=>r.rows.find(v=>v.id===id);
 const tracesOnly=report(all.filter(a=>!cells.find(c=>c.id===a.cellId).kind.includes('clip')));for(const id of ['S2-02','S2-04'])assert.equal(row(tracesOnly,id).verdict,'NOT RUN',id);
 const missingFull=report(all.filter(a=>{const c=cells.find(c=>c.id===a.cellId);return c.kind!=='clip'||c.mode!=='motionfull';}));assert.equal(row(missingFull,'S2-04').verdict,'NOT RUN');
 const complete=report(all);assert.equal(row(complete,'S2-02').verdict,'PASS');assert.equal(row(complete,'S2-04').verdict,'PASS');assert.equal(row(complete,'S2-10').verdict,'OWNER');
 const failed=structuredClone(all.find(a=>cells.find(c=>c.id===a.cellId).kind==='natural'));failed.rows.find(r=>r.id==='S2-02').verdict='FAIL';assert.equal(row(report([failed,...all.filter(a=>a.id!==failed.id&&cells.find(c=>c.id===a.cellId).kind!=='clip')]),'S2-02').verdict,'FAIL');
});
test('X29 independent S2 inventory binds one finite viewing supplement per engine without adding cells',()=>{
 const {campaign,cells}=require('../tools/qa/r003b_s2_campaign.cjs'),common=require('../tools/qa/r003b_campaign_common.cjs'),carriers=cells.filter(c=>c.viewingSupplement);
 assert.equal(cells.length,135);assert.equal(carriers.length,3);assert.ok(campaign.requiredRows.includes('X29'));
 for(const engine of ['chromium','firefox','webkit']){const selected=carriers.filter(c=>c.engine===engine);assert.equal(selected.length,1);const c=selected[0];assert.equal(c.id,engine+'-healthy-normal-day');assert.deepEqual(c.rowIds,['S2-09','X29']);assert.equal(c.timeoutMs,1800000);assert.deepEqual(c.viewingSupplement,common.makeViewingPlan());assert.equal(c.viewingSupplement.inventory.length,36);assert.ok(Object.isFrozen(c.viewingSupplement));}
 assert.equal(cells.filter(c=>c.kind==='clip').length,18);assert.equal(cells.reduce((sum,c)=>sum+c.timeoutMs,0),48240000);
 for(const file of ['tools/qa/r003b_campaign_common.cjs','tools/qa/r003b_s1_capture.cjs','tools/qa/r003b_s1_compare.cjs','tools/qa/r003b_s1_analysis.cjs'])assert.ok(campaign.registrationFiles.includes(file),file);
});
test('X29 report requires each independent S2 supplement and keeps complete viewing acquisition at OWNER',()=>{
 const {campaign,cells}=require('../tools/qa/r003b_s2_campaign.cjs'),common=require('../tools/qa/r003b_campaign_common.cjs');
 const attempts=cells.map((cell,i)=>{const id='x29-fixture-'+i,tokenDigest=common.sha256(id),terminal={schema:'r003b-observation-terminal/1',attemptId:id,cellId:cell.id,tokenDigest,proof:{kind:'exclusive-kernel-lease'}};terminal.digest=common.sha256(common.stable(terminal));return {id,cellId:cell.id,status:'COMPLETED',failureCustody:{tokenDigest},observationStream:{state:'TERMINAL',terminal},rows:cell.rowIds.map(id=>({id,verdict:['X29','S2-10'].includes(id)?'OWNER':'PASS',reason:'controlled admitted report data',evidence:[]}))};});
 const report=values=>common.aggregateReport({cells,requiredRows:campaign.requiredRows,attempts:values}),find=(r,id)=>r.rows.find(v=>v.id===id);
 assert.equal(find(report(attempts),'X29')?.verdict,'OWNER');const missing=structuredClone(attempts),carrier=missing.find(a=>a.rows.some(r=>r.id==='X29'));carrier.rows=carrier.rows.filter(r=>r.id!=='X29');assert.equal(find(report(missing),'X29')?.verdict,'NOT RUN');
 carrier.rows.find(r=>r.id==='S2-09').verdict='FAIL';assert.equal(find(report(missing),'S2-09').verdict,'FAIL');assert.equal(find(report(missing),'X29').verdict,'NOT RUN');
});

// Independent-review regressions: observations, admission and adjudication are distinct.
function reviewNatural({adoptionFrame=3,duration=2400,responseDelay=0,frozen=false,baseline=false}={}){
 const step=1000/60,adoption=adoptionFrame*step,origin={x:1,y:1},start={x:20,y:100},end={x:20,y:frozen?100:120};
 const frames=Array.from({length:253},(_,i)=>{const elapsedMs=i*step,t=10000+elapsedMs,adopted=i>=adoptionFrame,y=100+(frozen?0:20)*q.cubicProgress(Math.max(0,elapsedMs-adoption-responseDelay),duration,'ease'),target=adopted?end:start;
  const body={...point(origin.x+20,origin.y+y)},o=baseline?q.exactModel({start,end,time:Math.max(0,elapsedMs-adoption)}).optics:{x:20,y};
  return {t,elapsedMs,body,optics:Object.fromEntries(q.OPTICS.map(k=>[k,point(1+o.x,1+o.y)])),settled:elapsedMs-adoption>=2500,classes:frozen?'c fast':'c',reduced:false,card:{x:162.5,y:265,width:325,height:530},targets:{'--sunx2':'20.0px','--sunlift':target.y.toFixed(1)+'px','--sunvx':baseline?'6.2%':'20.0px','--sunvy':baseline?(target.y/530*100).toFixed(1)+'%':target.y.toFixed(1)+'px'}};
 });
 const targetAdoption=frozen?null:{type:'body-target-write',clock:'native-performance',t:10000+adoption,property:'--sunlift',beforeTargets:{'--sunx2':'20.0px','--sunlift':'100.0px'},targets:{'--sunx2':'20.0px','--sunlift':'120.0px'}};
 return {schema:'r003b-s2-trace/1',clock:'native-performance-and-rAF',completed:true,frames,events:targetAdoption?[targetAdoption]:[],stimulus:{kind:frozen?'frozen negative control':'natural IntersectionObserver return after Date-only +30min',frozen,targetAdoption,jump:{x:0,y:frozen?0:20},nonzeroJump:!frozen,before:{...frames[0],body:point(21,101),targets:{...frames[0].targets,'--sunlift':'100.0px'}}},aureole:{samples:[],result:{verdict:'INCONCLUSIVE',reason:'synthetic harness supplies no canvas observation'}}};
}
function loadCampaignHarness({native={},qa={},performance,filesystem={},common={},capture={}}={}){
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),filename=path.join(__dirname,'../tools/qa/r003b_s2_campaign.cjs');
 const context={module:{exports:{}},__filename:filename,__dirname:path.dirname(filename),process,Buffer,console,setTimeout,clearTimeout,stubPerformance:performance,require(id){if(id==='./r003b_s2_native.cjs')return {...n,...native};if(id==='./r003b_s2_registration.cjs')return {...q,...qa};if(id==='./r003b_campaign_common.cjs')return {...require(path.join(path.dirname(filename),id)),...common};if(id==='./r003b_s1_capture.cjs')return {...require(path.join(path.dirname(filename),id)),...capture};if(id==='node:fs')return {...fs,writeFileSync(){},...filesystem};if(id.startsWith('./'))return require(path.join(path.dirname(filename),id));return require(id);}};
 vm.runInNewContext(fs.readFileSync(filename,'utf8')+(performance?'\nperfTrial=stubPerformance;':''),context,{filename});return context.module.exports;
}
function reviewContext(kind,{mode='normal',failWrite=false,failClose=false,failRole=null}={}){
 const calls=[],recorded=[];const rowIds={synthetic:['S2-01','S2-03','S2-05'],natural:['S2-02','S2-03','S2-05','S2-11'],firstpaint:['S2-07'],gatec:['S2-08'],healthy:['S2-09'],performance:['S2-12'],aureole:['S2-11'],clip:['S2-02',...(mode==='normal'?[]:['S2-04']),'S2-10']}[kind];
 const ctx={cell:{id:'test-'+kind,kind,mode,engine:'chromium',jump:20,optic:'halo',time:'12:30',scene:'day',rowIds},options:{headed:true,'capture-ffmpeg':'fake','capture-ffprobe':'fake'},outputDir:__dirname,recordRows(rows){for(const r of rows){assert.ok(rowIds.includes(r.id));if(r.verdict==='FAIL')recorded.push(structuredClone(r));}},async writeJSON(){if(failWrite)throw new Error('seeded write failure');},async openSubject(role,options){calls.push({role,options});if(role===failRole)throw new Error('seeded later-role failure');return {role,fixture:options,frame:{locator:()=>({screenshot:async()=>require('../tools/qa/r003b_s1_analysis.cjs').encodePng({width:2,height:2,data:new Uint8Array(16).fill(255)})})},async close(){if(failClose)throw new Error('seeded close failure');}};}};
 return {ctx,calls,recorded};
}
test('X29 actual S2 caller publishes existing rows before dispatching the common fresh/readback capture adapters',async()=>{
 const observations=[],calls=[],packet={controlled:'viewing-packet'},plan={schema:'controlled-plan'},existing={verdict:'PASS',reason:'existing healthy criterion',changed:3,attributed:3,unattributed:0,regions:{sky:{changed:3}}},initObservation=function controlledInit(){};
 const {ctx,recorded}=reviewContext('healthy');ctx.cell.viewingSupplement=plan;ctx.cell.rowIds.push('X29');ctx.cell.timeoutMs=1800000;const sink=ctx.recordRows;ctx.recordRows=rows=>{observations.push(structuredClone(rows));sink(rows);};
 const h=loadCampaignHarness({native:{ready:async()=>{},rafDelay:async()=>{},revertAnchorOnly:async()=>({control:true})},qa:{collectGateC:async()=>({}),attributeStaticOptics:images=>images.reverted?existing:{verdict:'NOT RUN',reason:'roles pending'}},capture:{initObservation,captureRecord:async args=>{calls.push({kind:'record',args});return {kind:'record'};},captureStable:async args=>{calls.push({kind:'stable',args});return {kind:'stable'};}},common:{makeViewingPlan:()=>plan,collectViewingSupplement:async(context,adapters)=>{assert.equal(context,ctx);assert.ok(observations.some(rows=>rows.some(r=>r.id==='S2-09'&&r.verdict==='PASS')),'existing result is durably recorded before supplemental acquisition');assert.equal(adapters.initScripts[0].script,initObservation);assert.equal(adapters.initScripts[0].arg.holdMs,0);await adapters.capture({meta:{viewingTargetUtcMs:null},test:'initial'});await adapters.capture({meta:{viewingTargetUtcMs:123},test:'changed-target'});return {row:{id:'X29',verdict:'OWNER',reason:'viewing acquisition complete; judges pending',evidence:[]},packet};}}});
 const value=await h.runCell(ctx);assert.deepEqual(Array.from(value.rows,r=>r.id),['S2-09','X29']);assert.equal(value.rows[0].verdict,'PASS');assert.equal(value.rows[0].reason,existing.reason);assert.equal(value.rows[1].verdict,'OWNER');assert.equal(value.measurements.changed,3);assert.equal(value.measurements.viewingSupplement,packet);assert.deepEqual(calls.map(c=>c.kind),['record','stable']);assert.ok(calls.every(c=>c.args.strictLayers===false));assert.equal(recorded.length,0);
});
test('X29 actual S2 caller preserves earlier FAIL through supplemental acquisition or cleanup failure and withholds absent evidence',async()=>{
 for(const fault of ['acquisition','cleanup','missing']){
  const plan={schema:'controlled-plan'},existing={verdict:'FAIL',reason:'observed existing S2 pixel violation',changed:1,attributed:0,unattributed:1,regions:{}},{ctx,recorded}=reviewContext('healthy');ctx.cell.viewingSupplement=plan;ctx.cell.rowIds.push('X29');ctx.cell.timeoutMs=1800000;
  const h=loadCampaignHarness({native:{ready:async()=>{},rafDelay:async()=>{},revertAnchorOnly:async()=>({control:true})},qa:{collectGateC:async()=>({}),attributeStaticOptics:images=>images.reverted?existing:{verdict:'NOT RUN',reason:'roles pending'}},common:{makeViewingPlan:()=>plan,collectViewingSupplement:async context=>{assert.ok(recorded.some(r=>r.id==='S2-09'&&r.verdict==='FAIL'));if(fault==='missing')return {row:{id:'X29',verdict:'NOT RUN',reason:'required viewing sample absent',evidence:[]},packet:{complete:false}};if(fault==='cleanup')context.recordRows([{id:'X29',verdict:'FAIL',reason:'observed viewing defect before cleanup',evidence:[]}]);throw new Error('controlled supplemental '+fault+' failure');}}});
  if(fault==='missing'){const value=await h.runCell(ctx);assert.equal(value.rows.find(r=>r.id==='S2-09').verdict,'FAIL');assert.equal(value.rows.find(r=>r.id==='X29')?.verdict,'NOT RUN');}else await assert.rejects(h.runCell(ctx),new RegExp('controlled supplemental '+fault));
  assert.ok(recorded.some(r=>r.id==='S2-09'&&r.verdict==='FAIL'),fault);if(fault==='cleanup')assert.ok(recorded.some(r=>r.id==='X29'&&r.verdict==='FAIL'));
 }
});
test('IA-16 clip cells acquire baseline, repeated baseline and candidate with identical full-motion fixture inputs',async()=>{
 const captures=[],pass={verdict:'PASS',reason:'admitted synthetic acquisition'},h=loadCampaignHarness({native:{ready:async()=>{},rafDelay:async()=>{},assessNaturalStimulus:()=>pass,sampleNatural:async(s,{onTrace})=>{const value=reviewNatural({baseline:s.role!=='candidate'});onTrace(value);return value;},startNativeClip:async(s,options)=>{captures.push({role:s.role,fixture:options.fixture});return {observeTrace(){},async finish(){options.onObservation(pass);return {...pass,filename:s.role+'.mkv',trace:s.role+'-trace.json',markers:s.role+'-markers.json',nonce:s.role};},async abort(){}};}},qa:{assessRegistration:()=>pass}}),{ctx,calls}=reviewContext('clip',{mode:'motionfull'});
 const result=await h.runCell(ctx);assert.deepEqual(calls.map(c=>c.role),['baseline','control','candidate']);assert.deepEqual(captures.map(c=>c.role),['baseline','control','candidate']);
 for(const call of calls){assert.equal(call.options.reducedMotion,'reduce');assert.equal(new URLSearchParams(call.options.hash.slice(1)).get('motion'),'full');assert.equal(call.options.instant,'2026-09-07T03:40:00Z');assert.equal(new URLSearchParams(call.options.hash.slice(1)).has('simTime'),false);}
 for(const capture of captures){assert.equal(capture.fixture.role,capture.role);assert.equal(capture.fixture.options.hash,calls[0].options.hash);}
 for(const id of ['S2-02','S2-04'])assert.equal(result.rows.find(r=>r.id===id)?.verdict,'PASS',id);assert.equal(result.rows.find(r=>r.id==='S2-10').verdict,'OWNER');
});
test('IA-16 every clip dependency withholds missing capture and retains known failure before a later role fails',async()=>{
 const driver=require('../tools/qa/r003b_s2_campaign.cjs'),missing=reviewContext('clip',{mode:'motionfull'});delete missing.ctx.options['capture-ffmpeg'];const unavailable=await driver.runCell(missing.ctx);for(const id of ['S2-02','S2-04','S2-10'])assert.equal(unavailable.rows.find(r=>r.id===id)?.verdict,'NOT RUN',id);
 const fail={verdict:'FAIL',reason:'decoded nonce contradicts capture'},h=loadCampaignHarness({native:{ready:async()=>{},rafDelay:async()=>{},assessNaturalStimulus:()=>({verdict:'PASS',reason:'admitted stimulus'}),sampleNatural:async(s,{onTrace})=>{const value=reviewNatural({baseline:true});onTrace(value);return value;},startNativeClip:async(s,options)=>({observeTrace(){},async finish(){options.onObservation(fail);return {...fail,filename:'baseline.mkv',trace:'baseline.json',markers:'markers.json',nonce:'baseline'};},async abort(){}})}}),context=reviewContext('clip',{mode:'motionfull',failRole:'control'});
 await assert.rejects(h.runCell(context.ctx),/later-role/);for(const id of ['S2-02','S2-04','S2-10'])assert.ok(context.recorded.some(r=>r.id===id&&r.verdict==='FAIL'),id);
});
function reviewPerformance(style=2){return {trace:trace(),p95:1000/60,maxGap:1000/60,longTasks:[],longTasksSupported:true,longTasksComplete:true,styleTrace:{started:true,completed:true},styleP95Ms:style,styleTotalMs:style,events:style===null?[]:[{name:'UpdateLayoutTree',ph:'X',dur:style*1000,ts:100000}]};}
for(const criterion of ['registration','retarget','body','baseline-peak','natural-registration','natural-peak','frozen','snap'])test('partial trace actual caller publishes '+criterion+' FAIL before later acquisition, write or close failure',async()=>{
 for(const stage of criterion==='snap'?['write','close']:['acquisition','write','close'])for(const bad of [false,true]){
  const kind=criterion==='snap'?'firstpaint':['natural-registration','natural-peak','frozen'].includes(criterion)?'natural':'synthetic',{ctx,recorded}=reviewContext(kind);if(criterion==='retarget')ctx.cell.kind='retarget';let delivered=false,affectedRole;
  const isAffected=(role,frozen)=>criterion==='frozen'?role==='candidate'&&frozen:['baseline-peak','natural-peak'].includes(criterion)?role==='baseline'&&!frozen:role==='candidate'&&!frozen;
  function acquire(s,options={},firstPaint=false){let value;if(kind==='natural'||firstPaint)value=reviewNatural({baseline:s.role!=='candidate',frozen:firstPaint||options.frozen});else{value=baselinePeakFixture().synthetic;if(s.role==='candidate')for(const f of value.frames){const model=q.exactModel({start:value.stimulus.start,end:value.stimulus.end,time:f.elapsedMs,representation:'px'});f.optics=Object.fromEntries(q.OPTICS.map(k=>[k,point(model.optics.x,model.optics.y)]));}value.events=[{type:'retarget',before:sample(700),after:sample(700)}];}
   if(isAffected(s.role,options.frozen)){if(bad){const f=value.frames[20];if(criterion==='body'){f.body.y+=2;for(const o of Object.values(f.optics))o.y+=2;}else if(['frozen','snap'].includes(criterion))f.body.y+=1;else if(criterion.includes('peak'))f.optics.sunhalo.y+=2;else f.optics.sunhalo.x+=2;}delete value.frames[150].optics.sunhalo.x;affectedRole=s.role;}
   options.onTrace?.(value);if(isAffected(s.role,options.frozen)){delivered=true;if(stage==='acquisition')throw new Error('controlled later acquisition failure');}return value;
  }
  const h=loadCampaignHarness({native:{sampleSynthetic:async(s,o)=>acquire(s,o),sampleNatural:async(s,o)=>acquire(s,o),readFirstPaint:async s=>acquire(s,{},true)}});
  const write=ctx.writeJSON;ctx.writeJSON=async(...args)=>{if(delivered&&stage==='write')throw new Error('controlled later write failure');return write(...args);};const open=ctx.openSubject;ctx.openSubject=async(...args)=>{const s=await open(...args);s.close=async()=>{if(delivered&&s.role===affectedRole&&stage==='close')throw new Error('controlled later close failure');};return s;};
  await assert.rejects(h.runCell(ctx),/controlled later/);const required=criterion==='baseline-peak'?['S2-01']:criterion==='body'?['S2-05']:criterion==='snap'?['S2-07']:criterion==='frozen'?['S2-02','S2-05']:criterion==='natural-peak'?['S2-02']:criterion==='natural-registration'?['S2-02','S2-03']:['S2-03'];
  for(const id of required)assert.equal(recorded.some(r=>r.id===id&&r.verdict==='FAIL'),bad,criterion+' '+stage+' '+id+' bad='+bad);
 }
});
test('IA-07 actual target-adoption alignment tolerates IO scheduling but retains body-response and duration defects',()=>{
 const baseline=reviewNatural(),candidate=reviewNatural({adoptionFrame:4});
 assert.equal(q.compareBodyTraces(baseline,candidate,{alignment:'target-adoption'}).verdict,'PASS');
 assert.equal(q.compareBodyTraces(baseline,reviewNatural({adoptionFrame:4,responseDelay:1000/60}),{alignment:'target-adoption'}).verdict,'FAIL','aligning target writes must not fit away response lag');
 assert.equal(q.compareBodyTraces(baseline,reviewNatural({adoptionFrame:4,duration:1100}),{alignment:'target-adoption'}).verdict,'FAIL');
 delete candidate.stimulus.targetAdoption;assert.equal(q.compareBodyTraces(baseline,candidate,{alignment:'target-adoption'}).verdict,'NOT RUN');
});
test('IA-08 missing or incomplete Chromium style observations cannot pass; an observed regression survives missing style data',async()=>{
 const healthy=loadCampaignHarness({performance:async()=>reviewPerformance()}),healthyContext=reviewContext('performance');assert.equal((await healthy.runCell(healthyContext.ctx)).rows[0].verdict,'PASS');
 for(const role of ['baseline','control','candidate'])for(const defect of ['null','empty','incomplete','nonfinite']){
  const h=loadCampaignHarness({performance:async s=>{const value=reviewPerformance();if(s.role===role){if(defect==='null')value.styleP95Ms=null;if(defect==='empty')value.events=[];if(defect==='incomplete')value.styleTrace.completed=false;if(defect==='nonfinite')value.events[0].dur=NaN;}return value;}}),{ctx}=reviewContext('performance');
  const result=await h.runCell(ctx);assert.notEqual(result.rows[0].verdict,'PASS',role+' '+defect);
 }
 const h=loadCampaignHarness({performance:async s=>{const value=reviewPerformance(s.role==='candidate'?null:2);if(s.role==='candidate'){value.p95=40;value.trace.frames.forEach((f,i)=>{f.t=100+i*40;});}return value;}}),{ctx}=reviewContext('performance');assert.equal((await h.runCell(ctx)).rows[0].verdict,'FAIL');
 const style=loadCampaignHarness({performance:async s=>reviewPerformance(s.role==='candidate'?20:2)}),styleContext=reviewContext('performance');assert.equal((await style.runCell(styleContext.ctx)).rows[0].verdict,'FAIL');assert.ok(styleContext.recorded.some(r=>/style p95/.test(r.reason)));
});
test('IA-10 both frozen roles are acquired and a transient candidate snap defect defeats the natural control',async()=>{
 const h=loadCampaignHarness({native:{sampleNatural:async(s,o)=>{const value=reviewNatural({frozen:o.frozen,baseline:s.role==='baseline'});if(o.frozen&&s.role==='candidate')value.frames[50].body.y+=1;o.onTrace?.(value);return value;},assessNaturalStimulus:()=>({verdict:'PASS',reason:'admitted synthetic natural fixture'})}}),{ctx,calls}=reviewContext('natural');
 const result=await h.runCell(ctx),frozen=calls.filter(c=>c.options.hash.includes('simTime=06:40'));
 assert.deepEqual(frozen.map(c=>c.role),['baseline','candidate']);assert.equal(result.rows.find(r=>r.id==='S2-02').verdict,'FAIL');
});
test('observed synthetic FAIL is checkpointed before trace artifact or subject cleanup failures',async()=>{
 for(const failure of ['write','close']){const h=loadCampaignHarness({native:{sampleSynthetic:async()=>trace(),assessBaselineCurve:()=>({verdict:'FAIL',reason:'seeded observed baseline curve violation'})}}),{ctx,recorded}=reviewContext('synthetic',{failWrite:failure==='write',failClose:failure==='close'});
  await assert.rejects(h.runCell(ctx),/seeded/);assert.ok(recorded.some(r=>r.id==='S2-01'&&r.verdict==='FAIL'),failure);
 }
});
test('a surviving body-timing mutant fails S2-05 as well as the registration control',async()=>{
 const h=loadCampaignHarness({native:{sampleSynthetic:async()=>trace(),assessBaselineCurve:()=>({verdict:'PASS',reason:'synthetic accepted baseline'})},qa:{assessRegistration:()=>({verdict:'PASS',reason:'seeded blind registration discriminator'}),compareBodyTraces:()=>({verdict:'PASS',reason:'seeded blind body discriminator'})}}),{ctx}=reviewContext('synthetic');
 const result=await h.runCell(ctx);assert.equal(result.rows.find(r=>r.id==='S2-05').verdict,'FAIL');
});

test('native target-write observation timestamps writes without inspecting or aligning to the body response',()=>{
 const vm=require('node:vm'),values={'--sunlift':'100.0px','--sunx2':'20.0px'},prototype={getPropertyValue:key=>values[key]??'',setProperty(key,value){values[key]=value;return 'native-result';}},style=Object.create(prototype);let clock=25;
 const context={window:{},document:{querySelector:()=>({style})},performance:{now:()=>clock++}};vm.runInNewContext('('+n.installTargetWriteObserver.toString()+')()',context);
 assert.equal(style.setProperty('--sunlift','120.0px'),'native-result');style.setProperty('--sunlift','120.0px');style.setProperty('--sunhalo','0.5');
 const events=context.window.__r003bTargetWrites.events;assert.equal(events.length,1);assert.equal(events[0].t,25);assert.equal(events[0].beforeTargets['--sunlift'],'100.0px');assert.equal(events[0].targets['--sunlift'],'120.0px');context.window.__r003bTargetWrites.dispose();assert.equal(Object.hasOwn(style,'setProperty'),false);assert.equal(style.setProperty,prototype.setProperty);
});
test('frozen snap admission preserves baseline raw percentage displacement and enforces candidate absolute geometry each frame',()=>{
 const baseline=reviewNatural({baseline:true,frozen:true}),candidate=reviewNatural({frozen:true});
 for(const [trace,percent]of [[baseline,true],[candidate,false]]){trace.stimulus.before.targets['--sunlift']='180.0px';for(const f of trace.frames){f.targets['--sunlift']='180.0px';f.targets['--sunvy']=percent?'34.0%':'180.0px';f.body.y=181;for(const o of Object.values(f.optics))o.y=percent?180.52:181;}}
 const old=q.assessFrozenControl(baseline);assert.equal(old.verdict,'PASS');assert.ok(old.baselineRawStatic>.4);assert.equal(q.assessFrozenControl(candidate,{candidate:true}).verdict,'PASS');
 candidate.frames[70].body.y+=1;assert.equal(q.assessFrozenControl(candidate,{candidate:true}).verdict,'FAIL');candidate.frames[70].body.y-=1;candidate.frames[70].targets['--sunlift']='181.0px';assert.equal(q.assessFrozenControl(candidate,{candidate:true}).verdict,'FAIL','zero final jump cannot hide an intermediate target change');
});
test('performance admission retains FF/WK style scope and records a long-task FAIL before a later trace failure',async()=>{
 const {assessPerformanceTrials}=require('../tools/qa/r003b_s2_campaign.cjs');
 for(const engine of ['firefox','webkit']){const trials=Object.fromEntries(['baseline','control','candidate'].map(role=>[role,Array.from({length:3},()=>({...reviewPerformance(null),styleTrace:{required:false}}))]));assert.equal(assessPerformanceTrials(trials,{engine}).verdict,'PASS');trials.candidate[1].longTasksSupported=false;assert.equal(assessPerformanceTrials(trials,{engine}).verdict,'INCONCLUSIVE');}
 const h=loadCampaignHarness({performance:async(s,{onObservation})=>{const value=reviewPerformance();if(s.role==='candidate'){value.longTasks=[{startTime:20,duration:70}];onObservation(value);throw new Error('seeded trace failure after long-task observation');}return value;}}),{ctx,recorded}=reviewContext('performance');
 await assert.rejects(h.runCell(ctx),/seeded trace failure/);assert.ok(recorded.some(r=>r.id==='S2-12'&&/long task/.test(r.reason)));
});
test('all S2 cell families checkpoint adjudicated failures before artifact, cleanup, or later-role awaits',async()=>{
 const failure={verdict:'FAIL',reason:'seeded admitted measurement violation'},notRun={verdict:'NOT RUN',reason:'waiting for the required roles'},value={...sample(),hidden:['.atmo>.sun','.sunhaze','.anticrep'].map(selector=>({selector,display:'none'}))};
 for(const kind of ['natural','firstpaint','gatec','healthy','aureole','clip'])for(const stage of ['write','close']){
  const native={ready:async()=>{},rafDelay:async()=>{},readFirstPaint:async()=>trace(),sampleNatural:async(s,o={})=>{const v=reviewNatural({baseline:s.role==='baseline',frozen:o.frozen});o.onTrace?.(v);return v;},assessNaturalStimulus:()=>failure,assayAureole:async(s,{onObservation})=>{onObservation(failure);if(stage==='write')throw new Error('seeded inner assay artifact failure');return {result:failure};},revertAnchorOnly:async()=>({control:'synthetic'}),startNativeClip:async(s,options)=>({observeTrace(){},finish:async()=>{options.onObservation(failure);throw new Error('seeded inner clip artifact failure');},abort:async()=>{}})};
  const qa={assessSnap:()=>failure,collectGateC:async()=>value,assessGateC:()=>failure,attributeStaticOptics:images=>images.reverted?failure:notRun};
  const h=loadCampaignHarness({native,qa}),{ctx,recorded}=reviewContext(kind);ctx.writeJSON=async()=>{if(stage==='write'&&recorded.length)throw new Error('seeded artifact failure');};const open=ctx.openSubject;ctx.openSubject=async(...args)=>{const subject=await open(...args);subject.close=async()=>{if(stage==='close'&&recorded.length)throw new Error('seeded cleanup failure');};return subject;};
  await assert.rejects(h.runCell(ctx),/seeded/,kind+' '+stage);assert.ok(recorded.length,kind+' '+stage+' lost its observed FAIL');
 }
 const h=loadCampaignHarness({native:{sampleSynthetic:async()=>trace(),assessBaselineCurve:()=>failure}}),{ctx,recorded}=reviewContext('synthetic',{failRole:'control'});await assert.rejects(h.runCell(ctx),/later-role/);assert.ok(recorded.some(r=>r.id==='S2-01'));
});

test('IA-02 one synchronous publication protocol owns monotonic failures independently of incomplete postwork',()=>{
 assert.equal(typeof n.createMeasurementPublication,'function','inner and outer collectors need a shared publication protocol');
 const events=[],publication=n.createMeasurementPublication({adjudicate:value=>value,sink:result=>events.push(result)});
 const bad={id:'S2-11',verdict:'FAIL',reason:'admitted calibration failure'};publication.publish(bad);bad.verdict='PASS';
 publication.publish({id:'S2-11',verdict:'NOT RUN',reason:'later sample unavailable'});publication.publish({id:'S2-11',verdict:'PASS',reason:'later sample passed'});
 const receipt=publication.incomplete(new Error('later cleanup failed'));assert.equal(receipt.failures.length,1);assert.equal(receipt.failures[0].verdict,'FAIL');assert.equal(receipt.completion.status,'INCOMPLETE');assert.ok(events.every(r=>r.verdict==='FAIL'));
 assert.throws(()=>n.createMeasurementPublication({adjudicate:value=>value,sink:async()=>{}}).publish({verdict:'FAIL',reason:'synchronous sink required'}),/synchronous/);
});
test('IA-02 exact natural collector sinks each admitted compose failure before a later sample, artifact, or cleanup',async()=>{
 const vm=require('node:vm'),{pathToFileURL}=require('node:url'),path=require('node:path'),m=await import(pathToFileURL(path.join(__dirname,'../tools/qa/r003b_s2_aureole.mjs')));
 const fit=elapsedMs=>({elapsedMs,settled:elapsedMs>=3200,pixelRead:{width:200,height:204,channels:4,bytes:163200},presentationMatchesAccepted:true,frameId:2,publication:{verdict:'PASS',frameId:2,writeSequence:2},eligibility:{eligible:true},calibration:{error:.125},fit:{identifiable:true,atBoundary:false,rms:.2},offset:{norm:.2}});
 for(const fault of ['none','later-sample','cleanup']){
  const observed=[],bad={...fit(100),calibration:{error:.6}},samples=[bad,fit(3500)];let delivered=0,cleanup=false;
  const raw=reviewNatural();const before=raw.stimulus.before;
  const frame={async evaluate(fn){const source=fn.toString();if(fn===q.readCentresInPage)return before;
   if(source.includes('delete window.__r003bComposeSampler')){cleanup=true;if(fault==='cleanup')throw new Error('seeded natural cleanup');return;}
   if(source.includes('.seal('))return {schema:'r003b-s2-compose-aureole/2',count:2,errors:[],samplePlan:{intervalMs:500,maxSamples:10}};
   if(source.includes('.next(')){if(delivered===1&&fault==='later-sample')throw new Error('seeded later compose sample');return samples[delivered++];}
   if(source.includes('.finish(')){delivered=2;return {samples,result:m.qualifyComposeSamples({samples})};}
  },async waitForFunction(){}};
  const subject={frame,page:{async evaluate(){}},identity:{test:fault}};
  const context={q,ready:async()=>{},rafDelay:async()=>{},loadAureoleModule:async()=>({test:'no-browser'}),loadAureoleQualifiers:async()=>m,createMeasurementPublication:n.createMeasurementPublication,deliverMeasurement:n.deliverMeasurement,installTargetWriteObserver:()=>{},startLiveTrace:async()=>({result:Promise.resolve(raw)})};
  vm.runInNewContext('this.collect=('+n.sampleNatural.toString()+');',context);
  let result,error;try{result=await context.collect(subject,{captureAureole:true,onTrace:value=>{if(value.aureole)observed.push(value.aureole.result);},onAureoleObservation:value=>observed.push(value)});}catch(e){error=e;}
  assert.ok(observed.some(r=>r.verdict==='FAIL'),fault+' lost admitted sample FAIL');assert.equal(cleanup,true);
  if(fault==='none')assert.equal(result.aureole.result.verdict,'FAIL');else assert.ok(error||result?.completion?.status==='INCOMPLETE');
 }
});
test('IA-02 exact synthetic collector delivers the completed trace before restoration can fail',async()=>{
 const vm=require('node:vm'),observed=[],raw=trace();raw.frames[30].optics.sunhalo.x+=2;
 const frame={async evaluate(fn){const source=fn.toString();if(source.includes('finally{paintSolarPresentation'))throw new Error('seeded synthetic restoration failed before delivery');if(source.includes('delete window.__r003bSyntheticCleanup'))throw new Error('seeded synthetic restoration failed');return raw;}};
 const context={q,ready:async()=>{},deliverMeasurement:n.deliverMeasurement};vm.runInNewContext('this.collect=('+n.sampleSynthetic.toString()+');',context);
 await assert.rejects(context.collect({frame,identity:{}},{onTrace:value=>observed.push(q.assessRegistration(value))}),/seeded synthetic/);assert.ok(observed.some(r=>r.verdict==='FAIL'));
});
test('IA-02 exact streaming decoder publishes a wrong first-frame nonce before a later decoder failure',async()=>{
 const vm=require('node:vm'),{EventEmitter}=require('node:events'),capture=pixelCapture(),wrong=markerImage(clip.encodePanelMarker('f'.repeat(20),100,5000,4000)),observed=[];
 const proc=new EventEmitter();proc.stdout=new EventEmitter();proc.stderr=new EventEmitter();proc.kill=()=>{};
 const context={Buffer,crypto:require('node:crypto'),decodePanelMarker:clip.decodePanelMarker,setTimeout,clearTimeout,spawn(){queueMicrotask(()=>{proc.stdout.emit('data',Buffer.from(wrong.data));proc.stderr.emit('data','seeded later decoder failure');proc.emit('close',1);});return proc;}};
 vm.runInNewContext('this.decode=('+clip.decodeClipFrames.toString()+');',context);
 const partial=[];await assert.rejects(context.decode({ffmpeg:'fake',filename:'fake',probe:{streams:[{width:wrong.width,height:wrong.height}],frames:[0,1,2].map(i=>({best_effort_timestamp_time:String(i/60)}))},onFrame:frame=>{partial.push(frame);observed.push(clip.qualifyClipFrames({...capture,decodedFrames:partial,partial:true}));}}),/seeded later decoder failure/);
 assert.ok(observed.some(r=>r.verdict==='FAIL'),'decoder completion is not required to publish an admitted wrong-window frame');
});
test('IA-02 completed live trace reaches failure authority even when the concurrent start barrier later fails',async()=>{
 const vm=require('node:vm'),raw=trace(),observed=[];raw.frames[5].optics.sunhalo.y+=2;
 const subject={frame:{async evaluate(){return raw;},async waitForFunction(){await Promise.resolve();throw new Error('seeded live-start acknowledgement failure');}}};
 const context={q,deliverMeasurement:n.deliverMeasurement};vm.runInNewContext('this.start=('+n.startLiveTrace.toString()+');',context);
 await assert.rejects(context.start(subject,{onTrace:value=>observed.push(q.assessRegistration(value))}),/seeded live-start/);assert.ok(observed.some(r=>r.verdict==='FAIL'));
});
test('IA-02 exact natural acquisition through actual campaign failure authority survives the full post-measurement fault matrix',async()=>{
 const vm=require('node:vm'),m=await n.loadAureoleQualifiers();
 const fit=i=>({elapsedMs:i?3500:100,settled:!!i,pixelIndex:i,pixelRead:{width:1,height:1,channels:4,bytes:4},presentationMatchesAccepted:true,frameId:2,publication:{verdict:'PASS',frameId:2,writeSequence:2},eligibility:{eligible:true},calibration:{error:i?.125:.6},fit:{identifiable:true,atBoundary:false,rms:.2},offset:{norm:.2}});
 for(const fault of ['pixel-transfer','later-sample','inner-cleanup','artifact','subject-close','later-role']){
  const {ctx,recorded}=reviewContext('natural');const opening=ctx.openSubject;
  ctx.openSubject=async(role,options)=>{
   if(role==='candidate'&&fault==='later-role')throw new Error('seeded later-role fault');
   const subject=await opening(role,options),raw=reviewNatural({baseline:role==='baseline'});let index=0;
   subject.raw=raw;subject.page={async evaluate(){}};subject.frame={async waitForFunction(){},async evaluate(fn){const source=fn.toString();
    if(fn===q.readCentresInPage)return raw.stimulus.before;
    if(source.includes('.seal('))return {count:2,errors:[]};
    if(source.includes('.next(')){if(index===1&&fault==='later-sample')throw new Error('seeded later sample fault');return fit(index++);}
    if(source.includes('.pixels(')){if(fault==='pixel-transfer')throw new Error('seeded pixel transfer fault');return {width:1,height:1,data:[1,2,3,255]};}
    if(source.includes('delete window.__r003bComposeSampler')&&fault==='inner-cleanup')throw new Error('seeded inner cleanup fault');
   }};subject.close=async()=>{if(fault==='subject-close')throw new Error('seeded subject close fault');};return subject;
  };
  ctx.writeJSON=async()=>{if(fault==='artifact')throw new Error('seeded artifact fault');};
  const inner={q,ready:async()=>{},rafDelay:async()=>{},loadAureoleModule:async()=>({test:'exact-flow'}),loadAureoleQualifiers:async()=>m,createMeasurementPublication:n.createMeasurementPublication,deliverMeasurement:n.deliverMeasurement,installTargetWriteObserver:()=>{},startLiveTrace:async(s,o)=>{o.onTrace(s.raw);return {result:Promise.resolve(s.raw)};}};
  vm.runInNewContext('this.collect=('+n.sampleNatural.toString()+');',inner);
  const h=loadCampaignHarness({native:{sampleNatural:inner.collect}});
  await assert.rejects(h.runCell(ctx),/seeded/,fault);assert.ok(recorded.some(r=>r.id==='S2-11'&&r.verdict==='FAIL'),fault+' erased actual inner fit failure');
 }
});
test('IA-02 exact performance collector checkpoints frame, task, and completed-style failures before later operations',async()=>{
 const {EventEmitter}=require('node:events');
 for(const fault of ['frame-cleanup','task-next-call','style-end-ack','style-detach','artifact','subject-close']){
  const {ctx,recorded}=reviewContext('performance');const open=ctx.openSubject;
  ctx.openSubject=async(role,options)=>{const subject=await open(role,options),candidate=role==='candidate',session=new EventEmitter();subject.browser={browserType:()=>({name:()=> 'chromium'})};
   session.send=async name=>{if(name==='Tracing.end'){
    if(candidate&&fault==='task-next-call')throw new Error('seeded operation after acquired long task');
    session.emit('Tracing.dataCollected',{value:[{name:'UpdateLayoutTree',ph:'X',ts:100000,dur:candidate&&fault.startsWith('style')?20000:2000}]});session.emit('Tracing.tracingComplete',{});
    if(candidate&&fault==='style-end-ack')throw new Error('seeded end-command acknowledgement after completed style trace');
   }};session.detach=async()=>{if(candidate&&fault==='style-detach')throw new Error('seeded CDP detach');};subject.context={newCDPSession:async()=>session};
   subject.frame={async evaluate(fn){const source=fn.toString();if(source.includes('supportedEntryTypes'))return true;if(source.includes('endedAt'))return {entries:candidate&&['task-next-call','artifact','subject-close'].includes(fault)?[{startTime:40,duration:70}]:[],endedAt:5000};}};
   subject.close=async()=>{if(candidate&&fault==='subject-close')throw new Error('seeded subject close');};return subject;
  };
  ctx.writeJSON=async()=>{if(fault==='artifact'&&recorded.length)throw new Error('seeded performance artifact');};
  const h=loadCampaignHarness({native:{ready:async()=>{},rafDelay:async()=>{},sampleSynthetic:async(s,{onTrace})=>{const raw=trace();if(s.role==='candidate'&&fault==='frame-cleanup')raw.frames.forEach((f,i)=>{f.t=100+i*40;});onTrace(raw);if(s.role==='candidate'&&fault==='frame-cleanup')throw new Error('seeded synthetic cleanup after acquired frame trace');return raw;}}});
  let result;try{result=await h.runCell(ctx);}catch(error){assert.match(error.message,/seeded/);}assert.ok(recorded.some(r=>r.id==='S2-12'&&r.verdict==='FAIL'),fault+' lost acquired performance failure');if(result)assert.equal(result.rows[0].verdict,'FAIL');
 }
});
test('IA-02 exact before, recompose and fresh fit acquisition reaches campaign authority across browser, write, close and later-role faults',async()=>{
 const vm=require('node:vm'),m=await n.loadAureoleQualifiers();
 for(const badStage of [1,2,3])for(const fault of ['next-browser','artifact','subject-close','later-role']){
  const {ctx,recorded}=reviewContext('aureole'),open=ctx.openSubject;
  ctx.openSubject=async(role,options)=>{
   if(role==='candidate'&&fault==='later-role')throw new Error('seeded later aureole role');
   const subject=await open(role,options),first={id:1},fresh={id:2};let accepted=first,sequence=1,reads=0;const state={renders:4,presentationDraws:4,presentationSkips:0};
   const publication={get sequence(){return sequence;},read:frame=>({verdict:'PASS',frameId:frame.id,writeSequence:sequence}),dispose:()=>({restored:true})};
   const browser={performance,window:{realSkyFrame:()=>accepted,realSkyState:()=>state,__r003bPublication:publication,SalahRealSky:{compose(){state.presentationSkips++;},request(){accepted=fresh;sequence++;state.renders++;state.presentationDraws++;}},__r003bAssay:{frameIdentifier:frame=>frame.id,assayCurrentCanvas(){reads++;return {frameId:accepted.id,publication:publication.read(accepted),presentationMatchesAccepted:true,eligibility:{eligible:true},calibration:{error:reads===badStage?.6:.125},fit:{identifiable:true,atBoundary:false,rms:.2},offset:{norm:.2}};}}}};
   vm.createContext(browser);subject.frame={async evaluate(fn,arg){const source=fn.toString(),cleanup=source.includes('dispose');if(fault==='next-browser'&&reads===badStage&&(!cleanup||badStage===3))throw new Error('seeded operation after fit '+badStage);browser.arg=arg;return vm.runInContext('('+source+')(arg)',browser);},async waitForFunction(fn,arg){if(!await this.evaluate(fn,arg))throw new Error('unexpected incomplete lifecycle fixture');}};
   subject.close=async()=>{if(fault==='subject-close')throw new Error('seeded aureole subject close');};return subject;
  };
  ctx.writeJSON=async()=>{if(fault==='artifact')throw new Error('seeded aureole artifact');};
  const inner={ready:async()=>{},rafDelay:async()=>{},loadAureoleModule:async()=>({test:'exact-flow'}),loadAureoleQualifiers:async()=>m,createMeasurementPublication:n.createMeasurementPublication};vm.runInNewContext('this.collect=('+n.assayAureole.toString()+');',inner);
  const h=loadCampaignHarness({native:{assayAureole:inner.collect}});let result;try{result=await h.runCell(ctx);}catch(error){assert.match(error.message,/seeded/);}
  assert.ok(recorded.some(r=>r.id==='S2-11'&&r.verdict==='FAIL'),'fit '+badStage+' '+fault+' lost actual failed calibration');if(result)assert.equal(result.rows[0].verdict,'FAIL');
 }
});
test('IA-02 exact clip collector and streaming decoder retain a pixel-custody FAIL through decoder, artifact, hash, close and later-role faults',async()=>{
 const vm=require('node:vm'),{EventEmitter}=require('node:events'),crypto=require('node:crypto'),path=require('node:path'),capture=pixelCapture(),wrong=markerImage(clip.encodePanelMarker('f'.repeat(20),100,5000,4000));
 for(const fault of ['decoder','marker-write','trace-write','hash-read','subject-close','later-role']){
  const {ctx,recorded}=reviewContext('clip');let created=false;
  const probe={streams:[{width:wrong.width,height:wrong.height,codec_name:'ffv1'}],frames:[0,1,2].map(i=>({best_effort_timestamp_time:String(i/60)}))};
  const decodeContext={Buffer,crypto,decodePanelMarker:clip.decodePanelMarker,setTimeout,clearTimeout,spawn(){const proc=new EventEmitter();proc.stdout=new EventEmitter();proc.stderr=new EventEmitter();proc.kill=()=>{};queueMicrotask(()=>{for(let i=0;i<(fault==='decoder'?1:3);i++)proc.stdout.emit('data',Buffer.from(wrong.data));if(fault==='decoder')proc.stderr.emit('data','seeded decoder failure');proc.emit('close',fault==='decoder'?1:0);});return proc;}};
  vm.runInNewContext('this.decode=('+clip.decodeClipFrames.toString()+');',decodeContext);
  const filesystem={existsSync:()=>created,writeFileSync(filename){if(fault==='marker-write'&&path.basename(filename).startsWith('markers-')||fault==='trace-write'&&path.basename(filename).startsWith('trace-'))throw new Error('seeded '+fault);},async *createReadStream(){if(fault==='hash-read')throw new Error('seeded clip hash read');yield Buffer.from('bounded fake FFV1 bytes');}};
  const inner={process:{platform:'win32'},Buffer,setTimeout,clearTimeout,fs:filesystem,path,crypto:{...crypto,randomBytes:()=>Buffer.from(markerNonce,'hex')},digest:b=>crypto.createHash('sha256').update(b).digest('hex'),q,clipPixels:{...clip,decodeClipFrames:decodeContext.decode},createMeasurementPublication:n.createMeasurementPublication,assessClipAcquisition:n.assessClipAcquisition,sourceBoundClipIdentity:n.sourceBoundClipIdentity,
   execFileAsync:async()=>({stdout:JSON.stringify([{MainWindowTitle:'R003B_S2_'+markerNonce+' - Chromium',Id:7}])}),execFileSync:()=>JSON.stringify(probe),spawn(){const proc=new EventEmitter();proc.stderr=new EventEmitter();proc.stdin=new EventEmitter();proc.stdin.end=()=>{created=true;queueMicrotask(()=>proc.emit('close',0));};proc.kill=()=>queueMicrotask(()=>proc.emit('close',0));return proc;}};
  vm.runInNewContext('this.start=('+n.startNativeClip.toString()+');',inner);
  const open=ctx.openSubject;ctx.openSubject=async(role,options)=>{if(role==='candidate'&&fault==='later-role')throw new Error('seeded later clip role');created=false;const subject=await open(role,options);subject.identity={commit:'a'.repeat(40),tree:'b'.repeat(40),runtimeDigest:'c'.repeat(64)};subject.page={async waitForFunction(){},async waitForTimeout(){},async evaluate(fn){if(fn===clip.disposePanelMarker)return {t:7000,frames:capture.hostFrames,paintLog:capture.paintLog};const source=fn.toString();if(source.includes('paintLog:'))return {t:7000,frames:capture.hostFrames,paintLog:capture.paintLog};if(source.includes('count:'))return {t:5000,count:0};}};subject.close=async()=>{if(fault==='subject-close')throw new Error('seeded clip subject close');};return subject;};
  const h=loadCampaignHarness({native:{ready:async()=>{},rafDelay:async()=>{},startNativeClip:inner.start,sampleNatural:async(s,{onTrace})=>{const value={frames:capture.traceFrames};onTrace(value);return value;}}});
  await assert.rejects(h.runCell(ctx),/seeded/,fault);assert.ok(recorded.some(r=>r.id==='S2-10'&&r.verdict==='FAIL'&&/nonce/.test(r.reason)),fault+' erased an actual decoded pixel contradiction');
 }
});
test('IA-02 decoded clip contradictions dominate missing later frames, trace, or panel siblings',()=>{
 const captured=pixelCapture(),bad={...captured.decodedFrames[0],marker:{...captured.decodedFrames[0].marker,nonce:'f'.repeat(20)}};
 for(const missing of [{decodedFrames:[bad]},{decodedFrames:[bad],traceFrames:undefined},{decodedFrames:[bad],hostFrames:undefined}])assert.equal(clip.qualifyClipFrames({...captured,...missing}).verdict,'FAIL');
 assert.notEqual(clip.qualifyClipFrames({...captured,decodedFrames:captured.decodedFrames.slice(0,1)}).verdict,'PASS','a healthy prefix never qualifies the complete clip');
});
test('IA-02 qualification collectors refuse a missing synchronous failure handoff before acquisition',async()=>{
 let calls=0;const subject={frame:{async waitForFunction(){calls++;throw new Error('must not acquire without failure handoff');},async evaluate(){calls++;throw new Error('must not acquire without failure handoff');}}};
 for(const collect of [n.sampleSynthetic,n.sampleNatural,n.startLiveTrace,n.assayAureole])await assert.rejects(collect(subject),/synchronous.*sink|synchronous.*handoff/);
 assert.equal(calls,0);
});
