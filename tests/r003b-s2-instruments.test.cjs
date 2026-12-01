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
function loadCampaignHarness({native={},qa={},performance,filesystem={}}={}){
 const vm=require('node:vm'),fs=require('node:fs'),path=require('node:path'),filename=path.join(__dirname,'../tools/qa/r003b_s2_campaign.cjs');
 const context={module:{exports:{}},__filename:filename,__dirname:path.dirname(filename),process,Buffer,console,stubPerformance:performance,require(id){if(id==='./r003b_s2_native.cjs')return {...n,...native};if(id==='./r003b_s2_registration.cjs')return {...q,...qa};if(id==='node:fs')return {...fs,writeFileSync(){},...filesystem};if(id.startsWith('./'))return require(path.join(path.dirname(filename),id));return require(id);}};
 vm.runInNewContext(fs.readFileSync(filename,'utf8')+(performance?'\nperfTrial=stubPerformance;':''),context,{filename});return context.module.exports;
}
function reviewContext(kind,{mode='normal',failWrite=false,failClose=false,failRole=null}={}){
 const calls=[],recorded=[];const rowIds={synthetic:['S2-01','S2-03','S2-05'],natural:['S2-02','S2-03','S2-05','S2-11'],firstpaint:['S2-07'],gatec:['S2-08'],healthy:['S2-09'],performance:['S2-12'],aureole:['S2-11'],clip:['S2-10']}[kind];
 const ctx={cell:{id:'test-'+kind,kind,mode,engine:'chromium',jump:20,optic:'halo',time:'12:30',scene:'day',rowIds},options:{headed:true,'capture-ffmpeg':'fake','capture-ffprobe':'fake'},outputDir:__dirname,recordRows(rows){for(const r of rows){assert.ok(rowIds.includes(r.id));if(r.verdict==='FAIL')recorded.push(structuredClone(r));}},async writeJSON(){if(failWrite)throw new Error('seeded write failure');},async openSubject(role,options){calls.push({role,options});if(role===failRole)throw new Error('seeded later-role failure');return {role,fixture:options,frame:{locator:()=>({screenshot:async()=>require('../tools/qa/r003b_s1_analysis.cjs').encodePng({width:2,height:2,data:new Uint8Array(16).fill(255)})})},async close(){if(failClose)throw new Error('seeded close failure');}};}};
 return {ctx,calls,recorded};
}
function reviewPerformance(style=2){return {trace:trace(),p95:1000/60,maxGap:1000/60,longTasks:[],longTasksSupported:true,longTasksComplete:true,styleTrace:{started:true,completed:true},styleP95Ms:style,styleTotalMs:style,events:style===null?[]:[{name:'UpdateLayoutTree',ph:'X',dur:style*1000,ts:100000}]};}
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
  const native={ready:async()=>{},rafDelay:async()=>{},readFirstPaint:async()=>trace(),sampleNatural:async(s,o={})=>{const v=reviewNatural({baseline:s.role==='baseline',frozen:o.frozen});o.onTrace?.(v);return v;},assessNaturalStimulus:()=>failure,assayAureole:async(s,{onObservation})=>{onObservation(failure);if(stage==='write')throw new Error('seeded inner assay artifact failure');return {result:failure};},revertAnchorOnly:async()=>({control:'synthetic'}),startNativeClip:async(s,options)=>({finish:async()=>{options.onObservation(failure);throw new Error('seeded inner clip artifact failure');},abort:async()=>{}})};
  const qa={assessSnap:()=>failure,collectGateC:async()=>value,assessGateC:()=>failure,attributeStaticOptics:images=>images.reverted?failure:notRun};
  const h=loadCampaignHarness({native,qa}),{ctx,recorded}=reviewContext(kind);ctx.writeJSON=async()=>{if(stage==='write'&&recorded.length)throw new Error('seeded artifact failure');};const open=ctx.openSubject;ctx.openSubject=async(...args)=>{const subject=await open(...args);subject.close=async()=>{if(stage==='close'&&recorded.length)throw new Error('seeded cleanup failure');};return subject;};
  await assert.rejects(h.runCell(ctx),/seeded/,kind+' '+stage);assert.ok(recorded.length,kind+' '+stage+' lost its observed FAIL');
 }
 const h=loadCampaignHarness({native:{sampleSynthetic:async()=>trace(),assessBaselineCurve:()=>failure}}),{ctx,recorded}=reviewContext('synthetic',{failRole:'control'});await assert.rejects(h.runCell(ctx),/later-role/);assert.ok(recorded.some(r=>r.id==='S2-01'));
});
