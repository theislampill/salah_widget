import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {readFile,writeFile,mkdtemp,rm,rename} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {ROOT,SCENE_IDS,WIDTH,HEIGHT,sceneFixtures,createCorpus,verifyCorpus,readFrame,oneUlpControl,parity,fractional} from './r003d_corpus.mjs';
import {joinEvidence,alignedSites} from './r003d_corpus_evidence.mjs';
import {renderNativeBackgroundPreview} from '../../real-sky/native-preview.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';
import {publicCloudInput} from './r003d_corpus_cloud.mjs';
const exec=promisify(execFile),sha=b=>createHash('sha256').update(b).digest('hex');

test('Binary64 round at the real native code edge changes after one ULP',()=>{
  const r=oneUlpControl();
  assert.equal(r.before.mismatches,0);assert.equal(r.after.mismatches,1);
  assert.equal(new BigUint64Array(Float64Array.of(r.u).buffer)[0]-new BigUint64Array(Float64Array.of(r.perturbed).buffer)[0],1n);
  assert.throws(()=>fractional(Float64Array.of(NaN,0,0),1),/Nonfinite/);
  assert.throws(()=>parity(Float64Array.of(1,0,0),Uint8Array.of(1,0,0,0)),/Nonopaque/);
});

test('Recorded civil times, both dusk depressions and cloud input refusal',()=>{
  const rows=sceneFixtures();
  assert.deepEqual(rows.map(s=>s.id),SCENE_IDS);
  assert.deepEqual(rows.map(s=>s.localTime),['15:15','12:30','17:43','18:07','05:50','22:30','12:30','12:30']);
  assert.ok(rows.slice(2,4).every(r=>Math.abs(r.targetSolarAltitude-r.solarAltitude)<.00001));
  assert.throws(()=>publicCloudInput('unknown',rows[0].fixture,''),/Unknown/);
  assert.throws(()=>publicCloudInput('broken-cloud',rows[0].fixture,''),/Unsupported/);
});

test('Public offline corpus, join controls and corrupt-input refusal',async t=>{
  const tmp=await mkdtemp(path.join(tmpdir(),'r003d corpus test ')),dir=path.join(tmp,'new corpus');
  try {
    // Limit heap to leave room for the real worker's typed arrays on small CI hosts.
    await exec(process.execPath,['--max-old-space-size=256',path.join(ROOT,'tools/qa/r003d_corpus.mjs'),'--out',dir]);
    const m=await verifyCorpus(dir);
    assert.deepEqual(m.scenes.map(s=>s.id),SCENE_IDS);
    assert.equal(m.refined.length,8);assert.equal(m.controls.length,2);
    assert.equal(m.sequence.length,0);
    for(const source of ['real-sky/core/src/photometry.mjs','real-sky/native-encoding.mjs','real-sky/native-engine.mjs',
      'real-sky/native-first-paint.mjs','src/native/index.html','vendor/real-sky/data/registered-starlight/V-nside128.json']){
      assert.equal(m.productSources.find(s=>s.path===source)?.sha256,sha(await readFile(path.join(ROOT,source))));
    }
    for(const f of [...m.scenes,...m.refined,...m.controls])assert.deepEqual(f.parity,{samples:WIDTH*HEIGHT*3,mismatches:0});
    for(const f of m.scenes.slice(0,6)){
      const r=renderNativeBackgroundPreview(f.fixture).raster;
      assert.equal(sha(encodeNativeFrame(r.linear,r.effectiveExposure)),f.hashes.e0);
    }
    assert.notEqual(m.scenes[6].hashes.e0,m.scenes[7].hashes.e0);
    assert.notEqual(m.scenes[6].hashes.e0,m.scenes[1].hashes.e0);
    await t.test('Real joins and independently registered head/tail discriminate double encode and phase shift',async()=>{
      const joins=await joinEvidence(m);
      for(const site of Object.values(joins))for(const row of Object.values(site.variants)) {
        assert.ok(row.activeChannels>0&&row.changedWithinSupport>0);assert.ok(row.singleBoundMet);
        assert.equal(row.discrimination,'DETECTED');assert.ok(row.extraRmsError);assert.ok(row.doubleMaxDeltaFromE0>1);
      }
      for(const row of Object.values(alignedSites(m.scenes[0].fixture).variants)) {
        assert.equal(row.firstPaintVsPreview,0);assert.equal(row.refinedPartitionVsPreview,0);
        assert.ok(row.shiftedRestartMismatches>0);
      }
    });
    await t.test('D-02 unchanged R0034 crop, quadratic fit and out-of-tolerance discriminator',async()=>{
      const {stdout}=await exec(process.env.R003D_PYTHON || 'python',[path.join(ROOT,'tools/qa/r003d_corpus_periodicity.py'),dir]);
      const d=JSON.parse(stdout);assert.equal(d.numericalReproduction,'PASS');assert.equal(d.outOfToleranceControl.residualToleranceMet,false);
    });
    await t.test('Retained identities reject re-signed wrong-tier bytes and changed ULP witnesses',async()=>{
      const manifestFile=path.join(dir,'manifest.json'), signature=path.join(dir,'manifest.sha256');
      const original=await readFile(manifestFile), refinedFile=path.join(dir,m.refined[0].e0Path);
      const originalRefined=await readFile(refinedFile);
      async function install(bytes) {
        await writeFile(manifestFile,bytes);await writeFile(signature,sha(bytes)+'\n');
      }
      try {
        const wrong=structuredClone(m);
        const preview=wrong.scenes[0],refined=wrong.refined[0];
        for(const k of ['hashes','storedHashes'])refined[k].e0=preview[k].e0;
        await writeFile(refinedFile,await readFile(path.join(dir,preview.e0Path)));
        await install(JSON.stringify(wrong));
        await assert.rejects(()=>verifyCorpus(dir),/Retained frame identity mismatch/);
        await assert.rejects(()=>exec(process.env.R003D_PYTHON || 'python',
          [path.join(ROOT,'tools/qa/r003d_corpus_periodicity.py'),dir]),/Retained frame identity mismatch/);
        await writeFile(refinedFile,originalRefined);
        const witness=structuredClone(m);witness.oneUlpControl.after.mismatches=0;
        await install(JSON.stringify(witness));
        await assert.rejects(()=>verifyCorpus(dir),/one-ULP witness mismatch/);

        // Object-member order has no JSON meaning; array order remains binding.
        const reordered=JSON.stringify(m,(_,value)=>value && typeof value==='object' && !Array.isArray(value)?
          Object.fromEntries(Object.entries(value).reverse()):value);
        await install(reordered);
        assert.equal((await verifyCorpus(dir)).scenes.length,8);
        const {stdout}=await exec(process.env.R003D_PYTHON || 'python',
          [path.join(ROOT,'tools/qa/r003d_corpus_periodicity.py'),dir]);
        assert.equal(JSON.parse(stdout).numericalReproduction,'PASS');
      } finally {await writeFile(refinedFile,originalRefined);await install(original);}
    });
    await t.test('Fresh destination, missing inputs, rehashed stale manifest, corrupt payload and traversal rejected',async()=>{
      await assert.rejects(()=>createCorpus(dir),{code:'EEXIST'});
      await assert.rejects(()=>createCorpus(dir,{privateMask:'sentinel'}),/Invalid corpus options/);
      const legacy={...m.scenes[0]};delete legacy.storedHashes;
      for(const kind of ['linear','fractional','e0']){
        const key=kind+'Path';legacy[key]=legacy[key].slice(0,-3);
        const compressed=await readFile(path.join(dir,m.scenes[0][key]));
        await writeFile(path.join(dir,legacy[key]),gunzipSync(compressed));
      }
      assert.equal(sha((await readFrame(dir,legacy)).e0),m.scenes[0].hashes.e0);
      await assert.rejects(()=>verifyCorpus(path.join(tmp,'missing')),{code:'ENOENT'});
      await assert.rejects(()=>readFrame(dir,{...m.scenes[0],e0Path:'../bad.rgba8'}),/artifact path/);
      const file=path.join(dir,m.scenes[0].e0Path), bytes=await readFile(file);
      await rename(file,file+'.aside');await assert.rejects(()=>readFrame(dir,m.scenes[0]),{code:'ENOENT'});
      const changed=Buffer.from(bytes);changed[0]^=1;await writeFile(file,changed);
      await assert.rejects(()=>readFrame(dir,m.scenes[0]),/SHA-256 mismatch/);
      await rename(file+'.aside',file);
      const manifestFile=path.join(dir,'manifest.json'), sig=path.join(dir,'manifest.sha256');
      const corrupt=JSON.stringify({...m,sourceCommit:'0'.repeat(40)});
      await writeFile(manifestFile,corrupt);
      await assert.rejects(()=>verifyCorpus(dir),/Manifest SHA-256/);
      await writeFile(sig,sha(corrupt)+'\n');
      await assert.rejects(()=>verifyCorpus(dir),/Stale product identity/);
      const wrong=structuredClone(m);wrong.scenes[0].fixture.weather.temp++;
      const misbound=JSON.stringify(wrong);await writeFile(manifestFile,misbound);await writeFile(sig,sha(misbound)+'\n');
      await assert.rejects(()=>verifyCorpus(dir),/Mismatched fixture/);
    });
  } finally {await rm(tmp,{recursive:true,force:true});}
});
