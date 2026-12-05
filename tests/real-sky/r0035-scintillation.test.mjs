// R0035 (issue 102, branch (i)): presentation-rate stellar scintillation.
// Unit and mutation controls for the gate, the deterministic modulation, the
// cadence/aliasing guard, byte exactness at gain 1 for both layers, and the
// Moon-opacity guarantee (no star light inside the opaque calendar disc at any
// modulation phase). Native/visual qualification is separate and not part of
// this instrument. RED on main: the producer module does not exist.
// Run: node --test tests/real-sky/r0035-scintillation.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';import {fileURLToPath as hostMutationFilePath} from 'node:url';
import {nativeForeground,nativeCalendarRegion} from '../../real-sky/native-composition.mjs';
import {nativeCloudDisplayFrame} from '../../real-sky/native-cloud-transfer.mjs';
import {encodeNativeDisplay} from '../../real-sky/native-host.mjs';
import {joinNativeStarPreview,nativeStarPreviewRegion} from '../../real-sky/native-star-preview.mjs';
import {nativeJob} from '../../real-sky/native-contract.mjs';
import {scintillationFactor as vendoredFactor} from '../../vendor/real-sky/src/visibility.mjs';

const SCINT=new URL('../../real-sky/native-scintillation.mjs',import.meta.url),HOST=new URL('../../real-sky/native-host.mjs',import.meta.url),STAR=new URL('../../real-sky/native-star-preview.mjs',import.meta.url);
const scintSource=fs.readFileSync(SCINT,'utf8');
const real=await import(SCINT);
const hostModule=await import(HOST),starModule=await import(STAR);
const refinedSource=fs.readFileSync(HOST,'utf8');
const loadScint=async source=>import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
function loadRefined(source){
 const a=source.indexOf('export function nativeRefinedScintillationPixels'),b=source.indexOf('// Solar obstruction depends on captured alpha only.');
 assert(a>0&&b>a,'refined pixel function anchors');
 return new Function('encodeNativeDisplay','nativeForeground',source.slice(a,b).replace('export function','function')+';return nativeRefinedScintillationPixels;')(encodeNativeDisplay,nativeForeground);
}
const T0=Date.parse('2026-11-15T20:00:00Z')/1000;

// ---- synthetic refined raster (small: the functions take raster dimensions) ----
const W=40,H=30,ROWS=15,E=12;
const STARS=[{id:'hyg:A',x:25.3,y:8.4,altDeg:30,vmag:1,peak:.06},{id:'hyg:B',x:10.2,y:10.1,altDeg:40,vmag:.5,peak:.08},
 {id:'hyg:C',x:30.5,y:24.5,altDeg:8,vmag:2,peak:.05},{id:'hyg:D',x:5.5,y:25.5,altDeg:-1,vmag:1,peak:.05},{id:'hyg:E',x:18.5,y:22.5,altDeg:50,vmag:5,peak:.05},
 {id:'hyg:F',x:32.5,y:8.5,altDeg:30,vmag:.9,peak:.00002}]; // F: bright catalogue star made undetectable (e.g. thick cloud); it owns pixels inside A's square
function psf(linear,width,height,stars){for(const s of stars)for(let y=0;y<height;y++)for(let x=0;x<width;x++){const d2=(x+.5-s.x)**2+(y+.5-s.y)**2,v=s.peak*Math.exp(-d2/(2*.8*.8))+s.peak*.004*Math.exp(-d2/(2*2.2*2.2));for(let k=0;k<3;k++)linear[3*(y*width+x)+k]+=v*(k===2?.9:1);}}
function refinedFixture({sky=.002,clouds=false,stars=STARS}={}){
 const n=W*H,skyL=new Float64Array(n*3).fill(sky),stellar=new Float64Array(n*3),diffuse=new Float64Array(n*3).fill(.0003);psf(stellar,W,H,stars);
 const linear=Float64Array.from(skyL,(v,i)=>v+stellar[i]+diffuse[i]);
 const raster={width:W,height:H,skyBackgroundLinear:skyL,backgroundLinear:skyL,diffusePhysicalLinear:diffuse,stellarLinear:stellar,linear,effectiveExposure:E};
 const mask=new Float64Array(W*ROWS),moon=new Uint8ClampedArray(W*ROWS*4),cloud=new Uint8ClampedArray(W*ROWS*4);
 for(let y=0;y<ROWS;y++)for(let x=0;x<W;x++){const p=y*W+x,r=Math.hypot(x+.5-10,y+.5-10);mask[p]=r<4.5?0:r<5.5?r-4.5:1;if(r<5.5){moon.set([150,150,140,Math.round(255*Math.min(1,5.5-r))],4*p);}
  if(clouds&&x>28){cloud.set([200,200,205,90],4*p);}}
 return {raster,mask,moon,cloud};
}
function displayed({raster,mask,moon,cloud}){
 const base=nativeCalendarRegion(raster,mask,ROWS),joined=nativeForeground(base,{cloudRGBA:cloud,moonRGBA:moon,atmosphereLinear:raster.skyBackgroundLinear.subarray(0,base.length),exposure:E});
 const out=new Uint8ClampedArray(W*H*4);out.set(encodeNativeDisplay(joined.linear,E),0);out.set(encodeNativeDisplay(raster.linear.subarray(W*ROWS*3),E),W*ROWS*4);return out;
}
const all=n=>Int32Array.from({length:n},(_,i)=>i);
function fakeContext(pixels,mask,sources=STARS){
 // The fake canvas composes each patch image into one frame; a record holds the rectangle and the frame after it.
 const puts=[],frame=new Uint8ClampedArray(pixels(all(W*H),new Float64Array(W*H).fill(1)));return {puts,context:{sources,mask,maskRows:ROWS,width:W,height:H,pixels,put:(img,x,y,rects)=>{const w=img.width,h=img.height,inR=(X,Y)=>!rects||rects.some(([rx,ry,rw,rh])=>X>=rx&&X<rx+rw&&Y>=ry&&Y<ry+rh);for(let yy=0;yy<h;yy++)for(let xx=0;xx<w;xx++)if(img.data[4*(yy*w+xx)+3]===255&&inR(x+xx,y+yy))for(let k=0;k<4;k++)frame[4*((y+yy)*W+x+xx)+k]=img.data[4*(yy*w+xx)+k];puts.push([x,y,w,h,frame.slice(),rects]);},createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)})}};
}
const live=(utcMs)=>({reducedMotion:false,paused:false,timeScale:1,utcMs});
function runLayer(m,fixture,{snapshot=live,steps=40,dt=50,pixels}={}){
 const px=pixels??m.refined(fixture.raster,{mask:fixture.mask,rows:ROWS,cloudRGBA:fixture.cloud,moonRGBA:fixture.moon});
 const {puts,context}=fakeContext(px,fixture.mask),layer=new m.NativeScintillationLayer('refined');layer.prepare(context);
 const frames=[];for(let i=0;i<steps;i++){const now=1000+i*dt;layer.apply(snapshot(T0*1000+now),now);frames.push({state:{...layer.state}});}
 return {layer,puts,frames};
}

// ---- discriminators (each mutant must fail at least one, named in the mutant table) ----
const D={
 async gating(m){
  for(const [s,why] of [[{reducedMotion:true,paused:false,timeScale:1,cadenceMs:50},'reduced-motion'],[{reducedMotion:undefined,paused:false,timeScale:1,cadenceMs:50},'reduced-motion'],
   [{reducedMotion:false,paused:true,timeScale:1,cadenceMs:50},'paused-or-hidden'],[{reducedMotion:false,paused:false,timeScale:0,cadenceMs:50},'clock-not-real-time'],
   [{reducedMotion:false,paused:false,timeScale:1800,cadenceMs:50},'clock-not-real-time'],[{reducedMotion:false,paused:false,timeScale:1,cadenceMs:4000},'presentation-cadence'],[{reducedMotion:false,paused:false,timeScale:1,cadenceMs:null},'presentation-cadence']])
   assert.equal(m.scintillationFrameGate(s),why,JSON.stringify(s));
  assert.equal(m.scintillationFrameGate({reducedMotion:false,paused:false,timeScale:1,cadenceMs:50}),null);
  assert.equal(m.scintillationFrameGate({reducedMotion:false,paused:false,timeScale:1,cadenceMs:50,overlay:true}),'settings-overlay');
  assert.equal(m.scintillationStarGate({altDeg:30,vmag:1,contrastCodes:9,underGlass:true}),'under-glass');
  for(const [s,why] of [[{drawn:false,altDeg:30,vmag:1,contrastCodes:9},'not-drawn'],[{altDeg:0,vmag:1,contrastCodes:9},'below-horizon'],[{altDeg:-3,vmag:1,contrastCodes:9},'below-horizon'],
   [{altDeg:30,vmag:4.6,contrastCodes:9},'outside-bright-catalogue'],[{altDeg:30,vmag:1,contrastCodes:9,moonMask:.5},'moon-disc'],[{altDeg:30,vmag:1,contrastCodes:9,moonMask:0},'moon-disc'],[{altDeg:30,vmag:1,contrastCodes:1}, 'undetectable']])
   assert.equal(m.scintillationStarGate(s),why,JSON.stringify(s));
  assert.equal(m.scintillationStarGate({altDeg:30,vmag:1,contrastCodes:2}),null);
  // Gated-off layer: reduced motion / paused / frozen clock never writes a modulated byte.
  for(const snap of [t=>({...live(t),reducedMotion:true}),t=>({...live(t),paused:true}),t=>({...live(T0*1000),timeScale:0})]){
   const f=refinedFixture(),r=runLayer(m,f,{snapshot:snap});assert.equal(r.puts.length,0);assert(r.frames.every(x=>!x.state.active&&x.state.applications===0));
  }
 },
 async positive(m){
  const f=refinedFixture(),r=runLayer(m,f);assert(r.frames.slice(1).every(x=>x.state.active),'live layer active after the first cadence sample');
  assert(r.puts.length>0);const shown=displayed(f),A=r.layer.plan.stars.find(s=>s.id==='hyg:A');
  const centres=new Set(r.puts.map(p=>p[4][4*(Math.floor(A.y)*W+Math.floor(A.x))]));assert(centres.size>3,'star A centre code varies over 2 s: '+[...centres]);
  assert.deepEqual(r.layer.plan.eligible.map(i=>r.layer.plan.stars[i].id).sort(),['hyg:A','hyg:C'],'eligible: A (head) and C (tail) only');
 },
 async determinism(m){
  for(const id of ['hyg:32263','hyg:A','Sirius'])for(const t of [0,.05,1.5,T0,T0+59.95]){assert.equal(m.stellarScintillationFactor(id,t,20),m.stellarScintillationFactor(id,t,20));}
  assert.notEqual(m.stellarScintillationFactor('hyg:1',T0,20),m.stellarScintillationFactor('hyg:2',T0,20),'per-star seeds differ');
  // Reproducible across loads/sessions (mocked clock), not only within one process: pinned values.
  // Values at the 2026-11-30 amplitude (zenith .08 / saturation .20); none is at the +-0.3 clamp.
  for(const [id,t,alt,f] of [['hyg:A',T0,20,0.93600409498214343],['hyg:32263',T0+1.25,45,1.0832875604639338],['Sirius',0,60,1.1740478178168052]])assert(Math.abs(m.stellarScintillationFactor(id,t,alt)-f)<1e-9,id);
 },
 async meanAndBound(m){
  const B=m.NATIVE_SCINTILLATION_MODEL;let worst=0,maxDev=0;
  for(let s=0;s<60;s++){const id='hyg:'+(1000+s*37);for(const alt of [3,10,30,60,89]){let sum=0,n=0;for(let t=0;t<60;t+=.05){const f=m.stellarScintillationFactor(id,T0+t,alt);sum+=f;n++;maxDev=Math.max(maxDev,Math.abs(f-1));}worst=Math.max(worst,Math.abs(sum/n-1));}}
  // The 60 s sample mean of a 0.6-4 Hz series scatters in proportion to its rms: allow 5 % of the saturation rms.
  assert(worst<=.05*B.saturationRms,'60 s mean within '+(.05*B.saturationRms)+' of 1: '+worst);
  assert(maxDev<=B.bound+1e-12&&maxDev<=B.saturationRms*Math.sqrt(2*B.modes)+1e-12,'declared bound: '+maxDev);
  assert(maxDev>.1,'low stars reach a visible excursion: '+maxDev);
 },
 async horizon(m){
  let prev=Infinity;for(const alt of [1,3,5,10,15,20,30,45,60,75,90]){const r=m.scintillationRms(alt);assert(r<prev,'rms decreases with altitude at '+alt);prev=r;}
  assert(Math.abs(m.scintillationRms(90)-.2*Math.tanh(.4))<5e-5,'zenith rms 0.20*tanh(0.08/0.20) ~7.6 %');assert(m.scintillationRms(.5)<=.2&&m.scintillationRms(.5)>.19,'saturated near horizon');
  assert.equal(m.scintillationRms(0),0);assert.equal(m.scintillationRms(-5),0);
  const v=alt=>{let a=0,n=0;for(let s=0;s<20;s++)for(let t=0;t<60;t+=.05){const d=m.stellarScintillationFactor('hyg:'+s,T0+t,alt)-1;a+=d*d;n++;}return a/n;};
  assert(v(10)>v(45)&&v(45)>v(85),'empirical variance increases toward the horizon');
 },
 async cadence(m){
  const frame={reducedMotion:false,paused:false,timeScale:1};
  assert.equal(m.scintillationFrameGate({...frame,cadenceMs:100}),null);
  assert.equal(m.scintillationFrameGate({...frame,cadenceMs:101}),'presentation-cadence');
  const f=refinedFixture(),slow=runLayer(m,f,{dt:4000,steps:16});assert.equal(slow.puts.length,0,'worker-cadence (4 s) sampling never modulates');assert(slow.frames.every(x=>x.state.reason==='presentation-cadence'));
  const fast=runLayer(m,f,{dt:50,steps:4});assert(fast.puts.length>0);
  const px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon});
  const {context,puts}=fakeContext(px,f.mask);
  const layer=new m.NativeScintillationLayer('refined',{now:()=>0});
  layer.prepare(context);
  // 261: an isolated 101 ms interval holds the shown bytes (no write, no new value); 407: pause restores at once.
  for(const [now,paused,active,writes] of [[0,false,false,false],[60,false,true,true],[160,false,true,true],[261,false,false,false],
    [332,false,true,true],[407,true,false,true],[748,false,false,false],[840,false,true,true]]){
   const utc=T0*1000+now,before=puts.length;
   assert.equal(layer.apply({...live(utc),paused},now),active,'presentation at '+now+' ms');
   if(!writes)assert.equal(puts.length,before,'no write at '+now+' ms');
   if(!active&&writes)assert.deepEqual(puts.at(-1)[4],displayed(f),'gating restores base at '+now+' ms');
   if(active){
    const star=layer.state.brightest;
    assert.equal(star.factor,m.stellarScintillationFactor(star.id,utc/1000,star.altDeg),'resume uses current UTC phase');
   }
  }
 },
 async carryLifetime(m){
  const f=refinedFixture(),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon});
  const {context}=fakeContext(px,f.mask,[STARS[0]]);
  const layer=new m.NativeScintillationLayer('refined',{now:()=>0});
  for(let i=0;i<15;i++){
   layer.prepare(context);
   const now=i*75;
   if(!i){assert.equal(layer.apply(live(T0*1000+now),now),false);continue;}
   assert.equal(layer.apply(live(T0*1000+now),now),true);
   assert.equal(layer.plan.rects.length,1,'resolved carry is not carried again at publication '+i);
  }
 },
 async carryBounded(m){
  // Carry lifetime across publications whose modulated star changes each time: a publication carries only the
  // rectangles modulated on the one before it (never rectangles it was itself carrying), and a rectangle restored
  // to base bytes is not carried into, or rewritten by, any later publication.
  const S=[[5.5,22.5],[15.5,22.5],[25.5,22.5],[35.5,22.5],[30.5,5.5]].map(([x,y],i)=>({id:'hyg:K'+i,x,y,altDeg:40,vmag:1,peak:.06}));
  const f=refinedFixture({stars:S}),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon});
  const {context,puts}=fakeContext(px,f.mask,S),layer=new m.NativeScintillationLayer('refined',{now:()=>0}),pub=k=>({...context,sources:[S[k%S.length]]});
  layer.prepare(pub(0));assert.equal(layer.apply(live(T0*1000),0),false,'first sample has no cadence');
  let previous=null;
  for(let k=1;k<=10;k++){
   layer.prepare(pub(k));assert.equal(layer.apply(live(T0*1000+75*k),75*k),true,'publication '+k+' modulates');
   const rects=layer.plan.rects.map(r=>r.join()),own=layer.plan.activeRects.map(r=>r.join());
   assert.equal(own.length,1);assert.deepEqual(rects.sort(),[...new Set([...own,...(previous??[])])].sort(),'publication '+k+' carries only the previous active rectangle');
   previous=own;
  }
  // Gate closes: the modulated patch is restored once, then retired.
  const off=t=>({...live(T0*1000+t),reducedMotion:true});
  assert.equal(layer.apply(off(900),900),false);assert.equal(layer.modulated,false);assert.deepEqual(puts.at(-1)[4],displayed(f),'restored to base');
  for(let k=11;k<=14;k++){
   const before=puts.length;layer.prepare(pub(k));
   assert.equal(layer.apply(off(900+75*(k-10)),900+75*(k-10)),false);
   assert.equal(puts.length,before,'restored rectangle is not rewritten at publication '+k);
   assert.equal(layer.carry,null,'nothing carried after restore at publication '+k);
  }
  layer.prepare(pub(15));assert.equal(layer.apply(live(T0*1000+2000),2000),false,'cadence gap after the gated interval');
  assert.equal(layer.apply(live(T0*1000+2075),2075),true);assert.equal(layer.plan.rects.length,1,'resumed plan carries no restored rectangle');
 },
 async amplitude(m){
  // Owner visibility licence 2026-11-30: zenith .08, saturation .20, bound .3 (not measured turbulence).
  const B=m.NATIVE_SCINTILLATION_MODEL;
  assert.equal(B.zenithRms,.08);assert.equal(B.saturationRms,.2);assert.equal(B.bound,.3);assert.equal(B.airmassExponent,7/6);
  for(const alt of [5,2,1,.25]){const r=m.scintillationRms(alt);assert(r<=.2&&r>.199,'saturates at or just below .20 at '+alt+' deg: '+r);}
  assert(m.scintillationRms(90)>.075&&m.scintillationRms(90)<.077,'zenith ~7.6 %');
  let lo=Infinity,hi=-Infinity;for(let s=0;s<40;s++)for(const alt of [1,10,45,90])for(let t=0;t<30;t+=.05){const f=m.stellarScintillationFactor('hyg:'+s,T0+t,alt);lo=Math.min(lo,f);hi=Math.max(hi,f);}
  assert(lo>=.7-1e-12&&hi<=1.3+1e-12,'factor within [0.7, 1.3]: '+lo+' '+hi);assert(lo<.75&&hi>1.25,'low stars reach the bound region');
 },
 async refusalHold(m){
  // One refused interval holds the shown bytes; the second consecutive refusal restores base exactly once; resumption.
  const f=refinedFixture(),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon}),base=displayed(f);
  const {context,puts}=fakeContext(px,f.mask),layer=new m.NativeScintillationLayer('refined',{now:()=>0});layer.prepare(context);
  const at=now=>{const n=puts.length,r=layer.apply(live(T0*1000+now),now);return {r,writes:puts.slice(n)};};
  at(0);assert.equal(at(60).r,true);assert.equal(at(120).r,true);const shown=puts.at(-1)[4].slice();
  let x=at(221);assert.equal(x.r,false);assert.equal(x.writes.length,0,'isolated refusal writes nothing');assert.deepEqual(puts.at(-1)[4],shown,'held bytes stay');
  assert.equal(at(281).r,true,'next admitted interval resumes');
  x=at(382);assert.equal(x.writes.length,0,'first refusal holds');
  x=at(483);assert.equal(x.r,false);assert(x.writes.length>0,'second consecutive refusal restores');assert.deepEqual(puts.at(-1)[4],base,'restored to base');
  x=at(584);assert.equal(x.writes.length,0,'restored once only');
  assert.equal(at(644).r,true,'resumes after sustained refusal');
 },
 async driver(m){
  // Host driver through a fake host: same-turn modulation of a new publication, cadence record untouched, frame
  // gate before any plan/layout read, a failure before prepare never restores the old plan, latch until the next
  // publication and the report cleared on success.
  const f=refinedFixture(),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon}),base=displayed(f);
  const {context,puts}=fakeContext(px,f.mask),frame=()=>puts.at(-1)?.[4];
  const log={context:0,repaint:0,report:[]};let failing=false;
  const host={displayed:()=>null,context:()=>{log.context++;if(failing)throw Error('injected pixel constructor');return context;},repaint:()=>log.repaint++,report:r=>log.report.push(r)};
  const layer=new m.NativeScintillationLayer('refined',{now:()=>0}),d=new m.NativeScintillationDriver(layer,host);
  const off={...live(T0*1000),reducedMotion:true};
  for(let i=0;i<5;i++)d.tick({...off,utcMs:T0*1000+i*60},i*60);
  assert.equal(log.context,0,'inactive gate: no plan, no layout read');assert.equal(layer.state.reason,'reduced-motion');
  d.tick(live(T0*1000+1000),1000);d.tick(live(T0*1000+1060),1060);assert.equal(d.tick(live(T0*1000+1070),1070),false,'throttled');
  d.tick(live(T0*1000+1120),1120);assert(layer.modulated);const shown=frame().slice(),lastAt=layer.lastAt,refusals=layer.refusals;
  // The fake canvas keeps the modulated bytes; a real publication would have overwritten its rows with base.
  // published() must write the shown factors again in the same turn without touching the cadence record.
  const n=puts.length;context.put.reset?.();d.published(live(T0*1000+1150),1150);
  assert(puts.length>n,'publication modulated in the same turn');assert.deepEqual(frame(),shown,'republish re-renders the shown factors (deterministic)');
  assert.equal(layer.lastAt,lastAt,'cadence record untouched');assert.equal(layer.refusals,refusals);
  assert.equal(d.tick(live(T0*1000+1180),1180),true);assert.equal(layer.state.cadenceMs,60,'next sample interval from the last real sample');
  // Failure before prepare on a new publication: no write over the new content, withdraw, repaint once, latch.
  failing=true;const k=puts.length;d.published(live(T0*1000+1200),1200);
  assert.equal(puts.length,k,'old plan never restored over the new publication');assert.equal(log.repaint,1);assert.equal(layer.context,null);
  assert.match(log.report.at(-1),/injected/);const calls=log.context;
  for(let i=1;i<=5;i++)d.tick(live(T0*1000+1200+60*i),1200+60*i);assert.equal(log.context,calls,'latched: no retry before the next publication');
  d.published(live(T0*1000+1550),1550);assert.equal(log.context,calls,'the repaint publication does not retry');
  failing=false;d.published(live(T0*1000+1600),1600);assert.equal(log.context,calls+1);assert.equal(log.report.at(-1),null,'error cleared on a later successful publication');
  assert.notEqual(base,null);
 },
 async persistentFailure(m){
  // A put that always throws: exactly 3 repaints (one per failed publication cycle), then none for the same scene;
  // the driver's own repaint publication never retries; a publication of a new scene re-arms and recovers.
  const f=refinedFixture(),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon});
  const {context}=fakeContext(px,f.mask);let broken=true,scene='A',repaints=0,t=0;const put=context.put;
  const ctx={...context,put:(...a)=>{if(broken)throw Error('injected draw');return put(...a);}};
  const host={displayed:()=>null,context:()=>ctx,repaint:()=>repaints++,report:()=>{},sceneKey:()=>scene};
  const layer=new m.NativeScintillationLayer('refined',{now:()=>0}),d=new m.NativeScintillationDriver(layer,host);
  const step=()=>{t+=60;d.tick(live(T0*1000+t),t);},pub=()=>d.published(live(T0*1000+t),t);
  step();step();assert.equal(repaints,1,'first failed write repaints');
  pub();step();step();assert.equal(repaints,1,'the repaint publication does not retry');
  // Each cycle: the repaint's publication, then an ordinary publication (one retry), then presentation ticks.
  for(let i=0;i<10;i++){pub();pub();step();step();}
  assert.equal(repaints,3,'bounded repaints for a persistent failure');
  assert.equal(d.disabled?.key,'A');
  broken=false;d.published(live(T0*1000+t),t);step();assert.equal(layer.modulated,false,'same scene stays disabled');
  scene='B';d.published(live(T0*1000+t),t);step();step();assert.equal(layer.modulated,true,'new scene re-arms and recovers');
  assert.equal(repaints,3);
 },
 async patchDisc(m){
  // A patch whose corner reaches the disc is excluded even though its centre is farther than r+radius+1.5.
  const S=[{id:'hyg:Q',x:12.5,y:12.5,altDeg:40,vmag:1}],plan=m.planScintillationPatches(S,{width:W,height:H,disc:{cx:0,cy:0,r:10}});
  assert.equal(plan.stars.length,0,'corner-touching patch excluded');
  assert.equal(m.planScintillationPatches(S,{width:W,height:H,disc:{cx:0,cy:0,r:6}}).stars.length,1,'clear patch kept');
 },
 async partialWrite(m){
  const f=refinedFixture(),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon});
  const {context,puts}=fakeContext(px,f.mask);
  const layer=new m.NativeScintillationLayer('refined',{now:()=>0});
  const put=context.put;
  const base=displayed(f);
  let first=true;
  context.put=(image,x,y,rects)=>{
   if(!first)return put(image,x,y,rects);
   first=false;
   put(image,x,y,rects.slice(0,1));
   throw Error('injected partial draw');
  };
  layer.prepare(context);
  layer.apply(live(T0*1000),0);
  assert.throws(()=>layer.apply(live(T0*1000+60),60),/injected partial draw/);
  assert.notDeepEqual(puts.at(-1)[4],base,'a canvas write escaped before the exception');
  assert.equal(layer.restore(),true);
  assert.deepEqual(puts.at(-1)[4],base,'restore repairs bytes from the failed first write');
 },
 async beforePlanFault(m){
  const f=refinedFixture(),frozen=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon});
  const {context,puts}=fakeContext(frozen,f.mask);
  const layer=new m.NativeScintillationLayer('refined',{now:()=>0});
  layer.prepare(context);
  assert.equal(layer.restore(),false,'an unwritten plan with no carry is already safe');
  layer.apply(live(T0*1000),0);
  assert.equal(layer.apply(live(T0*1000+60),60),true);
  assert.notDeepEqual(puts.at(-1)[4],displayed(f),'at least one stale pixel would survive a partial foreground publication');
  layer.prepare({...context,pixels:()=>{throw Error('injected successor contrast fault');}});
  assert.throws(()=>layer.apply(live(T0*1000+120),120),/injected successor contrast fault/);
  assert.equal(layer.plan,null);
  assert(layer.carry.length>0,'previous modulation still belongs to the canvas');
  assert.throws(()=>layer.restore(),/unresolved scintillation carry/,'host must enter its clear path');
 },
 async daylight(m){
  // Bright background: the stars add < 2 display codes, so nothing is detectable and nothing is modulated.
  const f=refinedFixture({sky:.4});for(const s of f.raster.stellarLinear.keys())f.raster.stellarLinear[s]*=.01;
  for(let i=0;i<f.raster.linear.length;i++)f.raster.linear[i]=f.raster.skyBackgroundLinear[i]+f.raster.stellarLinear[i]+f.raster.diffusePhysicalLinear[i];
  const r=runLayer(m,f);assert.equal(r.puts.length,0);assert(r.frames.every(x=>!x.state.active));
 },
 async exactRefined(m){
  for(const clouds of [false,true]){const f=refinedFixture({clouds}),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon});
   assert.deepEqual(px(all(W*H),new Float64Array(W*H).fill(1)),displayed(f),'gain 1 reproduces the displayed refined bytes (clouds '+clouds+')');}
 },
 async moon(m){
  const f=refinedFixture(),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon}),shown=displayed(f);
  const plan=m.planScintillationPatches(STARS,{mask:f.mask,maskRows:ROWS,width:W,height:H});
  assert(!plan.stars.some(s=>s.id==='hyg:B'),'a star centred in the disc is never planned');
  const disc=[];for(let p=0;p<W*ROWS;p++)if(f.mask[p]===0)disc.push(p);assert(disc.length>40);
  const layer=new m.NativeScintillationLayer('refined'),{puts,context}=fakeContext(px,f.mask);layer.prepare(context);
  for(let i=0;i<60;i++){layer.apply(live(T0*1000+i*50),i*50);}
  for(const [,,,,data] of puts)for(const p of disc)for(let k=0;k<4;k++)if(data[4*p+3]===255)assert.equal(data[4*p+k],shown[4*p+k],'disc pixel '+p+' unchanged');
  // Any gain, any phase: the disc pixels' bytes are gain-independent.
  for(const g of [0,.7,1.3,3]){const b=px(Int32Array.from(disc),new Float64Array(disc.length).fill(g));disc.forEach((p,j)=>{for(let k=0;k<3;k++)assert.equal(b[4*j+k],shown[4*p+k]);});}
 },
 async ineligibleUntouched(m){
  // Stars that are below the horizon / outside the bright catalogue keep exact displayed bytes.
  const f=refinedFixture(),r=runLayer(m,f),shown=displayed(f),plan=r.layer.plan;let checked=0;
  assert(!plan.eligible.includes(plan.stars.findIndex(s=>s.id==='hyg:F')),'F is planned but undetectable');
  for(const [x,y,w,h,data] of r.puts)for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){const p=yy*W+xx,o=plan.owner[p];if(o===-1||!plan.eligibleOwner[o]){checked++;for(let k=0;k<3;k++)assert.equal(data[4*p+k],shown[4*p+k],'pixel '+p);}}
  assert(checked>0,'some written pixels belong to no eligible star');
 },
 async tail(m){
  const f=refinedFixture(),r=runLayer(m,f),C=r.layer.plan.stars.find(s=>s.id==='hyg:C'),p=Math.floor(C.y)*W+Math.floor(C.x);
  assert(new Set(r.puts.map(x=>x[4][4*p])).size>2,'a star below the foreground rows also scintillates');
 },
 async presented(m){
  // Separate device-resolution Moon (no composition mask): the presented disc still excludes stars whose patch
  // touches it; frosted-glass rectangles exclude stars whose patch meets them.
  const plan=m.planScintillationPatches(STARS,{width:W,height:H,disc:{cx:25.3,cy:8.4,r:3}});
  assert(!plan.stars.some(s=>s.id==='hyg:A'),'star under the presented disc excluded');
  const near=m.planScintillationPatches(STARS,{width:W,height:H,disc:{cx:25.3+3+5+1,cy:8.4,r:3}});assert(!near.stars.some(s=>s.id==='hyg:A'),'patch touching the disc limb excluded');
  const far=m.planScintillationPatches(STARS,{width:W,height:H,disc:{cx:2,cy:2,r:1}});assert(far.stars.some(s=>s.id==='hyg:A'));
  const glass=m.planScintillationPatches(STARS,{width:W,height:H,glass:[[28,20,12,10]]});
  assert(!glass.stars.some(s=>s.id==='hyg:C')&&glass.stars.some(s=>s.id==='hyg:A'),'glass excludes only the star behind it');
 },
 async budget(m){
  // Hysteresis guard: a smoothed cost above budget fades the depth to 0 (no step), suspends, then fades back in.
  const M=m.NATIVE_SCINTILLATION_MODEL,f=refinedFixture(),base=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon});let slow=true;
  const clock={t:0,now(){return this.t;}},px=(i,g)=>{if(slow)clock.t+=M.budgetMs+4;return base(i,g);};
  const {context}=fakeContext(px,f.mask),layer=new m.NativeScintillationLayer('refined',clock);layer.prepare(context);
  const seq=[];let now=0;const step=60,maxStep=step/M.fadeMs+1e-9;
  for(let i=0;i<400&&!(seq.length&&seq.at(-1).reason==='frame-budget');i++){now+=step;layer.apply(live(T0*1000+now),now);seq.push({d:layer.depth,g:layer.guard,reason:layer.state.reason});}
  assert.equal(seq.at(-1).reason,'frame-budget','suspends under a sustained over-budget cost');assert.equal(layer.state.budgetBackoffs,1);
  for(let i=1;i<seq.length;i++)assert(seq[i].d<=seq[i-1].d+1e-12&&seq[i-1].d-seq[i].d<=maxStep,'fade-out is gradual: '+seq[i-1].d+' -> '+seq[i].d);
  assert(seq.some(x=>x.d>0&&x.d<1),'passes through intermediate depths');
  slow=false;const back=[];for(let i=0;i<200&&layer.guard!=='on';i++){now+=step;layer.apply(live(T0*1000+now),now);back.push(layer.depth);}
  assert.equal(layer.guard,'on','resumes after the back-off');for(let i=1;i<back.length;i++)assert(back[i]>=back[i-1]-1e-12&&back[i]-back[i-1]<=maxStep,'fade-in is gradual');
  assert.equal(layer.state.reason,null);
 },
 async slowDevice(m){
  // A persistently slow device: suspensions become rarer (exponential back-off), never a periodic blink.
  const M=m.NATIVE_SCINTILLATION_MODEL,f=refinedFixture(),base=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon});
  const clock={t:0,now(){return this.t;}},px=(i,g)=>{clock.t+=M.budgetMs+4;return base(i,g);};
  const {context}=fakeContext(px,f.mask),layer=new m.NativeScintillationLayer('refined',clock);layer.prepare(context);
  const starts=[];let prev='on';for(let now=60;now<=180000;now+=60){layer.apply(live(T0*1000+now),now);if(layer.guard==='suspended'&&prev!=='suspended')starts.push(now);prev=layer.guard;}
  assert(starts.length>=3&&starts.length<=7,'suspensions in 180 s: '+starts.length);
  for(let i=2;i<starts.length;i++)assert(starts[i]-starts[i-1]>starts[i-1]-starts[i-2],'gaps grow: '+starts);
 },
 async purity(m){
  // R0036 contract: diagnostic reads are pure. Reading the producer state the way the hosts' getters and qaState do
  // (shallow copies) changes no scintillation state, phase, gate or plan.
  const f=refinedFixture(),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon}),{puts,context}=fakeContext(px,f.mask);
  const layer=new m.NativeScintillationLayer('refined');layer.prepare(context);for(let i=0;i<6;i++)layer.apply(live(T0*1000+i*60),i*60);
  const snap=()=>JSON.stringify({guard:layer.guard,depth:layer.depth,cost:layer.costEwma,lastAt:layer.lastAt,mod:layer.modulated,apps:layer.state.applications,reason:layer.state.reason,plan:layer.plan&&layer.plan.indices.length,puts:puts.length});
  const before=snap(),plan=layer.plan;
  for(let i=0;i<200;i++){const r={...layer.state,brightest:layer.state.brightest&&{...layer.state.brightest}};assert(r.eligibleStars);}
  assert.equal(snap(),before);assert.equal(layer.plan,plan,'plan identity unchanged');
  // The production getters are copies of state only (source check of both hosts and the qaState row).
  const host=fs.readFileSync(HOST,'utf8'),preview=fs.readFileSync(new URL('../../real-sky/native-preview-host.mjs',import.meta.url),'utf8'),idx=fs.readFileSync(new URL('../../src/native/index.html',import.meta.url),'utf8');
  assert(host.includes("Object.defineProperty(instance,'scintillation',{get(){return scintillation?{...scintillation.state,brightest:scintillation.state.brightest&&{...scintillation.state.brightest}}:null;}});"),'refined getter is a pure copy');
  assert(preview.includes("get scintillation(){return scintillation?{...scintillation.state,brightest:scintillation.state.brightest&&{...scintillation.state.brightest}}:null;}"),'preview getter is a pure copy');
  const ri=idx.indexOf("stars:{owner:'real-sky'"),pa=idx.indexOf('function _starProducerNow(){'),pb=idx.indexOf('function _starSampleNow(');
  assert(ri>=0&&pa>=0&&pb>pa,'purity anchors present (a moved anchor must fail, not pass vacuously)');
  const row=idx.slice(ri,ri+400),prod=idx.slice(pa,pb);assert(row.includes('scintillation')&&prod.includes('scintillation'),'anchored slices contain the reads');
  for(const t of [row,prod])assert(!/\.(apply|prepare|withdraw|restore|write|ensurePlan|guardStep)\(/.test(t),'qaState/debug star reads call no producer method');
 },
 async rectsEquivalent(m){
  // Changed-rectangle writes: the canvas after every application is byte-identical to a full write of the same bytes;
  // drawn rectangles are exactly patch rectangles (never a merged region over the Moon or glass); unchanged -> no draw.
  const f=refinedFixture(),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon});
  const A=fakeContext(px,f.mask),B=fakeContext(px,f.mask);B.context.put=((orig)=>(img,x,y)=>orig(img,x,y))(B.context.put);
  const la=new m.NativeScintillationLayer('refined'),lb=new m.NativeScintillationLayer('refined');la.prepare(A.context);lb.prepare(B.context);
  for(let i=0;i<40;i++){const now=i*60;la.apply(live(T0*1000+now),now);lb.apply(live(T0*1000+now),now);
   const fa=A.puts.length?A.puts.at(-1)[4]:null,fb=B.puts.length?B.puts.at(-1)[4]:null;if(fa&&fb)assert.deepEqual(fa,fb,'frame '+i+' identical to a full write');}
  const rects=new Set(la.plan.rects.map(r=>r.join()));const disc={cx:10,cy:10,r:5.5};
  for(const p of A.puts)for(const r of p[5]||[]){assert(rects.has(r.join()),'drawn rectangle is a patch rectangle');const [x,y,w,h]=r;
   for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++)assert(Math.hypot(xx+.5-disc.cx,yy+.5-disc.cy)>=disc.r,'no drawn pixel in the Moon disc');}
  const n=A.puts.length;la.apply(live(T0*1000+40*60),40*60);la.apply(live(T0*1000+40*60),41*60);assert(A.puts.length<=n+1,'identical bytes: no further draw');
 },
 async aperiodic(m){
  // No repeating pattern: |autocorrelation| < 0.2 for every lag 5-300 s (the four-line series reached 0.89).
  for(const id of ['hyg:0','hyg:7083','hyg:3413']){const N=6000,x=[];for(let i=0;i<N;i++)x.push(m.scintillationSeries(id,T0+i*.1));
   const mu=x.reduce((a,b)=>a+b)/N,v=x.reduce((a,b)=>a+(b-mu)**2,0);
   for(let L=50;L<3000;L+=7){let c=0;for(let i=0;i+L<N;i++)c+=(x[i]-mu)*(x[i+L]-mu);assert(Math.abs(c/v)<.2,id+' lag '+L/10+' s: '+(c/v).toFixed(3));}}
 },
 async carry(m){
  // A star modulated on the previous publication that is no longer eligible on the next one (cloud, Moon limb,
  // twilight) gets its patch rewritten from the new content at gain 1 - never a stale modulated patch.
  const f=refinedFixture(),px=m.refined(f.raster,{mask:f.mask,rows:ROWS,cloudRGBA:f.cloud,moonRGBA:f.moon}),shown=displayed(f);
  const {puts,context}=fakeContext(px,f.mask),layer=new m.NativeScintillationLayer('refined');layer.prepare(context);
  for(let i=0;i<8;i++)layer.apply(live(T0*1000+i*50),i*50);
  const C=layer.plan.stars.find(s=>s.id==='hyg:C');assert(C&&layer.modulated);
  layer.prepare({...context,sources:STARS.filter(s=>s.id!=='hyg:C')});const before=puts.length;layer.apply(live(T0*1000+400),400);
  const [x0,y0,w,h]=C.rect;const writes=puts.slice(before).filter(([x,y,ww,hh])=>x<=x0&&y<=y0&&x+ww>=x0+w&&y+hh>=y0+h);assert(writes.length>0,'old patch rewritten');
  for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){const p=y*W+x;for(let k=0;k<3;k++)assert.equal(writes.at(-1)[4][4*p+k],shown[4*p+k]);}
 },
 async restore(m){
  const f=refinedFixture(),r=runLayer(m,f,{steps:6}),shown=displayed(f);assert(r.layer.restore());
  const last=r.puts.at(-1)[4];for(const j of r.layer.plan.indices)for(let k=0;k<3;k++)assert.equal(last[4*j+k],shown[4*j+k]);
  // Gate turning off after modulation restores the unmodulated bytes once.
  const s=runLayer(m,f,{steps:6}),before=s.puts.length;s.layer.apply({...live(T0*1000+5000),reducedMotion:true},1300);
  assert.equal(s.puts.length>before,true);const back=s.puts.at(-1)[4];for(const j of s.layer.plan.indices)for(let k=0;k<3;k++)assert.equal(back[4*j+k],shown[4*j+k]);
  assert.equal(s.layer.state.active,false);
 },
};
const refined=loadRefined(refinedSource);
const realModule={...real,refined};

test('ES35-i-01 gating table: reduced motion, paused, frozen/accelerated clock, cadence, horizon, catalogue, Moon disc, detectability',()=>D.gating(realModule));
test('ES35-i-01 positive: a live clear-night layer modulates exactly the eligible stars',()=>D.positive(realModule));
test('ES35-i-01 daylight/undetectable stars are never modulated',()=>D.daylight(realModule));
test('ES35-i-02 determinism: same id and time give the same factor; seeds differ per star',()=>D.determinism(realModule));
test('ES35-i-02 zero mean over 60 s and the declared bound (|f-1| <= 0.3)',()=>D.meanAndBound(realModule));
test('ES35-i-02 amplitude constants (owner licence 2026-11-30): .08 / .20 / .3, saturation below .20, factor in [0.7, 1.3]',()=>D.amplitude(realModule));
test('ES35-i-02 amplitude and empirical variance increase toward the horizon; zero at and below it',()=>D.horizon(realModule));
test('ES35-i-03 cadence: 100/101 ms boundary, irregular timing, pause and UTC resume',()=>D.cadence(realModule));
test('carried rectangles retire after restore and do not accumulate across publications',()=>D.carryLifetime(realModule));
test('carry is bounded to the previous publication and retires after restore',()=>D.carryBounded(realModule));
test('a failed first canvas write is still restored',()=>D.partialWrite(realModule));
test('an isolated refused interval holds; sustained refusal restores base once; resumption',()=>D.refusalHold(realModule));
test('host driver: same-turn publication modulation, gate before plan, failure latch and repaint',()=>D.driver(realModule));
test('a patch whose corner reaches the presented disc is excluded',()=>D.patchDisc(realModule));
test('a persistent drawing failure costs a bounded number of repaints and re-arms on a new scene',()=>D.persistentFailure(realModule));
test('hosts run the driver at their publication sites and never clear the sky on a scintillation failure',()=>{
 const preview=fs.readFileSync(new URL('../../real-sky/native-preview-host.mjs',import.meta.url),'utf8');
 for(const [name,src,site] of [['refined',refinedSource,'function publishComposition('],['preview',preview,'function publishPreview(']]){
  const at=src.indexOf(site),body=src.slice(at,src.indexOf('\n }\n',at));
  assert(at>0&&/scintillationDriver\?\.published\(/.test(body),name+' publication runs the driver in the same turn');
  assert(!/scintillation restore failure/.test(src),name+' host never clears the sky for a scintillation failure');
 }
});
test('a fault before a successor plan reports unresolved carry (the host repaints)',()=>D.beforePlanFault(realModule));
test('refined pixels at gain 1 are byte-identical to the composed display (with and without cloud)',()=>D.exactRefined(realModule));
test('ES35-i-04 Moon opacity: no star light inside the opaque calendar disc at any phase or gain',()=>D.moon(realModule));
test('ineligible stars keep their exact displayed bytes',()=>D.ineligibleUntouched(realModule));
test('stars below the foreground rows scintillate through the raw-frame tail',()=>D.tail(realModule));
test('restore/withdrawal returns every patch to unmodulated bytes',()=>D.restore(realModule));
test('frame-budget guard: hysteresis fades the depth out and in without a step, suspending only while over budget',()=>D.budget(realModule));
test('frame-budget guard on a persistently slow device: back-off grows, no periodic blinking',()=>D.slowDevice(realModule));
test('aperiodic series: no repeating pattern over 5-300 s lags',()=>D.aperiodic(realModule));
test('changed-rectangle writes are byte-identical to full writes, draw only patch rectangles, and nothing when unchanged',()=>D.rectsEquivalent(realModule));
test('R0036 purity: diagnostic reads of the producer change no state, phase, gate or plan',()=>D.purity(realModule));
test('presented Moon disc (also device-resolution Moon) and frosted glass exclude stars',()=>D.presented(realModule));
test('a superseded plan modulated patches are rewritten unmodulated (no stale twinkle after a transition)',()=>D.carry(realModule));

test('preview pixels at gain 1 are byte-identical and keep the Moon disc gain-independent; same ids as refined',()=>{
 const width=325,height=530,rows=180,E2=12,background=new Uint8ClampedArray(width*height*4);
 for(let i=0;i<background.length;i+=4){background[i]=18;background[i+1]=22;background[i+2]=40;background[i+3]=255;}
 const stars={linear:new Float64Array(width*height*3),diagnostics:{drawn:3},sources:[{id:'hyg:A',properName:'A',vmag:1,x:100.3,y:60.4,altDeg:40},{id:'hyg:B',vmag:.5,x:200.2,y:50.1,altDeg:50},{id:'hyg:C',vmag:2,x:150.5,y:400.5,altDeg:10}]};
 psf(stars.linear,width,height,stars.sources.map(s=>({...s,peak:.06})));
 const preview=joinNativeStarPreview({raster:{effectiveExposure:E2,physicalState:{}},diagnostics:{}},background,stars);
 assert.deepEqual(starModule.nativeStarPreviewSources(preview).map(s=>s.id),['hyg:A','hyg:B','hyg:C']);
 const mask=new Float64Array(width*rows),moon=new Uint8ClampedArray(width*rows*4),cloud=new Uint8ClampedArray(width*rows*4);
 for(let y=0;y<rows;y++)for(let x=0;x<width;x++){const p=y*width+x,r=Math.hypot(x+.5-200,y+.5-50);mask[p]=r<20?0:r<21?r-20:1;if(r<21)moon.set([140,140,130,255],4*p);if(x<60)cloud.set([210,210,215,120],4*p);}
 const shown=new Uint8ClampedArray(preview.rgba);shown.set(nativeCloudDisplayFrame(nativeStarPreviewRegion(preview,mask,rows),cloud,moon),0);
 const px=starModule.nativeStarPreviewScintillationPixels(preview,{mask,rows,cloudRGBA:cloud,moonRGBA:moon});
 assert.deepEqual(px(all(width*height),new Float64Array(width*height).fill(1)),shown);
 const disc=[];for(let p=0;p<width*rows;p++)if(mask[p]===0)disc.push(p);
 for(const g of [0,.75,1.25,2]){const b=px(Int32Array.from(disc),new Float64Array(disc.length).fill(g));disc.forEach((p,j)=>{for(let k=0;k<3;k++)assert.equal(b[4*j+k],shown[4*p+k]);});}
 const plan=real.planScintillationPatches(starModule.nativeStarPreviewSources(preview),{mask,maskRows:rows,width,height});
 assert.deepEqual(plan.stars.map(s=>s.id).sort(),['hyg:A','hyg:C'],'disc star B excluded; same ids as the refined layer');
 const A=Math.floor(60.4)*width+100;let changed=0;for(let i=0;i<40;i++){const g=real.stellarScintillationFactor('hyg:A',T0+i*.05,40);const b=px(Int32Array.of(A),Float64Array.of(g));if(b[0]!==shown[4*A])changed++;}
 assert(changed>0,'the preview star centre responds to its gain');
});

test('CP9-F007 preserved: the worker contract keeps strength 0 and the vendored factor stays exactly 1',()=>{
 const job=nativeJob({utcMs:T0*1000,lat:24.47,lon:39.61,heightM:0,generation:0,sceneIdentity:'native',weather:null,lp:0,reducedMotion:false,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0}},true);
 assert.deepEqual(job.options.scintillation,{strength:0});
 for(const t of [0,.05,4])assert.equal(vendoredFactor('hyg:1',T0+t,20,{...job.options.scintillation,reducedMotion:false}),1);
 assert(!/from '\.\/core\//.test(scintSource),'the presentation producer imports nothing from the copied core');
});

// ---- mutation controls (in-memory; never written to disk) ----
// Extracted-host mutants must fail at an unchanged behavioral assertion, not an
// upstream radiance/constructor failure or an unrelated setup assertion.
const hostMutationSource=fs.readFileSync(new URL(import.meta.url),'utf8');
const hostMutationPredicates={"moon":["assert.equal(data[4*p+k],shown[4*p+k],'disc pixel '+p+' unchanged');","assert.equal(b[4*j+k],shown[4*p+k]);"],"exactRefined":["assert.deepEqual(px(all(W*H),new Float64Array(W*H).fill(1)),displayed(f),'gain 1 reproduces the displayed refined bytes (clouds '+clouds+')');"],"tail":["assert(new Set(r.puts.map(x=>x[4][4*p])).size>2,'a star below the foreground rows also scintillates');"]};
function hostMutationStackAt(frame,sourceURL,line,column){
 const url=new URL(sourceURL);if(url.protocol!=='file:')return false;
 const windows=!!url.hostname||/^\/[A-Za-z]:\//.test(url.pathname);
 const native=hostMutationFilePath(url,{windows}),origins=[url.href,native];
 if(windows)origins.push(native.replaceAll('\\','/'));
 const text=frame.trim();return origins.some(origin=>{
  const location=origin+':'+line+':'+column;
  if(text==='at '+location)return true;
  const suffix=' ('+location+')';
  return text.endsWith(suffix)&&/^at [^()\r\n]+$/.test(text.slice(0,-suffix.length));
 });
}
function isHostMutationAssertion(kill,error){
 const predicates=hostMutationPredicates[kill];
 if(!predicates||error?.code!=='ERR_ASSERTION'||typeof error.stack!=='string')return false;
 const method=D[kill].toString(),owner=hostMutationSource.indexOf(method);
 if(owner<0||hostMutationSource.indexOf(method,owner+method.length)>=0)return false;
 const firstFrame=error.stack.split('\n').find(line=>/^\s+at\s/.test(line));
 if(!firstFrame)return false;
 return predicates.some(predicate=>{
  const at=method.indexOf(predicate);if(at<0||method.indexOf(predicate,at+predicate.length)>=0)return false;
  const offset=owner+at+(predicate.startsWith('assert.')?'assert.'.length:0);
  const line=hostMutationSource.slice(0,offset).split('\n').length,column=offset-hostMutationSource.lastIndexOf('\n',offset);
  return hostMutationStackAt(firstFrame,import.meta.url,line,column);
 });
}
const mutants=[
 // [name, file, from, to, killing discriminator]
 ['ignores reduced motion','scint',"if(reducedMotion!==false)return 'reduced-motion';",'','gating'],
 ['ignores the frozen/accelerated clock','scint',"if(timeScale!==1)return 'clock-not-real-time';",'','gating'],
 ['admits cadence above 100 ms','scint','maxCadenceMs:100','maxCadenceMs:101','cadence'],
 ['drops the Moon-disc star gate','scint',"if(!(moonMask>=1))return 'moon-disc';",'','moon'],
 ['drops the detectability gate','scint',"if(!(contrastCodes>=scintModel.contrastCodes))return 'undetectable';",'','daylight'],
 ['modulates outside the calendar mask','host','base[3*h+k]=sky[i]+(stellar[i]*g+diffuseGain*(diffuse?.[i]??0))*m;gas[3*h+k]=sky[i];','base[3*h+k]=sky[i]+(stellar[i]*g+diffuseGain*(diffuse?.[i]??0))*m+Math.max(0,g-1)*stellar[i]*(1-m);gas[3*h+k]=sky[i]+Math.max(0,g-1)*stellar[i]*(1-m);','moon'],
 ['amplitude grows with altitude','scint','return 1/(Math.sin(h*scintDeg)+','return 1/(Math.cos(h*scintDeg)+','horizon'],
 ['saturation raised and clamp removed','scint','return Math.max(1-scintModel.bound,Math.min(1+scintModel.bound,f));','return 1+(f-1)*2;','meanAndBound'],
 ['biased series (nonzero mean)','scint','return s*Math.sqrt(2/scintModel.modes);','return s*Math.sqrt(2/scintModel.modes)+.3;','meanAndBound'],
 ['earlier restrained amplitude (2 % / 10 %)','scint','zenithRms:.08,saturationRms:.20','zenithRms:.02,saturationRms:.10','amplitude'],
 ['nondeterministic phase','scint','phase:2*Math.PI*next()','phase:2*Math.PI*Math.random()','determinism'],
 ['tail ignores the gain','host','tail[3*t+k]=raw[i]+(g-1)*stellar[i];','tail[3*t+k]=raw[i];','tail'],
 ['modulates ineligible owners','scint','o>=0&&plan.eligibleOwner[o]?factors[o]:1','o>=0?(factors[o]===1?1.25:factors[o]):1','ineligibleUntouched'],
 ['gain-1 base not reproduced (stellar double-counted)','host','base[3*h+k]=sky[i]+(stellar[i]*g+diffuseGain*(diffuse?.[i]??0))*m;','base[3*h+k]=sky[i]+(stellar[i]*g+stellar[i]*.02+diffuseGain*(diffuse?.[i]??0))*m;','exactRefined'],
 ['restore leaves modulated bytes','scint','this.write(plan.base);this.modulated=false;return true;','this.modulated=false;return true;','restore'],
 ['ignores the presented disc','scint','disc&&scintRectCircleDistance(rect,disc)<disc.r+1.5?0:1','1','presented'],
 ['centre-distance disc test (patch corner can touch the disc)','scint','disc&&scintRectCircleDistance(rect,disc)<disc.r+1.5?0:1','disc&&Math.hypot(s.x-disc.cx,s.y-disc.cy)<disc.r+5+1.5?0:1','patchDisc'],
 ['isolated refusal snaps to base','scint','if(this.refusals<2&&this.modulated','if(this.refusals<1&&this.modulated','refusalHold'],
 ['sustained refusal never restores','scint','if(this.refusals<2&&this.modulated','if(this.modulated','refusalHold'],
 ['publication not modulated in the same turn','scint','const ok=this.run(snapshot,now,true);','const ok=true;','driver'],
 ['republish counts as a cadence sample','scint','if(!republish){cadenceMs=this.lastAt==null','if(true){cadenceMs=this.lastAt==null','driver'],
 ['frame gate evaluated after prepare','scint','if(gate&&!L.holdsCanvasBytes()){L.idle(gate);return true;}','','driver'],
 ['failure restores the previous plan','scint',"const reason='error: '+String(e?.message??e),dirty=L.holdsCanvasBytes();","const reason='error: '+String(e?.message??e),dirty=L.holdsCanvasBytes();try{L.restore();}catch{}",'driver'],
 ['persistent failure never disabled (unbounded repaints)','scint','if(++this.failures>=3)this.disabled=','if(++this.failures>=Infinity)this.disabled=','persistentFailure'],
 ['repaint publication clears the latch','scint','if(this.awaitRepaint){this.awaitRepaint=false;return false;}','if(this.awaitRepaint){this.awaitRepaint=false;}','persistentFailure'],
 ['failure retried every tick','scint','if(this.latched)return false;','','driver'],
 ['error report never cleared','scint','if(ok&&latched)this.host.report(null);','','driver'],
 ['ignores frosted glass','scint',"if(underGlass)return 'under-glass';",'','presented'],
 ['ignores the settings overlay','scint',"if(overlay===true)return 'settings-overlay';",'','gating'],
 ['frame-budget guard removed','scint',"if(this.costEwma>m.budgetMs)this.guard='fading-out';else if(this.stableSince","if(false)this.guard='fading-out';else if(this.stableSince",'budget'],
 ['hard suspend without a fade','scint','this.depth=Math.max(0,this.depth-dt/m.fadeMs)','this.depth=0','budget'],
 ['no exponential back-off','scint','this.backoff=Math.min(2*this.backoff,m.backoffMaxMs)','this.backoff=this.backoff','slowDevice'],
 ['skips a changed rectangle','scint','this.context.put(image,x,y,changed);','this.context.put(image,x,y,changed.slice(1));','rectsEquivalent'],
 ['writes against a stale reference','scint','plan.written=Uint8ClampedArray.from(bytes);','plan.written??=Uint8ClampedArray.from(bytes);','rectsEquivalent'],
 ['merges rectangles into one region (over the Moon)','scint','this.context.put(image,x,y,changed);','this.context.put(image,x,y,[[x,y,image.width,image.height]]);','rectsEquivalent'],
 ['periodic series (no phase wander)','scint','+scintModel.wanderRad*scintillationWander(m.seed,m.k,tSeconds)','','aperiodic'],
 ['drops the carried patches of a superseded plan','scint','else if(this.plan&&this.modulated)this.carry=this.plan.activeRects;','','carry'],
 ['re-carries rectangles a plan was itself carrying','scint','else if(this.plan&&this.modulated)this.carry=this.plan.activeRects;','else if(this.plan&&this.modulated)this.carry=this.plan.rects;','carryBounded'],
 ['carries restored rectangles','scint','else if(this.plan&&this.modulated)this.carry=this.plan.activeRects;','else if(this.plan)this.carry=this.plan.activeRects;','carryBounded'],
 ['forgets a failed canvas write','scint','plan.writePending=true;','','partialWrite'],
 ['mistakes unplanned carry for a safe restore','scint',"if(!plan&&this.carry?.length)throw Error('unresolved scintillation carry without a restore plan');",'','beforePlanFault'],
];
for(const [name,file,from,to,kill] of mutants)test('R0035 mutant killed by '+kill+': '+name,async()=>{
 const src=file==='scint'?scintSource:refinedSource;assert.equal(src.split(from).length,2,'one declared mutation location: '+from);
 const mutated=src.replace(from,to),m=file==='scint'?{...(await loadScint(mutated)),refined}:{...real,refined:loadRefined(mutated)};
 if(file==='host')await assert.rejects(()=>D[kill](m),error=>isHostMutationAssertion(kill,error),'host mutant must reach its original '+kill+' pixel assertion');
 else await assert.rejects(()=>D[kill](m),'mutant survives '+kill);
 // Its discriminator is green on the real module.
 await D[kill](realModule);
});


// Permanent discrimination regressions for the observed generic-rejection false kill.
test('R0035 host mutation classifier refuses the nonphysical signed-leak RangeError',async()=>{
 const anchor='base[3*h+k]=sky[i]+(stellar[i]*g+diffuseGain*(diffuse?.[i]??0))*m;gas[3*h+k]=sky[i];';
 const invalid='base[3*h+k]=sky[i]+(stellar[i]+diffuseGain*(diffuse?.[i]??0))*m+(g-1)*stellar[i];gas[3*h+k]=sky[i];';
 assert.equal(refinedSource.split(anchor).length,2,'exact signed-leak refusal input');
 const m={...real,refined:loadRefined(refinedSource.replace(anchor,invalid))};let observed;
 try{await D.moon(m);}catch(error){observed=error;}
 assert(observed instanceof RangeError);assert.equal(observed.message,'Nonphysical native base channel');
 assert.equal(isHostMutationAssertion('moon',observed),false,'a radiance guard rejection is not a Moon pixel assertion');
});
test('R0035 host mutation classifier refuses unrelated assertion failures',()=>{
 let observed;try{assert.equal(0,1,'deliberate unrelated setup assertion');}catch(error){observed=error;}
 assert.equal(observed?.code,'ERR_ASSERTION');
 for(const kill of ['moon','tail','exactRefined'])assert.equal(isHostMutationAssertion(kill,observed),false,'an assertion outside the original '+kill+' pixel predicate is not a kill');
});
