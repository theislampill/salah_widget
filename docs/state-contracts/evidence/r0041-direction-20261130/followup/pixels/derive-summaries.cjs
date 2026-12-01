'use strict';
const fs=require('node:fs'),path=require('node:path');
const h=require('./renderer-harness.cjs');
const {eph}=require('../../cache/replay.cjs');
const save=(name,value)=>fs.writeFileSync(path.join(__dirname,name),JSON.stringify(value,null,2)+'\n');
const head=[];
for(const dpr of [1,2])for(const up of [0,.25,.5,.75,1]){
  const scale=1.11+.02*up,moon={valid:true,x:268,y:55+3*up,up,scale},g=h.geometryFromHead(moon,dpr),D=g.phaseDiameter,Dmax=g.maximumPhaseDiameter;
  head.push({dpr,up,rawScale:scale,roundedScale:Number(scale.toFixed(3)),geometry:g,fullFlipUpperBoundDevice:2*h.B*D/Dmax*(1-1e-9),fullFlipUpperBoundCSS:2*h.B*D/Dmax*(1-1e-9)/dpr,leadAmplitudeRadians:2*h.B/Dmax*(1-1e-9),stationaryBucketRadians:h.api.phaseQuantum(D)});
}
save('geometry-results.json',{source:h.provenance.modules,formula:'2B*D/Dmax*(1-1e-9); angular separation 4B/Dmax*(1-1e-9); unclipped opposite full leads',B:h.B,scope:'source geometry only; before material/raster; D bounds image rectangle; nominal sphere .96 of image',head,fixture:[104,208].flatMap(D=>[1,1.13/1.11].map(r=>({D,DPR:D/104,growthRatio:r,Dmax:Math.ceil(D*r),fullFlipUpperBoundDevice:2*h.B*D/Math.ceil(D*r)*(1-1e-9),fullFlipUpperBoundCSS:2*h.B*D/Math.ceil(D*r)*(1-1e-9)/(D/104),angularSeparation:4*h.B/Math.ceil(D*r)*(1-1e-9),stationaryBucketRadians:h.api.phaseQuantum(D)})))});
const residual=JSON.parse(fs.readFileSync(path.join(__dirname,'residual-results.json')));
let all=0,changed=0,outside=0,outsideChanged=0;const witnesses=[];
for(const r of residual.rows){
  const s=eph.snapshot(new Date(r.utc)),sig=s.phaseDirection===1||s.phaseDirection===-1?s.phaseDirection:s.waxing?1:-1;
  if(sig===r.oracleSign){all++;changed+=r.changedPixels>0;if(r.outsideSeries60SecondBand){outside++;outsideChanged+=r.changedPixels>0;if(r.changedPixels)witnesses.push({...r,mainEffectiveSignal:sig});}}
}
witnesses.sort((a,b)=>b.maxCode-a.maxCode||b.changedPixels-a.changedPixels);
save('residual-scope.json',{comparisonsMainAlreadyCorrect:all,ofWhichChanged:changed,comparisonsMainCorrectOutsideSeries60s:outside,ofWhichChangedOutsideSeries60s:outsideChanged,witnesses:witnesses.slice(0,12)});
const sections=['flip','taper','authority','residual','head','control'],summary={};
for(const section of sections){
  const data=JSON.parse(fs.readFileSync(path.join(__dirname,section+'-results.json')));
  summary[section]={comparisons:data.rows.length,groups:Object.fromEntries(Object.entries(data.summary).map(([key,g])=>[key,{comparisons:g.comparisons,comparisonsWithChanges:g.comparisonsWithChanges,comparisonsOverOneCode:g.comparisonsOverOneCode,maxCode:g.maxCode,witness:g.maxRow}]))};
}
save('summary.json',{evidenceClass:'controlled exact healthy compact initial V5 localpatch comparisons; maxima only in declared matrices',source:h.provenance,annualCardPixelHours:'UNVERIFIED',globalAnnualPixelMaximum:'UNVERIFIED',actualCachedRefinedPixelHistory:'UNVERIFIED',sections:summary});
console.log(JSON.stringify({sections:sections.length,comparisons:sections.reduce((n,s)=>n+summary[s].comparisons,0),residualMainCorrectOutsideBandChanged:outsideChanged}));
