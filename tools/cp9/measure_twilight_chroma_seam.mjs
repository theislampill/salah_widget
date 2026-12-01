/** Diagnostic only: run the committed display owner, retain its pre-gate values,
 * and compare the same raster with ONLY that gate disabled. No product edits.
 * node tools/cp9/measure_twilight_chroma_seam.mjs [output directory]
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {deflateSync} from 'node:zlib';
import {nativeJob} from '../../real-sky/native-contract.mjs';
import {physicalSkyState} from '../../real-sky/core/src/sky-state.mjs';
import {skyProjection} from '../../real-sky/core/src/physical-sky-renderer.mjs';
import {horizontalDirection,phaseHG} from '../../real-sky/core/src/atmosphere.mjs';
import {linearToSrgb} from '../../real-sky/core/src/photometry.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';
import * as original from '../../real-sky/native-preview.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const out=path.resolve(process.argv[2]??path.join(root,'docs/real-sky/evidence/twilight-chroma-seam-20261130/numerical'));
await fs.mkdir(out,{recursive:true});
const sourcePath=path.join(root,'real-sky/native-preview.mjs'),source=await fs.readFile(sourcePath,'utf8');
const gate='if(solarShown&&colour?.referenceRGB&&projection&&shoulderWeight>0){';
const before='let chromaPixels=0;';
const after=' const sky=new Float64Array(source.length),linear=new Float64Array(source.length);';
function replaceOnce(text,needle,replacement){
 if(text.split(needle).length!==2)throw new Error('Diagnostic source anchor drift: '+needle);
 return text.replace(needle,replacement);
}
function absoluteImports(text){return text.replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(pathToFileURL(path.resolve(path.dirname(sourcePath),p)).href));}
async function instrument(disable=false){
 let s=replaceOnce(source,before,'exportCapture={preShown:Float64Array.from(shown),preSolar:solarShown?Float64Array.from(solarShown):null,white:colour?.referenceRGB,shoulderWeight,displayExposure,strength};\n '+before);
 s=replaceOnce(s,after,' exportCapture.postShown=Float64Array.from(shown); exportCapture.postSolar=solarShown?Float64Array.from(solarShown):null;\n'+after);
 if(disable)s=replaceOnce(s,gate,'if(false&&solarShown&&colour?.referenceRGB&&projection&&shoulderWeight>0){');
 return import('data:text/javascript;base64,'+Buffer.from('export let exportCapture=null;\n'+absoluteImports(s)).toString('base64'));
}
const traced=await instrument(),disabled=await instrument(true);
const Y=v=>.2126*v[0]+.7152*v[1]+.0722*v[2];
const rgb=(a,p)=>Array.from(a.subarray(p*3,p*3+3));
const mix=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t);
const maxAbs=v=>Math.max(...v.map(Math.abs));
const difference=(a,b)=>a.map((v,i)=>v-b[i]);
const quant=v=>v.map(x=>Math.round(255*linearToSrgb(x)));
const floatCode=v=>v.map(x=>255*linearToSrgb(x));
const mapDisplay=(shown,E)=>{const y=Y(shown),scale=y>0?-Math.expm1(-E*y)/y:0,g=Math.max(1,...shown.map(v=>v*scale));return shown.map(v=>v*scale/g);};
const quantile=(a,q)=>{const s=[...a].sort((a,b)=>a-b);return s.length?s[Math.floor((s.length-1)*q)]:null;};
function utcForElevation(target){
 let lo=Date.parse('2026-03-20T22:00:00Z'),hi=Date.parse('2026-03-21T01:00:00Z');
 for(let i=0;i<45;i++){const m=(lo+hi)/2,s=physicalSkyState({utcMs:m,latDeg:40,lonDeg:-75,heightM:0});if(s.sun.altDeg>target)lo=m;else hi=m;}
 return Math.round((lo+hi)/2);
}
function snapshot(utcMs){return {utcMs,lat:40,lon:-75,heightM:0,sceneIdentity:'twilight-seam-diagnostic',generation:1,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{vis:20000,temp:10,src:'explicit-clear-fixture'},units:'c',lp:0,reducedMotion:false,allowEstimates:true,tz:'UTC',timeScale:1,elevationSource:'explicit diagnostic sea-level fixture'};}
function fieldRaster(job,state,fields){
 const {width,height}=job.options.view,background=fields.background,nominalExposure=job.options.nominalExposure;
 return {width,height,linear:background,backgroundLinear:background,skyBackgroundLinear:background,solarAerosolLinear:fields.solarAerosolLinear,solarBackgroundLinear:fields.solarBackgroundLinear,lunarBackgroundLinear:fields.lunarBackgroundLinear,twilightDisplay:fields.twilightDisplay,stellarLinear:new Float64Array(background.length),effectiveExposure:nominalExposure/(1+nominalExposure*fields.mean/.5),nominalExposure,physicalState:state,atmosphere:job.options.atmosphere,meanBackgroundY:fields.mean};
}
function pngChunk(type,data){
 const body=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;
 for(const byte of body){crc^=byte;for(let b=0;b<8;b++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}
 const n=Buffer.alloc(4),sum=Buffer.alloc(4);n.writeUInt32BE(data.length);sum.writeUInt32BE((crc^0xffffffff)>>>0);
 return Buffer.concat([n,body,sum]);
}
async function png(name,bytes,w=325,h=530){
 const rows=Buffer.alloc(h*(w*3+1));for(let y=0;y<h;y++)for(let x=0;x<w;x++)for(let k=0;k<3;k++)rows[y*(w*3+1)+1+x*3+k]=bytes[(y*w+x)*4+k];
 const header=Buffer.alloc(13);header.writeUInt32BE(w,0);header.writeUInt32BE(h,4);header[8]=8;header[9]=2;
 await fs.writeFile(path.join(out,name+'.png'),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),pngChunk('IHDR',header),pngChunk('IDAT',deflateSync(rows)),pngChunk('IEND',Buffer.alloc(0))]));
}
function scan(raster,base,probe,view){
 const {width:w,height:h}=raster,white=probe.white,mapping=skyProjection(view),sun=horizontalDirection(raster.physicalState.sun),g=raster.atmosphere.aerosolG??.76;
 const mask=new Uint8Array(w*h),q=new Float64Array(w*h),bytes=encodeNativeFrame(raster.linear,raster.effectiveExposure),off=encodeNativeFrame(base.linear,base.effectiveExposure),edges=[];
 for(let p=0;p<w*h;p++){const s=rgb(probe.preSolar,p);q[p]=s[0]*white[2]-s[2]*white[0];mask[p]=Y(s)>0&&q[p]>0&&probe.shoulderWeight>0?1:0;}
 function edge(p,n){
  if(mask[p]===mask[n])return;
  const t=q[p]/(q[p]-q[n]),x=p%w+.5+(n%w-p%w)*t,y=Math.floor(p/w)+.5+(Math.floor(n/w)-Math.floor(p/w))*t;
  const s=mix(rgb(probe.preSolar,p),rgb(probe.preSolar,n),t),c=mix(rgb(probe.preShown,p),rgb(probe.preShown,n),t),l=Y(s);
  const ray=horizontalDirection(mapping.unproject(x,y)),cos=Math.max(-1,Math.min(1,ray.reduce((sum,v,i)=>sum+v*sun[i],0))),forward=phaseHG(cos,g),weight=probe.shoulderWeight*Math.min(1,1/(4*Math.PI*forward));
  const delta=s.map((v,i)=>weight*(l*white[i]-v)),corrected=c.map((v,i)=>Math.max(0,v+delta[i]));
  const below=mapDisplay(c,probe.displayExposure),above=mapDisplay(corrected,probe.displayExposure),encoded=difference(floatCode(above),floatCode(below));
  const observed=[0,1,2].map(k=>bytes[n*4+k]-bytes[p*4+k]),ordinary=[0,1,2].map(k=>off[n*4+k]-off[p*4+k]);
  edges.push({x,y,p,n,weight,solar:s,shown:c,white,luminance:l,linearJump:delta,displayLinearBefore:below,displayLinearAfter:above,floatCodeJump:encoded,roundedBefore:quant(below),roundedAfter:quant(above),adjacentCodes:observed,gateDisabledAdjacentCodes:ordinary,jumpMax:maxAbs(encoded),adjacentMax:maxAbs(observed),baselineAdjacentMax:maxAbs(ordinary)});
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const p=y*w+x;if(x+1<w)edge(p,p+1);if(y+1<h)edge(p,p+w);}
 const worst=edges.length?edges.reduce((a,b)=>a.jumpMax>b.jumpMax?a:b):null;
 const perColumn=[0,81,162,243,324].map(x=>{const es=edges.filter(e=>e.p%w===x&&e.n===e.p+w);return {x,ys:es.map(e=>e.y),jumps:es.map(e=>e.jumpMax)};});
 const lower=edges.filter(e=>e.y>=h/2&&e.jumpMax>=1);
 const summary={activePixels:mask.reduce((a,b)=>a+b,0),edgeCount:edges.length,yRange:edges.length?[Math.min(...edges.map(e=>e.y)),Math.max(...edges.map(e=>e.y))]:null,xRange:edges.length?[Math.min(...edges.map(e=>e.x)),Math.max(...edges.map(e=>e.x))]:null,lowerContourAtLeastOneCode:lower.length?{edges:lower.length,yRange:[Math.min(...lower.map(e=>e.y)),Math.max(...lower.map(e=>e.y))],xRange:[Math.min(...lower.map(e=>e.x)),Math.max(...lower.map(e=>e.x))]}:null,columns:perColumn,floatCodeJumpRange:edges.length?[Math.min(...edges.map(e=>e.jumpMax)),Math.max(...edges.map(e=>e.jumpMax))]:null,jumpMedian:quantile(edges.map(e=>e.jumpMax),.5),adjacentCodeRange:edges.length?[Math.min(...edges.map(e=>e.adjacentMax)),Math.max(...edges.map(e=>e.adjacentMax))]:null,gateDisabledAdjacentMax:edges.length?Math.max(...edges.map(e=>e.baselineAdjacentMax)):null,worst};
 return {bytes,off,mask,edges,summary};
}
const report={schema:'twilight-chroma-seam-measurement/1',sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),sourceSha256:createHash('sha256').update(source).digest('hex'),node:process.version,site:{lat:40,lon:-75,heightM:0},date:'2026-03-20 evening',camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:'clear fixture: visibility 20000m, temperature 10C, lp=0, pressure 0 geometric ephemeris',scope:'Actual native display owner and physical atmosphere. Preview cells24x40; refined atmosphere cells41x67. Catalogue/diffuse/direct foreground omitted; NOT browser/composited-card evidence. Limiter-disabled arm is a causal control, not a proposed repair.',frames:[]};
report.metricDefinitions={positions:'Subpixel contours are linearly interpolated between neighboring pre-gate samples, not new subpixel model evaluations. Logical backing-store pixels, origin top-left.',floatCodeJump:'Analytic one-sided branch limit on that interpolated boundary colour, through the native display map; not an observed pair of neighboring pixels.',adjacentCodeRange:'Actual integer encoded differences on adjacent pixels straddling the gate; includes the ordinary sky gradient.',lowerContourAtLeastOneCode:'Descriptive subset only: y>=265 and inferred limit >=1 code. Not a perceptual threshold.',fourSecondStep:'Two actual numerical frames 4000 accepted-UTC ms apart, not observed browser publication.',scopeOfMapDisplay:'These samples are all above -12 degrees: presentation strength is1. This diagnostic formula is not valid for arbitrary deep-night scenes.'};
const results=new Map();
for(const elevation of [-3,-4,-5,-6,-7,-8,-9]){
 const utcMs=utcForElevation(elevation),s=snapshot(utcMs),job=nativeJob(s,true),state=physicalSkyState(job.observer);
 for(const [tier,gx,gy] of [['preview',24,40],['refined-atmosphere',41,67]]){
  const fields=original.nativeAtmosphereFields(state,job.options.atmosphere,job.options.view,job.options.diffuse.residualNight,gx,gy),input=fieldRaster(job,state,fields);
  const raster=traced.nativeSkyPresentation(input,job.options.view),probe=traced.exportCapture,base=disabled.nativeSkyPresentation(input,job.options.view);
  const actual=original.nativeSkyPresentation(input,job.options.view);
  if(!raster.linear.every((v,i)=>Object.is(v,actual.linear[i])))throw new Error('Instrumented output differs from unchanged owner');
  const scanResult=scan(raster,base,probe,job.options.view),name=tier+'-sun-minus'+Math.abs(elevation);
  await png(name,scanResult.bytes);await png(name+'-limiter-disabled',scanResult.off);
  const maskRGBA=new Uint8ClampedArray(325*530*4);for(let p=0;p<325*530;p++){maskRGBA[p*4]=maskRGBA[p*4+1]=maskRGBA[p*4+2]=scanResult.mask[p]?255:0;maskRGBA[p*4+3]=255;}await png(name+'-gate-mask',maskRGBA);
  const frame={elevation,utcMs,utc:new Date(utcMs).toISOString(),actualSunAltitude:state.sun.altDeg,sunAzimuth:state.sun.azDeg,moonAltitude:state.moon.altDeg,tier,grid:[gx,gy],referenceRGB:fields.twilightDisplay.referenceRGB,whiteLuminance:Y(fields.twilightDisplay.referenceRGB),effectiveExposure:raster.effectiveExposure,displayExposure:probe.displayExposure,shoulderWeight:probe.shoulderWeight,sourceInstrumentationBitIdentical:true,...scanResult.summary};
  report.frames.push(frame);results.set(elevation+':'+tier,{input,raster,probe,scan:scanResult,snapshot:s});
  console.log(JSON.stringify({elevation,tier,lowerContour:scanResult.summary.lowerContourAtLeastOneCode,jump:scanResult.summary.floatCodeJumpRange,adjacent:scanResult.summary.adjacentCodeRange}));
 }
}
// Hold one pixel's pre-gate physical colour at a recovered contour crossing and
// approach the gate from both sides. This tests the finite limit, not a sky gradient.
const representative=report.frames.find(f=>f.elevation===-6&&f.tier==='refined-atmosphere').worst;
report.boundaryApproach=[];
for(const eps of [1e-2,1e-4,1e-6,1e-8,1e-10]){
 const {solar:s,white:w,shown:c,weight}=representative;
 const pair=[-1,1].map(sign=>{const input=[s[0]+sign*eps*Y(s),s[1],s[2]],shown=[c[0]+sign*eps*Y(s),c[1],c[2]],l=Y(input),q=input[0]*w[2]-input[2]*w[0],mapped=shown.map((v,i)=>v+(q>0?weight*(l*w[i]-input[i]):0));return mapDisplay(mapped,report.frames.find(f=>f.elevation===-6&&f.tier==='refined-atmosphere').displayExposure);});
 report.boundaryApproach.push({epsilonRelativeY:eps,displayLinearJump:difference(pair[1],pair[0]),floatCodeJump:difference(floatCode(pair[1]),floatCode(pair[0]))});
}
// Same-source, four-second numerical step. This is NOT an observed publication.
report.fourSecondStep=[];
for(const elevation of [-4,-5,-6,-7,-8]){
 const prior=results.get(elevation+':refined-atmosphere'),s=snapshot(prior.snapshot.utcMs+4000),job=nativeJob(s,true),state=physicalSkyState(job.observer),fields=original.nativeAtmosphereFields(state,job.options.atmosphere,job.options.view,job.options.diffuse.residualNight,41,67),input=fieldRaster(job,state,fields),raster=traced.nativeSkyPresentation(input,job.options.view),probe=traced.exportCapture,base=disabled.nativeSkyPresentation(input,job.options.view),next=scan(raster,base,probe,job.options.view);
 let switched=0,max=0,offMax=0;const positions=[];
 for(let p=0;p<325*530;p++)if(prior.scan.mask[p]!==next.mask[p]){switched++;let d=0,o=0;for(let k=0;k<3;k++){d=Math.max(d,Math.abs(next.bytes[p*4+k]-prior.scan.bytes[p*4+k]));o=Math.max(o,Math.abs(next.off[p*4+k]-prior.scan.off[p*4+k]));}max=Math.max(max,d);offMax=Math.max(offMax,o);positions.push([p%325,Math.floor(p/325)]);}
 report.fourSecondStep.push({elevation,startUtc:prior.snapshot.utcMs,deltaMs:4000,nextSunAltitude:state.sun.altDeg,gateSwitchedPixels:switched,maxChangedCodesAtSwitchedPixels:max,gateDisabledMaxChangedCodesAtSamePixels:offMax,switchedBoundingBox:positions.length?[Math.min(...positions.map(v=>v[0])),Math.min(...positions.map(v=>v[1])),Math.max(...positions.map(v=>v[0])),Math.max(...positions.map(v=>v[1]))]:null});
}
report.tierReplacement=report.frames.filter(f=>f.tier==='preview').map(f=>{
 const p=results.get(f.elevation+':preview').scan,r=results.get(f.elevation+':refined-atmosphere').scan;let switches=0,max=0,offMax=0;
 for(let i=0;i<325*530;i++)if(p.mask[i]!==r.mask[i]){switches++;for(let k=0;k<3;k++){max=Math.max(max,Math.abs(p.bytes[4*i+k]-r.bytes[4*i+k]));offMax=Math.max(offMax,Math.abs(p.off[4*i+k]-r.off[4*i+k]));}}
 return {elevation:f.elevation,gateDifferentPixels:switches,maxCodeDifferenceAtGateDifferences:max,gateDisabledMaxCodeDifferenceAtSamePixels:offMax};
});
await fs.writeFile(path.join(out,'results.json'),JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({results:path.join(out,'results.json'),fourSecondStep:report.fourSecondStep,boundaryApproach:report.boundaryApproach,tierReplacement:report.tierReplacement}));
