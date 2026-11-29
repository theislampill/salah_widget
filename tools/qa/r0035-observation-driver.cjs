'use strict';
// One prospectively admitted Linux Chromium scene. No source transformations.
// Routes/proxy are observed controls, not process-wide network isolation. Date alone
// is an advancing fixture; rAF/performance/timers stay native. Screenshot brackets
// do not identify an exact compositor frame or establish perceptual acceptance.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),http=require('node:http');
const assert=require('node:assert/strict');
const ORIGIN='http://127.0.0.1:39235',EPOCH=Date.parse('2026-11-10T19:30:00Z');
const CAPABILITY_SHA='f64d654c76f53b687c269726d4ce651d39a343faf1f7a562c68bb371bb504d4b';
const PNG_DECODER_SHA='9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567';
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const validHash=s=>typeof s==='string'&&/^[a-f0-9]{64}$/.test(s);
const writeNew=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n',{flag:'wx',mode:0o600});
const MIB=1024*1024;
const OBSERVER_BOUNDS=Object.freeze({attempts:512,bodyBytes:32*MIB,totalBytes:256*MIB,commands:2048,
 directWorkers:2,nestedWorkers:4,maxDepth:2,setupMs:5000,bodyMs:30000,
 pageResource:32*MIB,pageTotal:64*MIB,workerResource:64*MIB,workerTotal:96*MIB,
 nestedResource:MIB,nestedTotal:MIB,aggregateBuffers:260*MIB,errors:128,errorChars:4096});
const mime=s=>typeof s==='string'?s.split(';')[0].trim().toLowerCase():null;

// PW identities and every raw proxy attempt share one bound. The auxiliary
// population is the complete join of PW identities, not a third count.
function createRequestLedger(assets){
 const requests=[],proxyBlocked=[],byRequest=new WeakMap();let firstError=null;
 const receipt={schema:'salah-r0035-attempt-ledger/1',limit:OBSERVER_BOUNDS.attempts,methodChars:32,urlChars:8192,
  pwCount:0,proxyCount:0,totalCount:0,proxyRetained:0,overflow:false,truncated:false,errors:[]};
 function fail(error){firstError??=error;const message=String(error.message);
  if(message.length>OBSERVER_BOUNDS.errorChars||receipt.errors.length>=OBSERVER_BOUNDS.errors)receipt.truncated=true;
  if(receipt.errors.length<OBSERVER_BOUNDS.errors)receipt.errors.push(message.slice(0,OBSERVER_BOUNDS.errorChars));return error;}
 function count(kind){
  if(!Number.isSafeInteger(receipt.totalCount+1)){receipt.overflow=true;receipt.truncated=true;throw new Error('attempt count overflow');}
  receipt[kind+'Count']++;receipt.totalCount++;
  if(receipt.totalCount>receipt.limit){receipt.overflow=true;receipt.truncated=true;throw new Error('combined attempt population bound');}
 }
 function strings(method,url){if(typeof method!=='string'||!method.length||method.length>receipt.methodChars||typeof url!=='string'||!url.length||url.length>receipt.urlChars){
  receipt.truncated=true;throw new Error('attempt method/URL string bound');}}
 return{requests,proxyBlocked,receipt,
  rowFor(req){const previous=byRequest.get(req);if(previous){if(previous.rejected)throw previous.rejected;return previous;}
   try{count('pw');const method=req.method(),url=req.url(),requestType=req.resourceType();strings(method,url);
    assert(typeof requestType==='string'&&requestType.length>0&&requestType.length<=32,'PW request type bound');
    const row={id:requests.length,url,method,requestType,seen:false,routed:false,pwTerminals:[],...classifyRequest(url,method,assets)};
    byRequest.set(req,row);requests.push(row);return row;
   }catch(e){byRequest.set(req,{rejected:e});throw fail(e);}},
  recordProxy(method,url){try{count('proxy');strings(method,url);
    const row={method,url,kind:classifyProxy(method,url)};proxyBlocked.push(row);receipt.proxyRetained=proxyBlocked.length;
    assert(row.kind==='fonts-denied','unexpected proxy attempt');return row;
   }catch(e){throw fail(e);}},
  assertHealthy(){if(firstError)throw firstError;
   assert(!receipt.overflow&&!receipt.truncated&&!receipt.errors.length&&receipt.pwCount===requests.length&&receipt.proxyCount===proxyBlocked.length
    &&receipt.proxyRetained===proxyBlocked.length&&receipt.totalCount===requests.length+proxyBlocked.length&&receipt.totalCount<=receipt.limit,'attempt ledger census');}
 };
}
function createRejectingProxy(ledger,onError){
 const record=req=>{try{ledger.recordProxy(req.method,req.url);}catch(e){onError(e);}};
 const proxy=http.createServer((req,res)=>{record(req);try{res.writeHead(403);res.end();}catch(e){onError(e);}});
 proxy.on('connect',(req,socket)=>{record(req);try{socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');}catch(e){onError(e);}});
 return proxy;
}
function observePwTerminals(context,{rowFor,deadline,isClosing,onError,now=()=>performance.now()}){
 const record=(state,req)=>{try{
   const row=rowFor(req),term={state,atHostMs:now(),duringClose:isClosing()};
   if(state==='failed'){const text=req.failure()?.errorText;term.errorText=typeof text==='string'?text.slice(0,OBSERVER_BOUNDS.errorChars):null;
    if(typeof text!=='string'||!text.length||text.length>OBSERVER_BOUNDS.errorChars)term.truncated=true;}
   assert(Array.isArray(row.pwTerminals),'PW terminal ledger required');
   if(row.pwTerminals.length<2)row.pwTerminals.push(term);else row.pwTerminalsTruncated=true;
   assert(row.pwTerminals.length===1&&!row.pwTerminalsTruncated,'duplicate PW terminal');
   assert(row.seen===true&&!term.duringClose&&Number.isFinite(term.atHostMs)&&term.atHostMs>=0&&term.atHostMs<deadline,'late or unobserved PW terminal');
   if(state==='failed'){assert(!term.truncated,'PW terminal diagnostic bound');row.transportFailure=term.errorText;
    assert(['weather-unavailable','radar-unavailable','fonts-denied'].includes(row.kind),'source/prayer PW terminal failed');}
  }catch(e){onError(e);}};
 context.on('requestfinished',req=>record('finished',req));context.on('requestfailed',req=>record('failed',req));
}

function responseDeclaration(row,sources){
 if(row.kind==='source'){const f=sources.get(row.path);assert(f?.role==='asset','declared source asset');return{status:200,mime:f.mime,bytes:f.bytes,sha256:f.sha256,body:f.body};}
 if(row.kind==='prayer-fixture'){
  const data=JSON.parse(sources.get('/tests/r0002-ordinary.json').body),[d,m,y]=row.date.split('-');
  data.date.gregorian={...data.date.gregorian,date:row.date,day:d,month:{number:+m,en:'November'},year:y};data.meta={...data.meta,timezone:'Asia/Riyadh'};
  const body=Buffer.from(JSON.stringify({code:200,status:'OK',data}));return{status:200,mime:'application/json',bytes:body.length,sha256:sha(body),body};
 }
 assert(['weather-unavailable','fonts-denied','radar-unavailable'].includes(row.kind),'unexpected request attempt');
 const body=Buffer.alloc(0);return{status:503,mime:'text/plain',bytes:0,sha256:sha(body),body};
}
function validateObserverSources(sources){
 assert(sources instanceof Map&&sources.size>0&&sources.size<=512,'observer source population bound');let total=0;
 for(const f of sources.values()){assert(Number.isSafeInteger(f.bytes)&&f.bytes>=0&&f.bytes<=OBSERVER_BOUNDS.bodyBytes,'observer source body bound');total+=f.bytes;}
 assert(total<=OBSERVER_BOUNDS.totalBytes,'observer source population byte bound');
}
function decodeObservedBody(result,expectedBytes,receivedBytes){
 assert(Number.isSafeInteger(expectedBytes)&&expectedBytes>=0&&expectedBytes<=OBSERVER_BOUNDS.bodyBytes,'received body bound');
 assert(Number.isSafeInteger(receivedBytes)&&receivedBytes>=0&&receivedBytes+expectedBytes<=OBSERVER_BOUNDS.totalBytes,'received aggregate body bound');
 assert(result&&typeof result.body==='string'&&typeof result.base64Encoded==='boolean','actual body result');let body;
 if(result.base64Encoded){
  // No repeated-group regexp: real 20+ MB binary replies can exhaust its stack.
  assert(result.body.length<=4*Math.ceil(expectedBytes/3)&&result.body.length%4===0&&!/[^A-Za-z0-9+/=]/.test(result.body),'base64 body bound/encoding');
  body=Buffer.from(result.body,'base64');assert(body.toString('base64')===result.body,'noncanonical base64 body');
 }else{assert(result.body.length<=expectedBytes&&Buffer.byteLength(result.body,'utf8')===expectedBytes,'text body byte bound');body=Buffer.from(result.body,'utf8');}
 assert(body.length===expectedBytes,'actual body byte count');return body;
}

// Public CDP only. A page-scoped nonflat transport reaches our own worker sessions;
// it does not change Playwright's sessions. All worker pauses/resumes and buffering
// are diagnostic instrument effects, not native startup-performance evidence.
function createResponseObserver({session,sources,deadline,now=()=>performance.now()}){
 validateObserverSources(sources);assert(Number.isFinite(deadline)&&deadline>now()&&deadline-now()<=300000,'observer whole deadline');
 const assets=new Set([...sources].filter(([,v])=>v.role==='asset').map(([k])=>k));
 const sessions=new Map(),requests=new Map(),urls=new Set(),targets=new Set(),pending=new Map(),jobs=new Set();
 let firstError=null,serial=0,bodyTail=Promise.resolve(),closing=false,terminal=false;
 const receipt={schema:'salah-r0035-response-observer/1',transport:'public-page-cdp-nonflat/1',nativeStartupPerformance:false,
  bounds:{...OBSERVER_BOUNDS},ready:false,complete:false,closed:false,diagnosticTruncated:false,
  sessions:[],commands:[],requests:[],errors:[],receivedBytes:0,pendingCommands:0,pendingBodies:0,pendingSetups:0,
  startedHostMs:now(),readyHostMs:null,closingHostMs:null,closedHostMs:null,joinedCount:0};
 const root={key:'page',parentKey:null,sessionId:null,targetId:null,type:'page',depth:0,waitingForDebugger:false,
  attachedHostMs:now(),networkEnabledAt:null,autoAttachAt:null,resumeSentAt:null,resumeAckAt:null,transportClosed:false};
 sessions.set(root.key,root);receipt.sessions.push(root);
 const responses=new Map();
 function fail(error,s=root,phase='observer'){
  const e=error instanceof Error?error:new Error(String(error));firstError??=e;receipt.complete=false;
  const message=String(e.message);if(message.length>OBSERVER_BOUNDS.errorChars||receipt.errors.length>=OBSERVER_BOUNDS.errors)receipt.diagnosticTruncated=true;
  if(receipt.errors.length<OBSERVER_BOUNDS.errors)receipt.errors.push({sessionKey:s?.key??'unknown',phase,name:e.name,message:message.slice(0,OBSERVER_BOUNDS.errorChars),...(e.code===undefined?{}:{code:e.code}),atHostMs:now()});
  return e;
 }
 function healthy(){if(firstError)throw firstError;assert(!terminal,'observer already terminal');}
 function budget(max){const left=deadline-now();assert(left>0,'observer whole deadline');return Math.min(max,left);}
 function track(p,s,kind){jobs.add(p);receipt[kind]++;
  p.then(()=>{jobs.delete(p);receipt[kind]--;},e=>{fail(e,s,kind);jobs.delete(p);receipt[kind]--;});return p;}
 function id(value,label){assert(typeof value==='string'&&/^[A-Za-z0-9_.-]{1,128}$/.test(value),label+' identity');return value;}
 function send(s,method,params={},max=OBSERVER_BOUNDS.setupMs){
  try{healthy();assert(!s.transportClosed,'session transport closed');assert(receipt.commands.length<OBSERVER_BOUNDS.commands,'observer command bound');
   const commandId=++serial,key=s.key+':'+commandId,started=now(),ms=Math.min(max,deadline-started);assert(ms>0,'observer whole deadline');
   const command={sessionKey:s.key,id:commandId,method,...(['Network.enable','Target.setAutoAttach'].includes(method)?{parameters:{...params}}:{}),
    ...(method==='Network.getResponseBody'?{requestId:params.requestId}:{}),startedHostMs:started,deadlineHostMs:started+ms,status:'pending'};
   receipt.commands.push(command);
   const result=new Promise((resolve,reject)=>{
    const settle=(error,value,replyObserved=false)=>{
     const observed=now();if(replyObserved){command.replyObservedHostMs=observed;command.replyKind=error?'error':'result';}
     if(!pending.has(key)){if(replyObserved){command.lateAcknowledgement=true;fail(error??new Error('acknowledgement after command settled'),s,method);}return;}
     clearTimeout(timer);pending.delete(key);receipt.pendingCommands=pending.size;command.finishedHostMs=observed;
     // A callback can beat its delayed timer after the deadline. Check the
     // monotonic predicate here, for root, outer-envelope and inner replies.
     if(replyObserved&&(observed>=command.deadlineHostMs||observed>=deadline)){
      command.lateAcknowledgement=true;
      if(!error)error=new Error('late command acknowledgement after deadline '+method);
     }
     command.status=error?'error':'ack';
     if(error){command.message=String(error.message).slice(0,OBSERVER_BOUNDS.errorChars);fail(error,s,method);reject(error);}else resolve(value);};
    const timer=setTimeout(()=>settle(new Error('observer command timeout '+method)),ms);
    pending.set(key,{sessionKey:s.key,settle});receipt.pendingCommands=pending.size;
    if(s.depth===0)Promise.resolve().then(()=>session.send(method,params)).then(value=>settle(null,value,true),e=>settle(e,undefined,true));
   });
   if(s.depth===0)return result;
   // An outer Target.sendMessageToTarget ACK only proves delivery of the envelope.
   // Both that ACK and the exact inner response are required before continuation.
   const outer=send(sessions.get(s.parentKey),'Target.sendMessageToTarget',{sessionId:s.sessionId,message:JSON.stringify({id:commandId,method,params})});
   outer.catch(e=>pending.get(key)?.settle(e));return Promise.all([outer,result]).then(([,value])=>value);
  }catch(e){fail(e,s,method);return Promise.reject(e);}
 }
 function bufferSettings(s){return s.depth===0?{maxResourceBufferSize:OBSERVER_BOUNDS.pageResource,maxTotalBufferSize:OBSERVER_BOUNDS.pageTotal}
  :s.depth===1?{maxResourceBufferSize:OBSERVER_BOUNDS.workerResource,maxTotalBufferSize:OBSERVER_BOUNDS.workerTotal}
  :{maxResourceBufferSize:OBSERVER_BOUNDS.nestedResource,maxTotalBufferSize:OBSERVER_BOUNDS.nestedTotal};}
 async function configure(s){
  s.buffers=bufferSettings(s);await send(s,'Network.enable',s.buffers);s.networkEnabledAt=now();healthy();
  await send(s,'Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:true,flatten:false});s.autoAttachAt=now();healthy();
  if(s.depth){s.resumeSentAt=now();await send(s,'Runtime.runIfWaitingForDebugger');s.resumeAckAt=now();}
 }
 function closeSession(s,why){
  const affected=[...sessions.values()].filter(v=>v.key===s.key||v.key.startsWith(s.key+'/'));
  for(const v of affected){v.transportClosed=true;v.closedBy=why;v.closedHostMs=now();}
  for(const p of [...pending.values()])if(affected.some(v=>v.key===p.sessionKey))p.settle(new Error('session detached with pending command'));
  if(!closing||receipt.requests.some(r=>affected.some(v=>v.key===r.sessionKey)&&!r.verified))fail(new Error('target detached before complete receiving'),s,'detach');
 }
 function attached(parent,e){
  assert(!closing,'late worker attachment during closing');id(e.sessionId,'session');id(e.targetInfo?.targetId,'target');
  assert(e.targetInfo.type==='worker'&&e.waitingForDebugger===true,'new worker must be attached while paused');
  const depth=parent.depth+1,key=parent.key+'/'+e.sessionId;
  assert(depth<=OBSERVER_BOUNDS.maxDepth,'worker depth bound');
  assert(!sessions.has(key)&&!targets.has(e.targetInfo.targetId),'duplicate target/session identity');
  assert(receipt.sessions.filter(s=>s.depth===depth).length<(depth===1?OBSERVER_BOUNDS.directWorkers:OBSERVER_BOUNDS.nestedWorkers),'worker target population bound');
  assert(parent.networkEnabledAt!==null&&parent.autoAttachAt!==null&&!parent.transportClosed,'unconfigured parent session');
  assert(typeof e.targetInfo.url==='string'&&e.targetInfo.url.length<=4096&&e.targetInfo.url.startsWith('blob:'+ORIGIN+'/'),'unexpected worker source target');
  const s={key,parentKey:parent.key,sessionId:e.sessionId,targetId:e.targetInfo.targetId,type:'worker',depth,waitingForDebugger:true,
   attachedHostMs:now(),networkEnabledAt:null,autoAttachAt:null,resumeSentAt:null,resumeAckAt:null,transportClosed:false};
  sessions.set(key,s);targets.add(s.targetId);receipt.sessions.push(s);track(configure(s),s,'pendingSetups');
 }
 function request(s,e){
  assert(receipt.requests.length<OBSERVER_BOUNDS.attempts,'observer attempt bound');
  id(e.requestId,'request');assert(e.request&&typeof e.request.url==='string'&&e.request.url.length<=8192,'request URL bound');
  const key=s.key+':'+e.requestId,row={key,sessionKey:s.key,targetId:s.targetId,requestId:e.requestId,url:e.request.url,method:e.request.method,
   requestType:typeof e.type==='string'?e.type.toLowerCase():null,...classifyRequest(e.request.url,e.request.method,assets),startedHostMs:now(),verified:false};
  receipt.requests.push(row);
  assert(!closing,'late request during closing');assert(!e.redirectResponse,'redirect request is outside fixed probe');
  assert(!requests.has(key)&&!urls.has(row.url),'duplicate/ambiguous auxiliary request URL or identity');
  requests.set(key,row);urls.add(row.url);
  assert(s.networkEnabledAt!==null&&s.autoAttachAt!==null&&(s.depth===0?receipt.ready:s.resumeSentAt!==null),'request escaped session setup');
  assert(row.kind!=='unexpected','unexpected auxiliary request attempt');assert(row.requestType&&row.requestType.length<=32,'request type');
  const spec=responseDeclaration(row,sources);assert(spec.bytes<=OBSERVER_BOUNDS.bodyBytes,'declared received body bound');
  row.expected={status:spec.status,mime:spec.mime,bytes:spec.bytes,sha256:spec.sha256};
 }
 function existing(s,e){const row=requests.get(s.key+':'+e.requestId);assert(row,'response/completion without same-session request');return row;}
 function response(s,e){
  const row=existing(s,e),r=e.response;assert(!row.responseReceived,'duplicate response metadata');
  assert(r&&r.url===row.url&&e.type?.toLowerCase()===row.requestType,'actual response request metadata');
  const entries=Object.entries(r.headers??{}).filter(([k])=>k.toLowerCase()==='content-type');assert(entries.length===1,'actual response MIME header population');
  const contentType=entries[0][1];assert(typeof contentType==='string'&&contentType.length<=4096,'actual response MIME header bound');
  Object.assign(row,{responseReceived:true,status:r.status,contentType,mimeType:r.mimeType});
  assert(row.status===row.expected.status,'actual response status');
  assert(mime(contentType)===row.expected.mime&&mime(r.mimeType)===row.expected.mime,'actual response MIME');
 }
 function completion(s,e,failed){
  const row=existing(s,e);assert(!row.transportState,'duplicate request completion');
  row.transportState=failed?'failed':'finished';row.completedHostMs=now();
  if(failed){assert(typeof e.errorText==='string'&&e.errorText.length<=4096,'transport diagnostic bound');row.transportFailure=e.errorText;}
  assert(row.responseReceived,'completion without actual response metadata');
  assert(!failed||(row.expected.status===503&&row.expected.bytes===0),'source/prayer transport failure');
  const bodyJob=bodyTail.then(async()=>{healthy();row.bodyStartedHostMs=now();
   const result=await send(s,'Network.getResponseBody',{requestId:row.requestId},OBSERVER_BOUNDS.bodyMs);
   const body=decodeObservedBody(result,row.expected.bytes,receipt.receivedBytes),hash=sha(body);
   assert(hash===row.expected.sha256,'actual received body hash');
   if(row.kind==='source')verifyResponse(row.path,row.status,row.contentType,body,sources.get(row.path));
   Object.assign(row,{bytes:body.length,responseSha256:hash,...(row.kind==='source'?{sourceSha256:sources.get(row.path).sha256}:{}),verified:true,bodyFinishedHostMs:now()});
   receipt.receivedBytes+=body.length;
  });bodyTail=bodyJob;track(bodyJob,s,'pendingBodies');
 }
 function handle(s,method,e){
  try{
   if(method==='Target.receivedMessageFromTarget'){
    const child=sessions.get(s.key+'/'+e.sessionId);assert(child&&!child.transportClosed,'message from unknown/closed child session');
    assert(typeof e.message==='string'&&e.message.length<=2*OBSERVER_BOUNDS.bodyBytes+65536,'CDP message bound');const m=JSON.parse(e.message);
    if(Object.hasOwn(m,'id')){
     assert(Number.isSafeInteger(m.id),'command acknowledgement identity');const p=pending.get(child.key+':'+m.id);assert(p,'unknown/duplicate command acknowledgement');
     if(m.error){const error=Object.assign(new Error(String(m.error.message)),{code:m.error.code});p.settle(error,undefined,true);}
     else{assert(Object.hasOwn(m,'result'),'missing command result');p.settle(null,m.result,true);}
    }else{assert(typeof m.method==='string','child protocol event');handle(child,m.method,m.params??{});}
   }else if(method==='Target.attachedToTarget')attached(s,e);
   else if(method==='Target.detachedFromTarget'){const child=sessions.get(s.key+'/'+e.sessionId);assert(child,'unknown detached session');closeSession(child,'target-detached');}
   else if(method==='Network.requestWillBeSent')request(s,e);
   else if(method==='Network.responseReceived')response(s,e);
   else if(method==='Network.loadingFinished')completion(s,e,false);
   else if(method==='Network.loadingFailed')completion(s,e,true);
   else if(method==='Network.webSocketCreated'||method==='Network.webTransportCreated')throw new Error('unexpected network transport attempt');
  }catch(error){fail(error,s,method);}
 }
 for(const method of ['Target.receivedMessageFromTarget','Target.attachedToTarget','Target.detachedFromTarget','Network.requestWillBeSent','Network.responseReceived','Network.loadingFinished','Network.loadingFailed','Network.webSocketCreated','Network.webTransportCreated'])session.on(method,e=>handle(root,method,e));
 session.on('close',()=>{closeSession(root,'page-session-close');receipt.closed=true;receipt.closedHostMs=now();});
 function reconcile(rows,final=false){
  assert(Array.isArray(rows)&&rows.length<=OBSERVER_BOUNDS.attempts,'PW attempt population bound');const seen=new Set();let joined=0;
  for(const r of rows){assert(!seen.has(r.url),'duplicate/ambiguous PW request URL');seen.add(r.url);
   const candidates=receipt.requests.filter(a=>a.url===r.url);assert(candidates.length<=1,'ambiguous auxiliary URL population');const a=candidates[0];
   if(!a||!a.verified||!r.pwResponse||!r.seen||!r.routed){if(final)throw new Error('incomplete PW/auxiliary join');continue;}
   const terms=r.pwTerminals;
   if(!terms||terms.length===0){if(final)throw new Error('missing explicit PW terminal');continue;}
   assert(Array.isArray(terms)&&terms.length===1&&!Object.hasOwn(r,'pwTerminalsTruncated'),'duplicate or truncated PW terminal');
   const term=terms[0];assert(term&&['finished','failed'].includes(term.state)&&term.duringClose===false
    &&Number.isFinite(term.atHostMs)&&term.atHostMs>=receipt.readyHostMs&&term.atHostMs<=now()&&term.atHostMs<deadline
    &&(!closing||term.atHostMs<=receipt.closingHostMs),'late or invalid PW terminal');
   assert(term.state===a.transportState,'PW terminal transport state agreement');
   if(term.state==='failed')assert(!term.truncated&&typeof term.errorText==='string'&&term.errorText.length>0&&term.errorText.length<=OBSERVER_BOUNDS.errorChars
    &&term.errorText===r.transportFailure&&term.errorText===a.transportFailure,'PW terminal transport error agreement');
   else assert(!Object.hasOwn(term,'errorText')&&!Object.hasOwn(term,'truncated')&&!Object.hasOwn(r,'transportFailure')&&!Object.hasOwn(a,'transportFailure'),'PW finished terminal contradiction');
   assert(r.id===rows.indexOf(r)&&r.method===a.method&&r.requestType===a.requestType&&r.kind===a.kind&&r.path===a.path,'PW/auxiliary request metadata');
   assert(r.pwResponse.status===a.status&&mime(r.pwResponse.contentType)===mime(a.contentType),'PW/auxiliary response metadata/status');
   assert(r.fulfilledBytes===a.bytes&&r.fulfilledSha256===a.responseSha256,'fulfillment/received body identity join');
   r.auxiliary={sessionKey:a.sessionKey,targetId:a.targetId,requestId:a.requestId};r.verified=true;r.status=a.status;r.contentType=a.contentType;r.responseSha256=a.responseSha256;
   a.joinedPwId=r.id;joined++;
   if(a.kind==='source'){r.response={path:a.path,sourceSha256:a.sourceSha256,responseSha256:a.responseSha256,status:a.status,contentType:a.contentType};responses.set(a.path,r.response);}
  }
  receipt.joinedCount=joined;
  const complete=joined===rows.length&&joined===receipt.requests.length&&receipt.requests.every(r=>r.verified);
  if(final)assert(complete,'orphan or incomplete request population join');return complete;
 }
 async function drain(rows){
  for(;;){healthy();if(jobs.size)await Promise.allSettled([...jobs]);healthy();
   if(reconcile(rows)&&pending.size===0&&jobs.size===0)return responses;
   await new Promise(resolve=>setTimeout(resolve,Math.min(10,budget(OBSERVER_BOUNDS.bodyMs))));}
 }
 return{receipt,responses,
  async start(){try{const info=await send(root,'Target.getTargetInfo');assert(info?.targetInfo?.type==='page'&&info.targetInfo.url==='about:blank','observer must attach to sole blank page');
    root.targetId=id(info.targetInfo.targetId,'page target');targets.add(root.targetId);await configure(root);healthy();receipt.ready=true;receipt.readyHostMs=now();
   }catch(e){throw fail(e,root,'start');}},
  drain,
  beginClose(){if(closing)return;closing=true;receipt.closingHostMs=now();if(pending.size||jobs.size)fail(new Error('closing with pending observer receiving'),root,'close');},
  async finishClose(rows){if(jobs.size)await Promise.allSettled([...jobs]);
   try{healthy();assert(closing&&receipt.closed&&receipt.sessions.every(s=>s.transportClosed),'observer transport close unproved');
    assert(!pending.size&&!jobs.size&&!receipt.pendingBodies&&!receipt.pendingSetups,'pending observer terminal work');reconcile(rows,true);
    assert(receipt.ready&&!receipt.diagnosticTruncated&&receipt.errors.length===0,'observer terminal evidence');receipt.complete=true;return receipt;
   }catch(e){throw fail(e,root,'terminal');}finally{terminal=true;}}
 };
}

function decodeCapture(png,decoderPath,expectedSha){
 assert(expectedSha===PNG_DECODER_SHA,'reviewed PNG decoder identity required');
 assert(path.isAbsolute(decoderPath)&&fs.realpathSync(decoderPath)===decoderPath&&fs.statSync(decoderPath).isFile(),'explicit canonical PNG decoder path');
 assert(sha(fs.readFileSync(decoderPath))===expectedSha,'actual PNG decoder identity');
 // Decode the original Buffer: no colour conversion, alpha flattening or resampling.
 const {decodePng8}=require(decoderPath),{data,...metadata}=decodePng8(png,{maxPixels:325*530,requireOpaque:false});
 assert(metadata.width===325&&metadata.height===530&&Buffer.isBuffer(data)&&data.length===689000,'decoded PNG dimensions/data');
 assert(metadata.pngSha256===sha(png)&&metadata.rgbaSha256===sha(data)&&metadata.rgbaBytes===data.length,'decoded PNG/RGBA identities');
 return{data,receipt:{schema:'salah-r0035-png-decoding/1',...metadata,decoderPath,decoderSha256:expectedSha,requireOpaque:false}};
}

function loadSources(root,manifest){
 assert(path.isAbsolute(root)&&fs.realpathSync(root)===root,'source root must be canonical absolute path');
 assert(manifest?.schema==='salah-r0035-source-manifest/1'&&Array.isArray(manifest.files)&&manifest.files.length>0&&manifest.files.length<=512,'source manifest');
 const files=new Map();let total=0;
 for(const f of manifest.files){
  assert(f&&typeof f.path==='string'&&/^[A-Za-z0-9_-][A-Za-z0-9._/-]*$/.test(f.path)&&!f.path.split('/').some(x=>!x||x==='.'||x==='..')&&!files.has('/'+f.path),'source path');
  assert(Number.isSafeInteger(f.bytes)&&f.bytes>=0&&f.bytes<=128*1024*1024&&validHash(f.sha256)&&typeof f.mime==='string'&&/^[a-z-]+\/[a-z0-9.+-]+$/.test(f.mime)&&['asset','prayer-fixture'].includes(f.role),'source identity declaration');
  let p=root;for(const part of f.path.split('/')){p=path.join(p,part);assert(!fs.lstatSync(p).isSymbolicLink(),'source symlink');}
  assert(fs.statSync(p).isFile(),'source must be a regular file');const body=fs.readFileSync(p);
  assert(body.length===f.bytes&&sha(body)===f.sha256,'source identity '+f.path);total+=body.length;assert(total<=256*1024*1024,'source population exceeds bound');
  files.set('/'+f.path,{...f,body});
 }
 return files;
}
function classifyRequest(raw,method,assets){
 let u;try{u=new URL(raw);}catch{return{kind:'unexpected'};}
 if(method!=='GET'||u.username||u.password||u.hash)return{kind:'unexpected'};
 // native-assets.mjs starts its loader serial at zero, then first retry() is 1.
 // This acquisition serial is separate from the native scene generation zero.
 if(u.origin===ORIGIN){const queryAllowed=!u.search||(u.pathname==='/real-sky/native-data.js'&&u.search==='?nativeSkyGeneration=1');
  return queryAllowed&&assets.has(u.pathname)?{kind:'source',path:u.pathname}:{kind:'unexpected'};}
 if(u.protocol!=='https:'||u.port)return{kind:'unexpected'};
 if(u.hostname==='api.aladhan.com'&&/^\/v1\/timings\/(09|10|11)-11-2026$/.test(u.pathname)
   &&[...u.searchParams.keys()].sort().join(',')==='latitude,longitude,method,school'
   &&u.searchParams.get('latitude')==='24.47'&&u.searchParams.get('longitude')==='39.61'
   &&u.searchParams.get('method')==='4'&&u.searchParams.get('school')==='0')return{kind:'prayer-fixture',date:u.pathname.split('/').pop()};
 if(u.hostname==='api.open-meteo.com'&&u.pathname==='/v1/forecast'
   &&u.searchParams.get('latitude')==='24.47'&&u.searchParams.get('longitude')==='39.61')return{kind:'weather-unavailable'};
 if((u.hostname==='fonts.googleapis.com'&&u.pathname==='/css2')||(u.hostname==='fonts.gstatic.com'&&u.pathname.startsWith('/s/')))return{kind:'fonts-denied'};
 if(u.hostname==='api.rainviewer.com'&&u.pathname==='/public/weather-maps.json'&&!u.search)return{kind:'radar-unavailable'};
 return{kind:'unexpected'};
}
function verifyResponse(p,status,contentType,body,asset){
 assert(asset&&status===200,'actual response status '+p);
 assert(typeof contentType==='string'&&contentType.split(';')[0].trim().toLowerCase()===asset.mime,'actual response MIME '+p);
 assert(Buffer.isBuffer(body)&&sha(body)===asset.sha256,'actual response body '+p);
 return{path:p,sourceSha256:asset.sha256,responseSha256:sha(body),status,contentType};
}
function verifyFixtureResponse(row,status,mime,body){
 const prayer=row.kind==='prayer-fixture';assert(status===(prayer?200:503),'fixture response status');
 assert(typeof mime==='string'&&mime.split(';')[0].trim().toLowerCase()===(prayer?'application/json':'text/plain'),'fixture response MIME');
 assert(sha(body)===row.fulfilledSha256,'fixture response body');return true;
}
function classifyProxy(method,url){return method==='CONNECT'&&/^(fonts\.googleapis\.com|fonts\.gstatic\.com):443$/.test(url)?'fonts-denied':'unexpected';}
function validateAttempts(rows){
 for(const r of rows){assert(r.kind!=='unexpected','unexpected request attempt, including aborted transport');
  assert(r.seen===true&&r.routed===true,'request/route join incomplete');
  assert(r.verified===true,'actual selected response unverified');}
 return true;
}
function validateOwner(text,parent,expected){
 const m=/^R0040 [^\r\n]+ \/ PID (\d+) \/ [^\r\n]+\n$/.exec(text);
 assert(m&&Number(m[1])===parent&&sha(text)===expected,'shared owner identity');return true;
}
function admitReadiness(x){return!!(x&&x.cssEnabled===true&&x.cssRules>0&&x.cardWidth===325&&x.cardHeight===530
 &&x.cardPosition==='relative'&&x.canvasWidth===323&&x.canvasHeight===528&&x.canvasPosition==='absolute'&&x.composed===true&&x.ready===true);}
function readReadiness(){
 const c=document.querySelector('.c'),v=document.querySelector('.real-sky-canvas');
 const link=[...document.querySelectorAll('link[rel="stylesheet"]')].find(e=>new URL(e.href).pathname==='/real-sky/native-sky.css');
 let cssRules=0;if(link?.sheet&&!link.disabled&&!link.sheet.disabled)cssRules=link.sheet.cssRules.length;
 const b=c?.getBoundingClientRect(),r=v?.getBoundingClientRect(),state=window.realSkyState?.();
 return{cssEnabled:!!link?.sheet&&!link.disabled&&!link.sheet.disabled,cssRules,
  cardWidth:b?.width,cardHeight:b?.height,cardPosition:c?getComputedStyle(c).position:null,
  canvasWidth:r?.width,canvasHeight:r?.height,canvasPosition:v?getComputedStyle(v).position:null,
  composed:!!c?.classList.contains('real-sky-composed'),ready:state?.status==='ready'&&state?.physical===true};
}
function installDateOnly({epoch}){
 const NativeDate=Date,start=NativeDate.now(),now=()=>epoch+NativeDate.now()-start;
 function FixtureDate(...args){if(!new.target)return new NativeDate(now()).toString();return Reflect.construct(NativeDate,args.length?args:[now()],new.target);}
 Object.setPrototypeOf(FixtureDate,NativeDate);FixtureDate.prototype=NativeDate.prototype;
 Object.defineProperty(FixtureDate,'now',{value:now});globalThis.Date=FixtureDate;
}
function validatePlan(plan,sources){
 const s=plan?.scenario,base='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh&qa=1&units=c';
 assert(plan?.schema==='salah-r0035-observation-plan/1'&&s,'plan schema');
 assert(s.sceneIdentity==='24.47|39.61|Asia/Riyadh|wall'&&s.generation===0,'fixed startup identity');
 assert(s.config?.lat===24.47&&s.config.lon===39.61&&s.config.tz==='Asia/Riyadh'&&s.config.method==='4'&&s.config.units==='c','fixed scene configuration');
 assert(s.motion?.timeScale===1&&typeof s.motion.reducedMotion==='boolean'&&typeof s.motion.motionFull==='boolean','ordinary advancing fixture');
 assert(s.hash===base+(s.motion.motionFull?'&motion=full':''),'fixed scene fragment');
 assert(s.utcRange?.[0]===EPOCH&&s.utcRange[1]>EPOCH&&s.utcRange[1]<=EPOCH+300000,'fixed Date window');
 assert(['code','cloud','temp','rh','vis','wind'].every(k=>s.wx?.[k]===null),'weather unavailable declaration');
 assert(Number.isInteger(plan.captureCount)&&plan.captureCount>=1&&plan.captureCount<=60
  &&Number.isFinite(plan.maxCaptureMs)&&plan.maxCaptureMs>0&&plan.maxCaptureMs<=30000,'capture bounds');
 assert(Number.isFinite(plan.captureIntervalMs)&&plan.captureIntervalMs>=50&&plan.captureIntervalMs<=2000,'capture interval');
 assert(Number.isFinite(plan.readinessMs)&&plan.readinessMs>=100&&plan.readinessMs<=120000,'readiness bound');
 assert(Array.isArray(plan.resources)&&plan.resources.length>=2&&plan.resources.length<=128,'required resource subset');
 for(const r of plan.resources){const f=sources.get(r.path);assert(f?.role==='asset'&&r.sha256===f.sha256&&r.mime===f.mime,'required resource not bound to full manifest');}
 assert(plan.resources.some(r=>r.path==='/index.html'&&r.mime==='text/html')&&plan.resources.some(r=>r.path==='/real-sky/native-sky.css'&&r.mime==='text/css'),'required entry/CSS');
 assert(sources.get('/tests/r0002-ordinary.json')?.role==='prayer-fixture','ordinary prayer fixture is required');
}
function verifyInputs(cfg){
 for(const f of cfg.inputFiles){assert(path.isAbsolute(f.path)&&fs.realpathSync(f.path)===f.path&&fs.statSync(f.path).isFile(),'input path');const b=fs.readFileSync(f.path);assert(b.length===f.bytes&&sha(b)===f.sha256,'input identity '+f.path);}
 assert(fs.realpathSync(process.execPath)===cfg.paths.node,'Node executable identity');
 assert(cfg.inputs.capability===CAPABILITY_SHA,'reviewed capability helper identity');
 assert(cfg.inputs.png_decoder===PNG_DECODER_SHA,'reviewed PNG decoder identity');
 assert(sha(fs.readFileSync(__filename))===cfg.inputs.driver,'driver identity');
}

async function run(cfg){
 const start=performance.now(),deadline=start+cfg.remainingSeconds*1000;
 const budget=max=>{const left=deadline-performance.now();assert(left>0,'whole driver deadline');return Math.max(1,Math.min(max,left));};
 verifyInputs(cfg);assert(!fs.existsSync(cfg.childOut),'fresh driver output required');
 const plan=JSON.parse(fs.readFileSync(cfg.paths.plan)),manifest=JSON.parse(fs.readFileSync(cfg.paths.manifest));
 const sources=loadSources(cfg.paths.source_root,manifest);validatePlan(plan,sources);validateObserverSources(sources);
 const ownerText=fs.readFileSync(cfg.ownerFile,'utf8');validateOwner(ownerText,process.ppid,cfg.ownerSha256);
 const capability=require(cfg.paths.capability_source);
 const admitted=capability.admit({out:cfg.childOut,executable:cfg.paths.executable,expectedExecutableSha256:cfg.inputs.executable,playwrightRoot:cfg.paths.playwright_root,ownerFile:cfg.ownerFile});
 assert(path.dirname(require.resolve('playwright-core/package.json',{paths:[cfg.paths.playwright_root]}))===cfg.paths.playwright_core_root,'explicit Playwright core resolution');
 const {chromium}=require(cfg.paths.playwright_root),core=require(cfg.paths.core);
 assert(typeof core.admitObservation==='function'&&typeof core.evaluatePageObservation==='function','observation core interface');
 fs.mkdirSync(cfg.childOut,{mode:0o700});
 const pending=new Set(),responses=new Map();let asyncFailure=null,observer,closing=false;
 const assets=new Set([...sources].filter(([,v])=>v.role==='asset').map(([k])=>k));
 const attempts=createRequestLedger(assets),rows=attempts.requests,rowFor=attempts.rowFor;
 const report={schema:'salah-r0035-observation-driver/1',runId:cfg.runId,inputs:cfg.inputs,sourceSnapshot:cfg.sourceSnapshot,
  ownerSha256:admitted.ownerSha256,ownerFile:cfg.ownerFile,supervisorPid:process.ppid,startedUtc:new Date().toISOString(),
  scope:'Passive brackets after diagnostic CDP attachment, worker suspension/resume and buffering; Date-only fixture; no native startup-performance, exact publication, acceptance, perception or process-wide network claim',
  declaredFixtures:{prayer:'tests/r0002-ordinary.json; requested Gregorian day and Asia/Riyadh substituted',weather:'503 unavailable',radar:'503 unavailable',fonts:'503 denied; system fonts'},
  coreResourceScope:'predeclared required subset; full requested source population independently verified',requests:rows,
  proxyBlocked:attempts.proxyBlocked,attemptLedger:attempts.receipt,completed:false};
 const track=promise=>{pending.add(promise);promise.catch(e=>{asyncFailure??=e;}).finally(()=>pending.delete(promise));};
 const event=fn=>(...args)=>{try{fn(...args);}catch(e){asyncFailure??=e;}};
 const drain=async()=>{
  if(asyncFailure)throw asyncFailure;attempts.assertHealthy();assert(observer,'response observer absent');
  if(pending.size)await Promise.all([...pending]);
  const actual=await observer.drain(rows);for(const [p,r]of actual)responses.set(p,r);
  if(asyncFailure)throw asyncFailure;attempts.assertHealthy();validateAttempts(rows);
 };
 const proxy=createRejectingProxy(attempts,e=>{asyncFailure??=e;});
 let server,browser,context,child,lease;
 try{
  await new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(0,'127.0.0.1',resolve);});
  server=await chromium.launchServer({executablePath:cfg.paths.executable,headless:true,host:'127.0.0.1',timeout:budget(15000),
   proxy:{server:'http://127.0.0.1:'+proxy.address().port,bypass:'<-loopback>'},
   args:['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost','--disable-background-networking','--dns-prefetch-disable','--no-pings','--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--webrtc-ip-handling-policy=disable_non_proxied_udp','--disable-component-update','--disable-domain-reliability','--disable-sync','--disable-features=NetworkPrediction,OptimizationHints,MediaRouter']});
  child=server.process();report.browserPid=child.pid;report.browserProcessIdentity=capability.processIdentity(child.pid);report.launchArgv=child.spawnargs;
  lease={schema:'r0040-portable-capability-lease/1',runId:cfg.runId,browserPid:child.pid,browserProcessIdentity:report.browserProcessIdentity,
   supervisorPid:process.ppid,ownerSha256:admitted.ownerSha256,released:false};writeNew(path.join(cfg.childOut,'lease.json'),lease);
  browser=await chromium.connect(server.wsEndpoint(),{timeout:budget(10000)});report.browserVersion=browser.version();
  context=await browser.newContext({viewport:{width:420,height:640},deviceScaleFactor:1,timezoneId:'Asia/Riyadh',locale:'en-US',
   reducedMotion:plan.scenario.motion.reducedMotion?'reduce':'no-preference',serviceWorkers:'block',permissions:[]});
  context.on('request',event(req=>{rowFor(req).seen=true;}));
  observePwTerminals(context,{rowFor,deadline,isClosing:()=>closing,onError:e=>{asyncFailure??=e;}});
  // PW supplies an independent attempt/route/metadata population. Its body()
  // path can evict worker bodies or return a fulfillment override for 503.
  // Original response bytes are received only by our own CDP session ledger.
  context.on('response',event(res=>{const row=rowFor(res.request());assert(!row.pwResponse,'duplicate PW response');row.pwResponse={status:res.status(),contentType:res.headers()['content-type']??null};}));
  await context.route('**/*',route=>{const work=(async()=>{try{const r=rowFor(route.request());r.routed=true;
    if(r.kind==='unexpected'){r.aborted=true;asyncFailure??=new Error('unexpected request attempt '+r.url);await route.abort('blockedbyclient');return;}
    const spec=responseDeclaration(r,sources);r.fulfilledSha256=spec.sha256;r.fulfilledBytes=spec.bytes;
    await route.fulfill({status:spec.status,contentType:spec.mime,headers:r.kind==='source'?{'cache-control':'no-store'}:{'Access-Control-Allow-Origin':'*'},body:spec.body});
   }catch(e){asyncFailure??=e;throw e;}})();track(work);return work;});
  await context.addInitScript(installDateOnly,{epoch:EPOCH});
  let pageCount=0;context.on('page',()=>{if(++pageCount>1)asyncFailure??=new Error('unexpected additional page');});
  const page=await context.newPage();page.on('pageerror',e=>{asyncFailure??=e;});
  observer=createResponseObserver({session:await context.newCDPSession(page),sources,deadline});report.observer=observer.receipt;
  await observer.start();
  await page.goto(ORIGIN+'/index.html'+plan.scenario.hash,{waitUntil:'load',timeout:budget(45000)});
  await drain();for(const p of ['/index.html','/real-sky/native-sky.css'])assert(responses.has(p),'actual required response missing '+p);
  // No catch-and-continue: readiness timeout invalidates the entire invocation.
  const until=performance.now()+Math.min(budget(plan.readinessMs),plan.readinessMs);let readiness;
  do{readiness=await page.evaluate(readReadiness);if(admitReadiness(readiness))break;
   assert(performance.now()<until,'styled composed readiness timeout');await new Promise(r=>setTimeout(r,Math.min(100,budget(100))));}while(true);
  report.readiness=readiness;
  const observation={schema:'salah-r0035-observation/1',scenarioId:plan.scenario.id,resources:[],captures:[]};report.observation=observation;
  for(let i=0;i<plan.captureCount;i++){
   await drain();assert(admitReadiness(await page.evaluate(readReadiness)),'styled composed readiness changed');
   const beforeHostMs=performance.now(),before=await page.evaluate(core.evaluatePageObservation),startMs=performance.now();
   const png=await page.locator('.c').screenshot({type:'png',timeout:budget(plan.maxCaptureMs),animations:'allow'}),endMs=performance.now();
   const after=await page.evaluate(core.evaluatePageObservation),afterHostMs=performance.now(),filename=`frame-${String(i).padStart(3,'0')}.png`;
   const decoded=decodeCapture(png,cfg.paths.png_decoder,cfg.inputs.png_decoder),rgbaFilename=filename.replace(/\.png$/,'.rgba');
   fs.writeFileSync(path.join(cfg.childOut,filename),png,{flag:'wx',mode:0o600});
   fs.writeFileSync(path.join(cfg.childOut,rgbaFilename),decoded.data,{flag:'wx',mode:0o600});
   observation.captures.push({index:i,beforeHostMs,startMs,endMs,afterHostMs,before,after,
    png:{filename,sha256:sha(png),width:decoded.receipt.width,height:decoded.receipt.height,decoding:{...decoded.receipt,rgbaFilename}}});
   if(i+1<plan.captureCount)await new Promise(r=>setTimeout(r,Math.min(plan.captureIntervalMs,budget(plan.captureIntervalMs))));
  }
  await drain();attempts.assertHealthy();
  observation.resources=plan.resources.map(r=>{assert(responses.has(r.path),'required response missing '+r.path);return responses.get(r.path);});
  report.admission=core.admitObservation(plan,observation);assert(report.admission.admitted,JSON.stringify(report.admission.errors));
  verifyInputs(cfg);loadSources(cfg.paths.source_root,manifest);report.completed=true;
 }catch(e){report.error={name:e.name,message:e.message};process.exitCode=2;}
 finally{
  closing=true;
  observer?.beginClose();
  for(const [name,obj]of[['context',context],['browser',browser],['server',server]])if(obj)try{await obj.close();}catch(e){report[name+'CloseError']=e.message;report.completed=false;process.exitCode=2;}
  if(proxy.listening)await new Promise(resolve=>proxy.close(resolve));
  report.childExited=!!child&&(child.exitCode!==null||child.signalCode!==null);report.childExitCode=child?.exitCode??null;report.childSignal=child?.signalCode??null;
  try{if(pending.size)await Promise.all([...pending]);assert(observer,'response observer absent');await observer.finishClose(rows);
   validateOwner(fs.readFileSync(cfg.ownerFile,'utf8'),process.ppid,cfg.ownerSha256);if(asyncFailure)throw asyncFailure;validateAttempts(rows);
   attempts.assertHealthy();verifyInputs(cfg);loadSources(cfg.paths.source_root,manifest);
  }catch(e){report.terminalError=e.message;report.completed=false;process.exitCode=2;}
  if(!report.childExited||report.childExitCode!==0||report.childSignal!==null){report.completed=false;process.exitCode=2;}
  if(lease){lease.released=report.childExited;lease.childExitCode=report.childExitCode;lease.childSignal=report.childSignal;fs.writeFileSync(path.join(cfg.childOut,'lease.json'),JSON.stringify(lease,null,2)+'\n');}
  report.finishedUtc=new Date().toISOString();report.elapsedMs=performance.now()-start;writeNew(path.join(cfg.childOut,'driver-receipt.json'),report);
 }
 return report;
}
if(require.main===module){const a=process.argv.slice(2);assert(a.length===4&&a[0]==='--input'&&a[2]==='--expected-input-sha256'&&path.isAbsolute(a[1])&&validHash(a[3]),'exact explicit input arguments');
 const b=fs.readFileSync(a[1]);assert(sha(b)===a[3],'input configuration identity');run(JSON.parse(b)).catch(e=>{console.error(e);process.exitCode=2;});}
module.exports={loadSources,classifyRequest,verifyResponse,verifyFixtureResponse,classifyProxy,validateAttempts,validateOwner,admitReadiness,readReadiness,installDateOnly,validatePlan,decodeCapture,createResponseObserver,decodeObservedBody,createRequestLedger,createRejectingProxy,observePwTerminals};
