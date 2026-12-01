'use strict';
// Research-only Node arithmetic/initialization measurement. Reconstructed after
// workspace loss; no browser or whole-widget startup claim.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),zlib=require('node:zlib'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const here=__dirname,root=path.resolve(here,'../../../../../..'),astro='docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/';
const read=p=>fs.readFileSync(path.join(root,p),'utf8'),plain=s=>s.replace(/^import .*?;\s*$/gm,'').replace(/\bexport (?=(?:const|let|function|class|async function)\b)/g,'');
const html=read('src/native/index.html'),a=html.indexOf('const _RAD=Math.PI/180'),b=html.indexOf('// real Moon altitude',a);if(a<0||b<a)throw Error('native extraction drift');
const nativeSource=html.slice(a,b)+'\nreturn ms=>moonIllum(new Date(ms));',schlyterSource=plain(read(astro+'schlyter-analytic.mjs'))+'\nreturn {analytic:phaseAtUtcMs,viaCore:phaseViaCoreAtUtcMs};',meeusSource=plain(read(astro+'meeus-coefficients.mjs'))+'\n'+plain(read(astro+'meeus-analytic.mjs'))+'\nreturn phaseMeeusAtUtcMs;';
const hash=x=>crypto.createHash('sha256').update(x).digest('hex');
const payloads={};
for(const [name,files] of Object.entries({nativeExisting:['src/native/index.html'],copiedCoreExisting:['real-sky/core/src/sky-state.mjs','real-sky/core/src/time-scales.mjs','real-sky/core/src/astronomy.mjs'],schlyterResearchAdapter:[astro+'schlyter-analytic.mjs'],meeusResearchImplementation:[astro+'meeus-coefficients.mjs',astro+'meeus-analytic.mjs']})){
 const bytes=Buffer.concat(files.map(p=>fs.readFileSync(path.join(root,p))));payloads[name]={files,rawBytes:bytes.length,gzipBytes:zlib.gzipSync(bytes,{level:9}).length,sha256:hash(bytes)};
}
function quantiles(x){const s=x.slice().sort((a,b)=>a-b),q=p=>{const n=(s.length-1)*p,i=Math.floor(n);return s[i]+(s[Math.min(i+1,s.length-1)]-s[i])*(n-i);};return {n:s.length,min:s[0],median:q(.5),p95:q(.95),max:s.at(-1),samples:x};}
(async()=>{
 const core=await import(pathToFileURL(path.join(root,'real-sky/core/src/sky-state.mjs')).href),times=await import(pathToFileURL(path.join(root,'real-sky/core/src/time-scales.mjs')).href),start=Date.parse('2026-02-01T20:30:37Z');
 let sink=0;const cold={},specs={native:{source:nativeSource,args:[],values:[],select:x=>x},schlyterAdapter:{source:schlyterSource,args:['timeScales','physicalSkyState'],values:[times.timeScales,core.physicalSkyState],select:x=>x.viaCore},meeus:{source:meeusSource,args:[],values:[],select:x=>x}};
 for(const [name,s] of Object.entries(specs)){
  const compile=[],initialize=[],first=[],total=[];
  for(let i=0;i<25;i++){
   const t0=performance.now(),factory=new Function(...s.args,`/*distinct compilation ${name} ${i}*/\n`+s.source),t1=performance.now(),fn=s.select(factory(...s.values)),t2=performance.now(),out=fn(start+i*1000),t3=performance.now();
   sink+=out.fraction;compile.push(t1-t0);initialize.push(t2-t1);first.push(t3-t2);total.push(t3-t0);
  }
  cold[name]={compileMs:quantiles(compile),initializeMs:quantiles(initialize),firstCallMs:quantiles(first),totalMs:quantiles(total)};
 }
 const native=new Function(nativeSource)(),sch=new Function('timeScales','physicalSkyState',schlyterSource)(times.timeScales,core.physicalSkyState),meeus=new Function(meeusSource)();
 const routines={nativeFraction:ms=>native(ms).fraction,nativeForwardMinute:ms=>{const f=native(ms).fraction,g=native(ms+60000).fraction,d=Math.acos(2*g-1)-Math.acos(2*f-1);return Math.abs(d)<=1e-6?0:d<0?1:-1;},copiedCoreFraction:ms=>core.physicalSkyState({utcMs:ms,latDeg:0,lonDeg:0,heightM:0}).moon.illuminatedFraction,schlyterAnalyticOnly:ms=>sch.analytic(ms).ratePerDay,schlyterCorePlusAnalytic:ms=>sch.viaCore(ms).ratePerDay,meeusFractionPlusAnalytic:ms=>meeus(ms).ratePerDay};
 const warm={};
 for(const [name,fn] of Object.entries(routines)){
  for(let i=0;i<2000;i++)sink+=fn(start+(i%1440)*60000+37);
  const batchCalls=name.startsWith('native')?20000:2000,samples=[];
  for(let b=0;b<12;b++){const t0=performance.now();for(let i=0;i<batchCalls;i++)sink+=fn(start+((i+b*17)%1440)*60000+37);samples.push((performance.now()-t0)/batchCalls);}
  const q=quantiles(samples);warm[name]={millisecondsPerCall:q,medianMillisecondsForOneCallPerMinute:q.median,medianMillisecondsFor250msPollingPerMinute:q.median*240,medianMillisecondsFor60HzPerMinute:q.median*3600,batchCalls};
 }
 const report={evidenceClass:'Fresh isolated Node arithmetic and generated-function initialization after research workspace recovery; NOT browser or whole-widget startup',baseline:'004339e4741a4478c49dc963489f4ad50f3cf20d',nodeVersion:process.version,zlibVersion:process.versions.zlib,host:{platform:os.platform(),arch:os.arch(),cpuModel:os.cpus()[0]?.model},payloads,cold,warm,sink,instrumentSha256:hash(fs.readFileSync(__filename)),
  priorObservedRun:{status:'Recovered from prior tool output after raw local benchmark file was lost; source formatting has since been reconstructed',nodeVersion:'v24.22.3',payloadRawGzip:{schlyter:[7466,3344],meeus:[86948,45690]},coldMedianTotalMs:{native:.315098,schlyter:2.715283,meeus:15.520069},warmMedianMs:{nativeForwardMinute:.001422066475,copiedCoreFraction:.0095309255,schlyterCorePlusAnalytic:.0260472785,meeusFractionPlusAnalytic:.2539325595}},
  limits:['Existing core is already bundled. Narrow bridge bytes are not measured.','Research implementations include second derivatives; Schlyter includes derivative-identity diagnostics.','Payload is current research source, not final generated widget delta. Reconstructed source formatting can change bytes without changing model values.','Shared host, one runtime; other research jobs can contend for CPU.','Captured invocation rate, real startup, networking, prayer-first-paint and target-device cost are unmeasured.','A forecast adds extra evaluations.','Chromium launch was unavailable: /usr/bin/chromium exists but /usr/lib/chromium/chromium is absent.']};
 fs.writeFileSync(path.join(here,'cost-benchmark-node.json'),JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({payloads,cold:Object.fromEntries(Object.entries(cold).map(([k,v])=>[k,v.totalMs])),warm},null,2));
})().catch(e=>{console.error(e);process.exitCode=1;});
