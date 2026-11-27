'use strict';
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const {analyseCadence,inspectExpiry} = require('../tools/qa/r0040/capture.cjs');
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
  checkGains(gains(stroke));
  checkGains(gains({...stroke,baselineAlpha:.01,appliedAlpha:.92}));
  assert.throws(() => checkGains(gains({...stroke,appliedAlpha:.6})),/effective contrast/);
  assert.throws(() => checkGains(gains({...stroke,drawnWidth:1.3})),/effective contrast/);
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
    for (const name of ['public.pem','manifest.json','manifest.sig']) fs.unlinkSync(path.join(dir,name));
    fs.rmdirSync(dir);
  });
  const {publicKey,privateKey} = crypto.generateKeyPairSync('ed25519');
  const pub = path.join(dir,'public.pem');
  fs.writeFileSync(pub,publicKey.export({type:'spki',format:'pem'}));
  const manifest = Buffer.from(JSON.stringify({
    schema:'salah-r0040-human-pack/1',presentations:['main','candidate'],
    parameters:{g:{class:'PC',value:1,unit:'×',source:'fixture',owner:'G-1',purpose:'convention',active:true}},
    useCensus:['g'], gains:{declaredGain:1,layers:[{id:'near',strokes:[{
      physicalWidth:1,drawnWidth:1,widthCoverage:1,baselineAlpha:.1,appliedAlpha:.1,expectedAlphaCap:.9,
    }]}]}, entries:[],
  }));
  const file = path.join(dir,'manifest.json');
  fs.writeFileSync(file,manifest);
  fs.writeFileSync(path.join(dir,'manifest.sig'),crypto.sign(null,manifest,privateKey));
  assert.throws(() => verifyPack(dir,pub),/matrix is incomplete/);
  fs.appendFileSync(file,' ');
  assert.throws(() => verifyPack(dir,pub),/manifest signature/);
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
