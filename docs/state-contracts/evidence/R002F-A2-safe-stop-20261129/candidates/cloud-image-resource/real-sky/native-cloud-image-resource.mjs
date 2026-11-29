/** Experimental source protocol only. No import-time browser work, source
 * clocks, authority, pixel qualification or automatic host installation. */
const apply=Reflect.apply;
const imageOwners=new WeakMap();
const weakGet=WeakMap.prototype.get,weakSet=WeakMap.prototype.set,weakDelete=WeakMap.prototype.delete;
const imageOwner=image=>apply(weakGet,imageOwners,[image]);
const MAX_PIXELS=200000,MAX_PNG_BYTES=800000,MAX_SVG_BYTES=1100000;
const error=(code,message)=>Object.assign(new Error(message),{code});
const demand=(condition,message)=>{if(!condition)throw error('CLOUD_IMAGE_REQUEST',message);};
function dataRecord(value,keys,{frozen=true,optional=false}={}){
 demand(value!==null&&typeof value==='object','An own-data record is required');
 const prototype=Object.getPrototypeOf(value);
 demand(prototype===null||prototype===Object.prototype,'Record prototype is unsupported');
 if(frozen)demand(Object.isFrozen(value),'Record must be frozen');
 const names=Reflect.ownKeys(value);
 demand(names.every(key=>typeof key==='string'&&keys.includes(key))&&(optional||names.length===keys.length),'Record fields differ');
 const out=Object.create(null);
 for(const key of names){const descriptor=Object.getOwnPropertyDescriptor(value,key);demand(descriptor&&Object.hasOwn(descriptor,'value'),'Record accessors are unsupported');out[key]=descriptor.value;}
 return out;
}
function dimensions(width,height){
 demand(Number.isSafeInteger(width)&&Number.isSafeInteger(height)&&width>0&&height>0&&width*height<=MAX_PIXELS,'Logical image exceeds its pixel bound');
}
function checkedPNG(url,width,height){
 const prefix='data:image/png;base64,';
 demand(typeof url==='string'&&url.length<=prefix.length+Math.ceil(MAX_PNG_BYTES/3)*4&&url.startsWith(prefix),'PNG MIME or byte bound');
 const encoded=url.slice(prefix.length);
 demand(encoded.length%4===0&&/^[A-Za-z0-9+/]+={0,2}$/.test(encoded),'PNG base64 framing');
 let bytes;
 try{bytes=atob(encoded);}catch{throw error('CLOUD_IMAGE_REQUEST','PNG base64 decoding failed');}
 demand(btoa(bytes)===encoded&&bytes.length>=57&&bytes.length<=MAX_PNG_BYTES,'PNG base64 must be canonical and bounded');
 const u8=i=>bytes.charCodeAt(i),u32=i=>u8(i)*16777216+u8(i+1)*65536+u8(i+2)*256+u8(i+3);
 demand([137,80,78,71,13,10,26,10].every((value,i)=>u8(i)===value),'PNG signature');
 let offset=8,header=false,idat=false,idatEnded=false,palette=false,ended=false;
 while(offset<bytes.length){
  demand(offset+12<=bytes.length,'Truncated PNG chunk');
  const length=u32(offset),type=bytes.slice(offset+4,offset+8),data=offset+8,end=offset+12+length;
  demand(end<=bytes.length&&/^[A-Za-z]{4}$/.test(type),'PNG chunk extent or type');
  let crc=0xffffffff;
  for(let i=offset+4;i<data+length;i++){crc^=u8(i);for(let bit=0;bit<8;bit++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
  demand(((crc^0xffffffff)>>>0)===u32(data+length),'PNG chunk CRC');
  demand(!['acTL','fcTL','fdAT'].includes(type),'Animated PNG is not a fixed source');
  if(!header){
   demand(type==='IHDR'&&length===13,'PNG must begin with one IHDR');
   demand(u32(data)===width&&u32(data+4)===height,'PNG intrinsic extent differs from the plan');
   demand(u8(data+8)===8&&[2,6].includes(u8(data+9))&&u8(data+10)===0&&u8(data+11)===0&&u8(data+12)===0,'Only noninterlaced 8-bit RGB/RGBA PNG framing is admitted');
   header=true;
  }else if(type==='IHDR')demand(false,'Duplicate PNG IHDR');
  else if(type==='PLTE'){demand(!palette&&!idat&&length>0&&length<=768&&length%3===0,'PNG palette framing');palette=true;}
  else if(type==='IDAT'){demand(!idatEnded,'PNG IDAT chunks must be contiguous');idat=true;}
  else if(type==='IEND'){demand(length===0&&idat&&end===bytes.length,'PNG IEND or trailing bytes');ended=true;}
  else demand(type[0]===type[0].toLowerCase(),'Unsupported critical PNG chunk');
  if(idat&&type!=='IDAT')idatEnded=true;
  offset=end;
 }
 demand(header&&idat&&ended,'PNG chunk closure is incomplete');
 // Framing/CRC validation intentionally does not inflate or claim decoded pixels.
 return url;
}
function prepareRequest(request){
 const r=dataRecord(request,['schema','sourceToken','plan','projectedPNG']);
 demand(r.schema==='research-native-cloud-image-request/1','Image request schema');dataRecord(r.sourceToken,[]);
 const p=dataRecord(r.plan,['schema','output','stepX','stepY','scaleX','scaleY','draw','localSize','mappingBasis','sigmaX','sigmaY','filterKind','coincident','legacyScalar','colourSpace','edgeMode','maskOrder']);
 const output=dataRecord(p.output,['width','height']),draw=dataRecord(p.draw,['x','y','width','height','maskTop','maskBottom']);
 dimensions(output.width,output.height);
 demand(p.schema==='native-cloud-logical-projection/2'&&p.filterKind==='two-axis-required'&&p.coincident===true&&p.legacyScalar===false,'Only a coincident two-axis plan is admitted');
 demand([p.sigmaX,p.sigmaY].every(value=>Number.isFinite(value)&&value>=0&&value<=16)&&p.sigmaX!==p.sigmaY,'Exact distinct bounded deviations are required');
 demand([p.stepX,p.stepY,p.scaleX,p.scaleY].every(value=>Number.isFinite(value)&&value>0),'Logical projection values');
 demand(typeof p.mappingBasis==='string'&&p.mappingBasis.length>0&&p.mappingBasis.length<=128,'Logical mapping basis');
 if(p.localSize!==null){const local=dataRecord(p.localSize,['width','height']);demand([local.width,local.height].every(value=>Number.isFinite(value)&&value>0),'Logical local extent');}
 demand(draw.x===0&&draw.y===0&&draw.width===output.width&&draw.height===output.height&&draw.maskTop===0&&draw.maskBottom===output.height,'Noncoincident or changed mask geometry is unsupported');
 demand(p.colourSpace==='sRGB'&&p.edgeMode==='none'&&p.maskOrder==='after-filter','Logical color/edge/mask profile differs');
 const {width,height}=output,png=checkedPNG(r.projectedPNG,width,height),id='a2-svg-image-filter';
 const xml=`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs><filter id="${id}" filterUnits="userSpaceOnUse" primitiveUnits="userSpaceOnUse" x="0" y="0" width="${width}" height="${height}" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceGraphic" stdDeviation="${String(p.sigmaX)} ${String(p.sigmaY)}" edgeMode="none"/></filter></defs><image x="0" y="0" width="${width}" height="${height}" preserveAspectRatio="none" href="${png}" filter="url(#${id})"/></svg>`;
 demand(xml.length<=MAX_SVG_BYTES,'SVG byte bound');
 return {width,height,src:'data:image/svg+xml;base64,'+btoa(xml)};
}

/** Returns an admitted-but-unstarted record. The caller must retain its disposer
 * before start; image loading is not original-source currentness or acceptance. */
export function createResearchNativeCloudImageResource(request,options={}){
 const {width,height,src}=prepareRequest(request),settings=dataRecord(options,['imageFactory'],{frozen:false,optional:true});
 const imageFactory=Object.hasOwn(settings,'imageFactory')?settings.imageFactory:()=>new Image();
 demand(typeof imageFactory==='function','Image factory must be callable');
 const owner=Object.freeze({});
 let phase='prepared',image=null,started=false,revoked=false,released=false,failed=false,failure,settled=false,resolveReady,rejectReady;
 let inFlight=0,releasing=false,startComplete=false,getSource=null,removeSource=null;
 const ready=new Promise((resolve,reject)=>{resolveReady=resolve;rejectReady=reject;});ready.catch(()=>{});
 const fail=reason=>{if(!failed){failed=true;failure=reason;}revoked=true;phase='failed';if(!settled){settled=true;rejectReady(failure);}return failure;};
 const effect=operation=>{inFlight++;try{return operation();}finally{inFlight--;}};
 const identity=candidate=>candidate!==null&&candidate===image&&!released&&imageOwner(candidate)===owner;
 const requireIdentity=(candidate,active)=>{
  if(!identity(candidate))throw error('CLOUD_IMAGE_CUSTODY','Owned image identity changed');
  if(active&&revoked)throw failure;
 };
 const read=(candidate,key,active)=>{
  requireIdentity(candidate,active);const value=candidate[key];requireIdentity(candidate,active);return value;
 };
 const readSource=(candidate,active)=>{
  requireIdentity(candidate,active);const value=apply(getSource,candidate,['src']);requireIdentity(candidate,active);return value;
 };
 const privateImage=(candidate,active)=>{
  if(read(candidate,'isConnected',active)!==false||read(candidate,'parentNode',active)!==null)throw error('CLOUD_IMAGE_CUSTODY','Owned image is no longer private');
 };
 const inspect=(candidate,readyRequired)=>{
  privateImage(candidate,true);
  if(readSource(candidate,true)!==src||read(candidate,'src',true)!==src||read(candidate,'onload',true)!==load||read(candidate,'onerror',true)!==loadError)throw error('CLOUD_IMAGE_CUSTODY','Owned image source or handlers changed');
  if(readyRequired&&(read(candidate,'complete',true)!==true||read(candidate,'naturalWidth',true)!==width||read(candidate,'naturalHeight',true)!==height))throw error('CLOUD_IMAGE_LOAD','Loaded image intrinsic state differs');
 };
 // Observations may latch permanent resource invalidity, but perform no DOM
 // writes, source observations, clock changes, reacquisition or cleanup effects.
 const current=()=>{
  if(revoked||released||inFlight||releasing||phase==='starting')return false;
  if(phase==='prepared')return true;
  const candidate=image;
  try{inspect(candidate,phase==='ready');return !revoked&&!released&&image===candidate&&!inFlight&&!releasing;}
  catch(reason){if(!revoked)fail(reason);return false;}
 };
 const isReady=()=>startComplete&&phase==='ready'&&current();
 function load(event){
  if(revoked)return;
  try{
   const candidate=image,target=event?.target;
   requireIdentity(candidate,true);
   if(target!==candidate||!['loading','ready'].includes(phase))throw error('CLOUD_IMAGE_LOAD','Unexpected image load event');
   inspect(candidate,true);
   phase='ready';
   // A synchronous load is provisional until the surrounding start/setter has
   // returned successfully. It must not fulfill before a later setter throw.
   if(startComplete&&!inFlight&&!settled){settled=true;resolveReady(true);}
  }catch(reason){fail(reason);}
 }
 function loadError(){if(!revoked)fail(error('CLOUD_IMAGE_LOAD','Image load failed'));}
 const startStates=[
  [null,null,null,''],[load,null,null,''],
  [load,loadError,null,''],[load,loadError,src,src]
 ];
 const inspectStart=(candidate,stage)=>{
  privateImage(candidate,true);
  const [expectedLoad,expectedError,expectedRaw,expectedReflected]=startStates[stage];
  if(read(candidate,'onload',true)!==expectedLoad||read(candidate,'onerror',true)!==expectedError||
   readSource(candidate,true)!==expectedRaw||read(candidate,'src',true)!==expectedReflected)
   throw error('CLOUD_IMAGE_CUSTODY','Image start handler or source custody changed');
  privateImage(candidate,true);
 };
 const setActive=(candidate,key,value,stage)=>{
  // A previous setter callback may change any slot while node/map ownership
  // remains intact. Never overwrite that evidence with the next start effect.
  inspectStart(candidate,stage);effect(()=>{candidate[key]=value;});inspectStart(candidate,stage+1);
 };
 const acquire=()=>{
  const candidate=effect(()=>apply(imageFactory,undefined,[]));
  if(revoked)throw failure;
  if(!candidate||typeof candidate!=='object'||imageOwner(candidate)!==undefined)throw error('CLOUD_IMAGE_CUSTODY','Image is absent or already owned');
  const unused=()=>{
   for(const [key,value] of [['isConnected',false],['parentNode',null],['src',''],['onload',null],['onerror',null]]){
    const observed=candidate[key];
    if(revoked)throw failure;
    if(observed!==value||imageOwner(candidate)!==undefined)throw error('CLOUD_IMAGE_CUSTODY','Image factory must supply a private unused image');
   }
  };
  unused();
  const get=candidate.getAttribute,remove=candidate.removeAttribute;
  if(revoked)throw failure;
  if(typeof get!=='function'||typeof remove!=='function'||imageOwner(candidate)!==undefined)throw error('CLOUD_IMAGE_CUSTODY','Image attribute capabilities are unavailable');
  const originalSource=apply(get,candidate,['src']);
  if(revoked)throw failure;
  if(originalSource!==null||imageOwner(candidate)!==undefined)throw error('CLOUD_IMAGE_CUSTODY','Image already has a source attribute');
  unused();
  // There is no callback between the final ownership check and this admission.
  getSource=get;removeSource=remove;image=candidate;apply(weakSet,imageOwners,[candidate,owner]);return candidate;
 };
 function dispose(){
  if(released)return true;
  fail(error('CLOUD_IMAGE_CANCELLED','Image resource cancelled'));
  if(inFlight||releasing)throw error('CLOUD_IMAGE_RELEASE_IN_FLIGHT','Release must wait for the owned callback/setter to unwind');
  releasing=true;
  try{
   const candidate=image;
   if(candidate===null){released=true;phase='released';return true;}
   const failures=[];
   const steps=[['onload',load,null],['onerror',loadError,null],['src',src,null]];
   const releasedValue=key=>key==='src'?readSource(candidate,false):read(candidate,key,false);
   for(const [key,owned,empty] of steps){
    try{
     privateImage(candidate,false);const value=releasedValue(key);
     if(value===empty)continue;
     if(value!==owned)throw error('CLOUD_IMAGE_CUSTODY','Release refused a foreign '+key);
     // A throwing setter can have taken effect. Retain the image and verify the
     // observed empty state on retry instead of replaying completed setters.
     privateImage(candidate,false);effect(()=>{if(key==='src')apply(removeSource,candidate,['src']);else candidate[key]=empty;});
     privateImage(candidate,false);
     if(releasedValue(key)!==empty)throw error('CLOUD_IMAGE_CUSTODY','Image '+key+' release did not persist');
    }catch(reason){failures.push(reason);}
   }
   if(!failures.length){
    try{
     for(const [key,,empty] of steps){privateImage(candidate,false);if(releasedValue(key)!==empty)throw error('CLOUD_IMAGE_CUSTODY','Image changed after release step');}
    }catch(reason){failures.push(reason);}
   }
   if(failures.length)throw Object.assign(new AggregateError(failures,'Owned image release remains pending'),{code:'CLOUD_IMAGE_RELEASE_PENDING'});
   requireIdentity(candidate,false);apply(weakDelete,imageOwners,[candidate]);image=null;getSource=null;removeSource=null;released=true;phase='released';return true;
  }finally{releasing=false;}
 }
 return Object.freeze({schema:'research-native-cloud-image/1',request,
  start(){
   if(started||revoked)return false;started=true;phase='starting';
   try{
    const candidate=acquire();setActive(candidate,'onload',load,0);setActive(candidate,'onerror',loadError,1);phase='loading';setActive(candidate,'src',src,2);
    if(!current())throw failed?failure:error('CLOUD_IMAGE_CUSTODY','Image changed during start');
    startComplete=true;if(phase==='ready'&&!settled){settled=true;resolveReady(true);}return true;
   }catch(reason){throw fail(reason);}
  },current,isReady,whenReady(){return ready;},
  paintUnmasked(context){
   if(!isReady())throw error('CLOUD_IMAGE_NOT_READY','Image is not ready');
   const candidate=image,canvas=context?.canvas,paint=context?.drawImage,getTransform=context?.getTransform;
   const contextFailure=()=>error('CLOUD_IMAGE_CONTEXT','A private full-size unfiltered identity context is required');
   if(!isReady()||image!==candidate)throw error('CLOUD_IMAGE_NOT_READY','Image changed while acquiring drawing methods');
   if(!canvas||typeof paint!=='function'||typeof getTransform!=='function')throw contextFailure();
   const transform=apply(getTransform,context,[]);
   if(!transform||transform.is2D!==true||transform.a!==1||transform.b!==0||transform.c!==0||transform.d!==1||transform.e!==0||transform.f!==0||
    canvas.width!==width||canvas.height!==height||canvas.isConnected!==false||canvas.parentNode!==null||
    context.filter!=='none'||context.globalAlpha!==1||context.globalCompositeOperation!=='source-over')throw contextFailure();
   if(!isReady()||image!==candidate)throw error('CLOUD_IMAGE_NOT_READY','Image changed before paint');
   try{effect(()=>apply(paint,context,[candidate,0,0]));}catch(reason){throw fail(reason);}
   if(!isReady())throw error('CLOUD_IMAGE_NOT_READY','Image changed during paint');return true;
  },
  cleanupPending(){return revoked&&!released;},
  dispose
 });
}
