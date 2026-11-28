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
 dispose(){this.root?.remove();this.root=null;this.visible=null;}
}
const nativeClearSolarMask=Object.freeze({mask:'linear-gradient(#fff,#fff)',image:null});
export class NativeSolarMaskPublication{
 constructor(imageFactory=()=>new Image(),stableSurface=null){this.imageFactory=imageFactory;this.revision=0;this.pending=null;this.pendingContext=null;this.displayed=null;this.decoded=null;this.disposed=false;
  this.surface=stableSurface?new NativeSolarMaskSurface(stableSurface.card,stableSurface.canvas,stableSurface.owner):null;
 }
 finish(candidate,revision,commit,onError,context){
  if(this.disposed||revision!==this.revision)return;
  this.pending=null;this.pendingContext=null;delete candidate.cancelTile;
  if(this.decoded!==candidate)this.surface?.discard(this.decoded?.tile);
  this.decoded=candidate;
  try{
   const css=this.surface?.reference()??candidate.mask;
   if(commit(css,context)!==false&&revision===this.revision){
    this.surface?.present(candidate.tile??null);
    this.displayed=candidate;
   }
  }catch(error){onError(error,context);}
 }
 publish(mask,commit,onError,context){
  if(this.disposed||this.pending)return false;
  const revision=++this.revision;
  if(this.displayed?.mask===mask){this.finish(this.displayed,revision,commit,onError,context);return true;}
  if(this.decoded?.mask===mask){this.finish(this.decoded,revision,commit,onError,context);return true;}
  // An opaque generated gradient has no resource to decode. Retain a mask
  // (and its compositing group), and still run the caller's currentness guard.
  if(mask===nativeClearSolarMask.mask){this.finish(nativeClearSolarMask,revision,commit,onError,context);return true;}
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
   decoded.then(()=>this.finish(candidate,revision,commit,onError,context),error=>{
    if(this.disposed||revision!==this.revision)return;
    this.surface?.discard(candidate.tile);
    this.pending=null;this.pendingContext=null;onError(error,context);
   });
  }catch(error){this.surface?.discard(candidate.tile);this.pending=null;this.pendingContext=null;onError(error,context);}
  return true;
 }
 cancel(){
  this.revision++;
  if(this.pending){
   this.pending.image.src='';
   this.pending.cancelTile?.();this.surface?.discard(this.pending.tile);
  }
  this.pending=null;this.pendingContext=null;this.displayed=null;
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
