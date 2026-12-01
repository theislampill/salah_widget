// Recovered from the root agent's retained source read after workspace loss.
// Research-only census. No product build. Derived results are regenerated.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {phaseAtUtcMs,compactLeadGain,censusBounds} from './schlyter-analytic.mjs';
import {physicalSkyState} from '../../../../../../vendor/real-sky/src/sky-state.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../../../../../..');
const {startUtcMs:start,endUtcMs:end,stepMs,rows}=censusBounds;
const DAY=86400000,threshold=.01,D=104;
const html=fs.readFileSync(path.join(root,'src/native/index.html'),'utf8');
const a=html.indexOf('const _RAD=Math.PI/180'),b=html.indexOf('// Galactic centre',a);
assert.ok(a>=0&&b>a);
const nativeVm=vm.createContext({Math,Date});
vm.runInContext(html.slice(a,b)+'\nthis.nativeFraction=t=>moonIllum(new Date(t)).fraction;',nativeVm);
const nativeFraction=nativeVm.nativeFraction;
const coreFraction=t=>physicalSkyState({utcMs:t,latDeg:0,lonDeg:0,heightM:0}).moon.illuminatedFraction;
const iso=t=>new Date(t).toISOString();
const sha=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
const horizons=JSON.parse(fs.readFileSync(path.join(root,'docs/state-contracts/evidence/r0041-direction-20261130/astronomy/horizons_comparison.json')));
const de=horizons.extrema.map(r=>({...r,ms:(r.horizons_jd_utc-2440587.5)*DAY,bracketMs:r.horizons_bracket_jd_utc.map(t=>(t-2440587.5)*DAY)}));
const rate=t=>phaseAtUtcMs(t).ratePerDay;
function bisect(fn,lo,hi){
 const flo=fn(lo),fhi=fn(hi);assert.ok(Math.sign(flo)!==Math.sign(fhi),`unbracketed ${lo} ${hi}`);
 const sign=Math.sign(flo);while(hi-lo>.5){const m=(lo+hi)/2;if(Math.sign(fn(m))===sign)lo=m;else hi=m;}
 const ms=(lo+hi)/2;return {ms,utc:iso(ms),bracketMs:[lo,hi],bracketUtc:[iso(lo),iso(hi)],bracketWidthMs:hi-lo,bracketValues:[fn(lo),fn(hi)]};
}
function percentiles(values){const v=[...values].sort((a,b)=>a-b),at=p=>{const x=p*(v.length-1),i=Math.floor(x),f=x-i;return v[i]*(1-f)+v[Math.min(v.length-1,i+1)]*f;};return {min:v[0],p50:at(.5),p90:at(.9),p95:at(.95),p99:at(.99),max:v.at(-1),mean:v.reduce((s,x)=>s+x,0)/v.length,rms:Math.sqrt(v.reduce((s,x)=>s+x*x,0)/v.length)};}
function goldenMaximum(fn,lo,hi){
 const center=Math.round((lo+hi)/2),evaluate=t=>fn(Math.round(t)),g=(Math.sqrt(5)-1)/2;let x1=hi-g*(hi-lo),x2=lo+g*(hi-lo),f1=evaluate(x1),f2=evaluate(x2);
 while(hi-lo>1){if(f1<f2){lo=x1;x1=x2;f1=f2;x2=lo+g*(hi-lo);f2=evaluate(x2);}else{hi=x2;x2=x1;f2=f1;x1=hi-g*(hi-lo);f1=evaluate(x1);}}
 const candidates=[lo,hi,x1,x2,(lo+hi)/2,center].map(Math.round).map(ms=>({ms,value:fn(ms)})).sort((a,b)=>b.value-a.value);
 return {...candidates[0],utc:iso(candidates[0].ms),optimizerFinalWidthMs:hi-lo,method:'bounded golden search of minute-local extremum on shared integer UTC milliseconds; worst grid point retained as candidate; not a rigorous global bound'};
}
const proxy=(fn,fs)=>D/2*Math.abs(Math.acos(Math.max(-1,Math.min(1,2*fn-1)))-Math.acos(Math.max(-1,Math.min(1,2*fs-1))));
const grid=Buffer.alloc(rows*3*8),fractionError=new Float64Array(rows),signedFractionError=new Float64Array(rows),angleProxy=new Float64Array(rows);
const extrema=[],boundaries=[],validation={valueSamples:0,bitIdenticalFractionSamples:0,maxAbsoluteFractionDifference:0,maxAbsoluteDerivativeIdentityResidual:0,maxAbsoluteSecondIdentityResidual:0,maxAbsoluteKeplerResidualRadians:0};
let last=phaseAtUtcMs(start),lastT=start,minuteTCount=0,maxErrorRow=0,maxProxyRow=0;
for(let i=0;i<rows;i++){
 const t=start+i*stepMs,s=i===0?last:phaseAtUtcMs(t),nf=nativeFraction(t),cf=coreFraction(t),diff=s.fraction-cf;
 validation.valueSamples++;if(Object.is(s.fraction,cf))validation.bitIdenticalFractionSamples++;
 validation.maxAbsoluteFractionDifference=Math.max(validation.maxAbsoluteFractionDifference,Math.abs(diff));
 validation.maxAbsoluteDerivativeIdentityResidual=Math.max(validation.maxAbsoluteDerivativeIdentityResidual,Math.abs(s.derivativeIdentityResidual));
 validation.maxAbsoluteSecondIdentityResidual=Math.max(validation.maxAbsoluteSecondIdentityResidual,Math.abs(s.secondIdentityResidual));
 validation.maxAbsoluteKeplerResidualRadians=Math.max(validation.maxAbsoluteKeplerResidualRadians,Math.abs(s.sunKeplerResidualRadians),Math.abs(s.moonKeplerResidualRadians));
 grid.writeDoubleLE(nf,i*24);grid.writeDoubleLE(s.fraction,i*24+8);grid.writeDoubleLE(s.ratePerDay,i*24+16);
 signedFractionError[i]=nf-s.fraction;fractionError[i]=Math.abs(nf-s.fraction);angleProxy[i]=proxy(nf,s.fraction);
 if(fractionError[i]>fractionError[maxErrorRow])maxErrorRow=i;if(angleProxy[i]>angleProxy[maxProxyRow])maxProxyRow=i;
 if(Math.abs(s.ratePerDay)<threshold)minuteTCount++;
 if(i>0){
  if(Math.sign(s.ratePerDay)!==Math.sign(last.ratePerDay)){const r=bisect(rate,lastT,t);extrema.push({...r,type:last.ratePerDay>0?'maximum':'minimum',...phaseAtUtcMs(r.ms)});}
  if((Math.abs(s.ratePerDay)<threshold)!==(Math.abs(last.ratePerDay)<threshold))boundaries.push({...bisect(t=>Math.abs(rate(t))-threshold,lastT,t),entering:Math.abs(s.ratePerDay)<threshold});
 }
 last=s;lastT=t;if(i%44640===0)console.log('minute census',i,'/',rows,iso(t));
}
const final=phaseAtUtcMs(end);
if(Math.sign(final.ratePerDay)!==Math.sign(last.ratePerDay))extrema.push({...bisect(rate,lastT,end),type:last.ratePerDay>0?'maximum':'minimum'});
if((Math.abs(final.ratePerDay)<threshold)!==(Math.abs(last.ratePerDay)<threshold))boundaries.push({...bisect(t=>Math.abs(rate(t))-threshold,lastT,end),entering:Math.abs(final.ratePerDay)<threshold});
assert.equal(extrema.length,25);assert.equal(boundaries.length,50);assert.ok(validation.maxAbsoluteFractionDifference<2e-15);
const taperIntervals=[];for(let i=0;i<boundaries.length;i+=2){const a=boundaries[i],b=boundaries[i+1];assert.ok(a.entering&&!b.entering);taperIntervals.push({startMs:a.ms,endMs:b.ms,startUtc:a.utc,endUtc:b.utc,hours:(b.ms-a.ms)/3600000,rootUtc:extrema[i/2].utc});}
const comparisons=extrema.map((s,i)=>{
 const r=de[i];assert.equal(r.type,s.type);const lo=Math.min(s.ms,r.ms),hi=Math.max(s.ms,r.ms),gainAtDE=compactLeadGain(rate(r.ms));
 const candidates=[lo,hi,(lo+hi)/2].map(ms=>({ms,gain:compactLeadGain(rate(ms)),ratePerDay:rate(ms)})),max=candidates.sort((a,b)=>Math.abs(b.gain)-Math.abs(a.gain))[0];
 return {type:s.type,schlyterUtc:s.utc,schlyterMs:s.ms,schlyterBracketMs:s.bracketMs,de441Utc:r.horizons_utc,de441Ms:r.ms,de441BracketMs:r.bracketMs,
  schlyterMinusDE441Seconds:(s.ms-r.ms)/1000,schlyterFraction:s.fraction,de441Fraction:r.horizons_fraction,
  wrongSignInterval:{startMs:lo,endMs:hi,startUtc:iso(lo),endUtc:iso(hi),durationSeconds:(hi-lo)/1000},gainAtDE441:gainAtDE,maxWrongSignAbsGain:Math.abs(max.gain),maxWrongSignAbsGainUtc:iso(max.ms),maxWrongSignAbsRatePerDay:Math.abs(max.ratePerDay),rootAnalyticSecondPerDay2:s.secondPerDay2};
});
// Neighbouring-time samples below are diagnostics ONLY; never direction inputs.
function fivePoint(t,h){return (coreFraction(t-2*h)-8*coreFraction(t-h)+8*coreFraction(t+h)-coreFraction(t+2*h))*DAY/(12*h);}
const probeTimes=[...Array.from({length:100},(_,i)=>start+(i+.371)*(end-start)/100),...extrema.flatMap(r=>[r.ms-420000,r.ms,r.ms+420000])];
validation.derivativeProbe={samples:probeTimes.length,method:'five-point core fractions; research diagnostic only',stepsSeconds:[60,120],maxAbsoluteRateError60s:0,maxAbsoluteRateError120s:0};
for(const t of probeTimes){const analytic=rate(t);validation.derivativeProbe.maxAbsoluteRateError60s=Math.max(validation.derivativeProbe.maxAbsoluteRateError60s,Math.abs(analytic-fivePoint(t,60000)));validation.derivativeProbe.maxAbsoluteRateError120s=Math.max(validation.derivativeProbe.maxAbsoluteRateError120s,Math.abs(analytic-fivePoint(t,120000)));}
validation.derivativeProbe.binaryJulianDaySteps={stepsSeconds:[84.375,168.75],stepsDays:[1/1024,1/512],maxAbsoluteRateError84_375s:0,maxAbsoluteRateError168_75s:0,reason:'Binary-exact JD day increments avoid unequal effective steps from Julian-day quantization.'};
for(const t of probeTimes){const v=validation.derivativeProbe.binaryJulianDaySteps,analytic=rate(t);v.maxAbsoluteRateError84_375s=Math.max(v.maxAbsoluteRateError84_375s,Math.abs(analytic-fivePoint(t,84375)));v.maxAbsoluteRateError168_75s=Math.max(v.maxAbsoluteRateError168_75s,Math.abs(analytic-fivePoint(t,168750)));}
const stationaryBands=de.map((r,i)=>{const lo=r.ms-420000,hi=r.ms+420000,values=[lo,hi].map(ms=>({utc:iso(ms),ms,ratePerDay:rate(ms),gain:compactLeadGain(rate(ms))}));return {de441Utc:r.horizons_utc,schlyterUtc:extrema[i].utc,startUtc:iso(lo),endUtc:iso(hi),edges:values,maxAbsGain:Math.max(...values.map(v=>Math.abs(v.gain))),maxAbsRatePerDay:Math.max(...values.map(v=>Math.abs(v.ratePerDay))),schlyterRootInside:extrema[i].ms>lo&&extrema[i].ms<hi};});
const totalWrongSignHours=comparisons.reduce((s,r)=>s+r.wrongSignInterval.durationSeconds/3600,0),maxWrong=[...comparisons].sort((a,b)=>b.wrongSignInterval.durationSeconds-a.wrongSignInterval.durationSeconds)[0];
const fractionWorst=goldenMaximum(t=>Math.abs(nativeFraction(t)-phaseAtUtcMs(t).fraction),start+(maxErrorRow-2)*stepMs,start+(maxErrorRow+2)*stepMs),proxyWorst=goldenMaximum(t=>proxy(nativeFraction(t),phaseAtUtcMs(t).fraction),start+(maxProxyRow-2)*stepMs,start+(maxProxyRow+2)*stepMs);
const localMaxima=[];for(let i=1;i<rows-1;i++)if(angleProxy[i]>=angleProxy[i-1]&&angleProxy[i]>angleProxy[i+1])localMaxima.push({row:i,value:angleProxy[i],utc:iso(start+i*stepMs)});
const gridFile='minute-grid.f64.gz';fs.writeFileSync(path.join(here,gridFile),zlib.gzipSync(grid,{level:9}));
const sourcePaths=['src/native/index.html','vendor/real-sky/src/sky-state.mjs','vendor/real-sky/src/astronomy.mjs','vendor/real-sky/src/time-scales.mjs','docs/state-contracts/evidence/r0041-direction-20261130/astronomy/horizons_comparison.json','docs/state-contracts/evidence/r0041-direction-20261130/followup/astronomy/schlyter-analytic.mjs'];
const result={scope:'Research only; regenerated after workspace loss; no product change or acceptance',baseline:'004339e4741a4478c49dc963489f4ad50f3cf20d',researchHead:'b66be7822796b1a10a2e65fb1746246e8ffb9d09',definition:'Analytic derivative of exact eight-Newton-step shipped Schlyter illuminated-fraction model; geometric geocentric spherical disk; no eclipse/light-time/aberration.',year:2026,
 minuteGrid:{...censusBounds,columns:['nativeFraction','schlyterFraction','schlyterRatePerDay'],encoding:'gzip of IEEE754 float64 little-endian row-major, 3 columns, no header; timestamp=startUtcMs+row*stepMs',filename:gridFile,sha256:sha(path.join(here,gridFile)),uncompressedBytes:grid.length,compressedBytes:fs.statSync(path.join(here,gridFile)).size},
 sourceHashes:Object.fromEntries(sourcePaths.map(p=>[p,sha(path.join(root,p))])),validation,extrema,comparisons,
 directionMismatch:{authority:'sign(analytic rate at exact instant), no deadband, no zero-to-waxing fallback; initial 2026 direction +1; alternating 25 nondegenerate roots',publishedMismatchHours:totalWrongSignHours,effectiveMismatchHours:totalWrongSignHours,oppositeSignHours:totalWrongSignHours,zeroDurationHours:0,rootEndpointUncertaintyHours:de.reduce((sum,r)=>sum+(r.bracketMs[1]-r.bracketMs[0])/2/3600000,0)+extrema.reduce((sum,r)=>sum+r.bracketWidthMs/2/3600000,0),meanAbsoluteRootSeconds:totalWrongSignHours*3600/25,widestWrongSignInterval:maxWrong,maxAbsoluteWrongSignGain:Math.max(...comparisons.map(x=>x.maxWrongSignAbsGain)),limit:'Reference sign schedule inferred from retained DE441 extrema; no new continuous DE441 vector census. Point roots have measure zero. Numeric root brackets are not astronomical error bounds.'},
 taper:{formula:'H(x)=1.5*x-.5*x^3 for |x|<1, else sign(x); x=rate/.01 per day',thresholdPerDay:threshold,TDefinition:'strict |rate|<.01 per day; support where gain differs from historical +/-1; roots included',boundaries,intervals:taperIntervals,totalHours:taperIntervals.reduce((s,x)=>s+x.hours,0),fractionOfYear:taperIntervals.reduce((s,x)=>s+x.hours,0)/8760,minuteSampleCount:minuteTCount,minuteSampleHours:minuteTCount/60,minIntervalHours:Math.min(...taperIntervals.map(x=>x.hours)),maxIntervalHours:Math.max(...taperIntervals.map(x=>x.hours))},
 stationarySevenMinuteBands:{definition:'DE441 root midpoint +/-7 min; not a physical confidence interval or production deadband',allSchlyterRootsInside:stationaryBands.every(x=>x.schlyterRootInside),maxAbsGain:Math.max(...stationaryBands.map(x=>x.maxAbsGain)),maxAbsRatePerDay:Math.max(...stationaryBands.map(x=>x.maxAbsRatePerDay)),bands:stationaryBands,conclusion:'Compact cubic gain is exactly zero only at its model rate zero. A +/-7-minute stationary zero-LEAD guarantee requires an explicit flat band. This does not prove pixel or cache-history identity.'},
 nativeVsSchlyter:{sampleCount:rows,gridStepSeconds:60,fractionSignedNativeMinusSchlyter:percentiles(signedFractionError),fractionAbsoluteDifference:percentiles(fractionError),terminatorProxyPixelsAtD104:percentiles(angleProxy),proxyDefinition:'D/2 * |acos(2*fNative-1)-acos(2*fSchlyter-1)|, D=104. Angular-displacement proxy only, not rendered pixel distance.',largestFractionDifferenceMinute:{row:maxErrorRow,utc:iso(start+maxErrorRow*stepMs),value:fractionError[maxErrorRow]},largestProxyMinute:{row:maxProxyRow,utc:iso(start+maxProxyRow*stepMs),value:angleProxy[maxProxyRow]},refinedLargestFractionDifference:fractionWorst,refinedLargestTerminatorProxy:proxyWorst,largestProxyLocalMaxima:localMaxima.sort((a,b)=>b.value-a.value).slice(0,10)},
 numericalLimits:['Minute census is not a formal completeness proof; all located sign crossings and taper boundaries are refined analytically to <0.5 ms brackets.','Core Julian-day quantization is about 40 microseconds at these epochs. Analytic rates differentiate the underlying real-arithmetic program, not a literal floating-point staircase.','Quantiles are empirical exact-minute-grid distributions, with linear rank interpolation; extrema refinements are local within +/-2 minutes of the worst grid point, not formal global bounds.','Native Date truncates fractional milliseconds. The 104 px expression is a terminator-angle proxy and cannot qualify visual fidelity.'],
 codeBytes:{schlyterAnalyticAdapter:fs.statSync(path.join(here,'schlyter-analytic.mjs')).size,schlyterAnalyticAdapterGzip:zlib.gzipSync(fs.readFileSync(path.join(here,'schlyter-analytic.mjs')),{level:9}).length,optionalNewEphemerisPayload:0}};
fs.writeFileSync(path.join(here,'schlyter-results.json'),JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({validation:result.validation,directionMismatch:result.directionMismatch,taper:{hours:result.taper.totalHours,minHours:result.taper.minIntervalHours,maxHours:result.taper.maxIntervalHours},nativeVsSchlyter:result.nativeVsSchlyter,codeBytes:result.codeBytes},null,2));
