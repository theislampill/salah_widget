'use strict';
// Passive host observations only. No server/browser/timer is started here.
// Caller hooks observe existing operations; they never perform those operations.
const {errorMonitor}=require('node:events');
const PATHS=Object.freeze(['/index.html','/config.js','/real-sky/native-sky.css',
  '/real-sky/native-sky.js','/real-sky/native-data.js']);
const PHASES=new Set(['navigation-start','navigation-returned','navigation-rejected',
  'document-digest-verified','diagnostic-screenshot-start','diagnostic-screenshot-returned',
  'diagnostic-screenshot-rejected','terminal-read-start','terminal-read-returned',
  'terminal-read-rejected','close-start','close-returned','close-rejected']);
function freeze(value){
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
    for(const child of Object.values(value))freeze(child);Object.freeze(value);
  }return value;
}

function createObserver({origin,contextId,pageId,now=()=>process.hrtime.bigint(),
  maxEvents=512,maxActiveServerBindings=64}){
  if(typeof origin!=='string')throw Error('exact loopback origin required');
  const parsed=new URL(origin);
  if(parsed.origin!==origin||parsed.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(parsed.hostname))
    throw Error('exact loopback origin required');
  for(const id of [contextId,pageId])if(typeof id!=='string'||!id||id.length>128)throw Error('bounded owner identity required');
  if(!Number.isSafeInteger(maxEvents)||maxEvents<1||maxEvents>4096)throw Error('invalid event retention bound');
  if(!Number.isSafeInteger(maxActiveServerBindings)||maxActiveServerBindings<1||maxActiveServerBindings>256)
    throw Error('invalid active server binding bound');
  const state={protocol:'r003f-delivery-observer/3',origin,contextId,pageId,
    clock:'driver process.hrtime.bigint nanoseconds; no cross-process subtraction',
    limits:{maxEvents,maxActiveServerBindings},observedEvents:0,ignoredSubframeRequests:0,
    overflow:false,errorSerializationFaults:0,events:[],faults:[],
    serverBindings:{attempted:0,admitted:0,refused:0,peakActive:0,terminalCleanups:0,cutoffCleanups:0,activeAtFinish:null},
    serverCutoffs:[],
    serverBrowserJoin:'NOT_ESTABLISHED',serverOwnerBinding:'CALLER_LEASE_LABEL_ONLY',
    scriptEvaluation:'NOT_OBSERVED',nativeQualified:false};
  let accepting=true,result=null,boundPage=null,mainFrame=null,pageAttachAttempted=false,pageAttached=false,
    lastNs=null,browserSerial=0,serverSerial=0,cleanupFailed=false;
  let requests=new WeakMap(),seenResponses=new WeakSet();
  const pageListeners=new Set(),servers=new Set();

  function boundedText(value,max){
    if(typeof value!=='string')throw Error('diagnostic text unavailable');
    if(value.length>max)state.overflow=true;return value.slice(0,max);
  }
  function errorField(error,key){
    let object=error;
    for(let i=0;object&&i<8;i++,object=Object.getPrototypeOf(object)){
      const d=Object.getOwnPropertyDescriptor(object,key);
      if(d){if(!Object.hasOwn(d,'value'))throw Error('error accessor is not evaluated: '+key);return d.value;}
    }
    return undefined;
  }
  function errorRecord(error,depth=0,seen=new Set()){
    const record={name:'Error',message:'',truncated:false,truncatedFields:[]};
    const unavailable=[];
    const retain=(key,value,max,fallback)=>{
      if(value===undefined)value=fallback;
      if(typeof value!=='string'){
        if(value===null||['number','boolean','bigint','symbol'].includes(typeof value))value=String(value);
        else{unavailable.push(key);value='[unavailable '+key+']';}
      }
      if(value.length>max){record.truncated=true;record.truncatedFields.push(key);state.overflow=true;}
      return value.slice(0,max);
    };
    if(error===null||!['object','function'].includes(typeof error))record.message=retain('message',error,1024,String(error));
    else{
      for(const [key,max,fallback] of [['name',80,'Error'],['message',1024,'[non-Error rejection value]'],['code',80,undefined]]){
        try{const value=errorField(error,key);if(key!=='code'||value!==undefined)record[key]=retain(key,value,max,fallback);}
        catch{unavailable.push(key);if(key==='message')record.message='[unavailable message]';}
      }
      let cause;
      try{cause=errorField(error,'cause');}catch{unavailable.push('cause');}
      if(cause!==undefined){
        if(depth>=2||seen.has(error)){
          record.cause={omitted:'depth or cycle bound',truncated:true};record.truncated=true;
          record.truncatedFields.push('cause');state.overflow=true;
        }else{
          const next=new Set(seen);next.add(error);record.cause=errorRecord(cause,depth+1,next);
          if(record.cause.truncated){record.truncated=true;record.truncatedFields.push('cause');}
        }
      }
    }
    if(unavailable.length){record.unavailableFields=unavailable;state.errorSerializationFaults++;}
    return record;
  }
  function fault(phase,error){
    if(state.faults.length<32)state.faults.push({phase,...errorRecord(error)});else state.overflow=true;
  }
  function stamp(){
    const t=now();
    if(typeof t!=='bigint'||t<0n||(lastNs!==null&&t<lastNs))throw Error('monotonic clock unavailable or moved backwards');
    lastNs=t;return t.toString();
  }
  try{state.startedNs=stamp();}catch(e){fault('clock',e);state.startedNs=null;}
  function emit(event,detail){
    if(!accepting)return;
    state.observedEvents++;
    if(state.events.length>=maxEvents){state.overflow=true;return;}
    let hostNs=null;try{hostNs=stamp();}catch(e){fault('clock',e);}
    state.events.push({ordinal:state.observedEvents,contextId,pageId,event,hostNs,detail});
  }
  const guarded=(phase,fn)=>(...args)=>{if(!accepting)return;try{fn(...args);}catch(e){fault(phase,e);}};
  function addOwned(group,target,event,handler){
    const entry={target,event,handler};group.add(entry);
    // Register ownership before .on: an exceptional .on may add then throw.
    target.on(event,handler);return entry;
  }
  function removeOwned(group,entry){
    if(!entry||!group.has(entry))return;
    try{entry.target.off(entry.event,entry.handler);}catch(e){cleanupFailed=true;fault('detach',e);}
    finally{group.delete(entry);entry.target=null;entry.handler=null;}
  }
  function clearOwned(group){for(const entry of [...group])removeOwned(group,entry);group.clear();}
  function requestInfo(request){
    if(!pageAttached||boundPage.mainFrame()!==mainFrame)throw Error('main-frame ownership changed or unavailable');
    if(request.frame()!==mainFrame){state.ignoredSubframeRequests++;return null;}
    if(requests.has(request))return requests.get(request);
    const url=new URL(request.url());if(url.origin!==origin||!PATHS.includes(url.pathname))return null;
    const info={requestId:'browser-'+(++browserSerial),url:boundedText(url.href,2048),path:url.pathname,
      resourceType:boundedText(request.resourceType(),64)};
    requests.set(request,info);return info;
  }
  function attachPage(page){
    if(!accepting)throw Error('observer finished');if(pageAttachAttempted)throw Error('page already attached or attempted');
    pageAttachAttempted=true;boundPage=page;
    try{
      mainFrame=page.mainFrame();if(!mainFrame)throw Error('main frame unavailable');
      for(const event of ['request','requestfinished','requestfailed'])addOwned(pageListeners,page,event,guarded('browser-'+event,request=>{
        const info=requestInfo(request);if(!info)return;
        const detail={...info};if(event==='requestfailed'){
          const failure=request.failure();detail.failure=failure===null?null:{errorText:boundedText(failure?.errorText,1024)};
        }emit('browser-'+event,detail);
      }));
      addOwned(pageListeners,page,'response',guarded('browser-response',response=>{
        const info=requestInfo(response.request());if(info)emit('browser-response',{...info,status:response.status()});
      }));
      for(const event of ['domcontentloaded','load'])addOwned(pageListeners,page,event,guarded(event,()=>{
        if(!pageAttached||page.mainFrame()!==mainFrame)throw Error('main-frame ownership changed');
        emit(event,{url:boundedText(page.url(),2048),mainFrame:true});
      }));
      addOwned(pageListeners,page,'framenavigated',guarded('framenavigated',frame=>{
        if(frame!==mainFrame)return;if(!pageAttached||page.mainFrame()!==mainFrame)throw Error('main-frame ownership changed');
        emit('framenavigated',{url:boundedText(frame.url(),2048),mainFrame:true});
      }));
      addOwned(pageListeners,page,'pageerror',guarded('pageerror',e=>emit('pageerror',{error:errorRecord(e)})));
      pageAttached=true;
    }catch(e){fault('attach-page',e);clearOwned(pageListeners);boundPage=null;mainFrame=null;throw e;}
  }
  function serverProgress(binding){
    let bytesRead=binding.lastBytesRead,byteCounterState=binding.byteCounterState;
    if(binding.readBytes){
      try{
        bytesRead=binding.readBytes();
        if(bytesRead!==null&&(!Number.isSafeInteger(bytesRead)||bytesRead<0))throw Error('invalid source read count');
        byteCounterState='live-read';
      }catch(e){bytesRead=null;byteCounterState='unavailable';fault('server-byte-counter',e);}
      binding.lastBytesRead=bytesRead;
    }
    const response=binding.response;
    const responseFields=response?{status:response.statusCode,
      headersSent:typeof response.headersSent==='boolean'?response.headersSent:null,
      writableFinished:typeof response.writableFinished==='boolean'?response.writableFinished:null}:binding.lastResponseState;
    return {...binding.identity,bytesRead,byteCounterState,...responseFields,
      responseSnapshot:response?'live-read':'last-response-close'};
  }
  function openTargets(binding){
    return ['request','response','source'].filter(target=>binding[target+'State']==='open');
  }
  function releaseServer(binding,reason){
    if(binding.closed)return;binding.closed=true;
    clearOwned(binding.sourceListeners);clearOwned(binding.requestListeners);clearOwned(binding.responseListeners);servers.delete(binding);
    binding.request=null;binding.response=null;binding.source=null;binding.readBytes=null;
    binding.abortListener=null;binding.finishListener=null;
    if(reason==='terminal')state.serverBindings.terminalCleanups++;
    if(reason==='cutoff')state.serverBindings.cutoffCleanups++;
  }
  function closeTarget(binding,target){
    if(binding[target+'State']!=='open')return;
    binding[target+'State']='closed';clearOwned(binding[target+'Listeners']);binding[target]=null;
    if(target==='request')binding.abortListener=null;
    if(target==='response'){
      binding.finishListener=null;
      if(binding.sourceState!=='open'&&binding.readBytes){binding.readBytes=null;binding.byteCounterState='last-response-close';}
    }
    if(target==='source'){binding.readBytes=null;binding.byteCounterState='last-source-close';}
    if(openTargets(binding).length===0)releaseServer(binding,'terminal');
  }
  function serverHeaders(binding){
    if(!accepting||binding.closed||binding.responseState!=='open')return false;
    try{
      if(binding.headersObserved)throw Error('duplicate server header observation');
      const headersSent=binding.response.headersSent,status=binding.response.statusCode;
      emit('server-response-headers',{...binding.identity,status,headersSent:typeof headersSent==='boolean'?headersSent:null,
        boundary:'caller hook after original header-writing action',delivery:'NOT_ESTABLISHED'});
      if(headersSent!==true||!Number.isInteger(status)||status<100||status>999)throw Error('server headers were not committed at the caller hook');
      binding.headersObserved=true;return true;
    }catch(e){fault('server-headers',e);return false;}
  }
  function serverSource(binding,stream){
    if(!accepting||binding.closed)return false;
    if(binding.sourceAttempted){fault('attach-source',Error('source stream already attached or attempted'));return false;}
    if(binding.responseState!=='open'){
      fault('attach-source',Error('source observation must attach before response close'));return false;
    }
    try{
      binding.sourceAttempted=true;binding.source=stream;binding.sourceState='open';
      addOwned(binding.sourceListeners,stream,errorMonitor,guarded('server-source-error',error=>{
        if(binding.sourceState==='open')emit('server-source-error',{...binding.identity,error:errorRecord(error)});
      }));
      addOwned(binding.sourceListeners,stream,'close',guarded('server-source-close',()=>{
        if(binding.sourceState!=='open')return;
        try{emit('server-source-close',serverProgress(binding));}
        finally{closeTarget(binding,'source');}
      }));
      return true;
    }catch(e){
      fault('attach-source',e);clearOwned(binding.sourceListeners);binding.source=null;binding.sourceState='attachment-failed';return false;
    }
  }
  function refusedServer(reason){
    state.serverBindings.refused++;emit('server-binding-refused',{reason});
    return Object.freeze({admitted:false,reason,headersEmitted:()=>false,attachSource:()=>false});
  }
  function attachServer(request,response,input){
    if(!accepting)throw Error('observer finished');state.serverBindings.attempted++;
    try{
      if(!input||!PATHS.includes(input.path))throw Error('untracked source path');
      if(!Number.isSafeInteger(input.sourceBytes)||input.sourceBytes<0||typeof input.sourceSha256!=='string'
        ||!/^[a-f0-9]{64}$/.test(input.sourceSha256)||typeof input.readBytes!=='function')
        throw Error('primitive exact source identity and read counter required');
      if(!request||!response||typeof request.on!=='function'||typeof request.off!=='function'
        ||typeof response.on!=='function'||typeof response.off!=='function')throw Error('event emitter request and response required');
    }catch(e){fault('attach-server-config',e);throw e;}
    if(seenResponses.has(response)){fault('attach-server',Error('duplicate response binding'));return refusedServer('duplicate response');}
    if(cleanupFailed){state.overflow=true;return refusedServer('earlier listener cleanup failure');}
    if(servers.size>=maxActiveServerBindings){state.overflow=true;return refusedServer('active server binding limit');}
    seenResponses.add(response);
    const binding={identity:{requestId:'server-'+(++serverSerial),path:input.path,sourceBytes:input.sourceBytes,sourceSha256:input.sourceSha256,
      attribution:'caller-selected capture lease at request acceptance; not a browser request join'},
      request,response,readBytes:input.readBytes,source:null,requestListeners:new Set(),responseListeners:new Set(),sourceListeners:new Set(),
      requestState:'open',responseState:'open',sourceState:'unattached',lastBytesRead:null,byteCounterState:'unavailable',lastResponseState:null,
      closed:false,headersObserved:false,sourceAttempted:false,abortListener:null,finishListener:null};
    request=null;response=null;input=null;
    servers.add(binding);state.serverBindings.peakActive=Math.max(state.serverBindings.peakActive,servers.size);
    try{
      binding.finishListener=addOwned(binding.responseListeners,binding.response,'finish',guarded('server-finish',()=>{
        if(binding.responseState!=='open')return;
        try{emit('server-finish',serverProgress(binding));}
        finally{removeOwned(binding.responseListeners,binding.finishListener);binding.finishListener=null;}
      }));
      addOwned(binding.responseListeners,binding.response,'close',guarded('server-close',()=>{
        if(binding.responseState!=='open')return;
        try{
          const detail=serverProgress(binding);emit('server-close',detail);
          binding.lastResponseState={status:detail.status,headersSent:detail.headersSent,writableFinished:detail.writableFinished};
          if(detail.headersSent===true&&!binding.headersObserved)fault('server-headers-missing',Error('committed headers lack their explicit caller observation'));
        }finally{closeTarget(binding,'response');}
      }));
      addOwned(binding.responseListeners,binding.response,errorMonitor,guarded('server-error',error=>{
        if(binding.responseState==='open')emit('server-error',{...binding.identity,error:errorRecord(error)});
      }));
      addOwned(binding.requestListeners,binding.request,errorMonitor,guarded('server-request-error',error=>{
        if(binding.requestState==='open')emit('server-request-error',{...binding.identity,error:errorRecord(error)});
      }));
      binding.abortListener=addOwned(binding.requestListeners,binding.request,'aborted',guarded('server-request-aborted',()=>{
        if(binding.requestState!=='open')return;
        try{emit('server-request-aborted',{...binding.identity});}
        finally{removeOwned(binding.requestListeners,binding.abortListener);binding.abortListener=null;}
      }));
      addOwned(binding.requestListeners,binding.request,'close',guarded('server-request-close',()=>{
        if(binding.requestState!=='open')return;
        try{emit('server-request-close',{...binding.identity});}
        finally{closeTarget(binding,'request');}
      }));
      state.serverBindings.admitted++;emit('server-request-accepted',{...binding.identity});
      return Object.freeze({admitted:true,headersEmitted:()=>serverHeaders(binding),attachSource:stream=>serverSource(binding,stream)});
    }catch(e){fault('attach-server',e);releaseServer(binding,'attachment-failed');return refusedServer('listener attachment failed');}
  }
  function copyDetail(value,depth=0,budget={entries:0},seen=new Set()){
    if(value instanceof Error)return errorRecord(value);
    if(value===null||typeof value==='boolean')return value;
    if(typeof value==='string')return boundedText(value,2048);
    if(typeof value==='number'){if(!Number.isFinite(value))throw Error('nonfinite driver detail');return value;}
    if(!value||typeof value!=='object'||depth>6||seen.has(value))throw Error('unsupported or cyclic driver detail');
    const prototype=Object.getPrototypeOf(value),array=Array.isArray(value);
    if(!array&&prototype!==Object.prototype&&prototype!==null)throw Error('driver detail requires plain data or Error');
    seen.add(value);const out=array?[]:{};
    const descriptors=Object.getOwnPropertyDescriptors(value);
    if(array){
      const length=descriptors.length?.value;
      if(!Number.isSafeInteger(length)||length>64)throw Error('driver detail array bound exceeded');
      for(let i=0;i<length;i++)if(!Object.hasOwn(descriptors,String(i)))throw Error('sparse driver detail array');
      for(const key of Reflect.ownKeys(descriptors))if(descriptors[key].enumerable
        &&(typeof key!=='string'||!/^\d+$/.test(key)||String(Number(key))!==key||Number(key)>=length))
        throw Error('nonindex driver detail array field');
    }
    for(const key of Reflect.ownKeys(descriptors)){
      const descriptor=descriptors[key];if(!descriptor.enumerable)continue;
      if(typeof key!=='string'||!Object.hasOwn(descriptor,'value'))throw Error('driver detail accessor or symbol is not evaluated');
      if(++budget.entries>64)throw Error('driver detail entry bound exceeded');
      Object.defineProperty(out,key,{value:copyDetail(descriptor.value,depth+1,budget,seen),enumerable:true,writable:true,configurable:true});
    }
    seen.delete(value);return out;
  }
  function phase(event,detail={}){
    if(!accepting)return false;if(!PHASES.has(event))throw Error('unknown driver phase');
    try{
      const copy=copyDetail(detail);if(JSON.stringify(copy).length>8192)throw Error('driver detail exceeds retention bound');
      emit(event,copy);return true;
    }catch(e){fault('phase',e);emit(event,{retentionRejected:true,error:errorRecord(e)});return false;}
  }
  function finish(){
    if(result)return result;
    state.serverBindings.activeAtFinish=servers.size;
    for(const binding of servers){
      let hostNs=null;try{hostNs=stamp();}catch(e){fault('clock',e);}
      state.serverCutoffs.push({...binding.identity,hostNs,openTargets:openTargets(binding),
        reason:'collector ended before each applicable emitter close'});
    }
    if(servers.size)fault('server-lifecycle-cutoff',Error('collection ended with '+servers.size+' server observation(s) still active'));
    accepting=false;clearOwned(pageListeners);
    for(const binding of [...servers])releaseServer(binding,'cutoff');servers.clear();
    boundPage=null;mainFrame=null;requests=null;seenResponses=null;
    try{state.endedNs=stamp();}catch(e){fault('clock',e);state.endedNs=null;}
    result=freeze({...state,collectionComplete:pageAttached&&!state.overflow&&state.faults.length===0
      &&state.errorSerializationFaults===0&&!cleanupFailed,
      limitation:'collector completeness is not resource coverage; server header state and finish do not prove client receipt; requestfinished does not prove script evaluation, client digest, rendering, or physical display'});
    return result;
  }
  return Object.freeze({attachPage,attachServer,phase,finish});
}
module.exports={createObserver,PATHS};
