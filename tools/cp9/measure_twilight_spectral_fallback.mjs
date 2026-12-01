/** Opt-in atmosphere-only diagnostic, not qualification or a proposed repair.
 * node tools/cp9/measure_twilight_spectral_fallback.mjs [output-directory]
 * Only compact summaries are retained; no product writes, images or raw arrays.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {nativeJob} from '../../real-sky/native-contract.mjs';
import {physicalSkyState} from '../../real-sky/core/src/sky-state.mjs';
import {patatTwilight} from '../../real-sky/core/src/sky-background.mjs';
import {blackbodyShape,syntheticBV,selectSpectrum,spectrumToXYZ,gamutMapXYZ} from '../../real-sky/core/src/spectral.mjs';
import {linearToSrgb} from '../../real-sky/core/src/photometry.mjs';
import {skyProjection} from '../../real-sky/core/src/physical-sky-renderer.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';
import * as actual from '../../real-sky/native-preview.mjs';
const root=fileURLToPath(new URL('../../',import.meta.url)),base='004339e4741a4478c49dc963489f4ad50f3cf20d';
const out=path.resolve(process.argv[2]??path.join(root,'docs/real-sky/evidence/twilight-chroma-seam-20261130/numerical'));
const hash=x=>createHash('sha256').update(x).digest('hex'),Y=v=>.2126*v[0]+.7152*v[1]+.0722*v[2],N=325*530;
const names=['real-sky/native-preview.mjs','real-sky/core/src/sky-background.mjs','real-sky/core/src/spectral.mjs','real-sky/native-contract.mjs','real-sky/native-encoding.mjs'];
const texts=await Promise.all(names.map(n=>fs.readFile(path.join(root,n),'utf8'))),sourceHashes=Object.fromEntries(names.map((n,i)=>[n,hash(texts[i])]));
for(let i=1;i<=2;i++)if(hash(execFileSync('git',['show',base+':'+names[i]],{cwd:root}))!==sourceHashes[names[i]])throw new Error('Scientific source drift');
const endpoint=blackbodyShape(200000),minBV=syntheticBV(endpoint);
const rgb=s=>{const xyz=spectrumToXYZ(s);return gamutMapXYZ(xyz).map(v=>v/xyz[1]);};
function once(s,a,b){if(s.split(a).length!==2)throw new Error('Source anchor drift: '+a);return s.replace(a,b);}
function absolute(s,file){return s.replace(/from '(\.\.?\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(pathToFileURL(path.resolve(path.dirname(file),p)).href));}
const url=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
async function instrument(hold){
 let bg=once(texts[1],'twilightSpectrum=selectSpectrum({bv:tw.bv}).samples','twilightSpectrum=diagnosticSpectrum(tw.bv).samples');
 bg+='\nconst diagnosticEndpoint=blackbodyShape(200000);\nfunction diagnosticSpectrum(bv){const s=selectSpectrum({bv});return '+JSON.stringify(hold)+'&&bv!==null&&bv<'+JSON.stringify(minBV)+'&&s.colourFallback?{...s,samples:diagnosticEndpoint}:s;}\n';
 const preview=once(texts[0],"from './core/src/sky-background.mjs'",'from '+JSON.stringify(url(absolute(bg,path.join(root,names[1])))));
 return import(url(absolute(preview,path.join(root,names[0]))));
}
const control=await instrument(true),passthrough=await instrument(false),pinned=await import(url(absolute(execFileSync('git',['show',base+':'+names[0]],{cwd:root,encoding:'utf8'}),path.join(root,names[0]))));
const camera={azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},tiers=[['preview',24,40],['refined-atmosphere',41,67]];
function snapshot(utcMs){return {utcMs,lat:40,lon:-75,heightM:0,sceneIdentity:'twilight-spectral-fallback-diagnostic',generation:1,camera,weather:{vis:20000,temp:10,src:'explicit-clear-fixture'},units:'c',lp:0,reducedMotion:false,allowEstimates:true,tz:'UTC',timeScale:1,elevationSource:'explicit diagnostic sea-level fixture'};}
const stateAt=t=>physicalSkyState(nativeJob(snapshot(t),true).observer);
function spectrumAt(t){const state=stateAt(t),tw=patatTwilight(state.sun.altDeg),s=selectSpectrum({bv:tw.bv});return {utcMs:t,utc:new Date(t).toISOString(),sunAltitude:state.sun.altDeg,excessBV:tw.bv,excessLuminance:tw.excessLuminance,kind:s.kind,fallback:s.colourFallback,normalizedRGB:rgb(s.samples)};}
function bracketFor(predicate,lo,hi){if(predicate(lo)||!predicate(hi))throw new Error('Unbracketed root');while(hi-lo>1){const m=Math.floor((lo+hi)/2);if(predicate(m))hi=m;else lo=m;}return [lo,hi];}
const bracket=bracketFor(t=>spectrumAt(t).fallback,Date.parse('2026-03-21T00:20:00Z'),Date.parse('2026-03-21T00:30:00Z'));
const timeAt=alt=>bracketFor(t=>stateAt(t).sun.altDeg<=alt,Date.parse('2026-03-20T21:00:00Z'),Date.parse('2026-03-21T02:00:00Z'))[1];
let above=-14.8,below=-14.95;for(let i=0;i<48;i++){const m=(above+below)/2;if(patatTwilight(m).bv<minBV)below=m;else above=m;}
function frame(t,tier,owner=actual,override={},presenter=actual){
 const job=nativeJob(snapshot(t),true),state=physicalSkyState(job.observer),atmosphere={...job.options.atmosphere,...override},f=owner.nativeAtmosphereFields(state,atmosphere,job.options.view,job.options.diffuse.residualNight,tier[1],tier[2]),b=f.background,E=job.options.nominalExposure;
 const input={width:325,height:530,linear:b,backgroundLinear:b,skyBackgroundLinear:b,solarAerosolLinear:f.solarAerosolLinear,solarBackgroundLinear:f.solarBackgroundLinear,lunarBackgroundLinear:f.lunarBackgroundLinear,twilightDisplay:f.twilightDisplay,stellarLinear:new Float64Array(b.length),effectiveExposure:E/(1+E*f.mean/.5),nominalExposure:E,physicalState:state,atmosphere,meanBackgroundY:f.mean};
 // Use the complete unchanged display owner, including the -18..-12 blend.
 const r=presenter.nativeSkyPresentation(input,job.options.view),bytes=encodeNativeFrame(r.linear,r.effectiveExposure),floats=Float64Array.from(r.linear,v=>255*linearToSrgb(-Math.expm1(-r.effectiveExposure*Math.max(0,v))));
 for(let i=0;i<floats.length;i++)if(Math.round(floats[i])!==bytes[Math.floor(i/3)*4+i%3])throw new Error('Float/production-byte disagreement');
 return {raw:b,linear:r.linear,bytes,floats,meta:{utc:new Date(t).toISOString(),sunAltitude:state.sun.altDeg,moonAltitude:state.moon.altDeg,meanBackgroundY:f.mean,effectiveExposure:r.effectiveExposure,displayExposure:r.displayPresentation?.displayExposure??null,strength:r.displayPresentation?.strength??0,referenceRGB:f.twilightDisplay?.referenceRGB??null}};
}
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
function identical(a,b,label){if(!same(a.raw,b.raw)||!same(a.linear,b.linear)||!same(a.bytes,b.bytes))throw new Error('Identity control failed: '+label);}
const mapping=skyProjection({type:'camera',width:325,height:530,...camera});
function summary(value,detail=false){
 const maxima=new Float64Array(N),channels=[0,1,2].map(()=>new Float64Array(N)),counts=[0,0,0],ranges=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]],bands=new Array(10).fill(0);let changed=0,minX=325,minY=530,maxX=-1,maxY=-1,max=0,worst=null;
 for(let p=0;p<N;p++){const ds=[0,1,2].map(k=>value(p,k));let m=0;for(let k=0;k<3;k++){const d=ds[k];if(!Number.isFinite(d))throw new Error('Nonfinite residual');channels[k][p]=Math.abs(d);if(d!==0)counts[k]++;ranges[k][0]=Math.min(ranges[k][0],d);ranges[k][1]=Math.max(ranges[k][1],d);m=Math.max(m,Math.abs(d));}maxima[p]=m;
  if(m){const x=p%325,y=Math.floor(p/325);changed++;bands[Math.floor(y/53)]++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);if(m>max){max=m;worst={x,y,signedRGB:ds};}}
 }
 maxima.sort();for(const a of channels)a.sort();const rank=Math.floor(.95*(N-1)),s={changedPixels:changed,changedPixelsByChannel:counts,maxAbsCode:max,p95PixelMaxAbsCode:maxima[rank],p95AbsCodeByChannel:channels.map(a=>a[rank]),signedChannelRange:ranges,bounds:changed?[minX,minY,maxX,maxY]:null};
 if(detail){s.changedBy53RowBand=bands;if(worst){const ray=mapping.unproject(worst.x+.5,worst.y+.5);s.maxWitness={...worst,altDeg:ray.altDeg,azDeg:ray.azDeg};}}return s;
}
function delta(terms,detail=false){function at(p,k,key,stride){const v=terms.map(([f,c])=>c*f[key][p*stride+k]);return v.length===4?(v[0]+v[1])+(v[2]+v[3]):v.reduce((a,b)=>a+b,0);}return {floating:summary((p,k)=>at(p,k,'floats',3),detail),rounded:summary((p,k)=>at(p,k,'bytes',4),detail)};}
function pair(a0,a1,c0,c1,detail=false){return {actual:delta([[a1,1],[a0,-1]]),continuousControl:delta([[c1,1],[c0,-1]]),pairedResidual:delta([[a1,1],[a0,-1],[c1,-1],[c0,1]],detail)};}
function spatial(a,c){
 const count=2*N-325-530;
 function measure(key,stride){const maxima=new Float64Array(count),channels=[0,1,2].map(()=>new Float64Array(count)),ranges=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]];let j=0,max=0,witness=null;
  function edge(p,n){const ds=[0,1,2].map(k=>(a[key][n*stride+k]-a[key][p*stride+k])-(c[key][n*stride+k]-c[key][p*stride+k]));let m=0;for(let k=0;k<3;k++){const d=ds[k];channels[k][j]=Math.abs(d);ranges[k][0]=Math.min(ranges[k][0],d);ranges[k][1]=Math.max(ranges[k][1],d);m=Math.max(m,Math.abs(d));}maxima[j++]=m;if(m>max){max=m;witness={from:[p%325,Math.floor(p/325)],to:[n%325,Math.floor(n/325)],signedRGB:ds};}}
  for(let y=0;y<530;y++)for(let x=0;x<325;x++){const p=y*325+x;if(x<324)edge(p,p+1);if(y<529)edge(p,p+325);}if(j!==count)throw new Error('Spatial edge census mismatch');maxima.sort();for(const a of channels)a.sort();const rank=Math.floor(.95*(count-1));return {edgeCount:count,maxAbsCode:max,p95EdgeMaxAbsCode:maxima[rank],p95AbsCodeByChannel:channels.map(a=>a[rank]),signedChannelRange:ranges,witness};
 }
 return {floating:measure('floats',3),rounded:measure('bytes',4)};
}
const report={schema:'twilight-spectral-fallback/1',subjectProductCommit:base,executionCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),instrumentSha256:hash(await fs.readFile(fileURLToPath(import.meta.url))),sourceHashes,node:process.version,fixture:{lat:40,lon:-75,heightM:0,camera,width:325,height:530,pixels:N,weather:'Clear fixture: visibility 20000 m, 10 C, lp 0; geometric ephemeris; actual Moon; ordinary 1x clock',tiers},scope:'Node atmosphere-only output; refined atmosphere lattice reconstruction omits registered diffuse, stars, native foreground, CSS/glass composition and publication. No browser or perceptual verdict.',control:'Only the excess-twilight spectrum call is changed in memory: retain supported selection and hold its 200000 K endpoint below its supported B-V. Original radiance amplitude, geometry, total-B-V display reference, full native display and encoder are retained. Continuous causal counterfactual, not a proposed scientific repair.',definitions:{pairedResidual:'(actual(t1)-actual(t0))-(control(t1)-control(t0)); signed per channel before max/percentile. Rounded residual uses four separately encoded values.',p95:'Order statistic floor(.95*(172250-1)), including zeros: per-pixel maximum absolute RGB and each separate absolute R/G/B distribution.',bounds:'Inclusive zero-based logical xMin,yMin,xMax,yMax; not CSS/composited-card coordinates.',changedPixels:'Any nonzero stated channel difference; floating membership has no perceptual cutoff.',duration:'Instantaneous branch switch differs from persistence versus the endpoint-hold control. Sparse samples do not locate the final individual rounding event.'},boundary:{continuumMaxTemperatureK:200000,continuumMinimumBV:minBV,altitudeBracket:[above,below],lastSupported:spectrumAt(bracket[0]),firstFallback:spectrumAt(bracket[1]),utcBracketWidthMs:bracket[1]-bracket[0],limitingBeforeRGB:rgb(endpoint),fallbackRGB:rgb(blackbodyShape(6500))},controls:[],onset:[],cadence:[],persistence:[]};
report.boundary.normalizedRGBJump=report.boundary.fallbackRGB.map((v,k)=>v-report.boundary.limitingBeforeRGB[k]);
report.boundary.controlApproach=[1e-6,1e-8,1e-10].map(epsilonBV=>{const a=rgb(selectSpectrum({bv:minBV+epsilonBV}).samples),b=rgb(endpoint);return {epsilonBV,signedRGB:b.map((v,k)=>v-a[k])};});
const onset=[];
for(const tier of tiers){const [t0,t1]=bracket,a0=frame(t0,tier),a1=frame(t1,tier),c0=frame(t0,tier,control),c1=frame(t1,tier,control);
 identical(a0,c0,'supported identity');identical(a1,frame(t1,tier,passthrough),'passthrough');identical(a0,frame(t0,tier,pinned,{},pinned),'pinned main before');identical(a1,frame(t1,tier,pinned,{},pinned),'pinned main after');
 if(tier[0]==='preview'&&!same(a1.linear,actual.renderNativeBackgroundPreview(snapshot(t1)).raster.linear))throw new Error('Preview assembly mismatch');
 let maxRawYDifference=0;for(let i=0;i<a1.raw.length;i+=3)maxRawYDifference=Math.max(maxRawYDifference,Math.abs(Y(a1.raw.subarray(i,i+3))-Y(c1.raw.subarray(i,i+3))));
 report.controls.push({tier:tier[0],supportedIdentity:true,passthroughIdentity:true,pinnedMainBeforeAndAfterIdentity:true,ordinaryPreviewFunctionIdentity:tier[0]==='preview'?true:null,maxRawYDifference});
 report.onset.push({tier:tier[0],grid:tier.slice(1),before:a0.meta,after:a1.meta,...pair(a0,a1,c0,c1,true),spatialResidual:spatial(a1,c1)});onset.push({a1,c1});console.log(JSON.stringify({stage:'onset',tier:tier[0],effect:report.onset.at(-1).pairedResidual,spatial:report.onset.at(-1).spatialResidual}));
}
report.tierDifference={utc:new Date(bracket[1]).toISOString(),actual:delta([[onset[0].a1,1],[onset[1].a1,-1]]),continuousControl:delta([[onset[0].c1,1],[onset[1].c1,-1]]),pairedResidual:delta([[onset[0].a1,1],[onset[1].a1,-1],[onset[0].c1,-1],[onset[1].c1,1]])};
for(const ms of [16,1000,4000,20000,60000])for(const tier of tiers){const t0=bracket[1]-Math.ceil(ms/2),t1=t0+ms;report.cadence.push({tier:tier[0],deltaMs:ms,startUtc:new Date(t0).toISOString(),endUtc:new Date(t1).toISOString(),...pair(frame(t0,tier),frame(t1,tier),frame(t0,tier,control),frame(t1,tier,control))});console.log(JSON.stringify({stage:'cadence',tier:tier[0],ms}));}
for(const altitude of [-15,-16,-17,-18,-19,-19.9,-20,-21])for(const tier of tiers){const t=timeAt(altitude),a=frame(t,tier),c=frame(t,tier,control);report.persistence.push({tier:tier[0],...spectrumAt(t),secondsAfterFallback:(t-bracket[1])/1000,effect:delta([[a,1],[c,-1]])});if(altitude<=-20){identical(a,c,'zero empirical tail');report.controls.push({tier:tier[0],sunAltitudeTarget:altitude,zeroTailIdentity:true});}console.log(JSON.stringify({stage:'persistence',tier:tier[0],altitude}));}
for(const tier of tiers){identical(frame(bracket[1],tier,actual,{twilightScale:0}),frame(bracket[1],tier,control,{twilightScale:0}),'twilight disabled');report.controls.push({tier:tier[0],twilightScaleZeroIdentity:true});}
report.duration={switchBracketMs:bracket[1]-bracket[0],empiricalTailZeroUtc:new Date(timeAt(-20)).toISOString(),secondsFromFallbackToEmpiricalTailZero:(timeAt(-20)-bracket[1])/1000,scope:'No source blend/time constant. Empirical support ends at -20 degrees. Actual screen latency/duration is unmeasured.'};
report.consumers={ordinaryPreview:'Compared directly with renderNativeBackgroundPreview at onset: 24x40 cells / 325x530 raster.',firstPaint:'Source applicability only: native-first-paint calls renderNativeBackgroundPreview for an ordinary wall-clock head. Explicit simTime/simDate/timeScale suppress that path. Startup/generated bundle/composited pixels NOT RUN.',refined:'native-host.accept uses ceil(325/8)xceil(530/8)=41x67 and this nativeSkyPresentation. Full worker exposure/diffuse/star/foreground frame NOT RUN.',fastClock:'abs(timeScale)>10 uses 12x20 / 65x106 and upsampling; excluded.'};
// Retain summaries, not repeated metadata or full per-sample distributions.
const short=m=>({changedPixels:m.changedPixels,max:m.maxAbsCode,p95:m.p95PixelMaxAbsCode});
const shortPair=d=>({floating:short(d.floating),rounded:short(d.rounded)});
const kept={...report,onset:report.onset.map(x=>({tier:x.tier,grid:x.grid,after:x.after,actual:shortPair(x.actual),continuousControl:shortPair(x.continuousControl),pairedResidual:x.pairedResidual,spatialResidual:x.spatialResidual})),
 cadence:{columns:['tier','deltaMs','startUtc','endUtc','actualRoundedMax','controlRoundedMax','pairedFloatMax','pairedFloatP95','pairedRoundedMax','pairedRoundedP95','pairedChangedPixels'],rows:report.cadence.map(x=>[x.tier,x.deltaMs,x.startUtc,x.endUtc,x.actual.rounded.maxAbsCode,x.continuousControl.rounded.maxAbsCode,x.pairedResidual.floating.maxAbsCode,x.pairedResidual.floating.p95PixelMaxAbsCode,x.pairedResidual.rounded.maxAbsCode,x.pairedResidual.rounded.p95PixelMaxAbsCode,x.pairedResidual.rounded.changedPixels])},
 persistence:{columns:['tier','sunAltitude','utc','secondsAfterFallback','floatMax','floatP95','roundedMax','roundedP95','changedPixels'],rows:report.persistence.map(x=>[x.tier,x.sunAltitude,x.utc,x.secondsAfterFallback,x.effect.floating.maxAbsCode,x.effect.floating.p95PixelMaxAbsCode,x.effect.rounded.maxAbsCode,x.effect.rounded.p95PixelMaxAbsCode,x.effect.rounded.changedPixels])},
 tierDifference:{utc:report.tierDifference.utc,actual:shortPair(report.tierDifference.actual),continuousControl:shortPair(report.tierDifference.continuousControl),pairedResidual:shortPair(report.tierDifference.pairedResidual)}};
kept.definitions.spatial='All 343645 horizontal/vertical adjacent edges at firstFallback UTC: (actual(n)-actual(p))-(control(n)-control(p)), signed before aggregation. No q-contour mask. Edge p95 includes every edge.';
await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'spectral-fallback.json'),JSON.stringify(kept)+'\n');console.log(JSON.stringify({output:path.join(out,'spectral-fallback.json'),bytes:Buffer.byteLength(JSON.stringify(kept)+'\n'),boundary:report.boundary,duration:report.duration,controls:report.controls}));
