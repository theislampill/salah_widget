'use strict';
// R002F-A2 final-ease-frame discriminator. The real displayed-state coordinator
// owns offer/reproject/admission/commit. Only its asynchronous preparation reply
// is controlled. A separate healthy host control paints through the authored
// preview publisher; these VM canvas bytes are not browser-frame qualification.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const ROOT=path.resolve(process.env.R2FA2_ROOT||path.join(__dirname,'..'));
const OWNER=path.join(ROOT,'real-sky/native-displayed-state.mjs'),SOURCE=fs.readFileSync(OWNER,'utf8');
const UTC=1700000000000;
const CLEAR={vis:20000,temp:26,src:'model'},WET={vis:3000,temp:22,src:'model'};
const flush=async()=>{for(let i=0;i<12;i++)await Promise.resolve();};
const snapshot=(at,weather=WET)=>({utcMs:UTC+at,generation:1,sceneIdentity:'A',lat:21.42,lon:39.83,heightM:0,
  camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather,units:'c',timeScale:1,paused:false,reducedMotion:false});
let dependencies;
async function modules(){
  return dependencies??=(async()=>{
    const contract=await import(pathToFileURL(path.join(ROOT,'real-sky/native-contract.mjs')).href);
    const composition=await import(pathToFileURL(path.join(ROOT,'real-sky/native-composition.mjs')).href);
    return {...contract,...composition};
  })();
}
async function loadOwner(source=SOURCE){
  // Resolve original imports to the same real modules. Only the declared
  // in-memory mutant below changes executable product text.
  const executable=source.replace(/from\s*(['"])(\.[^'"]+)\1/g,
    (_match,_quote,relative)=>'from '+JSON.stringify(pathToFileURL(path.resolve(path.dirname(OWNER),relative)).href));
  return (await import('data:text/javascript;base64,'+Buffer.from(executable).toString('base64'))).NativeDisplayedSky;
}
function frame(job,gas,star){
  return {job,utcMs:job.observer.utcMs,raster:{width:1,height:1,effectiveExposure:24,
    skyBackgroundLinear:Float64Array.of(gas,gas,gas),backgroundLinear:Float64Array.of(gas,gas,gas),
    stellarLinear:Float64Array.of(star,star,star),linear:Float64Array.of(gas+star,gas+star,gas+star)}};
}
function controlledSample(frame,job){
 const quality='controlled reprojected stellar fixture',r=frame.raster;r.starPreview={utcMs:job.observer.utcMs,quality};
 return {identity:job.native.identity,utcMs:job.observer.utcMs,quality,linear:r.stellarLinear,sources:frame.sources??null,physicalState:r.physicalState??null,atmosphere:r.atmosphere??null,drawn:r.drawn??null};
}
class Preparation {
  constructor(){this.requests=[];this.endpoints=null;}
  setEndpoints(value){this.endpoints=value;}
  request(request){return new Promise(resolve=>this.requests.push({request,resolve}));}
  invalidate(){}
  dispose(){this.requests.length=0;}
  async reply(gas,stellarAt,star){
    assert(this.requests.length,'an actual coordinator request precedes each reply');
    const {request,resolve}=this.requests.pop();
    resolve({status:'ready',result:{epoch:request.epoch,revision:request.revision,weight:request.weight,
      stellarIdentity:request.job.native.identity,stellarUtcMs:UTC+stellarAt,stellarAtmosphere:request.visualAtmosphere,stellarQuality:'controlled-sample',sources:[],
      raster:{...frame(request.job,gas,star).raster,atmosphere:request.visualAtmosphere}}});
    await flush();
  }
}
async function fixture(source=SOURCE,{oldStars=false}={}){
  const [Owner,M]=await Promise.all([loadOwner(source),modules()]);
  const client=new Preparation(),display=new Owner({SalahCreateDisplayClient:()=>client});
  const initial=snapshot(0,CLEAR),initialJob=M.nativeJob(initial,true),initialFrame=frame(initialJob,1,2);
  const clearPair=at=>({resource:M.nativeClearSolarMask,cloudRGBA:new Uint8ClampedArray(0),capturedAt:at});
  assert(display.commit('preview',display.offer('preview',initialFrame,initialJob,initial,0),initialJob,clearPair(0),initial,0));
  const state=snapshot(100),job=M.nativeJob(state,true),target=frame(job,9,3);
  display.offer('preview',target,job,state,100);await client.reply(1,oldStars?0:100,3);
  const start=display.offer('preview',target,job,state,100);
  assert(display.commit('preview',start,job,clearPair(100),state,100));
  assert.deepEqual(display.state.transition,{startedAt:100,endAt:3100},'a real complete ease is active');
  return {display,client,M,job,target,clearPair};
}
async function prepare(f,at,gas,stellarAt,star){
  const state=snapshot(at);
  f.display.offer('preview',f.target,f.job,state,at);await f.client.reply(gas,stellarAt,star);
  const shown=f.display.offer('preview',f.target,f.job,state,at);
  assert(shown,'the coordinator produced an actual candidate');
  return {shown,state};
}

// Break caught: an optimization treats weight===1 as exempt from the shared
// stellar watermark, allowing a completed old plane to replace newer light.
async function finalWatermark(source=SOURCE){
  const f=await fixture(source);
  try{
    const mid=await prepare(f,1600,5,1600,16);
    assert(f.display.commit('preview',mid.shown,f.job,f.clearPair(1600),mid.state,1600));
    assert.equal(mid.shown.nativeDisplay.weight,.5);
    const final=await prepare(f,3100,9,3100,31);
    assert.equal(final.shown.nativeDisplay.weight,1,'the candidate is the exact final ease frame');
    assert.equal(f.display.admissible(final.shown,f.job,final.state,3100),true,'candidate was valid before intervening publication');

    // A second legitimate foreground publication reprojects the previously
    // selected final gas intention at a newer accepted instant. It advances the
    // star watermark; the older prepared final candidate must still be refused.
    const current=snapshot(3101),currentJob=f.M.nativeJob(current,true);
    const joined={...mid.shown,raster:frame(currentJob,5,42).raster};
    const newer=f.display.reproject(final.shown,joined,currentJob,current,3101,controlledSample(joined,currentJob));
    assert(newer,'the real reproject path supplies newer current light');
    assert(f.display.commit('refined',newer,currentJob,f.clearPair(3101),current,3101));
    assert.equal(f.display.state.stellarUtcMs,UTC+3101);
    assert.equal(f.display.record.frame.raster.stellarLinear[0],42);
    assert.equal(f.display.state.transition,null,'the new stellar publication acknowledges the current final gas intention');
    assert.equal(f.display.commit('preview',final.shown,f.job,f.clearPair(3101),current,3101),false,
      'final weight-one frame must reject a stellar watermark older than committed current light');
    assert.equal(f.display.record.frame,newer,'rejection preserves the actual newer output');
    assert.equal(f.display.record.frame.raster.stellarLinear[0],42,'rejection cannot restore the older stellar plane');

    const healthy=await prepare(f,3200,9,3200,64);
    assert(f.display.commit('preview',healthy.shown,f.job,f.clearPair(3200),healthy.state,3200),
      'a current final frame must still publish after the rejected candidate');
    assert.equal(f.display.record.frame.raster.stellarLinear[0],64);
    assert.equal(f.display.record.frame.raster.skyBackgroundLinear[0],9);
    assert.equal(f.display.state.transition,null,'successful current output completes the ease');
  }finally{f.display.dispose();}
}

// Break caught: the exact final frame bypasses stellar age while its gas and
// accepted producer still satisfy their independent 30-second limits.
async function finalAge(source=SOURCE){
  const f=await fixture(source,{oldStars:true});
  try{
    const final=await prepare(f,3100,9,0,7);
    assert.equal(final.shown.nativeDisplay.weight,1);
    assert.equal(f.display.admissible(final.shown,f.job,final.state,3100),true);
    assert(f.display.commit('preview',final.shown,f.job,f.clearPair(3100),final.state,3100),'A current final field first completes gas publication');
    const current=snapshot(30001),record=f.display.record;
    assert(f.display.gasAdmissible(final.shown,f.display.metadata.get(final.shown),current),'The completed target gas remains independently current at the isolated stellar age fence');
    assert.equal(f.M.nativeResultCurrent(f.job,current),true,'accepted producer age remains inside its own fence');
    assert.equal(current.utcMs-final.shown.nativeDisplay.gasOriginUtcMs,29901,'gas age is independently inside the bound');
    assert.equal(current.utcMs-final.shown.nativeDisplay.stellarUtcMs,30001,'only stellar age crosses its bound');
    assert.equal(f.display.commit('preview',final.shown,f.job,f.clearPair(30001),current,30001),false,
      'final weight-one frame must reject expired stellar light even while gas is current');
    assert.equal(f.display.record,record,'a rejected expired frame commits no output');

    const currentJob=f.M.nativeJob(current,true),joined={...final.shown,raster:frame(currentJob,9,80).raster};
    const healthy=f.display.reproject(final.shown,joined,currentJob,current,30001,controlledSample(joined,currentJob));
    assert(healthy);assert(f.display.commit('preview',healthy,currentJob,f.clearPair(30001),current,30001));
    assert.equal(f.display.record.frame.raster.stellarLinear[0],80,'current replacement output is retained');
    assert.equal(f.display.state.transition,null);
  }finally{f.display.dispose();}
}

test('R002F final ease frame rejects a superseded stellar watermark and permits current output',()=>finalWatermark());
test('R002F final ease frame rejects isolated stellar expiry and permits current output',()=>finalAge());
test('R002F healthy final ease frame actually paints through the authored preview host',async()=>{
  const {hostRig,WEATHER}=require('./r002f-display-fixture.cjs');
  const rig=await hostRig({root:ROOT,lanes:['preview'],weather:WEATHER.clear});
  try{
    await rig.run(400);assert.equal(rig.shown(),'preview');
    const before=rig.latest();assert(before&&before.star>0,'healthy initial light was actually painted');
    rig.state.weather=WEATHER.wet;
    await rig.run(4200);
    const after=rig.latest();assert.equal(rig.shown(),'preview');
    assert(after&&after.t>before.t&&after.star>0,'healthy final current light was actually painted');
    assert.notEqual(after.gas,before.gas,'the changed atmospheric target was rendered');
    assert.equal(rig.window.SalahSkyDisplay.state.transition,null,'the actual host completed its ease');
    assert(after.declaredStellarUtc>=before.declaredStellarUtc,'painted stellar provenance did not regress');
  }finally{await rig.dispose();}
});

const CHECK='return this.stellarAdmissible(shown,m,state)&&this.gasAdmissible(shown,m,state)';
const SKIP_FINAL='return (m.weight===1||this.stellarAdmissible(shown,m,state))&&this.gasAdmissible(shown,m,state)';
test('R002F surviving seeded final-ease stellar-check omission is killed at watermark and age boundaries',
  {skip:!!process.env.R2FA2_ROOT},async()=>{
    assert.equal(SOURCE.split(CHECK).length,2,'one actual common final stellar admission site');
    const source=SOURCE.replace(CHECK,SKIP_FINAL);
    await assert.rejects(()=>finalWatermark(source),error=>error instanceof assert.AssertionError&&/final weight-one frame must reject a stellar watermark/.test(error.message));
    await assert.rejects(()=>finalAge(source),error=>error instanceof assert.AssertionError&&/final weight-one frame must reject expired stellar light/.test(error.message));
  });

module.exports={finalWatermark,finalAge,CHECK,SKIP_FINAL};
