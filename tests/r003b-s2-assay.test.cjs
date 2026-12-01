'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');const path=require('node:path');
const api=import(pathToFileURL(path.join(__dirname,'../tools/qa/r003b_s2_aureole.mjs')));
test('2-D clipped-lobe calibration recovers known offsets within0.5px and rejects nonfinite input',async()=>{
 const {fitTemplate2D}=await api;const positions=[];for(let y=0;y<90;y+=3)for(let x=0;x<90;x+=3)positions.push([x,y]);
 const template=(cx,cy)=>positions.map(([x,y])=>20+150*Math.exp(-((x-cx)**2+(y-cy)**2)/450));
 for(const [x,y] of [[5.5,36.75],[-3.25,40.5],[20.5,21.75]]){const fit=fitTemplate2D(template(x,y),template,{centre:{x:10,y:30},radius:24});assert.ok(Math.hypot(fit.x-x,fit.y-y)<=.5);assert.equal(fit.identifiable,true);}
 assert.throws(()=>fitTemplate2D([NaN,...Array(20).fill(0)],template,{centre:{x:10,y:30}}),/finite observed/);
});
test('low Sun, partial blend and inactive registration are not mislabelled offset defects',async()=>{
 const {eligibility}=await api;for(const alt of [-2,0,10,15,19.99])assert.equal(eligibility({physicalState:{sun:{altDeg:alt}},displayPresentation:{solarRegistration:{active:alt>10,presence:1}}}).eligible,false);
 assert.equal(eligibility({physicalState:{sun:{altDeg:30}},displayPresentation:{solarRegistration:{active:true,presence:1}}}).eligible,true);
 assert.equal(eligibility({physicalState:{sun:{altDeg:30}},displayPresentation:{solarRegistration:{active:true,presence:.5}}}).eligible,false);
});
test('compose-only and stale-acceptance controls cannot pass the fresh-job assay; real >2px routes R0034',async()=>{
 const {qualifyAssay}=await api;const healthy={eligibility:{eligible:true},calibration:{error:.125},fit:{identifiable:true,atBoundary:false,rms:.2},freshAccepted:{sameFrame:false,beforeRenders:4,afterRenders:5},offset:{norm:.2}};
 assert.equal(qualifyAssay(healthy).verdict,'PASS');
 for(const freshAccepted of [undefined,{sameFrame:true,beforeRenders:4,afterRenders:4},{sameFrame:false,beforeRenders:4,afterRenders:4}])assert.equal(qualifyAssay({...healthy,freshAccepted}).verdict,'NOT RUN');
 assert.equal(qualifyAssay({...healthy,calibration:{error:.6}}).verdict,'FAIL');
 assert.equal(qualifyAssay({...healthy,fit:{...healthy.fit,identifiable:false}}).verdict,'FAIL');
 const routed=qualifyAssay({...healthy,offset:{norm:16}});assert.equal(routed.verdict,'PASS');assert.equal(routed.routed,'R0034');
});
test('natural compose samples require actual captured pixels; inactive scenes and missing fits cannot pass',async()=>{
 const {qualifyComposeSamples}=await api;
 const sample=elapsedMs=>({elapsedMs,settled:elapsedMs>=3200,composition:{draws:2,skips:0},pixelRead:{width:200,height:204,channels:4,bytes:163200},presentationMatchesAccepted:true,eligibility:{eligible:true},calibration:{error:.125},fit:{identifiable:true,atBoundary:false,rms:.2},offset:{norm:.2}});
 const measured={samples:[sample(100),sample(3500)],errors:[]};assert.equal(qualifyComposeSamples(measured).verdict,'PASS');
 assert.equal(qualifyComposeSamples({samples:[],errors:[]}).verdict,'NOT RUN');
 assert.equal(qualifyComposeSamples({...measured,samples:measured.samples.map(s=>({...s,pixelRead:undefined}))}).verdict,'NOT RUN');
 assert.equal(qualifyComposeSamples({...measured,samples:measured.samples.map(s=>({...s,eligibility:{eligible:false,altitude:8,blend:0}}))}).verdict,'INCONCLUSIVE');
 assert.equal(qualifyComposeSamples({...measured,samples:[sample(100),{...sample(3500),fit:undefined}]}).verdict,'NOT RUN');
 assert.deepEqual(qualifyComposeSamples({...measured,samples:[{...sample(100),offset:{norm:4}},sample(3500)]}).routed,[],'a transient offset is recorded without a settled-offset referral');
 assert.deepEqual(qualifyComposeSamples({...measured,samples:[sample(100),{...sample(3500),offset:{norm:4}}]}).routed,['R0034']);
});
test('compose sampler captures changed native composes and defers all fits until after sampling',async()=>{
 const {createComposeSampler}=await api;let state={status:'ready',presentationDraws:1,presentationSkips:0},bodyX=10,readbacks=0,fits=0;
 const sampler=createComposeSampler({getState:()=>state,capture:()=>{readbacks++;return {bodyCSS:{x:bodyX,y:20},pixels:{width:1,height:1,data:Uint8ClampedArray.from([bodyX,2,3,255])}};},analyse:s=>{fits++;return {bodyCSS:s.bodyCSS,pixelRead:{width:1,height:1,channels:4,bytes:4}};},intervalMs:500,maxSamples:10});
 sampler.sample(1000,0);bodyX=12;sampler.sample(1500,500);assert.equal(readbacks,1,'unchanged compose is not invented');
 state={...state,presentationSkips:1};sampler.sample(1600,600);assert.equal(readbacks,2,'a retained-frame recompose still receives actual pixel readback');
 assert.equal(fits,0,'fitting cannot delay the native sampled transition');
 const result=sampler.finish();assert.equal(fits,2);assert.equal(result.samples[0].bodyCSS.x,10);assert.equal(result.samples[1].bodyCSS.x,12);assert.equal(result.samples[0].pixels.data[0],10);
 sampler.sample(2200,1200);assert.equal(readbacks,2,'finished sampler cannot continue capturing');
});
test('canvas snapshot reads actual RGBA and freezes the contemporaneous body position even when registration is inactive',async()=>{
 const {captureCanvasSnapshot,assayCapturedCanvas}=await api,previousWindow=global.window,previousDocument=global.document;
 const raw=new Uint8ClampedArray(200*204*4).fill(19),frame={utcMs:123,raster:{width:325,height:530,physicalState:{sun:{altDeg:8}},displayPresentation:{solarRegistration:{active:false,presence:1,display:{x:20,y:100}}}}};let bodyX=20;
 try{
  global.window={realSkyFrame:()=>frame,realSkyState:()=>({presentationUtcMs:123,renders:2,last:{view:{},utcMs:123}})};
  global.document={querySelector(selector){return selector==='.sunbody'?{getBoundingClientRect:()=>({x:bodyX,y:100,width:0,height:0})}:{getBoundingClientRect:()=>({x:0,y:0,width:325,height:530}),getContext:()=>({getImageData(x,y,w,h){assert.deepEqual([x,y,w,h],[0,0,200,204]);return {data:raw.slice()};}})};}};
  const snapshot=captureCanvasSnapshot();bodyX=80;raw[0]=200;global.document.querySelector=()=>{throw new Error('deferred fit must not reread the live DOM');};
  const measured=assayCapturedCanvas(snapshot);assert.equal(snapshot.pixels.data[0],19);assert.equal(measured.bodyCSS.x,20);assert.equal(measured.pixelRead.bytes,163200);assert.equal(measured.eligibility.eligible,false);assert.equal(measured.fit,undefined);
 }finally{if(previousWindow===undefined)delete global.window;else global.window=previousWindow;if(previousDocument===undefined)delete global.document;else global.document=previousDocument;}
});
