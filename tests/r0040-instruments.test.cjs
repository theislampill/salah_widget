'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const design = require('../tools/qa/r0040/capture.cjs');
const {analyseCadence,inspectExpiry}=design;
const {checkNativeEntry}=require('../tools/qa/r0040/native-pack-entry.cjs');
const {checkObserved}=require('../tools/qa/r0040/arm-binding.cjs');
const {checkParameters,checkGains,verifyPack} = require('../tools/qa/r0040/verify.cjs');

test('R0040 R40-C1 requires complete classifications and detects disguised or extra contrast', () => {
  const parameter = {class:'PC',value:100,unit:'×',source:'declared test convention',owner:'G-1',purpose:'enhancement',active:true};
  const parameters = {gain:parameter};
  checkParameters(parameters,['gain']);
  assert.throws(() => checkParameters(parameters,['gain','unlistedInlineConstant']),/unclassified/);
  assert.throws(() => checkParameters({gain:{...parameter,class:'PJ'}},['gain']),/misclassified/);
  assert.throws(() => checkParameters({gain:{...parameter,active:undefined}},['gain']),/parameter is active/);
  const stroke = {physicalWidth:0.2,drawnWidth:1,widthCoverage:0.2,baselineAlpha:0.004,appliedAlpha:0.4,expectedAlphaCap:0.92};
  const gains = row => ({declaredGain:100,layers:[{id:'near',strokes:[row]}]});
  const convention={gain:100,alphaCap:.92};
  checkGains(gains(stroke),convention);
  checkGains(gains({...stroke,baselineAlpha:.01,appliedAlpha:.92}),convention);
  checkGains(gains({...stroke,drawnWidth:Math.fround(.2),widthCoverage:1}),{...convention,widthEncoding:'canvas-binary32'});
  assert.throws(() => checkGains(gains({...stroke,appliedAlpha:.6}),convention),/capped baseline/);
  assert.throws(() => checkGains(gains({...stroke,drawnWidth:2,appliedAlpha:.2}),convention),/width floor or rescale/);
  assert.throws(() => checkGains(gains({...stroke,baselineAlpha:.012,appliedAlpha:.99,expectedAlphaCap:.99}),convention),/trusted convention/);
});

test('R0040 R40-L1 treats skipped, repeated, misassociated and low-rate frames as incomplete', () => {
  const rows = Array.from({length:183},(_,i) => ({frame:i+1,t:i*16.4}));
  const frames = rows.map(({frame}) => ({frame}));
  const window = {start:0,deadline:3000,end:3001.2};
  const analyze = (observations,captured,span=window) => analyseCadence(observations,captured,3000,span);
  assert(analyze(rows,frames).eligible);
  assert(!analyze(rows,frames,{...window,end:null}).eligible,'observed endpoint is required');
  assert(!analyze(rows,frames,{...window,end:3060}).eligible,'a boundary gap exceeds one frame');
  assert(!analyze(rows,frames.filter((_,i) => i !== 61)).eligible);
  assert(!analyze(rows,[...frames,frames.at(-1)]).eligible);
  assert(!analyze(rows,[{frame:null},...frames.slice(1)]).eligible);
  assert(!analyze(rows.map((r,i) => ({...r,t:i*20})),frames).eligible);
  const burst = Array.from({length:180},(_,i) => ({frame:i+1,t:i*5}));
  const burstImages = burst.map(({frame}) => ({frame}));
  assert(!analyseCadence(burst,burstImages,3000,{start:0,deadline:3000,end:3000}).eligible,
    '180 fast frames from an 895 ms burst cannot cover the three-second interval');
});

test('R0040 R40-L1 rejects altered manifest bytes and incomplete signed coverage', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(),'r40-pack-'));
  t.after(() => {
    for (const name of ['public.pem','manifest.json','manifest.sig','arms.json']) fs.unlinkSync(path.join(dir,name));
    fs.rmdirSync(dir);
  });
  const {publicKey,privateKey} = crypto.generateKeyPairSync('ed25519');
  const pub = path.join(dir,'public.pem');
  fs.writeFileSync(pub,publicKey.export({type:'spki',format:'pem'}));
  const stock={productSha256:'1'.repeat(64),assets:{},runtime:{renderer:'css-drops',
    adapter:'computed-css',configuration:{},hasSourceFreeOutput:false}};
  const research={productSha256:stock.productSha256,assets:{'/model.js':'2'.repeat(64)},runtime:{
    renderer:'canvas-rain',adapter:'observed-model',configuration:{gain:100,exposure:1/60,alphaCap:.92,frustumK:.4505},
    hasSourceFreeOutput:false}};
  const trusted=path.join(dir,'arms.json');
  const armBytes=Buffer.from(JSON.stringify({schema:'salah-r0040-arm-registry/1',arms:{main:stock,candidate:research}}));
  fs.writeFileSync(trusted,armBytes);
  const fields={
    presentations:['main','candidate'],
    parameters:{g:{class:'PC',value:100,unit:'factor',source:'fixture',owner:'G-1',purpose:'convention',active:true}},
    useCensus:['g'],armRegistrySha256:crypto.createHash('sha256').update(armBytes).digest('hex'),entries:[],
  };
  const file=path.join(dir,'manifest.json');
  const signed=schema=>{
    const bytes=Buffer.from(JSON.stringify({schema,...fields}));
    fs.writeFileSync(file,bytes);
    fs.writeFileSync(path.join(dir,'manifest.sig'),crypto.sign(null,bytes,privateKey));
  };
  signed('salah-r0040-human-pack/1');
  assert.throws(()=>verifyPack(dir,pub,trusted),/legacy point PNG receipts are diagnostic/);
  signed('salah-r0040-human-pack/3');
  assert.throws(()=>verifyPack(dir,pub,trusted),/matrix is incomplete/);
  fs.appendFileSync(file,' ');
  assert.throws(()=>verifyPack(dir,pub,trusted),/manifest signature/);
});

test('R0040 R40-T2 detects a post-expiry streak and an unassociated withdrawal frame', () => {
  const rows = [
    {frame:1,wall:1000,label:'Rain — Open-Meteo current model estimate',precip:'on',visible:true},
    {frame:2,wall:1001,label:'Weather unavailable',precip:'off',visible:false},
  ];
  const images = [{frame:1},{frame:2}];
  const good = inspectExpiry(rows,images,1000);
  assert(good.domPass && good.pixelsAssociated);
  const mutant = inspectExpiry([rows[0],{...rows[1],visible:true}],images,1000);
  assert.equal(mutant.domPass,false);
  assert.deepEqual(mutant.violations,[2]);
  const lost = inspectExpiry(rows,[images[0]],1000);
  assert(lost.domPass);
  assert.equal(lost.pixelsAssociated,false);
});


test('R0040 native intake independently binds actual arm, crop, clocks and endpoints',()=>{
  const expected={productSha256:'1'.repeat(64),assets:{},
    runtime:{renderer:'css-drops',adapter:'computed-css',configuration:{},hasSourceFreeOutput:false}};
  const markerHistory=Array.from({length:210},(_,i)=>[i,15.5*i,1e12+15.5*i]);
  const start=31, deadline=3031, end=markerHistory.find(row=>row[1]>=deadline)[1];
  const durationMs=3000;
  const samples=markerHistory.filter(([,t])=>t>=start&&t<deadline)
    .map(([marker])=>({marker,installationHealthy:true,permission:false,visualElements:0}));
  const r={nativePackSchema:'salah-r0040-native-cell/1',engine:'chromium',condition:'dry',
    presentation:'main',block:'moonless',productSha256:expected.productSha256,
    network:{allowedExternal:0},errors:[],fixture:design.blocks.moonless,amount:0,
    state:{moon:0,precipitation:'off'},captureContainer:'nut',
    displayCapture:{geometry:{card:[0,0,325,530],dpr:1},
      pageClock:{preRollMs:31,armedAt:0,targetStart:31,start,deadline,end},markerHistory},
    armEvidence:{...expected,samples}};
  const media={schema:'salah-r0040-native-readback/1',
    digests:{'window.nut':'2'.repeat(64),'card.nut':'3'.repeat(64),'result.json':'4'.repeat(64)},
    timing:{timeSeries:markerHistory.map(([marker,pageRafMs])=>({marker,pageRafMs,pts:pageRafMs/1000}))}};
  const entry={engine:r.engine,condition:r.condition,presentation:r.presentation,block:r.block,
    productSha256:r.productSha256,durationMs,receipt:'result.json',sha256:media.digests['result.json'],
    mediaSha256:media.digests,armIdentity:checkObserved(expected,r.armEvidence,{condition:r.condition,block:r.block})};

  assert(checkNativeEntry(r,entry,expected,design,media).cadence.eligible);
  const differentProduct='9'.repeat(64);
  assert.throws(()=>checkNativeEntry({...r,productSha256:differentProduct},
    {...entry,productSha256:differentProduct},expected,design,media),
    /native receipt product differs from preregistered arm/);
  assert.throws(()=>checkNativeEntry({...r,nativePackSchema:'pilot'},entry,expected,design,media),/pilot and fixture/);
  assert.throws(()=>checkNativeEntry(r,{...entry,mediaSha256:{...entry.mediaSha256,'card.nut':'5'.repeat(64)}},
    expected,design,media),/signed raw window/);
  assert.throws(()=>checkNativeEntry(r,entry,expected,design,{...media,timing:{timeSeries:media.timing.timeSeries
    .filter(a=>a.marker!==30)}}),/strict native cadence/);
  const timeSeries=[...media.timing.timeSeries];
  timeSeries[2]={...timeSeries[2],marker:0,pageRafMs:0};
  assert.throws(()=>checkNativeEntry(r,entry,expected,design,{...media,timing:{timeSeries}}),
    /native markers may not run backwards/);
  assert.throws(()=>checkNativeEntry({...r,armEvidence:{...r.armEvidence,samples:samples.slice(2)}},
    entry,expected,design,media),/do not bracket/);
  assert.throws(()=>checkNativeEntry({...r,armEvidence:{...r.armEvidence,samples:[{...samples[0],marker:1},...samples]}},
    entry,expected,design,media),/actual native exposure/);
  assert.throws(()=>checkNativeEntry({...r,armEvidence:{...r.armEvidence,runtime:{...expected.runtime,adapter:'relabelled'}}},
    entry,expected,design,media),/effective renderer/);
});

const {score:scoreNativeCadence}=require('../tools/qa/r0040/native-cadence.cjs');
function nativeClockControl(warpMs=()=>0,originSeconds=0,alterTiming=()=>{}) {
  const markerHistory=Array.from({length:210},(_,i)=>[i,15.625*i,1e12+15.625*i]);
  const capture={pageClock:{preRollMs:31.25,armedAt:0,targetStart:31.25,
    start:31.25,deadline:3031.25,end:3031.25},markerHistory};
  const timeSeries=markerHistory.map(([marker,pageRafMs])=>{
    const ticks=Math.round(originSeconds*1e6+(pageRafMs+warpMs(marker))*1000);
    return {marker,pageRafMs,pts:ticks/1e6,ptsTicks:String(ticks)};
  });
  const timing={timeSeries,timeBase:['1','1000000']};
  alterTiming(timing);
  return scoreNativeCadence(analyseCadence,timing,capture,3000);
}

test('R0040 native clock permits a constant clock origin and bounded interior timing variation',()=>{
  assert(nativeClockControl().eligible);
  const offset=nativeClockControl(()=>0,7.5);
  assert(offset.eligible,'different clock origins do not change elapsed timing');
  const tent=m=>Math.max(0,1-Math.abs(m-66)/64);
  assert(nativeClockControl(m=>24.99*tent(m)).eligible,'within the existing 25 ms allowance');
  assert(nativeClockControl(m=>25*tent(m)).eligible,'the existing 25 ms boundary remains inclusive');
  const over=nativeClockControl(m=>25.01*tent(m));
  assert.equal(over.eligible,false,'interior timing exceeds 25 ms even with matching endpoints');
  assert(over.clockMaxAbsDeltaMs>25 && over.clockMaxAbsDeltaMs<25.02);
  assert.equal(over.clockMaxDeltaMarker,66);
});

for (const sign of [1,-1]) test(`R0040 native clock rejects ${sign>0?'positive':'negative'} interior distortion with unchanged endpoints`,()=>{
  const result=nativeClockControl(m=>m>=2 && m<=193 ? sign*250*Math.sin(Math.PI*(m-2)/191) : 0);
  assert(result.application.eligible && result.bracketed);
  assert(result.displayFps>=60 && result.displayMaxGapMs<25);
  assert(Math.abs(result.clockSpanDeltaMs)<1e-8,'endpoint agreement alone is insufficient');
  assert.equal(result.eligible,false,'every associated frame must retain clock agreement');
  assert(result.clockMaxAbsDeltaMs>249 && result.clockMaxAbsDeltaMs<251);
  assert([97,98].includes(result.clockMaxDeltaMarker));
});

test('R0040 exact clock boundary is independent of native timestamp origin',()=>{
  const tent=m=>Math.max(0,1-Math.abs(m-66)/64);
  for(const origin of [0,7.5,1000000]) for(const sign of [1,-1]) {
    assert(nativeClockControl(m=>sign*25*tent(m),origin).eligible,
      `exact ${sign*25} ms at native origin ${origin}`);
    assert.equal(nativeClockControl(m=>sign*25.01*tent(m),origin).eligible,false,
      `outside the unchanged bound at native origin ${origin}`);
  }
});

test('R0040 exact native clock metadata must be complete and ordered',()=>{
  for(const alter of [t=>{delete t.timeBase;},t=>{t.timeBase=['1','0'];},
    t=>{delete t.timeSeries[30].ptsTicks;},
    t=>{t.timeSeries[30].ptsTicks=t.timeSeries[29].ptsTicks;}])
    assert.throws(()=>nativeClockControl(()=>0,0,alter),/native PTS/);
});
