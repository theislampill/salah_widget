// TEST ONLY. Imported by the assay through a small Blob module, never by product code.
// The observation is the current canvas readback. Templates call the exact authored
// display mapping at candidate centres; a corner-clipped brightness centroid is not used.
import {nativeSkyPresentation} from '../../real-sky/native-preview.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';

export function eligibility(raster){
 const p=raster?.displayPresentation,s=p?.solarRegistration,altitude=raster?.physicalState?.sun?.altDeg;
 const u=Math.min(1,Math.max(0,((altitude??-90)-10)/10)),blend=u*u*(3-2*u)*(s?.presence??0);
 return {eligible:s?.active===true&&Number.isFinite(altitude)&&altitude>=20&&blend===1,active:s?.active===true,altitude,blend,presence:s?.presence??null,reason:'fully relocated daylight aureole only (active, altitude>=20deg, blend=1); low-Sun physical lobe is excluded'};
}
export function fitTemplate2D(observed,template,{centre,radius=24,coarse=12,refine=[6,2,.5,.125]}={}){
 if(!observed||observed.length<16||!observed.every(Number.isFinite))throw new Error('fit requires finite observed samples');
 if(!centre||!Number.isFinite(centre.x)||!Number.isFinite(centre.y))throw new Error('fit requires a finite search centre');
 const cache=new Map();let evaluations=0;
 function score(x,y){const key=x+','+y;if(cache.has(key))return cache.get(key);const t=template(x,y);if(t.length!==observed.length)throw new Error('template/sample shape mismatch');let squared=0,max=0;for(let i=0;i<t.length;i++){if(!Number.isFinite(t[i]))throw new Error('nonfinite template');const d=t[i]-observed[i];squared+=d*d;max=Math.max(max,Math.abs(d));}const value={x,y,mse:squared/t.length,max};cache.set(key,value);evaluations++;return value;}
 let best=null;for(let dy=-radius;dy<=radius;dy+=coarse)for(let dx=-radius;dx<=radius;dx+=coarse){const v=score(centre.x+dx,centre.y+dy);if(!best||v.mse<best.mse)best=v;}
 for(const step of refine){const old=best;for(const dy of [-step,0,step])for(const dx of [-step,0,step]){const v=score(old.x+dx,old.y+dy);if(v.mse<best.mse)best=v;}}
 const atBoundary=Math.abs(best.x-centre.x)>=radius||Math.abs(best.y-centre.y)>=radius;
 const contrasts=[score(best.x-1,best.y).mse,score(best.x+1,best.y).mse,score(best.x,best.y-1).mse,score(best.x,best.y+1).mse].map(v=>v-best.mse);
 return {...best,rms:Math.sqrt(best.mse),atBoundary,identifiable:contrasts.every(v=>v>1e-8),onePixelScoreRise:contrasts,evaluations};
}
export function qualifyAssay(record){
 if(!record?.eligibility?.eligible)return {verdict:'INCONCLUSIVE',reason:'scene is outside fully active aureole registration'};
 if(!record.calibration||record.calibration.error>.5||!Number.isFinite(record.calibration.error)||!record.fit?.identifiable||record.fit.atBoundary)return {verdict:'FAIL',reason:'2-D fit is not calibrated/identifiable within0.5px'};
 if(!record.freshAccepted||record.freshAccepted.sameFrame!==false||!(record.freshAccepted.afterRenders>record.freshAccepted.beforeRenders))return {verdict:'NOT RUN',reason:'fresh accepted job is required; recompose-only cannot establish a new captured anchor'};
 if(!Number.isFinite(record.offset?.norm))return {verdict:'NOT RUN',reason:'missing fitted CSS offset'};
 if(record.fit.rms>2)return {verdict:'INCONCLUSIVE',reason:'canvas/template residual exceeds2code diagnostic admission; inspect clouds/composition/model before claiming a centre'};
 return {verdict:'PASS',reason:record.offset.norm>2?'measured settled offset exceeds2px; routed to R0034, no S2 renderer correction':'calibrated eligible fitted centre recorded',routed:record.offset.norm>2?'R0034':null};
}
export function captureCanvasSnapshot(){
 const frame=window.realSkyFrame?.(),state=window.realSkyState?.(),r=frame?.raster;if(!r)throw new Error('no accepted refined frame');
 const canvas=document.querySelector('.real-sky-canvas'),body=document.querySelector('.sunbody');
 const cr=canvas.getBoundingClientRect(),br=body.getBoundingClientRect(),bodyCSS={x:br.x+br.width/2,y:br.y+br.height/2};
 const width=Math.min(200,r.width),height=Math.min(204,r.height),pixels=canvas.getContext('2d').getImageData(0,0,width,height);
 window.__r003bFrameIds??=new WeakMap();window.__r003bNextFrameId??=1;if(!window.__r003bFrameIds.has(frame))window.__r003bFrameIds.set(frame,window.__r003bNextFrameId++);
 return {raster:r,view:state.last.view,pixels:{width,height,data:pixels.data},eligibility:eligibility(r),bodyCSS,canvas:{x:cr.x,y:cr.y,width:cr.width,height:cr.height,backingWidth:r.width,backingHeight:r.height},acceptedAnchor:r.displayPresentation?.solarRegistration?.display,
  frameId:window.__r003bFrameIds.get(frame),presentationMatchesAccepted:state.presentationUtcMs===frame.utcMs,job:{renders:state.renders,utcMs:state.last.utcMs,identity:state.last.native?.identity??state.displayed?.identity},t:performance.now()};
}
export function assayCapturedCanvas(snapshot){
 const {raster:r,view,pixels,eligibility:eligible,bodyCSS,canvas,acceptedAnchor,frameId,presentationMatchesAccepted,job,t}=snapshot;
 const measured={eligibility:eligible,bodyCSS,canvas,acceptedAnchor,frameId,presentationMatchesAccepted,job,t,pixelRead:{width:pixels.width,height:pixels.height,channels:4,bytes:pixels.data.length},scope:'2-D source-template fit to captured native canvas RGB at the recorded body position; not a centroid or metadata asserted as a measurement'};
 if(!eligible.eligible)return measured;
 const centre={x:(bodyCSS.x-canvas.x)*r.width/canvas.width,y:(bodyCSS.y-canvas.y)*r.height/canvas.height};
 const physical=r.physicalSkyBackgroundLinear;if(!physical||physical.length!==r.linear.length)throw new Error('accepted raw physical field unavailable');
 const raw={...r,skyBackgroundLinear:physical,backgroundLinear:Float64Array.from(physical,(v,i)=>v+(r.diffuseLinear?.[i]??0)),linear:Float64Array.from(r.linear,(v,i)=>v-r.skyBackgroundLinear[i]+physical[i])};
 const indices=[],observed=[];
 // Actual visible upper-left support, excluding the rounded corner and distant Moon.
 for(let y=4;y<Math.min(200,r.height-4);y+=4)for(let x=4;x<Math.min(196,r.width-4);x+=4){if(x<28&&y<28&&(x-28)**2+(y-28)**2>27**2)continue;for(let c=0;c<3;c++){indices.push((y*r.width+x)*4+c);observed.push(pixels.data[(y*pixels.width+x)*4+c]);}}
 const template=(x,y)=>{const shown=nativeSkyPresentation(raw,view,{x,y,presence:1});const bytes=encodeNativeFrame(shown.linear,r.effectiveExposure);return indices.map(i=>bytes[i]);};
 const known={x:centre.x+5.5,y:centre.y-3.25};const calibrationFit=fitTemplate2D(template(known.x,known.y),template,{centre,radius:12,coarse:6,refine:[2,.5,.125]});
 const calibration={known,fit:calibrationFit,error:Math.hypot(calibrationFit.x-known.x,calibrationFit.y-known.y)};
 const fit=fitTemplate2D(observed,template,{centre}),fittedCSS={x:canvas.x+fit.x*canvas.width/r.width,y:canvas.y+fit.y*canvas.height/r.height};
 const offset={x:fittedCSS.x-bodyCSS.x,y:fittedCSS.y-bodyCSS.y};offset.norm=Math.hypot(offset.x,offset.y);
 return {...measured,fit,calibration,offset,fittedCSS,samples:observed.length};
}
export function assayCurrentCanvas(){return assayCapturedCanvas(captureCanvasSnapshot());}

// Called by the existing TEST-only native rAF sampler. No new loop or compose/request is installed.
// Readback is bounded; optimisation is deferred until finish(), after the timed trace has ended.
export function createComposeSampler({getState=()=>window.realSkyState?.(),capture=captureCanvasSnapshot,analyse=assayCapturedCanvas,intervalMs=500,maxSamples=10}={}){
 if(!(intervalMs>=250)||!Number.isInteger(maxSamples)||maxSamples<2||maxSamples>24)throw new Error('invalid bounded compose sample plan');
 const captures=[],errors=[];let lastAt=-Infinity,lastCount=null,finished=false;
 return {sample(t,elapsedMs){
  if(finished||captures.length>=maxSamples||t-lastAt<intervalMs)return;
  try{const state=getState(),count=state?.presentationDraws+':'+state?.presentationSkips;
   if(state?.status!=='ready'||!Number.isInteger(state.presentationDraws)||!Number.isInteger(state.presentationSkips)||count===lastCount)return;
   const snapshot=capture();captures.push({snapshot,elapsedMs,settled:elapsedMs>=3200,composition:{draws:state.presentationDraws,skips:state.presentationSkips}});lastAt=t;lastCount=count;
  }catch(e){lastAt=t;if(errors.length<24)errors.push({t,elapsedMs,reason:String(e.message||e)});}
 },finish(){
  if(finished)throw new Error('compose sampler already finished');finished=true;
  const samples=captures.map(({snapshot,...meta})=>{try{return {...analyse(snapshot),...meta,pixels:{width:snapshot.pixels.width,height:snapshot.pixels.height,data:Array.from(snapshot.pixels.data)}};}catch(e){errors.push({t:snapshot.t,elapsedMs:meta.elapsedMs,reason:String(e.message||e)});return {...meta,error:String(e.message||e)};}});
  captures.length=0;return {schema:'r003b-s2-compose-aureole/1',samplePlan:{intervalMs,maxSamples,trigger:'changed native presentation draw/skip counters; observed in existing real-rAF trace'},samples,errors};
 }};
}
export function qualifyComposeSamples({samples,errors=[]}={}){
 if(!Array.isArray(samples)||samples.length<2)return {verdict:'NOT RUN',reason:'at least two native compose pixel samples are required'};
 if(samples.some(s=>!s.pixelRead||s.pixelRead.bytes!==s.pixelRead.width*s.pixelRead.height*4))return {verdict:'NOT RUN',reason:'actual canvas readback is missing; accepted-frame metadata alone cannot qualify'};
 const eligible=samples.filter(s=>s.eligibility?.eligible),routed=[];
 if(!eligible.length)return {verdict:'INCONCLUSIVE',reason:'captured near-sunrise composes have no fully active relocated aureole; physical-lobe diagnostics retained without a body-coincidence claim',eligible:0,sampled:samples.length,routed};
 if(eligible.some(s=>!s.fit||!Number.isFinite(s.offset?.norm)))return {verdict:'NOT RUN',reason:'an eligible captured compose has no actual pixel fit'};
 if(eligible.some(s=>!s.calibration||!Number.isFinite(s.calibration.error)||s.calibration.error>.5||!s.fit.identifiable||s.fit.atBoundary))return {verdict:'FAIL',reason:'compose fit calibration/identifiability failed'};
 if(eligible.some(s=>s.settled&&s.offset.norm>2))routed.push('R0034');
 if(errors.length||samples.some(s=>s.presentationMatchesAccepted!==true)||eligible.some(s=>s.fit.rms>2)||eligible.length!==samples.length||samples[0].elapsedMs>1000||samples.at(-1).elapsedMs<3200)return {verdict:'INCONCLUSIVE',reason:'compose coverage, active relocation, presented-frame match or fit residual is incomplete',eligible:eligible.length,sampled:samples.length,routed};
 return {verdict:'PASS',reason:'actual canvas fits recorded at native composes during the natural return; any real settled >2px result is routed, not corrected',eligible:eligible.length,sampled:samples.length,routed};
}
