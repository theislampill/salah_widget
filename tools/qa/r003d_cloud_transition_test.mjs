import assert from 'node:assert/strict';
import test from 'node:test';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {ROOT,sceneFixtures} from './r003d_corpus.mjs';
import {publicCloudInput} from './r003d_corpus_cloud.mjs';
import {CLOUD_REFERENCE,CLOUD_REFERENCE_SHA256,verifiedCloudTransitionFrames,verifyCloudFrame,motionPainter} from './r003d_cloud_transition.mjs';
import {nativeCloudDisplayFrame} from '../../real-sky/native-cloud-transfer.mjs';

const sha=b=>createHash('sha256').update(b).digest('hex');
const html=await readFile(path.join(ROOT,'src/native/index.html'),'utf8');
const refs=await readFile(path.join(ROOT,CLOUD_REFERENCE));
const data=JSON.parse(refs);
test('Static foreground painter preserves both canonical primary-corpus masks',async()=>{
  const manifest=JSON.parse(await readFile(path.join(ROOT,'docs/state-contracts/evidence/R003D/offline-20261201/corpus-manifest.json')));
  const start=manifest.scenes.find(s=>s.id==='broken-cloud');
  assert.equal(start.hashes.e0,data.frames[0].e0Sha256);
  assert.equal(start.hashes.fractional,data.frames[0].fractionalSha256);
  assert.equal(start.provenance.cloud.rgbaSha256,data.frames[0].cloudSha256);
  for(const id of ['broken-cloud','overcast']) {
    const f=manifest.scenes.find(s=>s.id===id);
    assert.equal(sha(publicCloudInput(id,f.fixture,html).rgba),f.provenance.cloud.rgbaSha256);
  }
});

test('Persistent cloud state: actual pixel/phase changes distinguish reset, frozen, omitted and misbound frames',async()=>{
  assert.equal(sha(refs),CLOUD_REFERENCE_SHA256);
  const fixture=sceneFixtures().find(s=>s.id==='broken-cloud').fixture;
  const producer=verifiedCloudTransitionFrames();
  try {
    const first=(await producer.next()).value, second=(await producer.next()).value;
    const bg=first.baseE0;assert.equal(sha(bg),first.baseE0Sha256);
    assert.equal(first.frameIndex,0);assert.equal(second.frameIndex,1);
    assert.equal(Date.parse(second.utc)-Date.parse(first.utc),1000);
    assert.equal(first.population,second.population);
    for(let k=0;k<3;k++) {
      assert.equal(second.coverage[k],first.coverage[k]+.08*(second.target[k]-first.coverage[k]));
      assert.ok(second.phase[k]>first.phase[k]);
    }
    const reset=motionPainter(html,fixture)(1000,second.coverage);
    const resetJoined=nativeCloudDisplayFrame(bg,reset.rgba);
    assert.deepEqual(reset.coverage,second.coverage);assert.deepEqual(reset.phase,[0,0,0]);
    const changed=resetJoined.reduce((n,v,i)=>n+(v!==second.e0[i]),0);
    assert.ok(changed>0);assert.equal(changed,data.controls.reset.changedJoinedChannels);
    for(const altered of [{e0:resetJoined},{e0:first.e0},{e0:bg},{fractional:first.fractional},
      {e1:second.e2},{sourceCommit:'0'.repeat(40)},{painterSha256:'0'.repeat(64)},{phase:reset.phase}]) {
      assert.throws(()=>verifyCloudFrame({...second,...altered},data.frames[1]),/Retained cloud transition mismatch/);
    }
    verifyCloudFrame(second,data.frames[1]);
  } finally {await producer.return();}
});

test('Retained 60-frame series has independent complete samples and 59 adjacent comparisons',()=>{
  assert.equal(data.frames.length,60);assert.equal(data.transitions.length,59);
  for(const key of ['cloudSha256','fractionalSha256','e0Sha256','e1Sha256','e2Sha256'])
    assert.equal(new Set(data.frames.map(f=>f[key])).size,60);
  for(const [i,f] of data.frames.entries()) {
    assert.equal(f.frameIndex,i);assert.equal(Date.parse(f.utc),Date.parse(data.frames[0].utc)+1000*i);
    assert.deepEqual(f.parity,{samples:325*530*3,mismatches:0});
    if(i)assert.equal(data.transitions[i-1].frameIndex,i);
  }
});
