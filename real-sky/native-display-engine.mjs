import {DiffuseAssetStore} from './core/src/diffuse-assets.mjs';
import {DIFFUSE_MANIFEST_SHA256} from './core/src/diffuse-manifest-pin.mjs';
import {projectCatalogue,discOccults} from './core/src/scene.mjs';
import {projectPerspective} from './core/src/projection.mjs';
import {physicalSkyState} from './core/src/sky-state.mjs';
import {normaliseAtmosphere,directTransmission} from './core/src/atmosphere.mjs';
import {spectralStarFlux} from './core/src/spectral.mjs';
import {NativeStarPreview,renderPreviewStars} from './native-star-preview.mjs';
import {nativeInverseCode} from './native-composition.mjs';
import {encodeNativeFrame} from './native-encoding.mjs';

const displayWidth=325,displayHeight=530,displayChannels=displayWidth*displayHeight*3;
function displayNumber(value,name,min=-Infinity,max=Infinity){if(typeof value!=='number'||!Number.isFinite(value)||value<min||value>max)throw new RangeError('Native display '+name);return value;}
function displayToken(value,name){if(!Number.isSafeInteger(value)||value<0)throw new RangeError('Native display '+name);return value;}
function displayPlane(value,name){
 if(!(value instanceof Float64Array)||value.length!==displayChannels)throw new RangeError('Native display '+name+' dimensions');
 const own=new Float64Array(value.length);for(let i=0;i<value.length;i++)own[i]=displayNumber(value[i],name+' channel',0);return own;
}
function displayEndpoint(value,currentDiffuse=true){
 if(!value||typeof value!=='object')throw new TypeError('Native display endpoint');
 const utcMs=displayNumber(value.utcMs,'endpoint UTC'),exposure=displayNumber(value.exposure,'endpoint exposure',Number.MIN_VALUE,100000);
 let gas;
 if(value.gasLinear!=null){if(value.gasRGBA!=null)throw new TypeError('Native display endpoint has two gas fields');gas=displayPlane(value.gasLinear,'gas');}
 else{
  const bytes=value.gasRGBA;if(!(bytes instanceof Uint8ClampedArray)||bytes.length!==displayWidth*displayHeight*4)throw new RangeError('Native display gas RGBA dimensions');
  const inverse=Float64Array.from({length:256},(_,i)=>nativeInverseCode(i,exposure));gas=new Float64Array(displayChannels);
  for(let p=0,i=0;p<bytes.length;p+=4,i+=3){if(bytes[p+3]!==255)throw new RangeError('Native display gas must be opaque');for(let k=0;k<3;k++)gas[i+k]=inverse[bytes[p+k]];}
 }
 // Whitelist flat numerical data. A composed frame, its source or any previous
 // transition never becomes an endpoint ancestor retained by this worker.
 // Each endpoint is immutable. Reusing these exact exponentials removes two
 // full expensive transcendental passes from every changing gas frame.
 const light=new Float64Array(displayChannels);for(let i=0;i<light.length;i++)light[i]=-Math.expm1(-exposure*gas[i]);
 return {utcMs,exposure,gas,light,diffuse:!currentDiffuse||value.diffuseLinear==null?null:displayPlane(value.diffuseLinear,'diffuse')};
}

/** Numerical display preparation only. The two existing atmosphere producers
 * remain authoritative for their gas fields; this worker never fetches weather,
 * paints Moon/Sun/clouds, or grants a displayed frame currentness. It retains
 * exactly two flat gas endpoints and one direct-star sample. */
export class NativeDisplayEngine{
 constructor(pack){
  this.endpoints=null;this.stars=null;this.samples=0;this.disposed=false;
  if(pack?.bootstrapText!=null){
   const preview=NativeStarPreview.fromBootstrap(pack.bootstrapText,pack.bootstrapPin);
   this.catalogue=preview.catalogue;this.identity=preview.identity;this.quality='bright-catalogue-preview';
  }else{
   const store=new DiffuseAssetStore(pack?.manifestText,DIFFUSE_MANIFEST_SHA256,pack?.catalogueText);
   this.catalogue=store.catalogue;this.identity={sha256:store.manifest.catalogue.sha256,totalRecords:store.catalogue.stars.length};store.dispose();
   this.quality='registered-catalogue-direct-stars';
  }
 }
 setEndpoints({epoch,revision,from,to}){
  if(this.disposed)throw new Error('Native display engine disposed');
  displayToken(epoch,'epoch');displayToken(revision,'revision');
  // Validate both complete replacements before replacing either endpoint.
  const next={epoch,revision,from:displayEndpoint(from,false),to:displayEndpoint(to)};
  if(this.endpoints?.epoch!==epoch)this.stars=null;
  this.endpoints=next;
 }
 sample(job,atmosphere,bucketMs,floor){
  const utcMs=displayNumber(job?.observer?.utcMs,'stellar UTC'),view=job?.options?.view;
  if(view?.width!==displayWidth||view?.height!==displayHeight)throw new RangeError('Native display stellar dimensions');
  if(floor!==-Infinity)displayNumber(floor,'stellar floor');
  if(floor>utcMs)throw new RangeError('Native display stellar floor exceeds request UTC');
  const a=normaliseAtmosphere(atmosphere);
  if(a.cloudTransmission!==1||a.cloudGlowCdM2!==0||a.cloudOpticalDepth!=null)throw new RangeError('Native display foreground owns clouds');
  const observer={...job.observer};delete observer.utcMs;
  // Structured cloning a normalised atmosphere loses its private WeakSet
  // admission, so its descriptive pressureSource can change on validation.
  // Key the actual numerical optics; that description never changes photons.
  const {pressureSource,__cp6Atmosphere,...optics}=a;
  const key=JSON.stringify([job.native?.sceneIdentity,job.native?.generation,observer,view,optics]),cached=this.stars;
  if(cached&&cached.key===key&&cached.utcMs>utcMs)throw new RangeError('Native display stellar UTC moved backward without a new epoch');
  if(cached&&cached.key===key&&cached.utcMs>=floor&&Math.floor(cached.utcMs/bucketMs)===Math.floor(utcMs/bucketMs))return {sample:cached,sampled:false};
  const started=performance.now(),state=physicalSkyState(job.observer),sources=projectCatalogue(this.catalogue,job.observer,h=>projectPerspective(h,view));
  const moon={...state.moon,radiusDeg:state.moon.angularRadiusDeg??.25};
  const visible=s=>s.visible&&s.altDeg>=0&&(moon.altDeg+moon.radiusDeg<0||!discOccults(s,moon)),flux=new Map();
  for(const source of sources)if(source.emission?.enabled!==false&&visible(source))flux.set(source,spectralStarFlux(source,source.altDeg,{}, {response:'CIE1931',transportAt:lambda=>directTransmission(lambda,source.altDeg,a,1)}));
  const raster=renderPreviewStars(sources,s=>flux.get(s),visible);
  const shown=sources.filter(s=>s.visible&&s.emission?.enabled!==false).map(s=>({id:s.id,hip:s.hip,hygId:s.hygId,name:s.properName??s.name??null,vmag:s.vmag,x:s.x,y:s.y,altDeg:s.altDeg,azDeg:s.azDeg}));
  this.stars={key,id:++this.samples,utcMs,atmosphere:a,physicalState:state,linear:raster.linear,sources:shown,drawn:raster.drawn,sampleMs:performance.now()-started};
  return {sample:this.stars,sampled:true};
 }
 prepare(request){
  if(this.disposed)throw new Error('Native display engine disposed');
  const started=performance.now(),e=this.endpoints;
  if(!e||request?.epoch!==e.epoch||request?.revision!==e.revision)throw new Error('Native display endpoint revision superseded');
  const weight=displayNumber(request.weight,'weight',0,1),diffusePresentationGain=displayNumber(request.diffusePresentationGain??1,'diffuse presentation gain',0,1),bucketMs=request.sampleBucketMs??(request.isChanging?250:1000);
  displayNumber(bucketMs,'stellar bucket',1,1000);
  const {sample:stars,sampled}=this.sample(request.job,request.visualAtmosphere??request.job.options.atmosphere,bucketMs,request.stellarAfterUtcMs??-Infinity);
  const begin=performance.now(),from=e.from,to=e.to,exposure=weight===0?from.exposure:weight===1?to.exposure:from.exposure+(to.exposure-from.exposure)*weight;
  const gas=new Float64Array(displayChannels),linear=new Float64Array(displayChannels),background=to.diffuse?new Float64Array(displayChannels):gas;
  for(let i=0;i<displayChannels;i++){
   if(weight===0)gas[i]=from.gas[i];else if(weight===1)gas[i]=to.gas[i];else{
    const light=(1-weight)*from.light[i]+weight*to.light[i];
    gas[i]=-Math.log1p(-Math.min(1-1/131072,light))/exposure;
   }
   // Registered unresolved starlight belongs to the current target, never to
   // the outgoing gas ease. Its real producing job UTC stays explicit.
   const diffuse=(to.diffuse?.[i]??0)*diffusePresentationGain;
   if(background!==gas)background[i]=gas[i]+diffuse;
   linear[i]=gas[i]+stars.linear[i]+diffuse;
  }
  const encodedRGBA=encodeNativeFrame(linear,exposure),gasRGBA=encodeNativeFrame(gas,exposure);
  return {status:'ready',epoch:e.epoch,revision:e.revision,weight,jobUtcMs:request.job.observer.utcMs,
   gasOriginUtcMs:from.utcMs,gasTargetUtcMs:to.utcMs,diffuseUtcMs:to.diffuse?to.utcMs:null,
   stellarSampleId:stars.id,stellarUtcMs:stars.utcMs,stellarAtmosphere:stars.atmosphere,stellarQuality:this.quality,sources:stars.sources,
   catalogue:{...this.identity,records:this.catalogue.stars.length},
   raster:{width:displayWidth,height:displayHeight,linear,skyBackgroundLinear:gas,backgroundLinear:background,
    diffusePhysicalLinear:to.diffuse,diffusePresentationGain,stellarLinear:stars.linear,effectiveExposure:exposure,encodedRGBA,gasRGBA,physicalState:stars.physicalState,atmosphere:stars.atmosphere,drawn:stars.drawn},
   timings:{sampled,sampleMs:sampled?stars.sampleMs:0,composeMs:performance.now()-begin,totalMs:performance.now()-started}};
 }
 get state(){return {disposed:this.disposed,epoch:this.endpoints?.epoch??null,revision:this.endpoints?.revision??null,endpointCount:this.endpoints?2:0,stellarSamples:this.samples,stellarUtcMs:this.stars?.utcMs??null};}
 dispose(){if(this.disposed)return;this.disposed=true;this.endpoints=null;this.stars=null;this.catalogue=null;this.identity=null;}
}
