import {nativeInverseCode} from './native-composition.mjs';

const nativeDisplayGasPairs=new WeakSet();
function gasNumber(value,name,min=-Infinity,max=Infinity){
 if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw new RangeError('Native display '+name);return value;
}
function gasToken(value,name){if(!Number.isSafeInteger(value)||value<0)throw new RangeError('Native display '+name);return value;}
function gasEndpoint(value,width,height){
 if(!value||typeof value!=='object')throw new TypeError('Native display endpoint');
 const utcMs=gasNumber(value.utcMs,'endpoint UTC'),exposure=gasNumber(value.exposure,'endpoint exposure',Number.MIN_VALUE,100000),channels=width*height*3;
 let gas;
 if(value.gasLinear!=null){
  if(value.gasRGBA!=null)throw new TypeError('Native display endpoint has two gas fields');
  if(!(value.gasLinear instanceof Float64Array)||value.gasLinear.length!==channels)throw new RangeError('Native display gas dimensions');
  gas=new Float64Array(channels);for(let i=0;i<channels;i++)gas[i]=gasNumber(value.gasLinear[i],'gas channel',0);
 }else{
  const bytes=value.gasRGBA;if(!(bytes instanceof Uint8ClampedArray)||bytes.length!==width*height*4)throw new RangeError('Native display gas RGBA dimensions');
  const inverse=Float64Array.from({length:256},(_,i)=>nativeInverseCode(i,exposure));gas=new Float64Array(channels);
  for(let p=0,i=0;p<bytes.length;p+=4,i+=3){if(bytes[p+3]!==255)throw new RangeError('Native display gas must be opaque');for(let k=0;k<3;k++)gas[i+k]=inverse[bytes[p+k]];}
 }
 const light=new Float64Array(channels);for(let i=0;i<light.length;i++)light[i]=-Math.expm1(-exposure*gas[i]);
 // Whitelist flat numerical values. Diffuse light, producer frames and earlier
 // transitions are never gas endpoint components or retained ancestors.
 return Object.freeze({utcMs,exposure,gas,light});
}

/** The existing authored display-engine operator, shared without a second
 * equation. This is display-light interpolation of already admitted gas fields,
 * not a physical sky calculation. Endpoint arrays are owned immutable copies. */
export function prepareNativeDisplayGasPair({epoch,revision,width=325,height=530,from,to}){
 gasToken(epoch,'epoch');gasToken(revision,'revision');
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||width>325||height>530)throw new RangeError('Native display gas dimensions');
 const pair=Object.freeze({epoch,revision,width,height,from:gasEndpoint(from,width,height),to:gasEndpoint(to,width,height)});
 nativeDisplayGasPairs.add(pair);return pair;
}

export function nativeDisplayGasAt(pair,weight){
 if(!nativeDisplayGasPairs.has(pair))throw new TypeError('Native display gas pair');
 gasNumber(weight,'weight',0,1);
 const from=pair.from,to=pair.to,exposure=weight===0?from.exposure:weight===1?to.exposure:from.exposure+(to.exposure-from.exposure)*weight;
 // A fresh result is essential in the worker: transferring it must never
 // detach either immutable cached endpoint or a subsequent preparation.
 const gas=new Float64Array(pair.width*pair.height*3);
 for(let i=0;i<gas.length;i++){
  if(weight===0)gas[i]=from.gas[i];else if(weight===1)gas[i]=to.gas[i];else{
   const light=(1-weight)*from.light[i]+weight*to.light[i];
   gas[i]=-Math.log1p(-Math.min(1-1/131072,light))/exposure;
  }
 }
 return Object.freeze({gasLinear:gas,exposure,weight,originUtcMs:weight===1?to.utcMs:Math.min(from.utcMs,to.utcMs),targetUtcMs:to.utcMs});
}

/** One bounded UI cache: two flat endpoints and the last gas result only. The
 * owner retains successful/pending intentions separately, never a frame chain. */
export class NativeDisplayGas{
 constructor(){this.cached=null;this.preparations=0;this.samples=0;this.hits=0;this.lastMs=0;this.totalMs=0;this.prepareMs=0;}
 clear(){this.cached=null;}
 at(input,weight){
  const {epoch,revision,width,height,from,to}=input;
  const key=[epoch,revision,width,height,from.utcMs,from.exposure,from.gasLinear,from.gasRGBA,to.utcMs,to.exposure,to.gasLinear,to.gasRGBA];
  if(!this.cached||!key.every((value,i)=>value===this.cached.key[i])){
   const started=performance.now(),pair=prepareNativeDisplayGasPair(input);
   this.prepareMs=performance.now()-started;this.totalMs+=this.prepareMs;this.preparations++;
   this.cached={key,pair,weight:null,value:null};
  }
  if(this.cached.weight===weight){this.hits++;return this.cached.value;}
  const started=performance.now(),value=nativeDisplayGasAt(this.cached.pair,weight);
  this.samples++;this.lastMs=performance.now()-started;this.totalMs+=this.lastMs;
  this.cached.weight=weight;this.cached.value=value;return value;
 }
 get state(){return {cached:!!this.cached,endpointCount:this.cached?2:0,preparations:this.preparations,samples:this.samples,hits:this.hits,
  lastMs:this.lastMs,prepareMs:this.prepareMs,totalMs:this.totalMs};}
}
