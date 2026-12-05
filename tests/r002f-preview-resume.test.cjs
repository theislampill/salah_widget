'use strict';
// Restore through the actual preview host in the restoring task. The numerical
// preview and bounded bright catalogue are real; browser/decode/worker transport
// uses the shared host fixture. Native event ordering is covered separately by
// r002f-resume-celestial.test.cjs; these tests do not claim browser paint evidence.
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {hostRig,productRoot,WEATHER,UTC}=require('./r002f-display-fixture.cjs');

let numerical;
async function prepareNumerics(){
 if(!numerical)numerical=(async()=>{
  const root=productRoot(),load=name=>import(pathToFileURL(path.join(root,'real-sky',name)));
  const [{NativeStarPreview},{renderNativeBackgroundPreview},{physicalSkyState}]=await Promise.all([
   load('native-star-preview.mjs'),load('native-preview.mjs'),load('core/src/sky-state.mjs')
  ]);
  const read=name=>fs.readFileSync(path.join(root,'vendor/real-sky',name),'utf8');
  const catalogue=new NativeStarPreview({catalogueText:read('data/bright-stars.json'),manifestText:read('data/registered-starlight/runtime-manifest.json')});
  return {catalogue,renderNativeBackgroundPreview,physicalSkyState};
 })();
 return numerical;
}
function exactBytes(actual,expected,message){
 assert(Buffer.from(actual.buffer,actual.byteOffset,actual.byteLength).equals(Buffer.from(expected.buffer,expected.byteOffset,expected.byteLength)),message);
}

for(const hiddenMs of [1,1000,8*3600000])test(`preview resume samples current bright stars exactly once before return after ${hiddenMs} ms`,async t=>{
 const n=await prepareNumerics(),samples=[],producers=[];
 const catalogue={render(job,physical,display){
  const stars=n.catalogue.render(job,physical,display);samples.push({job,physical,stars});return stars;
 }};
 const r=await hostRig({lanes:['preview'],numerics:{catalogue,preview(state){
  const value=n.renderNativeBackgroundPreview(state);producers.push(value);return value;
 }}});t.after(()=>r.dispose());
 await r.run(1000);r.state.weather=WEATHER.wet;r.state.alpha=150;await r.run(2000);
 const outgoing=r.inspect('preview').shownPreview.value.atmosphereRGBA.slice();
 await r.pause();await r.step(hiddenMs,{present:false});
 if(hiddenMs>30000){r.state.weather=null;r.state.alpha=0;}
 r.state.paused=false;r.state.presentationDeferred=true;
 const before=samples.length;
 r.window.SalahSkyPreview.resume();
 // Intentionally no await/flush/native frame between restoration and assertion.
 const current=UTC+r.now,status=r.window.SalahSkyPreview.state,shown=r.inspect('preview').shownPreview;
 assert.equal(samples.length-before,1,'Exactly one bounded bright-catalogue sample belongs to the restoring task');
 const sample=samples.at(-1),producer=producers.at(-1);
 assert.equal(sample.job.observer.utcMs,current);
 assert.equal(sample.stars.diagnostics.utcMs,current,'The actual numerical catalogue sample owns this UTC');
 assert.equal(shown.value.raster.starPreview.utcMs,current,'The sampled stellar plane reaches the preview before resume returns');
 assert.equal(status.displayed.stellarUtcMs,current,'The disclosed UTC describes the installed plane');
 assert.equal(status.composition.resumeBridge,true);
 assert(r.visible('preview'),'The restoring task installs a complete preview');
 assert.equal(producer.job.observer.utcMs,current,'Resume calculates fresh celestial geometry even within one local minute');
 const expected=n.physicalSkyState(producer.job.observer);
 assert.deepEqual(sample.physical.sun,expected.sun,'Stellar projection/occultation receives the current physical Sun');
 assert.deepEqual(sample.physical.moon,expected.moon,'Stellar projection/occultation receives the current physical Moon');
 assert.deepEqual(shown.value.raster.physicalState,sample.physical,'Published physical geometry is the newly sampled geometry');
 if(hiddenMs<=5000)exactBytes(shown.value.atmosphereRGBA,outgoing,'Short return starts from the exact pre-hide displayed gas');
 else{
  assert.equal(status.displayed.gasOriginUtcMs,current,'Long return cannot keep or re-date old gas');
  assert.equal(r.latest('preview').maskAlpha,0,'Long return retires the old decoded obstruction');
 }
 r.state.presentationDeferred=false;
});

test('preview resume with no previously decoded pair publishes a current sky and matched clear pair',async t=>{
 const r=await hostRig({lanes:['preview'],decodeMs:Infinity});t.after(()=>r.dispose());
 assert.equal(r.window.SalahSkyPreview.state.draws,0,'Ordinary initial preparation keeps its original decode cadence');
 await r.pause();await r.step(1,{present:false});
 r.state.paused=false;r.state.presentationDeferred=true;r.window.SalahSkyPreview.resume();
 assert(r.visible('preview'));
 assert.equal(r.window.SalahSkyPreview.state.displayed.stellarUtcMs,UTC+r.now);
 const shown=r.latest('preview');assert.equal(shown.maskAlpha,0);assert.equal(shown.cloud,shown.cloudGas,'Clear mask and zero cloud bytes commit together');
 r.state.presentationDeferred=false;
});

test('held preview cloud statistics describe the displayed pair while current weather and receipt advance',async t=>{
 let r,receipt={revision:1};const prior=receipt;
 class Capture{
  bottom(){return 0;}
  capture(rows){
   const alpha=r?.state.alpha??120,cloudRGBA=new Uint8ClampedArray(325*rows*4),moonRGBA=new Uint8ClampedArray(cloudRGBA.length);
   for(let p=0;p<325*180;p++){cloudRGBA[4*p]=cloudRGBA[4*p+1]=cloudRGBA[4*p+2]=230;cloudRGBA[4*p+3]=alpha;}
   return {cloudRGBA,moonRGBA,cloudAuthority:receipt,native:{cloudAuthority:receipt,capturedAt:r?.now??0,maxCloudAlpha:alpha/255,meanCloudAlpha:alpha*325*180/(255*325*530)}};
  }
  prepareSolarMask(bytes){return 'url("data:image/png;base64,a'+bytes[3]+'")';}
 }
 r=await hostRig({lanes:['preview'],bindings:{NativeForegroundCapture:Capture}});t.after(()=>r.dispose());
 r.window.SalahNativeSkyHost.cloudsCurrent=value=>value===receipt;
 await r.run(1000);receipt={revision:2};r.state.weather=WEATHER.wet;r.state.alpha=200;r.state.decodeMs=Infinity;
 await r.step(200);
 function measured(){
  const bytes=r.inspect('preview').shownPreview.cloudRGBA;let sum=0,max=0;
  for(let i=3;i<bytes.length;i+=4){sum+=bytes[i];max=Math.max(max,bytes[i]);}
  return {maxCloudAlpha:max/255,meanCloudAlpha:sum/(255*325*530)};
 }
 const held=r.window.SalahSkyPreview.state.composition,actual=measured();
 assert.equal(held.heldCloudCapture,true);assert.equal(actual.maxCloudAlpha,120/255,'The outgoing120-alpha cloud pair is actually displayed');
 assert.equal(held.maxCloudAlpha,actual.maxCloudAlpha);assert.equal(held.meanCloudAlpha,actual.meanCloudAlpha);
 assert.equal(r.window.SalahSkyDisplay.pairRecord.cloudAuthority,prior,'The retained appearance keeps its actual old receipt');
 assert.equal(r.window.SalahNativeSkyHost.cloudsCurrent(prior),false);assert.equal(r.window.SalahNativeSkyHost.cloudsCurrent(receipt),true);
 assert.equal(r.capture().weather.vis,WEATHER.wet.vis,'Current factual weather is never replaced by appearance statistics');
 await r.run(6200);
 const clear=r.window.SalahSkyPreview.state.composition;assert.deepEqual(measured(),{maxCloudAlpha:0,meanCloudAlpha:0});
 assert.equal(clear.maxCloudAlpha,0);assert.equal(clear.meanCloudAlpha,0,'Clear fallback statistics accompany zero cloud bytes');
 await r.resolveDecodes();
 const first=r.window.SalahSkyPreview.state.composition,firstBase=measured();
 assert.equal(firstBase.maxCloudAlpha,200/255,'The recovered base capture keeps its actual 200-alpha pixels');
 assert.equal(first.baseMaxCloudAlpha,firstBase.maxCloudAlpha);assert.equal(first.baseMeanCloudAlpha,firstBase.meanCloudAlpha);
 assert.equal(first.cloudGain,0,'The first recovered publication starts from the committed clear contribution');
 assert.equal(first.maxCloudAlpha,0,'Effective statistics describe the clear first recovery publication');
 assert.equal(first.meanCloudAlpha,0);
 assert.equal(r.latest('preview').cloud,r.latest('preview').cloudGas,'The actual foreground has not teleported to full recovered coverage');
 assert.equal(r.latest('preview').mask,'linear-gradient(#fff,#fff)','The paired actual Sun mask remains clear on the first recovery publication');
 const recoveredAt=r.now;
 await r.run(recoveredAt+1500);
 const middle=r.window.SalahSkyPreview.state.composition,middleBase=measured();
 assert(middle.cloudGain>0&&middle.cloudGain<1,'A later successful publication makes genuine intermediate recovery progress');
 assert.equal(middle.baseMaxCloudAlpha,middleBase.maxCloudAlpha);assert.equal(middle.baseMeanCloudAlpha,middleBase.meanCloudAlpha);
 assert.equal(middle.maxCloudAlpha,middleBase.maxCloudAlpha*middle.cloudGain);
 assert.equal(middle.meanCloudAlpha,middleBase.meanCloudAlpha*middle.cloudGain);
 assert.notEqual(r.latest('preview').cloud,r.latest('preview').cloudGas,'The intermediate cloud contribution reaches the actual foreground');
 await r.run(recoveredAt+3000);
 const fresh=r.window.SalahSkyPreview.state.composition,next=measured();
 assert.equal(fresh.cloudGain,1,'Stable ready resources finish the existing three-second recovery');
 assert.equal(next.maxCloudAlpha,200/255);assert.equal(fresh.maxCloudAlpha,next.maxCloudAlpha);assert.equal(fresh.meanCloudAlpha,next.meanCloudAlpha);
 assert.equal(r.window.SalahSkyDisplay.pairRecord.cloudAuthority,receipt,'Recovered resource joins a current capture and its own statistics');
});
