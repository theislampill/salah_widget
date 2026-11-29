/** DPR-aware local lunar join. Physics stays in the existing sky raster; only
 * the lunar region is sampled at device resolution. No UI-thread terrain solver.
 * Native cloud pixels use the same bounded display-transfer owner as the sky.
 */
function prefixSurface({size,linear,coverage}){
 if(!Number.isInteger(size)||size<1||size>768||linear?.length!==size*size*3||coverage?.length!==size*size)throw new RangeError('surface prefix shape');
 const stride=size+1,data=new Float64Array(stride*stride*4);
 for(let y=0;y<size;y++){
  const row=[0,0,0,0];
  for(let x=0;x<size;x++){
   const i=y*size+x,a=coverage[i];if(!Number.isFinite(a)||a<0||a>1)throw new RangeError('surface coverage');
   const c=[linear[3*i],linear[3*i+1],linear[3*i+2],a];
   for(let k=0;k<4;k++){if(!Number.isFinite(c[k])||c[k]<0||(k<3&&c[k]>a+1e-6))throw new RangeError('premultiplied display surface');row[k]+=c[k];data[4*((y+1)*stride+x+1)+k]=data[4*(y*stride+x+1)+k]+row[k];}
  }
 }return {size,stride,data};
}
function integral(p,x,y,k){
 x=Math.max(0,Math.min(p.size,x));y=Math.max(0,Math.min(p.size,y));
 const ix=Math.min(p.size-1,Math.floor(x)),iy=Math.min(p.size-1,Math.floor(y)),fx=x-ix,fy=y-iy,s=p.stride,d=p.data;
 return d[4*(iy*s+ix)+k]*(1-fx)*(1-fy)+d[4*(iy*s+ix+1)+k]*fx*(1-fy)+d[4*((iy+1)*s+ix)+k]*(1-fx)*fy+d[4*((iy+1)*s+ix+1)+k]*fx*fy;
}
function boxSurface(p,x0,y0,x1,y1){
 const area=(x1-x0)*(y1-y0);if(![x0,y0,x1,y1].every(Number.isFinite)||area<=0||x1<=x0||y1<=y0)throw new RangeError('surface box');
 const out=[0,0,0,0];for(let k=0;k<4;k++)out[k]=Math.max(0,(integral(p,x1,y1,k)-integral(p,x0,y1,k)-integral(p,x1,y0,k)+integral(p,x0,y0,k))/area);
 if(out[3]>1+1e-8)throw new Error('area coverage out of range');out[3]=Math.min(1,out[3]);return out;
}
function sampleField(field,W,H,x,y){
 if(!field)return [0,0,0];x=Math.max(0,Math.min(W-1,x));y=Math.max(0,Math.min(H-1,y));const ix=Math.floor(x),iy=Math.floor(y),jx=Math.min(ix+1,W-1),jy=Math.min(iy+1,H-1),fx=x-ix,fy=y-iy,r=[0,0,0];
 for(let k=0;k<3;k++)r[k]=field[3*(iy*W+ix)+k]*(1-fx)*(1-fy)+field[3*(iy*W+jx)+k]*fx*(1-fy)+field[3*(jy*W+ix)+k]*(1-fx)*fy+field[3*(jy*W+jx)+k]*fx*fy;return r;
}
function joinLunarPixel({gas,direct,premult,coverage:a,opacity,cloud,exposure}){
 if(!Number.isFinite(a)||a<0||a>1||!Number.isFinite(opacity)||opacity<0||opacity>1||!Number.isFinite(exposure)||exposure<=0)throw new RangeError('lunar join');
 const ma=a*opacity,ca=cloud[3],out=[0,0,0];
 for(let k=0;k<3;k++){
  const surface=a>0?Math.max(0,Math.min(1-1/131072,premult[k]/a)):0;
  // Gas is foreground atmospheric path radiance, not distant background.
  // Opaque terrain blocks stars/diffuse sources, never the air in front of it.
  // Calendar opacity scales surface emphasis only; it cannot grant star leaks.
  const beforeCloud=gas[k]+direct[k]*(1-a)+(-Math.log1p(-surface)/exposure)*ma;
  out[k]=beforeCloud*(1-ca)+cloud[k]*ca;
 }return out;
}
function startMoonDetail(){
 let table=null,calendarTable=null,surface=null,last=null,prepared=null,projected=null,disposed=false,compositionEpoch=0;
 const compositionCaptures=new WeakMap(),compositionStates=new WeakMap();
 let activeOutput=null,enteredEffect=false;
 const cv=document.createElement('canvas'),cloudCv=document.createElement('canvas');cv.className='moon-detail-canvas';cv.setAttribute('aria-hidden','true');
 Object.assign(cv.style,{position:'absolute',pointerEvents:'none',zIndex:'0',visibility:'hidden'});
 const context=cv.getContext('2d'),cx=cloudCv.getContext('2d',{willReadFrequently:true});
 const stat={renders:0,skips:0,totalMs:0,maxMs:0,dpr:0,pixels:0,mode:'local-device-resolution; inherited physics grid unchanged'};
 // Custody is independent of source eligibility. In particular, a failed
 // setter already belongs to its attempt, even after its source has expired.
 function retireOutput(output){
  if(activeOutput!==output)return;
  if(output){output.complete=false;if(output.state?.attempt===output)output.state.retired=true;}
  activeOutput=null;
 }
 function visibleEffect(output,effect){
  output.touched=true;output.complete=false;last=null;enteredEffect=true;
  try{return effect();}finally{enteredEffect=false;}
 }
 function lifecycleEffect(effect){
  const nested=enteredEffect,output=activeOutput;
  if(output)output.complete=false;
  if(!nested)enteredEffect=true;
  try{
   effect();
   // A nested hide/removal can be followed by the older setter resuming.
   // Only an idle lifecycle effect may discharge that exact output here.
   if(!nested)retireOutput(output);
  }finally{if(!nested)enteredEffect=false;}
 }
 const clear=()=>{compositionEpoch++;last=null;prepared=null;projected=null;lifecycleEffect(()=>{cv.style.visibility='hidden';});};
 function observeComposition(selection){
  const state=compositionStates.get(selection),attempt=state?.attempt,owned=!!attempt&&activeOutput===attempt;
  return Object.freeze({schema:'lunar-composition-ownership/1',known:!!state,owned,
   touched:!!attempt?.touched,complete:owned&&attempt.complete,retired:!!state?.retired});
 }
 // A captured capability is called at most once per synchronous effect. Its
 // callback's private refusal cannot be turned into success by the parent.
 function controlled(control,method,valid,effect){
  if(typeof method!=='function'||!valid())return false;
  let active=true,called=false,completed=false;
  try{
   const result=method.call(control,()=>{
    if(!active||called)return false;
    called=true;if(!valid())return false;
    effect();completed=valid();return completed;
   });
   return called&&completed&&result===true&&valid();
  }finally{active=false;}
 }
 function removeComposition(selection,control,methodName){
  const state=compositionStates.get(selection);if(!state)return false;
  // Capture both identities before acquiring any caller-owned property.
  const output=activeOutput,attempt=state.attempt;
  if(output!==null&&output!==attempt)return false;
  const method=control?.[methodName];
  const valid=()=>!enteredEffect&&activeOutput===output&&state.attempt===attempt;
  if(!controlled(control,method,valid,()=>{
   if(output)visibleEffect(output,()=>{cv.style.visibility='hidden';});
  }))return false;
  if(output)retireOutput(output);
  state.retired=true;return true;
 }
 function withdrawComposition(selection,control){return removeComposition(selection,control,'withdraw');}
 function retireComposition(previousSelection,successorSelection,control){
  if(successorSelection===null)return removeComposition(previousSelection,control,'write');
  if(previousSelection===successorSelection)return false;
  const previous=compositionStates.get(previousSelection),successor=compositionStates.get(successorSelection);
  if(!previous||!successor)return false;
  const before=previous.attempt,output=successor.attempt;
  if(!output||activeOutput!==output||!output.complete)return false;
  const method=control?.write;
  const valid=()=>!enteredEffect&&previous.attempt===before&&successor.attempt===output&&activeOutput===output&&output.complete;
  if(!controlled(control,method,valid,()=>{}))return false;
  if(before)before.complete=false;
  previous.retired=true;return true;
 }
 function geometry(selected=null){
  const card=document.querySelector('.c'),photo=document.querySelector('.mphoto'),group=document.querySelector('.moon'),features=document.querySelector('.mfeatures'),disc=document.querySelector('.moon-mask-disc'),t=photo?.getScreenCTM(),cardRect=card?.getBoundingClientRect(),rect=selected?.bounds??document.querySelector(card?.classList.contains('real-sky-composed')?'.real-sky-canvas':'.real-sky-preview')?.getBoundingClientRect();
  if(!surface||!table||!t||!rect||!(rect.width>0&&rect.height>0)||!cardRect||!card.classList.contains('moon-ready')||!disc?.classList.contains('mask-on')||+getComputedStyle(disc).opacity===0||t.a<=0||t.d<=0||Math.abs(t.b)>1e-8||Math.abs(t.c)>1e-8)return null;
  // Sample in viewport device pixels, then convert to the absolute child's
  // containing block. Its origin is inside the card border, not cardRect.left.
  // Including the viewport origin also preserves fractional card placement.
  const x=t.a*Number(photo.getAttribute('x'))+t.e,y=t.d*Number(photo.getAttribute('y'))+t.f,w=t.a*Number(photo.getAttribute('width')),h=t.d*Number(photo.getAttribute('height')),dpr=Math.max(.5,Math.min(4,devicePixelRatio||1));
  const scaleX=cardRect.width/card.offsetWidth,scaleY=cardRect.height/card.offsetHeight;
  const originX=cardRect.left+card.clientLeft*scaleX,originY=cardRect.top+card.clientTop*scaleY;
  const opacity=Math.max(0,Math.min(1,+getComputedStyle(group).opacity*+getComputedStyle(features).opacity));
  if(w<=0||h<=0||opacity===0)return null;
  const left=Math.floor(x*dpr)-1,top=Math.floor(y*dpr)-1,width=Math.ceil((x+w)*dpr)-left+1,height=Math.ceil((y+h)*dpr)-top+1;
  if(width*height>1024*1024)throw new Error('Moon detail viewport budget');
  const up=selected?selected.up:Math.max(0,Math.min(1,window.SalahMoonRuntime?.presentationUp??window.SalahMoonHost?.capture()?.up??1));
  return {card,photo,rect,x,y,w,h,dpr,opacity,left,top,width,height,up,originX,originY,scaleX,scaleY};
 }
 // The runtime, not this consumer, settles presentation and binds its exact
 // adopted record before calling this capture. The supplied current predicate
 // is observational: no poll, surface(), presentation(), syncTexture or adopt.
 // The selected sky canvas fixes projection even while an outgoing host still
 // owns its CSS class. No captured token grants physical lunar light.
 function geometryKey(g){return JSON.stringify([g.x,g.y,g.w,g.h,g.dpr,g.opacity,g.left,g.top,g.width,g.height,g.up,g.originX,g.originY,g.scaleX,g.scaleY,g.rect.left,g.rect.top,g.rect.width,g.rect.height]);}
 function captureComposition({canvas,bounds,up,current}={}){
  if(disposed||!context||!cx||!canvas||typeof current!=='function'||current()!==true)return null;
  if(!Number.isFinite(up)||up<0||up>1||!bounds||![bounds.left,bounds.top,bounds.width,bounds.height].every(Number.isFinite)||bounds.width<=0||bounds.height<=0)throw new RangeError('Lunar composition capture');
  const selected={canvas,bounds:Object.freeze({left:bounds.left,top:bounds.top,width:bounds.width,height:bounds.height}),up};
  const g=geometry(selected);if(!g)return null;
  const material=surface,materialTable=table,materialCalendar=calendarTable,materialKey=JSON.stringify([surface.identity,surface.size,surface.extent]),epoch=compositionEpoch,key=geometryKey(g);
  const valid=()=>{try{
   if(disposed||compositionEpoch!==epoch||surface!==material||table!==materialTable||calendarTable!==materialCalendar||JSON.stringify([surface.identity,surface.size,surface.extent])!==materialKey||current()!==true)return false;
   const actual=canvas.getBoundingClientRect();
   if(!['left','top','width','height'].every(k=>actual[k]===selected.bounds[k]))return false;
   const fresh=geometry(selected);
   return !!fresh&&fresh.card===g.card&&fresh.photo===g.photo&&geometryKey(fresh)===key;
  }catch{return false;}};
  const token=Object.freeze({schema:'lunar-composition-capture/1',purpose:'presentation-only',current:valid});
  compositionCaptures.set(token,{g,selected,material,materialTable,materialCalendar});
  return valid()?token:null;
 }
 // A new valid selection can reuse a frame wrapper after replacing its
 // raster or field arrays. Cache identity must describe the consumed payload,
 // not merely the lifetime of the old stage which first computed it.
 function sameCompositionInputs(a,b){return !!a&&!!b&&a.length===b.length&&a.every((value,i)=>value===b[i]);}
 function available(){try{return !disposed&&!!context&&!!cx&&!!geometry();}catch{return false;}}
 function compose(frame,encode,selection){
  const initialOutput=activeOutput;
  if(arguments.length>2&&(!selection||typeof selection!=='object'))return null;
  // The legacy path shares the selected writer's exclusion. Refusing an
  // entered legacy call must not fall through to its broad clear fallback.
  if(arguments.length<3&&enteredEffect)return;
  const selectedMoon=selection?.moon,selectedCloud=selection?.cloud,selectedSampler=selectedCloud?.sampleRaw,selectedFactor=selection?.cloudFactor,selectedOwnerCurrent=selection?.current;
  const captured=selection?compositionCaptures.get(selectedMoon):null,selectedRaster=frame?.raster;
  let placementCurrent=()=>true;
  // Compare every field this join consumes. The caller additionally owns the
  // immutability of typed-array elements and catalogue/exclusion metadata.
  const fieldNames=['width','height','effectiveExposure','skyBackgroundLinear','backgroundLinear','stellarLinear','diffusePhysicalLinear'];
  const selectedFields=selection?fieldNames.map(k=>selectedRaster?.[k]):null,selectedPreview=frame?.preview;
  const selectedCurrent=()=>{try{return !!frame&&!!selectedRaster&&frame.preview===selectedPreview&&frame.raster===selectedRaster&&fieldNames.every((k,i)=>selectedRaster[k]===selectedFields[i])&&!!captured&&selection.schema==='native-composition-selection/1'&&selection.frame===frame&&selection.canvas===captured.selected.canvas&&selection.moon===selectedMoon&&selection.cloud===selectedCloud&&selectedCloud?.sampleRaw===selectedSampler&&selection.cloudFactor===selectedFactor&&selection.current===selectedOwnerCurrent&&typeof selectedOwnerCurrent==='function'&&selectedOwnerCurrent()===true&&selectedMoon.current()===true&&placementCurrent();}catch{return false;}};
  if(selection){
   if(selection.schema!=='native-composition-selection/1'||!selectedCurrent())return null;
   if(!Number.isFinite(selection.cloudFactor)||selection.cloudFactor<0||selection.cloudFactor>1||typeof selection.cloud?.sampleRaw!=='function')throw new RangeError('Lunar selected cloud capture');
  }else if(disposed||!frame||!window.SalahMoonRuntime?.surface()||!context||!cx){if(activeOutput===initialOutput&&!enteredEffect)clear();return;}
  const epoch=compositionEpoch,material=surface,materialTable=table,materialCalendar=calendarTable;
  const materialCurrent=()=>!disposed&&compositionEpoch===epoch&&surface===material&&table===materialTable&&calendarTable===materialCalendar;
  let legacyAttempt=null,legacyExpected=initialOutput;
  const legacyCurrent=()=>!enteredEffect&&activeOutput===legacyExpected&&materialCurrent();
  const legacyWrite=effect=>{
   if(!legacyCurrent())return false;
   if(!legacyAttempt){legacyAttempt={state:null,touched:false,complete:false};activeOutput=legacyExpected=legacyAttempt;}
   visibleEffect(legacyAttempt,effect);return legacyCurrent();
  };
  const legacyFinish=publish=>{
   if(!legacyCurrent())return false;
   publish();if(legacyAttempt)legacyAttempt.complete=true;return true;
  };
  // The preview stages this opaque lunar join before publishing its ready
  // class. Its current frame is the authority here; requiring that later
  // class creates an empty Moon slot when the preview hides the SVG fallback.
  const g=selection?captured.g:geometry();if(!g||!selection&&!(g.card.classList.contains('real-sky-composed')||selectedPreview&&frame.current())){if(!selection&&legacyCurrent())clear();return;}
  const began=performance.now(),r=frame.raster;
  const base=selection?selection.canvas:document.querySelector(selectedPreview?'.real-sky-preview':'.real-sky-canvas');
  // Native lunar optics precede the original opaque SVG photo. Preserve that
  // ownership when the photo is replaced: placing this canvas immediately
  // after the base sky put the WHOLE native SVG (including its bright-centred
  // corona) over refined Earthshine. Clouds are already in this local join;
  // foreground weather/UI retain their later/higher layers.
  const behind=g.card.querySelector('.sky')??base;
  placementCurrent=()=>document.querySelector('.c')===g.card&&document.querySelector('.mphoto')===g.photo&&(g.card.querySelector('.sky')??base)===behind;
  // Field references/scalars, encoder, destination, mode and placement all
  // affect either these pixels or their visible owner. Geometry includes the
  // containing-block origin/scale, even when the sampled pixel bounds match.
  // No token identity is included: a fresh eligible capture of exactly equal
  // inputs may reuse the result after its own authority checks pass.
  const inputs=Object.freeze([frame,r,selectedPreview,encode,selection?'captured-selection':'legacy-live',base,behind,g.card,g.photo,geometryKey(g),...fieldNames.map(k=>r[k])]);
  // Legacy placement precedes its cache check. Keep the exact candidate
  // locally while that real mutation invalidates the shared visible cache.
  const cacheCandidate=last;
  if(!selection){
   if(behind&&cv.previousSibling!==behind){if(!legacyWrite(()=>behind.after(cv)))return;}
   else if(!cv.isConnected&&!legacyWrite(()=>g.card.prepend(cv)))return;
  }
  const {width:W,height:H,dpr}=g;
  let cloudRGBA;
  if(selection){
   cloudRGBA=validateNativeRGBA(selection.cloud.sampleRaw({left:g.left,top:g.top,width:W,height:H,dpr}),W*H);
   if(!(cloudRGBA instanceof Uint8ClampedArray))throw new TypeError('Lunar cloud sample must own clamped bytes');
   // Native display weight is already embodied in the captured source. Apply
   // only the separately selected return factor, once, after filter and mask.
   if(selection.cloudFactor!==1){cloudRGBA=cloudRGBA.slice();for(let i=3;i<cloudRGBA.length;i+=4)cloudRGBA[i]*=selection.cloudFactor;}
  }else{
  if(cloudCv.width!==W||cloudCv.height!==H){cloudCv.width=W;cloudCv.height=H;}
  cx.resetTransform();cx.clearRect(0,0,W,H);cx.globalCompositeOperation='source-over';cx.globalAlpha=1;
  const cloud=document.querySelector('.cloudcanvas');
  if(cloud){
   const f=getComputedStyle(cloud).filter,b=/^blur\(([\d.]+)px\)$/.exec(f);if(f!=='none'&&!b)throw new Error('Unsupported lunar cloud filter');
   const cr=cloud.getBoundingClientRect();
   cx.filter=b?`blur(${+b[1]*dpr*g.scaleX}px)`:'none';cx.drawImage(cloud,cr.left*dpr-g.left,cr.top*dpr-g.top,cr.width*dpr,cr.height*dpr);cx.filter='none';
   const grad=cx.createLinearGradient(0,cr.top*dpr-g.top,0,cr.bottom*dpr-g.top);for(const [at,c] of [[0,'rgba(0,0,0,0)'],[.03,'#000'],[.24,'#000'],[.34,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,0)']])grad.addColorStop(at,c);
   cx.globalCompositeOperation='destination-in';cx.fillStyle=grad;cx.fillRect(0,0,W,H);cx.globalCompositeOperation='source-over';
  }
  cloudRGBA=validateNativeRGBA(cx.getImageData(0,0,W,H).data,W*H);
  }
  const key=JSON.stringify([surface.identity,W,H,g.left,g.top,g.x,g.y,g.w,g.h,g.rect.left,g.rect.top,g.rect.width,g.rect.height,g.opacity,dpr,r.effectiveExposure,g.up,...(selection?[selection.cloudFactor]:[])]);
  const stage=(write,visibleCurrent=()=>true)=>{
   let state=compositionStates.get(selection);
   if(!state){state={attempt:null,retired:false};compositionStates.set(selection,state);}
   let used=false;
   const current=()=>selectedCurrent()&&visibleCurrent();
   return Object.freeze({schema:'staged-lunar-composition/1',current,
    // A commit attempt consumes the stage even when its authority has expired.
    // Run local field/geometry/cache checks before the parent's final preguard.
    // The parent owns synchronous pre/post checks and recovery from real throws.
    commit(control){
     if(used)return false;
     used=true;
     const attempt={state,touched:false,complete:false};
     let expected=activeOutput,previous=state.attempt,claimed=false;
     const parentWrite=control?.write;
     if(typeof parentWrite!=='function')return false;
     const valid=()=>!enteredEffect&&activeOutput===expected&&state.attempt===previous&&materialCurrent()&&visibleCurrent();
     const guarded=(effect,mutates=true)=>{
      if(!current())return false;
      return controlled(control,parentWrite,valid,()=>{
       if(!claimed){activeOutput=expected=state.attempt=previous=attempt;state.retired=false;claimed=true;}
       if(mutates)visibleEffect(attempt,effect);else effect();
      });
     };
     const finish=publish=>{
      if(!claimed||!valid())return false;
      publish();attempt.complete=true;return true;
     };
     return write(guarded,finish);
    },
    bounds:Object.freeze({left:g.left,top:g.top,width:W,height:H,dpr})});
  };
  if(cacheCandidate&&sameCompositionInputs(cacheCandidate.inputs,inputs)&&cacheCandidate.key===key&&cacheCandidate.cloud.length===cloudRGBA.length&&cacheCandidate.cloud.every((x,i)=>x===cloudRGBA[i])){
   if(selection){const visible=cacheCandidate;return stage((guarded,finish)=>{
    if(!guarded(()=>{},false))return false;
    return finish(()=>{stat.skips++;});
   },()=>last===visible);}
   legacyFinish(()=>{last=cacheCandidate;stat.skips++;});return;
  }
  const exposure=r.effectiveExposure;
  const linear=new Float64Array(W*H*3);
  if(!prepared||!sameCompositionInputs(prepared.inputs,inputs)||prepared.key!==key){
   // Adopted material and device projection have a different lifetime from
   // atmospheric frames. Keep one entry only; every current frame still joins
   // its own gas, catalogue/diffuse light, exposure and opacity below.
   const projectionKey=JSON.stringify([surface.size,surface.extent,W,H,g.left,g.top,g.x,g.y,g.w,g.h,dpr,g.up]);
   if(!projected||projected.key!==projectionKey||projected.table!==table||projected.calendarTable!==calendarTable){
    const covered=new Uint8Array(W*H),samples=new Float64Array(W*H*4),ss=surface.size/(.96*surface.extent),ox=surface.size/2-.5*ss,oy=ox;
    const stepX=ss/(g.w*dpr),stepY=ss/(g.h*dpr),startX=((g.left/dpr-g.x)/g.w)*ss+ox,startY=((g.top/dpr-g.y)/g.h)*ss+oy;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){
     const i=y*W+x,x0=startX+x*stepX,y0=startY+y*stepY,x1=x0+stepX,y1=y0+stepY;
     const sp=boxSurface(g.up===0&&calendarTable?calendarTable:table,x0,y0,x1,y1),a=sp[3];
     if(a<=1e-10)continue;covered[i]=1;
     if(g.up>0&&g.up<1&&calendarTable){const token=boxSurface(calendarTable,x0,y0,x1,y1);for(let k=0;k<3;k++)sp[k]=g.up*sp[k]+(1-g.up)*token[k];}
     samples.set(sp,4*i);
    }
    projected={key:projectionKey,table,calendarTable,covered,samples};
   }
   const {covered,samples}=projected,before=new Float64Array(W*H*3),sky=r.skyBackgroundLinear??r.backgroundLinear;
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=y*W+x;if(!covered[i])continue;
    const a=samples[4*i+3],sp=[samples[4*i],samples[4*i+1],samples[4*i+2]];
    const px=((g.left+x+.5)/dpr-g.rect.left)*r.width/g.rect.width-.5,py=((g.top+y+.5)/dpr-g.rect.top)*r.height/g.rect.height-.5;
    const gas=sampleField(sky,r.width,r.height,px,py),stars=sampleField(r.stellarLinear,r.width,r.height,px,py),diffuse=sampleField(r.diffusePhysicalLinear,r.width,r.height,px,py);
    before.set(joinLunarPixel({gas,direct:stars.map((v,k)=>v+diffuse[k]),premult:sp,coverage:a,opacity:g.opacity,cloud:[0,0,0,0],exposure}),3*i);
   }
   prepared={frame,inputs,key,covered,before};
  }
  const covered=prepared.covered,before=prepared.before;
  for(let i=0;i<covered.length;i++){if(!covered[i])continue;const ci=4*i,alpha=cloudRGBA[ci+3]/255;
   for(let k=0;k<3;k++)linear[3*i+k]=nativeCloudChannel(before[3*i+k],cloudRGBA[ci+k],alpha,exposure);
  }
  const rgba=encode(linear,exposure);for(let i=0;i<covered.length;i++)rgba[4*i+3]=covered[i]?255:0;
  if(selection&&!selectedCurrent())return null;
  if(!selection&&selectedPreview&&!frame.current()){if(legacyCurrent())clear();return;}
  const image=new ImageData(rgba,W,H);
  const styles={left:`${(g.left/dpr-g.originX)/g.scaleX}px`,top:`${(g.top/dpr-g.originY)/g.scaleY}px`,width:`${W/dpr/g.scaleX}px`,height:`${H/dpr/g.scaleY}px`,visibility:'visible'};
  const published=finish=>{
   // Timing can call out. Observe it before the exact-attempt fence and all
   // publication assignments, so an old tail cannot overwrite a successor.
   const totalMs=performance.now()-began,maxMs=Math.max(stat.maxMs,totalMs),renders=stat.renders+1;
   const next={frame,inputs,key,cloud:cloudRGBA},skyOwner=selectedPreview?'atmospheric-preview':'refined-sky';
   return finish(()=>{
    last=next;stat.renders=renders;stat.totalMs=totalMs;stat.maxMs=maxMs;stat.dpr=dpr;stat.pixels=W*H;stat.skyOwner=skyOwner;stat.atmosphereOwner='foreground path radiance, never lunar-occluded';
   });
  };
  if(selection)return stage((write,finish)=>{
   // Until the last effect's postguard succeeds, a predecessor restored by
   // its owner must repaint. A partial resize, pixel or CSS write can throw.
   if(behind&&cv.previousSibling!==behind){
    if(!write(()=>behind.after(cv)))return false;
   }else if(!cv.isConnected&&!write(()=>g.card.prepend(cv)))return false;
   if(cv.width!==W||cv.height!==H){
    if(!write(()=>{cv.width=W;}))return false;
    if(!write(()=>{cv.height=H;}))return false;
   }
   if(!write(()=>context.putImageData(image,0,0)))return false;
   for(const [name,value] of Object.entries(styles)){
    if(!write(()=>{cv.style[name]=value;}))return false;
   }
   return published(finish);
  });
  if(cv.width!==W||cv.height!==H){
   if(!legacyWrite(()=>{cv.width=W;}))return;
   if(!legacyWrite(()=>{cv.height=H;}))return;
  }
  if(!legacyWrite(()=>context.putImageData(image,0,0)))return;
  for(const [name,value] of Object.entries(styles))if(!legacyWrite(()=>{cv.style[name]=value;}))return;
  published(legacyFinish);
 }
 return {adopt(s){
  compositionEpoch++;last=null;prepared=null;projected=null;
  try{const next=prefixSurface(s),calendar=s.calendarLinear?prefixSurface({size:s.size,linear:s.calendarLinear,coverage:s.coverage}):null;table=next;calendarTable=calendar;surface=s;}
  catch(error){clear();table=null;calendarTable=null;surface=null;throw error;}
 },clear,compose,captureComposition,observeComposition,withdrawComposition,retireComposition,get available(){return available();},get state(){return {...stat,visible:cv.style.visibility==='visible'};},dispose(){disposed=true;clear();lifecycleEffect(()=>cv.remove());table=null;calendarTable=null;surface=null;prepared=null;projected=null;}};
}
function projectSurfaceCodes({size,linear,coverage,extent},diameter=312,shift=[0,0]){
 const p=prefixSurface({size,linear,coverage}),N=Math.ceil(diameter*1.1),scale=size/(diameter*extent),out=new Float32Array(N*N*3);
 const ox=size/2-N*scale/2-shift[0]*scale,oy=size/2-N*scale/2-shift[1]*scale;
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const c=boxSurface(p,ox+x*scale,oy+y*scale,ox+(x+1)*scale,oy+(y+1)*scale);
  for(let k=0;k<3;k++){const v=Math.max(0,Math.min(1,c[k]));out[3*(y*N+x)+k]=(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055)*255;}
 }return out;
}
