// Historical evidence replay. The harness passes when the recorded RED and
// vacuous controls reproduce. No browser, asset pack or history fetch is needed.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const vm=require('node:vm');
const {pathToFileURL}=require('node:url');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
const packet=JSON.parse(fs.readFileSync(path.join(root,'docs/state-contracts/evidence/R0035-baseline-red.json'),'utf8'));
const baseline='5b84647686c28a3ce557fba2c2e6a801d0c0cb73',tree='1ca8451c87a4df1bba5ab552e6ca0b8c18f16499';
const objects={
 'native-contract.mjs':'2272a024c8bd1025374c262c68b720c9e037c1fa',
 'native-lifecycle.mjs':'0cab77ba413f7a18f1bd836c6989bb776755b69b',
 'native-host.mjs':'0ef0f80ea32a9942e4945e29f31546c0999d3553',
 'native-preview-host.mjs':'234f2237e54349a120662d2e30d61b23610aa693',
 'core/src/latest-render-queue.mjs':'54d220b0cec23bb83b41d5d2d47cfb3b600cb23b',
 'core/src/visibility.mjs':'9357ab0b08c286ceb33afb8ad851fffa49d02139',
 'core/src/astronomy.mjs':'ffc3a8e03c1c17f8506e7e369e6251d72c0db087',
 'core/src/time-scales.mjs':'db4a5d073172b76a7b36c440375fdecd37c503ad',
 'core/src/photometry.mjs':'7448bd455010ead62ee655e69d9bc6613c254dd0',
 'core/src/physical-sky-renderer.mjs':'36625acd8eec72390ca857b49281eda82319c81c'
};
const gitOid=(kind,bytes)=>crypto.createHash('sha1').update(kind+' '+bytes.length+'\0').update(bytes).digest('hex');
const source=name=>packet.sources['real-sky/'+name].source;
function verifySources(compareGit){
 assert.equal(packet.baseline,baseline);assert.equal(Object.keys(packet.sources).length,Object.keys(objects).length);
 for(const [name,id] of Object.entries(objects)){
  const entry=packet.sources['real-sky/'+name];assert.equal(entry.blob,id);
  assert.equal(gitOid('blob',Buffer.from(entry.source)),id,'historical source bytes for '+name);
  if(compareGit)assert.equal(execFileSync('git',['rev-parse',baseline+':real-sky/'+name],{cwd:root,encoding:'utf8'}).trim(),id);
 }
 const entries=packet.realSkyTree.map(line=>{
  const match=/^(\d+) (blob|tree) ([\da-f]{40})\t(.+)$/.exec(line);assert(match);
  return {name:match[4],bytes:Buffer.concat([Buffer.from(match[1].replace(/^0/,'')+' '+match[4]+'\0'),Buffer.from(match[3],'hex')])};
 });
 assert.equal(gitOid('tree',Buffer.concat(entries.map(e=>e.bytes))),tree);
 if(compareGit)assert.equal(execFileSync('git',['rev-parse',baseline+':real-sky'],{cwd:root,encoding:'utf8'}).trim(),tree);
 return entries.some(e=>e.name==='native-scintillation.mjs');
}
const snapshot=ms=>({sceneIdentity:'fixture',generation:1,lat:0,lon:0,heightM:0,utcMs:ms,
 camera:{azDeg:0,altDeg:45,fovYDeg:90,rollDeg:0},timeScale:1,reducedMotion:false,paused:false});
function hostSamples(previewSource,refinedSource){
 // Exact historical frame callbacks; full composition is counted at its call
 // boundary. A scalar worker call inside composition is measured separately.
 const one=(text,prefix)=>{const lines=text.split(/\r?\n/).filter(line=>line.startsWith(prefix));assert.equal(lines.length,1);return lines[0];};
 let now=0,previewUpdates=0,refinedComposes=0,calls=0;
 const s={disposed:false,value:{job:{}},frame:{},job:{},paintedJob:{},catalogueRevision:1,paintedCatalogueRevision:1,lastPaint:0,lastCompose:0,
  card:{classList:{contains:()=>false}},snapshot:()=>snapshot(now),host:{capture:()=>snapshot(now)},lifecycle:{current:()=>true},nativeResultCurrent:()=>true,
  update(){previewUpdates++;s.lastPaint=now;},compose(){refinedComposes++;s.lastCompose=now;},requestAnimationFrame:()=>1,failure(error){throw error;},
  scintillationFactor(){calls++;return 1;},scintillationDriver:{tick(){calls++;}}};
 vm.createContext(s);vm.runInContext(one(previewSource,' function present(')+'\n'+one(refinedSource,' function animate('),s);
 for(let i=0;i<1200;i++){now=50*i;s.present(now);s.animate(now);}
 return {presentationCallsPerHost:1200,previewUpdates,refinedComposes,directScintillationCalls:calls};
}
async function measure(modules,hasModule,{enabled=false,intervalMs,previewSource=source('native-preview-host.mjs')}={}){
 const {nativeJob,NativeSkyLifecycle,scintillationFactor}=modules;
 const sample=(job,id,alt,utcMs=job.observer.utcMs)=>scintillationFactor(id,utcMs/1000,alt,{
  ...job.options.scintillation,...(enabled?{strength:.08}:{}),reducedMotion:job.options.reducedMotion});
 const job=nativeJob(snapshot(0),true),id='hyg:3035',gains=[],reduced=nativeJob({...snapshot(0),reducedMotion:true},true);
 for(let i=0;i<1200;i++)gains.push(sample(job,id,32,i*50));
 const same=gains.every((v,i)=>v===sample(job,id,32,i*50));
 let now=0;const requests=[],factors=[];
 const lifecycle=new NativeSkyLifecycle({capture:()=>snapshot(now),now:()=>now,...(intervalMs===undefined?{}:{intervalMs}),
  execute(request){requests.push(request.observer.utcMs);factors.push(sample(request,id,32));return {status:'ready',raster:{}};}});
 try{for(let i=0;i<1200;i++){now=i*50;await lifecycle.request();}assert.equal(lifecycle.state.accepted,requests.length);}
 finally{lifecycle.dispose();}
 return {hasPresentationModule:hasModule,...hostSamples(previewSource,source('native-host.mjs')),workerJobStrength:job.options.scintillation.strength,
  frameStepMs:50,windowMs:60000,factorEvaluations:gains.length,star:id,altitudeDeg:32,minimum:Math.min(...gains),maximum:Math.max(...gains),
  deterministic:same,meanOffset:gains.reduce((sum,x)=>sum+x-1,0)/gains.length,withinBound:gains.every(g=>Math.abs(g-1)<=.3),
  reducedMotionNeutral:gains.every((v,i)=>sample(reduced,id,32,i*50)===1),belowHorizonNeutral:gains.every((v,i)=>sample(job,id,-3,i*50)===1),
  workerRequestTimesMs:requests,workerFactors:[...new Set(factors)]};
}
function evidenceLine(name,token){
 const lines=source(name).split(/\r?\n/),matches=lines.flatMap((line,i)=>line.includes(token)?[i]:[]);
 assert.equal(matches.length,1,'one historical evidence anchor for '+token);
 const index=matches[0];return {path:'real-sky/'+name,blob:objects[name],line:index+1,text:lines[index].trim()};
}
function expectedRed(m){
 assert.equal(m.hasPresentationModule,false);assert.equal(m.presentationCallsPerHost,1200);assert(m.previewUpdates>0&&m.refinedComposes>0);
 assert.equal(m.directScintillationCalls,0,'presentation callbacks must reproduce the absent producer');
 assert.equal(m.workerJobStrength,0);assert.equal(m.minimum,1,'positive amplitude must be RED');assert.equal(m.maximum,1,'positive amplitude must be RED');
 assert(m.deterministic&&m.withinBound&&m.reducedMotionNeutral&&m.belowHorizonNeutral);assert.equal(m.meanOffset,0);
 assert.deepEqual(m.workerRequestTimesMs,Array.from({length:15},(_,i)=>i*4000),'four-second worker cadence must be reproduced');
 assert.deepEqual(m.workerFactors,[1]);
 return {
  'ES35-i-01':{positiveAmplitude:'RED',presentationProducer:'ABSENT',reducedMotion:'PASS_VACUOUS',belowHorizon:'PASS_VACUOUS',daylightMoonCloudAndGlassPixelGates:'NOT_RUN'},
  'ES35-i-02':{determinism:'PASS_VACUOUS',mean:'PASS_VACUOUS',bound:'PASS_VACUOUS',nonconstantSeries:'RED'},
  'ES35-i-03':{presentationCadenceEvaluation:'RED',scheduledWorkerJobs:15,workerStepMs:4000,measuredBrowserCadence:'NOT_RUN'},
  fullLayerRecipes:{previewOrRefinedPatchWrites:'NOT_RUN',spectralAndVisualJudgment:'NOT_RUN',reason:'The historical tree has no presentation-scintillation module. The callback fixture counts composition boundaries and the scheduler uses a controlled ready result.'}
 };
}
async function main(){
 const args=process.argv.slice(2);assert(args.every(a=>a==='--self-test'||a==='--verify-git'),'supported options: --self-test --verify-git');
 const hasModule=verifySources(args.includes('--verify-git'));
 const directory=fs.mkdtempSync(path.join(os.tmpdir(),'r0035-baseline-'));
 try{
  for(const name of Object.keys(objects)){
   const dest=path.join(directory,name);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,source(name));
  }
  const load=name=>import(pathToFileURL(path.join(directory,name)).href);
  const {nativeJob}=await load('native-contract.mjs'),{NativeSkyLifecycle}=await load('native-lifecycle.mjs'),{scintillationFactor}=await load('core/src/visibility.mjs');
  const modules={nativeJob,NativeSkyLifecycle,scintillationFactor};
  const observed=await measure(modules,hasModule),rows=expectedRed(observed);
  const sourceEvidence=[
   evidenceLine('native-contract.mjs','scintillation:{strength:0}'),
   evidenceLine('core/src/physical-sky-renderer.mjs','tw=scintillationFactor('),
   evidenceLine('core/src/physical-sky-renderer.mjs','rgb:f.rgb.map(x=>x*tw)'),
   evidenceLine('core/src/visibility.mjs','strength===0'),
   evidenceLine('native-lifecycle.mjs','intervalMs=4000'),
   evidenceLine('native-host.mjs','setInterval(()=>request(),500)'),
   evidenceLine('native-host.mjs','function animate(now)'),
   evidenceLine('native-preview-host.mjs','function present(now)')
  ];
  const replay={baseline,scope:'Exact historical source with fixture inputs. The 20 Hz probe requests work more often than the filed 500 ms native poll, counts actual scheduler admissions, and evaluates the worker scalar separately. Direct callback calls do not count as raster observations.',observed,rows,sourceEvidence};
  assert.deepEqual(replay,packet.replay,'committed historical packet must match executable replay');
  if(args.includes('--self-test')){
   const seeds=[['enabled-worker',{enabled:true},/positive amplitude must be RED/],['presentation-rate-worker',{intervalMs:50},/four-second worker cadence/],
    ['direct-preview-producer',{previewSource:source('native-preview-host.mjs').replace('function present(now){','function present(now){scintillationDriver.tick();')},/absent producer/]];
   for(const [label,options,reason] of seeds){const changed=await measure(modules,hasModule,options);assert.throws(()=>expectedRed(changed),reason,label);}
   assert.throws(()=>expectedRed({...observed,hasPresentationModule:true}),assert.AssertionError);
  }
  console.log(JSON.stringify({harness:'PASS_REPRODUCED_HISTORICAL_BASELINE',...replay,selfTest:args.includes('--self-test')?{killed:4}:null},null,2));
  if(args.includes('--self-test'))console.log('PASS R0035 historical replay and seeded harness controls; native observations NOT RUN');
 }finally{fs.rmSync(directory,{recursive:true,force:true});}
}
main().catch(error=>{console.error(error.message);process.exitCode=1;});
