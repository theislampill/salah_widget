import {nativeResultCurrent,nativeAppearanceResultCurrent,nativeDiscMask} from './native-contract.mjs';
import {renderNativeBackgroundPreview} from './native-preview.mjs';
import {NativeForegroundCapture,NativeSolarMaskPublication,nativeForegroundRows} from './native-composition.mjs';
import {encodeNativeFrame} from './native-encoding.mjs';
import {nativeCloudDisplayFrame} from './native-cloud-transfer.mjs';
import {NativeStarPreview,joinNativeStarPreview,nativeStarPreviewRegion} from './native-star-preview.mjs';

/** Immediate atmospheric owner; expensive catalogue/diffuse work stays in its
 * existing worker. A preview is never reported as a refined physical frame. */
const rainProjectionOwners=new WeakMap(),scrimOwners=new WeakMap(),paletteOwners=new WeakMap();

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
 const solarPublication=new NativeSolarMaskPublication(undefined,host.solarMaskTrial?{card,canvas,owner:"preview"}:null);own(()=>solarPublication.dispose());
 const background=document.createElement('canvas'),back=background.getContext('2d');background.width=325;background.height=530;
 let value=null,pendingValue=null,baseBytes=null,previewFrame=null,previousMoonBottom=0,disposed=false,lastPaint=-Infinity,raf,catalogue=window.SalahStarBootstrap??null,nativeDriven=false,catalogueRevision=0,paintedCatalogueRevision=0,catalogueRequest=0,awaiting=null,clearedReceipt=null;
 own(()=>{disposed=true;});
 // The retained final-rAF observer measured up to3.3ms after publication.
 // Reserve5ms of wall time inside (never beyond) the30 accepted-second fence.
 // This is admission headroom, not a guarantee under arbitrary OS stalls.
 const publicationReserveMs=5;
 // Only the displayed refined owner can request/consume this private slot.
 // No staging effect writes the visible preview, lunar join or shared mask.
 let stagedHandoff=null,joiningPreview=null,displayedBackground=null,previewTransition=null,neutralReturnSeed=null,weatherReturn=null,outgoingScrim=null;
 const foregroundBudgetMs=200,previewRepaintMs=100;
 const status={status:'pending',quality:'physical-background-preview',utcMs:null,reason:null,draws:0,publicationReserveMs,deadlineRetries:0,deadlineMisses:[],blend:null};
 // The ordinary source remains authoritative. Only the background that is
 // actually displayed can use the scene's existing display-only permission.
 function heldBackground(next,s){
  return !!next&&next===displayedBackground&&s.a2Trial===true&&
   performance.now()<Math.min(s.appearance?.deadline,previewTransition?.deadline??Infinity)&&
   catalogueRevision===paintedCatalogueRevision&&canvas.style.visibility==='visible'&&
   card.classList.contains('real-sky-preview-ready')&&!card.classList.contains('real-sky-composed')&&
   nativeAppearanceResultCurrent(next.job,s);
 }
 function currentPreview(next,s,allowHeld=false){
  return nativeResultCurrent(next.job,s)||(allowHeld&&heldBackground(next,s));
 }
 const publishable=(next,s,allowHeld=false)=>currentPreview(next,s,allowHeld)&&Math.abs(s.utcMs-next.utcMs)+publicationReserveMs*Math.abs(s.timeScale??1)<=30000;
 function returnInputsCurrent(plan,s){
  return s.a2Trial===true&&!s.paused&&s.sceneIdentity===plan.sceneIdentity&&s.generation===plan.generation&&
   !!s.weather&&host.weatherRenewal?.()?.identity===plan.admissionIdentity&&
   (!('acceptedUtcMs' in plan)||Math.abs((s.utcMs-plan.acceptedUtcMs)-(performance.now()-plan.observedAt))<=1000)&&
   publishable(plan.neutral,host.capture(false,true));
 }
 function blendCurrent(blend,s){
  if(!blend)return true;
  if(performance.now()>=blend.plan.deadline)return false;
  if(blend.plan===weatherReturn)return returnInputsCurrent(weatherReturn,s)&&publishable(blend.target,s);
  return blend.plan===previewTransition&&publishable(blend.target,s);
 }
 function displayFrame(next,blend){
  return {preview:true,raster:blend?.result.raster??next.raster,current(){
   const join=joiningPreview?.next===next?joiningPreview:null,s=host.capture(false);
   return currentPreview(next,s,!join||join.held)&&blendCurrent(blend,s)&&
    (!join?.foregroundLease||!foregroundIssue(join.foregroundLease));
  }};
 }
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
 // The trial withholds only drops whose origin column has no displayed
 // cloud support. Native factual flags, rate, depth and light remain owners.
 function projectRainColumns(columns){
  const owner=rainProjectionOwners.get(card);
  if(window.SalahSkyPreview!==preview&&(columns||owner!==preview))return;
  if(!columns&&!owner)return;
  for(const drop of card.querySelectorAll('.wfx .drop')){
   const left=Number.parseFloat(drop.style.left);
   const x=Math.min(canvas.width-1,Math.max(0,Math.floor((Number.isFinite(left)?left:50)*canvas.width/100)));
   drop.toggleAttribute('data-a2-optical-rain-hidden',!!columns&&!columns[x]);
  }
  if(columns)rainProjectionOwners.set(card,preview);
  else rainProjectionOwners.delete(card);
 }
 function withdrawOpticalCloud(columns=null){
  projectRainColumns(columns);
  if(status.composition?.opticalCloud)status.composition.opticalCloud=null;
 }
 function readScrim(){
  if(card.dataset?.appearance==='contrast')return null;
  const scrim=card.querySelector('.scrim');
  if(!scrim)return null;
  const style=getComputedStyle(scrim),opacity=Number(style.opacity),target=Number.parseFloat(style.getPropertyValue('--weather-scrim-target'));
  return Number.isFinite(opacity)&&Number.isFinite(target)?{opacity,target}:null;
 }
 function publishScrim(opacity){
  const owner=scrimOwners.get(card);
  if(window.SalahSkyPreview!==preview&&(opacity!==null||owner!==preview))return;
  if(card.dataset?.appearance==='contrast')opacity=null;
  if(opacity===null){
   if(!owner)return;
   card.style.removeProperty('--a2-scrim-opacity');
   card.classList.remove('a2-scrim-projected');
   scrimOwners.delete(card);
  }else{
   card.style.setProperty('--a2-scrim-opacity',String(opacity));
   card.classList.add('a2-scrim-projected');
   scrimOwners.set(card,preview);
  }
 }
 function outgoingScrimCurrent(plan,s){
  return !!plan&&!s.weather&&plan.owner===value&&s.sceneIdentity===plan.sceneIdentity&&s.generation===plan.generation&&
   performance.now()<plan.deadline&&heldBackground(plan.owner,s)&&card.dataset?.appearance!=='contrast';
 }
 function retireOutgoingScrim(){
  const prior=outgoingScrim;outgoingScrim=null;
  if(!prior||scrimOwners.get(card)!==preview)return;
  const node=card.querySelector('.scrim'),style=node?.style;
  if(!style){publishScrim(null);return;}
  // Run only before a fresh foreground preparation or while withdrawing its
  // old owner. Never add a style flush after the final foreground-age fence.
  // Pending variable substitution can leave every longhand empty in CSSOM.
  // Restore its authored shorthand first, then any explicit longhand values.
  const properties=['transition','transition-property','transition-duration','transition-delay','transition-timing-function','transition-behavior'];
  const previous=properties.map(key=>[key,style.getPropertyValue(key),style.getPropertyPriority(key)]);
  try{
   style.setProperty('transition','none','important');
   publishScrim(null);
   // Establish the ordinary target under transition:none, so restoration does
   // not create a second fade after the original display deadline.
   getComputedStyle(node).opacity;
  }finally{
   style.removeProperty('transition');
   for(const [key,value,priority] of previous)if(value)style.setProperty(key,value,priority);
  }
 }
 function readPalette(){
  if(card.dataset?.appearance==='contrast')return null;
  const style=getComputedStyle(card),native=card.style;
  const read=(source,keys)=>keys.map(key=>source.getPropertyValue(key).trim());
  const displayed=read(style,['--decoration-accent','--decoration-accent2']);
  const ordinary=read(style,['--a2-default-decor-accent','--a2-default-decor-accent2']);
  const base=read(style,['--accent','--accent2']);
  const current=read(native,['--accent','--accent2']);
  const neutral=read(native,['--a2-neutral-decor-accent','--a2-neutral-decor-accent2']);
  if(!displayed.every(Boolean)||!base.every(Boolean)||!current.every(Boolean)||!neutral.every(Boolean))return null;
  return {displayed,ordinary:ordinary.every(Boolean)?ordinary:base,current,neutral};
 }
 function mixDecoration(from,to,progress){
  return from.map((color,i)=>'color-mix(in srgb, '+color+' '+(100*(1-progress))+'%, '+to[i]+')');
 }
 function publishPalette(colors){
  const owner=paletteOwners.get(card);
  if(window.SalahSkyPreview!==preview&&(colors!==null||owner!==preview))return;
  if(card.dataset?.appearance==='contrast')colors=null;
  if(colors===null&&!owner)return;
  const keys=['--a2-decor-accent','--a2-decor-accent2'];
  if(colors===null){
   for(const key of keys)card.style.removeProperty(key);
   paletteOwners.delete(card);
  }else{
   for(let i=0;i<keys.length;i++)card.style.setProperty(keys[i],colors[i]);
   paletteOwners.set(card,preview);
  }
 }
 function clear(reason,all=false,keepReturn=false,keepCurrentPreparation=false){stagedHandoff=null;retireOutgoingScrim();clearedReceipt=host.reconcileClouds();
  // Retiring an expired display need not cancel a separate ordinary candidate.
  // It keeps no displayed pixels or lease: its original capture and every
  // publication guard still decide whether the first decode can commit.
  const prepared=keepCurrentPreparation&&!all&&!keepReturn?solarPublication.pendingContext:null;
  const current=prepared?host.capture(false):null;
  const retainPrepared=!!prepared&&!disposed&&!card.classList.contains('real-sky-composed')&&
   !prepared.staging&&!prepared.held&&!prepared.blend&&prepared.next===pendingValue&&
   prepared.revision===catalogueRevision&&!!prepared.foregroundLease&&!foregroundIssue(prepared.foregroundLease)&&
   current.a2Trial===true&&!current.paused&&publishable(prepared.next,current)&&host.cloudsCurrent(prepared.capture.cloudAuthority);
  withdrawOpticalCloud(keepReturn&&(weatherReturn?.postCutoff||weatherReturn?.cloudFromWeight<1)?[]:null);
  publishScrim(keepReturn?weatherReturn?.scrimFrom??null:null);
  publishPalette(keepReturn?weatherReturn?.paletteFrom??null:null);
  if(!retainPrepared&&(!keepReturn||solarPublication.pendingContext?.blend?.plan!==weatherReturn)){solarPublication.cancel();pendingValue=null;}
  if(!keepReturn)weatherReturn=null;
  neutralReturnSeed=null;
  if(!card.classList.contains('real-sky-composed'))card.style.removeProperty('--native-sun-cloud-mask');value=null;displayedBackground=null;previewTransition=null;previewFrame=null;const d=window.SalahMoonDetail;if(all||!d?.clearFor)window.SalahMoonDetail?.clear();else d.clearFor('atmospheric-preview');retireFirstPaint();status.status='pending';status.retained=false;status.blend=null;status.reason=reason;card.classList.remove('real-sky-preview-ready');canvas.style.visibility='hidden';}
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
   clear('accepted target unavailable or hidden',true);card.classList.add('real-sky-awaiting-input');
   awaiting={receipt:clearedReceipt,...detailMark()};return;
  }
  if(!host.cloudsCurrent(awaiting.receipt))awaiting.receipt=host.reconcileClouds();
  const mark=detailMark();
  if(mark.detail&&(mark.detail!==awaiting.detail||mark.renders===undefined||mark.renders!==awaiting.renders||mark.visible!==false)){mark.detail.clear();Object.assign(awaiting,detailMark());}
  if(window.SalahFirstPaint)retireFirstPaint();
 }
 function viewport(){
  const {left,top,width,height}=canvas.getBoundingClientRect();
  return [left,top,width,height];
 }
 function foregroundIssue({bounds,capturedAt}){
  if(!viewport().every((value,i)=>value===bounds[i]))return 'preview geometry changed before publication';
  const age=performance.now()-capturedAt;
  return age>=0&&age<=foregroundBudgetMs?null:'prepared foreground too old';
 }
 function prepareForeground(staging=false,opticalWeight=null){
  // Start the foreground clock before reading any part of the staged sample.
  const foregroundLease=staging?{capturedAt:performance.now(),bounds:viewport()}:null;
  if(foregroundLease&&(!(foregroundLease.bounds[2]>0)||!(foregroundLease.bounds[3]>0)))throw new Error('Preview canvas has no drawable bounds');
  const bottom=foreground.bottom(),rows=nativeForegroundRows(530,bottom,previousMoonBottom),capture=foreground.capture(rows);
  let mask=null;
  if(catalogue){
   const disc=document.querySelector('.moon-mask-disc'),matrix=disc?.getScreenCTM();
   if(matrix&&disc.classList.contains('mask-on')&&+getComputedStyle(disc).opacity>0){const r=canvas.getBoundingClientRect();mask=nativeDiscMask(325,rows,{left:r.left,top:r.top,width:r.width,height:r.height*rows/530},matrix,Number(disc.getAttribute('r')));}
  }
  // The same straight-alpha capture supplies both cloud composition and
  // inverse spatial solar transmission. The raw owner is never modified.
  let cloudRGBA=capture.cloudRGBA,opticalCloud=null;
  const nativeOpticalWeight=capture.native.cloudDisplayWeight;
  const nativeOptical=Number.isFinite(nativeOpticalWeight)&&nativeOpticalWeight>=0&&nativeOpticalWeight<1;
  if(opticalWeight!==null||nativeOptical){
   if(opticalWeight!==null)cloudRGBA=cloudRGBA.slice();
   const width=canvas.width,columnAlpha=new Uint8Array(width);
   for(let y=0;y<rows;y++){
    for(let x=0;x<width;x++){
     const alpha=(y*width+x)*4+3;
     if(opticalWeight!==null)cloudRGBA[alpha]*=opticalWeight;
     columnAlpha[x]=Math.max(columnAlpha[x],cloudRGBA[alpha]);
    }
   }
   opticalCloud={weight:opticalWeight??nativeOpticalWeight,columnAlpha};
  }
  return {bottom,rows,capture,cloudRGBA,opticalCloud,mask,foregroundLease,
   solarMask:foreground.prepareSolarMask(cloudRGBA,rows)};
 }
 function retryPreview(retried,staging=false){
  if(staging)return false;
  if(!retried){status.deadlineRetries++;update(true);}
  else{
   const s=host.capture(false),reason=status.deadlineMisses.at(-1)?.reason??'preview deadline';
   if(s.a2Trial&&value&&!s.paused&&publishable(value,s,true)&&host.cloudsCurrent(status.composition?.cloudAuthority))retain(reason,s);
   else clear(reason);
  }
  return false;
 }
 function paintFailed(e,next,retried){
   // A rejected mask can supersede decoration without revoking the old
   // background's separate appearance permission. Charge cleanup before the
   // retention decision captures its current owner and age.
   if(outgoingScrim&&!outgoingScrimCurrent(outgoingScrim,host.capture(false)))retireOutgoingScrim();
   if(disposed||card.classList.contains('real-sky-composed'))return;
   const reason=String(e.message??e);
    if(value){const retained=host.capture(false);if(!retained.paused&&publishable(value,retained,true)&&host.cloudsCurrent(status.composition?.cloudAuthority))retain(reason,retained);else{missed(value,'preview exception lacks currentness headroom: '+reason,retained);clear(reason);retryPreview(retried);}}
    else{
     const retained=host.capture(false);
     if(!retainFirstPaint(reason,retained)){
      clear(reason);
      if(!retained.paused&&!publishable(next,retained)){missed(next,'preview exception lacks currentness headroom: '+reason,retained);retryPreview(retried);}
     }
    }
 }
 function displayedBlendCurrent(){
  return !status.blend||(previewFrame?.current()&&host.cloudsCurrent(status.composition?.cloudAuthority));
 }
 function withdrawInvalidBlend(){
  if(!disposed&&!card.classList.contains('real-sky-composed')&&!displayedBlendCurrent()){
   const keepReturn=!!weatherReturn&&performance.now()<weatherReturn.deadline&&returnInputsCurrent(weatherReturn,host.capture(false));
   const expired=Number.isFinite(status.blend?.deadline)&&performance.now()>=status.blend.deadline;
   clear('displayed preview blend authority lost',false,keepReturn,expired);
  }
 }
 function preparationFailed(error){status.handoffPreparation={at:performance.now(),reason:String(error?.message??error)};}
 function rejectPreview(error,prepared){
  if(prepared.staging)preparationFailed(error);
  else{
   try{paintFailed(error,prepared.next,prepared.retried);}
   finally{withdrawInvalidBlend();}
  }
 }
 function publishPreview(solarMask,prepared){
  try{return writePreview(solarMask,prepared);}
  finally{if(!prepared.staging)withdrawInvalidBlend();}
 }
 function writePreview(solarMask,prepared){
  const {next,pixels,base,image,revision,retried,bottom,rows,capture,opticalCloud,foregroundLease,staging,commit,held,blend,settledNeutralSeed}=prepared;
    // A failed decode can observe supersession before the next present. Retire
    // only the invalid style owner here, before any foreground-age check; any
    // synchronous retirement cost is still charged to the prepared snapshot.
    if(!staging&&outgoingScrim&&!outgoingScrimCurrent(outgoingScrim,host.capture(false)))retireOutgoingScrim();
    if(pendingValue===next)pendingValue=null;
    if(disposed||card.classList.contains('real-sky-composed')!==!!staging||catalogueRevision!==revision)return false;
    const foregroundProblem=foregroundLease?foregroundIssue(foregroundLease):null;
    if(foregroundProblem){
     missed(next,foregroundProblem);
     return held&&!publishable(next,host.capture(false),true)?retryPreview(retried,staging):false;
    }
    if(!host.cloudsCurrent(capture.cloudAuthority)){missed(next,'preview cloud authority superseded during mask decode');return retryPreview(retried,staging);}
    const accepted=host.capture(false);
    if(!blendCurrent(blend,accepted))return missed(next,'preview blend target superseded during mask decode',accepted);
    if(accepted.paused||!publishable(next,accepted,held)||staging&&!accepted.a2Trial){
     missed(next,'preview superseded during mask decode',accepted);return retryPreview(retried,staging);
    }
    if(blend?.neutralReturnSeed&&!(Number.isFinite(capture.native.cloudDisplayWeight)&&capture.native.cloudDisplayWeight>=0&&capture.native.cloudDisplayWeight<=1))
     return missed(next,'preview neutral endpoint lacks a completed cloud raster scalar',accepted);
    if(staging&&!commit){
     stagedHandoff={solarMask,prepared};
     return true;
    }
     // Finish the fallible lunar join before replacing the displayed background
     // or its identity. A failed candidate must not be called a retained frame.
     const nextFrame=pixels||!previewFrame?displayFrame(next,blend):previewFrame;
     joiningPreview={next,foregroundLease,held};
     try{window.SalahMoonDetail?.compose(nextFrame,encodeNativeFrame);}
     finally{joiningPreview=null;}
    let published=host.capture(false);
     if(published.paused||!publishable(next,published,held)||!blendCurrent(blend,published)){
     missed(next,'preview final publication lacks currentness headroom',published);if(!staging)clear('preview final publication expired');return retryPreview(retried,staging);
    }
     if(!host.cloudsCurrent(capture.cloudAuthority)){missed(next,'preview cloud authority superseded during detail composition');return retryPreview(retried,staging);}
     const writesNeutral=!!blend?.neutralReturnSeed||!blend&&!published.weather&&!!(settledNeutralSeed||neutralReturnSeed);
     const writesReturn=!!blend&&blend.plan===weatherReturn;
     // CSS may move while an asynchronous mask decodes. Only the guarded
     // visible commit can seed a later decoration from the actual opacity.
     const scrim=writesNeutral||writesReturn||held?readScrim():null;
     const palette=writesNeutral||writesReturn?readPalette():null;
     // Decoration and its withdrawal can spend original deadline headroom.
     // Resolve invalid old styling before the final viewport/age observation.
     if(!staging&&outgoingScrim&&!outgoingScrimCurrent(outgoingScrim,host.capture(false)))retireOutgoingScrim();
     let finalForegroundProblem=foregroundLease?foregroundIssue(foregroundLease):null;
     published=host.capture(false);
     const publicationProblem=published.paused||!publishable(next,published,held)||!blendCurrent(blend,published)?
      'preview final publication expired during decoration':!host.cloudsCurrent(capture.cloudAuthority)?
      'preview cloud authority superseded during decoration':null;
     if(publicationProblem){
      missed(next,publicationProblem,published);
      if(!staging)clear(publicationProblem);
      return false;
     }
     // Include the final currentness capture as well as the earlier style work
     // in the same first-read budget; no further style read precedes this write.
     if(foregroundLease){const age=performance.now()-foregroundLease.capturedAt;
      if(!(age>=0&&age<=foregroundBudgetMs))finalForegroundProblem??='prepared foreground too old';}
     if(finalForegroundProblem){
      missed(next,finalForegroundProblem,published);
      if(held){
       const current=host.capture(false);
       if(!publishable(next,current,true)||!displayedBlendCurrent()||!host.cloudsCurrent(status.composition?.cloudAuthority))return retryPreview(retried,staging);
       // A guarded lunar join can withdraw its own candidate. Restore the
       // still-eligible displayed detail before returning from this task.
       window.SalahMoonDetail?.compose(previewFrame,encodeNativeFrame);
      }
      return false;
     }
     // Only a completed, actually captured contribution can establish the
     // outgoing endpoint. Never reinterpret a missing scalar as full opacity.
     const cloudWeight=capture.native.cloudDisplayWeight;
     let nextOutgoingScrim=null;
     if(held&&!published.weather&&scrim&&Number.isFinite(cloudWeight)&&cloudWeight>=0&&cloudWeight<=1){
      const previous=outgoingScrimCurrent(outgoingScrim,published)?outgoingScrim:null;
      const deadline=Math.min(published.appearance.deadline,previewTransition?.deadline??Infinity,previous?.deadline??Infinity);
      if(previous)nextOutgoingScrim={...previous,deadline,opacity:previous.startOpacity*Math.min(1,cloudWeight/previous.startWeight)};
      else if(cloudWeight>0)nextOutgoingScrim={owner:next,sceneIdentity:published.sceneIdentity,generation:published.generation,
       deadline,startOpacity:scrim.opacity,startWeight:cloudWeight,opacity:scrim.opacity};
     }
     let projectedPalette=null;
     if(palette&&blend?.neutralReturnSeed){
      // The outgoing source is the actual last displayed decoration before
      // this numerical pending transition first commits.
      const start=blend.plan.paletteStart??(blend.plan.paletteStart=palette.displayed);
      projectedPalette=mixDecoration(start,palette.neutral,blend.weight);
     }else if(palette&&writesReturn&&blend.plan.paletteFrom){
      projectedPalette=mixDecoration(blend.plan.paletteFrom,palette.current,blend.progress);
     }
     // The decoded mask, immutable foreground and completed detail commit in
     // one turn. Until here the previous background and ownership stay intact.
     if(pixels)ctx.putImageData(pixels,0,0);
     ctx.putImageData(image,0,0);card.style.setProperty('--native-sun-cloud-mask',solarMask);
     previousMoonBottom=bottom;previewFrame=nextFrame;value=next;displayedBackground=next;
     if(!blend)baseBytes=base;
     else if(blend.plan===weatherReturn)baseBytes=weatherReturn.prepared.pixels.data;
     if(pixels)paintedCatalogueRevision=revision;
     const retained=!!held&&!nativeResultCurrent(next.job,published);
     Object.assign(status,{status:'ready',quality:next.quality,retained,blend:blend?{weight:blend.weight,deadline:blend.plan.deadline,targetUtcMs:blend.target.utcMs}:null,utcMs:next.utcMs,native:next.native,solarAltitudeDeg:next.raster.physicalState.sun.altDeg,display:next.raster.displayPresentation,diagnostics:next.diagnostics,catalogue:next.raster.starPreview??null,reason:null});
    if(nextOutgoingScrim)outgoingScrim=nextOutgoingScrim;
    if(blend?.neutralReturnSeed)neutralReturnSeed={...blend.neutralReturnSeed,neutral:blend.target,fraction:blend.weight,
     cloudFromWeight:capture.native.cloudDisplayWeight,scrimFrom:nextOutgoingScrim?.opacity??scrim?.opacity??null,paletteFrom:projectedPalette??palette?.displayed??null};
    else if(!blend&&!published.weather){
     const seed=settledNeutralSeed??neutralReturnSeed;
     neutralReturnSeed=seed?{...seed,neutral:next,fraction:1,cloudFromWeight:0,scrimFrom:scrim?.opacity??null,paletteFrom:palette?.ordinary??null}:null;
    }
    else neutralReturnSeed=null;
    if(!blend&&next===weatherReturn?.prepared?.next)weatherReturn=null;
    projectRainColumns(opticalCloud?.columnAlpha??null);
    const scrimProjection=writesReturn&&blend.plan.scrimFrom!==null&&scrim?
     blend.plan.scrimFrom+(scrim.target-blend.plan.scrimFrom)*blend.progress:
     held&&outgoingScrimCurrent(outgoingScrim,published)?outgoingScrim.opacity:null;
    publishScrim(scrimProjection);
    publishPalette(projectedPalette);
    canvas.style.visibility='visible';retireFirstPaint();card.classList.add('real-sky-preview-ready');
    status.publication={utcMs:published.utcMs,ageMs:published.utcMs-next.utcMs,at:performance.now(),...(retained?{retained:true,source:'weather-appearance'}:{})};
    status.composition={...capture.native,updatedRows:rows,atmosphere:'foreground path retained',cloudApplications:1,opticalCloud};status.draws++;lastPaint=performance.now();return true;
 }
 function paint(next=value,pixels=null,prepared=null,retried=false,staging=false,held=false,blend=null){
  if(!next||disposed)return;
  const current=host.capture(false);if(current.paused||!currentPreview(next,current,held))return missed(next,'preview target changed, hidden or expired',current);
  const revision=catalogueRevision;

  try{
   prepared=prepared??prepareForeground(staging||held);
   const {bottom,rows,capture,cloudRGBA,mask,solarMask}=prepared,base=pixels?pixels.data:baseBytes;
   let region=base.subarray(0,325*rows*4);
   const shown=blend?.result??next;
   if(shown.raster.starPreview)region=nativeStarPreviewRegion(shown,mask,rows);
   const bytes=nativeCloudDisplayFrame(region,cloudRGBA,capture.moonRGBA);
   const composed=host.capture(false);
   if(!currentPreview(next,composed,held)||!blendCurrent(blend,composed))
    return missed(next,'preview superseded during cloud composition',composed);
   const image=new ImageData(bytes,325,rows);
   pendingValue=next;
   // The existing foreground record owns immutable publication inputs. Stable
   // handlers avoid new functions when the decoded mask is reused.
   prepared.next=next;prepared.pixels=pixels;prepared.base=base;prepared.image=image;
   prepared.revision=revision;prepared.retried=retried;prepared.staging=staging;prepared.held=held;prepared.blend=blend;
   solarPublication.publish(solarMask,publishPreview,rejectPreview,prepared);
  }catch(e){if(staging)preparationFailed(e);else paintFailed(e,next,retried);}
 }
 function prepareNumericalPreview(forceFresh=false){
  const anchor=host.capture().solarAnchor,fresh=host.capture(false);
  const first=forceFresh?null:window.SalahFirstPaint?.value;
  let next=first&&nativeResultCurrent(first.job,fresh)?first:renderNativeBackgroundPreview({...fresh,solarAnchor:anchor});
  if(!nativeResultCurrent(next.job,host.capture(false))){missed(next,'preview superseded before publication');return null;}
  const image=new ImageData(next.rgba??encodeNativeFrame(next.raster.linear,next.raster.effectiveExposure),next.raster.width,next.raster.height);
  // The ordinary raster is already at the card footprint. Preserve its
  // encoded bytes directly; a canvas upload/readback adds no information.
  // Accelerated-clock rasters still use the existing resampling path.
  let pixels=image;
  if(image.width!==325||image.height!==530){
   const tile=document.createElement('canvas');tile.width=image.width;tile.height=image.height;tile.getContext('2d').putImageData(image,0,0);
   back.drawImage(tile,0,0,325,530);pixels=back.getImageData(0,0,325,530);
  }
  if(catalogue&&!next.raster.starPreview){const stars=catalogue.render(next.job,next.raster.physicalState,{background:pixels.data,exposure:next.raster.effectiveExposure});next=joinNativeStarPreview(next,pixels.data,stars);pixels=new ImageData(next.rgba,325,530);}
  if(!nativeResultCurrent(next.job,host.capture(false))){missed(next,'preview superseded during display preparation');return null;}
  return {next,pixels};
 }
 function blendBackdrop(outgoing,target,weight){
  const a=outgoing.raster,b=target.raster;
  if(a.width!==canvas.width||a.height!==canvas.height||b.width!==canvas.width||b.height!==canvas.height)return null;
  const ae=a.effectiveExposure??1,be=b.effectiveExposure??1,exposure=ae*(1-weight)+be*weight;
  const oldGas=a.skyBackgroundLinear??a.backgroundLinear??a.linear,newGas=b.skyBackgroundLinear??b.backgroundLinear??b.linear;
  if(oldGas.length!==newGas.length)return null;
  const gas=new Float64Array(newGas.length),oldScale=ae*(1-weight)/exposure,newScale=be*weight/exposure;
  for(let i=0;i<gas.length;i++)gas[i]=oldGas[i]*oldScale+newGas[i]*newScale;
  const rgba=encodeNativeFrame(gas,exposure);
  const raster={...b,linear:gas,backgroundLinear:gas,skyBackgroundLinear:gas,effectiveExposure:exposure,starPreview:null};
  const blend={...target,raster,rgba};
  // At every weight use the successor's single current stellar field, with the
  // same exposure as the mixed atmosphere and the same lunar foreground join.
  return b.starPreview?joinNativeStarPreview(blend,rgba,{linear:b.stellarLinear,diagnostics:b.starPreview}):blend;
 }
 function pendingNeutralSoon(a){
  return a?.phase==='held'&&Number.isFinite(a.pendingTransitionAt)&&
   performance.now()>=a.pendingTransitionAt-previewRepaintMs;
 }
 function prepareBlend(s){
  const a=s.appearance,pending=pendingNeutralSoon(a);
  const start=pending?a.pendingTransitionAt:a.startAt;
  if((!pending&&a.phase!=='changing'&&a.phase!=='neutralising')||!Number.isFinite(start)||a.deadline<=start)return null;
  let plan=previewTransition;
  if(!plan||plan.owner!==value)plan=previewTransition={owner:value,startAt:start,deadline:a.deadline,prepared:null};
  plan.startAt=Math.min(plan.startAt,start);
  plan.deadline=Math.min(plan.deadline,a.deadline);
  if(!plan.prepared||!publishable(plan.prepared.next,s))plan.prepared=prepareNumericalPreview();
  const current=host.capture(false),target=plan.prepared?.next;
  if(!target||!publishable(plan.owner,current,true)||!publishable(target,current))return null;
  const weight=Math.max(0,(performance.now()-plan.startAt)/(plan.deadline-plan.startAt));
  if(!(weight>0&&weight<1))return null;
  const result=blendBackdrop(plan.owner,target,weight);
  const seed=(pending||a.phase==='neutralising')&&a.equivalenceKey?{equivalenceKey:a.equivalenceKey,pendingSince:start,cutoff:a.deadline,
   sceneIdentity:s.sceneIdentity,generation:s.generation}:null;
  return result?{plan,target,weight,result,neutralReturnSeed:seed}:null;
 }
 function startWeatherReturn(s){
  if(!neutralReturnSeed||!s.weather)return;
  const seed=neutralReturnSeed,receipt=host.weatherRenewal?.(),now=performance.now();
  neutralReturnSeed=null;
  if(!(Number.isFinite(seed.cloudFromWeight)&&seed.cloudFromWeight>=0&&seed.cloudFromWeight<=1)||
     !receipt?.identity||receipt.equivalenceKey!==seed.equivalenceKey||!Number.isFinite(receipt.admittedAt)||!Number.isFinite(receipt.deadline)||
     receipt.admittedAt<seed.pendingSince||receipt.admittedAt>now)return;
  const deadline=receipt.deadline;
  const plan={...seed,admissionIdentity:receipt.identity,startAt:receipt.admittedAt,deadline,
   observedAt:now,acceptedUtcMs:s.utcMs,prepared:null,postCutoff:seed.fraction===1&&receipt.admittedAt>=seed.cutoff};
  if(now<deadline&&returnInputsCurrent(plan,s)){
   weatherReturn=plan;
   // Transfer an actually published style to this independently eligible
   // return. Its existing admission clock owns subsequent projection.
   outgoingScrim=null;
   publishScrim(plan.scrimFrom);
   publishPalette(plan.paletteFrom??null);
   if(plan.postCutoff||plan.cloudFromWeight<1)projectRainColumns([]);
  }
 }
 // Only the active refinement can transfer a numerical descriptor. A new
 // accepted scene can start it, while a failed replacement can only carry an
 // already-authorized return. Normal clear still retires pixels and pending work.
 function clearForReplacement(refinement,canStart){
  if(disposed||!refinement||window.SalahRealSky!==refinement||(!weatherReturn&&(!canStart||!neutralReturnSeed)))return false;
  const current=host.capture(false);
  if(canStart)startWeatherReturn(current);
  const plan=weatherReturn;
  const retained=plan&&performance.now()<plan.deadline&&returnInputsCurrent(plan,current)&&
   (!plan.prepared||publishable(plan.prepared.next,current))?{...plan,prepared:null}:null;
  clear(canStart?'new accepted native scene':'render failure');
  weatherReturn=retained;
  publishScrim(retained?.scrimFrom??null);
  publishPalette(retained?.paletteFrom??null);
  if(retained?.postCutoff||retained?.cloudFromWeight<1)projectRainColumns([]);
  return true;
 }
 function paintWeatherReturn(s,retried){
  const plan=weatherReturn;
  if(!plan)return false;
  if(performance.now()>=plan.deadline||!returnInputsCurrent(plan,s)){weatherReturn=null;return false;}
  if(!plan.prepared)plan.prepared=prepareNumericalPreview(true);
  const prepared=plan.prepared,current=host.capture(false);
  if(!prepared||!publishable(prepared.next,current)||!returnInputsCurrent(plan,current)){weatherReturn=null;return false;}
  const remaining=Math.max(0,(plan.deadline-performance.now())/(plan.deadline-plan.startAt));
  const weight=1-plan.fraction*remaining;
  const result=weight<1?blendBackdrop(plan.neutral,prepared.next,weight):null;
  const blend=result?{plan,target:prepared.next,weight,progress:1-remaining,result}:null;
  const pixels=blend?new ImageData(result.rgba,canvas.width,canvas.height):prepared.pixels;
  // The cloud endpoint belongs to the actual guarded foreground commit,
  // which can differ from the numerical blend's sample. Reuse admission time.
  const cloudFromWeight=plan.cloudFromWeight;
  const opticalWeight=blend&&cloudFromWeight<1?cloudFromWeight+(1-cloudFromWeight)*(1-remaining):null;
  if(paint(prepared.next,pixels,prepareForeground(true,opticalWeight),retried,false,false,blend)===false)retryPreview(retried);
  return true;
 }
 function update(retried=false,staging=false){
  if(disposed)return;
  const s=host.capture(false);
  // Initial CSS pixels are a separate displayed owner while decode is pending.
  // Validate their original job as well as the candidate and current preview.
  const first=window.SalahFirstPaint?.value;
  if(first&&!nativeResultCurrent(first.job,s))retireFirstPaint();
  if(!s.sceneIdentity||s.lat==null||s.lon==null||s.paused){awaitInput();return;}
  awaiting=null;card.classList.remove('real-sky-awaiting-input');
  if(card.classList.contains('real-sky-composed')&&!staging){retireOutgoingScrim();withdrawOpticalCloud();publishScrim(null);publishPalette(null);displayedBackground=null;previewTransition=null;neutralReturnSeed=null;weatherReturn=null;solarPublication.cancel();return;}
  // Retry once with a fresh snapshot and real UTC, never relabel an old result.
  // An unchanged decoded mask supports same-turn recovery. A changed mask must
  // finish decoding; only an independently current old frame may remain meanwhile.
  try{
   if(!staging)startWeatherReturn(s);
   const held=!staging&&value&&!nativeResultCurrent(value.job,s)&&heldBackground(value,s);
   const finalPreview=!staging&&!held?previewTransition?.prepared:null;
   const settledNeutralSeed=!s.weather&&finalPreview?.next===neutralReturnSeed?.neutral?neutralReturnSeed:null;
   const restoreWhole=!staging&&!held&&!!status.blend;
   if(!staging&&value&&!currentPreview(value,s,held))clear('preview target changed or expired',false,!!weatherReturn);
   if(!staging&&outgoingScrim&&!outgoingScrimCurrent(outgoingScrim,host.capture(false)))retireOutgoingScrim();
   if(!staging&&!held)previewTransition=null;
   const pending=solarPublication.pendingContext;
   if(pendingValue&&(!publishable(pendingValue,s,pending?.held)||!blendCurrent(pending?.blend,s))){solarPublication.cancel();pendingValue=null;}
   host.reconcileClouds();
   if(solarPublication.pending&&!host.cloudsCurrent(solarPublication.pendingContext?.capture?.cloudAuthority)){solarPublication.cancel();pendingValue=null;}
   if(solarPublication.pending)return;
   if(!staging&&paintWeatherReturn(s,retried))return;
   if(held){
    const blend=prepareBlend(s);
    if(!heldBackground(value,host.capture(false))){retryPreview(retried);return;}
    if(!blend&&status.blend){
     if(displayedBlendCurrent())return;
     clear('preview blend superseded');retryPreview(retried);return;
    }
    const pixels=blend?new ImageData(blend.result.rgba,canvas.width,canvas.height):null;
    paint(value,pixels,null,retried,false,true,blend);return;
   }
   if(finalPreview&&publishable(finalPreview.next,s)){
    const foreground=prepareForeground(true);
    foreground.settledNeutralSeed=settledNeutralSeed;
    if(paint(finalPreview.next,finalPreview.pixels,foreground,retried)===false)retryPreview(retried);return;
   }
   // Fast playback needs room for calculation AND the next compositor turn
   // inside the unchanged 30 accepted-second fence. Do not wait until 20s old.
   if(staging||!value||catalogueRevision!==paintedCatalogueRevision||!nativeResultCurrent(value.job,s)||Math.abs(s.utcMs-value.utcMs)>(Math.abs(s.timeScale??1)>10?10000:20000)){
    // Read native foreground/layout BEFORE starting the numerical job. These
    // synchronous presentation snapshots cannot change target in this turn,
    // and must not consume its30s accepted-UTC budget at accelerated rates.
    // Keep the job's real accepted UTC; never post-date an old calculation.
    const foreground=staging?null:prepareForeground(),prepared=prepareNumericalPreview();
    if(!prepared){retryPreview(retried,staging);return;}
    if(paint(prepared.next,prepared.pixels,foreground,retried,staging)===false)retryPreview(retried,staging);return;
   }
   const pixels=restoreWhole?new ImageData(baseBytes,canvas.width,canvas.height):null;
   // A terminal whole-current replacement may outlive the expired displayed
   // mix while its mask decodes. Its first foreground read owns the same budget.
   const foreground=restoreWhole?prepareForeground(true):null;
   if(paint(value,pixels,foreground,retried)===false)retryPreview(retried);
   }catch(e){if(staging){preparationFailed(e);return;}const reason=String(e.message??e);if(value){const retained=host.capture(false);if(!retained.paused&&publishable(value,retained)&&host.cloudsCurrent(status.composition?.cloudAuthority))retain(reason,retained);else{missed(value,'preview preparation exception lacks currentness headroom: '+reason,retained);retryPreview(retried);}}else if(!retainFirstPaint(reason,host.capture(false)))clear(reason);}
   finally{if(!staging)withdrawInvalidBlend();}
 }
 function present(now){
  if(disposed)return;
  if(card.classList.contains('real-sky-composed')){retireOutgoingScrim();withdrawOpticalCloud();publishScrim(null);publishPalette(null);displayedBackground=null;previewTransition=null;neutralReturnSeed=null;weatherReturn=null;return;}
  const s=host.capture(false);
  const a=s.appearance,pending=pendingNeutralSoon(a);
  const startsBlend=value&&((!previewTransition&&(pending||Number.isFinite(a?.startAt)))||
    (pending&&!status.blend&&performance.now()>=a.pendingTransitionAt))&&
   !nativeResultCurrent(value.job,s)&&heldBackground(value,s);
  if(startsBlend||!displayedBlendCurrent()||catalogueRevision!==paintedCatalogueRevision||Math.abs(s.timeScale??1)>10||!value||
    !currentPreview(value,s,true)||(status.publication?.source==='weather-appearance'&&nativeResultCurrent(value.job,s))||
    now-lastPaint>previewRepaintMs)update();
 }
 function tick(now){if(disposed||nativeDriven)return;present(now);raf=requestAnimationFrame(tick);}
 function prepareHandoff(){
  const s=host.capture(false);
  if(!s.a2Trial)return false;
  const report=status.handoffPreparation={at:performance.now(),reason:null};
  if(s.paused){report.reason='paused';return false;}
  if(!card.classList.contains('real-sky-composed')){report.reason='no displayed refinement';return false;}
  displayedBackground=null;
  const staged=stagedHandoff?.prepared;
  if(staged&&staged.revision===catalogueRevision&&publishable(staged.next,s)&&
    host.cloudsCurrent(staged.capture.cloudAuthority)&&!foregroundIssue(staged.foregroundLease))return true;
  stagedHandoff=null;
  const priorMiss=status.deadlineMisses.at(-1);
  update(false,true);
  if(stagedHandoff)return true;
  if(status.handoffPreparation!==report)return false;
  const lastMiss=status.deadlineMisses.at(-1);
  report.reason=solarPublication.pending?'solar mask decode pending':
    lastMiss&&lastMiss!==priorMiss?lastMiss.reason:'no eligible prepared frame';
  return false;
 }
 function commitHandoff(){
  const staged=stagedHandoff;
  stagedHandoff=null;
  const report=status.handoff={at:performance.now(),reason:null};
  if(!staged){report.reason='no prepared preview';return false;}
  try{
   const priorMiss=status.deadlineMisses.at(-1);
   const committed=publishPreview(staged.solarMask,{...staged.prepared,commit:true})===true;
   if(!committed){
    const lastMiss=status.deadlineMisses.at(-1);
    report.reason=lastMiss&&lastMiss!==priorMiss?lastMiss.reason:'preview owner or catalogue superseded';
   }
   return committed;
  }catch(error){report.reason=String(error.message??error);return false;}
 }
 function cancelHandoff(){stagedHandoff=null;solarPublication.cancel();pendingValue=null;}
 window.SalahSkyPreview=preview={update,clear,
  clearForAcceptedReplacement:owner=>clearForReplacement(owner,true),
  clearForFailedReplacement:owner=>clearForReplacement(owner,false),
  prepareHandoff,commitHandoff,cancelHandoff,present(now){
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
 },get frame(){return previewFrame;},get state(){return structuredClone(status);},dispose(){
  // R0034 single idempotent terminal transition: the same owned releases as a
  // failed construction (publication, canvas, registry slot and ready class only
  // while this instance is registered), so a successor is never touched.
  if(disposed)return;disposed=true;retireOutgoingScrim();withdrawOpticalCloud();publishScrim(null);publishPalette(null);stagedHandoff=null;retireFirstPaint();catalogue=null;cancelAnimationFrame(raf);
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
