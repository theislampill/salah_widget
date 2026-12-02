import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  stableJson, sha256, makeManifest, selectCells, prayerFixture, encodePng, decodePng,
  inspectPair, measureContrast, assessWithdrawal, runQueue, summarizeRows,
  validatePanelResponses, buildBlindTrials
} from '../tools/qa/r003c_optical_protocol.mjs';
import {variantSource} from '../tools/qa/r003c_optical_build.mjs';
import {adjudicate} from '../tools/qa/r003c_optical_measurement.mjs';

const identity = {subjectCommit:'a'.repeat(40), tree:'b'.repeat(40), productSha256:'c'.repeat(64), instrumentSha256:'d'.repeat(64), fontSha256:'e'.repeat(64)};
const pixel = (r,g=r,b=r) => ({width:1,height:1,data:Buffer.from([r,g,b,255])});
const cell0 = () => makeManifest(identity).cells[0];
test('manifest is deterministic, binds every cell and covers both entries, DPRs and all engines', () => {
  const a=makeManifest(identity), b=makeManifest({...identity});
  assert.equal(stableJson(a),stableJson(b));
  assert.equal(new Set(a.cells.map(x=>x.id)).size,a.cells.length);
  for(const engine of ['chromium','firefox','webkit']) for(const dpr of [1,2]) for(const entry of ['index.html','offline.html']) {
    const cells=a.cells.filter(x=>x.engine===engine&&x.dpr===dpr&&x.entry===entry);
    assert.equal(cells.filter(x=>x.kind==='pair').length,32);
    for(const action of ['scene','weather','no-timetable']) assert.ok(cells.some(x=>x.action===action&&x.kind==='withdrawal'));
    for(const motion of ['full','reduced','override']) assert.ok(cells.some(x=>x.kind==='motion'&&x.motion===motion));
  }
  assert.notEqual(a.manifestSha256,makeManifest({...identity,fontSha256:'f'.repeat(64)}).manifestSha256);
  assert.throws(()=>makeManifest({...identity,subjectCommit:'main'}),/identity/);
});
test('selection refuses mistakes and diagnose includes every engine after failures', async () => {
  const m=makeManifest(identity);
  assert.throws(()=>selectCells(m,{cell:'typo'}),/Unknown cell/);
  assert.throws(()=>selectCells(m,{engine:'safari'}),/engine/);
  assert.throws(()=>selectCells(m,{dpr:3}),/DPR/);
  const cells=selectCells(m,{diagnose:true});
  for(const engine of ['chromium','firefox','webkit']) {
    assert.ok(cells.some(c=>c.engine===engine&&c.kind==='pair'&&c.controls));
    assert.ok(cells.some(c=>c.engine===engine&&c.kind==='fixture-control'));
    assert.ok(cells.some(c=>c.engine===engine&&c.action==='no-timetable'));
  }
  const visited=[], receipts=[];
  const result=await runQueue(cells,async c=>{visited.push(c.id);throw new Error('seeded crash');}, {timeoutMs:1000,onResult:r=>receipts.push(r)});
  assert.equal(visited.length,cells.length);
  assert.equal(receipts.length,cells.length);
  assert.ok(result.every(x=>x.status==='NOT RUN'));
});
test('fixture cloning follows requested day including month/year edges and next-day Hijri',()=>{
  const c=cell0(), current=prayerFixture(c,'21-06-2026'), next=prayerFixture(c,'22-06-2026');
  assert.equal(current.data.date.gregorian.date,'21-06-2026');
  assert.equal(next.data.date.gregorian.day,'22');
  assert.equal(current.data.meta.timezone,c.site.zone);
  assert.notEqual(current.data.date.hijri.date,next.data.date.hijri.date);
  assert.equal(prayerFixture({...c,date:'2026-12-31'},'01-01-2027').data.date.gregorian.month.en,'January');
  assert.throws(()=>prayerFixture(c,'31-02-2026'),/date/);
  assert.throws(()=>prayerFixture(c,'2026-06-21'),/date/);
});
test('PNG metrics retain actual changes even inside measured B/B envelope',()=>{
  const b=encodePng(pixel(20)), repeat=encodePng(pixel(23)), a=encodePng(pixel(22));
  const result=inspectPair(b,repeat,a,{dpr:1,regions:{fan:{x:0,y:0,width:1,height:1}}});
  assert.equal(result.regions.fan.changedPixels,1);
  assert.equal(result.regions.fan.aboveEnvelopePixels,0);
  assert.equal(result.regions.fan.maxCodeDelta,2);
  assert.equal(result.regions.fan.envelopeMaxCodeDelta,3);
  assert.equal(result.regions.fan.everywhereAtMostOneCode,false);
  assert.equal(inspectPair(b,b,b,{dpr:1,regions:{fan:{x:0,y:0,width:1,height:1}}}).regions.fan.maxCodeDelta,0);
});
test('RGB differences and outside-fan changes remain visible to adjudication',()=>{
  const b={width:2,height:1,data:Buffer.from([10,10,10,255,10,10,10,255])}, a={...b,data:Buffer.from([10,10,10,255,30,0,10,255])};
  const r=inspectPair(encodePng(b),encodePng(b),encodePng(a),{dpr:1,regions:{fan:{x:0,y:0,width:1,height:1}}});
  assert.equal(r.regions.fan.changedPixels,0);
  assert.equal(r.whole.changedPixels,1);
  assert.equal(r.whole.aboveEnvelopePixels,1);
  assert.throws(()=>inspectPair(encodePng(b),encodePng(pixel(0)),encodePng(a)),/dimensions/);
});
test('PNG decoder rejects corrupt/truncated/unsupported inputs rather than zero-delta pass',()=>{
  const good=encodePng(pixel(125));
  assert.deepEqual(decodePng(good).data,pixel(125).data);
  assert.throws(()=>decodePng(good.subarray(0,good.length-5)),/PNG/);
  const bad=Buffer.from(good);bad[bad.length-5]^=1;
  assert.throws(()=>decodePng(bad),/PNG/);
  assert.throws(()=>decodePng(Buffer.from('not an image')),/PNG/);
  assert.throws(()=>inspectPair(good,good,good,{regions:{fan:{x:2,y:0,width:1,height:1}}}),/region/);
});
test('WCAG contrast reads browser-composited pixels; the actual past-row group disproves double alpha',async()=>{
  const text=[{id:'r1',rect:{x:0,y:0,width:1,height:1},color:[255,255,255,1]}];
  assert.equal(measureContrast(pixel(0),text,1,pixel(255))[0].minimum,21);
  assert.equal(measureContrast(pixel(255),text,1,pixel(255))[0].minimum,1);
  const source=await readFile(new URL('../src/native/index.html',import.meta.url),'utf8');assert.match(source,/\.p\.past\{opacity:\.42/);
  // Captured background: .42 * 38 = 15.96 ->16. Correct opaque-white
  // foreground in that original group: .42*255 =107.1 ->107. The old
  // double composition produced116.38 and incorrectly measured4.09.
  const actual=measureContrast(pixel(16),[{...text[0],color:[255,255,255,.42]}],1,pixel(107))[0].minimum;
  const lin=c=>(c/255<=.04045?c/255/12.92:((c/255+.055)/1.055)**2.4);
  const wrong=(lin(.42*255+.58*16)+.05)/(lin(16)+.05);
  assert.ok(actual>3.56&&actual<3.58);assert.ok(wrong>4.08&&wrong<4.10);assert.ok(wrong-actual>.5);
  assert.throws(()=>measureContrast(pixel(0),text,1),/foreground/);
  assert.throws(()=>measureContrast(pixel(0),[],1,pixel(255)),/text/);
  const big={width:3,height:1,data:Buffer.from([255,255,255,255,0,0,0,255,255,255,255,255])};
  assert.equal(measureContrast(big,[{id:'inset',rect:{x:.1,y:0,width:1.9,height:1}}],1,{...big,data:Buffer.alloc(12,255)})[0].minimum,21);
});
test('literal withdrawal failure is preserved even when visibility suppresses the stale scalar',()=>{
  const trace={clock:'real',stimulusFrame:2,before:{scalar:.64,fast:false,transitionSeconds:1.6},frames:[
    {frame:1,nowMs:0,scalar:.64,opacity:.64,visibility:'visible'},
    {frame:2,nowMs:16,scalar:.64,opacity:0,visibility:'hidden'},
    {frame:3,nowMs:32,scalar:0,opacity:0,visibility:'hidden'}]};
  const r=assessWithdrawal(trace,{action:'scene'});
  assert.equal(r.status,'FAIL');assert.equal(r.literalZero,false);assert.equal(r.suppressed,true);
  assert.equal(assessWithdrawal({...trace,clock:'mocked'},{action:'weather'}).status,'INCONCLUSIVE');
  assert.equal(assessWithdrawal({...trace,frames:trace.frames.slice(0,1)},{action:'scene'}).status,'NOT RUN');
  assert.equal(assessWithdrawal({...trace,frames:trace.frames.map(f=>f.frame===2?{...f,scalar:0}:f)},{action:'scene'}).status,'PASS');
});
test('timeout is NOT RUN, cleanup is awaited and the next bounded control still runs',async()=>{
  const seen=[], cells=[{id:'slow'},{id:'next'}];
  const results=await runQueue(cells,async(c,{signal})=>{
    if(c.id==='slow') await new Promise(resolve=>signal.addEventListener('abort',()=>setTimeout(()=>{seen.push('cleaned');resolve();},5),{once:true}));
    else seen.push('next');
    return {status:'PASS'};
  },{timeoutMs:10,cleanupTimeoutMs:100});
  assert.equal(results[0].status,'NOT RUN');assert.match(results[0].reason,/timeout/i);
  assert.deepEqual(seen,['cleaned','next']);assert.equal(results[1].status,'PASS');
});
test('timeout retains an explicit cleanup failure; task settlement is not resource evidence',async()=>{
  const results=await runQueue([{id:'late',rowIds:['S3-07']}],async(c,{signal})=>{
    await new Promise(r=>signal.addEventListener('abort',()=>setTimeout(r,2),{once:true}));
    return {status:'FAIL',reason:'literal candidate failure',cleanup:{complete:false,errors:['owned descendant still active']},processOwner:{cleanup:{complete:false,errors:['owned descendant still active']}}};
  },{timeoutMs:5,cleanupTimeoutMs:100});
  assert.equal(results[0].status,'NOT RUN');assert.equal(results[0].cleanup.complete,false);
  assert.deepEqual(results[0].cleanup.errors,['owned descendant still active']);
  assert.equal(results[0].processOwner.cleanup.complete,false);assert.equal(results[0].priorCandidateStatus,'FAIL');
  const controller=new AbortController();
  const interrupted=await runQueue([{id:'abort'}],async()=>{
    controller.abort();return {status:'NOT RUN',priorCandidateStatus:'FAIL',cleanup:{complete:false,errors:['earlier cleanup failure']}};
  },{signal:controller.signal});
  assert.equal(interrupted[0].priorCandidateStatus,'FAIL');assert.equal(interrupted[0].cleanup.complete,false);
});
test('row summary retains failed required attempts and never assigns human acceptance',()=>{
  const m=makeManifest(identity), c=m.cells.find(c=>c.kind==='withdrawal');
  const results=[{cellId:c.id,status:'FAIL',rowIds:c.rowIds,reason:'literal scalar stale'}, {cellId:c.id,status:'PASS',rowIds:c.rowIds}];
  const r=summarizeRows(m,results);
  assert.equal(r.rows['S3-07'].failedAttempts,1);
  assert.notEqual(r.rows['S3-07'].status,'PASS');
  assert.equal(r.rows['S3-10'].status,'OWNER');
  assert.equal(r.rows['S3-09'].status,'NOT OBSERVED');
});
test('blind allocations conceal controls and require a sequential five-judge record with both control kinds',()=>{
  const exhibits=[{id:'x',stratum:'chromium-dpr1-index',a:'a.png',b:'b.png',positive:'p.png'}];
  const pack=buildBlindTrials(exhibits,'test-only-seed');
  assert.equal(pack.public.trials.length,3);
  assert.ok(!JSON.stringify(pack.public).includes('positive'));
  const answers=Array.from({length:5},(_,i)=>({judge:'judge'+i,sequence:i+1,startedAt:100*i,finishedAt:100*i+90,physical:'reviewed',experiential:'reviewed',responses:pack.private.trials.map(t=>({id:t.id,answer:t.kind==='identical'?'same':'different'}))}));
  assert.equal(validatePanelResponses(pack.private,answers).status,'PASS');
  const bad=structuredClone(answers);bad[2].responses.find(x=>pack.private.trials.find(t=>t.id===x.id).kind==='identical').answer='different';
  assert.equal(validatePanelResponses(pack.private,bad).status,'FAIL');
  assert.equal(validatePanelResponses(pack.private,answers.slice(0,4)).status,'NOT RUN');
  const overlap=structuredClone(answers);overlap[1].startedAt=20;
  assert.equal(validatePanelResponses(pack.private,overlap).status,'FAIL');
});
test('disposable subjects preserve troughs and remove only the declared reset, never other optics',async()=>{
  const builder=await readFile(new URL('../tools/build_native.py',import.meta.url),'utf8'),source=await readFile(new URL('../src/native/index.html',import.meta.url),'utf8');
  assert.deepEqual(variantSource(builder,source,'B'),{builder,source});
  const a=variantSource(builder,source,'A1');assert.equal(a.source,source);assert.equal(builder.length-a.builder.length,'.atmo .anticrep,'.length);
  const alpha=variantSource(builder,source,'alpha1');assert.equal(alpha.source.split('rgba(255,238,222,0)').length,source.split('rgba(255,238,222,0)').length);assert.ok(alpha.source.includes('rgba(255,238,222,1) 2.6deg'));
  const reset=variantSource(builder,source,'resetRevert');assert.equal(source.length-reset.source.length,'"--anticrep",'.length);assert.ok(reset.source.includes('["--ray","--sunhalo","--sundogs","--sunpillar"]'));
  assert.throws(()=>variantSource(builder.replace('.atmo .anticrep,',''),source,'A1'),/Source drift/);
});
test('optical adjudication refuses fake clean acquisition, stale gates and missing row evidence',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'r003c-measure-'));
  try{
    const im={width:325,height:530,data:Buffer.alloc(325*530*4)};for(let i=3;i<im.data.length;i+=4)im.data[i]=255;
    const bb=encodePng(im),ff=encodePng({...im,data:Buffer.alloc(im.data.length,255)});await writeFile(join(dir,'b.png'),bb);await writeFile(join(dir,'f.png'),ff);
    const regions=Object.fromEntries(['header','footer',...Array.from({length:6},(_,i)=>'row'+(i+1))].map((r,i)=>[r,{x:1,y:i*30+1,width:100,height:20}]));
    const texts=Object.entries(regions).map(([region,rect])=>({id:region+'-text',region,rect,sampleRect:rect,color:[255,255,255,1],isolatedOwner:true,placementVerified:true,restorationVerified:true,swatch:{geometryVerified:true},backgroundSource:{path:'b.png',sha256:sha256(bb)},foregroundSource:{path:'f.png',sha256:sha256(ff)}}));
    const sample=variant=>({variant,admission:{ok:true},regions,texts,paths:{card:'b.png',background:'b.png',foreground:'f.png'},contrast:{phaseRestored:true,boxesRestored:true,cleanup:{complete:true}},fan:{scalar:0,display:variant==='B'?'none':'block'}});
    const raw={status:'PASS',artifacts:[{path:'b.png',sha256:sha256(bb),bytes:bb.length},{path:'f.png',sha256:sha256(ff),bytes:ff.length}],observations:{acquisitionOnly:true,matching:{ok:true},samples:[sample('B'),sample('B'),sample('A1')]},network:{unexpected:[],proxyArrivals:[],failures:[]},cleanup:{complete:true}};
    const cell={kind:'pair',mode:'natural',weather:'clear',time:'07:30',dpr:1,controls:false};
    const good=await adjudicate(raw,cell,dir);assert.equal(good.status,'PASS');assert.equal(good.measurement.contrast.length,8);assert.equal(good.measurement.pixels.whole.changedPixels,0);
    await rm(join(dir,'changed-pixels.png'));
    const wrong=structuredClone(raw);wrong.observations.samples[2].fan.scalar=.64;
    const failed=await adjudicate(wrong,cell,dir);assert.equal(failed.status,'FAIL');assert.equal(failed.complete,true);assert.equal(failed.protocolQualified,true);assert.match(failed.reason,/gate|scalar/);
    await rm(join(dir,'changed-pixels.png'));
    const noProvenance=structuredClone(raw);delete noProvenance.observations.samples[2].texts[0].foregroundSource;
    const withheld=await adjudicate(noProvenance,cell,dir);assert.equal(withheld.status,'INCONCLUSIVE');assert.equal(withheld.protocolQualified,false);
    assert.equal((await adjudicate({...raw,network:{...raw.network,proxyArrivals:[{}]}},cell,dir)).status,'INCONCLUSIVE');
    assert.equal((await adjudicate({...raw,observations:{...raw.observations,matching:{ok:false}}},cell,dir)).status,'INCONCLUSIVE');
  }finally{await rm(dir,{recursive:true,force:true});}
});
