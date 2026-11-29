'use strict';
// R3-only independent review; no browser, network listener, or subject mutation.
// Adapts R2 review probes only for explicit per-emitter completion and strengthens
// the late-error witnesses from error-or-cutoff to retained error plus exact cutoff.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter,errorMonitor}=require('node:events');
const {PassThrough}=require('node:stream');
const http=require('node:http');
const fs=require('node:fs');
const path=require('node:path');
const {createObserver}=require('../tools/qa/r003f_delivery_observer.cjs');
const origin='http://127.0.0.1:4567';
function fixture(options={}){
  let tick=0n;const frame={url:()=>origin+'/index.html'},page=new EventEmitter();
  page.mainFrame=()=>frame;page.url=()=>frame.url();
  const observer=createObserver({origin,contextId:'independent-r3-context',pageId:'independent-r3-page',now:()=>++tick,...options});
  observer.attachPage(page);return {observer,page,frame};
}
function server(){const req=new EventEmitter(),res=new EventEmitter();res.statusCode=200;res.headersSent=false;res.writableFinished=false;return {req,res};}
const source=(readBytes=()=>0)=>({path:'/config.js',sourceBytes:4,sourceSha256:'a'.repeat(64),readBytes});
const event=(report,name)=>report.events.filter(e=>e.event===name);
const request=frame=>({url:()=>origin+'/config.js',frame:()=>frame,resourceType:()=> 'script',failure:()=>null});
const count=s=>s.req.listenerCount('aborted')+s.req.listenerCount('close')+s.req.listenerCount(errorMonitor)+s.res.listenerCount('finish')+s.res.listenerCount('close')+s.res.listenerCount(errorMonitor)+(s.stream?s.stream.listenerCount('close')+s.stream.listenerCount(errorMonitor):0);

test('F1: page/server/fault Error text truncation is explicit without freezing caller data',t=>{
  const {observer,page}=fixture(),s=server(),error=new Error('x'.repeat(5000));
  error.name='n'.repeat(300);error.code='c'.repeat(300);s.res.on('error',()=>{});observer.attachServer(s.req,s.res,source());
  page.emit('pageerror',error);s.res.emit('error',error);s.res.emit('close');s.req.emit('close');
  page.mainFrame=()=>{throw error;};page.emit('load');
  const r=observer.finish();
  for(const row of [event(r,'pageerror')[0].detail.error,event(r,'server-error')[0].detail.error,...r.faults]){
    assert.equal(row.truncated,true);assert.ok(row.truncatedFields.includes('message'));assert.equal(row.message.length,1024);
  }
  assert.equal(r.overflow,true);assert.equal(r.collectionComplete,false);assert.equal(Object.isFrozen(error),false);
  t.diagnostic(JSON.stringify({overflow:r.overflow,messageLengths:[event(r,'pageerror')[0].detail.error.message.length,event(r,'server-error')[0].detail.error.message.length],callerFrozen:Object.isFrozen(error)}));
});

test('F2: event overflow does not leave closed server/source targets attached',t=>{
  const {observer}=fixture({maxEvents:2,maxActiveServerBindings:2}),pairs=[];
  for(let i=0;i<256;i++){
    const s=server();s.stream=new EventEmitter();pairs.push(s);const h=observer.attachServer(s.req,s.res,source());
    assert.equal(h.admitted,true);assert.equal(h.attachSource(s.stream),true);
    s.stream.emit('close');s.res.writableFinished=true;s.res.emit('finish');s.res.emit('close');s.req.emit('close');
    assert.equal(count(s),0);assert.equal(h.headersEmitted(),false);assert.equal(h.attachSource(new EventEmitter()),false);
  }
  const r=observer.finish();assert.equal(r.serverBindings.activeAtFinish,0);assert.equal(r.serverBindings.peakActive,1);
  assert.equal(r.serverBindings.terminalCleanups,256);
  t.diagnostic(JSON.stringify({retainedListeners:pairs.reduce((n,s)=>n+count(s),0),serverBindings:r.serverBindings}));
});

test('F2: active binding cap counts both abort and finish tails and final cutoff is explicit',t=>{
  const {observer}=fixture({maxActiveServerBindings:2}),a=server(),b=server(),c=server();
  observer.attachServer(a.req,a.res,source());observer.attachServer(b.req,b.res,source());
  a.req.emit('aborted');b.res.emit('finish');const refused=observer.attachServer(c.req,c.res,source());
  assert.equal(refused.admitted,false);assert.equal(count(c),0);assert.equal(a.req.listenerCount(errorMonitor),1);assert.equal(b.res.listenerCount('close'),1);
  const r=observer.finish();assert.equal(count(a)+count(b),0);assert.equal(r.serverBindings.activeAtFinish,2);assert.equal(r.serverBindings.cutoffCleanups,2);assert.equal(r.collectionComplete,false);
  t.diagnostic(JSON.stringify({refused:refused.reason,serverBindings:r.serverBindings,faults:r.faults.map(f=>f.phase)}));
});

test('F3: real ServerResponse hook records local header state without changing the writer or claiming delivery',t=>{
  const {observer}=fixture(),req=new http.IncomingMessage(new PassThrough());req.method='GET';
  const res=new http.ServerResponse(req),writer=res.writeHead,h=observer.attachServer(req,res,source(()=>null));
  res.writeHead(206,{'content-type':'text/javascript','cache-control':'no-store'});
  assert.equal(h.headersEmitted(),true);assert.equal(res.writeHead,writer);res.emit('close');
  const r=observer.finish(),row=event(r,'server-response-headers')[0];
  assert.equal(row.detail.status,206);assert.equal(row.detail.headersSent,true);assert.equal(row.detail.delivery,'NOT_ESTABLISHED');
  assert.equal(row.detail.requestId,event(r,'server-close')[0].detail.requestId);assert.equal(r.collectionComplete,false);assert.deepEqual(r.serverCutoffs.map(c=>c.openTargets),[['request']]);
  t.diagnostic(JSON.stringify({event:row.event,status:row.detail.status,headersSent:row.detail.headersSent,boundary:row.detail.boundary,delivery:row.detail.delivery}));
});

test('F4: abort followed by request error preserves cause and original fatal behavior',t=>{
  const {observer}=fixture(),s=server();observer.attachServer(s.req,s.res,source());s.req.emit('aborted');
  const error=Object.assign(new Error('late reset after abort'),{code:'ECONNRESET'});
  assert.throws(()=>s.req.emit('error',error),e=>e===error);s.res.emit('close');
  const r=observer.finish();assert.equal(event(r,'server-request-error')[0].detail.error.code,'ECONNRESET');
  t.diagnostic(JSON.stringify({events:r.events.map(e=>e.event),requestError:event(r,'server-request-error')[0].detail.error}));
});

test('F4: real source error before response close retains ENOENT and the original handler',async t=>{
  const {observer}=fixture(),s=server(),file=path.join(__dirname,'absent-source-before-response-close.bin');assert.equal(fs.existsSync(file),false);
  const stream=fs.createReadStream(file),h=observer.attachServer(s.req,s.res,source(()=>stream.bytesRead));let handled=0;
  stream.on('error',()=>handled++);h.attachSource(stream);await new Promise(resolve=>stream.once('close',resolve));s.res.emit('close');
  const r=observer.finish();assert.equal(handled,1);assert.equal(event(r,'server-source-error')[0].detail.error.code,'ENOENT');assert.equal(stream.listenerCount(errorMonitor),0);
  t.diagnostic(JSON.stringify({handled,events:r.events.map(e=>e.event),sourceCode:event(r,'server-source-error')[0].detail.error.code}));
});

test('F5: normal Error snapshots keep message/code/cause and preserve original errors',t=>{
  const {observer}=fixture(),cause=new Error('source unavailable'),error=new Error('Timeout 30000ms exceeded',{cause});error.code='NAV_TIMEOUT';
  assert.equal(observer.phase('navigation-rejected',{error,originalTimeoutMs:30000}),true);
  assert.equal(observer.phase('diagnostic-screenshot-rejected',{error:new Error('Timeout 5000ms exceeded'),originalTimeoutMs:5000}),true);
  const r=observer.finish(),row=event(r,'navigation-rejected')[0].detail.error;
  assert.equal(row.message,error.message);assert.equal(row.code,'NAV_TIMEOUT');assert.equal(row.cause.message,cause.message);
  assert.equal(Object.isFrozen(error),false);assert.equal(Object.isFrozen(cause),false);assert.equal(r.collectionComplete,true);
  t.diagnostic(JSON.stringify(row));
});

test('F6: digest coercion is rejected without invoking caller code',()=>{
  const {observer}=fixture(),s=server();let calls=0;const digest={toString(){calls++;return 'a'.repeat(64);}};
  assert.throws(()=>observer.attachServer(s.req,s.res,{...source(),sourceSha256:digest}),/primitive exact/);
  observer.finish();assert.equal(calls,0);assert.equal(Object.isFrozen(digest),false);assert.equal(count(s),0);
});

test('F7: cached request ownership is checked before completion is retained',()=>{
  const {observer,page,frame}=fixture(),r=request(frame);page.emit('request',r);page.mainFrame=()=>({});page.emit('requestfinished',r);
  const report=observer.finish();assert.equal(report.collectionComplete,false);assert.equal(event(report,'browser-requestfinished').length,0);
});

test('F8: page and server on-add-then-throw rollback retains faults and leaves only external handlers',()=>{
  let tick=0n;const observer=createObserver({origin,contextId:'rollback-context',pageId:'rollback-page',now:()=>++tick});
  const page=new EventEmitter(),frame={};page.mainFrame=()=>frame;page.on('request',()=>{});const original=page.on;
  page.on=function(name,handler){original.call(this,name,handler);if(name==='response')throw Error('added then failed');return this;};
  assert.throws(()=>observer.attachPage(page),/added then failed/);assert.equal(page.listenerCount('request'),1);assert.equal(page.listenerCount('response'),0);assert.equal(observer.finish().collectionComplete,false);
  const f=fixture(),s=server(),on=s.res.on;
  s.res.on=function(name,handler){on.call(this,name,handler);if(name==='close')throw Error('added then failed');return this;};
  assert.equal(f.observer.attachServer(s.req,s.res,source()).admitted,false);assert.equal(count(s),0);assert.equal(f.observer.finish().collectionComplete,false);
});

test('Additional error-field accessors are never invoked by event, fault, or phase snapshots',t=>{
  const {observer,page}=fixture(),s=server(),stream=new EventEmitter(),error=new Error();let reads=0;
  for(const key of ['name','message','code','cause'])Object.defineProperty(error,key,{configurable:true,get(){reads++;throw Error('must not read '+key);}});
  s.req.on('error',()=>{});s.res.on('error',()=>{});stream.on('error',()=>{});
  const h=observer.attachServer(s.req,s.res,source());h.attachSource(stream);
  page.emit('pageerror',error);s.req.emit('error',error);s.res.emit('error',error);stream.emit('error',error);
  observer.phase('navigation-rejected',{error});page.mainFrame=()=>{throw error;};page.emit('load');
  stream.emit('close');s.res.emit('close');const r=observer.finish();
  assert.equal(reads,0);assert.ok(r.errorSerializationFaults>=6);assert.equal(r.collectionComplete,false);assert.equal(Object.isFrozen(error),false);
  t.diagnostic(JSON.stringify({accessorReads:reads,errorSerializationFaults:r.errorSerializationFaults,unavailable:event(r,'pageerror')[0].detail.error.unavailableFields}));
});

test('Additional cleanup failure blocks further server bindings and remains explicit',()=>{
  const {observer}=fixture(),a=server(),b=server();observer.attachServer(a.req,a.res,source());
  a.res.off=()=>{throw Error('cannot detach');};a.res.emit('close');
  const refused=observer.attachServer(b.req,b.res,source());assert.equal(refused.admitted,false);assert.equal(count(b),0);
  const r=observer.finish();assert.equal(r.collectionComplete,false);assert.ok(r.faults.some(f=>f.phase==='detach'));
});

test('Additional boundary: a source error after response close must be observed or explicitly cut off',async t=>{
  const {observer}=fixture(),socket=new PassThrough(),req=new http.IncomingMessage(socket);req.method='GET';
  const res=new http.ServerResponse(req);res.assignSocket(socket);
  const file=path.join(__dirname,'absent-source-after-response-close.bin');assert.equal(fs.existsSync(file),false);
  const stream=fs.createReadStream(file),h=observer.attachServer(req,res,source(()=>stream.bytesRead));let handled=0,originalCode=null;
  stream.on('error',error=>{handled++;originalCode=error.code;});h.attachSource(stream);
  // A real ServerResponse close from its destroyed, in-memory duplex socket can
  // precede asynchronous ReadStream open completion. No listening socket exists.
  const closed=Promise.all([new Promise(resolve=>res.once('close',resolve)),new Promise(resolve=>stream.once('close',resolve))]);
  socket.destroy();await closed;
  const r=observer.finish(),observed=event(r,'server-source-error').some(row=>row.detail.error.code==='ENOENT');
  t.diagnostic(JSON.stringify({handled,originalCode,sourceErrorObserved:observed,collectionComplete:r.collectionComplete,events:r.events.map(e=>e.event),faults:r.faults.map(f=>f.phase),serverBindings:r.serverBindings}));
  assert.equal(handled,1);assert.equal(originalCode,'ENOENT');
  assert.equal(observed,true);assert.equal(r.collectionComplete,false);assert.deepEqual(r.serverCutoffs.map(c=>c.openTargets),[['request']]);
  assert.equal(event(r,'server-source-close').length,1);req.destroy();
});

test('Additional boundary: an incoming error after response close must be observed or explicitly cut off',t=>{
  const {observer}=fixture(),s=server();let handled=0;s.req.on('error',()=>handled++);observer.attachServer(s.req,s.res,source());
  s.req.emit('aborted');s.res.emit('close');s.req.emit('error',Object.assign(new Error('reset after response close'),{code:'ECONNRESET'}));s.req.emit('close');
  const r=observer.finish(),observed=event(r,'server-request-error').length>0;
  t.diagnostic(JSON.stringify({handled,requestErrorObserved:observed,collectionComplete:r.collectionComplete,events:r.events.map(e=>e.event),faults:r.faults.map(f=>f.phase)}));
  assert.equal(handled,1);assert.equal(observed,true);assert.equal(r.collectionComplete,true);assert.deepEqual(r.serverCutoffs,[]);
});

test('Control: explicit unknown evaluation/join and no native qualification survive a clean collection',()=>{
  const {observer}=fixture(),r=observer.finish();assert.equal(r.scriptEvaluation,'NOT_OBSERVED');assert.equal(r.serverBrowserJoin,'NOT_ESTABLISHED');assert.equal(r.nativeQualified,false);
});

test('R3 late source and request monitors preserve the original unhandled Error objects',t=>{
  const {observer}=fixture(),s=server(),stream=new EventEmitter(),h=observer.attachServer(s.req,s.res,source());h.attachSource(stream);
  s.res.emit('close');
  const incoming=Object.assign(new Error('late incoming fatal'),{code:'ECONNRESET'}),readError=Object.assign(new Error('late source fatal'),{code:'ENOENT'});
  assert.throws(()=>s.req.emit('error',incoming),caught=>caught===incoming);
  assert.throws(()=>stream.emit('error',readError),caught=>caught===readError);
  s.req.emit('close');stream.emit('close');const r=observer.finish();
  assert.equal(event(r,'server-request-error')[0].detail.error.code,'ECONNRESET');assert.equal(event(r,'server-source-error')[0].detail.error.code,'ENOENT');
  assert.equal(r.collectionComplete,true);assert.deepEqual(r.serverCutoffs,[]);assert.equal(count({...s,stream}),0);
  t.diagnostic(JSON.stringify({events:r.events.map(e=>e.event),terminalCleanups:r.serverBindings.terminalCleanups,collectionComplete:r.collectionComplete}));
});

test('R3 unlike open tails remain inside the cap and their exact cutoffs survive event overflow',t=>{
  const {observer}=fixture({maxEvents:1,maxActiveServerBindings:2}),a=server(),b=server(),refused=server();
  a.stream=new EventEmitter();b.stream=new EventEmitter();
  const ah=observer.attachServer(a.req,a.res,source()),bh=observer.attachServer(b.req,b.res,source());ah.attachSource(a.stream);bh.attachSource(b.stream);
  a.req.emit('close');a.res.emit('close');b.res.emit('close');b.stream.emit('close');
  assert.equal(a.stream.listenerCount(errorMonitor),1);assert.equal(b.req.listenerCount(errorMonitor),1);
  assert.equal(observer.attachServer(refused.req,refused.res,source()).admitted,false);assert.equal(count(refused),0);
  const r=observer.finish();assert.equal(r.events.length,1);assert.equal(r.overflow,true);assert.equal(r.collectionComplete,false);
  assert.deepEqual(r.serverCutoffs.map(c=>({requestId:c.requestId,openTargets:c.openTargets})),[{requestId:'server-1',openTargets:['source']},{requestId:'server-2',openTargets:['request']}]);
  assert.equal(r.serverBindings.peakActive,2);assert.equal(r.serverBindings.activeAtFinish,2);assert.equal(r.serverBindings.cutoffCleanups,2);assert.equal(count(a)+count(b),0);
  assert.ok(r.serverCutoffs.every(c=>Object.isFrozen(c)&&Object.isFrozen(c.openTargets)&&typeof c.hostNs==='string'));
  assert.equal(ah.attachSource(new EventEmitter()),false);assert.equal(bh.headersEmitted(),false);
  t.diagnostic(JSON.stringify({serverBindings:r.serverBindings,cutoffs:r.serverCutoffs.map(c=>({requestId:c.requestId,openTargets:c.openTargets,hostNs:c.hostNs}))}));
});

test('R3 progress after response close uses a labelled response snapshot and final source counter',t=>{
  const {observer}=fixture(),s=server(),stream=new EventEmitter();let calls=0,bytes=2;
  const h=observer.attachServer(s.req,s.res,source(()=>{calls++;return bytes;}));h.attachSource(stream);
  s.res.emit('close');assert.equal(calls,1);s.res.statusCode=503;bytes=4;stream.emit('close');assert.equal(calls,2);
  bytes=999;s.res.emit('finish');s.req.emit('close');const r=observer.finish();
  const close=event(r,'server-close')[0].detail,sourceClose=event(r,'server-source-close')[0].detail;
  assert.equal(close.bytesRead,2);assert.equal(sourceClose.bytesRead,4);assert.equal(sourceClose.status,200);assert.equal(sourceClose.responseSnapshot,'last-response-close');
  assert.equal(sourceClose.byteCounterState,'live-read');assert.equal(calls,2);assert.equal(r.collectionComplete,true);assert.equal(count({...s,stream}),0);
  t.diagnostic(JSON.stringify({counterCalls:calls,responseCloseBytes:close.bytesRead,sourceCloseBytes:sourceClose.bytesRead,sourceCloseStatus:sourceClose.status,responseSnapshot:sourceClose.responseSnapshot}));
});
