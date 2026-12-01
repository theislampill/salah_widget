'use strict';
// Source-anchor behavior only. No browser or product mutation is performed.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const target=path.join(__dirname,'../tools/qa/r003f_reanchor.cjs');
function api(){assert(fs.existsSync(target),'R003F re-anchor checker is missing');return require(target);}

test('a stale claimed line is rejected and the actual unique location is reported',()=>{
 const {resolveAnchor}=api();const text='first\nconst up=clamp((alt+2)/6);\nlast\n';
 const spec={id:'up',file:'fixture.js',needle:'const up=clamp((alt+2)/6);'};
 const good=resolveAnchor(text,spec,2);assert.equal(good.verdict,'PASS');assert.equal(good.line,2);
 const bad=resolveAnchor(text,spec,3);assert.equal(bad.verdict,'FAIL');assert.equal(bad.line,2);assert.match(bad.reason,/stale/);
});

test('missing and duplicate anchor bodies are rejected instead of selecting the first',()=>{
 const {resolveAnchor}=api(),spec={id:'gain',file:'fixture.js',needle:'gain=old'};
 assert.equal(resolveAnchor('gain=new',spec).verdict,'FAIL');
 assert.equal(resolveAnchor('gain=old\ngain=old',spec).verdict,'FAIL');
});

test('a changed ramp cannot pass by retaining the old function name',()=>{
 const {resolveAnchor}=api();const spec={id:'up',file:'fixture.js',needle:'up=clamp((alt+2)/6)'};
 assert.equal(resolveAnchor('function nativeLunarSnapshot(){ const up=clamp((alt+1)/6); }',spec).verdict,'FAIL');
});

test('current exact main and parent resolve the complete filed source-anchor inventory',()=>{
 const {audit,DEFAULTS,ANCHORS}=api();const result=audit(path.resolve(__dirname,'..'),DEFAULTS);
 assert.equal(result.verdict,'PASS',JSON.stringify(result.failures));
 assert.equal(result.subjects.length,2);assert.equal(result.anchors.length,2*ANCHORS.length);
 assert(result.anchors.every(a=>a.verdict==='PASS'&&a.blob&&a.sourceSha256&&a.url.includes('#L')));
 assert.equal(result.staleAnchorControl.verdict,'PASS');
 assert.equal(result.history.unchanged.length,4);
 assert(result.history.unchanged.every(f=>f.beforeBlob===f.afterBlob));
 assert.equal(result.history.rampsUnchanged,true);
 assert.equal(result.history.presentabilityBindingPresent,true);
});

test('history comparison refuses a changed calendar rule while retaining old declarations',()=>{
 const {compareHistory}=api();const common={
  'moon/src/moon-calendar.mjs':'calendarProxy bytes',
  'moon/src/moon-detail.mjs':'detail bytes',
  'moon/src/moon-initial.mjs':'initial bytes',
  'moon/tests/kernel.test.cjs':'kernel test bytes',
  'src/native/index.html':'up=clamp((alt+2)/6) moonUp=clamp((moon.alt+2)/6)',
  'moon/src/moon-native.mjs':'syncTexture blendCalendarBytes',
 };
 const after={...common,'src/native/index.html':common['src/native/index.html']+' moonSurfacePresentable surfaceFailed?0:moonUp*darkness*phaseVis',
  'moon/src/moon-native.mjs':common['moon/src/moon-native.mjs']+' contract-failure'};
 const changed={...after,'moon/src/moon-calendar.mjs':'changed calendarProxy'};
 assert.equal(compareHistory(common,after).verdict,'PASS');
 const failed=compareHistory(common,changed);assert.equal(failed.verdict,'FAIL');assert(failed.changedProtectedFiles.includes('moon/src/moon-calendar.mjs'));
});
