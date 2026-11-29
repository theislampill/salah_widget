'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {EventEmitter}=require('node:events');
const {createObserver}=require('../tools/qa/r003f_delivery_observer.cjs');
const origin='http://127.0.0.1:4567';
function fixture(options={}) {
  let tick=0n;
  const frame={url:()=>origin+'/index.html'};
  const page=new EventEmitter();
  page.mainFrame=()=>frame; page.url=()=>frame.url();
  for(const name of ['evaluate','addInitScript','goto','route','setExtraHTTPHeaders','screenshot','waitForTimeout'])
    page[name]=()=>{throw Error('observer invoked forbidden browser mutation or round trip: '+name);};
  const observer=createObserver({origin,contextId:'context-1',pageId:'page-1',now:()=>++tick,...options});
  observer.attachPage(page);
  return {observer,page,frame};
}
function request(frame,path='/real-sky/native-sky.js',extra={}) {
  return {url:()=>origin+path,frame:()=>frame,resourceType:()=>path.endsWith('.html')?'document':'script',
    failure:()=>null,...extra};
}
function server() {const req=new EventEmitter(),res=new EventEmitter();res.statusCode=200;res.writableFinished=false;res.on('error',()=>{});return {req,res};}
function events(report,event){return report.events.filter(row=>row.event===event);}
test('separate local finish, browser completion and DCL facts never imply script evaluation',()=>{
  const {observer,page,frame}=fixture(),r=request(frame),s=server();
  observer.attachServer(s.req,s.res,{path:'/real-sky/native-sky.js',sourceBytes:3,sourceSha256:'a'.repeat(64),readBytes:()=>3});
  page.emit('request',r);page.emit('response',{request:()=>r,status:()=>200});s.res.writableFinished=true;s.res.emit('finish');page.emit('requestfinished',r);
  const report=observer.finish();
  assert.equal(events(report,'server-finish')[0].detail.bytesRead,3);
  assert.equal(events(report,'browser-requestfinished').length,1);
  assert.equal(events(report,'domcontentloaded').length,0);
  assert.equal(report.scriptEvaluation,'NOT_OBSERVED');assert.equal(report.nativeQualified,false);
});
test('premature response close preserves false completion and source bytes are not transmitted bytes',()=>{
  const {observer}=fixture(),s=server();observer.attachServer(s.req,s.res,{path:'/index.html',sourceBytes:100,sourceSha256:'b'.repeat(64),readBytes:()=>12});s.res.emit('close');
  const report=observer.finish(),close=events(report,'server-close')[0];
  assert.equal(close.detail.writableFinished,false);assert.equal(close.detail.bytesRead,12);assert.equal(close.detail.sourceBytes,100);
  assert.equal(events(report,'server-finish').length,0);assert.equal(events(report,'browser-requestfinished').length,0);
});
test('duplicate URL requests retain independent object identities and no invented server join',()=>{
  const {observer,page,frame}=fixture();const a=request(frame),b=request(frame);
  page.emit('request',a);page.emit('request',b);page.emit('requestfinished',b);page.emit('requestfailed',a);
  const report=observer.finish(),starts=events(report,'browser-request');
  assert.notEqual(starts[0].detail.requestId,starts[1].detail.requestId);
  assert.equal(events(report,'browser-requestfinished')[0].detail.requestId,starts[1].detail.requestId);
  assert.equal(report.serverBrowserJoin,'NOT_ESTABLISHED');
});
test('HTTP failure status does not become a transport failure and request failure stays distinct',()=>{
  const {observer,page,frame}=fixture(),a=request(frame,'/config.js'),b=request(frame,'/real-sky/native-data.js',{failure:()=>({errorText:'aborted'})});
  page.emit('request',a);page.emit('response',{request:()=>a,status:()=>404});page.emit('requestfinished',a);page.emit('request',b);page.emit('requestfailed',b);
  const report=observer.finish();assert.equal(events(report,'browser-response')[0].detail.status,404);
  assert.equal(events(report,'browser-requestfailed')[0].detail.failure.errorText,'aborted');
});
test('page owner and request owner remain exact across identical URLs on another page',()=>{
  const a=fixture(),b=fixture({pageId:'page-2'}),ra=request(a.frame),rb=request(b.frame);
  a.page.emit('request',ra);b.page.emit('request',rb);a.page.emit('requestfinished',ra);
  assert.equal(events(a.observer.finish(),'browser-requestfinished')[0].pageId,'page-1');
  assert.equal(events(b.observer.finish(),'browser-requestfinished').length,0);
});
test('foreign frame requests cannot be attributed to main frame',()=>{
  const {observer,page}=fixture();page.emit('request',request({}));const report=observer.finish();
  assert.equal(events(report,'browser-request').length,0);assert.equal(report.ignoredSubframeRequests,1);
});
test('event overflow is explicit and prevents collectionComplete',()=>{
  const {observer,page}=fixture({maxEvents:2});page.emit('domcontentloaded');page.emit('load');page.emit('load');const r=observer.finish();
  assert.equal(r.events.length,2);assert.equal(r.overflow,true);assert.equal(r.collectionComplete,false);assert.equal(r.observedEvents,3);
});
test('backward monotonic time is a retained fault rather than a valid chronology',()=>{
  const times=[10n,20n,19n,30n,40n];const {observer,page}=fixture({now:()=>times.shift()??50n});page.emit('domcontentloaded');page.emit('load');const r=observer.finish();
  assert.equal(r.collectionComplete,false);assert.ok(r.faults.some(f=>f.phase==='clock'));
});
test('event API failures do not escape into navigation and are retained',()=>{
  const {observer,page,frame}=fixture();assert.doesNotThrow(()=>page.emit('request',request(frame,'/index.html',{resourceType:()=>{throw Error('cached resource type unavailable');}})));
  const r=observer.finish();assert.equal(r.collectionComplete,false);assert.ok(r.faults.some(f=>f.phase==='browser-request'));
});
test('finish removes only owned listeners and freezes receipt against late events',()=>{
  const {observer,page}=fixture();let unrelated=0;page.on('load',()=>unrelated++);page.emit('load');const r=observer.finish(),s=JSON.stringify(r);page.emit('load');
  assert.equal(unrelated,2);assert.equal(JSON.stringify(r),s);assert.ok(Object.isFrozen(r));assert.equal(observer.finish(),r);
});
test('one page binding only; main-frame drift is a collection fault',()=>{
  const {observer,page}=fixture();assert.throws(()=>observer.attachPage(page),/already/);page.mainFrame=()=>({});page.emit('domcontentloaded');const r=observer.finish();
  assert.equal(r.collectionComplete,false);assert.equal(events(r,'domcontentloaded').length,0);
});
test('untracked paths and other origins are excluded without rewriting URLs or headers',()=>{
  const {observer,page,frame}=fixture();page.emit('request',request(frame,'/untracked.js'));page.emit('request',request(frame,'/config.js',{url:()=> 'https://example.invalid/config.js'}));
  assert.equal(observer.finish().events.length,0);
});
test('server errors are distinct from response close; bytes read failures are retained',()=>{
  const {observer}=fixture(),s=server();observer.attachServer(s.req,s.res,{path:'/config.js',sourceBytes:4,sourceSha256:'c'.repeat(64),readBytes:()=>{throw Error('unavailable');}});s.res.emit('error',new Error('pipe failed'));s.res.emit('close');
  const r=observer.finish();assert.equal(events(r,'server-error')[0].detail.error.message,'pipe failed');assert.equal(r.collectionComplete,false);
});
test('driver error evidence is retained without altering original timeout or suppressed error semantics',()=>{
  const {observer}=fixture();observer.phase('navigation-rejected',{error:'Timeout 30000ms exceeded',originalTimeoutMs:30000});observer.phase('diagnostic-screenshot-rejected',{error:'Timeout 5000ms exceeded',originalTimeoutMs:5000});
  const r=observer.finish();assert.equal(events(r,'navigation-rejected')[0].detail.originalTimeoutMs,30000);assert.equal(events(r,'diagnostic-screenshot-rejected')[0].detail.originalTimeoutMs,5000);assert.equal(r.nativeQualified,false);
});
test('error monitoring does not consume an otherwise fatal unhandled server error',()=>{
  const {observer}=fixture(),s=server();s.res.removeAllListeners('error');observer.attachServer(s.req,s.res,{path:'/config.js',sourceBytes:4,sourceSha256:'c'.repeat(64),readBytes:()=>0});
  assert.throws(()=>s.res.emit('error',new Error('original unhandled error')),/original unhandled/);
  assert.equal(events(observer.finish(),'server-error').length,1);
});
test('receipt never freezes or aliases a cached browser failure object',()=>{
  const {observer,page,frame}=fixture(),failure={errorText:'original'},r=request(frame,'/config.js',{failure:()=>failure});
  page.emit('requestfailed',r);const report=observer.finish();assert.equal(Object.isFrozen(failure),false);failure.errorText='later';
  assert.equal(events(report,'browser-requestfailed')[0].detail.failure.errorText,'original');
});
test('oversized URLs and error text disclose truncation instead of unbounded retention',()=>{
  const {observer,page,frame}=fixture(),r=request(frame,'/config.js',{url:()=>origin+'/config.js?'+('x'.repeat(5000)),failure:()=>({errorText:'x'.repeat(5000)})});page.emit('requestfailed',r);const report=observer.finish(),row=events(report,'browser-requestfailed')[0];
  assert.equal(report.overflow,true);assert.equal(report.collectionComplete,false);assert.ok(row.detail.url.length<=2048);assert.ok(row.detail.failure.errorText.length<=1024);
});
