// Research only: evaluate the pinned product functions; do not replace them.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {fileURLToPath, pathToFileURL} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const root=path.resolve(here,'../../../../..');
const html=fs.readFileSync(path.join(root,'src/native/index.html'),'utf8');
const a=html.indexOf('const _RAD=Math.PI/180'),b=html.indexOf('// Galactic centre',a);
const d0=html.indexOf('let _moonDirMemo='),d1=html.indexOf('\n}\n',html.indexOf('function nativeLunarPhaseDirection('))+3;
assert.ok(a>=0&&b>a&&d0>=0&&d1>d0);
const context=vm.createContext({Math,Date,SIM:{},lat:24.47,lon:39.61,moonSky:{}});
vm.runInContext(html.slice(a,b)+'\n'+html.slice(d0,d1)+`
this.nativeFraction=t=>moonIllum(new Date(t)).fraction;
this.nativeState=t=>{const v=moonIllum(new Date(t));moonSky={frac:v.fraction,waxing:v.waxing,_epochMin:Math.floor(t/60000)};const d=nativeLunarPhaseDirection().phaseDirection;return {...v,d,effective:(d===1||d===-1)?d:(v.waxing?1:-1)};};`,context);
const {physicalSkyState}=await import(pathToFileURL(path.join(root,'vendor/real-sky/src/sky-state.mjs')));
const native=context.nativeFraction;
const sky=t=>physicalSkyState({utcMs:t,latDeg:0,lonDeg:0,heightM:0}).moon.illuminatedFraction;
const start=Date.parse('2026-01-01T00:00:00Z'),end=Date.parse('2027-01-01T00:00:00Z');
const useJpl=process.argv.includes('--jpl');
const series=JSON.parse(fs.readFileSync(path.join(here,'../astronomy/series_results.json'),'utf8'));
const jpl=useJpl?JSON.parse(fs.readFileSync(path.join(here,'../astronomy/horizons_comparison.json'),'utf8')):null;
const reference=useJpl?{model:'JPL DE441 geometric vectors, independently bracketed extrema',extrema:jpl.extrema.map(x=>({type:x.type,utc:x.horizons_utc,jd_utc:x.horizons_jd_utc,fraction:x.horizons_fraction}))}:series;
const roots=reference.extrema.map(x=>({...x,ms:(x.jd_utc-2440587.5)*86400000}));
assert.equal(roots.length,25);
assert.equal(roots[0].type,'maximum','the initial waxing sign is specific to this 2026 census');
// Five-point finite differences are used only to audit the EXISTING models,
// never as the proposed production direction function or independent oracle.
const deriv=(f,t,h=60000)=>(f(t-2*h)-8*f(t-h)+8*f(t+h)-f(t+2*h))/(12*h);
function extrema(f,h){
 const out=[];let left=start,dl=deriv(f,left,h);
 for(let right=start+21600000;right<=end;right+=21600000){
  const dr=deriv(f,right,h);
  if(Math.sign(dr)!==Math.sign(dl)){
   let lo=left,hi=right,sign=Math.sign(dl);
   while(hi-lo>.02){const m=(lo+hi)/2;if(Math.sign(deriv(f,m,h))===sign)lo=m;else hi=m;}
   const ms=(lo+hi)/2;out.push({ms,utc:new Date(ms).toISOString(),type:dl>0?'maximum':'minimum',fraction:f(ms),bracketMs:hi-lo});
  }
  left=right;dl=dr;
 }
 return out;
}
const nroots=extrema(native,60000),sroots=extrema(sky,60000),ncheck=extrema(native,120000),scheck=extrema(sky,120000);
assert.equal(nroots.length,25);assert.equal(sroots.length,25);
const comparisons=roots.map((r,i)=>{
 assert.equal(r.type,nroots[i].type);assert.equal(r.type,sroots[i].type);
 return {type:r.type,referenceUtc:r.utc,nativeUtc:nroots[i].utc,nativeMinusReferenceMinutes:(nroots[i].ms-r.ms)/60000,skyUtc:sroots[i].utc,skyMinusReferenceMinutes:(sroots[i].ms-r.ms)/60000,nativeFraction:nroots[i].fraction,skyFraction:sroots[i].fraction,referenceFraction:r.fraction};
});
const bands=[0,1,5,15,30,60];
const counters=Object.fromEntries(bands.map(x=>[x,{publishedMismatchMs:0,effectiveMismatchMs:0,publishedOppositeMs:0,publishedZeroMs:0,excludedMs:0}]));
const runLists={published:[],effective:[]};
const addRun=(list,lo,hi,detail)=>{const last=list.at(-1);if(last&&last.endMs===lo&&last.direction===detail.direction&&last.reference===detail.reference)last.endMs=hi;else list.push({startMs:lo,endMs:hi,...detail});};
let index=0;
for(let t=start;t<end;t+=60000){
 while(index<roots.length&&roots[index].ms<=t)index++;
 const state=context.nativeState(t);
 const edges=[t,t+60000];
 // Split every minute at reference roots and all uncertainty-band boundaries.
 for(let k=Math.max(0,index-1);k<Math.min(roots.length,index+2);k++)for(const w of bands){
  for(const p of [roots[k].ms-w*60000,roots[k].ms+w*60000])if(p>t&&p<t+60000)edges.push(p);
 }
 edges.sort((a,b)=>a-b);
 for(let j=0;j<edges.length-1;j++){
  const lo=edges[j],hi=edges[j+1];if(hi===lo)continue;const mid=(lo+hi)/2;
  let rindex=index;while(rindex<roots.length&&roots[rindex].ms<mid)rindex++;
  const ref=rindex===0?1:(roots[rindex-1].type==='maximum'?-1:1);
  let nearest=Infinity;for(let k=Math.max(0,rindex-1);k<Math.min(roots.length,rindex+1);k++)nearest=Math.min(nearest,Math.abs(mid-roots[k].ms));
  for(const w of bands){const c=counters[w];if(nearest<w*60000){c.excludedMs+=hi-lo;continue;}if(state.d!==ref)c.publishedMismatchMs+=hi-lo;if(state.effective!==ref)c.effectiveMismatchMs+=hi-lo;if(state.d===-ref)c.publishedOppositeMs+=hi-lo;if(state.d===0)c.publishedZeroMs+=hi-lo;}
  if(state.d!==ref)addRun(runLists.published,lo,hi,{direction:state.d,reference:ref});
  if(state.effective!==ref)addRun(runLists.effective,lo,hi,{direction:state.effective,reference:ref});
 }
}
for(const list of Object.values(runLists))for(const r of list){r.startUtc=new Date(r.startMs).toISOString();r.endUtc=new Date(r.endMs).toISOString();r.minutes=(r.endMs-r.startMs)/60000;}
const summary=Object.fromEntries(Object.entries(counters).map(([k,v])=>[k,Object.fromEntries(Object.entries(v).map(([n,x])=>[n.replace(/Ms$/,'Hours'),x/3600000]))]));
const stats=key=>{const v=comparisons.map(r=>Math.abs(r[key]));return {meanAbsoluteMinutes:v.reduce((a,b)=>a+b,0)/v.length,maxAbsoluteMinutes:Math.max(...v),sumAbsoluteHours:v.reduce((a,b)=>a+b,0)/60};};
const witness=['2026-02-01T20:30:37Z','2026-02-01T22:30:00Z','2026-02-01T23:13:00Z'].map(iso=>{const t=Date.parse(iso);return {utc:iso,...context.nativeState(t),nativeDerivativePerDay:deriv(native,t)*86400000,skyFraction:sky(t),skyDerivativePerDay:deriv(sky,t)*86400000};});
const output={baseline:'004339e4741a4478c49dc963489f4ad50f3cf20d',sourceSha256:crypto.createHash('sha256').update(html).digest('hex'),referenceModel:reference.model,year:2026,method:'Actual source minute-held published direction and effective lead; exact integration by splitting minutes at reference extrema and named symmetric exclusion-band boundaries. Geometry/chi refreshed on exact UTC minute edges. No browser or pixel evidence.',durationHours:(end-start)/3600000,minuteBins:(end-start)/60000,numericalLimits:'Finite-difference root bisection width is not an accuracy guarantee: native Date truncates input milliseconds. Report bundled extrema only to seconds; exclusion widths are sensitivity bands, not independently proven physical uncertainty.',rootNumericalStepSensitivitySeconds:{native:Math.max(...nroots.map((x,i)=>Math.abs(x.ms-ncheck[i].ms)))/1000,sky:Math.max(...sroots.map((x,i)=>Math.abs(x.ms-scheck[i].ms)))/1000},statistics:{native:stats('nativeMinusReferenceMinutes'),sky:stats('skyMinusReferenceMinutes')},uncertaintyBandHalfWidthMinutes:summary,witness,comparisons,disagreementIntervals:runLists};
fs.writeFileSync(path.join(here,useJpl?'comparison-de441.json':'comparison.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({statistics:output.statistics,bands:summary,witness,rootNumericalStepSensitivitySeconds:output.rootNumericalStepSensitivitySeconds},null,2));
