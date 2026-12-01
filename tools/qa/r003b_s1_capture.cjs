'use strict';
// Browser acquisition adapter. Native performance/rAF/timers are never replaced.
// Every image is archived with before/after stage and accepted-publication identity.
const fs=require('node:fs'),path=require('node:path');
const A=require('./r003b_s1_analysis.cjs');
const FROZEN=require('./r003b_s1_compare.cjs').FROZEN;
function saveJSON(root,name,data){fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});fs.writeFileSync(path.join(root,name),JSON.stringify(data,null,2)+'\n');}
function saveArtifact(root,name,bytes){if(path.isAbsolute(name)||name.split(/[\\/]/).includes('..'))throw Error('unsafe artifact path');fs.mkdirSync(path.dirname(path.join(root,name)),{recursive:true});fs.writeFileSync(path.join(root,name),bytes);return{path:name,bytes:bytes.length,sha256:A.sha256(bytes)};}
function abort(signal){if(signal?.aborted)throw Error('cell aborted');}
// Every producer hands an observation to a synchronous adjudicator before the
// next persistence, cleanup or acquisition boundary. Partial observations can
// checkpoint FAIL only; completion remains the caller's separate obligation.
function observationBoundary({recordRows,requiredRows=null,dependencies={}}={}){
  const failures=new Map();
  const record=rows=>{
    if(rows?.then)throw Error('observation adjudication must be synchronous');
    for(const value of rows??[]){
      if(value.verdict!=='FAIL'||requiredRows&&!requiredRows.includes(value.id)||failures.has(value.id))continue;
      failures.set(value.id,value);const written=recordRows?.([value]);if(written?.then)throw Error('failure checkpoint must be synchronous');
      for(const [id,inputs]of Object.entries(dependencies))if(inputs.includes(value.id))record([{id,verdict:'FAIL',reason:value.id+' required observation failed: '+value.reason,evidence:value.evidence??[]}]);
    }
  };
  const observe=fn=>{const result=typeof fn==='function'?fn():fn;if(result?.then)throw Error('observation adjudication must be synchronous');record(Array.isArray(result)?result:result?.rows);return result;};
  return{record,observe,fail:(id,reason,evidence=[],detail)=>record([{id,verdict:'FAIL',reason,evidence,...(detail?{detail}:{})}]),acquire:async(produce,adjudicate)=>{const value=await produce();observe(()=>adjudicate(value));return value;},complete:rows=>{record(rows);return rows.map(r=>failures.get(r.id)??r);},failures};
}
function initObservation({holdMs=0}={}){
  if(window.top===window&&document.documentElement?.dataset.r003bHost==='true')return;
  const state={schema:'r003b-s1-native-timing/1',nativeClock:true,requestedHoldMs:holdMs,holdUntil:performance.now()+holdMs,releaseAt:null,frames:[],paints:[],workerMessages:[]};
  window.__r003bS1=state;
  // Observe the public presenter boundary before its first adoption. Keep the
  // actual accepted surface/frame; diagnostics below clone inputs and restore
  // the original presenter in the same task. No product source is rewritten.
  const moonObserver=window.__r003bMoonObserver={surface:null,frame:null,encode:null,instance:null,adoptions:0};
  try{
    let current=window.SalahMoonDetail;const bind=value=>{current=value;if(!value?.adopt||!value?.compose)return;const adopt=value.adopt,compose=value.compose;moonObserver.instance=value;moonObserver.originalAdopt=s=>adopt.call(value,s);moonObserver.originalCompose=(f,e)=>compose.call(value,f,e);value.adopt=function(s){moonObserver.surface=s;moonObserver.adoptions++;return adopt.call(this,s);};value.compose=function(f,e){moonObserver.frame=f;moonObserver.encode=e;moonObserver.presentedAt=performance.now();return compose.call(this,f,e);};};
    Object.defineProperty(window,'SalahMoonDetail',{configurable:true,enumerable:true,get:()=>current,set:bind});if(current)bind(current);
  }catch(error){moonObserver.error=String(error.message);}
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
  const fixture=window.__r003bFixture?.configuration??null,sourceUrl=typeof location==='object'?location.pathname+location.search+location.hash:null;
  const effective={url:sourceUrl,native:native?Object.fromEntries(['lat','lon','heightM','tz','timeScale','units','lp','reducedMotion','camera','allowEstimates','weather','elevationSource'].map(k=>[k,native[k]??null])):null};
  const renderedClock=stage==='refined'?(refined?.displayed?.utcMs??refined?.last?.utcMs??null):stage==='preview'?(preview?.utcMs??null):stage==='first-paint'?(window.SalahFirstPaint?.snapshot?.utcMs??null):null;
  return{fixture,effective,renderedClock,nativeNow:performance.now(),clock:native?.utcMs??window.SalahFirstPaint?.snapshot?.utcMs??Date.now(),stage,publication,hashes,urls,layers,boxes,cardHost:hostRect(rawRect(card)),radius:card?parseFloat(getComputedStyle(card).borderTopLeftRadius):null,cardBorder:card?{left:parseFloat(getComputedStyle(card).borderLeftWidth),top:parseFloat(getComputedStyle(card).borderTopWidth),right:parseFloat(getComputedStyle(card).borderRightWidth),bottom:parseFloat(getComputedStyle(card).borderBottomWidth)}:null,regionBoxes,dpr:devicePixelRatio,features:{body:centre('.sunbody'),halo:centre('.sunhalo'),horizon:centre('.arc .horizon'),moon},qa,native,refined,preview,scintillation:{preview:window.SalahSkyPreview?.scintillation??null,refined:window.SalahRealSky?.scintillation??null},rain,hold:window.__r003bS1?{until:window.__r003bS1.holdUntil,releaseAt:window.__r003bS1.releaseAt}:null,visibilityState:document.visibilityState};
}
async function frameOffset(subject){if(subject.frame===subject.page||subject.frame.parentFrame?.()===null)return[0,0];const e=await subject.frame.frameElement(),r=await e.boundingBox();if(!r)throw Error('missing iframe host-coordinate rectangle');return[r.x,r.y];}
async function captureRecord({subject,outputDir,stem,meta,stage=null,signal,strictLayers=true,onCapture=null}){
  abort(signal);let before,after;const artifacts={},pending={};
  const acquireArtifact=(name,bytes)=>{pending[name]=Buffer.from(bytes);return{path:name,bytes:bytes.length,sha256:A.sha256(bytes)};};
  try{
    const offset=await frameOffset(subject);before=await subject.frame.evaluate(stateRead,{pixels:true,offset,selectors:FROZEN});
    const image=await subject.page.screenshot({animations:'allow',caret:'hide',scale:'device'});artifacts.host=acquireArtifact(stem+'-host.png',image);
    after=await subject.frame.evaluate(stateRead,{pixels:false,offset,selectors:FROZEN});
    for(const [name,url]of Object.entries(before.urls||{})){if(!/^data:image\/png;base64,/.test(url))throw Error('invalid raw PNG '+name);const bytes=Buffer.from(url.split(',')[1],'base64');A.decodePng(bytes);artifacts[name]=acquireArtifact(stem+'-'+name+'.png',bytes);}
    const actualStage=stage??before.stage,active=actualStage==='refined'?'refined':actualStage==='preview'?'preview':'firstPaint';
    if(strictLayers&&['preview','refined'].includes(actualStage))for(const name of ['preview','refined','cloud'])if(!artifacts[name])throw Error('missing '+name+' raw layer');
    const record={schema:'r003b-s1-capture/1',identity:subject.identity,fixture:subject.fixture??before.fixture??null,meta:{...meta,role:meta.role??subject.role,version:subject.browser.version(),dpr:before.dpr,stage:actualStage,variant:meta.variant??'base'},host:subject.host,viewport:subject.page.viewportSize(),before:{...before,urls:undefined},after:{...after,urls:undefined},artifacts,
      synchronized:before.stage===actualStage&&after.stage===actualStage&&before.publication===after.publication&&before.hashes?.[active]===after.hashes?.[active],clockStable:before.clock===after.clock};
    record.binding=acquireArtifact(stem+'.json',Buffer.from(A.canonicalJSON(record)+'\n'));
    Object.defineProperty(record,'_acquired',{value:pending,configurable:true});
    const observed=onCapture?.(record);if(observed?.then)throw Error('capture adjudication must be synchronous');
    for(const [name,bytes]of Object.entries(pending))saveArtifact(outputDir,name,bytes);
    delete record._acquired;return record;
  }catch(error){saveJSON(outputDir,stem+'-failure.json',{schema:'r003b-s1-acquisition-failure/1',identity:subject.identity,meta,reason:String(error.message),before:before&&{...before,urls:undefined},after:after&&{...after,urls:undefined},artifacts});throw error;}
}
async function waitForStage(subject,stage,{timeoutMs=20000,signal}={}){const start=performance.now();while(performance.now()-start<timeoutMs){abort(signal);const s=await subject.frame.evaluate(stateRead,{pixels:false,selectors:[]});if(s.stage===stage)return s;if(stage==='preview'&&s.stage==='refined')throw Error('preview stage already ended; no preview evidence acquired');await new Promise(resolve=>setTimeout(resolve,20));}throw Error(stage+' did not become observable within '+timeoutMs+'ms');}
async function captureStable(args,{attempts=3}={}){const failed=[];for(let i=0;i<attempts;i++){const record=await captureRecord({...args,stem:args.stem+'-try'+i,onCapture:record=>{if(record.synchronized&&record.clockStable)return args.onCapture?.(record);}});if(record.synchronized&&record.clockStable)return record;failed.push({attempt:i,stageBefore:record.before.stage,stageAfter:record.after.stage,clockStable:record.clockStable});}throw Error('no synchronized fixed-scene capture; retained attempts '+JSON.stringify(failed));}
async function withCss(subject,css,fn){const handle=await subject.frame.addStyleTag({content:css});try{await subject.frame.evaluate(()=>new Promise(r=>setTimeout(()=>requestAnimationFrame(()=>requestAnimationFrame(r)),200)));return await fn();}finally{await handle.evaluate(e=>e.remove()).catch(()=>{});}}
const CANVASES='.real-sky-preview,.real-sky-canvas';
const VARIANTS=Object.freeze({insetPreview:'.real-sky-preview{inset:0!important}',insetRefined:'.real-sky-canvas{inset:0!important}',offset1:CANVASES+'{transform:translate(1px,0)!important}',offset2:CANVASES+'{transform:translate(2px,0)!important}',offset3:CANVASES+'{transform:translate(3px,0)!important}',previewOffset1:'.real-sky-preview{transform:translate(1px,0)!important}',baselineLayout:CANVASES+'{inset:0!important;width:100%!important;height:100%!important}',overflow:'.c{overflow:visible!important}',noGlass:'.p,.e,.wt{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}',domClouds:CANVASES+'{visibility:hidden!important}html body .c .wfx .cloudcanvas,html body .c.real-sky-composed .wfx .cloudcanvas{visibility:visible!important}'});
async function captureSeries({subject,outputDir,stem,meta,signal,durationMs=20000,intervalMs=50,onObservation=null}){
  const start=performance.now(),frames=[],errors=[];let slot=0,refinedAt=null;
  const snapshot=telemetry=>({schema:'r003b-s1-handoff/1',identity:subject.identity,meta,frames,errors,coverage:frames.length>=2?A.seriesCoverage(frames):{complete:false,reason:'fewer than two captured frames'},telemetry,clock:'native performance.now and requestAnimationFrame; Date fixture disclosed separately'});
  while(performance.now()-start<durationMs){
    abort(signal);const deadline=slot*intervalMs,remaining=start+deadline-performance.now();if(remaining>0)await new Promise(r=>setTimeout(r,remaining));const actual=performance.now()-start;
    try{
      await captureRecord({subject,outputDir,stem:stem+'-'+String(slot).padStart(4,'0'),meta,signal,strictLayers:false,onCapture:capture=>{
        frames.push({deadlineMs:deadline,actualMs:actual,nativeBeforeMs:capture.before.nativeNow,nativeAfterMs:capture.after.nativeNow,stage:capture.before.stage,stageAfter:capture.after.stage,identity:capture.before.publication,identityAfter:capture.after.publication,capture});
        const observed=onObservation?.(snapshot(null));if(observed?.then)throw Error('handoff adjudication must be synchronous');
        if(capture.before.stage==='refined'&&capture.after.stage==='refined')refinedAt??=actual;
      }});
      if(refinedAt!=null&&actual-refinedAt>=500)break;
    }catch(e){errors.push({deadlineMs:deadline,actualMs:actual,reason:String(e.message)});}slot++;
  }
  const telemetry=await subject.frame.evaluate(()=>window.__r003bS1??null).catch(()=>null),result=snapshot(telemetry);
  const observed=onObservation?.(result);if(observed?.then)throw Error('handoff adjudication must be synchronous');
  saveJSON(outputDir,stem+'.json',result);return result;
}

async function performanceSample({subject,signal}){abort(signal);const sample=await subject.frame.evaluate(()=>new Promise(resolve=>{const start=performance.now(),times=[];let last=null;function step(now){if(last!=null)times.push(now-last);last=now;if(now-start<3000){requestAnimationFrame(step);return;}const sorted=[...times].sort((a,b)=>a-b),canvases=[...document.querySelectorAll('canvas')],visible=canvases.filter(c=>{const s=getComputedStyle(c);return s.display!=='none'&&s.visibility!=='hidden'&&Number(s.opacity)>0;});const trace=window.__r003bS1,firstRefined=trace?.frames.find(f=>f.stage==='refined')?.now,release=trace?.releaseAt;resolve({durationMs:now-start,frames:times.length,intervalsMs:times,meanMs:times.reduce((a,b)=>a+b,0)/times.length,p95Ms:sorted[Math.floor((sorted.length-1)*.95)],releaseToComposedMs:Number.isFinite(firstRefined)&&Number.isFinite(release)?firstRefined-release:null,domCanvasBackingBytes:canvases.reduce((s,c)=>s+c.width*c.height*4,0),displayedCanvasArea:visible.reduce((s,c)=>{const r=c.getBoundingClientRect();return s+r.width*r.height;},0),heapUsed:performance.memory?.usedJSHeapSize??null,memoryScope:'DOM backing only; detached patch surfaces, process and GPU memory are not observed'});}requestAnimationFrame(step);}));abort(signal);return sample;}
function hostFeature(feature,layer,image){return feature?.valid?{...feature,x:layer.hostRect[0]+feature.x*layer.hostRect[2]/image.width,y:layer.hostRect[1]+feature.y*layer.hostRect[3]/image.height}:feature;}
function probeMoonContribution(){
  const observer=window.__r003bMoonObserver,canvas=document.querySelector('.moon-detail-canvas'),disc=document.querySelector('.moon-mask-disc');
  if(!observer?.surface||!observer.frame?.raster||typeof observer.encode!=='function'||!canvas||!disc||window.SalahMoonDetail!==observer.instance)return{available:false,reason:'actual accepted Moon surface/frame/presenter is not observed'};
  const frame=observer.frame,raster=frame.raster,surface=observer.surface,encode=observer.encode,ctx=canvas.getContext('2d'),matrix=disc.getScreenCTM?.(),rect=canvas.getBoundingClientRect();
  if(!matrix||!raster.stellarLinear||!raster.skyBackgroundLinear||!Number.isFinite(raster.effectiveExposure)||raster.effectiveExposure<=0||!surface.coverage||!surface.linear)return{available:false,reason:'actual stellar separation or opacity surface unavailable'};
  const enteredImage=ctx.getImageData(0,0,canvas.width,canvas.height),enteredBytes=new Uint8ClampedArray(enteredImage.data),enteredWidth=canvas.width,enteredHeight=canvas.height,enteredStyle=canvas.getAttribute?canvas.getAttribute('style'):{...canvas.style},enteredParent=canvas.parentNode,enteredNext=canvas.nextSibling;
  const presented={png:canvas.toDataURL('image/png'),width:enteredWidth,height:enteredHeight};
  const start=performance.now(),variants={},nativeOwner=frame.preview?'preview':'refined',geometry={cx:(matrix.e-rect.left)*canvas.width/rect.width,cy:(matrix.f-rect.top)*canvas.height/rect.height,r:Number(disc.getAttribute('r'))*Math.hypot(matrix.a,matrix.b)*canvas.width/rect.width};
  const bytes64=a=>{const bytes=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);};
  // Capture the exact inputs needed to bound the unchanged presenter's area
  // arithmetic. A nontransparent cloud path has transcendental operations and
  // is deliberately not certified by this elementary-operation bound.
  let numerical=null;
  const photo=document.querySelector('.mphoto'),projection=photo?.getScreenCTM?.();
  if(projection&&surface.coverage instanceof Float32Array){
    const dpr=Math.max(.5,Math.min(4,typeof devicePixelRatio==='number'?devicePixelRatio:1)),x=projection.a*Number(photo.getAttribute('x'))+projection.e,y=projection.d*Number(photo.getAttribute('y'))+projection.f,w=projection.a*Number(photo.getAttribute('width')),h=projection.d*Number(photo.getAttribute('height'));
    const cloud=document.querySelector('.cloudcanvas');let cloudTransparent=!cloud;
    if(cloud){const bytes=cloud.getContext('2d').getImageData(0,0,cloud.width,cloud.height).data;cloudTransparent=true;for(let i=3;i<bytes.length;i+=4)if(bytes[i]!==0){cloudTransparent=false;break;}}
    let maxStellar=0;for(const v of raster.stellarLinear){if(!Number.isFinite(v)||v<0){maxStellar=null;break;}maxStellar=Math.max(maxStellar,v);}
    numerical={schema:'r003b-s1-moon-roundoff-input/1',size:surface.size,extent:surface.extent,coverageBase64:bytes64(surface.coverage),projection:{left:Math.floor(x*dpr)-1,top:Math.floor(y*dpr)-1,x,y,w,h,dpr,width:canvas.width,height:canvas.height},maxStellar,exposure:raster.effectiveExposure,cloudTransparent,source:'moon/src/moon-detail.mjs prefixSurface/integral/boxSurface/sampleField/joinLunarPixel; nativeCloudChannel alpha===0'};
  }
  const stellarOff=new Float64Array(raster.stellarLinear.length),stellarChallenge=new Float64Array(raster.stellarLinear.length).fill(1/raster.effectiveExposure);
  const changed=stellar=>({...frame,raster:{...raster,stellarLinear:stellar}});
  const weakened={...surface,identity:String(surface.identity)+':diagnostic-half-coverage',coverage:Float32Array.from(surface.coverage,v=>v*.5),linear:Float32Array.from(surface.linear,v=>v*.5),...(surface.calendarLinear?{calendarLinear:Float32Array.from(surface.calendarLinear,v=>v*.5)}:{})};
  const opacityChain=[];for(let el=canvas;el;el=el.parentElement){const cs=getComputedStyle(el);opacityChain.push({opacity:Number(cs.opacity),mixBlendMode:cs.mixBlendMode,visibility:cs.visibility,display:cs.display});}
  let restored=false,enteredPixelsRestored=false,error=null;
  function render(name,value){let linear=null;observer.originalCompose(value,(pixels,exposure)=>{linear=new Float64Array(pixels);return encode(pixels,exposure);});if(!linear)throw Error(name+' did not exercise the actual Moon encoder');variants[name]={png:canvas.toDataURL('image/png'),linearBase64:bytes64(linear),width:canvas.width,height:canvas.height};}
  try{
    // Fresh frame identities force the actual presenter to recompute each arm.
    observer.originalAdopt(surface);render('on',{...frame});render('repeat',{...frame});render('off',changed(stellarOff));render('challenge',changed(stellarChallenge));
    observer.originalAdopt(weakened);render('transparentOff',changed(stellarOff));render('transparentChallenge',changed(stellarChallenge));
  }catch(e){error=String(e.message);}
  finally{
    try{observer.originalAdopt(surface);render('restore',frame);restored=true;}catch(e){error=(error?error+'; ':'')+'presenter restore failed: '+e.message;}
    // Preserve the entered symptom. Recomputed replay pixels are only a control;
    // they must never replace a pixel which was present before the assay.
    try{
      if(canvas.width!==enteredWidth)canvas.width=enteredWidth;if(canvas.height!==enteredHeight)canvas.height=enteredHeight;
      if(canvas.setAttribute&&canvas.getAttribute){if(enteredStyle===null)canvas.removeAttribute('style');else canvas.setAttribute('style',enteredStyle);}
      else if(canvas.style){for(const key of Object.keys(canvas.style))if(!(key in enteredStyle))delete canvas.style[key];Object.assign(canvas.style,enteredStyle);}
      if(enteredParent&&typeof enteredParent.insertBefore==='function'&&(canvas.parentNode!==enteredParent||canvas.nextSibling!==enteredNext))enteredParent.insertBefore(canvas,enteredNext?.parentNode===enteredParent?enteredNext:null);
      enteredImage.data.set(enteredBytes);ctx.putImageData(enteredImage,0,0);
      const actual=ctx.getImageData(0,0,enteredWidth,enteredHeight).data;enteredPixelsRestored=actual.length===enteredBytes.length&&actual.every((value,index)=>value===enteredBytes[index]);
      if(!enteredPixelsRestored)throw Error('entered canvas bytes differ after restoration');
    }catch(e){error=(error?error+'; ':'')+'entered canvas restoration failed: '+e.message;}
  }
  return{available:!error,reason:error,source:'actual-moon-presenter',nativeNow:start,finishedAt:performance.now(),owner:nativeOwner,sourceUtcMs:frame.utcMs??frame.job?.observer?.utcMs??null,sourceIdentity:frame.native?.identity??frame.job?.native?.identity??null,surfaceIdentity:surface.identity,geometry,numerical,presented,opacityChain,input:{stellarSeparated:true,coverageMutant:true,challengeApplied:true,challengeLinear:1/raster.effectiveExposure,challengeShape:'uniform stellar field over the full physics raster',coverageGain:.5,restored,enteredPixelsRestored,compositeOpaque:opacityChain.every(s=>s.opacity===1&&s.mixBlendMode==='normal'&&s.visibility==='visible'&&s.display!=='none')},variants};
}
function decodeMoonProbe(probe,{onObservation=null}={}){
  const frames={nativeNow:probe.nativeNow,source:probe.source,input:probe.input,numerical:probe.numerical,moon:probe.geometry,linear:{}};
  const protocol=A.observationProtocol({onFailure:()=>onObservation?.(frames)});
  protocol.unit('entered',()=>{if(!probe.presented?.png)throw Error('missing entered Moon pixels');return A.decodePng(Buffer.from(probe.presented.png.split(',')[1],'base64'));},value=>{frames.presented=value;return null;});
  for(const name of ['on','repeat','off','challenge','transparentOff','transparentChallenge','restore']){
    protocol.unit(name+'/encoded',()=>{const value=probe.variants?.[name];if(!value?.png)throw Error('missing Moon encoded arm '+name);return A.decodePng(Buffer.from(value.png.split(',')[1],'base64'));},value=>{frames[name]=value;return A.observeMoonFailures(frames,{moon:probe.geometry});});
    protocol.unit(name+'/linear',()=>{const value=probe.variants?.[name];if(!value?.linearBase64)throw Error('missing Moon linear arm '+name);const bytes=Buffer.from(value.linearBase64,'base64');if(!frames[name]||bytes.length!==frames[name].width*frames[name].height*3*8)throw Error('Moon linear observation shape mismatch '+name);const aligned=Uint8Array.from(bytes);return new Float64Array(aligned.buffer);},value=>{frames.linear[name]=value;return null;});
  }
  return Object.assign(frames,protocol.summary());
}
function archiveMoonProbe(outputDir,stem,probe,{recordRows=null}={}){
  const protocol=A.observationProtocol({onFailure:f=>recordRows?.([{id:'S1-07',verdict:'FAIL',reason:f.reason,evidence:[]}])}),record={...probe,variants:{}};
  const frames=decodeMoonProbe(probe,{onObservation:frame=>protocol.observe('decoded-arm',A.observeMoonFailures(frame,{moon:probe.geometry}))});protocol.observe('decode',frames);
  const save=(suffix,bytes)=>protocol.unit('persist/'+suffix,()=>saveArtifact(outputDir,stem+suffix,bytes));
  if(probe.presented){const {png,...meta}=probe.presented;record.presented={...meta,image:save('-entered.png',Buffer.from(png.split(',')[1],'base64'))};}
  if(probe.numerical)protocol.unit('coverage-encoding',()=>{const {coverageBase64,...inputs}=probe.numerical,coverage=Buffer.from(coverageBase64,'base64');return{inputs,bytes:A.encodePng({width:inputs.size,height:inputs.size,data:new Uint8Array(coverage)})};},({inputs,bytes})=>{record.numerical={...inputs,coverage:save('-coverage-f32.png',bytes),encoding:'lossless PNG RGBA bytes are little-endian IEEE754 binary32 source coverage; not a colour image'};return null;});
  for(const [name,value]of Object.entries(probe.variants||{}))protocol.unit(name+'/encoding',()=>({png:Buffer.from(value.png.split(',')[1],'base64'),linear:Buffer.from(value.linearBase64,'base64')}),({png,linear})=>{
    record.variants[name]={image:save('-'+name+'.png',png),linear:save('-'+name+'.f64',linear),width:value.width,height:value.height,encoding:'little-endian IEEE754 binary64 RGB; native encoder input'};return null;
  });
  if(protocol.completionErrors.length){record.available=false;record.reason=[probe.reason,...protocol.completionErrors.map(e=>e.message)].filter(Boolean).join('; ');}
  record.binding=save('.json',Buffer.from(A.canonicalJSON(record)+'\n'));
  return{record,frames,...protocol.summary({complete:!!record.binding,limited:true}),scope:'Archive custody only. Complete persistence has no browser acceptance authority; an already observed FAIL survives later write failures.'};
}

function positionCalibration(outputDir,stem,kind,options,onCalibration){
  const calibration=A.calibratePositionFit(kind,options),pending={};
  calibration.cases=calibration.cases.map(({image,...measurement},index)=>{const name=stem+'-'+kind+'-calibration-'+String(index).padStart(2,'0')+'.png',bytes=A.encodePng(image);pending[name]=bytes;return{...measurement,artifact:{path:name,bytes:bytes.length,sha256:A.sha256(bytes)}};});
  Object.defineProperty(calibration,'_acquired',{value:pending,configurable:true});
  const observed=onCalibration?.(calibration);if(observed?.then)throw Error('calibration adjudication must be synchronous');
  for(const [name,bytes]of Object.entries(pending))saveArtifact(outputDir,name,bytes);
  delete calibration._acquired;return calibration;
}
async function collectS1Registration({subject,outputDir,stem='registration',meta={},signal,moonFrameCount=60,requiredFeatures=['sun','horizon'],stage='refined',recordRows=null,onRegistration=null}){
  const C=require('./r003b_s1_compare.cjs'),observation=observationBoundary({recordRows,requiredRows:['S1-07']}),features={};let capture,host,raw,layer,dpr;
  const publishFeatures=()=>{const observed=onRegistration?.({schema:'r003b-s1-registration/1',identity:subject.identity,meta:capture.meta,capture,features,requiredFeatures});if(observed?.then)throw Error('registration adjudication must be synchronous');};
  function observeCapture(value){
    capture=value;const active=stage==='refined'?'refined':'preview';layer=capture.before.layers[active];dpr=capture.before.dpr;
    const moonlight=capture.before.qa?.moonTruth?.moonlightOpacity;if(meta.moonPhase==='new'&&Number.isFinite(moonlight)&&moonlight!==0)observation.fail('S1-07','Acquired new-Moon truth grants nonzero moonlight',[],{moonlightOpacity:moonlight});
    for(const n of ['body','halo']){const p=capture.before.features[n];features[n]=p?{...p,valid:p.opacity>0}:{valid:false,reason:'not visible'};}publishFeatures();
    host=C.loadImage(outputDir,capture);raw=C.loadImage(outputDir,capture,active);
    if(requiredFeatures.includes('sun')){
      const b=features.body,rx=(b.x-layer.hostRect[0])*raw.width/layer.hostRect[2],ry=(b.y-layer.hostRect[1])*raw.height/layer.hostRect[3],box=[Math.max(0,Math.floor(rx-55)),Math.max(0,Math.floor(ry-60)),Math.min(110,raw.width-Math.max(0,Math.floor(rx-55))),Math.min(120,raw.height-Math.max(0,Math.floor(ry-60)))],fit=A.fitGaussianPeak(raw,{box});
      features.sun={...hostFeature(fit,layer,raw),domain:'sky-canvas',layer:active};publishFeatures();
      if(fit.valid)positionCalibration(outputDir,stem,'sun',{image:raw,box,nominal:{x:fit.x,y:fit.y},scaleCss:{x:layer.hostRect[2]/raw.width,y:layer.hostRect[3]/raw.height}},cal=>{features.sun.calibration=cal;publishFeatures();});
    }
    const hz=capture.before.features.horizon;
    if(requiredFeatures.includes('horizon')&&hz){
      const x=Math.max(0,Math.floor(hz.rect[0]*dpr)),y=Math.max(0,Math.floor((hz.y-4)*dpr)),box=[x,y,Math.min(host.width-x,Math.ceil(hz.rect[2]*dpr)),Math.min(host.height-y,Math.ceil(9*dpr))],fit=A.fitHorizon(host,{box});
      features.horizon={...fit,x:hz.x,y:fit.y/dpr,domain:'dom-reference',referenceRect:hz.rect,source:'.arc .horizon',canvasHorizon:'unresolved: this dashed DOM row is not an atmospheric raster feature'};publishFeatures();
      if(fit.valid)positionCalibration(outputDir,stem,'horizon',{image:host,box,nominal:{x:hz.x*dpr,y:fit.y},scaleCss:{x:1/dpr,y:1/dpr}},cal=>{features.horizon.calibration=cal;publishFeatures();});
    }
    const moon=capture.before.features.moon;
    if(requiredFeatures.includes('moon')&&moon?.active){
      const m={cx:moon.cx*dpr,cy:moon.cy*dpr,r:moon.r*dpr},fit=A.fitMoonLimb(host,m);features.moon={...fit,domain:capture.before.layers.moon?.visibility==='visible'?'moon-canvas':'unresolved-moon-owner',layer:'moon'};
      if(fit.valid){features.moon.x/=dpr;features.moon.y/=dpr;features.moon.r/=dpr;}publishFeatures();
      if(fit.valid)positionCalibration(outputDir,stem,'moon',{image:host,nominal:{x:m.cx,y:m.cy,r:m.r},scaleCss:{x:1/dpr,y:1/dpr}},cal=>{features.moon.calibration=cal;publishFeatures();});
    }

  }
  await waitForStage(subject,stage,{signal});await captureStable({subject,outputDir,stem:stem+'-still',meta,stage,signal,onCapture:observeCapture});
  const moon=capture.before.features.moon;let moonPixels=null,plantedStar=null;
  if(requiredFeatures.includes('moon')&&moon?.active){const m={cx:moon.cx*dpr,cy:moon.cy*dpr,r:moon.r*dpr},frameRecords=[],images=[],opacityFrames=[],opacityRecords=[],opacityErrors=[];
    for(let i=0;i<moonFrameCount;i++){
      abort(signal);await subject.frame.evaluate(()=>new Promise(r=>requestAnimationFrame(r)));
      const frame=await captureRecord({subject,outputDir,stem:stem+'-moon-'+String(i).padStart(3,'0'),meta,stage,signal});frameRecords.push(frame);images.push(A.decodePng(A.verifyArtifact(outputDir,frame.artifacts.host)));
      try{
        const probe=await subject.frame.evaluate(probeMoonContribution),expected=stage==='refined'?frame.before.refined?.displayed?.identity:frame.before.preview?.native?.identity;
        probe.identity=subject.identity;probe.meta=frame.meta;probe.normalCapture=frame.artifacts.host;probe.normalMoonCapture=frame.artifacts.moon;probe.normalBinding=frame.binding;probe.synchronized=frame.synchronized&&probe.owner===stage&&!!expected&&probe.sourceIdentity===expected&&probe.sourceUtcMs===frame.before.renderedClock;
        const decoded=decodeMoonProbe(probe,{onObservation:partial=>{
          if(!probe.synchronized)return;const measured=A.observeMoonFailures(partial,{moon:probe.geometry});
          if(measured.verdict==='FAIL')observation.record([{id:'S1-07',verdict:'FAIL',reason:'Acquired actual stellar contribution in Moon frame '+i,evidence:[],detail:measured}]);
        }});
        if(probe.synchronized){
          decoded.normal=C.loadImage(outputDir,frame,'moon');
          if(probe.available){const complete=A.moonContribution([decoded],{moon:probe.geometry,minimumFrames:1});if(complete.verdict==='FAIL')observation.record([{id:'S1-07',verdict:'FAIL',reason:'Acquired stellar contribution or failed opaque-disc challenge in Moon frame '+i,evidence:[],detail:complete}]);}
        }
        const archived=archiveMoonProbe(outputDir,stem+'-opacity-'+String(i).padStart(3,'0'),probe,{recordRows});opacityRecords.push(archived.record);
        if(archived.completionErrors.length){const reason=archived.completionErrors.map(e=>e.message).join('; ');opacityErrors.push({index:i,reason});saveJSON(outputDir,stem+'-opacity-'+String(i).padStart(3,'0')+'-failure.json',{identity:subject.identity,meta,reason});}
        if(!probe.available||!probe.synchronized)opacityErrors.push({index:i,reason:probe.reason||'presenter publication did not match the archived normal frame'});
        else if(archived.complete){archived.frames.moon=probe.geometry;archived.frames.normal=decoded.normal;opacityFrames.push(archived.frames);}
      }catch(error){opacityErrors.push({index:i,reason:String(error.message)});saveJSON(outputDir,stem+'-opacity-'+String(i).padStart(3,'0')+'-failure.json',{identity:subject.identity,meta,reason:String(error.message)});}
    }
    const detected=A.starThroughDisc(images,{moon:m,threshold:8});const seeded=images.map(im=>({...im,data:new Uint8Array(im.data)}));const x=Math.max(0,Math.min(host.width-1,Math.round(m.cx))),y=Math.max(0,Math.min(host.height-1,Math.round(m.cy)));seeded[29].data.set([255,255,255,255],(y*host.width+x)*4);const control=A.starThroughDisc(seeded,{moon:m,threshold:8});if(!control.suspects.some(p=>p.x===x&&p.y===y))observation.fail('S1-07','Acquired planted-star discriminator was not rejected');const plantedArtifact=saveArtifact(outputDir,stem+'-planted-star.png',A.encodePng(seeded[29]));moonPixels={...detected,complete:frameRecords.length>=60&&frameRecords.every(r=>r.before.stage===stage&&r.after.stage===stage),frameRecords,moon:m,opacity:{records:opacityRecords,errors:opacityErrors,measurement:opacityFrames.length>=60?A.moonContribution(opacityFrames,{moon:opacityFrames[0].moon}):{verdict:'INCONCLUSIVE',reason:'fewer than60 complete actual paired stellar/opacity observations'}}};plantedStar={x,y,frame:29,detected:control.suspects.some(p=>p.x===x&&p.y===y),artifact:plantedArtifact,seriesArtifacts:frameRecords.map((r,index)=>index===29?plantedArtifact:r.artifacts.host),threshold:8};
  }
  const result={schema:'r003b-s1-registration/1',identity:subject.identity,meta:capture.meta,capture,features,requiredFeatures,moonPixels,plantedStar};saveJSON(outputDir,stem+'.json',result);return result;
}
async function collectRegistrationMutant({subject,outputDir,stem='offset3',meta={},signal,reference,recordRows=null}){
  if(!reference?.capture)throw Error('registration discriminator requires the reference capture');
  const C=require('./r003b_s1_compare.cjs'),observation=observationBoundary({recordRows,requiredRows:['S1-07']}),base=reference.capture,stage=base.meta.stage,active=stage==='refined'?'refined':'preview';
  C.validateCaptureBinding(outputDir,base);
  return withCss(subject,VARIANTS.offset3,async()=>{
    let result;
    await captureStable({subject,outputDir,stem,meta:{...meta,variant:'offset3'},stage,signal,onCapture:capture=>{
      C.validateCaptureBinding(outputDir,capture,base);
      const before=base.before.layers[active].hostRect,after=capture.before.layers[active].hostRect,dx=after[0]-before[0],dy=after[1]-before[1];
      if(Number.isFinite(dx)&&Number.isFinite(dy)&&!(Math.abs(dx-3)<.05&&Math.abs(dy)<.05))observation.fail('S1-07','Acquired3px discriminator rectangle did not move by its required offset',[],{dx,dy});
      const b=C.loadImage(outputDir,base),n=C.loadImage(outputDir,capture);
      let changedPixels=0,max=0;for(let i=0;i<b.width*b.height;i++){let delta=0;for(let k=0;k<3;k++)delta=Math.max(delta,Math.abs(b.data[i*4+k]-n.data[i*4+k]));if(delta)changedPixels++;max=Math.max(max,delta);}
      const raster=reference.features.sun,fittedSunDelta=raster?.valid?{x:dx,y:dy,method:'same fitted raw peak through observed mutated canvas rectangle'}:null;
      result={schema:'r003b-s1-registration-mutant/1',mutation:'3px sky-canvas offset',capture,reference:base.artifacts.host,observedRectDelta:{x:dx,y:dy},changedPixels,maxCodeDelta:max,fittedSunDelta,detected:Math.abs(dx-3)<.05&&Math.abs(dy)<.05&&changedPixels>0};
      if(!result.detected)observation.fail('S1-07','Acquired3px canvas-offset discriminator was not rejected',[],{observedRectDelta:result.observedRectDelta,changedPixels});
    }});
    saveJSON(outputDir,stem+'-measurement.json',result);return result;
  });
}

module.exports={observationBoundary,saveJSON,saveArtifact,initObservation,stateRead,captureRecord,captureStable,waitForStage,withCss,VARIANTS,captureSeries,performanceSample,probeMoonContribution,decodeMoonProbe,archiveMoonProbe,collectS1Registration,collectRegistrationMutant};
