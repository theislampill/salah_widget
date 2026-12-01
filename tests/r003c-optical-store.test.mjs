import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm,symlink} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {makeManifest,sha256,stableJson,summarizeRows} from '../tools/qa/r003c_optical_protocol.mjs';
import {validateManifest,beginAttempt,finishAttempt,readCellEvidence,readCampaignEvidence,
  createPanelPacket,validatePanelPacket,validatePanelResponsesPacket} from '../tools/qa/r003c_optical_store.mjs';

const identity={subjectCommit:'a'.repeat(40),tree:'b'.repeat(40),productSha256:'c'.repeat(64),instrumentSha256:'d'.repeat(64),fontSha256:'e'.repeat(64),buildIdentities:Object.fromEntries(['B','A1','alpha1','opacity1','resetRevert'].map((v,i)=>[v,String(i+1).repeat(64)]))};
const manifest=makeManifest(identity),cell=manifest.cells.find(c=>c.kind==='pair'&&c.rowIds.includes('S3-05b'));
async function receipt(out,c=cell,status='PASS'){
  const a=await beginAttempt(out,c,manifest),bytes=Buffer.from('bound image fixture');await writeFile(join(a.dir,'image.png'),bytes);
  const r=await finishAttempt(a,{status,complete:true,protocolQualified:true,reason:status==='FAIL'?'literal candidate criterion failed':'fixture',cleanup:{complete:true},processOwner:{cleanup:{complete:true}},network:{unexpected:[],proxyArrivals:[],failures:[]},
    observations:{acquisitionOnly:true,engine:{name:c.engine,version:'test-only'},binding:{fixture:{fontSha256:identity.fontSha256,sha256:c.fixtureSha256},builds:Object.fromEntries(Object.entries(identity.buildIdentities).map(([v,identitySha256])=>[v,{identitySha256}]))},samples:['B','B','A1',...(c.controls?['alpha1','opacity1']:[])].map(variant=>({variant,paths:{card:'image.png'}}))},
    artifacts:[{path:'image.png',bytes:bytes.length,sha256:sha256(bytes)}]},c,manifest);
  return {a,r};
}
async function temporary(fn){const dir=await mkdtemp(join(tmpdir(),'r003c-custody-'));try{await fn(dir);}finally{await rm(dir,{recursive:true,force:true});}}
test('a complete frozen manifest is required, not a plausible edited subset',()=>{
  assert.equal(validateManifest(manifest),manifest);
  assert.throws(()=>validateManifest({...manifest,cells:manifest.cells.slice(0,1)}),/complete frozen/);
  assert.throws(()=>validateManifest({...manifest,manifestSha256:'f'.repeat(64)}),/complete frozen/);
});
test('newest interrupted attempt supersedes old PASS; convenience cache has no authority',()=>temporary(async out=>{
  const {r}=await receipt(out);assert.equal((await readCellEvidence(out,cell,manifest)).latest.admission.resumePass,true);
  await beginAttempt(out,cell,manifest);
  await writeFile(join(out,'cells',cell.id,'result.json'),JSON.stringify(r));
  const read=await readCellEvidence(out,cell,manifest);assert.equal(read.latest.status,'NOT RUN');assert.equal(read.latest.admission.usable,false);assert.deepEqual(read.latest.rowIds,cell.rowIds);
  const report=summarizeRows(manifest,await readCampaignEvidence(out,manifest));assert.equal(report.rows['S3-05b'].latestPassed,0);assert.ok(report.rows['S3-05b'].notRun>0);
}));
test('qualified candidate FAIL stays usable/viewable, never resume PASS, and remains in report',()=>temporary(async out=>{
  await receipt(out,cell,'FAIL');let r=await readCellEvidence(out,cell,manifest);assert.equal(r.latest.admission.usable,true);assert.equal(r.latest.admission.resumePass,false);
  await receipt(out,cell,'PASS');r=await readCellEvidence(out,cell,manifest);assert.equal(r.attempts.length,2);
  assert.equal(summarizeRows(manifest,r.attempts).rows['S3-05b'].failedAttempts,1);
}));
test('edited image, receipt, wrong manifest/cell, missing file and symlink escape cannot be admitted',()=>temporary(async out=>{
  let {a}=await receipt(out);await writeFile(join(a.dir,'image.png'),'changed');assert.equal((await readCellEvidence(out,cell,manifest)).latest.admission.usable,false);
  ({a}=await receipt(out));const r=JSON.parse(await readFile(join(a.dir,'result.json'),'utf8'));r.cellId='wrong';await writeFile(join(a.dir,'result.json'),JSON.stringify(r));assert.equal((await readCellEvidence(out,cell,manifest)).latest.status,'NOT RUN');
  ({a}=await receipt(out));await rm(join(a.dir,'image.png'));assert.equal((await readCellEvidence(out,cell,manifest)).latest.admission.usable,false);
  if(process.platform!=='win32'){
    ({a}=await receipt(out));await writeFile(join(out,'outside.png'),'bound image fixture');await rm(join(a.dir,'image.png'));await symlink(join(out,'outside.png'),join(a.dir,'image.png'));assert.equal((await readCellEvidence(out,cell,manifest)).latest.admission.usable,false);
  }
  const stale=makeManifest({...identity,fontSha256:'f'.repeat(64)});assert.equal((await readCellEvidence(out,cell,stale)).latest.admission.usable,false);
}));
test('terminal receipts cannot be overwritten, and unbound sample paths fail admission',()=>temporary(async out=>{
  const {a,r}=await receipt(out);await assert.rejects(finishAttempt(a,r,cell,manifest),/EEXIST/);
  const next=await beginAttempt(out,cell,manifest);await writeFile(join(next.dir,'image.png'),'bound image fixture');
  const bad=structuredClone(r);bad.observations.samples[0].paths.card='unbound.png';
  const result=await finishAttempt(next,bad,cell,manifest);assert.equal(result.status,'INCONCLUSIVE');assert.match(result.reason,/unbound|artifact/i);
}));
test('immutable panel packet, source receipts, responses and copied bytes share one admission boundary',()=>temporary(async out=>{
  for(const c of manifest.cells.filter(c=>c.kind==='pair'&&c.rowIds.includes('S3-05b')))await receipt(out,c,c.id===cell.id?'FAIL':'PASS');
  const first=await createPanelPacket(out,manifest),second=await createPanelPacket(out,manifest);
  assert.notEqual(first.packId,second.packId);
  const before=await readFile(join(out,'panels',first.packId,'private-key.json'));
  const packet=await validatePanelPacket(out,manifest,first.packId);assert.equal(packet.key.sourceReceipts[cell.id],(await readCellEvidence(out,cell,manifest)).latest.receiptSha256);
  const responses={schema:'r003c-panel-responses/1',packId:first.packId,manifestSha256:manifest.manifestSha256,packetSha256:packet.packetSha256,judges:[]};
  await validatePanelResponsesPacket(out,manifest,responses);
  await assert.rejects(validatePanelResponsesPacket(out,manifest,{...responses,packId:second.packId}),/another viewing/);
  await writeFile(join(packet.dir,'public',packet.public.artifacts[0].path),'changed');
  await assert.rejects(validatePanelPacket(out,manifest,first.packId),/byte count|digest/);
  assert.deepEqual(await readFile(join(out,'panels',first.packId,'private-key.json')),before);
  const current=await validatePanelPacket(out,manifest,second.packId);
  const key={...current.key,packId:first.packId};await writeFile(join(current.dir,'private-key.json'),JSON.stringify(key));
  await assert.rejects(validatePanelPacket(out,manifest,second.packId),/binding/);
  const third=await createPanelPacket(out,manifest);await beginAttempt(out,cell,manifest);
  await assert.rejects(validatePanelPacket(out,manifest,third.packId),/not current|superseded/);
  await assert.rejects(createPanelPacket(out,manifest),/not current/);
}));
test('canonical JSON seals survive ordinary JSON serialization and reject nonfinite evidence',()=>{
  const a={z:undefined,list:[undefined,1],nested:{a:1,b:undefined}};assert.equal(stableJson(a),stableJson(JSON.parse(JSON.stringify(a))));assert.throws(()=>stableJson({bad:NaN}),/Nonfinite/);
});
