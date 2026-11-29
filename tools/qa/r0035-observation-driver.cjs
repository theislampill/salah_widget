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
 nestedResource:MIB,nestedTotal:MIB,aggregateBuffers:260*MIB,errors:128,errorChars:4096,
 pngBytes:5*MIB,pngUrlChars:6990530,blobUrlChars:256,scriptBytes:256*1024,debuggerCache:256*1024,parseEvents:64});
const mime=s=>typeof s==='string'?s.split(';')[0].trim().toLowerCase():null;

// Local payload identity is deliberately weaker than selected HTTP body custody.
// No complete local URL or script text is retained in any receipt.
const DATA_PREFIX='data:image/png;base64,';
const LOCAL_CATALOGUE_ANCHORS=Object.freeze({
 sky:{path:'/real-sky/native-sky.js',anchor:'startNativeSkyAssets(pack=>startNativeSky(pack,'},
 moon:{path:'/index.html',anchor:'window.SalahMoonRuntime?.installWorkerSource('},
 albedo:{path:'/index.html',anchor:'const MOON_ALBEDO='},
 normal:{path:'/index.html',anchor:'const MOON_NORMAL='}});
const isLocalKind=kind=>kind==='local-data-png'||kind==='local-blob-worker';
function safeDiagnostic(value){
 return String(value).slice(0,OBSERVER_BOUNDS.errorChars).replace(/\b(?:data|blob):[^\s"'<>)]*/g,'[local URL redacted]');
}
function urlIdentity(raw,allowHash=true){
 const text=typeof raw==='string'?raw:'',scheme=/^([A-Za-z][A-Za-z0-9+.-]*):/.exec(text)?.[1]?.toLowerCase()??'invalid';
 const cap=scheme==='data'?OBSERVER_BOUNDS.pngUrlChars:scheme==='blob'?OBSERVER_BOUNDS.blobUrlChars:8192;
 return{scheme,length:text.length,sha256:allowHash&&text.length<=cap?sha(text):null,hashOmitted:!allowHash||text.length>cap,
  preview:scheme==='data'?'data:[payload redacted]':scheme==='blob'?'blob:[identifier redacted]':text.slice(0,96)};
}
function validBlob(raw){
 if(typeof raw!=='string'||raw.length>OBSERVER_BOUNDS.blobUrlChars)return false;
 const prefix='blob:'+ORIGIN+'/';return raw.startsWith(prefix)&&/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(raw.slice(prefix.length));
}
function dataPayload(raw,reserve=()=>{}){
 assert(typeof raw==='string'&&raw.startsWith(DATA_PREFIX)&&raw.length<=OBSERVER_BOUNDS.pngUrlChars,'local PNG URL type/size');
 const encoded=raw.slice(DATA_PREFIX.length);
 assert(encoded.length>0&&encoded.length%4===0&&!/[^A-Za-z0-9+/=]/.test(encoded),'local PNG base64 encoding');
 const padding=encoded.endsWith('==')?2:encoded.endsWith('=')?1:0,n=encoded.length/4*3-padding;
 assert(n>0&&n<=OBSERVER_BOUNDS.pngBytes,'local PNG payload bound');reserve(n);
 const body=Buffer.from(encoded,'base64');assert(body.length===n&&body.toString('base64')===encoded,'local PNG noncanonical base64');
 return{payloadBytes:n,payloadSha256:sha(body)};
}
function anchoredString(text,anchor){
 const at=text.indexOf(anchor);assert(at>=0&&text.indexOf(anchor,at+anchor.length)<0,'local source anchor population');
 let start=at+anchor.length;while(/\s/.test(text[start]??'')&&start<text.length)start++;
 assert(text[start]==='"','local source anchor string');let end=start+1,escaped=false;
 for(;end<text.length;end++){const c=text[end];if(c==='"'&&!escaped)break;if(c==='\\'&&!escaped)escaped=true;else escaped=false;}
 assert(end<text.length,'local source anchor unterminated string');
 const value=JSON.parse(text.slice(start,end+1));assert(typeof value==='string','local source string');return value;
}
function extractLocalCatalogue(sources){
 const workers={},png=[];
 for(const [role,owner]of Object.entries(LOCAL_CATALOGUE_ANCHORS)){
  const file=sources.get(owner.path);assert(file?.role==='asset'&&Buffer.isBuffer(file.body)&&file.body.length===file.bytes&&sha(file.body)===file.sha256,'local source owner identity');
  const value=anchoredString(file.body.toString('utf8'),owner.anchor);
  const source={ownerPath:owner.path,ownerSha256:file.sha256,anchor:owner.anchor};
  if(role==='sky'||role==='moon'){
   const bytes=Buffer.byteLength(value);assert(bytes>0&&bytes<=OBSERVER_BOUNDS.scriptBytes&&!/[#@]\s*sourceURL\s*=/.test(value),'entry source bound/sourceURL');
   workers[role]={...source,bytes,sha256:sha(value)};
  }else png.push({role,...source,urlIdentity:urlIdentity(value),...dataPayload(value)});
 }
 return{schema:'salah-r0035-local-catalogue/1',workers,png};
}

// PW HTTP, optional PW local, auxiliary local and each raw proxy observation
// share a conservative budget. Auxiliary HTTP is its exact PW counterpart.
function createRequestLedger(assets){
 const requests=[],proxyBlocked=[],byRequest=new WeakMap();let firstError=null;
 const receipt={schema:'salah-r0035-attempt-ledger/2',limit:OBSERVER_BOUNDS.attempts,methodChars:32,urlChars:8192,
  pwCount:0,pwHttpCount:0,pwLocalCount:0,auxiliaryLocalCount:0,proxyCount:0,totalCount:0,proxyRetained:0,
  overflow:false,truncated:false,errors:[],budgetScope:'conservative-observations; HTTP auxiliary counterparts excluded'};
 function fail(error){firstError??=error;const message=safeDiagnostic(error.message);
  if(receipt.errors.length>=OBSERVER_BOUNDS.errors)receipt.truncated=true;
  if(receipt.errors.length<OBSERVER_BOUNDS.errors)receipt.errors.push(message);return error;}
 function count(kind){
  if(!Number.isSafeInteger(receipt.totalCount+1)){receipt.overflow=true;receipt.truncated=true;throw new Error('attempt count overflow');}
  receipt[kind+'Count']++;receipt.totalCount++;
  if(receipt.totalCount>receipt.limit){receipt.overflow=true;receipt.truncated=true;throw new Error('combined attempt population bound');}
 }
 function strings(method,url){if(typeof method!=='string'||!method.length||method.length>receipt.methodChars||typeof url!=='string'||!url.length||url.length>receipt.urlChars){
  receipt.truncated=true;throw new Error('attempt method/URL string bound');}}
 return{requests,proxyBlocked,receipt,
  rowFor(req){const previous=byRequest.get(req);if(previous){if(previous.rejected)throw previous.rejected;return previous;}
   let row;
   try{count('pw');const method=req.method(),url=req.url(),requestType=req.resourceType(),local=/^(data|blob):/i.test(typeof url==='string'?url:'');
    if(local)receipt.pwLocalCount++;else receipt.pwHttpCount++;
    // Keep compact failed local identity before validation; no complete URL.
    row={id:requests.length,...(local?{urlIdentity:urlIdentity(url)}:{url:typeof url==='string'?url.slice(0,8192):null}),
     method:typeof method==='string'?method.slice(0,32):null,requestType:typeof requestType==='string'?requestType.slice(0,32):null,
     seen:false,routed:false,pwTerminals:[],kind:'unexpected'};
    byRequest.set(req,row);requests.push(row);
    assert(typeof method==='string'&&method.length>0&&method.length<=32,'attempt method string bound');
    assert(typeof requestType==='string'&&requestType.length>0&&requestType.length<=32,'PW request type bound');
    if(!local)strings(method,url);
    Object.assign(row,classifyRequest(url,method,assets));
    if(local)assert(row.kind==='local-blob-worker'&&requestType==='script','unexpected PW local resource');
    return row;
   }catch(e){if(row)row.rejectedDiagnostic=safeDiagnostic(e.message);else byRequest.set(req,{rejected:e});throw fail(e);}},
  recordAuxLocal(){try{count('auxiliaryLocal');}catch(e){throw fail(e);}},
  recordProxy(method,url){try{count('proxy');strings(method,url);
    const row={method,url,kind:classifyProxy(method,url)};proxyBlocked.push(row);receipt.proxyRetained=proxyBlocked.length;
    assert(row.kind==='fonts-denied','unexpected proxy attempt');return row;
   }catch(e){throw fail(e);}},
  assertHealthy(){if(firstError)throw firstError;
   assert(!receipt.overflow&&!receipt.truncated&&!receipt.errors.length&&receipt.pwCount===requests.length
    &&receipt.pwHttpCount+receipt.pwLocalCount===receipt.pwCount&&receipt.proxyCount===proxyBlocked.length
    &&receipt.proxyRetained===proxyBlocked.length&&receipt.totalCount===requests.length+proxyBlocked.length+receipt.auxiliaryLocalCount
    &&receipt.totalCount<=receipt.limit,'attempt ledger census');}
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
   if(state==='failed'){const text=req.failure()?.errorText;term.errorText=typeof text==='string'?safeDiagnostic(text):null;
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
function createResponseObserver({session,sources,deadline,ledger,now=()=>performance.now()}){
 validateObserverSources(sources);assert(Number.isFinite(deadline)&&deadline>now()&&deadline-now()<=300000,'observer whole deadline');
 const assets=new Set([...sources].filter(([,v])=>v.role==='asset').map(([k])=>k)),catalogue=extractLocalCatalogue(sources);
 ledger??=createRequestLedger(assets);
 const sessions=new Map(),requests=new Map(),urls=new Set(),targets=new Set(),pending=new Map(),jobs=new Set();
 let firstError=null,serial=0,bodyTail=Promise.resolve(),closing=false,terminal=false;
 const receipt={schema:'salah-r0035-response-observer/2',transport:'public-page-cdp-nonflat/1',nativeStartupPerformance:false,
  bounds:{...OBSERVER_BOUNDS},catalogue,ready:false,complete:false,closed:false,diagnosticTruncated:false,
  sessions:[],commands:[],requests:[],errors:[],parseEvents:[],workerGroups:[],receivedBytes:0,byteCounts:{http:0,png:0,scripts:0},
  localCounts:{png:0,blob:0,rejected:0,unclassified:0},overflowRequests:{count:0,first:null},eventCounts:{requests:0,responses:0,terminals:0},
  pendingCommands:0,pendingBodies:0,pendingSetups:0,pendingSources:0,readiness:null,deadlineHostMs:deadline,
  startedHostMs:now(),readyHostMs:null,closingHostMs:null,closedHostMs:null,joinedCount:0};
 const root={key:'page',parentKey:null,sessionId:null,targetId:null,type:'page',depth:0,waitingForDebugger:false,
  attachedHostMs:now(),networkEnabledAt:null,autoAttachAt:null,resumeSentAt:null,resumeAckAt:null,transportClosed:false};
 sessions.set(root.key,root);receipt.sessions.push(root);const responses=new Map();
 function fail(error,s=root,phase='observer'){
  const e=error instanceof Error?error:new Error(safeDiagnostic(error));firstError??=e;receipt.complete=false;
  if(receipt.errors.length>=OBSERVER_BOUNDS.errors)receipt.diagnosticTruncated=true;
  if(receipt.errors.length<OBSERVER_BOUNDS.errors)receipt.errors.push({sessionKey:s?.key??'unknown',phase,name:String(e.name).slice(0,128),
   message:safeDiagnostic(e.message),...(e.code===undefined?{}:{code:e.code}),atHostMs:now()});return e;
 }
 function healthy(){if(firstError)throw firstError;assert(!terminal,'observer already terminal');}
 function cutoff(source=false){
  return receipt.readiness&&(source||receipt.readiness.positiveHostMs===null)?Math.min(deadline,receipt.readiness.deadlineHostMs):deadline;
 }
 function timeHealthy(source=false){assert(now()<cutoff(source),receipt.readiness?'observer readiness/whole deadline':'observer whole deadline');}
 function budget(max){timeHealthy();return Math.min(max,cutoff()-now());}
 function charge(kind,n){timeHealthy(kind==='scripts');assert(Number.isSafeInteger(n)&&n>=0&&receipt.receivedBytes+n<=OBSERVER_BOUNDS.totalBytes,'received aggregate payload bound');
  receipt.byteCounts[kind]+=n;receipt.receivedBytes+=n;}
 function track(p,s,kind){jobs.add(p);receipt[kind]++;
  p.then(()=>{jobs.delete(p);receipt[kind]--;},e=>{fail(e,s,kind);jobs.delete(p);receipt[kind]--;});return p;}
 function id(value,label){assert(typeof value==='string'&&/^[A-Za-z0-9_.-]{1,128}$/.test(value),label+' identity');return value;}
 function send(s,method,params={},max=OBSERVER_BOUNDS.setupMs){
  try{healthy();assert(!s.transportClosed,'session transport closed');assert(receipt.commands.length<OBSERVER_BOUNDS.commands,'observer command bound');
   const commandId=++serial,key=s.key+':'+commandId,started=now(),source=method==='Debugger.getScriptSource';
   const command={sessionKey:s.key,id:commandId,method,
    ...(['Network.enable','Target.setAutoAttach','Debugger.enable'].includes(method)?{parameters:{...params}}:{}),
    ...(method==='Network.getResponseBody'?{requestId:params.requestId}:{}),
    ...(source?{scriptId:params.scriptId}:{}),startedHostMs:started,
    deadlineHostMs:Math.min(started+max,cutoff(source)),status:'pending'};
   if(method==='Target.sendMessageToTarget'){const inner=JSON.parse(params.message);
    Object.assign(command,{childSessionId:params.sessionId,innerCommandId:inner.id,innerMethod:inner.method});}
   assert(command.deadlineHostMs>started,'observer readiness/whole deadline');receipt.commands.push(command);
   let timer;
   const result=new Promise((resolve,reject)=>{
    const settle=(error,value,replyObserved=false)=>{
     const observed=now();if(replyObserved){command.replyObservedHostMs=observed;command.replyKind=error?'error':'result';}
     if(!pending.has(key)){if(replyObserved){command.lateAcknowledgement=true;fail(error??new Error('acknowledgement after command settled'),s,method);}return;}
     clearTimeout(timer);pending.delete(key);receipt.pendingCommands=pending.size;command.finishedHostMs=observed;
     if(replyObserved&&observed>=Math.min(command.deadlineHostMs,cutoff(source))){
      command.lateAcknowledgement=true;if(!error)error=new Error('late command acknowledgement after readiness/whole deadline '+method);
     }
     command.status=error?'error':'ack';
     if(error){command.message=safeDiagnostic(error.message);fail(error,s,method);reject(error);}else resolve(value);
    };
    const arm=()=>{clearTimeout(timer);command.deadlineHostMs=Math.min(command.deadlineHostMs,cutoff(source));
     timer=setTimeout(()=>settle(new Error('observer readiness/command timeout '+method)),Math.max(0,command.deadlineHostMs-now()));};
    pending.set(key,{sessionKey:s.key,settle,arm});receipt.pendingCommands=pending.size;arm();
    if(s.depth===0)Promise.resolve().then(()=>session.send(method,params)).then(value=>settle(null,value,true),e=>settle(e,undefined,true));
   });
   let all=result;
   if(s.depth){
    // Exact inner ACK and every outer envelope ACK are required.
    const outer=send(sessions.get(s.parentKey),'Target.sendMessageToTarget',{sessionId:s.sessionId,message:JSON.stringify({id:commandId,method,params})});
    command.outerCommandId=outer.commandId;outer.catch(e=>pending.get(key)?.settle(e));all=Promise.all([outer,result]).then(([,value])=>value);
   }
   const done=all.then(value=>{
    const at=now();assert(at<Math.min(command.deadlineHostMs,cutoff(source)),'command continuation after readiness/whole deadline');
    command.acknowledgedHostMs=at;return value;
   },e=>{throw e;}).catch(e=>{command.status='error';command.message=safeDiagnostic(e.message);fail(e,s,method);throw e;});
   done.commandId=commandId;return done;
  }catch(e){fail(e,s,method);return Promise.reject(e);}
 }
 function bufferSettings(s){return s.depth===0?{maxResourceBufferSize:OBSERVER_BOUNDS.pageResource,maxTotalBufferSize:OBSERVER_BOUNDS.pageTotal}
  :s.depth===1?{maxResourceBufferSize:OBSERVER_BOUNDS.workerResource,maxTotalBufferSize:OBSERVER_BOUNDS.workerTotal}
  :{maxResourceBufferSize:OBSERVER_BOUNDS.nestedResource,maxTotalBufferSize:OBSERVER_BOUNDS.nestedTotal};}
 async function configure(s){
  s.buffers=bufferSettings(s);await send(s,'Network.enable',s.buffers);s.networkEnabledAt=now();healthy();
  await send(s,'Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:true,flatten:false});s.autoAttachAt=now();healthy();
  if(s.depth){
   await send(s,'Debugger.enable',{maxScriptsCacheSize:OBSERVER_BOUNDS.debuggerCache});s.debuggerEnabledAt=now();
   s.resumeSentAt=now();await send(s,'Runtime.runIfWaitingForDebugger');s.resumeAckAt=now();receiveEntry(s);
  }
 }
 function receiveEntry(s){
  if(!s.entryParse||s.resumeAckAt===null||s.sourceStarted)return;
  s.sourceStarted=true;
  const job=(async()=>{
   timeHealthy(true);const command=send(s,'Debugger.getScriptSource',{scriptId:s.entryParse.scriptId},OBSERVER_BOUNDS.setupMs);
   const result=await command;healthy();timeHealthy(true);
   assert(result&&typeof result.scriptSource==='string'&&!Object.hasOwn(result,'bytecode'),'worker JavaScript source result');
   const n=Buffer.byteLength(result.scriptSource);assert(n>0&&n<=OBSERVER_BOUNDS.scriptBytes,'worker entry source byte bound');charge('scripts',n);
   const hash=sha(result.scriptSource),matches=Object.entries(catalogue.workers).filter(([,v])=>v.bytes===n&&v.sha256===hash);
   assert(matches.length===1,'worker entry source identity');const role=matches[0][0];
   if(s.depth===2){const parent=sessions.get(s.parentKey);assert(role==='moon'&&(!parent.entrySource||parent.entrySource.role==='moon'),'nested worker source/parent ownership');}
   else assert(!receipt.sessions.some(v=>v!==s&&v.depth===1&&v.entrySource?.role===role),'duplicate direct worker role');
   timeHealthy(true);
   s.entrySource={sessionKey:s.key,targetId:s.targetId,scriptId:s.entryParse.scriptId,commandId:command.commandId,
    role,bytes:n,sha256:hash,receivedHostMs:now()};
   await send(s,'Debugger.disable');s.debuggerDisabledAt=now();
  })();track(job,s,'pendingSources');
 }
 function closeSession(s,why){
  const affected=[...sessions.values()].filter(v=>v.key===s.key||v.key.startsWith(s.key+'/'));
  for(const v of affected){v.transportClosed=true;v.closedBy=why;v.closedHostMs=now();}
  for(const p of [...pending.values()])if(affected.some(v=>v.key===p.sessionKey))p.settle(new Error('session detached with pending command'));
  if(!closing||affected.some(v=>v.depth&&(!v.entrySource||v.debuggerDisabledAt===null))
    ||receipt.requests.some(r=>affected.some(v=>v.key===r.sessionKey)&&!r.verified))fail(new Error('target detached before complete receiving'),s,'detach');
 }
 function attached(parent,e){
  assert(!closing,'late worker attachment during closing');id(e.sessionId,'session');id(e.targetInfo?.targetId,'target');
  assert(e.targetInfo.type==='worker'&&e.waitingForDebugger===true,'new worker must be attached while paused');
  timeHealthy(true);const depth=parent.depth+1,key=parent.key+'/'+e.sessionId;
  assert(depth<=OBSERVER_BOUNDS.maxDepth,'worker depth bound');
  assert(!sessions.has(key)&&!targets.has(e.targetInfo.targetId),'duplicate target/session identity');
  assert(receipt.sessions.filter(s=>s.depth===depth).length<(depth===1?OBSERVER_BOUNDS.directWorkers:OBSERVER_BOUNDS.nestedWorkers),'worker target population bound');
  assert(parent.networkEnabledAt!==null&&parent.autoAttachAt!==null&&!parent.transportClosed,'unconfigured parent session');
  assert(validBlob(e.targetInfo.url),'unexpected worker source target');
  const s={key,parentKey:parent.key,sessionId:e.sessionId,targetId:e.targetInfo.targetId,type:'worker',depth,waitingForDebugger:true,
   urlIdentity:urlIdentity(e.targetInfo.url),attachedHostMs:now(),networkEnabledAt:null,autoAttachAt:null,
   debuggerEnabledAt:null,debuggerDisabledAt:null,entryParse:null,entrySource:null,resumeSentAt:null,resumeAckAt:null,transportClosed:false};
  sessions.set(key,s);targets.add(s.targetId);receipt.sessions.push(s);track(configure(s),s,'pendingSetups');
 }
 function parsed(s,e,failed=false){
  assert(receipt.parseEvents.length<OBSERVER_BOUNDS.parseEvents,'Debugger parse event bound');
  const local=urlIdentity(e.url,now()<cutoff(true)),event={sessionKey:s.key,scriptId:typeof e.scriptId==='string'?e.scriptId.slice(0,128):null,
   urlIdentity:local,language:typeof e.scriptLanguage==='string'?e.scriptLanguage.slice(0,32):null,isLiveEdit:e.isLiveEdit===true,atHostMs:now(),kind:'diagnostic'};
  receipt.parseEvents.push(event);timeHealthy(true);
  assert(s.depth>0&&!closing,'late/foreign Debugger parse event');id(e.scriptId,'script');assert(!failed&&!event.isLiveEdit,'entry parse failure/live edit');
  const entry=local.sha256===s.urlIdentity.sha256&&local.length===s.urlIdentity.length;
  if(entry){
   assert(e.scriptLanguage==='JavaScript'&&s.entryParse===null,'duplicate or non-JavaScript worker entry parse');
   event.kind='entry';s.entryParse=event;receiveEntry(s);
  }else assert((e.scriptLanguage==='WebAssembly'||e.url==='')&&!local.hashOmitted,'unexpected worker JavaScript entry URL');
 }
 function request(s,e){
  receipt.eventCounts.requests++;
  const raw=e.request?.url,descriptor=urlIdentity(raw,false),local=descriptor.scheme==='data'||descriptor.scheme==='blob';
  const requestId=typeof e.requestId==='string'?e.requestId.slice(0,128):null,key=s.key+':'+requestId;
  const row={key,sessionKey:s.key,targetId:s.targetId,requestId,
   ...(local?{urlIdentity:descriptor}:{url:typeof raw==='string'?raw.slice(0,8192):null}),
   method:typeof e.request?.method==='string'?e.request.method.slice(0,32):null,
   requestType:typeof e.type==='string'?e.type.toLowerCase().slice(0,32):null,kind:'unexpected',
   startedHostMs:now(),verified:false,responseCount:0,terminalCount:0};
  const retained=receipt.requests.length<OBSERVER_BOUNDS.attempts;
  if(retained)receipt.requests.push(row);else{
   receipt.overflowRequests.count++;receipt.diagnosticTruncated=true;
   receipt.overflowRequests.first??={sessionKey:s.key,requestId,method:row.method,requestType:row.requestType,urlIdentity:descriptor};
  }
  try{
   if(local){ledger.recordAuxLocal();receipt.localCounts.unclassified++;}
   assert(retained,'observer attempt bound');
   id(e.requestId,'request');assert(!requests.has(key),'duplicate auxiliary request identity');requests.set(key,row);
   timeHealthy();Object.assign(descriptor,urlIdentity(raw));timeHealthy();
   assert(!closing,'late request during closing');assert(!e.redirectResponse,'redirect request is outside fixed probe');
   assert(typeof raw==='string'&&!descriptor.hashOmitted,'request URL class bound');
   assert(typeof e.request.method==='string'&&e.request.method.length>0&&e.request.method.length<=32,'request method bound');
   assert(typeof e.type==='string'&&e.type.length>0&&e.type.length<=32,'request type');
   assert(s.networkEnabledAt!==null&&s.autoAttachAt!==null&&(s.depth===0?receipt.ready:s.resumeSentAt!==null),'request escaped session setup');
   Object.assign(row,classifyRequest(raw,e.request.method,assets));assert(row.kind!=='unexpected','unexpected auxiliary request attempt');
   if(row.kind==='local-data-png'){
    assert(s.depth===0&&row.requestType==='image','local PNG page/Image ownership');
    Object.assign(row,dataPayload(raw,n=>charge('png',n)));timeHealthy();
    row.provenance=catalogue.png.some(p=>p.urlIdentity.sha256===descriptor.sha256&&p.urlIdentity.length===descriptor.length)?'static-source-literal':'derived-local-png/producer-not-independently-attributed';
    receipt.localCounts.png++;receipt.localCounts.unclassified--;return;
   }
   if(row.kind==='local-blob-worker'){assert(row.requestType==='script','blob worker Script type');receipt.localCounts.blob++;receipt.localCounts.unclassified--;return;}
   assert(!urls.has(raw),'duplicate/ambiguous auxiliary request URL');urls.add(raw);
   const spec=responseDeclaration(row,sources);assert(spec.bytes<=OBSERVER_BOUNDS.bodyBytes,'declared received body bound');
   row.expected={status:spec.status,mime:spec.mime,bytes:spec.bytes,sha256:spec.sha256};
  }catch(error){row.rejectedDiagnostic=safeDiagnostic(error.message);if(local){receipt.localCounts.rejected++;if(receipt.localCounts.unclassified)receipt.localCounts.unclassified--;}throw error;}
 }
 function existing(s,e){const row=requests.get(s.key+':'+e.requestId);assert(row,'response/completion without same-session request');return row;}
 function response(s,e){
  receipt.eventCounts.responses++;const row=existing(s,e),r=e.response;row.responseCount++;
  assert(row.responseCount===1,'duplicate response metadata');
  if(row.urlIdentity)row.responseUrlIdentity=urlIdentity(r?.url,false);
  if(row.rejectedDiagnostic){row.refusedResponseObserved=true;return;}
  timeHealthy();if(row.urlIdentity)Object.assign(row.responseUrlIdentity,urlIdentity(r?.url));timeHealthy();
  const same=isLocalKind(row.kind)?r&&JSON.stringify(row.responseUrlIdentity)===JSON.stringify(row.urlIdentity):r&&r.url===row.url;
  assert(same&&e.type?.toLowerCase()===row.requestType,'actual response request metadata');
  const entries=Object.entries(r.headers??{}).filter(([k])=>k.toLowerCase()==='content-type');
  assert(entries.length===(isLocalKind(row.kind)&&entries.length===0?0:1),'actual response MIME header population');
  const contentType=entries.length?entries[0][1]:null;assert(contentType===null||typeof contentType==='string'&&contentType.length<=4096,'actual response MIME header bound');
  Object.assign(row,{responseReceived:true,status:r.status,contentType,mimeType:typeof r.mimeType==='string'?r.mimeType.slice(0,128):null,responseHostMs:now()});
  if(isLocalKind(row.kind)){
   const expected=row.kind==='local-data-png'?'image/png':'text/javascript';
   assert(row.status===200&&row.mimeType===expected&&(contentType===null||mime(contentType)===expected),'local response status/MIME');return;
  }
  assert(row.status===row.expected.status,'actual response status');
  assert(mime(contentType)===row.expected.mime&&mime(r.mimeType)===row.expected.mime,'actual response MIME');
 }
 function completion(s,e,failed){
  receipt.eventCounts.terminals++;const row=existing(s,e);row.terminalCount++;
  assert(row.terminalCount===1,'duplicate request completion');
  row.transportState=failed?'failed':'finished';row.completedHostMs=now();
  if(failed){assert(typeof e.errorText==='string'&&e.errorText.length<=4096,'transport diagnostic bound');row.transportFailure=safeDiagnostic(e.errorText);}
  if(row.rejectedDiagnostic){row.refusedTerminalObserved=true;return;}
  assert(!closing,'late completion during closing');assert(row.responseReceived,'completion without actual response metadata');
  if(isLocalKind(row.kind)){assert(!failed,'local resource failed terminal');timeHealthy();row.verified=true;return;}
  assert(!failed||(row.expected.status===503&&row.expected.bytes===0),'source/prayer transport failure');
  const bodyJob=bodyTail.then(async()=>{healthy();timeHealthy();row.bodyStartedHostMs=now();
   const result=await send(s,'Network.getResponseBody',{requestId:row.requestId},OBSERVER_BOUNDS.bodyMs);
   const prior=receipt.receivedBytes;charge('http',row.expected.bytes);
   const body=decodeObservedBody(result,row.expected.bytes,prior),hash=sha(body);timeHealthy();
   assert(hash===row.expected.sha256,'actual received body hash');
   if(row.kind==='source')verifyResponse(row.path,row.status,row.contentType,body,sources.get(row.path));
   Object.assign(row,{bytes:body.length,responseSha256:hash,...(row.kind==='source'?{sourceSha256:sources.get(row.path).sha256}:{}),verified:true,bodyFinishedHostMs:now()});
  });bodyTail=bodyJob;track(bodyJob,s,'pendingBodies');
 }
 function handle(s,method,e){
  try{
   if(method==='Target.receivedMessageFromTarget'){
    const child=sessions.get(s.key+'/'+e.sessionId);assert(child&&!child.transportClosed,'message from unknown/closed child session');
    assert(typeof e.message==='string'&&e.message.length<=2*OBSERVER_BOUNDS.bodyBytes+65536,'CDP message bound');const m=JSON.parse(e.message);
    if(Object.hasOwn(m,'id')){
     assert(Number.isSafeInteger(m.id),'command acknowledgement identity');const p=pending.get(child.key+':'+m.id);assert(p,'unknown/duplicate command acknowledgement');
     if(m.error){const error=Object.assign(new Error(safeDiagnostic(m.error.message)),{code:m.error.code});p.settle(error,undefined,true);}
     else{assert(Object.hasOwn(m,'result'),'missing command result');p.settle(null,m.result,true);}
    }else{assert(typeof m.method==='string','child protocol event');handle(child,m.method,m.params??{});}
   }else if(method==='Target.attachedToTarget')attached(s,e);
   else if(method==='Target.detachedFromTarget'){const child=sessions.get(s.key+'/'+e.sessionId);assert(child,'unknown detached session');closeSession(child,'target-detached');}
   else if(method==='Debugger.scriptParsed')parsed(s,e);
   else if(method==='Debugger.scriptFailedToParse')parsed(s,e,true);
   else if(method==='Network.requestWillBeSent')request(s,e);
   else if(method==='Network.responseReceived')response(s,e);
   else if(method==='Network.loadingFinished')completion(s,e,false);
   else if(method==='Network.loadingFailed')completion(s,e,true);
   else if(method==='Network.webSocketCreated'||method==='Network.webTransportCreated')throw new Error('unexpected network transport attempt');
  }catch(error){fail(error,s,method);}
 }
 for(const method of ['Target.receivedMessageFromTarget','Target.attachedToTarget','Target.detachedFromTarget','Debugger.scriptParsed','Debugger.scriptFailedToParse','Network.requestWillBeSent','Network.responseReceived','Network.loadingFinished','Network.loadingFailed','Network.webSocketCreated','Network.webTransportCreated'])session.on(method,e=>handle(root,method,e));
 session.on('close',()=>{closeSession(root,'page-session-close');receipt.closed=true;receipt.closedHostMs=now();});
 function pwTerminal(r,expected){
  const terms=r.pwTerminals;if(!terms||terms.length===0)return false;
  assert(Array.isArray(terms)&&terms.length===1&&!Object.hasOwn(r,'pwTerminalsTruncated'),'duplicate or truncated PW terminal');
  const term=terms[0];assert(term&&['finished','failed'].includes(term.state)&&term.duringClose===false
   &&Number.isFinite(term.atHostMs)&&term.atHostMs>=receipt.readyHostMs&&term.atHostMs<=now()&&term.atHostMs<deadline
   &&(!closing||term.atHostMs<=receipt.closingHostMs),'late or invalid PW terminal');
  if(expected)assert(term.state===expected.transportState,'PW terminal transport state agreement');
  if(term.state==='failed')assert(!term.truncated&&typeof term.errorText==='string'&&term.errorText.length>0&&term.errorText.length<=OBSERVER_BOUNDS.errorChars
   &&term.errorText===r.transportFailure&&(!expected||term.errorText===expected.transportFailure),'PW terminal transport error agreement');
  else assert(!Object.hasOwn(term,'errorText')&&!Object.hasOwn(term,'truncated')&&!Object.hasOwn(r,'transportFailure')
   &&(!expected||!Object.hasOwn(expected,'transportFailure')),'PW finished terminal contradiction');
  return true;
 }
 function workerCensus(final){
  let complete=true;const groups=[],claimed=new Set(),local=receipt.requests.filter(r=>r.kind==='local-blob-worker');
  for(const s of receipt.sessions.filter(s=>s.depth)){
   if(!s.entrySource||s.debuggerDisabledAt===null){complete=false;continue;}
   if(s.depth===2){const parent=sessions.get(s.parentKey);if(!parent.entrySource){complete=false;continue;}
    assert(parent.entrySource.role==='moon'&&s.entrySource.role==='moon','nested worker source/parent ownership');}
   const peers=receipt.sessions.filter(v=>v.depth&&v.parentKey===s.parentKey&&v.urlIdentity.sha256===s.urlIdentity.sha256);
   assert(new Set(peers.filter(v=>v.entrySource).map(v=>v.entrySource.bytes+':'+v.entrySource.sha256)).size<=1,'worker owner-group source identity');
   const own=local.filter(r=>r.sessionKey===s.key&&r.urlIdentity.sha256===s.urlIdentity.sha256);
   const parent=local.filter(r=>r.sessionKey===s.parentKey&&r.urlIdentity.sha256===s.urlIdentity.sha256);
   assert(!(own.length&&parent.length),'ambiguous mixed worker load reporting');
   if(own.length){assert(own.length===1,'ambiguous own worker load');const r=own[0];claimed.add(r.key);
    if(!r.verified)complete=false;
    groups.push({mode:'own-target',ownerSessionKey:s.key,urlSha256:s.urlIdentity.sha256,targetKeys:[s.key],requestKeys:[r.key],pwIds:[]});
   }else{
    if(groups.some(g=>g.mode==='parent-group'&&g.ownerSessionKey===s.parentKey&&g.urlSha256===s.urlIdentity.sha256))continue;
    assert(parent.length<=peers.length,'extra worker group load');
    if(parent.length!==peers.length||peers.some(v=>!v.entrySource||v.debuggerDisabledAt===null)||parent.some(r=>!r.verified))complete=false;
    for(const r of parent)claimed.add(r.key);
    groups.push({mode:'parent-group',ownerSessionKey:s.parentKey,urlSha256:s.urlIdentity.sha256,targetKeys:peers.map(v=>v.key),requestKeys:parent.map(r=>r.key),pwIds:[]});
   }
  }
  if(claimed.size!==local.length)complete=false;
  if(final)assert(complete,'incomplete/orphan worker local load/source census');
  receipt.workerGroups=groups;return complete;
 }
 function reconcile(rows,final=false){
  assert(Array.isArray(rows)&&rows.length<=OBSERVER_BOUNDS.attempts,'PW attempt population bound');
  ledger.assertHealthy();assert(ledger.receipt.pwCount===rows.length,'PW ledger population');
  const seen=new Set();let joined=0,localPw=0,complete=workerCensus(final);
  for(const r of rows){
   if(isLocalKind(r.kind)){
    localPw++;assert(r.kind==='local-blob-worker'&&!Object.hasOwn(r,'url')&&r.urlIdentity?.scheme==='blob','PW local class/retention');
    const groups=receipt.workerGroups.filter(g=>g.urlSha256===r.urlIdentity.sha256);
    assert(groups.length<=1,'ambiguous PW blob owner-group');
    if(groups.length!==1||!r.seen||!r.pwResponse||!pwTerminal(r)){complete=false;continue;}
    assert(r.requestType==='script'&&r.method==='GET'&&r.pwResponse.status===200
     &&(r.pwResponse.contentType===null||mime(r.pwResponse.contentType)==='text/javascript'),'PW local metadata');
    if(r.routed)assert(r.continued===true&&!Object.hasOwn(r,'fulfilledBytes')&&!Object.hasOwn(r,'fulfilledSha256'),'PW blob native continuation');
    groups[0].pwIds.push(r.id);continue;
   }
   assert(!seen.has(r.url),'duplicate/ambiguous PW request URL');seen.add(r.url);
   const candidates=receipt.requests.filter(a=>!isLocalKind(a.kind)&&a.url===r.url);assert(candidates.length<=1,'ambiguous auxiliary URL population');const a=candidates[0];
   if(!a||!a.verified||!r.pwResponse||!r.seen||!r.routed){complete=false;continue;}
   if(!pwTerminal(r,a)){complete=false;continue;}
   assert(r.id===rows.indexOf(r)&&r.method===a.method&&r.requestType===a.requestType&&r.kind===a.kind&&r.path===a.path,'PW/auxiliary request metadata');
   assert(r.pwResponse.status===a.status&&mime(r.pwResponse.contentType)===mime(a.contentType),'PW/auxiliary response metadata/status');
   assert(r.fulfilledBytes===a.bytes&&r.fulfilledSha256===a.responseSha256,'fulfillment/received body identity join');
   r.auxiliary={sessionKey:a.sessionKey,targetId:a.targetId,requestId:a.requestId};r.verified=true;r.status=a.status;r.contentType=a.contentType;r.responseSha256=a.responseSha256;
   a.joinedPwId=r.id;joined++;
   if(a.kind==='source'){r.response={path:a.path,sourceSha256:a.sourceSha256,responseSha256:a.responseSha256,status:a.status,contentType:a.contentType};responses.set(a.path,r.response);}
  }
  for(const group of receipt.workerGroups)if(group.pwIds.length){
   const aux=group.requestKeys.map(k=>requests.get(k)),pw=group.pwIds.map(i=>rows[i]);
   if(pw.length!==aux.length){complete=false;continue;}
   const terms=list=>list.map(r=>r.transportState??r.pwTerminals[0].state).sort();
   assert(JSON.stringify(terms(aux))===JSON.stringify(terms(pw)),'PW local group terminal agreement');
   for(const r of pw){r.verified=true;r.localGroup={ownerSessionKey:group.ownerSessionKey,urlSha256:group.urlSha256,mode:group.mode};}
  }
  const http=receipt.requests.filter(r=>!isLocalKind(r.kind)),local=receipt.requests.filter(r=>isLocalKind(r.kind));
  receipt.joinedCount=joined;
  complete=complete&&joined===rows.length-localPw&&joined===http.length&&local.every(r=>r.verified)&&receipt.requests.every(r=>r.verified);
  if(final)assert(complete,'orphan or incomplete request/PW terminal population join');return complete;
 }
 async function drain(rows){
  for(;;){healthy();timeHealthy();if(jobs.size)await Promise.allSettled([...jobs]);healthy();timeHealthy();
   if(reconcile(rows)&&pending.size===0&&jobs.size===0)return responses;
   await new Promise(resolve=>setTimeout(resolve,Math.min(10,budget(OBSERVER_BOUNDS.bodyMs))));}
 }
 return{receipt,responses,attempts:ledger,
  async start(){try{const info=await send(root,'Target.getTargetInfo');assert(info?.targetInfo?.type==='page'&&info.targetInfo.url==='about:blank','observer must attach to sole blank page');
    root.targetId=id(info.targetInfo.targetId,'page target');targets.add(root.targetId);await configure(root);healthy();receipt.ready=true;receipt.readyHostMs=now();
   }catch(e){throw fail(e,root,'start');}},
  beginReadiness(ms){
   assert(receipt.readiness===null,'readiness cutoff already established once');assert(Number.isFinite(ms)&&ms>=100&&ms<=120000,'readiness interval bound');
   const at=now();receipt.readiness={navigationReturnedHostMs:at,startedHostMs:at,deadlineHostMs:Math.min(deadline,at+ms),positiveHostMs:null};
   for(const p of pending.values())p.arm();return receipt.readiness;
  },
  markReadiness(){healthy();assert(receipt.readiness&&receipt.readiness.positiveHostMs===null,'single positive readiness');timeHealthy();
   assert(!jobs.size&&!pending.size&&workerCensus(true),'pending readiness/source census');receipt.readiness.positiveHostMs=now();},
  drain,
  beginClose(){if(closing)return;closing=true;receipt.closingHostMs=now();if(pending.size||jobs.size)fail(new Error('closing with pending observer receiving'),root,'close');},
  async finishClose(rows){if(jobs.size)await Promise.allSettled([...jobs]);
   try{healthy();assert(closing&&receipt.closed&&receipt.sessions.every(s=>s.transportClosed),'observer transport close unproved');
    assert(!pending.size&&!jobs.size&&!receipt.pendingBodies&&!receipt.pendingSetups&&!receipt.pendingSources,'pending observer terminal work');reconcile(rows,true);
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
 if(typeof raw!=='string'||method!=='GET')return{kind:'unexpected'};
 if(raw.startsWith(DATA_PREFIX)&&raw.length<=OBSERVER_BOUNDS.pngUrlChars)return{kind:'local-data-png'};
 if(validBlob(raw))return{kind:'local-blob-worker'};
 if(raw.length>8192||/^(data|blob):/i.test(raw))return{kind:'unexpected'};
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
  assert(r.seen===true&&(r.kind==='local-blob-worker'?(!r.routed||r.continued===true):r.routed===true),'request/route join incomplete');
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
 const localCatalogue=extractLocalCatalogue(sources);assert(JSON.stringify(localCatalogue)===JSON.stringify(cfg.localCatalogue),'predeclared local source catalogue');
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
  scope:'Passive brackets after diagnostic CDP/Debugger entry-source receiving, worker suspension/resume and buffering; local PNG URL-payload/event custody only; Date-only fixture; no native startup-performance, exact publication, acceptance, perception or process-wide network claim',
  declaredFixtures:{prayer:'tests/r0002-ordinary.json; requested Gregorian day and Asia/Riyadh substituted',weather:'503 unavailable',radar:'503 unavailable',fonts:'503 denied; system fonts'},
  coreResourceScope:'predeclared required subset; full requested source population independently verified',requests:rows,
  proxyBlocked:attempts.proxyBlocked,attemptLedger:attempts.receipt,completed:false};
 const track=promise=>{pending.add(promise);promise.catch(e=>{asyncFailure??=e;}).finally(()=>pending.delete(promise));};
 const event=fn=>(...args)=>{try{fn(...args);}catch(e){asyncFailure??=e;}};
 const bounded=async(p,label)=>{
  let timer;const end=observer?.receipt.readiness?.positiveHostMs===null?observer.receipt.readiness.deadlineHostMs:deadline;
  try{assert(performance.now()<end,label+' readiness/whole deadline');const result=await Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' readiness/whole deadline')),Math.max(0,end-performance.now()));})]);
   assert(performance.now()<end,label+' readiness/whole deadline');return result;}finally{clearTimeout(timer);}
 };
 const drain=async()=>{
  if(asyncFailure)throw asyncFailure;attempts.assertHealthy();assert(observer,'response observer absent');
  if(pending.size)await bounded(Promise.all([...pending]),'route drain');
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
    if(r.kind==='unexpected'){r.aborted=true;asyncFailure??=new Error('unexpected request attempt');await route.abort('blockedbyclient');return;}
    if(r.kind==='local-blob-worker'){await route.continue();r.continued=true;return;}
    const spec=responseDeclaration(r,sources);r.fulfilledSha256=spec.sha256;r.fulfilledBytes=spec.bytes;
    await route.fulfill({status:spec.status,contentType:spec.mime,headers:r.kind==='source'?{'cache-control':'no-store'}:{'Access-Control-Allow-Origin':'*'},body:spec.body});
   }catch(e){asyncFailure??=e;throw e;}})();track(work);return work;});
  await context.addInitScript(installDateOnly,{epoch:EPOCH});
  let pageCount=0;context.on('page',()=>{if(++pageCount>1)asyncFailure??=new Error('unexpected additional page');});
  const page=await context.newPage();page.on('pageerror',e=>{asyncFailure??=e;});
  observer=createResponseObserver({session:await context.newCDPSession(page),sources,deadline,ledger:attempts});report.observer=observer.receipt;
  await observer.start();
  await page.goto(ORIGIN+'/index.html'+plan.scenario.hash,{waitUntil:'load',timeout:budget(45000)});
  // One cutoff starts at navigation return, BEFORE the initial drain. Pending
  // commands are clipped too; progress never earns another readiness interval.
  const readinessWindow=observer.beginReadiness(plan.readinessMs);
  await drain();for(const p of ['/index.html','/real-sky/native-sky.css'])assert(responses.has(p),'actual required response missing '+p);
  let readiness;
  do{await drain();readiness=await bounded(page.evaluate(readReadiness),'styled composed readiness');
   if(admitReadiness(readiness)){observer.markReadiness();break;}
   assert(performance.now()<readinessWindow.deadlineHostMs,'styled composed readiness timeout');
   await new Promise(r=>setTimeout(r,Math.min(100,Math.max(0,readinessWindow.deadlineHostMs-performance.now()))));}while(true);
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
 }catch(e){report.error={name:String(e.name).slice(0,128),message:safeDiagnostic(e.message)};process.exitCode=2;}
 finally{
  closing=true;
  observer?.beginClose();
  for(const [name,obj]of[['context',context],['browser',browser],['server',server]])if(obj)try{await obj.close();}catch(e){report[name+'CloseError']=safeDiagnostic(e.message);report.completed=false;process.exitCode=2;}
  if(proxy.listening)await new Promise(resolve=>proxy.close(resolve));
  report.childExited=!!child&&(child.exitCode!==null||child.signalCode!==null);report.childExitCode=child?.exitCode??null;report.childSignal=child?.signalCode??null;
  try{if(pending.size)await Promise.all([...pending]);assert(observer,'response observer absent');await observer.finishClose(rows);
   validateOwner(fs.readFileSync(cfg.ownerFile,'utf8'),process.ppid,cfg.ownerSha256);if(asyncFailure)throw asyncFailure;validateAttempts(rows);
   attempts.assertHealthy();verifyInputs(cfg);loadSources(cfg.paths.source_root,manifest);
  }catch(e){report.terminalError=safeDiagnostic(e.message);report.completed=false;process.exitCode=2;}
  if(!report.childExited||report.childExitCode!==0||report.childSignal!==null){report.completed=false;process.exitCode=2;}
  if(lease){lease.released=report.childExited;lease.childExitCode=report.childExitCode;lease.childSignal=report.childSignal;fs.writeFileSync(path.join(cfg.childOut,'lease.json'),JSON.stringify(lease,null,2)+'\n');}
  report.finishedUtc=new Date().toISOString();report.elapsedMs=performance.now()-start;writeNew(path.join(cfg.childOut,'driver-receipt.json'),report);
 }
 return report;
}
if(require.main===module){const a=process.argv.slice(2);assert(a.length===4&&a[0]==='--input'&&a[2]==='--expected-input-sha256'&&path.isAbsolute(a[1])&&validHash(a[3]),'exact explicit input arguments');
 const b=fs.readFileSync(a[1]);assert(sha(b)===a[3],'input configuration identity');run(JSON.parse(b)).catch(e=>{console.error(safeDiagnostic(e.message));process.exitCode=2;});}
module.exports={loadSources,classifyRequest,verifyResponse,verifyFixtureResponse,classifyProxy,validateAttempts,validateOwner,admitReadiness,readReadiness,installDateOnly,validatePlan,decodeCapture,createResponseObserver,decodeObservedBody,createRequestLedger,createRejectingProxy,observePwTerminals,extractLocalCatalogue};
