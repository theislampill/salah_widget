'use strict';
// R0041 (issue 143): ONE authoritative Moon presenter. Source census of every writer of Moon-disc visibility and
// occlusion in the authored sources. A new writer, or a writer that bypasses the runtime-owned detail handle
// (window.SalahMoonDetail, moon/src/moon-native.mjs), fails this test until it is reviewed and listed here.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..');
const files=['src/native/index.html','real-sky/native-sky.css','real-sky/native-host-hooks.js',
 ...fs.readdirSync(path.join(root,'real-sky')).filter(f=>/^native-.*\.mjs$/.test(f)).map(f=>'real-sky/'+f),
 ...fs.readdirSync(path.join(root,'moon/src')).filter(f=>f.endsWith('.mjs')).map(f=>'moon/src/'+f)];
const PATTERNS=[
 ['detail-clear',/SalahMoonDetail\??\.clear\(|\bdetail\.clear\(\)|mark\.detail\.clear\(\)|\binner\.clear\(\)|\.clearFor\(/g],
 ['detail-canvas-visibility',/cv\.style\.visibility\s*=|visibility:'(?:visible|hidden)'/g],
 ['css-moon-hide',/\.moon\{visibility:hidden\}|\.mphoto,[^{]*\.moccluder[^{]*\{visibility:hidden/g],
 ['css-mask-disc',/\.moon-mask-disc(?:\.mask-on)?\{/g],
 ['reveal-class-write',/classList\.(?:toggle|remove|add)\(\s*"(?:moon-ready|mask-on)"/g],
];
// Reviewed writers: file -> pattern -> count. Owner of each, per R0041 section B.5a.
const REVIEWED={
 'moon/src/moon-native.mjs':{'detail-clear':3},            // fallback() (presenter-owned withdrawal), the handle's clear() pass-through and its owner-scoped clearFor()
 'moon/src/moon-detail.mjs':{'detail-canvas-visibility':5}, // initial hidden, clear(), exact-owned removeComposition() hide, compose() show, state read; named sites checked below
 'real-sky/native-host.mjs':{'detail-clear':1},            // L90 sky withdrawal -> through the handle (the SVG Moon takes over; witnessed: 0 absent frames)
 'real-sky/native-preview-host.mjs':{'detail-clear':3},    // preview clear (clearFor('atmospheric-preview'); full clear when awaiting input or without clearFor) and the awaiting re-entry -> through the handle
 'real-sky/native-first-paint.mjs':{'css-moon-hide':1},    // head first paint: SVG Moon hidden while the head Moon is composed (startup route)
 'real-sky/native-sky.css':{'css-moon-hide':2},            // composed / preview-ready: SVG Moon hidden while the detail presents
 'src/native/index.html':{'css-moon-hide':1,'css-mask-disc':2,'reveal-class-write':3}, // .c:not(.moon-ready) .moon; mask transition; updateSkySurface (2) + beginSkyScene remove
};
test('R41-CENSUS: every Moon visibility/occlusion writer is reviewed and routed through the one presenter',()=>{
 const found={};
 for(const f of files){const p=path.join(root,f);if(!fs.existsSync(p))continue;const text=fs.readFileSync(p,'utf8');
  for(const [name,re] of PATTERNS){const n=(text.match(re)||[]).length;if(n){(found[f]??={})[name]=n;}}}
 assert.deepEqual(found,REVIEWED,'Moon presenter census changed: '+JSON.stringify(found));
});
// The inherited R003F ownership source adds one guarded withdrawal site. A
// larger count alone cannot review it: every match must retain its named owner,
// and the new hide must stay inside the exact-output control. This is a source
// inventory; moon/tests/r003f-composition.test.cjs exercises its actual effects.
function reviewedDetailVisibility(text){
 const regions=[
  ['initial hidden',' const cv=document.createElement',' const context='],
  ['global clear',' const clear=()=>',' function observeComposition('],
  ['owned removal',' function removeComposition(',' function withdrawComposition('],
  ['composition show',' function compose(',' return {adopt(s){'],
  ['state read',' return {adopt(s){','\nfunction projectSurfaceCodes('],
 ].map(([name,start,end])=>{
  const from=text.indexOf(start),to=text.indexOf(end,from+start.length);
  assert.ok(from>=0&&to>from,'Moon visibility owner boundary: '+name);
  return {name,from,to,source:text.slice(from,to)};
 });
 const found=Object.fromEntries(regions.map(({name})=>[name,0]));
 const pattern=PATTERNS.find(([name])=>name==='detail-canvas-visibility')[1];
 for(const match of text.matchAll(pattern)){
  const owners=regions.filter(({from,to})=>match.index>=from&&match.index<to);
  assert.equal(owners.length,1,'unreviewed Moon visibility site: '+match[0]);
  found[owners[0].name]++;
 }
 assert.deepEqual(found,Object.fromEntries(regions.map(({name})=>[name,1])),
  'Moon visibility sites moved between reviewed owners');
 const removal=regions.find(({name})=>name==='owned removal').source;
 assert.match(removal,/const output=activeOutput,attempt=state\.attempt;/,'removal captures exact output and attempt');
 assert.match(removal,/if\(output!==null&&output!==attempt\)return false;/,'foreign output cannot be hidden');
 assert.match(removal,/const valid=\(\)=>!enteredEffect&&activeOutput===output&&state\.attempt===attempt;/,
  'removal retains exact ownership and reentry guard');
 assert.match(removal,/if\(!controlled\(control,method,valid,\(\)=>\{\s*if\(output\)visibleEffect\(output,\(\)=>\{cv\.style\.visibility='hidden';\}\);\s*\}\)\)return false;/,
  'owned removal visibility must remain inside its captured control');
 return found;
}
test('R41-CENSUS: each inherited detail visibility site has its specific source owner',()=>{
 reviewedDetailVisibility(fs.readFileSync(path.join(root,'moon/src/moon-detail.mjs'),'utf8'));
});
test('R41-CENSUS: added writers and unguarded same-count replacements are rejected',()=>{
 const text=fs.readFileSync(path.join(root,'moon/src/moon-detail.mjs'),'utf8');
 assert.throws(()=>reviewedDetailVisibility(text+"\nfunction extraWriter(){cv.style.visibility='visible';}\n"),
  /unreviewed Moon visibility site/);
 const before="if(output)visibleEffect(output,()=>{cv.style.visibility='hidden';});";
 assert.equal(text.split(before).length-1,1,'exact seeded removal site');
 const unguarded=text.replace(before,"if(output)cv.style.visibility='hidden';");
 assert.throws(()=>reviewedDetailVisibility(unguarded),/owned removal visibility must remain inside its captured control/);
});
test('R41-CENSUS: external hosts reach the detail only through the runtime-owned handle',()=>{
 for(const f of ['real-sky/native-host.mjs','real-sky/native-preview-host.mjs','src/native/index.html']){
  const text=fs.readFileSync(path.join(root,f),'utf8');assert.ok(!/startMoonDetail\(/.test(text),f+' constructs its own detail owner');}
 const native=fs.readFileSync(path.join(root,'moon/src/moon-native.mjs'),'utf8');
 assert.match(native,/window\.SalahMoonDetail=detail;/,'the runtime publishes its handle as the one presenter');
});
