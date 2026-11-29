'use strict';
// R3 regressions for independently demonstrated R2-L1. No listening socket.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter,errorMonitor}=require('node:events');
const {PassThrough}=require('node:stream');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createObserver}=require('../tools/qa/r003f_delivery_observer.cjs');
const origin='http://127.0.0.1:4567';
function fixture(options={}){
 let tick=0n;const frame={url:()=>origin+'/index.html'},page=new EventEmitter();page.mainFrame=()=>frame;page.url=()=>frame.url();
 const observer=createObserver({origin,contextId:'r3-context',pageId:'r3-page',now:()=>++tick,...options});observer.attachPage(page);return {observer,page};
}
function server(){const req=new EventEmitter(),res=new EventEmitter();res.statusCode=200;res.headersSent=false;res.writableFinished=false;return {req,res};}
const source=(readBytes=()=>0)=>({path:'/config.js',sourceBytes:4,sourceSha256:'a'.repeat(64),readBytes});
const events=(r,name)=>r.events.filter(row=>row.event===name);
const reqCount=req=>req.listenerCount('aborted')+req.listenerCount('close')+req.listenerCount(errorMonitor);
const resCount=res=>res.listenerCount('finish')+res.listenerCount('close')+res.listenerCount(errorMonitor);
const sourceCount=stream=>stream.listenerCount('close')+stream.listenerCount(errorMonitor);

test('R3 real response socket close before real ENOENT retains source error and explicit request cutoff',async t=>{
 const {observer}=fixture(),socket=new PassThrough(),req=new http.IncomingMessage(socket);req.method='GET';const res=new http.ServerResponse(req);res.assignSocket(socket);
 const missing=path.join(__dirname,'intentionally-absent-after-response-close.bin');assert.equal(fs.existsSync(missing),false);
 const stream=fs.createReadStream(missing),binding=observer.attachServer(req,res,source(()=>stream.bytesRead));let handled=0,originalCode=null;
 stream.on('error',error=>{handled++;originalCode=error.code;});binding.attachSource(stream);
 const closed=Promise.all([new Promise(resolve=>res.once('close',resolve)),new Promise(resolve=>stream.once('close',resolve))]);
 socket.destroy();await closed;
 const r=observer.finish(),names=r.events.map(row=>row.event);
 t.diagnostic(JSON.stringify({handled,originalCode,eventOrder:names,sourceErrorCode:events(r,'server-source-error')[0]?.detail.error.code,
   collectionComplete:r.collectionComplete,cutoffTargets:r.serverCutoffs?.map(row=>row.openTargets)}));
 assert.equal(handled,1);assert.equal(originalCode,'ENOENT');assert.equal(events(r,'server-source-error')[0]?.detail.error.code,'ENOENT');
 assert.ok(names.indexOf('server-close')<names.indexOf('server-source-error'),'the real close-before-error witness was not obtained');
 assert.equal(r.collectionComplete,false);assert.deepEqual(r.serverCutoffs.map(row=>row.openTargets),[['request']]);
 assert.equal(sourceCount(stream)+resCount(res)+reqCount(req),0);req.destroy();
});
test('R3 aborted then response close then ECONNRESET remains observed until incoming close',()=>{
 const {observer}=fixture(),s=server();let original=0;s.req.on('error',()=>original++);observer.attachServer(s.req,s.res,source());
 s.req.emit('aborted');s.res.emit('close');assert.equal(resCount(s.res),0);assert.equal(s.req.listenerCount(errorMonitor),1);
 s.req.emit('error',Object.assign(new Error('reset after response close'),{code:'ECONNRESET'}));s.req.emit('close');
 const r=observer.finish();assert.equal(original,1);assert.equal(events(r,'server-request-error')[0]?.detail.error.code,'ECONNRESET');
 assert.equal(r.collectionComplete,true);assert.equal(r.serverBindings.terminalCleanups,1);assert.equal(r.serverBindings.activeAtFinish,0);assert.deepEqual(r.serverCutoffs,[]);assert.equal(reqCount(s.req),0);
});
test('R3 all six close orders independently release each target and reclaim the binding only at the last',()=>{
 for(const order of [['request','response','source'],['request','source','response'],['response','request','source'],['response','source','request'],['source','request','response'],['source','response','request']]){
  const {observer}=fixture({maxActiveServerBindings:1}),s=server(),stream=new EventEmitter();const binding=observer.attachServer(s.req,s.res,source());binding.attachSource(stream);
  const targets={request:s.req,response:s.res,source:stream},counts={request:()=>reqCount(s.req),response:()=>resCount(s.res),source:()=>sourceCount(stream)};
  for(let i=0;i<order.length;i++){
   targets[order[i]].emit('close');assert.equal(counts[order[i]](),0);
   for(const remaining of order.slice(i+1))assert.ok(counts[remaining]()>0,remaining+' tail was removed by '+order[i]);
  }
  const r=observer.finish();assert.equal(r.serverBindings.terminalCleanups,1);assert.equal(r.collectionComplete,true);assert.equal(r.serverBindings.peakActive,1);
 }
});
test('R3 response-closed source/request tails still occupy the same hard cap',()=>{
 const {observer}=fixture({maxActiveServerBindings:1}),a=server(),b=server(),c=server(),stream=new EventEmitter();
 const binding=observer.attachServer(a.req,a.res,source());binding.attachSource(stream);a.res.emit('close');
 assert.equal(observer.attachServer(b.req,b.res,source()).admitted,false);assert.equal(reqCount(b.req)+resCount(b.res),0);
 a.req.emit('close');assert.equal(observer.attachServer(c.req,c.res,source()).admitted,false);stream.emit('close');
 const d=server();assert.equal(observer.attachServer(d.req,d.res,source()).admitted,true);d.req.emit('close');d.res.emit('close');
 const r=observer.finish();assert.equal(r.serverBindings.peakActive,1);assert.equal(r.serverBindings.refused,2);assert.equal(r.serverBindings.terminalCleanups,2);assert.equal(r.overflow,true);
});
test('R3 cutoff lists each still-open emitter even after response close and releases all remaining hooks',()=>{
 const {observer}=fixture(),s=server(),stream=new EventEmitter(),binding=observer.attachServer(s.req,s.res,source());binding.attachSource(stream);s.res.emit('close');
 const r=observer.finish();assert.equal(r.collectionComplete,false);assert.deepEqual(r.serverCutoffs.map(row=>row.openTargets),[['request','source']]);
 assert.equal(r.serverCutoffs[0].requestId,events(r,'server-request-accepted')[0].detail.requestId);assert.equal(r.serverBindings.cutoffCleanups,1);
 assert.equal(reqCount(s.req)+resCount(s.res)+sourceCount(stream),0);const before=JSON.stringify(r);s.req.emit('close');stream.emit('close');assert.equal(JSON.stringify(r),before);
});
test('R3 incoming-close alone leaves response/source coverage and cutoff explicit',()=>{
 const {observer}=fixture(),s=server(),stream=new EventEmitter(),binding=observer.attachServer(s.req,s.res,source());binding.attachSource(stream);s.req.emit('close');
 assert.equal(reqCount(s.req),0);assert.ok(resCount(s.res)>0&&sourceCount(stream)>0);const r=observer.finish();assert.deepEqual(r.serverCutoffs.map(row=>row.openTargets),[['response','source']]);assert.equal(r.collectionComplete,false);
});
test('R3 source-close releases read-counter closure and later response evidence labels cached bytes',()=>{
 const {observer}=fixture(),s=server(),stream=new EventEmitter();let reads=0;const binding=observer.attachServer(s.req,s.res,source(()=>{reads++;return 4;}));binding.attachSource(stream);
 stream.emit('close');assert.equal(reads,1);s.res.writableFinished=true;s.res.emit('finish');s.req.emit('close');s.res.emit('close');
 const r=observer.finish();assert.equal(reads,1);assert.equal(events(r,'server-close')[0].detail.bytesRead,4);assert.equal(events(r,'server-close')[0].detail.byteCounterState,'last-source-close');assert.equal(r.collectionComplete,true);
});
test('R3 late request/source error monitoring after response close preserves fatal semantics',()=>{
 const {observer}=fixture(),s=server(),stream=new EventEmitter(),binding=observer.attachServer(s.req,s.res,source());binding.attachSource(stream);s.res.emit('close');
 const incoming=Object.assign(new Error('late request fatal'),{code:'ECONNRESET'}),readError=Object.assign(new Error('late source fatal'),{code:'ENOENT'});
 assert.throws(()=>s.req.emit('error',incoming),error=>error===incoming);assert.throws(()=>stream.emit('error',readError),error=>error===readError);s.req.emit('close');stream.emit('close');
 const r=observer.finish();assert.equal(events(r,'server-request-error')[0].detail.error.code,'ECONNRESET');assert.equal(events(r,'server-source-error')[0].detail.error.code,'ENOENT');assert.equal(r.collectionComplete,true);
});
test('R3 per-target cutoffs survive event overflow instead of disappearing with dropped rows',()=>{
 const {observer}=fixture({maxEvents:1,maxActiveServerBindings:2}),a=server(),b=server(),stream=new EventEmitter();
 const binding=observer.attachServer(a.req,a.res,source());binding.attachSource(stream);observer.attachServer(b.req,b.res,source());a.res.emit('close');b.req.emit('close');
 const r=observer.finish();assert.equal(r.events.length,1);assert.equal(r.overflow,true);assert.deepEqual(r.serverCutoffs.map(row=>row.openTargets),[['request','source'],['response']]);
 assert.equal(r.serverBindings.activeAtFinish,2);assert.equal(r.serverBindings.cutoffCleanups,2);
});
test('R3 refused duplicate source attachment leaves the original open source monitor intact',()=>{
 const {observer}=fixture(),s=server(),stream=new EventEmitter(),second=new EventEmitter(),binding=observer.attachServer(s.req,s.res,source());
 binding.attachSource(stream);assert.equal(binding.attachSource(second),false);assert.equal(sourceCount(second),0);assert.equal(stream.listenerCount(errorMonitor),1);
 s.res.emit('close');const error=Object.assign(new Error('first stream still owns late failure'),{code:'ENOENT'});assert.throws(()=>stream.emit('error',error),x=>x===error);s.req.emit('close');stream.emit('close');
 const r=observer.finish();assert.equal(events(r,'server-source-error')[0].detail.error.code,'ENOENT');assert.equal(r.collectionComplete,false);assert.ok(r.faults.some(row=>row.phase==='attach-source'));assert.equal(r.serverBindings.terminalCleanups,1);
});
