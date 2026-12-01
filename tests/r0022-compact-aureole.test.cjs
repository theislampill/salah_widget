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
 h.ctx.SalahFirstPaint={value:preview.renderNativeBackgroundPreview(snapshot(cases.proxy))};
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
 const src=fs.readFileSync(path.join(root,'real-sky/native-host-hooks.js'),'utf8');
 assert.ok(src.includes('slot=(typeof DEBUGMOONAUREOLE!=="undefined"&&DEBUGMOONAUREOLE)||lat==null||lon==null||typeof nativeLunarSnapshot!=="function"?null:nativeLunarSnapshot(new Date(utcMs),lat,lon,SIM)'),'capture withholds the slot only for the exact diagnostic');
 assert.match(fs.readFileSync(path.join(root,'src/native/index.html'),'utf8'),/const DEBUGMOONAUREOLE = q\.get\("debugMoonAureole"\)==="1";/);
 for(const file of ['README.md','builder.html','presets'].map(f=>path.join(root,f)).filter(f=>fs.existsSync(f))){
  const list=fs.statSync(file).isDirectory()?fs.readdirSync(file).map(f=>path.join(file,f)):[file];
  for(const f of list)if(fs.statSync(f).isFile())assert.ok(!fs.readFileSync(f,'utf8').includes('debugMoonAureole'),`${path.basename(f)} must not carry the diagnostic`);
 }
});
