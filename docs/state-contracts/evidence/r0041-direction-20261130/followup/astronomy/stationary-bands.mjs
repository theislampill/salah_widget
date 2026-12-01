// Research-only exact-rate stationary-band and illustrative flat-band support.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {phaseAtUtcMs,compactLeadGain} from './schlyter-analytic.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),r=JSON.parse(fs.readFileSync(path.join(here,'schlyter-results.json'))),flat=.00028,margin=420000;
const rate=t=>phaseAtUtcMs(t).ratePerDay,iso=t=>new Date(t).toISOString();
function root(fn,lo,hi){const sign=Math.sign(fn(lo));if(sign===Math.sign(fn(hi)))throw new Error('unbracketed');while(hi-lo>.5){const mid=(lo+hi)/2;if(Math.sign(fn(mid))===sign)lo=mid;else hi=mid;}return {ms:(lo+hi)/2,bracketMs:[lo,hi]};}
const band=(lo,hi)=>{const edges=[lo,hi].map(ms=>({ms,utc:iso(ms),ratePerDay:rate(ms),gain:compactLeadGain(rate(ms))}));return {startMs:lo,endMs:hi,startUtc:iso(lo),endUtc:iso(hi),edges,maxAbsRatePerDay:Math.max(...edges.map(e=>Math.abs(e.ratePerDay))),maxAbsGain:Math.max(...edges.map(e=>Math.abs(e.gain)))};};
const modelBands=r.extrema.map(e=>({...band(e.ms-margin,e.ms+margin),rootUtc:e.utc}));
const oracleBands=r.comparisons.map(e=>({...band(e.de441BracketMs[0]-margin,e.de441BracketMs[1]+margin),rootUtc:e.de441Utc}));
const intervals=r.extrema.map(e=>{const a=root(t=>Math.abs(rate(t))-flat,e.ms-10800000,e.ms),b=root(t=>Math.abs(rate(t))-flat,e.ms,e.ms+10800000);return {rootUtc:e.utc,startMs:a.ms,endMs:b.ms,startUtc:iso(a.ms),endUtc:iso(b.ms),hours:(b.ms-a.ms)/3600000,bracketsMs:[a.bracketMs,b.bracketMs]};});
const result={scope:'Research only; all-2026 numerical support refinement, no adoption or universal astronomical bound',
 compactCubic:{formula:'H(x)=1.5*x-.5*x^3 for |x|<1 else sign(x), x=rate/.01/day',zeroOnlyAtRateZero:true,modelSevenMinuteBands:{bands:modelBands,maxAbsGain:Math.max(...modelBands.map(x=>x.maxAbsGain))},oracleBracketExpandedSevenMinuteBands:{bands:oracleBands,maxAbsGain:Math.max(...oracleBands.map(x=>x.maxAbsGain)),maxAbsRatePerDay:Math.max(...oracleBands.map(x=>x.maxAbsRatePerDay))}},
 illustrativeFlatAlternative:{thresholdPerDay:flat,formula:'0 for |rate|<=b; sign(rate)*(3*u^2-2*u^3) for b<|rate|<.01, u=(|rate|-b)/(.01-b); sign(rate) outside',C1Joins:true,intervals,totalZeroHours:intervals.reduce((s,x)=>s+x.hours,0),minZeroMinutes:Math.min(...intervals.map(x=>x.hours*60)),maxZeroMinutes:Math.max(...intervals.map(x=>x.hours*60)),coversAllOracleExpandedBands:oracleBands.every((b,i)=>intervals[i].startMs<=b.startMs&&intervals[i].endMs>=b.endMs)},
 limits:['Band maxima use the two endpoints in these near-turn intervals; analytic curvature retains one sign at minute checks and endpoints, not a global interval-arithmetic proof.','A zero requested lead does not establish equal fractions, held records, cache histories or rendered pixels.','No neighboring-time difference enters authority; all roots use the analytic exact-time rate.']};
for(const b of [...modelBands,...oracleBands]){const sign=Math.sign(phaseAtUtcMs(b.startMs).secondPerDay2);for(let ms=b.startMs;ms<=b.endMs;ms+=60000)if(Math.sign(phaseAtUtcMs(ms).secondPerDay2)!==sign)throw new Error('Nonmonotone band rate');if(Math.sign(phaseAtUtcMs(b.endMs).secondPerDay2)!==sign)throw new Error('Nonmonotone endpoint');}
fs.writeFileSync(path.join(here,'stationary-bands.json'),JSON.stringify(result,null,2)+'\n');
fs.writeFileSync(path.join(here,'schlyter-extrema.csv'),'type,utc,utc_ms,fraction,rate_per_day,second_per_day2,root_bracket_width_ms\n'+r.extrema.map(e=>[e.type,e.utc,e.ms,e.fraction,e.ratePerDay,e.secondPerDay2,e.bracketWidthMs].join(',')).join('\n')+'\n');
console.log(JSON.stringify({modelBandMaxGain:result.compactCubic.modelSevenMinuteBands.maxAbsGain,oracleBandMaxGain:result.compactCubic.oracleBracketExpandedSevenMinuteBands.maxAbsGain,flat:result.illustrativeFlatAlternative},null,2));
