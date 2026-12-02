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
  let observedBeforePersistence=false;
  const record=await need('collectS1Registration')({subject,outputDir:root,stem:'registration',meta:{role:'baseline',engine:'chromium',scene:'owner',weather:'clear',cell:'calibration'},requiredFeatures:['sun'],moonFrameCount:0,stage:'preview',onRegistration:r=>{
    const cal=r.features.sun?.calibration;if(!cal)return;const first=cal.cases[0];assert.equal(fs.existsSync(path.join(root,first.artifact.path)),false);
    assert.equal(A.decodePng(require('../tools/qa/r003b_s1_compare.cjs').readCaptureArtifact(root,cal,first.artifact)).width,80);observedBeforePersistence=true;
  }});assert.equal(observedBeforePersistence,true);
  const cal=record.features.sun.calibration;assert.ok(cal?.valid,'missing measured position calibration');assert.equal(cal.cases.length,16);
  for(const c of cal.cases){const pixels=A.decodePng(A.verifyArtifact(root,c.artifact));assert.equal(pixels.width,80);assert.ok(Number.isFinite(c.observed.x)&&Number.isFinite(c.observed.y));assert.equal(c.image,undefined);}
  assert.equal(new Set(cal.cases.map(c=>c.truth.x)).size,4);assert.equal(new Set(cal.cases.map(c=>c.truth.y)).size,4);
  assert.equal(JSON.parse(fs.readFileSync(path.join(root,'registration.json'),'utf8')).features.sun.calibration.cases[0].image,undefined);
});
test('Moon contribution acquisition exercises the presenter, archives every raw arm, and restores its accepted surface',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'s1-moon-pairs-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const width=40,height=40,count=width*height,original={size:40,extent:1,identity:'boundary-surface',coverage:new Float32Array(count).fill(1),linear:new Float32Array(count*3).fill(.2)};let adopted=original,compositions=0,pixels=new Uint8Array(count*4);
  const canvas={width,height,parentElement:null,getContext:()=>({getImageData:()=>({data:new Uint8ClampedArray(pixels)}),putImageData:value=>{pixels=new Uint8Array(value.data);}}),getBoundingClientRect:()=>({left:0,top:0,width,height}),toDataURL:()=> 'data:image/png;base64,'+A.encodePng({width,height,data:pixels}).toString('base64')};
  const disc={getScreenCTM:()=>({a:1,b:0,c:0,d:1,e:20,f:20}),getAttribute:()=> '12'},instance={};
  const observer={instance,surface:original,frame:{utcMs:123,native:{identity:'boundary-frame'},raster:{width,height,effectiveExposure:1,stellarLinear:new Float64Array(count*3).fill(.2),skyBackgroundLinear:new Float64Array(count*3).fill(.01)}},encode:linear=>{const out=new Uint8ClampedArray(count*4);for(let p=0;p<count;p++){for(let k=0;k<3;k++)out[4*p+k]=Math.round(20+200*linear[3*p+k]);out[4*p+3]=255;}return out;},originalAdopt:s=>{adopted=s;},originalCompose:(f,encode)=>{compositions++;const linear=Float64Array.from(f.raster.stellarLinear,(v,i)=>.01+v*(1-adopted.coverage[Math.floor(i/3)])+adopted.linear[i]);pixels=new Uint8Array(encode(linear,1));}};
  observer.originalCompose(observer.frame,observer.encode);compositions=0;
  let now=0;const context={window:{__r003bMoonObserver:observer,SalahMoonDetail:instance},document:{querySelector:s=>s==='.moon-detail-canvas'?canvas:s==='.moon-mask-disc'?disc:null},performance:{now:()=>now+=1},getComputedStyle:()=>({opacity:'1',mixBlendMode:'normal',visibility:'visible',display:'block'}),btoa:s=>Buffer.from(s,'binary').toString('base64')};
  const probe=vm.runInNewContext('('+need('probeMoonContribution').toString()+')()',context);assert.equal(probe.available,true);assert.equal(compositions,7);assert.equal(adopted,original);assert.equal(probe.input.restored,true);
  const archived=need('archiveMoonProbe')(root,'pair',probe);assert.equal(Object.keys(archived.record.variants).length,7);
  for(const value of Object.values(archived.record.variants)){A.verifyArtifact(root,value.image);assert.equal(A.verifyArtifact(root,value.linear).length,count*3*8);}
  assert.equal(A.moonContribution([archived.frames],{moon:probe.geometry,minimumFrames:1}).verdict,'PASS');
});

// The actual protected presenter, cloud transfer and exact native encoder run
// here with bounded DOM/canvas doubles. This is an offline instrument control.
const read=p=>fs.readFileSync(path.join(__dirname,'..',p),'utf8');
const esm=s=>s.replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'');
const finite=read('real-sky/core/src/astronomy.mjs').split('\n').find(s=>s.startsWith('export function finite(')).slice(7);
const srgb=read('real-sky/core/src/photometry.mjs').split('\n').find(s=>s.startsWith('export function linearToSrgb(')).slice(7);
const enc=esm(read('real-sky/native-encoding.mjs'));
const display=esm(read('real-sky/native-host.mjs').slice(read('real-sky/native-host.mjs').indexOf('let nativeDisplayEncodeCache=null;')).split('/** R0035:')[0]);
const clouds=esm(read('real-sky/native-cloud-transfer.mjs'));
function actualMoonPresenter({translation=0,leak=false,alterPresentedPixel=false,throwComposeAt=null,throwAdoptAt=null}={}){
  let now=0,moonCanvas=null;
  const card={parentElement:null,style:{},offsetWidth:325,offsetHeight:530,clientLeft:0,clientTop:0,classList:{contains:n=>['moon-ready','real-sky-composed'].includes(n)},getBoundingClientRect:()=>({left:0,top:0,width:325,height:530}),querySelector:s=>s==='.sky'?behind:null,prepend:c=>{c.parentElement=card;c.isConnected=true;}};
  const behind={after:c=>{c.previousSibling=behind;c.parentElement=card;c.isConnected=true;}};
  function makeCanvas(){const c={width:300,height:150,style:{},parentElement:null,pixels:null,setAttribute:()=>{},getBoundingClientRect(){return{left:parseFloat(this.style.left)||0,top:parseFloat(this.style.top)||0,width:parseFloat(this.style.width)||this.width,height:parseFloat(this.style.height)||this.height};},toDataURL(){return'data:image/png;base64,'+A.encodePng({width:this.width,height:this.height,data:this.pixels??new Uint8ClampedArray(this.width*this.height*4)}).toString('base64');},remove:()=>{}};const ctx={resetTransform:()=>{},clearRect:()=>{},getImageData:()=>({data:c.pixels??new Uint8ClampedArray(c.width*c.height*4)}),putImageData:im=>{c.pixels=new Uint8ClampedArray(im.data);}};c.getContext=()=>ctx;return c;}
  const matrix=()=>({a:.62,b:0,c:0,d:.62,e:250+translation,f:64+translation});
  const photo={getScreenCTM:matrix,getAttribute:n=>({x:'-48',y:'-48',width:'96',height:'96'})[n]};
  const disc={classList:{contains:n=>n==='mask-on'},getScreenCTM:matrix,getAttribute:()=> '46.08'};
  const sky={getBoundingClientRect:()=>({left:0,top:0,width:325,height:530})};
  const document={documentElement:{dataset:{}},createElement:()=>{const c=makeCanvas();moonCanvas??=c;return c;},querySelector:s=>({'.c':card,'.mphoto':photo,'.moon':{},'.mfeatures':{},'.moon-mask-disc':disc,'.real-sky-canvas':sky,'.real-sky-preview':sky,'.moon-detail-canvas':moonCanvas})[s]??null,getElementById:()=>null};
  const surface={size:64,extent:1.1,identity:'bounded-opaque-surface',coverage:new Float32Array(64*64).fill(1),linear:new Float32Array(64*64*3).fill(.2)};
  const frame={utcMs:123,native:{identity:'bounded-frame'},raster:{width:325,height:530,effectiveExposure:12,stellarLinear:new Float64Array(325*530*3).fill(.005),skyBackgroundLinear:new Float64Array(325*530*3).fill(.001)}};
  const window={SalahMoonRuntime:{surface:()=>surface,presentationUp:1}};window.top=window;
  const context=vm.createContext({window,document,performance:{now:()=>++now},devicePixelRatio:1,getComputedStyle:e=>({opacity:'1',mixBlendMode:'normal',visibility:e.style?.visibility??'visible',display:'block'}),requestAnimationFrame:()=>1,btoa:s=>Buffer.from(s,'binary').toString('base64'),ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height});}},Uint8ClampedArray,Uint8Array,Float64Array,Float32Array,Uint16Array,surface,frame});
  let detail=read('moon/src/moon-detail.mjs');
  if(leak){assert.ok(detail.includes('direct[k]*(1-a)'));detail=detail.replace('direct[k]*(1-a)','direct[k]*(1-a*.9)');}
  vm.runInContext([finite,srgb,enc,display,clouds,detail].join('\n'),context);
  vm.runInContext('('+K.initObservation.toString()+')({holdMs:0});window.SalahMoonDetail=startMoonDetail();window.SalahMoonDetail.adopt(surface);window.SalahMoonDetail.compose(frame,encodeNativeDisplay);',context);
  const before=moonCanvas.toDataURL();
  if(alterPresentedPixel){const p=(Math.floor(moonCanvas.height/2)*moonCanvas.width+Math.floor(moonCanvas.width/2))*4;moonCanvas.pixels[p]+=7;}
  const actuallyPresented=moonCanvas.toDataURL();
  if(throwComposeAt!==null){const observer=window.__r003bMoonObserver,compose=observer.originalCompose;let calls=0;observer.originalCompose=(...args)=>{if(++calls===throwComposeAt)throw Error('controlled actual presenter compose failure');return compose(...args);};}
  if(throwAdoptAt!==null){const observer=window.__r003bMoonObserver,adopt=observer.originalAdopt;let calls=0;observer.originalAdopt=(...args)=>{if(++calls===throwAdoptAt)throw Error('controlled actual presenter adopt failure');return adopt(...args);};}
  const probe=vm.runInContext('('+K.probeMoonContribution.toString()+')()',context);
  if(throwComposeAt===null&&throwAdoptAt===null)assert.equal(probe.available,true,probe.reason);
  const pair=K.decodeMoonProbe(probe);
  for(const [name,v]of Object.entries(probe.variants)){pair[name]=A.decodePng(Buffer.from(v.png.split(',')[1],'base64'));pair.linear[name]=new Float64Array(Uint8Array.from(Buffer.from(v.linearBase64,'base64')).buffer);}
  const measurement=A.moonContribution([pair],{moon:probe.geometry,minimumFrames:1});
  return{pair,probe,translation,leak,alterPresentedPixel,available:probe.available,arms:Object.keys(probe.variants),restored:probe.input.restored,restoresEnteredPixels:moonCanvas.toDataURL()===actuallyPresented,restoresComputedOriginal:moonCanvas.toDataURL()===before,normalMatchesOn:actuallyPresented===probe.variants.on?.png,verdict:measurement.verdict,frame:measurement.frames[0]};
}
test('actual opaque presenter admits certified binary64 area roundoff at integral and fractional placement',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'s1-roundoff-custody-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  for(const translation of [0,.25]){
    const r=actualMoonPresenter({translation});
    assert.equal(r.verdict,'PASS',JSON.stringify(r.frame));
    assert.equal(r.frame.maxStellarCode,0);assert.equal(r.frame.noisyPixels,0);
    assert.equal(r.frame.opacityResponseMissing,0);assert.ok(r.frame.maxChallengeLinear>0);
    assert.ok(r.frame.roundoffAdmittedPixels>0);assert.equal(r.normalMatchesOn,true);
    assert.equal(r.restored,true);assert.equal(r.restoresComputedOriginal,true);
    const archived=K.archiveMoonProbe(root,'translation-'+translation,r.probe),coverage=A.decodePng(A.verifyArtifact(root,archived.record.numerical.coverage));
    assert.equal(coverage.data.length,64*64*4);assert.equal(archived.record.numerical.coverageBase64,undefined);
    const restored={...r.pair,numerical:{...archived.record.numerical,coverageBase64:Buffer.from(coverage.data).toString('base64')}};
    assert.equal(A.moonContribution([restored],{moon:r.pair.moon,minimumFrames:1}).verdict,'PASS');
  }
});
test('actual presenter numerical admission retains a real leak and unresolved subcode or missing provenance',()=>{
  const leak=actualMoonPresenter({leak:true});assert.equal(leak.verdict,'FAIL');assert.ok(leak.frame.maxStellarCode>0);
  const healthy=actualMoonPresenter({translation:.25}),pair=healthy.pair;
  const absent={...pair,numerical:null};assert.equal(A.moonContribution([absent],{moon:pair.moon,minimumFrames:1}).verdict,'INCONCLUSIVE');
  const altered={...pair,linear:{...pair.linear}};
  const p=(Math.floor(pair.moon.cy)*pair.on.width+Math.floor(pair.moon.cx))*3;
  for(const arm of ['on','repeat','restore']){altered.linear[arm]=new Float64Array(pair.linear[arm]);altered.linear[arm][p]+=1e-10;}
  assert.equal(A.moonContribution([altered],{moon:pair.moon,minimumFrames:1}).verdict,'INCONCLUSIVE');
});

test('raw capture adjudication and its FAIL checkpoint precede the first artifact write',async t=>{
  const p=subject(t),C=require('../tools/qa/r003b_s1_compare.cjs'),rows=[],events=[],write=fs.writeFileSync;
  t.after(()=>{fs.writeFileSync=write;});
  fs.writeFileSync=function(name,...args){if(String(name).endsWith('before-write-host.png')){events.push('write');throw Error('controlled raw archive failed');}return write.call(this,name,...args);};
  const boundary=need('observationBoundary')({recordRows:value=>{events.push('checkpoint');rows.push(...value);},requiredRows:['S1-03']});
  await assert.rejects(()=>K.captureRecord({subject:p.subject,outputDir:p.root,stem:'before-write',meta:{role:'baseline',engine:'chromium',scene:'owner',weather:'clear',cell:'one'},stage:'preview',onCapture:r=>{
    assert.equal(fs.existsSync(path.join(p.root,r.artifacts.host.path)),false);
    assert.equal(C.loadImage(p.root,r).width,8);assert.ok(C.readCaptureArtifact(p.root,r,r.binding).length);
    boundary.fail('S1-03','controlled acquired pixel failure');
  }}),/controlled raw archive/);
  assert.deepEqual(events,['checkpoint','write']);assert.equal(rows[0].verdict,'FAIL');
});
test('observation boundary is synchronous, FAIL-only, and preserves prerequisites through incomplete work',()=>{
  const rows=[],o=need('observationBoundary')({recordRows:value=>rows.push(...value),requiredRows:['S1-03','S1-12'],dependencies:{'S1-12':['S1-03']}});
  o.record([{id:'S1-03',verdict:'PASS',reason:'provisional'}]);assert.equal(rows.length,0);
  o.fail('S1-03','observed border failure');assert.deepEqual(rows.map(r=>r.id),['S1-03','S1-12']);
  assert.equal(o.complete([{id:'S1-03',verdict:'PASS'},{id:'S1-12',verdict:'INCONCLUSIVE'}]).every(r=>r.verdict==='FAIL'),true);
  assert.throws(()=>o.observe(()=>Promise.resolve([])),/synchronous/);
});

test('presenter replay cannot erase a seven-code pixel already present in the measured Moon',()=>{
  const r=actualMoonPresenter({alterPresentedPixel:true});assert.equal(r.normalMatchesOn,false);
  assert.equal(r.verdict,'INCONCLUSIVE');assert.equal(r.restoresEnteredPixels,true);assert.equal(r.restoresComputedOriginal,false);
});
test('healthy presenter probe retains entered pixels as an independent absence prerequisite',()=>{
  const r=actualMoonPresenter();assert.ok(r.probe.presented?.png);assert.equal(r.probe.input.enteredPixelsRestored,true);assert.equal(r.restoresEnteredPixels,true);
});

for(const fault of [{throwComposeAt:1},{throwComposeAt:4},{throwComposeAt:7},{throwAdoptAt:2},{throwAdoptAt:3}])test('actual presenter preserves entered canvas through '+JSON.stringify(fault),()=>{
  const r=actualMoonPresenter({...fault,alterPresentedPixel:true});assert.equal(r.available,false);assert.equal(r.restoresEnteredPixels,true);assert.equal(r.probe.input.enteredPixelsRestored,true);assert.notEqual(r.verdict,'PASS');
});
test('a real presenter leak remains FAIL when a later composition fails',()=>{
  const r=actualMoonPresenter({leak:true,throwComposeAt:4});assert.equal(r.available,false);assert.equal(r.restoresEnteredPixels,true);assert.equal(r.verdict,'FAIL');
});

test('mutant acquisition checkpoints wrong bound rectangle before reading later raw comparison inputs',async t=>{
  const p=subject(t),C=require('../tools/qa/r003b_s1_compare.cjs'),events=[],rows=[],binding=C.validateCaptureBinding,read=C.loadImage,evaluate=p.subject.frame.evaluate;
  t.after(()=>{C.validateCaptureBinding=binding;C.loadImage=read;});C.validateCaptureBinding=()=>true;C.loadImage=()=>{events.push('raw read');throw Error('controlled later mutant raw read');};
  p.subject.frame.addStyleTag=async()=>({evaluate:async()=>{}});p.subject.frame.evaluate=async(fn,arg)=>({...await evaluate(fn,arg),layers:{preview:{hostRect:[1,1,8,8]}}});
  const reference={capture:{meta:{stage:'preview'},before:{layers:{preview:{hostRect:[1,1,8,8]}}}},features:{}};
  await assert.rejects(()=>K.collectRegistrationMutant({subject:p.subject,outputDir:p.root,reference,recordRows:value=>{events.push('checkpoint');rows.push(...value);}}),/controlled later mutant/);assert.equal(rows[0].verdict,'FAIL');assert.ok(events.indexOf('checkpoint')<events.indexOf('raw read'));
});

test('direct Moon archive helper retains decoded FAIL when later persistence fails',t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'s1-direct-moon-archive-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const measured=actualMoonPresenter({leak:true}),write=fs.writeFileSync,events=[],rows=[];t.after(()=>{fs.writeFileSync=write;});
  fs.writeFileSync=function(name,...args){if(String(name).endsWith('-challenge.f64')){events.push('later write');throw Error('controlled later archive write');}return write.call(this,name,...args);};
  const result=K.archiveMoonProbe(root,'leak',measured.probe,{recordRows:value=>{events.push('checkpoint');rows.push(...value);}});
  assert.equal(result.verdict,'FAIL');assert.equal(result.complete,false);assert.ok(result.completionErrors.some(e=>/controlled later archive/.test(e.message)));assert.ok(events.indexOf('checkpoint')<events.indexOf('later write'));assert.equal(result.record.available,false);
});
