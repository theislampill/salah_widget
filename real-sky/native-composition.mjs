import {nativeCloudChannel,validateNativeRGBA} from './native-cloud-transfer.mjs';
/** Native foreground operator.
 * Input sky has received molecular/aerosol transport, NOT cloud attenuation.
 * Painted native cloud alpha is the sole total cloud transmission owner. Native
 * RGB/PBR are display-referred presentations, not measured radiance. Clouds join
 * in bounded display-linear light; opaque lunar material retains its transfer.
 */
export function nativeInverseCode(code,exposure){
 if(!Number.isFinite(exposure)||exposure<=0||exposure>100000)throw new RangeError('Positive shared native exposure required');
 if(!Number.isFinite(code)||code<0||code>255)throw new RangeError('Native sRGB code out of range');
 const s=code/255,l=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
 // Code 255 denotes saturation, not infinite radiance. Clip at one half 16-bit step;
 // encoding this endpoint returns 255. The censoring assumption is explicit.
 return -Math.log1p(-Math.min(1-1/131072,l))/exposure;
}
export function nativeCloudMaskAt(y){if(!Number.isFinite(y))throw new RangeError('Cloud mask coordinate');return y<=0||y>=.34?0:y<.03?y/.03:y<=.24?1:(.34-y)/.10;}
/** The native CSS Sun uses the same total cloud coverage as the framebuffer.
 * This is obstruction only; no second cloud colour or opacity is painted. */
export function nativeSolarTransmission(cloudRGBA){
 if(!(cloudRGBA instanceof Uint8ClampedArray)||cloudRGBA.length%4)throw new RangeError('Invalid solar cloud capture');
 const mask=new Uint8ClampedArray(cloudRGBA.length);
 for(let i=0;i<mask.length;i+=4){mask[i]=mask[i+1]=mask[i+2]=255;mask[i+3]=255-cloudRGBA[i+3];}
 return mask;
}
/** A CSS mask is loaded with anonymous CORS semantics. Decode the same resource
 * mode before replacing it: a fresh undecoded mask can suppress the entire Sun
 * in Firefox, including pixels outside cloud support. The caller commits its
 * matching foreground in this callback, after rechecking its original owner.
 * One active decode bounds work; the next render opportunity samples latest
 * inputs. At most two decoded resources are retained: the displayed mask and
 * the last completed decode. Exact bytes may be reused by a fresh scene, but
 * resource readiness grants no job/currentness authority. Cancellation fences
 * callbacks; disposal also releases the decoded resource cache.
 */
// The CSS mask reference stays fixed while actual cloud transmission changes.
// An invisible tile must be loaded under this SVG owner before it can replace
// the active tile. Only the caller's synchronous guarded commit can reveal it.
class NativeSolarMaskSurface{
 constructor(card,canvas,owner){this.card=card;this.width=canvas.width;this.height=canvas.height;this.id='salah-solar-mask-'+owner;this.root=null;this.visible=null;}
 element(tag,attributes){
  const node=this.card.ownerDocument.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [name,value] of Object.entries(attributes))node.setAttribute(name,value);
  return node;
 }
 reference(){
  if(!this.root){
   this.root=this.element('svg',{width:0,height:0,'aria-hidden':'true'});
   this.root.style.position='absolute';
   this.mask=this.element('mask',{id:this.id,x:0,y:0,width:this.width,height:this.height,maskUnits:'userSpaceOnUse',maskContentUnits:'userSpaceOnUse','mask-type':'alpha'});
   this.opaque=this.element('rect',{width:this.width,height:this.height,fill:'#fff'});
   this.mask.append(this.opaque);this.root.append(this.mask);this.card.append(this.root);
  }
  return 'url("#'+this.id+'")';
 }
 stage(url){
  this.reference();
  const tile=this.element('image',{width:this.width,height:this.height,opacity:0,crossorigin:'anonymous'});
  let cancel;
  const promise=new Promise((resolve,reject)=>{
   const fail=message=>{tile.onload=tile.onerror=null;reject(new Error(message));};
   tile.onload=()=>{tile.onload=tile.onerror=null;resolve();};
   tile.onerror=()=>fail('SVG solar mask load failed');
   cancel=()=>fail('SVG solar mask load cancelled');
   this.mask.append(tile);tile.setAttribute('href',url);
  });
  return {tile,promise,cancel};
 }
 discard(tile){if(!tile||tile===this.visible)return false;tile.remove();return true;}
 present(tile){
  if(tile===this.visible)return;
  if(tile)tile.setAttribute('opacity','1');
  this.opaque.setAttribute('opacity',tile?'0':'1');
  const old=this.visible;this.visible=tile;this.discard(old);
 }
 // Optional transaction path: keep the predecessor attached until completion.
 // A failed DOM write can leave both tiles touched, so restoration writes every
 // relevant opacity even when the visible pointer still names the predecessor.
 ownedTile(tile){
  if(!tile)return false;
  const parent=tile.parentNode,attached=Array.from(this.mask.children).includes(tile);
  if(parent&&parent!==this.mask)throw new Error('Solar mask tile changed custody');
  if((parent===this.mask)!==attached)throw new Error('Solar mask tile has inconsistent custody');
  return attached;
 }
 presentOwned(tile,other,current){
  // Custody observations precede the original eligibility decision. An exact
  // saved object is not permission to steal it back from an unknown parent.
  const allowed=()=>{
   const parent=tile?.parentNode,otherParent=other?.parentNode;
   this.ownedTile(tile);this.ownedTile(other);
   if(!current())return false;
   // Only exact node-parent identity fences follow the original eligibility
   // callback; a reentrant custodian cannot inherit this old write permission.
   if(tile?.parentNode!==parent||other?.parentNode!==otherParent)throw new Error('Solar mask tile changed custody during eligibility');
   return true;
  };
  const write=effect=>{if(!allowed())return false;effect();return allowed();};
  if(tile&&!this.ownedTile(tile)&&!write(()=>this.mask.append(tile)))return false;
  if(tile&&!write(()=>tile.setAttribute('opacity','1')))return false;
  if(!write(()=>this.opaque.setAttribute('opacity',tile?'0':'1')))return false;
  if(other&&other!==tile&&!write(()=>other.setAttribute('opacity','0')))return false;
  if(!allowed())return false;this.visible=tile;return true;
 }
 discardOwned(tile,current){
  const parent=tile?.parentNode,attached=this.ownedTile(tile);
  if(!current())return false;
  if(tile?.parentNode!==parent)throw new Error('Solar mask tile changed custody during eligibility');
  if(attached&&tile!==this.visible){
   tile.remove();
   if(this.ownedTile(tile))throw new Error('Solar mask tile remains attached');
  }
  return current();
 }
 // Cancellation can retry only its private hidden predecessor. A visible tile
 // stays with this surface; an unexpected new parent is not cleanup authority.
 discardCancelled(tile){
  if(!tile)return;
  const attached=()=>Array.from(this.mask.children).includes(tile);
  if(tile.parentNode&&tile.parentNode!==this.mask)throw new Error('Cancelled solar mask tile changed custody');
  if(!attached()){
   if(tile.parentNode)throw new Error('Cancelled solar mask tile has inconsistent custody');
   return;
  }
  if(tile===this.visible)return;
  tile.remove();
  if(attached()||tile.parentNode)throw new Error('Cancelled solar mask tile remains attached');
 }
 dispose(){this.root?.remove();this.root=null;this.visible=null;}
}
const nativeClearSolarMask=Object.freeze({mask:'linear-gradient(#fff,#fff)',image:null});

/** Mask readiness is only preparation. The optional caller owns the selected
 * sky/Moon/cloud/clock predicates and each fallible write. This coordinator
 * orders those writes, the mask, and final retirement; it cannot make an
 * arbitrary callback atomic. Failed writes retain custody until abort/cancel.
 */
function nativeSolarMaskStage(publication,candidate,revision,mask){
 let consumed=false,aborted=false;
 const safe=predicate=>{try{return predicate()===true;}catch{return false;}};
 const prepared=()=>!consumed&&!aborted&&!publication.disposed&&revision===publication.revision&&!publication.transaction&&!publication.cancellation;
 return Object.freeze({schema:'native-solar-mask-stage/1',mask,
  current:prepared,
  abort(){if(!prepared())return false;aborted=true;return true;},
  commit(owner){
   if(!prepared())return null;
   // Validate the exact methods that will run. Accessors and function-owned
   // bind properties cannot substitute a different eligibility or writer.
   const {owns:ownsMethod,current:currentMethod,write:writeMethod}=owner??{};
   if(![ownsMethod,currentMethod,writeMethod].every(method=>typeof method==='function'))throw new TypeError('Explicit publication owner, currentness and writer required');
   const ownerOwns=Function.prototype.bind.call(ownsMethod,owner),ownerCurrent=Function.prototype.bind.call(currentMethod,owner),writer=Function.prototype.bind.call(writeMethod,owner);
   if(!safe(ownerOwns)||!safe(ownerCurrent)||!prepared()){consumed=true;return null;}
   consumed=true;
   const record={phase:'writing',previous:publication.displayed,previousTile:publication.surface?.visible??null,
    previousReceipt:publication.completed,error:null,lastError:null,failureCount:0,restoreCurrent:null,retired:null};
   publication.transaction=record;
   const belongs=()=>!publication.disposed&&revision===publication.revision&&publication.transaction===record;
   const owns=()=>belongs()&&safe(ownerOwns)&&belongs();
   // Both existing ownership observations precede the final original source
   // decision. Only cheap exact identity fences may follow that decision.
   const current=()=>owns()&&owns()&&safe(ownerCurrent)&&belongs();
   const restoredCurrent=()=>owns()&&owns()&&safe(record.restoreCurrent)&&belongs();
   const step=(allowed,guard,effect)=>{
    if(!allowed||typeof effect!=='function'||!guard())return false;
    const result=effect();
    if(result&&typeof result.then==='function')throw new TypeError('Publication writes must be synchronous');
    return result!==false&&guard();
   };
   const control=Object.freeze({owns,current,
    write:effect=>step(record.phase==='writing'||record.phase==='completing',current,effect),
    restore:effect=>step(record.phase==='aborting',restoredCurrent,effect),
    withdraw:effect=>step(record.phase==='aborting',owns,effect)
   });
   const note=error=>{error=error instanceof Error?error:new Error(String(error));record.error??=error;record.lastError=error;record.failureCount++;};
   const failed=error=>{note(error);record.phase=belongs()?'failed':'superseded';return false;};
   const releasePrevious=()=>{record.previous=null;record.previousTile=null;record.previousReceipt=null;record.restoreCurrent=null;};
   const active=()=>record.phase==='complete'&&!publication.disposed&&publication.completed===receipt;
   const receipt=Object.freeze({schema:'native-publication-receipt/1',
    get status(){return record.phase;},
    get errors(){return record.error?[record.error,...(record.lastError!==record.error?[record.lastError]:[])]:[];},
    get failureCount(){return record.failureCount;},
    owns(){return record.phase==='complete'?active()&&safe(ownerOwns)&&active():owns();},
    current(){return active()&&safe(ownerOwns)&&safe(record.retired)&&safe(ownerCurrent)&&active();},
    complete(retirement){
     if(record.phase!=='committed'||!current())return false;
     const {retire:retireMethod,retired:retiredMethod}=retirement??{};
     if(![retireMethod,retiredMethod].every(method=>typeof method==='function'))throw new TypeError('Explicit retirement and retired observation required');
     const retire=Function.prototype.bind.call(retireMethod,retirement),retired=Function.prototype.bind.call(retiredMethod,retirement);
     if(record.phase!=='committed'||!current()||record.phase!=='committed')return false;
     record.phase='completing';
     try{
      if(retire(control)!==true||!current()||!safe(retired))return failed('Publication retirement incomplete or superseded');
      const completeCurrent=()=>current()&&safe(retired)&&current();
      if(publication.surface&&!publication.surface.discardOwned(record.previousTile,completeCurrent))return failed('Publication superseded during mask retirement');
      if(!completeCurrent())return failed('Publication expired before completion');
      record.retired=retired;record.phase='complete';publication.transaction=null;publication.completed=receipt;releasePrevious();
      return true;
     }catch(error){return failed(error);}
    },
    abort(recovery){
     if(!['committed','failed'].includes(record.phase)||!owns())return false;
     const {restore:restoreMethod,withdraw:withdrawMethod,current:predecessorMethod}=recovery??{};
     if(typeof withdrawMethod!=='function'||(restoreMethod!=null&&(typeof restoreMethod!=='function'||typeof predecessorMethod!=='function')))throw new TypeError('Owned withdrawal and exact predecessor currentness required');
     const restore=typeof restoreMethod==='function'?Function.prototype.bind.call(restoreMethod,recovery):null,withdraw=Function.prototype.bind.call(withdrawMethod,recovery);
     if(!['committed','failed'].includes(record.phase)||!owns()||!['committed','failed'].includes(record.phase))return false;
     record.phase='aborting';record.restoreCurrent=typeof predecessorMethod==='function'?Function.prototype.bind.call(predecessorMethod,recovery):()=>false;
     let restored=false;
     try{
      if(record.previous&&restore&&restoredCurrent()){
       try{
        restored=restore(control)===true&&restoredCurrent();
        if(restored&&publication.surface)restored=publication.surface.presentOwned(record.previousTile,candidate.tile??null,restoredCurrent);
        if(restored)restored=restoredCurrent();
       }catch(error){note(error);restored=false;}
      }
      if(!owns())return failed('Publication superseded during recovery');
      if(restored){
       if(publication.surface&&!publication.surface.discardOwned(candidate.tile,restoredCurrent))return failed('Publication superseded during restored-mask cleanup');
       if(!restoredCurrent())return failed('Predecessor expired during recovery');
       publication.displayed=record.previous;publication.decoded=record.previous;publication.completed=record.previousReceipt;
      }else{
       if(withdraw(control)!==true||!owns())return failed('Publication withdrawal incomplete or superseded');
       if(publication.surface&&!publication.surface.discardOwned(record.previousTile,owns))return failed('Publication superseded during withdrawn-mask cleanup');
       if(!owns())return failed('Publication superseded during withdrawal');
       publication.displayed=null;publication.completed=null;
      }
      record.phase='aborted';publication.transaction=null;releasePrevious();return true;
     }catch(error){return failed(error);}
    }
   });
   // The old completed receipt is invalid before the first attempted visible
   // write. Neither a false return nor a partial throw can retain that claim.
   publication.completed=null;
   try{
    if(writer(control)!==true||!current())failed('Publication writer rejected or superseded');
    else if(publication.surface&&!publication.surface.presentOwned(candidate.tile??null,record.previousTile,current))failed('Publication superseded during mask write');
    else if(!current())failed('Publication expired after mask write');
    else{publication.displayed=candidate;record.phase='committed';}
   }catch(error){failed(error);}
   return receipt;
  }
 });
}
export class NativeSolarMaskPublication{
 constructor(imageFactory=()=>new Image(),stableSurface=null){this.imageFactory=imageFactory;this.revision=0;this.pending=null;this.pendingContext=null;this.displayed=null;this.decoded=null;this.disposed=false;
  this.transaction=null;this.completed=null;this.cancellation=null;
  this.surface=stableSurface?new NativeSolarMaskSurface(stableSurface.card,stableSurface.canvas,stableSurface.owner):null;
 }
 finish(candidate,revision,commit,onError,context,prepareOnly=false){
  if(this.disposed||revision!==this.revision)return;
  this.pending=null;this.pendingContext=null;delete candidate.cancelTile;
  if(this.decoded!==candidate)this.surface?.discard(this.decoded?.tile);
  this.decoded=candidate;
  try{
   const css=this.surface?.reference()??candidate.mask;
   if(prepareOnly){commit(nativeSolarMaskStage(this,candidate,revision,css),context);return;}
   this.completed=null;
   if(commit(css,context)!==false&&revision===this.revision){
    this.surface?.present(candidate.tile??null);
    this.displayed=candidate;
   }
  }catch(error){if(!prepareOnly||revision===this.revision)onError(error,context);}
 }
 prepare(mask,ready,onError,context){return this.publish(mask,ready,onError,context,true);}
 publish(mask,commit,onError,context,prepareOnly=false){
  if(this.disposed||this.pending||this.transaction||this.cancellation)return false;
  const revision=++this.revision;
  if(this.displayed?.mask===mask){this.finish(this.displayed,revision,commit,onError,context,prepareOnly);return true;}
  if(this.decoded?.mask===mask){this.finish(this.decoded,revision,commit,onError,context,prepareOnly);return true;}
  // An opaque generated gradient has no resource to decode. Retain a mask
  // (and its compositing group), and still run the caller's currentness guard.
  if(mask===nativeClearSolarMask.mask){this.finish(nativeClearSolarMask,revision,commit,onError,context,prepareOnly);return true;}
  const image=this.imageFactory(),candidate={mask,image};
  this.pending=candidate;this.pendingContext=context;
  try{
   const url=JSON.parse(mask.slice(4,-1));
   image.crossOrigin='anonymous';
   image.src=url;
   let decoded=image.decode();
   if(this.surface){
    if(this.surface.discard(this.decoded?.tile))this.decoded=null;
    const staged=this.surface.stage(url);
    candidate.tile=staged.tile;candidate.cancelTile=staged.cancel;
    decoded=Promise.all([decoded,staged.promise]);
   }
   // Only a genuinely changed resource owns asynchronous callbacks. Cached and
   // clear masks use stable owner handlers with their original capture context.
   decoded.then(()=>this.finish(candidate,revision,commit,onError,context,prepareOnly),error=>{
    if(this.disposed||revision!==this.revision)return;
    this.surface?.discard(candidate.tile);
    this.pending=null;this.pendingContext=null;onError(error,context);
   });
  }catch(error){this.surface?.discard(candidate.tile);this.pending=null;this.pendingContext=null;onError(error,context);}
  return true;
 }
 cancel(){
  this.revision++;
  const pending=this.pending,transaction=this.transaction;
  if(transaction)transaction.phase='cancelled';
  // Revoke authority now, but retain private cleanup custody before any
  // fallible release. Admission stays closed until that release is verified.
  if(!this.cancellation&&(pending||transaction))this.cancellation={pending,transaction,imageStopped:false,tileStopped:false,running:false,error:null,failureCount:0};
  this.transaction=null;this.completed=null;
  this.pending=null;this.pendingContext=null;this.displayed=null;
  return this.retryCancellation();
 }
 get cancellationPending(){return this.cancellation!==null;}
 get cancellationError(){return this.cancellation?.error??null;}
 retryCancellation(){
  const cleanup=this.cancellation;
  if(!cleanup)return true;
  if(cleanup.running)return false;
  cleanup.running=true;
  const owns=()=>this.cancellation===cleanup;
  try{
   if(cleanup.pending){
    const pending=cleanup.pending;
    if(!cleanup.imageStopped){pending.image.src='';if(!owns())return false;cleanup.imageStopped=true;}
    if(!cleanup.tileStopped){pending.cancelTile?.();if(!owns())return false;cleanup.tileStopped=true;}
    this.surface?.discardCancelled(pending.tile);
    if(!owns())return false;cleanup.pending=null;
   }
   if(cleanup.transaction){
    const transaction=cleanup.transaction;
    this.surface?.discardCancelled(transaction.previousTile);
    if(!owns())return false;
    transaction.previous=null;transaction.previousTile=null;transaction.previousReceipt=null;transaction.restoreCurrent=null;
    cleanup.transaction=null;
   }
   if(!owns())return false;this.cancellation=null;return true;
  }catch(error){
   cleanup.error=error;cleanup.failureCount++;
   const transaction=cleanup.transaction;
   if(transaction){transaction.error??=error;transaction.lastError=error;transaction.failureCount++;}
   throw error;
  }finally{cleanup.running=false;}
 }
 dispose(){this.cancel();this.surface?.dispose();this.decoded=null;this.disposed=true;}
}
export function nativeForeground(base,{cloudRGBA=null,moonRGBA=null,atmosphereLinear=null,exposure}={}){
 if(!base||base.length%3)throw new RangeError('Native linear RGB input required');
 const pixels=base.length/3;for(const a of [cloudRGBA,moonRGBA])if(a)validateNativeRGBA(a,pixels);
 if(atmosphereLinear&&atmosphereLinear.length!==base.length)throw new RangeError('Native atmosphere dimensions');
 const inv=Float64Array.from({length:256},(_,i)=>nativeInverseCode(i,exposure)),out=new Float64Array(base.length);
 let cloudAlphaSum=0,maxAlpha=0,moonPixels=0;
 for(let p=0;p<pixels;p++){
  const ci=p*4,li=p*3,ma=moonRGBA?moonRGBA[ci+3]/255:0,ca=cloudRGBA?cloudRGBA[ci+3]/255:0;
  cloudAlphaSum+=ca;maxAlpha=Math.max(maxAlpha,ca);if(ma>0)moonPixels++;
  for(let k=0;k<3;k++){
   const v=base[li+k];if(!Number.isFinite(v)||v<0)throw new RangeError('Nonphysical native base channel');
   const gas=atmosphereLinear?.[li+k]??0;if(!Number.isFinite(gas)||gas<0)throw new RangeError('Nonphysical native atmosphere channel');
   // CalendarRegion has already cut distant sources out of the opaque disc.
   // Restore the foreground gas share instead of treating it as an occluded
   // background when the native loading/failure surface is composited.
   const lunar=ma? v*(1-ma)+(gas+inv[moonRGBA[ci+k]])*ma:v;
   out[li+k]=ca?nativeCloudChannel(lunar,cloudRGBA[ci+k],ca,exposure):lunar;
  }
 }
 return {linear:out,diagnostics:{cloudApplications:1,meanCloudAlpha:cloudAlphaSum/Math.max(1,pixels),maxCloudAlpha:maxAlpha,moonPixels,cloudTransmissionOwner:'1 - native painted alpha after native blur and vertical mask',order:'gas-transported sky → calendar direct-light cutout → native PBR material → bounded display-linear cloud screen → shared encode',cloudColour:'display-referred native painter; coverage before inverse tone map; not measured cloud radiance',exposureOwner:'CP7 sky+diffuse meter before calendar/foreground; native foreground excluded',saturation:'bounded cloud display energy; native lunar code 255 uses 1 - 1/131072'}};
}
/** Exact leading-row restriction of the calendar/direct-light join. */
export function nativeCalendarRegion(raster,mask=null,rows=raster.height){
 if(!Number.isInteger(rows)||rows<1||rows>raster.height)throw new RangeError('Native region rows');
 const pixels=raster.width*rows;if(mask&&mask.length!==pixels)throw new RangeError('Native regional mask dimensions');
 const out=new Float64Array(pixels*3),sky=raster.skyBackgroundLinear??raster.backgroundLinear,diffuse=raster.diffusePhysicalLinear;
 for(let i=0;i<out.length;i++){const m=mask?mask[Math.floor(i/3)]:1;out[i]=sky[i]+(raster.stellarLinear[i]+(diffuse?.[i]??0))*m;}return out;
}
/** Cover the moving Moon's old and new bounds, and the native cloud support.
 * Two logical-pixel padding covers antialiasing; never crop the physical frame. */
export function nativeForegroundRows(height,currentBottom=0,previousBottom=0){
 if(!Number.isInteger(height)||height<1||!Number.isFinite(currentBottom)||!Number.isFinite(previousBottom))throw new RangeError('Native foreground bounds');
 return Math.max(1,Math.min(height,Math.ceil(Math.max(.34*height,currentBottom,previousBottom)+2)));
}
/** An explicitly captured native cloud source, shared by logical sky and
 * device-resolution lunar joins. This is an opt-in producer, not an observer.
 * Its private 1:1 copy precedes all filtering; the raw source can subsequently
 * change without changing this sample. No sample read touches live DOM, style,
 * authority production or the native painter. The caller owns original clocks,
 * destination/geometry currentness and complete publication/retirement.
 */
export function captureNativeCloudSnapshot({source,bounds,filter,projection,destination,
 authority=null,displayWeight=null,current,researchLogicalFilterFactory=null,canvasFactory=()=>document.createElement('canvas')}={}){
 const rectangle=(value,label)=>{
  if(!value||!['left','top','width','height'].every(k=>Number.isFinite(value[k]))||
   value.width<=0||value.height<=0||!Number.isFinite(value.left+value.width)||!Number.isFinite(value.top+value.height))
   throw new RangeError(label+' bounds');
  const right=value.right??value.left+value.width,bottom=value.bottom??value.top+value.height;
  if(!Number.isFinite(right)||!Number.isFinite(bottom)||right<=value.left||bottom<=value.top)
   throw new RangeError(label+' endpoints');
  return Object.freeze({left:value.left,top:value.top,width:value.width,height:value.height,right,bottom});
 };
 const extent=(width,height,label)=>{
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width*height>1024*1024)
   throw new RangeError(label+' pixel budget');
 };
 if(!source||typeof current!=='function'||typeof canvasFactory!=='function')throw new TypeError('Cloud snapshot producer inputs');
 const sourceWidth=source.width,sourceHeight=source.height;extent(sourceWidth,sourceHeight,'Cloud source');
 const sourceBounds=rectangle(bounds,'Cloud source'),targetBounds=rectangle(destination?.bounds,'Cloud destination');
 const targetWidth=destination?.width,targetHeight=destination?.height;extent(targetWidth,targetHeight,'Cloud destination');
 const layout=destination?.localSize;
 if(layout!==undefined&&(!layout||!['width','height'].every(k=>Number.isFinite(layout[k])&&layout[k]>0)))
  throw new RangeError('Cloud captured CSS local extent');
 const localSize=layout===undefined?null:Object.freeze({width:layout.width,height:layout.height});
 // Bounding rectangles cannot prove a filter's transform. The owning producer
 // must supply its actual composed CSS linear projection; unknown, rotated,
 // skewed, reflected or nonuniform transforms are unsupported, not approximated.
 if(!projection||projection.is2D!==true||!['a','b','c','d'].every(k=>Number.isFinite(projection[k]))||
  projection.b!==0||projection.c!==0||projection.a<=0||projection.a!==projection.d)
  throw new RangeError('Cloud filter requires a positive uniform 2D projection');
 const cssScale=projection.a,projected=Object.freeze({is2D:true,a:cssScale,b:0,c:0,d:cssScale});
 const blur=typeof filter==='string'?/^blur\(([\d.]+)px\)$/.exec(filter):null;
 const radius=filter==='none'?0:blur?Number(blur[1]):NaN;
 if(!Number.isFinite(radius)||radius<0)throw new RangeError('Unsupported captured cloud filter');
 if(displayWeight!==null&&(!Number.isFinite(displayWeight)||displayWeight<0||displayWeight>1))throw new RangeError('Cloud raster display weight');
 if(researchLogicalFilterFactory!==null&&typeof researchLogicalFilterFactory!=='function')throw new TypeError('Cloud research filter factory');
 // The CSS projection and the viewport-to-raster projection are different
 // maps. A bordered native viewport can target the full card backing raster.
 // Retain both measured axes; never choose one axis or admit an epsilon.
 // The owning producer can capture the actual untransformed CSS drawable
 // extent, independently of the backing raster. That structural affine map
 // preserves a uniform ancestor scale without inferring it from two rounded
 // DOMRect quotients. Unknown local extent stays a separately bounded map.
 const localStepX=localSize?localSize.width/targetWidth:null,localStepY=localSize?localSize.height/targetHeight:null;
 const stepX=localSize?localStepX*cssScale:targetBounds.width/targetWidth;
 const stepY=localSize?localStepY*cssScale:targetBounds.height/targetHeight;
 const scaleX=1/stepX,scaleY=1/stepY;
 const coincident=['left','top','width','height','right','bottom'].every(k=>sourceBounds[k]===targetBounds[k]);
 const draw=Object.freeze(coincident?{x:0,y:0,width:targetWidth,height:targetHeight,maskTop:0,maskBottom:targetHeight}:{
  x:sourceBounds.left*scaleX-targetBounds.left*scaleX,y:sourceBounds.top*scaleY-targetBounds.top*scaleY,
  width:sourceBounds.width*scaleX,height:sourceBounds.height*scaleY,
  maskTop:sourceBounds.top*scaleY-targetBounds.top*scaleY,
  maskBottom:sourceBounds.bottom*scaleY-targetBounds.top*scaleY});
 let sigmaX=localSize?radius/localStepX:radius*cssScale/stepX;
 let sigmaY=localSize?radius/localStepY:radius*cssScale/stepY;
 // Equal rounded reciprocals do not prove equal affine steps. Admit the exact
 // old expression only when the captured basis and both original deviations
 // agree; neither an ellipse nor a one-ulp step difference may be collapsed.
 const uniformAffineBasis=localSize?localStepX===localStepY:stepX===stepY;
 const legacyScalar=coincident&&cssScale===1&&uniformAffineBasis&&sigmaX===sigmaY;
 if(legacyScalar)sigmaX=sigmaY=radius*targetWidth/targetBounds.width;
 if(![scaleX,scaleY,sigmaX,sigmaY,...Object.values(draw)].every(Number.isFinite))throw new RangeError('Cloud logical projection overflow');
 const elliptic=sigmaX!==sigmaY;
 const logicalPlan=Object.freeze({schema:'native-cloud-logical-projection/2',
  output:Object.freeze({width:targetWidth,height:targetHeight}),stepX,stepY,scaleX,scaleY,draw,
  localSize,mappingBasis:localSize?'captured-css-local-extent-and-uniform-projection':'measured-viewport-steps; no universal uniform-scale inference',
  sigmaX,sigmaY,filterKind:elliptic?'two-axis-required':filter==='none'?'none':'scalar',
  coincident,legacyScalar,colourSpace:'sRGB',edgeMode:'none',maskOrder:'after-filter'});
 let disposed=false,revoked=false,copy=null,work=null,cx=null,logicalFilter=null;
 const valid=()=>{
  if(disposed||revoked)return false;
  try{if(current()===true&&!disposed&&!revoked)return true;}catch{}
  revoked=true;return false;
 };
 const requireCurrent=()=>{if(!valid())throw new Error('Captured cloud source is no longer current');};
 const dispose=()=>{
  if(disposed)return false;
  disposed=true;
  const resource=logicalFilter;logicalFilter=null;
  try{resource?.dispose();}finally{
   for(const canvas of [copy,work])if(canvas){canvas.width=0;canvas.height=0;}
   copy=null;work=null;cx=null;
  }
  return true;
 };
 // The factory transfers exclusive ownership only after admission. In
 // particular, an alias or connected canvas must never enter the cleanup set.
 const privateCanvas=other=>{
  const canvas=canvasFactory();
  if(!canvas||typeof canvas.getContext!=='function'||canvas===source||canvas===other||canvas.isConnected)
   throw new Error('Cloud snapshot requires two private canvases');
  return canvas;
 };
 try{
  requireCurrent();copy=privateCanvas(null);work=privateCanvas(copy);
  copy.width=sourceWidth;copy.height=sourceHeight;
  const capture=copy.getContext('2d',{willReadFrequently:true});cx=work.getContext('2d',{willReadFrequently:true});
  if(!capture||!cx)throw new Error('Captured cloud canvas unavailable');
  capture.resetTransform();capture.globalCompositeOperation='source-over';capture.globalAlpha=1;capture.filter='none';
  capture.clearRect(0,0,sourceWidth,sourceHeight);capture.drawImage(source,0,0);
  if(source.width!==sourceWidth||source.height!==sourceHeight)throw new Error('Cloud dimensions changed during capture');
  requireCurrent();
  // An ellipse requires an explicit experimental resource, prepared once and
  // bound to this exact immutable plan. Its readiness is not acceptance. The
  // canonical caller must not select this research seam before qualification.
  if(elliptic&&researchLogicalFilterFactory){
   const resource=researchLogicalFilterFactory(logicalPlan);
   if(!resource)throw new TypeError('Unbound research cloud filter resource');
   // Accessors can change on every read. Capture every field/method once, then
   // validate and use only those values. Rejected records stay factory-owned.
   const {schema,plan,value,isReady,current:filterCurrent,whenReady,dispose:disposeFilter}=resource;
   // One complete quoted reference with an encodeURIComponent-compatible
   // payload. No compound filter, CSS escape, raw fragment or external suffix.
   // Match-length equality also rejects a final newline allowed by JS `$`.
   const reference=typeof value==='string'?/^url\("data:image\/svg\+xml,(?:[A-Za-z0-9_.!~*'()-]|%[0-9a-fA-F]{2})+#a2-cloud-blur"\)$/.exec(value):null;
   if(schema!=='research-native-cloud-filter/1'||plan!==logicalPlan||!reference||reference[0]!==value||
    ![isReady,filterCurrent,whenReady,disposeFilter].every(method=>typeof method==='function'))
    throw new TypeError('Unbound research cloud filter resource');
   logicalFilter=Object.freeze({value,isReady:Function.prototype.bind.call(isReady,resource),
    current:Function.prototype.bind.call(filterCurrent,resource),whenReady:Function.prototype.bind.call(whenReady,resource),
    dispose:Function.prototype.bind.call(disposeFilter,resource)});
   requireCurrent();
  }
 }catch(error){dispose();throw error;}
 // Native display weight is evidence about pixels already copied. It is never
 // multiplied here. A selected return optical factor belongs to its consumer,
 // after this native filter/mask, and must be applied exactly once there.
 const metadata=Object.freeze({schema:'native-cloud-source-snapshot/2',
  sourceSize:Object.freeze({width:sourceWidth,height:sourceHeight}),bounds:sourceBounds,
  filter,projection:projected,destination:Object.freeze({bounds:targetBounds,width:targetWidth,height:targetHeight,localSize}),
  maskStops:Object.freeze([0,.03,.24,.34,1]),authority,displayWeight,logicalPlan,
  logicalFilterScope:logicalFilter?'research-only; no canonical admission':'native scalar path or explicit ellipse refusal'});
 const logicalReady=()=>{
  if(!valid())return false;
  if(!elliptic)return true;
  const resource=logicalFilter;
  // Resource observations can consume eligibility or reenter disposal. Check
  // the original source last, then only the exact private resource identity.
  try{return !!resource&&resource.current()===true&&logicalFilter===resource&&!disposed&&!revoked&&
   resource.isReady()===true&&logicalFilter===resource&&valid()&&logicalFilter===resource&&!disposed&&!revoked;}catch{return false;}
 };
 function sample({left,top,width,height,scaleX,scaleY,filterValue,logicalDraw=null}){
  requireCurrent();extent(width,height,'Cloud sample');
  if(![left,top,scaleX,scaleY].every(Number.isFinite)||scaleX<=0||scaleY<=0)throw new RangeError('Cloud sample projection');
  if(work.width!==width)work.width=width;if(work.height!==height)work.height=height;
  cx.resetTransform();cx.clearRect(0,0,width,height);cx.globalCompositeOperation='source-over';cx.globalAlpha=1;
  const x=logicalDraw?.x??sourceBounds.left*scaleX-left,y=logicalDraw?.y??sourceBounds.top*scaleY-top;
  const drawWidth=logicalDraw?.width??sourceBounds.width*scaleX,drawHeight=logicalDraw?.height??sourceBounds.height*scaleY;
  // Preserve the original Moon endpoint expression from the captured DOMRect.
  // Do not regroup this into (top*scale-cropTop)+height*scale.
  const maskTop=logicalDraw?.maskTop??y,maskBottom=logicalDraw?.maskBottom??sourceBounds.bottom*scaleY-top;
  if(![x,y,drawWidth,drawHeight,maskTop,maskBottom].every(Number.isFinite))throw new RangeError('Cloud sample projection overflow');
  cx.filter=filterValue;
  try{cx.drawImage(copy,x,y,drawWidth,drawHeight);}finally{cx.filter='none';}
  const gradient=cx.createLinearGradient(0,maskTop,0,maskBottom);
  for(const [at,colour] of [[0,'rgba(0,0,0,0)'],[.03,'#000'],[.24,'#000'],[.34,'rgba(0,0,0,0)'],[1,'rgba(0,0,0,0)']])gradient.addColorStop(at,colour);
  cx.globalCompositeOperation='destination-in';cx.fillStyle=gradient;
  try{cx.fillRect(0,0,width,height);}finally{cx.globalCompositeOperation='source-over';}
  const bytes=cx.getImageData(0,0,width,height).data;
  if(!(bytes instanceof Uint8ClampedArray))throw new TypeError('Captured cloud read must return clamped RGBA');
  validateNativeRGBA(bytes,width*height);requireCurrent();
  return bytes.slice();
 }
 return Object.freeze({metadata,current:valid,dispose,logicalReady,
  async whenLogicalReady(){
   requireCurrent();
   if(elliptic){if(!logicalFilter)throw new Error('Two-axis cloud filter has not been admitted even for research');await logicalFilter.whenReady();}
   requireCurrent();if(!logicalReady())throw new Error('Captured logical cloud filter is not ready');return true;
  },
  sampleRaw({left,top,width,height,dpr}={}){
   if(!Number.isSafeInteger(left)||!Number.isSafeInteger(top)||!Number.isFinite(dpr)||dpr<.5||dpr>4)
    throw new RangeError('Cloud device crop');
   const filterRadius=radius*dpr*cssScale;if(!Number.isFinite(filterRadius))throw new RangeError('Cloud filter projection overflow');
   return sample({left,top,width,height,scaleX:dpr,scaleY:dpr,filterValue:filter==='none'?'none':`blur(${filterRadius}px)`});
  },
  sampleLogical({bounds:target=targetBounds,width=targetWidth,height=targetHeight,rows=height}={}){
   if(!target||!['left','top','width','height'].every(k=>target[k]===targetBounds[k])||width!==targetWidth||height!==targetHeight||
    ['right','bottom'].some(k=>k in target&&target[k]!==targetBounds[k])||
    !Number.isSafeInteger(rows)||rows<1||rows>height)throw new RangeError('Cloud logical destination changed');
   if(!logicalReady())throw new Error(elliptic?'Two-axis cloud filter is absent, pending or unavailable':'Captured cloud source is no longer current');
   const filterValue=elliptic?logicalFilter.value:filter==='none'?'none':`blur(${sigmaX}px)`;
   const result=sample({left:targetBounds.left*scaleX,top:targetBounds.top*scaleY,width,height:rows,scaleX,scaleY,filterValue,logicalDraw:draw});
   if(!logicalReady())throw new Error('Captured logical cloud filter changed during sampling');
   return result;
  }
 });
}

/** Capture DOM pixels without a second sky/clock/weather owner. Uses the native
 * 300px backing canvas directly (the SVG image path adds an avoidable resample):
 * no re-lit Moon, no new texture and no asynchronous PNG/phase race.
 */
export class NativeForegroundCapture{
 constructor(canvas){this.canvas=canvas;this.cloud=document.createElement('canvas');this.moon=document.createElement('canvas');for(const c of [this.cloud,this.moon]){c.width=325;c.height=530;}this.cx=this.cloud.getContext('2d',{willReadFrequently:true});this.mx=this.moon.getContext('2d',{willReadFrequently:true});if(!this.cx||!this.mx)throw new Error('Native foreground capture unavailable');}
 bottom(){
  const p=document.querySelector('.mphoto'),m=p?.getScreenCTM(),r=this.canvas.getBoundingClientRect();
  if(!m||!(r.height>0))return 0;
  const x=Number(p.getAttribute('x')),y=Number(p.getAttribute('y')),w=Number(p.getAttribute('width')),h=Number(p.getAttribute('height'));
  return Math.max(...[[x,y],[x+w,y],[x,y+h],[x+w,y+h]].map(([a,b])=>(m.b*a+m.d*b+m.f-r.top)*530/r.height));
 }
 prepareSolarMask(cloudRGBA,rows){
  validateNativeRGBA(cloudRGBA,325*rows,'solar cloud');
  // Exactly zero painted coverage is full transmission at every pixel, also
  // below these rows. A CSS gradient preserves mask grouping without an async
  // PNG decode gap during initial/current scene replacement. No epsilon: even
  // one alpha code uses the original cloud mask and anonymous decode path.
  let clear=true;for(let i=3;i<cloudRGBA.length;i+=4)if(cloudRGBA[i]!==0){clear=false;break;}
  if(clear)return 'linear-gradient(#fff,#fff)';
  // This mask is exported on every changed foreground. CPU storage avoids a
  // synchronous GPU readback before first paint; its coverage is unchanged.
  if(!this.solar){this.solar=document.createElement('canvas');this.solar.width=325;this.solar.height=530;this.sx=this.solar.getContext('2d',{willReadFrequently:true});}
  const mask=nativeSolarTransmission(cloudRGBA);this.sx.clearRect(0,0,325,530);this.sx.fillStyle='#fff';this.sx.fillRect(0,rows,325,530-rows);this.sx.putImageData(new ImageData(mask,325,rows),0,0);
  return 'url("'+this.solar.toDataURL()+'")';
 }
 capture(rows=530){
  if(!Number.isInteger(rows)||rows<1||rows>530)throw new RangeError('Native capture rows');
  const cloudAuthority=window.SalahNativeSkyHost.reconcileClouds(true);
  for(const c of [this.cloud,this.moon])if(c.height!==rows)c.height=rows;
  const cloud=document.querySelector('.cloudcanvas'),photo=document.querySelector('.mphoto'),group=document.querySelector('.moon'),features=document.querySelector('.mfeatures'),card=document.querySelector('.c');
  const rect=this.canvas.getBoundingClientRect();if(!(rect.width>0&&rect.height>0))throw new Error('Native canvas has no drawable bounds');
  const cx=this.cx,mx=this.mx;cx.resetTransform();cx.clearRect(0,0,325,530);cx.globalCompositeOperation='source-over';cx.globalAlpha=1;
  if(cloud){const filter=getComputedStyle(cloud).filter;const blur=/^blur\(([\d.]+)px\)$/.exec(filter);if(filter!=='none'&&!blur)throw new Error('Unsupported native cloud filter');cx.filter=blur?'blur('+(Number(blur[1])*325/rect.width)+'px)':'none';cx.drawImage(cloud,0,0,325,530);cx.filter='none';
   // Native mask-image is explicitly bound by the source-preservation test. Mask after filtering.
   const grad=cx.createLinearGradient(0,0,0,530);grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(.03,'#000');grad.addColorStop(.24,'#000');grad.addColorStop(.34,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(0,0,0,0)');cx.globalCompositeOperation='destination-in';cx.fillStyle=grad;cx.fillRect(0,0,325,530);cx.globalCompositeOperation='source-over';
  }
  mx.resetTransform();mx.clearRect(0,0,325,530);mx.globalAlpha=1;
  const surface=window.SalahNativeSkyHost.lunarSurface();
  // A current device-resolution join owns the complete lunar footprint. Leaving
  // a resampled copy below it exposes a second edge outside its covered pixels.
  // Loading, failure and unsupported detail geometry retain the native path.
  const detail=!!window.SalahMoonRuntime?.detailEnabled;
  const ready=!!(!detail&&card?.classList.contains('moon-ready')&&photo?.getAttribute('href')&&surface);
  let moonAlpha=0;
  if(ready){const t=photo.getScreenCTM();if(!t)throw new Error('Native Moon transform unavailable');moonAlpha=Math.max(0,Math.min(1,Number(getComputedStyle(group).opacity)*Number(getComputedStyle(features).opacity)));
   if(moonAlpha>0){const sx=325/rect.width,sy=530/rect.height;mx.setTransform(t.a*sx,t.b*sy,t.c*sx,t.d*sy,(t.e-rect.left)*sx,(t.f-rect.top)*sy);mx.globalAlpha=moonAlpha;
    mx.drawImage(surface,Number(photo.getAttribute('x')),Number(photo.getAttribute('y')),Number(photo.getAttribute('width')),Number(photo.getAttribute('height')));mx.resetTransform();mx.globalAlpha=1;
   }
  }
  const cloudRGBA=cx.getImageData(0,0,325,rows).data;let sum=0,max=0;
  for(let i=3;i<cloudRGBA.length;i+=4){sum+=cloudRGBA[i];max=Math.max(max,cloudRGBA[i]);}
  const cloudDisplayWeight=window.SalahNativeSkyHost.cloudDisplayWeight?.()??null;
  let cloudOpticalColumns=null;
  if(Number.isFinite(cloudDisplayWeight)&&cloudDisplayWeight>=0&&cloudDisplayWeight<1){
    cloudOpticalColumns=new Uint8Array(325);
    for(let i=3;i<cloudRGBA.length;i+=4){const x=((i-3)/4)%325;cloudOpticalColumns[x]=Math.max(cloudOpticalColumns[x],cloudRGBA[i]);}
  }
  return {cloudRGBA,moonRGBA:mx.getImageData(0,0,325,rows).data,cloudAuthority,native:{cloudAuthority,cloudDisplayWeight,cloudOpticalColumns,maxCloudAlpha:max/255,meanCloudAlpha:sum/(255*325*530),moonSurface:detail?'device-resolution-owned':ready?'native-300px-backing-canvas':'unavailable',moonAlpha,cloudBuffer:cloud?{width:cloud.width,height:cloud.height}:null,maskStops:[0,.03,.24,.34,1],cloudSource:getComputedStyle(cloud).visibility}};
 }
}

/** Exact dirty-input guard adapted from the donor's cloud-only reuse check.
 * Our native Moon is inside the joined framebuffer, so cloud equality alone
 * is insufficient. Capture arrays are owned snapshots from getImageData.
 */
export function sameNativePresentation(a,b){
 if(!a||!b||!a.frame||a.frame!==b.frame||a.rows!==b.rows||a.maskKey!==b.maskKey)return false;
 for(const key of ['cloudRGBA','moonRGBA']){
  const x=a[key],y=b[key];if(!x||!y||x.length!==y.length)return false;
  for(let i=0;i<x.length;i++)if(x[i]!==y[i])return false;
 }
 return true;
}
