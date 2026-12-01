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
 const {qualifyAssay}=await api;const healthy={eligibility:{eligible:true},calibration:{error:.125},fit:{identifiable:true,atBoundary:false,rms:.2},freshAccepted:{sameFrame:false,beforeRenders:4,afterRenders:5,beforeFrameId:1,frameId:2,beforeWriteSequence:0,writeSequence:1},offset:{norm:.2},frameId:2,presentationMatchesAccepted:true,publication:{verdict:'PASS',frameId:2,writeSequence:1}};
 assert.equal(qualifyAssay(healthy).verdict,'PASS');
 for(const freshAccepted of [undefined,{sameFrame:true,beforeRenders:4,afterRenders:4},{sameFrame:false,beforeRenders:4,afterRenders:4}])assert.equal(qualifyAssay({...healthy,freshAccepted}).verdict,'NOT RUN');
 assert.equal(qualifyAssay({...healthy,calibration:{error:.6}}).verdict,'FAIL');
 assert.equal(qualifyAssay({...healthy,fit:{...healthy.fit,identifiable:false}}).verdict,'FAIL');
 const routed=qualifyAssay({...healthy,offset:{norm:16}});assert.equal(routed.verdict,'PASS');assert.equal(routed.routed,'R0034');
});
test('natural compose samples require actual captured pixels; inactive scenes and missing fits cannot pass',async()=>{
 const {qualifyComposeSamples}=await api;
 const sample=elapsedMs=>({elapsedMs,settled:elapsedMs>=3200,composition:{draws:2,skips:0},pixelRead:{width:200,height:204,channels:4,bytes:163200},presentationMatchesAccepted:true,frameId:2,publication:{verdict:'PASS',frameId:2,writeSequence:1},eligibility:{eligible:true},calibration:{error:.125},fit:{identifiable:true,atBoundary:false,rms:.2},offset:{norm:.2}});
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
 const plan=sampler.seal();assert.equal(plan.count,2);const first=sampler.next();assert.equal(fits,1,'no sibling fit precedes delivery of the first');first.pixels=sampler.pixels(first.pixelIndex);const second=sampler.next();assert.equal(fits,2);assert.equal(first.bodyCSS.x,10);assert.equal(second.bodyCSS.x,12);assert.equal(first.pixels.data[0],10);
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

test('IA-09 fresh acceptance with unchanged UTC cannot qualify an unpainted canvas',async()=>{
 const {qualifyAssay}=await api;
 const record={eligibility:{eligible:true},calibration:{error:.125},fit:{identifiable:true,atBoundary:false,rms:.2},freshAccepted:{sameFrame:false,beforeRenders:4,afterRenders:5},offset:{norm:.2},frameId:2,presentationMatchesAccepted:false,publication:{verdict:'NOT RUN',reason:'accepted B; canvas still contains A'}};
 assert.equal(qualifyAssay(record).verdict,'NOT RUN');
});
test('IA-09 publication observation follows successful native canvas writes, rejects delayed/stale acceptance, and restores descriptors',async()=>{
 const {observeCanvasPublications}=await api;let frame={name:'A',utcMs:123},draws=4,now=100;const ids=new WeakMap();let next=0,pixels=null;
 const identify=value=>{if(!ids.has(value))ids.set(value,++next);return ids.get(value);};
 const proto={putImageData(image){if(image.fail)throw new Error('seeded native write failure');pixels=image.name;},clearRect(){pixels=null;}};const context=Object.create(proto),observer=observeCanvasPublications({context,getFrame:()=>frame,getState:()=>({presentationDraws:draws}),now:()=>now++,identify});
 const A=frame;context.putImageData({name:'A'});draws++;await Promise.resolve();assert.equal(observer.read(A).verdict,'PASS');
 const B=frame={name:'B',utcMs:123};draws++;assert.equal(observer.read(B).verdict,'NOT RUN','acceptance and unrelated counter advance are not a publication');assert.equal(pixels,'A');
 context.putImageData({name:'B'});draws++;await Promise.resolve();const published=observer.read(B);assert.equal(published.verdict,'PASS');assert.equal(published.frameId,identify(B));assert.equal(pixels,'B');
 context.putImageData({name:'B'});draws++;frame={name:'C',utcMs:123};await Promise.resolve();assert.equal(observer.read(frame).verdict,'NOT RUN','a superseding frame cannot borrow the delayed confirmation');
 assert.throws(()=>context.putImageData({fail:true}),/seeded native/);assert.equal(observer.read(frame).verdict,'NOT RUN');observer.dispose();assert.equal(Object.hasOwn(context,'putImageData'),false);assert.equal(context.putImageData,proto.putImageData);assert.equal(Object.hasOwn(context,'clearRect'),false);
});

test('IA-09 collector waits for the exact delayed publication and times out on stale same-UTC pixels',async()=>{
 const vm=require('node:vm'),native=require('../tools/qa/r003b_s2_native.cjs'),{qualifyAssay,qualifyPublishedFit}=await api;
 for(const mode of ['delayed','stale','timeout','bad-before-timeout']){
  const old={id:1,utcMs:123},next={id:2,utcMs:123};let accepted=old,painted=old,sequence=1,disposed=0;const reads=[],timeouts=[],state={renders:4,presentationDraws:4,presentationSkips:0},clock=performance;
  const publication={get sequence(){return sequence;},read(frame){return frame===painted&&sequence>0?{verdict:'PASS',frameId:frame.id,writeSequence:sequence,at:clock.now()}:{verdict:'NOT RUN'};},dispose(){disposed++;return {restored:true};}};
  const browser={performance:clock,window:{realSkyFrame:()=>accepted,realSkyState:()=>state,__r003bPublication:publication,SalahRealSky:{compose(){state.presentationSkips++;},request(){accepted=next;state.renders++;if(!mode.includes('timeout'))setTimeout(()=>{painted=mode==='delayed'?next:old;sequence++;state.presentationDraws++;},5);}}}};
  browser.window.__r003bAssay={frameIdentifier:frame=>frame.id,qualifyAssay,qualifyPublishedFit,assayCurrentCanvas(){reads.push({accepted:accepted.id,painted:painted.id});const pub=publication.read(accepted);return {frameId:accepted.id,publication:pub,presentationMatchesAccepted:pub.verdict==='PASS',eligibility:{eligible:true},calibration:{error:mode==='bad-before-timeout'?.6:.125},fit:{identifiable:true,atBoundary:false,rms:.2},offset:{norm:.2}};}};
  vm.createContext(browser);const frame={async evaluate(fn,arg){browser.argument=arg;return vm.runInContext('('+fn.toString()+')(argument)',browser);},async waitForFunction(fn,arg,options){timeouts.push(options.timeout);const deadline=performance.now()+options.timeout;while(performance.now()<deadline){if(await this.evaluate(fn,arg))return;await new Promise(resolve=>setTimeout(resolve,1));}throw new Error('bounded publication timeout');}};
  const context={ready:async()=>{},rafDelay:async()=>{},loadAureoleModule:async()=>({test:'in-memory publication ordering'}),loadAureoleQualifiers:async()=>({qualifyAssay,qualifyPublishedFit}),createMeasurementPublication:native.createMeasurementPublication};vm.createContext(context);vm.runInContext('this.collect=('+native.assayAureole.toString()+');',context);
  const observations=[],result=await context.collect({frame,identity:{test:mode}},{publicationTimeoutMs:100,onObservation:value=>observations.push(value)});
  assert.equal(result.result.verdict,mode==='delayed'?'PASS':mode==='bad-before-timeout'?'FAIL':'NOT RUN',mode+' '+result.result.reason);assert.equal(disposed,1);assert.ok(timeouts.every(t=>t===100));
  if(mode==='delayed')assert.deepEqual(reads.at(-1),{accepted:2,painted:2});else assert.ok(reads.every(r=>r.accepted===1),'unpublished accepted frame must never reach pixel measurement');
 }
});

test('IA-09 pre-navigation binding observes the initial canvas and keeps a skipped same-frame compose bound',async()=>{
 const vm=require('node:vm'),m=await api,context2D={putImageData(){},clearRect(){}};function Canvas(name){this.classList={contains:value=>value===name};}Canvas.prototype.getContext=function(){return context2D;};const original=Canvas.prototype.getContext;
 let frame={utcMs:123},state={presentationDraws:0};const browser={HTMLCanvasElement:Canvas,performance,queueMicrotask,window:{realSkyFrame:()=>frame,realSkyState:()=>state}};
 vm.runInNewContext('('+m.installPublicationBeforeNavigation.toString()+')('+JSON.stringify({observerSource:m.observeCanvasPublications.toString(),identifierSource:m.frameIdentifier.toString()})+')',browser);
 new Canvas('other-canvas').getContext('2d');assert.notEqual(Canvas.prototype.getContext,original,'wait for the exact refined canvas');
 const canvas=new Canvas('real-sky-canvas');assert.equal(canvas.getContext('2d'),context2D);assert.equal(Canvas.prototype.getContext,original,'prototype restored immediately after acquiring the exact context');
 context2D.putImageData({});state.presentationDraws++;await Promise.resolve();const before=browser.window.__r003bPublication.read(frame);assert.equal(before.verdict,'PASS');
 state.presentationSkips=1;const skipped=browser.window.__r003bPublication.read(frame);assert.equal(skipped.verdict,'PASS');assert.equal(skipped.writeSequence,before.writeSequence);assert.equal(skipped.frameId,before.frameId);browser.window.__r003bPublication.dispose();
});

function publishedFit(elapsedMs=100){return {elapsedMs,settled:elapsedMs>=3200,pixelRead:{width:200,height:204,channels:4,bytes:163200},presentationMatchesAccepted:true,frameId:2,publication:{verdict:'PASS',frameId:2,writeSequence:2},eligibility:{eligible:true},calibration:{error:.125},fit:{identifiable:true,atBoundary:false,rms:.2},offset:{norm:.2}};}
test('IA-02 compose admission preserves each independently published failure before incomplete siblings and series coverage',async()=>{
 const {qualifyComposeSamples}=await api,bad={...publishedFit(),calibration:{error:.6}},good=publishedFit(3500);
 for(const sibling of [null,{...good,pixelRead:undefined},{...good,publication:{verdict:'NOT RUN'}},{...good,fit:undefined},{...good,eligibility:{eligible:false}}]){
  const samples=sibling?[bad,sibling]:[bad];assert.equal(qualifyComposeSamples({samples}).verdict,'FAIL',JSON.stringify(sibling));
  if(sibling)assert.equal(qualifyComposeSamples({samples:[sibling,bad]}).verdict,'FAIL','sample order cannot erase admitted failure');
 }
 assert.notEqual(qualifyComposeSamples({samples:[{...bad,publication:{verdict:'NOT RUN'}},good]}).verdict,'FAIL','an unpublished bad fit is not an admitted failure');
 assert.notEqual(qualifyComposeSamples({samples:[{...bad,pixelRead:undefined},good]}).verdict,'FAIL','missing pixels cannot admit a fit failure');
});
test('IA-02 exact aureole collector publishes a received failed fit before its next browser operation or cleanup',async()=>{
 const vm=require('node:vm'),native=require('../tools/qa/r003b_s2_native.cjs'),m=await api;
 for(const fault of ['next-browser','cleanup']){
  const observations=[];let measured=false,disposed=false;
  const frame={async evaluate(fn){const source=fn.toString();if(source.includes('assayCurrentCanvas')){measured=true;return {...publishedFit(),calibration:{error:.6}};}if(source.includes('dispose')){disposed=true;if(fault==='cleanup')throw new Error('seeded cleanup after received fit');return;}
   if(measured)throw new Error('seeded next browser operation after received fit');return;
  },async waitForFunction(){}};
  const context={ready:async()=>{},rafDelay:async()=>{},loadAureoleModule:async()=>({test:'no-browser'}),loadAureoleQualifiers:async()=>m,createMeasurementPublication:native.createMeasurementPublication,deliverMeasurement:native.deliverMeasurement};
  vm.runInNewContext('this.collect=('+native.assayAureole.toString()+');',context);
  let result,error;try{result=await context.collect({frame,identity:{test:fault}},{onObservation:r=>observations.push(r),publicationTimeoutMs:20});}catch(e){error=e;}
  assert.ok(observations.some(r=>r.verdict==='FAIL'),fault+' lost an already received published calibration FAIL');assert.equal(disposed,true);
  if(result)assert.equal(result.result.verdict,'FAIL');if(error)assert.match(error.message,/seeded/);
 }
});
test('IA-02 a published failed calibration is conclusive before an unavailable observed fit',async()=>{
 const m=await api,record={...publishedFit(),calibration:{error:.6},fit:undefined};
 assert.equal(m.qualifyPublishedFit(record).verdict,'FAIL');assert.equal(m.qualifyComposeSamples({samples:[record,publishedFit(3500)]}).verdict,'FAIL');
});
test('IA-02 compose pull delivers the fit before optional pixel serialization and the next fit',async()=>{
 const m=await api;let fits=0;const pixelData={length:4,[Symbol.iterator](){throw new Error('seeded pixel serialization failure');}};
 const sampler=m.createComposeSampler({getState:()=>({status:'ready',presentationDraws:1,presentationSkips:0}),capture:()=>({pixels:{width:1,height:1,data:pixelData}}),analyse:()=>{fits++;return {...publishedFit(),calibration:{error:.6}};}});
 sampler.sample(0,0);const plan=sampler.seal();assert.equal(plan.count,1);const measured=sampler.next();
 assert.equal(m.qualifyComposeSample(measured).verdict,'FAIL','fit cannot be discarded by optional pixel transport');assert.equal(fits,1);assert.throws(()=>sampler.pixels(measured.pixelIndex),/seeded pixel serialization/);
});
