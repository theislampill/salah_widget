import {nativeJob,nativeIdentity,nativeResultCurrent,nativeCalendarComposite,nativeDiscMask,nativeSkyEaseAllowed,nativeWeatherOnlyMove} from './native-contract.mjs';
import {requireNativeWorker} from './native-worker-policy.mjs';
import {ReferenceRenderClient} from './core/src/reference-worker-client.mjs';
import {NativeSkyLifecycle} from './native-lifecycle.mjs';
import {nativeEncodingThresholds} from './native-encoding.mjs';
import {nativeAtmosphereFields,nativeSkyPresentation} from './native-preview.mjs';
import {NativeForegroundCapture,NativeSolarMaskPublication,nativeForeground,nativeCalendarRegion,nativeForegroundRows,sameNativePresentation} from './native-composition.mjs';
import {NativeScintillationLayer,NativeScintillationDriver} from './native-scintillation.mjs';
import {getNativeDisplayedSky,NATIVE_DISPLAY_PAIR_MS} from './native-displayed-state.mjs';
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
 * so no gain can put star light there. Scintillation never scales gas/diffuse;
 * the separate current-diffuse presentation gain matches the composed frame. */
export function nativeRefinedScintillationPixels(raster,{mask=null,rows=raster.height,cloudRGBA,moonRGBA,cloudGain=1}={}){
 const sky=raster.skyBackgroundLinear??raster.backgroundLinear,diffuse=raster.diffusePhysicalLinear,diffuseGain=raster.diffusePresentationGain??1,stellar=raster.stellarLinear,raw=raster.linear,E=raster.effectiveExposure,split=raster.width*rows;
 if(!stellar||!sky||!raw||raw.length!==raster.width*raster.height*3||mask&&mask.length!==split||cloudRGBA?.length!==split*4||moonRGBA?.length!==split*4||!Number.isFinite(cloudGain)||cloudGain<0||cloudGain>1)throw new RangeError('Refined scintillation inputs');
 return (indices,gains)=>{
  const n=indices.length,out=new Uint8ClampedArray(n*4);let head=0;
  for(let j=0;j<n;j++)if(indices[j]<split)head++;
  const base=new Float64Array(head*3),gas=new Float64Array(head*3),cloud=new Uint8ClampedArray(head*4),moon=new Uint8ClampedArray(head*4),tail=new Float64Array((n-head)*3),headAt=new Int32Array(head),tailAt=new Int32Array(n-head);
  let h=0,t=0;
  for(let j=0;j<n;j++){
   const p=indices[j],g=gains[j];if(!Number.isFinite(g)||g<0)throw new RangeError('Scintillation gain');
   if(p<split){const m=mask?mask[p]:1;for(let k=0;k<3;k++){const i=3*p+k;base[3*h+k]=sky[i]+(stellar[i]*g+diffuseGain*(diffuse?.[i]??0))*m;gas[3*h+k]=sky[i];}
    for(let k=0;k<4;k++){cloud[4*h+k]=cloudRGBA[4*p+k];moon[4*h+k]=moonRGBA[4*p+k];}headAt[h++]=j;}
   else{for(let k=0;k<3;k++){const i=3*p+k;tail[3*t+k]=raw[i]+(g-1)*stellar[i];}tailAt[t++]=j;}
  }
  const headBytes=head?encodeNativeDisplay(nativeForeground(base,{cloudRGBA:cloud,moonRGBA:moon,atmosphereLinear:gas,exposure:E,cloudGain}).linear,E):null,tailBytes=t?encodeNativeDisplay(tail,E):null;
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
 const display=getNativeDisplayedSky(window);let displayPackAdmitted=false;
 const foreground=physical?new NativeForegroundCapture(canvas):null;
 const solarPublication=physical?new NativeSolarMaskPublication():null;own(()=>solarPublication?.dispose());
 const status={checkpoint:physical?'9':'8.1',workerFailurePolicy:'retain only a current displayed sky; never synchronous physical rendering on the prayer UI thread',status:'loading',renders:0,presentationDraws:0,presentationSkips:0,presentationRejections:0,presentationUtcMs:null,rejections:0,errors:[],physical,dprPolicy:'325×530 physics raster at DPR 1; browser scales canvas; no high-DPR certification',last:null};
 let client,lifecycle,frame=null,job=null,pendingJob=null,disposed=false,paintedFrame=null,paintedJob=null,previousPresentation=null,previousSolarMask=null,previousSolarResource=null,previousMoonBottom=0,lastCompose=-Infinity,animationId=null,repaintFull=false,scintillationDriver=null,workerUrl=null;
 function publish(){const preview=window.SalahSkyPreview?.state.status==='ready';badge.textContent=status.status==='ready'?(status.last?.diffuseAsset?.mode==='cp6-fallback'?'Diffuse unavailable — CP6 sky':status.last?.diffuseState?.exposureComplete===false?'Diffuse support incomplete':''):status.availability?.reason==='rate-throughput'?`${preview?'Sky preview · r':'R'}efinement unavailable at ${status.availability.rate}×`:status.availability?.reason==='target-churn'?`${preview?'Sky preview · r':'R'}efinement unavailable while ${status.availability.inputs?.length===1&&status.availability.inputs[0]==='weather'?'weather keeps':'sky inputs keep'} changing`:preview?'Sky preview · refining…':status.status==='loading'?'Real sky loading…':status.status==='pending'?'Real sky updating…':'Real sky unavailable';badge.title=status.errors.at(-1)??'Optional astronomy; prayer readiness is independent. A current preview is distinct from registered diffuse refinement.';canvas.dataset.status=status.status;}
 function clear(reason='invalidated',{weatherOnly=false,force=false,preserveCandidate=false}={}){
  const state=snapshot(),now=performance.now();
  const candidate=preserveCandidate&&frame&&nativeResultCurrent(job,state)?{frame,job,last:status.last}:null;
  display.observe(state,now);
  if(state.paused)display.pause(state,now);
  // Lifecycle authority still expires immediately. Only a weather move may
  // retain the committed display; neither an accepted job nor this host owns
  // a second outgoing endpoint.
  if(!force&&weatherOnly&&physical&&nativeSkyEaseAllowed(state)&&paintedJob&&display.retain(paintedJob,state,now)){
   status.lease={reason,authority:'none (display only)'};return;
  }
  host.reconcileClouds();solarPublication?.cancel();pendingJob=null;
  const preview=window.SalahSkyPreview,wasComposed=card.classList.contains('real-sky-composed');
  const previewAlreadyPresented=!!preview?.frame?.current?.()&&(!wasComposed||
   display.record?.lane==='preview'&&window.SalahMoonDetail?.state?.skyOwner==='atmospheric-preview');
  card.classList.remove('real-sky-composed');
  if(wasComposed&&!previewAlreadyPresented)card.style.removeProperty('--native-sun-cloud-mask');
  // The preview reads the SAME displayed record and decoded pair. Give its
  // complete same-turn replacement the publication opportunity before hiding
  // this canvas. Its own guards reject every expired numerical component.
  if(!previewAlreadyPresented&&status.retirement?.previewHandoff!==false&&!state.paused&&!state.presentationDeferred)preview?.update?.();
  const previewCurrent=!!preview?.frame?.current?.();
  if(!previewCurrent)window.SalahMoonDetail?.clear();
  frame=null;job=null;status.last=null;paintedFrame=null;paintedJob=null;status.presentationUtcMs=null;status.displayed=null;
  previousPresentation=null;previousSolarMask=null;previousSolarResource=null;previousMoonBottom=0;
  ctx.clearRect(0,0,325,530);canvas.style.visibility='hidden';status.status='pending';status.reason=reason;status.lease=null;
  // Retiring displayed components does not discard a current numerical
  // producer. Its queued monotone-star join may complete in this same turn.
  if(candidate){frame=candidate.frame;job=candidate.job;status.last=candidate.last;}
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
 function presentable(candidate,state=snapshot()){
  return lifecycle.current(candidate,state)||display.retain(candidate,state,performance.now());
 }
 function compositionFailed(error,acceptedFrame,acceptedJob){
  if(disposed)return;
  host.reconcileClouds();
  const state=snapshot();
  if(paintedJob&&display.retainPublication(paintedFrame,paintedJob,state,performance.now())){
   status.presentationRejections++;status.lastPresentationError=String(error?.message??error);
   if(status.displayed)status.displayed={...status.displayed,retained:true,reason:status.lastPresentationError};
   lastCompose=performance.now();return;
  }
  if(frame===acceptedFrame&&job===acceptedJob)failure(error);
 }
 function rejectComposition(error,capture){
  // Failed decode releases only that preparation. The displayed pair has its
  // own deadline; foreground publication continues over it (then clear sky).
  status.presentationRejections++;status.lastPresentationError=String(error?.message??error);pendingJob=null;
  try{if(composeOverDisplayedPair(snapshot()))return;}
  catch(bridgeError){error=bridgeError;}
  // Decode rejection and a throwing decoded-resource commit share the same
  // failure permission as an ordinary paint. An unavailable bridge cannot
  // silently preserve a pair whose permission has already ended.
  compositionFailed(error,frame,job);
 }
 function publishComposition(baseSolarMask,capture,resource){
  const {acceptedJob,shown,image,bottom,rows,presentation,joined,started,held}=capture;
  if(disposed)return false;
  const accepted=snapshot();
  if(accepted.presentationDeferred||!display.admissible(shown,acceptedJob,accepted,performance.now()))return false;
  const cloudStats={maxCloudAlpha:joined.diagnostics.maxCloudAlpha,meanCloudAlpha:joined.diagnostics.meanCloudAlpha*rows/530};
  const baseCloudStats={maxCloudAlpha:joined.diagnostics.baseMaxCloudAlpha,meanCloudAlpha:joined.diagnostics.baseMeanCloudAlpha*rows/530};
  const pair={cloudRGBA:capture.cloudRGBA,resource,cloudAuthority:capture.pairCloudAuthority??capture.cloudAuthority,
   cloudStats:baseCloudStats,cloudVisual:capture.cloudVisual,capturedAt:capture.pairCapturedAt??started,deadline:capture.pairDeadline??undefined,
   gain:capture.cloudGain,contribution:capture.cloudContribution};
  if(!display.pairAdmissible(pair,accepted,performance.now(),{held}))return composeOverDisplayedPair(accepted,{force:true});
  const solarMask=display.solarMask(pair);
  const wasComposed=card.classList.contains('real-sky-composed');card.classList.add('real-sky-composed');
  const detailClouds=held||capture.detailClouds||capture.cloudGain!==1||capture.cloudVisual&&capture.cloudVisual!==host.cloudVisual?.()?
   {rgba:capture.cloudRGBA,width:canvas.width,height:canvas.height,rows,gain:capture.cloudGain}:undefined;
  try{window.SalahMoonDetail?.compose(shown,encodeNativeDisplay,detailClouds);}
  catch(error){if(!wasComposed)card.classList.remove('real-sky-composed');throw error;}
  const published=snapshot(),now=performance.now();
  if(published.presentationDeferred||!display.admissible(shown,acceptedJob,published,now)){
   if(!wasComposed)card.classList.remove('real-sky-composed');return false;
  }
  if(!display.pairAdmissible(pair,published,now,{held}))return composeOverDisplayedPair(published,{force:true});
  ctx.putImageData(image,0,0);card.style.setProperty('--native-sun-cloud-mask',solarMask);
  solarPublication?.acknowledge(resource);
  display.commit('refined',shown,acceptedJob,pair,published,now,{held});
  paintedFrame=shown;paintedJob=acceptedJob;status.presentationUtcMs=acceptedJob.observer.utcMs;previousMoonBottom=bottom;
  status.displayed={utcMs:acceptedJob.observer.utcMs,identity:acceptedJob.native.identity,exposure:shown.raster.effectiveExposure,
   presentation:shown.raster.displayPresentation??null,retained:false,stellarUtcMs:display.state.stellarUtcMs,prepared:!!shown.nativeDisplay,
   gasOriginUtcMs:display.state.gasOriginUtcMs,displayOnly:!!shown.nativeDisplay||held||!nativeResultCurrent(acceptedJob,published)};
  status.lease=!nativeResultCurrent(acceptedJob,published)?{reason:'weather successor preparation',authority:'none (display only)'}:null;
  previousPresentation=presentation;previousSolarMask=baseSolarMask;previousSolarResource=resource;status.presentationDraws++;
  status.last??={};status.last.composition={...capture.native,...joined.diagnostics,...cloudStats,
   baseMaxCloudAlpha:baseCloudStats.maxCloudAlpha,baseMeanCloudAlpha:baseCloudStats.meanCloudAlpha,updatedRows:rows,totalRows:530};
  card.classList.add('real-sky-composed');canvas.style.visibility='visible';lastCompose=performance.now();
  status.last.composition.lastComposeMs=lastCompose-started;
  if(image.height===canvas.height)repaintFull=false;
  scintillationDriver?.published({...published,overlay:card.classList.contains('settings-open')},lastCompose);
  return true;
 }
 function buildComposition(shown,started,held=null,freshCapture=null){
  const acceptedJob=job,bottom=foreground.bottom(),rows=nativeForegroundRows(530,bottom,previousMoonBottom);
  const capture=freshCapture??foreground.capture(rows),geometry=calendarGeometry(rows);
  const contribution=held?.contribution??display.contribution(snapshot(),started);
  capture.cloudContribution=contribution;capture.cloudGain=contribution.gain;
  if(held){
   const clouds=new Uint8ClampedArray(capture.cloudRGBA.length);clouds.set(held.cloudRGBA.subarray(0,Math.min(held.cloudRGBA.length,clouds.length)));
   capture.cloudRGBA=clouds;capture.cloudVisual=held.cloudVisual??null;capture.native={...capture.native,heldCloudCapture:true};
  }
  const presentation={frame:shown,rows,maskKey:geometry.key,cloudRGBA:capture.cloudRGBA,moonRGBA:capture.moonRGBA,cloudAuthority:capture.cloudAuthority,cloudGain:capture.cloudGain};
  if(!held&&!repaintFull&&sameNativePresentation(previousPresentation,presentation))return {skip:true,capture,presentation,started};
  const raster=shown.raster,base=nativeCalendarRegion(raster,geometry.mask(),rows);
  const joined=nativeForeground(base,{...capture,atmosphereLinear:(raster.skyBackgroundLinear??raster.backgroundLinear).subarray(0,base.length),exposure:raster.effectiveExposure});
  const full=paintedFrame!==shown||repaintFull,bytes=new Uint8ClampedArray(325*(full?530:rows)*4);
  encodeNativeDisplayInto(joined.linear,raster.effectiveExposure,bytes);
  if(full){
   const raw=raster.linear,start=325*rows*3;if(raw.length!==325*530*3)throw new RangeError('Native frame dimensions');
   if(raster.encodedRGBA)bytes.set(raster.encodedRGBA.subarray(325*rows*4),325*rows*4);
   else{
    for(let i=0;i<start;i++)if(!Number.isFinite(raw[i]))throw new RangeError('Nonfinite native frame channel');
    encodeNativeDisplayInto(raw.subarray(start),raster.effectiveExposure,bytes,325*rows*4);
   }
  }
  return Object.assign(capture,{acceptedFrame:frame,acceptedJob,shown,image:new ImageData(bytes,325,full?530:rows),bottom,rows,presentation,joined,started,
   held:!!held,detailClouds:!!held,pairCapturedAt:held?.capturedAt??started,pairDeadline:held?.deadline??null,pairCloudAuthority:held?.cloudAuthority??capture.cloudAuthority,identity:nativeIdentity(snapshot())});
 }
 function composeOverDisplayedPair(state,{force=false}={}){
  if(!frame||disposed||state.paused||state.presentationDeferred||!foreground)return false;
  const now=performance.now(),shown=display.offer('refined',frame,job,state,now);
  if(!force&&!display.bridgeNeeded(shown,now,solarPublication.pendingContext?.started))return false;
  const rows=nativeForegroundRows(530,foreground.bottom(),previousMoonBottom),fresh=foreground.capture(rows);
  const freshPair=display.pairForCapture(fresh,state,now),pair=freshPair??display.pair(state,now);
  if(!shown||!pair)return false;
  const capture=buildComposition(shown,now,pair,fresh);
  if(freshPair){capture.held=false;delete capture.native.heldCloudCapture;}
  return publishComposition(pair.resource.mask,capture,pair.resource);
 }
 function finishComposition(mask,captured,resource){
  pendingJob=null;
  const state=snapshot(),now=performance.now();
  // A completed decode owns a resource and immutable cloud bytes, not the job
  // that happened to be current when decoding began. Rejoin the newest complete
  // sky, lunar geometry and monotone stellar sample in this same turn.
  const identity=nativeIdentity(state),compatible=identity===captured.identity||nativeWeatherOnlyMove(captured.identity,identity);
  if(disposed||!frame||state.paused||state.presentationDeferred||!compatible||!host.cloudsCurrent(captured.cloudAuthority))return false;
  // Cached/clear resources finish inside this exact composition task. Its
  // complete foreground already passed preparation; final publication guards
  // still run, without repeating the cutout, join and encode of the same bytes.
  if(captured.inPublish)return publishComposition(mask,captured,resource);
  // Preserve the ordinary byte/cadence path when nothing newer was published
  // during this short decode. Transition/resume bridges always rejoin current
  // foreground below; accepted-job replacement never owns this fast path.
  if(frame===captured.acceptedFrame&&job===captured.acceptedJob&&captured.shown===frame&&!frame.nativeDisplay&&
     now-captured.started<NATIVE_DISPLAY_PAIR_MS&&display.admissible(captured.shown,job,state,now)&&
     display.pairAdmissible({...captured,resource,capturedAt:captured.started,gain:captured.cloudGain,contribution:captured.cloudContribution},state,now))return publishComposition(mask,captured,resource);
  const shown=display.offer('refined',frame,job,state,now);if(!shown)return false;
  const rows=nativeForegroundRows(530,foreground.bottom(),previousMoonBottom),fresh=foreground.capture(rows);
  const matches=sameNativeCloudAlpha(fresh.cloudRGBA,captured.cloudRGBA);
  // Even a short decode may span a clear fallback or a retarget. A matching
  // fresh deck can use its resource immediately; its old scalar receipt cannot
  // regain publication authority. Beyond five seconds only that fresh join is
  // allowed. Colour comes from the capture whose immutable receipt is committed.
  if(!matches&&now-captured.started>=NATIVE_DISPLAY_PAIR_MS)return false;
  const pair={cloudRGBA:matches?fresh.cloudRGBA:captured.cloudRGBA,cloudVisual:matches?fresh.cloudVisual:captured.cloudVisual,capturedAt:matches?now:captured.started};
  const next=buildComposition(shown,now,pair,fresh);
  next.held=false;delete next.native.heldCloudCapture;
  next.cloudAuthority=next.native.cloudAuthority=next.presentation.cloudAuthority=captured.cloudAuthority;
  return publishComposition(mask,next,resource);
 }
 function compose(){
  if(!frame||disposed)return;
  const acceptedFrame=frame,acceptedJob=job;
  try{
   const state=snapshot(),now=performance.now();if(state.presentationDeferred||state.paused)return;
   if(!presentable(job,state)){clear('host target changed or expired',{force:true});return;}
   const shown=display.offer('refined',frame,job,state,now);
   if(!shown){clear('display component deadline',{force:true,preserveCandidate:true});return;}
   if(foreground){
    host.reconcileClouds();
    if(solarPublication.pending&&!host.cloudsCurrent(solarPublication.pendingContext?.cloudAuthority)){solarPublication.cancel();pendingJob=null;}
    if(solarPublication.pending){composeOverDisplayedPair(state);return;}
    const capture=buildComposition(shown,now);
    if(capture.skip){
     const actual=capture.capture,detailClouds=actual.cloudGain!==1?{rgba:actual.cloudRGBA,width:canvas.width,height:canvas.height,rows:capture.presentation.rows,gain:actual.cloudGain}:undefined;
     window.SalahMoonDetail?.compose(shown,encodeNativeDisplay,detailClouds);
     const current=snapshot(),at=performance.now(),native=capture.capture.native;
     const pair={cloudRGBA:capture.capture.cloudRGBA,resource:previousSolarResource,cloudAuthority:capture.capture.cloudAuthority,
      cloudVisual:capture.capture.cloudVisual,cloudStats:{maxCloudAlpha:native.maxCloudAlpha,meanCloudAlpha:native.meanCloudAlpha},capturedAt:now};
     pair.gain=actual.cloudGain;pair.contribution=actual.cloudContribution;
     if(!display.admissible(shown,job,current,at))return;
     if(!display.pairAdmissible(pair,current,at))return composeOverDisplayedPair(current,{force:true});
     // The bytes already installed are exactly this candidate's bytes. Their
     // publication acknowledgment must still advance the scalar presenter;
     // otherwise a zero-progress origin can wait forever behind a cache hit.
     display.commit('refined',shown,job,pair,current,at);
     status.presentationSkips++;lastCompose=performance.now();previousPresentation=capture.presentation;
     if(status.last?.composition)Object.assign(status.last.composition,native,{cloudGain:actual.cloudGain,
      baseMaxCloudAlpha:native.maxCloudAlpha,baseMeanCloudAlpha:native.meanCloudAlpha,
      maxCloudAlpha:native.maxCloudAlpha*actual.cloudGain,meanCloudAlpha:native.meanCloudAlpha*actual.cloudGain,lastComposeMs:lastCompose-now});
     card.classList.add('real-sky-composed');canvas.style.visibility='visible';return;
    }
    const reuse=previousSolarMask!==null&&previousPresentation?.rows===capture.rows&&sameNativeCloudAlpha(previousPresentation.cloudRGBA,capture.cloudRGBA);
    const mask=reuse?previousSolarMask:foreground.prepareSolarMask(capture.cloudRGBA,capture.rows);
    pendingJob=job;capture.inPublish=true;
    try{solarPublication.publish(mask,finishComposition,rejectComposition,capture);}finally{delete capture.inPublish;}
    if(solarPublication.pending)composeOverDisplayedPair(snapshot());
   }else{
    const bytes=encodeNativeDisplay(nativeCalendarComposite(shown.raster,calendarGeometry().mask()),shown.raster.effectiveExposure);
    window.SalahMoonDetail?.compose(shown,encodeNativeDisplay);
    const current=snapshot();if(!display.admissible(shown,job,current,performance.now()))return;
    ctx.putImageData(new ImageData(bytes,325,530),0,0);display.commit('refined',shown,job,null,current,performance.now());
    canvas.style.visibility='visible';lastCompose=performance.now();
   }
  }catch(error){compositionFailed(error,acceptedFrame,acceptedJob);}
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
  // Failed construction cannot upgrade or terminate the preview's display
  // worker. Only this installed producer's first admitted result may do so.
  if(physical&&!displayPackAdmitted){display.upgrade(pack);displayPackAdmitted=true;}
  frame=result;job=request;status.status='ready';status.renders++;status.last={utcMs:result.utcMs,observer:result.observer,native:result.native,catalogue:result.catalogue,sources:result.sources,drawn:result.raster.drawn,detectableSources:result.raster.detectableSources,diffuseAsset:result.diffuseAsset,diffuseState:result.raster.diffuseState??null,physicalState:result.raster.physicalState,exposure:result.raster.effectiveExposure,atmosphere:result.raster.atmosphere,visibilityScope:physical?'CP7 contrast diagnostics are before native cloud foreground; final pixel/operator evidence is separate':'CP7 pre-native-overlay contrast diagnostic',weather:{scope:'values the accepted job consumed (R0034); other weather fields are not refined-sky inputs',accepted:request.native.weatherAccepted,source:request.native.weatherSource,temperatureC:request.observer.temperatureC,aerosolTau550:request.options.atmosphere.aerosolTau550},view:request.options.view,execution:result.execution,timings:result.timings,warnings:result.raster.modelWarnings};compose();publish();
 }
 function failure(e){
  if(disposed)return;const message=String(e?.message??e);
  host.reconcileClouds();
  // A replacement failure does not revoke the independently current displayed
  // job. Keep its matching pixels/mask while normal currentness fences and the
  // existing request loop govern withdrawal and recovery.
  if(paintedJob&&display.retainPublication(paintedFrame,paintedJob,snapshot(),performance.now())){
   solarPublication?.cancel();pendingJob=null;
   if(status.displayed)status.displayed={...status.displayed,retained:true,reason:message};
  }else clear('render failure');
  status.status='unavailable';if(status.errors.at(-1)!==message)status.errors.push(message);status.errors=status.errors.slice(-12);publish();
 }
 client=new ReferenceRenderClient(pack,{workerFactory:()=>{const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}));workerUrl=url;own(()=>URL.revokeObjectURL(url));return new Worker(url);},fallbackFactory:requireNativeWorker,timeoutMs:15000});own(()=>client.dispose());
 lifecycle=new NativeSkyLifecycle({capture:snapshot,physical,execute:request=>client.run(request),onResult:accept,onInvalidate:clear,onError:failure,onAvailability:value=>{status.availability=value;if(value.status==='unavailable'&&!frame){status.status='unavailable';status.reason=value.reason;publish();}}});
 // A candidate that never registered was never presented: release its queue
 // without the presentation withdrawal, which reaches shared Moon/preview owners.
 own(()=>{lifecycle.hooks.onInvalidate=()=>{};lifecycle.dispose();});
 const request=(force=false)=>lifecycle.request(force);
 own(display.listen('refined',()=>{if(!disposed&&frame&&!snapshot().paused)compose();}));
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
   return {...scintillation.geometry(canvas,now),planKey:shown.maskKey??'none',sources:paintedFrame.sources??[],mask,maskRows:shown.rows,width:paintedFrame.raster.width,height:paintedFrame.raster.height,pixels:nativeRefinedScintillationPixels(paintedFrame.raster,{mask,rows:shown.rows,cloudRGBA:shown.cloudRGBA,moonRGBA:shown.moonRGBA,cloudGain:shown.cloudGain}),put:(image,x,y,rects)=>{if(!patchCanvas||patchCanvas.width!==image.width||patchCanvas.height!==image.height){patchCanvas=document.createElement('canvas');patchCanvas.width=image.width;patchCanvas.height=image.height;}patchCanvas.getContext('2d').putImageData(image,0,0);if(!rects)ctx.drawImage(patchCanvas,x,y);else for(const [rx,ry,w,h] of rects)ctx.drawImage(patchCanvas,rx-x,ry-y,w,h,rx,ry,w,h);},createImageData:(w,h)=>new ImageData(w,h)};
  },
  // The refined sky stays: the next composition (forced now) repaints every row from the displayed frame.
  repaint(){repaintFull=true;lastCompose=-Infinity;},
  report(reason){if(reason)status.scintillationError=reason;else delete status.scintillationError;},
  sceneKey:()=>paintedFrame
 }):null;
 // Presentation sampling is not an astronomical clock. It samples native painter
 // output and native SVG transforms; only accepted host UTC drives physics jobs.
 const timer=setInterval(()=>request(),500);own(()=>clearInterval(timer));
 function animate(now){if(disposed)return;try{const state=snapshot();if(frame&&!presentable(job,state))clear('host target changed or expired',{force:true});if(frame&&!state.paused&&now-lastCompose>=(state.reducedMotion?250:50))compose();if(frame&&!state.paused)scintillationDriver?.tick({...state,overlay:card.classList.contains('settings-open')},now);}catch(e){failure(e);}animationId=requestAnimationFrame(animate);}
 animationId=requestAnimationFrame(animate);own(()=>cancelAnimationFrame(animationId));
 const visibility=()=>request(true);document.addEventListener('visibilitychange',visibility);own(()=>document.removeEventListener('visibilitychange',visibility));
 const readState=()=>({...structuredClone(status),display:display.state,transition:display.state.transition,lifecycle:lifecycle.state,scintillation:scintillation?{...scintillation.state}:null});
 // Retirement (constructing -> active/pending -> retiring -> disposed) is owned by
 // this instance: status.retirement records the asset owner's intent before the
 // lifecycle withdrawal runs. That withdrawal (`clear`) is a live owner's and
 // removes the composed class/mask itself; the registry slot (and this dispose's
 // own card clear) change only while this instance is still registered.
 // Every owned release completes even if withdrawal throws; the cause rethrows.
 window.SalahRealSky=instance={request,compose,pausePresentation(){display.pause(snapshot(),performance.now());lifecycle.observe();},invalidate:reason=>lifecycle.invalidate(reason),get state(){return readState();},dispose({previewHandoff=true}={}){if(disposed||status.retirement)return;const owner=window.SalahRealSky===instance;status.retirement={previewHandoff};status.status='retiring';let failure=null;try{lifecycle.dispose();}catch(error){failure=error;}disposed=true;if(owner){card.classList.remove('real-sky-composed');if(display.record?.lane!=='preview'||!window.SalahSkyPreview?.frame?.current?.())card.style.removeProperty('--native-sun-cloud-mask');}const cleanup=release();frame=null;job=null;previousPresentation=null;previousSolarMask=null;status.last=null;status.status='disposed';if(failure??cleanup)throw failure??cleanup;}};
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
