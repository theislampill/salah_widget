'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const {EventEmitter}=require('node:events');
const source=process.env.R003F_SCRIPT_BOUNDARY_SOURCE||path.join(__dirname,'../tools/qa/r003f_script_boundary.cjs');
const api=fs.existsSync(source)?require(source):{};
const ORIGIN='http://127.0.0.1:4123';
const TARGET=ORIGIN+'/index.html#qa=1&simMoon=0.85';

class Hub {
  constructor(){this.handlers=new Map();}
  addEventListener(name,fn,capture){
    const rows=this.handlers.get(name)||[];rows.push({fn,capture});this.handlers.set(name,rows);
  }
  removeEventListener(name,fn,capture){
    this.handlers.set(name,(this.handlers.get(name)||[]).filter(row=>row.fn!==fn||row.capture!==capture));
  }
  fire(name,event){for(const {fn} of [...(this.handlers.get(name)||[])])fn(event);}
  count(name){return (this.handlers.get(name)||[]).length;}
}
function browser({bridge=async()=>{},maxEvents=8,maxInFlight=4,late=false}={}){
  assert.equal(typeof api.installScriptBoundary,'function','browser payload must exist');
  const doc=new Hub();doc.readyState=late?'interactive':'loading';doc.URL=TARGET;doc.baseURI=TARGET;
  const win=new Hub();win.top=win;win.document=doc;win.location={href:TARGET};win.__testBridge=bridge;
  let time=0;const context={window:win,document:doc,location:win.location,URL,Promise,
    performance:{now:()=>++time},Object,Array,Number,String,WeakMap,JSON,Error};
  Object.defineProperty(context,'SalahMoonRuntime',{get(){throw Error('adopting runtime access forbidden');}});
  context.opts={documentURL:ORIGIN+'/index.html',ownerToken:'owner-1',bindingName:'__testBridge',maxEvents,maxInFlight};
  vm.createContext(context);
  const ctl=vm.runInContext('('+api.installScriptBoundary.toString()+')(opts)',context);
  return {doc,win,ctl,context};
}
function element(doc,url='/config.js',tag='SCRIPT',attrs={}){
  const data={src:url,href:url,...attrs};
  return {ownerDocument:doc,namespaceURI:'http://www.w3.org/1999/xhtml',tagName:tag,
    get src(){return new URL(data.src,doc.baseURI||TARGET).href;},
    get href(){return new URL(data.href,doc.baseURI||TARGET).href;},
    getAttribute:name=>Object.hasOwn(data,name)?data[name]:null,
    hasAttribute:name=>Object.hasOwn(data,name)};
}
function event(target,type='load',extra={}){
  return {target,type,isTrusted:true,
    preventDefault(){throw Error('event cancellation forbidden');},
    stopPropagation(){throw Error('event propagation mutation forbidden');},...extra};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));

class Page extends EventEmitter {
  constructor(){super();this.href='about:blank';this.closed=false;this.ctx={};this.frame={url:()=>this.href};this.binding=null;this.init=null;}
  url(){return this.href;}isClosed(){return this.closed;}mainFrame(){return this.frame;}context(){return this.ctx;}
  async exposeBinding(name,callback){this.binding={name,callback};}
  async addInitScript(script,arg){this.init={script,arg};}
  closeForTest(){this.closed=true;this.emit('close');}
  invoke(payload,source={page:this,frame:this.frame,context:this.ctx}){return this.binding.callback(source,payload);}
}
async function host(options={}){
  assert.equal(typeof api.attachScriptBoundary,'function','host adapter must exist');
  const page=new Page();const observer=await api.attachScriptBoundary(page,
    {targetURL:TARGET,contextId:'ctx-1',pageId:'page-1',bindingName:'__testBridge',...options});
  return {page,observer};
}
function payload(page,ordinal=1,kind='installed',detail={}){
  const opt=page.init.arg;
  return {schema:'r003f-script-boundary-message/1',ownerToken:opt.ownerToken,
    documentURL:ORIGIN+'/index.html',ordinal,kind,pageNowMs:ordinal,
    observedResources:kind==='resource'?1:0,droppedMessages:0,bridgeRejections:0,
    pendingBridgeCalls:0,overflow:false,faults:[],detail:kind==='installed'?{readyState:'loading',documentKind:'top-level',...detail}:detail};
}

test('standalone serialized payload streams trusted script load and error without runtime access',async()=>{
  const received=[];const b=browser({bridge:async x=>received.push(x)});
  b.doc.fire('load',event(element(b.doc)));
  b.doc.fire('error',event(element(b.doc,'/real-sky/native-sky.js'),'error'));
  await tick();
  assert.deepEqual(received.map(x=>x.kind),['installed','resource','resource']);
  assert.deepEqual(received.slice(1).map(x=>x.detail.eventType),['load','error']);
  assert.equal(received[1].detail.path,'/config.js');
  assert.equal(b.ctl.snapshot().scriptEvaluationSuccess,'NOT_ESTABLISHED');
  assert.equal(b.ctl.snapshot().nativeQualified,false);
});
test('synthetic untrusted events cannot become trusted resource observations',async()=>{
  const received=[];const b=browser({bridge:async x=>received.push(x)});
  b.doc.fire('load',event(element(b.doc),'load',{isTrusted:false}));await tick();
  assert.equal(received.filter(x=>x.kind==='resource').length,0);
});
test('same-URL distinct DOM nodes retain separate identity while one node remains stable',async()=>{
  const received=[];const b=browser({bridge:async x=>received.push(x)});const a=element(b.doc),c=element(b.doc);
  b.doc.fire('load',event(a));b.doc.fire('error',event(a,'error'));b.doc.fire('load',event(c));await tick();
  const ids=received.filter(x=>x.kind==='resource').map(x=>x.detail.elementId);
  assert.equal(ids[0],ids[1]);assert.notEqual(ids[0],ids[2]);
});
test('foreign documents, off-origin resources and unrelated element kinds are excluded',async()=>{
  const received=[];const b=browser({bridge:async x=>received.push(x)});
  for(const node of [element({},'/config.js'),element(b.doc,'https://example.com/config.js'),element(b.doc,'/config.js','IMG')])b.doc.fire('load',event(node));
  await tick();assert.equal(received.filter(x=>x.kind==='resource').length,0);
});
test('stylesheet events are literal and module scripts never imply evaluation success',async()=>{
  const received=[];const b=browser({bridge:async x=>received.push(x)});
  b.doc.fire('load',event(element(b.doc,'/real-sky/native-sky.css','LINK',{rel:'stylesheet'})));
  b.doc.fire('load',event(element(b.doc,'/real-sky/native-sky.js','SCRIPT',{type:'module'})));
  await tick();const rows=received.filter(x=>x.kind==='resource');assert.equal(rows.length,2);
  assert.equal(rows[0].detail.tagName,'LINK');assert.equal(rows[1].detail.scriptType,'module');
  assert.equal(b.ctl.snapshot().scriptEvaluationSuccess,'NOT_ESTABLISHED');
});
test('resource bound is enforced and cleanup preserves unrelated event listeners',async()=>{
  const b=browser({maxEvents:1});let unrelated=0;b.doc.addEventListener('load',()=>unrelated++,false);
  b.doc.fire('load',event(element(b.doc)));await tick();b.doc.fire('load',event(element(b.doc)));
  const r=b.ctl.snapshot();assert.equal(r.overflow,true);assert.equal(r.observedResources,2);
  assert.equal(b.doc.count('load'),1);assert.equal(b.doc.count('error'),0);assert.equal(unrelated,2);
  b.ctl.dispose();assert.equal(b.win.count('pagehide'),0);
});
test('bridge rejection is retained locally and never escapes the event callback',async()=>{
  const b=browser({bridge:()=>Promise.reject(Error('bridge unavailable'))});
  assert.doesNotThrow(()=>b.doc.fire('load',event(element(b.doc))));await tick();
  const r=b.ctl.snapshot();assert.ok(r.bridgeRejections>=1);assert.ok(r.faults.some(x=>x.phase==='bridge-rejected'));
});
test('unsettled bridge calls are bounded and dropped traffic cannot become complete',()=>{
  let calls=0;const b=browser({maxInFlight:2,bridge:()=>{calls++;return new Promise(()=>{});}});
  for(let i=0;i<6;i++)b.doc.fire('load',event(element(b.doc)));
  const r=b.ctl.snapshot();assert.equal(calls,2);assert.equal(r.pendingBridgeCalls,2);
  assert.ok(r.droppedMessages>0);assert.equal(r.overflow,true);assert.equal(r.bridgeStreamComplete,false);
});
test('metadata access failures are explicit and do not cancel or throw through dispatch',()=>{
  const b=browser();const node=element(b.doc);node.getAttribute=()=>{throw Error('metadata broken');};
  assert.doesNotThrow(()=>b.doc.fire('load',event(node)));
  assert.ok(b.ctl.snapshot().faults.some(x=>x.phase==='resource-event'));
});
test('late payload installation is refused and installs no event observers',()=>{
  const b=browser({late:true});assert.equal(b.doc.count('load'),0);assert.equal(b.doc.count('error'),0);
  assert.ok(b.ctl.snapshot().faults.some(x=>x.phase==='installation'));
});
test('host setup occurs before navigation and uses serialized self-contained payload',async()=>{
  const {page}=await host();assert.equal(typeof page.init.script,'function');
  assert.equal(page.init.arg.documentURL,ORIGIN+'/index.html');
  const late=new Page();late.href=TARGET;
  await assert.rejects(api.attachScriptBoundary(late,{targetURL:TARGET,contextId:'c',pageId:'p'}),/fresh.*about:blank/);
});
test('host rejects foreign page frame or context binding sources',async()=>{
  const {page,observer}=await host();page.href=TARGET;
  for(const source of [{page:{},frame:page.frame,context:page.ctx},{page,frame:{},context:page.ctx},{page,frame:page.frame,context:{}}])
    assert.throws(()=>page.invoke(payload(page),source),/owner/);
  page.closeForTest();assert.equal(observer.finish().hostCollectionComplete,false);
});
test('host rejects ordinal gaps and repeated document installation',async()=>{
  const {page,observer}=await host();page.href=TARGET;page.invoke(payload(page));
  assert.throws(()=>page.invoke(payload(page,3,'resource')),/ordinal/);
  assert.throws(()=>page.invoke(payload(page,2)),/installation/);
  page.closeForTest();assert.equal(observer.finish().hostCollectionComplete,false);
});
test('host finalization requires page close and then detaches its listeners',async()=>{
  const {page,observer}=await host();let other=0;page.on('close',()=>other++);page.href=TARGET;
  page.invoke(payload(page));assert.throws(()=>observer.finish(),/close/);
  page.closeForTest();const r=observer.finish();assert.equal(r.hostCollectionComplete,true);
  assert.equal(r.bridgeStreamComplete,false);assert.equal(r.scriptEvaluationSuccess,'NOT_ESTABLISHED');assert.equal(r.nativeQualified,false);
  assert.equal(page.listenerCount('framenavigated'),0);assert.equal(page.listenerCount('close'),1);assert.equal(other,1);
  assert.ok(Object.isFrozen(r));assert.equal(observer.finish(),r);
});
test('host receipt cannot claim complete collection without the installation event',async()=>{
  const {page,observer}=await host();page.closeForTest();assert.equal(observer.finish().hostCollectionComplete,false);
});
test('host retention and oversized bridge payloads fail closed',async()=>{
  const {page,observer}=await host({maxEvents:1});page.href=TARGET;page.invoke(payload(page));
  assert.throws(()=>page.invoke({...payload(page,2,'resource'),detail:{text:'x'.repeat(9000)}}),/bounded/);
  page.closeForTest();const r=observer.finish();assert.equal(r.hostCollectionComplete,false);assert.ok(r.faults.length);
});
test('a second main-frame navigation cannot silently join a new document',async()=>{
  const {page,observer}=await host();page.href=TARGET;page.emit('framenavigated',page.frame);page.invoke(payload(page));
  page.emit('framenavigated',page.frame);page.closeForTest();assert.equal(observer.finish().hostCollectionComplete,false);
});
test('host detects a navigation race during installation',async()=>{
  assert.equal(typeof api.attachScriptBoundary,'function');const page=new Page();
  page.addInitScript=async()=>{page.href=TARGET;page.emit('framenavigated',page.frame);};
  await assert.rejects(api.attachScriptBoundary(page,{targetURL:TARGET,contextId:'c',pageId:'p'}),/navigation.*installation/);
  assert.equal(page.listenerCount('framenavigated'),0);assert.equal(page.listenerCount('close'),0);
});
test('resolved DOM URL, not raw relative src, determines the resource origin',async()=>{
  const received=[];const b=browser({bridge:async x=>received.push(x)});b.doc.baseURI='https://other.example/';
  b.doc.fire('load',event(element(b.doc,'config.js')));await tick();
  assert.equal(received.filter(x=>x.kind==='resource').length,0);
});
test('host rejects malformed resource details instead of trusting an asserted resource kind',async()=>{
  const {page,observer}=await host();page.href=TARGET;page.invoke(payload(page));
  assert.throws(()=>page.invoke(payload(page,2,'resource',{isTrusted:false,path:'/config.js'})),/resource detail/);
  page.closeForTest();assert.equal(observer.finish().hostCollectionComplete,false);
});
test('a serialized real payload streams through the documented Playwright binding-source shape',async()=>{
  const {page,observer}=await host();page.href=TARGET;page.emit('framenavigated',page.frame);
  const doc=new Hub();doc.readyState='loading';doc.baseURI=TARGET;
  const win=new Hub();win.top=win;win.document=doc;win.location={href:TARGET};
  win[page.binding.name]=async message=>page.invoke(message);
  const box={window:win,document:doc,location:win.location,URL,Promise,performance:{now:()=>1},options:page.init.arg};
  vm.createContext(box);vm.runInContext('('+page.init.script.toString()+')(options)',box);
  doc.fire('load',event(element(doc)));await tick();page.closeForTest();const r=observer.finish();
  assert.equal(r.hostCollectionComplete,true);assert.deepEqual(r.events.map(x=>x.kind),['installed','resource']);
});
test('repeated maximum-size faults cannot exceed bridge envelope or total-call bounds',async()=>{
  const messages=[];const b=browser({maxEvents:8,maxInFlight:4,bridge:async x=>messages.push(x)});
  for(let i=0;i<30;i++){
    const node=element(b.doc);node.getAttribute=()=>{throw Error('x'.repeat(1024));};
    b.doc.fire('load',event(node));await tick();
  }
  assert.ok(messages.length<=12);assert.ok(messages.every(x=>JSON.stringify(x).length<=8192));
  assert.equal(b.ctl.snapshot().overflow,true);
});
test('partial browser-listener attachment removes only owned registrations and reports failure',()=>{
  assert.equal(typeof api.installScriptBoundary,'function');const doc=new Hub();doc.readyState='loading';
  const original=doc.addEventListener.bind(doc);doc.addEventListener=(name,fn,capture)=>{original(name,fn,capture);if(name==='error')throw Error('attach failure');};
  const win=new Hub();win.top=win;win.__testBridge=async()=>{};
  const box={document:doc,window:win,location:{href:TARGET},URL,Promise,performance:{now:()=>1},
    options:{documentURL:ORIGIN+'/index.html',ownerToken:'owner-1',bindingName:'__testBridge',maxEvents:8,maxInFlight:4}};
  vm.createContext(box);const ctl=vm.runInContext('('+api.installScriptBoundary.toString()+')(options)',box);
  assert.equal(doc.count('load'),0);assert.equal(doc.count('error'),0);assert.ok(ctl.snapshot().faults.length);
});
test('an installation receipt reporting a late document is rejected',async()=>{
  const {page,observer}=await host();page.href=TARGET;
  assert.throws(()=>page.invoke(payload(page,1,'installed',{readyState:'interactive'})),/installation detail/);
  page.closeForTest();assert.equal(observer.finish().hostCollectionComplete,false);
});
test('resource counters cannot regress without invalidating collection',async()=>{
  const {page,observer}=await host();page.href=TARGET;page.invoke(payload(page));
  const detail={elementId:'element-1',eventType:'load',isTrusted:true,tagName:'SCRIPT',path:'/config.js',scriptType:'',asyncAttribute:false,deferAttribute:false,rel:null};
  page.invoke(payload(page,2,'resource',detail));
  assert.throws(()=>page.invoke({...payload(page,3,'resource',detail),observedResources:0}),/counter/);
  page.closeForTest();assert.equal(observer.finish().hostCollectionComplete,false);
});

// Playwright BindingSource uses `context` in both the inspected1.58.2 and1.62.1
// type/runtime source. The prose docs say browserContext; real execution exposed
// that discrepancy. The callback owner must still match all three exact objects.
test('host accepts actual BindingSource context without a browserContext alias',async()=>{
  const {page,observer}=await host();page.href=TARGET;
  assert.deepEqual(page.invoke(payload(page),{context:page.ctx,page,frame:page.frame}),{accepted:true});
  page.closeForTest();assert.equal(observer.finish().hostCollectionComplete,true);
});
for(const context of [undefined,null,{}])test('legacy browserContext alias cannot authorize missing or foreign actual context '+String(context),async()=>{
  const {page,observer}=await host();page.href=TARGET;
  assert.throws(()=>page.invoke(payload(page),{context,browserContext:page.ctx,page,frame:page.frame}),/owner/);
  page.closeForTest();assert.equal(observer.finish().hostCollectionComplete,false);
});
test('only the actual context field authorizes the callback despite a foreign prose-doc alias',async()=>{
  const {page,observer}=await host();page.href=TARGET;
  assert.deepEqual(page.invoke(payload(page),{context:page.ctx,browserContext:{},page,frame:page.frame}),{accepted:true});
  page.closeForTest();assert.equal(observer.finish().hostCollectionComplete,true);
});
