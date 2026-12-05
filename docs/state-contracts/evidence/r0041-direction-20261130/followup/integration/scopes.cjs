'use strict';
// Reconstructed research instrument: exact-minute fresh scene geometry and
// continuous split direction domains. Neither output measures card pixel-hours.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),zlib=require('node:zlib'),crypto=require('node:crypto');
const here=__dirname,root=path.resolve(here,'../../../../../..'),astro=path.resolve(here,'../astronomy');
const html=fs.readFileSync(path.join(root,'src/native/index.html'),'utf8'),a=html.indexOf('const _RAD=Math.PI/180'),b=html.indexOf('// real Moon altitude',a);
if(a<0||b<a)throw Error('native extraction');
const ctx=vm.createContext({Date,Math});vm.runInContext(html.slice(a,b)+'\nthis.native=t=>moonIllum(new Date(t));',ctx);
const sch=JSON.parse(fs.readFileSync(path.join(astro,'schlyter-results.json'))),packed=fs.readFileSync(path.join(astro,'minute-grid.f64.gz'));
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');if(sha(packed)!==sch.minuteGrid.sha256)throw Error('grid digest');
const grid=zlib.gunzipSync(packed),{rows,startUtcMs:start,endUtcMs:end,stepMs:step}=sch.minuteGrid,D=104,B=.0416,A=2*B/D*(1-1e-9);
const alpha=f=>Math.acos(Math.max(-1,Math.min(1,2*f-1))),clamp=a=>Math.max(0,Math.min(Math.PI,a)),fraction=a=>(1+Math.cos(a))/2;
const gain=r=>{const x=r/.01;return Math.abs(x)>=1?Math.sign(x):1.5*x-.5*x*x*x;};
const names=['mixed-switch','mixed-taper','coherent-switch','coherent-taper'],data=Object.fromEntries(names.map(n=>[n,{f:new Float64Array(rows),angle:new Float64Array(rows),nonidentical:0,worst:0}])),raw=new Float64Array(rows);let rawWorst=0,zero=0;
for(let i=0;i<rows;i++){
 const t=start+i*step,nf=grid.readDoubleLE(i*24),sf=grid.readDoubleLE(i*24+8),r=grid.readDoubleLE(i*24+16),n=ctx.native(t);if(nf!==n.fraction)throw Error('native fraction drift');
 const na=alpha(nf),sa=alpha(sf),next=alpha(i+1<rows?grid.readDoubleLE((i+1)*24):ctx.native(t+step).fraction),delta=next-na,published=Math.abs(delta)<=1e-6?0:delta<0?1:-1,effective=published||(n.waxing?1:-1);
 if(!published)zero++;const mainAlpha=clamp(na-A*effective),mainFraction=fraction(mainAlpha),candidates=[clamp(na-A*Math.sign(r)),clamp(na-A*gain(r)),clamp(sa-A*Math.sign(r)),clamp(sa-A*gain(r))];
 raw[i]=Math.abs(nf-sf);if(raw[i]>raw[rawWorst])rawWorst=i;
 for(let j=0;j<names.length;j++){const d=data[names[j]],v=candidates[j];d.f[i]=Math.abs(fraction(v)-mainFraction);d.angle[i]=D/2*Math.abs(v-mainAlpha);if(v!==mainAlpha)d.nonidentical++;if(d.f[i]>d.f[d.worst])d.worst=i;}
}
function quantiles(values,m=1){const s=Float64Array.from(values).sort(),q=p=>{const x=p*(s.length-1),i=Math.floor(x),f=x-i;return m*(s[i]*(1-f)+s[Math.min(i+1,s.length-1)]*f);};return {min:q(0),median:q(.5),p90:q(.9),p95:q(.95),p99:q(.99),max:q(1),mean:m*s.reduce((a,b)=>a+b,0)/s.length};}
const summarize=(f,angle,worst)=>({absoluteFraction:quantiles(f),absolutePercentagePoints:quantiles(f,100),smoothSphereEquatorDevicePixelsDPR1:quantiles(f,.96*104),smoothSphereEquatorDevicePixelsDPR2:angle?null:quantiles(f,.96*208),angularPositionBudgetProxyDPR1:angle?quantiles(angle):null,worstFractionUtc:new Date(start+worst*step).toISOString()});
const out={evidenceClass:'Regenerated fresh intended-scene geometry at525600 exact UTC minutes; no cache, compositor, worker, opacity or browser history',baseline:'004339e4741a4478c49dc963489f4ad50f3cf20d',grid:{start:new Date(start).toISOString(),end:new Date(end).toISOString(),stepSeconds:60,rows,halfOpen:true,hash:sha(packed)},definitions:{rawFraction:'Unled physical native fraction versus unled Schlyter fraction',main:'Native fraction at exact minute; existing next-minute alpha direction/deadband, zero-to-native-limb fallback; full lead',mixed:'Native fraction retained; rate and lead gain Schlyter at same instant',coherent:'Fraction and rate Schlyter; native limb retained',taper:'1.5x-.5x^3 inside |x|<1, else sign(x); x=rate/.01/day',geometry:'104CSS-pixel rectangle; nominal body .96D; ideal sphere equatorial displacement .96D*|delta f|',dpr2:'Raw fraction displacements double. Led candidate distributions here are DPR1 only.',nonidentical:'Fresh target alpha inequality at sampled times, NOT encoded-pixel duration'},rawNativeVsSchlyter:summarize(raw,null,rawWorst),candidates:{},publishedZeroMinuteBins:zero,sourceHashes:{nativeHtml:sha(Buffer.from(html)),instrument:sha(fs.readFileSync(__filename))},limits:['One-minute empirical distribution; not formal continuous-year extrema.','Sphere displacement is not an actual terrain edge measurement.','Target inequality is not pixel inequality.','Fraction/rate coherence does not migrate native limb, coordinates or mean-cycle footer.']};
for(const n of names){const d=data[n];out.candidates[n]={...summarize(d.f,d.angle,d.worst),freshTargetDifferentMinuteSamples:d.nonidentical,freshTargetDifferentSampleHours:d.nonidentical/60};}
fs.writeFileSync(path.join(here,'scopes-results.json'),JSON.stringify(out,null,2)+'\n');
const dePath=path.resolve(here,'../../astronomy/horizons_comparison.json'),de=JSON.parse(fs.readFileSync(dePath)),rootsS=sch.extrema.map(x=>x.ms),rootsDE=de.extrema.map(x=>(x.horizons_jd_utc-2440587.5)*86400000),T=sch.taper.intervals.map(x=>[x.startMs,x.endMs]),iso=x=>new Date(x).toISOString();
function domains(offset){
 const anchor=start+offset*1000,knots=new Set([start,end,...rootsS,...rootsDE,...T.flat()]);for(let t=anchor;t<end;t+=60000)if(t>start)knots.add(t);
 const times=[...knots].sort((a,b)=>a-b),intervals={W_DE441:[],W_Schlyter:[],R_SchlyterVsDE441:[],R_whileMainCorrect:[],W_DE441_outside_T:[],R_outside_T:[]};let held=null,effective=0,published=0,si=0,di=0,ti=0,pw=0,ew=0;
 const append=(name,lo,hi)=>{const rows=intervals[name],last=rows.at(-1);if(last&&last[1]===lo)last[1]=hi;else rows.push([lo,hi]);};
 for(let i=0;i<times.length-1;i++){
  const lo=times[i],hi=times[i+1],t=(lo+hi)/2,h=anchor+Math.floor((t-anchor)/60000)*60000;
  if(h!==held){held=h;const base=Math.floor(h/60000)*60000,n=ctx.native(h),f=ctx.native(base).fraction,g=ctx.native(base+60000).fraction,d=Math.acos(2*g-1)-Math.acos(2*f-1);published=Math.abs(d)<=1e-6?0:d<0?1:-1;effective=published||(n.waxing?1:-1);}
  while(si<rootsS.length&&rootsS[si]<=t)si++;while(di<rootsDE.length&&rootsDE[di]<=t)di++;while(ti<T.length&&T[ti][1]<=t)ti++;
  const s=si%2?-1:1,reference=di%2?-1:1,inT=ti<T.length&&t>=T[ti][0]&&t<T[ti][1],w=effective!==reference,ws=effective!==s,r=s!==reference;
  if(published!==reference)pw+=hi-lo;if(w)ew+=hi-lo;if(w)append('W_DE441',lo,hi);if(ws)append('W_Schlyter',lo,hi);if(r)append('R_SchlyterVsDE441',lo,hi);if(r&&!w)append('R_whileMainCorrect',lo,hi);if(w&&!inT)append('W_DE441_outside_T',lo,hi);if(r&&!inT)append('R_outside_T',lo,hi);
 }
 return {nativeSnapshotOffsetSeconds:offset,initialHeldUtc:iso(anchor+Math.floor((start-anchor)/60000)*60000),publishedMismatchHours:pw/3600000,effectiveMismatchHours:ew/3600000,domains:Object.fromEntries(Object.entries(intervals).map(([name,rs])=>[name,{hours:rs.reduce((s,x)=>s+x[1]-x[0],0)/3600000,count:rs.length,intervals:rs.map(([a,b])=>({startUtc:iso(a),endUtc:iso(b),seconds:(b-a)/1000}))}]))};
}
const ds={evidenceClass:'Exact split-domain arithmetic at retained root midpoints; held native captures at stated minute offset; no cache or pixel claim',baseline:out.baseline,definitions:{W_DE441:'Main effective direction differs from retained DE441 root sign schedule',W_Schlyter:'Main differs from candidate, NOT independent wrong-direction oracle',R_SchlyterVsDE441:'Candidate Schlyter differs from DE441',T:'Strict |Schlyter rate|<.01/day',reference:'Retained25DE441extrema, about.1s numerical brackets; midpoint arithmetic is not a physical confidence bound'},runs:[domains(0),domains(37)],sourceHashes:{nativeHtml:sha(Buffer.from(html)),schlyterResults:sha(fs.readFileSync(path.join(astro,'schlyter-results.json'))),de441Comparison:sha(fs.readFileSync(dePath)),instrument:sha(fs.readFileSync(__filename))}};
fs.writeFileSync(path.join(here,'independent-domains.json'),JSON.stringify(ds,null,2)+'\n');
console.log(JSON.stringify({raw:out.rawNativeVsSchlyter,domains:ds.runs.map(r=>({offset:r.nativeSnapshotOffsetSeconds,published:r.publishedMismatchHours,effective:r.effectiveMismatchHours,domains:Object.fromEntries(Object.entries(r.domains).map(([k,v])=>[k,v.hours]))}))},null,2));
