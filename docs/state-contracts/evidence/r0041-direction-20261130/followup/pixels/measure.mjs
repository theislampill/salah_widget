import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import h from './renderer-harness.cjs';
import replay from '../../cache/replay.cjs';
import {phaseAtUtcMs,compactLeadGain} from '../astronomy/schlyter-analytic.mjs';
const here=path.dirname(fileURLToPath(import.meta.url)),section=process.argv[2]??'flip';
const astronomyFile=path.join(here,'../astronomy/schlyter-results.json');
const astronomyText=fs.readFileSync(astronomyFile,'utf8'),astronomy=JSON.parse(astronomyText);
const csv=fs.readFileSync(path.join(here,'../../astronomy/extrema_2026.csv'),'utf8').trim().split('\n').map(s=>s.split(','));
const references=csv.slice(1).map(r=>({type:r[0],seriesMs:Date.parse(r[1]),de441Ms:Date.parse(r[4])}));
const alpha=f=>Math.acos(Math.max(-1,Math.min(1,2*f-1)));
const stamp=ms=>new Date(ms).toISOString();
const nativeAt=ms=>{const s=replay.eph.snapshot(new Date(ms));return {...s,effectiveSignal:s.phaseDirection===1||s.phaseDirection===-1?s.phaseDirection:s.waxing?1:-1};};
const rows=[],images={},began=performance.now();
const common={evidenceClass:'unchanged shipped compact initial-v5 renderer plus exact local projection, lunar join and native output encoder; fixed stated backgrounds; NOT browser/card or converged terrain',
  section,provenance:h.provenance,astronomyInputSha256:h.hash(astronomyText),
  composition:{up:1,opacity:1,gasCodes:[4,8,16],direct:[0,0,0],cloud:[0,0,0,0],exposure:12},
  geometry:section==='head'?'Actual nativeHeadMoonGeometry with fixed card325x530, source position/scale rounding and DPR1/2; per-row D/Dmax/growth/anisotropic dimensions retained':'104 CSS-pixel square mphoto viewport at DPR1/2; D104/D208; Dmax=D; native .96 nominal body factor; sampled fractional device placements; extra actual head geometry separately',
  fullCardPixelHours:'UNVERIFIED',fullTerrainPixelMaximum:'UNVERIFIED',globalAnnualPixelMaximum:'UNVERIFIED'};
function record(meta,a,b,geometry,composition={}){
  const pa=h.project(a,geometry,composition),pb=h.project(b,geometry,composition),metric=h.difference(pa,pb);
  const row={...meta,width:pa.width,height:pa.height,composition:pa.composition,alphaBefore:a.targetAlpha,alphaAfter:b.targetAlpha,
    conservativeDisplacementPx:meta.D/2*Math.abs(a.targetAlpha-b.targetAlpha),
    nominalSmoothTerminatorDisplacementPx:.96*meta.D/2*Math.abs(Math.cos(a.targetAlpha)-Math.cos(b.targetAlpha)),...metric};
  rows.push(row);
  const key=meta.comparison+'-D'+meta.D;
  if(!images[key]||metric.maxCode>images[key].row.maxCode||metric.maxCode===images[key].row.maxCode&&metric.changedPixels>images[key].row.changedPixels){images[key]={row,a:pa,b:pb};}
  return row;
}
function pair(meta,f0,f1,wax,g0,g1,{placements=[[0,0]],ups=[1]}={}){
  for(const D of [104,208]){
    const a=h.render(f0,wax,g0,{D}),b=h.render(f1,wax,g1,{D});
    for(const shift of placements)for(const up of ups)record({...meta,D,DPR:D/104,shift,fractionBefore:f0,fractionAfter:f1,waxing:wax,signalBefore:g0,signalAfter:g1},a,b,h.geometry(D,shift),{up});
  }
}
if(section==='flip'){
  for(let i=0;i<astronomy.extrema.length;i++){
    const r=astronomy.extrema[i],ms=Math.round(r.ms),n=nativeAt(ms),s=phaseAtUtcMs(ms),before=r.type==='maximum'?1:-1;
    for(const [fractionSource,f] of [['native',n.fraction],['coherent-Schlyter',s.fraction]])pair({comparison:'no-taper-sign-switch',index:i,utc:stamp(ms),type:r.type,fractionSource},f,f,n.waxing,before,-before,{placements:[[0,0],[.5,.5]],ups:[1,0]});
    if(i%5===0)console.log(JSON.stringify({section,completedTurns:i+1,elapsedSeconds:(performance.now()-began)/1000}));
  }
}else if(section==='residual'){
  for(let i=0;i<astronomy.extrema.length;i++){
    const r=astronomy.extrema[i],ref=references[i];
    for(const intervalFraction of [.25,.5,.75]){
      const ms=Math.round(r.ms+(ref.de441Ms-r.ms)*intervalFraction),n=nativeAt(ms),s=phaseAtUtcMs(ms),gain=compactLeadGain(s.ratePerDay,.01),oracleSign=(ms<ref.de441Ms?1:-1)*(r.type==='maximum'?1:-1);
      if(oracleSign===Math.sign(s.ratePerDay))throw Error('Expected root-disagreement sample');
      for(const [fractionSource,f] of [['native',n.fraction],['coherent-Schlyter',s.fraction]])pair({comparison:'wrong-sign-taper-vs-zero',index:i,utc:stamp(ms),type:r.type,fractionSource,intervalFraction,schlyterRoot:stamp(r.ms),de441Root:stamp(ref.de441Ms),ratePerDay:s.ratePerDay,oracleSign,outsideSeries60SecondBand:Math.abs(ms-ref.seriesMs)>60000},f,f,n.waxing,gain,0,{placements:[[0,0],[.5,.5]],ups:[1]});
    }
    if(i%5===0)console.log(JSON.stringify({section,completedTurns:i+1,elapsedSeconds:(performance.now()-began)/1000}));
  }
}else if(section==='taper'){
  for(let i=0;i<astronomy.taper.intervals.length;i++){
    const interval=astronomy.taper.intervals[i],root=astronomy.extrema[i];
    const times=new Set(Array.from({length:13},(_,j)=>Math.round(interval.startMs+(interval.endMs-interval.startMs)*j/12)));
    times.add(Math.round(root.ms));
    for(const ms of [...times].sort((a,b)=>a-b)){
      const n=nativeAt(ms),s=phaseAtUtcMs(ms),gain=compactLeadGain(s.ratePerDay,.01);
      pair({comparison:'main-vs-mixed-taper',index:i,utc:stamp(ms),fractionSource:'native',mainPublishedDirection:n.phaseDirection,mainEffectiveSignal:n.effectiveSignal,ratePerDay:s.ratePerDay,insideT:Math.abs(s.ratePerDay)<.01},n.fraction,n.fraction,n.waxing,n.effectiveSignal,gain);
    }
    if(i%5===0)console.log(JSON.stringify({section,completedIntervals:i+1,elapsedSeconds:(performance.now()-began)/1000}));
  }
}else if(section==='authority'){
  const times=new Map();
  for(const r of astronomy.nativeVsSchlyter.largestProxyLocalMaxima)times.set(Date.parse(r.utc),'annual minute-grid local phase-angle-gap maximum');
  for(let month=0;month<12;month++)times.set(Date.UTC(2026,month,8,12),'monthly fixed UTC sample');
  times.set(Date.parse('2026-07-09T03:06:00Z'),'annual minute-grid fraction-gap maximum');
  for(let i=0;i<astronomy.extrema.length;i++)times.set(Math.round(astronomy.extrema[i].ms),'Schlyter turn');
  for(const [ms,selection] of [...times].sort((a,b)=>a[0]-b[0])){
    const n=nativeAt(ms),s=phaseAtUtcMs(ms),gain=compactLeadGain(s.ratePerDay,.01);
    pair({comparison:'mixed-vs-coherent-fraction',utc:stamp(ms),selection,fractionSource:'native to coherent-Schlyter',ratePerDay:s.ratePerDay,rawFractionGap:s.fraction-n.fraction,rawPhaseAngleGap:alpha(s.fraction)-alpha(n.fraction)},n.fraction,s.fraction,n.waxing,gain,gain,{placements:[[0,0],[.5,.5]],ups:[1,0]});
  }
}else if(section==='head'){
  const picks=[0,2,4,10,18,22,24];
  for(const i of picks){const r=astronomy.extrema[i],ms=Math.round(r.ms),n=nativeAt(ms),s=phaseAtUtcMs(ms);
    const moon=replay.eph.nativeLunarSnapshot(new Date(ms),24.47,39.61,{});
    for(const dpr of [1,2])for(const up of [0,1]){
      const syntheticGeometryMoon={...moon,up,scale:1.11+.02*up};
      const g=h.geometryFromHead(syntheticGeometryMoon,dpr),D=g.phaseDiameter,Dmax=g.maximumPhaseDiameter;
      const a=h.render(n.fraction,n.waxing,-1,{D,Dmax}),b=h.render(n.fraction,n.waxing,1,{D,Dmax});
      record({comparison:'head-no-taper-sign-switch',utc:stamp(ms),index:i,D,Dmax,DPR:dpr,fractionSource:'native',up,headGeometry:g,geometryMoon:syntheticGeometryMoon},a,b,g,{up});
    }
  }
}else if(section==='control'){
  for(const f of [.0001,.08,.5,.92,.9996])for(const D of [104,208]){
    const a=h.render(f,true,.35,{D}),b=h.render(f,true,.35,{D});
    const row=record({comparison:'repeated-identical-render',fraction:f,D},a,b,h.geometry(D));if(row.changedPixels||row.alphaChanges)throw Error('Non-deterministic repeat');
  }
}else throw Error('Unknown section '+section);
const groups={};
for(const row of rows){const key=[row.comparison,row.fractionSource??'',row.D,row.composition.up].join('|');
  const g=groups[key]??={comparisons:0,comparisonsWithChanges:0,comparisonsOverOneCode:0,maxCode:0,maxChangedPixels:0,maxRow:null};
  g.comparisons++;g.comparisonsWithChanges+=row.changedPixels>0;g.comparisonsOverOneCode+=row.maxCode>1;
  g.maxChangedPixels=Math.max(g.maxChangedPixels,row.changedPixels);
  if(!g.maxRow||row.maxCode>g.maxCode||row.maxCode===g.maxCode&&row.changedPixels>g.maxRow.changedPixels){g.maxCode=row.maxCode;g.maxRow=row;}
}
const artifacts=[];
for(const [key,w] of Object.entries(images)){
  const safe=key.replaceAll(/[^a-zA-Z0-9-]/g,'-');
  for(const [suffix,frame] of [['before',w.a],['after',w.b],['difference-x16',h.differenceFrame(w.a,w.b,16)]]){const name=section+'-'+safe+'-'+suffix+'.png';h.writePng(path.join(here,name),frame);artifacts.push({path:name,...(suffix==='before'?{row:w.row}:{})});}
}
const output={...common,elapsedSeconds:(performance.now()-began)/1000,summary:groups,artifacts,rows};
fs.writeFileSync(path.join(here,section+'-results.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({section,comparisons:rows.length,elapsedSeconds:output.elapsedSeconds,summary:Object.fromEntries(Object.entries(groups).map(([k,g])=>[k,{...g,maxRow:{utc:g.maxRow?.utc,maxCode:g.maxRow?.maxCode,changedPixels:g.maxRow?.changedPixels,shift:g.maxRow?.shift,up:g.maxRow?.composition.up,outsideSeries60SecondBand:g.maxRow?.outsideSeries60SecondBand}}]))},null,2));
