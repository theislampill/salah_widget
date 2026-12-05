import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import h from './renderer-harness.cjs';
import replay from '../../cache/replay.cjs';
import {phaseAtUtcMs} from '../astronomy/schlyter-analytic.mjs';
const here=path.dirname(fileURLToPath(import.meta.url));
const utc='2026-12-24T01:54:26.101Z',ms=Date.parse(utc),n=replay.eph.snapshot(new Date(ms)),sch=phaseAtUtcMs(ms);
const mainSignal=n.phaseDirection===1||n.phaseDirection===-1?n.phaseDirection:n.waxing?1:-1;
const oracleRoot=Date.parse('2026-12-24T01:53:14.494Z'),seriesRoot=Date.parse('2026-12-24T01:53:23.909Z'),oracleSign=-1;
if(mainSignal!==oracleSign||sch.direction!==1||ms-oracleRoot<=60000||ms-seriesRoot<=60000)throw Error('Counterexample astronomical scope changed');
const rows=[];let witness=null;
for(const D of [104,208]){
  const main=h.render(n.fraction,n.waxing,mainSignal,{D}),candidate=h.render(n.fraction,n.waxing,sch.direction,{D});
  for(const shift of [[0,0],[.5,.5]]){
    const geometry=h.geometry(D,shift),before=h.project(main,geometry),after=h.project(candidate,geometry),metric=h.difference(before,after);
    const row={D,DPR:D/104,CSSImageRectangle:104,Dmax:D,shiftDevicePixels:shift,mainTarget:main.result.scene,candidateTarget:candidate.result.scene,
      conservativeDisplacementPx:D/2*Math.abs(main.targetAlpha-candidate.targetAlpha),...metric};rows.push(row);
    if(!witness||D===104&&witness.row.D!==104||D===witness.row.D&&(row.maxCode>witness.row.maxCode||row.maxCode===witness.row.maxCode&&row.changedPixels>witness.row.changedPixels))witness={row,before,after};
  }
}
if(!rows.every(r=>r.changedPixels>0))throw Error('Expected direct pixel counterexample absent');
const png='no-taper-oracle-counterexample.png',gap=8,pad=8,frames=[witness.before,witness.after,h.differenceFrame(witness.before,witness.after,16)];
const width=frames[0].width*3+gap*2+pad*2,height=frames[0].height+pad*2,rgba=new Uint8ClampedArray(width*height*4);
for(let i=0;i<rgba.length;i+=4){rgba[i]=4;rgba[i+1]=8;rgba[i+2]=16;rgba[i+3]=255;}
for(let j=0;j<frames.length;j++){
  const frame=frames[j],offsetX=pad+j*(frame.width+gap);
  for(let y=0;y<frame.height;y++)for(let x=0;x<frame.width;x++){
    const src=4*(y*frame.width+x),dst=4*((y+pad)*width+x+offsetX);
    if(frame.rgba[src+3])for(let k=0;k<4;k++)rgba[dst+k]=frame.rgba[src+k];
  }
}
h.writePng(path.join(here,png),{rgba,width,height});
const output={evidenceClass:'direct fresh-scene comparison of unchanged main fulllead versus Schlyter fulllead using healthy shipped compact initial V5; fixed controlled localpatch, not browser or cached history',
  utc,reference:{definition:'geometric geocentric fraction maximum; direction negative after root',de441Root:new Date(oracleRoot).toISOString(),seriesRoot:new Date(seriesRoot).toISOString(),secondsAfterDe441Root:(ms-oracleRoot)/1000,secondsAfterSeriesRoot:(ms-seriesRoot)/1000,oracleDirection:oracleSign,referenceAllowanceSeconds:60},
  nativeCapture:n,mainEffectiveSignal:mainSignal,schlyterAtInstant:sch,candidateFullSignal:sch.direction,
  insideWrongMainDirectionDomain:false,scopeConclusion:'Main and the reference direction are both -1 outside the retained 60s bands; Schlyter is +1. Therefore a Schlyter fulllead candidate changes fresh healthy initial pixels outside a W_DE-only exception.',
  composition:{up:1,opacity:1,gasCodes:[4,8,16],direct:[0,0,0],cloud:[0,0,0,0],exposure:12},provenance:h.provenance,
  png:{path:png,panelsLeftToRight:['Main full lead (-1)','Schlyter full lead (+1)','Absolute RGB difference times16'],geometry:witness.row,scale:'raw D104 devicepixels at DPR1, ordinary size'},rows};
fs.writeFileSync(path.join(here,'no-taper-oracle-counterexample.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({utc,mainSignal,schlyterSignal:sch.direction,rows:rows.map(r=>({D:r.D,shift:r.shiftDevicePixels,maxCode:r.maxCode,changedPixels:r.changedPixels,moreThanOnePixels:r.moreThanOnePixels})),png},null,2));
