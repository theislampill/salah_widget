import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdtemp,mkdir,rm,writeFile,readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {inventory,requested,launchSpec,executeOrder,summarize,allowedRequest,attachIsolation,verifyIsolation} from './r003d_campaign_plan.mjs';
import {parseArgs,resolvePackage,manifestIdentity,runCampaign,boundedChild,expectedFiles,validateReceipt,verifyReference} from './r003d_campaign.mjs';
import {workerReceipt,retainObservation,readJson,envelope} from './r003d_campaign_receipts.mjs';
import {verifyStyle,serveFrames,cloudReader} from './r003d_campaign_worker.mjs';

const hash=b=>createHash('sha256').update(b).digest('hex');
async function scratch(t){const dir=await mkdtemp(path.join(tmpdir(),'r003d campaign '));t.after(()=>rm(dir,{recursive:true,force:true}));return dir;}
const all=inventory(),diagnostics=all.filter(c=>c.kind==='diagnose');
test('exact matrix, paired images, ID mapping and independent headed preferences',()=>{
  assert.equal(all.length,282);assert.equal(new Set(all.map(c=>c.id)).size,282);
  const scenes=all.filter(c=>c.kind==='scene');assert.equal(scenes.length,192);
  for(const engine of ['chromium','firefox','webkit'])for(const dpr of [1,1.25,1.5,2])for(const layout of ['main','S1'])
    assert.equal(new Set(scenes.filter(c=>c.engine===engine&&c.dpr===dpr&&c.layout===layout).map(c=>c.fixture)).size,8);
  assert.equal(expectedFiles(scenes[0]).length,38);
  assert.deepEqual([...new Set(all.flatMap(c=>c.rows))].sort(),['D-05','D-06','D-07','D-08','D-09','D-10','D-13']);
  assert.deepEqual(requested(all,{diagnose:true}).map(c=>c.engine),['chromium','firefox','webkit']);
  assert.throws(()=>requested(all,{cell:'chromium--headless--3--S1--day'}),/unknown cell/);
  assert.throws(()=>requested(all,{diagnose:true,cell:all[0].id}),/either/);
  const hw=launchSpec('firefox','hardware'),sw=launchSpec('firefox','software');
  assert.equal(hw.headless,false);assert.equal(sw.headless,false);assert.notDeepEqual(hw,sw);
  assert.notDeepEqual(inventory('hardware')[0].id,inventory('software')[0].id);
});
test('verbatim product glass rule and loopback-only URL predicate',async()=>{
  assert.equal((await verifyStyle()).length,64);
  const origin='http://127.0.0.1:13401';
  assert.ok(allowedRequest(origin+'/?x=outside',origin));
  for(const u of [origin+'0/',origin.replace('127.0.0.1','127.0.0.1.example'),origin.replace('http:','https:'),'http://127.0.0.1:8080',
    'file:///not-served','ws://127.0.0.1:13401','http://user@127.0.0.1:13401','http://r003d-denied.invalid/probe'])assert.equal(allowedRequest(u,origin),false,u);
  const handlers={};
  const log=await attachIsolation({route:async(_,f)=>handlers.http=f,routeWebSocket:async(_,f)=>handlers.ws=f,on:(k,f)=>handlers[k]=f},origin);
  async function attempt(u){let state;await handlers.http({request:()=>({url:()=>u}),abort:async()=>state='blocked',continue:async()=>state='allowed'});return state;}
  assert.equal(await attempt(origin+'/'),'allowed');
  assert.equal(await attempt('http://r003d-denied.invalid/probe'),'blocked');
  let closed=false;handlers.ws({url:()=>'ws://r003d-denied.invalid/probe',close:()=>closed=true});assert.ok(closed);
  verifyIsolation(log,true);handlers.response({url:()=>'http://different.invalid/'});assert.throws(()=>verifyIsolation(log,true),/isolation failed/);
});
test('real loopback asset serving exposes only public fixture keys; errors on changed bytes',async t=>{
  const dir=await scratch(t),data=Buffer.from([2,4,8]);await writeFile(path.join(dir,'source.bin'),data);
  const gz=gzipSync(data);await writeFile(path.join(dir,'compressed.gz'),gz);
  const compressed={id:'gz',linearPath:'compressed.gz',hashes:{linear:hash(data)},storedHashes:{linear:hash(gz)}};
  const frames={scenes:[compressed,{id:'day',linearPath:'source.bin',hashes:{linear:hash(data)},exposure:12}],controls:[],sequence:[]};
  const {origin,close}=await serveFrames(dir,frames,new Set(),dir);t.after(close);
  assert.deepEqual(Buffer.from(await (await fetch(origin+'/frame/day/linear')).arrayBuffer()),data);
  const zipped=await fetch(origin+'/frame/gz/linear');assert.equal(zipped.headers.get('content-encoding'),'gzip');
  assert.deepEqual(Buffer.from(await zipped.arrayBuffer()),data);
  assert.equal((await fetch(origin+'/unlisted')).status,404);
  assert.equal((await fetch(origin+'/')).headers.get('content-security-policy').includes("worker-src 'none'"),true);
  await writeFile(path.join(dir,'source.bin'),'wrong');assert.equal((await fetch(origin+'/frame/day/linear')).status,404);
});
test('package path syntax, fatal input validation and ordinary Windows operator options',async t=>{
  const dir=await scratch(t),pkg=path.join(dir,'local package');
  await mkdir(pkg);await writeFile(path.join(pkg,'package.json'),'{"main":"entry.cjs"}');const entry=path.join(pkg,'entry.cjs');await writeFile(entry,'module.exports={}');
  for(const input of [pkg,pkg+path.sep,entry,path.join(pkg,'package.json'),pathToFileURL(entry).href])assert.equal(await resolvePackage(input),entry);
  const opts=parseArgs(['--corpus',dir,'--out='+dir,'--playwright',pkg+path.sep,'--headed-firefox=software','--timeout-ms','123']);
  assert.equal(opts.timeoutMs,123);assert.equal(opts.headed,'software');assert.equal(opts.playwright,pkg+path.sep);
  for(const bad of ['0','NaN','Infinity','1ms'])assert.throws(()=>parseArgs(['--corpus',dir,'--out',dir,'--playwright',pkg,'--timeout-ms',bad]));
  const m='{"schema":"test"}';await writeFile(path.join(dir,'manifest.json'),m);await writeFile(path.join(dir,'manifest.sha256'),hash(m)+'\n');
  assert.equal((await manifestIdentity(dir)).sha,hash(m));await writeFile(path.join(dir,'manifest.json'),m+' ');
  await assert.rejects(manifestIdentity(dir),/SHA-256/);
  const reference={scenes:[{id:'day',hashes:{e0:hash('real bytes')}}],refined:[],controls:[],sequence:[]};
  const changed=structuredClone(reference);changed.scenes[0].hashes.e0=hash('different but locally self-consistent');
  verifyReference(reference,structuredClone(reference));assert.throws(()=>verifyReference(changed,reference),/retained corpus mismatch/);
});
test('diagnose preserves earlier FAIL, attempts later engines, absence cannot aggregate as success',async()=>{
  const seen=[];
  const result=await executeOrder(diagnostics,async c=>{
    seen.push(c.engine);
    if(c.engine==='chromium')return {status:'FAIL',reason:'discriminator missed'};
    if(c.engine==='firefox')throw Error('engine crashed');
    return {status:'MEASURED'};
  },{diagnose:true});
  assert.deepEqual(seen,['chromium','firefox','webkit']);assert.equal(result.failures,1);assert.equal(result.missing,1);
  assert.equal(result.acquisition,'FAIL');assert.equal(result.ledger[0].status,'FAIL');assert.equal(result.ledger[1].status,'NOT RUN');
  assert.equal(summarize(all,new Map()).acquisition,'INCOMPLETE');
});
test('actual subprocess timeout, crash and interruption remain NOT RUN',async t=>{
  const dir=await scratch(t),worker=path.join(dir,'fake child.mjs');
  await writeFile(worker,"export async function acquire({mode}){if(mode==='crash')process.exit(23);if(mode==='done')return {status:'MEASURED'};return new Promise(()=>setInterval(()=>{},10000));}");
  const result=await boundedChild({mode:'done'},{worker,timeoutMs:2147483647});assert.equal(result.status,'MEASURED');assert.equal(result.cleanup,'VERIFIED');
  assert.match((await boundedChild({mode:'crash'},{worker,timeoutMs:10000})).reason,/23/);
  assert.deepEqual(await boundedChild({mode:'hang'},{worker,timeoutMs:200}),{status:'NOT RUN',reason:'cell timeout',cleanup:'VERIFIED'});
  const controller=new AbortController();
  const stop=boundedChild({mode:'hang'},{worker,timeoutMs:10000,signal:controller.signal});controller.abort();
  assert.deepEqual(await stop,{status:'NOT RUN',reason:'interrupted',cleanup:'VERIFIED'});
});
function timingPayload(cell,timing){
  return {status:'MEASURED',reason:null,failures:[],environment:{engine:cell.engine,loadedFrames:['ramp'],engineVersion:'mock',executable:'mock.exe',
    launch:launchSpec(cell.engine),clips:{card:{x:0,y:0,width:325,height:530},rows:{x:100,y:380,width:200,height:120},source:{x:100,y:380,width:200,height:120}},
    glassRuleSHA256:'b8756566543d8691eb0fc4e2fb14e777fb11cf5b864d01d5a3953f51b8e9c10b',
    geometry:{layout:cell.layout,userAgent:'mock',platform:'offline',dpr:1,card:{x:0,y:0,width:325,height:530},canvas:{x:0,y:0,width:325,height:530},backing:[325,530],rows:{x:16,y:359,width:293,height:141},renderer:null,computedFilter:'none'}},
    files:{},isolation:{origin:'http://127.0.0.1:9',continuedOrigins:{'http://127.0.0.1:9':1},allowedLocal:1,externalAllowed:0,externalResponses:0},grain:'HELD',measurements:{timing}};
}
test('controller binds inputs, preserves failures and supports single-cell repair and partial inventories',async t=>{
  const dir=await scratch(t),cell=all.find(c=>c.kind==='timing'),args={out:dir,cell:cell.id,timeoutMs:300,resume:false};
  const cfg={candidate:'candidate-a',manifest:'m1',engine:'e1'};
  const bind=async()=>({config:{...cfg},entry:'none',sha:'synthetic'});
  const timing=Object.fromEntries(['E0','E1','E2','N1','N2','N3'].map(v=>[v,{repeats:100,medianMs:4,p95Ms:5,repeatBytesIdentical:v!=='N1'}]));
  let launches=0;
  const execute=async input=>{launches++;return {...await workerReceipt(input,timingPayload(input.cell,timing)),cleanup:'VERIFIED'};};
  const interrupted=await runCampaign(args,{bind,execute:async()=>({status:'NOT RUN',reason:'cell timeout',cleanup:'VERIFIED'})});
  assert.equal(interrupted.campaign.measured,0);assert.equal(interrupted.ledger[0].status,'NOT RUN');
  const file=path.join(dir,cell.id,'result.json');
  assert.equal(JSON.parse(await readFile(file)).payload.status,'NOT RUN');
  args.resume=true;
  const repaired=await runCampaign(args,{bind,execute});
  assert.equal(repaired.measured,1);assert.equal(repaired.campaign.missing,281);assert.equal(repaired.campaign.acquisition,'INCOMPLETE');
  assert.deepEqual(repaired.ledger[0].rows,['D-13']);
  for(const key of ['candidate','manifest','engine']){const old=cfg[key];cfg[key]+='-new';await assert.rejects(runCampaign(args,{bind,execute}),/stale resume binding/);cfg[key]=old;}
  assert.equal(launches,1);
  const record=JSON.parse(await readFile(file));const binding=record.binding;
  await assert.rejects(validateReceipt({...record,id:diagnostics[0].id},{cell,binding,out:dir}),/wrong-cell/);
  const dropped=structuredClone(record);dropped.payload.measurements.timing.N1.repeatBytesIdentical=true;dropped.seal=hash(JSON.stringify(dropped.payload));
  await assert.rejects(validateReceipt(dropped,{cell,binding,out:dir}),/worker receipt differs/);
  await writeFile(file,'{"truncated":');const truncated=await runCampaign(args,{bind,execute});
  assert.equal(truncated.measured,1);assert.equal(truncated.campaign.measured,1);assert.equal(launches,2);
  assert.ok((await readdir(path.dirname(file))).some(n=>n.startsWith('rejected-')));
  const failed=await runCampaign(args,{bind:async()=>{throw Error('wrong manifest');},execute});
  assert.equal(failed.missing,1);assert.equal(failed.ledger[0].status,'NOT RUN');
});


test('PNG-phase discriminator, matched-region residual and null carrier on synthetic pixels',async()=>{
  const {periodDrift,patternPhase,presentedRegion}=await import('./r003d_campaign_pixels.mjs');
  for(const dpr of [1,1.25,1.5,2])for(const main of [false,true]){
    const cssWidth=main?323:325,x=main?1:0;
    const width=Math.ceil(325*dpr),height=Math.ceil(180*dpr);
    const data=new Uint8ClampedArray(width*height*4);
    for(let i=0;i<data.length/4;i++){
      const sx=(((i%width+.5)/dpr-x)*325/cssWidth-.5);
      const raw=128+80*Math.cos(2*Math.PI*sx/4);
      data.set([raw,raw,raw,255],i*4);
    }
    const image={width,height,data},geometry={x,y:0,width:cssWidth,height:530};
    const observed=periodDrift(image,geometry,dpr);
    assert.ok(Math.abs(observed.driftPx-(main?2:0))<=.3,JSON.stringify(observed));
    const wrong=periodDrift(image,{x,width:325},dpr);
    if(main)assert.ok(Math.abs(wrong.driftPx-wrong.expectedPx)>.3);
    if(dpr===1&&!main){
      const zero=new Uint8ClampedArray(325*530*4);
      const noSignal=patternPhase(image,image,zero,zero,geometry,dpr);
      assert.ok(noSignal.windows.every(w=>w.offset===null));
    }
  }
  const width=16,height=16,data=new Uint8ClampedArray(width*height*4);
  for(let p=0;p<width*height;p++)data.set([100+p%width,80,60,255],4*p);
  const baseline={width,height,data};
  assert.equal(presentedRegion(baseline,baseline,1).contour.lowPassErrorRms,0);
  const changed=data.slice();for(let p=0;p<width*height;p++)if(p%8<4)changed[p*4]+=3;
  assert.ok(presentedRegion(baseline,{width,height,data:changed},1).contour.lowPassErrorRms>0);
});

test('failed attempt remains immutable after timeout and cannot be replayed across engines',async t=>{
  const dir=await scratch(t),byEngine=Object.fromEntries(all.filter(c=>c.kind==='timing').map(c=>[c.engine,c]));
  const cell=byEngine.firefox,args={out:dir,cell:cell.id,timeoutMs:20000};
  const bind=async()=>({config:{candidate:'local'},sha:'fixture'});
  const realTiming=Object.fromEntries(['E0','E1','E2','N1','N2','N3'].map(v=>[v,{repeats:100,medianMs:7,p95Ms:13,repeatBytesIdentical:true}]));
  const bad=timingPayload(cell,realTiming);bad.status='FAIL';bad.reason='repeat skip discriminator missed';bad.failures=[bad.reason];
  const first=await runCampaign(args,{bind,execute:async job=>({...await workerReceipt(job,bad),cleanup:'VERIFIED'})});
  assert.equal(first.failures,1);
  const firstRecord=await readJson(path.join(dir,cell.id,'result.json'));
  const immutable=path.join(dir,cell.id,firstRecord.attempt,'worker.json'),original=await readFile(immutable);
  const retry=await runCampaign({...args,resume:true},{bind,execute:async()=>({status:'NOT RUN',reason:'cell timeout',cleanup:'VERIFIED'})});
  assert.equal(retry.campaign.failures,1);assert.equal(retry.failures,1);assert.equal(retry.missing,1);assert.equal(retry.ledger[0].latestStatus,'NOT RUN');
  assert.equal(retry.ledger[0].observedFailures[0].attempt,firstRecord.attempt);
  assert.deepEqual(await readFile(immutable),original);
  assert.equal((await readJson(immutable)).payload.measurements.timing.E2.p95Ms,13);
  for(const target of [byEngine.chromium,byEngine.webkit]){
    const other=await runCampaign({...args,cell:target.id,resume:true},{bind,execute:async job=>{
      // Reuse a real source-engine payload and seal, rewriting every outer identifier.
      const replay={...firstRecord,id:target.id,rows:target.rows,attempt:path.basename(job.outDir),binding:job.binding};
      await writeFile(path.join(job.outDir,'worker.json'),JSON.stringify(replay));
      return {...replay,cleanup:'VERIFIED'};
    }});
    assert.equal(other.measured,0);assert.equal(other.ledger[0].latestStatus,'NOT RUN');
    assert.match(other.ledger[0].reason,/wrong-cell/);
  }
  const missing={...firstRecord,attempt:'attempt-999999-absent'};
  await assert.rejects(validateReceipt(missing,{cell,binding:firstRecord.binding,out:dir}),/ENOENT/);
  await rm(immutable);
  await assert.rejects(validateReceipt(firstRecord,{cell,binding:firstRecord.binding,out:dir}),/ENOENT/);
});
test('worker-persisted observed failure survives a later subprocess exception',async t=>{
  const dir=await scratch(t),out=path.join(dir,'out'),worker=path.join(dir,'partial.mjs');
  const receiptModule=new URL('./r003d_campaign_receipts.mjs',import.meta.url).href;
  await writeFile(worker,"import {retainObservation} from "+JSON.stringify(receiptModule)+";export async function acquire(job){await retainObservation(job,'repeat skip discriminator missed',{variant:'N1',repeatBytesIdentical:true});throw Error('capture interrupted after control');}");
  const cell=all.find(c=>c.kind==='timing');
  const result=await runCampaign({out,cell:cell.id,timeoutMs:10000},{
    bind:async()=>({config:{candidate:'local'},sha:'fixture'}),execute:(job,opts)=>boundedChild(job,{...opts,worker})});
  assert.equal(result.failures,1);assert.equal(result.ledger[0].latestStatus,'NOT RUN');
  const event=result.ledger[0].observedFailures[0];assert.equal(event.reason,'repeat skip discriminator missed');
  const observed=await readJson(path.join(out,cell.id,event.attempt,event.source));
  assert.equal(observed.payload.observed.repeatBytesIdentical,true);
  const terminal=await readJson(path.join(out,cell.id,event.attempt,'outcome.json'));
  assert.match(terminal.payload.reason,/capture interrupted after control/);
});
test('scope supervisor reaps a separately grouped real descendant before returning', {skip:process.platform!=='linux'},async t=>{
  const dir=await scratch(t),worker=path.join(dir,'tree.mjs'),pidFile=path.join(dir,'descendant.pid');
  const descendant="require('node:fs').writeFileSync(process.argv[1],String(process.pid));setTimeout(()=>{},15000)";
  await writeFile(worker,"import {spawn} from 'node:child_process';export async function acquire({pidFile}){spawn(process.execPath,['-e',"+JSON.stringify(descendant)+",pidFile],{detached:true,stdio:'ignore'}).unref();await new Promise(()=>setInterval(()=>{},30000));}");
  const r=await boundedChild({pidFile},{worker,timeoutMs:1400});
  assert.deepEqual(r,{status:'NOT RUN',reason:'cell timeout',cleanup:'VERIFIED'});
  const pid=Number(await readFile(pidFile));assert.ok(pid>1);
  assert.throws(()=>process.kill(pid,0),{code:'ESRCH'});
});
test('unverified cleanup blocks subsequent engines and persistent restart',async t=>{
  const dir=await scratch(t),opts={out:dir,diagnose:true,timeoutMs:100},bind=async()=>({config:{candidate:'local'},sha:'fixture'});
  const seen=[];
  const execute=async job=>{seen.push(job.cell.engine);return {status:'NOT RUN',reason:'scope confirmation unavailable',cleanup:'UNVERIFIED'};};
  const r=await runCampaign(opts,{bind,execute});
  assert.deepEqual(seen,['chromium']);assert.equal(r.acquisition,'INCOMPLETE');assert.equal(r.missing,3);
  await assert.rejects(runCampaign({...opts,resume:true},{bind,execute}),/cleanup unverified/);
  assert.deepEqual(seen,['chromium']);
});

test('Windows Job Object adapter assigns the worker and polls the entire job to zero before closing',async()=>{
  const {execFileSync}=await import('node:child_process');
  const {fileURLToPath}=await import('node:url');
  const supervisor=fileURLToPath(new URL('./r003d_campaign_supervisor.py',import.meta.url));
  const harness=[
    "import ctypes, runpy, sys",
    "m=runpy.run_path(sys.argv[1]); calls=[]; counts=iter([2,1,0])",
    "class Function:",
    " def __init__(self,name): self.name=name",
    " def __call__(self,*args):",
    "  calls.append(self.name)",
    "  if self.name=='QueryInformationJobObject': ctypes.c_uint32.from_buffer(args[2],40).value=next(counts)",
    "  return 1",
    "class Kernel:",
    " def __getattr__(self,name):",
    "  fn=Function(name); setattr(self,name,fn); return fn",
    "scope=m['WindowsScope'](Kernel()); scope.attach(type('Child',(),{'_handle':123})()); scope.clean(None)",
    "print(','.join(calls))"
  ].join('\n');
  const calls=execFileSync(process.platform==='win32'?'python':'python3',['-c',harness,supervisor],{encoding:'utf8'}).trim().split(',');
  assert.deepEqual(calls,['CreateJobObjectW','SetInformationJobObject','AssignProcessToJobObject','TerminateJobObject',
    'QueryInformationJobObject','QueryInformationJobObject','QueryInformationJobObject','CloseHandle']);
});

test('still-only reference validation admits valid frame set; sequence selection requires all frames',()=>{
  const supplied={scenes:[{id:'day',hashes:{e0:'bytes'}}],refined:[],controls:[],sequence:[]};
  const retained={...supplied,sequence:[{id:'twilight-000',hashes:{e0:'frame'}}]};
  verifyReference(supplied,retained,{sequenceRequired:false});
  assert.throws(()=>verifyReference(supplied,retained,{sequenceRequired:true}),/sequence/);
  const changed=structuredClone(supplied);changed.scenes[0].hashes.e0='other';
  assert.throws(()=>verifyReference(changed,retained,{sequenceRequired:false}),/day hashes/);
});
test('one engine identity exception leaves the other diagnostic launches eligible',async t=>{
  const {engineIdentities}=await import('./r003d_campaign.mjs');
  const dir=await scratch(t),out=path.join(dir,'run');
  const file=path.join(dir,'mock engine');await writeFile(file,'mock');
  const good={executablePath:()=>file},bad={executablePath:()=>{throw Error('missing browser')}};
  const engines=await engineIdentities({chromium:bad,firefox:good,webkit:good},['chromium','firefox','webkit']);
  assert.ok(engines.chromium.problem);assert.equal(engines.firefox.sha,hash('mock'));
  const seen=[];
  const report=await runCampaign({out,diagnose:true,timeoutMs:100},{bind:async()=>({config:{engines},sha:'fixture'}),
    execute:async job=>{seen.push(job.cell.engine);return {status:'NOT RUN',reason:'intentional offline exit',cleanup:'VERIFIED'};}});
  assert.deepEqual(seen,['firefox','webkit']);assert.equal(report.missing,3);
  assert.match(report.ledger[0].reason,/identity unavailable/);
});
test('hard-killed controller recovers only after its surviving supervisor publishes matching cleanup proof', {skip:process.platform!=='linux'},async t=>{
  const {spawn}=await import('node:child_process');
  const dir=await scratch(t),out=path.join(dir,'run'),worker=path.join(dir,'long.mjs'),controller=path.join(dir,'controller.mjs');
  const entry=new URL('./r003d_campaign.mjs',import.meta.url).href;
  const cell=all.find(c=>c.kind==='timing');
  await writeFile(worker,"import {writeFile} from 'node:fs/promises';import path from 'node:path';export async function acquire(j){await writeFile(path.join(j.outDir,'running'),'1');await new Promise(()=>setInterval(()=>{},30000));}");
  await writeFile(controller,"import {runCampaign,boundedChild} from "+JSON.stringify(entry)+";await runCampaign("+JSON.stringify({out,cell:cell.id,timeoutMs:30000})+",{bind:async()=>({config:{candidate:'local'},sha:'fixture'}),execute:(j,o)=>boundedChild(j,{...o,worker:"+JSON.stringify(worker)+"})});");
  const owner=spawn(process.execPath,[controller],{stdio:'ignore'});
  t.after(()=>owner.kill('SIGKILL'));
  const waitFor=async fn=>{for(let n=0;n<200;n++){try{const r=await fn();if(r)return r;}catch(e){if(e.code!=='ENOENT')throw e;}await new Promise(r=>setTimeout(r,25));}throw Error('fixture startup or cleanup timeout');};
  const active=await waitFor(()=>readJson(path.join(out,'active-scope.json'))),attempt=path.join(out,cell.id,active.attempt);
  await waitFor(()=>readFile(path.join(attempt,'running')));
  const exit=new Promise(resolve=>owner.once('exit',resolve));owner.kill('SIGKILL');await exit;
  const proof=await waitFor(()=>readJson(path.join(attempt,'scope-proof.json')));assert.equal(proof.cleanup,'VERIFIED');
  assert.equal(proof.attempt,active.attempt);assert.equal(proof.cell,cell.id);
  const opts={out,cell:cell.id,resume:true,timeoutMs:100},deps={bind:async()=>({config:{candidate:'local'},sha:'fixture'}),
    execute:async()=>({status:'NOT RUN',reason:'recovered; fixture ends here',cleanup:'VERIFIED'})};
  await writeFile(path.join(attempt,'scope-proof.json'),JSON.stringify({...proof,binding:'other'}));
  await assert.rejects(runCampaign(opts,deps),/cleanup unverified/);
  await writeFile(path.join(attempt,'scope-proof.json'),JSON.stringify(proof));
  const r=await runCampaign(opts,deps);assert.equal(r.ledger[0].history.length,2);
  assert.equal(r.ledger[0].history[0].current,'NOT RUN');
});

test('both cloud layouts stream 60 verified frame identities and three lossless series per engine',async t=>{
  const cells=all.filter(c=>c.kind==='cloud-sequence');assert.equal(cells.length,6);
  for(const engine of ['chromium','firefox','webkit'])assert.deepEqual(cells.filter(c=>c.engine===engine).map(c=>c.layout),['main','S1']);
  for(const c of cells){assert.equal(expectedFiles(c).length,180);assert.deepEqual(c.rows,['D-06','D-10']);}
  assert.equal(all.reduce((n,c)=>n+expectedFiles(c).length,0),14610);
  let generated=0;
  async function* frames(){
    for(let i=0;i<60;i++){generated++;yield {frameIndex:i,utc:new Date(i*1000).toISOString(),width:325,height:530,
      e0:Uint8Array.of(i),fractional:Float64Array.of(i+.25),cloudSha256:hash(String(i))};}
  }
  const cloud=cloudReader(frames()),dir=await scratch(t);
  const {origin,close}=await serveFrames(dir,{scenes:[],controls:[]},new Set(),dir,cloud);t.after(close);
  assert.equal((await fetch(origin+'/cloud/1/e0')).status,404);
  const [raw,meta]=await Promise.all([fetch(origin+'/cloud/0/e0'),fetch(origin+'/cloud/0/metadata')]);
  assert.equal(Buffer.from(await raw.arrayBuffer())[0],0);assert.equal((await meta.json()).cloudSha256,hash('0'));assert.equal(generated,1);
  for(let i=1;i<60;i++)assert.equal((await cloud(i,'fractional')).readDoubleLE(),i+.25);
  assert.equal(generated,60);await assert.rejects(cloud(0,'e0'),/out-of-order/);
  await assert.rejects(cloud(60,'e0'),/unknown/);
  const broken=cloudReader((async function*(){yield {frameIndex:9};})());
  await assert.rejects(broken(0,'metadata'),/incomplete/);
});
