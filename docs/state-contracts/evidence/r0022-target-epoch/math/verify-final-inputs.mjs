// Cheap final-build reconciliation of the finite forward numerical fixtures.
// It does not rerender, simulate publication scheduling, or replace pixel logs.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {here,roots,controls,modules,mods,track,factors} from './support.mjs';
const results=process.env.EVIDENCE_RESULTS_ROOT??here;
const sha=x=>createHash('sha256').update(x).digest('hex');
const readRows=name=>fs.readFileSync(path.join(results,name),'utf8').trim().split('\n').map(s=>JSON.parse(s));
const base=await modules(path.join(controls,'base8fb2'));
const specs=[
 ['sep-preview21-all.jsonl','2026-09-02T10:00Z',104],
 ['april-preview21-all.jsonl','2026-04-24T00:28Z',51],
 ['april-exit21.jsonl','2026-04-24T00:28Z',66],
 ['sep-refined4.jsonl','2026-09-02T10:00Z',91],
 ['april-refined4.jsonl','2026-04-24T00:28Z',31],
 ['sep-edge-direct-dpr2.jsonl','2026-09-02T10:00Z',2],
 ['sep-twilight-direct-dpr2.jsonl','2026-09-02T10:00Z',2],
 ['april-direct-dpr2.jsonl','2026-04-24T00:28Z',2],
 ['sep-exterior-direct-dpr2.jsonl','2026-09-02T10:00Z',2],
 ['sep-refined-winner-direct.jsonl','2026-09-02T10:00Z',2],
];
const records=[];
for(const [file,warm,count] of specs){
 const rows=readRows(file);assert.equal(rows.at(-1).kind,'summary',file);
 const frames=rows.filter(r=>'n' in r);assert.equal(frames.length,count,file);
 const host=track(Date.parse(warm)),digest=createHash('sha256');
 for(const row of frames){
  const s={...host.capture(Date.parse(row.t)),dpr:row.dpr},f=factors(s);
  assert.equal(f.current.factor,row.factor,file+' '+row.t+' factor');
  assert.equal(f.current.distance,row.d,file+' '+row.t+' distance');
  assert.equal(f.lag,row.lag,file+' '+row.t+' lag');
  assert.equal(s.moonTargetEpoch??null,row.targetEpoch,file+' '+row.t+' epoch');
  const old=base.contract.nativeJob(s,true),current=mods.current.contract.nativeJob(s,true);
  // Only structural target metadata was added to this numerical boundary.
  const {moonTargetEpoch,...physicalNative}=current.native;
  assert.deepEqual({...current,native:physicalNative},old,file+' '+row.t+' numerical job');
  digest.update(JSON.stringify({utcMs:s.utcMs,moonSlot:s.moonSlot,job:current})+'\n');
 }
 records.push({file,frames:count,finalCaptureMatchesRecordedFactorDistanceLagEpoch:true,
  numericalJobEqualsBase8fb2ExceptTargetEpoch:true,finalInputsSha256:digest.digest('hex')});
}
function nativeFunction(text,name){
 const at=text.indexOf('function '+name+'(');assert.ok(at>=0,name);
 const open=text.indexOf('{',at);let depth=1,i=open+1;
 for(;depth&&i<text.length;i++){if(text[i]==='{')depth++;if(text[i]==='}')depth--;}
 assert.equal(depth,0,name);return text.slice(at,i);
}
const currentRuntime=fs.readFileSync(path.join(roots.current,'index.html'),'utf8');
const baseRuntime=fs.readFileSync(path.join(controls,'base8fb2/index.html'),'utf8');
const functionHashes={};
for(const name of ['nativeLunarSnapshot','nativeLunarSlot','moonRegistrationPoint']){
 const a=nativeFunction(baseRuntime,name),b=nativeFunction(currentRuntime,name);assert.equal(a,b,name);
 functionHashes[name]=sha(b);
}
const profile=root=>JSON.parse(fs.readFileSync(path.join(root,'moon/BUILD.json'),'utf8')).profile;
assert.deepEqual(profile(roots.current),profile(path.join(controls,'base8fb2')));
const before=JSON.parse(fs.readFileSync(path.join(results,'source-before.json'),'utf8'));
const after=JSON.parse(fs.readFileSync(path.join(results,'source-after.json'),'utf8'));
for(const [p,digest] of Object.entries(after.productionInputsSha256))assert.equal(sha(fs.readFileSync(path.join(roots.current,p))),digest,'Final source changed after manifest: '+p);
const changed=Object.keys(before.productionInputsSha256).filter(p=>before.productionInputsSha256[p]!==after.productionInputsSha256[p]);
const pixelOwners=['real-sky/native-preview.mjs','real-sky/native-encoding.mjs','real-sky/native-engine.mjs','real-sky/native-star-preview.mjs','real-sky/native-host.mjs','moon/moon-host.js','moon/assets/initial-compact.bin',
 ...Object.keys(before.productionInputsSha256).filter(p=>p.startsWith('real-sky/core/')||p.startsWith('moon/src/'))];
for(const p of pixelOwners)assert.equal(before.productionInputsSha256[p],after.productionInputsSha256[p],p);
const output={kind:'final-forward-input-reconciliation',frames:records.reduce((n,r)=>n+r.frames,0),
 changedProductionInputFiles:changed,unchangedPixelOwnerFiles:[...new Set(pixelOwners)],
 targetFunctionSha256IdenticalToBase8fb2:functionHashes,moonProfileIdenticalToBase8fb2:true,records};
fs.writeFileSync(path.join(results,'final-input-reconciliation.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({frames:output.frames,files:records.length,allFiniteInputChecksPassed:true,changedProductionInputFiles:changed}));
