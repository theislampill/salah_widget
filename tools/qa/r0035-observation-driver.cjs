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
 const s=plan?.scenario,base='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh&qa=1';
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
 const sources=loadSources(cfg.paths.source_root,manifest);validatePlan(plan,sources);
 const ownerText=fs.readFileSync(cfg.ownerFile,'utf8');validateOwner(ownerText,process.ppid,cfg.ownerSha256);
 const capability=require(cfg.paths.capability_source);
 const admitted=capability.admit({out:cfg.childOut,executable:cfg.paths.executable,expectedExecutableSha256:cfg.inputs.executable,playwrightRoot:cfg.paths.playwright_root,ownerFile:cfg.ownerFile});
 assert(path.dirname(require.resolve('playwright-core/package.json',{paths:[cfg.paths.playwright_root]}))===cfg.paths.playwright_core_root,'explicit Playwright core resolution');
 const {chromium}=require(cfg.paths.playwright_root),core=require(cfg.paths.core);
 assert(typeof core.admitObservation==='function'&&typeof core.evaluatePageObservation==='function','observation core interface');
 fs.mkdirSync(cfg.childOut,{mode:0o700});
 const rows=[],pending=new Set(),byRequest=new Map(),responses=new Map();let asyncFailure=null;
 const report={schema:'salah-r0035-observation-driver/1',runId:cfg.runId,inputs:cfg.inputs,sourceSnapshot:cfg.sourceSnapshot,
  ownerSha256:admitted.ownerSha256,ownerFile:cfg.ownerFile,supervisorPid:process.ppid,startedUtc:new Date().toISOString(),
  scope:'Passive diagnostic brackets with Date-only fixture; no exact publication, native acceptance, perception or process-wide network claim',
  declaredFixtures:{prayer:'tests/r0002-ordinary.json; requested Gregorian day and Asia/Riyadh substituted',weather:'503 unavailable',radar:'503 unavailable',fonts:'503 denied; system fonts'},
  coreResourceScope:'predeclared required subset; full requested source population independently verified',requests:rows,proxyBlocked:[],completed:false};
 const track=promise=>{pending.add(promise);promise.catch(e=>{asyncFailure??=e;}).finally(()=>pending.delete(promise));};
 const rowFor=req=>{if(!byRequest.has(req)){const r={id:rows.length,url:req.url(),method:req.method(),seen:false,routed:false,...classifyRequest(req.url(),req.method(),new Set([...sources].filter(([,v])=>v.role==='asset').map(([k])=>k)))};rows.push(r);byRequest.set(req,r);}return byRequest.get(req);};
 const drain=async()=>{const until=performance.now()+budget(10000);for(;;){
  if(asyncFailure)throw asyncFailure;assert(!rows.some(r=>r.kind==='unexpected'),'unexpected request attempt');
  if(pending.size)await Promise.all([...pending]);
  if(!pending.size&&rows.every(r=>r.seen&&r.routed&&r.verified)){validateAttempts(rows);return;}
  assert(performance.now()<until,'actual response join timeout');await new Promise(r=>setTimeout(r,Math.min(20,budget(20))));}};
 const proxy=http.createServer((req,res)=>{report.proxyBlocked.push({method:req.method,url:req.url,kind:classifyProxy(req.method,req.url)});res.writeHead(403);res.end();});
 proxy.on('connect',(req,socket)=>{report.proxyBlocked.push({method:'CONNECT',url:req.url,kind:classifyProxy('CONNECT',req.url)});socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');});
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
  context.on('request',req=>{rowFor(req).seen=true;});
  context.on('requestfailed',req=>{const row=rowFor(req);row.transportFailure=req.failure()?.errorText??'unknown';if(row.kind==='source')asyncFailure??=new Error('required source transport failed');});
  context.on('response',res=>track((async()=>{const req=res.request(),row=rowFor(req);if(row.kind==='source'){
   const bound=verifyResponse(row.path,res.status(),res.headers()['content-type'],await res.body(),sources.get(row.path));row.verified=true;row.response=bound;responses.set(row.path,bound);
  }else{const body=await res.body();row.status=res.status();row.contentType=res.headers()['content-type']??null;row.responseSha256=sha(body);row.verified=verifyFixtureResponse(row,row.status,row.contentType,body);}})()));
  await context.route('**/*',async route=>{const r=rowFor(route.request());r.routed=true;
   try{if(r.kind==='source'){const f=sources.get(r.path);r.fulfilledSha256=sha(f.body);await route.fulfill({status:200,contentType:f.mime,headers:{'cache-control':'no-store'},body:f.body});}
    else if(r.kind==='prayer-fixture'){const data=JSON.parse(sources.get('/tests/r0002-ordinary.json').body);const[d,m,y]=r.date.split('-');data.date.gregorian={...data.date.gregorian,date:r.date,day:d,month:{number:+m,en:'November'},year:y};data.meta={...data.meta,timezone:'Asia/Riyadh'};const body=Buffer.from(JSON.stringify({code:200,status:'OK',data}));r.fulfilledSha256=sha(body);await route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body});}
    else if(r.kind!=='unexpected'){r.fulfilledSha256=sha(Buffer.alloc(0));await route.fulfill({status:503,contentType:'text/plain',headers:{'Access-Control-Allow-Origin':'*'},body:''});}
    else{r.aborted=true;asyncFailure??=new Error('unexpected request attempt '+r.url);await route.abort('blockedbyclient');}
   }catch(e){asyncFailure??=e;throw e;}});
  await context.addInitScript(installDateOnly,{epoch:EPOCH});
  const page=await context.newPage();page.on('pageerror',e=>{asyncFailure??=e;});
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
  await drain();assert(report.proxyBlocked.every(r=>r.kind==='fonts-denied'),'unexpected proxy attempt');
  observation.resources=plan.resources.map(r=>{assert(responses.has(r.path),'required response missing '+r.path);return responses.get(r.path);});
  report.admission=core.admitObservation(plan,observation);assert(report.admission.admitted,JSON.stringify(report.admission.errors));
  verifyInputs(cfg);loadSources(cfg.paths.source_root,manifest);report.completed=true;
 }catch(e){report.error={name:e.name,message:e.message};process.exitCode=2;}
 finally{
  for(const [name,obj]of[['context',context],['browser',browser],['server',server]])if(obj)try{await obj.close();}catch(e){report[name+'CloseError']=e.message;report.completed=false;process.exitCode=2;}
  if(proxy.listening)await new Promise(resolve=>proxy.close(resolve));
  report.childExited=!!child&&(child.exitCode!==null||child.signalCode!==null);report.childExitCode=child?.exitCode??null;report.childSignal=child?.signalCode??null;
  try{await drain();validateOwner(fs.readFileSync(cfg.ownerFile,'utf8'),process.ppid,cfg.ownerSha256);if(asyncFailure)throw asyncFailure;validateAttempts(rows);
   assert(report.proxyBlocked.every(r=>r.kind==='fonts-denied'),'unexpected proxy attempt');verifyInputs(cfg);loadSources(cfg.paths.source_root,manifest);
  }catch(e){report.terminalError=e.message;report.completed=false;process.exitCode=2;}
  if(!report.childExited||report.childExitCode!==0||report.childSignal!==null){report.completed=false;process.exitCode=2;}
  if(lease){lease.released=report.childExited;lease.childExitCode=report.childExitCode;lease.childSignal=report.childSignal;fs.writeFileSync(path.join(cfg.childOut,'lease.json'),JSON.stringify(lease,null,2)+'\n');}
  report.finishedUtc=new Date().toISOString();report.elapsedMs=performance.now()-start;writeNew(path.join(cfg.childOut,'driver-receipt.json'),report);
 }
 return report;
}
if(require.main===module){const a=process.argv.slice(2);assert(a.length===4&&a[0]==='--input'&&a[2]==='--expected-input-sha256'&&path.isAbsolute(a[1])&&validHash(a[3]),'exact explicit input arguments');
 const b=fs.readFileSync(a[1]);assert(sha(b)===a[3],'input configuration identity');run(JSON.parse(b)).catch(e=>{console.error(e);process.exitCode=2;});}
module.exports={loadSources,classifyRequest,verifyResponse,verifyFixtureResponse,classifyProxy,validateAttempts,validateOwner,admitReadiness,readReadiness,installDateOnly,validatePlan,decodeCapture};
