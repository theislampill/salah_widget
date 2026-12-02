import {renderNativeBackgroundPreview} from './native-preview.mjs';
import {encodeNativeFrame} from './native-encoding.mjs';
import {joinNativeStarPreview} from './native-star-preview.mjs';

/** Run synchronously before native boot, after the neutral card markup. This is
 * a coherent atmosphere/catalogue/Moon scene: no hidden card, timer, asset
 * request, provider wait or independent clock. The shared configuration resolver
 * admits the site and Date.now is the native ordinary wall-clock input. Explicit
 * temporal previews are left to the existing native temporal owner. */
export function prepareNativeFirstPaint(){
 const params=new URLSearchParams(location.hash.slice(1));
 // R0034 (ISM-SKY-019) parse parity with the native owners: the native clock reads
 // simTime and timeScale; simDate has no native owner but stays head-less (accepted
 // moon/tests head-producer contract; dropping it is an open owner sub-choice, G1).
 // Camera values use the native rule (present but blank is a refusal, never 0) and
 // a refused camera installs no head.
 if(['simTime','simDate','timeScale'].some(k=>params.has(k)))return;
 const resolved=window.SalahConfig?.resolve(location.hash),c=resolved?.cfg;
 if(!c||!Number.isFinite(c.lat)||!Number.isFinite(c.lon))return;
 const number=(key,fallback)=>params.has(key)?(params.get(key).trim()===''?NaN:Number(params.get(key))):fallback;
 const capturedAt=performance.now();
 const snapshot={utcMs:Date.now(),lat:c.lat,lon:c.lon,heightM:0,elevationSource:'default zero; no bound eligible weather height',elevationOwner:null,
  generation:0,sceneIdentity:[c.lat,c.lon,c.tz||'America/New_York','wall'].join('|'),tz:c.tz||'America/New_York',timeScale:1,units:c.units,lp:c.lp||0,dpr:Math.max(.5,Math.min(4,devicePixelRatio||1)),
  reducedMotion:(params.get('motion')||'')!=='full'&&!!(globalThis.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches),paused:false,
  camera:{azDeg:number('skyAz',180),altDeg:number('skyAlt',45),fovYDeg:number('skyFov',90),rollDeg:number('skyRoll',0)},allowEstimates:params.get('skyEstimates')!=='off',weather:null};
 if(![snapshot.camera.azDeg,snapshot.camera.altDeg,snapshot.camera.fovYDeg,snapshot.camera.rollDeg].every(Number.isFinite))return;
 try{
  // The head stages one geometry record for both the gas and the Moon patch.
  // Only successful CSS publication exposes it to native capture and QA.
  const sim={moon:params.get('simMoon'),wax:params.get('simWax'),moonAlt:params.get('simMoonAlt'),moonH:params.get('simMoonH')};
  const head=window.SalahMoonHead,prepared=head?.prepare?.(snapshot.utcMs,snapshot.lat,snapshot.lon,sim),slot=prepared?.slot??null;
  // This synchronous head is the first native target producer. Its record is
  // exposed only after successful CSS publication, then transferred to the
  // ordinary native writer; every consumer captures that same epoch.
  const moonTarget=Object.freeze({epoch:slot?1:0,identity:snapshot.sceneIdentity,generation:snapshot.generation,
   establishedAtUtcMs:slot?snapshot.utcMs:null,observedAtUtcMs:slot?snapshot.utcMs:null,slot:slot?Object.freeze({...slot,from:null}):null,needsWrite:false,reason:slot?null:'unestablished'});
  snapshot.moonTargetEpoch=moonTarget.epoch;
  if(slot&&params.get('debugMoonAureole')!=='1')snapshot.moonSlot=slot;
  let p=renderNativeBackgroundPreview(snapshot);
  const cv=document.createElement('canvas');cv.width=325;cv.height=530;
  let bytes=encodeNativeFrame(p.raster.linear,p.raster.effectiveExposure);
  const catalogue=window.SalahStarBootstrap;
  if(catalogue){const stars=catalogue.render(p.job,p.raster.physicalState,{background:bytes,exposure:p.raster.effectiveExposure});p=joinNativeStarPreview(p,bytes,stars);bytes=p.rgba;}
  // These two one-use canvases immediately export CPU-generated pixels to PNG.
  // Keep their backing stores on the CPU instead of uploading and synchronously
  // reading the same pixels back through the GPU before the first document paint.
  cv.getContext('2d',{willReadFrequently:true}).putImageData(new ImageData(bytes,325,530),0,0);
  const moon=head.compose(p,snapshot,sim,encodeNativeFrame,prepared);
  let moonUrl='';
  if(moon.visible){
   const local=document.createElement('canvas');local.width=moon.geometry.width;local.height=moon.geometry.height;
   local.getContext('2d',{willReadFrequently:true}).putImageData(new ImageData(moon.rgba,local.width,local.height),0,0);moonUrl=local.toDataURL();
  }
  const style=document.createElement('style');style.id='native-first-paint';
  // The admitted head already owns the Moon surface, opaque backing and H1
  // diffuse light. Native boot can reveal its SVG while the preview mask is
  // decoding; drawing those replaced layers again causes a bright beam/edge
  // flash. Scope the same withdrawal as preview/refined to this style's lease.
  style.textContent=head.backgroundRule(cv.toDataURL(),moonUrl,moon)+
   '.c .sky .mphoto,.c .sky .moccluder,.c .sky .mbeam,.c .sky .mglow{visibility:hidden!important}';document.head.append(style);
  window.SalahFirstPaint={value:p,snapshot,moon,moonSlot:slot,moonTarget,displayed:Object.freeze({utcMs:p.utcMs,sceneIdentity:snapshot.sceneIdentity,generation:snapshot.generation,moonTargetEpoch:moonTarget.epoch,moonAureole:p.raster.moonAureole??null}),capturedAt,preparedAt:performance.now()};
 }catch(e){window.SalahFirstPaint={error:String(e.message??e)};}
}
