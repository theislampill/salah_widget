import {nativeInverseCode} from './native-composition.mjs';
import {encodeNativeFrame} from './native-encoding.mjs';

function lightPlane(value,length,name){
 if(!(value instanceof Float64Array)||value.length!==length)throw new RangeError('Native display '+name+' dimensions');
 return value;
}

/** One flat cache for joining already-produced component light. This performs
 * no catalogue projection, physical sampling or gas-endpoint interpolation.
 * Inputs are immutable admitted producer arrays; raw diffuse remains separate
 * from its presentation gain and retains its real producing UTC. */
export class NativeDisplayLightJoin{
 constructor(){this.cached=null;this.joins=0;this.hits=0;this.lastMs=0;this.totalMs=0;}
 clear(){this.cached=null;}
 join({width,height,gasLinear=null,gasRGBA=null,effectiveExposure,stellarLinear,stellarUtcMs,stellarQuality,
  sources,physicalState,atmosphere,drawn,diffusePhysicalLinear=null,diffuseUtcMs=null,diffusePresentationGain=1}){
  const channels=width*height*3;
  if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>325||height>530||
     !Number.isFinite(effectiveExposure)||effectiveExposure<=0||!Number.isFinite(stellarUtcMs)||
     !Number.isFinite(diffusePresentationGain)||diffusePresentationGain<0||diffusePresentationGain>1)throw new RangeError('Native display light inputs');
  const key=[width,height,gasLinear,gasRGBA,effectiveExposure,stellarLinear,stellarUtcMs,stellarQuality,sources,physicalState,atmosphere,drawn,
   diffusePhysicalLinear,diffuseUtcMs,diffusePresentationGain];
  if(this.cached&&key.every((value,i)=>value===this.cached.key[i])){this.hits++;return this.cached.value;}
  const started=performance.now();
  lightPlane(stellarLinear,channels,'stellar');
  if(diffusePhysicalLinear){lightPlane(diffusePhysicalLinear,channels,'diffuse');if(!Number.isFinite(diffuseUtcMs))throw new RangeError('Native display diffuse UTC');}
  let gas=gasLinear;
  if(gas)lightPlane(gas,channels,'gas');
  else{
   if(!(gasRGBA instanceof Uint8ClampedArray)||gasRGBA.length!==width*height*4)throw new RangeError('Native display gas bytes');
   const inverse=Float64Array.from({length:256},(_,i)=>nativeInverseCode(i,effectiveExposure));gas=new Float64Array(channels);
   for(let p=0,i=0;p<gasRGBA.length;p+=4,i+=3){
    if(gasRGBA[p+3]!==255)throw new RangeError('Native display opaque gas');
    for(let k=0;k<3;k++)gas[i+k]=inverse[gasRGBA[p+k]];
   }
  }
  const linear=new Float64Array(channels),background=diffusePhysicalLinear?new Float64Array(channels):gas;
  for(let i=0;i<channels;i++){
   const g=gas[i],s=stellarLinear[i],d=diffusePhysicalLinear?.[i]??0;
   if(!Number.isFinite(g)||g<0||!Number.isFinite(s)||s<0||!Number.isFinite(d)||d<0)throw new RangeError('Native display nonnegative light');
   const presented=diffusePresentationGain*d;
   if(background!==gas)background[i]=g+presented;
   // Match the existing display-worker recomposition order, including gain 1.
   linear[i]=g+s+presented;
  }
  const raster={width,height,linear,skyBackgroundLinear:gas,backgroundLinear:background,stellarLinear,
   diffusePhysicalLinear,diffuseUtcMs:diffusePhysicalLinear?diffuseUtcMs:null,diffusePresentationGain,
   effectiveExposure,encodedRGBA:encodeNativeFrame(linear,effectiveExposure),gasRGBA:gasRGBA??encodeNativeFrame(gas,effectiveExposure),
   physicalState,atmosphere,drawn};
  const value={raster,sources,stellarUtcMs,stellarQuality,diffuseUtcMs:raster.diffuseUtcMs};
  this.cached={key,value};this.joins++;this.lastMs=performance.now()-started;this.totalMs+=this.lastMs;return value;
 }
 get state(){return {cached:!!this.cached,joins:this.joins,hits:this.hits,lastMs:this.lastMs,totalMs:this.totalMs};}
}
