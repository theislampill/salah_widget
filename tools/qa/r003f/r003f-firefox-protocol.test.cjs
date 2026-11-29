'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const api = require('./r003f-firefox-protocol.cjs');

// Literal independent source inputs, not values obtained from the implementation.
const SOURCE = Object.freeze({
  playwrightVersion: '1.62.1',
  coreBundleSha256: '9393fa79e1c67c74edc26b610d65a4f7ed73d345a762465cc88340a33a2454ac',
  typesSha256: '6c688250f2b7061cec3a17ab8797671137b653f8c4e81a6df3190cb112a7579a',
  api: 'firefox.launchServer',
  protocol: 'Firefox/Juggler',
});
function clock() { let n = 100; return () => n++; }
function collector(options = {}) {
  assert.equal(typeof api.createCollector, 'function', 'the actual collector entry is required');
  return api.createCollector({sourceIdentity: SOURCE, now: clock(), ...options});
}
function emit(c, direction, object) {
  const raw = (direction === 'send' ? 'SEND ► ' : '◀ RECV ') + JSON.stringify(object);
  c.logger.log('protocol', 'verbose', raw, [], {});
  return raw;
}
function codes(c) { return c.snapshot().faults.map(f => f.code); }
function ceiling(receipt) {
  assert.equal(receipt.nativeQualified, false);
  assert.equal(receipt.runtimeAdmitted, false);
  assert.equal(receipt.processQualified, false);
  assert.equal(receipt.durableCustody, false);
  assert.equal(receipt.pagePermit, null);
}

// Break: observer normalizes the original string or shares a mutable parsed record.
test('the actual logger keeps exact raw bytes and owns its parsed record', () => {
  const c = collector();
  const raw = 'SEND ► { "method" : "Browser.getInfo", "id":17, "params":{} }';
  assert.equal(c.logger.isEnabled('protocol', 'verbose'), true);
  c.logger.log('protocol', 'verbose', raw, [], {});
  const s = c.snapshot();
  assert.equal(s.records.length, 1);
  assert.equal(s.records[0].raw, raw);
  assert.equal(s.records[0].bytes, Buffer.byteLength(raw));
  assert.equal(s.records[0].sha256, crypto.createHash('sha256').update(raw).digest('hex'));
  assert.equal(s.records[0].ordinal, 1);
  assert.equal(s.records[0].receivedAtMs, 101);
  assert.equal(s.startedAtMs, 100);
  assert.equal(s.records[0].parsed.method, 'Browser.getInfo');
  assert.throws(() => { s.records[0].parsed.params.fake = true; }, TypeError);
  assert.throws(() => { s.records.pop(); }, TypeError);
  ceiling(s);
});

// Break: blanket missing-session rejection or normalization erases root raw identity.
test('absent and explicit-empty root sessions remain distinct in the raw snapshot', () => {
  const c = collector();
  emit(c, 'send', {id:1, method:'Browser.getInfo', params:{}});
  emit(c, 'receive', {id:1, sessionId:'', result:{version:'Firefox/source'}});
  const s = c.snapshot();
  assert.equal(s.faulted, false);
  assert.equal(Object.hasOwn(s.records[0].parsed, 'sessionId'), false);
  assert.equal(Object.hasOwn(s.records[1].parsed, 'sessionId'), true);
  assert.equal(s.records[1].parsed.sessionId, '');
});

// Break: a failing receipt clock escapes through Playwright dispatch or later recovers.
test('clock failure cannot escape either callback and is permanently latched', () => {
  let n = 0;
  const c = collector({now(){ n++; if (n === 2) throw new Error('clock failed'); return 100+n; }});
  assert.doesNotThrow(() => emit(c, 'send', {id:1, method:'Browser.getInfo', params:{}}));
  assert.doesNotThrow(() => emit(c, 'receive', {id:1, result:{}}));
  assert.equal(n, 2, 'the invalid clock must never be used to regain authority');
  assert.equal(c.snapshot().records.length, 2, 'raw records remain available after clock loss');
  assert.equal(c.snapshot().clockValid, false);
  assert.ok(codes(c).includes('receipt-clock'));
});

// Break: invalid source identity reaches any later wiring callback.
test('source drift is rejected before an inert launch callback can be reached', async () => {
  let launches = 0;
  async function wire() {
    const c = collector({sourceIdentity:{...SOURCE, coreBundleSha256:'0'.repeat(64)}});
    launches++;
    return c;
  }
  await assert.rejects(wire, /source identity/);
  assert.equal(launches, 0);
});

// Break: a callback parser exception propagates or a later good message clears loss.
test('malformed logger input is retained and a later valid record cannot clear loss', () => {
  const c = collector();
  assert.doesNotThrow(() => c.logger.log('protocol','verbose','◀ RECV {broken',[],{}));
  emit(c,'send',{id:1,method:'Browser.getInfo',params:{}});
  const s = c.snapshot();
  assert.equal(s.records[0].raw, '◀ RECV {broken');
  assert.equal(s.records.length, 2);
  assert.equal(s.loss, true);
  assert.ok(codes(c).includes('json-parse'));
});

function sizedRaw(bytes) {
  const base = '◀ RECV '+JSON.stringify({id:99,result:{base64body:''}});
  return base.replace('"base64body":""', '"base64body":"'+'a'.repeat(bytes-Buffer.byteLength(base))+'"');
}

// Break: fields are silently truncated to the old 8 MiB/2 MiB normalized limit.
test('the complete known data-body size fits the source raw artifact bound', () => {
  const c = collector();
  const body = Buffer.alloc(9807339, 65).toString('base64');
  const raw = emit(c,'receive',{id:99,result:{base64body:body,evicted:false}});
  const s = c.snapshot();
  assert.equal(s.loss, false);
  assert.equal(s.records[0].parsed.result.base64body.length, 13076452);
  assert.equal(s.records[0].raw, raw);
  assert.ok(s.records[0].bytes > 8*1024*1024);
});

// Break: byte cap off by one, UTF-8 counted as JS characters, or overflow is green.
test('exact 16 MiB message is retained and one byte over is explicitly lost', () => {
  const a = collector();
  const boundary = sizedRaw(16*1024*1024);
  a.logger.log('protocol','verbose',boundary,[],{});
  assert.equal(a.snapshot().loss, false);
  assert.equal(a.snapshot().records[0].raw, boundary);
  const b = collector();
  b.logger.log('protocol','verbose',sizedRaw(16*1024*1024+1),[],{});
  const s = b.snapshot();
  assert.equal(s.loss, true);
  assert.equal(s.droppedMessages, 1);
  assert.equal(s.records[0].raw === null, true, 'oversize raw must be omitted');
  assert.equal(s.records[0].omitted, true);
  assert.ok(codes(b).includes('message-byte-limit'));
});

test('64 MiB attempt cap retains its exact boundary and refuses a later raw message', () => {
  const c = collector();
  const raw = sizedRaw(16*1024*1024);
  for (let i=0;i<4;i++) c.logger.log('protocol','verbose',raw,[],{});
  assert.equal(c.snapshot().retainedBytes, 64*1024*1024);
  assert.equal(c.snapshot().loss, false);
  emit(c,'receive',{id:100,result:{}});
  const s=c.snapshot();
  assert.equal(s.records[4].raw === null, true, 'attempt tail must be omitted');
  assert.equal(s.retainedBytes, 64*1024*1024);
  assert.equal(s.loss, true);
  assert.ok(codes(c).includes('attempt-byte-limit'));
});

test('attempt event boundary is finite and dropped tails cannot clear failure', () => {
  const c=collector();
  for(let i=0;i<8192;i++) emit(c,'receive',{method:'Page.ready',sessionId:'s',params:{}});
  assert.equal(c.snapshot().records.length,8192);
  assert.equal(c.snapshot().loss,false);
  emit(c,'receive',{method:'Page.ready',sessionId:'s',params:{}});
  assert.equal(c.snapshot().records.length,8192);
  assert.equal(c.snapshot().seen,8193);
  assert.equal(c.snapshot().droppedMessages,1);
  assert.equal(c.snapshot().loss,true);
  assert.ok(codes(c).includes('attempt-event-limit'));
});

test('deep parsed evidence is retained raw but refused without a callback stack escape', () => {
  const c=collector(); let value={};
  for(let i=0;i<65;i++)value={next:value};
  const raw='◀ RECV '+JSON.stringify(value);
  assert.doesNotThrow(()=>c.logger.log('protocol','verbose',raw,[],{}));
  assert.equal(c.snapshot().records[0].raw,raw);
  assert.equal(c.snapshot().records[0].parsed === null,true,'oversized parsed structure must be refused');
  assert.ok(codes(c).includes('parsed-structure-limit'));
});

test('wide parsed evidence is refused at the finite node boundary', () => {
  const c=collector();
  emit(c,'receive',{id:99,result:{wide:Array(65536).fill(0)}});
  assert.equal(c.snapshot().records[0].parsed === null,true,'oversized parsed structure must be refused');
  assert.ok(codes(c).includes('parsed-structure-limit'));
});

for(const [name,raw,want] of [
  ['wrong prefix','RECV '+JSON.stringify({id:1,result:{}}),'logger-prefix'],
  ['trailing JSON','◀ RECV {} {}','json-parse'],
  ['array instead of message','◀ RECV []','json-object'],
  ['null instead of message','◀ RECV null','json-object'],
]) test(name+' remains visible and disqualifies the collection',()=>{
  const c=collector();assert.doesNotThrow(()=>c.logger.log('protocol','verbose',raw,[],{}));
  assert.equal(c.snapshot().records[0].raw,raw);assert.equal(c.snapshot().loss,true);
  assert.ok(codes(c).includes(want));
});

test('wrong callback selector and hostile args cannot escape observer dispatch',()=>{
  const c=collector();
  assert.equal(c.logger.isEnabled('api','info'),false);
  const hostile=new Proxy([], {get(){throw new Error('trap');}});
  assert.doesNotThrow(()=>c.logger.log('protocol','verbose','◀ RECV {}',hostile,{}));
  assert.equal(c.snapshot().loss,true);
  assert.ok(codes(c).includes('logger-envelope'));
});

test('source input accessors and proxies are refused without invoking their code',()=>{
  let gets=0;
  const source={...SOURCE};
  Object.defineProperty(source,'coreBundleSha256',{enumerable:true,get(){gets++;return SOURCE.coreBundleSha256;}});
  assert.throws(()=>collector({sourceIdentity:source}),/source identity/);
  assert.throws(()=>collector({sourceIdentity:new Proxy(SOURCE,{get(){gets++;}})}),/source identity/);
  assert.equal(gets,0);
});

test('reversed and nonfinite receipt clocks never recover and retain raw evidence',()=>{
  for(const invalid of [99,NaN,Infinity]) {
    let reads=0;const c=collector({now:()=>++reads===1?100:invalid});
    emit(c,'send',{id:1,method:'Browser.getInfo',params:{}});
    emit(c,'receive',{id:1,result:{}});
    assert.equal(reads,2);assert.equal(c.snapshot().records.length,2);
    assert.equal(c.snapshot().clockValid,false);assert.ok(codes(c).includes('receipt-clock'));
  }
});

test('a late message after sealing is retained and prevents a clean final snapshot',()=>{
  const c=collector();emit(c,'send',{id:1,method:'Browser.getInfo',params:{}});
  const prior=c.seal();emit(c,'receive',{id:1,result:{}});
  assert.equal(prior.records.length,1);
  assert.equal(c.snapshot().records.length,2);
  assert.ok(codes(c).includes('late-message-after-seal'));
});

// Break: asynchronous writer sees mutable aliases, or a rejected/false ack is green.
test('asynchronous raw persistence receives owned records and exact acknowledgment binds bytes',async()=>{
  const c=collector();emit(c,'send',{id:1,method:'Browser.getInfo',params:{}});c.seal();
  assert.equal(typeof c.persist,'function');
  const seen=[];
  const r=await c.persist({async write(record){
    await Promise.resolve();
    assert.throws(()=>{record.parsed.method='altered';},TypeError);
    seen.push(record.raw);
    return {ordinal:record.ordinal,bytes:Buffer.byteLength(record.raw),sha256:crypto.createHash('sha256').update(record.raw).digest('hex')};
  }});
  assert.equal(seen.length,1);assert.equal(r.acknowledgedThrough,1);assert.equal(r.ok,true);
  ceiling(c.snapshot());
});

for(const kind of ['throw','reject','wrong-ack']) test('raw sink '+kind+' stays a retained fault',async()=>{
  const c=collector();emit(c,'send',{id:1,method:'Browser.getInfo',params:{}});c.seal();
  assert.equal(typeof c.persist,'function');
  const result=await c.persist({write(record){
    if(kind==='throw')throw new Error('sink');
    if(kind==='reject')return Promise.reject(new Error('sink'));
    return {ordinal:record.ordinal,bytes:record.bytes,sha256:'0'.repeat(64)};
  }});
  assert.equal(result.ok,false);assert.equal(c.snapshot().records.length,1);
  assert.ok(codes(c).includes(kind==='wrong-ack'?'sink-ack':'sink-failure'));
});

test('never-settling raw persistence is finite and cannot certify custody',async()=>{
  const c=collector();emit(c,'send',{id:1,method:'Browser.getInfo',params:{}});c.seal();
  assert.equal(typeof c.persist,'function');
  const result=await c.persist({write(){return new Promise(()=>{});}});
  assert.equal(result.ok,false);assert.ok(codes(c).includes('sink-timeout'));
  assert.equal(c.snapshot().durableCustody,false);
});

test('raw sink completion after its single receipt-clock window remains untimely',async()=>{
  let t=100;const c=collector({now:()=>t});
  emit(c,'send',{id:1,method:'Browser.getInfo',params:{}});c.seal();
  assert.equal(typeof c.persist,'function');
  const result=await c.persist({write(record){t+=1001;return {ordinal:record.ordinal,bytes:record.bytes,sha256:record.sha256};}});
  assert.equal(result.ok,false);assert.ok(codes(c).includes('sink-timeout'));
  assert.equal(result.acknowledgedThrough,1,'retain the observed late acknowledgment');
});

const fixture=require('./r003f-firefox-protocol-fixtures.cjs');
function feed(lines=fixture.trace()) {
  const c=collector();
  for(const [direction,object] of lines)emit(c,direction,object);
  return c;
}
function projection(lines=fixture.trace(), intent=fixture.intent) {
  const c=feed(lines);
  assert.equal(typeof api.project,'function','the actual owned-snapshot projection is required');
  return {c,receipt:api.project(c.seal(),intent)};
}
function refuses(mutator,reason) {
  const rows=fixture.trace();mutator(rows);
  const {c,receipt}=projection(rows);
  assert.equal(receipt.complete,false,reason);
  assert.ok(receipt.faults.some(f=>f.code===reason),JSON.stringify(receipt.faults));
  assert.equal(c.snapshot().records.length,rows.length,'raw events must not be filtered to green');
  ceiling(receipt);
  return {c,receipt};
}

// Break: page selected by URL/count, or root command-response IDs treated as duplicates.
test('literal attach-before-response trace binds one complete page by actual identities',()=>{
  const {receipt:r}=projection();
  assert.equal(r.complete,true,JSON.stringify(r.faults));
  assert.equal(r.rawMessages,24);assert.equal(r.commandPairs,5);
  assert.equal(r.contextId,'ctx-A');assert.equal(r.pages.length,1);
  const p=r.pages[0];
  assert.equal(p.createCommandId,22);assert.equal(p.targetId,'target-A');assert.equal(p.sessionId,'session-A');
  assert.equal(p.attachOrdinal,4);assert.equal(p.responseOrdinal,10);assert.equal(p.detachOrdinal,23);
  assert.equal(p.rawMessages,22);assert.equal(p.frameId,'frame-A');
  assert.equal(p.blank.commitOrdinal,6);assert.deepEqual(p.blank.lifecycle.map(e=>e.ordinal),[7,8]);
  assert.equal(p.navigation.navigationId,'navigation-A');assert.equal(p.navigation.commitOrdinal,15);
  assert.deepEqual(p.navigation.lifecycle.map(e=>e.ordinal),[16,18]);
  assert.ok(p.navigation.lifecycle.every(e=>!Object.hasOwn(e,'navigationId')),'no invented lifecycle ID');
  assert.equal(p.requests.length,1);assert.equal(p.requests[0].requestId,'request-A');
  assert.equal(p.requests[0].terminalOrdinal,17);
  assert.equal(r.publicRequestJoin,'NOT_ESTABLISHED');assert.equal(r.hostResponseJoin,'NOT_ESTABLISHED');
  ceiling(r);
});

test('the literal callback can be wired before every page event through inert public-shaped objects',async()=>{
  const c=collector();let installed=null;
  const fake={
    async launchServer(options){
      assert.equal(options.host,'127.0.0.1');installed=options.logger;
      return {wsEndpoint(){return 'ws://127.0.0.1/inert-only';}};
    },
    async connect(endpoint,options){
      assert.equal(endpoint,'ws://127.0.0.1/inert-only');assert.equal(options.timeout,1000);
      assert.equal(Object.hasOwn(options,'exposeNetwork'),false);
      for(const [direction,object]of fixture.trace()) {
        if(installed.isEnabled('protocol','verbose'))installed.log('protocol','verbose',
          (direction==='send'?'SEND ► ':'◀ RECV ')+JSON.stringify(object),[],{});
      }
      return {inert:true};
    },
  };
  const server=await fake.launchServer({host:'127.0.0.1',logger:c.logger});
  await fake.connect(server.wsEndpoint(),{timeout:1000});
  assert.equal(typeof api.project,'function');
  const result=api.project(c.seal(),fixture.intent);
  assert.equal(result.complete,true);assert.equal(result.rawMessages,24);ceiling(result);
});

test('attachment after its exact page response is also supported',()=>{
  const rows=fixture.trace();const reply=rows.splice(9,1)[0];rows.splice(3,0,reply);
  const {receipt}=projection(rows);assert.equal(receipt.complete,true,JSON.stringify(receipt.faults));
  assert.equal(receipt.pages[0].responseOrdinal,4);assert.equal(receipt.pages[0].attachOrdinal,5);
});

for(const [name,mutate,reason]of [
  ['missing context response',r=>r.splice(1,1),'context-response'],
  ['missing page response',r=>r.splice(9,1),'page-response'],
  ['different target despite same document URL',r=>{r[9][1].result.targetId='other-target';},'page-attachment'],
  ['missing attachment',r=>r.splice(3,1),'page-attachment'],
  ['replacement session',r=>r.splice(4,0,['receive',{method:'Browser.attachedToTarget',params:{sessionId:'replacement',targetInfo:{type:'page',targetId:'target-A',browserContextId:'ctx-A'}}}]),'attachment-duplicate'],
  ['duplicate sent command ID',r=>r.splice(2,0,structuredClone(r[0])),'command-id-duplicate'],
  ['duplicate response',r=>r.splice(2,0,structuredClone(r[1])),'response-duplicate'],
  ['unpaired response',r=>r.splice(2,0,['receive',{id:987,result:{}}]),'response-unmatched'],
  ['wrong response session',r=>{r[18][1].sessionId='another-session';},'response-unmatched'],
  ['null root session',r=>{r[0][1].sessionId=null;},'protocol-envelope'],
  ['missing request terminal',r=>r.splice(16,1),'request-terminal-missing'],
  ['missing response before finished',r=>r.splice(13,1),'request-response-missing'],
  ['duplicate request terminal',r=>r.splice(17,0,structuredClone(r[16])),'request-terminal-duplicate'],
  ['response precedes request',r=>{[r[12],r[13]]=[r[13],r[12]];},'response-without-request'],
  ['redirected request',r=>{r[12][1].params.redirectedFrom='previous-request';},'redirect-unsupported'],
  ['unknown request frame',r=>{r[12][1].params.frameId='unknown-frame';},'request-owner'],
  ['missing request frame',r=>{delete r[12][1].params.frameId;},'request-owner'],
  ['unknown raw session',r=>{r[12][1].sessionId='unowned-session';},'unknown-session'],
  ['load before DCL',r=>{[r[15],r[17]]=[r[17],r[15]];},'lifecycle-order'],
  ['missing commit interval',r=>r.splice(14,1),'lifecycle-interval'],
  ['unknown lifecycle frame',r=>{r[15][1].params.frameId='unknown-frame';},'frame-unknown'],
  ['missing frame attachment',r=>r.splice(4,1),'frame-unknown'],
  ['second target commit',r=>r.splice(15,0,structuredClone(r[14])),'navigation-ambiguous'],
  ['pending second navigation',r=>r.splice(15,0,structuredClone(r[11])),'navigation-ambiguous'],
  ['mismatched opaque navigation identity',r=>{r[14][1].params.navigationId='other-nav';},'navigation-identity'],
  ['missing navigation response identity',r=>{delete r[18][1].result.navigationId;},'navigation-identity'],
  ['target URL redirect',r=>{r[14][1].params.url='http://127.0.0.1:43991/other';},'navigation-redirect'],
  ['same-document navigation',r=>r.splice(18,0,['receive',{sessionId:'session-A',method:'Page.sameDocumentNavigation',params:{frameId:'frame-A',url:'http://127.0.0.1:43991/index.html#other'}}]),'navigation-unsupported'],
  ['blank lifecycle during pending target navigation',r=>r.splice(12,0,structuredClone(r[6])),'lifecycle-interval'],
  ['missing target load',r=>r.splice(17,1),'lifecycle-incomplete'],
  ['missing detach observation',r=>r.splice(22,1),'page-detach-missing'],
  ['target event after detach',r=>r.splice(23,0,['receive',{sessionId:'session-A',method:'Page.ready',params:{}}]),'event-after-detach'],
]) test(name+' is retained and refuses projection',()=>refuses(mutate,reason));

test('attachment-before-response waiting has a finite ordinal bound',()=>{
  refuses(rows=>rows.splice(9,0,...Array.from({length:129},()=>['receive',{sessionId:'session-A',method:'Page.ready',params:{}}])),'attachment-lag');
});

test('raw owned OPTIONS requests survive even though the public manager would discard them',()=>{
  const rows=fixture.trace();rows.splice(21,0,
    ['receive',{sessionId:'session-A',method:'Network.requestWillBeSent',params:{requestId:'options-A',frameId:'frame-A',url:'http://127.0.0.1:43991/api',method:'OPTIONS',headers:[],cause:'TYPE_FETCH',isIntercepted:false}}],
    ['receive',{sessionId:'session-A',method:'Network.responseReceived',params:{requestId:'options-A',status:204,headers:[],timing:{startTime:1}}}],
    ['receive',{sessionId:'session-A',method:'Network.requestFinished',params:{requestId:'options-A',encodedBodySize:0,transferSize:0}}]);
  const {receipt}=projection(rows);assert.equal(receipt.complete,true,JSON.stringify(receipt.faults));
  assert.equal(receipt.pages[0].requests.length,2);assert.equal(receipt.pages[0].requests[1].method,'OPTIONS');
  assert.equal(receipt.publicRequestJoin,'NOT_ESTABLISHED');
});

for(const [name,event,classification,reason]of [
  ['worker',{method:'Page.workerCreated',params:{workerId:'worker-A',frameId:'frame-A',url:'data:text/javascript,1'}},'worker','worker-unsupported'],
  ['worker message',{method:'Page.dispatchMessageFromWorker',params:{workerId:'worker-A',message:'{"method":"Runtime.console","params":{}}'}},'worker','worker-unsupported'],
  ['WebSocket',{method:'Page.webSocketCreated',params:{frameId:'frame-A',wsid:'socket-A',requestURL:'ws://127.0.0.1:43991/socket'}},'websocket','websocket-unsupported'],
  ['WebSocket bytes',{method:'Page.webSocketFrameReceived',params:{frameId:'frame-A',wsid:'socket-A',data:'retained-byte-string',opcode:1,timestamp:17}},'websocket','websocket-unsupported'],
])test(name+' remains raw and explicitly unsupported',()=>{
  const result=refuses(rows=>rows.splice(21,0,['receive',{sessionId:'session-A',...event}]),reason);
  assert.ok(result.receipt.classifications.some(e=>e.kind===classification));
  assert.equal(result.c.snapshot().records[21].parsed.method,event.method);
});

test('a collection fault cannot be projected away by otherwise healthy events',()=>{
  const c=collector();c.logger.log('protocol','verbose','◀ RECV {bad',[],{});
  for(const row of fixture.trace())emit(c,...row);
  assert.equal(typeof api.project,'function');
  const r=api.project(c.seal(),fixture.intent);
  assert.equal(r.complete,false);assert.ok(r.faults.some(f=>f.code==='json-parse'));
});

test('a forged snapshot cannot replace the collector loss latch',()=>{
  const c=feed();const s=c.seal();
  assert.equal(typeof api.project,'function');
  assert.throws(()=>api.project({...s,loss:false,faulted:false},fixture.intent),/owned/);
});

test('a late callback invalidates projection of an earlier sealed snapshot',()=>{
  const c=feed();const s=c.seal();emit(c,'receive',{method:'Page.ready',sessionId:'session-A',params:{}});
  assert.equal(typeof api.project,'function');
  const r=api.project(s,fixture.intent);
  assert.equal(r.complete,false);assert.ok(r.faults.some(f=>f.code==='stale-snapshot'));
});

test('per-page event bound includes root target binding records',()=>{
  const rows=fixture.trace();const filler=()=>['receive',{sessionId:'session-A',method:'Page.ready',params:{}}];
  rows.splice(21,0,...Array.from({length:4074},filler));
  const a=projection(rows).receipt;
  assert.equal(a.pages[0].rawMessages,4096);assert.equal(a.complete,true,JSON.stringify(a.faults));
  rows.splice(21,0,filler());const b=projection(rows).receipt;
  assert.equal(b.complete,false);assert.ok(b.faults.some(f=>f.code==='page-event-limit'));
});

test('per-page byte cap refuses complete retained messages without truncating their fields',()=>{
  const rows=fixture.trace();
  const object={sessionId:'session-A',method:'Runtime.console',params:{type:'debug',args:[],text:'a'.repeat(16*1024*1024-180)}};
  rows.splice(21,0,['receive',object],['receive',object],['receive',{sessionId:'session-A',method:'Runtime.console',params:{type:'debug',args:[],text:'b'.repeat(1024)}}]);
  const {c,receipt}=projection(rows);
  assert.equal(c.snapshot().loss,false,'all raw messages are within message/attempt limits');
  assert.equal(receipt.complete,false);assert.ok(receipt.faults.some(f=>f.code==='page-byte-limit'));
  assert.equal(c.snapshot().records[21].parsed.params.text.length,16*1024*1024-180);
});

test('two pages with the same URL and raw request ID remain separate by session identity',()=>{
  const rows=fixture.trace();
  const second=JSON.parse(JSON.stringify(fixture.trace().slice(2)).replaceAll('session-A','session-B').replaceAll('target-A','target-B').replaceAll('frame-A','frame-B').replaceAll('navigation-A','navigation-B'));
  for(const [,object]of second)if(Object.hasOwn(object,'id'))object.id+=100;
  rows.push(...second);
  const {receipt}=projection(rows,{contextCommandId:11,pageCommandIds:[22,122]});
  assert.equal(receipt.complete,true,JSON.stringify(receipt.faults));
  assert.equal(receipt.rawMessages,46);assert.equal(receipt.pages.length,2);
  assert.deepEqual(receipt.pages.map(p=>p.sessionId),['session-A','session-B']);
  assert.deepEqual(receipt.pages.map(p=>p.requests[0].requestId),['request-A','request-A']);
});

test('unresolved attachment population is explicitly bounded',()=>{
  refuses(rows=>rows.splice(4,0,...['B','C'].map(letter=>['receive',{method:'Browser.attachedToTarget',params:{sessionId:'session-'+letter,targetInfo:{type:'page',targetId:'target-'+letter,browserContextId:'ctx-A'}}}])),'attachment-limit');
});

test('failed requests may terminate without an invented response',()=>{
  const rows=fixture.trace();rows.splice(13,1);const end=rows.find(r=>r[1].method==='Network.requestFinished');
  end[1].method='Network.requestFailed';end[1].params={requestId:'request-A',errorCode:'NS_BINDING_ABORTED'};
  const {receipt}=projection(rows);
  assert.equal(receipt.complete,true,JSON.stringify(receipt.faults));
  assert.equal(receipt.pages[0].requests[0].responseOrdinal,null);
  assert.equal(receipt.pages[0].requests[0].terminal,'Network.requestFailed');
  ceiling(receipt);
});

for(const [label,text]of [
  ['duplicate top-level key','{"id":11,"id":11,"method":"Browser.createBrowserContext","params":{"removeOnDetach":true}}'],
  ['escaped duplicate key','{"id":11,"\\u0069d":11,"method":"Browser.createBrowserContext","params":{"removeOnDetach":true}}'],
  ['duplicate nested key','{"id":11,"method":"Browser.createBrowserContext","params":{"removeOnDetach":false,"removeOnDetach":true}}'],
])test(label+' cannot be lost through JSON.parse normalization',()=>{
  const c=collector();const raw='SEND ► '+text;
  assert.doesNotThrow(()=>c.logger.log('protocol','verbose',raw,[],{}));
  for(const row of fixture.trace().slice(1))emit(c,...row);
  const r=api.project(c.seal(),fixture.intent);
  assert.equal(r.complete,false);assert.ok(codes(c).includes('json-ambiguous'));
  assert.equal(c.snapshot().records[0].raw,raw);
});

test('nonfinite JSON numeric conversion stays raw and cannot be projected as complete',()=>{
  const c=collector();
  c.logger.log('protocol','verbose','◀ RECV {"method":"Runtime.console","sessionId":"session-A","params":{"value":1e999}}',[],{});
  for(const row of fixture.trace())emit(c,...row);
  const r=api.project(c.seal(),fixture.intent);
  assert.equal(r.complete,false);assert.ok(codes(c).includes('json-number'));
});

test('equal keys in separate nested objects do not create a duplicate-key false alarm',()=>{
  const rows=fixture.trace();rows.splice(21,0,['receive',{sessionId:'session-A',method:'Runtime.console',params:{args:[{value:'a'},{value:'b'}],text:'escaped \\" and comma , braces {}'}}]);
  const {receipt}=projection(rows);assert.equal(receipt.complete,true,JSON.stringify(receipt.faults));
});

for(const [name,mutate,reason]of [
  ['missing raw request URL',r=>{delete r[12][1].params.url;},'request-shape'],
  ['missing raw request method',r=>{delete r[12][1].params.method;},'request-shape'],
  ['missing raw request cause',r=>{delete r[12][1].params.cause;},'request-shape'],
  ['wrong document request navigation ID',r=>{r[12][1].params.navigationId='another-navigation';},'request-navigation'],
  ['missing document request navigation ID',r=>{delete r[12][1].params.navigationId;},'request-navigation'],
  ['missing response status',r=>{delete r[13][1].params.status;},'response-shape'],
])test(name+' cannot produce a complete lifetime',()=>refuses(mutate,reason));

test('sink writer is captured once even when its owner replaces the method',async()=>{
  const c=collector();emit(c,'send',{id:1,method:'Browser.getInfo',params:{}});emit(c,'receive',{id:1,result:{}});c.seal();
  let writes=0;const sink={write(record){writes++;sink.write=()=>{throw new Error('reread mutable writer');};return {ordinal:record.ordinal,bytes:record.bytes,sha256:record.sha256};}};
  const r=await c.persist(sink);assert.equal(r.ok,true);assert.equal(writes,2);assert.equal(r.acknowledgedThrough,2);
});

test('sink and acknowledgment accessors are refused without getter side effects',async()=>{
  for(const part of ['writer','ack']){
    let gets=0;const c=collector();emit(c,'send',{id:1,method:'Browser.getInfo',params:{}});c.seal();
    const sink=part==='writer'?Object.defineProperty({},'write',{enumerable:true,get(){gets++;return ()=>{};}}):{write(record){return Object.defineProperty({ordinal:record.ordinal,bytes:record.bytes},'sha256',{enumerable:true,get(){gets++;return record.sha256;}});}};
    const r=await c.persist(sink);assert.equal(r.ok,false);assert.equal(gets,0);
    assert.ok(codes(c).includes(part==='writer'?'sink-shape':'sink-ack'));
  }
});

test('source identity receiving owns the admitted primitive values before the clock callback',()=>{
  const source={...SOURCE};let t=100;
  const c=collector({sourceIdentity:source,now(){source.coreBundleSha256='0'.repeat(64);return t++;}});
  emit(c,'send',{id:1,method:'Browser.getInfo',params:{}});
  assert.equal(c.snapshot().assertedSourceIdentity.coreBundleSha256,SOURCE.coreBundleSha256);
  assert.equal(source.coreBundleSha256,'0'.repeat(64));
  assert.equal(c.snapshot().sourceExecutionEstablished,false);
});

test('projection refuses accessor-bearing command selection without invoking getters',()=>{
  const c=feed();const s=c.seal();let gets=0;
  const selection=Object.defineProperty({pageCommandIds:[22]},'contextCommandId',{enumerable:true,get(){gets++;return 11;}});
  assert.throws(()=>api.project(s,selection),/intent/);assert.equal(gets,0);
});

// Successor controls for independent review F1/F2/F3. The original 89-test
// source above is retained byte-for-byte; each negative catches a real bypass.
function executionContext(frameId='frame-A') {
  return {sessionId:'session-A',method:'Runtime.executionContextCreated',
    params:{executionContextId:'exec-A',auxData:{frameId,name:''}}};
}
test('revision: an execution context on the observed live main frame remains complete',()=>{
  const rows=fixture.trace(), event=executionContext();
  rows.splice(21,0,['receive',event]);
  const {c,receipt}=projection(rows);
  assert.equal(receipt.complete,true);
  assert.equal(c.snapshot().records[21].parsed.params.auxData.frameId,'frame-A');
  assert.equal(receipt.classifications.find(r=>r.ordinal===22).kind,'page');
  ceiling(receipt);
});
for(const [label,mutate]of [
  ['unknown frame',e=>{e.params.auxData.frameId='frame-unseen';}],
  ['missing auxData',e=>{delete e.params.auxData;}],
  ['missing frame',e=>{delete e.params.auxData.frameId;}],
  ['nonobject auxData',e=>{e.params.auxData='frame-A';}],
])test('revision: execution context with '+label+' is retained and refused',()=>{
  const event=executionContext();mutate(event);
  const {c,receipt}=refuses(rows=>rows.splice(21,0,['receive',event]),'frame-unknown');
  assert.equal(c.snapshot().records[21].raw,'◀ RECV '+JSON.stringify(event));
  assert.equal(receipt.classifications.find(r=>r.ordinal===22).kind,'unowned');
});
test('revision: an execution context cannot reuse a detached main frame',()=>{
  const {c,receipt}=refuses(rows=>rows.splice(22,0,
    ['receive',{sessionId:'session-A',method:'Page.frameDetached',params:{frameId:'frame-A'}}],
    ['receive',executionContext()]),'frame-unknown');
  assert.equal(c.snapshot().records[23].parsed.params.auxData.frameId,'frame-A');
  assert.equal(receipt.classifications.find(r=>r.ordinal===24).kind,'unowned');
});
test('revision: a carried direct frame on a passive record must be observed',()=>{
  const event={sessionId:'session-A',method:'Page.ready',params:{frameId:'frame-unseen'}};
  const {c,receipt}=refuses(rows=>rows.splice(21,0,['receive',event]),'frame-unknown');
  assert.equal(c.snapshot().records[21].raw,'◀ RECV '+JSON.stringify(event));
  assert.equal(receipt.classifications.find(r=>r.ordinal===22).kind,'unowned');
});
test('revision: a passive carried direct frame retains its already supported owner',()=>{
  const rows=fixture.trace();
  rows.splice(21,0,['receive',{sessionId:'session-A',method:'Page.ready',params:{frameId:'frame-A'}}]);
  const {receipt}=projection(rows);
  assert.equal(receipt.complete,true);
  assert.equal(receipt.classifications.find(r=>r.ordinal===22).kind,'page');
});

// Break: worker refusal applies only to received events, or a paired response
// hides the unsupported command. The nested message stays uninterpreted raw data.
test('revision: outgoing worker traffic and its exact reply stay unsupported',()=>{
  const command={id:66,sessionId:'session-A',method:'Page.sendMessageToWorker',
    params:{frameId:'frame-A',workerId:'worker-unobserved',message:'{"id":1,"method":"Runtime.enable","params":{}}'}};
  const reply={id:66,sessionId:'session-A',result:{}};
  const {c,receipt}=refuses(rows=>rows.splice(21,0,['send',command],['receive',reply]),'worker-unsupported');
  assert.equal(receipt.commandPairs,6);
  assert.equal(c.snapshot().records[21].raw,'SEND ► '+JSON.stringify(command));
  assert.equal(c.snapshot().records[22].raw,'◀ RECV '+JSON.stringify(reply));
  assert.equal(receipt.classifications.find(r=>r.ordinal===22).kind,'worker');
  assert.equal(receipt.classifications.find(r=>r.ordinal===23).kind,'worker');
});
test('revision: ordinary page commands retain their supported pairing',()=>{
  const rows=fixture.trace();
  rows.splice(21,0,['send',{id:66,sessionId:'session-A',method:'Runtime.enable',params:{}}],
    ['receive',{id:66,sessionId:'session-A',result:{}}]);
  const {receipt}=projection(rows);
  assert.equal(receipt.complete,true);assert.equal(receipt.commandPairs,6);
  assert.equal(receipt.classifications.find(r=>r.ordinal===22).kind,'page');
});

// Break: injected clock code reenters log, changing the outer callback's ordinal,
// order or failure latch. Assert actual retained raw data, not a mock callback.
for(const nestedCount of [1,2])test('revision: '+nestedCount+' nested clock log call(s) keep raw entry order and latch failure',()=>{
  let time=100,reads=0,c,armed=false,injected=false;
  const entered=[];
  function append(direction,object) {
    const raw=(direction==='send'?'SEND ► ':'◀ RECV ')+JSON.stringify(object);
    entered.push(raw);
    assert.doesNotThrow(()=>c.logger.log('protocol','verbose',raw,[],{}));
  }
  function now() {
    reads++;
    if(armed&&!injected) {
      injected=true;
      for(let i=0;i<nestedCount;i++)append('receive',{sessionId:'session-A',method:'Page.ready',params:{}});
    }
    return time++;
  }
  c=collector({now});
  for(const row of fixture.trace()) {
    if(row[1].method==='Network.requestWillBeSent')armed=true;
    append(...row);
  }
  const s=c.seal(),r=api.project(s,fixture.intent);
  assert.equal(r.complete,false,'reentrant receipt clock cannot establish complete evidence');
  assert.equal(s.clockValid,false);
  assert.ok(s.faults.some(f=>f.code==='logger-reentrant'));
  assert.equal(reads,14,'the original clock stops after the first reentrant sample');
  assert.equal(s.seen,24+nestedCount);assert.equal(s.retained,24+nestedCount);
  assert.equal(s.loss,false,'bounded raw records are retained, including nested calls');
  assert.equal(s.records.every((record,i)=>record.ordinal===i+1),true,'entry ordinals stay contiguous and ordered');
  assert.equal(s.records.every((record,i)=>record.raw===entered[i]),true,'record order is invocation entry order');
  assert.equal(s.records.slice(12).every(record=>record.receivedAtMs===null),true,'failed clock never supplies a recovered timestamp');
  assert.equal(s.records[12].parsed.method,'Network.requestWillBeSent');
  assert.equal(s.records[13].parsed.method,'Page.ready');
  assert.equal(r.faults.some(f=>f.code==='receipt-clock'),true);
  ceiling(s);ceiling(r);
});
test('revision: clock reentry during persistence cannot restore clock or custody authority',async()=>{
  let time=100,reads=0,c,armed=false,injected=false;
  c=collector({now(){
    reads++;
    if(armed&&!injected) {
      injected=true;
      emit(c,'receive',{sessionId:'session-A',method:'Page.ready',params:{}});
    }
    return time++;
  }});
  for(const row of fixture.trace())emit(c,...row);
  c.seal();armed=true;
  const r=await c.persist({write(record){return {ordinal:record.ordinal,bytes:record.bytes,sha256:record.sha256};}});
  const s=c.snapshot();
  assert.equal(s.clockValid,false);
  assert.ok(s.faults.some(f=>f.code==='logger-reentrant'));
  assert.equal(reads,26);
  assert.equal(r.ok,false);assert.equal(r.acknowledgedThrough,24);
  assert.equal(s.seen,25);assert.equal(s.retained,25);assert.equal(s.loss,false);
  assert.equal(s.records.every((record,i)=>record.ordinal===i+1),true);
  assert.equal(s.records[24].receivedAtMs,null);
  assert.equal(s.records[24].parsed.method,'Page.ready');
  assert.equal(api.project(s,fixture.intent).complete,false);
  ceiling(r);
});

// Break: worker refusal is restricted to an already owned nonroot session.
for(const sessionId of [undefined,''])test('revision: root '+(sessionId===undefined?'absent':'empty')+' session cannot conceal a worker operation',()=>{
  const command={id:66,method:'Page.sendMessageToWorker',
    params:{frameId:'frame-A',workerId:'worker-unobserved',message:'{"id":1,"method":"Runtime.enable","params":{}}'}};
  const reply={id:66,result:{}};
  if(sessionId!==undefined) {command.sessionId=sessionId;reply.sessionId=sessionId;}
  const {c,receipt}=refuses(rows=>rows.splice(21,0,['send',command],['receive',reply]),'worker-unsupported');
  assert.equal(receipt.commandPairs,6);
  assert.equal(c.snapshot().records[21].raw,'SEND ► '+JSON.stringify(command));
  assert.equal(receipt.classifications.find(r=>r.ordinal===22).kind,'worker');
  assert.equal(receipt.classifications.find(r=>r.ordinal===23).kind,'worker');
});
