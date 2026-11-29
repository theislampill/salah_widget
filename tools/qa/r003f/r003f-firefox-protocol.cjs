'use strict';

// Cell 2A/2B only. No Playwright import, launcher, page permit or process owner.
const {createHash} = require('node:crypto');
const {types} = require('node:util');
const SOURCE_IDENTITY = Object.freeze({
  playwrightVersion: '1.62.1',
  coreBundleSha256: '9393fa79e1c67c74edc26b610d65a4f7ed73d345a762465cc88340a33a2454ac',
  typesSha256: '6c688250f2b7061cec3a17ab8797671137b653f8c4e81a6df3190cb112a7579a',
  api: 'firefox.launchServer',
  protocol: 'Firefox/Juggler',
});
const BOUNDS = Object.freeze({messageBytes:16*1024*1024, pageBytes:32*1024*1024,
  attemptBytes:64*1024*1024, pageEvents:4096, attemptEvents:8192,
  parsedDepth:64, parsedNodes:65536, pages:2, pendingAttachments:2,
  attachmentLagEvents:128, persistenceMs:1000});
const CEILING = Object.freeze({nativeQualified:false, runtimeAdmitted:false,
  processQualified:false, durableCustody:false, pagePermit:null});
const OWNED_SNAPSHOTS = new WeakMap();
function sha(text) { return createHash('sha256').update(text).digest('hex'); }
function plain(value) {
  return value !== null && typeof value === 'object' && !types.isProxy(value) &&
    Object.getPrototypeOf(value) === Object.prototype;
}
function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}
function sourceMatches(value) {
  if (!plain(value)) return false;
  const d = Object.getOwnPropertyDescriptors(value);
  return Reflect.ownKeys(d).length === Object.keys(SOURCE_IDENTITY).length &&
    Object.entries(SOURCE_IDENTITY).every(([k,v]) => d[k] && 'value' in d[k] && d[k].value === v);
}
function parsedFault(value) {
  let nodes=0;
  const stack=[{value,depth:0}];
  while(stack.length) {
    const item=stack.pop();
    if (++nodes>BOUNDS.parsedNodes || item.depth>BOUNDS.parsedDepth) return 'parsed-structure-limit';
    if (typeof item.value==='number' && !Number.isFinite(item.value)) return 'json-number';
    if (item.value && typeof item.value==='object') {
      for(const child of Object.values(item.value)) stack.push({value:child,depth:item.depth+1});
    }
  }
  return null;
}
function duplicateJsonKeys(text) {
  // JSON.parse has already established grammar. Scan only object-key positions;
  // decoded key equality also detects equivalent escaped spellings. Raw stays exact.
  const stack=[];
  for(let i=0;i<text.length;i++) {
    const ch=text[i];
    if(ch==='"') {
      const start=i++;
      for(;i<text.length;i++) {
        if(text[i]==='\\') {i++;continue;}
        if(text[i]==='"')break;
      }
      const top=stack[stack.length-1];
      if(top && top.object && top.key) {
        const key=JSON.parse(text.slice(start,i+1));
        if(top.keys.has(key))return true;
        top.keys.add(key);top.key=false;
      }
    } else if(ch==='{')stack.push({object:true,key:true,keys:new Set()});
    else if(ch==='[')stack.push({object:false});
    else if(ch==='}' || ch===']')stack.pop();
    else if(ch===',' && stack.length && stack[stack.length-1].object)stack[stack.length-1].key=true;
  }
  return false;
}
function createCollector(options) {
  if (!plain(options)) throw new TypeError('source identity/options must be plain data');
  const descriptor = Object.getOwnPropertyDescriptors(options);
  if (Reflect.ownKeys(descriptor).length !== 2 || !descriptor.sourceIdentity ||
      !('value' in descriptor.sourceIdentity) || !sourceMatches(descriptor.sourceIdentity.value) ||
      !descriptor.now || !('value' in descriptor.now) || typeof descriptor.now.value !== 'function')
    throw new TypeError('source identity or receipt clock is not the pinned source input');
  const now = descriptor.now.value;
  const records = [], failures = new Map();
  const owner={revision:0};
  let ordinal = 0, clockValid = true, lastTime = null, startedAtMs = null;
  let loss = false, sealed = false, logging = false, readingClock = false;
  let observedBytes=0, retainedBytes=0, droppedMessages=0, persisting=false;
  let acknowledgedThrough=0;
  function fault(code, lost = false) {
    if (!failures.has(code)) {
      failures.set(code, Object.freeze({code, ordinal}));owner.revision++;
    }
    if (lost) loss = true;
  }
  function stamp() {
    if (!clockValid) return null;
    readingClock = true;
    try {
      const time = now();
      // A nested logger call invalidates this still-running sample permanently.
      if (!clockValid) return null;
      if (typeof time !== 'number' || !Number.isFinite(time) || time < 0 ||
          (lastTime !== null && time < lastTime)) throw new Error('invalid receipt clock');
      lastTime = time;
      return time;
    } catch (_) {
      clockValid = false;
      fault('receipt-clock');
      return null;
    } finally { readingClock = false; }
  }
  startedAtMs = stamp();
  const logger = Object.freeze({
    isEnabled(name, severity) {
      try {
        if (name === 'protocol' && severity === 'verbose') return true;
        fault('logger-selector', true);
      } catch (_) { fault('logger-callback', true); }
      return false;
    },
    log(name, severity, raw, args, hints) {
      let entered = false;
      try {
        if (ordinal===Number.MAX_SAFE_INTEGER) { fault('ordinal-overflow',true); return; }
        const recordOrdinal=++ordinal, recordIndex=records.length;
        owner.revision++;
        const reentrant=logging || readingClock;
        if (reentrant) { clockValid=false;fault('logger-reentrant'); }
        else { logging=true;entered=true; }
        const receivedAtMs = reentrant?null:stamp();
        if (sealed) fault('late-message-after-seal');
        if (name !== 'protocol' || severity !== 'verbose' || !Array.isArray(args) ||
            types.isProxy(args) || args.length !== 0 || Reflect.ownKeys(args).length !== 1 ||
            !plain(hints) || Reflect.ownKeys(hints).length !== 0) fault('logger-envelope', true);
        if (typeof raw !== 'string') { fault('logger-message', true); return; }
        const bytes=Buffer.byteLength(raw);
        observedBytes=Math.min(Number.MAX_SAFE_INTEGER,observedBytes+bytes);
        if (recordOrdinal>BOUNDS.attemptEvents) {
          droppedMessages++; fault('attempt-event-limit',true); return;
        }
        if (bytes>BOUNDS.messageBytes || observedBytes>BOUNDS.attemptBytes) {
          droppedMessages++;
          fault(bytes>BOUNDS.messageBytes?'message-byte-limit':'attempt-byte-limit',true);
          records.splice(recordIndex,0,Object.freeze({ordinal:recordOrdinal,receivedAtMs,direction:null,raw:null,
            bytes,sha256:sha(raw),parsed:null,omitted:true}));
          return;
        }
        retainedBytes+=bytes;
        let direction = null, parsed = null;
        if (raw.startsWith('SEND ► ')) direction = 'send';
        else if (raw.startsWith('◀ RECV ')) direction = 'receive';
        else fault('logger-prefix', true);
        if (direction) {
          try {
            const json=raw.slice(7);
            parsed = JSON.parse(json);
            if (!plain(parsed)) { parsed = null; fault('json-object', true); }
            else {
              const invalid=parsedFault(parsed);
              if(invalid) {parsed=null;fault(invalid,true);}
              else if(duplicateJsonKeys(json)) {parsed=null;fault('json-ambiguous',true);}
              else freeze(parsed);
            }
          } catch (_) { parsed = null; fault('json-parse', true); }
        }
        // Insert at callback entry position, before any nested callback's record.
        records.splice(recordIndex,0,Object.freeze({ordinal:recordOrdinal, receivedAtMs, direction, raw,
          bytes, sha256:sha(raw), parsed, omitted:false}));
      } catch (_) { fault('logger-callback', true); }
      finally { if (entered) logging=false; }
    },
  });
  function snapshot() {
    const result=freeze({schema:'R003F/firefox-protocol-raw/1', evidenceKind:'inert-source-control',
      assertedSourceIdentity:SOURCE_IDENTITY, sourceExecutionEstablished:false, ...CEILING,
      startedAtMs, clockValid, seen:ordinal, retained:records.length, loss, sealed,
      observedBytes,retainedBytes,droppedMessages,bounds:BOUNDS,acknowledgedThrough,persisting,
      faulted:failures.size !== 0, faults:[...failures.values()], records:records.slice()});
    OWNED_SNAPSHOTS.set(result,{owner,revision:owner.revision});
    return result;
  }
  async function persist(sink) {
    // Capture the writer once. It is not a runtime/durable-custody admission seam.
    let write;
    try {
      if (!plain(sink)) throw new Error('sink shape');
      const descriptors=Object.getOwnPropertyDescriptors(sink);
      if (Reflect.ownKeys(descriptors).length!==1 || !descriptors.write ||
          !('value' in descriptors.write) || typeof descriptors.write.value!=='function') throw new Error('sink shape');
      write=descriptors.write.value;
    } catch (_) { fault('sink-shape'); return freeze({ok:false,acknowledgedThrough,...CEILING}); }
    if (!sealed || persisting) {
      fault(persisting?'sink-concurrent':'sink-unsealed');
      return freeze({ok:false,acknowledgedThrough,...CEILING});
    }
    persisting=true;
    owner.revision++;
    const prefix=records.slice(), start=stamp();
    let stopped=false, timer, reason=null;
    try {
      const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{
        stopped=true;reason='sink-timeout';reject(new Error('sink timeout'));
      },BOUNDS.persistenceMs);});
      const work=(async()=>{
        for (const record of prefix) {
          if (stopped) return;
          if (record.omitted) continue;
          const ack=await write.call(undefined,record);
          if (stopped) return;
          if (!plain(ack)) {reason='sink-ack';throw new Error('ack shape');}
          const d=Object.getOwnPropertyDescriptors(ack);
          if (Reflect.ownKeys(d).length!==3 || !['ordinal','bytes','sha256'].every(k=>d[k] && 'value' in d[k]) ||
              d.ordinal.value!==record.ordinal || d.bytes.value!==record.bytes || d.sha256.value!==record.sha256) {
            reason='sink-ack';throw new Error('ack identity');
          }
          acknowledgedThrough=Math.max(acknowledgedThrough,record.ordinal);
          owner.revision++;
          const completed=stamp();
          if (start!==null && completed!==null && completed-start>BOUNDS.persistenceMs) {
            reason='sink-timeout';throw new Error('late ack');
          }
        }
      })();
      await Promise.race([work,timeout]);
    } catch (_) { fault(reason || 'sink-failure'); }
    finally { stopped=true;clearTimeout(timer);persisting=false;owner.revision++; }
    return freeze({ok:failures.size===0 && !loss && acknowledgedThrough===ordinal,
      acknowledgedThrough,...CEILING});
  }
  return Object.freeze({logger,snapshot,persist,seal(){ sealed = true;owner.revision++;return snapshot(); }});
}

function opaque(value) { return typeof value==='string' && value.length>0; }
function commandId(value) { return opaque(value) || (typeof value==='number' && Number.isSafeInteger(value)); }
function idKey(value) { return JSON.stringify([typeof value,value]); }
function commandKey(session,id) { return JSON.stringify([session,typeof id,id]); }
function ownIntent(input) {
  if (!plain(input)) throw new TypeError('intent must be plain data');
  const d=Object.getOwnPropertyDescriptors(input);
  if (Reflect.ownKeys(d).length!==2 || !d.contextCommandId || !('value' in d.contextCommandId) ||
      !commandId(d.contextCommandId.value) || !d.pageCommandIds || !('value' in d.pageCommandIds))
    throw new TypeError('intent must name actual command identities');
  const array=d.pageCommandIds.value;
  if (!Array.isArray(array) || types.isProxy(array)) throw new TypeError('page identities must be a plain dense array');
  const a=Object.getOwnPropertyDescriptors(array), length=a.length && a.length.value;
  if (!Number.isInteger(length) || length<1 || length>BOUNDS.pages || Reflect.ownKeys(a).length!==length+1)
    throw new TypeError('page identity population');
  const pages=[];
  for(let i=0;i<length;i++) {
    if (!a[i] || !('value' in a[i]) || !commandId(a[i].value)) throw new TypeError('page identity array');
    pages.push(a[i].value);
  }
  if (new Set(pages.map(idKey)).size!==pages.length || pages.some(id=>idKey(id)===idKey(d.contextCommandId.value)))
    throw new TypeError('distinct command identities required');
  return {contextCommandId:d.contextCommandId.value,pageCommandIds:pages};
}
function envelope(record) {
  const m=record.parsed;
  if (!plain(m)) return null;
  if (Object.hasOwn(m,'sessionId') && typeof m.sessionId!=='string') return null;
  const session=Object.hasOwn(m,'sessionId')?m.sessionId:'';
  let kind, allowed;
  if (record.direction==='send') {
    kind='command';allowed=['id','sessionId','method','params'];
    if (!commandId(m.id) || !opaque(m.method) || (Object.hasOwn(m,'params') && !plain(m.params))) return null;
  } else if (record.direction==='receive' && Object.hasOwn(m,'id')) {
    kind='response';allowed=['id','sessionId','result','error'];
    if (!commandId(m.id) || Object.hasOwn(m,'result')===Object.hasOwn(m,'error') ||
        (Object.hasOwn(m,'result') && !plain(m.result)) || (Object.hasOwn(m,'error') && !plain(m.error))) return null;
  } else if (record.direction==='receive') {
    kind='event';allowed=['sessionId','method','params'];
    if (!opaque(m.method) || (Object.hasOwn(m,'params') && !plain(m.params))) return null;
  } else return null;
  if (Object.keys(m).some(k=>!allowed.includes(k))) return null;
  return {record,m,session,kind};
}

/** Deterministic projection of a current owned snapshot. This grants no operation. */
function project(snapshot, selection) {
  const custody=OWNED_SNAPSHOTS.get(snapshot);
  if (!custody) throw new TypeError('an owned collector snapshot is required');
  const intent=ownIntent(selection);
  const faults=[], faultKeys=new Set();
  let faultCount=0;
  function fail(code,ordinal=0) {
    const key=code+':'+ordinal;
    if (faultKeys.has(key)) return;
    faultKeys.add(key);faultCount++;
    // The raw records are retained separately. Avoid an unbounded derived error list.
    if (faults.length<128) faults.push({code,ordinal});
  }
  for(const f of snapshot.faults)fail(f.code,f.ordinal);
  if (custody.revision!==custody.owner.revision)fail('stale-snapshot');
  if (!snapshot.sealed)fail('collector-unsealed');
  if (snapshot.persisting)fail('sink-pending');
  if (snapshot.loss)fail('collector-loss');
  if (!snapshot.clockValid)fail('receipt-clock');
  const messages=[], commands=new Map(), byId=new Map();
  for(const record of snapshot.records) {
    const e=envelope(record);
    if (!e) {fail('protocol-envelope',record.ordinal);continue;}
    messages.push(e);
    if (e.kind==='command') {
      const key=commandKey(e.session,e.m.id), global=idKey(e.m.id);
      if (commands.has(key) || byId.has(global)) {fail('command-id-duplicate',record.ordinal);continue;}
      const c={...e,response:null};commands.set(key,c);byId.set(global,c);
    } else if (e.kind==='response') {
      const c=commands.get(commandKey(e.session,e.m.id));
      if (!c)fail('response-unmatched',record.ordinal);
      else if(c.response)fail('response-duplicate',record.ordinal);
      else {c.response=e;if(Object.hasOwn(e.m,'error'))fail('command-error',record.ordinal);}
    }
  }
  for(const c of commands.values())if(!c.response)fail('command-response-missing',c.record.ordinal);
  const context=byId.get(idKey(intent.contextCommandId));
  let contextId=null;
  if (!context || context.m.method!=='Browser.createBrowserContext' || context.session!=='' ||
      !context.m.params || context.m.params.removeOnDetach!==true) fail('context-command');
  else if (!context.response || !context.response.m.result || !opaque(context.response.m.result.browserContextId))
    fail('context-response',context.record.ordinal);
  else contextId=context.response.m.result.browserContextId;
  const contextCommands=[...commands.values()].filter(c=>c.m.method==='Browser.createBrowserContext');
  if(contextCommands.length!==1 || contextCommands[0]!==context)fail('context-selection');
  const selected=new Set(intent.pageCommandIds.map(idKey));
  for(const c of commands.values())
    if(c.m.method==='Browser.newPage' && !selected.has(idKey(c.m.id)))fail('page-selection',c.record.ordinal);

  const attachments=[], byTarget=new Map(), bySession=new Map(), detaches=new Map();
  for(const e of messages) {
    if(e.kind!=='event' || e.m.method!=='Browser.attachedToTarget')continue;
    const p=e.m.params, t=p && p.targetInfo;
    if(e.session!=='' || !plain(p) || !plain(t) || t.type!=='page' ||
       !opaque(p.sessionId) || !opaque(t.targetId) || !opaque(t.browserContextId)) {
      fail('attachment-shape',e.record.ordinal);continue;
    }
    const a={event:e,sessionId:p.sessionId,targetId:t.targetId,contextId:t.browserContextId,
      openerId:t.openerId,ordinal:e.record.ordinal};
    attachments.push(a);
    if(byTarget.has(a.targetId) || bySession.has(a.sessionId)) {fail('attachment-duplicate',a.ordinal);continue;}
    byTarget.set(a.targetId,a);bySession.set(a.sessionId,a);
  }
  for(const e of messages) {
    if(e.kind!=='event' || e.m.method!=='Browser.detachedFromTarget')continue;
    const p=e.m.params;
    if(e.session!=='' || !plain(p) || !opaque(p.targetId)) {fail('detach-shape',e.record.ordinal);continue;}
    if(detaches.has(p.targetId))fail('detach-duplicate',e.record.ordinal);
    else detaches.set(p.targetId,e);
  }
  const pages=[], pageBySession=new Map(), pageByTarget=new Map(), rootOwners=new Map();
  function rootOwned(ordinal,page) {if(ordinal)rootOwners.set(ordinal,page);}
  for(const id of intent.pageCommandIds) {
    const c=byId.get(idKey(id));
    if(!c || c.m.method!=='Browser.newPage' || c.session!=='') {fail('page-command');continue;}
    if(!contextId || !c.m.params || c.m.params.browserContextId!==contextId ||
       !context.response || c.record.ordinal<=context.response.record.ordinal)fail('page-context',c.record.ordinal);
    const response=c.response, targetId=response && response.m.result && response.m.result.targetId;
    if(!opaque(targetId)) {fail('page-response',c.record.ordinal);continue;}
    const a=byTarget.get(targetId);
    if(!a) {fail('page-attachment',c.record.ordinal);continue;}
    if(a.contextId!==contextId || a.openerId)fail('page-context',a.ordinal);
    if(a.ordinal<c.record.ordinal)fail('attachment-order',a.ordinal);
    if(Math.abs(response.record.ordinal-a.ordinal)>BOUNDS.attachmentLagEvents)fail('attachment-lag',a.ordinal);
    const detached=detaches.get(targetId);
    if(!detached)fail('page-detach-missing',a.ordinal);
    else if(detached.record.ordinal<=a.ordinal)fail('detach-order',detached.record.ordinal);
    const p={createCommandId:id,targetId,sessionId:a.sessionId,contextId,
      attachOrdinal:a.ordinal,responseOrdinal:response.record.ordinal,
      detachOrdinal:detached?detached.record.ordinal:null,rawMessages:0,rawBytes:0,
      frameId:null,blank:null,navigation:null,requests:new Map(),frames:new Map(),close:null};
    pages.push(p);
    if(pageBySession.has(p.sessionId) || pageByTarget.has(p.targetId))fail('page-identity-duplicate',a.ordinal);
    else {pageBySession.set(p.sessionId,p);pageByTarget.set(p.targetId,p);}
    for(const ordinal of [c.record.ordinal,response.record.ordinal,a.ordinal,p.detachOrdinal])rootOwned(ordinal,p);
  }
  for(const a of attachments)if(!pageByTarget.has(a.targetId))fail('unselected-target',a.ordinal);
  for(const [target,e]of detaches)if(!pageByTarget.has(target))fail('unselected-detach',e.record.ordinal);
  // Awaiting an exact response is bounded by events and attachment population.
  for(const e of messages) {
    let pending=0;
    for(const a of attachments) {
      const p=pageByTarget.get(a.targetId);
      if(a.ordinal<=e.record.ordinal && (!p || p.responseOrdinal>e.record.ordinal))pending++;
    }
    if(pending>BOUNDS.pendingAttachments) {fail('attachment-limit',e.record.ordinal);break;}
  }
  const classifications=[];
  const passive=new Set(['Page.ready','Page.uncaughtError','Page.dialogOpened','Page.dialogClosed',
    'Page.bindingCalled','Page.fileChooserOpened','Page.linkClicked','Page.screencastFrame',
    'Runtime.executionContextCreated','Runtime.executionContextDestroyed','Runtime.executionContextsCleared','Runtime.console']);
  function mainFrame(p,params,ordinal) {
    if(!params || !opaque(params.frameId) || params.frameId!==p.frameId || p.frames.get(params.frameId)!==true) {
      fail('frame-unknown',ordinal);return false;
    }
    return true;
  }
  function lifecycle(interval,params,ordinal) {
    if(!interval) {fail('lifecycle-interval',ordinal);return;}
    if(params.name!=='DOMContentLoaded' && params.name!=='load') {fail('lifecycle-name',ordinal);return;}
    if(interval.lifecycle.some(e=>e.name===params.name))fail('lifecycle-duplicate',ordinal);
    if((params.name==='load' && !interval.lifecycle.some(e=>e.name==='DOMContentLoaded')) ||
       (params.name==='DOMContentLoaded' && interval.lifecycle.some(e=>e.name==='load')))fail('lifecycle-order',ordinal);
    // Frame ID and commit ordinal are observations. No lifecycle navigation ID exists.
    interval.lifecycle.push({ordinal,name:params.name,frameId:params.frameId,commitOrdinal:interval.commitOrdinal});
  }
  for(const e of messages) {
    const {m,record,session,kind}=e, ordinal=record.ordinal;
    const p=session===''?rootOwners.get(ordinal):pageBySession.get(session);
    if(p) {p.rawMessages++;p.rawBytes+=record.bytes;}
    let classification=session===''?'root':'page';
    if(session!=='' && !p) {classification='unowned';fail('unknown-session',ordinal);}
    const paired=kind==='response'?commands.get(commandKey(session,m.id)):null;
    const method=paired?paired.m.method:m.method;
    const worker=typeof method==='string' && (method.startsWith('Page.worker') ||
      method==='Page.dispatchMessageFromWorker' || method==='Page.sendMessageToWorker');
    if(worker) {classification='worker';fail('worker-unsupported',ordinal);}
    if(p && session!=='') {
      if(ordinal<p.attachOrdinal)fail('event-before-attachment',ordinal);
      const isCloseReply=paired && paired.m.method==='Page.close';
      if(p.detachOrdinal && ordinal>p.detachOrdinal && !isCloseReply)fail('event-after-detach',ordinal);
      const params=m.params || {};
      if(kind==='command' && !worker) {
        if(m.method==='Page.navigate') {
          mainFrame(p,params,ordinal);
          if(p.navigation)fail('navigation-ambiguous',ordinal);
          else {
            const command=commands.get(commandKey(session,m.id)), reply=command && command.response;
            const navigationId=reply && reply.m.result && reply.m.result.navigationId;
            if(!opaque(navigationId))fail('navigation-identity',ordinal);
            if(!opaque(params.url) || params.url==='about:blank')fail('navigation-unsupported',ordinal);
            p.navigation={commandId:m.id,commandOrdinal:ordinal,frameId:params.frameId,
              requestedUrl:params.url,navigationId:opaque(navigationId)?navigationId:null,
              startedOrdinal:null,commitOrdinal:null,committedUrl:null,lifecycle:[]};
          }
        } else if(m.method==='Page.close') {
          if(p.close)fail('page-close-duplicate',ordinal);
          else p.close={commandId:m.id,ordinal};
        }
      } else if(kind==='event' && !worker) {
        if(m.method.startsWith('Page.webSocket') || m.method.startsWith('Network.webSocket')) {
          classification='websocket';fail('websocket-unsupported',ordinal);
        } else if(m.method==='Page.frameAttached') {
          if(!opaque(params.frameId))fail('frame-unknown',ordinal);
          else if(p.frames.has(params.frameId))fail('frame-duplicate',ordinal);
          else if(params.parentFrameId) {p.frames.set(params.frameId,true);fail('frame-unsupported',ordinal);}
          else if(p.frameId)fail('frame-replacement',ordinal);
          else {p.frameId=params.frameId;p.frames.set(params.frameId,true);}
        } else if(m.method==='Page.frameDetached') {
          if(!p.frames.has(params.frameId))fail('frame-unknown',ordinal);
          else {p.frames.set(params.frameId,false);if(!p.close)fail('frame-detach-early',ordinal);}
        } else if(m.method==='Page.navigationStarted') {
          mainFrame(p,params,ordinal);
          const nav=p.navigation;
          if(!nav || nav.startedOrdinal || nav.commitOrdinal)fail('navigation-ambiguous',ordinal);
          else {nav.startedOrdinal=ordinal;if(params.navigationId!==nav.navigationId || !opaque(params.navigationId))fail('navigation-identity',ordinal);}
        } else if(m.method==='Page.navigationCommitted') {
          mainFrame(p,params,ordinal);
          if(params.url==='about:blank' && !p.navigation) {
            if(p.blank)fail('navigation-ambiguous',ordinal);
            else p.blank={commitOrdinal:ordinal,frameId:params.frameId,lifecycle:[]};
          } else {
            const nav=p.navigation;
            if(!nav || !nav.startedOrdinal)fail('lifecycle-interval',ordinal);
            else {
              if(nav.commitOrdinal)fail('navigation-ambiguous',ordinal);
              else {nav.commitOrdinal=ordinal;nav.committedUrl=params.url;}
              if(params.navigationId!==nav.navigationId || !opaque(params.navigationId))fail('navigation-identity',ordinal);
              if(params.url!==nav.requestedUrl)fail('navigation-redirect',ordinal);
            }
          }
        } else if(m.method==='Page.eventFired') {
          mainFrame(p,params,ordinal);
          lifecycle(p.navigation?(p.navigation.commitOrdinal?p.navigation:null):p.blank,params,ordinal);
        } else if(m.method==='Page.navigationAborted' || m.method==='Page.sameDocumentNavigation') {
          fail('navigation-unsupported',ordinal);
        } else if(m.method==='Network.requestWillBeSent') {
          classification='request';
          if(!opaque(params.requestId)) {fail('request-identity',ordinal);continue;}
          if(!opaque(params.url) || !opaque(params.method) || !opaque(params.cause))fail('request-shape',ordinal);
          if(params.cause==='TYPE_DOCUMENT' && (!p.navigation ||
            !opaque(params.navigationId) || params.navigationId!==p.navigation.navigationId))fail('request-navigation',ordinal);
          if(params.cause==='TYPE_WEBSOCKET') {classification='websocket';fail('websocket-unsupported',ordinal);}
          if(params.frameId!==p.frameId || !opaque(params.frameId) || p.frames.get(params.frameId)!==true) {
            classification='unowned';fail('request-owner',ordinal);
          }
          if(params.redirectedFrom)fail('redirect-unsupported',ordinal);
          if(p.requests.has(params.requestId))fail('request-duplicate',ordinal);
          else p.requests.set(params.requestId,{sessionId:session,requestId:params.requestId,
            frameId:params.frameId || null,method:params.method,url:params.url,cause:params.cause,
            requestOrdinal:ordinal,responseOrdinal:null,terminalOrdinal:null,terminal:null});
        } else if(m.method==='Network.responseReceived') {
          classification='response';const request=p.requests.get(params.requestId);
          if(!Number.isInteger(params.status) || params.status<0 || params.status>999)fail('response-shape',ordinal);
          if(!request)fail('response-without-request',ordinal);
          else {
            if(request.responseOrdinal)fail('request-response-duplicate',ordinal);
            if(request.terminalOrdinal)fail('response-after-terminal',ordinal);
            if(!request.responseOrdinal)request.responseOrdinal=ordinal;
          }
        } else if(m.method==='Network.requestFinished' || m.method==='Network.requestFailed') {
          classification='terminal';const request=p.requests.get(params.requestId);
          if(!request)fail('terminal-without-request',ordinal);
          else {
            if(request.terminalOrdinal)fail('request-terminal-duplicate',ordinal);
            else {request.terminalOrdinal=ordinal;request.terminal=m.method;}
            if(m.method==='Network.requestFinished' && !request.responseOrdinal)fail('request-response-missing',ordinal);
          }
        } else if(m.method==='Page.crashed')fail('page-crashed',ordinal);
        else if(passive.has(m.method)) {
          // Session ownership cannot establish the frame carried by a passive record.
          if(m.method==='Runtime.executionContextCreated' && !mainFrame(p,params.auxData,ordinal))
            classification='unowned';
          if(Object.hasOwn(params,'frameId') && !mainFrame(p,params,ordinal))classification='unowned';
        } else fail('unsupported-event',ordinal);
      }
    } else if(session==='' && kind==='event' &&
      !['Browser.attachedToTarget','Browser.detachedFromTarget'].includes(m.method))fail('unsupported-root-event',ordinal);
    classifications.push({ordinal,kind:classification});
  }
  const projectedPages=[];
  for(const p of pages) {
    if(p.rawMessages>BOUNDS.pageEvents)fail('page-event-limit',p.attachOrdinal);
    if(p.rawBytes>BOUNDS.pageBytes)fail('page-byte-limit',p.attachOrdinal);
    if(!p.frameId)fail('frame-unknown',p.attachOrdinal);
    if(!p.close)fail('page-close-missing',p.attachOrdinal);
    else if(p.detachOrdinal && p.close.ordinal>=p.detachOrdinal)fail('page-close-order',p.detachOrdinal);
    const nav=p.navigation;
    if(!nav || !nav.startedOrdinal || !nav.commitOrdinal ||
      nav.lifecycle.filter(e=>e.name==='DOMContentLoaded').length!==1 || nav.lifecycle.filter(e=>e.name==='load').length!==1)
      fail('lifecycle-incomplete',p.attachOrdinal);
    for(const request of p.requests.values())if(!request.terminalOrdinal)fail('request-terminal-missing',request.requestOrdinal);
    projectedPages.push({createCommandId:p.createCommandId,targetId:p.targetId,sessionId:p.sessionId,contextId,
      attachOrdinal:p.attachOrdinal,responseOrdinal:p.responseOrdinal,detachOrdinal:p.detachOrdinal,
      rawMessages:p.rawMessages,rawBytes:p.rawBytes,frameId:p.frameId,blank:p.blank,navigation:p.navigation,
      closeCommandId:p.close?p.close.commandId:null,requests:[...p.requests.values()]});
  }
  if(pages.length!==intent.pageCommandIds.length)fail('page-population');
  return freeze({schema:'R003F/firefox-protocol-projection/1',evidenceKind:'inert-source-control',...CEILING,
    complete:faultCount===0,completenessScope:'only the current retained source-control interval and supported projection',
    rawMessages:snapshot.records.length,commandPairs:[...commands.values()].filter(c=>c.response).length,
    contextId,pages:projectedPages,classifications,faults,faultCount,faultListTruncated:faultCount>faults.length,
    publicRequestJoin:'NOT_ESTABLISHED',hostResponseJoin:'NOT_ESTABLISHED',sourceExecutionEstablished:false});
}
module.exports = Object.freeze({createCollector,project,SOURCE_IDENTITY,BOUNDS});
