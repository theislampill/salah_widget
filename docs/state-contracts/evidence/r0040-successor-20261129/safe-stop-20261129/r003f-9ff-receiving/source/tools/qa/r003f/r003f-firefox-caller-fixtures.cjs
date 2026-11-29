'use strict';
// Inert test instrument. It never imports Playwright, serves HTTP, creates a
// process, takes a lock, writes a lease, or obtains a native image.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const subject = require('./r003f-firefox-caller-subject.json');
const health = require('./r003f-firefox-health-fixture.json');
const hash = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const copy = x => JSON.parse(JSON.stringify(x));
const canonical = x => Buffer.from(JSON.stringify(x) + '\n');
const shaFile = name => hash(fs.readFileSync(path.join(__dirname, name)));

function planInput(kind = 'health', overrides = {}) {
  const pair = kind === 'health' ? {id:'new-health-pair',observer:'host-only',pages:health.pages.map(p=>p.id)} : subject.pairs[kind === 'dom' ? 1 : 0];
  return {
    schema:'R003F/firefox-caller-plan/1', evidenceKind:'synthetic-source-control',
    kind:kind === 'health' ? 'health' : 'product-pair', pairId:pair.id,
    attemptId:'r003f-new-caller-controls', contextId:pair.id + '-context',
    origin:health.origin, observer:pair.observer, pages:copy(pair.pages),
    automaticRetries:0, scene:kind === 'health' ? 'new-health-fixture' : copy(subject.scene),
    deadlinesMs:copy(subject.deadlinesMs),
    boundsMs:{outer:kind === 'health' ? 90000 : 390000,cleanup:5000},
    collectorLimit:4096,
    sourceBindings:{
      subjectSha256:shaFile('r003f-firefox-caller-subject.json'),
      healthFixtureSha256:shaFile('r003f-firefox-health-fixture.json'),
      sourceManifestSha256:subject.sourceManifestSha256,
      recipeSha256:subject.recipeSha256,
      hostObserverSha256:subject.hostObserverSha256,
      domObserverSha256:subject.domObserverSha256,
      adapterIdentity:'R003F/inert-caller-session/1',
      adapterSha256:shaFile('r003f-firefox-caller-fixtures.cjs')
    }, ...overrides
  };
}
function planFor(api, kind = 'health') {
  const input=planInput(kind), bytes=canonical(input);
  return api.validatePlan(bytes,hash(bytes),copy(input.sourceBindings));
}
function identity(plan,pageId) {
  return {attemptId:plan.attemptId,pairId:plan.pairId,contextId:plan.contextId,pageId};
}
function stream(events=[]) {
  return {startedBeforePage:true,finalized:true,overflow:false,parseLoss:0,cutoff:false,faults:[],events};
}
function expectedRequests(plan,pageId) {
  if(plan.kind==='health') return copy(health.pages.find(p=>p.id===pageId).requests);
  const local=subject.files.filter(f=>f.httpPath).map(f=>({
    url:plan.origin+f.httpPath+(f.path==='real-sky/native-data.js'?'?nativeSkyGeneration=1':''),
    method:'GET',resourceType:f.role==='document'?'document':f.role==='runtime-stylesheet'?'stylesheet':f.role==='held-runtime-asset'?'fetch':'script',
    status:f.role==='held-runtime-asset'?null:200,mime:f.role==='held-runtime-asset'?null:f.mime,
    bytes:f.bytes,sha256:f.sha256,
    routeDisposition:f.role==='held-runtime-asset'?'hold-until-close':'fulfill-local',
    terminal:f.role==='held-runtime-asset'?'requestfailed':'requestfinished'
  }));
  return local.concat([{url:subject.fontUrl,method:'GET',resourceType:'stylesheet',status:null,mime:null,bytes:0,sha256:null,routeDisposition:'abort-declared',terminal:'requestfailed'}]);
}
function ledger(plan,pageId,rows,kind) {
  const events=[], id=identity(plan,pageId);
  const key=kind==='protocolRequests'?'protocol':'public';
  for(let i=0;i<rows.length;i++) {
    const r=rows[i],requestId=key+'-'+(i+1);
    const common={...id,requestId,sessionId:kind==='protocolRequests'?'synthetic-protocol-session':null};
    events.push({...common,ordinal:events.length+1,type:'request',url:r.url,method:r.method,resourceType:r.resourceType,ownerFrame:'main',routeDisposition:r.routeDisposition,redirectFrom:null});
    if(r.status!==null) events.push({...common,ordinal:events.length+1,type:'response',status:r.status,mime:r.mime,sha256:r.sha256,bytes:r.bytes,contentEncoding:null,identityScope:r.resourceType==='document'?'navigation-response-body':'local-serving-body'});
    events.push({...common,ordinal:events.length+1,type:'terminal',event:r.terminal});
  }
  return stream(events);
}
function pageRecords(plan,pageId) {
  const id=identity(plan,pageId), rows=expectedRequests(plan,pageId),fixture=health.pages.find(p=>p.id===pageId);
  const url=fixture?fixture.url:plan.origin+'/index.html';
  const protocol=stream([
    {...id,ordinal:1,type:'commit',sessionId:'synthetic-protocol-session',frameId:'main',url:'about:blank',navigationId:null},
    {...id,ordinal:2,type:'lifecycle',sessionId:'synthetic-protocol-session',frameId:'main',name:'DOMContentLoaded'},
    {...id,ordinal:3,type:'lifecycle',sessionId:'synthetic-protocol-session',frameId:'main',name:'load'},
    {...id,ordinal:4,type:'commit',sessionId:'synthetic-protocol-session',frameId:'main',url:fixture?url:url+plan.scene.fragment,navigationId:'synthetic-navigation-'+pageId},
    {...id,ordinal:5,type:'lifecycle',sessionId:'synthetic-protocol-session',frameId:'main',name:'DOMContentLoaded'},
    {...id,ordinal:6,type:'lifecycle',sessionId:'synthetic-protocol-session',frameId:'main',name:'load'}
  ]);
  const hostRows=rows.filter(r=>r.url.startsWith(plan.origin)&&!r.url.includes('/moon/'));
  const host=ledger(plan,pageId,hostRows,'host');
  for(const e of host.events) {
    e.requestId=e.requestId.replace('public-','server-');
    if(e.type==='terminal')e.event='server-finish';
  }
  const held=stream(rows.filter(r=>r.routeDisposition==='hold-until-close').flatMap((r,i)=>[
    {...id,ordinal:i*2+1,type:'held-open',heldId:'held-'+i,url:r.url,headersSent:false,bytesSent:0},
    {...id,ordinal:i*2+2,type:'held-close',heldId:'held-'+i,url:r.url,afterPageClose:true,afterOriginalRelease:true,headersSent:false,bytesSent:0}
  ]));
  return {
    schema:'R003F/caller-page-records/1',evidenceKind:'synthetic-source-control',identity:id,
    publicRequests:ledger(plan,pageId,rows,'publicRequests'),
    protocolRequests:ledger(plan,pageId,rows,'protocolRequests'),protocol,host,held,
    dom:{enabled:plan.observer!=='host-only',hostCollectionFinalized:plan.observer!=='host-only',bridgeStreamComplete:false,faults:[],overflow:false,events:[]},
    source:{sourceManifestSha256:subject.sourceManifestSha256,files:copy(subject.files),document:{url,sha256:fixture?fixture.documentSha256:subject.files[0].sha256,bytes:rows[0].bytes,mime:'text/html',identityScope:'navigation-response-body'},unchanged:true},
    isolation:{nodeGuardBeforePage:true,proxyBeforePage:true,requestRouteBeforePage:true,webSocketRouteBeforePage:true,serviceWorkers:'block',proxyHits:0,nodeRefusals:0,offLoopbackContinues:0,webSockets:0},
    styles:fixture?copy(fixture.style):{href:plan.origin+'/real-sky/native-sky.css',sha256:subject.files.find(f=>f.role==='runtime-stylesheet').sha256,mime:'text/css',enabled:true,cssomReadable:true,previewPosition:'absolute',refinedPosition:'absolute'},
    markers:fixture?copy(fixture.markers):[],pageErrors:fixture?copy(fixture.pageErrors):[],
    pendingOperations:[],serverBrowserJoin:'NOT_ESTABLISHED',publicProtocolJoin:'NOT_ESTABLISHED'
  };
}
function appendExternal(records,url='https://unexpected.invalid/extra') {
  for(const name of ['publicRequests','protocolRequests']) {
    const s=records[name], common={...records.identity,requestId:'extra-'+name,sessionId:name==='protocolRequests'?'synthetic-protocol-session':null};
    s.events.push({...common,ordinal:s.events.length+1,type:'request',url,method:'GET',resourceType:'fetch',ownerFrame:'main',routeDisposition:'abort-declared',redirectFrom:null});
    s.events.push({...common,ordinal:s.events.length+1,type:'terminal',event:'requestfailed'});
  }
}
function inertSession(plan, hooks={}) {
  let now=1000;const trace=[],pages=[],counts={created:0,navigated:0,captured:0,closed:0,released:0,finalized:0,domFinished:0,teardown:0};
  const ownerSha256=plan.sourceBindings.adapterSha256;
  const current={};
  const outcome=value=>({settled:true,pendingOperations:[],value});
  const session={
    evidenceKind:'synthetic-source-control',binding:copy(plan.sourceBindings),identity:{attemptId:plan.attemptId,pairId:plan.pairId,contextId:plan.contextId},
    now(){return now;},
    async inspectIntegrity(arg){
      trace.push(['integrity',arg.stage,arg.pageId]);
      const value={...session.identity,sourceBindings:copy(plan.sourceBindings),files:copy(subject.files),ownerSha256,ownership:'synthetic-owned-session',guards:{node:true,proxy:true,requestRoute:true,websocketRoute:true,serviceWorkers:'block'},pendingOperations:[]};
      if(hooks.integrity)hooks.integrity(value,arg,counts);
      return outcome(value);
    },
    async createNextPage(permit){
      if(hooks.creation)return hooks.creation(permit,()=>create(),outcome);
      return permit.create(()=>create());
      function create(){
        const pageId=plan.pages[counts.created],page={...identity(plan,pageId),closed:false};
        counts.created++;pages.push(page);trace.push(['create',pageId]);return page;
      }
    },
    async installErrorListeners(page){return operation('listeners',page);},
    async installFixedTime(page,options){return operation('fixed-time',page,options);},
    async installWeather(page,options){return operation('weather',page,options);},
    async installObservers(page,options){return operation('observers',page,options,{host:true,dom:plan.observer!=='host-only',beforeNavigation:true});},
    async navigate(page,options){
      counts.navigated++;
      current[page.pageId]=pageRecords(plan,page.pageId);
      const value=copy(current[page.pageId].source.document);
      if(hooks.document)hooks.document(value,page,counts);
      return operation('navigate',page,options,value);
    },
    async waitForTier(page,options){return operation('tier',page,options);},
    async settle(page,options){return operation('settle',page,options);},
    async capture(page,options){counts.captured++;return operation('capture',page,options,{png:'NOT_OBTAINED_SYNTHETIC',nativeQualified:false});},
    async readHealth(page,options){return operation('health',page,options,{synthetic:true});},
    async failureScreenshot(page,options){return operation('failure-screenshot',page,options,{png:'NOT_OBTAINED_SYNTHETIC'});},
    async terminalRead(page,options){return operation('terminal-read',page,options);},
    async closePage(page){counts.closed++;const r=await operation('close',page);page.closed=true;return {...r,value:{closed:true,pageId:page.pageId}};},
    async releaseHeld(page){counts.released++;return operation('release',page,null,{released:true,afterPageClose:page.closed,originalDestroy:true});},
    async finalizePage(page,options){
      counts.finalized++;if(options.finishDom)counts.domFinished++;
      const records=current[page.pageId]||pageRecords(plan,page.pageId);
      if(hooks.records)hooks.records(records,page,counts);
      return operation('finalize',page,options,{records});
    },
    async requestTeardown(){counts.teardown++;trace.push(['teardown']);const value={requested:true,processExit:'NOT_ESTABLISHED',lockRelease:'NOT_ESTABLISHED',adverseFacts:[]};if(hooks.teardown)hooks.teardown(value);return outcome(value);},
    reportedVerdict:{ok:true},
    trace,pages,counts,records:current,
  };
  async function operation(name,page,options,value={}) {
    trace.push([name,page.pageId,copy(options||{})]);
    const o={name,page,options,counts,trace,advance(ms){now+=ms;},value};
    if(hooks.operation)await hooks.operation(o);
    return outcome(value);
  }
  return session;
}
function memorySink(hooks={}) {
  const retained=new Map(),calls=[];
  return {evidenceKind:'synthetic-memory',retained,calls,
    async persist(name,bytes){
      calls.push(name);if(hooks.persist)await hooks.persist(name,bytes,calls);
      const copy=Buffer.from(bytes);retained.set(name,copy);
      return {stored:true,evidenceKind:'synthetic-memory',name,bytes:copy.length,sha256:hash(copy)};
    }
  };
}
module.exports={hash,copy,canonical,planInput,planFor,inertSession,memorySink,pageRecords,appendExternal,health,subject};
