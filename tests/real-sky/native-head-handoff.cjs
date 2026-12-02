// Actual source lifecycle joined to the Moon host; no pixel or timing claim.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),assert=require('node:assert/strict');
const repo=path.resolve(__dirname,'../..');
const sourceFile=path.join(repo,'src/native/index.html');
const hostFile=path.join(repo,'moon/tests/host.test.cjs');
const html=fs.readFileSync(sourceFile,'utf8'),host=fs.readFileSync(hostFile,'utf8');
const fixtureEnd=host.indexOf('\ntest(');
assert.ok(fixtureEnd>0,'host fixture boundary');
const returnPrefix='return {w,workers,';
const fixture=host.slice(0,fixtureEnd);
assert.equal(fixture.split(returnPrefix).length,2,'one fixture return boundary');
const rig=Function('require','__dirname',
 fixture.replace(returnPrefix,'return {context:c,w,workers,')+'\nreturn rig;'
)(require,path.join(repo,'moon/tests'));
function section(start,end){
 const a=html.indexOf(start),b=html.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'actual source section '+start);return html.slice(a,b);
}
// Execute the actual elapsed clock and scene identity helpers. The controlled
// Moon rig already owns performance.now; identity depends on accepted inputs,
// never a constant always-valid scene string.
const presentationDependencies=[
 section('const _RAFNOW =','\nconst _tsParam='),
 section('function skySceneIdentity(', '\nlet _skySceneKey='),
 section('function cloudSceneIdentity(){', '\nfunction syncCloudMotionPreference(')
].join('\n');
const lifecycle=section('let _skySceneKey=null','// A current V5 receiver presentation');
const celestial=section('function paintCelestialWithoutTimetable(decision=weatherDecision()){','function atmosphere(');
// The scene invalidator now consumes the real cloud-publication owner. Bind its
// target and receipt dependencies from source instead of fabricating ready state.
const cloudPublication=[
 section('function wxNumber(','\nfunction wxValue('),
 section('function captureWeatherTarget(','\nfunction loadWx('),
 section('let _cloudFieldSeed=0;','\nconst _CLOUD_NOISE_PERIOD=')
].join('\n');
const boot=section('async function boot(){','// SINGLE rAF render clock');
function setup(){
 const r=rig({initial:true,deferWorker:true}),c=r.context;
 const card={classList:{add(){},remove(){}},style:{setProperty(){}}};
 Object.assign(c,{
  _runtimeGeneration:0,_cfgMode:'bare',QA:false,lat:28.5,lon:-81.4,CONFIG:null,_needsDetect:false,
  // This handoff fixture uses ordinary weather mode; the actual receipt owner reads it.
  SIM:{wx:null},ADVANCING:false,_clockPreview:false,
  q:new URLSearchParams(),FOLLOW_WALL_CLOCK:true,_cacheTz:'UTC',
  _simBase:r.state.utcMs,_simTz:'UTC',_rafT0:0,TIMESCALE:1,simNow:()=>r.state.utcMs,
  $:()=>card,
  updateSkySurface(){},
  nowParts:()=>({h:2,mi:0,s:0}),moonGeometryObservation:()=>({fresh:true}),
  renderMoon(){},projectStars(){},simDate:()=>new Date(),
  lunarPresentation:()=>({moonShow:1,moonlight:1}),simulationReady:()=>true,
  // R0033 (issue 100): the celestial painter re-checks the presence decision after its
  // own request; this fixture's double already computed light with the surface.
  moonSurfacePresentable:()=>true,_moonLightSurface:true,
  // Optical sinks are outside this Moon handoff fixture; full inline-runtime
  // startup controls exercise their real shared owners separately.
  weatherDecision:()=>({record:null,renderCode:0}),wxDrivers:()=>({heat:0}),wxClass:()=>"clear",isMotionReduced:()=>false,
  nativeSolarPresentation:()=>({}),paintSolarPresentation(){},paintLunarOptic(){},
  // Immediate weather sinks are outside this Moon handoff fixture. Keep their
  // stage callback executable without replacing the real cloud receipt owner.
  publishWeatherFacts(){},runRenderStage(_name,fn){fn();return true;},
  buildSceneOnce(){},startWeather(){},enableSettingsAffordance(){},
  openSettings(){},startRenderLoop(){}
 });
 r.w.SalahNativeSkyHost={cloudLighting:()=>({sun:{altDeg:-20}})};
 r.w.SalahStartSkyPreview=()=>{};
 vm.runInContext(presentationDependencies+'\n'+cloudPublication+'\n'+lifecycle+'\n'+celestial+'\n'+boot,c);
 // The head and following Moon host must capture the same actual native scene.
 // Establish that identity before rendering the one-use head, not afterwards.
 r.state.sceneIdentity=vm.runInContext('skySceneIdentity()',c);
 assert.notEqual(r.state.sceneIdentity,null,'fixture starts from an accepted native scene');
 r.head();
 c.render=()=>vm.runInContext('paintCelestialWithoutTimetable()',c);
 return r;
}
const cases=[];
{
 const r=setup();vm.runInContext('boot()',r.context);
 const value={renders:r.initialRenders,headHandoff:r.w.SalahMoonRuntime.state.firstInitial?.headHandoff,
  flag:vm.runInContext('_skyInitialDocument',r.context),retained:r.w.SalahFirstPaint.moon.result!==null,epoch:r.w.SalahMoonRuntime.state.epoch};
 cases.push({case:'actual known boot before first yield',value,passed:value.renders===1&&value.headHandoff===true&&!value.flag&&!value.retained&&value.epoch===2});
}
{
 const r=setup();let acquisitions=0;r.context.lat=null;r.context._needsDetect=true;
 const config={coarseDetect:()=>{acquisitions++;return new Promise(()=>{});}};
 r.w.SalahConfig=config;r.context.SalahConfig=config;
 vm.runInContext('boot()',r.context);
 const value={acquisitions,flag:vm.runInContext('_skyInitialDocument',r.context),retained:r.w.SalahFirstPaint.moon.result!==null,renders:r.initialRenders};
 cases.push({case:'actual unresolved boot at acquisition await',value,passed:value.acquisitions===1&&!value.flag&&!value.retained&&value.renders===1});
}
{
 const r=setup();r.context.simulationReady=()=>false;vm.runInContext('boot()',r.context);
 const value={flag:vm.runInContext('_skyInitialDocument',r.context),retained:r.w.SalahFirstPaint.moon.result!==null};
 cases.push({case:'actual invalid initial clock return',value,passed:!value.flag&&!value.retained});
}
{
 const r=setup();vm.runInContext('beginSkyScene();paintCelestialWithoutTimetable()',r.context);
 const value={renders:r.initialRenders,headHandoff:r.w.SalahMoonRuntime.state.firstInitial?.headHandoff,flag:vm.runInContext('_skyInitialDocument',r.context)};
 cases.push({case:'actual default scene invalidation',value,passed:value.renders===2&&value.headHandoff===false&&!value.flag});
}
for(const condition of ['paused','invalid']){
 const r=rig({initial:true,deferWorker:true});r.head();
 if(condition==='paused')r.state.paused=true;else r.state.utcMs=NaN;
 r.w.SalahMoonRuntime.request();
 if(condition==='paused')r.state.paused=false;else r.state.utcMs=1000;
 r.w.SalahMoonRuntime.request();
 const value={renders:r.initialRenders,headHandoff:r.w.SalahMoonRuntime.state.firstInitial?.headHandoff,retained:r.w.SalahFirstPaint.moon.result!==null};
 cases.push({case:condition+' return before first acceptance',value,passed:value.renders===2&&value.headHandoff===false&&!value.retained});
}
console.log(JSON.stringify({allPassed:cases.every(x=>x.passed),cases},null,2));
if(cases.some(x=>!x.passed))process.exitCode=1;
