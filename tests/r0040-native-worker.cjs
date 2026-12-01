'use strict';
// Dependency-injected source controls; these never launch a browser or claim native evidence.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const vm=require('node:vm');
const {test}=require('node:test');
const {planCells}=require('../tools/qa/r0040/campaign-plan.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function api(){let value;assert.doesNotThrow(()=>{value=require('../tools/qa/r0040/campaign-native.cjs');},'native worker must be callable');return value;}
const cell=(id,campaign='phase1')=>planCells({campaign,engines:['chromium']}).find(c=>c.id==='chromium-'+id);
function temp(t){const p=fs.mkdtempSync(path.join(os.tmpdir(),'r0040-worker-'));t.after(()=>fs.rmSync(p,{recursive:true,force:true}));return p;}
function sample(overrides={}){
  return {t:100,sunEl:20,light:'day',precip:'on',slant:-142*Math.tan(46*Math.PI/180),visible:4,
    geometry:[{selector:'.c',box:[0,0,325,530],glass:'none'}],
    weather:{lane:'live',model:{state:'wet',quantity:{value:1.25,averageRateMmH:5}},observedPresent:false,
      visualPermissions:{rain:true},rawCode:63,modelPrecipMm:1.25,
      rainPresentation:{amountState:'positive',rateMmH:5,reducedMotion:false},displayCondition:'rain'},
    cache:{prayerLoaded:true,currentEligible:true,weatherSourceAgeSec:850},
    drops:[{i:0,x:0,y:10,axisDeg:46,animation:'fall',duration:'1s',display:'block',visibility:'visible',opacity:0.5}],...overrides};
}
function observed(overrides={}){
  const first=sample();return {initial:first,final:first,styleSamples:[{...first,t:100},{...first,t:200}],
    styleRules:{inspected:1,inaccessible:[],rules:[]},provider:[],
    observation:{clock:'original-page-performance',pageTimeOriginMs:1000,claimFrame:10,
      frames:[{id:1,t:10,authority:true,pixels:null},{id:10,t:100,authority:false,pixels:null},{id:11,t:117,authority:false,pixels:null}],
      pairs:[],pixelReviewComplete:false},...overrides};
}

test('expiry fixture has a literal minute source and exactly fifty original seconds remaining',()=>{
  const {fixtureOptions}=api();const f=fixtureOptions(cell('t2-moderate'));
  assert.equal(f.utc,'2026-11-15T09:14:10Z');assert.equal(f.expiry,true);
  const anchor=Date.parse(f.utc),source=anchor-850000;
  assert.equal(new Date(source).toISOString(),'2026-11-15T09:00:00.000Z');
  assert.equal(source+900000-anchor,50000);
  assert.equal(f.amount,1.25);assert.equal(f.code,63);assert.equal(f.wind,5);
  assert.equal(fixtureOptions(cell('unsupported-null')).amount,null);
  assert.equal(fixtureOptions(cell('unsupported-zero')).amount,0);
});

test('received marker is lexically scheduled on original rAF even while product rAF is held',()=>{
  const {installOriginalMarker}=api();const callbacks=[];
  const canvas={width:0,height:0,style:{},isConnected:true,getContext:()=>({fillRect(){},set fillStyle(_) {}}),remove(){this.isConnected=false;}};
  const sandbox={document:{title:'',querySelector:()=>({getBoundingClientRect:()=>({x:0,y:0,width:325,height:530,bottom:530})}),
    createElement:()=>canvas,documentElement:{append(){}}},innerWidth:392,innerHeight:610,devicePixelRatio:1,
    performance:{now:()=>10,timeOrigin:1000},requestAnimationFrame(){throw Error('product rAF is held');},window:{}};
  sandbox.window.__r40OriginalRaf=fn=>{callbacks.push(fn);return callbacks.length;};
  vm.runInNewContext('('+installOriginalMarker.toString()+')({token:"control",preRollMs:10,durationMs:3000})',sandbox);
  sandbox.window.captureMarker.arm();callbacks.shift()(20);
  assert.equal(sandbox.window.captureMarker.clock.start,20);
  assert.deepEqual(Array.from(sandbox.window.captureMarker.history[0]),[0,20,1020]);
  assert.equal(callbacks.length,1);
});

test('filed lean sign and magnitude controls kill real wrong numerical observations',()=>{
  const {assessCell}=api();
  const good=assessCell(cell('sign-180-270'),observed());
  assert.equal(good.rowResults.find(r=>r.row==='R40-D4').status,'PASS');
  const wrong=observed({initial:sample({slant:142})});
  assert.equal(assessCell(cell('sign-180-270'),wrong).status,'FAIL');
  const magnitude=cell('angle-heavy-10');
  const angle=deg=>sample({slant:-142*Math.tan(deg*Math.PI/180),weather:{...sample().weather,rainPresentation:{amountState:'positive',rateMmH:12}}});
  assert.equal(assessCell(magnitude,observed({initial:angle(61)})).rowResults[0].status,'PASS');
  assert.equal(assessCell(magnitude,observed({initial:angle(54)})).status,'FAIL');
  const mutant=assessCell(cell('ordinal-only-mutant'),observed({initial:angle(54)}));
  assert.equal(mutant.mutation.killed,true);assert.equal(mutant.rowResults[0].status,'NOT RUN');
});

test('axis comparison uses actual translated positions and kills rotation-off',()=>{
  const {assessCell}=api();
  const styles=[{t:0,drops:[{i:0,x:0,y:0,axisDeg:45}]},{t:100,drops:[{i:0,x:10,y:10,axisDeg:45}]}];
  assert.equal(assessCell(cell('axis-20'),observed({styleSamples:styles})).rowResults[0].status,'PASS');
  const vertical=styles.map(s=>({...s,drops:s.drops.map(d=>({...d,axisDeg:0}))}));
  assert.equal(assessCell(cell('axis-20'),observed({styleSamples:vertical})).status,'FAIL');
  assert.equal(assessCell(cell('rotation-off-mutant'),observed({styleSamples:vertical})).mutation.killed,true);
});

test('expiry requires real provider failure and never promotes DOM candidate counts to pixels',()=>{
  const {assessCell}=api();
  const pair={pixelAssertionsPass:true,pairs:[{phase:'before-expiry',changedPixels:5},{phase:'after-expiry',changedPixels:0}]};
  const report=assessCell(cell('t2-moderate'),observed({pairedPixels:pair}));
  assert.equal(report.status,'REVIEW REQUIRED');
  assert.equal(report.rowResults.find(r=>r.row==='R40-T2').status,'REVIEW REQUIRED');
  assert.equal(assessCell(cell('t2-provider-failure'),observed({pairedPixels:pair})).status,'NOT RUN');
  const failed=assessCell(cell('t2-after-expiry-mutant'),observed({pairedPixels:{pixelAssertionsPass:false,
    pairs:[{phase:'before-expiry',changedPixels:5},{phase:'after-expiry',changedPixels:1}]}}));
  assert.equal(failed.mutation.killed,true);
});

test('main geometry and dry pixels cannot be self-certified without a pinned main baseline',()=>{
  const {assessCell}=api();
  const report=assessCell(cell('dry-day'),observed({initial:sample({visible:0,precip:'off'})}));
  assert(report.rowResults.every(r=>r.status==='REVIEW REQUIRED'));
});

test('horizon crossing must be observed on actual unrounded values and retains continuity review',()=>{
  const {assessCell}=api();const c=cell('horizon-sunrise-physical');
  assert.equal(assessCell(c,observed({styleSamples:[{t:0,sunAltitude:0},{t:100,sunAltitude:0}]})).status,'NOT RUN');
  const report=assessCell(c,observed({pageClock:{start:0,end:100},styleSamples:[
    {t:0,sunAltitude:-0.01,altitudeBasis:'native-host-unrounded',authority:true,amountState:'positive',admittedAmountMm:1.25,admittedRateMmH:5,light:'none',visible:0},
    {t:100,sunAltitude:0.01,altitudeBasis:'native-host-unrounded',authority:true,amountState:'positive',admittedAmountMm:1.25,admittedRateMmH:5,light:'day',visible:3}]}));
  assert.equal(report.status,'REVIEW REQUIRED');
  assert(report.rowResults.some(r=>r.row==='R40-AG-continuity'&&r.status==='REVIEW REQUIRED'));
});

function harness(t,selected=cell('lossless','instrument')){
  const root=temp(t),attemptDir=path.join(root,'attempt');fs.mkdirSync(attemptDir);
  fs.writeFileSync(path.join(root,'offline.html'),'<!doctype html><title>literal source fixture</title>');
  const config={schema:'r0040-native-config-v1',capture:{fps:60},engines:{chromium:{desktopRect:{x:0,y:0,width:392,height:610},
    calibration:{kind:'operator-measured',coordinateSpace:'physical-desktop',dpr:1}}}};
  const configFile=path.join(root,'config.json');fs.writeFileSync(configFile,JSON.stringify(config));
  const identity={commit:'a'.repeat(40),tree:'b'.repeat(40),productSha256:hash(fs.readFileSync(path.join(root,'offline.html'))),
    authoredSha256:'c'.repeat(64),instrumentSha256:'d'.repeat(64),configSha256:hash(fs.readFileSync(configFile))};
  const campaign=['isolation','marker','lossless'].includes(selected.type)?'instrument':selected.type==='research'?'research':'phase1';
  const request={schema:'r0040-worker-request-v1',attemptId:crypto.randomUUID(),cell:selected,identity,config,
    planSha256:hash(JSON.stringify(planCells({campaign,engines:['chromium']}))),
    configSource:{path:configFile,sha256:identity.configSha256}};
  const events=[];let terminal=observed();
  const env={log:[],observed:[],routeDecisions:[],origins:{url:(_h,p)=>'http://127.0.0.1:9999'+p},proxy:{port:9998},
    summary:()=>({allowedExternal:0,externalAttempts:1}),finish:()=>{events.push('server-close');return {allowedExternal:0,externalAttempts:1};}};
  const page={on(){},goto:async url=>{events.push(['goto',url]);},waitForFunction:async fn=>{events.push(['wait',fn.name]);},
    evaluate:async(fn,arg)=>{
      events.push(['evaluate',fn.name]);
      if(fn.name==='snapshot')return terminal.initial;
      if(fn.name==='readFrameLog')return {geometry:{card:[0,0,325,530],marker:[5,538,80,8],viewport:[392,610],dpr:1},markerHistory:[[0,0,1000],[1,16,1016]],pageClock:{}};
      if(fn.name==='readWorkerObservation')return terminal;
      if(fn.name==='readCandidateReceipt')return null;
      return {ok:true};
    }};
  const context={route:async()=>{events.push('route');},routeWebSocket:async()=>{events.push('ws-route');},
    addInitScript:async(fn)=>{events.push(['init',fn.name]);},on(){},newPage:async()=>{events.push('new-page');return page;},
    close:async()=>{events.push('context-close');}};
  const browser={newContext:async o=>{events.push(['context',o]);return context;},version:()=> 'source-control-browser',
    close:async()=>{events.push('browser-close');}};
  const dependencies={platform:'win32',sourceIdentity:()=>identity,createEnv:async()=>{events.push('server');return env;},
    loadPlaywright:()=>({chromium:{launch:async o=>{events.push(['launch',o]);return browser;}}}),
    createNodeAttemptClock:()=>({original:{schema:'r0040-node-original-window/1',clockId:'source-only',runId:'test',deadlineMonotonicMs:390000,budgetSeconds:390},
      read:()=>({withinWindow:true,status:'OBSERVED',upperMonotonicMs:0,clockId:'source-only',runId:'test'})}),
    startDisplayCapture:async o=>{events.push('capture-start');fs.mkdirSync(o.output);return {ready:Promise.resolve(),
      stop:async p=>{events.push('capture-stop');await p.readDisplayCapture();fs.writeFileSync(path.join(o.output,'manifest.json'),'{}');
        fs.writeFileSync(path.join(o.output,'result.json'),JSON.stringify({metadata:p.metadata}));return {manifestSha256:hash('{}')};},
      cancel:async()=>{events.push('capture-cancel');}};},
    verifyLosslessCapture:async()=>({verdict:'PASS_SYNTHETIC_CONTROL',evidenceScope:'synthetic-control',nativeQualified:false,
      humanQualified:false,frameCount:182,cadence:{eligible:true},timing:{timeSeries:[]}}),
    compareVerifiedPixelPairs:async()=>({pixelAssertionsPass:true,pairs:[]})};
  return {root,attemptDir,request,dependencies,events,setTerminal:v=>{terminal=v;},page};
}

test('worker orders isolation and one fixture before page/navigation and emits source-only evidence under injection',async t=>{
  const h=harness(t);const result=await api().runNativeWorker(h.request,h);
  assert.equal(result.status,'PASS',JSON.stringify(result));assert.equal(result.scope,'source-control');
  assert.equal(result.nativeQualified,false);assert.equal(result.humanQualified,false);
  const labels=h.events.map(e=>Array.isArray(e)?e[0]:e);
  assert(labels.indexOf('route')<labels.indexOf('new-page'));
  assert(labels.indexOf('init')<labels.indexOf('new-page'));
  assert.equal(h.events.filter(e=>Array.isArray(e)&&e[0]==='init').length,1);
  assert.equal(h.events.find(e=>Array.isArray(e)&&e[0]==='launch')[1].headless,false);
  assert.deepEqual(h.events.find(e=>Array.isArray(e)&&e[0]==='context')[1].viewport,{width:392,height:610});
  assert(h.events.find(e=>Array.isArray(e)&&e[0]==='goto')[1].startsWith('http://127.0.0.1:'));
  assert(labels.includes('browser-close')&&labels.includes('server-close'));
});

test('stale raw config or missing measured capture coordinates cannot launch a browser',async t=>{
  const h=harness(t);fs.appendFileSync(h.request.configSource.path,' ');
  let result=await api().runNativeWorker(h.request,h);
  assert.equal(result.status,'NOT RUN');assert(!h.events.some(e=>Array.isArray(e)&&e[0]==='launch'));
  const second=harness(t);delete second.request.config.engines.chromium.desktopRect;
  fs.writeFileSync(second.request.configSource.path,JSON.stringify(second.request.config));
  second.request.configSource.sha256=second.request.identity.configSha256=hash(fs.readFileSync(second.request.configSource.path));
  result=await api().runNativeWorker(second.request,second);
  assert.equal(result.status,'NOT RUN');assert(!second.events.some(e=>Array.isArray(e)&&e[0]==='launch'));
});

test('a capture failure retains NOT RUN and closes the actual owned browser and server objects',async t=>{
  const h=harness(t);h.dependencies.verifyLosslessCapture=async()=>{const e=Error('literal below-60 observation');e.code='FRAME_RATE';throw e;};
  const result=await api().runNativeWorker(h.request,h);
  assert.equal(result.status,'NOT RUN');assert.match(result.reason,/below-60/);
  assert(h.events.includes('browser-close')&&h.events.includes('server-close'));
  assert.equal(JSON.parse(fs.readFileSync(path.join(h.attemptDir,'terminal.json'))).status,'NOT RUN');
});

test('an expired original attempt does not start a replacement budget or acquire',async t=>{
  const h=harness(t);let calls=0;h.dependencies.createNodeAttemptClock=()=>{calls++;return {original:{deadlineMonotonicMs:1},
    read:()=>({withinWindow:false,status:'EXPIRED',upperMonotonicMs:2})};};
  const result=await api().runNativeWorker(h.request,h);
  assert.equal(result.status,'NOT RUN');assert.equal(calls,1);assert(!h.events.includes('capture-start'));
});

test('two cell attempts share one byte-verified source archive and use root-relative descriptors',async t=>{
  const h=harness(t),campaignRoot=path.join(h.root,'campaign');fs.mkdirSync(campaignRoot);
  const invoke=async(number)=>{
    const attemptDir=path.join(campaignRoot,h.request.cell.id,'attempt-'+String(number).padStart(3,'0'));
    fs.mkdirSync(attemptDir,{recursive:true});return api().runNativeWorker(h.request,{...h,attemptDir});
  };
  const first=await invoke(1),second=await invoke(2);
  assert.equal(first.status,'PASS');assert.equal(second.status,'PASS');
  assert.equal(first.artifactPathBase,'campaign-root');
  assert.equal(first.source.path,'sources/'+h.request.identity.productSha256+'.html');
  assert.deepEqual(first.source,second.source);
  assert.equal(fs.readdirSync(path.join(campaignRoot,'sources')).length,1);
  assert(first.manifest.path.startsWith(h.request.cell.id+'/attempt-001/'));
  fs.appendFileSync(path.join(campaignRoot,first.source.path),'changed');
  const changed=await invoke(3);assert.equal(changed.status,'NOT RUN');
  assert.match(changed.reason,/archive|digest/i);
});

test('capture config cannot redirect the worker output or substitute a verification folder',async t=>{
  const h=harness(t);h.request.config.capture.folder=h.root;
  fs.writeFileSync(h.request.configSource.path,JSON.stringify(h.request.config));
  h.request.configSource.sha256=h.request.identity.configSha256=hash(fs.readFileSync(h.request.configSource.path));
  const report=await api().runNativeWorker(h.request,h);
  assert.equal(report.status,'NOT RUN');assert(!h.events.includes('capture-start'));
});

test('explicit native mutants use a persistent stylesheet that owner inline writes cannot erase',()=>{
  const {applyMutants}=api(),styles=[];
  const card={style:{setProperty(){throw Error('one-time inline mutation would be overwritten by the owner');}}};
  const sandbox={document:{querySelector:()=>card,createElement:()=>({}),head:{append:style=>styles.push(style)}},
    getComputedStyle:()=>({getPropertyValue:()=>'-142px'})};
  const result=vm.runInNewContext('('+applyMutants.toString()+')({leanSignFlip:true,rotationOff:true})',sandbox);
  assert.deepEqual(Array.from(result.applied),['leanSignFlip','rotationOff']);
  assert.equal(styles.length,1);
  assert.match(styles[0].textContent,/--rain-slant:142px!important/);
  assert.match(styles[0].textContent,/--rain-angle:0deg!important/);
});

test('a constant gust trace leaves cross-cell comparison open and an unrelated failure cannot kill a mutant',()=>{
  const {assessCell}=api();
  const gust=planCells({campaign:'phase1',engines:['chromium']}).find(c=>c.type==='gust');
  assert.equal(assessCell(gust,observed()).rowResults.find(r=>r.row==='R40-D6').status,'REVIEW REQUIRED');
  const sign=cell('sign-flip-mutant');
  assert(sign,'planned sign mutant exists');
  const wrongBaseline={geometry:[{selector:'.c',box:[1,0,325,530],glass:'none'}]};
  const augmented={...sign,acceptanceRows:[...sign.acceptanceRows,'R40-G1']};
  const unrelated=assessCell(augmented,observed(),wrongBaseline);
  assert.equal(unrelated.status,'FAIL');assert.equal(unrelated.mutation.killed,false);
  const empty=assessCell(cell('t2-after-expiry-mutant'),observed({pairedPixels:{pixelAssertionsPass:false,
    pairs:[{phase:'before-expiry',changedPixels:0},{phase:'after-expiry',changedPixels:0}]}}));
  assert.equal(empty.status,'NOT RUN');assert.equal(empty.mutation?.killed??false,false);
});

test('research binds actual candidate and parameter bytes to the exact source identity and plan before launch',t=>{
  const root=temp(t),selected=planCells({campaign:'research',engines:['chromium']}).find(c=>c.fixture.presentation==='physical');
  assert(selected);
  const source='<!doctype html><title>declared physical candidate source fixture only</title>',sourceSha256=hash(source);
  fs.writeFileSync(path.join(root,'candidate.html'),source);
  const values={schema:'r0040-cell-parameters-v1',cellId:selected.id,sourceSha256,values:{fixture:selected.fixture,density:2}};
  const parameterBytes=JSON.stringify(values);fs.writeFileSync(path.join(root,'parameters.json'),parameterBytes);
  const protocol='{"schema":"r0040-prospective-protocol-v1","status":"PROPOSED"}';fs.writeFileSync(path.join(root,'protocol.json'),protocol);
  const identity={commit:'a'.repeat(40),tree:'b'.repeat(40),productSha256:'c'.repeat(64),authoredSha256:'d'.repeat(64),instrumentSha256:'e'.repeat(64)};
  const planSha256=hash(JSON.stringify(planCells({campaign:'research',engines:['chromium','firefox','webkit']})));
  const design={schema:'r0040-research-design-v1',candidate:identity,planSha256,protocolSha256:hash(protocol),expectedCells:[{
    id:selected.id,engine:selected.engine,block:selected.fixture.block,condition:selected.fixture.condition,presentation:'physical',
    sourceSha256,parameterSha256:hash(parameterBytes),sceneSignature:'f'.repeat(64),noRainCellId:'independent-dry-cell'}]};
  const config={research:{designFile:'design.json',designSha256:null,protocolFile:'protocol.json',protocolSha256:hash(protocol),
    candidates:{physical:{entry:'candidate.html',sha256:sourceSha256,api:{global:'Candidate',configure:'configure',inspect:'inspect'}}},
    parameterFiles:{[selected.id]:{path:'parameters.json',sha256:hash(parameterBytes)}}}};
  const saveDesign=()=>{const bytes=JSON.stringify(design);fs.writeFileSync(path.join(root,'design.json'),bytes);config.research.designSha256=hash(bytes);};
  saveDesign();const request={cell:selected,identity,config,planSha256};
  const bound=api().sourceBinding(request,root);assert.equal(bound.source.bytes.toString(),source);assert.deepEqual(bound.values,values.values);
  assert.equal(bound.metadata.parameterSha256,hash(parameterBytes));
  design.planSha256='1'.repeat(64);saveDesign();assert.throws(()=>api().sourceBinding(request,root),/plan/i);
  design.planSha256=planSha256;design.candidate={...identity,tree:'2'.repeat(40)};saveDesign();assert.throws(()=>api().sourceBinding(request,root),/identity|candidate/i);
  design.candidate=identity;saveDesign();delete config.research.candidates.physical;assert.throws(()=>api().sourceBinding(request,root),/candidate|substitution/i);
});

test('cleanup refusal retains an already observed behavioral FAIL',async t=>{
  const h=harness(t,cell('sign-180-270'));
  h.setTerminal(observed({initial:sample({slant:142})}));
  h.dependencies.loadPlaywright=()=>({chromium:{launch:async()=>({
    newContext:async()=>({route:async()=>{},addInitScript:async()=>{},on(){},newPage:async()=>h.page,close:async()=>{throw Error('literal context close refusal');}}),
    version:()=> 'source-control-browser',close:async()=>{h.events.push('browser-close');}})}});
  const result=await api().runNativeWorker(h.request,h);
  assert.equal(result.status,'FAIL');assert.equal(result.rowResults.find(r=>r.row==='R40-D4').status,'FAIL');
  assert.match(result.cleanup.context,/literal context close refusal/);
  assert(result.cleanupFailures.some(f=>f.resource==='context'));
});

test('owned loopback and proxy servers really close before the terminal is written',async t=>{
  const h=harness(t);let actual;
  h.dependencies.createEnv=async options=>{actual=await require('../tools/qa/r0041/iso.cjs').createEnv(options);return actual;};
  const result=await api().runNativeWorker(h.request,h);
  assert.equal(result.status,'PASS',result.reason);assert.equal(result.cleanup.server,'closed');
  for(const server of [...actual.origins.servers,actual.proxy.server]){
    assert.equal(server.listening,false);
    assert.equal(await new Promise((resolve,reject)=>server.getConnections((e,n)=>e?reject(e):resolve(n))),0);
  }
  assert.equal(JSON.parse(fs.readFileSync(path.join(h.attemptDir,'terminal.json'))).cleanup.server,'closed');
});

test('closing the original window during cleanup cannot leave a success terminal',async t=>{
  const h=harness(t);let ended=false;
  h.dependencies.createNodeAttemptClock=()=>({original:{deadlineMonotonicMs:390000},read:()=>({withinWindow:!ended,upperMonotonicMs:ended?390001:0})});
  const original=h.dependencies.createEnv;
  h.dependencies.createEnv=async options=>{const env=await original(options),finish=env.finish;
    env.finish=()=>{ended=true;return finish();};return env;};
  const result=await api().runNativeWorker(h.request,h);
  assert.equal(result.status,'NOT RUN');assert.match(result.reason,/original.*window|budget/i);
  assert.equal(result.finalOriginalClockSample.withinWindow,false);
});

test('base animation defaults are not mistaken for categorical duration rules',()=>{
  const {readStyleRules}=api();assert.equal(typeof readStyleRules,'function');
  const drop={matches:()=>true};
  const sandbox={document:{styleSheets:[{cssRules:[{selectorText:'.wfx .drop',style:{animationDuration:'0s'}}]}],querySelectorAll:()=>[drop]},
    getComputedStyle:()=>({animationDuration:'0.8s'})};
  const result=vm.runInNewContext('('+readStyleRules.toString()+')()',sandbox);
  assert.equal(result.inspected,1);assert.equal(result.rules.length,0);
  sandbox.document.styleSheets[0].cssRules.push({selectorText:'.c[data-fx=drizzle] .drop',style:{animationDuration:'1.5s'}});
  const ineffective=vm.runInNewContext('('+readStyleRules.toString()+')()',sandbox);
  assert.equal(ineffective.rules.length,1);assert.equal(ineffective.rules[0].declared,'1.5s');
  assert.equal(api().assessCell(cell('styles-drizzle'),observed({styleRules:ineffective})).status,'FAIL');
});

test('late launch resolution after an interruption closes its actual returned browser',async t=>{
  const h=harness(t),controller=new AbortController();let resolveLaunch,started;
  const startedPromise=new Promise(resolve=>{started=resolve;});
  h.dependencies.loadPlaywright=()=>({chromium:{launch:()=>{started();return new Promise(resolve=>{resolveLaunch=resolve;});}}});
  const running=api().runNativeWorker(h.request,{...h,signal:controller.signal});
  await startedPromise;controller.abort();
  const result=await running;assert.equal(result.status,'NOT RUN');
  assert(result.cleanup.pendingAcquisitions.includes('headed bundled browser launch'));
  let closed=false;resolveLaunch({close:async()=>{closed=true;}});
  await new Promise(resolve=>setImmediate(resolve));assert.equal(closed,true);
});

test('a pinned baseline with a changed product hash is rejected before launch',async t=>{
  const h=harness(t,cell('dry-day'));
  const baseline={schema:'r0040-native-main-baseline-v1',sourceCommit:'7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3',
    productSha256:'f'.repeat(64),entries:[]};
  const bytes=JSON.stringify(baseline),file=path.join(h.root,'main-baseline.json');fs.writeFileSync(file,bytes);
  h.request.config.mainBaseline={path:file,sha256:hash(bytes)};
  fs.writeFileSync(h.request.configSource.path,JSON.stringify(h.request.config));
  h.request.configSource.sha256=h.request.identity.configSha256=hash(fs.readFileSync(h.request.configSource.path));
  const report=await api().runNativeWorker(h.request,h);
  assert.equal(report.status,'NOT RUN');assert.match(report.reason,/baseline.*product|main.*product/i);
  assert(!h.events.some(e=>Array.isArray(e)&&e[0]==='launch'));
});

test('recorder launch waits for actual original-marker callbacks rather than installation alone',async t=>{
  const h=harness(t),start=h.dependencies.startDisplayCapture;
  h.dependencies.startDisplayCapture=async options=>{
    assert(h.events.some(e=>Array.isArray(e)&&e[0]==='wait'&&e[1]==='markerCallbacksReady'),
      'capture began before the original marker readiness barrier');return start(options);
  };
  const result=await api().runNativeWorker(h.request,h);assert.equal(result.status,'PASS',result.reason);
  const {markerCallbacksReady}=api(),sandbox={window:{captureMarker:{history:[]}}};
  const evaluate=()=>vm.runInNewContext('('+markerCallbacksReady.toString()+')()',sandbox);
  assert.equal(evaluate(),false);sandbox.window.captureMarker.history.push([0,10,1010]);assert.equal(evaluate(),false);
  sandbox.window.captureMarker.history.push([1,26,1026]);assert.equal(evaluate(),true);
  sandbox.window.captureMarker.history[1][1]=10;assert.equal(evaluate(),false);
});

test('observed wrong-sign FAIL survives the immediately following original-clock expiry',async t=>{
  const h=harness(t,cell('sign-180-270'));h.setTerminal(observed({initial:sample({slant:142})}));
  h.dependencies.createNodeAttemptClock=()=>({original:{deadlineMonotonicMs:390000},read:()=>{
    const expired=fs.existsSync(path.join(h.attemptDir,'native-observations.json'));
    return {withinWindow:!expired,upperMonotonicMs:expired?390001:0};}});
  const report=await api().runNativeWorker(h.request,h);
  assert.equal(report.status,'FAIL','a later deadline cannot erase observed wrong-sign failure');
  assert.equal(report.rowResults.find(r=>r.row==='R40-D4').status,'FAIL');
  const journal=JSON.parse(fs.readFileSync(path.join(h.attemptDir,'failure-journal.json')));
  assert.equal(journal.failure.status,'FAIL');assert.equal(journal.failure.scope,'source-control');
  assert.equal(journal.binding.attemptId,h.request.attemptId);assert.equal(journal.binding.cellId,h.request.cell.id);
  assert.equal(journal.failure.nativeQualified,false);assert.equal(journal.failure.humanQualified,false);
});

test('failure is already durable while owned cleanup is blocked and terminal is absent',async t=>{
  const h=harness(t,cell('sign-180-270'));h.setTerminal(observed({initial:sample({slant:142})}));
  let enter,release;const entered=new Promise(resolve=>{enter=resolve;}),gate=new Promise(resolve=>{release=resolve;});
  const load=h.dependencies.loadPlaywright;
  h.dependencies.loadPlaywright=()=>{const pw=load(),launch=pw.chromium.launch;
    pw.chromium.launch=async options=>{const browser=await launch(options),make=browser.newContext;
      browser.newContext=async options=>{const context=await make(options);context.close=()=>{enter();return gate;};return context;};return browser;};return pw;};
  const running=api().runNativeWorker(h.request,h);await entered;
  try{
    assert.equal(fs.existsSync(path.join(h.attemptDir,'terminal.json')),false);
    assert.equal(fs.existsSync(path.join(h.attemptDir,'failure-journal.json')),true,'FAIL must be persisted before the first cleanup await');
    const journal=JSON.parse(fs.readFileSync(path.join(h.attemptDir,'failure-journal.json')));
    assert.equal(journal.failure.rowResults.find(r=>r.row==='R40-D4').status,'FAIL');
  }finally{release();await running;}
});

test('a killed negative control and a timeout without observation never create failure journals',async t=>{
  const mutant=harness(t,cell('sign-flip-mutant'));mutant.setTerminal(observed({initial:sample({slant:142})}));
  const killed=await api().runNativeWorker(mutant.request,mutant);
  assert.equal(killed.status,'PASS');assert.equal(killed.mutation.killed,true);
  assert.equal(fs.existsSync(path.join(mutant.attemptDir,'failure-journal.json')),false);
  const timeout=harness(t);timeout.dependencies.createNodeAttemptClock=()=>({original:{deadlineMonotonicMs:1},read:()=>({withinWindow:false,upperMonotonicMs:2})});
  const missing=await api().runNativeWorker(timeout.request,timeout);assert.equal(missing.status,'NOT RUN');
  assert.equal(fs.existsSync(path.join(timeout.attemptDir,'failure-journal.json')),false);
});

test('horizon review requires actual in-window quantitative permission and a sunlit readout',()=>{
  const {assessCell}=api();
  for(const direction of ['sunrise','sunset'])for(const venue of ['physical','fallback']){
    const selected=cell('horizon-'+direction+'-'+venue),basis=venue==='physical'?'native-host-unrounded':'declared-native-fallback-unrounded';
    const day={t:100,sunAltitude:0.01,altitudeBasis:basis,authority:true,amountState:'positive',admittedAmountMm:1.25,admittedRateMmH:5,light:'day',visible:4};
    const night={...day,t:0,sunAltitude:-0.01,light:'none',visible:0};
    const rows=direction==='sunrise'?[night,day]:[{...day,t:0},{...night,t:100}];
    const run=styleSamples=>assessCell(selected,observed({pageClock:{start:0,end:100},styleSamples}));
    const valid=run(rows);assert.equal(valid.status,'REVIEW REQUIRED');assert(valid.rowResults.every(r=>r.status!=='PASS'));
    for(const field of ['admittedAmountMm','admittedRateMmH'])for(const value of [undefined,null,NaN,0,-1,'5'])
      assert.equal(run(rows.map(row=>({...row,[field]:value}))).status,'NOT RUN',field+'='+String(value));
    assert.equal(run(rows.map(row=>({...row,authority:false,visible:0}))).status,'NOT RUN','original reviewer counterexample');
    assert.equal(run(rows.map(row=>({...row,visible:0}))).status,'NOT RUN','sunlit readout missing');
    assert.equal(run(rows.map(row=>({...row,altitudeBasis:'unrelated-time-fixture'}))).status,'NOT RUN','wrong actual altitude basis');
    assert.equal(run([rows[0],{...rows[0],t:50,authority:false},rows[1]]).status,'NOT RUN','interior authority loss');
    const outside=rows.map(row=>({...row,t:row.sunAltitude>0?101:50}));
    assert.equal(run(outside).status,'NOT RUN','an out-of-window daylight sample cannot supply the positive control');
  }
});

test('actual worker failure survives parent kill during actual child cleanup',{timeout:15000},async t=>{
  const h=harness(t,cell('sign-180-270')),script=path.join(h.root,'owned-failure-child.cjs');
  // Same independent-review topology: real worker, injected source observations,
  // stalled context cleanup, then the real controller kills its actual child.
  // The child consumes the parent's exact request, not a second fixture request.
  fs.writeFileSync(script,"const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{createRequire}=require('node:module');"+
    'const fixtureFile='+JSON.stringify(__filename)+";const localRequire=createRequire(fixtureFile);const sandbox={module:{exports:{}},require:name=>name==='node:test'?{test:()=>{}}:localRequire(name)};"+
    "vm.runInNewContext(fs.readFileSync(fixtureFile,'utf8')+'\\nmodule.exports={harness,cell,sample,observed,api};',sandbox,{filename:fixtureFile});"+
    "(async()=>{const {harness,cell,sample,observed,api}=sandbox.module.exports;const h=harness({after(){}},cell('sign-180-270'));"+
    "const input=process.argv[3];h.request=JSON.parse(fs.readFileSync(input));h.attemptDir=path.dirname(input);h.setTerminal(observed({initial:sample({slant:142})}));"+
    "const browser=await h.dependencies.loadPlaywright().chromium.launch({}),context=await browser.newContext({});"+
    "context.close=async()=>{fs.writeFileSync(path.join(h.attemptDir,'cleanup-entered.json'),JSON.stringify({fixtureRoot:h.root}));await new Promise(()=>{});};"+
    "await api().runNativeWorker(h.request,h);})().catch(e=>{process.stderr.write(e.stack+'\\n');process.exitCode=2;});\n");
  const {executeCell}=require('../tools/qa/r0040/campaign.cjs'),controller=new AbortController();
  let fixtureRoot;const marker=path.join(h.attemptDir,'cleanup-entered.json');
  const poll=setInterval(()=>{if(fs.existsSync(marker)){fixtureRoot=JSON.parse(fs.readFileSync(marker)).fixtureRoot;clearInterval(poll);controller.abort();}},5);
  const emergency=setTimeout(()=>controller.abort(),10000);
  t.after(()=>{clearInterval(poll);clearTimeout(emergency);if(fixtureRoot)fs.rmSync(fixtureRoot,{recursive:true,force:true});});
  const result=await executeCell(h.request.cell,h.attemptDir,{campaign:'phase1',engines:['chromium'],config:h.request.configSource.path,signal:controller.signal},
    h.request.identity,{workerPath:script});
  assert(fixtureRoot,'real child reached cleanup after assessment');assert.equal(fs.existsSync(path.join(h.attemptDir,'terminal.json')),false);
  assert.equal(result.status,'FAIL',result.reason);assert.equal(result.scope,'source-control');
  assert.equal(result.rowResults.find(row=>row.row==='R40-D4').status,'FAIL');
  assert.equal(result.recoveredFrom,'failure-journal');assert.equal(result.nativeQualified,false);
});
