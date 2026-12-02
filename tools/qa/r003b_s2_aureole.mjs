// TEST ONLY. Imported by the assay through a small Blob module, never by product code.
// The observation is the current canvas readback. Templates call the exact authored
// display mapping at candidate centres; a corner-clipped brightness centroid is not used.
import {nativeSkyPresentation} from '../../real-sky/native-preview.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';

export function frameIdentifier(frame){
 window.__r003bFrameIds??=new WeakMap();window.__r003bNextFrameId??=1;
 if(!window.__r003bFrameIds.has(frame))window.__r003bFrameIds.set(frame,window.__r003bNextFrameId++);
 return window.__r003bFrameIds.get(frame);
}
// The unchanged native owner checks acceptedFrame===current frame immediately
// before this exact context's putImageData, then advances presentationDraws.
// Observe that real write; a new accepted object or equal UTC is not a receipt.
export function observeCanvasPublications({context,getFrame,getState,identify=frameIdentifier,now=()=>performance.now(),enqueue=queueMicrotask}){
 const saved=new Map(),wrappers=new Map();let active=true,sequence=0,receipt=null,error=null;
 const invalidate=reason=>{receipt=null;error=reason;sequence++;};
 function wrap(name,handler){const descriptor=Object.getOwnPropertyDescriptor(context,name),original=context[name];if(typeof original!=='function')throw new Error('canvas '+name+' unavailable');saved.set(name,descriptor);const wrapper=function(...args){return handler.call(this,original,args);};wrappers.set(name,wrapper);Object.defineProperty(context,name,{value:wrapper,writable:true,configurable:true});}
 function dispose(){active=false;receipt=null;let restored=true;for(const [name,wrapper]of wrappers){if(context[name]!==wrapper){restored=false;continue;}const descriptor=saved.get(name);if(descriptor)Object.defineProperty(context,name,descriptor);else delete context[name];}return {restored};}
 try{
  wrap('putImageData',function(original,args){let frame,before;try{frame=getFrame();before=getState()?.presentationDraws;}catch(e){error=String(e.message||e);}
   let result;try{result=Reflect.apply(original,this,args);}catch(e){invalidate('native canvas write threw');throw e;}
   if(this!==context||!active)return result;const writeSequence=++sequence;receipt=null;
   try{const at=now();enqueue(()=>{if(!active||writeSequence!==sequence)return;try{const after=getState()?.presentationDraws;if(!frame||getFrame()!==frame||!Number.isSafeInteger(before)||!Number.isSafeInteger(after)||after<=before){error='native write was not confirmed for the same accepted frame';return;}receipt={frame,frameId:identify(frame),writeSequence,at,presentationDraws:after};error=null;}catch(e){error=String(e.message||e);}});}catch(e){error=String(e.message||e);}
   return result;
  });
  wrap('clearRect',function(original,args){if(this===context)invalidate('native canvas cleared');return Reflect.apply(original,this,args);});
 }catch(e){dispose();throw e;}
 return {get sequence(){return sequence;},read(frame){
  if(!active||!receipt||receipt.frame!==frame||getFrame()!==frame)return {verdict:'NOT RUN',reason:error??'no observed publication of this exact accepted frame',writeSequence:sequence};
  const {frame:unused,...bound}=receipt;return {verdict:'PASS',...bound};
 },dispose};
}
export function installPublicationBeforeNavigation({observerSource,identifierSource}){
 const observe=(0,eval)('('+observerSource+')'),identify=(0,eval)('('+identifierSource+')'),prototype=HTMLCanvasElement.prototype,descriptor=Object.getOwnPropertyDescriptor(prototype,'getContext'),original=prototype.getContext;
 if(window.__r003bPublicationBootstrap)throw new Error('publication bootstrap already installed');
 const restore=()=>{if(prototype.getContext===acquire){if(descriptor)Object.defineProperty(prototype,'getContext',descriptor);else delete prototype.getContext;return true;}return prototype.getContext===original;};
 function acquire(...args){const context=Reflect.apply(original,this,args);
  if(args[0]==='2d'&&this.classList?.contains('real-sky-canvas')){
   restore();try{if(!context||window.__r003bPublication)throw new Error('refined publication context unavailable or ambiguous');window.__r003bPublication=observe({context,getFrame:()=>window.realSkyFrame?.(),getState:()=>window.realSkyState?.(),identify});}catch(e){window.__r003bPublicationSetupError=String(e.message||e);}
  }
  return context;
 }
 Object.defineProperty(prototype,'getContext',{value:acquire,writable:true,configurable:true});window.__r003bPublicationBootstrap={dispose:()=>({restored:restore()})};
}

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
export function qualifyPublishedFit(record){
 if(!record?.eligibility?.eligible)return {verdict:'INCONCLUSIVE',reason:'scene is outside fully active aureole registration'};
 const published=record.publication;
 if(record.presentationMatchesAccepted!==true||published?.verdict!=='PASS'||!Number.isSafeInteger(published.frameId)||published.frameId!==record.frameId||!(published.writeSequence>0))return {verdict:'NOT RUN',reason:'actual publication of this exact accepted frame is required before pixel fitting'};
 if(!record.calibration)return {verdict:'NOT RUN',reason:'published canvas has no calibration observation'};
 if(record.calibration.error>.5||!Number.isFinite(record.calibration.error))return {verdict:'FAIL',reason:'2-D fit is not calibrated within0.5px'};
 if(!record.fit)return {verdict:'NOT RUN',reason:'published canvas has no complete calibrated pixel fit'};
 if(!record.fit.identifiable||record.fit.atBoundary)return {verdict:'FAIL',reason:'2-D fit is not identifiable within its calibrated search'};
 if(!Number.isFinite(record.offset?.norm))return {verdict:'NOT RUN',reason:'missing fitted CSS offset'};
 if(!Number.isFinite(record.fit.rms))return {verdict:'NOT RUN',reason:'missing canvas/template residual'};
 if(record.fit.rms>2)return {verdict:'INCONCLUSIVE',reason:'canvas/template residual exceeds2code diagnostic admission; inspect clouds/composition/model before claiming a centre'};
 return {verdict:'PASS',reason:record.offset.norm>2?'measured settled offset exceeds2px; routed to R0034, no S2 renderer correction':'calibrated eligible fitted centre recorded',routed:record.offset.norm>2?'R0034':null};
}
export function qualifyAssay(record){
 const observed=qualifyPublishedFit(record);if(observed.verdict!=='PASS')return observed;
 const fresh=record.freshAccepted,published=record.publication;
 if(published.frameId!==fresh?.frameId||published.writeSequence!==fresh?.writeSequence||!(published.writeSequence>fresh?.beforeWriteSequence)||fresh?.beforeFrameId===published.frameId||fresh?.sameFrame!==false||!(fresh.afterRenders>fresh.beforeRenders))return {verdict:'NOT RUN',reason:'publication of a distinct fresh accepted job is required; a same-frame recompose is a separate control'};
 return observed;
}
export function captureCanvasSnapshot(){
 const frame=window.realSkyFrame?.(),state=window.realSkyState?.(),r=frame?.raster;if(!r)throw new Error('no accepted refined frame');
 const canvas=document.querySelector('.real-sky-canvas'),body=document.querySelector('.sunbody');
 const cr=canvas.getBoundingClientRect(),br=body.getBoundingClientRect(),bodyCSS={x:br.x+br.width/2,y:br.y+br.height/2};
 const publicationBefore=window.__r003bPublication?.read(frame),width=Math.min(200,r.width),height=Math.min(204,r.height),pixels=canvas.getContext('2d').getImageData(0,0,width,height),publication=window.__r003bPublication?.read(frame)??{verdict:'NOT RUN',reason:'canvas publication observer unavailable'};
 const presentationMatchesAccepted=publicationBefore?.verdict==='PASS'&&publication.verdict==='PASS'&&publicationBefore.writeSequence===publication.writeSequence&&publication.frameId===frameIdentifier(frame);
 return {raster:r,view:state.last.view,pixels:{width,height,data:pixels.data},eligibility:eligibility(r),bodyCSS,canvas:{x:cr.x,y:cr.y,width:cr.width,height:cr.height,backingWidth:r.width,backingHeight:r.height},acceptedAnchor:r.displayPresentation?.solarRegistration?.display,
  frameId:frameIdentifier(frame),publication,presentationMatchesAccepted,job:{renders:state.renders,utcMs:state.last.utcMs,identity:state.last.native?.identity??state.displayed?.identity},t:performance.now()};
}
export function assayCapturedCanvas(snapshot){
 const {raster:r,view,pixels,eligibility:eligible,bodyCSS,canvas,acceptedAnchor,frameId,publication,presentationMatchesAccepted,job,t}=snapshot;
 const measured={eligibility:eligible,bodyCSS,canvas,acceptedAnchor,frameId,publication,presentationMatchesAccepted,job,t,pixelRead:{width:pixels.width,height:pixels.height,channels:4,bytes:pixels.data.length},scope:'2-D source-template fit to captured native canvas RGB at the recorded body position; not a centroid or metadata asserted as a measurement'};
 if(!eligible.eligible||!presentationMatchesAccepted)return measured;
 const centre={x:(bodyCSS.x-canvas.x)*r.width/canvas.width,y:(bodyCSS.y-canvas.y)*r.height/canvas.height};
 const physical=r.physicalSkyBackgroundLinear;if(!physical||physical.length!==r.linear.length)throw new Error('accepted raw physical field unavailable');
 const raw={...r,skyBackgroundLinear:physical,backgroundLinear:Float64Array.from(physical,(v,i)=>v+(r.diffuseLinear?.[i]??0)),linear:Float64Array.from(r.linear,(v,i)=>v-r.skyBackgroundLinear[i]+physical[i])};
 const indices=[],observed=[];
 // Actual visible upper-left support, excluding the rounded corner and distant Moon.
 for(let y=4;y<Math.min(200,r.height-4);y+=4)for(let x=4;x<Math.min(196,r.width-4);x+=4){if(x<28&&y<28&&(x-28)**2+(y-28)**2>27**2)continue;for(let c=0;c<3;c++){indices.push((y*r.width+x)*4+c);observed.push(pixels.data[(y*pixels.width+x)*4+c]);}}
 const template=(x,y)=>{const shown=nativeSkyPresentation(raw,view,{x,y,presence:1});const bytes=encodeNativeFrame(shown.linear,r.effectiveExposure);return indices.map(i=>bytes[i]);};
 const known={x:centre.x+5.5,y:centre.y-3.25};const calibrationFit=fitTemplate2D(template(known.x,known.y),template,{centre,radius:12,coarse:6,refine:[2,.5,.125]});
 const calibration={known,fit:calibrationFit,error:Math.hypot(calibrationFit.x-known.x,calibrationFit.y-known.y)};
 if(!Number.isFinite(calibration.error)||calibration.error>.5)return {...measured,calibration};
 const fit=fitTemplate2D(observed,template,{centre}),fittedCSS={x:canvas.x+fit.x*canvas.width/r.width,y:canvas.y+fit.y*canvas.height/r.height};
 const offset={x:fittedCSS.x-bodyCSS.x,y:fittedCSS.y-bodyCSS.y};offset.norm=Math.hypot(offset.x,offset.y);
 return {...measured,fit,calibration,offset,fittedCSS,samples:observed.length};
}
export function assayCurrentCanvas(){return assayCapturedCanvas(captureCanvasSnapshot());}

// Called by the existing TEST-only native rAF sampler. No new loop or compose/request is installed.
// Readback is bounded; optimisation is deferred until after the timed trace.
// seal()/next() let the Node owner adjudicate and sink one received fit before
// asking the browser to fit a sibling. There is no bulk fit-and-return shortcut.
export function createComposeSampler({getState=()=>window.realSkyState?.(),capture=captureCanvasSnapshot,analyse=assayCapturedCanvas,intervalMs=500,maxSamples=10}={}){
 if(!(intervalMs>=250)||!Number.isInteger(maxSamples)||maxSamples<2||maxSamples>24)throw new Error('invalid bounded compose sample plan');
 const captures=[],errors=[],pendingPixels=new Map();let lastAt=-Infinity,lastCount=null,finished=false,nextIndex=0;
 const samplePlan={intervalMs,maxSamples,trigger:'changed native presentation draw/skip counters; observed in existing real-rAF trace'};
 function seal(){if(finished)throw new Error('compose sampler already sealed');finished=true;return {schema:'r003b-s2-compose-aureole/2',samplePlan,count:captures.length,errors:errors.slice()};}
 function next(){
  if(!finished)throw new Error('compose sampler must be sealed before fitting');if(nextIndex>=captures.length)return null;
  const pixelIndex=nextIndex,{snapshot,...meta}=captures[pixelIndex];captures[nextIndex++]=null;
  try{const measured=analyse(snapshot);pendingPixels.set(pixelIndex,snapshot.pixels);return {...measured,...meta,pixelIndex};}
  catch(e){const error={t:snapshot.t,elapsedMs:meta.elapsedMs,reason:String(e.message||e)};errors.push(error);return {...meta,error:error.reason};}
 }
 function pixels(index){const captured=pendingPixels.get(index);if(!captured)throw new Error('compose pixels unavailable for the requested sample');const result={width:captured.width,height:captured.height,data:Array.from(captured.data)};pendingPixels.delete(index);return result;}
 return {sample(t,elapsedMs){
  if(finished||captures.length>=maxSamples||t-lastAt<intervalMs)return;
  try{const state=getState(),count=state?.presentationDraws+':'+state?.presentationSkips;
   if(state?.status!=='ready'||!Number.isInteger(state.presentationDraws)||!Number.isInteger(state.presentationSkips)||count===lastCount)return;
   const snapshot=capture();captures.push({snapshot,elapsedMs,settled:elapsedMs>=3200,composition:{draws:state.presentationDraws,skips:state.presentationSkips}});lastAt=t;lastCount=count;
  }catch(e){lastAt=t;if(errors.length<24)errors.push({t,elapsedMs,reason:String(e.message||e)});}
 },seal,next,pixels};
}
export function qualifyComposeSample(sample){
 if(!sample?.pixelRead||sample.pixelRead.bytes!==sample.pixelRead.width*sample.pixelRead.height*4)return {verdict:'NOT RUN',reason:'actual canvas readback is missing; accepted-frame metadata alone cannot qualify'};
 const result=qualifyPublishedFit(sample);return {...result,routed:sample.settled?result.routed??null:null};
}
export function qualifyComposeSamples({samples,errors=[]}={}){
 const observations=Array.isArray(samples)?samples.map(qualifyComposeSample):[],failures=observations.filter(r=>r.verdict==='FAIL');
 if(failures.length)return {verdict:'FAIL',reason:'compose fit calibration/identifiability failed: '+failures.map(r=>r.reason).join('; '),observations,incomplete:observations.some(r=>r.verdict==='NOT RUN')||errors.length>0||samples.length<2};
 if(!Array.isArray(samples)||samples.length<2)return {verdict:'NOT RUN',reason:'at least two native compose pixel samples are required',observations};
 const missing=observations.filter(r=>r.verdict==='NOT RUN');if(missing.length)return {verdict:'NOT RUN',reason:missing.map(r=>r.reason).join('; '),observations};
 const eligible=samples.filter(s=>s.eligibility?.eligible),routed=[];
 if(!eligible.length)return {verdict:'INCONCLUSIVE',reason:'captured near-sunrise composes have no fully active relocated aureole; physical-lobe diagnostics retained without a body-coincidence claim',eligible:0,sampled:samples.length,routed};
 if(eligible.some(s=>s.settled&&s.offset.norm>2))routed.push('R0034');
 if(errors.length||samples.some(s=>s.presentationMatchesAccepted!==true)||eligible.some(s=>s.fit.rms>2)||eligible.length!==samples.length||samples[0].elapsedMs>1000||samples.at(-1).elapsedMs<3200)return {verdict:'INCONCLUSIVE',reason:'compose coverage, active relocation, presented-frame match or fit residual is incomplete',eligible:eligible.length,sampled:samples.length,routed};
 return {verdict:'PASS',reason:'actual canvas fits recorded at native composes during the natural return; any real settled >2px result is routed, not corrected',eligible:eligible.length,sampled:samples.length,routed};
}
