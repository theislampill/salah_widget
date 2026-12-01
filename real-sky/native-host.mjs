import {nativeJob,nativeIdentity,nativeResultCurrent,nativeCalendarComposite,nativeDiscMask,nativeDisplayLeaseCurrent,nativeDisplayWeatherSame,nativeEaseAtmosphere,nativeSkyEaseAllowed,nativeSkyEase,NATIVE_SKY_EASE_MS,NATIVE_DISPLAY_LEASE_MS} from './native-contract.mjs';
import {requireNativeWorker} from './native-worker-policy.mjs';
import {ReferenceRenderClient} from './core/src/reference-worker-client.mjs';
import {NativeSkyLifecycle} from './native-lifecycle.mjs';
import {nativeEncodingThresholds} from './native-encoding.mjs';
import {nativeAtmosphereFields,nativeSkyPresentation} from './native-preview.mjs';
import {NativeForegroundCapture,NativeSolarMaskPublication,nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation,nativeBlendGasLinear} from './native-composition.mjs';
import {NativeScintillationLayer,NativeScintillationDriver} from './native-scintillation.mjs';
import {physicalSkyState} from './core/src/sky-state.mjs';
// Exact acceleration of the existing native encoder. Buckets bound a search
// among its oracle-derived binary64 transition values; they never approximate
// an output or interpolate a value. Only immutable table geometry is retained.
let nativeDisplayEncodeCache=null;
export function encodeNativeDisplay(linear,exposure=12){
 const bytes=new Uint8ClampedArray(linear.length/3*4);
 return encodeNativeDisplayInto(linear,exposure,bytes);
}
// The destination remains private until composition passes its currentness
// fence. Encoding a joined prefix and raw tail avoids disposable RGBA copies.
export function encodeNativeDisplayInto(linear,exposure,bytes,offset=0){
 if(!Number.isFinite(exposure)||exposure<0||exposure>100000)throw new RangeError('Invalid native display exposure');
 if(linear.length%3)throw new RangeError('RGB buffer required');
 if(!(bytes instanceof Uint8ClampedArray)||!Number.isSafeInteger(offset)||offset<0||offset%4||offset+linear.length/3*4>bytes.length)throw new RangeError('Invalid native display destination');
 if(!nativeDisplayEncodeCache){
  const edges=nativeEncodingThresholds(),bins=8192,scale=bins/edges[255],low=new Uint8Array(bins),high=new Uint16Array(bins);
  let lo=0,hi=1;
  for(let b=0;b<bins;b++){
   while(lo<255&&Math.floor(edges[lo+1]*scale)<b)lo++;
   hi=Math.max(hi,lo+1);
   while(hi<256&&Math.floor(edges[hi]*scale)<=b)hi++;
   low[b]=lo;high[b]=hi;
  }
  // This helper belongs to the immutable table, not each foreground repaint.
  const code=(y,previous)=>{if(y>=edges[previous]&&(previous===255||y<edges[previous+1]))return previous;if(y>=edges[255])return 255;const b=Math.min(low.length-1,Math.floor(y*scale));let lo=low[b],hi=high[b];while(hi-lo>1){const middle=(lo+hi)>>>1;if(y<edges[middle])hi=middle;else lo=middle;}return lo;};
  nativeDisplayEncodeCache={edges,scale,low,high,code};
 }
 const {code}=nativeDisplayEncodeCache;
 // Reuse only an exact oracle interval from this call's preceding pixel.
 // Exposure, input validity and every sharp transition still reach the same
 // code search. No physical value or prior frame is retained here.
 let previousR=0,previousG=0,previousB=0;
 for(let i=0,j=offset;i<linear.length;i+=3,j+=4){
  const r=linear[i],g=linear[i+1],b=linear[i+2];
  if(!Number.isFinite(r)||!Number.isFinite(g)||!Number.isFinite(b))throw new RangeError('Nonfinite native frame channel');
  bytes[j]=previousR=code(exposure*Math.max(0,r),previousR);
  bytes[j+1]=previousG=g===r?bytes[j]:code(exposure*Math.max(0,g),previousG);
  bytes[j+2]=previousB=b===r?bytes[j]:b===g?bytes[j+1]:code(exposure*Math.max(0,b),previousB);
  bytes[j+3]=255;
 }
 return bytes;
}

/** R0035: exact recomposition of chosen refined pixels with each pixel's
 * stellar light scaled by a gain. Leading rows repeat nativeCalendarRegion and
 * nativeForeground with the SAME captured cloud/Moon bytes and calendar mask;
 * the tail repeats the raw-frame encode. Gain 1 reproduces the displayed bytes
 * exactly. Inside the opaque calendar disc (mask 0) the stellar term is zero,
 * so no gain can put star light there. Atmosphere/diffuse are never scaled. */
export function nativeRefinedScintillationPixels(raster,{mask=null,rows=raster.height,cloudRGBA,moonRGBA}={}){
 const sky=raster.skyBackgroundLinear??raster.backgroundLinear,diffuse=raster.diffusePhysicalLinear,stellar=raster.stellarLinear,raw=raster.linear,E=raster.effectiveExposure,split=raster.width*rows;
 if(!stellar||!sky||!raw||raw.length!==raster.width*raster.height*3||mask&&mask.length!==split||cloudRGBA?.length!==split*4||moonRGBA?.length!==split*4)throw new RangeError('Refined scintillation inputs');
 return (indices,gains)=>{
  const n=indices.length,out=new Uint8ClampedArray(n*4);let head=0;
  for(let j=0;j<n;j++)if(indices[j]<split)head++;
  const base=new Float64Array(head*3),gas=new Float64Array(head*3),cloud=new Uint8ClampedArray(head*4),moon=new Uint8ClampedArray(head*4),tail=new Float64Array((n-head)*3),headAt=new Int32Array(head),tailAt=new Int32Array(n-head);
  let h=0,t=0;
  for(let j=0;j<n;j++){
   const p=indices[j],g=gains[j];if(!Number.isFinite(g)||g<0)throw new RangeError('Scintillation gain');
   if(p<split){const m=mask?mask[p]:1;for(let k=0;k<3;k++){const i=3*p+k;base[3*h+k]=sky[i]+(stellar[i]*g+(diffuse?.[i]??0))*m;gas[3*h+k]=sky[i];}
    for(let k=0;k<4;k++){cloud[4*h+k]=cloudRGBA[4*p+k];moon[4*h+k]=moonRGBA[4*p+k];}headAt[h++]=j;}
   else{for(let k=0;k<3;k++){const i=3*p+k;tail[3*t+k]=raw[i]+(g-1)*stellar[i];}tailAt[t++]=j;}
  }
  const headBytes=head?encodeNativeDisplay(nativeForeground(base,{cloudRGBA:cloud,moonRGBA:moon,atmosphereLinear:gas,exposure:E}).linear,E):null,tailBytes=t?encodeNativeDisplay(tail,E):null;
  for(let i=0;i<head;i++)out.set(headBytes.subarray(4*i,4*i+4),4*headAt[i]);
  for(let i=0;i<t;i++)out.set(tailBytes.subarray(4*i,4*i+4),4*tailAt[i]);
  return out;
 };
}

// Solar obstruction depends on captured alpha only. Existing owned capture
// arrays provide its exact previous input; no radiance or weather is cached.
export function sameNativeCloudAlpha(a,b){
 if(!(a instanceof Uint8ClampedArray)||!(b instanceof Uint8ClampedArray)||a.length!==b.length||a.length%4)return false;
 for(let i=3;i<a.length;i+=4)if(a[i]!==b[i])return false;
 return true;
}

/** DOM ownership adapter; native PBR/calendar/weather remain native source code. */
export function startNativeSky(pack,workerSource,physical){
 // Declared replacement policy (R0021, owner decision 2026-11-11): dispose-then-
 // construct. The predecessor retires first; predecessor retention is NOT
 // supported, so a failed candidate leaves no refined owner and the preview
 // remains the presented fallback.
 window.SalahRealSky?.dispose();
 const host=window.SalahNativeSkyHost,card=document.querySelector('.c');if(!host||!card)throw new Error('Native host/card missing');
 // Construction custody: every acquisition registers its release when acquired.
 // A constructor throw unwinds exactly this candidate's resources in reverse
 // order and rethrows the primary cause; disposal runs the same releases.
 const owned=[],own=release=>{owned.push(release);};
 function release(){let failure=null;while(owned.length){try{owned.pop()();}catch(error){failure??=error;}}return failure;}
 let instance=null;
 try{
 const canvas=document.createElement('canvas');canvas.className='real-sky-canvas';canvas.width=325;canvas.height=530;canvas.setAttribute('aria-hidden','true');
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('Canvas 2D unavailable');
 card.prepend(canvas);own(()=>canvas.remove());
 const badge=document.createElement('span');badge.className='real-sky-status';own(()=>badge.remove());badge.setAttribute('role','status');card.append(badge);
 const foreground=physical?new NativeForegroundCapture(canvas):null;
 const solarPublication=physical?new NativeSolarMaskPublication():null;own(()=>solarPublication?.dispose());
 const status={checkpoint:physical?'9':'8.1',workerFailurePolicy:'retain only a current displayed sky; never synchronous physical rendering on the prayer UI thread',status:'loading',renders:0,presentationDraws:0,presentationSkips:0,presentationRejections:0,presentationUtcMs:null,rejections:0,errors:[],physical,dprPolicy:'325×530 physics raster at DPR 1; browser scales canvas; no high-DPR certification',last:null};
 let client,lifecycle,frame=null,job=null,pendingJob=null,disposed=false,paintedFrame=null,paintedJob=null,previousPresentation=null,previousSolarMask=null,previousMoonBottom=0,lastCompose=-Infinity,animationId=null,repaintFull=false,scintillationDriver=null,workerUrl=null,lease=null,transition=null,previousSolarResource=null;
 let sampledStars=null;
 function publish(){const preview=window.SalahSkyPreview?.state.status==='ready';badge.textContent=status.status==='ready'?(status.last?.diffuseAsset?.mode==='cp6-fallback'?'Diffuse unavailable — CP6 sky':status.last?.diffuseState?.exposureComplete===false?'Diffuse support incomplete':''):status.availability?.reason==='rate-throughput'?`${preview?'Sky preview · r':'R'}efinement unavailable at ${status.availability.rate}×`:status.availability?.reason==='target-churn'?`${preview?'Sky preview · r':'R'}efinement unavailable while ${status.availability.inputs?.length===1&&status.availability.inputs[0]==='weather'?'weather keeps':'sky inputs keep'} changing`:preview?'Sky preview · refining…':status.status==='loading'?'Real sky loading…':status.status==='pending'?'Real sky updating…':'Real sky unavailable';badge.title=status.errors.at(-1)??'Optional astronomy; prayer readiness is independent. A current preview is distinct from registered diffuse refinement.';canvas.dataset.status=status.status;}
 function clear(reason='invalidated',offerPair=false){
  // R002F-A2: a withdrawn display lease hands its last committed cloud capture, its decoded mask and its
  // displayed gas to the preview, which may present its own CURRENT frame over them while its mask decodes
  // and ease from that gas. Display only: the preview applies its own currentness fences and bounds.
  const state=snapshot();
  const handoff=(lease||state.paused||offerPair)&&card.classList.contains('real-sky-composed')&&paintedFrame&&previousPresentation&&previousSolarResource?{job:paintedJob,paused:state.paused,cloudRGBA:previousPresentation.cloudRGBA,mask:previousSolarMask,resource:previousSolarResource,...displayedOptics(),exposure:paintedFrame.raster.effectiveExposure,
   gas:encodeNativeDisplay(paintedFrame.raster.skyBackgroundLinear??paintedFrame.raster.backgroundLinear,paintedFrame.raster.effectiveExposure)}:null;
  lease=null;transition=null;status.lease=null;
  // Releasing a composed layer can expose the raw native cloud canvas.
  if(!state.presentationDeferred)window.SalahNativeSkyHost.reconcileClouds();
  solarPublication?.cancel();
  pendingJob=null;
  const preview=window.SalahSkyPreview,previewCurrent=!!preview?.frame?.current?.(),previewOwnsDetail=previewCurrent&&window.SalahMoonDetail?.state?.skyOwner==='atmospheric-preview';
  if(card.classList.contains('real-sky-composed'))card.style.removeProperty('--native-sun-cloud-mask');
  if(!previewOwnsDetail)window.SalahMoonDetail?.clear();
  card.classList.remove('real-sky-composed');
  // A withdrawn refinement must not expose an expired preview whose ready flag
  // also hides the independently current SVG Moon until the next native paint.
  if(!previewCurrent&&!preview?.leasable?.())preview?.clear(reason);
  frame=null;job=null;status.last=null;paintedFrame=null;paintedJob=null;status.presentationUtcMs=null;status.displayed=null;previousPresentation=null;previousSolarMask=null;previousSolarResource=null;sampledStars=null;previousMoonBottom=0;ctx.clearRect(0,0,325,530);canvas.style.visibility='hidden';status.status='pending';status.reason=reason;
  // Live withdrawal requests the preview handoff now. An unchanged decoded mask
  // can publish in this turn; changed masks still await decode under the preview
  // owner's target, age and publication-headroom checks. An instance retiring
  // for asset suspension/final teardown initiates no new preview publication;
  // its resource cleanup is unchanged (R0021 routed retirement finding).
  if(handoff&&status.retirement?.previewHandoff!==false)preview?.hold?.(handoff);
  if(status.retirement?.previewHandoff!==false&&!previewOwnsDetail&&!state.presentationDeferred)preview?.update?.();
  publish();
 }
 // Identity/age fences do not consume decorative solar geometry. Measure the
 // presented body only for an accepted atmospheric display, not every guard.
 function snapshot(){return host.capture(false);}
 function calendarGeometry(rows=530){
  if(window.SalahMoonRuntime?.detailEnabled)return {key:'separate-device-resolution-moon',mask:()=>null};
  const disc=document.querySelector('.moon-mask-disc'),matrix=disc?.getScreenCTM();
  if(!matrix||!disc.classList.contains('mask-on')||+getComputedStyle(disc).opacity===0)return {key:null,mask:()=>null};
  const r=canvas.getBoundingClientRect(),{a,b,c,d,e,f}=matrix,m={a,b,c,d,e,f},radius=Number(disc.getAttribute('r'));
  const rect={left:r.left,top:r.top,width:r.width,height:r.height*rows/530};
  return {key:JSON.stringify([rows,rect,a,b,c,d,e,f,radius]),mask:()=>nativeDiscMask(325,rows,rect,m,radius)};
 }
 function compositionFailed(e,acceptedFrame,acceptedJob){
   if(disposed||frame!==acceptedFrame||job!==acceptedJob)return;
   // Retention remains bounded by the ORIGINAL displayed job, not this failed
   // preparation. A target/clock/visibility change must still withdraw it.
   if(paintedJob&&presentable(paintedJob)&&(!foreground||window.SalahNativeSkyHost.cloudsCurrent(previousPresentation?.cloudAuthority))){
    status.presentationRejections++;status.lastPresentationError=String(e?.message??e);if(status.displayed)status.displayed={...status.displayed,retained:true,reason:status.lastPresentationError};lastCompose=performance.now();return;
   }
   failure(e);
 }
 function rejectComposition(error,capture){compositionFailed(error,capture.acceptedFrame,capture.acceptedJob);}
 // R002F-A2 display lease (docs/state-contracts/R002F.md section 10). A refined presentation superseded only
 // by weather stays displayable (never current) while the successor job runs; the lifecycle epoch, request
 // timing and every authority path are unchanged. presentable() = current OR covered by the lease.
 function presentable(candidate,state){
  const s=state??snapshot();
  return lifecycle.current(candidate,s)||!!(lease&&candidate&&candidate===lease.job&&nativeDisplayLeaseCurrent(lease,s,performance.now()));
 }
 function displayedOptics(){
  const visual=paintedFrame.nativeDisplay;
  return visual?{visualWeatherJob:visual.weatherJob,visualAtmosphere:visual.atmosphere}:
   {visualWeatherJob:paintedJob,visualAtmosphere:paintedJob.options.atmosphere};
 }
 function grantLease(reason){
  const state=snapshot(),now=performance.now();
  if(disposed||state.paused||!paintedJob||!paintedFrame||!previousPresentation||!card.classList.contains('real-sky-composed')||canvas.style.visibility!=='visible')return false;
  // A further weather move before the successor commits keeps the ORIGINAL grant time (no renewal by churn).
  const candidate={job:paintedJob,frame:paintedFrame,grantedAt:lease?.job===paintedJob?lease.grantedAt:now,reason,...displayedOptics()};
  if(!nativeDisplayLeaseCurrent(candidate,state,now))return false;
  // Interruption: the outgoing endpoint is what is on screen now (possibly a cross-fade frame), held still.
  lease=candidate;frame=paintedFrame;job=paintedJob;transition=null;sampledStars=null;
  status.lease={reason,grantedUtcMs:state.utcMs,leasedUtcMs:paintedJob.observer.utcMs,authority:'none (display only)'};
  return true;
 }
 // Prepare direct stars on the existing bright-catalogue path while gas is
 // held or eased. Time and projection are current; only extinction eases.
 function currentStars(state,atmosphere,changing){
  const key=[state.sceneIdentity,state.generation,Math.floor(state.utcMs/(changing?250:1000)),changing,
   changing?'easing':atmosphere.elevationM,changing?'easing':atmosphere.aerosolTau550].join('|');
  if(sampledStars?.key===key)return sampledStars;
  const starJob=nativeJob(state,true),physical=physicalSkyState(starJob.observer);
  const stars=window.SalahSkyPreview?.renderTransitionStars?.(starJob,physical,atmosphere)??
   window.SalahStarBootstrap?.render(starJob,physical,null,atmosphere);
  const n=325*530*3;
  return sampledStars={key,utcMs:starJob.observer.utcMs,linear:stars?.linear??new Float64Array(n),sources:stars?.sources??[],quality:stars?.diagnostics?.quality??null};
 }
 function shownFrame(now,state=snapshot()){
  if(frame&&transition?.target!==frame){
   if(lease&&frame!==lease.frame&&nativeSkyEaseAllowed(state)&&!nativeDisplayWeatherSame(lease.visualWeatherJob,job)){
    const r=lease.frame.raster;
    transition={target:frame,from:{gas:r.skyBackgroundLinear??r.backgroundLinear,exposure:r.effectiveExposure,diffuse:r.diffusePhysicalLinear},
     fromAtmosphere:lease.visualAtmosphere,fromWeatherJob:lease.visualWeatherJob,startedAt:null,holdUntil:job.native.weatherAccepted===false?lease.grantedAt+NATIVE_DISPLAY_LEASE_MS:-Infinity,cache:null};
   }
   else if(transition&&!lease){transition.target=frame;transition.cache=null;}
  }
  let t=transition?.target===frame?transition:null;
  const w=t?.startedAt===null?0:t?nativeSkyEase((now-t.startedAt)/NATIVE_SKY_EASE_MS):1;
  if(t&&w>=1){transition=t=null;status.transition=null;}
  const holding=lease&&frame===lease.frame;
  if(!t&&!holding)return frame;
  const atmosphere=holding?lease.visualAtmosphere:nativeEaseAtmosphere(t.fromAtmosphere,job.options.atmosphere,w);
  const stars=currentStars(state,atmosphere,!!t&&w>0),cache=t?t.cache:lease.starDisplay;
  if(cache?.w===w&&cache.stars===stars)return cache.frame;
  const r=frame.raster,to=r.skyBackgroundLinear??r.backgroundLinear;
  const end=r.effectiveExposure,start=t?.from.exposure??end,exposure=t?start+(end-start)*w:end;
  const gas=t?nativeBlendGasLinear(t.from.gas,start,to,end,w):to;
  const diffuse=t&&(t.from.diffuse||r.diffusePhysicalLinear)?new Float64Array(gas.length):r.diffusePhysicalLinear;
  const linear=new Float64Array(r.linear.length),background=r.backgroundLinear?new Float64Array(gas.length):gas;
  for(let i=0;i<gas.length;i++){
   if(t&&exposure!==end)gas[i]*=end/exposure;
   const currentDiffuse=r.diffusePhysicalLinear?.[i]??0;
   if(diffuse&&t)diffuse[i]=(t.from.diffuse?.[i]??0)*(1-w)+currentDiffuse*w;
   const d=gas[i]-to[i]+(diffuse?.[i]??0)-currentDiffuse;
   linear[i]=Math.max(0,r.linear[i]-r.stellarLinear[i]+d+stars.linear[i]);
   if(background!==gas)background[i]=Math.max(0,r.backgroundLinear[i]+d);
  }
  const weatherJob=holding?lease.visualWeatherJob:w===0?t.fromWeatherJob:null;
  const shown={...frame,sources:stars.sources,raster:{...r,linear,stellarLinear:stars.linear,skyBackgroundLinear:gas,backgroundLinear:background,diffusePhysicalLinear:diffuse,effectiveExposure:exposure},
   nativeTransition:{w,source:frame},nativeDisplay:{weatherJob,atmosphere,stellarUtcMs:stars.utcMs,stellarQuality:stars.quality}};
  const entry={w,stars,frame:shown};
  if(t){t.cache=entry;status.transition={w,startedAt:t.startedAt};}else lease.starDisplay=entry;
  return shown;
 }
 // Lease expired before the successor's own mask decoded: present the successor (current gas, stars, Moon)
 // with the last committed cloud capture and its already displayed mask, so the deck and the Sun mask stay
 // one matched pair; the pending decode then commits normally. Never the expired leased frame again.
 function lateCommit(state){
  if(!lease||!foreground||!frame||frame===lease.frame||!previousPresentation||!previousSolarMask||!lifecycle.current(job,state))return false;
  const keep=pendingJob,held={cloudRGBA:previousPresentation.cloudRGBA,mask:previousSolarMask,resource:previousSolarResource};
  try{
   const capture=buildComposition(shownFrame(performance.now()),performance.now(),held);lease=null;status.lease=null;
   const committed=publishComposition(held.mask,capture,held.resource);if(solarPublication.pending&&!pendingJob)pendingJob=keep;return committed;
  }catch{return false;}
 }
 function withdraw(reason,state){if(!lateCommit(state))clear(reason,true);}
 function publishComposition(solarMask,capture,resource){
  const {acceptedFrame,acceptedJob,image,bottom,rows,presentation,joined,started}=capture,shown=capture.shownFrame??acceptedFrame;
     if(!capture.late&&pendingJob===acceptedJob)pendingJob=null;
     // Decode completion owns only these captured bytes and this accepted job.
     // Never join old clouds to a newer mutable frame, or publish after a clear.
     if(disposed||frame!==acceptedFrame||job!==acceptedJob)return false;
     const accepted=snapshot();if(accepted.presentationDeferred)return false;
     if(!presentable(acceptedJob,accepted)){withdraw('superseded during mask decode',accepted);return false;}
     if(!window.SalahNativeSkyHost.cloudsCurrent(capture.cloudAuthority)){compose();return false;}
      // The detail owner needs the refined class for geometry, but its fallible
      // readback must finish before replacing the displayed background/identity.
      // Restore the previous owner in this same turn if the candidate fails.
      const wasComposed=card.classList.contains('real-sky-composed');card.classList.add('real-sky-composed');
      try{window.SalahMoonDetail?.compose(shown,encodeNativeDisplay);}
      catch(error){if(!wasComposed)card.classList.remove('real-sky-composed');throw error;}
      const published=snapshot();
      if(published.presentationDeferred||!presentable(acceptedJob,published)){clear('superseded during detail composition');return false;}
      // A detail read may consume enough wall time to revoke this cloud receipt.
      if(!window.SalahNativeSkyHost.cloudsCurrent(capture.cloudAuthority)){status.reason='superseded cloud capture during detail composition';compose();return false;}
     ctx.putImageData(image,0,0);card.style.setProperty('--native-sun-cloud-mask',solarMask);
     paintedFrame=shown;paintedJob=acceptedJob;status.presentationUtcMs=acceptedJob.observer.utcMs;previousMoonBottom=bottom;
     // R002F-A2: the successor's commit ends the lease; its first own-mask commit starts the ease clock.
     if(lease&&lease.job!==acceptedJob){lease=null;status.lease=null;}
     if(transition&&transition.target===acceptedFrame&&transition.startedAt===null)transition.startedAt=Math.max(performance.now(),transition.holdUntil);
     status.displayed={utcMs:acceptedJob.observer.utcMs,identity:acceptedJob.native.identity,exposure:shown.raster.effectiveExposure,presentation:acceptedFrame.raster.displayPresentation??null,retained:false};
     if(shown.nativeDisplay){status.displayed.stellarUtcMs=shown.nativeDisplay.stellarUtcMs;status.displayed.stellarQuality=shown.nativeDisplay.stellarQuality;}
     previousPresentation=presentation;previousSolarMask=solarMask;previousSolarResource=resource;status.presentationDraws++;
     status.last.composition={...joined.diagnostics,meanCloudAlpha:joined.diagnostics.meanCloudAlpha*rows/530,...capture.native,updatedRows:rows,totalRows:530};card.classList.add('real-sky-composed');
      canvas.style.visibility='visible';lastCompose=performance.now();
     status.last.composition.lastComposeMs=lastCompose-started;
     if(image.height===canvas.height)repaintFull=false;
     // R0035: modulate the new publication in this same turn (no base-star frame between modulated frames).
     scintillationDriver?.published({...snapshot(),overlay:card.classList.contains('settings-open')},lastCompose);
     return true;
 }
 function finishComposition(solarMask,capture,resource){
  // A decode resolves the cloud resource. If we kept composing over a pair,
  // use the decoded cloud bytes but join the current lunar and stellar state.
  const state=snapshot();
  if(capture.acceptedFrame===frame&&capture.acceptedJob===job&&!state.paused&&!state.presentationDeferred&&
     (lease||transition||status.last?.composition?.heldCloudCapture)&&host.cloudsCurrent(capture.cloudAuthority)){
   const authority=capture.cloudAuthority;
   const now=performance.now();
   capture=buildComposition(shownFrame(now,state),now,{mask:solarMask,cloudRGBA:capture.cloudRGBA});
   capture.cloudAuthority=capture.native.cloudAuthority=capture.presentation.cloudAuthority=authority;
   capture.late=false;delete capture.native.heldCloudCapture;
  }
  return publishComposition(solarMask,capture,resource);
 }
 function composeOverDisplayedPair(state){
  if(!previousPresentation||!previousSolarResource||!(lease||transition||status.last?.composition?.heldCloudCapture))return;
  const now=performance.now(),held={cloudRGBA:previousPresentation.cloudRGBA,mask:previousSolarMask};
  publishComposition(held.mask,buildComposition(shownFrame(now,state),now,held),previousSolarResource);
 }
 // Prepare one complete foreground update (validated before any visible write). `held` (late lease path
 // only) substitutes the last committed cloud capture and its displayed mask for the live capture.
 function buildComposition(shown,started,held=null){
    const acceptedFrame=frame,acceptedJob=job;
    // Full physical frames change only on worker acceptance. Native clouds/Moon
    // can move independently; repaint their entire old/new support, not all 530 rows.
    const bottom=foreground.bottom(),rows=nativeForegroundRows(530,bottom,previousMoonBottom);
    const capture=foreground.capture(rows),geometry=calendarGeometry(rows);
    // Cloud support ends above row 181 (mask .34), so a held capture zero-extends/truncates exactly.
    if(held){const clouds=new Uint8ClampedArray(capture.cloudRGBA.length);clouds.set(held.cloudRGBA.subarray(0,Math.min(held.cloudRGBA.length,clouds.length)));capture.cloudRGBA=clouds;capture.native={...capture.native,heldCloudCapture:true};}
    const presentation={frame:shown,rows,maskKey:geometry.key,cloudRGBA:capture.cloudRGBA,moonRGBA:capture.moonRGBA,cloudAuthority:capture.cloudAuthority};
    // Unlike the donor cloud-only guard, this also fences physical frame, PBR
    // bytes, native cutout geometry and old/new foreground support dimensions.
    if(!held&&!repaintFull&&sameNativePresentation(previousPresentation,presentation))return {skip:true,capture,presentation,started};
    const raster=shown.raster,base=nativeCalendarRegion(raster,geometry.mask(),rows);
    const joined=nativeForeground(base,{...capture,atmosphereLinear:(raster.skyBackgroundLinear??raster.backgroundLinear).subarray(0,base.length),exposure:raster.effectiveExposure});
    // Prepare/validate the entire update before touching the visible framebuffer.
    // A failed capture must not expose an uncomposed base (or partial cloud data).
    const full=paintedFrame!==shown||repaintFull,bytes=new Uint8ClampedArray(325*(full?530:rows)*4);
    encodeNativeDisplayInto(joined.linear,raster.effectiveExposure,bytes);
    const reuseSolarMask=previousSolarMask!==null&&previousPresentation?.rows===rows&&sameNativeCloudAlpha(previousPresentation.cloudRGBA,capture.cloudRGBA);
    const solarMask=held?held.mask:reuseSolarMask?previousSolarMask:foreground.prepareSolarMask(capture.cloudRGBA,rows);
    if(full){
     // Preserve validation of the overwritten raw prefix. Encode the untouched
     // tail directly after the joined region in the private final framebuffer.
     const raw=raster.linear,start=325*rows*3;
     if(raw.length!==325*530*3)throw new RangeError('Native frame dimensions');
     for(let i=0;i<start;i++)if(!Number.isFinite(raw[i]))throw new RangeError('Nonfinite native frame channel');
     encodeNativeDisplayInto(raw.subarray(start),raster.effectiveExposure,bytes,325*rows*4);
    }
    const image=new ImageData(bytes,325,full?530:rows);
    // Reuse this already-owned capture record, not a new callback or record on
    // every cached-mask repaint. It never enters previousPresentation.
    capture.acceptedFrame=acceptedFrame;capture.acceptedJob=acceptedJob;
    capture.image=image;capture.bottom=bottom;capture.rows=rows;
    capture.presentation=presentation;capture.joined=joined;capture.started=started;
    capture.shownFrame=shown;capture.solarMask=solarMask;capture.late=!!held;
    return capture;
 }
 function compose(){
  if(!frame||disposed)return;
  const acceptedFrame=frame,acceptedJob=job;

  try{
   const current=snapshot();if(current.presentationDeferred)return;
   if(!presentable(job,current)){withdraw('host target changed or expired',current);return;}
   if(paintedJob&&!presentable(paintedJob,current)){withdraw('displayed sky target changed or expired',current);return;}
   // R002F-A2: an accepted successor does not wait behind a pending repaint of the leased frame.
   if(pendingJob&&(!presentable(pendingJob,current)||(lease&&pendingJob===lease.job&&job!==lease.job))){solarPublication.cancel();pendingJob=null;}
   if(foreground)window.SalahNativeSkyHost.reconcileClouds();
   if(solarPublication?.pending&&!window.SalahNativeSkyHost.cloudsCurrent(solarPublication.pendingContext?.cloudAuthority)){solarPublication.cancel();pendingJob=null;}
   if(solarPublication?.pending){composeOverDisplayedPair(current);return;}
   const started=performance.now(),shown=shownFrame(started,current);
   if(foreground){
    const capture=buildComposition(shown,started);
    if(capture.skip){
     window.SalahMoonDetail?.compose(shown,encodeNativeDisplay);
     if(!window.SalahNativeSkyHost.cloudsCurrent(capture.capture.cloudAuthority)){compose();return;}
     status.presentationSkips++;lastCompose=performance.now();previousPresentation=capture.presentation;
     Object.assign(status.last.composition,capture.capture.native,{lastComposeMs:lastCompose-started});
     card.classList.add('real-sky-composed');canvas.style.visibility='visible';return;
    }
    pendingJob=acceptedJob;
    solarPublication.publish(capture.solarMask,finishComposition,rejectComposition,capture);
    if(solarPublication.pending)composeOverDisplayedPair(current);
    return;
   }else{
    const bytes=encodeNativeDisplay(nativeCalendarComposite(shown.raster,calendarGeometry().mask()),shown.raster.effectiveExposure);ctx.putImageData(new ImageData(bytes,325,530),0,0);
   }
   canvas.style.visibility='visible';window.SalahMoonDetail?.compose(shown,encodeNativeDisplay);lastCompose=performance.now();
   if(status.last.composition)status.last.composition.lastComposeMs=lastCompose-started;
  }catch(e){compositionFailed(e,acceptedFrame,acceptedJob);}
 }

 function accept(result,_id,request){
  const current=snapshot();if(!lifecycle.current(request,current)){status.rejections++;return;}
  if(result.status!=='ready'||!result.raster)throw new Error(result.error??'Native real sky unavailable');
  if(Number.isFinite(result.raster.physicalState?.sun?.altDeg)){
   // Twilight's solar-only shoulder needs the SAME spatial nodes as the raw
   // worker background, so removing solar cannot accidentally remove neutral
   // lunar/natural/local light through a differently interpolated decomposition.
   // The accepted L1 display needs that unchanged-grid lunar share in deep night;
   // original worker exposure/raw field and every acceptance fence stay intact.
   // R0034-A1: the same holds in daylight. The relocated solar aureole is
   // removed from this worker field; sampling it on any other lattice leaves a
   // bilinear crosshatch around the physical Sun (issue 101). Every altitude.
   const step=request.options.backgroundStepCss,grid=[Math.ceil(325/step),Math.ceil(530/step)];
   // Below -20 degrees the existing worker supplies the bit-identical H1 lunar
   // display along with its raw physical fields. Never recompute that complete
   // pass in this UI callback. Twilight/day retain their existing decomposition.
   if(result.raster.physicalState.sun.altDeg<-20){
    if(result.raster.nativeLunarDisplayPrepared!==true)throw new Error('Missing worker lunar display');
   }else{
    const all=nativeAtmosphereFields(result.raster.physicalState,result.raster.atmosphere,request.options.view,request.options.diffuse.residualNight,...grid);
    const fields={solarAerosolLinear:all.solarAerosolLinear,solarBackgroundLinear:all.solarBackgroundLinear,lunarBackgroundLinear:all.lunarBackgroundLinear,twilightDisplay:all.twilightDisplay};
    result={...result,raster:nativeSkyPresentation({...result.raster,...fields},request.options.view,host.capture().solarAnchor)};
   }
  }
  frame=result;job=request;status.status='ready';status.renders++;status.last={utcMs:result.utcMs,observer:result.observer,native:result.native,catalogue:result.catalogue,sources:result.sources,drawn:result.raster.drawn,detectableSources:result.raster.detectableSources,diffuseAsset:result.diffuseAsset,diffuseState:result.raster.diffuseState??null,physicalState:result.raster.physicalState,exposure:result.raster.effectiveExposure,atmosphere:result.raster.atmosphere,visibilityScope:physical?'CP7 contrast diagnostics are before native cloud foreground; final pixel/operator evidence is separate':'CP7 pre-native-overlay contrast diagnostic',weather:{scope:'values the accepted job consumed (R0034); other weather fields are not refined-sky inputs',accepted:request.native.weatherAccepted,source:request.native.weatherSource,temperatureC:request.observer.temperatureC,aerosolTau550:request.options.atmosphere.aerosolTau550},view:request.options.view,execution:result.execution,timings:result.timings,warnings:result.raster.modelWarnings};compose();publish();
 }
 function failure(e){
  if(disposed)return;const message=String(e?.message??e);
  // A replacement failure does not revoke the independently current displayed
  // job. Keep its matching pixels/mask while normal currentness fences and the
  // existing request loop govern withdrawal and recovery.
  if(paintedJob&&presentable(paintedJob)&&(!foreground||window.SalahNativeSkyHost.cloudsCurrent(previousPresentation?.cloudAuthority))){
   solarPublication?.cancel();pendingJob=null;frame=paintedFrame.nativeTransition?.source??paintedFrame;job=paintedJob;
   if(status.displayed)status.displayed={...status.displayed,retained:true,reason:message};
  }else clear('render failure');
  status.status='unavailable';if(status.errors.at(-1)!==message)status.errors.push(message);status.errors=status.errors.slice(-12);publish();
 }
 client=new ReferenceRenderClient(pack,{workerFactory:()=>{const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));workerUrl=url;own(()=>URL.revokeObjectURL(url));return new Worker(url);},fallbackFactory:requireNativeWorker,timeoutMs:15000});own(()=>client.dispose());
 lifecycle=new NativeSkyLifecycle({capture:snapshot,physical,execute:request=>client.run(request),onResult:accept,onInvalidate:(reason,detail)=>{if(!(detail?.weatherOnly&&grantLease(reason)))clear(reason,detail?.weatherOnly||reason==='native frame expired');},onError:failure,onAvailability:value=>{status.availability=value;if(value.status==='unavailable'&&!frame){status.status='unavailable';status.reason=value.reason;publish();}}});
 // A candidate that never registered was never presented: release its queue
 // without the presentation withdrawal, which reaches shared Moon/preview owners.
 own(()=>{lifecycle.hooks.onInvalidate=()=>{};lifecycle.dispose();});
 const request=(force=false)=>lifecycle.request(force);
 // R0035 presentation-rate scintillation (physical frames only). It follows the
 // composition owner: each published presentation is re-planned from the same
 // frame, rows, calendar mask and captured cloud/Moon bytes; an unchanged one
 // only re-evaluates gains. Optional owner: absent module, no producer. Any
 // failure withdraws the layer, records the reason and, if its bytes may remain,
 // forces a full recomposition; the refined sky, prayer and the sky owner continue.
 const scintillation=physical&&typeof NativeScintillationLayer==='function'?new NativeScintillationLayer('refined'):null;
 let scintillationMask=null,patchCanvas=null;
 scintillationDriver=scintillation&&typeof NativeScintillationDriver==='function'?new NativeScintillationDriver(scintillation,{
  displayed(){const shown=previousPresentation;return !frame||!paintedFrame||!shown||shown.frame!==paintedFrame||!card.classList.contains('real-sky-composed')?'no displayed refined presentation':null;},
  context(now){
   const shown=previousPresentation,geometry=calendarGeometry(shown.rows);
   if(geometry.key!==shown.maskKey)return null; // the next composition publishes the moved geometry (known limit: patches hold meanwhile)
   // The calendar mask is a pure function of its geometry key: reuse it while the key holds.
   if(scintillationMask?.key!==geometry.key)scintillationMask={key:geometry.key,mask:geometry.mask()};
   const mask=scintillationMask.mask;
   return {...scintillation.geometry(canvas,now),planKey:shown.maskKey??'none',sources:paintedFrame.sources??[],mask,maskRows:shown.rows,width:paintedFrame.raster.width,height:paintedFrame.raster.height,pixels:nativeRefinedScintillationPixels(paintedFrame.raster,{mask,rows:shown.rows,cloudRGBA:shown.cloudRGBA,moonRGBA:shown.moonRGBA}),put:(image,x,y,rects)=>{if(!patchCanvas||patchCanvas.width!==image.width||patchCanvas.height!==image.height){patchCanvas=document.createElement('canvas');patchCanvas.width=image.width;patchCanvas.height=image.height;}patchCanvas.getContext('2d').putImageData(image,0,0);if(!rects)ctx.drawImage(patchCanvas,x,y);else for(const [rx,ry,w,h] of rects)ctx.drawImage(patchCanvas,rx-x,ry-y,w,h,rx,ry,w,h);},createImageData:(w,h)=>new ImageData(w,h)};
  },
  // The refined sky stays: the next composition (forced now) repaints every row from the displayed frame.
  repaint(){repaintFull=true;lastCompose=-Infinity;},
  report(reason){if(reason)status.scintillationError=reason;else delete status.scintillationError;},
  sceneKey:()=>paintedFrame
 }):null;
 // Presentation sampling is not an astronomical clock. It samples native painter
 // output and native SVG transforms; only accepted host UTC drives physics jobs.
 const timer=setInterval(()=>request(),500);own(()=>clearInterval(timer));
 function animate(now){if(disposed)return;try{const state=snapshot();if(frame&&(!presentable(job,state)||(paintedJob&&!presentable(paintedJob,state))))withdraw('host or displayed target changed or expired',state);if(frame&&!state.paused&&now-lastCompose>=(state.reducedMotion?250:50))compose();if(frame&&!state.paused)scintillationDriver?.tick({...state,overlay:card.classList.contains('settings-open')},now);}catch(e){failure(e);}animationId=requestAnimationFrame(animate);}
 animationId=requestAnimationFrame(animate);own(()=>cancelAnimationFrame(animationId));
 const visibility=()=>request(true);document.addEventListener('visibilitychange',visibility);own(()=>document.removeEventListener('visibilitychange',visibility));
 const readState=()=>({...structuredClone(status),lifecycle:lifecycle.state,scintillation:scintillation?{...scintillation.state}:null});
 // Retirement (constructing -> active/pending -> retiring -> disposed) is owned by
 // this instance: status.retirement records the asset owner's intent before the
 // lifecycle withdrawal runs. That withdrawal (`clear`) is a live owner's and
 // removes the composed class/mask itself; the registry slot (and this dispose's
 // own card clear) change only while this instance is still registered.
 // Every owned release completes even if withdrawal throws; the cause rethrows.
 window.SalahRealSky=instance={request,compose,pausePresentation:()=>lifecycle.observe(),invalidate:reason=>lifecycle.invalidate(reason),get state(){return readState();},dispose({previewHandoff=true}={}){if(disposed||status.retirement)return;const owner=window.SalahRealSky===instance;status.retirement={previewHandoff};status.status='retiring';let failure=null;try{lifecycle.dispose();}catch(error){failure=error;}disposed=true;if(owner){card.classList.remove('real-sky-composed');card.style.removeProperty('--native-sun-cloud-mask');}const cleanup=release();frame=null;job=null;previousPresentation=null;previousSolarMask=null;previousSolarResource=null;status.last=null;status.status='disposed';if(failure??cleanup)throw failure??cleanup;}};
 // R0035 diagnostic read of the producer (not render authority).
 Object.defineProperty(instance,'scintillation',{get(){return scintillation?{...scintillation.state,brightest:scintillation.state.brightest&&{...scintillation.state.brightest}}:null;}});
 own(()=>{if(window.SalahRealSky===instance){window.SalahRealSky=null;window.realSkyFrame=()=>null;}});
 window.realSkyState=readState;window.realSkyFrame=()=>frame; // Diagnostics, not render authority.
 publish();request(true);
 }catch(error){
  // construction-failed -> cleaned: unwind only this candidate, keep the cause.
  const cleanup=release();if(cleanup&&error&&typeof error==='object')try{error.cleanupError=cleanup;}catch{/* frozen cause */}
  throw error;
 }
}
