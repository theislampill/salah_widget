'use strict';
const {stopTest}=require('./r0040-stop-fixture.cjs');
// Source-only repair controls. Literal timing/browser fixtures, actual Python
// clock validation and actual loopback sockets/processes; no browser or FFmpeg.
const fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const http=require('node:http'),net=require('node:net'),assert=require('node:assert/strict');
const {spawnSync}=require('node:child_process');
const ROOT=path.resolve(__dirname,'..');
const fixtureFile=path.join(__dirname,'r0040-native-worker.cjs');
const fixture=new Module(fixtureFile,module);fixture.filename=fixtureFile;fixture.paths=Module._nodeModulePaths(path.dirname(fixtureFile));
fixture._compile(fs.readFileSync(fixtureFile,'utf8').replace("const {test}=require('node:test');","const test=()=>{};")+
  '\nmodule.exports={harness,performanceHarness,api,cell};\n',fixtureFile);
const {harness,performanceHarness,api,cell}=fixture.exports;
const journalPath=h=>path.join(h.attemptDir,'failure-journal.json');
const tick=()=>new Promise(resolve=>setImmediate(resolve));

async function timingFixture(t,mode='matching'){
  const h=await performanceHarness(t,{campaign:'research',rate:1}),durationMs=h.request.cell.durationSeconds*1000,start=1000,end=start+durationMs;
  const history=Array.from({length:end/50+1},(_,id)=>[id,id*50,1000+id*50]);
  const display={geometry:{card:[0,0,325,530],marker:[5,538,80,8],viewport:[392,610],dpr:1},markerHistory:history,
    pageClock:{preRollMs:1000,armedAt:0,targetStart:start,start,deadline:end,end}};
  const binding=api().performanceSource(h.request,h.root,true).binding;
  const frames=Array.from({length:end/50},(_,id)=>({id,t:id*50,callbackIds:[id],closed:true}));
  const raw={schema:'r0040-performance-raw-v1',binding,interval:{start,end},clock:'original-page-performance',pageTimeOriginMs:1000,
    activeWrapper:true,completedThrough:end,frameCount:frames.length,callbackCount:frames.length,overflow:{frames:0,callbacks:0},frames,
    callbacks:frames.map(f=>({id:f.id,frameId:f.id,t:f.t,entered:f.t+1,exited:f.t+31,elapsed:30,error:false})),
    cpuThrottle:{schema:'r0040-cpu-throttle-v1',engine:'chromium',requestedRate:1,appliedRate:1,method:'fresh-owned-browser-default-1x',status:'APPLIED',binding,
      calibration:{status:'NOT PERFORMED',reason:'literal source research fixture; no calibration performed'}},
    evidenceScope:'source-control',nativeQualified:false,humanQualified:false,ownerAccepted:false};
  const markerInterval={schema:'r0040-completed-marker-interval-v1',clock:'original-page-performance',pageTimeOriginMs:1000,
    start,end,deadline:end,durationMs,startFrameId:20,endFrameId:history.length-1};
  const baseEvaluate=h.page.evaluate;
  h.page.evaluate=async(fn,arg)=>{
    if(fn.name==='readCompletedMarkerInterval'){h.events.push('completed-marker-read');return {...markerInterval,...(mode==='incomplete'?{end:null}:{})};}
    if(fn.name==='readFrameLog'){h.events.push('complete-media-log-read');return mode==='media-mismatch'?{...display,pageClock:{...display.pageClock,end:end+50}}:display;}
    if(fn.name==='readPerformanceHeader'){h.events.push('performance-read');const {frames:_,callbacks:__,...header}=raw;
      return mode==='raw-mismatch'?{...header,interval:{start:start+50,end:end+50}}:header;}
    if(fn.name==='readPerformanceChunk')return raw[arg.kind].slice(arg.offset,arg.offset+arg.count);
    return baseEvaluate(fn,arg);
  };
  const originalStart=h.dependencies.startDisplayCapture;
  h.dependencies.startDisplayCapture=async options=>{
    const capture=await originalStart(options),originalStop=capture.stop;
    capture.stop=async payload=>{
      h.events.push('recorder-stop-entered');
      if(mode==='early-stop')throw Error('literal earlier recorder stop failure');
      if(mode!=='crop')return originalStop(payload);
      const log=await payload.readDisplayCapture();
      const python=spawnSync('python3',['-B','-c',
        "import importlib.util,json,sys\ns=importlib.util.spec_from_file_location('repair_media',sys.argv[1]);m=importlib.util.module_from_spec(s);s.loader.exec_module(m)\ntry:\n m.validate_clock(json.load(sys.stdin));print(json.dumps({'status':'accepted'}))\nexcept m.Refusal as e:\n print(json.dumps({'status':'refused','code':e.code,'message':str(e)}))",path.join(ROOT,'tools/qa/r0040/verify-native-media.py')],
        {input:JSON.stringify({schema:'salah-r0040-display-capture/1',durationMs,displayCapture:log}),encoding:'utf8',timeout:5000,
          env:{...process.env,PYTHONDONTWRITEBYTECODE:'1',PYTHONUTF8:'1'}});
      assert.equal(python.status,0,python.error?.message||python.stderr);h.cropResult=JSON.parse(python.stdout);
      assert.equal(h.cropResult.status,'refused','the unchanged actual media gate must reject this 20Hz trace');
      const error=Error(h.cropResult.message);error.code=h.cropResult.code;throw error;
    };
    return capture;
  };
  return {...h,raw,markerInterval};
}
function assertTiming(h){
  const raw=JSON.parse(fs.readFileSync(path.join(h.attemptDir,'performance-raw.json'))),summary=JSON.parse(fs.readFileSync(path.join(h.attemptDir,'performance-summary.json')));
  assert.equal(summary.status,'REVIEW REQUIRED');assert.equal(summary.perRafCallbackElapsedMs.count,1200);
  assert.equal(summary.perRafCallbackElapsedMs.mean,30);assert.equal(summary.perRafCallbackElapsedMs.p95,30);assert.equal(summary.observedRafHz,20);
  assert.equal(summary.evidenceScope,'source-control');assert.equal(summary.p2Qualified,false);assert.equal(summary.nativeQualified,false);
  assert.deepEqual(raw.interval,{start:h.markerInterval.start,end:h.markerInterval.end});
  assert(h.events.indexOf('performance-read')<h.events.indexOf('recorder-stop-entered'),'timing must be retained before any recorder-stop gate');
}

async function loopbackFixture({hold=true,error='ISOLATION FAILURE: literal source-control escape observation',allowedExternal=0,onFinish=()=>{}}={}){
  let connectReady;const connected=new Promise(resolve=>{connectReady=resolve;});
  const server=http.createServer();let peer,client;
  server.on('connect',(_request,socket)=>{peer=socket;socket.on('error',()=>{});socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');connectReady();});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  if(hold){client=net.connect(server.address().port,'127.0.0.1');client.on('error',()=>{});await new Promise(resolve=>client.once('connect',resolve));
    client.write('CONNECT 127.0.0.1:443 HTTP/1.1\r\nHost: 127.0.0.1\r\n\r\n');await connected;}
  return {server,attach(env){env.origins.servers=[server];env.finish=()=>{server.close();onFinish();if(error)throw Error(error);return {allowedExternal,externalAttempts:1};};return env;},
    async release(){client?.destroy();peer?.destroy();if(server.listening)await new Promise(resolve=>server.close(resolve));await tick();}};
}
async function childControl(requestFile){
  const request=JSON.parse(fs.readFileSync(requestFile)),h=harness({after(){}},cell('dry-day'));
  h.request=request;h.attemptDir=path.dirname(requestFile);h.dependencies.sourceIdentity=()=>request.identity;
  const held=await loopbackFixture({onFinish:()=>queueMicrotask(()=>fs.writeFileSync(path.join(h.attemptDir,'isolation-observed.json'),JSON.stringify({
    fixtureRoot:h.root,journalAlreadyPublished:fs.existsSync(journalPath(h)),scope:'source-control; real held loopback CONNECT; no external request'})))});
  const original=h.dependencies.createEnv;h.dependencies.createEnv=async options=>held.attach(await original(options));
  await api().runNativeWorker(request,h);
}

if(process.argv[2]==='--request'){
  childControl(process.argv[3]).catch(error=>{process.stderr.write(error.stack+'\n');process.exitCode=2;});
}else{
  const {test}=require('node:test');
  test('B2 complete slow timing survives the actual earlier Python crop clock refusal',async t=>{
    const h=await timingFixture(t,'crop');
    const independentlyUsable=require('../tools/qa/r0040/performance.cjs').summarizePerformance(h.raw,{expectedBinding:h.raw.binding,interval:h.raw.interval});
    assert.equal(independentlyUsable.perRafCallbackElapsedMs.mean,30);
    const result=await api().runNativeWorker(h.request,h);assert.equal(result.status,'NOT RUN');assert.equal(result.error.code,'COVERAGE');
    assertTiming(h);assert(h.events.includes('browser-close'));assert.equal(fs.existsSync(path.join(h.attemptDir,'verification.json')),false);
  });
  test('B2 complete timing survives recorder-stop failure before a media-log read',async t=>{
    const h=await timingFixture(t,'early-stop'),result=await api().runNativeWorker(h.request,h);
    assert.equal(result.status,'NOT RUN');assert.match(result.reason,/earlier recorder stop failure/);assertTiming(h);
    assert(!h.events.includes('complete-media-log-read'));assert(h.events.includes('browser-close'));
  });
  test('B2 successful matching original intervals collect timing once before stop and media log after stop',async t=>{
    const h=await timingFixture(t),result=await api().runNativeWorker(h.request,h);
    assert.equal(result.status,'REVIEW REQUIRED',result.reason);assertTiming(h);
    assert.equal(h.events.filter(x=>x==='performance-read').length,1);
    assert(h.events.indexOf('complete-media-log-read')>h.events.indexOf('recorder-stop-entered'));
  });
  test('B2 incomplete or changed timing intervals cannot produce a complete summary; later media mismatch refuses L1',async t=>{
    for(const mode of ['incomplete','raw-mismatch','media-mismatch']){
      const h=await timingFixture(t,mode),result=await api().runNativeWorker(h.request,h);assert.equal(result.status,'NOT RUN',mode);
      if(mode==='media-mismatch'){assertTiming(h);assert.match(result.reason,/media.*interval|interval.*media/i);}
      else assert.equal(fs.existsSync(path.join(h.attemptDir,'performance-summary.json')),false,mode);
    }
  });
  test('B3 observed finish-time isolation FAIL survives real held CONNECT cleanup timeout',async t=>{
    for(const hold of [false,true]){
      const h=harness(t,cell('dry-day'));let detected=false;
      const loop=await loopbackFixture({hold,onFinish:()=>{detected=true;}});t.after(()=>loop.release());
      const original=h.dependencies.createEnv;h.dependencies.createEnv=async options=>loop.attach(await original(options));
      try{const result=await api().runNativeWorker(h.request,h);assert.equal(detected,true);assert.equal(result.status,'FAIL',result.reason);
        const journal=JSON.parse(fs.readFileSync(journalPath(h)));assert.equal(journal.failure.status,'FAIL');assert.equal(journal.binding.attemptId,h.request.attemptId);
        assert.equal(journal.failure.scope,'source-control');if(hold)assert.equal(result.cleanup.server,'cleanup timeout');
      }finally{await loop.release();}
    }
  });
  test('B3 returned isolation summary is journaled before any context cleanup awaits',async t=>{
    const h=harness(t,cell('dry-day')),loop=await loopbackFixture({hold:false,error:null,allowedExternal:1});t.after(()=>loop.release());
    const original=h.dependencies.createEnv;h.dependencies.createEnv=async options=>loop.attach(await original(options));
    const browser=await h.dependencies.loadPlaywright().chromium.launch({}),context=await browser.newContext({});
    let foundAtFirstCleanup=false;context.close=async()=>{foundAtFirstCleanup=fs.existsSync(journalPath(h));};
    const result=await api().runNativeWorker(h.request,h);assert.equal(foundAtFirstCleanup,true,'the known summary must be recorded before context close');assert.equal(result.status,'FAIL');
  });
  test('B3 late environment disposal uses the same synchronous observation boundary',async t=>{
    const h=harness(t),controller=new AbortController();let enter,resolveEnvironment,observed;
    const started=new Promise(resolve=>{enter=resolve;}),observation=new Promise(resolve=>{observed=resolve;});
    const loop=await loopbackFixture({onFinish:()=>queueMicrotask(observed)});t.after(()=>loop.release());
    const original=h.dependencies.createEnv;let late;
    h.dependencies.createEnv=async options=>{late=loop.attach(await original(options));enter();return new Promise(resolve=>{resolveEnvironment=resolve;});};
    const running=api().runNativeWorker(h.request,{...h,signal:controller.signal});await started;controller.abort();
    const before=await running;assert.equal(before.status,'NOT RUN');assert.equal(fs.existsSync(journalPath(h)),false);
    resolveEnvironment(late);await observation;
    try{const retained=require('../tools/qa/r0040/failure-journal.cjs').readFailureJournal(h.attemptDir,h.request);
      assert(retained,'late detected failure must be durable before the held connection closes');assert.equal(retained.status,'FAIL');assert.equal(retained.scope,'source-control');
    }finally{await loop.release();}
  });
  stopTest(test,()=>__filename,'worker-connect','B3 real parent kill while CONNECT remains held recovers the exact observed journal',{timeout:15000},async t=>{
    const h=harness(t,cell('dry-day')),controller=new AbortController(),marker=path.join(h.attemptDir,'isolation-observed.json');
    let receipt;const poll=setInterval(()=>{if(fs.existsSync(marker)){receipt=JSON.parse(fs.readFileSync(marker));clearInterval(poll);controller.abort();}},5);
    const emergency=setTimeout(()=>controller.abort(),10000);t.after(()=>{clearInterval(poll);clearTimeout(emergency);if(receipt?.fixtureRoot)fs.rmSync(receipt.fixtureRoot,{recursive:true,force:true});});
    const result=await require('../tools/qa/r0040/campaign.cjs').executeCell(h.request.cell,h.attemptDir,
      {campaign:'phase1',engines:['chromium'],config:h.request.configSource.path,signal:controller.signal},h.request.identity,{workerPath:__filename});
    assert(receipt,'real child reached the held-close failure boundary');assert.equal(receipt.journalAlreadyPublished,true);
    assert.equal(fs.existsSync(path.join(h.attemptDir,'terminal.json')),false);assert.equal(result.status,'FAIL',result.reason);
    assert.equal(result.recoveredFrom,'failure-journal');assert.equal(result.scope,'source-control');assert.equal(result.nativeQualified,false);
  });
  test('B3 a held cleanup without an isolation observation remains NOT RUN without a fabricated journal',async t=>{
    const h=harness(t,cell('dry-day')),loop=await loopbackFixture({error:null,allowedExternal:0});t.after(()=>loop.release());
    const original=h.dependencies.createEnv;h.dependencies.createEnv=async options=>loop.attach(await original(options));
    try{const result=await api().runNativeWorker(h.request,h);assert.equal(result.status,'NOT RUN');assert.equal(result.cleanup.server,'cleanup timeout');
      assert.equal(fs.existsSync(journalPath(h)),false);
    }finally{await loop.release();}
  });
  test('B3 an observed forbidden request completion journals before later acquisition or cleanup',async t=>{
    const h=harness(t,cell('dry-day')),browser=await h.dependencies.loadPlaywright().chromium.launch({}),context=await browser.newContext({}),handlers={};
    context.on=(event,callback)=>{handlers[event]=callback;};let atDetection=false;const go=h.page.goto;
    h.page.goto=async(...args)=>{handlers.requestfinished({url:()=> 'https://synthetic-isolation-control.invalid/observed',resourceType:()=> 'image'});
      atDetection=fs.existsSync(journalPath(h));return go(...args);};
    const result=await api().runNativeWorker(h.request,h);assert.equal(atDetection,true);assert.equal(result.status,'FAIL');
    assert.equal(result.scope,'source-control');assert.equal(result.nativeQualified,false);
  });
}
