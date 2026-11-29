'use strict';
// Node-only R2 regressions for independently demonstrated R1 gaps.
// Real ServerResponse header state and ReadStream error; no listener or network.
// R3 fixture amendment: count and close the independent incoming-request lifetime.
// The immutable R2 original and its unamended R3 result remain retained separately.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter,errorMonitor}=require('node:events');
const {PassThrough}=require('node:stream');
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {createObserver}=require('../tools/qa/r003f_delivery_observer.cjs');
const origin='http://127.0.0.1:4567';
function fixture(options={}){
 let tick=0n;const frame={url:()=>origin+'/index.html'},page=new EventEmitter();
 page.mainFrame=()=>frame;page.url=()=>frame.url();
 const observer=createObserver({origin,contextId:'r2-context',pageId:'r2-page',now:()=>++tick,...options});observer.attachPage(page);return {observer,page,frame};
}
function server(){const req=new EventEmitter(),res=new EventEmitter();res.statusCode=200;res.headersSent=false;res.writableFinished=false;return {req,res};}
const source=(readBytes=()=>0)=>({path:'/config.js',sourceBytes:4,sourceSha256:'a'.repeat(64),readBytes});
const request=frame=>({url:()=>origin+'/config.js',frame:()=>frame,resourceType:()=> 'script',failure:()=>null});
const named=(r,n)=>r.events.filter(e=>e.event===n);
const listenerCount=({req,res})=>req.listenerCount('aborted')+req.listenerCount('close')+req.listenerCount(errorMonitor)+res.listenerCount('finish')+res.listenerCount('close')+res.listenerCount(errorMonitor);

test('R2 error truncation is explicit for page and response errors and collector faults',()=>{
 const {observer,page}=fixture(),s=server();s.res.on('error',()=>{});observer.attachServer(s.req,s.res,source());
 page.emit('pageerror',new Error('p'.repeat(5000)));s.res.emit('error',Object.assign(new Error('s'.repeat(5000)),{code:'c'.repeat(300)}));
 page.mainFrame=()=>{throw new Error('f'.repeat(5000));};page.emit('load');s.res.emit('close');
 const r=observer.finish();assert.equal(r.overflow,true);assert.equal(r.collectionComplete,false);
 for(const row of [...named(r,'pageerror'),...named(r,'server-error')]){assert.equal(row.detail.error.truncated,true);assert.ok(row.detail.error.message.length<=1024);}
 assert.ok(r.faults.some(f=>f.truncated));
});
test('R2 finished and closed request objects release every owned listener promptly',()=>{
 const {observer}=fixture({maxEvents:2}),pairs=[];
 for(let i=0;i<256;i++){const s=server();pairs.push(s);observer.attachServer(s.req,s.res,source());s.res.writableFinished=true;s.res.emit('finish');s.res.emit('close');s.req.emit('close');}
 assert.equal(pairs.reduce((n,p)=>n+listenerCount(p),0),0);
 const r=observer.finish();assert.equal(r.serverBindings.terminalCleanups,256);assert.equal(r.serverBindings.activeAtFinish,0);assert.equal(r.serverBindings.peakActive,1);
});
test('R2 hard active cap includes abort and finished tails and refuses without throwing into serving',()=>{
 const {observer}=fixture({maxActiveServerBindings:2}),a=server(),b=server(),c=server();
 observer.attachServer(a.req,a.res,source());observer.attachServer(b.req,b.res,source());a.req.emit('aborted');b.res.writableFinished=true;b.res.emit('finish');
 let refused;assert.doesNotThrow(()=>{refused=observer.attachServer(c.req,c.res,source());});
 assert.equal(refused.admitted,false);assert.equal(listenerCount(c),0);assert.equal(a.req.listenerCount('aborted'),0);
 assert.equal(a.req.listenerCount(errorMonitor),1);assert.equal(b.res.listenerCount('finish'),0);assert.equal(b.res.listenerCount('close'),1);
 a.res.emit('close');b.res.emit('close');const r=observer.finish();
 assert.equal(r.overflow,true);assert.equal(r.collectionComplete,false);assert.equal(r.serverBindings.refused,1);assert.equal(r.serverBindings.peakActive,2);
});
test('R2 collector finish removes active tail listeners and records an incomplete lifecycle',()=>{
 const {observer}=fixture(),s=server();const handle=observer.attachServer(s.req,s.res,source());s.req.emit('aborted');const r=observer.finish();
 assert.equal(listenerCount(s),0);assert.equal(r.serverBindings.activeAtFinish,1);assert.equal(r.serverBindings.cutoffCleanups,1);assert.equal(r.collectionComplete,false);
 assert.equal(handle.headersEmitted(),false);assert.equal(handle.attachSource(new EventEmitter()),false);
});
test('R2 caller observes actual ServerResponse headers after unchanged writeHead',()=>{
 const {observer}=fixture(),req=new http.IncomingMessage(new PassThrough());req.method='GET';const res=new http.ServerResponse(req),writeHead=res.writeHead;
 const handle=observer.attachServer(req,res,source());res.writeHead(206,{'content-type':'text/javascript','cache-control':'no-store'});
 assert.equal(res.headersSent,true);assert.equal(handle.headersEmitted(),true);assert.equal(res.writeHead,writeHead);res.emit('close');
 const r=observer.finish(),row=named(r,'server-response-headers')[0];assert.equal(row.detail.status,206);assert.equal(row.detail.headersSent,true);assert.equal(row.detail.delivery,'NOT_ESTABLISHED');
});
test('R2 premature header hook and omitted actual header hook are explicit faults',()=>{
 const a=fixture(),s=server(),h=a.observer.attachServer(s.req,s.res,source());assert.equal(h.headersEmitted(),false);s.res.emit('close');
 assert.equal(a.observer.finish().collectionComplete,false);
 const b=fixture(),t=server();b.observer.attachServer(t.req,t.res,source());t.res.headersSent=true;t.res.emit('close');const r=b.observer.finish();
 assert.ok(r.faults.some(f=>f.phase==='server-headers-missing'));assert.equal(named(r,'server-response-headers').length,0);
});
test('R2 aborted then IncomingMessage error retains ECONNRESET and original handling',()=>{
 const {observer}=fixture(),s=server();let originalHandled=0;s.req.on('error',()=>originalHandled++);observer.attachServer(s.req,s.res,source());
 s.req.emit('aborted');s.req.emit('error',Object.assign(new Error('peer reset during source delivery'),{code:'ECONNRESET'}));s.res.emit('close');
 const r=observer.finish();assert.equal(originalHandled,1);assert.equal(named(r,'server-request-error')[0].detail.error.code,'ECONNRESET');assert.equal(listenerCount(s),0);
});
test('R2 incoming error monitoring preserves originally unhandled error semantics',()=>{
 const {observer}=fixture(),s=server();observer.attachServer(s.req,s.res,source());
 assert.throws(()=>s.req.emit('error',new Error('unhandled incoming error')),/unhandled incoming error/);s.res.emit('close');assert.equal(named(observer.finish(),'server-request-error').length,1);
});
test('R2 real ReadStream ENOENT is retained without consuming original source error handling',async()=>{
 const {observer}=fixture(),s=server(),missing=path.join(__dirname,'intentionally-absent-source-probe.bin');assert.equal(fs.existsSync(missing),false);
 const stream=fs.createReadStream(missing),handle=observer.attachServer(s.req,s.res,source(()=>stream.bytesRead));let handled=0;
 stream.on('error',()=>handled++);assert.equal(handle.attachSource(stream),true);await new Promise(resolve=>stream.once('close',resolve));s.res.emit('close');
 const r=observer.finish();assert.equal(handled,1);assert.equal(named(r,'server-source-error')[0].detail.error.code,'ENOENT');assert.equal(stream.listenerCount(errorMonitor),0);
});
test('R2 source monitor leaves a synthetic unhandled source error fatal',()=>{
 const {observer}=fixture(),s=server(),stream=new EventEmitter(),h=observer.attachServer(s.req,s.res,source());h.attachSource(stream);
 assert.throws(()=>stream.emit('error',new Error('source fatal')),/source fatal/);stream.emit('close');s.res.emit('close');assert.equal(named(observer.finish(),'server-source-error').length,1);
});
test('R2 natural Error values and their codes survive driver phase retention',()=>{
 const {observer}=fixture();observer.phase('navigation-rejected',{error:Object.assign(new Error('Timeout 30000ms exceeded'),{code:'NAV_TIMEOUT'}),originalTimeoutMs:30000});
 observer.phase('diagnostic-screenshot-rejected',{error:new Error('Timeout 5000ms exceeded'),originalTimeoutMs:5000});const r=observer.finish();
 assert.equal(named(r,'navigation-rejected')[0].detail.error.message,'Timeout 30000ms exceeded');assert.equal(named(r,'navigation-rejected')[0].detail.error.code,'NAV_TIMEOUT');
 assert.equal(named(r,'diagnostic-screenshot-rejected')[0].detail.error.message,'Timeout 5000ms exceeded');
});
test('R2 cached browser request checks main frame on every later event',()=>{
 const {observer,page,frame}=fixture(),r=request(frame);page.emit('request',r);page.mainFrame=()=>({});page.emit('requestfinished',r);const report=observer.finish();
 assert.equal(report.collectionComplete,false);assert.equal(named(report,'browser-requestfinished').length,0);
});
test('R2 source digest object is rejected without coercing or freezing caller data',()=>{
 const {observer}=fixture(),s=server();let coercions=0;const digest={toString(){coercions++;return 'a'.repeat(64);}};
 assert.throws(()=>observer.attachServer(s.req,s.res,{...source(),sourceSha256:digest}));observer.finish();assert.equal(coercions,0);assert.equal(Object.isFrozen(digest),false);assert.equal(listenerCount(s),0);
});
test('R2 partial page listener attachment records fault and releases only its own listeners',()=>{
 let tick=0n;const observer=createObserver({origin,contextId:'context',pageId:'page',now:()=>++tick}),page=new EventEmitter(),frame={};page.mainFrame=()=>frame;
 let external=0;page.on('request',()=>external++);const originalOn=page.on;page.on=function(event,handler){if(event==='response')throw Error('response hook failed');return originalOn.call(this,event,handler);};
 assert.throws(()=>observer.attachPage(page),/response hook failed/);assert.equal(page.listenerCount('request'),1);const r=observer.finish();assert.equal(r.collectionComplete,false);assert.ok(r.faults.some(f=>f.phase==='attach-page'));page.emit('request');assert.equal(external,1);
});
test('R2 partial server listener attachment records fault and releases installed hooks',()=>{
 const {observer}=fixture(),s=server(),originalOn=s.res.on;s.res.on=function(event,handler){if(event==='close')throw Error('close hook failed');return originalOn.call(this,event,handler);};
 const h=observer.attachServer(s.req,s.res,source());assert.equal(h.admitted,false);assert.equal(listenerCount(s),0);const r=observer.finish();assert.equal(r.collectionComplete,false);assert.ok(r.faults.some(f=>f.phase==='attach-server'));
});
test('R2 phase data bounds reject sparse or named-property arrays before JSON expansion',()=>{
 for(const value of [new Array(1000),Object.assign([1],{extra:'not representable in JSON'})]){
  const {observer}=fixture();assert.equal(observer.phase('navigation-rejected',{value}),false);assert.equal(observer.finish().collectionComplete,false);
 }
});
test('R2 duplicate server attachment is refused without duplicate listeners',()=>{
 const {observer}=fixture(),s=server();observer.attachServer(s.req,s.res,source());const count=listenerCount(s);
 assert.equal(observer.attachServer(s.req,s.res,source()).admitted,false);assert.equal(listenerCount(s),count);s.res.emit('close');const r=observer.finish();assert.equal(r.serverBindings.admitted,1);assert.equal(r.serverBindings.refused,1);assert.equal(r.collectionComplete,false);
});
test('R2 rejection snapshots preserve supported primitive values and never invoke metadata accessors',()=>{
 const {observer}=fixture();for(const error of ['string failure',42,null])assert.equal(observer.phase('navigation-rejected',{error}),true);
 let reads=0;const detail={};Object.defineProperty(detail,'error',{enumerable:true,get(){reads++;return 'should not be read';}});
 assert.equal(observer.phase('navigation-rejected',detail),false);const r=observer.finish();assert.equal(reads,0);assert.deepEqual(named(r,'navigation-rejected').slice(0,3).map(row=>row.detail.error),['string failure',42,null]);assert.equal(r.collectionComplete,false);
});
