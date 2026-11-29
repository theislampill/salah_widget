'use strict';
/**
 * New R003F caller subject. This module has no browser, network, process, lock,
 * lease, server, native image or executable-discovery capability. Its only
 * admitted constructor is the explicitly synthetic source-control adapter.
 * A real Firefox adapter and R0040 wrapper require a separate reviewed change.
 */
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const {types}=require('node:util');
const {performance}=require('node:perf_hooks');
const containmentNow=performance.now.bind(performance);
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const canonical=x=>Buffer.from(JSON.stringify(x)+'\n');
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const plain=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)&&Object.getPrototypeOf(x)===Object.prototype;
const keys=(x,want)=>plain(x)&&same(Object.keys(x).sort(),[...want].sort());
function freeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))freeze(v);Object.freeze(x);}return x;}
// Copy only bounded JSON data at the operation boundary. This does not freeze
// adapter-owned objects or execute accessors/toJSON. Proxies are refused by the
// Node intrinsic before reflection. Arbitrary adapter method execution itself
// is outside this copying boundary and is not made safe by it.
function ownedSnapshot(input,limit=2*1024*1024){
  let remaining=limit,nodes=0;const active=new Set();
  const charge=n=>{remaining-=n;if(remaining<0)throw Error('snapshot byte bound');};
  function string(s){if(s.length>remaining)throw Error('snapshot string bound');charge(Buffer.byteLength(JSON.stringify(s)));return s;}
  function visit(value,depth){
    if(++nodes>131072||depth>24)throw Error('snapshot node/depth bound');
    if(value===null){charge(4);return null;}
    if(typeof value==='string')return string(value);
    if(typeof value==='boolean'){charge(value?4:5);return value;}
    if(typeof value==='number'){if(!Number.isFinite(value))throw Error('snapshot nonfinite number');charge(String(value).length);return value;}
    if(typeof value!=='object'||types.isProxy(value))throw Error('snapshot non-data or proxy value');
    if(active.has(value))throw Error('snapshot cyclic value');
    const array=Array.isArray(value),prototype=Object.getPrototypeOf(value);
    if(prototype!==(array?Array.prototype:Object.prototype))throw Error('snapshot non-plain value');
    const names=Reflect.ownKeys(value);
    if(names.length>4097||names.some(k=>typeof k!=='string'))throw Error('snapshot key bound/symbol');
    const descriptors=Object.getOwnPropertyDescriptors(value);
    active.add(value);let result;
    if(array){
      const length=descriptors.length?.value;
      if(!Number.isSafeInteger(length)||length<0||length>4096||names.length!==length+1)throw Error('snapshot sparse/expanded array');
      charge(2+Math.max(0,length-1));result=[];
      for(let i=0;i<length;i++){
        const d=descriptors[String(i)];if(!d||!('value' in d)||d.enumerable!==true)throw Error('snapshot array accessor/hole');
        result.push(visit(d.value,depth+1));
      }
    }else{
      charge(2+Math.max(0,names.length-1));result={};
      for(const name of names){
        const d=descriptors[name];if(!('value' in d)||d.enumerable!==true)throw Error('snapshot accessor/hidden property');
        string(name);charge(1);
        Object.defineProperty(result,name,{value:visit(d.value,depth+1),enumerable:true,writable:false,configurable:false});
      }
    }
    active.delete(value);return Object.freeze(result);
  }
  return visit(input,0);
}
function readPinned(name,sha){const bytes=fs.readFileSync(path.join(__dirname,name));if(hash(bytes)!==sha)throw Error('caller input identity mismatch');return freeze(JSON.parse(bytes));}
const SUBJECT_SHA='afec1072f301a03f5eefb2f15257c61c16f68d5193cdb862efd392b2a6c870a8';
const FIXTURE_SHA='2fc9fb382cbd23f5003a05fb0d6b365e3288e78246442a7b87d89004653a9395';
const SUBJECT=readPinned('r003f-firefox-caller-subject.json',SUBJECT_SHA);
const FIXTURE=readPinned('r003f-firefox-health-fixture.json',FIXTURE_SHA);
const plans=new WeakMap(),pagePlans=new WeakMap(),usedSessions=new WeakSet();
const SOURCE_KIND='synthetic-source-control';
const PLAN_KEYS=['schema','evidenceKind','kind','pairId','attemptId','contextId','origin','observer','pages','automaticRetries','scene','deadlinesMs','boundsMs','collectorLimit','sourceBindings'];
const BINDING_KEYS=['subjectSha256','healthFixtureSha256','sourceManifestSha256','recipeSha256','hostObserverSha256','domObserverSha256','adapterIdentity','adapterSha256'];
function bindingValid(b){
  return keys(b,BINDING_KEYS)&&b.subjectSha256===SUBJECT_SHA&&b.healthFixtureSha256===FIXTURE_SHA&&b.sourceManifestSha256===SUBJECT.sourceManifestSha256&&b.recipeSha256===SUBJECT.recipeSha256&&b.hostObserverSha256===SUBJECT.hostObserverSha256&&b.domObserverSha256===SUBJECT.domObserverSha256&&b.adapterIdentity==='R003F/inert-caller-session/1'&&digest(b.adapterSha256);
}
function validatePlan(serializedPlanBytes,expectedPlanSha256,trustedSourceBindings){
  if(!Buffer.isBuffer(serializedPlanBytes)&&!(serializedPlanBytes instanceof Uint8Array))throw Error('plan bytes required');
  const bytes=Buffer.from(serializedPlanBytes);
  if(bytes.length>32768||!digest(expectedPlanSha256)||hash(bytes)!==expectedPlanSha256)throw Error('plan digest/size mismatch');
  const p=JSON.parse(bytes.toString('utf8'));
  // Canonical bytes also refuse duplicate JSON keys, trailing text and multiple
  // textual interpretations of the same frozen plan.
  if(!bytes.equals(canonical(p))||!keys(p,PLAN_KEYS))throw Error('noncanonical or expanded plan');
  if(p.schema!=='R003F/firefox-caller-plan/1'||p.evidenceKind!==SOURCE_KIND||!['health','product-pair'].includes(p.kind))throw Error('unadmitted plan kind');
  if(!/^[a-z0-9-]{1,80}$/.test(p.attemptId)||!/^[a-z0-9-]{1,80}$/.test(p.contextId)||p.origin!==FIXTURE.origin)throw Error('plan identity/origin');
  if(!bindingValid(p.sourceBindings)||!bindingValid(trustedSourceBindings)||!same(p.sourceBindings,trustedSourceBindings))throw Error('untrusted source binding');
  const health=p.kind==='health';
  const pair=health?{id:'new-health-pair',observer:'host-only',pages:FIXTURE.pages.map(p=>p.id)}:SUBJECT.pairs.find(x=>x.id===p.pairId);
  if(!pair||p.pairId!==pair.id||p.observer!==pair.observer||!same(p.pages,pair.pages)||p.automaticRetries!==0)throw Error('expanded page/retry population');
  if(!same(p.scene,health?'new-health-fixture':SUBJECT.scene)||!same(p.deadlinesMs,SUBJECT.deadlinesMs)||!same(p.boundsMs,{outer:health?90000:390000,cleanup:5000})||p.collectorLimit!==4096)throw Error('changed scene/deadline/bound');
  const descriptors=p.pages.map(id=>{
    const fixture=health?FIXTURE.pages.find(x=>x.id===id):null;
    const d={id,pairId:p.pairId,contextId:p.contextId,attemptId:p.attemptId,kind:p.kind,url:fixture?fixture.url:p.origin+'/index.html',documentSha256:fixture?fixture.documentSha256:SUBJECT.files[0].sha256};
    pagePlans.set(d,{plan:p,fixture});return freeze(d);
  });
  Object.defineProperty(p,'pagePlans',{value:Object.freeze(descriptors),enumerable:false});
  plans.set(p,{sha256:expectedPlanSha256});return freeze(p);
}

function checkRecords(records,descriptor){
  const issues=[];const add=(code,detail)=>issues.push({code,detail});
  const meta=pagePlans.get(descriptor);
  const empty={ok:false,failures:issues,documents:{blank:{DOMContentLoaded:0,load:0},target:{DOMContentLoaded:0,load:0}},requests:{public:[],protocol:[],host:[]},held:{opened:0,closed:0},nativeQualified:false};
  if(!meta){add('unadmitted-page-plan','descriptor was not produced by validatePlan');return empty;}
  const {plan,fixture}=meta, expectedIdentity={attemptId:plan.attemptId,pairId:plan.pairId,contextId:plan.contextId,pageId:descriptor.id};
  try{
    if(!plain(records)||records.schema!=='R003F/caller-page-records/1'||records.evidenceKind!==SOURCE_KIND||!same(records.identity,expectedIdentity)){
      add('record-ownership','wrong page record schema or owner');return empty;
    }
    const encoding=JSON.stringify(records);
    if(Buffer.byteLength(encoding)>2*1024*1024){add('collector-incomplete','record packet exceeds finite bound');return empty;}
    const owner=e=>{
      if(!plain(e)||Object.entries(expectedIdentity).some(([k,v])=>e[k]!==v)){add('record-ownership','collector record has foreign or missing ownership');return false;}return true;
    };
    function stream(name){
      const s=records[name];
      if(!plain(s)||s.startedBeforePage!==true||s.finalized!==true||s.overflow!==false||s.parseLoss!==0||s.cutoff!==false||!Array.isArray(s.faults)||s.faults.length||!Array.isArray(s.events)||s.events.length>plan.collectorLimit){
        add('collector-incomplete',name+' incomplete/fault/overflow/cutoff');return [];
      }
      s.events.forEach((e,i)=>{owner(e);if(e.ordinal!==i+1)add('collector-ordinal',name+' noncontiguous ordinal');});return s.events;
    }
    function ledger(name){
      const rows=new Map();
      for(const e of stream(name)){
        const raw=name==='protocolRequests';
        if(typeof e.requestId!=='string'||!e.requestId||e.requestId.length>160||(raw&&(typeof e.sessionId!=='string'||!e.sessionId))){add('request-identity',name+' missing actual stream identity');continue;}
        const key=raw?JSON.stringify([e.sessionId,e.requestId]):e.requestId;
        if(e.type==='request'){
          if(rows.has(key)){add('request-identity',name+' duplicate request identity');continue;}
          if(e.ownerFrame!=='main')add('request-ownership',name+' unknown/foreign frame');
          if(e.redirectFrom!==null)add('document-navigation',name+' redirect is outside this frozen subject');
          rows.set(key,{...e,responses:[],terminals:[]});
        }else{
          const row=rows.get(key);
          if(!row){add('request-identity',name+' event precedes its request');continue;}
          if(e.type==='response'){if(row.terminals.length)add('request-order',name+' response follows terminal');row.responses.push(e);}
          else if(e.type==='terminal')row.terminals.push(e);
          else add('request-event',name+' unknown event');
        }
      }
      for(const r of rows.values()){
        const allowed=name==='host'?['server-finish','server-close']:['requestfinished','requestfailed'];
        if(r.terminals.length!==1||!allowed.includes(r.terminals[0]?.event))add('request-terminal',name+' missing/duplicate/unknown terminal for '+r.requestId);
        if(r.responses.length>1)add('response-identity',name+' duplicate response');
      }
      return [...rows.values()];
    }
    const pub=ledger('publicRequests'),raw=ledger('protocolRequests'),host=ledger('host');
    empty.requests={public:pub,protocol:raw,host};
    function matchesResponse(r,want,name){
      const response=r.responses[0];
      if(want.status===null){if(response)add('response-identity',name+' response on declared abort/held request');}
      else if(!response||response.status!==want.status||response.mime!==want.mime||response.sha256!==want.sha256||response.bytes!==want.bytes||response.contentEncoding!==null||!['navigation-response-body','local-serving-body'].includes(response.identityScope))add('response-identity',name+' source/status/MIME/body mismatch');
      const terminal=name==='host'?'server-finish':want.terminal;
      if(r.terminals.length===1&&r.terminals[0].event!==terminal)add('request-terminal',name+' wrong observed terminal');
    }
    function declarations(rows,name){
      if(fixture){
        const wanted=fixture.requests.filter(r=>name!=='host'||r.url.startsWith(plan.origin));
        for(const w of wanted){
          const got=rows.filter(r=>r.url===w.url&&r.method===w.method);
          if(got.length!==1)add('request-population',name+' expected exactly one '+w.url);
        }
        for(const r of rows){
          const w=wanted.find(w=>r.url===w.url&&r.method===w.method);
          if(!w){add('request-declaration',name+' undeclared request '+String(r.url));continue;}
          if(r.resourceType!==w.resourceType||r.routeDisposition!==w.routeDisposition)add('request-declaration',name+' wrong declared method/cause/route');
          matchesResponse(r,w,name);
        }
        return;
      }
      let documentCount=0,fontCount=0;
      for(const r of rows){
        let u;try{u=new URL(r.url);}catch{add('request-declaration',name+' malformed URL');continue;}
        if(r.method!=='GET'){add('request-declaration',name+' undeclared method');continue;}
        if(u.origin===plan.origin){
          const file=SUBJECT.files.find(f=>f.httpPath===u.pathname);
          const queryOkay=u.pathname==='/real-sky/native-data.js'?/^\?nativeSkyGeneration=[1-9][0-9]*$/.test(u.search):u.search==='';
          if(!file||u.hash||!queryOkay||(name==='host'&&file.role==='held-runtime-asset')){add('request-declaration',name+' unexpected source path/query');continue;}
          if(file.role==='document')documentCount++;
          const held=file.role==='held-runtime-asset';
          const resourceType=file.role==='document'?'document':file.role==='runtime-stylesheet'?'stylesheet':held?'fetch':'script';
          if(r.resourceType!==resourceType||r.routeDisposition!==(held?'hold-until-close':'fulfill-local'))add('request-declaration',name+' incorrect local treatment');
          matchesResponse(r,{status:held?null:200,mime:file.mime,sha256:file.sha256,bytes:file.bytes,terminal:held?'requestfailed':'requestfinished'},name);
        }else if(name!=='host'&&r.url===SUBJECT.fontUrl){
          fontCount++;
          if(r.routeDisposition!=='abort-declared'||r.resourceType!=='stylesheet')add('request-declaration',name+' font not safely aborted');
          matchesResponse(r,{status:null,terminal:'requestfailed'},name);
        }else{
          // Original prayer/weather extraction is not part of this source-only
          // adapter. A real route needs its separately reviewed body binding.
          add('request-declaration',name+' unreceived external route');
        }
      }
      if(documentCount!==1||fontCount>1)add('request-population',name+' expanded/missing document or external population');
    }
    declarations(pub,'publicRequests');declarations(raw,'protocolRequests');declarations(host,'host');
    if(records.serverBrowserJoin!=='NOT_ESTABLISHED'||records.publicProtocolJoin!=='NOT_ESTABLISHED')add('invented-stream-join','no reviewed engine/server request join exists in this adapter');

    let bucket='none',targetCommit=null,protocolSession=null;
    const expectedCommitUrl=fixture?descriptor.url:descriptor.url+plan.scene.fragment;
    for(const e of stream('protocol')){
      if(e.frameId!=='main'||typeof e.sessionId!=='string'||!e.sessionId){add('document-navigation','unknown/foreign protocol frame');continue;}
      if(protocolSession===null)protocolSession=e.sessionId;
      if(e.sessionId!==protocolSession)add('document-navigation','protocol session changed');
      if(e.type==='commit'){
        if(e.url==='about:blank'&&targetCommit===null&&bucket==='none'){bucket='blank';continue;}
        if(e.url!==expectedCommitUrl||targetCommit!==null||typeof e.navigationId!=='string'||!e.navigationId){add('document-navigation','second/redirected/ambiguous main-frame commit');bucket='invalid';continue;}
        targetCommit=e;bucket='target';
      }else if(e.type==='lifecycle'){
        // Firefox lifecycle events have no navigation ID. Attribution is to the
        // complete ordered commit interval; no later page.url() is consulted.
        if('navigationId' in e||!['DOMContentLoaded','load'].includes(e.name)||!['blank','target'].includes(bucket)){add('document-navigation','unattributable lifecycle');continue;}
        if(bucket==='target'&&((e.name==='load'&&empty.documents.target.DOMContentLoaded!==1)||(e.name==='DOMContentLoaded'&&empty.documents.target.load!==0)))add('document-lifecycle-order','target interval is not commit then DCL then load');
        empty.documents[bucket][e.name]++;
      }else add('document-navigation','unknown/pending/ambiguous protocol event');
    }
    if(!targetCommit||empty.documents.target.DOMContentLoaded!==1||empty.documents.target.load!==1)add('document-lifecycle','target requires exactly one DCL and one load');
    empty.documents.attribution='ordered-commit-interval-synthetic';

    const heldRows=new Map();
    for(const e of stream('held')){
      if(!SUBJECT.files.some(f=>f.role==='held-runtime-asset'&&plan.origin+f.httpPath===e.url)||typeof e.heldId!=='string'){add('held-identity','unknown held request');continue;}
      if(e.headersSent!==false||e.bytesSent!==0)add('held-delivery','asset bytes/headers sent during initial-tier hold');
      if(e.type==='held-open'){
        if(heldRows.has(e.heldId))add('held-identity','duplicate held identity');
        heldRows.set(e.heldId,{url:e.url,closed:0});empty.held.opened++;
      }else if(e.type==='held-close'){
        const r=heldRows.get(e.heldId);
        if(!r||r.url!==e.url||++r.closed!==1||e.afterPageClose!==true||e.afterOriginalRelease!==true)add('held-terminal','missing/duplicate/out-of-order actual held close');
        else empty.held.closed++;
      }else add('held-terminal','unknown held terminal');
    }
    if([...heldRows.values()].some(r=>r.closed!==1))add('held-terminal','held request lacks actual close');
    for(const file of SUBJECT.files.filter(f=>f.role==='held-runtime-asset')){
      const url=plan.origin+file.httpPath;
      // Equal populations are checked independently; this is not an identity
      // join between the server and public Request-object streams.
      if(pub.filter(r=>r.url===url).length!==[...heldRows.values()].filter(r=>r.url===url).length)add('held-terminal','held lifetime population incomplete');
    }
    if(!plain(records.source)||records.source.sourceManifestSha256!==SUBJECT.sourceManifestSha256||records.source.unchanged!==true||!same(records.source.files,SUBJECT.files))add('source-integrity','source file identities changed');
    if(!documentOkay(records.source?.document,descriptor))add('document-identity','selected document body/URL/MIME mismatch');
    const iso=records.isolation;
    if(!plain(iso)||['nodeGuardBeforePage','proxyBeforePage','requestRouteBeforePage','webSocketRouteBeforePage'].some(k=>iso[k]!==true)||iso.serviceWorkers!=='block'||['proxyHits','nodeRefusals','offLoopbackContinues','webSockets'].some(k=>iso[k]!==0))add('strict-isolation','guard timing or retained escape/refusal observation');
    if(!Array.isArray(records.pendingOperations)||records.pendingOperations.length)add('pending-operation','owned or unknown operation remains pending');
    const dom=records.dom,enabled=plan.observer!=='host-only';
    if(!plain(dom)||dom.enabled!==enabled||dom.hostCollectionFinalized!==enabled||dom.bridgeStreamComplete!==false||dom.overflow!==false||!Array.isArray(dom.faults)||dom.faults.length||!Array.isArray(dom.events)||dom.events.length>plan.collectorLimit)add('dom-observer','DOM host collection incomplete or bridge overclaim');
    else dom.events.forEach((e,i)=>{owner(e);if(e.ordinal!==i+1)add('collector-ordinal','DOM ordinal loss');});
    if(fixture){
      if(!same(records.styles,fixture.style))add('style-admission','health applied style mismatch');
      if(!same(records.markers,fixture.markers)||!same(records.pageErrors,fixture.pageErrors))add('health-markers','missing/extra marker or deliberately thrown error');
    }else{
      const css=SUBJECT.files.find(f=>f.role==='runtime-stylesheet'),s=records.styles;
      if(!plain(s)||s.href!==plan.origin+css.httpPath||s.sha256!==css.sha256||s.mime!=='text/css'||s.enabled!==true||s.cssomReadable!==true||s.previewPosition!=='absolute'||s.refinedPosition!=='absolute')add('style-admission','source-known CSSOM/computed placement unestablished');
    }
  }catch(e){add('record-malformed',String(e?.message||e));}
  empty.ok=issues.length===0;return empty;
}
function documentOkay(doc,descriptor){
  const meta=pagePlans.get(descriptor);if(!meta||!plain(doc))return false;
  const bytes=meta.fixture?meta.fixture.requests[0].bytes:SUBJECT.files[0].bytes;
  return doc.url===descriptor.url&&doc.sha256===descriptor.documentSha256&&doc.bytes===bytes&&doc.mime==='text/html'&&doc.identityScope==='navigation-response-body';
}
function evaluatePage(records,frozenPagePlan){
  try{return freeze(checkRecords(ownedSnapshot(records),frozenPagePlan));}
  catch(e){return freeze({ok:false,failures:[{code:'record-snapshot',detail:errorRecord(e).message}],nativeQualified:false});}
}
function evaluateHealth(records,frozenFixtureExpectations){
  const failures=[];let loopback=0,external=0;
  const add=(code,detail)=>failures.push({code,detail});
  try{records=ownedSnapshot(records,4*1024*1024);frozenFixtureExpectations=ownedSnapshot(frozenFixtureExpectations);}
  catch(e){return freeze({ok:false,failures:[{code:'record-snapshot',detail:errorRecord(e).message}],counts:{loopback,external},nativeQualified:false});}
  if(!same(frozenFixtureExpectations,FIXTURE))failures.push({code:'health-fixture',detail:'fixture expectations changed'});
  if(!Array.isArray(records)||records.length!==2)failures.push({code:'health-population',detail:'two finalized health page records required'});
  for(const [index,r] of (Array.isArray(records)?records:[]).entries()){
    const fixture=FIXTURE.pages[index];
    if(!fixture||!plain(r)||r.evidenceKind!==SOURCE_KIND||r.identity?.pageId!==fixture.id||r.identity?.pairId!=='new-health-pair'||typeof r.identity?.contextId!=='string'||!r.identity.contextId){add('health-population','health page order/ownership mismatch');continue;}
    const requests=r?.publicRequests?.events;
    if(!Array.isArray(requests)){failures.push({code:'health-population',detail:'missing request stream'});continue;}
    for(const e of requests.filter(e=>e.type==='request')){
      if(typeof e.url==='string'&&e.url.startsWith(FIXTURE.origin+'/'))loopback++;else external++;
    }
    // A caller must not need an injected helper verdict to learn whether this
    // full frozen population was observed. Public and protocol streams are
    // independently checked; matching populations do not create an ID join.
    for(const name of ['publicRequests','protocolRequests']){
      const s=r[name],rows=new Map();
      if(!plain(s)||s.startedBeforePage!==true||s.finalized!==true||s.overflow!==false||s.parseLoss!==0||s.cutoff!==false||!Array.isArray(s.faults)||s.faults.length||!Array.isArray(s.events)||s.events.length>4096){add('collector-incomplete',name+' incomplete health stream');continue;}
      for(const [ordinal,e] of s.events.entries()){
        if(!plain(e)||e.ordinal!==ordinal+1||Object.entries(r.identity).some(([k,v])=>e[k]!==v)){add('record-ownership',name+' unowned/lost health event');continue;}
        if(typeof e.requestId!=='string'||!e.requestId||(name==='protocolRequests'&&(typeof e.sessionId!=='string'||!e.sessionId))){add('request-identity','missing stream request key');continue;}
        const id=name==='protocolRequests'?JSON.stringify([e.sessionId,e.requestId]):e.requestId;
        if(e.type==='request'){
          if(rows.has(id))add('request-identity','duplicate health request identity');
          else rows.set(id,{...e,responses:[],terminals:[]});
        }else{
          const row=rows.get(id);if(!row){add('request-identity','health event precedes request');continue;}
          if(e.type==='response'){if(row.terminals.length)add('request-order',name+' response follows terminal');row.responses.push(e);}
          else if(e.type==='terminal')row.terminals.push(e);
          else add('request-event','unknown health event');
        }
      }
      const population=[...rows.values()];
      for(const wanted of fixture.requests)if(population.filter(e=>e.url===wanted.url&&e.method===wanted.method).length!==1)add('request-population',name+' exact expected request multiplicity failed');
      for(const row of population){
        const wanted=fixture.requests.find(e=>e.url===row.url&&e.method===row.method);
        if(!wanted||row.ownerFrame!=='main'||row.redirectFrom!==null||row.resourceType!==wanted.resourceType||row.routeDisposition!==wanted.routeDisposition){add('request-declaration',name+' undeclared health request');continue;}
        if(row.terminals.length!==1||row.terminals[0].event!==wanted.terminal)add('request-terminal',name+' health terminal missing/duplicate/wrong');
        if(wanted.status===null){if(row.responses.length)add('response-identity','aborted health negative received response');}
        else{
          const response=row.responses[0];
          if(row.responses.length!==1||response.status!==wanted.status||response.mime!==wanted.mime||response.sha256!==wanted.sha256||response.bytes!==wanted.bytes||response.contentEncoding!==null)add('response-identity','health response bytes/status/MIME differ');
        }
      }
    }
    if(!same(r.markers,fixture.markers)||!same(r.pageErrors,fixture.pageErrors)||!same(r.styles,fixture.style))add('health-markers','health markers/error/applied style differ');
  }
  if(loopback!==10||external!==1)failures.push({code:'request-population',detail:'whole health requires ten local and one external request'});
  return freeze({ok:failures.length===0,failures,counts:{loopback,external},nativeQualified:false});
}

function errorRecord(e){return {name:String(e?.name||'Error'),message:String(e?.message||e).slice(0,2000)};}
async function runHealth(plan,session,sink){return run(plan,session,sink,'health');}
async function runPair(plan,session,sink){return run(plan,session,sink,'product-pair');}
async function run(plan,session,sink,wantedKind){
  const receipt={schema:'R003F/new-caller-receipt/1',evidenceKind:SOURCE_KIND,status:'FAIL_SOURCE_CONTROL',nativeQualified:false,GF0Satisfied:false,productionAdapter:'BLOCKED',wrapperProcessQualification:'NOT_ESTABLISHED',lockReleased:false,durableCustody:false,pages:[],fatalReasons:[],artifacts:[],teardown:null};
  const fatal=(code,detail)=>{receipt.fatalReasons.push({code,detail:String(detail).slice(0,2000)});};
  const admitted=plans.get(plan);
  if(!admitted||plan.kind!==wantedKind){fatal('plan-admission','unadmitted or wrong-kind plan');return receipt;}
  receipt.planSha256=admitted.sha256;receipt.attemptId=plan.attemptId;receipt.pairId=plan.pairId;
  const identity={attemptId:plan.attemptId,pairId:plan.pairId,contextId:plan.contextId};
  if(!session||session.evidenceKind!==SOURCE_KIND||!same(session.identity,identity)||!same(session.binding,plan.sourceBindings)||!sink||sink.evidenceKind!=='synthetic-memory'||typeof sink.persist!=='function'||usedSessions.has(session)){
    fatal('session-admission','only a fresh exact synthetic session and explicit synthetic sink are admitted');return receipt;
  }
  usedSessions.add(session);
  const names=['now','inspectIntegrity','createNextPage','installErrorListeners','installFixedTime','installWeather','installObservers','navigate','waitForTier','settle','capture','readHealth','failureScreenshot','terminalRead','closePage','releaseHeld','finalizePage','requestTeardown'];
  const methods={};
  for(const name of names){if(typeof session[name]!=='function'){fatal('session-admission','missing granular operation '+name);return receipt;}methods[name]=session[name].bind(session);}
  const persist=sink.persist.bind(sink),pending=new Set();let originalOwner=null,lastNow=null,cleanupWindow=null,sourceClockInvalid=false,sourceClockFailure=null;
  function now(){
    if(sourceClockInvalid)throw Error(sourceClockFailure);
    try{
      const n=methods.now();
      if(!Number.isFinite(n)||(lastNow!==null&&n<lastNow))throw Error('invalid or reversed synthetic clock');
      lastNow=n;return n;
    }catch(e){
      sourceClockInvalid=true;sourceClockFailure=errorRecord(e).message;
      fatal('clock-integrity',sourceClockFailure);throw Error(sourceClockFailure);
    }
  }
  let outerStart=null;try{outerStart=now();}catch{}
  const outerDeadline=outerStart===null?null:outerStart+plan.boundsMs.outer;
  function newContainmentWindow(kind,sourceTiming=true){
    const start=containmentNow();let sourceDeadlineMs=null;
    if(sourceTiming&&!sourceClockInvalid){try{sourceDeadlineMs=Math.min(outerDeadline,now()+plan.boundsMs.cleanup);}catch{}}
    return {deadline:start+plan.boundsMs.cleanup,receipt:{kind,clockDomain:'node-perf-hooks-monotonic',budgetMs:plan.boundsMs.cleanup,sourceDeadlineMs,sourceClockValid:!sourceClockInvalid,sourceTimingQualified:sourceTiming&&!sourceClockInvalid,containmentExceeded:false}};
  }
  function windowSourceRemaining(window,name,after=false){
    const r=window.receipt;
    if(sourceClockInvalid){r.sourceClockValid=false;r.sourceTimingQualified=false;return null;}
    if(r.sourceDeadlineMs===null)return null;
    let value;try{value=now();}catch{r.sourceClockValid=false;r.sourceTimingQualified=false;return null;}
    if(after?value>r.sourceDeadlineMs:value>=r.sourceDeadlineMs){
      r.sourceTimingQualified=false;fatal('operation-deadline',name+' is outside the unchanged source cleanup deadline');return null;
    }
    return r.sourceDeadlineMs-value;
  }
  function containmentRemaining(window,name){
    const remaining=window.deadline-containmentNow();
    if(remaining<=0){window.receipt.containmentExceeded=true;window.receipt.sourceTimingQualified=false;fatal('containment-deadline',name+' exceeded the separate containment window');throw Error(name+' containment cutoff');}
    return remaining;
  }
  async function bounded(name,args,limitMs,raw=false,explicitWindow=null){
    const window=explicitWindow||cleanupWindow;let deadline=null,remaining;
    if(!Number.isFinite(limitMs)||limitMs<=0){fatal('operation-deadline',name+' has no remaining original budget');throw Error(name+' deadline expired');}
    if(window){
      const sourceRemaining=windowSourceRemaining(window,name);
      remaining=Math.min(limitMs,containmentRemaining(window,name),sourceRemaining===null?Infinity:sourceRemaining);
    }else{
      const start=now();deadline=Math.min(outerDeadline,start+limitMs);
      if(start>=outerDeadline){fatal('operation-deadline',name+' has no remaining original budget');throw Error(name+' deadline expired');}
      remaining=deadline-start;
    }
    const marker={name};pending.add(marker);let timer,settled=false;
    const operation=Promise.resolve().then(()=>methods[name](...args)).then(v=>{settled=true;pending.delete(marker);return v;},e=>{settled=true;pending.delete(marker);throw e;});
    try{
      const value=await Promise.race([operation,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error(name+' timer cutoff')),Math.max(1,remaining));})]);
      if(window){
        containmentRemaining(window,name);windowSourceRemaining(window,name,true);
      }else{
        const end=now();
        if(end>deadline){fatal('operation-deadline',name+' returned after its unchanged deadline');throw Error(name+' late result');}
      }
      if(raw)return value;
      let owned;
      try{owned=ownedSnapshot(value);}catch(e){fatal('record-snapshot',name+': '+errorRecord(e).message);throw e;}
      if(!plain(owned)||owned.settled!==true||!Array.isArray(owned.pendingOperations)||owned.pendingOperations.length){fatal('pending-operation',name+' did not establish settled ownership');throw Error(name+' operation incomplete');}
      return owned.value;
    }catch(e){if(!settled){fatal('pending-operation',name+' may still act after cutoff');fatal('operation-deadline',name+' timer cutoff');}throw e;}
    finally{clearTimeout(timer);}
  }
  async function retain(name,value){
    let acknowledged=false;
    try{
      const bytes=canonical(ownedSnapshot(value,3*1024*1024));if(bytes.length>3*1024*1024)throw Error('bounded receipt exceeded');
      const expectedBytes=bytes.length,expectedSha256=hash(bytes);
      const window=cleanupWindow||newContainmentWindow('receipt-retention');
      const sourceRemaining=windowSourceRemaining(window,name);
      const remaining=Math.min(containmentRemaining(window,name),sourceRemaining===null?Infinity:sourceRemaining);
      let timer;const returned=await Promise.race([Promise.resolve().then(()=>persist(name,Buffer.from(bytes))),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('sink cutoff')),remaining);})]).finally(()=>clearTimeout(timer));
      const ack=ownedSnapshot(returned);
      if(!plain(ack)||ack.stored!==true||ack.evidenceKind!=='synthetic-memory'||ack.name!==name||ack.bytes!==expectedBytes||ack.sha256!==expectedSha256)throw Error('sink acknowledgment does not bind retained bytes');
      acknowledged=true;
      const artifact={...ack,timely:false,timingScope:'containment-only'};receipt.artifacts.push(artifact);
      containmentRemaining(window,name);windowSourceRemaining(window,name,true);
      artifact.timely=window.receipt.sourceTimingQualified&&window.receipt.sourceClockValid;
      if(artifact.timely)artifact.timingScope='original-source-window';
      return {acknowledged:true,timely:artifact.timely};
    }catch(e){fatal('output-custody',name+': '+errorRecord(e).message);return {acknowledged,timely:false};}
  }
  async function integrity(stage,pageId){
    try{
      const r=await bounded('inspectIntegrity',[{stage,pageId}],plan.boundsMs.cleanup);
      if(!plain(r)||Object.entries(identity).some(([k,v])=>r[k]!==v)||!same(r.sourceBindings,plan.sourceBindings)||!same(r.files,SUBJECT.files)||!digest(r.ownerSha256)||r.ownerSha256!==plan.sourceBindings.adapterSha256||r.ownership!=='synthetic-owned-session'||!same(r.guards,{node:true,proxy:true,requestRoute:true,websocketRoute:true,serviceWorkers:'block'})||!Array.isArray(r.pendingOperations)||r.pendingOperations.length)throw Error('source/guard/session identity mismatch');
      if(originalOwner!==null&&originalOwner!==r.ownerSha256)throw Error('owner bytes changed');originalOwner=r.ownerSha256;return true;
    }catch(e){fatal('source-integrity',stage+': '+errorRecord(e).message);return false;}
  }
  let previous=null;
  try{
    for(const descriptor of plan.pagePlans){
      if(receipt.fatalReasons.length||(previous&&!previous.canAdvance))break;
      if(!await integrity('before-page',descriptor.id))break;
      if(pending.size){fatal('pending-operation','unclosed operation before page creation');break;}
      let active=true,consumed=false,created=null,creationSettled=false,creationPromise=null;
      const permit=Object.freeze({
        create(factory){
          if(!active||consumed||receipt.fatalReasons.length||typeof factory!=='function'){
            fatal('page-permit','forged/reused/late creation permit');throw Error('page permit refused');
          }
          // Consumption precedes the only admitted adapter creation factory.
          consumed=true;
          creationPromise=Promise.resolve().then(factory).then(p=>{created=p;creationSettled=true;return p;},e=>{creationSettled=true;throw e;});
          // An incorrect adapter may abandon this promise. Keep its rejection
          // observed while still returning the original rejecting promise to a
          // correct adapter; pending/failed creation never earns another permit.
          creationPromise.catch(()=>{});
          return creationPromise;
        }
      });
      let page=null;const result={pageId:descriptor.id,operationError:null,cleanupErrors:[],originalPersisted:false,originalPersistenceTimely:false,finalPersisted:false,finalPersistenceTimely:false,closed:false,released:false,records:null,evaluation:null,canAdvance:false,capture:'NOT_OBTAINED_SYNTHETIC'};
      receipt.pages.push(result);
      let ordinaryPhase=false,started=null;
      try{
        let returned;
        try{returned=await bounded('createNextPage',[permit],plan.boundsMs.cleanup,true);}finally{active=false;}
        if(!consumed||!creationSettled||returned!==created||!plain(created)||Object.entries({...identity,pageId:descriptor.id}).some(([k,v])=>created[k]!==v)){
          fatal('page-permit','adapter did not return the one consumed owned creation');throw Error('page creation not established');
        }
        page=created;
        if(receipt.fatalReasons.length)throw Error('creation permit violation');
        await bounded('installErrorListeners',[page],plan.boundsMs.cleanup);
        started=now();result.originalStartedMs=started;
        await bounded('installFixedTime',[page,{scene:plan.scene}],plan.boundsMs.cleanup);
        await bounded('installWeather',[page,{fixture:'original-recipe-pending-production-extraction'}],plan.boundsMs.cleanup);
        const observer=await bounded('installObservers',[page,{observer:plan.observer}],plan.boundsMs.cleanup);
        if(!plain(observer)||observer.host!==true||observer.dom!==(plan.observer!=='host-only')||observer.beforeNavigation!==true){fatal('observer-installation','observer installation was not established before navigation');throw Error('observer installation failed');}
        ordinaryPhase=true;
        const document=await bounded('navigate',[page,{url:descriptor.url+(plan.kind==='product-pair'?plan.scene.fragment:''),timeoutMs:30000}],30000);
        // This typed latch is set at the actual admission seam, before the
        // catch/finally path, and never inferred by scanning error text.
        if(!documentOkay(document,descriptor)){fatal('document-identity','navigation response body/URL/MIME does not match selected document');throw Error('document admission refused');}
        result.document=document;
        if(plan.kind==='health')await bounded('readHealth',[page,{fixture:FIXTURE.identity}],Math.min(30000,outerDeadline-now()));
        else{
          const tierDeadline=started+150000;
          await bounded('waitForTier',[page,{startedMs:started,deadlineMs:tierDeadline}],tierDeadline-now());
          await bounded('settle',[page,{durationMs:2500}],2500);
          const captured=await bounded('capture',[page,{timeoutMs:15000}],15000);
          if(captured?.nativeQualified!==false||captured?.png!=='NOT_OBTAINED_SYNTHETIC'){
            fatal('native-claim','synthetic adapter cannot supply a native image claim');throw Error('unadmitted capture evidence');
          }
        }
      }catch(e){
        result.operationError=errorRecord(e);
        if(!ordinaryPhase&&!receipt.fatalReasons.length)fatal('page-setup',errorRecord(e).message);
        if(page&&ordinaryPhase&&!receipt.fatalReasons.length){
          for(const [name,limit] of [['failureScreenshot',5000],['terminalRead',2500]]){
            if(receipt.fatalReasons.length||pending.size)break;
            try{await bounded(name,[page,{timeoutMs:limit}],limit);}catch(extra){result.cleanupErrors.push({operation:name,...errorRecord(extra)});}
          }
        }
      }finally{
        active=false;
        // This separate monotonic window permits only failure retention and
        // owned cleanup requests. A failed source clock is never rebased or
        // replaced for page/capture eligibility, and the fatal latch survives.
        cleanupWindow=newContainmentWindow('page-cleanup');result.cleanupTiming=cleanupWindow.receipt;
        if(!page&&created)page=created;
        if(creationPromise&&!creationSettled)fatal('pending-operation','page creation remains pending');
        const originalRetention=await retain(descriptor.id+'-original.json',{pageId:result.pageId,originalStartedMs:started,operationError:result.operationError,capture:result.capture,nativeQualified:false});
        result.originalPersisted=originalRetention.acknowledged;result.originalPersistenceTimely=originalRetention.timely;
        if(page){
          try{
            const closed=await bounded('closePage',[page],plan.boundsMs.cleanup);
            if(closed?.closed!==true||closed?.pageId!==descriptor.id)throw Error('actual page closure not established');result.closed=true;
          }catch(e){fatal('page-close',errorRecord(e).message);result.cleanupErrors.push({operation:'close',...errorRecord(e)});}
          if(result.closed){
            try{const release=await bounded('releaseHeld',[page],plan.boundsMs.cleanup);if(release?.released!==true||release?.afterPageClose!==true||release?.originalDestroy!==true)throw Error('original release ordering unestablished');result.released=true;}
            catch(e){fatal('held-release',errorRecord(e).message);result.cleanupErrors.push({operation:'release',...errorRecord(e)});}
          }
          try{
            const final=await bounded('finalizePage',[page,{passiveTailBudgetMs:5000,pageClosed:result.closed,finishDom:result.closed&&plan.observer!=='host-only',finishHost:true,retainOpenTargets:true}],plan.boundsMs.cleanup);
            result.records=final?.records;
            result.evaluation=checkRecords(result.records,descriptor);
            for(const issue of result.evaluation.failures)fatal(issue.code,issue.detail);
            if(!result.closed&&result.records?.dom?.hostCollectionFinalized===true)fatal('dom-observer','DOM helper was finalized while page closure was unproved');
          }catch(e){fatal('observer-finalization',errorRecord(e).message);result.cleanupErrors.push({operation:'finalize',...errorRecord(e)});}
        }
        await integrity('after-page',descriptor.id);
        if(pending.size)fatal('pending-operation','unclosed operation after page cleanup');
        const finalRetention=await retain(descriptor.id+'-final.json',{...result,artifacts:receipt.artifacts,nativeQualified:false});
        result.finalPersisted=finalRetention.acknowledged;result.finalPersistenceTimely=finalRetention.timely;
        result.canAdvance=result.closed&&result.released&&result.originalPersisted&&result.originalPersistenceTimely&&result.finalPersisted&&result.finalPersistenceTimely&&result.evaluation?.ok===true&&pending.size===0&&receipt.fatalReasons.length===0&&now()<outerDeadline;
        previous=result;
        cleanupWindow=null;
      }
    }
    if(plan.kind==='health'){
      const health=evaluateHealth(receipt.pages.map(p=>p.records),FIXTURE);
      receipt.healthCounts=health.counts;for(const issue of health.failures)fatal(issue.code,issue.detail);
    }
  }catch(e){fatal('caller-exception',errorRecord(e).message);}
  finally{
    cleanupWindow=null;
    try{
      // A finite outer-wrapper containment request is still issued after the
      // page budget expires. It performs no new page/capture work and certifies
      // no process exit, lease cleanup or lock release.
      const teardownWindow=newContainmentWindow('wrapper-teardown-request',false);
      receipt.teardownTiming=teardownWindow.receipt;
      const teardown=await bounded('requestTeardown',[],plan.boundsMs.cleanup,false,teardownWindow);
      receipt.teardown=teardown;
      if(!plain(teardown)||teardown.requested!==true||teardown.processExit!=='NOT_ESTABLISHED'||teardown.lockRelease!=='NOT_ESTABLISHED'||!Array.isArray(teardown.adverseFacts))fatal('wrapper-adverse-fact','teardown request was not retained at its actual evidence level');
      else if(teardown.adverseFacts.length)fatal('wrapper-adverse-fact',teardown.adverseFacts.join(', '));
    }catch(e){fatal('wrapper-teardown-request',errorRecord(e).message);}
  }
  const okay=receipt.pages.length===2&&receipt.pages.every(p=>p.canAdvance&&!p.operationError)&&receipt.fatalReasons.length===0&&pending.size===0;
  receipt.status=okay?'PASS_SOURCE_CONTROL':'FAIL_SOURCE_CONTROL';
  receipt.syntheticCustodyAcknowledged=receipt.pages.every(p=>p.originalPersisted&&p.finalPersisted);
  // Acknowledged memory storage is deliberately not durable private custody.
  const finalReceiptRetention=await retain('caller-final.json',{...receipt,artifactManifest:receipt.artifacts});
  receipt.finalReceiptPersisted=finalReceiptRetention.acknowledged;receipt.finalReceiptTimely=finalReceiptRetention.timely;
  if(!receipt.finalReceiptPersisted||!receipt.finalReceiptTimely||receipt.fatalReasons.length)receipt.status='FAIL_SOURCE_CONTROL';
  return freeze(receipt);
}
module.exports={validatePlan,evaluateHealth,evaluatePage,runHealth,runPair};
