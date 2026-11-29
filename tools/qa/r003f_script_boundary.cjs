'use strict';

// Optional diagnostic recipe. No browser/server is started by importing this file.
// This function must remain self-contained: Playwright serializes it into a new
// document before product scripts run. The one exposed binding is diagnostic;
// it does not replace any product global, source byte, event or clock.
function installScriptBoundary(options) {
  const state={schema:'r003f-script-boundary-local/1',observedResources:0,
    droppedMessages:0,bridgeRejections:0,pendingBridgeCalls:0,overflow:false,
    faults:[],bridgeStreamComplete:false,scriptEvaluationSuccess:'NOT_ESTABLISHED',nativeQualified:false};
  const attached=[],elements=new WeakMap();
  let active=true,ordinal=0,elementSerial=0,lastTime=null,bridge=null;
  const copy=value=>JSON.parse(JSON.stringify(value));
  const snapshot=()=>copy(state);
  function fault(phase,error) {
    let message;
    try {message=String(error?.message??error);} catch {message='unreadable diagnostic error';}
    if(message.length>1024)state.overflow=true;
    if(state.faults.length<4)state.faults.push({phase,message:message.slice(0,1024)});
    else state.overflow=true;
  }
  function removeListeners() {
    for(const [target,name,fn] of attached.splice(0)){
      try {target.removeEventListener(name,fn,true);} catch(error){fault('detach',error);}
    }
  }
  function pageTime() {
    try {
      const value=performance.now();
      if(!Number.isFinite(value)||value<0||(lastTime!==null&&value<lastTime))throw Error('page clock unavailable or reversed');
      lastTime=value;return value;
    } catch(error){fault('page-clock',error);return null;}
  }
  function send(kind,detail) {
    if(typeof bridge!=='function')return;
    const currentOrdinal=++ordinal;
    if(currentOrdinal>options.maxEvents+4){state.droppedMessages++;state.overflow=true;active=false;removeListeners();return;}
    if(state.pendingBridgeCalls>=options.maxInFlight){state.droppedMessages++;state.overflow=true;return;}
    const message={schema:'r003f-script-boundary-message/1',ownerToken:options.ownerToken,
      documentURL:options.documentURL,ordinal:currentOrdinal,kind,pageNowMs:pageTime(),
      observedResources:state.observedResources,droppedMessages:state.droppedMessages,
      bridgeRejections:state.bridgeRejections,pendingBridgeCalls:state.pendingBridgeCalls,
      overflow:state.overflow,faults:copy(state.faults),detail};
    state.pendingBridgeCalls++;
    try {
      const pending=bridge(message);
      if(!pending||typeof pending.then!=='function')throw Error('binding did not return a promise');
      pending.then(()=>{state.pendingBridgeCalls--;},error=>{
        state.pendingBridgeCalls--;state.bridgeRejections++;fault('bridge-rejected',error);
      });
    } catch(error){state.pendingBridgeCalls--;state.bridgeRejections++;fault('bridge-call',error);}
  }
  function dispose(reason='caller-dispose') {
    if(!active)return snapshot();
    active=false;removeListeners();send('disposed',{reason});return snapshot();
  }
  function bounded(value,maximum) {
    if(typeof value!=='string')throw Error('DOM metadata is not text');
    if(value.length>maximum){state.overflow=true;throw Error('DOM metadata exceeds bound');}
    return value;
  }
  function onResource(event) {
    if(!active||event.isTrusted!==true||!['load','error'].includes(event.type))return;
    try {
      const node=event.target;
      if(!node||node.ownerDocument!==document||node.namespaceURI!=='http://www.w3.org/1999/xhtml')return;
      const tag=node.tagName;if(tag!=='SCRIPT'&&tag!=='LINK')return;
      const attribute=tag==='SCRIPT'?'src':'href';
      const raw=node.getAttribute(attribute);if(raw===null)return;
      bounded(raw,2048);
      const url=new URL(bounded(node[attribute],2048));
      const owner=new URL(options.documentURL);
      if(url.origin!==owner.origin||url.search||url.hash)return;
      const scripts=['/config.js','/real-sky/native-sky.js','/real-sky/native-data.js'];
      if(tag==='SCRIPT'&&!scripts.includes(url.pathname))return;
      const rel=tag==='LINK'?bounded(node.getAttribute('rel')??'',128):null;
      if(tag==='LINK'&&(url.pathname!=='/real-sky/native-sky.css'||!rel.toLowerCase().split(/\s+/).includes('stylesheet')))return;
      if(!elements.has(node))elements.set(node,'element-'+(++elementSerial));
      state.observedResources++;
      if(state.observedResources>options.maxEvents){state.overflow=true;dispose('resource-bound');return;}
      send('resource',{elementId:elements.get(node),eventType:event.type,isTrusted:true,
        tagName:tag,path:url.pathname,scriptType:tag==='SCRIPT'?bounded(node.getAttribute('type')??'',128):null,
        asyncAttribute:tag==='SCRIPT'?node.hasAttribute('async'):null,
        deferAttribute:tag==='SCRIPT'?node.hasAttribute('defer'):null,rel});
    } catch(error){fault('resource-event',error);send('fault',{phase:'resource-event'});}
  }
  function onPageHide(event){if(event.isTrusted===true)dispose('pagehide');}
  function add(target,name,fn){attached.push([target,name,fn]);target.addEventListener(name,fn,true);}
  try {
    if(window.top!==window)return Object.freeze({snapshot,dispose});
    const actual=new URL(location.href);actual.hash='';
    if(actual.href!==options.documentURL)return Object.freeze({snapshot,dispose});
    bridge=window[options.bindingName];
    if(typeof bridge!=='function')throw Error('diagnostic binding unavailable');
    if(document.readyState!=='loading')throw Error('observer must install before document scripts');
    add(document,'load',onResource);add(document,'error',onResource);add(window,'pagehide',onPageHide);
    send('installed',{readyState:document.readyState,documentKind:'top-level'});
  } catch(error){fault('installation',error);removeListeners();active=false;send('fault',{phase:'installation'});}
  return Object.freeze({snapshot,dispose});
}

function deepFreeze(value) {
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
    for(const child of Object.values(value))deepFreeze(child);Object.freeze(value);
  }
  return value;
}

// Lifetime is a fresh page through its caller-owned close. No evaluation call or
// new timeout is introduced to query a hung page. Exposed bindings are removed
// by page/context disposal, not by an API unavailable in Playwright 1.58.
async function attachScriptBoundary(page,{targetURL,contextId,pageId,
  bindingName='__r003fScriptBoundary_'+require('node:crypto').randomBytes(8).toString('hex'),
  maxEvents=128,maxInFlight=8,now=()=>process.hrtime.bigint()}={}) {
  if(typeof targetURL!=='string'||targetURL.length>4096)throw Error('bounded target URL required');
  const target=new URL(targetURL);target.hash='';
  if(target.protocol!=='http:'||!['127.0.0.1','[::1]'].includes(target.hostname)||target.username||target.password||target.pathname!=='/index.html')
    throw Error('exact loopback index document required');
  for(const id of [contextId,pageId])if(typeof id!=='string'||!id||id.length>128)throw Error('bounded owner identity required');
  if(typeof bindingName!=='string'||!/^__[A-Za-z0-9_]{1,100}$/.test(bindingName))throw Error('bounded diagnostic binding name required');
  if(!Number.isSafeInteger(maxEvents)||maxEvents<1||maxEvents>256||!Number.isSafeInteger(maxInFlight)||maxInFlight<1||maxInFlight>16)
    throw Error('invalid collection bound');
  if(page.url()!=='about:blank'||page.isClosed())throw Error('fresh open about:blank page required');
  const frame=page.mainFrame(),context=page.context();
  if(!frame||!context)throw Error('page owner unavailable');
  const ownerToken=require('node:crypto').randomBytes(16).toString('hex');
  const state={schema:'r003f-script-boundary-host/1',contextId,pageId,documentURL:target.href,
    ownerToken,bindingName,events:[],faults:[],overflow:false,installed:false,closed:false,
    bridgeStreamComplete:false,scriptEvaluationSuccess:'NOT_ESTABLISHED',nativeQualified:false,
    clock:'host process.hrtime.bigint nanoseconds and page performance milliseconds; do not subtract across clocks',
    limits:['DOM load is not successful evaluation or asynchronous startup',
      'Missing events do not prove nonexecution','No client-byte or server-request join is established',
      'Bridge loss after its last received message cannot be excluded','No native event or overhead qualification is conferred']};
  let installing=true,installRace=false,lastOrdinal=0,lastResources=0,lastNs=null,navigations=0,finished=null,accepting=true;
  const listeners=[];
  function fault(phase,error) {
    let message;try{message=String(error?.message??error);}catch{message='unreadable diagnostic error';}
    if(message.length>1024)state.overflow=true;
    if(state.faults.length<32)state.faults.push({phase,message:message.slice(0,1024)});else state.overflow=true;
  }
  function stamp(){const n=now();if(typeof n!=='bigint'||n<0n||(lastNs!==null&&n<lastNs))throw Error('host monotonic clock unavailable or reversed');lastNs=n;return n.toString();}
  function detach(){for(const [name,fn] of listeners.splice(0)){try{page.off(name,fn);}catch(e){fault('detach',e);}}}
  function on(name,fn){listeners.push([name,fn]);page.on(name,fn);}
  function reject(message){const error=Error(message);fault('binding',error);throw error;}
  const receive=(source,message)=>{
    if(!accepting||state.closed)return {accepted:false,reason:'page closed'};
    try {
      if(source?.page!==page||source?.frame!==frame||source?.browserContext!==context||page.mainFrame()!==frame)return reject('binding owner mismatch');
      const current=new URL(page.url());current.hash='';if(current.href!==target.href)return reject('document owner mismatch');
      const raw=JSON.stringify(message);if(typeof raw!=='string'||raw.length>8192)return reject('bounded bridge message required');
      const data=JSON.parse(raw);
      if(data.schema!=='r003f-script-boundary-message/1'||data.ownerToken!==ownerToken||data.documentURL!==target.href)return reject('message owner mismatch');
      if(!Number.isSafeInteger(data.ordinal)||data.ordinal!==lastOrdinal+1)return reject('bridge ordinal gap or replay');
      if(!['installed','resource','disposed','fault'].includes(data.kind))return reject('unknown message kind');
      if(data.kind==='installed'&&(state.installed||data.ordinal!==1))return reject('repeated document installation');
      if(data.kind!=='installed'&&!state.installed)return reject('resource before installation');
      if(!Number.isFinite(data.pageNowMs)||data.pageNowMs<0)return reject('page clock unavailable');
      for(const k of ['observedResources','droppedMessages','bridgeRejections','pendingBridgeCalls'])
        if(!Number.isSafeInteger(data[k])||data[k]<0)return reject('invalid bridge counter');
      if(data.observedResources<lastResources||data.observedResources>maxEvents+1||data.pendingBridgeCalls>=maxInFlight)return reject('invalid bridge counter progression');
      if(typeof data.overflow!=='boolean'||!Array.isArray(data.faults)||data.faults.length>4||!data.detail||typeof data.detail!=='object'||Array.isArray(data.detail))return reject('invalid bridge status');
      if(data.faults.some(f=>!f||typeof f.phase!=='string'||f.phase.length>64||typeof f.message!=='string'||f.message.length>1024))return reject('invalid bridge fault');
      const d=data.detail;
      if(data.kind==='installed'&&(d.readyState!=='loading'||d.documentKind!=='top-level'||data.observedResources!==0))return reject('invalid installation detail');
      if(data.kind==='resource'){
        const script=d.tagName==='SCRIPT',link=d.tagName==='LINK';
        if(!/^element-[1-9][0-9]*$/.test(d.elementId)||typeof d.elementId!=='string'||d.elementId.length>64||
          !['load','error'].includes(d.eventType)||d.isTrusted!==true||(!script&&!link)||
          (script&&(!['/config.js','/real-sky/native-sky.js','/real-sky/native-data.js'].includes(d.path)||typeof d.scriptType!=='string'||d.scriptType.length>128||typeof d.asyncAttribute!=='boolean'||typeof d.deferAttribute!=='boolean'||d.rel!==null))||
          (link&&(d.path!=='/real-sky/native-sky.css'||d.scriptType!==null||d.asyncAttribute!==null||d.deferAttribute!==null||typeof d.rel!=='string'||d.rel.length>128||!d.rel.toLowerCase().split(/\s+/).includes('stylesheet'))))return reject('invalid resource detail');
        if(data.observedResources!==lastResources+1)return reject('invalid resource counter');
      }
      if(data.kind==='fault'&&(typeof d.phase!=='string'||d.phase.length>64))return reject('invalid fault detail');
      if(data.kind==='disposed'&&!['caller-dispose','resource-bound','pagehide'].includes(d.reason))return reject('invalid disposal detail');
      if(state.events.length>=maxEvents+4){state.overflow=true;return reject('host collection bounded');}
      if(data.overflow||data.droppedMessages||data.bridgeRejections||data.faults.length)state.overflow=true;
      const hostNs=stamp();lastOrdinal=data.ordinal;lastResources=data.observedResources;if(data.kind==='installed')state.installed=true;
      state.events.push({hostNs,...data});return {accepted:true};
    } catch(error){
      if(!state.faults.length||state.faults.at(-1).message!==error.message)fault('binding',error);
      throw error;
    }
  };
  try {
    on('framenavigated',changed=>{
      if(changed!==frame)return;navigations++;
      if(installing){installRace=true;fault('installation','navigation during installation');}
      if(navigations>1)fault('document-lifetime','second main-frame navigation');
    });
    on('close',()=>{state.closed=true;accepting=false;detach();});
    await page.exposeBinding(bindingName,receive);
    await page.addInitScript(installScriptBoundary,{documentURL:target.href,ownerToken,bindingName,maxEvents,maxInFlight});
    if(installRace||page.url()!=='about:blank'||page.isClosed())throw Error('navigation or close during installation');
    installing=false;
  } catch(error){accepting=false;fault('installation',error);detach();throw error;}
  function finish() {
    if(finished)return finished;
    if(!page.isClosed())throw Error('close the owned page before finalizing the observer');
    accepting=false;state.closed=true;detach();
    finished=deepFreeze(JSON.parse(JSON.stringify({...state,
      hostCollectionComplete:state.installed&&!state.overflow&&state.faults.length===0,
      bindingCleanup:'page/context lifetime; no public remove-binding call used'})));
    return finished;
  }
  return Object.freeze({finish});
}

module.exports={attachScriptBoundary,installScriptBoundary};
