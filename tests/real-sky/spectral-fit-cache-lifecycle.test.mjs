// Execute the actual RPC helper with only its Worker boundary substituted.
// No generated bundle, renderer, native worker thread or spectral fit executes.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {EventEmitter} from 'node:events';
import {spawnSync} from 'node:child_process';
import test from 'node:test';
const fixture=fs.readFileSync(new URL('./spectral-fit-cache-fixture.mjs',import.meta.url),'utf8');
const start=fixture.indexOf('export function bundleRealm(');
assert.ok(start>=0,'actual bundleRealm helper must be available');
const helper=fixture.slice(start).replace('export function','function');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

function harness(onPost,source=helper){
 let worker;
 class FakeWorker extends EventEmitter{
  constructor(){super();worker=this;this.sent=[];}
  postMessage(message){this.sent.push(message);onPost(this,message);}
  terminate(){return Promise.resolve(0);}
 }
 const create=new Function('Worker','REALM','HOOK_SOURCE',source+'\nreturn bundleRealm;')(FakeWorker,'','');
 const realm=create('no product code is executed');
 return {realm,worker};
}
function noListeners(worker,label){
 assert.equal(worker.listenerCount('message'),0,label+': no completed message listener');
 assert.equal(worker.listenerCount('error'),0,label+': no completed error listener');
}
async function successfulCalls(source=helper,count=12){
 const refs=[];
 const {realm,worker}=harness(w=>queueMicrotask(()=>{
  const result={index:refs.length,bytes:new Uint8Array(1024)};
  refs.push(new WeakRef(result));w.emit('message',{ok:true,r:result});
 }),source);
 for(let i=0;i<count;i++)assert.equal((await realm.eval('literal request '+i)).index,i,'each caller receives its own result');
 return {realm,worker,refs};
}

async function retentionControl(){
 assert.equal(typeof global.gc,'function','the retention control requires --expose-gc');
 const h=await successfulCalls();
 noListeners(h.worker,'twelve successful calls');
 for(let i=0;i<4;i++){await tick();global.gc();}
 await tick();
 assert.ok(h.refs.slice(0,-1).every(ref=>ref.deref()===undefined),'completed results before the latest chain result must be collectable');
 assert.equal(h.worker.sent.length,12);
 return {node:process.version,requests:h.worker.sent.length,messageListeners:h.worker.listenerCount('message'),errorListeners:h.worker.listenerCount('error'),
  earlierResultsAlive:h.refs.slice(0,-1).filter(ref=>ref.deref()!==undefined).length,latestResultAlive:h.refs.at(-1).deref()!==undefined};
}

test('R0027 twelve completed RPCs release listeners and earlier result payloads',t=>{
 // Give only this tiny ownership probe explicit GC; the registered renderer
 // command and its runtime flags remain unchanged. The child uses the same Node.
 const script=[
  "const assert=require('node:assert/strict');",
  "const {EventEmitter}=require('node:events');",
  'const helper='+JSON.stringify(helper)+';',
  'const tick=()=>new Promise(resolve=>setImmediate(resolve));',
  harness.toString(),noListeners.toString(),successfulCalls.toString(),retentionControl.toString(),
  'retentionControl().then(result=>console.log(JSON.stringify(result))).catch(error=>{console.error(error);process.exitCode=1;});'
 ].join('\n');
 const result=spawnSync(process.execPath,['--expose-gc','-e',script],{encoding:'utf8',timeout:10000});
 assert.ifError(result.error);assert.equal(result.signal,null,result.stderr);
 assert.equal(result.status,0,result.stderr||result.stdout);
 const measured=JSON.parse(result.stdout);
 assert.deepEqual({...measured,latestResultAlive:undefined},{node:process.version,requests:12,messageListeners:0,errorListeners:0,earlierResultsAlive:0,latestResultAlive:undefined});
 assert.equal(typeof measured.latestResultAlive,'boolean');
 t.diagnostic(JSON.stringify(measured));
});

test('R0027 worker-declared failure rejects and removes both listeners',async()=>{
 const {realm,worker}=harness(()=>{}),pending=realm.eval('declared failure');
 const rejected=assert.rejects(pending,/literal worker-declared failure/);
 await tick();
 worker.emit('message',{ok:false,e:'literal worker-declared failure'});
 noListeners(worker,'worker-declared failure');
 await rejected;
});

test('R0027 actual worker error rejects with the original error and removes both listeners',async()=>{
 const error=new Error('literal emitted worker error');
 const {realm,worker}=harness(()=>{}),pending=realm.eval('worker error');
 const rejected=assert.rejects(pending,value=>value===error);
 await tick();
 worker.emit('error',error);
 noListeners(worker,'emitted worker error');
 await rejected;
});

test('R0027 synchronous postMessage throw rejects and removes both listeners',async()=>{
 const error=new Error('literal synchronous postMessage throw');
 const {realm,worker}=harness(()=>{throw error;});
 await assert.rejects(realm.eval('post throw'),value=>value===error);
 noListeners(worker,'synchronous postMessage throw');
 assert.equal(worker.sent.length,1);
});

test('R0027 queued message, eval and job calls serialize without mixing responses',async()=>{
 const {realm,worker}=harness(()=>{});
 const first=realm.message({kind:'boot',pack:{id:'literal pack'}}),second=realm.eval('2 + 2'),third=realm.job('literal job',9);
 await tick();
 assert.deepEqual(worker.sent,[{op:'msg',data:{kind:'boot',pack:{id:'literal pack'}}}]);
 assert.equal(worker.listenerCount('message'),1);assert.equal(worker.listenerCount('error'),1);
 const ready={kind:'ready'};worker.emit('message',{ok:true,r:ready});
 noListeners(worker,'first response before next queued call');
 await tick();
 assert.deepEqual(worker.sent[1],{op:'eval',code:'2 + 2'});assert.equal(worker.sent.length,2);
 worker.emit('message',{ok:true,r:4});
 noListeners(worker,'second response before next queued call');
 await tick();
 assert.deepEqual(worker.sent[2],{op:'job',code:'literal job',id:9});assert.equal(worker.sent.length,3);
 const result={kind:'result',id:9,result:{stamp:'third'}};worker.emit('message',{ok:true,r:result});
 noListeners(worker,'third response');
 const values=await Promise.all([first,second,third]);
 assert.strictEqual(values[0],ready);assert.equal(values[1],4);assert.strictEqual(values[2],result);
});

test('R0027 a rejected serialized call prevents its queued successor from posting',async()=>{
 const error=new Error('literal first-call failure'),{realm,worker}=harness(()=>{});
 const pending=Promise.allSettled([realm.eval('first'),realm.job('must not post',2)]);
 await tick();worker.emit('error',error);
 const results=await pending;
 assert.deepEqual(results.map(result=>result.status),['rejected','rejected']);
 assert.strictEqual(results[0].reason,error);assert.strictEqual(results[1].reason,error);
 assert.deepEqual(worker.sent,[{op:'eval',code:'first'}]);
 noListeners(worker,'failed serialized chain');
});

test('R0027 the successful-call discriminator rejects a cleanup-removal mutant',async t=>{
 const cleanup="w.removeListener('message',onMessage);w.removeListener('error',onError);";
 assert.equal(helper.split(cleanup).length,2,'one cleanup mutation site in the actual helper');
 const mutant=helper.replace(cleanup,'');
 const h=await successfulCalls(mutant,2);
 try{
  assert.throws(()=>noListeners(h.worker,'cleanup-removal mutant'),error=>error.code==='ERR_ASSERTION'&&/no completed error listener/.test(error.message));
  t.diagnostic('cleanup-removal mutant killed by 2 retained error listeners after 2 successful responses');
 }finally{h.worker.removeAllListeners();}
});
