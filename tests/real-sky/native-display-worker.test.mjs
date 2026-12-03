import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import crypto from 'node:crypto';
import {Worker} from 'node:worker_threads';
import {nativeJob} from '../../real-sky/native-contract.mjs';
import {NativeSkyEngine} from '../../real-sky/native-engine.mjs';
import {NativeStarPreview} from '../../real-sky/native-star-preview.mjs';
import {physicalSkyState} from '../../real-sky/core/src/sky-state.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';

const read=p=>fs.readFileSync(new URL('../../vendor/real-sky/'+p,import.meta.url),'utf8');
const pack={catalogueText:read('data/bright-stars.json'),manifestText:read('data/registered-starlight/runtime-manifest.json')};
const n=325*530*3,baseUtc=Date.parse('2026-09-07T20:30:00Z');
const input={utcMs:baseUtc,lat:24.47,lon:39.61,heightM:0,generation:0,sceneIdentity:'display-worker',weather:{vis:20000,temp:24,src:'current'},units:'c',lp:0,reducedMotion:false,timeScale:1,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0}};
const job=(delta=0)=>nativeJob({...input,utcMs:baseUtc+delta},true);
const endpoint=(value,utcMs=baseUtc)=>({utcMs,exposure:12,gasLinear:new Float64Array(n).fill(value)});
const endpoints=(revision=1,epoch=1)=>({epoch,revision,from:endpoint(.001),to:endpoint(.004)});
const same=(a,b,message)=>assert.ok(Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength)),message);
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
function bootstrap(){
 const catalogue=JSON.parse(pack.catalogueText),fields=['hygId','hip','raDeg','decDeg','epochJyear','vmag','bv','pmRaCosDecMasYr','pmDecMasYr','distancePc','radialVelocityKmS','spectralType','sed'];
 const selected=catalogue.stars.filter(s=>s.emission?.enabled!==false&&s.vmag<=4.5);
 const bootstrapText=JSON.stringify({schema:'salah-real-sky/bootstrap/1',parentSha256:hash(pack.catalogueText),totalRecords:catalogue.stars.length,maximumMagnitude:4.5,fields,rows:selected.map(s=>fields.map(k=>s[k]??null))});
 return {bootstrapText,bootstrapPin:{sha256:hash(bootstrapText),bytes:Buffer.byteLength(bootstrapText),parentSha256:hash(pack.catalogueText),records:selected.length}};
}
async function clientModule(){
 const url=new URL('../../real-sky/native-display-client.mjs',import.meta.url);
 assert.ok(fs.existsSync(url),'An authored worker-only display client must exist; synchronous presentation sampling cannot serve this contract');
 return import(url.href);
}
async function engineModule(){
 const url=new URL('../../real-sky/native-display-engine.mjs',import.meta.url);
 assert.ok(fs.existsSync(url),'An authored off-thread display engine must prepare current registered stars and bounded flat endpoints');
 return import(url.href);
}
function realWorker(onPost=()=>{}){
 const code=`const {parentPort,workerData}=require('node:worker_threads');
 (async()=>{const {installNativeDisplayWorker}=await import(workerData.url);
 const scope={postMessage:(m,t)=>parentPort.postMessage(m,t),addEventListener(){}};
 installNativeDisplayWorker(scope);parentPort.on('message',data=>scope.onmessage({data}));})();`;
 const thread=new Worker(code,{eval:true,workerData:{url:new URL('../../real-sky/native-display-worker.mjs',import.meta.url).href}});
 const adapter={postMessage:(m,t)=>{onPost(m);thread.postMessage(m,t);},terminate:()=>thread.terminate()};
 thread.on('message',data=>adapter.onmessage?.({data}));
 thread.on('error',error=>adapter.onerror?.({message:error.message,preventDefault(){}}));
 thread.on('messageerror',error=>adapter.onmessageerror?.(error));
 return adapter;
}

// Catch a reintroduced synchronous renderer fallback: an unavailable worker
// must never even inspect the scientific pack, much less sample its catalogue.
test('unavailable display worker fails without main-thread catalogue access',async()=>{
 const {NativeDisplayClient}=await clientModule();let reads=0;
 const unreadable=new Proxy({}, {get(){reads++;throw new Error('synchronous catalogue access');}}),errors=[];
 const client=new NativeDisplayClient(unreadable,{workerFactory:()=>{throw new Error('worker disabled');},onError:e=>errors.push(e.message)});
 client.setEndpoints(endpoints());
 const result=await client.request({epoch:1,revision:1,job:job(),weight:.4});
 assert.equal(result.status,'unavailable');assert.equal(reads,0);assert.ok(errors.some(x=>x.includes('worker disabled')));client.dispose();
});

// The independent physical renderer is the scientific operator oracle, not a
// reimplementation of this worker's sampler. Fainter sources must survive.
test('actual worker thread returns exact full direct stars with live source UTC',async()=>{
 const {NativeDisplayClient}=await clientModule(),client=new NativeDisplayClient(pack,{workerFactory:realWorker});
 try{
  client.setEndpoints(endpoints());let beats=0;const timer=setInterval(()=>beats++,2);
  let first;try{first=await client.request({epoch:1,revision:1,job:job(),weight:.25});}finally{clearInterval(timer);}
  assert.equal(first.status,'ready');assert.ok(beats>2,'UI event loop must remain available during real catalogue work');
  const a=first.result;assert.equal(a.stellarUtcMs,baseUtc);assert.equal(a.stellarQuality,'registered-catalogue-direct-stars');assert.ok(a.sources.some(s=>s.vmag>4.5));
  const oracle=new NativeSkyEngine({...pack,assetTexts:{128:read('data/registered-starlight/V-nside128.json')}});let expected;
  try{expected=await oracle.render(job());}finally{oracle.dispose();}
  same(a.raster.stellarLinear,expected.raster.stellarLinear,'Full registered direct stellar operator is binary64 exact');
  same(a.raster.encodedRGBA,encodeNativeFrame(a.raster.linear,a.raster.effectiveExposure),'Worker output bytes encode the returned field exactly');
  const next=await client.request({epoch:1,revision:1,job:job(1200),weight:.9,stellarAfterUtcMs:baseUtc+1100});
  assert.equal(next.status,'ready');assert.equal(next.result.stellarUtcMs,baseUtc+1200);
  assert.ok(next.result.sources.some((s,i)=>s.x!==a.sources[i]?.x),'Projection advances with accepted UTC');
  assert.equal(a.raster.stellarLinear.byteLength,n*8,'Transferred output must not detach earlier caller-owned arrays');
 }finally{client.dispose();}
});

test('gas eases in display light while current target diffuse is never cross-faded',async()=>{
 const {NativeDisplayEngine}=await engineModule(),engine=new NativeDisplayEngine(bootstrap());
 try{
  const e=endpoints();e.from.diffuseLinear=new Float64Array(n).fill(.02);e.to.diffuseLinear=new Float64Array(n).fill(.003);e.to.utcMs=baseUtc+100;
  engine.setEndpoints(e);
  const a=engine.prepare({epoch:1,revision:1,job:job(100),weight:0}),b=engine.prepare({epoch:1,revision:1,job:job(100),weight:1});
  same(a.raster.skyBackgroundLinear,e.from.gasLinear,'Exact outgoing gas endpoint');same(b.raster.skyBackgroundLinear,e.to.gasLinear,'Exact incoming gas endpoint');
  same(a.raster.diffusePhysicalLinear,e.to.diffuseLinear,'Outgoing diffuse never leaks into a gas hold');assert.equal(a.diffuseUtcMs,e.to.utcMs);
  const middle=engine.prepare({epoch:1,revision:1,job:job(100),weight:.5});
  const expected=-Math.log((Math.exp(-12*.001)+Math.exp(-12*.004))/2)/12;
  assert.ok(Math.abs(middle.raster.skyBackgroundLinear[0]-expected)<1e-15);assert.equal(middle.raster.effectiveExposure,12);
  for(let i=0;i<n;i+=1597)assert.equal(middle.raster.linear[i],middle.raster.skyBackgroundLinear[i]+middle.raster.stellarLinear[i]+.003);
 }finally{engine.dispose();}
});

test('encoded preview gas remains exact at both endpoints and carries truthful bright quality',async()=>{
 const {NativeDisplayEngine}=await engineModule(),seed=bootstrap(),engine=new NativeDisplayEngine(seed);
 try{
  const bytes=new Uint8ClampedArray(325*530*4);for(let i=0;i<bytes.length;i+=4){bytes[i]=12;bytes[i+1]=127;bytes[i+2]=255;bytes[i+3]=255;}
  engine.setEndpoints({epoch:1,revision:1,from:{utcMs:baseUtc,exposure:7,gasRGBA:bytes},to:{utcMs:baseUtc,exposure:21,gasRGBA:bytes}});
  for(const weight of [0,1]){
   const r=engine.prepare({epoch:1,revision:1,job:job(),weight});
   assert.ok(r.raster.gasRGBA instanceof Uint8ClampedArray,'Preview needs pre-encoded gas without UI numerical work');
   same(r.raster.gasRGBA,bytes,'Gas byte roundtrip is exact including saturation');
   assert.equal(r.stellarQuality,'bright-catalogue-preview');assert.ok(r.sources.every(s=>s.vmag<=4.5));
  }
  const renderer=NativeStarPreview.fromBootstrap(seed.bootstrapText,seed.bootstrapPin),expected=renderer.render(job(),physicalSkyState(job().observer));
  same(engine.prepare({epoch:1,revision:1,job:job(),weight:1}).raster.stellarLinear,expected.linear,'Bootstrap remains the exact admitted bright catalogue');
 }finally{engine.dispose();}
});

test('stellar cache respects sampled atmosphere, actual UTC, buckets and publication floor',async()=>{
 const {NativeDisplayEngine}=await engineModule(),engine=new NativeDisplayEngine(bootstrap());
 try{
  engine.setEndpoints(endpoints());const run=(dt,change={})=>engine.prepare({epoch:1,revision:1,job:job(dt),weight:.4,...change});
  const a=run(0),copy=run(50,{visualAtmosphere:structuredClone(a.stellarAtmosphere)}),b=run(100),c=run(100,{stellarAfterUtcMs:baseUtc+1});
  assert.equal(copy.stellarUtcMs,a.stellarUtcMs,'Cloning a sampled optical snapshot must not invent a different physical cache key');
  assert.equal(b.stellarUtcMs,a.stellarUtcMs);assert.equal(c.stellarUtcMs,baseUtc+100,'A cached sample below a published stellar floor is forbidden');
  const atmosphere={...job().options.atmosphere,aerosolTau550:.3},d=run(120,{visualAtmosphere:atmosphere});
  assert.equal(d.stellarUtcMs,baseUtc+120,'An optical change cannot reuse a different extinction key');assert.equal(d.stellarAtmosphere.aerosolTau550,.3);
  const e=run(200,{visualAtmosphere:atmosphere,isChanging:true}),f=run(400,{visualAtmosphere:atmosphere,isChanging:true});
  assert.equal(e.stellarUtcMs,d.stellarUtcMs);assert.equal(f.stellarUtcMs,baseUtc+400);
  assert.throws(()=>run(300,{stellarAfterUtcMs:baseUtc+400}),/stellar|UTC|floor/i);
 }finally{engine.dispose();}
});

test('latest-only replacement, epoch cancellation and disposal fence actual worker results',async()=>{
 const {NativeDisplayClient}=await clientModule(),published=[],client=new NativeDisplayClient(pack,{workerFactory:realWorker,onResult:r=>published.push(r)});
 try{
  client.setEndpoints(endpoints());const first=client.request({epoch:1,revision:1,job:job(),weight:.1});
  const second=client.request({epoch:1,revision:1,job:job(100),weight:.2});
  const last=client.request({epoch:1,revision:1,job:job(200),weight:.3});
  assert.equal((await second).status,'superseded');const a=await first,b=await last;
  assert.ok(['ready','superseded'].includes(a.status));assert.equal(b.status,'ready');assert.equal(b.result.weight,.3);
  assert.ok(published.every(x=>x.weight!==.2),'A replaced queued request must never publish');
  const old=client.request({epoch:1,revision:1,job:job(2000),weight:.5});client.invalidate(2);client.setEndpoints(endpoints(2,2));
  const current=client.request({epoch:2,revision:2,job:job(3000),weight:.6});
  assert.equal((await old).status,'invalidated');assert.equal((await current).status,'ready');
  const pending=client.request({epoch:2,revision:2,job:job(5000),weight:.7});client.dispose();assert.equal((await pending).status,'disposed');
  assert.equal((await client.request({epoch:2,revision:2,job:job(),weight:.9})).status,'disposed');
 }finally{client.dispose();}
});

test('catalogue upgrade cancels old worker and admits full stars without clearing caller records',async()=>{
 const {NativeDisplayClient}=await clientModule(),client=new NativeDisplayClient(bootstrap(),{workerFactory:realWorker});
 try{
  client.setEndpoints(endpoints());const old=await client.request({epoch:1,revision:1,job:job(),weight:.1});assert.equal(old.status,'ready');
  client.upgrade(pack);const full=await client.request({epoch:1,revision:1,job:job(1200),weight:.6,stellarAfterUtcMs:baseUtc});
  assert.equal(full.status,'ready');assert.equal(full.result.stellarQuality,'registered-catalogue-direct-stars');assert.ok(full.result.sources.some(s=>s.vmag>4.5));
  assert.equal(old.result.raster.stellarLinear.length,n,'Old committed record stays owned by caller');
 }finally{client.dispose();}
});

test('endpoint churn sends only flat current replacements and does not reclone every gas step',async()=>{
 const {NativeDisplayClient}=await clientModule(),sent=[],client=new NativeDisplayClient(bootstrap(),{workerFactory:()=>realWorker(m=>{if(m.kind==='prepare')sent.push({id:m.id,endpoints:m.endpoints});})});
 try{
  const initial=endpoints();initial.from.source={forbiddenAncestor:initial.to};client.setEndpoints(initial);
  assert.equal((await client.request({epoch:1,revision:1,job:job(),weight:0})).status,'ready');
  for(let i=1;i<4;i++){client.setEndpoints(initial);assert.equal((await client.request({epoch:1,revision:1,job:job(i*50),weight:i/10})).status,'ready');}
  assert.equal(sent.filter(m=>m.endpoints).length,1,'Unchanged endpoints are cloned only once');
  assert.equal(sent[0].endpoints.from.source,undefined,'Wire endpoints never retain a prior frame/transition');
  const active=client.request({epoch:1,revision:1,job:job(2000),weight:.4}),queued=[];
  for(let revision=2;revision<24;revision++){
   client.setEndpoints({...initial,revision});queued.push(client.request({epoch:1,revision,job:job(2000+revision),weight:.5}));
  }
  assert.equal(client.state.endpointCount,2);assert.equal(client.state.pending,true);
  assert.equal((await active).status,'superseded');
  const all=await Promise.all(queued);assert.equal(all.at(-1).status,'ready');assert.ok(all.slice(0,-1).every(x=>x.status==='superseded'));
  assert.deepEqual(sent.filter(m=>m.endpoints).map(m=>m.endpoints.revision),[1,23],'Obsolete endpoint replacements never reach structured clone');
 }finally{client.dispose();}
});

test('a worker calculation error reports failure and the next current request can recover',async()=>{
 const {NativeDisplayClient}=await clientModule(),errors=[],client=new NativeDisplayClient(bootstrap(),{workerFactory:realWorker,onError:e=>errors.push(e.message)});
 try{
  client.setEndpoints(endpoints());assert.equal((await client.request({epoch:1,revision:1,job:job(),weight:NaN})).status,'error');
  assert.ok(errors.some(x=>x.includes('weight')));assert.equal(client.state.mode,'worker');
  assert.equal((await client.request({epoch:1,revision:1,job:job(20),weight:.4})).status,'ready');
 }finally{client.dispose();}
});

test('malformed endpoint replacement leaves the preceding client epoch usable',async()=>{
 const {NativeDisplayClient}=await clientModule(),client=new NativeDisplayClient(bootstrap(),{workerFactory:realWorker});
 try{
  const initial=endpoints();client.setEndpoints(initial);
  assert.throws(()=>client.setEndpoints({epoch:2,revision:2,from:initial.from,to:null}),/endpoint/i);
  const result=await client.request({epoch:1,revision:1,job:job(),weight:0});
  assert.equal(result.status,'ready','A failed endpoint preparation must not partially change request admission');
 }finally{client.dispose();}
});

async function ownershipTimeoutFixture(t){
 t.mock.timers.enable({apis:['setTimeout']});
 const {NativeDisplayClient}=await clientModule();
 const workers=[],errors=[];
 const client=new NativeDisplayClient({catalogueText:'controlled catalogue'},{
  workerFactory(){
   const worker={messages:[],terminations:0,
    postMessage(message){this.messages.push(message);},
    terminate(){this.terminations++;},
    receive(data){this.onmessage({data});}};
   workers.push(worker);return worker;
  },
  onError:error=>errors.push(error.message)
 });
 t.after(()=>client.dispose());
 workers[0].receive({kind:'ready'});
 const set=(epoch,revision)=>client.setEndpoints({epoch,revision,from:{},to:{}});
 const request=(epoch,revision)=>client.request({epoch,revision});
 function complete(worker,epoch,revision){
  const {id}=worker.messages.at(-1);
  worker.receive({kind:'result',id,stellarChanged:true,result:{epoch,revision,stellarSampleId:1,
   stellarIdentity:'current',stellarUtcMs:baseUtc,sources:[],
   raster:{width:1,height:1,stellarLinear:new Float64Array(3)}}});
 }
 return {client,workers,errors,set,request,complete,tick:()=>t.mock.timers.tick(15000)};
}

for(const invalidate of [true,false])test('OD-7 obsolete preparation timeout preserves the pending current '+(invalidate?'epoch':'revision'),async t=>{
 const s=await ownershipTimeoutFixture(t);
 s.set(1,1);const stale=s.request(1,1),old=s.workers[0];
 if(invalidate)s.client.invalidate(2);
 const epoch=invalidate?2:1;
 s.set(epoch,2);const current=s.request(epoch,2);
 s.tick();
 assert.equal((await stale).status,invalidate?'invalidated':'superseded');
 assert.equal(old.terminations,1);
 assert.equal(s.workers.length,2);
 const replacement=s.workers[1];
 assert.deepEqual(replacement.messages,[{kind:'boot',pack:{catalogueText:'controlled catalogue',manifestText:undefined}}]);
 old.receive({kind:'fatal',error:'obsolete worker'});
 replacement.receive({kind:'ready'});
 assert.equal(replacement.messages.at(-1).kind,'prepare');
 s.complete(replacement,epoch,2);
 assert.equal((await current).status,'ready');
 assert.deepEqual(s.errors,[]);
});

test('OD-7 obsolete preparation timeout restarts only on current demand',async t=>{
 const s=await ownershipTimeoutFixture(t);
 s.set(1,1);const stale=s.request(1,1);s.client.invalidate(2);
 s.tick();assert.equal((await stale).status,'invalidated');
 s.tick();assert.equal(s.workers.length,1);
 s.set(2,1);const current=s.request(2,1);
 assert.equal(s.workers.length,2);
 s.workers[1].receive({kind:'ready'});s.complete(s.workers[1],2,1);
 assert.equal((await current).status,'ready');
});

test('OD-7 current preparation timeout continues to fail closed without retry',async t=>{
 const s=await ownershipTimeoutFixture(t);
 s.set(1,1);const current=s.request(1,1);
 t.mock.timers.tick(14999);
 assert.equal(s.client.state.mode,'worker');
 t.mock.timers.tick(1);
 assert.equal((await current).status,'unavailable');
 s.tick();assert.equal(s.workers.length,1);
 assert.equal(s.workers[0].terminations,1);
 assert.deepEqual(s.errors,['Native display worker preparation timeout']);
});

test('OD-7 a failed replacement boot settles the current request without another worker',async t=>{
 const s=await ownershipTimeoutFixture(t);
 s.set(1,1);const stale=s.request(1,1);s.client.invalidate(2);
 s.set(2,1);const current=s.request(2,1);
 s.tick();assert.equal((await stale).status,'invalidated');
 assert.equal(s.workers.length,2);
 s.tick();assert.equal((await current).status,'unavailable');
 s.tick();assert.equal(s.workers.length,2);
 assert.deepEqual(s.errors,['Native display worker startup timeout']);
});
