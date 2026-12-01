import {nativeResultCurrent,nativeDiscMask,nativeIdentity,nativeWeatherOnlyMove,nativeDisplayLeaseCurrent,nativeDisplayWeatherSame,nativeEaseAtmosphere,nativeSkyEaseAllowed,nativeSkyEase,NATIVE_DISPLAY_LEASE_MS,NATIVE_SKY_EASE_MS,NATIVE_RESUME_EASE_HIDDEN_MS} from './native-contract.mjs';
import {renderNativeBackgroundPreview} from './native-preview.mjs';
import {NativeForegroundCapture,NativeSolarMaskPublication,nativeForegroundRows,nativeBlendDisplayBytes,nativeClearSolarMask} from './native-composition.mjs';
import {encodeNativeFrame} from './native-encoding.mjs';
import {nativeCloudDisplayFrame} from './native-cloud-transfer.mjs';
import {NativeStarPreview,joinNativeStarPreview,nativeStarPreviewRegion,nativeStarPreviewSources,nativeStarPreviewScintillationPixels} from './native-star-preview.mjs';
import {NativeScintillationLayer,NativeScintillationDriver} from './native-scintillation.mjs';

/** Immediate atmospheric owner; expensive catalogue/diffuse work stays in its
 * existing worker. A preview is never reported as a refined physical frame. */
export function startNativeSkyPreview(){
 const card=document.querySelector('.c'),host=window.SalahNativeSkyHost;
 if(!card||!host)return;
 const canvas=document.createElement('canvas');canvas.className='real-sky-preview';canvas.width=325;canvas.height=530;canvas.setAttribute('aria-hidden','true');
 // An unavailable 2D context is an unavailable optional preview, like a missing
 // card/host: nothing is attached and nothing is registered (R0021, 10.3).
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)return;
 // Construction custody: each acquisition registers its release when acquired;
 // a constructor throw unwinds only this candidate and rethrows its cause.
 const owned=[],own=release=>{owned.push(release);};
 let preview=null;
 card.prepend(canvas);own(()=>canvas.remove());
 try{
 const foreground=new NativeForegroundCapture(canvas);
 const solarPublication=new NativeSolarMaskPublication();own(()=>solarPublication.dispose());
 const background=document.createElement('canvas'),back=background.getContext('2d');background.width=325;background.height=530;
 let value=null,pendingValue=null,baseBytes=null,previewFrame=null,previousMoonBottom=0,disposed=false,lastPaint=-Infinity,raf,catalogue=window.SalahStarBootstrap??null,nativeDriven=false,catalogueRevision=0,paintedCatalogueRevision=0,catalogueRequest=0,awaiting=null,clearedReceipt=null,lease=null,transition=null,handoff=null,resumeSeed=null;
 own(()=>{disposed=true;});
 // R0035 presentation-rate scintillation of the preview's drawn bright stars:
 // the same function and star ids as the refined layer. Each published preview
 // is re-planned from its own mask and captured cloud/Moon bytes. Optional
 // owner (absent module, no producer); a failure withdraws the layer, records the
 // reason and, if its bytes may remain, repaints the preview (never clears it).
 const scintillation=typeof NativeScintillationLayer==='function'?new NativeScintillationLayer('preview'):null;
 let shownPreview=null,patchCanvas=null;
 const scintillationDriver=scintillation&&typeof NativeScintillationDriver==='function'?new NativeScintillationDriver(scintillation,{
  displayed(){const shown=shownPreview;return card.classList.contains('real-sky-composed')?'preview not presented':!shown||shown.value!==value||canvas.style.visibility!=='visible'?'no displayed preview':null;},
  context(now){
   const shown=shownPreview,sources=typeof nativeStarPreviewSources==='function'?nativeStarPreviewSources(shown.value):[];
   // Star selection depends on these sources, rows, mask presence and the presented disc (keyed in the layer).
   return {...scintillation.geometry(canvas,now),planKey:shown.rows+(shown.mask?':mask':':none'),sources,mask:shown.mask,maskRows:shown.rows,width:shown.value.raster.width,height:shown.value.raster.height,pixels:nativeStarPreviewScintillationPixels(shown.value,shown),put:(image,x,y,rects)=>{if(!patchCanvas||patchCanvas.width!==image.width||patchCanvas.height!==image.height){patchCanvas=document.createElement('canvas');patchCanvas.width=image.width;patchCanvas.height=image.height;}patchCanvas.getContext('2d').putImageData(image,0,0);if(!rects)ctx.drawImage(patchCanvas,x,y);else for(const [rx,ry,w,h] of rects)ctx.drawImage(patchCanvas,rx-x,ry-y,w,h,rx,ry,w,h);},createImageData:(w,h)=>new ImageData(w,h)};
  },
  // Rows below the published foreground are the base bytes exactly: rewrite them now; the next present() repaints
  // the foreground rows through the ordinary paint path.
  repaint(){const rows=shownPreview?.rows??0,w=canvas.width,h=canvas.height;if(baseBytes&&rows<h)ctx.putImageData(new ImageData(baseBytes.slice(w*rows*4,w*h*4),w,h-rows),0,rows);lastPaint=-Infinity;},
  report(reason){if(reason)status.scintillationError=reason;else delete status.scintillationError;},
  sceneKey:()=>shownPreview?.value
 }):null;
 // The retained final-rAF observer measured up to3.3ms after publication.
 // Reserve5ms of wall time inside (never beyond) the30 accepted-second fence.
 // This is admission headroom, not a guarantee under arbitrary OS stalls.
 const publicationReserveMs=5;
 const status={status:'pending',quality:'physical-background-preview',utcMs:null,reason:null,draws:0,publicationReserveMs,deadlineRetries:0,deadlineMisses:[]};
 const publishable=(next,s)=>nativeResultCurrent(next.job,s)&&Math.abs(s.utcMs-next.utcMs)+publicationReserveMs*Math.abs(s.timeScale??1)<=30000;
 function missed(next,reason,current=host.capture(false)){
  status.deadlineMisses.push({reason,originalUtcMs:next.utcMs,acceptedUtcMs:current.utcMs,ageMs:Math.abs(current.utcMs-next.utcMs),at:performance.now()});
  if(status.deadlineMisses.length>8)status.deadlineMisses.shift();return false;
 }
 function retain(reason,s){status.retained=true;status.reason=reason;status.publication={utcMs:s.utcMs,ageMs:Math.abs(s.utcMs-value.utcMs),at:performance.now(),retained:true};}
 function retainFirstPaint(reason,s){
  const first=window.SalahFirstPaint?.value;
  if(!first||s.paused||!publishable(first,s))return false;
  // A failed replacement has not acquired the displayed initial scene. Keep
  // its original pixels and identity until a complete current preview commits.
  status.retained=true;status.reason=reason;status.publication={utcMs:s.utcMs,ageMs:Math.abs(s.utcMs-first.utcMs),at:performance.now(),retained:true,source:'initial-head'};return true;
 }
 function retireFirstPaint(){document.querySelector('#native-first-paint')?.remove();window.SalahFirstPaint=null;}
 // R0041: the preview withdraws only the Moon detail it owns (the presenter's clearFor). A disc the refined sky composed
 // stays: hiding it left an empty slot under .real-sky-composed (contract section 11.10). all=true (awaiting input:
 // no sky owner is current) keeps the historical full withdrawal, as does a detail handle without clearFor.
 function clear(reason,all=false){lease=null;transition=null;clearedReceipt=host.capture(false).presentationDeferred?null:host.reconcileClouds();solarPublication.cancel();pendingValue=null;if(!card.classList.contains('real-sky-composed'))card.style.removeProperty('--native-sun-cloud-mask');value=null;previewFrame=null;shownPreview=null;const d=window.SalahMoonDetail;if(all||!d?.clearFor)window.SalahMoonDetail?.clear();else d.clearFor('atmospheric-preview');retireFirstPaint();status.status='pending';status.retained=false;status.reason=reason;card.classList.remove('real-sky-preview-ready');canvas.style.visibility='hidden';}
 // R0034 (ISM-SKY-017) awaiting-input is a state with one entry. Entry runs the
 // full withdrawal once. Re-entry (every frame while there are no coordinates, or
 // while paused) repeats an effect only when its own input changed: the cloud
 // reconcile when the recorded receipt is no longer current (a new publication),
 // the Moon-detail clear when the detail owner was replaced or has rendered/become
 // visible since entry, and first-paint retirement while a head still exists.
 // Everything else clear() writes is already in its withdrawn value here.
 function detailMark(){const d=window.SalahMoonDetail,st=d?.state;return {detail:d,renders:st?.renders,visible:st?.visible};}
 function awaitInput(){
  if(!awaiting){
   // R002F-A2: remember the displayed presentation's gas and matched cloud pair (display only) so a short
   // return may ease from it. Consumed once, bounded by NATIVE_RESUME_EASE_HIDDEN_MS, never shown as current.
   resumeSeed=outgoingPreview();
   clear('accepted target unavailable or hidden',true);card.classList.add('real-sky-awaiting-input');
   awaiting={receipt:clearedReceipt,...detailMark()};return;
  }
  if(!host.cloudsCurrent(awaiting.receipt))awaiting.receipt=host.reconcileClouds();
  const mark=detailMark();
  if(mark.detail&&(mark.detail!==awaiting.detail||mark.renders===undefined||mark.renders!==awaiting.renders||mark.visible!==false)){mark.detail.clear();Object.assign(awaiting,detailMark());}
  if(window.SalahFirstPaint)retireFirstPaint();
 }
 function prepareForeground(resume=false){
  const bottom=foreground.bottom(),rows=nativeForegroundRows(530,bottom,previousMoonBottom),capture=foreground.capture(rows,{resume});
  const mask=discMask(rows);
  return {bottom,rows,capture,mask,solarMask:resume?null:foreground.prepareSolarMask(capture.cloudRGBA,rows)};
 }
 function discMask(rows){
  let mask=null;
  if(catalogue){
   const disc=document.querySelector('.moon-mask-disc'),matrix=disc?.getScreenCTM();
   if(matrix&&disc.classList.contains('mask-on')&&+getComputedStyle(disc).opacity>0){const r=canvas.getBoundingClientRect();mask=nativeDiscMask(325,rows,{left:r.left,top:r.top,width:r.width,height:r.height*rows/530},matrix,Number(disc.getAttribute('r')));}
  }
  return mask;
 }
 // R002F-A2 display lease and cross-fade (docs/state-contracts/R002F.md section 10). Display only: no
 // header, accessible text, precipitation or QA authority; nativeResultCurrent stays the currentness fence.
 function displayedGas(){return value?.atmosphereRGBA??baseBytes;}
 // The decoded resource belongs to the committed pair, including pairs
 // published through a bridge. The decoder's private cache can move on.
 function heldPair(){
  const shown=shownPreview;
  return shown?.resource?{cloudRGBA:shown.cloudRGBA,resource:shown.resource}:null;
 }
 function displayedOptics(){
  return {visualWeatherJob:value.visualWeatherJob===undefined?value.job:value.visualWeatherJob,visualAtmosphere:value.visualAtmosphere??value.job.options?.atmosphere,exposure:value.raster.effectiveExposure};
 }
 function outgoingPreview(){
  if(!value||canvas.style.visibility!=='visible'||!card.classList.contains('real-sky-preview-ready')||card.classList.contains('real-sky-composed'))return null;
  return {at:performance.now(),job:value.job,gas:displayedGas(),held:heldPair(),...displayedOptics(),interrupted:!!transition};
 }
 function leaseable(s){
  if(typeof nativeDisplayLeaseCurrent!=='function'||!value||canvas.style.visibility!=='visible'||!card.classList.contains('real-sky-preview-ready'))return null;
  const now=performance.now(),kept=lease?.value===value,candidate=kept?lease:{job:value.job,value,grantedAt:now,gas:displayedGas(),held:heldPair(),...displayedOptics()};
  return nativeDisplayLeaseCurrent(candidate,s,now)?candidate:null;
 }
 // Select the actual outgoing owner first. On long return, retain only the
 // matched cloud resource as a decode bridge, independent of the old gas.
 function easeOrigin(s){
  try{
   const now=performance.now(),key=nativeIdentity(s);
   const h=handoff,r=resumeSeed;handoff=null;resumeSeed=null;
   const origin=h??r;
   if(origin){
    const was=origin.job?.native?.identity;
    if(was!==key&&!nativeWeatherOnlyMove(was,key))return {resume:!!r||h?.paused};
    const resume=!!r||h?.paused;
    const young=now-origin.at<=(resume?NATIVE_RESUME_EASE_HIDDEN_MS:NATIVE_DISPLAY_LEASE_MS);
    return {...origin,resume,gas:young&&Math.abs(s.utcMs-origin.job.observer.utcMs)<=30000?origin.gas:null,interrupted:origin.interrupted||!!h};
   }
   if(lease&&lease.value===value)return lease;
  }catch{/* no lease functions or identity: no ease */}
  return null;
 }
 function transitionStep(w){
  const t=transition,gas=w>=1?t.toGas:nativeBlendDisplayBytes(t.from,t.toGas,w);
  const visualAtmosphere=nativeEaseAtmosphere(t.fromAtmosphere,t.pre.job.options.atmosphere,w);
  const visualWeatherJob=w>=1?t.pre.job:w===0?t.fromWeatherJob:null;
  const end=t.pre.raster.effectiveExposure,start=t.fromExposure??end,exposure=w>=1?end:start+(end-start)*w;
  const pre=exposure===end?t.pre:{...t.pre,raster:{...t.pre.raster,effectiveExposure:exposure}};
  if(!catalogue)return {next:{...pre,visualAtmosphere,visualWeatherJob},pixels:new ImageData(new Uint8ClampedArray(gas),325,530)};
  if(t.starWeight!==w){
   t.stars=catalogue.render(t.pre.job,t.pre.raster.physicalState,{background:gas,exposure},visualAtmosphere);
   t.starWeight=w;
  }
  const next={...joinNativeStarPreview(pre,gas,t.stars),visualAtmosphere,visualWeatherJob};
  return {next,pixels:new ImageData(next.rgba,325,530)};
 }
 // A successor whose own mask is still decoding is presented now over the held cloud capture and its already
 // decoded mask (one matched pair), with current gas, stars and Moon. Its own decode then commits normally.
 function prepareBridge(next,pair,context,held){
   const {bottom,rows,capture:fresh,mask}=context.resume?context:prepareForegroundForBridge();
   // Cloud support ends above row 181 (mask .34), so the held capture zero-extends/truncates exactly.
   const cloudRGBA=new Uint8ClampedArray(fresh.cloudRGBA.length);cloudRGBA.set(pair.cloudRGBA.subarray(0,Math.min(pair.cloudRGBA.length,cloudRGBA.length)));
   let region=context.base.subarray(0,325*rows*4);if(next.raster.starPreview)region=nativeStarPreviewRegion(next,mask,rows);
   const image=new ImageData(nativeCloudDisplayFrame(region,cloudRGBA,fresh.moonRGBA),325,rows);
   return {...context,next,bottom,rows,capture:{...fresh,cloudRGBA,native:{...fresh.native,heldCloudCapture:held}},mask,image,held};
 }
 function prepareForegroundForBridge(){
  const bottom=foreground.bottom(),rows=nativeForegroundRows(530,bottom,previousMoonBottom);
  return {bottom,rows,capture:foreground.capture(rows),mask:discMask(rows)};
 }
 function bridge(next,pair,context=solarPublication.pendingContext){
  if(!pair||!context)return;
  try{
   publishPreview(pair.resource.mask,prepareBridge(next,pair,context,true),pair.resource);
  }catch{/* the pending successor still publishes normally */}
 }
 function finishPreview(solarMask,prepared,resource){
  // The decoder owns cloud bytes only. During a bridge, replace those bytes
  // atomically but keep the newest gas/ease step and sample the Moon anew.
  if(value?.job===prepared.next.job&&status.composition?.heldCloudCapture&&host.cloudsCurrent(prepared.capture.cloudAuthority)){
   const authority=prepared.capture.cloudAuthority;
   prepared=prepareBridge(value,{cloudRGBA:prepared.capture.cloudRGBA},{...prepared,pixels:null,base:baseBytes},false);
   prepared.capture.cloudAuthority=prepared.capture.native.cloudAuthority=authority;
  }
  return publishPreview(solarMask,prepared,resource);
 }
 function retryPreview(retried){if(!retried){status.deadlineRetries++;update(true);}else clear(status.deadlineMisses.at(-1)?.reason??'preview deadline');return false;}
 function paintFailed(e,next,retried){
   if(disposed||card.classList.contains('real-sky-composed'))return;
   const reason=String(e.message??e);
    if(value){const retained=host.capture(false);if(!retained.paused&&publishable(value,retained)&&host.cloudsCurrent(status.composition?.cloudAuthority))retain(reason,retained);else{missed(value,'preview exception lacks currentness headroom: '+reason,retained);clear(reason);retryPreview(retried);}}
    else{
     const retained=host.capture(false);
     if(!retainFirstPaint(reason,retained)){
      clear(reason);
      if(!retained.paused&&!publishable(next,retained)){missed(next,'preview exception lacks currentness headroom: '+reason,retained);retryPreview(retried);}
     }
    }
 }
 function rejectPreview(error,prepared){paintFailed(error,prepared.next,prepared.retried);}
 function publishPreview(solarMask,prepared,resource){
  const {next,pixels,base,image,revision,retried,bottom,rows,capture}=prepared;
    if(!prepared.held&&pendingValue?.job===next.job)pendingValue=null;
    if(disposed||card.classList.contains('real-sky-composed')||catalogueRevision!==revision)return false;
    if(!prepared.resume&&!host.cloudsCurrent(capture.cloudAuthority)){missed(next,'preview cloud authority superseded during mask decode');return retryPreview(retried);}
    const accepted=host.capture(false);
    if(!!accepted.presentationDeferred!==!!prepared.resume)return false;
    if(accepted.paused||!publishable(next,accepted)){
     missed(next,'preview superseded during mask decode',accepted);return retryPreview(retried);
    }
     // Finish the fallible lunar join before replacing the displayed background
     // or its identity. A failed candidate must not be called a retained frame.
     const nextFrame=pixels||!previewFrame?{preview:true,raster:next.raster,current:()=>nativeResultCurrent(next.job,host.capture(false))}:previewFrame;
     window.SalahMoonDetail?.compose(nextFrame,encodeNativeFrame);
    const published=host.capture(false);
    if(!!published.presentationDeferred!==!!prepared.resume)return false;
    if(published.paused||!publishable(next,published)){
     missed(next,'preview final publication lacks currentness headroom',published);clear('preview final publication expired');return retryPreview(retried);
    }
     if(!prepared.resume&&!host.cloudsCurrent(capture.cloudAuthority)){missed(next,'preview cloud authority superseded during detail composition');return retryPreview(retried);}
     // The decoded mask, immutable foreground and completed detail commit in
     // one turn. Until here the previous background and ownership stay intact.
     if(pixels)ctx.putImageData(pixels,0,0);
     ctx.putImageData(image,0,0);card.style.setProperty('--native-sun-cloud-mask',solarMask);
     previousMoonBottom=bottom;previewFrame=nextFrame;value=next;baseBytes=base;if(pixels)paintedCatalogueRevision=revision;
     shownPreview={value:next,mask:prepared.mask,rows,cloudRGBA:capture.cloudRGBA,moonRGBA:capture.moonRGBA,resource};
     // The first current frame can ease over either matched pair.
     if(lease&&lease.value!==next)lease=null;
     if(transition&&transition.startedAt===null&&next.job===transition.pre.job)transition.startedAt=Math.max(performance.now(),transition.holdUntil);
     Object.assign(status,{status:'ready',quality:next.quality,retained:false,utcMs:next.utcMs,native:next.native,solarAltitudeDeg:next.raster.physicalState.sun.altDeg,display:next.raster.displayPresentation,diagnostics:next.diagnostics,catalogue:next.raster.starPreview??null,reason:null});
    canvas.style.visibility='visible';retireFirstPaint();card.classList.add('real-sky-preview-ready');
    status.publication={utcMs:published.utcMs,ageMs:published.utcMs-next.utcMs,at:performance.now()};
    status.composition={...capture.native,updatedRows:rows,atmosphere:'foreground path retained',cloudApplications:1,resumeBridge:!!prepared.resume};status.draws++;lastPaint=performance.now();
    // R0035: modulate the new publication in this same turn (no base-star frame between modulated frames).
    scintillationDriver?.published({...published,overlay:card.classList.contains('settings-open')},lastPaint);
    return true;
 }
 function paint(next=value,pixels=null,prepared=null,retried=false){
  if(!next||disposed)return;
  const current=host.capture(false);if(current.paused||!nativeResultCurrent(next.job,current))return missed(next,'preview target changed, hidden or expired',current);
  const revision=catalogueRevision;

  try{
   prepared=prepared??prepareForeground();
   const {bottom,rows,capture,mask,solarMask}=prepared,base=pixels?pixels.data:baseBytes;
   let region=base.subarray(0,325*rows*4);
   if(next.raster.starPreview)region=nativeStarPreviewRegion(next,mask,rows);
   const bytes=nativeCloudDisplayFrame(region,capture.cloudRGBA,capture.moonRGBA);
   if(!nativeResultCurrent(next.job,host.capture(false)))return missed(next,'preview superseded during cloud composition');
   const image=new ImageData(bytes,325,rows);
   pendingValue=next;
   // The existing foreground record owns immutable publication inputs. Stable
   // handlers avoid new functions when the decoded mask is reused.
   prepared.next=next;prepared.pixels=pixels;prepared.base=base;prepared.image=image;
   prepared.revision=revision;prepared.retried=retried;
   solarPublication.publish(solarMask,finishPreview,rejectPreview,prepared);
  }catch(e){paintFailed(e,next,retried);}
 }
 function update(retried=false,resume=false){
  if(disposed)return;
  const s=host.capture(false);
  // Initial CSS pixels are a separate displayed owner while decode is pending.
  // Validate their original job as well as the candidate and current preview.
  const first=window.SalahFirstPaint?.value;
  if(first&&!nativeResultCurrent(first.job,s))retireFirstPaint();
  if(!s.sceneIdentity||s.lat==null||s.lon==null||s.paused){awaitInput();return;}
  if(!!s.presentationDeferred!==resume)return;
  const resumed=!!awaiting;awaiting=null;card.classList.remove('real-sky-awaiting-input');
  if(card.classList.contains('real-sky-composed')){solarPublication.cancel();return;}
  // Retry once with a fresh snapshot and real UTC, never relabel an old result.
  // An unchanged decoded mask supports same-turn recovery. A changed mask must
  // finish decoding; only an independently current old frame may remain meanwhile.
  try{
   let refreshPair=null;
   if(value&&!nativeResultCurrent(value.job,s)){
    const kept=leaseable(s);
    if(kept){lease=kept;transition=null;}
    else{
     const key=value.job.native?.identity;
     if(key&&nativeIdentity(s)===key)refreshPair=heldPair();
     clear('preview target changed or expired');
    }
   }
   if(pendingValue&&!publishable(pendingValue,s)){solarPublication.cancel();pendingValue=null;}
   if(!resume)host.reconcileClouds();
   if(solarPublication.pending&&!host.cloudsCurrent(solarPublication.pendingContext?.capture?.cloudAuthority)){solarPublication.cancel();pendingValue=null;}
   if(solarPublication.pending){
    if(value&&publishable(value,s)&&shownPreview?.value===value&&status.composition?.heldCloudCapture){
     const step=transition?.startedAt!=null?transitionStep(nativeSkyEase((performance.now()-transition.startedAt)/NATIVE_SKY_EASE_MS)):null;
     bridge(step?.next??value,heldPair(),{next:step?.next??value,pixels:step?.pixels??null,base:step?.pixels.data??baseBytes,revision:catalogueRevision,retried});
    }
    return;
   }
   // Fast playback needs room for calculation AND the next compositor turn
   // inside the unchanged 30 accepted-second fence. Do not wait until 20s old.
   if(resume||!value||handoff||catalogueRevision!==paintedCatalogueRevision||!nativeResultCurrent(value.job,s)||Math.abs(s.utcMs-value.utcMs)>(Math.abs(s.timeScale??1)>10?10000:20000)){
    // Read native foreground/layout BEFORE starting the numerical job. These
    // synchronous presentation snapshots cannot change target in this turn,
    // and must not consume its30s accepted-UTC budget at accelerated rates.
    // Keep the job's real accepted UTC; never post-date an old calculation.
    const prepared=prepareForeground(resume),anchor=host.capture().solarAnchor,fresh=host.capture(false);
    const first=window.SalahFirstPaint?.value;
    let next=!resume&&!resumed&&!handoff&&first&&nativeResultCurrent(first.job,fresh)?first:renderNativeBackgroundPreview({...fresh,solarAnchor:anchor});
    if(!nativeResultCurrent(next.job,host.capture(false))){missed(next,'preview superseded before publication');retryPreview(retried);return;}
    const image=new ImageData(next.rgba??encodeNativeFrame(next.raster.linear,next.raster.effectiveExposure),next.raster.width,next.raster.height);
    // The ordinary raster is already at the card footprint. Preserve its
    // encoded bytes directly; a canvas upload/readback adds no information.
    // Accelerated-clock rasters still use the existing resampling path.
    let pixels=image;
    if(image.width!==325||image.height!==530){
     const tile=document.createElement('canvas');tile.width=image.width;tile.height=image.height;tile.getContext('2d').putImageData(image,0,0);
     back.drawImage(tile,0,0,325,530);pixels=back.getImageData(0,0,325,530);
    }
    // Preserve display extinction with gas during the expiry hold. Projection,
    // lunar occlusion and the scintillation owner use the new accepted job.
    const origin=easeOrigin(fresh),ease=!!origin?.gas&&nativeSkyEaseAllowed(fresh)&&next!==first&&!next.raster.starPreview&&
     (origin.interrupted&&!origin.resume||!nativeDisplayWeatherSame(origin.visualWeatherJob,next.job));
    const holdUntil=ease&&next.job.native?.weatherAccepted===false&&Number.isFinite(origin.grantedAt)?origin.grantedAt+NATIVE_DISPLAY_LEASE_MS:-Infinity;
    transition=null;
    if(ease)transition={pre:next,toGas:pixels.data,from:origin.gas,fromExposure:origin.exposure,fromAtmosphere:origin.visualAtmosphere,fromWeatherJob:origin.visualWeatherJob??null,startedAt:null,holdUntil};
    else if(catalogue&&!next.raster.starPreview){const stars=catalogue.render(next.job,next.raster.physicalState,{background:pixels.data,exposure:next.raster.effectiveExposure});next=joinNativeStarPreview(next,pixels.data,stars);pixels=new ImageData(next.rgba,325,530);}
    if(transition)({next,pixels}=transitionStep(0));
    if(!nativeResultCurrent(next.job,host.capture(false))){missed(next,'preview superseded during display preparation');retryPreview(retried);return;}
    const neutral=()=>({resource:nativeClearSolarMask,cloudRGBA:new Uint8ClampedArray(0)});
    if(resume)bridge(next,origin?.held??neutral(),{...prepared,resume,pixels,base:pixels.data,revision:catalogueRevision,retried});
    else if(paint(next,pixels,prepared,retried)===false)retryPreview(retried);
    else if(solarPublication.pending)bridge(next,origin?.held??refreshPair??((resumed||origin?.resume)?neutral():null));
    return;
   }
   if(transition?.startedAt!=null&&performance.now()>=transition.startedAt){
    const w=nativeSkyEase((performance.now()-transition.startedAt)/NATIVE_SKY_EASE_MS),step=transitionStep(w);if(w>=1)transition=null;
    if(paint(step.next,step.pixels,null,retried)===false)retryPreview(retried);return;
   }
   if(paint(value,null,null,retried)===false)retryPreview(retried);
   }catch(e){const reason=String(e.message??e);if(value){const retained=host.capture(false);if(!retained.paused&&publishable(value,retained)&&host.cloudsCurrent(status.composition?.cloudAuthority))retain(reason,retained);else{missed(value,'preview preparation exception lacks currentness headroom: '+reason,retained);retryPreview(retried);}}else if(!retainFirstPaint(reason,host.capture(false)))clear(reason);}
 }
 function present(now){if(disposed)return;const s=host.capture(false);if(!card.classList.contains('real-sky-composed')&&(handoff||status.composition?.resumeBridge||catalogueRevision!==paintedCatalogueRevision||Math.abs(s.timeScale??1)>10||!value||!nativeResultCurrent(value.job,s)||now-lastPaint>100))update();if(!card.classList.contains('real-sky-composed')&&!s.paused)scintillationDriver?.tick({...s,overlay:card.classList.contains('settings-open')},now);else if(scintillation?.context)scintillation.withdraw('preview not presented');}
 function tick(now){if(disposed||nativeDriven)return;present(now);raf=requestAnimationFrame(tick);}
 window.SalahSkyPreview=preview={update,clear,pause:awaitInput,resume:()=>update(false,true),
 renderTransitionStars(job,state,atmosphere){return catalogue?.render(job,state,null,atmosphere,{full:true});},
 // R002F-A2 (display only): whether the displayed preview is superseded only by weather, and a refined
 // presenter's expiring lease hand-off (matched cloud capture, its decoded mask, displayed gas).
 leasable(){return !!leaseable(host.capture(false));},hold(pair){handoff=pair?{...pair,held:pair.resource?.mask===pair.mask?{cloudRGBA:pair.cloudRGBA,resource:pair.resource}:null,at:performance.now()}:null;},present(now){
  // Native's final paint opportunity follows its UI and cloud updates. Once
  // available it owns ongoing presentation; independent bootstrap rAF must
  // not run before native paint and spend the current sky's remaining age.
  if(!nativeDriven){nativeDriven=true;cancelAnimationFrame(raf);}present(now);
 },async admitCatalogue(pack){
  // Validation/parsing and first stellar composition must not occupy the same
  // startup task. Keep the ORIGINAL current atmosphere until the next native
  // paint atomically replaces it; that paint rechecks target/epoch/30s age.
  // Clearing the preview here both stalled controls and caused a needless gap.
   const revision=++catalogueRequest;status.catalogueError=null;
  try{
   const next=pack?await NativeStarPreview.create(pack):window.SalahStarBootstrap??null;
   if(disposed||revision!==catalogueRequest)return;
   // Asset reset revokes pending admission, but the same bootstrap is not a
   // new displayed catalogue. Avoid rebuilding a current sky before first paint.
   if(catalogue!==next){catalogue=next;catalogueRevision++;}
  }catch(error){if(!disposed&&revision===catalogueRequest)status.catalogueError=String(error.message??error);}
 },get frame(){return previewFrame;},get state(){return structuredClone(status);},get scintillation(){return scintillation?{...scintillation.state,brightest:scintillation.state.brightest&&{...scintillation.state.brightest}}:null;},dispose(){
  // R0034 single idempotent terminal transition: the same owned releases as a
  // failed construction (publication, canvas, registry slot and ready class only
  // while this instance is registered), so a successor is never touched.
  if(disposed)return;disposed=true;retireFirstPaint();catalogue=null;cancelAnimationFrame(raf);
  let failure=null;while(owned.length){try{owned.pop()();}catch(error){failure??=error;}}if(failure)throw failure;
 }};
 own(()=>{if(window.SalahSkyPreview===preview){window.SalahSkyPreview=undefined;card.classList.remove('real-sky-preview-ready');}});
 update();raf=requestAnimationFrame(tick);
 }catch(error){
  let cleanup=null;while(owned.length){try{owned.pop()();}catch(e){cleanup??=e;}}
  if(cleanup&&error&&typeof error==='object')try{error.cleanupError=cleanup;}catch{/* frozen cause */}
  throw error;
 }
}
