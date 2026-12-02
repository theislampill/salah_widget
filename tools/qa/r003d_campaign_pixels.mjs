// Compositor diagnostics on PNG RGB. Each pair has identical geometry, glass state
// and crop. Reference construction is an exploratory nuisance-trend estimate.
import {evaluateFrame} from './r003d_metrics.mjs';

export function presentedRegion(baseline,candidate,dpr){
  const {width,height}=baseline;
  if(width!==candidate.width||height!==candidate.height||!(dpr>0))throw Error('unpaired screenshot region');
  const radius=Math.round(8*dpr),ideal=new Float64Array(width*height*3);
  // Fit a line to E0 vs horizontal position on each row, evaluated at this pixel.
  // Per-row fitting avoids averaging across the horizontal boundaries of the glass.
  for(let y=0;y<height;y++)for(let c=0;c<3;c++){
    const sums=new Float64Array(width+1),weighted=new Float64Array(width+1);
    for(let x=0;x<width;x++){
      const val=baseline.data[(y*width+x)*4+c];
      sums[x+1]=sums[x]+val;weighted[x+1]=weighted[x]+x*val;
    }
    for(let x=0;x<width;x++){
      const left=Math.max(0,x-radius),right=Math.min(width,x+radius+1),n=right-left;
      const center=(left+right-1)/2,sy=sums[right]-sums[left],sxy=weighted[right]-weighted[left];
      const slope=n>1?(sxy-center*sy)/(n*(n*n-1)/12):0;
      ideal[(y*width+x)*3+c]=Math.max(0,Math.min(255,sy/n+slope*(x-center)));
    }
  }
  const m=evaluateFrame({fractional:ideal,e0:baseline.data,rgba:candidate.data,width,height});
  return {width,height,reference:'local 8 CSS-px halfwidth horizontal line fit to matched E0 screenshot',
    contour:m.contour,structure:m.structure,grain:'HELD'};
}
export function patternPhase(base,candidate,backing,baseline,{x,y,width,height},dpr){
  if(base.width!==candidate.width||base.height!==candidate.height)throw Error('unpaired phase screenshots');
  // At three x positions compare observed compositor differences to actual
  // signed backing-store differences. Scan subpixel phase against a bilinear
  // reference. Report ties and weak correlations, including smooth/clamped scenes.
  const windows=[];
  for(const left of [16,144,272]){
    const trials=[];
    for(let step=-8;step<=16;step++){
      const offset=step/4;
      let ab=0,aa=0,bb=0;
      for(let py=Math.ceil((y+128)*dpr);py<Math.floor((y+144)*dpr);py++){
        const sy=((py+.5)/dpr-y)*530/height-.5,iy=Math.floor(sy),fy=sy-iy;
        for(let px=Math.ceil((x+left)*dpr);px<Math.floor((x+left+32)*dpr);px++){
          const sx=(px+.5)/dpr-x-.5+offset,ix=Math.floor(sx),fx=sx-ix;
          const k=4*(py*base.width+px),i=4*(iy*325+ix);
          for(let c=0;c<3;c++){
            const diff=j=>backing[j+c]-baseline[j+c];
            const ideal=(1-fy)*((1-fx)*diff(i)+fx*diff(i+4))+fy*((1-fx)*diff(i+1300)+fx*diff(i+1304));
            const observed=candidate.data[k+c]-base.data[k+c];
            ab+=ideal*observed;aa+=ideal*ideal;bb+=observed*observed;
          }
        }
      }
      trials.push({offset,correlation:aa&&bb?ab/Math.sqrt(aa*bb):null});
    }
    const ranked=trials.filter(t=>t.correlation!==null).sort((a,b)=>b.correlation-a.correlation);
    const best=ranked[0];
    windows.push({sourceCssX:left+16,offset:best?.offset??null,correlation:best?.correlation??null,
      tied:best?ranked.filter(t=>Math.abs(t.correlation-best.correlation)<1e-9).length:0,trials});
  }
  return {windowYCss:[128,144],stepPx:.25,reference:'signed RGBA differences from E0, native backing sampling',windows,width};
}

export function periodDrift(img,{x,width:cssWidth},dpr) {
  const width=325;
  const y=Math.floor(100*dpr);
  function phase(start){
    let sine=0,cosine=0;
    for(let j=0;j<img.width;j++){const css=(j+.5)/dpr-x;if(css<start||css>=start+64)continue;
      const theta=2*Math.PI*css/4,v=img.data[4*(y*img.width+j)]-128;
      sine-=v*Math.sin(theta);cosine+=v*Math.cos(theta);}
    if(Math.hypot(sine,cosine)<100)throw Error('period-4 carrier missing');
    return Math.atan2(sine,cosine);
  }
  const d=phase(224)-phase(32);
  return {driftPx:Math.atan2(Math.sin(d),Math.cos(d))*4/(2*Math.PI)*cssWidth/192,expectedPx:width-cssWidth,cssWidth,dpr};
}
