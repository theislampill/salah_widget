/** Opt-in numerical comparison, not a product qualification verdict.
 * node tools/cp9/compare_twilight_chroma_arms.mjs <fresh-output-directory>
 * Arrays live only in memory. Retained output: four compact JSON rows and ten PNG strips.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {deflateSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {nativeJob,nativeTwilightChroma} from '../../real-sky/native-contract.mjs';
import * as owner from '../../real-sky/native-preview.mjs';
import {physicalSkyState} from '../../real-sky/core/src/sky-state.mjs';
import {skyProjection} from '../../real-sky/core/src/physical-sky-renderer.mjs';
import {horizontalDirection,phaseHG} from '../../real-sky/core/src/atmosphere.mjs';
import {linearToSrgb} from '../../real-sky/core/src/photometry.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const out=path.resolve(process.argv[2]??'twilight-comparison-output');
await fs.mkdir(out,{recursive:true});
const BASE='004339e4741a4478c49dc963489f4ad50f3cf20d';
const sourcePath=path.join(root,'real-sky/native-preview.mjs');
const source=await fs.readFile(sourcePath,'utf8');
const oldSource=execFileSync('git',['show',BASE+':real-sky/native-preview.mjs'],{cwd:root,encoding:'utf8'});
const variants=['main','A:0.05','A:0.1','A:0.2','B','C:0.05','C:0.1','C:0.2'];
const tiers=[['preview',24,40],['refined',41,67]], elevations=[-3,-4,-5,-6,-7,-8,-9];
const gate='if(solarShown&&colour?.referenceRGB&&projection&&shoulderWeight>0){';
const before='let chromaPixels=0;',after=' const sky=new Float64Array(source.length),linear=new Float64Array(source.length);';
function once(s,a,b){assert.equal(s.split(a).length,2,'source anchor drift: '+a);return s.replace(a,b);}
function imports(s){return s.replace(/from '(\.\/[^']+)'/g,(_,p)=>'from '+JSON.stringify(pathToFileURL(path.resolve(path.dirname(sourcePath),p)).href));}
async function load(s){return import('data:text/javascript;base64,'+Buffer.from(imports(s)).toString('base64'));}
let instrumented=once(source,before,'exportCapture={preSolar:solarShown?.slice(),preShown:shown.slice(),white:colour?.referenceRGB,shoulderWeight,displayExposure,strength};\n '+before);
instrumented=once(instrumented,after,' exportCapture.postSolar=solarShown?.slice();exportCapture.postShown=shown.slice();\n'+after);
const traced=await load('export let exportCapture;\n'+instrumented);
const disabled=await load(once(source,gate,'if(false&&solarShown&&colour?.referenceRGB&&projection&&shoulderWeight>0){'));
const pinned=await load(oldSource);
const flag=v=>v==='main'?undefined:v;
const Y=s=>.2126*s[0]+.7152*s[1]+.0722*s[2];
const at=(a,p)=>[a[3*p],a[3*p+1],a[3*p+2]];
const mix=(a,b,t)=>a.map((v,k)=>v+(b[k]-v)*t);
const absmax=a=>Math.max(...a.map(Math.abs));
const round=x=>Number.isFinite(x)?+x.toPrecision(9):x;
const small=x=>JSON.parse(JSON.stringify(x,(_,v)=>typeof v==='number'?round(v):v));
const sha=b=>createHash('sha256').update(b).digest('hex');
const same=(a,b)=>a.length===b.length&&a.every((v,i)=>Object.is(v,b[i]));
function utcAt(alt){let lo=Date.parse('2026-03-20T18:00Z'),hi=Date.parse('2026-03-21T03:00Z');for(let i=0;i<50;i++){const m=(lo+hi)/2;if(physicalSkyState({utcMs:m,latDeg:40,lonDeg:-75,heightM:0}).sun.altDeg>alt)lo=m;else hi=m;}return Math.round((lo+hi)/2);}
// The published instants, not a newly solved and potentially rounded fixture.
const historical=JSON.parse(await fs.readFile(path.join(root,'docs/real-sky/evidence/twilight-chroma-seam-20261130/numerical/results.json'),'utf8'));
const instants=new Map(historical.frames.map(f=>[f.elevation,f.utcMs]));
function snapshot(utcMs){return {utcMs,lat:40,lon:-75,heightM:0,sceneIdentity:'twilight-seam-diagnostic',generation:1,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{vis:20000,temp:10,src:'explicit-clear-fixture'},units:'c',lp:0,reducedMotion:false,allowEstimates:true,tz:'UTC',timeScale:1,elevationSource:'explicit diagnostic sea-level fixture'};}
function rawHashes(r){return Object.fromEntries(['linear','backgroundLinear','skyBackgroundLinear','solarAerosolLinear','solarBackgroundLinear','lunarBackgroundLinear','stellarLinear'].map(k=>[k,sha(Buffer.from(r[k].buffer,r[k].byteOffset,r[k].byteLength))]));}
function inputAt(utcMs,gx,gy){const job=nativeJob(snapshot(utcMs),true),state=physicalSkyState(job.observer),f=owner.nativeAtmosphereFields(state,job.options.atmosphere,job.options.view,job.options.diffuse.residualNight,gx,gy),b=f.background,E=job.options.nominalExposure;return {view:job.options.view,raster:{width:325,height:530,linear:b,backgroundLinear:b,skyBackgroundLinear:b,solarAerosolLinear:f.solarAerosolLinear,solarBackgroundLinear:f.solarBackgroundLinear,lunarBackgroundLinear:f.lunarBackgroundLinear,twilightDisplay:f.twilightDisplay,stellarLinear:new Float64Array(b.length),effectiveExposure:E/(1+E*f.mean/.5),nominalExposure:E,physicalState:state,atmosphere:job.options.atmosphere,meanBackgroundY:f.mean}};}
function encoded(r){const bytes=encodeNativeFrame(r.linear,r.effectiveExposure),floating=Float64Array.from(r.linear,v=>255*linearToSrgb(-Math.expm1(-r.effectiveExposure*Math.max(0,v)))) ;for(let p=0;p<325*530;p++)for(let k=0;k<3;k++)assert.equal(Math.round(floating[3*p+k]),bytes[4*p+k],'float encoder/production bytes');return {bytes,floating};}
function render(input,v,trace=false){const r=(trace?traced:owner).nativeSkyPresentation(input.raster,input.view,null,flag(v));return {...encoded(r),r,probe:trace?traced.exportCapture:null};}
function gateData(probe){const q=new Float64Array(325*530),mask=new Uint8Array(q.length),K=probe.white[0]/probe.white[2];for(let p=0;p<q.length;p++){const s=at(probe.preSolar,p),y=Y(s);q[p]=y>0?(s[0]-K*s[2])/y:NaN;mask[p]=y>0&&s[0]*probe.white[2]>s[2]*probe.white[0]&&probe.shoulderWeight>0?1:0;}return {q,mask};}
function summary(){return {floatMax:0,integerMax:0,signedMin:[0,0,0],signedMax:[0,0,0],witness:null,count:0};}
function observe(s,rf,ri,where){s.count++;for(let k=0;k<3;k++){s.signedMin[k]=Math.min(s.signedMin[k],rf[k]);s.signedMax[k]=Math.max(s.signedMax[k],rf[k]);s.integerMax=Math.max(s.integerMax,Math.abs(ri[k]));}const m=absmax(rf);if(m>s.floatMax){s.floatMax=m;s.witness={where,float:rf,integer:ri};}}
function paired(a,b,oa,ob,p,n=p){return [[0,1,2].map(k=>(a.floating[3*n+k]-b.floating[3*p+k])-(oa.floating[3*n+k]-ob.floating[3*p+k])),[0,1,2].map(k=>(a.bytes[4*n+k]-b.bytes[4*p+k])-(oa.bytes[4*n+k]-ob.bytes[4*p+k]))];}
function spatial(c,o,g,v){const s=summary(),d=nativeTwilightChroma(flag(v)),width=d?.width;function edge(p,n){const baseline=g.mask[p]!==g.mask[n],lo=Math.min(g.q[p],g.q[n]),hi=Math.max(g.q[p],g.q[n]);const support=d&&(d.arm==='B'?hi>=0:lo<=width&&hi>=0);if(!baseline&&!support)return;observe(s,...paired(c,c,o,o,p,n),[p%325,Math.floor(p/325),n%325,Math.floor(n/325)]);}for(let y=0;y<530;y++)for(let x=0;x<325;x++){const p=y*325+x;if(x<324)edge(p,p+1);if(y<529)edge(p,p+325);}return s;}
function changes(c,main){const h=new Uint32Array(256),channelHist=[new Uint32Array(256),new Uint32Array(256),new Uint32Array(256)],signedMin=[0,0,0],signedMax=[0,0,0],sum=[0,0,0];let count=0,max=0,x0=325,y0=530,x1=-1,y1=-1;for(let p=0;p<325*530;p++){let m=0;for(let k=0;k<3;k++){const d=c.bytes[4*p+k]-main.bytes[4*p+k];m=Math.max(m,Math.abs(d));channelHist[k][Math.abs(d)]++;signedMin[k]=Math.min(signedMin[k],d);signedMax[k]=Math.max(signedMax[k],d);sum[k]+=d;}h[m]++;max=Math.max(max,m);if(m){count++;x0=Math.min(x0,p%325);x1=Math.max(x1,p%325);y0=Math.min(y0,Math.floor(p/325));y1=Math.max(y1,Math.floor(p/325));}}function percentile(changed){let n=0,rank=Math.floor(((changed?count:325*530)-1)*.95);for(let i=changed?1:0;i<256;i++){n+=h[i];if(n>rank)return i;}return 0;}const channelP95=channelHist.map(hist=>{let n=0;for(let i=0;i<256;i++){n+=hist[i];if(n>Math.floor((325*530-1)*.95))return i;}return 0;});return {count,max,channelP95,p95:percentile(false),changedP95:count?percentile(true):0,signedMin,signedMax,mean:sum.map(v=>v/(325*530)),bbox:count?[x0,y0,x1,y1]:null};}
function display(c,E){const y=Y(c),scale=y>0?-Math.expm1(-E*y)/y:0,g=Math.max(1,...c.map(v=>v*scale));return c.map(v=>255*linearToSrgb(v*scale/g));}
function delta(s,w,beta,v){if(v!=='main')return owner.nativeTwilightChromaDelta(s,w,beta,nativeTwilightChroma(v))??[0,0,0];const y=Y(s);return y>0&&s[0]*w[2]>s[2]*w[0]?s.map((z,k)=>beta*(y*w[k]-z)):[0,0,0];}
const tc1=Object.fromEntries(variants.map(v=>[v,{witnesses:0,eps:{'1e-8':{linear:0,encoded:0},'1e-10':{linear:0,encoded:0}},maxRelativeYError:0,minSolar:Infinity,maxNonSolarCancellationError:0,maxRelativeNonSolarCancellationError:0,unchangedRawInputs:true}]));
function continuity(input,probe,g,v){const record=tc1[v],mapping=skyProjection(input.view),sun=horizontalDirection(input.raster.physicalState.sun),K=probe.white[0]/probe.white[2],d=nativeTwilightChroma(flag(v));const bounds=d?.width?[0,d.width]:[0];function edge(p,n,bound){const a=g.q[p]-bound,b=g.q[n]-bound;if(!(a!==b&&Math.min(a,b)<=0&&Math.max(a,b)>=0))return;const sp=at(probe.preSolar,p),sn=at(probe.preSolar,n),qp=sp[0]-K*sp[2]-bound*Y(sp),qn=sn[0]-K*sn[2]-bound*Y(sn);if(!(qp!==qn&&Math.min(qp,qn)<=0&&Math.max(qp,qn)>=0))return;const t=qp/(qp-qn),s=mix(sp,sn,t),c=mix(at(probe.preShown,p),at(probe.preShown,n),t),y=Y(s);if(!(y>0))return;const x=p%325+.5+(n%325-p%325)*t,yy=Math.floor(p/325)+.5+(Math.floor(n/325)-Math.floor(p/325))*t,ray=horizontalDirection(mapping.unproject(x,yy)),cos=Math.max(-1,Math.min(1,ray.reduce((a,z,k)=>a+z*sun[k],0))),beta=probe.shoulderWeight*Math.min(1,1/(4*Math.PI*phaseHG(cos,input.raster.atmosphere.aerosolG??.76)));record.witnesses++;for(const [key,eps]of [['1e-8',1e-8],['1e-10',1e-10]]){const pair=[-1,1].map(sign=>{const ss=[s[0]+sign*eps*y,s[1]-sign*eps*y*.2126/.7152,s[2]],dd=delta(ss,probe.white,beta,v);return {solar:ss.map((z,k)=>z+dd[k]),code:display(c.map((z,k)=>z+ss[k]-s[k]+dd[k]),probe.displayExposure)};});record.eps[key].linear=Math.max(record.eps[key].linear,...pair[0].solar.map((z,k)=>Math.abs(z-pair[1].solar[k])/y));record.eps[key].encoded=Math.max(record.eps[key].encoded,...pair[0].code.map((z,k)=>Math.abs(z-pair[1].code[k])));}}for(let y=0;y<530;y++)for(let x=0;x<325;x++){const p=y*325+x;for(const b of bounds){if(x<324)edge(p,p+1,b);if(y<529)edge(p,p+325,b);}}}
function invariants(pre,post,v){const r=tc1[v];for(let p=0;p<325*530;p++){const a=at(pre.preSolar,p),b=at(post.postSolar,p),y=Y(a);if(y>0)r.maxRelativeYError=Math.max(r.maxRelativeYError,Math.abs(Y(b)-y)/y);for(let k=0;k<3;k++){r.minSolar=Math.min(r.minSolar,b[k]);const err=Math.abs((post.postShown[3*p+k]-b[k])-(pre.preShown[3*p+k]-a[k]));r.maxNonSolarCancellationError=Math.max(r.maxNonSolarCancellationError,err);r.maxRelativeNonSolarCancellationError=Math.max(r.maxRelativeNonSolarCancellationError,err/Math.max(1,...at(pre.preShown,p).map(Math.abs)));}}}
function chunk(type,data){const body=Buffer.concat([Buffer.from(type),data]);let crc=0xffffffff;for(const b of body){crc^=b;for(let k=0;k<8;k++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const head=Buffer.alloc(4),tail=Buffer.alloc(4);head.writeUInt32BE(data.length);tail.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([head,body,tail]);}
async function strip(name,frames){const w=1300,h=530,rows=Buffer.alloc(h*(w*3+1));for(let y=0;y<h;y++)for(let a=0;a<4;a++)for(let x=0;x<325;x++)for(let k=0;k<3;k++)rows[y*(w*3+1)+1+(a*325+x)*3+k]=frames[a].bytes[(y*325+x)*4+k];const ih=Buffer.alloc(13);ih.writeUInt32BE(w,0);ih.writeUInt32BE(h,4);ih[8]=8;ih[9]=2;await fs.writeFile(path.join(out,name),Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',ih),chunk('IDAT',deflateSync(rows)),chunk('IEND',Buffer.alloc(0))]));}
const meta={schema:'twilight-chroma-comparison/1',sourceCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),baseline:BASE,sourceSha256:sha(source),baselineSourceSha256:sha(oldSource),node:process.version,variants,widthPolicy:'0.1 nominal; 0.05/0.2 sensitivity. q is red excess divided by solar luminance; width is a display-policy choice, not a physical constant. No width selected.',scope:'325x530 atmosphere only, 40N75W height0, geometric Sun, 2026-03-20 evening; camera180/45/90/0; vis20000m temp10C lp0 actual Moon; preview24x40/refined41x67. No catalogue/diffuse/native foreground, browser, glass or human verdict.'};
const tc2={...meta,row:'TC2',columns:['elevation','tier','variant-index','edges','floatResidualMax','integerResidualMax','changedPixelsVsMain','maxPixelCodeChange','p95PixelCodeChange','p95ChangedPixelCodeChange','p95R','p95G','p95B'],frames:[],signed:{},colour:{},controls:[]};
const tc3={...meta,row:'TC3',columns:['elevation','variant-index','mainGateChangedPixels','floatResidualMax','integerResidualMax'],pairs:[],signed:{},browserClip:'NOT RUN'};
const tc4={...meta,row:'TC4',columns:['elevation','variant-index','mainGateDisagreementPixels','floatResidualMax','integerResidualMax'],pairs:[],signed:{},browserHandoff:'NOT RUN'};
function aggregate(target,v,s){const a=target[v]??=summary();a.count+=s.count;for(let k=0;k<3;k++){a.signedMin[k]=Math.min(a.signedMin[k],s.signedMin[k]);a.signedMax[k]=Math.max(a.signedMax[k],s.signedMax[k]);}a.integerMax=Math.max(a.integerMax,s.integerMax);if(s.floatMax>a.floatMax){a.floatMax=s.floatMax;a.witness=s.witness;}}
async function write(name,r){await fs.writeFile(path.join(out,name),JSON.stringify(small(r))+'\n');}

for(const elevation of elevations){
 const frames={};
 for(const [tier,gx,gy]of tiers){
  const input=inputAt(instants.get(elevation),gx,gy),rawDigest=rawHashes(input.raster);
  const main=render(input,'main',true),probe=main.probe,g=gateData(probe),off=encoded(disabled.nativeSkyPresentation(input.raster,input.view));
  assert(same(main.r.linear,pinned.nativeSkyPresentation(input.raster,input.view).linear),'default differs from pinned main');
  const all={main};
  for(const v of variants){const c=v==='main'?main:render(input,v,true);all[v]=c;
   assert(same(c.r.linear,owner.nativeSkyPresentation(input.raster,input.view,null,flag(v)).linear),'instrumented owner mismatch');
   const s=spatial(c,off,g,v),d=changes(c,main);continuity(input,probe,g,v);invariants(probe,c.probe,v);
   tc2.frames.push([elevation,tier,variants.indexOf(v),s.count,s.floatMax,s.integerMax,d.count,d.max,d.p95,d.changedP95,...d.channelP95]);aggregate(tc2.signed,v,s);
   if(tier==='refined'&&['A:0.1','B','C:0.1'].includes(v))tc2.colour[elevation+':'+v]=d;
  }
  assert.deepEqual(rawHashes(input.raster),rawDigest,'raw atmospheric input buffer mutated');
  if(elevation<=-4&&elevation>=-8)await strip(tier+'-minus'+(-elevation)+'.png',['main','A:0.1','B','C:0.1'].map(v=>all[v]));
  // Retain only encodings/masks between observations; no raw full-grid output.
  frames[tier]={g,off,all:Object.fromEntries(variants.map(v=>[v,{bytes:all[v].bytes,floating:all[v].floating}]))};
  console.log(JSON.stringify({elevation,tier,TC2:variants.map(v=>[v,tc2.frames.at(-8+variants.indexOf(v))?.[4]])}));
 }
 const p=frames.preview,r=frames.refined;
 for(const v of variants){const s=summary();for(let i=0;i<325*530;i++)if(p.g.mask[i]!==r.g.mask[i])observe(s,...paired(p.all[v],r.all[v],p.off,r.off,i),[elevation,i%325,Math.floor(i/325)]);tc4.pairs.push([elevation,variants.indexOf(v),s.count,s.floatMax,s.integerMax]);aggregate(tc4.signed,v,s);}
 if(elevation<=-4&&elevation>=-8){const input=inputAt(instants.get(elevation)+4000,41,67),nextMain=render(input,'main',true),ng=gateData(nextMain.probe),noff=encoded(disabled.nativeSkyPresentation(input.raster,input.view));for(const v of variants){const n=v==='main'?nextMain:render(input,v),s=summary();for(let i=0;i<325*530;i++)if(r.g.mask[i]!==ng.mask[i])observe(s,...paired(n,r.all[v],noff,r.off,i),[elevation,i%325,Math.floor(i/325)]);tc3.pairs.push([elevation,variants.indexOf(v),s.count,s.floatMax,s.integerMax]);aggregate(tc3.signed,v,s);}}
 await write('tc2.json',tc2);await write('tc3.json',tc3);await write('tc4.json',tc4);await write('tc1.json',{...meta,row:'TC1',variants:tc1,complete:false});
}
// Unaffected controls use the actual shared presenter, both lattices and every arm.
for(const [name,alt]of [['sun-minus3',-3],['sun-plus20',20],['sun-minus21',-21],['non-solar-only',-6]])for(const [tier,gx,gy]of tiers){
 const input=inputAt(instants.get(alt)??utcAt(alt),gx,gy);
 if(name==='non-solar-only'){const r=input.raster,n=Float64Array.from(r.linear,(v,i)=>Math.max(0,v-r.solarBackgroundLinear[i]));Object.assign(r,{linear:n,backgroundLinear:n,skyBackgroundLinear:n,solarBackgroundLinear:new Float64Array(n.length),solarAerosolLinear:new Float64Array(n.length)});}
 const main=render(input,'main'),rows=[];assert(same(main.r.linear,pinned.nativeSkyPresentation(input.raster,input.view).linear),'control default differs from pinned main: '+name);for(const v of variants){const c=render(input,v);rows.push([v,Buffer.from(c.bytes).equals(Buffer.from(main.bytes)),same(c.r.linear,main.r.linear)]);}tc2.controls.push({name,tier,byteSha256:sha(main.bytes),variants:rows});
}
for(const v of variants){const r=tc1[v];r.analyticLimit=v==='main'?'nonzero generally':'zero at q=0; A/C also join continuously at q=delta';r.pass=v!=='main'&&Object.values(r.eps).every(e=>e.linear<=1e-6&&e.encoded<=.01)&&r.maxRelativeYError<=1e-12&&r.minSolar>=0;const white=[.7,1,2];const ny=Y(white),w=white.map(z=>z/ny);r.zeroSolar=delta([0,0,0],w,1,v).every(x=>x===0);r.referenceColourResidual=absmax(delta(w,w,1,v));r.pass=r.pass&&r.zeroSolar&&r.referenceColourResidual<=1e-12&&r.unchangedRawInputs&&r.maxRelativeNonSolarCancellationError<=1e-12;}
tc2.pass=Object.fromEntries(variants.map(v=>[v,tc2.signed[v].floatMax<=1&&tc2.signed[v].integerMax<=2&&tc2.controls.every(c=>c.variants.find(x=>x[0]===v)[1])]));
tc3.numericPass=Object.fromEntries(variants.map(v=>[v,tc3.signed[v].integerMax<=2]));
tc4.numericPass=Object.fromEntries(variants.map(v=>[v,tc4.signed[v].integerMax<=2]));
await write('tc1.json',{...meta,row:'TC1',variants:tc1,complete:true});await write('tc2.json',tc2);await write('tc3.json',tc3);await write('tc4.json',tc4);
console.log(JSON.stringify({complete:true,TC1:Object.fromEntries(variants.map(v=>[v,tc1[v].pass])),TC2:tc2.pass,TC3:tc3.numericPass,TC4:tc4.numericPass}));
