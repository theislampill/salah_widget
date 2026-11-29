'use strict';
// No browser is imported or launched. These exercise actual caller admission code.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const zlib=require('node:zlib');
let api;try{api=require('../tools/qa/r0035-observation-driver.cjs');}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
const call=(name,...args)=>{assert.equal(typeof api?.[name],'function','caller '+name+' is implemented');return api[name](...args);};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const ORIGIN='http://127.0.0.1:39235';
const DECODER=path.resolve(__dirname,'../tools/qa/r0040/png.cjs');
const DECODER_SHA='9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567';
function pngFixture(withData=true){
 const chunk=(type,data)=>{const tag=Buffer.from(type),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);tag.copy(out,4);data.copy(out,8);out.writeUInt32BE(zlib.crc32(Buffer.concat([tag,data])),data.length+8);return out;};
 const header=Buffer.alloc(13);header.writeUInt32BE(325);header.writeUInt32BE(530,4);header[8]=8;header[9]=6;
 const chunks=[chunk('IHDR',header)];if(withData)chunks.push(chunk('IDAT',zlib.deflateSync(Buffer.alloc((325*4+1)*530))));chunks.push(chunk('IEND',Buffer.alloc(0)));
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),...chunks]);
}
function source(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'r35-source-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const body=Buffer.from('<!doctype html><title>fixture</title>');fs.writeFileSync(path.join(root,'index.html'),body);
 return {root,body,manifest:{schema:'salah-r0035-source-manifest/1',files:[{path:'index.html',bytes:body.length,sha256:sha(body),mime:'text/html',role:'asset'}]}};}
test('source admission rejects changed bytes before they can be fulfilled',t=>{const x=source(t);call('loadSources',x.root,x.manifest);fs.appendFileSync(path.join(x.root,'index.html'),'changed');assert.throws(()=>call('loadSources',x.root,x.manifest),/identity/);});
test('source admission rejects traversal and symlink aliases',t=>{const x=source(t);x.manifest.files[0].path='../index.html';assert.throws(()=>call('loadSources',x.root,x.manifest),/path/);
 x.manifest.files[0].path='index.html';fs.renameSync(path.join(x.root,'index.html'),path.join(x.root,'other.html'));fs.symlinkSync('other.html',path.join(x.root,'index.html'));assert.throws(()=>call('loadSources',x.root,x.manifest),/symlink/);});
test('route classifier accepts only pinned local assets and declared fixture destinations',()=>{const assets=new Set(['/index.html']);
 assert.deepEqual(call('classifyRequest',ORIGIN+'/index.html','GET',assets),{kind:'source',path:'/index.html'});
 assert.equal(call('classifyRequest','https://api.open-meteo.com/v1/forecast?latitude=24.47&longitude=39.61','GET',assets).kind,'weather-unavailable');
 assert.equal(call('classifyRequest','https://fonts.googleapis.com/css2?family=Inter','GET',assets).kind,'fonts-denied');
 assert.equal(call('classifyRequest','https://api.rainviewer.com/public/weather-maps.json','GET',assets).kind,'radar-unavailable');
});
test('extra external attempt is refused even if its transport is aborted',()=>{
 const x=call('classifyRequest','https://unlisted.invalid/blocked','GET',new Set());assert.equal(x.kind,'unexpected');
 assert.throws(()=>call('validateAttempts',[{seen:true,routed:true,kind:'unexpected',aborted:true}]),/unexpected/);
});
test('lookalike provider, unlisted asset and non-GET method are refused',()=>{for(const [url,method]of [
 ['https://api.open-meteo.com.evil.invalid/v1/forecast','GET'],[ORIGIN+'/missing.js','GET'],[ORIGIN+'/index.html','POST'],[ORIGIN+'/index.html?unreviewed=1','GET']])
 assert.equal(call('classifyRequest',url,method,new Set(['/index.html'])).kind,'unexpected');});
test('only the declared first native asset acquisition query aliases pinned bytes',()=>{const assets=new Set(['/real-sky/native-data.js']);
 assert.deepEqual(call('classifyRequest',ORIGIN+'/real-sky/native-data.js?nativeSkyGeneration=1','GET',assets),{kind:'source',path:'/real-sky/native-data.js'});
 for(const query of ['nativeSkyGeneration=2','nativeSkyGeneration=1&extra=1','nativeSkyGeneration=%31'])
  assert.equal(call('classifyRequest',ORIGIN+'/real-sky/native-data.js?'+query,'GET',assets).kind,'unexpected');
 assert.equal(call('classifyRequest',ORIGIN+'/index.html?nativeSkyGeneration=1','GET',new Set(['/index.html'])).kind,'unexpected');});
test('ordinary prayer route requires the fixed scene query and bounded dates',()=>{const u='https://api.aladhan.com/v1/timings/10-11-2026?latitude=24.47&longitude=39.61&method=4&school=0';
 assert.equal(call('classifyRequest',u,'GET',new Set()).kind,'prayer-fixture');
 assert.equal(call('classifyRequest',u.replace('24.47','0'),'GET',new Set()).kind,'unexpected');
 assert.equal(call('classifyRequest',u.replace('10-11','10-12'),'GET',new Set()).kind,'unexpected');});
test('response admission hashes actual body and refuses a correct CSS body with binary MIME',()=>{const body=Buffer.from('.c{position:relative}'),asset={sha256:sha(body),mime:'text/css'};
 assert.equal(call('verifyResponse','/real-sky/native-sky.css',200,'text/css; charset=utf-8',body,asset).responseSha256,sha(body));
 assert.throws(()=>call('verifyResponse','/real-sky/native-sky.css',200,'application/octet-stream',body,asset),/MIME/);
 assert.throws(()=>call('verifyResponse','/real-sky/native-sky.css',200,'text/css',Buffer.from('wrong'),asset),/body/);});
test('declared fixture responses must match their selected body, status and MIME',()=>{const body=Buffer.from('{}'),row={kind:'prayer-fixture',fulfilledSha256:sha(body)};
 assert.equal(call('verifyFixtureResponse',row,200,'application/json',body),true);
 assert.throws(()=>call('verifyFixtureResponse',row,200,'text/plain',body),/MIME/);
 assert.throws(()=>call('verifyFixtureResponse',row,503,'application/json',body),/status/);
 assert.throws(()=>call('verifyFixtureResponse',row,200,'application/json',Buffer.from('wrong')),/body/);});
test('proxy only declares the two explicit font preconnect hosts',()=>{
 assert.equal(call('classifyProxy','CONNECT','fonts.googleapis.com:443'),'fonts-denied');
 assert.equal(call('classifyProxy','GET','http://fonts.googleapis.com/css2'),'unexpected');
 assert.equal(call('classifyProxy','CONNECT','fonts.googleapis.com.evil.invalid:443'),'unexpected');});
test('a request without an actual verified source response prevents continuation',()=>{
 assert.throws(()=>call('validateAttempts',[{seen:true,routed:true,kind:'source',verified:false}]),/response/);
 assert.throws(()=>call('validateAttempts',[{seen:true,routed:false,kind:'source',verified:true}]),/route/);
 assert.equal(call('validateAttempts',[{seen:true,routed:true,kind:'source',verified:true}]),true);});
test('styled composed readiness refuses disabled CSS and static placement',()=>{const x={cssEnabled:true,cssRules:3,cardWidth:325,cardHeight:530,cardPosition:'relative',canvasWidth:323,canvasHeight:528,canvasPosition:'absolute',composed:true,ready:true};
 assert.equal(call('admitReadiness',x),true);assert.equal(call('admitReadiness',{...x,cssEnabled:false}),false);assert.equal(call('admitReadiness',{...x,canvasPosition:'static'}),false);assert.equal(call('admitReadiness',{...x,composed:false}),false);});
test('owner validation rejects another parent and a changed owner digest',()=>{const text='R0040 supervised R0035 observation / PID 42 / 2026-11-29T00:00:00Z\n';
 assert.equal(call('validateOwner',text,42,sha(text)),true);assert.throws(()=>call('validateOwner',text,43,sha(text)),/owner/);assert.throws(()=>call('validateOwner',text,42,'0'.repeat(64)),/owner/);});
test('Date-only fixture advances Date while leaving performance and rAF untouched',()=>{assert.equal(typeof api?.installDateOnly,'function');
 let now=1000;class D extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const performance={now:()=>77},raf=()=>12,c={Date:D,performance,requestAnimationFrame:raf};vm.createContext(c);
 vm.runInContext('('+api.installDateOnly.toString()+')({epoch:5000})',c);assert.equal(vm.runInContext('Date.now()',c),5000);
 now+=123;assert.equal(vm.runInContext('Date.now()',c),5123);assert.equal(vm.runInContext('new Date().getTime()',c),5123);
 assert.equal(vm.runInContext('new Date(0).getTime()',c),0);assert.equal(typeof vm.runInContext('Date()',c),'string');
 assert.equal(c.performance,performance);assert.equal(c.requestAnimationFrame,raf);});
test('canonical decoder rejects the old header-only witness and valid-CRC IDAT-less PNG',()=>{
 const old=Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d494844520000014500000212','hex'),Buffer.alloc(9),Buffer.from('0000000049454e44ae426082','hex')]);
 assert.throws(()=>call('decodeCapture',old,DECODER,DECODER_SHA),/R0040 PNG/);
 assert.throws(()=>call('decodeCapture',pngFixture(false),DECODER,DECODER_SHA),/IEND must follow IDAT/);
});
test('canonical decoder binds original PNG and unconverted straight RGBA output',()=>{
 const body=pngFixture(),decoded=call('decodeCapture',body,DECODER,DECODER_SHA);
 assert.equal(decoded.data.length,689000);assert.deepEqual(decoded.data,Buffer.alloc(689000));
 assert.equal(decoded.receipt.pngSha256,sha(body));assert.equal(decoded.receipt.rgbaSha256,sha(decoded.data));
 assert.equal(decoded.receipt.decoderPath,DECODER);assert.equal(decoded.receipt.decoderSha256,DECODER_SHA);
 assert.deepEqual([decoded.receipt.width,decoded.receipt.height,decoded.receipt.requireOpaque],[325,530,false]);
 assert.equal(decoded.receipt.allOpaque,false);assert.equal(decoded.receipt.nativeQualified,false);
});
test('decoder dependency must match the explicit reviewed identity before import',()=>{
 assert.throws(()=>call('decodeCapture',pngFixture(),DECODER,'0'.repeat(64)),/decoder identity/);
});

// The public CDP transport is the only doubled boundary. Real observer state,
// ordering, decoding, identity joins and refusal logic run without a browser.
const {EventEmitter}=require('node:events');
const turn=()=>new Promise(resolve=>setImmediate(resolve));
class CdpWire extends EventEmitter{
 constructor(){super();this.commands=[];this.holds=new Set();this.held=[];this.bodies=new Map();this.autoWorkers=new Map();}
 event(chain,method,params){let message={method,params};for(let i=chain.length-1;i>=0;i--)
  message={method:'Target.receivedMessageFromTarget',params:{sessionId:chain[i],message:JSON.stringify(message)}};
  this.emit(message.method,message.params);}
 reply(chain,message){let envelope=message;for(let i=chain.length-1;i>=0;i--)
  envelope={method:'Target.receivedMessageFromTarget',params:{sessionId:chain[i],message:JSON.stringify(envelope)}};
  this.emit(envelope.method,envelope.params);}
 result(chain,method,params){if(method==='Target.getTargetInfo')return{targetInfo:{targetId:'T0',type:'page',url:'about:blank'}};
  if(method==='Debugger.getScriptSource'){assert.equal(params.scriptId,'entry');return{scriptSource:MOON_SCRIPT};}
  if(method==='Runtime.runIfWaitingForDebugger'&&this.autoWorkers.has(chain.join('/'))){const worker=this.autoWorkers.get(chain.join('/'));queueMicrotask(()=>{
   this.event(chain,'Debugger.scriptParsed',{scriptId:'entry',url:worker.url,scriptLanguage:'JavaScript',isLiveEdit:false});
   this.event(chain.slice(0,-1),'Network.requestWillBeSent',{requestId:'B'+chain.join('_'),type:'Script',request:{url:worker.url,method:'GET'}});
   this.event(chain.slice(0,-1),'Network.responseReceived',{requestId:'B'+chain.join('_'),type:'Script',response:{url:worker.url,status:200,mimeType:'text/javascript',headers:{'Content-Type':'text/javascript'}}});
   this.event(chain.slice(0,-1),'Network.loadingFinished',{requestId:'B'+chain.join('_'),encodedDataLength:0});});}
  if(method==='Network.getResponseBody'){const value=this.bodies.get(chain.join('/')+':'+params.requestId);if(value instanceof Error)throw value;assert.ok(value,'test supplies actual received body');return value;}
  return{};}
 dispatch(chain,message,released=false){if(!released)this.commands.push({chain:[...chain],...message});
  if(this.holds.has(chain.join('/')+':'+message.method)){this.held.push({chain,message});return;}
  if(message.method==='Target.sendMessageToTarget')this.dispatch([...chain,message.params.sessionId],JSON.parse(message.params.message));
  queueMicrotask(()=>{try{this.reply(chain,{id:message.id,result:this.result(chain,message.method,message.params)});}
   catch(e){this.reply(chain,{id:message.id,error:{code:-32000,message:e.message}});}});}
 async send(method,params={}){this.commands.push({chain:[],method,params});
  if(method==='Target.sendMessageToTarget')this.dispatch([params.sessionId],JSON.parse(params.message));
  return this.result([],method,params);}
 release(){const held=this.held.splice(0);this.holds.clear();for(const {chain,message}of held)this.dispatch(chain,message,true);}
 attach(chain=[],sessionId='w',targetId='TW',type='worker',waitingForDebugger=true){
  const url=BLOB.replace(/1$/,chain.length?'2':'1');this.autoWorkers.set([...chain,sessionId].join('/'),{url});
  this.event(chain,'Target.attachedToTarget',{sessionId,targetInfo:{targetId,type,url,parentFrameId:'T0'},waitingForDebugger});}
}
function observedSource(body=Buffer.from('actual selected bytes')){
 const sources=localSources();sources.set('/asset.bin',{path:'asset.bin',role:'asset',mime:'application/octet-stream',bytes:body.length,sha256:sha(body),body});return sources;
}
async function observerCase(sources=observedSource(),deadline=performance.now()+2000){
 const wire=new CdpWire(),observer=call('createResponseObserver',{session:wire,sources,deadline});await observer.start();return{wire,observer,sources};
}
function observedRequest(x,{chain=[],id='R1',url=ORIGIN+'/asset.bin',body=x.sources.get('/asset.bin')?.body??Buffer.alloc(0),status=200,mime='application/octet-stream',type='Fetch',failure=null}={}){
 const result={body:body.toString('base64'),base64Encoded:true};x.wire.bodies.set(chain.join('/')+':'+id,result);
 x.wire.event(chain,'Network.requestWillBeSent',{requestId:id,loaderId:'',type,request:{url,method:'GET'}});
 x.wire.event(chain,'Network.responseReceived',{requestId:id,type,response:{url,status,mimeType:mime,headers:{'Content-Type':mime}}});
 x.wire.event(chain,failure?'Network.loadingFailed':'Network.loadingFinished',{requestId:id,...(failure?{errorText:failure,canceled:true}:{encodedDataLength:body.length})});
 const row=x.observer.attempts.rowFor({url:()=>url,method:()=> 'GET',resourceType:()=>type.toLowerCase()});
 return Object.assign(row,{url,method:'GET',requestType:type.toLowerCase(),seen:true,routed:true,kind:'source',path:'/asset.bin',
  fulfilledSha256:sha(body),fulfilledBytes:body.length,pwResponse:{status,contentType:mime},
  pwTerminals:[{state:failure?'failed':'finished',atHostMs:performance.now(),duringClose:false,...(failure?{errorText:failure}:{})}],
  ...(failure?{transportFailure:failure}:{})});
}
async function closedObserver(x,rows){await x.observer.drain(rows);x.observer.beginClose();x.wire.emit('close');return x.observer.finishClose(rows);}

test('observer configures page and recursively paused worker sessions before each resume',async()=>{
 const x=await observerCase();assert.equal(x.observer.receipt.ready,true);
 const rootCommands=x.wire.commands.filter(c=>!c.chain.length).map(c=>c.method);
 assert.deepEqual(rootCommands,['Target.getTargetInfo','Network.enable','Target.setAutoAttach']);
 x.wire.holds.add('w:Network.enable');x.wire.attach();await turn();
 assert.equal(x.wire.commands.some(c=>c.chain.join('/')==='w'&&c.method==='Runtime.runIfWaitingForDebugger'),false);
 x.wire.release();await turn();x.wire.attach(['w'],'nested','TN');await turn();
 for(const chain of ['w','w/nested'])assert.deepEqual(x.wire.commands.filter(c=>c.chain.join('/')===chain&&c.method!=='Target.sendMessageToTarget').map(c=>c.method),
  ['Network.enable','Target.setAutoAttach','Debugger.enable','Runtime.runIfWaitingForDebugger','Debugger.getScriptSource','Debugger.disable']);
 const row=observedRequest(x,{chain:['w']});const receipt=await closedObserver(x,[row]);
 assert.equal(receipt.complete,true);assert.equal(receipt.nativeStartupPerformance,false);
 const received=receipt.requests.find(r=>r.kind==='source');assert.equal(received.sessionKey,'page/w');assert.equal(received.targetId,'TW');
 assert.equal(received.responseSha256,sha(x.sources.get('/asset.bin').body));
 assert.equal(row.auxiliary.sessionKey,'page/w');assert.equal(row.verified,true);
});
test('outer send success without exact inner acknowledgement never resumes a worker',async()=>{
 const x=await observerCase(undefined,performance.now()+100);x.wire.holds.add('w:Network.enable');x.wire.attach();await turn();
 await assert.rejects(x.observer.drain([]),/deadline|timeout/);
 assert.equal(x.wire.commands.some(c=>c.chain.join('/')==='w'&&c.method==='Runtime.runIfWaitingForDebugger'),false);
 assert.ok(x.observer.receipt.errors.some(e=>e.sessionKey==='page/w'&&/deadline|timeout/.test(e.message)));
 x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
});
for(const lane of ['root','inner'])test('late '+lane+' acknowledgement fails before subsequent setup or worker resume',async()=>{
  let clock=0;const wire=new CdpWire(),observer=call('createResponseObserver',{session:wire,sources:observedSource(),deadline:10000,now:()=>clock});
  if(lane==='root'){
   const original=wire.send.bind(wire);wire.send=async(method,params)=>{const result=await original(method,params);if(method==='Network.enable')clock=6000;return result;};
   await assert.rejects(observer.start(),/late|deadline/);
   assert.equal(wire.commands.some(c=>c.method==='Target.setAutoAttach'),false);
  }else{
   await observer.start();wire.holds.add('w:Network.enable');wire.attach();await turn();clock=6000;wire.release();await turn();
   await assert.rejects(observer.drain([]),/late|deadline/);
   assert.equal(wire.commands.some(c=>c.chain.join('/')==='w'&&c.method==='Runtime.runIfWaitingForDebugger'),false);
  }
  const failed=observer.receipt.commands.find(c=>c.method==='Network.enable'&&c.status==='error');
  assert.ok(failed);assert.equal(failed.finishedHostMs,6000);assert.equal(failed.lateAcknowledgement,true);
  observer.beginClose();wire.emit('close');await assert.rejects(observer.finishClose([]));
});
test('foreign command and session acknowledgements are refused',async()=>{
 for(const edit of [x=>x.wire.reply(['unknown'],{id:1,result:{}}),x=>x.wire.reply(['w'],{id:999,result:{}})]){
  const x=await observerCase();x.wire.attach();await turn();edit(x);await assert.rejects(x.observer.drain([]),/session|acknowledgement/);
  x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
 }
});
test('late, wrong-type, duplicate and excessive-depth worker attachments fail closed',async()=>{
 for(const mode of ['not-paused','wrong-type','duplicate','depth']){
  const x=await observerCase();
  if(mode==='not-paused')x.wire.attach([],'w','TW','worker',false);
  if(mode==='wrong-type')x.wire.attach([],'w','TW','service_worker',true);
  if(mode==='duplicate'){x.wire.attach();await turn();x.wire.attach();}
  if(mode==='depth'){x.wire.attach();await turn();x.wire.attach(['w'],'n','TN');await turn();x.wire.attach(['w','n'],'deep','TD');}
  await assert.rejects(x.observer.drain([]),/worker|target|depth|session/);x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
 }
});
test('large original binary is received on its worker session without using fulfillment bytes',async()=>{
 const body=Buffer.alloc(20_137_935,97),x=await observerCase(observedSource(body),performance.now()+10000);x.wire.attach();await turn();
 const row=observedRequest(x,{chain:['w'],body});const r=await closedObserver(x,[row]);
 assert.equal(r.byteCounts.http,20_137_935);assert.equal(r.receivedBytes,20_137_935+Buffer.byteLength(MOON_SCRIPT));assert.equal(r.requests.find(r=>r.kind==='source').bytes,20_137_935);assert.equal(row.response.responseSha256,sha(body));
});
test('actual response bytes, status and MIME cannot be rescued by correct fulfillment',async()=>{
 for(const mode of ['body','mime','status','eviction']){
  const x=await observerCase();const row=observedRequest(x,mode==='mime'?{mime:'text/plain'}:mode==='status'?{status:201}:{});
  if(mode==='body')x.wire.bodies.set(':R1',{body:Buffer.from('wrong').toString('base64'),base64Encoded:true});
  if(mode==='eviction')x.wire.bodies.set(':R1',new Error('Request content was evicted from inspector cache'));
  await assert.rejects(x.observer.drain([row]),/body|MIME|status|evicted/);
  assert.equal(row.verified,undefined);x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([row]));
 }
});
test('503 fixture still requires its actual auxiliary body, even after expected transport abort',async()=>{
 const url='https://api.open-meteo.com/v1/forecast?latitude=24.47&longitude=39.61';
 for(const missing of [false,true]){
  const x=await observerCase();const row=observedRequest(x,{url,body:Buffer.alloc(0),status:503,mime:'text/plain',failure:'net::ERR_ABORTED'});
  row.kind='weather-unavailable';delete row.path;
  if(missing){x.wire.bodies.set(':R1',new Error('No data found for resource with given identifier'));await assert.rejects(x.observer.drain([row]),/No data found/);
   x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([row]));}
  else{const receipt=await closedObserver(x,[row]);assert.equal(receipt.requests[0].bytes,0);assert.equal(receipt.requests[0].responseSha256,sha(Buffer.alloc(0)));assert.equal(receipt.requests[0].transportFailure,'net::ERR_ABORTED');}
 }
});
for(const mode of ['missing','pw-failed','aux-failed','different-error','duplicate','late'])test('PW terminal '+mode+' cannot join a received 503 body',async()=>{
 const x=await observerCase(),url='https://api.open-meteo.com/v1/forecast?latitude=24.47&longitude=39.61';
 const auxFailed=['aux-failed','different-error'].includes(mode);
 const row=observedRequest(x,{url,body:Buffer.alloc(0),status:503,mime:'text/plain',failure:auxFailed?'net::ERR_ABORTED':null});
 row.kind='weather-unavailable';delete row.path;
 if(mode==='missing')delete row.pwTerminals;
 if(mode==='pw-failed'){row.transportFailure='net::ERR_ABORTED';row.pwTerminals[0].state='failed';row.pwTerminals[0].errorText=row.transportFailure;}
 if(mode==='aux-failed'){delete row.transportFailure;row.pwTerminals[0].state='finished';delete row.pwTerminals[0].errorText;}
 if(mode==='different-error'){row.transportFailure='net::ERR_FAILED';row.pwTerminals[0].errorText=row.transportFailure;}
 if(mode==='duplicate')row.pwTerminals.push({...row.pwTerminals[0]});
 if(mode==='late')row.pwTerminals[0].duringClose=true;
 await turn();x.observer.beginClose();x.wire.emit('close');
 await assert.rejects(x.observer.finishClose([row]),/PW.*terminal|terminal.*PW|transport.*agreement/);
 assert.equal(x.observer.receipt.complete,false);
});
for(const state of ['finished','failed'])test('actual PW '+state+' callback joins only its matching auxiliary terminal',async()=>{
 const x=await observerCase(),error=state==='failed'?'net::ERR_ABORTED':null;
 const row=observedRequest(x,{url:'https://api.open-meteo.com/v1/forecast?latitude=24.47&longitude=39.61',body:Buffer.alloc(0),status:503,mime:'text/plain',failure:error});
 row.kind='weather-unavailable';delete row.path;row.pwTerminals=[];delete row.transportFailure;
 const context=new EventEmitter(),failures=[],req={failure:()=>error?{errorText:error}:null};
 call('observePwTerminals',context,{rowFor:r=>{assert.equal(r,req);return row;},deadline:performance.now()+1000,isClosing:()=>false,onError:e=>failures.push(e)});
 context.emit(state==='finished'?'requestfinished':'requestfailed',req);
 assert.deepEqual(failures,[]);assert.equal(row.pwTerminals.length,1);assert.equal(row.pwTerminals[0].state,state);
 const receipt=await closedObserver(x,[row]);assert.equal(receipt.complete,true);
 if(error)assert.equal(row.pwTerminals[0].errorText,receipt.requests[0].transportFailure);
});
test('actual PW terminal callbacks retain duplicates and refuse closing or expired events',()=>{
 for(const mode of ['duplicate','closing','deadline']){
  const context=new EventEmitter(),failures=[],row={seen:true,kind:'weather-unavailable',pwTerminals:[]};let closing=false,clock=1;
  call('observePwTerminals',context,{rowFor:()=>row,deadline:10,now:()=>clock,isClosing:()=>closing,onError:e=>failures.push(e)});
  if(mode==='duplicate'){context.emit('requestfinished',{});context.emit('requestfailed',{failure:()=>({errorText:'net::ERR_ABORTED'})});}
  if(mode==='closing'){closing=true;context.emit('requestfinished',{});}
  if(mode==='deadline'){clock=10;context.emit('requestfinished',{});}
  assert.equal(failures.length,1);assert.match(failures[0].message,/terminal/);
  assert.equal(row.pwTerminals.length,mode==='duplicate'?2:1);
  if(mode==='closing')assert.equal(row.pwTerminals[0].duringClose,true);
 }
});

function pwRequest(url=ORIGIN+'/asset.bin',method='GET'){return{url:()=>url,method:()=>method,resourceType:()=> 'fetch'};}
function proxyCase(){
 const ledger=call('createRequestLedger',new Set(['/asset.bin'])),errors=[];
 const proxy=call('createRejectingProxy',ledger,e=>errors.push(e));
 // These are the actual registered HTTP/CONNECT callbacks. The server never
 // listens and the socket/response boundaries only collect its rejection calls.
 let ends=0;const response={writeHead:code=>assert.equal(code,403),end:()=>ends++},socket={end:line=>{assert.equal(line,'HTTP/1.1 403 Forbidden\r\n\r\n');ends++;}};
 return{ledger,errors,proxy,emit:(kind,method='CONNECT',url='fonts.googleapis.com:443')=>proxy.emit(kind,{method,url},kind==='request'?response:socket),ends:()=>ends};
}
test('actual proxy callbacks share the 512 total attempt bound with unique PW requests',()=>{
 const x=proxyCase(),req=pwRequest();assert.equal(x.ledger.rowFor(req),x.ledger.rowFor(req));
 for(let i=0;i<511;i++)x.emit(i%2?'request':'connect');
 assert.deepEqual(x.errors,[]);x.ledger.assertHealthy();assert.equal(x.ledger.receipt.totalCount,512);
 assert.equal(x.ledger.receipt.pwCount,1);assert.equal(x.ledger.receipt.proxyCount,511);assert.equal(x.ledger.proxyBlocked.length,511);
 x.emit('connect');assert.equal(x.errors.length,1);assert.equal(x.ledger.receipt.totalCount,513);
 assert.equal(x.ledger.receipt.overflow,true);assert.equal(x.ledger.receipt.truncated,true);assert.equal(x.ledger.proxyBlocked.length,511);
 assert.equal(x.ends(),512);assert.throws(()=>x.ledger.assertHealthy(),/attempt|overflow|ledger/);
});
test('PW identity allocation cannot escape the combined limit after repeated proxy attempts',()=>{
 const x=proxyCase();for(let i=0;i<512;i++)x.emit('connect');x.ledger.assertHealthy();
 const req=pwRequest();assert.throws(()=>x.ledger.rowFor(req),/attempt|bound/);
 assert.throws(()=>x.ledger.rowFor(req),/attempt|bound/);
 assert.equal(x.ledger.receipt.totalCount,513);assert.equal(x.ledger.receipt.pwCount,1);assert.equal(x.ledger.requests.length,0);
 assert.equal(x.ledger.receipt.overflow,true);assert.equal(x.ledger.proxyBlocked.length,512);
});
test('actual HTTP and CONNECT callbacks bound strings before retention and preserve refusal',()=>{
 for(const kind of ['request','connect'])for(const field of ['method','url']){
  const x=proxyCase();x.emit(kind,field==='method'?'X'.repeat(33):'CONNECT',field==='url'?'x'.repeat(8193):'fonts.googleapis.com:443');
  assert.equal(x.errors.length,1);assert.equal(x.ledger.proxyBlocked.length,0);assert.equal(x.ledger.receipt.proxyCount,1);
  assert.equal(x.ledger.receipt.totalCount,1);assert.equal(x.ledger.receipt.truncated,true);assert.equal(x.ends(),1);
  assert.throws(()=>x.ledger.assertHealthy(),/bound|ledger/);
 }
});
test('actual proxy callback refuses unexpected destinations immediately',()=>{
 const x=proxyCase();x.emit('connect','CONNECT','unlisted.invalid:443');assert.equal(x.errors.length,1);
 assert.equal(x.ledger.proxyBlocked[0].kind,'unexpected');assert.equal(x.ledger.receipt.proxyCount,1);
 assert.throws(()=>x.ledger.assertHealthy(),/unexpected|ledger/);
});
test('duplicate URL in either population, orphan and cross-worker duplicate are refused',async()=>{
 for(const mode of ['pw-duplicate','aux-duplicate','orphan','cross-worker']){
  const x=await observerCase();const row=observedRequest(x);let rows=[row];
  if(mode==='pw-duplicate')rows.push(Object.assign(x.observer.attempts.rowFor(pwRequest()),{...row,id:1}));
  if(mode==='orphan')rows=[];
  if(mode==='aux-duplicate')observedRequest(x,{id:'R2'});
  if(mode==='cross-worker'){x.wire.attach();await turn();observedRequest(x,{chain:['w'],id:'R2'});}
  if(mode==='orphan'){await turn();x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose(rows),/join|orphan|population/);}
  else{await assert.rejects(x.observer.drain(rows),/duplicate|ambiguous/);x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose(rows));}
 }
});
test('redirect, missing completion, duplicate completion and target detach cannot admit a partial body',async()=>{
 for(const mode of ['redirect','missing','duplicate','detach']){
  const x=await observerCase(undefined,performance.now()+200);let rows=[];
  if(mode==='redirect')x.wire.event([],'Network.requestWillBeSent',{requestId:'R1',loaderId:'',type:'Fetch',request:{url:ORIGIN+'/asset.bin',method:'GET'},redirectResponse:{status:302}});
  if(mode==='missing')x.wire.event([],'Network.requestWillBeSent',{requestId:'R1',loaderId:'',type:'Fetch',request:{url:ORIGIN+'/asset.bin',method:'GET'}});
  if(mode==='duplicate'){rows=[observedRequest(x)];x.wire.event([],'Network.loadingFinished',{requestId:'R1'});}
  if(mode==='detach'){x.wire.attach();await turn();x.wire.event(['w'],'Network.requestWillBeSent',{requestId:'R1',loaderId:'',type:'Fetch',request:{url:ORIGIN+'/asset.bin',method:'GET'}});x.wire.event([],'Target.detachedFromTarget',{sessionId:'w',targetId:'TW'});}
  await assert.rejects(x.observer.drain(rows),/redirect|deadline|timeout|completion|detach/);x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose(rows));
 }
});
test('wrong method, unexpected aborted URL and mismatched PW metadata cannot join',async()=>{
 for(const mode of ['method','unexpected','metadata']){
  const x=await observerCase();let rows=[];
  if(mode==='metadata'){const row=observedRequest(x);row.pwResponse.status=202;rows=[row];}
  else{x.wire.event([],'Network.requestWillBeSent',{requestId:'R1',loaderId:'',type:'Fetch',request:{url:mode==='unexpected'?'https://unlisted.invalid/no':ORIGIN+'/asset.bin',method:mode==='method'?'POST':'GET'}});
   x.wire.event([],'Network.loadingFailed',{requestId:'R1',errorText:'net::ERR_ABORTED',canceled:true});}
  await assert.rejects(x.observer.drain(rows),/unexpected|metadata|status/);x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose(rows));
 }
});
test('received body decoder rejects noncanonical base64, encoded overflow and aggregate overflow',()=>{
 assert.deepEqual(call('decodeObservedBody',{body:'YQ==',base64Encoded:true},1,0),Buffer.from('a'));
 for(const value of ['YR==','YQ','!!!!','YWFhYQ=='])assert.throws(()=>call('decodeObservedBody',{body:value,base64Encoded:true},1,0),/body|base64|bound/);
 assert.throws(()=>call('decodeObservedBody',{body:'YQ==',base64Encoded:true},1,268435456),/aggregate|bound/);
 assert.throws(()=>call('decodeObservedBody',{body:'a',base64Encoded:false},33554433,0),/bound/);
});
test('observer refuses an incompatible source or attempt population before allocating body buffers',async()=>{
 const sources=observedSource();sources.get('/asset.bin').bytes=33554433;
 assert.throws(()=>call('createResponseObserver',{session:new CdpWire(),sources,deadline:performance.now()+1000}),/source|body|bound/);
 const many=new Map(Array.from({length:510},(_,i)=>['/a'+i,{path:'a'+i,role:'asset',bytes:0,mime:'text/plain',sha256:sha(Buffer.alloc(0)),body:Buffer.alloc(0)}]));
 for(const key of ['/index.html','/real-sky/native-sky.js'])many.set(key,localSources().get(key));
 const x=await observerCase(many),paths=[...many.keys()];for(let i=0;i<=512;i++)x.wire.event([],'Network.requestWillBeSent',{requestId:'R'+i,type:'Fetch',request:{url:ORIGIN+(paths[i]??'/overflow'),method:'GET'}});
 await assert.rejects(x.observer.drain([]),/attempt|bound/);x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
});
test('late requests during ordered close remain visible and prevent positive terminal receiving',async()=>{
 const x=await observerCase();const row=observedRequest(x);await x.observer.drain([row]);x.observer.beginClose();
 x.wire.event([],'Network.requestWillBeSent',{requestId:'late',type:'Fetch',request:{url:ORIGIN+'/asset.bin',method:'GET'}});x.wire.emit('close');
 await assert.rejects(x.observer.finishClose([row]),/late|duplicate|closing/);assert.equal(x.observer.receipt.complete,false);
});

function planFixture(hash,full=false,reduced=false){return{schema:'salah-r0035-observation-plan/1',captureCount:1,maxCaptureMs:5000,captureIntervalMs:250,readinessMs:90000,
 resources:[{path:'/index.html',sha256:'a'.repeat(64),mime:'text/html'},{path:'/real-sky/native-sky.css',sha256:'b'.repeat(64),mime:'text/css'}],
 scenario:{id:'pure-units',hash,sceneIdentity:'24.47|39.61|Asia/Riyadh|wall',generation:0,
 config:{lat:24.47,lon:39.61,tz:'Asia/Riyadh',method:'4',units:'c'},utcRange:[1794339000000,1794339300000],
 wx:{code:null,cloud:null,temp:null,rh:null,vis:null,wind:null},motion:{timeScale:1,reducedMotion:reduced,motionFull:full}}};}
function planSources(plan){return new Map([...plan.resources.map(r=>[r.path,{...r,role:'asset'}]),['/tests/r0002-ordinary.json',{role:'prayer-fixture'}]]);}
test('driver-accepted scene fragments resolve Celsius through the actual product config module',()=>{
 const context={URLSearchParams,Intl,Date};context.window=context;
 vm.runInNewContext(fs.readFileSync(path.resolve(__dirname,'../config.js'),'utf8'),context,{timeout:1000});
 const base='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh&qa=1';
 const old=planFixture(base);assert.equal(context.SalahConfig.resolve(base).cfg.units,'f');
 assert.throws(()=>call('validatePlan',old,planSources(old)),/fragment/);
 for(const [full,reduced]of [[false,false],[false,true],[true,true]]){
  const plan=planFixture(base+'&units=c'+(full?'&motion=full':''),full,reduced);call('validatePlan',plan,planSources(plan));
  const resolved=context.SalahConfig.resolve(plan.scenario.hash);assert.equal(resolved.mode,'hardcoded');assert.equal(resolved.needsDetect,false);
  for(const key of ['lat','lon','tz','method','units'])assert.equal(resolved.cfg[key],plan.scenario.config[key],key);
 }
});

// Local-resource controls use actual observer callbacks; only the CDP wire is
// replaced. A payload/event receipt deliberately does not claim PNG decoding.
const SKY_SCRIPT='self.onmessage=()=>1;',MOON_SCRIPT='self.onmessage=()=>2;';
const STATIC_A='data:image/png;base64,YQ==',STATIC_B='data:image/png;base64,Yg==';
function localSources(){
 const values=[['/asset.bin','actual selected bytes','application/octet-stream'],
  ['/index.html','const MOON_ALBEDO='+JSON.stringify(STATIC_A)+';\nconst MOON_NORMAL='+JSON.stringify(STATIC_B)+';\nwindow.SalahMoonRuntime?.installWorkerSource('+JSON.stringify(MOON_SCRIPT)+');','text/html'],
  ['/real-sky/native-sky.js','startNativeSkyAssets(pack=>startNativeSky(pack,'+JSON.stringify(SKY_SCRIPT)+',physical));','text/javascript']];
 return new Map(values.map(([p,text,mime])=>{const body=Buffer.from(text);return[p,{path:p.slice(1),role:'asset',mime,bytes:body.length,sha256:sha(body),body}];}));
}
const BLOB='blob:'+ORIGIN+'/00000000-0000-4000-8000-000000000001';
class LocalWire extends CdpWire{
 constructor(){super();this.scripts=new Map();}
 result(chain,method,params){if(method==='Debugger.getScriptSource'){
   const value=this.scripts.get(chain.join('/')+':'+params.scriptId);assert.notEqual(value,undefined,'wire entry source supplied');return{scriptSource:value};}
  return super.result(chain,method,params);}
 worker(parent,sid,target,url=BLOB){this.event(parent,'Target.attachedToTarget',{sessionId:sid,targetInfo:{targetId:target,type:'worker',url},waitingForDebugger:true});}
 parse(chain,source=MOON_SCRIPT,url=BLOB,id='entry'){this.scripts.set(chain.join('/')+':'+id,source);
  this.event(chain,'Debugger.scriptParsed',{scriptId:id,url,startLine:0,startColumn:0,endLine:0,endColumn:source.length,executionContextId:1,
   hash:'0'.repeat(64),isLiveEdit:false,isModule:false,scriptLanguage:'JavaScript',length:source.length});}
 local(chain,id,url,type='Image',mime='image/png',method='GET'){
  this.event(chain,'Network.requestWillBeSent',{requestId:id,loaderId:'L0',type,request:{url,method}});
  this.event(chain,'Network.responseReceived',{requestId:id,type,response:{url,status:200,mimeType:mime,headers:{'Content-Type':mime}}});
  this.event(chain,'Network.loadingFinished',{requestId:id,encodedDataLength:0});
 }
}
async function localCase({clock,deadline}={}){
 const sources=localSources(),wire=new LocalWire(),ledger=call('createRequestLedger',new Set(sources.keys()));
 const options={session:wire,sources,deadline:deadline??(clock?10000:performance.now()+2000),ledger,...(clock?{now:clock}:{})};
 const observer=call('createResponseObserver',options);await observer.start();return{wire,observer,sources,ledger};
}
test('local-resource data PNG beyond the HTTP URL cap is received without a PW counterpart',async()=>{
 const x=await localCase(),url='data:image/png;base64,'+Buffer.alloc(10000,97).toString('base64');x.wire.local([],'D1',url);
 const r=await closedObserver(x,[]);assert.equal(r.complete,true);assert.equal(r.requests[0].kind,'local-data-png');
 assert.equal(r.requests[0].urlIdentity.sha256,sha(url));assert.equal(r.requests[0].payloadSha256,sha(Buffer.alloc(10000,97)));
 assert.equal(r.byteCounts.png,10000);assert.equal(r.joinedCount,0);assert.equal(r.localCounts.png,1);
 assert.equal(JSON.stringify(r).includes(url),false);assert.equal(r.requests[0].url,undefined);
});
test('local-resource invalid URL retains compact original identity through response and completion',async()=>{
 const x=await localCase(),url='data:text/html;base64,'+'YQ=='.repeat(3000);x.wire.local([],'bad',url);
 await assert.rejects(x.observer.drain([]));const r=x.observer.receipt;
 assert.equal(r.requests.length,1);assert.equal(r.requests[0].requestId,'bad');assert.equal(r.requests[0].urlIdentity.length,url.length);
 assert.equal(JSON.stringify(r).includes(url),false);assert.equal(r.errors.some(e=>/without same-session request/.test(e.message)),false);
 x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
});
test('local-resource four same-URL workers have exact sources and an owner-group load census',async()=>{
 const x=await localCase();x.wire.worker([],'moon','TM');await turn();x.wire.parse(['moon']);x.wire.local([],'BM',BLOB,'Script','text/javascript');await turn();
 const nested=BLOB.replace(/1$/,'2');
 for(let i=0;i<4;i++){x.wire.worker(['moon'],'n'+i,'TN'+i,nested);await turn();x.wire.parse(['moon','n'+i],MOON_SCRIPT,nested);x.wire.local(['moon'],'BN'+i,nested,'Script','text/javascript');}
 const r=await closedObserver(x,[]);assert.equal(r.complete,true);
 assert.equal(r.sessions.filter(s=>s.entrySource?.sha256===sha(MOON_SCRIPT)).length,5);
 const g=r.workerGroups.find(g=>g.ownerSessionKey==='page/moon');assert.equal(g.mode,'parent-group');assert.equal(g.targetKeys.length,4);assert.equal(g.requestKeys.length,4);
 assert.equal(r.byteCounts.scripts,Buffer.byteLength(MOON_SCRIPT)*5);
 for(const s of r.sessions.filter(s=>s.depth))assert.ok(s.debuggerEnabledAt<=s.resumeSentAt&&s.entrySource.receivedHostMs<=s.debuggerDisabledAt);
 assert.equal(JSON.stringify(r).includes(BLOB),false);
});
test('local-resource source catalogue is extracted from exact owner anchors, not observed scripts',()=>{
 const sources=localSources(),c=call('extractLocalCatalogue',sources);
 assert.equal(c.workers.sky.sha256,sha(SKY_SCRIPT));assert.equal(c.workers.moon.sha256,sha(MOON_SCRIPT));
 assert.equal(c.workers.sky.ownerSha256,sources.get('/real-sky/native-sky.js').sha256);
 for(const mode of ['missing','duplicate']){
  const broken=localSources(),f=broken.get('/real-sky/native-sky.js');f.body=Buffer.from(mode==='missing'?'none':f.body.toString()+f.body.toString());f.bytes=f.body.length;f.sha256=sha(f.body);
  assert.throws(()=>call('extractLocalCatalogue',broken),/anchor/);
 }
});
test('local-resource missing entry parse expires at the single navigation readiness cutoff',async()=>{
 let time=0;const x=await localCase({clock:()=>time});x.observer.beginReadiness(100);x.wire.worker([],'moon','TM');await turn();
 time=100;await assert.rejects(x.observer.drain([]),/readiness/);
 assert.equal(x.observer.receipt.readiness.startedHostMs,0);assert.equal(x.observer.receipt.readiness.deadlineHostMs,100);
 assert.throws(()=>x.observer.beginReadiness(100),/already|once/);
 x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
});
test('local-resource source command already pending at navigation return cannot outlive readiness',async()=>{
 let time=0;const x=await localCase({clock:()=>time});x.wire.worker([],'moon','TM');await turn();
 x.wire.holds.add('moon:Debugger.getScriptSource');x.wire.parse(['moon']);await turn();
 x.observer.beginReadiness(100);time=101;x.wire.release();await turn();
 await assert.rejects(x.observer.drain([]),/readiness|deadline|late/);
 const command=x.observer.receipt.commands.find(c=>c.method==='Debugger.getScriptSource');assert.equal(command.status,'error');assert.equal(command.replyObservedHostMs,101);
 x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
});
test('local-resource 512 observation budget includes repeated PNGs and raw proxy attempts',async()=>{
 const x=await localCase();for(let i=0;i<511;i++)x.ledger.recordProxy('CONNECT','fonts.googleapis.com:443');
 x.wire.local([],'D1',STATIC_A);await x.observer.drain([]);x.ledger.assertHealthy();assert.equal(x.ledger.receipt.totalCount,512);
 x.wire.local([],'D2',STATIC_A);await assert.rejects(x.observer.drain([]),/attempt|bound/);
 assert.equal(x.ledger.receipt.totalCount,513);assert.equal(x.ledger.receipt.overflow,true);
 x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
});

test('local-resource edge expired request retains length but does not hash or decode its payload',async()=>{
 let time=0;const x=await localCase({clock:()=>time});x.observer.beginReadiness(100);time=101;
 x.wire.local([],'expired',STATIC_A);await assert.rejects(x.observer.drain([]),/readiness/);
 const row=x.observer.receipt.requests[0];assert.equal(row.urlIdentity.length,STATIC_A.length);
 assert.equal(row.urlIdentity.hashOmitted,true);assert.equal(row.urlIdentity.sha256,null);assert.equal(row.payloadSha256,undefined);
 x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
});
test('local-resource edge retains the actual compact response URL join independently',async()=>{
 const x=await localCase();x.wire.local([],'D',STATIC_A);await x.observer.drain([]);
 const row=x.observer.receipt.requests[0];assert.deepEqual(row.responseUrlIdentity,row.urlIdentity);await closedObserver(x,[]);
});
test('local-resource edge nested source may arrive before its parent source receipt without inventing ownership',async()=>{
 const x=await localCase();x.wire.worker([],'moon','TM');await turn();
 x.wire.holds.add('moon:Debugger.getScriptSource');x.wire.parse(['moon']);x.wire.local([],'BM',BLOB,'Script','text/javascript');await turn();
 const nested=BLOB.replace(/1$/,'2');x.wire.worker(['moon'],'n','TN',nested);await turn();
 x.wire.parse(['moon','n'],MOON_SCRIPT,nested);x.wire.local(['moon'],'BN',nested,'Script','text/javascript');await turn();
 x.wire.release();await turn();const r=await closedObserver(x,[]);
 assert.equal(r.complete,true);assert.equal(r.sessions.find(s=>s.key==='page/moon/n').entrySource.role,'moon');
});
test('local-resource edge malformed PNG classes retain refusal and never satisfy an HTTP source row',async()=>{
 for(const edit of [x=>x.wire.local([],'D',STATIC_A,'Script'),x=>x.wire.local([],'D',STATIC_A,'Image','text/plain'),
  x=>x.wire.local([],'D','data:image/png;base64,YR=='),x=>x.wire.local([],'D','data:text/html;base64,YQ=='),
  x=>x.wire.local([],'D',STATIC_A,'Image','image/png','POST')]){
  const x=await localCase();edit(x);await assert.rejects(x.observer.drain([]));
  assert.equal(x.observer.receipt.requests.length,1);assert.equal(x.observer.responses.size,0);
  x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
 }
});
test('local-resource edge missing duplicate failed and late PNG terminals refuse complete admission',async()=>{
 for(const mode of ['missing','duplicate','failed','late']){
  const x=await localCase();
  if(mode==='missing')x.wire.event([],'Network.requestWillBeSent',{requestId:'D',type:'Image',request:{url:STATIC_A,method:'GET'}});
  else{x.wire.local([],'D',STATIC_A);if(mode==='late')x.observer.beginClose();
   x.wire.event([],mode==='failed'?'Network.loadingFailed':'Network.loadingFinished',{requestId:'D',errorText:'net::ERR_FAILED'});}
  x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]),/completion|incomplete|orphan|terminal|late|detached/);
 }
});
test('local-resource edge wrong entry bytes and duplicate entry parse refuse the exact target',async()=>{
 for(const mode of ['bytes','duplicate']){
  const x=await localCase();x.wire.worker([],'moon','TM');await turn();x.wire.parse(['moon'],mode==='bytes'?'unlisted executable':MOON_SCRIPT);
  if(mode==='duplicate')x.wire.parse(['moon']);await turn();await assert.rejects(x.observer.drain([]),/source identity|duplicate/);
  x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
 }
});
test('local-resource edge optional PW blob terminals require a complete owner group',async()=>{
 for(const missing of [false,true]){
  const x=await localCase();x.wire.worker([],'moon','TM');await turn();x.wire.parse(['moon']);x.wire.local([],'BM',BLOB,'Script','text/javascript');await turn();
  const row=x.ledger.rowFor({url:()=>BLOB,method:()=> 'GET',resourceType:()=> 'script'});
  Object.assign(row,{seen:true,pwResponse:{status:200,contentType:'text/javascript'},pwTerminals:missing?[]:[{state:'finished',duringClose:false,atHostMs:performance.now()}]});
  if(missing){x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([row]),/incomplete|terminal|orphan/);}
  else{const r=await closedObserver(x,[row]);assert.equal(r.complete,true);assert.deepEqual(r.workerGroups[0].pwIds,[0]);assert.equal(x.ledger.receipt.totalCount,2);}
 }
});
test('local-resource edge catalogue reads actual generated product anchors',()=>{
 const sources=new Map(['/index.html','/real-sky/native-sky.js'].map(p=>{const body=fs.readFileSync(path.resolve(__dirname,'..'+p));
  return[p,{path:p.slice(1),body,bytes:body.length,sha256:sha(body),role:'asset',mime:p.endsWith('.html')?'text/html':'text/javascript'}];}));
 const c=call('extractLocalCatalogue',sources);assert.ok(c.workers.sky.bytes>10000&&c.workers.sky.bytes<=262144);
 assert.ok(c.workers.moon.bytes>10000&&c.workers.moon.bytes<=262144);assert.equal(c.png.length,2);
 const f=sources.get('/index.html');f.body=Buffer.from(f.body.toString().replace('window.SalahMoonRuntime?.installWorkerSource(','window.unlisted('));f.bytes=f.body.length;f.sha256=sha(f.body);
 assert.throws(()=>call('extractLocalCatalogue',sources),/anchor/);
});
test('local-resource bound all-auxiliary overflow still counts the 513th local observation',async()=>{
 const x=await localCase();for(let i=0;i<512;i++)x.wire.local([],'D'+i,STATIC_A);
 await x.observer.drain([]);assert.equal(x.ledger.receipt.totalCount,512);
 x.wire.local([],'overflow',STATIC_A);await assert.rejects(x.observer.drain([]),/attempt|bound/);
 assert.equal(x.ledger.receipt.totalCount,513);assert.equal(x.ledger.receipt.overflow,true);
 assert.equal(x.observer.receipt.overflowRequests.count,1);assert.equal(x.observer.receipt.overflowRequests.first.requestId,'overflow');
 assert.equal(x.observer.receipt.requests.length,512);
 x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
});
test('local-resource bound one blob owner group cannot claim two different executable sources',async()=>{
 const x=await localCase();
 for(const [sid,target,source]of [['moon','TM',MOON_SCRIPT],['sky','TS',SKY_SCRIPT]]){
  x.wire.worker([],sid,target);await turn();x.wire.parse([sid],source);x.wire.local([],'B'+sid,BLOB,'Script','text/javascript');await turn();
 }
 await assert.rejects(closedObserver(x,[]),/group.*source|source.*group/);
 x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
});
test('local-resource bound repeated payloads debit the complete 256 MiB budget before another decode',async()=>{
 const x=await localCase({deadline:performance.now()+30000}),url='data:image/png;base64,'+Buffer.alloc(2*1024*1024,97).toString('base64');
 for(let i=0;i<128;i++)x.wire.local([],'D'+i,url);
 await x.observer.drain([]);assert.equal(x.observer.receipt.byteCounts.png,268435456);
 x.wire.local([],'overflow',STATIC_A);await assert.rejects(x.observer.drain([]),/aggregate.*bound/);
 assert.equal(x.observer.receipt.requests.at(-1).payloadSha256,undefined);assert.equal(x.observer.receipt.receivedBytes,268435456);
 x.observer.beginClose();x.wire.emit('close');await assert.rejects(x.observer.finishClose([]));
});
