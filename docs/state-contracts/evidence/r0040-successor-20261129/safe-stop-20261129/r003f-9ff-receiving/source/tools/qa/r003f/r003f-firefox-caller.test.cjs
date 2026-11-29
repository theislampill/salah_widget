'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const f=require('./r003f-firefox-caller-fixtures.cjs');
const modulePath=path.join(__dirname,'r003f-firefox-caller.cjs');
const api=fs.existsSync(modulePath)?require(modulePath):{};
const getPlan=(kind='health')=>{
  assert.equal(typeof api.validatePlan,'function','missing actual frozen-plan consumer');
  return f.planFor(api,kind);
};
async function attempt(kind='health',hooks={},sinkHooks={}) {
  const plan=getPlan(kind),session=f.inertSession(plan,hooks),sink=f.memorySink(sinkHooks);
  assert.equal(typeof api.runHealth,'function','missing actual caller entry');
  assert.equal(typeof api.runPair,'function','missing actual pair entry');
  const receipt=await (kind==='health'?api.runHealth:api.runPair)(plan,session,sink);
  return {plan,session,sink,receipt};
}
const failed=r=>assert.equal(r.receipt.status,'FAIL_SOURCE_CONTROL');
const reason=(r,code)=>assert.ok(r.receipt.fatalReasons.some(x=>x.code===code),JSON.stringify(r.receipt.fatalReasons));

test('healthy synthetic health executes two actual creation seams and retains ten local plus one declared external request',async()=>{
  const r=await attempt();
  assert.equal(r.receipt.status,'PASS_SOURCE_CONTROL');
  assert.equal(r.session.counts.created,2);assert.equal(r.session.counts.navigated,2);
  assert.equal(r.receipt.healthCounts.loopback,10);assert.equal(r.receipt.healthCounts.external,1);
  assert.equal(r.receipt.nativeQualified,false);assert.equal(r.receipt.GF0Satisfied,false);
  assert.equal(r.receipt.wrapperProcessQualification,'NOT_ESTABLISHED');
  assert.equal(r.session.counts.teardown,1);
  assert.ok(r.sink.retained.has('new-health-1-original.json'));
  assert.ok(r.sink.retained.has('new-health-2-final.json'));
});
test('extra safely aborted external attempt fails actual runHealth despite helper success',async()=>{
  const r=await attempt('health',{records(records,page){if(page.pageId==='new-health-1')f.appendExternal(records);}});
  failed(r);reason(r,'request-declaration');
  assert.equal(r.session.reportedVerdict.ok,true);assert.equal(r.session.counts.created,1);
  assert.equal(r.session.counts.teardown,1);
});
test('second occurrence of the exact declared negative is retained and fails health census',async()=>{
  const r=await attempt('health',{records(records,page){if(page.pageId==='new-health-1')f.appendExternal(records,'https://r003f-health.invalid/declared-negative');}});
  failed(r);reason(r,'request-population');assert.equal(r.session.counts.created,1);
});
test('initial blank lifecycle remains separate from the one target DCL and load',async()=>{
  const r=await attempt();
  assert.equal(r.receipt.pages[0].evaluation.documents.blank.DOMContentLoaded,1);
  assert.equal(r.receipt.pages[0].evaluation.documents.target.DOMContentLoaded,1);
  assert.equal(r.receipt.pages[0].evaluation.documents.target.load,1);
  assert.equal(r.receipt.pages[0].records.protocol.events[0].url,'about:blank');
});
test('two requests for the same health 404 URL stay distinct and fail',async()=>{
  const r=await attempt('health',{records(records){
    for(const name of ['publicRequests','protocolRequests']){
      const s=records[name],extra=s.events.filter(e=>e.requestId.endsWith('-5')).map(e=>({...e,requestId:'duplicate-404'}));
      for(const e of extra){e.ordinal=s.events.length+1;s.events.push(e);}
    }
  }});
  failed(r);reason(r,'request-population');
  assert.equal(r.receipt.pages[0].evaluation.requests.public.filter(q=>q.url.endsWith('native-data.js')).length,2);
});
test('wrong first product document hash latches before readiness and prevents actual page 2 creation',async()=>{
  const r=await attempt('host',{document(doc){doc.sha256='0'.repeat(64);}});
  failed(r);reason(r,'document-identity');
  assert.equal(r.session.counts.created,1);assert.equal(r.session.counts.navigated,1);assert.equal(r.session.counts.captured,0);
  assert.ok(!r.session.trace.some(x=>x[0]==='tier'));
  assert.equal(r.session.counts.closed,1);assert.equal(r.session.counts.released,1);assert.equal(r.session.counts.finalized,1);
  assert.ok(r.sink.retained.has('delivery-host-b0-1-original.json'));
  assert.ok(r.sink.retained.has('delivery-host-b0-1-final.json'));
  assert.equal(r.session.counts.teardown,1);
});
test('ordinary first capture failure permits page 2 only after complete cleanup and retains overall failure',async()=>{
  const r=await attempt('host',{operation(o){if(o.name==='capture'&&o.page.pageId.endsWith('-1'))throw Error('ordinary capture failure');}});
  failed(r);assert.equal(r.session.counts.created,2);assert.equal(r.session.counts.navigated,2);
  assert.equal(r.receipt.pages[0].operationError.message,'ordinary capture failure');
  assert.equal(r.receipt.pages[0].canAdvance,true);
  const trace=r.session.trace.map(x=>x[0]+':'+x[1]);
  assert.ok(trace.indexOf('finalize:delivery-host-b0-1')<trace.indexOf('create:delivery-host-b0-2'));
  assert.ok(r.sink.calls.indexOf('delivery-host-b0-1-final.json')<r.sink.calls.indexOf('delivery-host-b0-2-original.json'));
});
test('healthy product keeps the original operation order and fixed deadlines',async()=>{
  const r=await attempt('host');assert.equal(r.receipt.status,'PASS_SOURCE_CONTROL');
  const seq=r.session.trace.filter(x=>x[1]==='delivery-host-b0-1'&&!['integrity'].includes(x[0])).map(x=>x[0]);
  assert.deepEqual(seq,['create','listeners','fixed-time','weather','observers','navigate','tier','settle','capture','close','release','finalize']);
  const nav=r.session.trace.find(x=>x[0]==='navigate');assert.equal(nav[2].timeoutMs,30000);
  const tier=r.session.trace.find(x=>x[0]==='tier');assert.equal(tier[2].deadlineMs-tier[2].startedMs,150000);
  assert.equal(r.session.trace.find(x=>x[0]==='settle')[2].durationMs,2500);
  assert.equal(r.session.trace.find(x=>x[0]==='capture')[2].timeoutMs,15000);
});
test('native asset requests stay held until actual page close and original destroy',async()=>{
  const r=await attempt('host');assert.equal(r.receipt.status,'PASS_SOURCE_CONTROL');
  const trace=r.session.trace.map(x=>x[0]+':'+x[1]);
  assert.ok(trace.indexOf('capture:delivery-host-b0-1')<trace.indexOf('close:delivery-host-b0-1'));
  assert.ok(trace.indexOf('close:delivery-host-b0-1')<trace.indexOf('release:delivery-host-b0-1'));
  assert.equal(r.receipt.pages[0].evaluation.held.closed,2);
});
for(const [label,change,code] of [
  ['missing request terminal',r=>r.publicRequests.events.pop(),'request-terminal'],
  ['duplicate request terminal',r=>{const e={...r.publicRequests.events.at(-1),ordinal:r.publicRequests.events.length+1};r.publicRequests.events.push(e);},'request-terminal'],
  ['foreign request context',r=>{r.publicRequests.events[0].contextId='foreign';},'record-ownership'],
  ['unknown request frame',r=>{r.publicRequests.events[0].ownerFrame=null;},'request-ownership'],
  ['second main-frame commit',r=>{r.protocol.events.push({...r.protocol.events[3],ordinal:7,navigationId:'second'});},'document-navigation'],
  ['lost protocol start interval',r=>{r.protocol.startedBeforePage=false;},'collector-incomplete'],
  ['protocol overflow',r=>{r.protocol.overflow=true;},'collector-incomplete'],
  ['protocol ordinal loss',r=>{r.protocol.events[4].ordinal=91;},'collector-ordinal'],
  ['event parse loss',r=>{r.protocol.parseLoss=1;},'collector-incomplete'],
  ['host observer cutoff',r=>{r.host.cutoff=true;},'collector-incomplete'],
  ['unexpected raw protocol request',r=>{r.protocolRequests.events[0].url='https://unexpected.invalid/raw';},'request-declaration'],
  ['unowned pending operation',r=>{r.pendingOperations=[{id:'late',owner:null,mayAct:true}];},'pending-operation'],
  ['proxy refusal',r=>{r.isolation.proxyHits=1;},'strict-isolation'],
  ['request route installed too late',r=>{r.isolation.requestRouteBeforePage=false;},'strict-isolation'],
  ['document response MIME mismatch',r=>{r.source.document.mime='application/octet-stream';},'document-identity'],
]) test(label+' prevents actual next page',async()=>{
  const r=await attempt('health',{records:change});failed(r);reason(r,code);assert.equal(r.session.counts.created,1);
});
test('CSS exact bytes with wrong response MIME fails product source admission',async()=>{
  const r=await attempt('host',{records(records){
    for(const name of ['publicRequests','protocolRequests']){
      const e=records[name].events.find(e=>e.type==='response'&&e.mime==='text/css');e.mime='application/octet-stream';
    }
  }});failed(r);reason(r,'response-identity');assert.equal(r.session.counts.created,1);
});
test('correct CSS bytes and MIME with unapplied style fails product admission',async()=>{
  const r=await attempt('host',{records(r){r.styles.previewPosition='static';}});failed(r);reason(r,'style-admission');
});
test('held request without actual close is incomplete despite page closure',async()=>{
  const r=await attempt('host',{records(r){r.held.events.pop();}});failed(r);reason(r,'held-terminal');assert.equal(r.session.counts.created,1);
});
test('asset body delivery while held fails without relaxing original recipe',async()=>{
  const r=await attempt('host',{records(r){r.held.events[0].bytesSent=1;}});failed(r);reason(r,'held-delivery');
});
test('close failure retains original capture and does not finish DOM helper or release held assets',async()=>{
  const r=await attempt('dom',{operation(o){if(o.name==='close')throw Error('close failed');}});
  failed(r);reason(r,'page-close');assert.equal(r.session.counts.created,1);assert.equal(r.session.counts.domFinished,0);assert.equal(r.session.counts.released,0);
  assert.ok(r.sink.retained.has('delivery-dom-b0-1-original.json'));assert.equal(r.session.counts.teardown,1);
});
test('observer finish failure is retained and stops next page',async()=>{
  const r=await attempt('host',{operation(o){if(o.name==='finalize')throw Error('observer finish failed');}});
  failed(r);reason(r,'observer-finalization');assert.equal(r.session.counts.created,1);assert.equal(r.session.counts.teardown,1);
});
test('original result persistence failure still attempts close release finalization and outer teardown',async()=>{
  const r=await attempt('host',{}, {persist(name){if(name.endsWith('-original.json'))throw Error('sink refused original');}});
  failed(r);reason(r,'output-custody');assert.equal(r.session.counts.closed,1);assert.equal(r.session.counts.released,1);assert.equal(r.session.counts.finalized,1);assert.equal(r.session.counts.teardown,1);assert.equal(r.session.counts.created,1);
  assert.equal(r.receipt.durableCustody,false);
});
test('final result persistence failure prevents page 2 even when all evaluators are healthy',async()=>{
  const r=await attempt('host',{}, {persist(name){if(name.endsWith('-final.json'))throw Error('sink refused final');}});
  failed(r);reason(r,'output-custody');assert.equal(r.session.counts.created,1);
});
test('source drift between pages is read before actual second creation',async()=>{
  const r=await attempt('host',{integrity(value,arg,counts){if(arg.stage==='before-page'&&counts.created===1)value.sourceBindings.recipeSha256='0'.repeat(64);}});
  failed(r);reason(r,'source-integrity');assert.equal(r.session.counts.created,1);assert.equal(r.session.counts.navigated,1);
});
test('owner bytes drift prevents next page',async()=>{
  const r=await attempt('host',{integrity(value,arg){if(arg.stage==='after-page')value.ownerSha256='0'.repeat(64);}});
  failed(r);reason(r,'source-integrity');assert.equal(r.session.counts.created,1);
});
test('reused permit cannot cause a second actual creation even if adapter catches the error',async()=>{
  const r=await attempt('host',{async creation(permit,create){const page=await permit.create(create);try{await permit.create(create);}catch{}return page;}});
  failed(r);reason(r,'page-permit');assert.equal(r.session.counts.created,1);assert.equal(r.session.counts.navigated,0);
});
test('adapter returning a forged page without consuming permit is refused before navigation',async()=>{
  const r=await attempt('host',{creation(){return {pageId:'forged'};}});
  failed(r);reason(r,'page-permit');assert.equal(r.session.counts.created,0);assert.equal(r.session.counts.navigated,0);
});
test('creation rejection consumes the only permit and never retries',async()=>{
  const r=await attempt('host',{creation(permit){return permit.create(()=>{throw Error('creation failure');});}});
  failed(r);assert.equal(r.session.counts.created,0);assert.equal(r.session.counts.navigated,0);assert.equal(r.session.counts.teardown,1);
});
test('original tier deadline cannot be rebased after a slow navigation',async()=>{
  const r=await attempt('host',{operation(o){if(o.name==='navigate')o.advance(150001);}});
  failed(r);reason(r,'operation-deadline');assert.ok(!r.session.trace.some(x=>x[0]==='tier'));assert.equal(r.session.counts.created,1);
});
test('late capture is not relabeled timely and cannot advance',async()=>{
  const r=await attempt('host',{operation(o){if(o.name==='capture')o.advance(15001);}});
  failed(r);reason(r,'operation-deadline');assert.equal(r.session.counts.created,1);
});
test('DOM host completion never promotes bridge stream completeness',async()=>{
  const r=await attempt('dom');assert.equal(r.receipt.status,'PASS_SOURCE_CONTROL');assert.equal(r.session.counts.domFinished,2);
  assert.equal(r.receipt.pages[0].records.dom.bridgeStreamComplete,false);
});
test('forged complete DOM bridge is refused',async()=>{
  const r=await attempt('dom',{records(r){r.dom.bridgeStreamComplete=true;}});failed(r);reason(r,'dom-observer');
});
for(const fact of ['unrelated-child','abnormal-browser-exit','uncleared-lease','supervisor-intervention'])test('reported '+fact+' fails while process/lock qualification remains unestablished',async()=>{
  const r=await attempt('host',{teardown(value){value.adverseFacts.push(fact);}});failed(r);reason(r,'wrapper-adverse-fact');
  assert.equal(r.receipt.wrapperProcessQualification,'NOT_ESTABLISHED');assert.equal(r.receipt.lockReleased,false);
});
test('unsupported production session cannot reach creation',async()=>{
  const plan=getPlan('host'),session=f.inertSession(plan),sink=f.memorySink();session.evidenceKind='native';
  const receipt=await api.runPair(plan,session,sink);
  assert.equal(receipt.status,'FAIL_SOURCE_CONTROL');assert.equal(session.counts.created,0);assert.equal(receipt.nativeQualified,false);
});
test('unknown plan field page expansion retry and scene changes are rejected',()=>{
  getPlan();
  for(const change of [p=>{p.extra=true;},p=>{p.pages.push('third');},p=>{p.automaticRetries=1;},p=>{p.scene.f=.5;},p=>{p.boundsMs.outer=400000;}]) {
    const p=f.planInput('host');change(p);const bytes=f.canonical(p);
    assert.throws(()=>api.validatePlan(bytes,f.hash(bytes),p.sourceBindings));
  }
});
test('changed plan hash or trusted source binding is rejected before session entry',()=>{
  getPlan();const p=f.planInput('host'),bytes=f.canonical(p),trusted=f.copy(p.sourceBindings);trusted.recipeSha256='0'.repeat(64);
  assert.throws(()=>api.validatePlan(bytes,'0'.repeat(64),p.sourceBindings));
  assert.throws(()=>api.validatePlan(bytes,f.hash(bytes),trusted));
});
test('plain forged plan cannot bypass the admission consumer',async()=>{
  getPlan();const plain=f.planInput('host'),session=f.inertSession(plain),sink=f.memorySink();
  const result=await api.runPair(plain,session,sink);assert.equal(result.status,'FAIL_SOURCE_CONTROL');assert.equal(session.counts.created,0);
});
test('standalone health evaluator rejects wrong external URL even when census is unchanged',()=>{
  const plan=getPlan(),records=plan.pages.map(id=>f.pageRecords(plan,id));
  records[0].publicRequests.events.find(e=>e.type==='request'&&e.url.startsWith('https:')).url='https://unexpected.invalid/replacement';
  assert.equal(api.evaluateHealth(records,f.health).ok,false);
});
test('standalone health evaluator rejects missing terminal without losing request counts',()=>{
  const plan=getPlan(),records=plan.pages.map(id=>f.pageRecords(plan,id));records[0].publicRequests.events.pop();
  assert.equal(api.evaluateHealth(records,f.health).ok,false);
});
test('standalone health evaluator rejects marker and MIME discrepancies',()=>{
  const plan=getPlan(),records=plan.pages.map(id=>f.pageRecords(plan,id));
  records[0].markers=[];records[0].publicRequests.events.find(e=>e.type==='response').mime='application/octet-stream';
  assert.equal(api.evaluateHealth(records,f.health).ok,false);
});
test('all page cleanup operations share one fixed five-second budget',async()=>{
  const r=await attempt('host',{operation(o){if(o.name==='close')o.advance(4999);if(o.name==='finalize')o.advance(2);}});
  failed(r);reason(r,'operation-deadline');assert.equal(r.session.counts.created,1);
});
test('outer budget expiry still issues the bounded wrapper teardown request',async()=>{
  const r=await attempt('host',{operation(o){if(o.name==='navigate')o.advance(390001);}});
  failed(r);assert.equal(r.session.counts.created,1);assert.equal(r.session.counts.teardown,1);
});
test('fresh per-page integrity compares all frozen source identities before another page',async()=>{
  const r=await attempt('host',{integrity(value,arg,counts){if(arg.stage==='before-page'&&counts.created===1)value.files=[];}});
  failed(r);reason(r,'source-integrity');assert.equal(r.session.counts.created,1);
});
test('a consumed session cannot be reused for a second pair',async()=>{
  const r=await attempt('host');assert.equal(r.receipt.status,'PASS_SOURCE_CONTROL');
  const second=await api.runPair(r.plan,r.session,f.memorySink());
  assert.equal(second.status,'FAIL_SOURCE_CONTROL');assert.equal(r.session.counts.created,2);
});
test('a response after its terminal event is not complete request evidence',async()=>{
  const r=await attempt('health',{records(records){
    for(const name of ['publicRequests','protocolRequests']){
      const s=records[name];[s.events[1],s.events[2]]=[s.events[2],s.events[1]];
      s.events.forEach((e,i)=>{e.ordinal=i+1;});
    }
  }});failed(r);reason(r,'request-order');assert.equal(r.session.counts.created,1);
});
test('an adapter that abandons a rejected creation promise cannot create an unhandled rejection',()=>{
  const {spawnSync}=require('node:child_process');
  const script=`const api=require('./r003f-firefox-caller.cjs');const f=require('./r003f-firefox-caller-fixtures.cjs');const p=f.planFor(api,'host');const s=f.inertSession(p,{creation(permit){permit.create(()=>Promise.reject(Error('abandoned creation')));return {};}});api.runPair(p,s,f.memorySink()).then(r=>{if(r.status!=='FAIL_SOURCE_CONTROL')process.exitCode=2;});`;
  const run=spawnSync(process.execPath,['--unhandled-rejections=strict','-e',script],{cwd:__dirname,encoding:'utf8',timeout:3000});
  assert.equal(run.status,0,run.stderr);assert.equal(run.error,undefined);
});

// Revision controls: the original 58-control prefix above is byte-identical.
test('SR-01 final sink acknowledgment after the fixed cleanup window cannot admit page 2',async()=>{
  let advance;
  const r=await attempt('host',{operation(o){advance=o.advance;}},{persist(name){if(name==='delivery-host-b0-1-final.json')advance(5001);}});
  failed(r);reason(r,'operation-deadline');assert.equal(r.session.counts.created,1);
  assert.ok(r.sink.retained.has('delivery-host-b0-1-final.json'));
  assert.equal(r.receipt.pages[0].finalPersisted,true);
  assert.equal(r.receipt.pages[0].finalPersistenceTimely,false);
});
test('SR-02 owned evidence stays consistent when the adapter mutates its separate finalized alias',async()=>{
  let supplied;
  const r=await attempt('host',{
    records(records,page){if(page.pageId.endsWith('-1'))supplied=records;},
    integrity(value,arg){if(arg.stage==='after-page'&&arg.pageId.endsWith('-1'))supplied.source.document.sha256='0'.repeat(64);}
  });
  assert.equal(supplied.source.document.sha256,'0'.repeat(64));assert.equal(Object.isFrozen(supplied),false);
  assert.equal(r.receipt.status,'PASS_SOURCE_CONTROL');assert.equal(r.session.counts.created,2);
  const expected=f.subject.files[0].sha256,first=r.receipt.pages[0];
  assert.equal(first.records.source.document.sha256,expected);assert.equal(first.evaluation.ok,true);
  const persisted=JSON.parse(r.sink.retained.get('delivery-host-b0-1-final.json'));
  assert.equal(persisted.records.source.document.sha256,expected);assert.equal(Object.isFrozen(first.records),true);
});
test('SR-02 navigation evidence also becomes owned before later adapter awaits',async()=>{
  let supplied;
  const r=await attempt('host',{
    document(doc,page){if(page.pageId.endsWith('-1'))supplied=doc;},
    integrity(value,arg){if(arg.stage==='after-page'&&arg.pageId.endsWith('-1'))supplied.sha256='0'.repeat(64);}
  });
  assert.equal(supplied.sha256,'0'.repeat(64));assert.equal(Object.isFrozen(supplied),false);
  assert.equal(r.receipt.pages[0].document.sha256,f.subject.files[0].sha256);
  assert.equal(JSON.parse(r.sink.retained.get('delivery-host-b0-1-final.json')).document.sha256,f.subject.files[0].sha256);
});
test('SR-02 the sink cannot mutate the caller bytes and return a matching corrupted acknowledgment',async()=>{
  const r=await attempt('host',{}, {persist(name,bytes){if(name==='delivery-host-b0-1-final.json')bytes.fill(32);}});
  failed(r);reason(r,'output-custody');assert.equal(r.session.counts.created,1);
});
test('SR-02 accessor evidence is rejected without executing its getter',async()=>{
  let reads=0;
  const r=await attempt('host',{records(records){Object.defineProperty(records.source.document,'sha256',{enumerable:true,configurable:true,get(){reads++;return f.subject.files[0].sha256;}});}});
  failed(r);reason(r,'record-snapshot');assert.equal(reads,0);assert.equal(r.session.counts.created,1);assert.equal(r.session.counts.teardown,1);
});
test('SR-02 proxy evidence is refused before invoking its access traps',async()=>{
  let reads=0;
  const r=await attempt('host',{records(records){records.source.document=new Proxy(records.source.document,{get(t,p){reads++;return t[p];},ownKeys(t){reads++;return Reflect.ownKeys(t);}});}});
  failed(r);reason(r,'record-snapshot');assert.equal(reads,0);assert.equal(r.session.counts.created,1);
});
test('SR-02 cyclic evidence produces a retained failure rather than an escaping freeze error',async()=>{
  const r=await attempt('host',{records(records){records.cycle=records;}});
  failed(r);reason(r,'record-snapshot');assert.equal(r.session.counts.created,1);assert.ok(r.sink.retained.has('delivery-host-b0-1-original.json'));assert.equal(r.session.counts.teardown,1);
});
test('SR-02 oversized evidence fails the finite owned-snapshot boundary',async()=>{
  const r=await attempt('host',{records(records){records.padding='x'.repeat(2*1024*1024+1);}});
  failed(r);reason(r,'record-snapshot');assert.equal(r.session.counts.created,1);
});
test('SR-03 reversed capture clock still attempts bounded close release finalization and teardown',async()=>{
  const r=await attempt('host',{operation(o){if(o.name==='capture')o.advance(-1);}});
  failed(r);reason(r,'clock-integrity');assert.equal(r.session.counts.created,1);
  assert.equal(r.session.counts.closed,1);assert.equal(r.session.counts.released,1);assert.equal(r.session.counts.finalized,1);assert.equal(r.session.counts.teardown,1);
  assert.ok(r.sink.retained.has('delivery-host-b0-1-original.json'));assert.ok(r.sink.retained.has('delivery-host-b0-1-final.json'));
  assert.equal(r.receipt.pages[0].canAdvance,false);assert.equal(r.receipt.pages[0].cleanupTiming.sourceClockValid,false);
  assert.equal(r.receipt.nativeQualified,false);assert.equal(r.receipt.lockReleased,false);
});
test('SR-03 nonfinite clock remains fatal while DOM cleanup honors actual close ordering',async()=>{
  const r=await attempt('dom',{operation(o){if(o.name==='capture')o.advance(NaN);}});
  failed(r);reason(r,'clock-integrity');assert.equal(r.session.counts.created,1);assert.equal(r.session.counts.closed,1);assert.equal(r.session.counts.domFinished,1);assert.equal(r.session.counts.teardown,1);
  const t=r.session.trace.map(x=>x[0]);assert.ok(t.indexOf('close')<t.indexOf('release'));assert.ok(t.indexOf('release')<t.indexOf('finalize'));
});
test('SR-03 a failed close after a clock fault does not release holds or finalize DOM as closed',async()=>{
  const r=await attempt('dom',{operation(o){if(o.name==='capture')o.advance(-1);if(o.name==='close')throw Error('close still failed');}});
  failed(r);reason(r,'clock-integrity');reason(r,'page-close');assert.equal(r.session.counts.closed,1);assert.equal(r.session.counts.released,0);assert.equal(r.session.counts.domFinished,0);assert.equal(r.session.counts.finalized,1);assert.equal(r.session.counts.teardown,1);
});
test('SR-04 target load before DCL is rejected without dropping blank-document observations',async()=>{
  const r=await attempt('host',{records(records){[records.protocol.events[4],records.protocol.events[5]]=[records.protocol.events[5],records.protocol.events[4]];records.protocol.events.forEach((event,i)=>{event.ordinal=i+1;});}});
  failed(r);reason(r,'document-lifecycle-order');assert.equal(r.session.counts.created,1);assert.equal(r.receipt.pages[0].evaluation.documents.blank.DOMContentLoaded,1);
});

// Diagnostic-boundary controls: the original 70-control prefix is byte-identical.
const diagnosticOriginalError={name:'Error',message:'controlled original capture failure'};
function diagnosticEvidence(t,control,r,elapsedMs=null){
  const trace=r.session.trace.map(row=>row[0]);
  t.diagnostic(JSON.stringify({control,elapsedMs,trace,counts:r.session.counts,status:r.receipt.status,
    operationError:r.receipt.pages[0].operationError,cleanupErrors:r.receipt.pages[0].cleanupErrors,
    fatalReasons:r.receipt.fatalReasons,canAdvance:r.receipt.pages[0].canAdvance,teardown:r.receipt.teardown}));
  return trace;
}
function retainedDiagnosticFailure(r,pageCount){
  failed(r);assert.equal(r.receipt.pages.length,pageCount);
  assert.deepEqual(r.session.counts,{created:pageCount,navigated:pageCount,captured:pageCount,
    closed:pageCount,released:pageCount,finalized:pageCount,domFinished:0,teardown:1});
  const first=r.receipt.pages[0];
  assert.deepEqual(first.operationError,diagnosticOriginalError);
  assert.equal(first.closed,true);assert.equal(first.released,true);assert.equal(first.evaluation.ok,true);
  assert.equal(first.originalPersisted,true);assert.equal(first.originalPersistenceTimely,true);
  assert.equal(first.finalPersisted,true);assert.equal(first.finalPersistenceTimely,true);
  for(const suffix of ['original','final']){
    const retained=JSON.parse(r.sink.retained.get(first.pageId+'-'+suffix+'.json'));
    assert.deepEqual(retained.operationError,diagnosticOriginalError);
  }
  assert.equal(r.receipt.finalReceiptPersisted,true);assert.equal(r.receipt.syntheticCustodyAcknowledged,true);
  assert.equal(r.receipt.nativeQualified,false);assert.equal(r.receipt.GF0Satisfied,false);
  assert.equal(r.receipt.productionAdapter,'BLOCKED');assert.equal(r.receipt.wrapperProcessQualification,'NOT_ESTABLISHED');
  assert.equal(r.receipt.lockReleased,false);assert.equal(r.receipt.durableCustody,false);
  assert.deepEqual(r.receipt.teardown,{requested:true,processExit:'NOT_ESTABLISHED',lockRelease:'NOT_ESTABLISHED',adverseFacts:[]});
  return first;
}
function refusedTerminalDiagnostic(r,trace,fatalReasons,message){
  const first=retainedDiagnosticFailure(r,1);
  assert.deepEqual(r.receipt.fatalReasons,fatalReasons);assert.equal(first.canAdvance,false);
  assert.deepEqual(first.cleanupErrors,[{operation:'failureScreenshot',name:'Error',message}]);
  const screenshot=r.session.trace.filter(row=>row[0]==='failure-screenshot');
  assert.equal(screenshot.length,1);assert.equal(screenshot[0][2].timeoutMs,5000);
  assert.ok(trace.indexOf('failure-screenshot')<trace.indexOf('close'));
  assert.ok(trace.indexOf('close')<trace.indexOf('release'));
  assert.ok(trace.indexOf('release')<trace.indexOf('finalize'));
  assert.ok(trace.indexOf('finalize')<trace.indexOf('teardown'));
  assert.equal(trace.filter(name=>name==='terminal-read').length,0,'no terminal read after diagnostic fatal or pending uncertainty');
  assert.deepEqual(trace,['integrity','create','listeners','fixed-time','weather','observers','navigate','tier','settle',
    'capture','failure-screenshot','close','release','finalize','integrity','teardown']);
}
test('DG-01 settled-late failure screenshot refuses terminal read and preserves failure cleanup',async t=>{
  const r=await attempt('host',{operation(o){
    if(o.name==='capture')throw Error(diagnosticOriginalError.message);
    if(o.name==='failure-screenshot')o.advance(5001);
  }});
  const trace=diagnosticEvidence(t,'settled-late',r);
  assert.equal(r.session.now(),6001);
  refusedTerminalDiagnostic(r,trace,[{code:'operation-deadline',detail:'failureScreenshot returned after its unchanged deadline'}],
    'failureScreenshot late result');
});
test('DG-02 still-pending failure screenshot crosses the real 5000 ms cutoff and refuses terminal read',async t=>{
  const {performance}=require('node:perf_hooks'),started=performance.now();
  const r=await attempt('host',{operation(o){
    if(o.name==='capture')throw Error(diagnosticOriginalError.message);
    if(o.name==='failure-screenshot')return new Promise(()=>{});
  }});
  const elapsedMs=performance.now()-started,trace=diagnosticEvidence(t,'still-pending-real-timer',r,elapsedMs);
  assert.ok(elapsedMs>=5000,'the unchanged real diagnostic timer must expire');
  assert.equal(r.session.now(),1000);
  refusedTerminalDiagnostic(r,trace,[
    {code:'pending-operation',detail:'failureScreenshot may still act after cutoff'},
    {code:'operation-deadline',detail:'failureScreenshot timer cutoff'},
    {code:'pending-operation',detail:'unclosed operation after page cleanup'}
  ],'failureScreenshot timer cutoff');
});
test('DG-03 malformed settled screenshot data latches record-snapshot and refuses terminal read',async t=>{
  const r=await attempt('host',{operation(o){
    if(o.name==='capture')throw Error(diagnosticOriginalError.message);
    // The fixture ignores hook return values: poison the actual returned data.
    if(o.name==='failure-screenshot')o.value.png=()=>{};
  }});
  const trace=diagnosticEvidence(t,'malformed-settled-snapshot',r);
  assert.equal(r.session.now(),1000);
  refusedTerminalDiagnostic(r,trace,[{code:'record-snapshot',detail:'failureScreenshot: snapshot non-data or proxy value'}],
    'snapshot non-data or proxy value');
});
test('DG-04 ordinary settled screenshot rejection still permits terminal read and the cleaned next page',async t=>{
  const r=await attempt('host',{operation(o){
    if(o.name==='capture'&&o.page.pageId==='delivery-host-b0-1')throw Error(diagnosticOriginalError.message);
    if(o.name==='failure-screenshot')throw Error('ordinary settled diagnostic rejection');
  }});
  const trace=diagnosticEvidence(t,'ordinary-settled-rejection',r),first=retainedDiagnosticFailure(r,2);
  assert.deepEqual(r.receipt.fatalReasons,[]);assert.equal(r.session.now(),1000);assert.equal(first.canAdvance,true);
  assert.deepEqual(first.cleanupErrors,[{operation:'failureScreenshot',name:'Error',message:'ordinary settled diagnostic rejection'}]);
  const firstTrace=r.session.trace.filter(row=>row[1]===first.pageId).map(row=>row[0]);
  assert.deepEqual(firstTrace,['create','listeners','fixed-time','weather','observers','navigate','tier','settle','capture',
    'failure-screenshot','terminal-read','close','release','finalize']);
  assert.equal(trace.filter(name=>name==='failure-screenshot').length,1);assert.equal(trace.filter(name=>name==='terminal-read').length,1);
  assert.equal(r.session.trace.find(row=>row[0]==='failure-screenshot')[2].timeoutMs,5000);
  assert.equal(r.session.trace.find(row=>row[0]==='terminal-read')[2].timeoutMs,2500);
  assert.ok(r.session.trace.findIndex(row=>row[0]==='finalize'&&row[1]===first.pageId)<
    r.session.trace.findIndex(row=>row[0]==='create'&&row[1]==='delivery-host-b0-2'));
  assert.ok(r.sink.calls.indexOf(first.pageId+'-final.json')<r.sink.calls.indexOf('delivery-host-b0-2-original.json'));
  assert.equal(r.receipt.pages[1].operationError,null);assert.equal(r.receipt.pages[1].canAdvance,true);
});
