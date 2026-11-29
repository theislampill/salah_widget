'use strict';

const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const {score}=require('./shared-instrument.cjs');
const {checkObserved}=require('./arm-binding.cjs');
const {checkGains}=require('./gain-binding.cjs');

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');

function checkNativeEntry(r,entry,expected,design,media) {
  assert.equal(r.nativePackSchema,'salah-r0040-native-cell/1','pilot and fixture diagnostics cannot supply a pack cell');
  assert.equal(entry.receipt,'result.json','exact native receipt member');
  for(const key of ['engine','block','condition','presentation','productSha256'])
    assert.equal(r[key],entry[key],'native identity '+key);
  assert.equal(r.productSha256,expected.productSha256,'native receipt product differs from preregistered arm');
  assert.equal(r.network?.allowedExternal,0);
  assert(!r.error&&!r.displayCapture?.error&&Array.isArray(r.errors)&&!r.errors.length,
    'unavailable capture or page error retained');
  assert.deepEqual(r.fixture,design.blocks[r.block],'same registered scene');
  assert.equal(r.amount,design.conditions[r.condition].amount,'same registered amount');
  assert.equal(r.state.precipitation,r.condition==='dry'?'off':'on','same factual permission');
  if(r.block==='moonless')assert.equal(r.state.moon,0,'calendar disc contributes no moonlight');
  const capture=r.displayCapture;
  assert.deepEqual(capture.geometry.card.slice(2),[325,530]);
  assert.equal(capture.geometry.dpr,1);
  assert(['nut','mkv'].includes(r.captureContainer));
  assert.equal(media.schema,'salah-r0040-native-readback/1');
  assert.deepEqual(Object.keys(media.digests).sort(),
    ['result.json','card.'+r.captureContainer,'window.'+r.captureContainer].sort(),'whole capture and delivered crop are bound');
  assert(Object.values(media.digests).every(value=>/^[0-9a-f]{64}$/.test(value)));
  assert.deepEqual(entry.mediaSha256,media.digests,'signed raw window or delivered crop differs');
  assert.equal(entry.sha256,media.digests['result.json'],'source receipt must match the archived bytes reread');
  assert(Number.isFinite(entry.durationMs)&&entry.durationMs>=3000&&
    Math.abs(capture.pageClock.deadline-capture.pageClock.start-entry.durationMs)<.001,
    'declared duration must match the actual browser interval');
  const cadence=score(design.analyseCadence,media.timing,capture,entry.durationMs);
  assert(cadence.eligible,'strict native cadence, markers or endpoint guard failed');
  const identity=checkObserved(expected,r.armEvidence,{condition:r.condition,block:r.block});
  assert.equal(identity,entry.armIdentity,'native observed arm is not the independently bound arm');
  const actualFrames=new Set(cadence.evaluationMarkers);
  const {samples}=r.armEvidence;
  assert(samples.every(s=>actualFrames.has(s.marker)),'arm observation did not share an actual native exposure');
  const begin=capture.markerHistory[samples[0].marker][1];
  const end=capture.markerHistory[samples.at(-1).marker][1];
  assert(begin-capture.pageClock.start<=25 && capture.pageClock.deadline-end<=25,
    'arm observations do not bracket the declared presentation');
  if(expected.runtime.renderer==='canvas-rain'&&samples.some(s=>s.visualElements>0))
    checkGains(r.armEvidence.gains,expected.runtime.configuration);
  return {type:'FFV1',file:'card.'+r.captureContainer,durationMs:entry.durationMs,identity,cadence};
}

function verifyNativeReceipt(folder,entry,expected,design){
  assert.equal(entry.receipt,'result.json');
  const raw=fs.readFileSync(path.join(folder,'result.json'));
  assert.equal(sha(raw),entry.sha256,'native result digest');
  const r=JSON.parse(raw);
  assert.equal(r.nativePackSchema,'salah-r0040-native-cell/1','pilot and fixture diagnostics cannot supply a pack cell');
  assert(['nut','mkv'].includes(r.captureContainer),'capture must identify its lossless container');
  const returned=JSON.parse(execFileSync('python',['-B',path.join(__dirname,'verify-native-media.py'),
    folder,r.captureContainer],{encoding:'utf8',windowsHide:true,maxBuffer:64*1024*1024}));
  const verified=checkNativeEntry(r,entry,expected,design,returned);
  assert(fs.readFileSync(path.join(folder,'result.json')).equals(raw),'native result changed during readback');
  return verified;
}

module.exports={checkNativeEntry,verifyNativeReceipt};
