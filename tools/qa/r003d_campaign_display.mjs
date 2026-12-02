import {encodeNativeFrame} from '/product/real-sky/native-encoding.mjs';
import {linearToSrgb} from '/product/real-sky/core/src/photometry.mjs';
import {encodeFractional} from './r003d_dither.mjs';
import {presentedRegion,patternPhase,periodDrift} from './r003d_campaign_pixels.mjs';
import {evaluateFrame,evaluateTransition} from './r003d_metrics.mjs';

const width=325,height=530,card=document.querySelector('#card'),canvas=card.querySelector('canvas');
const context=canvas.getContext('2d',{alpha:false});
let frame;
const previous=new Map();
const loadedFrames=new Set();
const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
const exact=(a,b)=>a.length===b.length && a.every((v,i)=>v===b[i]);
function rect(element) {const {x,y,width,height}=element.getBoundingClientRect();return {x,y,width,height};}
function geometry() {
  const gpu=document.createElement('canvas').getContext('webgl'), ext=gpu?.getExtension('WEBGL_debug_renderer_info');
  const renderer=gpu?gpu.getParameter(ext?.UNMASKED_RENDERER_WEBGL || gpu.RENDERER):null;
  gpu?.getExtension('WEBGL_lose_context')?.loseContext();
  return {layout:card.dataset.layout,loadedFrames:[...loadedFrames],card:rect(card),canvas:rect(canvas),rows:rect(card.querySelector('#rows')),backing:[canvas.width,canvas.height],
    dpr:devicePixelRatio,renderer,platform:navigator.platform,userAgent:navigator.userAgent,
    computedFilter:getComputedStyle(card.querySelector('.p')).backdropFilter};
}
async function load(id) {
  const reads=await Promise.all(['linear','fractional','e0','metadata'].map(async key=>{
    const r=await fetch('/frame/'+encodeURIComponent(id)+'/'+key);
    if(!r.ok)throw Error('missing '+key);
    return key==='metadata'?r.json():r.arrayBuffer();
  }));
  frame={linear:new Float64Array(reads[0]),fractional:new Float64Array(reads[1]),e0:new Uint8ClampedArray(reads[2]),exposure:reads[3].exposure};
  if(!exact(encodeNativeFrame(frame.linear,frame.exposure),frame.e0))throw Error('browser E0 differs from corpus');
  loadedFrames.add(id);
}
function bytes(variant,frameIndex=0) {
  return variant==='E0'?frame.e0:encodeFractional(frame.fractional,{width,height,variant,frameIndex});
}
async function paint(rgba) {
  const scheduled=await raf();context.putImageData(new ImageData(rgba,width,height),0,0);
  return {scheduled,next:await raf()};
}
async function render({layout,glass,variant,frameIndex=0,measure=false}) {
  if(!['main','S1'].includes(layout)||!['on','off'].includes(glass))throw Error('unknown display state');
  card.dataset.layout=layout;card.dataset.glass=glass;
  let rgba;
  if(variant==='period4') {
    rgba=new Uint8ClampedArray(width*height*4);
    for(let i=0;i<width*height;i++){const v=[208,128,48,128][(i%width)%4];rgba.set([v,v,v,255],4*i);}
  } else rgba=bytes(variant,frameIndex);
  const timing=await paint(rgba);
  if(!exact(rgba,context.getImageData(0,0,width,height).data))throw Error('putImageData mismatch');
  const metrics=measure?evaluateFrame({fractional:frame.fractional,e0:frame.e0,rgba,width,height}):null;
  return {timing,metrics};
}
async function loadCloud(index){
  const reads=await Promise.all(['e0','fractional','metadata'].map(async key=>{
    const r=await fetch('/cloud/'+index+'/'+key);
    if(!r.ok)throw Error('missing verified cloud frame '+index);
    return key==='metadata'?r.json():r.arrayBuffer();
  }));
  const meta=reads[2];
  if(meta.frameIndex!==index||meta.width!==width||meta.height!==height)throw Error('wrong cloud frame');
  frame={e0:new Uint8ClampedArray(reads[0]),fractional:new Float64Array(reads[1])};
  if(frame.e0.length!==width*height*4||frame.fractional.length!==width*height*3)throw Error('invalid cloud buffers');
  loadedFrames.add('cloud-'+String(index).padStart(3,'0'));return meta;
}
async function step(variant,index) {
  const rgba=bytes(variant,index),prior=previous.get(variant);
  const transition=index?evaluateTransition({previousE0:prior.e0,e0:frame.e0,previousVariant:prior.rgba,rgba,width,height,frameIndex:index}):null;
  previous.set(variant,{e0:frame.e0,rgba});return {index,...await paint(rgba),transition};
}
function benchmark(variant) {
  // Include conversion to fractional sRGB in candidate cost, plus encoding and allocation.
  const code=()=>variant==='E0'?encodeNativeFrame(frame.linear,frame.exposure):
    encodeFractional(frame.linear.map(v=>255*linearToSrgb(-Math.expm1(-frame.exposure*Math.max(0,v)))),{width,height,variant});
  const times=[];code();
  for(let i=0;i<100;i++){const t=performance.now();code();times.push(performance.now()-t);}
  times.sort((a,b)=>a-b);
  return {repeats:100,medianMs:(times[49]+times[50])/2,p95Ms:times[94],repeatBytesIdentical:exact(bytes(variant,0),bytes(variant,1))};
}
async function screenshotPixels(name) {
  const img=new Image();img.src='/capture/'+encodeURIComponent(name);await img.decode();
  const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;
  const ctx=c.getContext('2d');ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height);
}
async function compare(first,second,score=false) {
  const a=await screenshotPixels(first),b=await screenshotPixels(second);
  if(a.width!==b.width||a.height!==b.height)throw Error('capture dimensions differ');
  let sum=0,squares=0,maximum=0;
  for(let i=0;i<a.data.length;i++)if(i%4!==3){const d=Math.abs(a.data[i]-b.data[i]);sum+=d;squares+=d*d;maximum=Math.max(maximum,d);}
  const count=a.width*a.height*3;
  return {width:a.width,height:a.height,meanAbs:sum/count,rms:Math.sqrt(squares/count),maximum,
    presented:score?presentedRegion(a,b,devicePixelRatio):null};
}
async function phase(first,second,variant){
  const a=await screenshotPixels(first),b=await screenshotPixels(second);
  return patternPhase(a,b,bytes(variant),frame.e0,rect(canvas),devicePixelRatio);
}
async function alias(name){
  return periodDrift(await screenshotPixels(name),rect(canvas),devicePixelRatio);
}
window.r003d=Object.freeze({load,loadCloud,render,step,benchmark,geometry,compare,alias,phase});
