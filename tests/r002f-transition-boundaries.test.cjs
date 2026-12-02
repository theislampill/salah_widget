'use strict';
// Actual presenter/renderer boundaries, not browser pixels or a timing budget.
// The historical checkout selector is shared with the unchanged host fixture.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {Worker,isMainThread}=require('node:worker_threads');
const {hostRig,productRoot,WEATHER,flush}=require('./r002f-display-fixture.cjs');
const root=productRoot(),moduleAt=name=>import(pathToFileURL(path.join(root,'real-sky',name)).href);
const readAsset=name=>fs.readFileSync(path.join(root,'vendor/real-sky',name),'utf8');
const pack={catalogueText:readAsset('data/bright-stars.json'),manifestText:readAsset('data/registered-starlight/runtime-manifest.json')};

async function realPreparation(r){
  // Historical hosts take the synchronous path being discriminated below.
  // Current hosts use the actual client/handler in a real Node worker thread;
  // only the ordinary atmosphere and foreground boundaries remain contained.
  if(!r.window.SalahSkyDisplay)return null;
  const {NativeDisplayClient}=await moduleAt('native-display-client.mjs');
  const results=[],errors=[],threads=[],terminations=[];let serial=0,waiting=[];
  const signal=()=>{serial++;for(const resolve of waiting.splice(0))resolve();};
  function workerFactory(){
    const script=`const {parentPort,workerData}=require('node:worker_threads');
      (async()=>{const {installNativeDisplayWorker}=await import(workerData.url);
      const scope={postMessage:(message,transfer)=>parentPort.postMessage(message,transfer),addEventListener(){}};
      installNativeDisplayWorker(scope);parentPort.on('message',data=>scope.onmessage({data}));})();`;
    const thread=new Worker(script,{eval:true,workerData:{url:pathToFileURL(path.join(root,'real-sky/native-display-worker.mjs')).href}});
    threads.push(thread.threadId);
    const adapter={postMessage:(message,transfer)=>thread.postMessage(message,transfer),terminate(){const done=thread.terminate();terminations.push(done);return done;}};
    thread.on('message',data=>{adapter.onmessage?.({data});signal();});
    thread.on('error',error=>{adapter.onerror?.({message:error.message,preventDefault(){}});errors.push(error.message);signal();});
    thread.on('messageerror',error=>{adapter.onmessageerror?.(error);errors.push(String(error));signal();});
    return adapter;
  }
  const owner=r.window.SalahSkyDisplay;
  owner.client?.dispose();owner.client=null;
  r.window.SalahCreateDisplayClient=admitted=>new NativeDisplayClient(admitted,{workerFactory,onError:error=>{errors.push(error.message);signal();},onResult:result=>{
    results.push({utcMs:result.stellarUtcMs,quality:result.stellarQuality,records:result.catalogue.records,
      fainter:result.sources.some(source=>source.vmag>4.5),channels:result.raster.stellarLinear.length});
  }});
  owner.upgrade(pack);
  return {results,errors,threads,async settle(){
    // Await transport progress at a fixed accepted clock. There is no elapsed
    // execution-time assertion; the product client owns its failure timeout.
    for(let i=0;i<20;i++){
      await r.step(0);await flush();
      const version=serial,state=owner.client?.state;
      assert.notEqual(state?.mode,'unavailable','The real display-worker transport remains available: '+errors.join('; '));
      if(!state||state.mode==='worker'&&!state.active&&!state.pending)return;
      await new Promise(resolve=>{if(serial!==version)resolve();else waiting.push(resolve);});
    }
    assert.fail('Display preparation must settle without an unbounded request chain');
  },async finish(){await Promise.all(terminations);}};
}

for(const mode of ['expiry hold','weather ease'])test('L-CPU: both real presenters keep full-catalogue sampling off the UI path during '+mode,{timeout:120000},async t=>{
  const {NativeStarPreview}=await moduleAt('native-star-preview.mjs');
  const catalogue=JSON.parse(pack.catalogueText),manifest=JSON.parse(pack.manifestText);
  assert.equal(catalogue.stars.length,8921,'The real pinned full catalogue is the workload');
  const calls=[],original=NativeStarPreview.prototype.render;
  NativeStarPreview.prototype.render=function(...args){
    const call={mainThread:isMainThread,full:args[4]?.full===true,records:this.fullCatalogue?.stars.length??null,
      total:this.identity?.totalRecords,sha256:this.identity?.sha256,utcMs:args[0].observer.utcMs};
    const output=original.apply(this,args);
    calls.push({...call,completed:true,quality:output.diagnostics.quality,channels:output.linear.length});
    return output;
  };
  let r,preparation;
  try{
    r=await hostRig({root,lanes:['preview','refined'],weather:mode==='expiry hold'?WEATHER.wet:WEATHER.clear,workerMs:300});
    await r.window.SalahSkyPreview.admitCatalogue(pack);
    assert.equal(r.window.SalahSkyPreview.state.catalogueError,null,'The actual preview admits the pinned pack');
    await r.run(500);
    assert(r.commits.some(row=>row.owner==='preview'),'The actual preview published before refined takeover');
    assert(r.commits.some(row=>row.owner==='refined'),'The actual refined presenter took over');
    assert(calls.some(call=>call.completed&&!call.full&&call.total===8921&&call.sha256===manifest.catalogue.sha256),
      'The real admitted preview renderer actually ran; a synthetic bootstrap cannot satisfy this control');
    preparation=await realPreparation(r);
    const origin=r.latest().gas,start=r.commits.length;
    r.state.weather=mode==='expiry hold'?null:WEATHER.wet;r.state.alpha=151;r.state.workerMs=0;
    r.window.SalahRealSky.request(true);await r.step(1);await preparation?.settle();
    // A visible middle point avoids mistaking 8-bit quantization near weight
    // zero for an unchanged gas endpoint.
    await r.step(600);await preparation?.settle();
    const rows=r.commits.slice(start).filter(row=>row.owner==='refined');
    assert(rows.length>=2,'The exercised transition has actual refined foreground publications');
    assert(rows.some(row=>row.maskAlpha===151),'The current foreground reached an actual composed publication');
    const transition=r.window.SalahSkyDisplay?.state.transition??r.inspect('refined').transition;
    assert(transition,'An actual gas transition is active');
    if(mode==='expiry hold')assert.equal(r.latest().gas,origin,'The expiry hold preserves the outgoing gas while the current sky publishes');
    else assert(r.latest().gas>origin&&r.latest().gas<197,'The weather ease publishes an intermediate gas value');
    const fullCalls=calls.filter(call=>call.mainThread&&call.full&&call.records===8921&&call.completed);
    t.diagnostic(JSON.stringify({mode,previewCalls:calls.length,fullCatalogueUICalls:fullCalls.length,
      fullCalls:fullCalls.map(call=>({records:call.records,quality:call.quality,utcMs:call.utcMs,channels:call.channels})),
      transitionPublications:rows.length,preparedWorkerResults:preparation?.results??[]}));
    assert.equal(fullCalls.length,0,'L-CPU: presentation must not synchronously render the admitted 8,921-star catalogue');
    if(preparation){
      assert.deepEqual(preparation.errors,[]);
      assert(preparation.threads.some(id=>id>0),'The preparation transport used an actual Node worker thread');
      assert(preparation.results.some(result=>result.records===8921&&result.quality==='registered-catalogue-direct-stars'&&result.fainter&&result.channels===325*530*3),
        'The current transition actually prepared the full pinned catalogue, including faint stars, in the worker');
    }
  }finally{
    NativeStarPreview.prototype.render=original;
    await r?.dispose();await preparation?.finish();
  }
});

test('L-LOCAL-REFERENCE: authored tests do not depend on the rejected preparation-output location',()=>{
  const forbidden=new RegExp(['_','prep','/','out','/'].join(''));
  assert(forbidden.test(['_','prep','/','out','/','receipt.mjs'].join('')),'The exact known historical reference is detectable');
  const matches=[];
  function scan(directory){
    for(const item of fs.readdirSync(directory,{withFileTypes:true})){
      const filename=path.join(directory,item.name);
      if(item.isDirectory())scan(filename);
      else if(/\.(?:cjs|mjs|js|py)$/.test(item.name)&&forbidden.test(fs.readFileSync(filename,'utf8')))matches.push(path.relative(root,filename));
    }
  }
  scan(path.join(root,'tests'));
  assert.deepEqual(matches,[],'L-LOCAL-REFERENCE: test evidence must name portable repository sources');
});
