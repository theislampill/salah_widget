'use strict';
// R0041 (issue 143): phase-direction authority and same-scope presence.
// Drives the UNMODIFIED rig of moon/tests/host.test.cjs (extracted read-only) with the product's own ephemeris
// (moonIllum, src/native/index.html) stepped once per simulated minute, as the native host does, through a census
// interval in which the waxing flag (chi sign) disagrees with the direction of phase-angle motion.
// RED on main 47faae32: one host fallback (and one detail.clear) per minute step; GREEN: none.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),crypto=require('node:crypto');
const root=path.join(__dirname,'../..');
const hostTest=fs.readFileSync(path.join(__dirname,'host.test.cjs'),'utf8');
const a=hostTest.indexOf('function rig('),b=hostTest.indexOf('\n}\n',a)+3;
const rig=new Function('require','__dirname','process','fs','vm','path','crypto','const src=path.join(__dirname,"../src");'+hostTest.slice(a,b)+';return rig;')(require,__dirname,process,fs,vm,path,crypto);
const html=fs.readFileSync(path.join(root,'src/native/index.html'),'utf8');
const s0=html.indexOf('const _RAD=Math.PI/180'),s1=html.indexOf('// Galactic centre',s0);
// The product's own producers: nativeLunarSnapshot (fraction, waxing) and, after R0041, nativeLunarPhaseDirection
// (the phase-direction authority read by SalahMoonHost.capture). On main the latter does not exist, so no direction is
// supplied and the historical waxing-signed lead applies (RED).
const NL=String.fromCharCode(10);
const snapSrc=html.slice(html.indexOf('function nativeLunarSnapshot('),html.indexOf(NL+'function renderMoon('));
const dirStart=html.indexOf('let _moonDirMemo='),dirSrc=dirStart<0?'':html.slice(dirStart,html.indexOf(NL+'}'+NL,html.indexOf('function nativeLunarPhaseDirection('))+3);
const eph={Math,Date,SIM:{},lat:24.47,lon:39.61,moonSky:{}};vm.createContext(eph);
vm.runInContext(html.slice(s0,s1)+html.match(/const MOON_SCALE_MIN=.*?;/)[0]+html.match(/const clamp\s*=.*?;/)[0]+snapSrc+dirSrc+
 ';this.moonIllum=moonIllum;this.snapshot=d=>{const s=nativeLunarSnapshot(d,24.47,39.61,{});moonSky={frac:s.frac,waxing:s.waxing,_epochMin:Math.floor(d.getTime()/60000)};'+
 '  return {frac:s.frac,waxing:s.waxing,phaseDirection:typeof nativeLunarPhaseDirection==="function"?nativeLunarPhaseDirection().phaseDirection:undefined};};',eph);
function drive({startISO,minutes,jobS=10,up=1}){
 const r=rig({initial:true,diameter:109});let clears=0;const dc=r.detail.clear.bind(r.detail);r.detail.clear=()=>{clears++;dc();};
 let composes=0;r.w.SalahRealSky={compose(){composes++;}};
 const start=Date.parse(startISO);Object.assign(r.state,{timeScale:1,up,utcMs:start});
 const snap=t=>{const il=eph.moonIllum(new Date(t));r.state.fraction=il.fraction;r.state.waxing=il.waxing;const pd=eph.snapshot(new Date(t)).phaseDirection;if(pd!=null)r.state.phaseDirection=pd;};
 snap(start);const worker=r.workers.at(-1);worker.emit({kind:'ready'});const rt=r.w.SalahMoonRuntime;
 let reply=null,last=null,renders=0,results=0,backToBack=0,lastResult=-1e9,firstRefinedMs=null;
 for(let m=0;m<minutes;m++){snap(start+m*60000);
  for(let q=0;q<240;q++){const now=m*60000+q*250;rt.request();const req=r.request();
   if(req&&req.id!==last){if(now-lastResult<=250)backToBack++;last=req.id;renders++;reply={id:req.id,at:now+jobS*1000,msg:r.response('result')};}
   if(reply&&now>=reply.at&&r.request()?.id===reply.id){reply.msg.diagnostics={kernel:'metric-radial-terrain-wasm-mb1',quality:{status:'empirical-adaptive'}};worker.emit(reply.msg);results++;lastResult=now;reply=null;
    if(firstRefinedMs===null&&rt.observe().state.visibleSource==='refined-terrain')firstRefinedMs=now;}
   r.advance(250);r.state.utcMs+=250;}}
 return {renders,results,firstRefinedMs,fallbacks:r.fallbacks,clears,composes,initialRenders:r.initialRenders,backToBack,tier:rt.state.visibleSource};
}
const WINDOWS=[{startISO:'2026-11-24T16:30:00Z',up:1,label:'full Moon 24 Nov 2026'},{startISO:'2027-01-07T19:30:00Z',up:0,label:'new Moon 7 Jan 2027'}];
for(const w of WINDOWS){
 test(`R41-VM ${w.label}: no wrong-way expiry and no detail withdrawal on minute steps`,()=>{
  const o=drive({...w,minutes:30});
  assert.equal(o.fallbacks,0,`host fallbacks ${JSON.stringify(o)}`);
  assert.equal(o.clears,0,`detail.clear() on same-scope steps ${JSON.stringify(o)}`);
  assert.ok(o.renders<=6,`jobs ${o.renders} in 30 min`);
 });
 test(`R41-STV ${w.label}: 70 s jobs still reach the refined tier`,()=>{
  const o=drive({...w,minutes:30,jobS:70});
  assert.ok(o.firstRefinedMs!==null&&o.firstRefinedMs<=70000,JSON.stringify(o));
  assert.equal(o.tier,'refined-terrain',JSON.stringify(o));
 });
}
test('R41-CRR: no back-to-back re-request (intervals and mid-phase controls)',()=>{
 for(const c of [...WINDOWS,{startISO:'2026-11-18T16:30:00Z',up:1},{startISO:'2026-11-23T16:30:00Z',up:1}]){const o=drive({...c,minutes:30});assert.equal(o.backToBack,0,JSON.stringify({c,o}));}
});
test('R41-CTL: normal operation unchanged in a control (job count as on main)',()=>{
 const o=drive({startISO:'2026-11-18T16:30:00Z',minutes:120,jobS:30,up:1});
 assert.equal(o.renders,18,JSON.stringify(o));assert.equal(o.fallbacks,0);assert.equal(o.clears,0);
});
test('LE-1: nonfinite native direction uses the omitted-direction scene',()=>{
 const firstScene=phaseDirection=>{
  const r=rig({diameter:109});
  Object.assign(r.state,{timeScale:1,fraction:.6,waxing:true,phaseDirection});
  r.workers.at(-1).emit({kind:'ready'});
  const scene=r.request()?.scene;
  assert.ok(scene,`admit finite geometry with direction ${phaseDirection}`);
  return structuredClone(scene);
 };
 const omitted=firstScene(undefined);
 assert.ok(omitted.fraction>.6,'compatibility path keeps the waxing lead');
 for(const direction of [NaN,Infinity,-Infinity])assert.deepEqual(firstScene(direction),omitted);
});
test('LE-1: transient nonfinite native direction keeps a current refined record',()=>{
 const r=rig({initial:true,diameter:109}),worker=r.workers.at(-1),rt=r.w.SalahMoonRuntime;
 Object.assign(r.state,{timeScale:1,fraction:.6,waxing:true});
 worker.emit({kind:'ready'});worker.emit(r.response('result'));
 const current=rt.observe().state.accepted;
 assert.equal(rt.observe().state.visibleSource,'refined-terrain');
 r.state.phaseDirection=NaN;
 r.advance(250);r.state.utcMs+=250;rt.request();
 assert.equal(rt.observe().state.visibleSource,'refined-terrain');
 assert.deepEqual(rt.observe().state.accepted,current);
 assert.equal(r.fallbacks,0);
});
test('LE-1: normalization does not admit an invalid direction enum or invalid geometry',()=>{
 for(const invalid of [{phaseDirection:2},{phaseDirection:'0'},{phaseDirection:null},{phaseDirection:NaN,fraction:NaN}]){
  const r=rig({diameter:109}),worker=r.workers.at(-1);
  Object.assign(r.state,{timeScale:1,fraction:.6,waxing:true},invalid);
  worker.emit({kind:'ready'});
  assert.equal(r.request(),undefined,JSON.stringify(invalid));
  assert.equal(r.w.SalahMoonRuntime.observe().state.status,'waiting-native');
 }
});
test('LE-1: head distinguishes a nonfinite direction sample from an explicit zero',()=>{
 const head=fs.readFileSync(path.join(__dirname,'../src/moon-first-paint.mjs'),'utf8');
 const precision=fs.readFileSync(path.join(__dirname,'../src/moon-precision.mjs'),'utf8');
 const direction=fs.readFileSync(path.join(__dirname,'../src/moon-direction.mjs'),'utf8');
 const start=head.indexOf('function headPhaseDirection('),end=head.indexOf('function composeNativeHeadMoon(',start);
 assert.ok(start>=0&&end>start,'head direction and scene owner boundaries');
 const api=new Function(precision+direction+head.slice(start,end)+'\nreturn {headPhaseDirection,headDirectedScene,nativeCalendarMoonScene};')();
 const capture={utcMs:0,lat:24.47,lon:39.61,fraction:.6,waxing:true,timeScale:1,phaseDiameter:109,maximumPhaseDiameter:109};
 const owner=next=>({snapshot:()=>({frac:next}),scene:api.nativeCalendarMoonScene});
 const invalid=api.headPhaseDirection(owner(NaN),capture,{}, {frac:.6});
 const zero=api.headPhaseDirection(owner(.6),capture,{}, {frac:.6});
 assert.deepEqual(invalid,{});
 assert.deepEqual(zero,{phaseDirection:0});
 assert.deepEqual(api.headDirectedScene(owner(NaN),{...capture,...invalid},{}),api.nativeCalendarMoonScene(capture,{}));
});
test('LE-1: advancing runtime centres exact zero and preserves either lit-side sign',()=>{
 for(const waxing of [false,true]){
  const r=rig({initial:true,diameter:109});
  Object.assign(r.state,{timeScale:1,fraction:.6,waxing,phaseDirection:0});
  r.workers.at(-1).emit({kind:'ready'});
  const scene=r.request()?.scene,angle=Math.acos(2*.6-1);
  assert.equal(scene?.leadDirection,0);
  assert.equal(scene.fraction,.6);
  assert.deepEqual(structuredClone(scene.sun),[Math.cos(angle),(waxing?1:-1)*Math.sin(angle),0]);
  assert.equal(scene.waxing,waxing);
 }
});
test('LE-1: head compositor centres the zero at an ordinary native startup instant',()=>{
 const read=name=>fs.readFileSync(path.join(__dirname,'../src',name),'utf8');
 const api=new Function(html.slice(s0,s1)+html.match(/const MOON_SCALE_MIN=.*?;/)[0]+html.match(/const clamp\s*=.*?;/)[0]+snapSrc+
  read('moon-precision.mjs')+read('moon-direction.mjs')+read('moon-first-paint.mjs')+'\nreturn {nativeLunarSnapshot,nativeCalendarMoonScene,composeNativeHeadMoon,phaseQuantum,canonicalFraction};')();
 const observation={utcMs:Date.parse('2026-11-24T15:51:00Z'),lat:24.47,lon:39.61,dpr:1,timeScale:1};
 const preview={raster:{width:1,height:1,starPreview:true,physicalState:{sun:{altDeg:-15}}}};
 let received;
 const output=api.composeNativeHeadMoon(preview,observation,{},
  {snapshot:api.nativeLunarSnapshot,presentation:()=>({moonShow:1}),scene:api.nativeCalendarMoonScene},
  {initial:{render(scene){received=scene;return {surfaceSize:2,surfaceExtent:scene.extent};}},profile:{},
   phaseQuantum:api.phaseQuantum,canonicalFraction:api.canonicalFraction,boxSurface:()=>[0,0,0,0],encode:()=>new Uint8ClampedArray()});
 assert.equal(output.capture.phaseDirection,0);
 assert.equal(received.leadDirection,0);
 assert.equal(received.fraction,output.capture.fraction);
 assert.equal(Math.sign(received.sun[1]),output.capture.waxing?1:-1);
});
for(const motion of [-1,1])test(`LE-1: centred record refresh and expiry stay unsigned for angular motion ${motion}`,()=>{
 const r=rig({initial:true,diameter:109}),worker=r.workers.at(-1),rt=r.w.SalahMoonRuntime;
 const alpha=Math.acos(2*.6-1);
 Object.assign(r.state,{timeScale:1,fraction:.6,waxing:true,phaseDirection:0});
 worker.emit({kind:'ready'});
 const first=r.request();assert.equal(first.scene.leadDirection,0);
 worker.emit(r.response('result'));
 assert.equal(rt.observe().state.phasePrecision.signedPositionDrift,0);
 // The new capture sign must not change the bounds of the already-adopted zero record.
 r.state.phaseDirection=-motion;
 function move(pixels){r.state.fraction=(1+Math.cos(alpha+motion*2*pixels/109))/2;r.advance(250);r.state.utcMs+=250;}
 move(.01039);rt.request();assert.equal(r.request().id,first.id);
 move(.01041);rt.request();assert.notEqual(r.request().id,first.id);
 const late=r.response('result');
 move(.04159);assert.equal(rt.presentable,true);
 move(.04161);assert.equal(rt.presentable,false);
 // A now-expired pending scene may still reply. It cannot republish stale geometry.
 move(.125);worker.emit(late);assert.equal(rt.observe().state.rejected,1);
 const fallbacks=r.fallbacks;rt.request();assert.equal(r.fallbacks,fallbacks);
 assert.equal(rt.observe().state.visibleSource,'initial-v5');
});
test('R41-SWP: a same-scope expiry with an adoptable successor never hides the presented Moon first',()=>{
 const r=rig({initial:true,diameter:109});let clears=0,order=[];const dc=r.detail.clear.bind(r.detail),da=r.detail.adopt.bind(r.detail);
 r.detail.clear=()=>{clears++;order.push('clear');dc();};r.detail.adopt=x=>{order.push('adopt');return da(x);};
 let composes=0;r.w.SalahRealSky={compose(){composes++;order.push('compose');}};
 Object.assign(r.state,{timeScale:1,up:1,fraction:.6,waxing:true});
 r.workers.at(-1).emit({kind:'ready'});const rt=r.w.SalahMoonRuntime;rt.request();
 const msg=r.response('result');msg.diagnostics={kernel:'metric-radial-terrain-wasm-mb1',quality:{status:'empirical-adaptive'}};r.workers.at(-1).emit(msg);
 assert.equal(rt.state.visibleSource,'refined-terrain');
 // Same scope and continuous clock, but the phase has moved past the 0.0416 px bound (e.g. a job slower than the window).
 order=[];clears=0;const a=Math.acos(2*r.state.fraction-1)-3*0.0416*2/109;r.state.fraction=(1+Math.cos(a))/2;r.advance(250);r.state.utcMs+=250;rt.request();
 assert.equal(clears,0,`detail.clear() before the successor: ${order.join(',')}`);
 assert.ok(order.indexOf('adopt')>=0&&order.indexOf('compose')>order.indexOf('adopt'),`successor adopted then composed: ${order.join(',')}`);
 assert.equal(order.filter(event=>event==='compose').length,1,'one compose for the presence-safe expiry');
 assert.equal(r.fallbacks,0,'no host fallback while a successor exists');
});
test('R41-SWP-N: with no adoptable successor the historical withdrawal still runs (named residual, owner gate G41-F1)',()=>{
 const r=rig({initial:false,diameter:109});let clears=0;const dc=r.detail.clear.bind(r.detail);r.detail.clear=()=>{clears++;dc();};
 Object.assign(r.state,{timeScale:1,up:1,fraction:.6,waxing:true});r.workers.at(-1).emit({kind:'ready'});const rt=r.w.SalahMoonRuntime;rt.request();
 const msg=r.response('result');msg.diagnostics={kernel:'metric-radial-terrain-wasm-mb1',quality:{status:'empirical-adaptive'}};r.workers.at(-1).emit(msg);
 const a=Math.acos(2*r.state.fraction-1)-3*0.0416*2/109;r.state.fraction=(1+Math.cos(a))/2;r.advance(250);r.state.utcMs+=250;rt.request();
 assert.equal(clears,1);assert.equal(rt.state.visibleSource,'awaiting-terrain');
});
// ---- R0041 owner decision 1 (issue 143, "Owner decision recorded — R0041 remaining Moon-presence routes"): compose on
// resume. The hide withdrawal (ISM-MOON-019, host.test.cjs) is unchanged; on resume the presenter makes the current
// successor present before any host composes or the next frame paints. RED on fccee193 (no presenter guarantee).
function settledRefined(){
 const r=rig({initial:true,diameter:109});const order=[];const rt=r.w.SalahMoonRuntime;
 r.detail.compose=()=>{order.push('inner-compose:'+rt.state.visibleSource);};
 r.w.SalahRealSky={compose(){order.push('sky-compose');}};
 Object.assign(r.state,{timeScale:1,up:1,fraction:.6,waxing:true});r.workers.at(-1).emit({kind:'ready'});rt.request();
 const msg=r.response('result');msg.diagnostics={kernel:'metric-radial-terrain-wasm-mb1',quality:{status:'empirical-adaptive'}};r.workers.at(-1).emit(msg);
 assert.equal(rt.state.visibleSource,'refined-terrain');return {r,rt,order};
}
function hideThenResumeWithStalePause({r}){
 const fallbacks=r.fallbacks;r.doc.hidden=true;r.state.paused=true;r.events.get('visibilitychange')();
 assert.equal(r.w.SalahMoonRuntime.state.visibleSource,'awaiting-terrain','hide withdraws (ISM-MOON-019 unchanged)');
 assert.equal(r.detail.available,false,'hide clears the detail');assert.equal(r.fallbacks,fallbacks+1);
 // The browser shows the page again; the native host clears its own pause in a LATER listener.
 r.doc.hidden=false;r.events.get('visibilitychange')();
 assert.equal(r.w.SalahMoonRuntime.state.visibleSource,'awaiting-terrain','nothing adopted while the host still reads paused');
 r.state.paused=false;r.state.utcMs+=1000;r.advance(1000);
}
test('R41-RES-1: a host composing after resume composes the current successor, never an empty slot',()=>{
 const o=settledRefined();hideThenResumeWithStalePause(o);o.order.length=0;
 o.r.w.SalahMoonDetail.compose({preview:true},()=>null);
 assert.deepEqual(o.order,['inner-compose:initial-v5'],'adopted before the inner compose; no re-entrant sky compose');
});
test('R41-RES-2: with no host compose, the resume frame callback presents the successor before the next paint',()=>{
 const o=settledRefined();hideThenResumeWithStalePause(o);const sent=o.r.workers.at(-1).sent.length;
 o.r.frame();
 assert.equal(o.rt.state.visibleSource,'initial-v5');assert.equal(o.r.detail.available,true);
 assert.ok(o.r.workers.at(-1).sent.length>=sent,'refinement continues');
});
test('R41-RES-3: the pre-hide surface is never retained or re-shown; the successor is the current scene',()=>{
 const o=settledRefined();const before=o.rt.state.accepted.scene.fraction;hideThenResumeWithStalePause(o);
 const a=Math.acos(2*o.r.state.fraction-1)-5*0.0416*2/109;o.r.state.fraction=(1+Math.cos(a))/2;   // the Moon moved while hidden
 o.r.w.SalahMoonDetail.compose({preview:true},()=>null);
 const s=o.rt.state;assert.equal(s.visibleSource,'initial-v5');assert.notEqual(s.accepted.scene.fraction,before);
 assert.ok(s.phasePrecision.signedPositionDrift<=0.0416,'within the unchanged currentness bound');
});
test('R41-RES-4: a steady presented state is untouched by host composes (no poll, no adoption, no request)',()=>{
 const o=settledRefined();const sent=o.r.workers.at(-1).sent.length,renders=o.r.initialRenders;o.order.length=0;
 for(let k=0;k<5;k++)o.r.w.SalahMoonDetail.compose({preview:true},()=>null);
 assert.deepEqual(o.order,Array(5).fill('inner-compose:refined-terrain'));
 assert.equal(o.r.workers.at(-1).sent.length,sent);assert.equal(o.r.initialRenders,renders);
});
test('R41-RES-5: while the preview owns the sky, an adopted successor is composed by the preview in the same task',()=>{
 for(const composed of [false,true]){
  const o=settledRefined(),q=o.r.doc.querySelector;
  o.r.doc.querySelector=sel=>sel==='.c'?{classList:{contains:k=>k==='real-sky-preview-ready'||(composed&&k==='real-sky-composed')}}:q(sel);
  o.r.w.SalahSkyPreview={update(){o.order.push('preview-update:'+o.rt.state.visibleSource);}};o.order.length=0;
  o.rt.invalidate('r0041 same-identity withdrawal');
  assert.deepEqual(o.order.filter(x=>x.startsWith('preview')),composed?[]:['preview-update:initial-v5'],JSON.stringify({composed,order:o.order}));
 }
});
// ---- R0041 review finding 5: the vector texture is kept through decode ONLY for a re-blend of the same (current)
// record; every cross-record replacement (expiry successor, withdrawal, resume) is immediate, so no expired surface
// is retained. The host obeys the flag (static check of src/native/index.html).
test('R41-RET-1: publish keeps through decode only a re-blend of the same adopted record',()=>{
 const o=settledRefined(),calls=[];o.r.w.SalahMoonHost.publish=(c,same)=>calls.push(same);
 o.r.state.up=.5;o.r.advance(250);o.r.state.utcMs+=250;o.rt.request();
 assert.deepEqual(calls,[true],'altitude re-blend of the current refined record');
 const a=Math.acos(2*o.r.state.fraction-1)-3*0.0416*2/109;o.r.state.fraction=(1+Math.cos(a))/2;o.r.advance(250);o.r.state.utcMs+=250;o.rt.request();
 assert.equal(o.rt.state.visibleSource,'initial-v5');assert.equal(calls.at(-1),false,'expired predecessor: the successor replaces it at once');
 const n=calls.length;o.rt.invalidate('r0041 same identity');assert.ok(calls.length>n&&calls.slice(n).every(x=>x===false),'invalidate successor: immediate');
 const m=calls.length;o.r.doc.hidden=true;o.r.state.paused=true;o.r.events.get('visibilitychange')();o.r.doc.hidden=false;o.r.state.paused=false;o.r.events.get('visibilitychange')();
 assert.ok(calls.length>m&&calls.slice(m).every(x=>x===false),'resume successor: immediate');
});
test('R41-RET-2: the native host defers a texture only for sameRecord, and a withdrawal drops a pending one',()=>{
 const html=fs.readFileSync(path.join(root,'src/native/index.html'),'utf8');
 const pub=html.slice(html.indexOf(' publish(canvas,sameRecord){'),html.indexOf(' fallback(){'));
 assert.match(pub,/if\(sameRecord===true&&ph\.getAttribute\('href'\)&&\$\('\.c'\)\?\.classList\.contains\('moon-ready'\)/);
 assert.equal((pub.match(/img\.decode\(\)/g)||[]).length,1,'one deferred path');
 assert.match(html.slice(html.indexOf(' fallback(){'),html.indexOf(' fallback(){')+120),/_moonHrefPending=null;/);
});
