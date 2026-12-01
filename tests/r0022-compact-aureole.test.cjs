'use strict';
// R0022 compact-aureole display adjustment (owner decision 2026-11-30, issue 34).
// One law of the separation between the physical Moon's projected centre and the
// displayed corner disc; broad moonlight and every other term unchanged. These
// checks prove arithmetic, routing and source order offline; browser pixels and
// clips are separate evidence.
const {test, before}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {runInNewContext}=require('node:vm');
const {pathToFileURL}=require('node:url');
const {load,sha,root}=require('./r001d-harness.cjs');

// Six fixed scenes (synthetic site 28.54, -81.38; America/New_York).
const cases={
 proxy:'2026-11-30T11:08:00Z', aligned:'2026-11-23T05:00:00Z',
 new:'2026-01-17T11:50:00Z', down:'2026-11-30T02:00:00Z',
 outside:'2026-11-30T05:00:00Z', day:'2026-11-30T17:13:00Z',
};
// Read on main 004339e4 before any product edit: preview sky RGBA, native VM DOM sinks
// and the actual refined engine + host acceptance RGBA for the same fixtures.
const mainHashes={
 proxy:["fed0cc93e82c7201ce88a085bb1f1b8e2ccc16c7d314fa43ab30ddac091eaae8","a67c1cc35cf3c54904ae7c2dae771519d3714d7bce5066c6fb2a68c37a36e8d0"],
 aligned:["ccea14c9759f53bc7ac2f4c02386e1596fe54e9c1f2a61bf92f747f1f81b9389","a427ab1556988bef267df3f342899f669807a312d47ba2820fdcffe11eb47407"],
 new:["f6d20fbf2236ac663ef140661902be8f5e2ee324e0372f7a7b60d43e6e705e16","4970981008a489ac50b424838eeb1d9bfbb3186306812c2924897b1acabd6b64"],
 down:["d7eb3e07ca111769dcfcc2deb09eab26ed53cc06d39718cf40103007a5a4bbf1","970d2a2df999729b1d642f03055ddd814f086eb273bb1186d2820fb2ca61a952"],
 outside:["20665dfb3867f76372c2dc6ecd19c873cba6b1dbf895c036a4c63ee2f59d08d2","50db868adbf249ddd94aa963632ee87c5af090dbf33feab831e09e33224275d9"],
 day:["c70593631694b30dab3cff39f86a6c27cc4c382ffc8a843ae985e21f9032534f","ed1b0c8940b50dd4b58b5091e146bdca1b7082163db06d4f8ab2e88a312c5782"],
};
const refinedHashes={
 proxy:'c1bf7feafde17774f21f99de6b721f036d7b628d59f9236e10651acfbce926db',
 aligned:'2dd41bf1b32a40c2ff2d8114cfdfdfc7229965195884cf20a91cc3c59a5a4aed',
 new:'e4802235fbd611d32c785a0df077991157cf903d11b07b893e27403aa63af988',
 down:'a7d2d1f9d04bcbeffce32150930a4687cfa1e6f88ad0d2a68b13eb50f4d28259',
 outside:'c4e9540c68719d8b7c8f8f7019d5b67b124df81ddafb7b3c58bc2c2a92503bb9',
 day:'0a3af1ea893402b6fb35b321108fcd4d1703604a25eb29a477aa8560c78e2f38',
};
// Scenes in which no compact term reaches the card or the Moon is not an eligible
// sky source: the product's default output must be byte-identical to main.
const identical=['new','down','outside','day'];
const camera={type:'camera',width:325,height:530,azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0};
let preview,stateFor,encode,contract;
before(async()=>{
 preview=await import('../real-sky/native-preview.mjs');
 ({physicalSkyState:stateFor}=await import('../real-sky/core/src/sky-state.mjs'));
 ({encodeNativeFrame:encode}=await import('../real-sky/native-encoding.mjs'));
 contract=await import('../real-sky/native-contract.mjs');
});

function native(instant,extra=''){
 const h=load({hash:'#lat=28.54&lon=-81.38&tz=America%2FNew_York&simTime=00:00&simWx=2&simCloud=30&seed=1'+extra});
 h.ctx.SalahNativeCloudLighting=preview.nativeCloudSolarLighting;
 const date=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York'}).format(new Date(instant)).replaceAll('/','-');
 const [day,month,year]=date.split('-').map(Number);
 h.run(`_simBase=${Date.parse(instant)}; _simTz=tz; lastDate=${JSON.stringify(date)};
  today={timings:{Fajr:'05:55',Sunrise:'07:00',Dhuhr:'12:13',Asr:'15:07',Maghrib:'17:26',Sunset:'17:26',Isha:'18:39'},
   date:{gregorian:{date:lastDate,day:${day},month:{number:${month}},year:${year}},hijri:{day:8,month:{number:6},year:1448}},meta:{timezone:tz}};
  _prayerRecordsGeneration=_runtimeGeneration;
  window.SalahMoonRuntime={get presentable(){return true;},surface(){return {};},request(){},invalidate(){}};
  $('.mphoto').setAttribute('href','data:image/png;base64,STUB');render();render();`);
 assert.equal(h.run('_lastMoonPaint?.status'),'completed',h.run('JSON.stringify(renderFaultSnapshot())'));
 return h;
}
function domHash(h){
 const card=h.select('.c'),style=keys=>Object.fromEntries(keys.map(key=>[key,card.style.getPropertyValue(key)]));
 return sha(JSON.stringify({dataset:card.dataset,style:style(['--sunlift','--sunx2','--mhalo','--mcorona','--mparhelia','--moongrp','--moonbeam','--moonfeat','--moonocc','--g1','--g2','--g3']),
  moon:h.select('.moon').getAttribute('transform'),mask:h.select('.moon-mask-geometry').getAttribute('transform'),
  arc:h.select('.arc').innerHTML,times:h.select('.times').innerHTML,prayers:['.cn','.nt','.d'].map(s=>h.select(s).textContent)}));
}
// The native slot law as painted (the same function the native capture uses).
function slotAt(utcMs,lat=28.54,lon=-81.38){
 const h=slotAt.vm??=native(cases.proxy);
 return JSON.parse(h.run(`(()=>{const m=nativeLunarSnapshot(new Date(${utcMs}),${lat},${lon},SIM);return JSON.stringify({x:Number(m.x.toFixed(1)),y:Number(m.y.toFixed(1))});})()`));
}
function snapshot(instant,slot=undefined,timeScale=0){
 const utcMs=typeof instant==='number'?instant:Date.parse(instant);
 return {utcMs,lat:28.54,lon:-81.38,heightM:0,sceneIdentity:'r0022-aureole-fixture',generation:0,
  camera,units:'f',lp:0,timeScale,weather:{src:'sim',temp:68,vis:20000},...(slot===undefined?{moonSlot:slotAt(utcMs)}:slot?{moonSlot:slot}:{})};
}
const bytes=r=>encode(r.linear,r.effectiveExposure);
function ringMean(px,cx,cy,a,b){
 const ch=px.length/(325*530);let sum=0,n=0;
 for(let y=0;y<530;y++)for(let x=0;x<325;x++){const d=Math.hypot(x+.5-cx,y+.5-cy);if(d>=a&&d<b){const i=(y*325+x)*ch;sum+=(px[i]+px[i+1]+px[i+2])/3;n++;}}
 return n?sum/n:NaN;
}
function engineAndAccept(renderer=preview){
 return (async()=>{
  const {NativeSkyEngine}=await import('../real-sky/native-engine.mjs');
  const source=fs.readFileSync(path.join(root,'real-sky/native-host.mjs'),'utf8');
  const accept=source.slice(source.indexOf(' function accept('),source.indexOf('\n function failure('));
  const read=file=>fs.readFileSync(path.join(root,'vendor/real-sky/data',file),'utf8');
  const engine=new NativeSkyEngine({catalogueText:read('bright-stars.json'),manifestText:read('registered-starlight/runtime-manifest.json'),
   assetTexts:{128:read('registered-starlight/V-nside128.json')}});
  const accepted=(result,request)=>{
   const scope={...renderer,result,request,job:null,frame:null,status:{renders:0},snapshot:()=>({}),physical:true,
    lifecycle:{current:()=>true},host:{capture:()=>({solarAnchor:null})},compose(){},publish(){}};
   runInNewContext(accept+'\naccept(result,1,request)',scope);assert.equal(scope.status.renders,1);return scope;
  };
  return {engine,accepted};
 })();
}
async function mutant(file,anchor,replacement){
 const folder=path.join(root,'real-sky'),source=fs.readFileSync(path.join(folder,file),'utf8');
 assert.equal(source.split(anchor).length,2,`unique seed anchor ${anchor}`);
 const changed=source.replace(anchor,replacement).replace(/from '(\.\/[^']+)'/g,(_,rel)=>`from '${pathToFileURL(path.join(folder,rel)).href}'`);
 return import('data:text/javascript;base64,'+Buffer.from(changed).toString('base64'));
}

// ---------------------------------------------------------------- the law
test('one named law: 1 - smoothstep((d-8)/32), C1, no step at 8 or 40 px',()=>{
 const f=preview.nativeMoonAureoleFactor;
 assert.deepEqual(preview.MOON_AUREOLE_ALIGNMENT_PX,{full:8,zero:40});
 for(const d of [0,4,8])assert.equal(f(d),1);
 for(const d of [40,107,1e6,null,undefined,NaN])assert.equal(f(d),0);
 assert.equal(f(24),.5);
 let previous=1,maxSlope=0;
 for(let d=0;d<=48;d+=.01){const v=f(d);assert.ok(v<=previous+1e-15,'monotone');maxSlope=Math.max(maxSlope,(previous-v)/.01);previous=v;}
 assert.ok(maxSlope<=1.5/32+1e-6,`max slope ${maxSlope} per px`);
 for(const edge of [8,40])assert.ok(Math.abs(f(edge-1e-4)-f(edge+1e-4))<1e-6,`no step at ${edge}`);
});

test('disclosure: the job carries the slot; the raster reports kind, law, factor and distance',()=>{
 const s=snapshot(cases.proxy),job=contract.nativeJob(s,true);
 assert.deepEqual(job.moonSlot,s.moonSlot);
 assert.equal(contract.nativeIdentity(s),contract.nativeIdentity({...s,moonSlot:undefined}),'slot is carried like UTC, not identity');
 assert.equal('moonSlot' in contract.nativeJob({...s,moonSlot:undefined},true),false);
 const r=preview.renderNativeBackgroundPreview(s).raster;
 assert.equal(r.moonAureole.kind,'display adjustment');
 assert.equal(r.moonAureole.law,'R0022-compact-aureole-v1');
 assert.equal(r.moonAureole.factor,0);
 assert.ok(r.moonAureole.distance>90&&r.moonAureole.distance<120,`proxy separation ${r.moonAureole.distance}`);
 const a=preview.renderNativeBackgroundPreview(snapshot(cases.aligned)).raster.moonAureole;
 assert.ok(a.distance<10&&a.factor>.95,`aligned ${a.distance} ${a.factor}`);
 assert.equal(preview.renderNativeBackgroundPreview(snapshot(cases.proxy,null)).raster.moonAureole,undefined,'no slot, no adjustment');
});

test('qaState().moonTruth discloses the adjustment observe-only; the debug flag is a listed override',()=>{
 const h=native(cases.proxy);
 const value=preview.renderNativeBackgroundPreview(snapshot(cases.proxy));
 h.ctx.SalahFirstPaint={value,displayed:{utcMs:value.utcMs,moonAureole:value.raster.moonAureole}};
 const qa=h.run('qaState()');
 const c=qa.moonTruth.compactAureole;
 assert.equal(c.adjustment,'display');assert.equal(c.skyOwner,'first-paint');assert.equal(c.factor,0);
 assert.equal(c.diagnosticUnattenuated,false);assert.match(c.law,/smoothstep\(\(d - 8\) \/ 32\)/);
 assert.ok(!qa.cache.overrides.includes('debugMoonAureole'));
 const capture=h.run('window.SalahNativeSkyHost.capture(false)');
 assert.ok(Number.isFinite(capture.moonSlot.x)&&Number.isFinite(capture.moonSlot.y));
 const d=native(cases.proxy,'&debugMoonAureole=1'),dq=d.run('qaState()');
 assert.ok(dq.cache.overrides.includes('debugMoonAureole'));
 assert.equal(dq.moonTruth.compactAureole.diagnosticUnattenuated,true);
 assert.equal(d.run('window.SalahNativeSkyHost.capture(false)').moonSlot,null,'diagnostic withholds the slot');
 const inert=native(cases.proxy,'&debugMoonAureole=0');
 assert.ok(inert.run('qaState()').cache.inertOverrides.includes('debugMoonAureole'));
 assert.notEqual(inert.run('window.SalahNativeSkyHost.capture(false)').moonSlot,null);
});

const wrapTime=Date.parse('2026-11-28T15:43:10.805Z');
const wrapSite='&lat=80&lon=0&tz=UTC&skyAz=341.1053759472153&skyAlt=-17.845838052307514&skyFov=70&skyRoll=0';
function liveSlot(extra='',source){
 const h=load({source,hash:'#lat=28.54&lon=-81.38&tz=America%2FNew_York'+extra});
 h.run('FOLLOW_WALL_CLOCK=true; renderMoonPBR=()=>{};');
 return h;
}
function captureAt(h,utcMs,paint=false){
 h.clock.wall=utcMs;
 return h.run((paint?'renderMoon();':'')+'window.SalahNativeSkyHost.capture(false)');
}
function capturedFactor(c){
 const j=contract.nativeJob(c,true);
 return preview.nativeMoonAureole(j.moonSlot,stateFor(j.observer),j.options.view).factor;
}
function wrapFactors(h){
 h.run('lat=80;lon=0;tz="UTC";');
 const a=captureAt(h,wrapTime-1,true),before=h.select('.moon').getAttribute('transform');
 const b=captureAt(h,wrapTime);
 assert.equal(h.select('.moon').getAttribute('transform'),before);
 assert.equal(b.moonSlot.x,a.moonSlot.x,'a capture must not move ahead of the SVG');
 assert.ok(Math.abs(capturedFactor(b)-capturedFactor(a))<.00001,'1 ms across the wrap');
 const c=captureAt(h,wrapTime,true);
 assert.notEqual(h.select('.moon').getAttribute('transform'),before,'the Moon keeps its approved slot law');
 assert.equal(c.moonSlot.utcMs,wrapTime);
 assert.ok(Math.abs(capturedFactor(c)-capturedFactor(b))<1e-12,'no weight step at the geometry write');
 return {a,b,c};
}
test('wrap: capture consumes the painted slot and the next geometry write cannot jump the weight',()=>{
 const {a,b}=wrapFactors(liveSlot(wrapSite));
 console.log('wrap',JSON.stringify({before:capturedFactor(a),after:capturedFactor(b),delta:Math.abs(capturedFactor(b)-capturedFactor(a))}));
});
test('seeds: capture forecasting and publishing raw wrapped geometry each fail the wrap discriminator',()=>{
 const source=fs.readFileSync(path.join(root,'index.html'),'utf8');
 for(const [anchor,replacement] of [
  ['readPaintedMoonSlot(utcMs,identity,headVisible);','nativeLunarSlot(nativeLunarSnapshot(new Date(utcMs),lat,lon,SIM));'],
  ['registration:moonRegistrationPoint(slot,utcMs)','registration:{x:slot.x,y:slot.y}']
 ]){
  assert.equal(source.split(anchor).length,2,'one seeded site');
  assert.throws(()=>wrapFactors(liveSlot(wrapSite,source.replace(anchor,replacement))),{code:'ERR_ASSERTION'});
 }
});

test('rounding: tenth-pixel SVG update has no instantaneous factor step',()=>{
 const h=liveSlot(),start=Date.parse(cases.aligned)-20*60000;
 const rounded=t=>h.run(`nativeLunarSnapshot(new Date(${t}),lat,lon,SIM).transform`);
 const initial=rounded(start);
 let low=start,high=start+60000;
 while(rounded(high)===initial)high+=60000;
 while(high-low>1){const mid=Math.floor((high+low)/2);if(rounded(mid)===initial)low=mid;else high=mid;}
 const a=captureAt(h,low,true),old=h.select('.moon').getAttribute('transform');
 const b=captureAt(h,high,true);
 const actual=h.select('.moon').getAttribute('transform');
 assert.notEqual(actual,old);
 assert.ok(capturedFactor(a)>0&&capturedFactor(a)<1,'the rounding fixture exercises the taper');
 const delta=Math.abs(capturedFactor(b)-capturedFactor(a));
 assert.ok(delta<.00001);
 console.log('rounding',JSON.stringify({utcMs:high,before:capturedFactor(a),after:capturedFactor(b),delta}));
});

test('QA reads committed frame identity, including an unattenuated displayed frame and no frame',()=>{
 const h=native(cases.proxy,'&debugMoonAureole=1');
 const compact=()=>h.run('qaState().moonTruth.compactAureole');
 assert.equal(compact().factor,null,'a flag alone is not a displayed observation');
 assert.equal(compact().frameUtcMs,null);
 h.select('.c').classList.add('real-sky-composed');
 const a={utcMs:10000,moonAureole:{factor:.57,distance:22.5,utcMs:10000}};
 const b={utcMs:20000,moonAureole:{factor:.43,distance:25.5,utcMs:20000}};
 h.ctx.realSkyState=()=>({displayed:a,last:b});
 h.ctx.SalahRealSky={displayed:a};
 assert.deepEqual([compact().skyOwner,compact().factor,compact().distancePx,compact().frameUtcMs],['refined',.57,22.5,10000]);
 h.ctx.SalahRealSky.displayed=b;
 assert.equal(compact().frameUtcMs,20000);
 h.select('.c').classList.remove('real-sky-composed');
 h.select('.c').classList.add('real-sky-preview-ready');
 h.ctx.SalahSkyPreview={state:{status:'ready'},displayed:{utcMs:30000,moonAureole:null}};
 assert.deepEqual([compact().skyOwner,compact().factor,compact().distancePx,compact().frameUtcMs],['preview',1,null,30000]);
 h.select('.c').classList.remove('real-sky-preview-ready');
 assert.equal(compact().factor,null,'ready metadata alone does not authenticate preview pixels');
});

function installHeadMoon(h){
 const read=file=>fs.readFileSync(path.join(root,file),'utf8');
 const units=['asset-digest','surface_v5','moon-detail','moon-calendar','moon-initial','moon-initial-compact','moon-precision','moon-first-paint'];
 const owner=read('moon/moon-host.js');
 const setup=owner.slice(owner.indexOf('const moonHeadInitial='),owner.indexOf('window.SalahPrepareFirstPaint?.();'));
 assert.ok(setup.includes('window.SalahMoonHead='));
 const manifest=JSON.parse(read('moon/initial-manifest.json'));
 const build=JSON.parse(read('moon/BUILD.json'));
 const compact=JSON.parse(read('moon/initial-compact-manifest.json'));
 h.ctx.Uint8Array=Uint8Array;
 h.ctx.fixturePack=new Uint8Array(fs.readFileSync(path.join(root,'moon/assets/initial-compact.bin')));
 h.ctx.fixtureMoonManifest={...manifest,sha256:compact.decodedSha256};
 h.ctx.fixtureCompact=compact;
 h.ctx.fixtureMoonProfile=build.profile;
 h.run(units.map(m=>read('moon/src/'+m+'.mjs')).join('\n')+
  '\nconst moonConstructionError=null,MOON_DEFAULT_PROFILE=fixtureMoonProfile;'+
  '\nwindow.SalahMoonInitial=createInitialMoon(decodeCompactReceivers(fixturePack,fixtureCompact),fixtureMoonManifest);\n'+setup);
}
function runHead(h,utcMs,hash){
 const source=fs.readFileSync(path.join(root,'real-sky/native-first-paint.mjs'),'utf8');
 const styles=[];
 h.clock.wall=utcMs;
 h.ctx.location.hash=hash;
 h.ctx.devicePixelRatio=1;
 h.ctx.ImageData=class{constructor(data,width,height){Object.assign(this,{data,width,height});}};
 h.ctx.document.head={append:style=>styles.push(style)};
 h.ctx.renderNativeBackgroundPreview=preview.renderNativeBackgroundPreview;
 h.ctx.encodeNativeFrame=encode;
 // Catalogue transport is the double. The raster, V5 receiver, foreground
 // composition and encoding are the shipped operators.
 h.ctx.SalahStarBootstrap={render(){}};
 h.ctx.joinNativeStarPreview=(p,rgba)=>({...p,rgba,raster:{...p.raster,starPreview:true}});
 const execute=src=>h.run(src.replace(/^import .*;\r?\n/gm,'').replace('export function','function')+'\nprepareNativeFirstPaint(); window.SalahFirstPaint;');
 return {styles,source,execute};
}
test('actual authored first paint binds its composed Moon and discloses its committed pixels',()=>{
 const h=liveSlot(),utcMs=Date.parse(cases.proxy);
 installHeadMoon(h);
 const {styles,source,execute}=runHead(h,utcMs,'#lat=28.54&lon=-81.38&tz=America%2FNew_York');
 const a=execute(source);
 assert.equal(a.error,undefined);
 assert.equal(styles.length,1);
 assert.equal(a.value.raster.moonAureole?.factor,0,'the actual producer passes the slot before rendering');
 assert.equal(a.displayed?.utcMs,utcMs);
 assert.equal(a.displayed.moonAureole,a.value.raster.moonAureole);
 assert.equal(a.moon.visible,true);
 assert.equal(a.moonSlot,a.snapshot.moonSlot);
 assert.equal(a.moonSlot.x,Number(a.moon.moon.x.toFixed(1)));
 assert.equal(h.run('qaState().moonTruth.compactAureole.frameUtcMs'),utcMs);
 const removed=source.replace(/^.*snapshot\.moonSlot\s*=.*$/m,'');
 assert.notEqual(removed,source,'start-up slot-read seed must apply');
 const b=execute(removed);
 assert.equal(b.error,undefined,'the mutant paints; the factor discriminator must catch it');
 assert.notEqual(b.value.raster.moonAureole?.factor,0,'start-up discriminator kills the missing slot read');
 h.ctx.location.hash+='&debugMoonAureole=1';
 const d=execute(source);
 assert.equal(d.value.raster.moonAureole,undefined);
 assert.equal(d.displayed.utcMs,utcMs);
 assert.equal(d.moon.visible,true);
});

function compareOpaqueMoon(a,b){
 assert.deepEqual(a.geometry,b.geometry,'same V5 sample positions isolate the atmospheric contribution');
 const g=a.geometry,centerX=g.x+g.w/2,centerY=g.y+g.h/2;
 let samples=0,changed=0,maxCode=0;
 for(let y=0;y<g.height;y++)for(let x=0;x<g.width;x++){
  const i=4*(y*g.width+x),px=(g.left+x+.5)/g.dpr,py=(g.top+y+.5)/g.dpr;
  if(Math.hypot((px-centerX)/(g.w/2),(py-centerY)/(g.h/2))>.9)continue;
  assert.equal(a.rgba[i+3],255);assert.equal(b.rgba[i+3],255);samples++;
  const delta=Math.max(...[0,1,2].map(c=>Math.abs(a.rgba[i+c]-b.rgba[i+c])));
  maxCode=Math.max(maxCode,delta);if(delta)changed++;
 }
 assert.ok(samples>6000);
 return {samples,changed,maxCode};
}
test('wrap: real V5 composition with fixed foreground samples stays within one output code',()=>{
 const h=liveSlot(wrapSite),{a,c}=wrapFactors(h);
 installHeadMoon(h);
 const head=h.ctx.SalahMoonHead,geometry=head.prepare(a.utcMs,a.lat,a.lon,{});
 const compose=(s,slot=s.moonSlot)=>{
  const input={...s,timeScale:1,dpr:1,moonSlot:slot},p=preview.renderNativeBackgroundPreview(input);
  return head.compose({...p,raster:{...p.raster,starPreview:true}},input,{},encode,geometry);
 };
 const before=compose(a),after=compose(c),oldAfter=compose(c,{x:c.moonSlot.x,y:c.moonSlot.y});
 const repaired=compareOpaqueMoon(before,after),unrepaired=compareOpaqueMoon(before,oldAfter);
 assert.ok(repaired.maxCode<=1,JSON.stringify(repaired));
 assert.ok(unrepaired.maxCode>1&&unrepaired.changed>1000,JSON.stringify(unrepaired));
 console.log('wrap V5',JSON.stringify({repaired,unrepaired}));
});

test('a 20-second preview publication gap still bounds the full factor change in V5 pixels',async()=>{
 const h=liveSlot(wrapSite);h.run('lat=80;lon=0;tz="UTC";');
 const minute=Date.parse('2026-11-28T15:44:00Z');
 captureAt(h,minute-60000,true);
 const earlier=captureAt(h,minute-10000),prior=capturedFactor(earlier);
 h.select('.c').classList.add('real-sky-preview-ready');
 h.ctx.SalahSkyPreview={displayed:{sceneIdentity:earlier.sceneIdentity,generation:earlier.generation,moonAureole:{factor:prior}}};
 captureAt(h,minute,true);
 const later=captureAt(h,minute+10000);
 assert.equal(later.moonSlot.previousFactor,prior,'capture consumes the previous committed factor');
 const input={...later,timeScale:1,dpr:1},{previousFactor,...rawSlot}=input.moonSlot;
 const fixed=await mutant('native-preview.mjs',
  'const lunarAureole=nativeMoonAureole(job.moonSlot,state,job.options.view);',
  'const lunarAureole={...nativeMoonAureole(job.moonSlot,state,job.options.view),factor:snapshot.fixedFactor};');
 const baseline=fixed.renderNativeBackgroundPreview({...input,moonSlot:rawSlot,fixedFactor:prior});
 const wanted=preview.renderNativeBackgroundPreview({...input,moonSlot:rawSlot});
 const actual=preview.renderNativeBackgroundPreview(input);
 assert.equal(actual.raster.moonAureole.targetFactor,wanted.raster.moonAureole.factor);
 assert.ok(actual.raster.moonAureole.factor<prior&&actual.raster.moonAureole.factor>wanted.raster.moonAureole.factor,'bounded correction advances toward target');
 installHeadMoon(h);
 const head=h.ctx.SalahMoonHead,geometry=head.prepare(later.moonSlot.utcMs,later.lat,later.lon,{});
 const compose=p=>head.compose({...p,raster:{...p.raster,starPreview:true}},input,{},encode,geometry);
 const a=compose(baseline),unbounded=compareOpaqueMoon(a,compose(wanted)),bounded=compareOpaqueMoon(a,compose(actual));
 assert.ok(unbounded.maxCode>1,JSON.stringify(unbounded));
 assert.ok(bounded.maxCode<=1,JSON.stringify(bounded));
 console.log('20-second V5 publication',JSON.stringify({prior,target:actual.raster.moonAureole.targetFactor,applied:actual.raster.moonAureole.factor,unbounded,bounded}));
});

test('two-hour one-second track uses the actual minute writer and bounds every deep-night Moon sample',async()=>{
 const h=liveSlot(),start=Date.parse('2026-11-23T04:00:00Z'),end=start+7200000;
 const {createSkyModel,V_ZERO_ILLUMINANCE_LUX}=await import('../real-sky/core/src/sky-background.mjs');
 const {skyProjection}=await import('../real-sky/core/src/physical-sky-renderer.mjs');
 const mapping=skyProjection(camera);
 const nodes=[];
 // The full, fast and worker grids all interpolate nonnegative radiance.
 // At night the entire neutral lunar field is an upper bound on its compact
 // share, before the H1 shoulder (slope <= 1) and V5 gas resampling.
 for(const [gx,gy] of [[24,40],[12,20],[41,67]])for(let y=0;y<=gy;y++)for(let x=0;x<=gx;x++){
  const px=x*325/gx,py=y*530/gy;
  if(mapping.above(px,py))nodes.push({direction:mapping.unproject(px,py),omega:mapping.solidAngle(px,py)/V_ZERO_ILLUMINANCE_LUX});
 }
 let prior=null,peak=0,maxFactorStep=0,maxUnroundedCodeStep=0,compared=0,worst=null;
 for(let t=start;t<=end;t+=1000){
  const capture=captureAt(h,t,(t-start)%60000===0);
  const job=contract.nativeJob(capture,true),state=stateFor(job.observer);
  assert.ok(state.sun.altDeg<-20,'all three owners take the neutral deep-night path');
  const f=preview.nativeMoonAureole(job.moonSlot,state,job.options.view).factor;
  peak=Math.max(peak,f);
  if(prior!==null&&f!==prior){
   const delta=Math.abs(f-prior);
   if(delta>maxFactorStep)maxFactorStep=delta;
   const model=createSkyModel(state,job.options.atmosphere,{residualNight:job.options.diffuse.residualNight});
   let lunar=0;
   for(const {direction,omega} of nodes)lunar=Math.max(lunar,model.sample(direction).moonLuminance*omega);
   // At every compact node, the retained Rayleigh/far contribution is at
   // least this fraction of neutral lunar radiance. Convex interpolation
   // preserves that inequality. Bound z * H1'(retained*z) over z>=0,
   // including the below-knee segment; the interior maximum is at H-K.
   const farFloor=10**5.36*1.06+10**(6.15-12/40);
   const compactMax=6.2e7/state.moon.angularRadiusDeg**2;
   const broadFloor=farFloor/(farFloor+compactMax);
   const retained=broadFloor+Math.min(f,prior)*(1-broadFloor),K=.003,H=.020;
   const response=Math.min(job.options.nominalExposure*lunar,Math.max(K,H*H/(4*(H-K)))/retained);
   // Gas resampling and cloud blending cannot expand a held-scene delta.
   const bound=255*12.92*response*(1-broadFloor)*delta;
   if(bound>maxUnroundedCodeStep){maxUnroundedCodeStep=bound;worst={t,capture,prior};}
   compared++;
  }
  if(t===start||t===end)assert.equal(f,0,'detached on both ends');
  prior=f;
 }
 assert.ok(peak>.99&&compared>1000,'approach and recession must cross the taper');
 assert.ok(maxFactorStep<.005,JSON.stringify({maxFactorStep,maxUnroundedCodeStep,compared}));
 assert.ok(maxUnroundedCodeStep<1,JSON.stringify({maxFactorStep,maxUnroundedCodeStep,compared,worst:worst?.t}));
 console.log('one-second track',JSON.stringify({samples:7201,compared,peak,maxFactorStep,maxUnroundedCodeStep,maxQuantizedCodeStep:Math.ceil(maxUnroundedCodeStep)}));
});

// ---------------------------------------------------------------- identity with main
for(const name of Object.keys(cases))test(`identity: ${name} native VM DOM sinks equal main`,()=>{
 assert.equal(domHash(native(cases[name])),mainHashes[name][1]);
});
for(const name of identical)test(`identity: ${name} default preview sky RGBA equals main`,()=>{
 const r=preview.renderNativeBackgroundPreview(snapshot(cases[name])).raster;
 assert.equal(sha(bytes(r)),mainHashes[name][0]);
 assert.ok(r.moonAureole,'slot present: the default path, not the diagnostic');
});
for(const name of Object.keys(cases))test(`identity: ${name} diagnostic (no slot) preview equals main`,()=>{
 assert.equal(sha(bytes(preview.renderNativeBackgroundPreview(snapshot(cases[name],null)).raster)),mainHashes[name][0]);
});

test('identity: actual engine + host acceptance; default equals main off-scene, diagnostic equals main everywhere',async()=>{
 const {encodeNativeDisplay}=await import('../real-sky/native-host.mjs');
 const {engine,accepted}=await engineAndAccept();
 try{
  for(const name of Object.keys(cases)){
   for(const slot of [undefined,null]){
    const job=contract.nativeJob(snapshot(cases[name],slot),true),scope=accepted(await engine.render(job),job),r=scope.frame.raster;
    assert.equal(r.moonAureole?.law??null,slot===null?null:'R0022-compact-aureole-v1');
    assert.equal(scope.status.last.moonAureole?.factor??null,slot===null?null:r.moonAureole.factor);
    const hash=sha(encodeNativeDisplay(r.linear,r.effectiveExposure));
    if(slot===null||identical.includes(name))assert.equal(hash,refinedHashes[name],`${name} ${slot===null?'diagnostic':'default'}`);
    else if(name==='proxy')assert.notEqual(hash,refinedHashes[name],'proxy: detached aureole is attenuated');
   }
  }
 }finally{engine.dispose();}
});

// ---------------------------------------------------------------- continuity and no dark patch
// The aligned scene's night: the physical Moon passes within ~9 px of the displayed
// disc centre and separates from it (d 85 -> 9 -> 105 px, factor 0 -> 1 -> 0) at its
// real rate, 04:00-06:00 UTC. One preview per 60 s step.
test('continuity along a real Moon track: factor and patch level have no step; never a dark patch',()=>{
 const start=Date.parse('2026-11-23T04:00:00Z'),end=Date.parse('2026-11-23T06:00:00Z'),step=60000;
 let previous=null,maxFactorStep=0,maxPatchStep=0,minExcess=Infinity,seen0=false,seen1=false,mid=0;
 for(let t=start;t<=end;t+=step){
  const r=preview.renderNativeBackgroundPreview(snapshot(t)).raster,a=r.moonAureole,sky=encode(r.skyBackgroundLinear,r.effectiveExposure);
  const {x,y}=a.source,patch=ringMean(sky,x,y,0,12),ring=ringMean(sky,x,y,35,60);
  if(a.factor===0)seen0=true;if(a.factor>.99)seen1=true;if(a.factor>0&&a.factor<1)mid++;
  if(previous)maxFactorStep=Math.max(maxFactorStep,Math.abs(a.factor-previous.factor));
  // Patch statistics only while the whole 12 px patch is on the card.
  const onCard=x>=12&&x<=313&&y>=12&&y<=518;
  if(onCard){minExcess=Math.min(minExcess,patch-ring);if(previous?.onCard)maxPatchStep=Math.max(maxPatchStep,Math.abs(patch-previous.patch));}
  previous={factor:a.factor,patch,onCard};
 }
 assert.ok(seen0&&seen1&&mid>=10,`track spans 1 -> 0 (${mid} intermediate steps)`);
 // Moon ~0.25 deg/min ~ 1.5 px/min at this camera; smoothstep slope <= 1.5/32 per px.
 assert.ok(maxFactorStep<=.08,`largest factor step ${maxFactorStep}`);
 assert.ok(maxPatchStep<=6,`largest patch-mean step ${maxPatchStep} codes/min`);
 assert.ok(minExcess>=-1,`patch below its annulus by ${-minExcess} codes`);
 console.log('continuity',JSON.stringify({maxFactorStep,maxPatchStep,minExcess}));
});

function twilightPair(renderer=preview){
 const input=snapshot(cases.proxy),job=contract.nativeJob(input,true),state=stateFor(job.observer),residual=job.options.diffuse.residualNight;
 const a=renderer.nativeMoonAureole(input.moonSlot,state,camera);
 const fields=renderer.nativeAtmosphereFields(state,job.options.atmosphere,camera,residual,41,67,a);
 const raw={...fields,width:325,height:530,linear:fields.background,skyBackgroundLinear:fields.background,
  physicalState:state,atmosphere:job.options.atmosphere,effectiveExposure:18,nominalExposure:24};
 return {fields,raw,a,base:renderer.nativeSkyPresentation(raw,camera),adjusted:renderer.nativeSkyPresentation(raw,camera,null,a,fields.compact)};
}
function assertCompactOnly(base,adjusted,compact){
 assert.equal(adjusted.effectiveExposure,base.effectiveExposure);
 assert.equal(sha(adjusted.physicalSkyBackgroundLinear),sha(base.physicalSkyBackgroundLinear));
 assert.equal(sha(adjusted.lunarBackgroundLinear),sha(base.lunarBackgroundLinear));
 let changed=0;
 for(let i=0;i<compact.length;i++){
  const delta=base.linear[i]-adjusted.linear[i];
  if(compact[i]===0)assert.equal(delta,0,`broad-only channel ${i}`);
  else if(delta>0)changed++;
 }
 assert.ok(changed>100,'compact field reached the display');
}
function assertRemovedInLinear(t){
 const {fields,raw,adjusted,a}=t,minus=v=>Float64Array.from(v,(x,i)=>x-fields.compact[i]);
 const without=preview.nativeSkyPresentation({...raw,linear:minus(raw.linear),skyBackgroundLinear:minus(raw.skyBackgroundLinear),background:minus(fields.background),lunarBackgroundLinear:minus(fields.lunarBackgroundLinear)},camera);
 const x=encode(adjusted.skyBackgroundLinear,18),y=encode(without.skyBackgroundLinear,18);
 let worst=0;for(let i=0;i<x.length;i++)worst=Math.max(worst,Math.abs(x[i]-y[i]));
 assert.ok(worst<=1,`max byte difference from the no-compact sky ${worst}`);
 const sky=encode(adjusted.skyBackgroundLinear,18),patch=ringMean(sky,a.source.x,a.source.y,0,12),ring=ringMean(sky,a.source.x,a.source.y,35,60);
 assert.ok(patch>=ring-1,`dark patch: ${patch.toFixed(2)} < annulus ${ring.toFixed(2)}`);
}

test('removal is in linear radiance before adaptation and tone map: exact no-compact sky, broad terms intact',()=>{
 const t=twilightPair();
 assert.equal(t.a.factor,0);
 assertCompactOnly(t.base,t.adjusted,t.fields.compact);
 assert.equal(t.adjusted.displayPresentation.displayExposure,t.base.displayPresentation.displayExposure,'meter unchanged');
 assertRemovedInLinear(t);
});

test('stars are drawn in the former glow patch (refined twilight frame at the morning proxy)',async()=>{
 const {engine,accepted}=await engineAndAccept();
 try{
  const counts={};
  for(const slot of [undefined,null]){
   const job=contract.nativeJob(snapshot(cases.proxy,slot),true),r=accepted(await engine.render(job),job).frame.raster;
   const source=preview.nativeMoonAureole(slotAt(Date.parse(cases.proxy)),r.physicalState,camera).source;
   const img=encode(r.linear,r.effectiveExposure),sky=encode(r.skyBackgroundLinear,r.effectiveExposure),ch=img.length/(325*530);
   let stars=0;
   for(let y=0;y<530;y++)for(let x=0;x<325;x++)if(Math.hypot(x+.5-source.x,y+.5-source.y)<25){const i=(y*325+x)*ch;if(img[i]+img[i+1]+img[i+2]>sky[i]+sky[i+1]+sky[i+2]+6)stars++;}
   counts[slot===null?'A':'C']=stars;
  }
  assert.ok(counts.C>0,`stars drawn inside the patch ${JSON.stringify(counts)}`);
  assert.ok(counts.C>=counts.A,`attenuation does not hide stars ${JSON.stringify(counts)}`);
 }finally{engine.dispose();}
});

// ---------------------------------------------------------------- lunar optics ring the displayed disc
// Halo, corona and paraselenae are the native slot-centred layers, painted BEFORE
// (under) the opaque disc in the same group; no second, true-direction optic layer
// exists (the comparison arm's overlay painted rings over the disc in scene 06).
function opticOrder(html){
 const group=html.slice(html.indexOf('<g class="moon" '),html.indexOf('</g>\n    </g>',html.indexOf('<g class="moon" ')));
 const at=c=>group.indexOf(`class="${c}"`);
 return {group,at};
}
function assertOpticsUnderDisc(html){
 const {group,at}=opticOrder(html);
 for(const c of ['mhalo','mcorona','mparhelia'])assert.ok(at(c)>0&&at(c)<at('mfeatures')&&at(c)<at('mphoto'),`${c} under the disc`);
 assert.ok(!/<circle class="mhalo"[^>]*\bc[xy]=|<circle class="mcorona"[^>]*\bc[xy]=/.test(group),'centred on the displayed disc');
 assert.ok(!/comparison-physical-moon|comparison-corona|comparison-halo/.test(html),'no detached optic overlay');
}
test('lunar optics never overlap the opaque disc: under it, centred on it (seeded reorder is caught)',()=>{
 const html=fs.readFileSync(path.join(root,'src/native/index.html'),'utf8');
 assertOpticsUnderDisc(html);
 assertOpticsUnderDisc(fs.readFileSync(path.join(root,'index.html'),'utf8'));
 const coronaLine=html.match(/ *<circle class="mcorona"[^\n]*\n/)[0],photoLine=html.match(/ *<image class="mphoto"[^\n]*\n/)[0];
 const seeded=html.replace(coronaLine,'').replace(photoLine,photoLine+coronaLine);
 assert.throws(()=>assertOpticsUnderDisc(seeded),{code:'ERR_ASSERTION'});
 const overlay=html.replace('</svg>','<svg class="comparison-physical-moon"></svg></svg>');
 assert.throws(()=>assertOpticsUnderDisc(overlay),{code:'ERR_ASSERTION'});
 // Scene 06 (thin cloud, aligned): both optics admitted on the native slot layers.
 const qa=native(cases.aligned).run('startWeather(true);render();qaState().moonTruth');
 assert.ok(qa.lunarLight.halo>0&&qa.lunarLight.corona>0,'admitted thin-cloud optics');
});

// ---------------------------------------------------------------- seeded defects
test('seed: a step in the law is caught',async()=>{
 const seeded=await mutant('native-preview.mjs','return 1-u*u*(3-2*u);','return u<.5?1:0;');
 const check=m=>{for(const e of [8,24,40])assert.ok(Math.abs(m.nativeMoonAureoleFactor(e-1e-4)-m.nativeMoonAureoleFactor(e+1e-4))<1e-4);};
 check(preview);assert.throws(()=>check(seeded),{code:'ERR_ASSERTION'});
});

test('seed: subtraction after the tone map is caught (dark patch / not the no-compact sky)',async()=>{
 const seeded=await mutant('native-preview.mjs',
  'for(let k=0;k<3;k++){cutField[i+k]=cut;shown[i+k]=Math.max(0,shown[i+k]-cut*g);}',
  'for(let k=0;k<3;k++){cutField[i+k]=cut;}');
 const late=await mutant('native-preview.mjs',"   sky[i+c]=-Math.log1p(-Math.min(1-1/131072,display))/E;","   sky[i+c]=-Math.log1p(-Math.min(1-1/131072,display))/E-(cutField?cutField[i]*(1+E*raster.lunarBackgroundLinear[i]):0);");
 assertRemovedInLinear(twilightPair());
 assert.throws(()=>assertRemovedInLinear({...twilightPair(seeded)}),{code:'ERR_ASSERTION'});
 assert.throws(()=>assertRemovedInLinear({...twilightPair(late)}),{code:'ERR_ASSERTION'});
});

test('seed: attenuating the whole lunar field (not only the compact share) is caught',async()=>{
 const seeded=await mutant('native-preview.mjs','if(cg)cg[at]=mg[at]*lunarCompactShare(sample.moonSeparationDeg,state.moon.angularRadiusDeg);','if(cg)cg[at]=mg[at];');
 const good=twilightPair(),bad=twilightPair(seeded);
 assertCompactOnly(good.base,good.adjusted,good.fields.compact);
 assert.throws(()=>assertCompactOnly(good.base,bad.adjusted,good.fields.compact),/broad-only channel/);
});

test('seed: the diagnostic leaking into default behaviour is caught',async()=>{
 // A build that ignores the slot (always the unattenuated view) restores main bytes at the proxy.
 const seeded=await mutant('native-preview.mjs','const lunarAureole=nativeMoonAureole(job.moonSlot,state,job.options.view);','const lunarAureole=null;');
 const check=m=>assert.notEqual(sha(bytes(m.renderNativeBackgroundPreview(snapshot(cases.proxy)).raster)),mainHashes.proxy[0],'default attenuates the detached aureole');
 check(preview);assert.throws(()=>check(seeded),{code:'ERR_ASSERTION'});
 // And the capture: debugMoonAureole must be read only as the exact diagnostic flag.
 const capture=fragment=>native(cases.proxy,fragment).run('window.SalahNativeSkyHost.capture(false).moonSlot');
 assert.notEqual(capture(''),null,'default capture consumes the painted slot');
 assert.notEqual(capture('&debugMoonAureole=0'),null,'inert flag does not withhold the slot');
 assert.equal(capture('&debugMoonAureole=1'),null,'exact diagnostic withholds the slot');
 assert.match(fs.readFileSync(path.join(root,'src/native/index.html'),'utf8'),/const DEBUGMOONAUREOLE = q\.get\("debugMoonAureole"\)==="1";/);
 for(const file of ['README.md','builder.html','presets'].map(f=>path.join(root,f)).filter(f=>fs.existsSync(f))){
  const list=fs.statSync(file).isDirectory()?fs.readdirSync(file).map(f=>path.join(file,f)):[file];
  for(const f of list)if(fs.statSync(f).isFile())assert.ok(!fs.readFileSync(f,'utf8').includes('debugMoonAureole'),`${path.basename(f)} must not carry the diagnostic`);
 }
});
