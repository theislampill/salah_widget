// Diagnostic-only contract. Pinned main raster hashes are observations, not a
// colour-quality verdict. VM doubles replace DOM/publication, never the sky owner.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {createHash} from 'node:crypto';
import * as contract from '../../real-sky/native-contract.mjs';
import * as display from '../../real-sky/native-preview.mjs';
import {prepareNativeFirstPaint} from '../../real-sky/native-first-paint.mjs';
import {physicalSkyState} from '../../real-sky/core/src/sky-state.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';

const read=p=>fs.readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const fixture=JSON.parse(read('tests/fixtures/twilight-chroma-main.json'));
const witness=fixture.rows.find(r=>r.name==='twilight-preview').snapshot;
const hash=a=>createHash('sha256').update(Buffer.from(a.buffer,a.byteOffset,a.byteLength)).digest('hex');
const bytes=a=>Buffer.from(a.buffer,a.byteOffset,a.byteLength);
const flags=['A:0.05','A:0.1','A:0.2','B','C:0.05','C:0.1','C:0.2'];
const invalid=['','A','A:0','A:-.1','A:NaN','C:Infinity','C:1e999','C:1e-999','A:0x10','A:0.1:more','B:0.1','b','D:0.1'];
function raw(snapshot,grid=[41,67]){
 const job=contract.nativeJob(snapshot,true),state=physicalSkyState(job.observer),f=display.nativeAtmosphereFields(state,job.options.atmosphere,job.options.view,job.options.diffuse.residualNight,...grid),b=f.background;
 return {job,raster:{width:325,height:530,linear:b,backgroundLinear:b,skyBackgroundLinear:b,solarAerosolLinear:f.solarAerosolLinear,solarBackgroundLinear:f.solarBackgroundLinear,lunarBackgroundLinear:f.lunarBackgroundLinear,twilightDisplay:f.twilightDisplay,stellarLinear:new Float64Array(b.length),effectiveExposure:24/(1+24*f.mean/.5),nominalExposure:24,physicalState:state,atmosphere:job.options.atmosphere,meanBackgroundY:f.mean}};
}

test('absent override preserves pinned main floating rasters and encoded pixels in fixed day/twilight/night scenes',()=>{
 assert.equal(fixture.sourceCommit,'004339e4741a4478c49dc963489f4ad50f3cf20d');
 for(const row of fixture.rows){
  const f=row.grid?raw(row.snapshot,row.grid):null;
  const r=f?display.nativeSkyPresentation(f.raster,f.job.options.view):display.renderNativeBackgroundPreview(row.snapshot).raster;
  assert.equal(hash(r.linear),row.linearSha256,row.name+' floating RGB');
  assert.equal(hash(r.skyBackgroundLinear),row.skySha256,row.name+' floating sky');
  assert.equal(hash(encodeNativeFrame(r.linear,r.effectiveExposure)),row.encodedSha256,row.name+' encoded pixels');
 }
});
test('valid finite decimal widths canonicalize and invalid flags keep ordinary frame identity',()=>{
 assert.equal(typeof contract.nativeTwilightChroma,'function');
 assert.deepEqual(contract.nativeTwilightChroma('B'),{arm:'B',width:null,key:'B'});
 for(const arm of ['A','C'])for(const [value,width] of [['.05',.05],['0.10',.1],['2e-1',.2]])
  assert.deepEqual(contract.nativeTwilightChroma(arm+':'+value),{arm,width,key:arm+':'+width});
 const ordinary=contract.nativeIdentity(witness),seen=new Set();
 for(const flag of [null,undefined,...invalid]){
  assert.equal(contract.nativeTwilightChroma(flag),null,String(flag));
  assert.equal(contract.nativeIdentity({...witness,debugTwilightChroma:flag}),ordinary,String(flag));
 }
 for(const flag of flags){const s={...witness,debugTwilightChroma:flag},job=contract.nativeJob(s,true);seen.add(job.native.identity);
  assert.notEqual(job.native.identity,ordinary);assert.equal(job.options.debugTwilightChroma,flag);
  assert.equal(contract.nativeResultCurrent(job,witness),false,'diagnostic frame cannot serve ordinary input');}
 assert.equal(seen.size,flags.length);
 assert.equal(contract.nativeIdentity({...witness,debugTwilightChroma:'A:.1'}),contract.nativeIdentity({...witness,debugTwilightChroma:'A:0.10'}));
});
test('invalid flags fall back to exact ordinary floating and encoded raster bytes',()=>{
 const f=raw(witness),ordinary=display.nativeSkyPresentation(f.raster,f.job.options.view);
 for(const flag of invalid){const r=display.nativeSkyPresentation(f.raster,f.job.options.view,null,flag);
  assert(bytes(r.linear).equals(bytes(ordinary.linear)),flag);assert(bytes(encodeNativeFrame(r.linear,r.effectiveExposure)).equals(bytes(encodeNativeFrame(ordinary.linear,ordinary.effectiveExposure))),flag);}
});
test('each A/B/C arm is reachable through preview and the actual refined accept callback',()=>{
 const f=raw(witness),plain=display.renderNativeBackgroundPreview(witness).raster,hashes=new Set();
 const source=read('real-sky/native-host.mjs'),accept=source.slice(source.indexOf(' function accept('),source.indexOf('\n function failure('));
 for(const flag of flags){
  const snapshot={...witness,debugTwilightChroma:flag},request=contract.nativeJob(snapshot,true),p=display.renderNativeBackgroundPreview(snapshot).raster;
  assert.notEqual(hash(p.linear),hash(plain.linear),flag+' preview reachable');hashes.add(hash(p.linear));
  const expected=display.nativeSkyPresentation(f.raster,request.options.view,null,flag);
  const s={snapshot:()=>snapshot,lifecycle:{current:()=>true},status:{rejections:0,renders:0},physical:true,host:{capture:()=>({solarAnchor:null})},frame:null,job:null,compose(){},publish(){},nativeAtmosphereFields:display.nativeAtmosphereFields,nativeSkyPresentation:display.nativeSkyPresentation,__result:{status:'ready',raster:f.raster},__request:request};
  vm.runInNewContext(accept+'\naccept(__result,1,__request);',s);
  assert(bytes(s.frame.raster.linear).equals(bytes(expected.linear)),flag+' refined propagation');
  assert.equal(p.displayPresentation.twilightChroma.diagnostic.key,flag);
 }
 assert.equal(hashes.size,flags.length,'all widths and arms remain separately observable');
});
test('operator preserves the non-warm side, projects B to the ratio plane, and reaches the specified A/C endpoints',()=>{
 assert.equal(typeof display.nativeTwilightChromaDelta,'function');
 const white=[1,1,1],Y=s=>.2126*s[0]+.7152*s[1]+.0722*s[2];
 for(const flag of flags){const d=contract.nativeTwilightChroma(flag);
  for(const s of [[0,0,0],[.5,1,1],[1,.5,1]])assert.equal(display.nativeTwilightChromaDelta(s,white,.7,d),null,flag+' q<=0');
  for(const s of [[1.01,1,1],[2,.5,.5]]){const correction=display.nativeTwilightChromaDelta(s,white,1,d),out=s.map((v,i)=>v+correction[i]);
   assert(out.every(v=>Number.isFinite(v)&&v>=0));assert(Math.abs(Y(out)-Y(s))<2e-15,flag+' luminance');
   if(d.arm==='B'){assert(Math.abs(out[0]-out[2])<2e-15);assert.equal(out[1],s[1]);}
   else if(s[0]===2)for(const v of out)assert(Math.abs(v-Y(s))<2e-15,flag+' q>=width');
  }
 }
});
test('the interior transition uses cubic smoothstep and existing fractional beta for every arm',()=>{
 // Independent decimal evaluation at s=(1.1,1,1), Y=1.02126, width=.2, beta=.4.
 const expected={'A:0.2':[-.01525632190220466,.004119245664730392,.004119245664730392],B:[-.010140449438202246,0,.029859550561797753],'C:0.2':[-.020484847259182502,.004119245664730392,.0195151527408175]};
 for(const [flag,want] of Object.entries(expected)){
  const delta=display.nativeTwilightChromaDelta([1.1,1,1],[1,1,1],.4,contract.nativeTwilightChroma(flag));
  for(let k=0;k<3;k++)assert(Math.abs(delta[k]-want[k])<2e-15,flag+' channel '+k);
 }
});
test('ordinary-clock first paint reads the fragment diagnostic before its first atmospheric pixels',()=>{
 const restore=Object.fromEntries(['window','document','location','matchMedia','ImageData','devicePixelRatio'].map(k=>[k,globalThis[k]])),now=Date.now;
 try{
  Date.now=()=>witness.utcMs;globalThis.devicePixelRatio=1;globalThis.matchMedia=()=>({matches:false});
  globalThis.ImageData=class{constructor(data){this.data=data;}};
  globalThis.document={head:{append(){}},createElement:tag=>tag==='canvas'?{getContext:()=>({putImageData(){}}),toDataURL:()=> 'data:image/png;test'}:{}};
  for(const flag of [null,'A:0.1','B','C:0.1','A:0']){
   globalThis.window={SalahConfig:{resolve:()=>({cfg:{lat:40,lon:-75,tz:'UTC',units:'c'}})},SalahMoonHead:{compose:()=>({visible:false}),backgroundRule:()=>''}};
   globalThis.location={hash:flag===null?'#lat=40&lon=-75':'#lat=40&lon=-75&debugTwilightChroma='+flag};prepareNativeFirstPaint();
   const first=window.SalahFirstPaint;assert(first?.value,first?.error);
   const expected=display.renderNativeBackgroundPreview({...first.snapshot,debugTwilightChroma:flag}).raster;
   assert(bytes(first.value.raster.linear).equals(bytes(expected.linear)),flag+' first paint propagation');
   if(flags.includes(flag))assert.equal(first.value.raster.displayPresentation.twilightChroma.diagnostic?.key,flag);
  }
 }finally{Date.now=now;for(const [k,v] of Object.entries(restore))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
});
test('host capture and qaState report admitted diagnostics; invalid flags are inert, with pure repeated reads',()=>{
 const source=read('real-sky/native-host-hooks.js');
 for(const flag of [null,...flags,...invalid]){
  const original={cache:{simulated:false,overrides:[],inertOverrides:[]}},s={q:new URLSearchParams(flag===null?'':'debugTwilightChroma='+flag),window:{qaState:()=>original,SalahParseTwilightChroma:contract.nativeTwilightChroma},simulationReady:()=>true,skySceneIdentity:()=>witness.sceneIdentity,selectedWeather:()=>null,$:()=>null,simNow:()=>witness.utcMs,lat:40,lon:-75,_runtimeGeneration:1,tz:'UTC',TIMESCALE:1,units:'c',LPOLL:0,isMotionReduced:()=>false,document:{hidden:false},today:null,_pbrFailed:false};
  vm.runInNewContext(source,s);const captured=s.window.SalahNativeSkyHost.capture(false);
  assert.equal(captured.debugTwilightChroma,flag);
  for(let i=0;i<3;i++){const cache=s.window.qaState().cache,valid=flags.includes(flag);
   assert.equal(cache.overrides.includes('debugTwilightChroma'),valid,String(flag));assert.equal(cache.simulated,valid,String(flag));
   assert.equal(cache.inertOverrides.includes('debugTwilightChroma'),flag!==null&&!valid,String(flag));}
  assert.deepEqual(original.cache,{simulated:false,overrides:[],inertOverrides:[]},'native QA result is not mutated');
 }
});
