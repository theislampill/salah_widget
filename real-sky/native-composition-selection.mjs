import {captureNativeCloudSnapshot,nativeForegroundRows} from './native-composition.mjs';
import {nativeDiscMask} from './native-contract.mjs';

// Receiving is explicit. The installation delta is separate until the Moon
// effect guard and the native two-axis cloud operator have qualified owners.
export const nativeCompositionSelectionSchema='native-composition-selection/1';
export const nativeCompositionSelectionEnabled=host=>host?.compositionSelection===nativeCompositionSelectionSchema;
const safe=predicate=>{try{return predicate()===true;}catch{return false;}};
const rectKeys=['left','top','width','height','right','bottom'];
const rectangle=node=>{
 const r=node?.getBoundingClientRect?.();
 if(!r||!rectKeys.every(key=>Number.isFinite(r[key]))||r.width<=0||r.height<=0)throw new Error('Selected drawable bounds unavailable');
 return Object.freeze(Object.fromEntries(rectKeys.map(key=>[key,r[key]])));
};
const sameRect=(a,b)=>rectKeys.every(key=>a[key]===b[key]);
const matrix=node=>{
 const m=node?.getScreenCTM?.();
 if(!m||!['a','b','c','d','e','f'].every(key=>Number.isFinite(m[key])))return null;
 return Object.freeze(Object.fromEntries(['a','b','c','d','e','f'].map(key=>[key,m[key]])));
};
function box(node){
 const style=getComputedStyle(node),number=key=>Number.parseFloat(style[key]);
 if(!['borderLeftWidth','borderRightWidth','borderTopWidth','borderBottomWidth','paddingLeft','paddingRight','paddingTop','paddingBottom'].every(key=>number(key)===0))throw new Error('Selected canvas drawable box is unsupported');
 const width=number('width'),height=number('height');
 if(!(width>0&&height>0))throw new Error('Selected canvas local drawable extent is unknown');
 return Object.freeze({width,height});
}
function projection(node){
 let scale=1;
 for(let el=node;el;el=el.parentElement){
  const style=getComputedStyle(el),zoom=style.zoom;
  if(zoom!==undefined&&zoom!==''&&zoom!=='normal'&&Number(zoom)!==1)throw new Error('Selected CSS zoom is unsupported');
  const transform=style.transform;
  if(transform==='none')continue;
  const parts=typeof transform==='string'&&/^matrix\(([^)]+)\)$/.exec(transform);
  if(!parts)throw new Error('Selected CSS projection is unknown');
  const values=parts[1].split(',').map(Number),[a,b,c,d]=values;
  if(values.length!==6||!values.every(Number.isFinite)||a<=0||a!==d||b!==0||c!==0)throw new Error('Selected CSS projection is unsupported');
  scale*=a;
 }
 if(!Number.isFinite(scale)||scale<=0)throw new Error('Selected CSS projection overflow');
 return Object.freeze({is2D:true,a:scale,b:0,c:0,d:scale});
}
const json=value=>JSON.stringify(value);

// Payload copies may be shared by read-only consumers. Eligibility and selection
// identity are never shared or rebound. Accepted producer rasters and these
// private numerical copies must not be edited in place by their consumers.
const frameCopies=new WeakMap();
const scientificFields=['linear','skyBackgroundLinear','backgroundLinear','stellarLinear','diffusePhysicalLinear'];
function selectedPayload(raster){
 const keys=Object.keys(raster),values=Object.fromEntries(keys.map(key=>[key,raster[key]]));
 const {width,height,effectiveExposure}=values,length=width*height*3;
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||!Number.isSafeInteger(length))throw new RangeError('Selected raster dimensions');
 if(!Number.isFinite(effectiveExposure)||effectiveExposure<=0||effectiveExposure>100000)throw new RangeError('Selected shared exposure');
 if(!values.linear||!(values.skyBackgroundLinear??values.backgroundLinear)||!values.stellarLinear)throw new TypeError('Selected linear, atmospheric and stellar fields required');
 for(const key of scientificFields){
  const field=values[key];if(field===undefined||field===null)continue;
  if(!(field instanceof Float64Array)&&!(field instanceof Float32Array)||field.length!==length)throw new RangeError('Selected scientific field dimensions: '+key);
  for(const value of field)if(!Number.isFinite(value)||value<0)throw new RangeError('Selected scientific channel: '+key);
 }
 return {keys,values};
}
export function captureNativeSelectedFrame(source,{preview=!!source?.preview,current=()=>false}={}){
 const raster=source?.raster;
 if(!raster||typeof current!=='function')throw new TypeError('Selected raster and original currentness required');
 const {keys,values}=selectedPayload(raster),observe=current;
 let copy=frameCopies.get(raster);
 if(!copy||keys.length!==copy.keys.length||!keys.every(key=>values[key]===copy.values[key])){
  copy={raster:Object.freeze(structuredClone(values)),keys,values};frameCopies.set(raster,copy);
 }
 const sourceCurrent=()=>source.raster===raster&&keys.every(key=>raster[key]===values[key])&&Object.keys(raster).length===keys.length;
 const metadata=Object.fromEntries(Object.keys(source).filter(key=>key!=='raster'&&key!=='current').map(key=>[key,source[key]]));
 const frame=Object.freeze({...structuredClone(metadata),preview,raster:copy.raster,current:()=>safe(sourceCurrent)&&safe(observe)});
 return Object.freeze({frame,source,sourceCurrent});
}

/** One acting Moon capture and one original-resolution cloud copy. All later
 * cloud pixels come from the private helper, never from another live readback.
 * Geometry observations can cost time: the caller's original eligibility is
 * always the last nontrivial observation. No clock or deadline is introduced.
 */
export function captureNativeComposition({canvas,host,previousBottom=0,sourceCurrent,cloudFactor=1}={}){
 if(!canvas||!host||typeof sourceCurrent!=='function'||!Number.isFinite(cloudFactor)||cloudFactor<0||cloudFactor>1)throw new Error('Selected composition producer inputs');
 const detail=window.SalahMoonDetail,captureMoon=detail?.captureComposition;
 if(typeof captureMoon!=='function'||typeof detail.compose!=='function')throw new Error('R003F selected composition producer has not been received');
 const bounds=rectangle(canvas),localSize=box(canvas),cssProjection=projection(canvas);
 const canvasWidth=canvas.width,canvasHeight=canvas.height,canvasParent=canvas.parentNode,canvasConnected=canvas.isConnected;
 const lunar=captureMoon.call(detail,{canvas,bounds});
 if(!lunar||lunar.schema!=='lunar-presentation-capture/1'||!['detail','native','unavailable'].includes(lunar.mode)||typeof lunar.current!=='function')throw new Error('R003F presentation capture unavailable');
 if(lunar.mode==='detail'&&(!lunar.detail||typeof lunar.detail.current!=='function'))throw new Error('R003F detail token unavailable');
 const cloudAuthority=host.reconcileClouds(true),cloud=document.querySelector('.cloudcanvas');
 if(!cloud)throw new Error('Native cloud source unavailable');
 const cloudBounds=rectangle(cloud),cloudFilter=getComputedStyle(cloud).filter,cloudProjection=projection(cloud);
 if(cloudProjection.a!==cssProjection.a)throw new Error('Cloud and selected drawable projections differ');
 const cloudWidth=cloud.width,cloudHeight=cloud.height,cloudParent=cloud.parentNode,cloudConnected=cloud.isConnected,cloudDisplayWeight=host.cloudDisplayWeight?.();
 if(!Number.isFinite(cloudDisplayWeight)||cloudDisplayWeight<0||cloudDisplayWeight>1)throw new Error('Completed native cloud raster weight unavailable');
 const fallbackGeometry=()=>{
  const photo=document.querySelector('.mphoto'),group=document.querySelector('.moon'),features=document.querySelector('.mfeatures'),disc=document.querySelector('.moon-mask-disc'),card=document.querySelector('.c');
  return {photo,group,features,disc,card,
  href:photo?.getAttribute('href')??null,photoMatrix:matrix(photo),discMatrix:matrix(disc),
  x:Number(photo?.getAttribute('x')),y:Number(photo?.getAttribute('y')),width:Number(photo?.getAttribute('width')),height:Number(photo?.getAttribute('height')),
  radius:Number(disc?.getAttribute('r')),opacity:group&&features?Math.max(0,Math.min(1,Number(getComputedStyle(group).opacity)*Number(getComputedStyle(features).opacity))):0,
  maskOpacity:disc?Number(getComputedStyle(disc).opacity):0,maskOn:!!disc?.classList.contains('mask-on'),ready:!!card?.classList.contains('moon-ready')};
 };
 const geometry=fallbackGeometry(),{card}=geometry,geometryFields=({photo,group,features,disc,card,...values})=>values,geometryKey=json(geometryFields(geometry));
 const t=geometry.photoMatrix;
 const bottom=t?Math.max(...[[geometry.x,geometry.y],[geometry.x+geometry.width,geometry.y],[geometry.x,geometry.y+geometry.height],[geometry.x+geometry.width,geometry.y+geometry.height]].map(([x,y])=>(t.b*x+t.d*y+t.f-bounds.top)*canvas.height/bounds.height)):0;
 const rows=nativeForegroundRows(canvas.height,bottom,previousBottom);
 let disposed=false,snapshot=null,nativeCopy=null,released=false,snapshotReleaseAttempted=false;
 const privateCanvases=[];
 const privateCanvas=()=>{
  const candidate=document.createElement('canvas');
  if(!candidate||typeof candidate.getContext!=='function'||candidate===cloud||candidate===canvas||candidate.isConnected||candidate.parentNode||privateCanvases.includes(candidate))throw new Error('Private composition canvas unavailable');
  privateCanvases.push(candidate);return candidate;
 };
 const dispose=()=>{
  disposed=true;if(released)return true;
  if(privateCanvases.some(candidate=>candidate.isConnected||candidate.parentNode))throw new Error('Private composition canvas changed custody');
  let failure=null;
  if(snapshot&&!snapshotReleaseAttempted){snapshotReleaseAttempted=true;try{snapshot.dispose();}catch(error){failure=error;}}
  // The pinned cloud helper revokes on the first dispose attempt. Retain our
  // actual private canvases so an interrupted dimension release is retryable.
  for(const candidate of privateCanvases){
   try{
    if(candidate.isConnected||candidate.parentNode)throw new Error('Private composition canvas changed custody');
    if(candidate.width!==0)candidate.width=0;
    if(candidate.isConnected||candidate.parentNode)throw new Error('Private composition canvas changed custody');
    if(candidate.height!==0)candidate.height=0;
   }catch(error){failure??=error;}
  }
  if(failure)throw failure;
  released=true;nativeCopy=null;return true;
 };
 const geometryCurrent=()=>{
  if(disposed||window.SalahMoonDetail!==detail||document.querySelector('.c')!==card||canvas.width!==canvasWidth||canvas.height!==canvasHeight||canvas.parentNode!==canvasParent||canvas.isConnected!==canvasConnected||!sameRect(rectangle(canvas),bounds))return false;
  const local=box(canvas),p=projection(canvas);
  if(local.width!==localSize.width||local.height!==localSize.height||p.a!==cssProjection.a)return false;
  // Validation only: these reads never supply new pixels to either consumer.
  if(document.querySelector('.cloudcanvas')!==cloud||cloud.parentNode!==cloudParent||cloud.isConnected!==cloudConnected||cloud.width!==cloudWidth||cloud.height!==cloudHeight||!sameRect(rectangle(cloud),cloudBounds)||getComputedStyle(cloud).filter!==cloudFilter||projection(cloud).a!==cloudProjection.a)return false;
  if(lunar.mode!=='detail'){
   const fresh=fallbackGeometry();
   if(!['photo','group','features','disc','card'].every(key=>fresh[key]===geometry[key])||json(geometryFields(fresh))!==geometryKey)return false;
  }
  return safe(lunar.current)&&host.cloudsCurrent(cloudAuthority)===true;
 };
 const sourceValid=()=>!disposed&&host.cloudsCurrent(cloudAuthority)===true&&safe(sourceCurrent)&&!disposed;
 const current=()=>safe(geometryCurrent)&&(!snapshot||snapshot.current())&&safe(sourceCurrent)&&!disposed;
 try{
  snapshot=captureNativeCloudSnapshot({source:cloud,bounds:cloudBounds,filter:cloudFilter,projection:cloudProjection,
   destination:{bounds,width:canvasWidth,height:canvasHeight,localSize},authority:cloudAuthority,displayWeight:cloudDisplayWeight,current:sourceValid,canvasFactory:privateCanvas});
  // No research factory is installed here. The actual bordered 323x528 native
  // geometry with blur is deliberately refused until its two-axis owner passes.
  if(!snapshot.logicalReady())throw new Error('Selected logical cloud operator is not qualified for this geometry');
  const cloudRGBA=snapshot.sampleLogical({rows});
  if(cloudFactor!==1)for(let i=3;i<cloudRGBA.length;i+=4)cloudRGBA[i]*=cloudFactor;
  const moonRGBA=new Uint8ClampedArray(canvas.width*rows*4);
  let mask=null,moonAlpha=0;
  if(lunar.mode==='native'){
   if(!lunar.nativeSurface||!geometry.ready||!geometry.href||!t||!geometry.maskOn||!(geometry.maskOpacity>0))throw new Error('Selected native lunar geometry unavailable');
   nativeCopy=privateCanvas();nativeCopy.width=canvas.width;nativeCopy.height=rows;
   const context=nativeCopy.getContext('2d',{willReadFrequently:true});if(!context)throw new Error('Selected native lunar copy unavailable');
   moonAlpha=geometry.opacity;const sx=canvas.width/bounds.width,sy=canvas.height/bounds.height;
   context.setTransform(t.a*sx,t.b*sy,t.c*sx,t.d*sy,(t.e-bounds.left)*sx,(t.f-bounds.top)*sy);context.globalAlpha=moonAlpha;
   context.drawImage(lunar.nativeSurface,geometry.x,geometry.y,geometry.width,geometry.height);
   moonRGBA.set(context.getImageData(0,0,canvas.width,rows).data);
   mask=nativeDiscMask(canvas.width,rows,{left:bounds.left,top:bounds.top,width:bounds.width,height:bounds.height*rows/canvas.height},geometry.discMatrix,geometry.radius);
  }
  if(!current())throw new Error('Selected foreground expired during preparation');
  const columnAlpha=new Uint8Array(canvas.width);let sum=0,max=0;
  for(let i=3;i<cloudRGBA.length;i+=4){sum+=cloudRGBA[i];max=Math.max(max,cloudRGBA[i]);columnAlpha[((i-3)/4)%canvas.width]=Math.max(columnAlpha[((i-3)/4)%canvas.width],cloudRGBA[i]);}
  return Object.freeze({schema:'native-selected-foreground/1',bounds,localSize,rows,bottom,mask,
   cloudRGBA,moonRGBA,cloudAuthority,cloud:snapshot,cloudFactor,lunar,detail,current,
   native:{cloudAuthority,cloudDisplayWeight,cloudOpticalColumns:cloudDisplayWeight<1||cloudFactor<1?columnAlpha:null,
    maxCloudAlpha:max/255,meanCloudAlpha:sum/(255*canvas.width*canvas.height),moonSurface:lunar.mode,moonAlpha,
    cloudBuffer:{width:cloudWidth,height:cloudHeight},maskStops:[0,.03,.24,.34,1],cloudSource:'captured-native-owner'},
   dispose
  });
 }catch(error){
  try{dispose();}catch(cleanup){const failure=new AggregateError([error,cleanup],'Composition preparation and private cleanup failed');Object.defineProperty(failure,'cleanup',{value:Object.freeze({retry:dispose})});throw failure;}
  throw error;
 }
}

const slots=new WeakMap(),entries=new WeakMap(),publicationOwners=new WeakMap();
function slotFor(card){let slot=slots.get(card);if(!slot){slot={active:null,lock:null,cleanups:new Set()};slots.set(card,slot);}return slot;}
function method(object,key,optional=false){
 const value=object?.[key];if(optional&&value==null)return null;
 if(typeof value!=='function')throw new TypeError('Explicit composition method required: '+key);
 return Function.prototype.bind.call(value,object);
}
function synchronous(value){if(value&&typeof value.then==='function')throw new TypeError('Composition effects must be synchronous');return value;}
function supportCopy(value){
 if(!Array.isArray(value)||!value.length)throw new TypeError('Explicit affected composition support required');
 return Object.freeze(value.map(record=>{
  const {surface,space,left,top,width,height,dpr}=record??{};
  if(!surface||!['object','function'].includes(typeof surface)||!['canvas','viewport-device'].includes(space)||![left,top,width,height].every(Number.isFinite)||width<=0||height<=0||!Number.isFinite(left+width)||!Number.isFinite(top+height)||space==='viewport-device'&&(!Number.isFinite(dpr)||dpr<=0))throw new TypeError('Composition support rectangle');
  return Object.freeze({surface,space,left,top,width,height,...(space==='viewport-device'?{dpr}:{})});
 }));
}
function joinedSupport(a,b=[]){
 const result=[];
 for(const record of [...a,...b])if(!result.some(old=>['surface','space','left','top','width','height','dpr'].every(key=>old[key]===record[key])))result.push(record);
 return Object.freeze(result);
}
function operation(entry,previous=entry.previous){return Object.freeze({candidate:entry.view,previous:previous?.view??null,support:entry.support});}

/** Disabled receiving proposal. Host callbacks own their actual support and
 * must perform one mutation per supplied control call. This coordinator retains
 * that complete declared support across failure; it cannot infer pixels or
 * approve omitted host effects, Moon source, clocks, or a cloud backend.
 */
export class NativeCompositionPublication{
 #s;
 constructor({card,publication,owner,registered}){
  if(!card||!['object','function'].includes(typeof card)||typeof registered!=='function')throw new TypeError('Composition owner required');
  if(!publication||!['object','function'].includes(typeof publication))throw new TypeError('Solar publication required');
  if(publicationOwners.has(publication))throw Object.assign(new TypeError('Solar publication already has an exclusive composition owner'),{code:'NATIVE_COMPOSITION_PUBLISHER_OWNED'});
  // Claim before caller-owned getters can reenter. A successful owner keeps
  // the publisher for its whole lifetime, including withdrawal and disposal.
  publicationOwners.set(publication,this);
  try{
   if(publication.disposed===true)throw Object.assign(new TypeError('Solar publication is already disposed'),{code:'NATIVE_COMPOSITION_PUBLISHER_DISPOSED'});
   this.#s={card,publication,owner,registered,publish:method(publication,'prepare'),cancel:method(publication,'cancel'),retryCancel:method(publication,'retryCancellation'),pending:null,active:null,cleanup:null,reading:false,revision:0,lastError:null};
  }catch(error){if(publicationOwners.get(publication)===this)publicationOwners.delete(publication);throw error;}
 }
 get busy(){
  const s=this.#s,slot=slotFor(s.card),blocked=()=>!!(s.pending||s.cleanup||slot.lock||slot.cleanups.size);
  if(s.reading||blocked())return true;
  // Publisher observations can reenter the parent before input custody exists.
  // Keep one admission reader and recheck any recovery/cleanup they leave.
  s.reading=true;
  try{return !!(s.publication.disposed===true||s.publication.pending||s.publication.cancellationPending||blocked());}
  finally{s.reading=false;}
 }
 get pending(){return this.#s.pending?.view??null;}
 get lastError(){return this.#s.lastError;}
 get receipt(){const s=this.#s;return s.active&&slotFor(s.card).active===s.active?s.active.publicReceipt:null;}
 #release(values){
  const s=this.#s,slot=slotFor(s.card),pending=values.filter(entry=>entry&&!entry.released);
  if(!pending.length)return true;
  const cleanup=s.cleanup??{owner:this,entries:[],running:false,error:null};
  for(const entry of pending)if(!cleanup.entries.includes(entry))cleanup.entries.push(entry);
  s.cleanup=cleanup;slot.cleanups.add(cleanup);return this.retryCleanup();
 }
 #notice(entry,error){this.#s.lastError=error;try{entry.onError(error,entry.context);}catch(callback){this.#s.lastError=callback;}}
 #notify(entry){
  if(!entry.publicReceipt.current())return false;
  try{entry.complete?.(entry.publicReceipt);}catch(error){this.#s.lastError=error;}
  return entry.publicReceipt.current();
 }
 stage(input,ready,onError){
  if(this.busy)return false; // No input custody was acquired.
  const s=this.#s,slot=slotFor(s.card);let entry;
  s.reading=true;
  try{
   if(typeof ready!=='function'||typeof onError!=='function')throw new TypeError('Composition readiness and error handlers required');
   const {capture,frame,encode,mask,context,support}=input;
   if(!capture||!frame||typeof encode!=='function'||!context?.canvas)throw new TypeError('Selected composition inputs');
   selectedPayload(frame.raster);
   const lunar=capture.lunar,mode=lunar?.mode;
   if(!['detail','native','unavailable'].includes(mode))throw new TypeError('Selected lunar mode');
   entry={owner:this,revision:++s.revision,capture,frame,encode,mask,context:Object.freeze({...context}),support:supportCopy(support),phase:'preparing',maskStage:null,moonStage:null,receipt:null,publicReceipt:null,previous:null,restoring:null,revoked:false,forceWithdrawal:false,operation:null,released:false,onError,
    frameCurrent:method(frame,'current'),captureCurrent:method(capture,'current'),release:method(capture,'dispose'),current:method(input,'current'),write:method(input,'write'),restore:method(input,'restore'),restored:method(input,'restored'),withdraw:method(input,'withdraw'),retire:method(input,'retire'),retired:method(input,'retired'),complete:method(input,'complete',true)};
   const compose=mode==='detail'?method(capture.detail,'compose'):null;
   const identity=()=>s.pending===entry||slot.active===entry&&slot.lock===null||slot.lock?.restoring===entry||slot.lock===entry;
   entry.sourceCurrent=()=>!entry.revoked&&safe(s.registered)&&safe(entry.frameCurrent)&&safe(entry.captureCurrent)&&safe(()=>entry.current({restoring:slot.lock?.restoring===entry,displayed:slot.active===entry&&slot.lock===null}))&&!entry.revoked&&identity();
   entry.selection=Object.freeze({schema:nativeCompositionSelectionSchema,frame,canvas:entry.context.canvas,moon:lunar.detail,cloud:capture.cloud,cloudFactor:capture.cloudFactor,current:entry.sourceCurrent});
   entry.view=Object.freeze({schema:'native-composition-entry/1',frame,context:entry.context,selection:entry.selection,get support(){return entry.support;},get status(){return entry.phase;}});entries.set(entry.view,entry);
   entry.prepareMoon=()=>{
    if(!entry.sourceCurrent())return null;
    if(!compose)return Object.freeze({current:entry.sourceCurrent,commit:control=>control.current()});
    const stage=compose(frame,encode,entry.selection);
    if(!stage||stage.schema!=='staged-lunar-composition/1')throw new Error('R003F selected composition rejected');
    const support=supportCopy([{...stage.bounds,surface:capture.detail,space:'viewport-device'}])[0];
    return Object.freeze({current:method(stage,'current'),commit:method(stage,'commit'),support});
   };
  }finally{s.reading=false;}
  s.pending=entry;
  const fail=error=>{
   if(['preparing','prepared','cancelling'].includes(entry.phase)){
    if(s.pending===entry)s.pending=null;entry.phase=entry.revoked?'cancelled':'rejected';this.#release([entry]);
   }
   if(!entry.revoked)this.#notice(entry,error);
  };
  try{
   entry.moonStage=entry.prepareMoon();if(!entry.moonStage)throw new Error('Selected lunar stage unavailable');
   if(entry.moonStage.support)entry.support=joinedSupport(entry.support,[entry.moonStage.support]);
   const accepted=s.publish(entry.mask,stage=>{
    entry.maskStage=Object.freeze({mask:stage.mask,commit:method(stage,'commit'),abort:method(stage,'abort')});
    if(s.pending!==entry||entry.revision!==s.revision||entry.revoked){
     entry.maskStage.abort();if(s.pending===entry)s.pending=null;entry.phase='cancelled';this.#release([entry]);return;
    }
    entry.phase='prepared';ready(entry.view,entry.context);
   },fail,entry.context);
   if(!accepted){if(s.pending===entry)s.pending=null;entry.phase='rejected';this.#release([entry]);}
   return accepted;
  }catch(error){fail(error);return false;}
 }
 commit(handle){
  const s=this.#s,slot=slotFor(s.card),entry=entries.get(handle);
  if(!entry||entry.owner!==this||s.pending!==entry||entry.phase!=='prepared'||slot.lock||slot.cleanups.size||!safe(entry.moonStage.current)||!entry.sourceCurrent()||s.pending!==entry||slot.lock)return null;
  entry.previous=slot.active;entry.support=joinedSupport(entry.support,entry.previous?.support);slot.lock=entry;entry.phase='writing';entry.operation='committing';
  const owns=()=>slot.lock===entry||slot.active===entry&&slot.lock===null;
  const current=()=>safe(entry.moonStage.current)&&entry.sourceCurrent()&&owns();
  try{
   entry.receipt=entry.maskStage.commit({owns,current,write:control=>entry.moonStage.commit(control)===true&&entry.write(control,entry.maskStage.mask,entry.view,operation(entry))===true});
  }catch(error){s.lastError=error;}
  entry.operation=null;if(s.pending===entry)s.pending=null;
  const receipt=entry.receipt;
  if(!receipt){if(slot.lock===entry)slot.lock=null;entry.phase='rejected';this.#release([entry]);return null;}
  entry.phase=receipt.status;
  entry.publicReceipt=Object.freeze({schema:'native-complete-composition/1',frame:entry.frame,selection:entry.selection,gain:1,
   get status(){return entry.phase;},get errors(){return receipt.errors;},get support(){return entry.support;},
   current:()=>slot.active===entry&&slot.lock===null&&receipt.current()&&slot.active===entry&&slot.lock===null,
   complete:retirement=>this.#finish(entry,retirement),abort:()=>this.#recover(entry),withdraw:()=>this.withdraw(entry.view)});
  entries.set(entry.publicReceipt,entry);
  if(receipt.status!=='committed'||entry.revoked)this.#recover(entry);
  return entry.publicReceipt;
 }
 #finish(entry,retirement=null){
  const s=this.#s,slot=slotFor(s.card);
  if(slot.lock!==entry||entry.operation||entry.receipt?.status!=='committed')return false;
  const previous=entry.previous,plan=operation(entry);
  if(!retirement&&!previous)throw new TypeError('First publication requires explicit actual retirement observation');
  const retire=retirement?method(retirement,'retire'):previous.retire,retired=retirement?method(retirement,'retired'):previous.retired;
  if(slot.lock!==entry||entry.operation||entry.receipt.status!=='committed')return false;
  entry.operation='completing';
  const complete=entry.receipt.complete({retire:control=>retire(control,plan)===true,retired:()=>retired(plan)===true});
  entry.operation=null;
  if(!complete){entry.phase=entry.receipt.status;this.#recover(entry);return false;}
  if(slot.lock!==entry)return false;
  slot.active=entry;slot.lock=null;s.active=entry;entry.phase='complete';entry.previous=null;
  if(previous){previous.phase='retired';if(previous.owner!==this)previous.owner.#s.active=null;}
  entry.operation='finishing';this.#release([previous]);entry.operation=null;
  if(!this.#notify(entry)){if(slot.active===entry)this.withdraw(entry.view);return false;}
  return true;
 }
 #recover(entry){
  const s=this.#s,slot=slotFor(s.card);
  if(slot.lock!==entry||entry.operation||!entry.receipt||!['committed','failed'].includes(entry.receipt.status))return false;
  const previous=entry.previous;let plan=operation(entry),restored=false,restoreStage=null;
  entry.operation='recovering';
  const previousCurrent=()=>!!previous&&!previous.revoked&&safe(previous.owner.#s.registered)&&safe(previous.frameCurrent)&&safe(previous.captureCurrent)&&safe(()=>previous.current({restoring:true,displayed:false}))&&!previous.revoked&&slot.lock===entry;
  const restore=(control,external=false)=>{
   if(entry.forceWithdrawal||!previousCurrent())return false;
   entry.restoring=previous;
   try{
    restoreStage=previous.prepareMoon();if(!restoreStage)return false;
    if(restoreStage.support){entry.support=joinedSupport(entry.support,[restoreStage.support]);plan=operation(entry);}
    const owns=method(control,'owns'),base=method(control,external?'withdraw':'restore'),withdraw=method(control,'withdraw');
    const current=()=>!entry.forceWithdrawal&&safe(restoreStage.current)&&previousCurrent()&&!entry.forceWithdrawal&&slot.lock===entry;
    const write=effect=>{
     if(typeof effect!=='function'||!owns()||!current())return false;
     return base(()=>{if(!current())return false;return effect();})===true&&current()&&slot.lock===entry;
    };
    const allowed=Object.freeze({owns,current,write,restore:write,withdraw,restoring:true});
    restored=restoreStage.commit(allowed)===true&&previous.restore(allowed,previous.maskStage.mask,previous.view,plan)===true&&safe(()=>previous.restored(plan))&&current();
    if(restored){previous.moonStage=restoreStage;previous.support=plan.support;}
    return restored;
   }catch(error){s.lastError=error;return false;}
  };
  const samePublication=previous?.owner.#s.publication===s.publication;
  const ok=entry.receipt.abort({current:previousCurrent,restore:samePublication?control=>restore(control):null,withdraw:control=>{
   if(previous&&!samePublication&&restore(control,true))return true;
   restored=false;entry.restoring=null;
   if(entry.withdraw(control,entry.view,plan)!==true)return false;
   if(previous&&previous.withdraw(control,previous.view,plan)!==true)return false;
   return true;
  }});
  entry.restoring=null;entry.operation=null;entry.phase=entry.receipt.status;
  if(!ok){s.lastError=entry.receipt.errors.at(-1)??new Error('Owned composition recovery incomplete');return false;}
  slot.active=restored?previous:null;slot.lock=null;entry.previous=null;if(s.pending===entry)s.pending=null;
  if(s.active===entry)s.active=null;
  if(restored){previous.phase='complete';previous.owner.#s.active=previous;}
  else if(previous){previous.phase='withdrawn';if(previous.owner.#s.active===previous)previous.owner.#s.active=null;}
  this.#release([entry,...(!restored?[previous]:[])]);
  if(restored&&!previous.owner.#notify(previous))previous.owner.withdraw(previous.view);
  return true;
 }
 withdraw(expected=null){
  const s=this.#s,slot=slotFor(s.card),wanted=expected?entries.get(expected):null;
  if(expected&&(!wanted||wanted.owner!==this))return false;
  if(slot.lock&&!slot.lock.withdrawal){
   const entry=slot.lock;if(entry.owner!==this||wanted&&wanted!==entry)return false;
   entry.forceWithdrawal=true;entry.revoked=true;if(entry.operation)return false;return this.#recover(entry);
  }
  if(slot.lock&&slot.lock.owner!==this)return false;
  const entry=slot.lock?.entry??(slot.active?.owner===this?slot.active:null);
  if(wanted&&wanted!==entry)return false;
  if(!entry&&!s.pending)return this.retryCleanup();
  if(entry?.operation){entry.revoked=true;entry.forceWithdrawal=true;return false;}
  const reservation=slot.lock??{owner:this,entry,pending:s.pending,withdrawal:true,written:false,cancelAttempted:false,running:false};
  slot.lock=reservation;if(reservation.running)return false;reservation.running=true;
  const owns=()=>slot.lock===reservation&&(!entry||slot.active===entry);
  const plan=entry?operation({...entry,support:joinedSupport(entry.support,reservation.pending?.support)}):null;
  const step=effect=>{if(typeof effect!=='function'||!owns())return false;const result=synchronous(effect());return result!==false&&owns();};
  const control=Object.freeze({owns,current:()=>false,write:step,withdraw:step,restore:()=>false});
  try{
   if(reservation.pending){reservation.pending.revoked=true;reservation.pending.maskStage?.abort();}
   if(!reservation.written){if(entry&&entry.withdraw(control,entry.view,plan)!==true)return false;reservation.written=true;}
   if(!owns())return false;
   if(!reservation.cancelAttempted){reservation.cancelAttempted=true;s.cancel();}else if(s.publication.cancellationPending)s.retryCancel();
   if(!owns()||s.publication.cancellationPending)return false;
   if(entry){slot.active=null;entry.phase='withdrawn';entry.revoked=true;s.active=null;}
   if(s.pending===reservation.pending)s.pending=null;
   if(reservation.pending)reservation.pending.phase='cancelled';
   slot.lock=null;this.#release([entry,reservation.pending]);return true;
  }catch(error){s.lastError=error;return false;}
  finally{reservation.running=false;}
 }
 cancelPreparation(){
  const s=this.#s,entry=s.pending;if(!entry)return true;
  entry.revoked=true;
  if(entry.operation)return false;
  if(entry.maskStage){entry.maskStage.abort();s.pending=null;entry.phase='cancelled';return this.#release([entry]);}
  // Cancelling the shared publisher here would revoke its still-complete old
  // receipt. Wait only for the already-owned readiness/error callback; an owner
  // needing immediate release calls withdraw(), which first withdraws its own
  // visible support under a reservation and then cancels the private resource.
  entry.phase='cancelling';return false;
 }
 retryCleanup(){
  const s=this.#s,slot=slotFor(s.card),cleanup=s.cleanup;if(!cleanup)return true;
  if(cleanup.running||!slot.cleanups.has(cleanup))return false;cleanup.running=true;
  try{
   for(const entry of cleanup.entries){
    if(entry.released)continue;
    if(synchronous(entry.release())===false)throw new Error('Composition capture release incomplete');
    if(s.cleanup!==cleanup||!slot.cleanups.has(cleanup))return false;entry.released=true;
   }
   if(s.cleanup!==cleanup||!slot.cleanups.has(cleanup))return false;
   s.cleanup=null;slot.cleanups.delete(cleanup);return true;
  }catch(error){cleanup.error=error;s.lastError=error;return false;}
  finally{cleanup.running=false;}
 }
 retryRecovery(){const lock=slotFor(this.#s.card).lock;if(!lock)return this.retryCleanup();if(lock.owner!==this)return false;return lock.withdrawal?this.withdraw():this.#recover(lock);}
}
