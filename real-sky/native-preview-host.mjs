import {nativeResultCurrent,nativeDiscMask,nativeIdentity,nativeWeatherOnlyMove} from './native-contract.mjs';
import {renderNativeBackgroundPreview} from './native-preview.mjs';
import {NativeForegroundCapture,NativeSolarMaskPublication,nativeForegroundRows,nativeCalendarRegion,nativeClearSolarMask,isNativeClearSolarMask} from './native-composition.mjs';
import {encodeNativeFrame} from './native-encoding.mjs';
import {nativeCloudDisplayFrame} from './native-cloud-transfer.mjs';
import {NativeStarPreview,joinNativeStarPreview,registerNativeStarPreview,nativeStarPreviewRegion,nativeStarPreviewSources,nativeStarPreviewSample,nativeStarPreviewScintillationPixels} from './native-star-preview.mjs';
import {NativeScintillationLayer,NativeScintillationDriver} from './native-scintillation.mjs';
import {getNativeDisplayedSky,NATIVE_DISPLAY_PAIR_MS} from './native-displayed-state.mjs';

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
 const display=getNativeDisplayedSky(window);
 const background=document.createElement('canvas'),back=background.getContext('2d');background.width=325;background.height=530;
 let value=null,pendingValue=null,baseBytes=null,previewFrame=null,previousMoonBottom=0,disposed=false,lastPaint=-Infinity,raf,catalogue=window.SalahStarBootstrap??null,nativeDriven=false,catalogueRevision=0,paintedCatalogueRevision=0,catalogueRequest=0,awaiting=null,clearedReceipt=null;
 own(()=>{disposed=true;});
 // R0035 presentation-rate scintillation of the preview's drawn bright stars:
 // the same function and star ids as the refined layer. Each published preview
 // is re-planned from its own mask and captured cloud/Moon bytes. Optional
 // owner (absent module, no producer); a failure withdraws the layer, records the
 // reason and, if its bytes may remain, repaints the preview (never clears it).
 const scintillation=typeof NativeScintillationLayer==='function'?new NativeScintillationLayer('preview'):null;
 let shownPreview=null,patchCanvas=null;
 const scintillationDriver=scintillation&&typeof NativeScintillationDriver==='function'?new NativeScintillationDriver(scintillation,{
  displayed(){const shown=shownPreview;return card.classList.contains('real-sky-composed')?'preview not presented':!shown||canvas.style.visibility!=='visible'?'no displayed preview':null;},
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
 function retain(reason,s){status.retained=true;status.reason=reason;status.publication={utcMs:s.utcMs,ageMs:Math.abs(s.utcMs-shownPreview.value.utcMs),at:performance.now(),retained:true};}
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
 function clear(reason,all=false){clearedReceipt=host.capture(false).presentationDeferred?null:host.reconcileClouds();solarPublication.cancel();pendingValue=null;if(!card.classList.contains('real-sky-composed'))card.style.removeProperty('--native-sun-cloud-mask');value=null;previewFrame=null;shownPreview=null;baseBytes=null;const d=window.SalahMoonDetail;if(all||!d?.clearFor)window.SalahMoonDetail?.clear();else d.clearFor('atmospheric-preview');retireFirstPaint();status.status='pending';status.retained=false;status.reason=reason;card.classList.remove('real-sky-preview-ready');canvas.style.visibility='hidden';}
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
   display.pause(host.capture(false),performance.now());
   clear('accepted target unavailable or hidden',true);card.classList.add('real-sky-awaiting-input');
   awaiting={receipt:clearedReceipt,...detailMark()};return;
  }
  if(!host.cloudsCurrent(awaiting.receipt))awaiting.receipt=host.reconcileClouds();
  const mark=detailMark();
  if(mark.detail&&(mark.detail!==awaiting.detail||mark.renders===undefined||mark.renders!==awaiting.renders||mark.visible!==false)){mark.detail.clear();Object.assign(awaiting,detailMark());}
  if(window.SalahFirstPaint)retireFirstPaint();
 }
 function prepareForeground(resume=false,solar=true){
  const bottom=foreground.bottom(),rows=nativeForegroundRows(530,bottom,previousMoonBottom),capturedAt=performance.now(),capture=foreground.capture(rows,{resume});
  return {bottom,rows,capture,mask:catalogue?discMask(rows):null,capturedAt,solarMask:solar&&!resume?foreground.prepareSolarMask(capture.cloudRGBA,rows):null};
 }
 function discMask(rows){
  let mask=null;
  const disc=document.querySelector('.moon-mask-disc'),matrix=disc?.getScreenCTM();
  if(matrix&&disc.classList.contains('mask-on')&&+getComputedStyle(disc).opacity>0){const r=canvas.getBoundingClientRect();mask=nativeDiscMask(325,rows,{left:r.left,top:r.top,width:r.width,height:r.height*rows/530},matrix,Number(disc.getAttribute('r')));}
  return mask;
 }
 // A view adapts an already admitted shared frame to this existing painter.
 // It owns no outgoing endpoint or ease. Ordinary preview bytes pass through.
 const displayViews=new WeakMap(),displayRasterBytes=new WeakMap();
 function displayView(shown){
  let view=displayViews.get(shown);if(view)return view;
  const r=shown.raster;let rgba=shown.rgba??r.encodedRGBA,atmosphereRGBA=shown.atmosphereRGBA??r.gasRGBA;
  if(!rgba||!atmosphereRGBA){
   // Metadata wrappers may change while the held physical raster is the same.
   // Convert that immutable raster once; ordinary prepared previews allocate
   // no cache entry and retain their existing encoded planes exactly.
   let bytes=displayRasterBytes.get(r);
   if(!bytes){
    rgba??=encodeNativeFrame(r.linear,r.effectiveExposure);
    atmosphereRGBA??=r.stellarLinear?encodeNativeFrame(r.skyBackgroundLinear??r.backgroundLinear,r.effectiveExposure):rgba;
    bytes={rgba,atmosphereRGBA};displayRasterBytes.set(r,bytes);
   }else{rgba??=bytes.rgba;atmosphereRGBA??=bytes.atmosphereRGBA;}
  }
  view=shown.rgba===rgba&&shown.atmosphereRGBA===atmosphereRGBA?shown:{...shown,rgba,atmosphereRGBA};
  if(r.stellarLinear&&r.width===325&&r.height===530)registerNativeStarPreview(view);
  displayViews.set(shown,view);return view;
 }
 function selectedPresentation(s,resume=false){
  const now=performance.now(),shown=display.offer('preview',value,value.job,s,now,{resume,stellarSample:nativeStarPreviewSample(value)});if(!shown)return null;
  if(!resume)return {shown,view:displayView(shown)};
  // One bounded bright-catalogue sample on return. Geometry comes from this
  // restoring task; extinction and gas come from the actual displayed owner.
  const view=displayView(shown),gas=view.atmosphereRGBA,E=view.raster.effectiveExposure;
  const atmosphere=shown.visualAtmosphere??view.raster.atmosphere??value.job.options.atmosphere;
  const pre={...value,raster:{...value.raster,effectiveExposure:E}};
  let joined={...pre,rgba:gas,atmosphereRGBA:gas};
  if(catalogue){
   const opticalJob={...value.job,options:{...value.job.options,atmosphere}};
   const stars=catalogue.render(opticalJob,value.raster.physicalState,{background:gas,exposure:E},atmosphere);
   joined=joinNativeStarPreview(pre,gas,stars);
  }
  const projected=display.reproject(shown,joined,value.job,s,performance.now(),nativeStarPreviewSample(joined));
  return projected?{shown:projected,view:displayView(projected)}:null;
 }
 function preparePublication(presentation,prepared,{resume=false,held=false,pair=null,retried=false}={}){
  const {shown,view:next}=presentation,{bottom,rows}=prepared,r=next.raster;
  const stellar=r.stellarLinear&&r.width===325&&r.height===530;
  // A borrowed refined plane may contain stars even if the local bright
  // catalogue was unavailable. Its calendar mask still belongs to this paint.
  const mask=!catalogue&&stellar?discMask(rows):prepared.mask;
  let capture=prepared.capture;
  const contribution=pair?.contribution??display.contribution(host.capture(false),performance.now());
  const cloudGain=contribution.gain;
  if(pair){
   const cloudRGBA=new Uint8ClampedArray(325*rows*4);
   cloudRGBA.set(pair.cloudRGBA.subarray(0,Math.min(pair.cloudRGBA.length,cloudRGBA.length)));
   const cloudStats=pair.cloudStats??(isNativeClearSolarMask(pair.resource)?{maxCloudAlpha:0,meanCloudAlpha:0}:null);
   capture={...capture,cloudRGBA,cloudVisual:pair.cloudVisual??null,native:{...capture.native,...cloudStats}};
  }
  const base=next.rgba;
  let region=base.subarray(0,325*rows*4);
  // A borrowed refined/prepared frame may also contain unresolved starlight.
  // Its complete calendar operator remains exact; ordinary previews keep the
  // original encoded-byte shortcut and its ordinary publication cadence.
  if(r.diffusePhysicalLinear)region=encodeNativeFrame(nativeCalendarRegion(r,mask,rows),r.effectiveExposure);
  else if(stellar)region=nativeStarPreviewRegion(next,mask,rows);
  const image=new ImageData(nativeCloudDisplayFrame(region,capture.cloudRGBA,capture.moonRGBA,cloudGain),325,rows);
  const pixels=shownPreview?.shown===shown&&baseBytes===base?null:new ImageData(base,325,530);
  return {...prepared,next,shown,producer:value,job:next.job,pixels,base,image,bottom,rows,capture,mask,capturedAt:pair?.capturedAt??prepared.capturedAt,
   revision:catalogueRevision,retried,resume,held,detailClouds:!!pair,cloudGain,cloudContribution:contribution,pairDeadline:pair?.deadline??null,pairCloudAuthority:pair?.cloudAuthority??capture.cloudAuthority};
 }
 function retryPreview(retried,resume=false){if(!retried){status.deadlineRetries++;update(true,resume);}else clear(status.deadlineMisses.at(-1)?.reason??'preview deadline');return false;}
 function paintFailed(e,next,retried){
  if(disposed||card.classList.contains('real-sky-composed'))return;
  host.reconcileClouds();
  const reason=String(e.message??e),current=host.capture(false);
  if(shownPreview&&display.retainPublication(shownPreview.shown,shownPreview.job,current,performance.now())){
   // The failed candidate never became the displayed owner. Preserve that
   // owner and let the next ordinary opportunity prepare its own fresh retry.
   value=null;retain(reason,current);return;
  }
  if(retainFirstPaint(reason,current))return;
  clear(reason);
  if(next&&!current.paused&&!publishable(next,current)){missed(next,'preview exception lacks currentness headroom: '+reason,current);retryPreview(retried);}
 }
 function rejectPreview(error,prepared){pendingValue=null;paintFailed(error,prepared.next,prepared.retried);}
 function replaceInvalidPair(current,resume,retried){
  const presentation=selectedPresentation(current,resume);if(!presentation)return false;
  return bridge(presentation,prepareForeground(resume,false),resume,retried,true);
 }
 function publishPreview(baseSolarMask,prepared,resource){
  const {next,shown,job,pixels,base,image,revision,retried,bottom,rows,capture,mask,resume,held}=prepared;
  if(disposed||card.classList.contains('real-sky-composed')||catalogueRevision!==revision)return false;
  const accepted=host.capture(false);
  if(!!accepted.presentationDeferred!==!!resume)return false;
  if(!publishable(next,accepted)||!display.admissible(shown,job,accepted,performance.now())){
   missed(next,'preview superseded before publication',accepted);return retryPreview(retried,resume);
  }
  const pair={cloudRGBA:capture.cloudRGBA,resource,cloudAuthority:prepared.pairCloudAuthority??capture.cloudAuthority,
   cloudVisual:capture.cloudVisual,cloudStats:{maxCloudAlpha:capture.native.maxCloudAlpha,meanCloudAlpha:capture.native.meanCloudAlpha},
   capturedAt:prepared.capturedAt,deadline:prepared.pairDeadline??undefined,gain:prepared.cloudGain,contribution:prepared.cloudContribution};
  if(!display.pairAdmissible(pair,accepted,performance.now(),{held}))return replaceInvalidPair(accepted,resume,retried);
  const solarMask=display.solarMask(pair);
  // Complete every fallible foreground/detail operation before publishing.
  // The shared commit uses this final guarded sample in the same synchronous
  // task, after the actual canvas and matching mask have both been installed.
  const nextFrame={preview:true,raster:next.raster,current:()=>display.admissible(shown,job,host.capture(false),performance.now())};
  const detailClouds=held||prepared.detailClouds||prepared.cloudGain!==1||capture.cloudVisual&&capture.cloudVisual!==host.cloudVisual?.()?
   {rgba:capture.cloudRGBA,width:canvas.width,height:canvas.height,rows,gain:prepared.cloudGain}:undefined;
  window.SalahMoonDetail?.compose(nextFrame,encodeNativeFrame,detailClouds);
  const published=host.capture(false),at=performance.now();
  if(!!published.presentationDeferred!==!!resume)return false;
  if(!publishable(next,published)||!display.admissible(shown,job,published,at)){
   missed(next,'preview final publication lacks currentness headroom',published);return retryPreview(retried,resume);
  }
  if(!display.pairAdmissible(pair,published,at,{held}))return replaceInvalidPair(published,resume,retried);
  const stellarUtcMs=shown.nativeDisplay?.stellarUtcMs??next.raster.starPreview?.utcMs??next.utcMs;
  const nextStatus={status:'ready',quality:next.quality??'shared-physical-sky-display',retained:false,utcMs:next.utcMs,native:next.native,
   solarAltitudeDeg:next.raster.physicalState.sun.altDeg,display:next.raster.displayPresentation,diagnostics:next.diagnostics,
   catalogue:next.raster.starPreview??(next.sources&&next.raster.stellarLinear?{utcMs:stellarUtcMs,quality:'display-prepared-catalogue'}:null),reason:null};
  if(pixels)ctx.putImageData(pixels,0,0);
  ctx.putImageData(image,0,0);card.style.setProperty('--native-sun-cloud-mask',solarMask);
  if(!display.commit('preview',shown,job,pair,published,at,{held}))return false;
  solarPublication.acknowledge(resource);
  previousMoonBottom=bottom;previewFrame=nextFrame;baseBytes=base;if(pixels)paintedCatalogueRevision=revision;
  shownPreview={shown,value:next,job,mask,rows,cloudRGBA:capture.cloudRGBA,moonRGBA:capture.moonRGBA,resource,cloudGain:prepared.cloudGain};
  Object.assign(status,nextStatus);
  canvas.style.visibility='visible';retireFirstPaint();card.classList.add('real-sky-preview-ready');
  status.publication={utcMs:published.utcMs,ageMs:published.utcMs-next.utcMs,at};
  status.composition={...capture.native,cloudAuthority:capture.cloudAuthority,updatedRows:rows,atmosphere:'foreground path retained',cloudApplications:1,heldCloudCapture:!!held,resumeBridge:!!resume,
   cloudGain:prepared.cloudGain,baseMaxCloudAlpha:capture.native.maxCloudAlpha,baseMeanCloudAlpha:capture.native.meanCloudAlpha,
   maxCloudAlpha:capture.native.maxCloudAlpha*prepared.cloudGain,meanCloudAlpha:capture.native.meanCloudAlpha*prepared.cloudGain};
  status.displayed={utcMs:next.utcMs,stellarUtcMs,gasOriginUtcMs:shown.nativeDisplay?.gasOriginUtcMs??next.utcMs};
  status.draws++;lastPaint=at;
  scintillationDriver?.published({...published,overlay:card.classList.contains('settings-open')},at);
  return true;
 }
 function resourceCurrent(prepared,s){
  const key=nativeIdentity(s);
  return !s.paused&&!!s.sceneIdentity&&(prepared.resourceIdentity===key||nativeWeatherOnlyMove(prepared.resourceIdentity,key))&&host.cloudsCurrent(prepared.capture.cloudAuthority);
 }
 function sameSolarAlpha(a,b){
  for(let i=3,n=Math.max(a.length,b.length);i<n;i+=4)if((a[i]??0)!==(b[i]??0))return false;
  return true;
 }
 function finishPreview(solarMask,prepared,resource){
  pendingValue=null;
  if(disposed||card.classList.contains('real-sky-composed'))return false;
  const current=host.capture(false);
  if(current.presentationDeferred||!resourceCurrent(prepared,current))return false;
  // Cached/clear resources finish synchronously inside the original paint;
  // their already captured foreground is still the current task's snapshot.
  if(prepared.inPublish)return publishPreview(solarMask,prepared,resource);
  // An ordinary short decode keeps the established capture and sampling
  // cadence. A changed producer, shared preparation or expired pair takes the
  // fresh-foreground path below; producer identity is never an admission rule.
  if(value===prepared.producer&&prepared.shown===value&&!value.nativeDisplay?.prepared&&
     performance.now()-prepared.capturedAt<NATIVE_DISPLAY_PAIR_MS&&publishable(value,current)&&
     display.admissible(prepared.shown,prepared.job,current,performance.now())&&
     display.pairAdmissible({...prepared.capture,resource,capturedAt:prepared.capturedAt,gain:prepared.cloudGain,contribution:prepared.cloudContribution},current,performance.now()))return publishPreview(solarMask,prepared,resource);
  if(!value||!publishable(value,current)){missed(prepared.next,'preview producer refreshed during mask decode',current);return retryPreview(prepared.retried);}
  // The decoded resource proves its own scene and cloud receipt. A routine
  // producer replacement never invalidates it by pointer identity. Join it to
  // the latest shared sky and a freshly captured Moon, not its old sky raster.
  const presentation=selectedPresentation(current);if(!presentation)return false;
  const foregroundNow=prepareForeground(false,false),fresh=foregroundNow.capture;
  const matches=sameSolarAlpha(prepared.capture.cloudRGBA,fresh.cloudRGBA);
  if(!matches&&performance.now()-prepared.capturedAt>=NATIVE_DISPLAY_PAIR_MS)return false;
  const cloudNative=matches?fresh.native:prepared.capture.native;
  const pair={cloudRGBA:matches?fresh.cloudRGBA:prepared.capture.cloudRGBA,cloudVisual:matches?fresh.cloudVisual:prepared.capture.cloudVisual,resource,capturedAt:matches?foregroundNow.capturedAt:prepared.capturedAt,
   cloudStats:{maxCloudAlpha:cloudNative.maxCloudAlpha,meanCloudAlpha:cloudNative.meanCloudAlpha}};
  const ready=preparePublication(presentation,foregroundNow,{pair,retried:prepared.retried});
  ready.capture.cloudAuthority=prepared.capture.cloudAuthority;
  ready.capture.native={...ready.capture.native,cloudAuthority:prepared.capture.cloudAuthority};
  return publishPreview(solarMask,ready,resource);
 }
 function bridge(presentation,prepared,resume=false,retried=false,force=false){
  const current=host.capture(false),now=performance.now();
  if(!force&&!resume&&!display.bridgeNeeded(presentation.shown,now,solarPublication.pendingContext?.preparingAt??prepared.capturedAt))return;
  const freshPair=resume?null:display.pairForCapture(prepared.capture,current,now);
  const pair=freshPair??display.pair(current,now)??(resume?{cloudRGBA:new Uint8ClampedArray(0),resource:nativeClearSolarMask,cloudStats:{maxCloudAlpha:0,meanCloudAlpha:0}}:null);
  if(!pair)return;
  const ready=preparePublication(presentation,prepared,{pair,resume,held:!freshPair,retried});
  return publishPreview(pair.resource.mask,ready,pair.resource);
 }
 function paint(presentation,prepared=null,retried=false,resume=false){
  if(!presentation||disposed)return;
  try{
   prepared??=prepareForeground(resume,!solarPublication.pending);
   if(resume)return bridge(presentation,prepared,true,retried);
   if(solarPublication.pending)return bridge(presentation,prepared,false,retried);
   const ready=preparePublication(presentation,prepared,{retried});
   ready.preparingAt=prepared.capturedAt;
   ready.resourceIdentity=nativeIdentity(host.capture(false));pendingValue=value;
   ready.inPublish=true;
   try{solarPublication.publish(prepared.solarMask,finishPreview,rejectPreview,ready);}finally{delete ready.inPublish;}
   if(solarPublication.pending)return bridge(presentation,prepared,false,retried);
  }catch(error){paintFailed(error,presentation.view,retried);}
 }
 function update(retried=false,resume=false){
  if(disposed)return;
  const s=host.capture(false);
  const first=window.SalahFirstPaint?.value;
  if(first&&!nativeResultCurrent(first.job,s))retireFirstPaint();
  if(!s.sceneIdentity||s.lat==null||s.lon==null||s.paused){awaitInput();return;}
  if(!!s.presentationDeferred!==resume)return;
  const returned=!!awaiting;awaiting=null;card.classList.remove('real-sky-awaiting-input');
  if(card.classList.contains('real-sky-composed')){solarPublication.cancel();pendingValue=null;return;}
  if(resume||returned)display.resume(s,performance.now());else display.observe(s,performance.now());
  try{
   if(!resume)host.reconcileClouds();
   if(solarPublication.pending&&!resourceCurrent(solarPublication.pendingContext,s)){solarPublication.cancel();pendingValue=null;}
   let prepared=null;
   // Numerical producer identity and ordinary refresh cadence remain local.
   // A pending cloud decode does not block fresh sky, stars or foregrounds.
   if(resume||returned||!value||catalogueRevision!==paintedCatalogueRevision||!nativeResultCurrent(value.job,s)||Math.abs(s.utcMs-value.utcMs)>(Math.abs(s.timeScale??1)>10?10000:20000)){
    prepared=prepareForeground(resume,!solarPublication.pending);
    const anchor=host.capture().solarAnchor,fresh=host.capture(false),first=window.SalahFirstPaint?.value;
    let next=!resume&&!returned&&first&&nativeResultCurrent(first.job,fresh)?first:renderNativeBackgroundPreview({...fresh,solarAnchor:anchor});
    if(!nativeResultCurrent(next.job,host.capture(false))){missed(next,'preview superseded before publication');retryPreview(retried,resume);return;}
    const image=new ImageData(next.rgba??encodeNativeFrame(next.raster.linear,next.raster.effectiveExposure),next.raster.width,next.raster.height);
    let pixels=image;
    if(image.width!==325||image.height!==530){
     const tile=document.createElement('canvas');tile.width=image.width;tile.height=image.height;tile.getContext('2d').putImageData(image,0,0);
     back.drawImage(tile,0,0,325,530);pixels=back.getImageData(0,0,325,530);
    }
    if(!resume&&catalogue&&!next.raster.starPreview){const stars=catalogue.render(next.job,next.raster.physicalState,{background:pixels.data,exposure:next.raster.effectiveExposure});next=joinNativeStarPreview(next,pixels.data,stars);}
    else if(!next.rgba)next={...next,rgba:pixels.data,atmosphereRGBA:pixels.data};
    if(!nativeResultCurrent(next.job,host.capture(false))){missed(next,'preview superseded during display preparation');retryPreview(retried,resume);return;}
    value=next;
   }
   const current=host.capture(false),presentation=selectedPresentation(current,resume);
   if(!presentation)return;
   if(paint(presentation,prepared,retried,resume)===false)retryPreview(retried,resume);
  }catch(error){paintFailed(error,value,retried);}
 }
 function present(now){
  if(disposed)return;const s=host.capture(false);
  if(!card.classList.contains('real-sky-composed')&&(status.composition?.resumeBridge||catalogueRevision!==paintedCatalogueRevision||Math.abs(s.timeScale??1)>10||!value||!nativeResultCurrent(value.job,s)||now-lastPaint>100))update();
  if(!card.classList.contains('real-sky-composed')&&!s.paused)scintillationDriver?.tick({...s,overlay:card.classList.contains('settings-open')},now);
  else if(scintillation?.context)scintillation.withdraw('preview not presented');
 }
 function tick(now){if(disposed||nativeDriven)return;present(now);raf=requestAnimationFrame(tick);}
 window.SalahSkyPreview=preview={update,clear,pause:awaitInput,resume:()=>update(false,true),present(now){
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
 own(display.listen('preview',()=>{if(!disposed&&!host.capture(false).presentationDeferred)update();}));
 update();raf=requestAnimationFrame(tick);
 }catch(error){
  let cleanup=null;while(owned.length){try{owned.pop()();}catch(e){cleanup??=e;}}
  if(cleanup&&error&&typeof error==='object')try{error.cleanupError=cleanup;}catch{/* frozen cause */}
  throw error;
 }
}
