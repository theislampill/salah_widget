'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const A=require('../tools/qa/r003b_s1_analysis.cjs');
const vm=require('node:vm');
const file=path.resolve(__dirname,'../tools/qa/r003b_s1_capture.cjs');
const K=fs.existsSync(file)?require(file):{};
function need(name){assert.equal(typeof K[name],'function',name+' acquisition not implemented');return K[name];}
// A boundary double supplies fixed screenshot bytes and two state reads. It is
// only an acquisition transaction control, never a browser rendering observation.
function subject(t,{race=false,missing=false}={}){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'s1-acquire-'));
  t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const png=A.encodePng({width:8,height:8,data:new Uint8Array(8*8*4).fill(20)}),url='data:image/png;base64,'+png.toString('base64');
  let reads=0;
  const one={stage:'preview',publication:'job',clock:12,nativeNow:20,hashes:{preview:'abc',refined:'def'},urls:{preview:url,refined:url,cloud:url},cardHost:[0,0,8,8],dpr:1};
  return {root,subject:{
    identity:{commit:'a'.repeat(40),tree:'b'.repeat(40),runtimeDigest:'c'.repeat(64)},role:'baseline',
    browser:{version:()=> 'control-only'},host:{kind:'boundary-test'},
    page:{screenshot:async()=>png,viewportSize:()=>({width:8,height:8})},
    frame:{frameElement:async()=>({boundingBox:async()=>({x:0,y:0})}),evaluate:async()=>{
      const r=structuredClone(one);
      if(reads++&&race){r.stage='refined';r.publication='other';}
      if(missing)delete r.urls.cloud;
      return r;
    }}
  }};
}
test('acquisition archives raw images and both state reads before returning a synchronized record',async t=>{const p=subject(t),r=await need('captureRecord')({subject:p.subject,outputDir:p.root,stem:'sample',meta:{role:'baseline',engine:'chromium',scene:'owner',weather:'clear',cell:'one',variant:'base'},stage:'preview'});assert.equal(r.synchronized,true);for(const k of ['host','preview','refined','cloud'])assert.ok(A.verifyArtifact(p.root,r.artifacts[k]).length>0);assert.equal(r.before.publication,'job');assert.equal(r.after.publication,'job');assert.ok(fs.existsSync(path.join(p.root,'sample.json')));});
test('a screenshot straddling handoff retains a failure record instead of relabelling the pixels',async t=>{const p=subject(t,{race:true}),r=await need('captureRecord')({subject:p.subject,outputDir:p.root,stem:'race',meta:{role:'baseline',engine:'chromium',scene:'owner',weather:'clear',cell:'one',variant:'base'},stage:'preview'});assert.equal(r.synchronized,false);assert.equal(r.meta.stage,'preview');assert.equal(r.after.stage,'refined');assert.ok(fs.existsSync(path.join(p.root,'race-host.png')));});
test('missing raw layer is a retained acquisition failure, never an empty successful image',async t=>{const p=subject(t,{missing:true});await assert.rejects(()=>need('captureRecord')({subject:p.subject,outputDir:p.root,stem:'missing',meta:{role:'baseline',engine:'chromium',scene:'owner',weather:'clear',cell:'one',variant:'base'},stage:'preview'}),/cloud/);assert.ok(fs.existsSync(path.join(p.root,'missing-failure.json')));});
test('rain-origin observation reads the actual drop owner and excludes animated transform displacement',()=>{
  const parent={getBoundingClientRect:()=>({left:10,top:20,width:100,height:200})};
  const drop={parentElement:parent,getBoundingClientRect:()=>({left:35,top:120,width:1.5,height:14})};
  const context={window:{},devicePixelRatio:1,performance:{now:()=>1},Date,document:{querySelector:()=>null,querySelectorAll:s=>s==='.wfx .drop'?[drop]:[],getElementById:()=>null,visibilityState:'visible'},getComputedStyle:()=>({left:'25px',top:'38px',opacity:'0.7',display:'block',visibility:'visible'})};
  const observation=vm.runInNewContext('('+need('stateRead').toString()+')({offset:[3,4],selectors:[]})',context);
  assert.equal(observation.rain.length,1);assert.deepEqual([...observation.rain[0].origin],[38,62]);assert.equal(observation.rain[0].rect[1],124);
});
test('registration acquisition archives measured positional calibrations without embedding raw arrays in metadata',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'s1-position-calibration-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const data=new Uint8Array(80*80*4);for(let y=0;y<80;y++)for(let x=0;x<80;x++){const v=Math.round(16+180*Math.exp(-((x-20.25)**2/(2*9**2)+(y-25.75)**2/(2*12**2))));data.set([v,v,v,255],(y*80+x)*4);}
  const png=A.encodePng({width:80,height:80,data}),url='data:image/png;base64,'+png.toString('base64');
  const state={stage:'preview',publication:'calibration-boundary',clock:12,nativeNow:20,dpr:1,hashes:{preview:'stable'},urls:{preview:url,refined:url,cloud:url},layers:{preview:{hostRect:[0,0,80,80],backing:[80,80]}},features:{body:{x:20.25,y:25.75,opacity:1},halo:{x:20.25,y:25.75,opacity:1}}};
  const subject={identity:{commit:'a'.repeat(40),tree:'b'.repeat(40),runtimeDigest:'c'.repeat(64)},role:'baseline',browser:{version:()=> 'boundary-only'},host:{kind:'boundary-test'},page:{screenshot:async()=>png,viewportSize:()=>({width:80,height:80})},frame:{frameElement:async()=>({boundingBox:async()=>({x:0,y:0})}),evaluate:async()=>structuredClone(state)}};
  const record=await need('collectS1Registration')({subject,outputDir:root,stem:'registration',meta:{role:'baseline',engine:'chromium',scene:'owner',weather:'clear',cell:'calibration'},requiredFeatures:['sun'],moonFrameCount:0,stage:'preview'});
  const cal=record.features.sun.calibration;assert.ok(cal?.valid,'missing measured position calibration');assert.equal(cal.cases.length,16);
  for(const c of cal.cases){const pixels=A.decodePng(A.verifyArtifact(root,c.artifact));assert.equal(pixels.width,80);assert.ok(Number.isFinite(c.observed.x)&&Number.isFinite(c.observed.y));assert.equal(c.image,undefined);}
  assert.equal(new Set(cal.cases.map(c=>c.truth.x)).size,4);assert.equal(new Set(cal.cases.map(c=>c.truth.y)).size,4);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root,'registration.json'),'utf8')).features.sun.calibration.cases[0].image,undefined);
});
