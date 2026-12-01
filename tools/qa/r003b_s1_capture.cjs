'use strict';
// Browser acquisition adapter. Native performance/rAF/timers are never replaced.
// Every image is archived with before/after stage and accepted-publication identity.
const fs=require('node:fs'),path=require('node:path');
const A=require('./r003b_s1_analysis.cjs');
const FROZEN=require('./r003b_s1_compare.cjs').FROZEN;
function saveJSON(root,name,data){fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});fs.writeFileSync(path.join(root,name),JSON.stringify(data,null,2)+'\n');}
function saveArtifact(root,name,bytes){if(path.isAbsolute(name)||name.split(/[\\/]/).includes('..'))throw Error('unsafe artifact path');fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});fs.writeFileSync(path.join(root,name),bytes);return{path:name,bytes:bytes.length,sha256:A.sha256(bytes)};}
function abort(signal){if(signal?.aborted)throw Error('cell aborted');}
function initObservation({holdMs=0}={}){
  if(window.top===window&&document.documentElement?.dataset.r003bHost==='true')return;
  const state={schema:'r003b-s1-native-timing/1',nativeClock:true,requestedHoldMs:holdMs,holdUntil:performance.now()+holdMs,releaseAt:null,frames:[],paints:[],workerMessages:[]};
  window.__r003bS1=state;
  const stage=()=>{const c=document.querySelector('.c');return !c?'before-dom':c.classList.contains('real-sky-composed')?'refined':c.classList.contains('real-sky-preview-ready')?'preview':document.getElementById('native-first-paint')?'first-paint':'native-initial';};
  const tick=now=>{if(state.frames.length<24000)state.frames.push({now,stage:stage()});requestAnimationFrame(tick);};requestAnimationFrame(tick);
  try{new PerformanceObserver(list=>state.paints.push(...list.getEntries().map(e=>({name:e.name,startTime:e.startTime,duration:e.duration})))).observe({type:'paint',buffered:true});}catch(e){state.paintObserverError=String(e.message);}
  if(holdMs>0){
    const NativeWorker=window.Worker;
    // Only the actual sky result message is delayed. Boot, Moon messages, timers,
    // the native accepted clock and the worker calculation remain untouched.
    window.Worker=class extends NativeWorker{
      set onmessage(handler){super.onmessage=event=>{const sky=event.data?.kind==='result'&&event.data?.result?.raster;
        const remaining=state.holdUntil-performance.now();
        if(sky&&remaining>0){state.workerMessages.push({receivedAt:performance.now(),id:event.data.id,delayMs:remaining});setTimeout(()=>{state.releaseAt??=performance.now();handler?.call(this,event);},remaining);}
        else {if(sky)state.releaseAt??=performance.now();handler?.call(this,event);}};}
    };
  }
}
function stateRead({pixels=false,offset=[0,0],selectors=[]}={}){
  const card=document.querySelector('.c'),rawRect=e=>{if(!e)return null;const r=e.getBoundingClientRect();return[r.left,r.top,r.width,r.height];},hostRect=r=>r&&[r[0]+offset[0],r[1]+offset[1],r[2],r[3]],hashes={},urls={},layers={};
  for(const [name,selector]of Object.entries({preview:'.real-sky-preview',refined:'.real-sky-canvas',cloud:'.cloudcanvas',moon:'.moon-detail-canvas'})){
    const c=document.querySelector(selector);if(!c)continue;const cs=getComputedStyle(c),r=rawRect(c);
    layers[name]={rect:r,hostRect:hostRect(r),backing:[c.width,c.height],ratio:[c.width/r[2],c.height/r[3]],visibility:cs.visibility,display:cs.display,opacity:Number(cs.opacity),zIndex:cs.zIndex,domIndex:[...c.parentNode.children].indexOf(c)};
    try{const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let h=2166136261;for(let i=0;i<d.length;i++)h=Math.imul(h^d[i],16777619);hashes[name]=(h>>>0).toString(16);if(pixels)urls[name]=c.toDataURL('image/png');}catch(e){hashes[name]='unreadable:'+e.message;}
  }
  let qa=null,native=null,refined=null,preview=null;try{qa=window.qaState?.()??null;}catch(e){qa={observationError:String(e.message)};}try{native=window.SalahNativeSkyHost?.capture(false)??null;}catch(e){native={observationError:String(e.message)};}try{refined=window.SalahRealSky?.state??null;preview=window.SalahSkyPreview?.state??null;}catch(e){}
  const stage=!card?'before-dom':card.classList.contains('real-sky-composed')?'refined':card.classList.contains('real-sky-preview-ready')?'preview':document.getElementById('native-first-paint')?'first-paint':'native-initial';
  const publication=JSON.stringify(stage==='refined'?{utc:refined?.last?.utcMs,displayed:refined?.displayed,epoch:refined?.lifecycle?.epoch}:stage==='preview'?{utc:preview?.utcMs,generation:preview?.native?.generation,scene:preview?.native?.sceneIdentity}:stage==='first-paint'?{capturedAt:window.SalahFirstPaint?.capturedAt,utc:window.SalahFirstPaint?.snapshot?.utcMs}:{stage});
  const boxes=Object.fromEntries(selectors.map(s=>[s,[...document.querySelectorAll(s)].map(e=>hostRect(rawRect(e)))]));
  const many=s=>[...document.querySelectorAll(s)].map(e=>hostRect(rawRect(e)));
  const regionBoxes={glass:many('.c .p'),header:many('.c .h'),footer:many('.c .d,.c .left'),arc:many('.c .arc')};
  const centre=s=>{const el=document.querySelector(s),r=hostRect(rawRect(el));return r?{x:r[0]+r[2]/2,y:r[1]+r[3]/2,opacity:Number(getComputedStyle(el).opacity),rect:r}:null;};
  const moonEl=document.querySelector('.moon-mask-disc'),matrix=moonEl?.getScreenCTM?.();
  const moon=matrix?{cx:matrix.e+offset[0],cy:matrix.f+offset[1],r:Number(moonEl.getAttribute('r'))*Math.hypot(matrix.a,matrix.b),active:moonEl.classList.contains('mask-on')&&Number(getComputedStyle(moonEl).opacity)>0}:null;
  const firstPaintStyle=document.getElementById('native-first-paint');if(firstPaintStyle){hashes.firstPaint=firstPaintStyle.textContent.length+':'+window.SalahFirstPaint?.capturedAt;if(pixels){const matches=[...firstPaintStyle.textContent.matchAll(/url\(["']?(data:image\/png;base64,[^"')]+)["']?\)/g)];matches.forEach((m,i)=>urls['firstPaint'+i]=m[1]);}}
  const rain=[...document.querySelectorAll('.wfx .drop')].map(e=>{const cs=getComputedStyle(e),parent=hostRect(rawRect(e.parentElement));return{rect:hostRect(rawRect(e)),origin:[parent[0]+parseFloat(cs.left),parent[1]+parseFloat(cs.top)],top:cs.top,opacity:Number(cs.opacity),display:cs.display,visibility:cs.visibility};});
  return{nativeNow:performance.now(),clock:native?.utcMs??window.SalahFirstPaint?.snapshot?.utcMs??Date.now(),stage,publication,hashes,urls,layers,boxes,cardHost:hostRect(rawRect(card)),radius:card?parseFloat(getComputedStyle(card).borderTopLeftRadius):null,cardBorder:card?{left:parseFloat(getComputedStyle(card).borderLeftWidth),top:parseFloat(getComputedStyle(card).borderTopWidth),right:parseFloat(getComputedStyle(card).borderRightWidth),bottom:parseFloat(getComputedStyle(card).borderBottomWidth)}:null,regionBoxes,dpr:devicePixelRatio,features:{body:centre('.sunbody'),halo:centre('.sunhalo'),horizon:centre('.arc .horizon'),moon},qa,native,refined,preview,scintillation:{preview:window.SalahSkyPreview?.scintillation??null,refined:window.SalahRealSky?.scintillation??null},rain,hold:window.__r003bS1?{until:window.__r003bS1.holdUntil,releaseAt:window.__r003bS1.releaseAt}:null,visibilityState:document.visibilityState};
}
async function frameOffset(subject){if(subject.frame===subject.page||subject.frame.parentFrame?.()===null)return[0,0];const e=await subject.frame.frameElement(),r=await e.boundingBox();if(!r)throw Error('missing iframe host-coordinate rectangle');return[r.x,r.y];}
async function captureRecord({subject,outputDir,stem,meta,stage=null,signal,strictLayers=true}){
  abort(signal);let before,after;const artifacts={};
  try{
    const offset=await frameOffset(subject);before=await subject.frame.evaluate(stateRead,{pixels:true,offset,selectors:FROZEN});
    const image=await subject.page.screenshot({animations:'allow',caret:'hide',scale:'device'});artifacts.host=saveArtifact(outputDir,stem+'-host.png',image);
    after=await subject.frame.evaluate(stateRead,{pixels:false,offset,selectors:FROZEN});
    for(const [name,url]of Object.entries(before.urls||{})){if(!/^data:image\/png;base64,/.test(url))throw Error('invalid raw PNG '+name);const bytes=Buffer.from(url.split(',')[1],'base64');A.decodePng(bytes);artifacts[name]=saveArtifact(outputDir,stem+'-'+name+'.png',bytes);}
    const actualStage=stage??before.stage,active=actualStage==='refined'?'refined':actualStage==='preview'?'preview':'firstPaint';
    if(strictLayers&&['preview','refined'].includes(actualStage))for(const name of ['preview','refined','cloud'])if(!artifacts[name])throw Error('missing '+name+' raw layer');
    const record={schema:'r003b-s1-capture/1',identity:subject.identity,meta:{...meta,role:meta.role??subject.role,version:subject.browser.version(),dpr:before.dpr,stage:actualStage,variant:meta.variant??'base'},host:subject.host,viewport:subject.page.viewportSize(),before:{...before,urls:undefined},after:{...after,urls:undefined},artifacts,
      synchronized:before.stage===actualStage&&after.stage===actualStage&&before.publication===after.publication&&before.hashes?.[active]===after.hashes?.[active],clockStable:before.clock===after.clock};
    saveJSON(outputDir,stem+'.json',record);return record;
  }catch(error){saveJSON(outputDir,stem+'-failure.json',{schema:'r003b-s1-acquisition-failure/1',identity:subject.identity,meta,reason:String(error.message),before:before&&{...before,urls:undefined},after:after&&{...after,urls:undefined},artifacts});throw error;}
}
async function waitForStage(subject,stage,{timeoutMs=20000,signal}={}){const start=performance.now();while(performance.now()-start<timeoutMs){abort(signal);const s=await subject.frame.evaluate(stateRead,{pixels:false,selectors:[]});if(s.stage===stage)return s;if(stage==='preview'&&s.stage==='refined')throw Error('preview stage already ended; no preview evidence acquired');await new Promise(resolve=>setTimeout(resolve,20));}throw Error(stage+' did not become observable within '+timeoutMs+'ms');}
async function captureStable(args,{attempts=3}={}){const failed=[];for(let i=0;i<attempts;i++){const record=await captureRecord({...args,stem:args.stem+'-try'+i});if(record.synchronized&&record.clockStable)return record;failed.push({attempt:i,stageBefore:record.before.stage,stageAfter:record.after.stage,clockStable:record.clockStable});}throw Error('no synchronized fixed-scene capture; retained attempts '+JSON.stringify(failed));}
async function withCss(subject,css,fn){const handle=await subject.frame.addStyleTag({content:css});try{await subject.frame.evaluate(()=>new Promise(r=>setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(r)),200)));return await fn();}finally{await handle.evaluate(e=>e.remove()).catch(()=>{});}}
const CANVASES='.real-sky-preview,.real-sky-canvas';
const VARIANTS=Object.freeze({insetPreview:'.real-sky-preview{inset:0!important}',insetRefined:'.real-sky-canvas{inset:0!important}',offset1:CANVASES+'{transform:translate(1px,0)!important}',offset2:CANVASES+'{transform:translate(2px,0)!important}',offset3:CANVASES+'{transform:translate(3px,0)!important}',previewOffset1:'.real-sky-preview{transform:translate(1px,0)!important}',baselineLayout:CANVASES+'{inset:0!important;width:100%!important;height:100%!important}',overflow:'.c{overflow:visible!important}',noGlass:'.p,.e,.wt{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}',domClouds:CANVASES+'{visibility:hidden!important}html body .c .wfx .cloudcanvas,html body .c.real-sky-composed .wfx .cloudcanvas{visibility:visible!important}'});
async function captureSeries({subject,outputDir,stem,meta,signal,durationMs=20000,intervalMs=50}){
  const start=performance.now(),frames=[],errors=[];let slot=0,refinedAt=null;
  while(performance.now()-start<durationMs){abort(signal);const deadline=slot*intervalMs,remaining=start+deadline-performance.now();if(remaining>0)await new Promise(r=>setTimeout(r,remaining));const actual=performance.now()-start;
    try{const capture=await captureRecord({subject,outputDir,stem:stem+'-'+String(slot).padStart(4,'0'),meta,signal,strictLayers:false});frames.push({deadlineMs:deadline,actualMs:actual,nativeBeforeMs:capture.before.nativeNow,nativeAfterMs:capture.after.nativeNow,stage:capture.before.stage,stageAfter:capture.after.stage,identity:capture.before.publication,identityAfter:capture.after.publication,capture});if(capture.before.stage==='refined'&&capture.after.stage==='refined')refinedAt??=actual;if(refinedAt!=null&&actual-refinedAt>=500)break;}
    catch(e){errors.push({deadlineMs:deadline,actualMs:actual,reason:String(e.message)});}slot++;
  }
  const telemetry=await subject.frame.evaluate(()=>window.__r003bS1??null).catch(()=>null);const coverage=frames.length>=2?A.seriesCoverage(frames):{complete:false,reason:'fewer than two captured frames'};const result={schema:'r003b-s1-handoff/1',identity:subject.identity,meta,frames,errors,coverage,telemetry,clock:'native performance.now and requestAnimationFrame; Date fixture disclosed separately'};saveJSON(outputDir,stem+'.json',result);return result;
}
async function performanceSample({subject,signal}){abort(signal);const sample=await subject.frame.evaluate(()=>new Promise(resolve=>{const start=performance.now(),times=[];let last=null;function step(now){if(last!=null)times.push(now-last);last=now;if(now-start<3000){requestAnimationFrame(step);return;}const sorted=[...times].sort((a,b)=>a-b),canvases=[...document.querySelectorAll('canvas')],visible=canvases.filter(c=>{const s=getComputedStyle(c);return s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)>0;});const trace=window.__r003bS1,firstRefined=trace?.frames.find(f=>f.stage==='refined')?.now,release=trace?.releaseAt;resolve({durationMs:now-start,frames:times.length,intervalsMs:times,meanMs:times.reduce((a,b)=>a+b,0)/times.length,p95Ms:sorted[Math.floor((sorted.length-1)*.95)],releaseToComposedMs:Number.isFinite(firstRefined)&&Number.isFinite(release)?firstRefined-release:null,domCanvasBackingBytes:canvases.reduce((s,c)=>s+c.width*c.height*4,0),displayedCanvasArea:visible.reduce((s,c)=>{const r=c.getBoundingClientRect();return s+r.width*r.height;},0),heapUsed:performance.memory?.usedJSHeapSize??null,memoryScope:'DOM backing only; detached patch surfaces, process and GPU memory are not observed'});}requestAnimationFrame(step);}));abort(signal);return sample;}
function hostFeature(feature,layer,image){return feature?.valid?{...feature,x:layer.hostRect[0]+feature.x*layer.hostRect[2]/image.width,y:layer.hostRect[1]+feature.y*layer.hostRect[3]/image.height}:feature;}
function positionCalibration(outputDir,stem,kind,options){
  const calibration=A.calibratePositionFit(kind,options);
  calibration.cases=calibration.cases.map(({image,...measurement},index)=>({...measurement,artifact:saveArtifact(outputDir,stem+'-'+kind+'-calibration-'+String(index).padStart(2,'0')+'.png',A.encodePng(image))}));
  return calibration;
}
async function collectS1Registration({subject,outputDir,stem='registration',meta={},signal,moonFrameCount=60,requiredFeatures=['sun','horizon'],stage='refined'}){
  await waitForStage(subject,stage,{signal});const capture=await captureStable({subject,outputDir,stem:stem+'-still',meta,stage,signal});const host=A.decodePng(A.verifyArtifact(outputDir,capture.artifacts.host)),active=stage==='refined'?'refined':'preview',raw=A.decodePng(A.verifyArtifact(outputDir,capture.artifacts[active])),layer=capture.before.layers[active],dpr=capture.before.dpr,features={};
  for(const n of ['body','halo']){const p=capture.before.features[n];features[n]=p?{...p,valid:p.opacity>0}: {valid:false,reason:'not visible'};}
  if(requiredFeatures.includes('sun')){const b=features.body,rx=(b.x-layer.hostRect[0])*raw.width/layer.hostRect[2],ry=(b.y-layer.hostRect[1])*raw.height/layer.hostRect[3],box=[Math.max(0,Math.floor(rx-55)),Math.max(0,Math.floor(ry-60)),Math.min(110,raw.width-Math.max(0,Math.floor(rx-55))),Math.min(120,raw.height-Math.max(0,Math.floor(ry-60)))],fit=A.fitGaussianPeak(raw,{box});features.sun=hostFeature(fit,layer,raw);if(fit.valid)features.sun.calibration=positionCalibration(outputDir,stem,'sun',{image:raw,box,nominal:{x:fit.x,y:fit.y},scaleCss:{x:layer.hostRect[2]/raw.width,y:layer.hostRect[3]/raw.height}});}
  const hz=capture.before.features.horizon;if(requiredFeatures.includes('horizon')&&hz){const x=Math.max(0,Math.floor(hz.rect[0]*dpr)),y=Math.max(0,Math.floor((hz.y-4)*dpr)),box=[x,y,Math.min(host.width-x,Math.ceil(hz.rect[2]*dpr)),Math.min(host.height-y,Math.ceil(9*dpr))],fit=A.fitHorizon(host,{box});features.horizon={...fit,x:hz.x,y:fit.y/dpr};if(fit.valid)features.horizon.calibration=positionCalibration(outputDir,stem,'horizon',{image:host,box,nominal:{x:hz.x*dpr,y:fit.y},scaleCss:{x:1/dpr,y:1/dpr}});}
  const moon=capture.before.features.moon;let moonPixels=null,plantedStar=null;
  if(requiredFeatures.includes('moon')&&moon?.active){const m={cx:moon.cx*dpr,cy:moon.cy*dpr,r:moon.r*dpr};features.moon=A.fitMoonLimb(host,m);if(features.moon.valid){features.moon.calibration=positionCalibration(outputDir,stem,'moon',{image:host,nominal:{x:m.cx,y:m.cy,r:m.r},scaleCss:{x:1/dpr,y:1/dpr}});features.moon.x/=dpr;features.moon.y/=dpr;features.moon.r/=dpr;}const frameRecords=[],images=[];
    for(let i=0;i<moonFrameCount;i++){abort(signal);await subject.frame.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));const frame=await captureRecord({subject,outputDir,stem:stem+'-moon-'+String(i).padStart(3,'0'),meta,stage,signal});frameRecords.push(frame);images.push(A.decodePng(A.verifyArtifact(outputDir,frame.artifacts.host)));}
    const detected=A.starThroughDisc(images,{moon:m,threshold:8});const seeded=images.map(im=>({...im,data:new Uint8Array(im.data)}));const x=Math.max(0,Math.min(host.width-1,Math.round(m.cx))),y=Math.max(0,Math.min(host.height-1,Math.round(m.cy)));seeded[29].data.set([255,255,255,255],(y*host.width+x)*4);const control=A.starThroughDisc(seeded,{moon:m,threshold:8});const plantedArtifact=saveArtifact(outputDir,stem+'-planted-star.png',A.encodePng(seeded[29]));moonPixels={...detected,complete:frameRecords.length>=60&&frameRecords.every(r=>r.before.stage===stage&&r.after.stage===stage),frameRecords,moon:m};plantedStar={x,y,frame:29,detected:control.suspects.some(p=>p.x===x&&p.y===y),artifact:plantedArtifact,threshold:8};
  }
  const result={schema:'r003b-s1-registration/1',identity:subject.identity,meta:capture.meta,capture,features,requiredFeatures,moonPixels,plantedStar};saveJSON(outputDir,stem+'.json',result);return result;
}
async function collectRegistrationMutant({subject,outputDir,stem='offset3',meta={},signal,reference}){
  if(!reference?.capture)throw Error('registration discriminator requires the reference capture');
  const base=reference.capture,stage=base.meta.stage,active=stage==='refined'?'refined':'preview';
  return withCss(subject,VARIANTS.offset3,async()=>{
    const capture=await captureStable({subject,outputDir,stem,meta:{...meta,variant:'offset3'},stage,signal});
    const before=base.before.layers[active].hostRect,after=capture.before.layers[active].hostRect;
    const dx=after[0]-before[0],dy=after[1]-before[1];
    const b=A.decodePng(A.verifyArtifact(outputDir,base.artifacts.host)),n=A.decodePng(A.verifyArtifact(outputDir,capture.artifacts.host));
    let changedPixels=0,max=0;for(let i=0;i<b.width*b.height;i++){let delta=0;for(let k=0;k<3;k++)delta=Math.max(delta,Math.abs(b.data[i*4+k]-n.data[i*4+k]));if(delta)changedPixels++;max=Math.max(max,delta);}
    const raster=reference.features.sun;const fittedSunDelta=raster?.valid?{x:dx,y:dy,method:'same fitted raw peak through observed mutated canvas rectangle'}:null;
    const result={schema:'r003b-s1-registration-mutant/1',mutation:'3px sky-canvas offset',capture,reference:base.artifacts.host,observedRectDelta:{x:dx,y:dy},changedPixels,maxCodeDelta:max,fittedSunDelta,detected:Math.abs(dx-3)<.05&&Math.abs(dy)<.05&&changedPixels>0};
    saveJSON(outputDir,stem+'-measurement.json',result);return result;
  });
}
module.exports={saveJSON,saveArtifact,initObservation,stateRead,captureRecord,captureStable,waitForStage,withCss,VARIANTS,captureSeries,performanceSample,collectS1Registration,collectRegistrationMutant};
