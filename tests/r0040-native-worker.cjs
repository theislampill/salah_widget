'use strict';
const {stopTest}=require('./r0040-stop-fixture.cjs');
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
  const angle=(deg,camera={altDeg:45,azDeg:180,rollDeg:0})=>sample({camera,
    slant:-142*Math.tan(deg*Math.PI/180),weather:{...sample().weather,rainPresentation:{amountState:'positive',rateMmH:12}}});
  const projected=assessCell(magnitude,observed({initial:angle(68.807)})).rowResults[0];
  assert.equal(projected.status,'PASS');
  assert.equal(projected.observations.filed.withinTolerance,false);
  assert.equal(assessCell(magnitude,observed({initial:angle(61)})).status,'FAIL');
  assert.equal(assessCell(magnitude,observed({initial:angle(68.807,null)})).status,'NOT RUN');
  assert.equal(assessCell(magnitude,observed({initial:angle(68.807,{altDeg:90,azDeg:180,rollDeg:0})})).status,'NOT RUN');
  const mutant=assessCell(cell('ordinal-only-mutant'),observed({initial:angle(61.807)}));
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
  const point=!!selected.observationMethod;
  const config=point?{schema:'r0040-native-observation-config-v1',reservationFile:path.join(root,'BROWSER.lock'),toolchain:{packageRoot:root,browsersRoot:root,packageSha256:'a'.repeat(64),
    executableSha256:{chromium:'b'.repeat(64),firefox:'c'.repeat(64),webkit:'d'.repeat(64)}}}:
    {schema:'r0040-native-config-v1',capture:{fps:60},engines:{chromium:{desktopRect:{x:0,y:0,width:392,height:610},
    calibration:{kind:'operator-measured',coordinateSpace:'physical-desktop',dpr:1}}}};
  const configFile=path.join(root,'config.json');fs.writeFileSync(configFile,JSON.stringify(config));
  const identity={commit:'a'.repeat(40),tree:'b'.repeat(40),productSha256:hash(fs.readFileSync(path.join(root,'offline.html'))),
    authoredSha256:'c'.repeat(64),instrumentSha256:'d'.repeat(64),configSha256:hash(fs.readFileSync(configFile))};
  const campaign=point?'observation':['isolation','marker','lossless'].includes(selected.type)?'instrument':selected.type==='research'?'research':'phase1';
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
      if(fn.name==='readStyleRules')return events.some(e=>e[0]==='evaluate'&&e[1]==='seedIneffectiveDuration')?terminal.styleNegative:terminal.styleRules;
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
  if(point)dependencies.bindPointPlaywright=async()=>({playwright:dependencies.loadPlaywright(),verifyExecutable(){},
    receipt:{browserVersion:'source-control-browser',executable:'C:/source-control/chrome.exe',packageSha256:'a'.repeat(64)}});
  return {root,attemptDir,request,dependencies,events,setTerminal:v=>{terminal=v;},page};
}

test('point worker binds the source receipt and route and cannot launch a recorder',async t=>{
  const h=harness(t,cell('styles-drizzle','observation')),healthy=categoricalStyleObservation('drizzle');
  const negative={...healthy,rules:[...healthy.rules,{selector:'.c[data-fx="drizzle"] .wfx .drop',
    sheetId:'r0040-ineffective-duration-control',property:'animationDuration',declared:'1ms',computed:'0.8s'}]};
  const weather={...sample().weather,rawCode:51,modelPrecipMm:0.3};
  h.setTerminal(observed({initial:sample({weather,pointInputs:{wind:5,direction:270}}),styleRules:healthy,styleNegative:negative}));
  h.dependencies.verifyObservationLease=()=>{h.events.push('lease-verified');};
  const result=await api().runNativeWorker(h.request,h);
  assert.equal(result.status,'PASS',JSON.stringify(result));
  assert.equal(result.scope,'source-control');
  assert.equal(result.nativeQualified,false);
  assert.equal(h.events.find(e=>Array.isArray(e)&&e[0]==='launch')[1].headless,true);
  assert.equal(h.events.filter(e=>e==='lease-verified').length,3);
  assert(!h.events.includes('capture-start'));
  const file=fs.readFileSync(path.join(h.attemptDir,'point-observation.json')),receipt=JSON.parse(file);
  assert.equal(hash(file),result.pointObservation.sha256);
  assert.equal(receipt.binding.identity.productSha256,h.request.identity.productSha256);
  assert.equal(receipt.method,'bounded-dom-cssom-v1');
  assert.equal(receipt.toolchain.executable,'C:/source-control/chrome.exe');
  assert.equal(receipt.recordedMedia,false);
  assert.equal(receipt.playbackQualified,false);
  assert.equal(receipt.isolation.allowedExternal,0);
});

test('point worker refuses before browser launch if the programme lease fails',async t=>{
  const h=harness(t,cell('styles-drizzle','observation'));
  h.dependencies.verifyObservationLease=()=>{throw Error('test refused lease');};
  assert.equal((await api().runNativeWorker(h.request,h)).status,'NOT RUN');
  assert(!h.events.some(e=>e[0]==='launch'));
});

test('point worker requires the bound Playwright executable and reported version before observation',async t=>{
  const first=harness(t,cell('styles-drizzle','observation'));
  first.dependencies.verifyObservationLease=()=>{};
  first.dependencies.bindPointPlaywright=async()=>{throw Error('pinned browser executable digest mismatch');};
  const refused=await api().runNativeWorker(first.request,first);
  assert.match(refused.reason,/pinned browser executable digest mismatch/);
  assert(!first.events.some(e=>e[0]==='launch'));
  const second=harness(t,cell('styles-drizzle','observation'));
  second.dependencies.verifyObservationLease=()=>{};
  second.dependencies.bindPointPlaywright=async()=>({playwright:second.dependencies.loadPlaywright(),verifyExecutable(){},
    receipt:{executable:'C:/pinned/firefox.exe',browserVersion:'expected-version'}});
  const mismatch=await api().runNativeWorker(second.request,second);
  assert.match(mismatch.reason,/reported browser version differs/);
  assert.equal(second.events.find(e=>e[0]==='launch')[1].executablePath,'C:/pinned/firefox.exe');
  assert(!second.events.some(e=>e[0]==='goto'));
  assert(second.events.includes('browser-close'));
});

test('point Playwright binding refuses changed package bytes, executable bytes and identity',async t=>{
  const {bindPointPlaywright,packageDigest}=require('../tools/qa/r0040/observation-playwright.cjs');
  const h=harness(t,cell('styles-drizzle','observation')),config=h.request.config;
  const root=path.join(h.root,'fixture-playwright'),browsers=path.join(h.root,'fixture-browsers');
  const core=path.join(root,'node_modules','playwright-core');
  const executable=path.join(browsers,'chromium_headless_shell-1223','chrome-headless-shell-win64','chrome-headless-shell.exe');
  fs.mkdirSync(core,{recursive:true});
  fs.mkdirSync(path.dirname(executable),{recursive:true});
  fs.writeFileSync(path.join(root,'package.json'),JSON.stringify({version:'1.60.0',main:'index.js'}));
  fs.writeFileSync(path.join(core,'package.json'),JSON.stringify({version:'1.60.0'}));
  fs.writeFileSync(path.join(core,'browsers.json'),JSON.stringify({browsers:[{name:'chromium-headless-shell',revision:'1223',browserVersion:'148.0.7778.96'}]}));
  fs.writeFileSync(path.join(root,'index.js'),'module.exports={localFixture:true};');
  fs.writeFileSync(executable,'inert fixture bytes');
  Object.assign(config.toolchain,{packageRoot:root,browsersRoot:browsers,packageSha256:await packageDigest(root)});
  config.toolchain.executableSha256.chromium=hash(fs.readFileSync(executable));
  const previous=process.env.PLAYWRIGHT_BROWSERS_PATH;
  t.after(()=>{if(previous===undefined)delete process.env.PLAYWRIGHT_BROWSERS_PATH;else process.env.PLAYWRIGHT_BROWSERS_PATH=previous;});
  const pinned=await bindPointPlaywright(config,'chromium');
  assert.equal(pinned.playwright.localFixture,true);
  assert.equal(pinned.receipt.executable,fs.realpathSync(executable));
  assert.doesNotThrow(pinned.verifyExecutable);
  fs.appendFileSync(executable,'changed');
  assert.throws(pinned.verifyExecutable,/changed after binding/);
  await assert.rejects(bindPointPlaywright(config,'chromium'),/executable digest mismatch/);
  fs.appendFileSync(path.join(root,'index.js'),'// unrelated package byte');
  await assert.rejects(bindPointPlaywright(config,'chromium'),/package digest mismatch/);
});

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

function categoricalStyleObservation(category,{overrides={},extra=[],dropSpecs,options={}}={}){
  const {readStyleRules}=api();
  const specs=dropSpecs??[{slot:true,mask:'',display:'block'},{slot:false,mask:'',display:category==='drizzle'?'none':'block'},
    {slot:true,mask:'none',display:'none'}];
  const card={dataset:{fx:category,precip:'on',rainProfile:'ready',rainLight:'day',...overrides},classList:{contains:()=>false}};
  const drops=specs.map(spec=>({...spec,style:{display:spec.mask},matches(selector){
    return selector===':nth-child(3n+1)'?spec.slot:selector.includes('drizzle')?spec.slot:selector.includes('thunder');
  }}));
  const methods={getPropertyValue(key){return this[key];},getPropertyPriority(){return '';},
    removeProperty(key){delete this[key];},setProperty(key,value){this[key]=value;}};
  const style={display:'block',...methods};
  const leaf=rule=>({cssRules:[],...rule});
  const categoryRule=leaf({selectorText:category==='drizzle'?'.c[data-precip="on"][data-fx="drizzle"] .drop:nth-child(3n+1)':
    '.c[data-precip="on"][data-fx="rain"] .drop, .c[data-precip="on"][data-fx="thunder"] .drop',style});
  const categoryEntry=options.groupCategory?{media:{mediaText:'(min-width: 390px)'},cssRules:[categoryRule]}:categoryRule;
  const sheet={cssRules:[leaf({selectorText:'.wfx .drop',style:{animationDuration:'0s'}}),categoryEntry,
    ...extra.map(rule=>leaf({...rule,style:{...rule.style,...methods}}))]};
  const sheets=[sheet];
  if(options.inaccessible)sheets.push({get cssRules(){throw new Error('inaccessible stylesheet');}});
  if(options.ineffectiveSeed)sheets.push({ownerNode:{id:'r0040-ineffective-duration-control'},
    cssRules:[leaf({selectorText:'.c[data-fx="'+category+'"] .wfx .drop',style:{animationDuration:'1ms'}})]});
  const sandbox={document:{styleSheets:options.noSheets?[]:sheets,querySelector:()=>card,querySelectorAll:()=>drops},
    matchMedia:query=>({matches:query==='(min-width: 390px)'||!!options.reduced}),
    getComputedStyle:drop=>({display:style.display||options.redundant?drop.display:'none',animationDuration:'0.8s',opacity:'0.31'})};
  return vm.runInNewContext('('+readStyleRules.toString()+')({point:true,verifyDisplay:true})',sandbox);
}

function styleOutcome(styleRules,id='styles-drizzle'){
  return api().assessCell(cell(id),observed({styleRules})).rowResults[0].status;
}

test('point G03 requires same-drop browser coordinates and a discriminating ordinal control',()=>{
  const {assessPointObservation}=api();
  const target=68.807, initial=sample({slant:-142*Math.tan(target*Math.PI/180),
    camera:{altDeg:45,azDeg:180,rollDeg:0,fovYDeg:90},
    weather:{...sample().weather,rawCode:63,modelPrecipMm:3,rainPresentation:{amountState:'positive',rateMmH:12}}});
  const positions=angle=>{
    const dx=-42.6*Math.tan(angle*Math.PI/180);
    return {dropIndex:3,samples:[{progress:0.25,iteration:2,x:0,y:10,cx:40,cy:50},
      {progress:0.55,iteration:2,x:dx,y:52.6,cx:40+dx,cy:92.6}]};
  };
  const selected=cell('angle-heavy-10','observation');
  const packet={initial,geometry:positions(target),negative:positions(target-7)};
  assert.equal(assessPointObservation(selected,packet).status,'PASS');
  assert.equal(assessPointObservation(selected,{...packet,geometry:positions(target-7)}).status,'FAIL');
  const stationary={...packet.geometry,samples:[packet.geometry.samples[0],{...packet.geometry.samples[0],
    progress:0.55,cx:40-0.01*Math.tan(target*Math.PI/180),cy:50.01}]};
  assert.equal(assessPointObservation(cell('angle-heavy-5','observation'),{initial:{
    ...initial,slant:-142*Math.tan(52.208*Math.PI/180)},geometry:{...stationary,samples:[stationary.samples[0],
    {...stationary.samples[1],cx:40-0.01*Math.tan(52.208*Math.PI/180)}]}}).status,'NOT RUN');
  assert.equal(assessPointObservation(selected,{...packet,negative:positions(target)}).status,'FAIL');
  assert.equal(assessPointObservation(selected,{...packet,negative:null}).status,'NOT RUN');
  assert.equal(assessPointObservation(selected,{...packet,geometry:{dropIndex:3,samples:[packet.geometry.samples[0],{...packet.geometry.samples[0],progress:0.55}]}}).status,'NOT RUN');
  assert.equal(assessPointObservation(selected,{...packet,geometry:{dropIndex:3,samples:[packet.geometry.samples[0],{...packet.geometry.samples[1],cx:40}]}}).status,'NOT RUN');
});

test('point geometry samples and restores one browser animation and refuses clipped poses',async()=>{
  const {readFallGeometry}=require('../tools/qa/r0040/native-observation.cjs');
  function fixture(originX){
    const progress=()=>((animation.currentTime+200)%1000)/1000;
    const drop={style:{display:''},isConnected:true,closest:()=>({getBoundingClientRect:()=>({left:0,right:325,top:0,bottom:530})}),
      getAnimations:()=>[animation],getBoundingClientRect:()=>({left:originX-140*progress(),top:120+100*progress(),width:4,height:15})};
    const animation={animationName:'fall',currentTime:780,playState:'running',ready:Promise.resolve(),
      pause(){this.playState='paused';},play(){this.playState='running';},effect:{target:drop,
        getTiming:()=>({delay:-200,duration:1000}),
        getComputedTiming:()=>({currentIteration:Math.floor((animation.currentTime+200)/1000),progress:progress()})}};
    return {drop,animation,style:()=>({display:'block',visibility:'visible',animationName:'fall',opacity:'0.5',transform:[-140*progress(),100*progress()]})};
  }
  const clipped=fixture(1),visible=fixture(180);
  let drops=[clipped.drop,visible.drop];
  const sample=vm.runInNewContext('('+readFallGeometry.toString()+')',{
    document:{querySelectorAll:()=>drops},
    getComputedStyle:drop=>drop===clipped.drop?clipped.style():visible.style(),
    DOMMatrix:class{constructor([e,f]){Object.assign(this,{e,f,is2D:true});}}
  });
  const result=await sample();
  assert.equal(result.dropIndex,1);
  assert(result.samples[1].cx<result.samples[0].cx&&result.samples[1].cy>result.samples[0].cy);
  assert.equal(visible.animation.currentTime,780);
  assert.equal(visible.animation.playState,'running');
  assert.equal((await sample(1)).dropIndex,1);
  drops=[clipped.drop,fixture(180).drop];
  await assert.rejects(sample(1),/original drop element/);
  drops=[clipped.drop];
  await assert.rejects(sample(),/inside the rain layer/);
  assert.equal(clipped.animation.currentTime,780);
  assert.equal(clipped.animation.playState,'running');
});

test('point G06 requires the healthy category, masked peers and an observed ineffective declaration',()=>{
  const {assessPointObservation}=api();
  const selected=cell('styles-drizzle','observation');
  const healthy=categoricalStyleObservation('drizzle');
  const ineffective={selector:'.c[data-fx="drizzle"] .wfx .drop',sheetId:'r0040-ineffective-duration-control',property:'animationDuration',declared:'1ms',computed:'0.8s'};
  const negative={...healthy,rules:[...healthy.rules,ineffective]};
  assert.equal(assessPointObservation(selected,{styleRules:healthy,styleNegative:negative}).status,'PASS');
  assert.equal(assessPointObservation(selected,{styleRules:{...healthy,rules:[]},styleNegative:negative}).status,'NOT RUN');
  assert.equal(assessPointObservation(selected,{styleRules:categoricalStyleObservation('drizzle',{options:{redundant:true}}),
    styleNegative:negative}).status,'FAIL');
  assert.equal(assessPointObservation(selected,{styleRules:healthy,styleNegative:{...healthy,rules:[...healthy.rules,
    {...ineffective,sheetId:null}]}}).status,'FAIL');
  assert.equal(assessPointObservation(selected,{styleRules:healthy,styleNegative:{...negative,
    rules:[...negative.rules,{...ineffective,sheetId:null,declared:'2s'}]}}).status,'FAIL');
  const thunder=categoricalStyleObservation('thunder'),thunderCase=cell('styles-showers','observation');
  const thunderNegative={...thunder,rules:[...thunder.rules,{...ineffective,selector:ineffective.selector.replace('drizzle','thunder')}]};
  assert.equal(assessPointObservation(thunderCase,{styleRules:thunder,styleNegative:thunderNegative}).status,'PASS');
  assert.equal(assessPointObservation(thunderCase,{styleRules:{...thunder,rules:thunder.rules.slice(0,1)},
    styleNegative:thunderNegative}).status,'NOT RUN');
  assert.equal(assessPointObservation(selected,{styleRules:healthy,styleNegative:healthy}).status,'FAIL');
  assert.equal(assessPointObservation(selected,{styleRules:{...healthy,drops:[]},styleNegative:negative}).status,'NOT RUN');
  assert.equal(assessPointObservation(selected,{styleRules:{...healthy,rules:negative.rules},styleNegative:negative}).status,'FAIL');
});

test('categorical style checks require the filed category and an observable drop population',()=>{
  assert.equal(styleOutcome({inspected:1,inaccessible:[],rules:[]}), 'NOT RUN',
    'the original empty duration receipt must not earn credit');
  for(const [category,options] of [
    ['rain',{}],['drizzle',{dropSpecs:[]}],['drizzle',{options:{inaccessible:true}}],
    ['drizzle',{options:{noSheets:true}}],['drizzle',{options:{reduced:true}}],
    ['drizzle',{overrides:{rainProfile:''}}],['drizzle',{overrides:{rainLight:'none'}}],
    ['drizzle',{dropSpecs:[{slot:true,mask:'',display:'block'}]}]
  ]) assert.equal(styleOutcome(categoricalStyleObservation(category,options)), 'NOT RUN');
});

test('categorical display is effective in drizzle and thunder with cloud-mask controls',()=>{
  const drizzle=categoricalStyleObservation('drizzle');
  assert.equal(styleOutcome(drizzle), 'PASS');
  assert.equal(drizzle.rules.filter(rule=>rule.property==='display').length,1);
  const thunder=categoricalStyleObservation('thunder');
  assert.equal(styleOutcome(thunder,'styles-showers'), 'PASS');
  assert.equal(thunder.rules.filter(rule=>rule.property==='display').length,2);
  for(const index of [0,1,2]){
    const dropSpecs=[{slot:true,mask:'',display:'block'},{slot:false,mask:'',display:'none'},
      {slot:true,mask:'none',display:'none'}];
    dropSpecs[index].display=dropSpecs[index].display==='none'?'block':'none';
    assert.equal(styleOutcome(categoricalStyleObservation('drizzle',{dropSpecs})), 'FAIL');
  }
});

test('Chromium CSSOM leaf declarations survive empty child lists in the point style witness',()=>{
  const {assessPointObservation}=api();
  const dropSpecs=Array.from({length:32},(_,i)=>({slot:i%3===0,mask:i===0?'none':'',display:i>0&&i%3===0?'block':'none'}));
  const healthy=categoricalStyleObservation('drizzle',{dropSpecs});
  assert.equal(healthy.rules.filter(rule=>rule.property==='display').length,10);
  assert.equal(healthy.withdrawnDisplay.filter(value=>value!=='none').length,0);
  assert.deepEqual(Array.from(healthy.restoredDisplay),dropSpecs.map(drop=>drop.display));
  const styleNegative=categoricalStyleObservation('drizzle',{dropSpecs,options:{ineffectiveSeed:true}});
  const drizzle=assessPointObservation(cell('styles-drizzle','observation'),{styleRules:healthy,styleNegative});
  assert.equal(drizzle.status,'PASS');
  assert(drizzle.rowResults[0].observations.ineffective.length>0);
  const thunder=categoricalStyleObservation('thunder',{options:{groupCategory:true}});
  assert.equal(thunder.rules.filter(rule=>rule.property==='display').length,2);
  assert.equal(styleOutcome(thunder,'styles-showers'),'PASS');
});

test('base defaults are ignored and reintroduced dead categorical duration or opacity fails',()=>{
  const selectorText='.c[data-fx="drizzle"] .drop:nth-child(3n+1)';
  const base=categoricalStyleObservation('drizzle');
  assert.equal(base.rules.some(rule=>rule.property==='animationDuration'),false);
  for(const style of [{animationDuration:'1.5s'},{opacity:'0.6'},{display:'none'}]){
    const result=categoricalStyleObservation('drizzle',{extra:[{selectorText,style}]});
    assert.equal(styleOutcome(result), 'FAIL');
  }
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

test('main baseline binds current geometry and dry artifacts and rejects old or mismatched identities',async t=>{
  const current='2b5c7dd8c2610744680f4dbc80b6ed794641faa1';
  const product='327d3f60996a662b8d6f772904a9a557e8199e3d8b4418c6d1abe1da5bd0a182';
  const previous='7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3';
  const oldProduct='c43e0b29915ffa96ed050f47d6136e86e238b700ee3abc45f94e0bcf3e7801af';
  for(const [sourceCommit,productSha256,admit] of [
    [current,product,true],[previous,oldProduct,false],[current,oldProduct,false],[previous,product,false],
  ]){
    const h=harness(t,cell('dry-day'));
    const fixtureBytes=JSON.stringify(h.request.cell.fixture,(_key,value)=>
      value&&typeof value==='object'&&!Array.isArray(value)
        ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value);
    const baseline={schema:'r0040-native-main-baseline-v1',sourceCommit,productSha256,
      entries:[{cellId:h.request.cell.id,engine:h.request.cell.engine,dpr:1,fixtureSha256:hash(fixtureBytes),
        geometry:sample().geometry}]};
    const bytes=JSON.stringify(baseline),file=path.join(h.root,'main-baseline.json');
    fs.writeFileSync(file,bytes);
    h.request.config.mainBaseline={path:file,sha256:hash(bytes)};
    fs.writeFileSync(h.request.configSource.path,JSON.stringify(h.request.config));
    h.request.configSource.sha256=h.request.identity.configSha256=hash(fs.readFileSync(h.request.configSource.path));
    const report=await api().runNativeWorker(h.request,h);
    assert.equal(h.events.some(e=>Array.isArray(e)&&e[0]==='launch'),admit,report.reason);
    if(admit){
      assert.equal(report.nativeQualified,false);
      assert.notEqual(report.rowResults.find(row=>row.row==='R40-G2').status,'PASS',report.reason);
    }else{
      assert.equal(report.status,'NOT RUN');
      assert.match(report.reason,/baseline.*product|main.*product/i);
    }
  }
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

stopTest(test,()=>__filename,'worker-journal','actual worker failure survives parent kill during actual child cleanup',{timeout:15000},async t=>{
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

async function performanceHarness(t,{engine='chromium',rate=4,campaign='performance'}={}){
  const p=require('../tools/qa/r0040/performance.cjs'),engineOrder=[engine];
  const sourceCell=planCells({campaign:'research',engines:engineOrder}).find(c=>c.fixture.presentation==='retained'&&c.fixture.block==='day'&&c.fixture.condition==='moderate'&&c.fixture.wind===5);
  assert(sourceCell,'literal planned moderate daytime control');
  const selected=campaign==='performance'?planCells({campaign,engines:engineOrder}).find(c=>c.fixture.presentation==='retained'&&c.fixture.cpuRate===rate):sourceCell;
  const h=harness(t,selected),config=h.request.config;
  config.engines={[engine]:config.engines.chromium};
  const candidate=Object.fromEntries(['commit','tree','productSha256','authoredSha256','instrumentSha256'].map(key=>[key,h.request.identity[key]]));
  const researchPlanSha256=hash(JSON.stringify(planCells({campaign:'research',engines:engineOrder})));
  const write=(name,value)=>{const bytes=typeof value==='string'?value:JSON.stringify(value);fs.writeFileSync(path.join(h.root,name),bytes);return {path:name,sha256:hash(bytes)};};
  const parameters=write('parameters.json',{schema:'r0040-cell-parameters-v1',cellId:sourceCell.id,sourceSha256:candidate.productSha256,values:{fixture:sourceCell.fixture}});
  const protocol=write('protocol.json',{schema:'r0040-prospective-protocol-v1',status:'PROPOSED'});
  const design=write('design.json',{schema:'r0040-research-design-v1',candidate,planSha256:researchPlanSha256,protocolSha256:protocol.sha256,expectedCells:[{
    id:sourceCell.id,engine,block:sourceCell.fixture.block,condition:sourceCell.fixture.condition,presentation:'retained',sourceSha256:candidate.productSha256,
    parameterSha256:parameters.sha256,sceneSignature:'f'.repeat(64),noRainCellId:'source-control-dry'}]});
  config.research={designFile:design.path,designSha256:design.sha256,protocolFile:protocol.path,protocolSha256:protocol.sha256,
    candidates:{retained:{entry:'offline.html',sha256:candidate.productSha256}},parameterFiles:{[sourceCell.id]:parameters}};
  const declaration=write('declaration.json',{schema:'r0040-performance-predeclared-v1',kind:'predeclared-not-empirical',candidate,
    measurementConfigSha256:hash(p.canonical({capture:config.capture,engines:config.engines,research:config.research})),engineOrder,engine,presentation:'retained',
    researchPlanSha256,metricSha256:p.METRIC_SHA256,sourceCellId:sourceCell.id,reason:'Literal source-control declaration; no empirical heaviest claim',
    fullFrameHeaviest:false,p2Qualified:false,nativeQualified:false,humanQualified:false,ownerAccepted:false});
  config.performance={schema:'r0040-performance-config-v1',engineOrder,metricSha256:p.METRIC_SHA256,
    selections:{[engine]:{retained:{kind:'predeclared-not-empirical',declaration}}}};
  h.request.planSha256=hash(JSON.stringify(planCells({campaign,engines:engineOrder})));
  h.saveConfig=()=>{fs.writeFileSync(h.request.configSource.path,JSON.stringify(config));h.request.configSource.sha256=h.request.identity.configSha256=hash(fs.readFileSync(h.request.configSource.path));};
  h.saveConfig();
  const browser=await h.dependencies.loadPlaywright().chromium.launch({}),context=await browser.newContext({});
  h.dependencies.loadPlaywright=()=>({[engine]:{launch:async()=>{h.events.push('launch');return browser;}}});
  let measuredBinding,raw,restoreSend=0;
  context.newCDPSession=async()=>({send:async(_method,args)=>{h.events.push(['cpu',args.rate]);if(++restoreSend===3&&h.restoreError)throw h.restoreError;},
    detach:async()=>{h.events.push('cpu-detach');if(h.detach)await h.detach();}});
  context.addInitScript=async(fn,arg)=>{h.events.push(['init',fn.name]);measuredBinding=arg?.performance?.binding;};
  const baseEvaluate=h.page.evaluate;
  h.page.evaluate=async(fn,arg)=>{
    if(fn.name==='calibrationBatch'){h.events.push('calibration');return fn(arg);}
    if(fn.name==='readPerformanceHeader'){
      h.events.push('performance-read');if(h.sampleError)throw h.sampleError;
      const duration=measuredBinding.durationMs,frames=[0,duration/3,2*duration/3].map((t,id)=>({id,t,closed:true,callbackIds:[id]}));
      raw={schema:'r0040-performance-raw-v1',binding:measuredBinding,interval:arg||{start:0,end:duration},clock:'original-page-performance',pageTimeOriginMs:1000,
        activeWrapper:true,completedThrough:duration,frameCount:3,callbackCount:3,overflow:{frames:0,callbacks:0},frames,
        callbacks:frames.map(f=>({id:f.id,frameId:f.id,t:f.t,entered:f.t+1,exited:f.t+3,elapsed:2,error:false}))};
      const {frames:_,callbacks:__,...header}=raw;return header;
    }
    if(fn.name==='readPerformanceChunk'){assert(arg.count<=128);return raw[arg.kind].slice(arg.offset,arg.offset+arg.count);}
    if(fn.name==='restorePerformanceProbe')return {status:'RESTORED',clockReplaced:false};
    if(fn.name==='readCompletedMarkerInterval')return {schema:'r0040-completed-marker-interval-v1',clock:'original-page-performance',pageTimeOriginMs:1000,
      start:0,end:selected.durationSeconds*1000,deadline:selected.durationSeconds*1000,durationMs:selected.durationSeconds*1000,startFrameId:0,endFrameId:3};
    if(fn.name==='readFrameLog')return {geometry:{card:[0,0,325,530],marker:[5,538,80,8],viewport:[392,610],dpr:1},markerHistory:[[0,0,1000],[1,16,1016]],pageClock:{start:0,end:selected.durationSeconds*1000}};
    return baseEvaluate(fn,arg);
  };
  h.context=context;h.sourceCell=sourceCell;h.events.length=0;return h;
}

test('performance arm applies genuine protocol before navigation, retains raw timing and restores without media gating',async t=>{
  const h=await performanceHarness(t),result=await api().runNativeWorker(h.request,h);
  assert.equal(result.status,'REVIEW REQUIRED',result.reason);assert.equal(result.scope,'source-control');
  assert.equal(result.rowResults[0].row,'R40-P2');assert.equal(result.rowResults[0].status,'REVIEW REQUIRED');
  const labels=h.events.map(e=>Array.isArray(e)?e[0]:e),first4=h.events.findIndex(e=>Array.isArray(e)&&e[0]==='cpu'&&e[1]===4);
  assert(first4>=0&&first4<labels.indexOf('goto'));assert(labels.indexOf('route')<labels.indexOf('new-page'));
  assert.equal(h.events.filter(e=>Array.isArray(e)&&e[0]==='init').length,1);
  assert(!labels.includes('capture-start'));assert(labels.includes('cpu-detach'));
  const raw=JSON.parse(fs.readFileSync(path.join(h.attemptDir,'performance-raw.json'))),summary=JSON.parse(fs.readFileSync(path.join(h.attemptDir,'performance-summary.json')));
  assert.equal(raw.binding.requestedRate,4);assert.equal(raw.binding.cellId,h.request.cell.id);assert.equal(raw.binding.sourceCellId,h.sourceCell.id);
  assert.equal(raw.binding.attemptId,h.request.attemptId);assert.equal(summary.p2Qualified,false);assert.equal(summary.fullFrameCostMeasured,false);
  assert.equal(result.performance.selection.kind,'predeclared-not-empirical');assert.equal(result.cpuThrottle.restoration.status,'RESTORED');
});
test('unsupported performance arms remain NOT RUN before launch with explicit capability and no killed mutant',async t=>{
  for(const engine of ['firefox','webkit']){const h=await performanceHarness(t,{engine}),r=await api().runNativeWorker(h.request,h);
    assert.equal(r.status,'NOT RUN');assert.match(r.reason,/Chromium-only|unsupported.*4|4.*unsupported/i);assert.equal(r.cpuThrottle.supported,false);
    assert(!h.events.includes('launch'));assert.equal(r.mutation,undefined);assert.equal(fs.existsSync(path.join(h.attemptDir,'failure-journal.json')),false);}
});
test('performance declaration, metric and selected research bytes are exact prerequisites',async t=>{
  for(const mutation of ['missing-declaration','wrong-metric','wrong-parameters']){
    const h=await performanceHarness(t);
    if(mutation==='missing-declaration')delete h.request.config.performance.selections.chromium.retained.declaration;
    if(mutation==='wrong-metric')h.request.config.performance.metricSha256='0'.repeat(64);
    if(mutation==='wrong-parameters')fs.appendFileSync(path.join(h.root,'parameters.json'),' ');
    h.saveConfig();const r=await api().runNativeWorker(h.request,h);assert.equal(r.status,'NOT RUN',mutation);assert(!h.events.includes('launch'),mutation);
  }
});
test('bad timing samples still restore CPU state and retain NOT RUN without fabricated product failure',async t=>{
  const h=await performanceHarness(t);h.sampleError=Error('literal missing performance samples');
  const r=await api().runNativeWorker(h.request,h);assert.equal(r.status,'NOT RUN');assert.match(r.reason,/missing performance samples/);
  assert.deepEqual(h.events.filter(e=>Array.isArray(e)&&e[0]==='cpu').map(e=>e[1]),[1,4,1]);assert(h.events.includes('cpu-detach'));
  assert.equal(fs.existsSync(path.join(h.attemptDir,'failure-journal.json')),false);
});
test('CPU restore FAIL is durable before blocked detach and survives later deadline expiry',async t=>{
  const h=await performanceHarness(t);h.restoreError=Error('literal owned CPU restore failure');
  let enter,release,expired=false;const entered=new Promise(r=>{enter=r;}),gate=new Promise(r=>{release=r;});
  h.detach=()=>{expired=true;enter();return gate;};
  h.dependencies.createNodeAttemptClock=()=>({original:{deadlineMonotonicMs:390000},read:()=>({withinWindow:!expired,upperMonotonicMs:expired?390001:0})});
  const running=api().runNativeWorker(h.request,h);
  await Promise.race([entered,running.then(()=>{throw Error('worker exited before CPU restoration was attempted');})]);
  try{assert.equal(fs.existsSync(path.join(h.attemptDir,'terminal.json')),false);
    const j=JSON.parse(fs.readFileSync(path.join(h.attemptDir,'failure-journal.json')));assert.equal(j.failure.status,'FAIL');
    assert.equal(j.failure.rowResults[0].row,'R40-P2');assert.equal(j.failure.scope,'source-control');assert.equal(j.binding.attemptId,h.request.attemptId);
  }finally{release();}
  const r=await running;assert.equal(r.status,'FAIL');assert.match(r.reason,/CPU.*restor/i);assert.equal(r.finalOriginalClockSample.withinWindow,false);
});
test('research callback data is written before an independent L1 media refusal',async t=>{
  const h=await performanceHarness(t,{campaign:'research',rate:1});h.dependencies.verifyLosslessCapture=async()=>{throw Error('literal L1 below-60 refusal');};
  const r=await api().runNativeWorker(h.request,h);assert.equal(r.status,'NOT RUN');assert.match(r.reason,/L1/);
  const raw=JSON.parse(fs.readFileSync(path.join(h.attemptDir,'performance-raw.json'))),summary=JSON.parse(fs.readFileSync(path.join(h.attemptDir,'performance-summary.json')));
  assert.equal(raw.binding.cellId,h.sourceCell.id);assert.equal(raw.binding.requestedRate,1);assert.equal(summary.status,'REVIEW REQUIRED');
  assert.equal(summary.evidenceScope,'source-control');assert.equal(summary.nativeQualified,false);
});
