import {nativeJob,nativeIdentity,nativeResultCurrent,nativeAppearanceResultCurrent,nativeCalendarComposite,nativeDiscMask} from './native-contract.mjs';
import {requireNativeWorker} from './native-worker-policy.mjs';
import {ReferenceRenderClient} from './core/src/reference-worker-client.mjs';
import {NativeSkyLifecycle} from './native-lifecycle.mjs';
import {nativeEncodingThresholds} from './native-encoding.mjs';
import {nativeAtmosphereFields,nativeSkyPresentation} from './native-preview.mjs';
import {NativeForegroundCapture,NativeSolarMaskPublication,nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation} from './native-composition.mjs';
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

// Solar obstruction depends on captured alpha only. Existing owned capture
// arrays provide its exact previous input; no radiance or weather is cached.
export function sameNativeCloudAlpha(a,b){
 if(!(a instanceof Uint8ClampedArray)||!(b instanceof Uint8ClampedArray)||a.length!==b.length||a.length%4)return false;
 for(let i=3;i<a.length;i+=4)if(a[i]!==b[i])return false;
 return true;
}

/** DOM ownership adapter; native PBR/calendar/weather remain native source code. */
// Presentation-only. Ordinary numerical requests and results still use
// nativeResultCurrent with the unmodified authoritative capture.
export const nativeHeldResultCurrent=nativeAppearanceResultCurrent;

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
 const solarPublication=physical?new NativeSolarMaskPublication(undefined,host.solarMaskTrial?{card,canvas,owner:"refined"}:null):null;own(()=>solarPublication?.dispose());
 const status={checkpoint:physical?'9':'8.1',workerFailurePolicy:'retain only a current displayed sky; never synchronous physical rendering on the prayer UI thread',status:'loading',renders:0,presentationDraws:0,presentationSkips:0,presentationRejections:0,presentationUtcMs:null,rejections:0,errors:[],physical,dprPolicy:'325×530 physics raster at DPR 1; browser scales canvas; no high-DPR certification',last:null};
 let client,lifecycle,frame=null,job=null,pendingJob=null,disposed=false,paintedFrame=null,paintedJob=null,previousPresentation=null,previousSolarMask=null,previousMoonBottom=0,lastCompose=-Infinity,animationId=null,workerUrl=null;
 let holding=false,waitingForCloudPaint=false;
 function publish(){
 if(status.status==='held'||status.status==='transitioning'){badge.textContent='';badge.title=status.reason;canvas.dataset.status=status.status;return;}
 const preview=window.SalahSkyPreview?.state.status==='ready';badge.textContent=status.status==='ready'?(status.last?.diffuseAsset?.mode==='cp6-fallback'?'Diffuse unavailable — CP6 sky':status.last?.diffuseState?.exposureComplete===false?'Diffuse support incomplete':''):status.availability?.reason==='rate-throughput'?`${preview?'Sky preview · r':'R'}efinement unavailable at ${status.availability.rate}×`:status.availability?.reason==='target-churn'?`${preview?'Sky preview · r':'R'}efinement unavailable while ${status.availability.inputs?.length===1&&status.availability.inputs[0]==='weather'?'weather keeps':'sky inputs keep'} changing`:preview?'Sky preview · refining…':status.status==='loading'?'Real sky loading…':status.status==='pending'?'Real sky updating…':'Real sky unavailable';badge.title=status.errors.at(-1)??'Optional astronomy; prayer readiness is independent. A current preview is distinct from registered diffuse refinement.';canvas.dataset.status=status.status;}
 function clear(reason='invalidated',preparedHandoff=false,recoverPreview=null){
  const displayReason=reason==='new accepted native scene'||reason==='host or displayed target changed or expired'||
    reason==='host target changed or expired'||reason==='displayed sky target changed or expired';
  const trial=displayReason&&(holding||!!paintedJob)&&snapshot();
  const withinLease=trial&&paintedJob&&nativeHeldResultCurrent(paintedJob,trial);
  const equivalent=trial&&holding&&paintedJob&&!trial.paused&&nativeResultCurrent(paintedJob,trial);
  if((withinLease||equivalent)&&!preparedHandoff){
   // Refined invalidation can observe expiry before the native render loop.
   // Withdraw factual consumers before exposing the retained status.
   window.SalahNativeSkyHost.reconcileClouds();
   if(!holding){solarPublication?.cancel();pendingJob=null;}
   holding=true;frame=paintedFrame;job=paintedJob;
   status.status=withinLease?(trial.appearance.phase==='held'?'held':'transitioning'):'ready';
   status.reason=withinLease?'Bounded retained sky appearance':null;
   status.displayed={...status.displayed,retained:!!withinLease,reason:status.reason};
   publish();return;
  }
  const handedOff=holding&&trial&&!trial.paused&&window.SalahSkyPreview?.commitHandoff?.()===true;
  if(preparedHandoff&&!handedOff){
   const current=snapshot();
   if(paintedJob&&canCompose(paintedJob,current)){
    // A failed final lunar join can have changed the independent detail canvas.
    // Rejoin the still-authorised owner in this same task before keeping it.
    let restored=false;
    try{window.SalahMoonDetail?.compose(paintedFrame,encodeNativeDisplay);restored=true;}catch{/* fallback below */}
    if(restored&&canCompose(paintedJob))return;
   }
  }
  if(holding&&!handedOff)window.SalahSkyPreview?.cancelHandoff?.();
  holding=false;waitingForCloudPaint=false;
  // Releasing a composed layer can expose the raw native cloud canvas.
  window.SalahNativeSkyHost.reconcileClouds();
  solarPublication?.cancel();
  pendingJob=null;
  const preview=window.SalahSkyPreview,previewCurrent=!!preview?.frame?.current?.(),previewOwnsDetail=previewCurrent&&window.SalahMoonDetail?.state?.skyOwner==='atmospheric-preview';
  if(!handedOff&&card.classList.contains('real-sky-composed'))card.style.removeProperty('--native-sun-cloud-mask');
  if(!handedOff&&!previewOwnsDetail)window.SalahMoonDetail?.clear();
  if(window.SalahNativeSkyHost.solarMaskTrial)window.SalahNativeSkyHost.cloudOpticalSupport?.(instance,null);
  card.classList.remove('real-sky-composed');
  // A withdrawn refinement must not expose an expired preview whose ready flag
  // also hides the independently current SVG Moon until the next native paint.
  if(!handedOff&&!previewCurrent){
   const transferred=reason==='new accepted native scene'&&instance&&window.SalahRealSky===instance&&
    preview?.clearForAcceptedReplacement?.(instance)===true;
   if(!transferred&&recoverPreview?.(preview)!==true)preview?.clear(reason);
  }
  frame=null;job=null;status.last=null;paintedFrame=null;paintedJob=null;status.presentationUtcMs=null;status.displayed=null;previousPresentation=null;previousSolarMask=null;previousMoonBottom=0;ctx.clearRect(0,0,325,530);canvas.style.visibility='hidden';status.status='pending';status.reason=reason;
  // Live withdrawal requests the preview handoff now. An unchanged decoded mask
  // can publish in this turn; changed masks still await decode under the preview
  // owner's target, age and publication-headroom checks. An instance retiring
  // for asset suspension/final teardown initiates no new preview publication;
  // its resource cleanup is unchanged (R0021 routed retirement finding).
  if(status.retirement?.previewHandoff!==false&&!handedOff&&!previewOwnsDetail)preview?.update?.();
  publish();
 }
 // Identity/age fences do not consume decorative solar geometry. Measure the
 // presented body only for an accepted atmospheric display, not every guard.
 function snapshot(){return host.capture(false);}
 // Holding an already-presented frame never renews its original UTC or admits
 // a worker result from the expired epoch. Its mutable foreground is joined
 // again under the live cloud receipt and Moon presenter.
 function canCompose(item,state=snapshot()){
  return holding&&item===paintedJob?
    (!state.paused&&(nativeHeldResultCurrent(item,state)||nativeResultCurrent(item,state))):
    lifecycle.current(item,state);
 }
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
   if(paintedJob&&canCompose(paintedJob)&&(!foreground||window.SalahNativeSkyHost.cloudsCurrent(previousPresentation?.cloudAuthority))){
    status.presentationRejections++;status.lastPresentationError=String(e?.message??e);if(status.displayed)status.displayed={...status.displayed,retained:true,reason:status.lastPresentationError};lastCompose=performance.now();return;
   }
   failure(e);
 }
 function retryComposition(retried,trial){
  if(!trial||!retried)compose(true);
  else waitingForCloudPaint=true;
 }
 function rejectComposition(error,capture){compositionFailed(error,capture.acceptedFrame,capture.acceptedJob);}
 function publishComposition(solarMask,capture){
  const {acceptedFrame,acceptedJob,image,bottom,rows,presentation,joined,started}=capture;
     if(pendingJob===acceptedJob)pendingJob=null;
     // Decode completion owns only these captured bytes and this accepted job.
     // Never join old clouds to a newer mutable frame, or publish after a clear.
     if(disposed||frame!==acceptedFrame||job!==acceptedJob)return false;
     if(!canCompose(acceptedJob)){clear('host target changed or expired');return false;}
     if(!window.SalahNativeSkyHost.cloudsCurrent(capture.cloudAuthority)){retryComposition(capture.retried,capture.trial);return false;}
      // The detail owner needs the refined class for geometry, but its fallible
      // readback must finish before replacing the displayed background/identity.
      // Restore the previous owner in this same turn if the candidate fails.
      const wasComposed=card.classList.contains('real-sky-composed');card.classList.add('real-sky-composed');
      try{window.SalahMoonDetail?.compose(acceptedFrame,encodeNativeDisplay);}
      catch(error){if(!wasComposed)card.classList.remove('real-sky-composed');throw error;}
      if(!canCompose(acceptedJob)){clear('host target changed or expired');return false;}
      // A detail read may consume enough wall time to revoke this cloud receipt.
      if(!window.SalahNativeSkyHost.cloudsCurrent(capture.cloudAuthority)){
       status.reason='superseded cloud capture during detail composition';
       if(capture.trial&&!wasComposed)card.classList.remove('real-sky-composed');
       retryComposition(capture.retried,capture.trial);return false;
      }
     ctx.putImageData(image,0,0);card.style.setProperty('--native-sun-cloud-mask',solarMask);
     if(window.SalahNativeSkyHost.solarMaskTrial)window.SalahNativeSkyHost.cloudOpticalSupport?.(instance,capture.native.cloudOpticalColumns??null);
     paintedFrame=acceptedFrame;paintedJob=acceptedJob;status.presentationUtcMs=acceptedJob.observer.utcMs;previousMoonBottom=bottom;
     status.displayed={utcMs:acceptedJob.observer.utcMs,identity:acceptedJob.native.identity,exposure:acceptedFrame.raster.effectiveExposure,presentation:acceptedFrame.raster.displayPresentation??null,retained:status.status==='held'||status.status==='transitioning'};
     previousPresentation=presentation;previousSolarMask=capture.maskSource??solarMask;status.presentationDraws++;
     status.last.composition={...joined.diagnostics,meanCloudAlpha:joined.diagnostics.meanCloudAlpha*rows/530,...capture.native,updatedRows:rows,totalRows:530};card.classList.add('real-sky-composed');
      canvas.style.visibility='visible';lastCompose=performance.now();
     status.last.composition.lastComposeMs=lastCompose-started;return true;
 }
 function compose(retried=false){
  if(!frame||disposed)return;
  const acceptedFrame=frame,acceptedJob=job;

  try{
   const current=snapshot();if(current.a2Trial&&waitingForCloudPaint)return;
   if(!canCompose(job,current)){clear('host target changed or expired');return;}
   if(paintedJob&&!canCompose(paintedJob,current)){clear('displayed sky target changed or expired');return;}
   if(pendingJob&&!canCompose(pendingJob,current)){solarPublication.cancel();pendingJob=null;}
   if(foreground)window.SalahNativeSkyHost.reconcileClouds();
   if(solarPublication?.pending&&!window.SalahNativeSkyHost.cloudsCurrent(solarPublication.pendingContext?.cloudAuthority)){solarPublication.cancel();pendingJob=null;}
   if(solarPublication?.pending)return;
   const started=performance.now();
   if(foreground){
    // Full physical frames change only on worker acceptance. Native clouds/Moon
    // can move independently; repaint their entire old/new support, not all 530 rows.
    const bottom=foreground.bottom(),rows=nativeForegroundRows(530,bottom,previousMoonBottom);
    const capture=foreground.capture(rows),geometry=calendarGeometry(rows);
    const presentation={frame,rows,maskKey:geometry.key,cloudRGBA:capture.cloudRGBA,moonRGBA:capture.moonRGBA,cloudAuthority:capture.cloudAuthority};
    // Unlike the donor cloud-only guard, this also fences physical frame, PBR
    // bytes, native cutout geometry and old/new foreground support dimensions.
    if(sameNativePresentation(previousPresentation,presentation)){
     window.SalahMoonDetail?.compose(frame,encodeNativeDisplay);
     if(!window.SalahNativeSkyHost.cloudsCurrent(capture.cloudAuthority)){retryComposition(retried,current.a2Trial);return;}
     status.presentationSkips++;lastCompose=performance.now();previousPresentation=presentation;
     Object.assign(status.last.composition,capture.native,{lastComposeMs:lastCompose-started});
     if(window.SalahNativeSkyHost.solarMaskTrial)window.SalahNativeSkyHost.cloudOpticalSupport?.(instance,capture.native.cloudOpticalColumns??null);
     card.classList.add('real-sky-composed');canvas.style.visibility='visible';return;
    }
    const base=nativeCalendarRegion(frame.raster,geometry.mask(),rows);
    const joined=nativeForeground(base,{...capture,atmosphereLinear:(frame.raster.skyBackgroundLinear??frame.raster.backgroundLinear).subarray(0,base.length),exposure:frame.raster.effectiveExposure});
    // Prepare/validate the entire update before touching the visible framebuffer.
    // A failed capture must not expose an uncomposed base (or partial cloud data).
    const full=paintedFrame!==frame,bytes=new Uint8ClampedArray(325*(full?530:rows)*4);
    encodeNativeDisplayInto(joined.linear,frame.raster.effectiveExposure,bytes);
    const reuseSolarMask=previousSolarMask!==null&&previousPresentation?.rows===rows&&sameNativeCloudAlpha(previousPresentation.cloudRGBA,capture.cloudRGBA);
    const solarMask=reuseSolarMask?previousSolarMask:foreground.prepareSolarMask(capture.cloudRGBA,rows);
    if(full){
     // Preserve validation of the overwritten raw prefix. Encode the untouched
     // tail directly after the joined region in the private final framebuffer.
     const raw=frame.raster.linear,start=325*rows*3;
     if(raw.length!==325*530*3)throw new RangeError('Native frame dimensions');
     for(let i=0;i<start;i++)if(!Number.isFinite(raw[i]))throw new RangeError('Nonfinite native frame channel');
     encodeNativeDisplayInto(raw.subarray(start),frame.raster.effectiveExposure,bytes,325*rows*4);
    }
    const image=new ImageData(bytes,325,full?530:rows);
    pendingJob=acceptedJob;
    // Reuse this already-owned capture record, not a new callback or record on
    // every cached-mask repaint. It never enters previousPresentation.
    capture.acceptedFrame=acceptedFrame;capture.acceptedJob=acceptedJob;
    capture.retried=retried;capture.trial=current.a2Trial;capture.image=image;capture.bottom=bottom;capture.rows=rows;
    capture.presentation=presentation;capture.joined=joined;capture.started=started;capture.maskSource=solarMask;
    solarPublication.publish(solarMask,publishComposition,rejectComposition,capture);
    return;
   }else{
    const bytes=encodeNativeDisplay(nativeCalendarComposite(frame.raster,calendarGeometry().mask()),frame.raster.effectiveExposure);ctx.putImageData(new ImageData(bytes,325,530),0,0);
   }
   canvas.style.visibility='visible';window.SalahMoonDetail?.compose(frame,encodeNativeDisplay);lastCompose=performance.now();
   if(status.last.composition)status.last.composition.lastComposeMs=lastCompose-started;
  }catch(e){compositionFailed(e,acceptedFrame,acceptedJob);}
 }

 function accept(result,_id,request){
  const current=snapshot();if(!lifecycle.current(request,current)){status.rejections++;return;}
  if(result.status!=='ready'||!result.raster)throw new Error(result.error??'Native real sky unavailable');
  // The displayed lease owns publication. Defer its successor's display-only
  // decomposition as well, so this callback cannot delay native cloud paint.
  if(holding&&paintedJob&&nativeHeldResultCurrent(paintedJob,current))return;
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
  if(holding){window.SalahSkyPreview?.cancelHandoff?.();holding=false;paintedJob=null;}
  frame=result;job=request;status.status='ready';status.renders++;status.last={utcMs:result.utcMs,observer:result.observer,native:result.native,catalogue:result.catalogue,sources:result.sources,drawn:result.raster.drawn,detectableSources:result.raster.detectableSources,diffuseAsset:result.diffuseAsset,diffuseState:result.raster.diffuseState??null,physicalState:result.raster.physicalState,exposure:result.raster.effectiveExposure,atmosphere:result.raster.atmosphere,visibilityScope:physical?'CP7 contrast diagnostics are before native cloud foreground; final pixel/operator evidence is separate':'CP7 pre-native-overlay contrast diagnostic',weather:{scope:'values the accepted job consumed (R0034); other weather fields are not refined-sky inputs',accepted:request.native.weatherAccepted,source:request.native.weatherSource,temperatureC:request.observer.temperatureC,aerosolTau550:request.options.atmosphere.aerosolTau550},view:request.options.view,execution:result.execution,timings:result.timings,warnings:result.raster.modelWarnings};compose();publish();
 }
 function failure(e){
  if(disposed)return;const message=String(e?.message??e);
  // A replacement failure does not revoke the independently current displayed
  // job. Keep its matching pixels/mask while normal currentness fences and the
  // existing request loop govern withdrawal and recovery.
  const retained=paintedJob&&canCompose(paintedJob)&&(!foreground||window.SalahNativeSkyHost.cloudsCurrent(previousPresentation?.cloudAuthority));
  if(retained){
   solarPublication?.cancel();pendingJob=null;frame=paintedFrame;job=paintedJob;
   if(status.displayed)status.displayed={...status.displayed,retained:true,reason:message};
  }else clear('render failure',false,preview=>preview?.clearForFailedReplacement?.(instance));
  if(!retained||!holding)status.status='unavailable';
  if(status.errors.at(-1)!==message)status.errors.push(message);status.errors=status.errors.slice(-12);publish();
 }
 client=new ReferenceRenderClient(pack,{workerFactory:()=>{const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));workerUrl=url;own(()=>URL.revokeObjectURL(url));return new Worker(url);},fallbackFactory:requireNativeWorker,timeoutMs:15000});own(()=>client.dispose());
 lifecycle=new NativeSkyLifecycle({capture:snapshot,physical,execute:request=>client.run(request),onResult:accept,onInvalidate:clear,onError:failure,onAvailability:value=>{status.availability=value;if(value.status==='unavailable'&&!frame){status.status='unavailable';status.reason=value.reason;publish();}}});
 // A candidate that never registered was never presented: release its queue
 // without the presentation withdrawal, which reaches shared Moon/preview owners.
 own(()=>{lifecycle.hooks.onInvalidate=()=>{};lifecycle.dispose();});
 const request=(force=false)=>lifecycle.request(force);
 // Presentation sampling is not an astronomical clock. It samples native painter
 // output and native SVG transforms; only accepted host UTC drives physics jobs.
 const timer=setInterval(()=>request(),500);own(()=>clearInterval(timer));
 function afterCloudPaint(now){
  if(waitingForCloudPaint){waitingForCloudPaint=false;compose();}
  if(!holding||!paintedJob){status.handoff={at:now,reason:'no outgoing refined owner'};return;}
  const state=snapshot(),a=state.appearance;
  const observed=status.handoff={at:now,phase:a?.phase??null,deadline:a?.deadline??null,reason:null};
  if(!a?.refinedBasis){observed.reason='no current display permission';return;}
  if(!nativeHeldResultCurrent(paintedJob,state)){observed.reason='original display identity or age';return;}
  const preview=window.SalahSkyPreview;
  if(a.phase==='held'){
   if(a.deadline-now>950){observed.reason='held before preparation window';return;}
   observed.prepared=preview?.prepareHandoff?.()===true;
   return;
  }
  if(status.status!=='transitioning')clear('host or displayed target changed or expired');
  observed.prepared=preview?.prepareHandoff?.()===true;
  if(observed.prepared)clear('host or displayed target changed or expired',true);
 }
 function animate(now){
  if(disposed)return;
  try{
   const state=snapshot();
   if(frame&&(!canCompose(job,state)||(paintedJob&&!canCompose(paintedJob,state))))clear('host or displayed target changed or expired');
   if(frame&&!state.paused&&now-lastCompose>=(state.reducedMotion?250:50))compose();
  }catch(e){failure(e);}
  animationId=requestAnimationFrame(animate);
 }
 animationId=requestAnimationFrame(animate);own(()=>cancelAnimationFrame(animationId));
 const visibility=()=>request(true);document.addEventListener('visibilitychange',visibility);own(()=>document.removeEventListener('visibilitychange',visibility));
 const readState=()=>({...structuredClone(status),lifecycle:lifecycle.state});
 // Retirement (constructing -> active/pending -> retiring -> disposed) is owned by
 // this instance: status.retirement records the asset owner's intent before the
 // lifecycle withdrawal runs. That withdrawal (`clear`) is a live owner's and
 // removes the composed class/mask itself; the registry slot (and this dispose's
 // own card clear) change only while this instance is still registered.
 // Every owned release completes even if withdrawal throws; the cause rethrows.
 window.SalahRealSky=instance={request,compose,afterCloudPaint,invalidate:reason=>lifecycle.invalidate(reason),get state(){return readState();},dispose({previewHandoff=true}={}){if(disposed||status.retirement)return;const owner=window.SalahRealSky===instance;status.retirement={previewHandoff};status.status='retiring';let failure=null;try{lifecycle.dispose();}catch(error){failure=error;}disposed=true;if(owner){if(window.SalahNativeSkyHost.solarMaskTrial)window.SalahNativeSkyHost.cloudOpticalSupport?.(instance,null);card.classList.remove('real-sky-composed');card.style.removeProperty('--native-sun-cloud-mask');}const cleanup=release();frame=null;job=null;previousPresentation=null;previousSolarMask=null;status.last=null;status.status='disposed';if(failure??cleanup)throw failure??cleanup;}};
 own(()=>{if(window.SalahRealSky===instance){window.SalahRealSky=null;window.realSkyFrame=()=>null;}});
 window.realSkyState=readState;window.realSkyFrame=()=>frame; // Diagnostics, not render authority.
 publish();request(true);
 }catch(error){
  // construction-failed -> cleaned: unwind only this candidate, keep the cause.
  const cleanup=release();if(cleanup&&error&&typeof error==='object')try{error.cleanupError=cleanup;}catch{/* frozen cause */}
  throw error;
 }
}
