// Public controlled foreground input, independent of owner captures and seeds.
// Run the authored painter with explicit deck/lighting fixtures. Implement only
// its concentric, single-colour radial gradients on a premultiplied CPU raster.
// This adapter is a reproducible painter input to the actual product joins,
// not an observation of a browser's filtering, weather lease or compositor.
import {runInNewContext} from 'node:vm';
import {nativeCloudMaskAt} from '../../real-sky/native-composition.mjs';

function section(source, begin, end) {
  const a = source.indexOf(begin), b = source.indexOf(end, a + begin.length);
  if (a < 0 || b < 0) throw new Error('Unsupported native painter source: ' + begin);
  return source.slice(a, b);
}

export function painterContext(width, height) {
  const plane = new Float64Array(width * height * 4);
  let gradient;
  return {
    plane, clearRect() { plane.fill(0); }, beginPath() {}, arc() {},
    createRadialGradient(x,y,r0,x1,y1,r1) {
      if (x !== x1 || y !== y1 || r0 >= r1) throw new Error('Unsupported gradient');
      gradient = {x, y, r0, r1, stops:[], addColorStop(at, css) {
        const match = /^rgba\((\d+),(\d+),(\d+),([\d.]+)\)$/.exec(css);
        if (!match) throw new Error('Unsupported colour: ' + css);
        this.stops.push({at, rgb:match.slice(1,4).map(Number), alpha:Number(match[4])});
      }};
      return gradient;
    },
    fill() {
      const {x,y,r0,r1,stops} = gradient;
      if (stops.length !== 4 || stops.some(s=>s.rgb.some((c,k)=>c!==stops[0].rgb[k]))) {
        throw new Error('Unsupported painter stop sequence');
      }
      for (let j=Math.max(0,Math.floor(y-r1)); j<Math.min(height,Math.ceil(y+r1)); j++) {
        for (let i=Math.max(0,Math.floor(x-r1)); i<Math.min(width,Math.ceil(x+r1)); i++) {
          const t = Math.max(0, (Math.hypot(i+.5-x,j+.5-y)-r0)/(r1-r0));
          if (t>=1) continue;
          const q = stops.findIndex((s,k)=>k>0 && s.at>=t);
          const a=stops[q-1], b=stops[q], alpha=a.alpha+(b.alpha-a.alpha)*(t-a.at)/(b.at-a.at);
          const p=(j*width+i)*4;
          for (let k=0;k<3;k++) plane[p+k]=a.rgb[k]*alpha+plane[p+k]*(1-alpha);
          plane[p+3]=alpha+plane[p+3]*(1-alpha);
        }
      }
    }
  };
}

export function cloudPainterProgram(html) {
  return [
    section(html,'const clamp=', '\n'),
    section(html,'const lerp =','\n'),
    section(html,'const mixRGB=', '\n'),
    section(html,'const _h3=', '// SLOW ATMOSPHERIC DRIFT'),
    section(html,'const _CLOUD_NOISE_PERIOD=', 'function cloudSceneIdentity'),
    section(html,'function cloudSceneIdentity()', '// puff template'),
    section(html,'const _PUFF=', '// RAIN/SNOW')
  ].join('\n');
}

export function publicCloudInput(id, fixture, html) {
  if (!['broken-cloud','overcast'].includes(id)) throw new Error('Unknown cloud fixture');
  const width=144, height=232, ctx=painterContext(width,height);
  const code=cloudPainterProgram(html)+'\npaintClouds(t);';
  const coverage=id==='overcast'?[.98,.9,.84]:[.47,.33,.18];
  const cloudState={covLow:coverage[0],covMid:coverage[1],covHigh:coverage[2],
    tLow:[208,214,226],tMid:[232,236,243],tHi:[233,238,247],sunX:.1,sunY:.12,
    sunUp:1,sunCol:[255,247,232],moonX:.84,moonY:.1,moonLit:0,moonCol:[206,220,246]};
  const publicFixtureSeed=0;
  runInNewContext(code,{cloudState,lat:fixture.lat,lon:fixture.lon,t:fixture.utcMs/1000,
    q:new URLSearchParams({seed:String(publicFixtureSeed)}),FOLLOW_WALL_CLOCK:true,
    _RAFNOW:()=>0,isMotionReduced:()=>true,reconcileCloudPublication(){},
    _cloudCtx:ctx,_cloudCv:{width,height},_cloudFieldSeed:0,_cloudDirty:true,_colDens:null},
    {timeout:5000});
  const rgba=rasterizeForeground(ctx,width,height);
  return {rgba, provenance:{painter:'src/native/index.html paintClouds',coverage,publicFixtureSeed,
    rasterization:'Offline concentric gradients, bilinear upsample, nativeCloudMaskAt; no CSS blur.',
    join:'nativeForeground → nativeCloudChannel → shared encoder'}};
}

export function rasterizeForeground(ctx,width,height) {
  // Bilinear filtering in premultiplied space; native vertical mask applied
  // after resampling. CSS blur and browser antialiasing are outside this fixture.
  const rgba=new Uint8ClampedArray(325*530*4);
  for(let y=0;y<530;y++) for(let x=0;x<325;x++) {
    const u=Math.max(0,Math.min(width-1,(x+.5)*width/325-.5));
    const v=Math.max(0,Math.min(height-1,(y+.5)*height/530-.5));
    const x0=Math.floor(u), y0=Math.floor(v), p=4*(325*y+x);
    const sample=k=>{
      let value=0;
      for(let j=0;j<2;j++) for(let i=0;i<2;i++) {
        const src=4*(width*Math.min(height-1,y0+j)+Math.min(width-1,x0+i));
        value+=ctx.plane[src+k]*(i?u-x0:1-u+x0)*(j?v-y0:1-v+y0);
      }
      return value;
    };
    const alpha=sample(3);
    if(alpha>0) {
      for(let k=0;k<3;k++) rgba[p+k]=Math.round(sample(k)/alpha);
      rgba[p+3]=Math.round(255*alpha*nativeCloudMaskAt((y+.5)/530));
    }
  }
  if(!rgba.some((v,i)=>i%4===3 && v>0)) throw new Error('Empty cloud fixture');
  return rgba;
}
