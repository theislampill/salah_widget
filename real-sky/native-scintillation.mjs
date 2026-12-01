import {beginNativeMeasurement,endNativeMeasurement} from './native-measurement.mjs';
/** R0035 presentation-rate stellar scintillation (machine ISM-SKY-002, branch i).
 *
 * Scope: a bounded, DC-rejecting brightness modulation of point stars that are already
 * drawn by the preview or refined layer. It never moves a star, never changes
 * its colour index, catalogue record, extinction or the worker's physics: the
 * worker keeps `scintillation:{strength:0}` (CP9-F007) and the vendored core is
 * not touched. Each layer supplies an exact per-pixel recomposition function;
 * this module only chooses gains, owns the deterministic time series and writes
 * the affected patches of the layer's own canvas.
 *
 * Amplitude model (a declared surrogate, NOT measured turbulence; no project
 * input measures C_n^2 or high-altitude wind):
 *  - point aperture: a dark-adapted pupil (about 6-7 mm) is far below the
 *    Fresnel scale r_F = sqrt(z*lambda) (about 7 cm for a 10 km layer), so the
 *    small-aperture index applies: sigma_I^2 = 19.2 lambda^-7/6 (cos g)^-11/6
 *    int h^5/6 Cn^2 dh (Osborn et al. 2015, MNRAS, eq. A8, after Dravins et al.
 *    1998). Long exposures follow Young's (cos g)^-3 (ibid. eq. 2).
 *  - perceived (eye-integrated, roughly 0.1 s) relative rms is assumed to grow
 *    as airmass^(7/6), between the two published exponents (11/12 and 3/2 for
 *    the rms), and to saturate smoothly near the horizon.
 *  - zenith rms 8 %, saturation rms 20 % (constants; the tanh makes the zenith
 *    value about 7.6 %): an owner visibility licence dated 2026-11-30. At the
 *    earlier 2 % / 10 % the owner could not perceive the effect at native size
 *    nor at double size; at 8 % / 20 % they could and judged it natural. These
 *    values are NOT derived from measured turbulence. The underlying carriers, the
 *    airmass exponent and the hard bound 0.3 (the vendored surrogate's own
 *    ceiling) are retained. A later PROPOSED finite-difference filter below
 *    changes the final temporal spectrum and realised RMS; it is not a new
 *    owner-approved visual setting.
 *  - four per-star carriers from 0.6 to 4 Hz, seeded from the star id. The
 *    phase wander adds sidebands. The 100 ms cadence gate bounds sample spacing
 *    while modulation is active. Irregular presentation can still affect the
 *    perceived signal.
 *  - achromatic: chromatic twinkling near the horizon is a known residual, not
 *    rendered (the work order forbids colour-index changes).
 */
export const NATIVE_SCINTILLATION_MODEL=Object.freeze({
 zenithRms:.08,saturationRms:.20,airmassExponent:7/6,bound:.3,
 modes:4,minHz:.6,maxHz:4,maxCadenceMs:100,dcLagSeconds:.5,
 contrastCodes:2,maxVmag:4.5,radiusPx:5,
 // Frame-budget guard with hysteresis: when the smoothed apply cost (EWMA) exceeds budgetMs the modulation depth
 // fades to 0 over fadeMs (no step), stays off for a back-off that doubles per consecutive suspension (to
 // backoffMaxMs), then fades back in; a stable stableResetMs resets the back-off. A slow device therefore sheds
 // the decoration smoothly and rarely, never blinking, and never at the cost of the sky or prayer UI.
 budgetMs:12,costAlpha:.25,fadeMs:1000,backoffMs:2000,backoffMaxMs:60000,stableResetMs:30000,
 // Aperiodicity: each mode's phase wanders by up to +-wanderRad along a smooth deterministic hash-noise path
 // (knot spacing wanderSec + 1.37 s per mode), making the series aperiodic,
 // bounded (|sin| <= 1, same peak bound) and deterministic per star id.
 wanderSec:3.1,wanderRad:4.712,
 basis:'presentation-layer surrogate; amplitude and spectrum are assumptions, not measured turbulence'
});
const scintModel=NATIVE_SCINTILLATION_MODEL,scintDeg=Math.PI/180;

/** Kasten & Young (1989) relative optical airmass for apparent altitude. */
export function scintillationAirmass(altDeg){
 if(!Number.isFinite(altDeg)||altDeg<=0)return Infinity;
 const h=Math.min(90,altDeg);return 1/(Math.sin(h*scintDeg)+.50572*(h+6.07995)**-1.6364);
}
/** Underlying RMS scale at an apparent altitude; final clipped/filtered RMS differs. */
export function scintillationRms(altDeg){
 const x=scintillationAirmass(altDeg);if(!Number.isFinite(x))return 0;
 return scintModel.saturationRms*Math.tanh(scintModel.zenithRms*x**scintModel.airmassExponent/scintModel.saturationRms);
}
function scintSeedOf(id){let h=2166136261;for(const c of String(id))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return h;}
function scintModesOf(id){
 let a=scintSeedOf(id)||1;const next=()=>{a=a+0x6D2B79F5>>>0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
 const seed=scintSeedOf(id),out=[];for(let k=0;k<scintModel.modes;k++)out.push({hz:scintModel.minHz*(scintModel.maxHz/scintModel.minHz)**next(),phase:2*Math.PI*next(),seed,k});
 return out;
}
function scintKnot(seed,mode,n){let h=(seed^Math.imul(mode+1,0x9E3779B1)^Math.imul(n|0,0x85EBCA77))>>>0;h=Math.imul(h^h>>>16,0x7FEB352D);h=Math.imul(h^h>>>15,0x846CA68B);h^=h>>>16;return (h>>>0)/2147483648-1;}
/** Smooth deterministic hash noise in [-1,1] (quintic interpolation between hashed knots; never periodic). */
export function scintillationWander(seed,mode,tSeconds){
 const x=tSeconds/(scintModel.wanderSec+1.37*mode),n=Math.floor(x),f=x-n,s=f*f*f*(f*(f*6-15)+10);
 return scintKnot(seed,mode,n)*(1-s)+scintKnot(seed,mode,n+1)*s;
}
const scintModeCache=new Map();
/** Deterministic aperiodic series for one star id, normalized to unit RMS in the carrier model. */
export function scintillationSeries(id,tSeconds){
 if(!Number.isFinite(tSeconds))throw new RangeError('Scintillation time');
 let modes=scintModeCache.get(id);if(!modes){modes=scintModesOf(id);if(scintModeCache.size>4096)scintModeCache.clear();scintModeCache.set(id,modes);}
 // Reduce the absolute UTC phase per mode in binary64 before the sine.
 let s=0;for(const m of modes)s+=Math.sin(2*Math.PI*((m.hz*tSeconds)%1)+m.phase+scintModel.wanderRad*scintillationWander(m.seed,m.k,tSeconds));
 return s*Math.sqrt(2/scintModel.modes);
}
/** Pure factor for an admitted star; gating is separate (scintillationFrameGate/StarGate). */
export function stellarScintillationFactor(id,tSeconds,altDeg){
 // PROPOSED R0035 mean definition: reject DC with a bounded half-second
 // difference of the existing clipped surrogate. For fixed altitude the
 // integral over any 60 s window reduces to two half-second boundary pieces:
 // |mean(f-1)| <= bound * dcLagSeconds / 60 = .0025. Uniform 10/20/60 Hz
 // grids have the same telescoping bound. This does not certify irregular,
 // frame-held or altitude-changing observations. The .005 assay is retained.
 // The filter preserves aperiodicity and the .3 hard bound, but changes the
 // spectrum (nulls at 2, 4, ... Hz) and realised RMS. Fresh visual/performance
 // qualification and owner adoption are required; this is not measured air.
 const amplitude=scintillationRms(altDeg);
 const bounded=t=>Math.max(-scintModel.bound,Math.min(scintModel.bound,amplitude*scintillationSeries(id,t)));
 return 1+(bounded(tSeconds)-bounded(tSeconds-scintModel.dcLagSeconds))/2;
}
/** Frame-level gate. Returns null when modulation is allowed, else a reason. */
export function scintillationFrameGate({reducedMotion,paused,timeScale,cadenceMs,overlay=false}={}){
 if(reducedMotion!==false)return 'reduced-motion';
 if(paused!==false)return 'paused-or-hidden';
 // A frozen (simTime) or accelerated clock has no physical twinkle timescale.
 if(timeScale!==1)return 'clock-not-real-time';
 if(overlay===true)return 'settings-overlay';
 // No previous sample (null) is not a cadence: JS would coerce null to 0.
 if(typeof cadenceMs!=='number'||!(cadenceMs>=0&&cadenceMs<=scintModel.maxCadenceMs))return 'presentation-cadence';
 return null;
}
/** Star-level gate: drawn, above the horizon, bright-catalogue member, detectable
 * in the displayed frame (centre-pixel contrast after cloud/Moon/twilight) and
 * fully outside the opaque calendar disc. */
export function scintillationStarGate({drawn=true,altDeg,vmag,contrastCodes,moonMask=1,underGlass=false}={}){
 if(!drawn)return 'not-drawn';
 if(!(altDeg>0))return 'below-horizon';
 if(!(vmag<=scintModel.maxVmag))return 'outside-bright-catalogue';
 if(!(moonMask>=1))return 'moon-disc';
 // Frosted-glass UI (prayer rows, header pills) blurs whatever lies behind it;
 // a twinkling point there would read as a shimmer in the glass, not a star.
 if(underGlass)return 'under-glass';
 if(!(contrastCodes>=scintModel.contrastCodes))return 'undetectable';
 return null;
}

/** Patch ownership for the stars of one displayed frame. Brighter stars claim
 * first; every pixel has at most one owner, so overlapping squares agree. */
const scintRectCircleDistance=([x,y,w,h],{cx,cy})=>Math.hypot(Math.max(x-cx,0,cx-(x+w)),Math.max(y-cy,0,cy-(y+h)));
const scintIntersects=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
/** Presented geometry the producer must respect, in canvas pixels: the opaque
 * calendar disc (also when a separate device-resolution Moon owns its pixels)
 * and the frosted-glass rectangles. Read from the DOM at plan time only. */
export function nativeScintillationGeometry(canvas,doc=document,glassRects=null){
 const r=canvas.getBoundingClientRect();if(!(r.width>0&&r.height>0))return {disc:null,glass:[]};
 const sx=canvas.width/r.width,sy=canvas.height/r.height;let disc=null;
 const el=doc.querySelector('.moon-mask-disc'),m=el?.getScreenCTM?.();
 if(m&&el.classList.contains('mask-on')&&+getComputedStyle(el).opacity>0){const radius=Number(el.getAttribute('r'))*Math.hypot(m.a,m.b);disc={cx:(m.e-r.left)*sx,cy:(m.f-r.top)*sy,r:radius*sx};}
 if(glassRects)return {disc,glass:glassRects};
 const glass=[];
 for(const g of doc.querySelectorAll('.c .p,.c .e,.c .wt,.c .buckle')){
  const cs=getComputedStyle(g),filter=cs.backdropFilter??cs.webkitBackdropFilter;if(!filter||filter==='none'||cs.visibility==='hidden'||cs.display==='none')continue;
  const b=g.getBoundingClientRect();if(!(b.width>0&&b.height>0))continue;
  // CSS blur(r) is a Gaussian with standard deviation r: the glass samples backdrop pixels up to about 3r beyond its
  // box, so a star that close would still shimmer in the glass edge (measured: 1-5 codes with a 1r margin).
  const blur=3*Number(/blur\(([\d.]+)px\)/.exec(filter)?.[1]??0);
  glass.push([(b.left-r.left-blur)*sx,(b.top-r.top-blur)*sy,(b.width+2*blur)*sx,(b.height+2*blur)*sy]);
 }
 return {disc,glass};
}
export function planScintillationPatches(sources,{mask=null,maskRows=0,radius=scintModel.radiusPx,width,height,disc=null,glass=[]}={}){
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1)throw new RangeError('Scintillation frame dimensions');
 const owner=new Int32Array(width*height).fill(-1),stars=[],excluded={},low={};
 const sorted=[...sources].filter(s=>s&&Number.isFinite(s.x)&&Number.isFinite(s.y)&&s.x>=0&&s.y>=0&&s.x<width&&s.y<height).sort((a,b)=>a.vmag-b.vmag||(String(a.id)<String(b.id)?-1:String(a.id)>String(b.id)?1:0));
 for(const s of sorted){
  const cx=Math.floor(s.x),cy=Math.floor(s.y),centre=cy*width+cx;
  // Calendar mask (composition) and presented disc (both Moon owners): a star whose patch touches the disc is never modulated.
  const x0=Math.max(0,cx-radius),y0=Math.max(0,cy-radius),x1=Math.min(width-1,cx+radius),y1=Math.min(height-1,cy+radius),rect=[x0,y0,x1-x0+1,y1-y0+1];
  // The disc test is rectangle-to-circle (nearest patch-pixel edge to the disc centre), so no pixel of the square
  // (whose corner reaches radius*sqrt(2) from the star) can touch the disc; 1.5 px covers the antialiased limb.
  const moonMask=Math.min(mask&&cy<maskRows?mask[centre]:1,disc&&scintRectCircleDistance(rect,disc)<disc.r+1.5?0:1);
  const pre=scintillationStarGate({altDeg:s.altDeg,vmag:s.vmag,moonMask,contrastCodes:Infinity,underGlass:glass.some(g=>scintIntersects(rect,g))});
  // Exclusion census (diagnostics): reason -> count, and how many of those are low (below 20 degrees).
  if(pre){excluded[pre]=(excluded[pre]??0)+1;if(s.altDeg>0&&s.altDeg<20)low[pre]=(low[pre]??0)+1;continue;}
  if(owner[centre]!==-1){excluded['patch-owned']=(excluded['patch-owned']??0)+1;continue;}
  const index=stars.length;
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const p=y*width+x;if(owner[p]===-1)owner[p]=index;}
  stars.push({id:s.id,name:s.name??null,vmag:s.vmag,altDeg:s.altDeg,x:s.x,y:s.y,centre,rect});
 }
 return {owner,stars,width,height,excluded,excludedLow:low};
}

/** One layer's producer. `pixels(indices,gains)` must return the exact RGBA
 * bytes that layer displays for those pixels with each pixel's stellar light
 * scaled by its gain (gain 1 = the unmodulated displayed bytes). `put` writes a
 * patch image (opaque patch pixels, alpha 0 elsewhere) onto the layer's canvas at (x, y). */
export class NativeScintillationLayer{
 constructor(layer,clock=globalThis.performance){this.clock=clock;this.layer=layer;this.context=null;this.plan=null;this.guard='on';this.depth=1;this.costEwma=0;this.backoff=scintModel.backoffMs;this.suspendUntil=-Infinity;this.stableSince=null;this.modulated=false;this.lastAt=null;this.refusals=0;this.shown=null;this.state={layer,active:false,reason:'no-frame',stars:0,eligible:0,applications:0,restores:0,lastApplyMs:0,maxApplyMs:0,cadenceMs:null,brightest:null,sample:0,model:'R0035 presentation surrogate'};}
 /** New displayed content: gains apply to this frame's pixels from now on.
  * Patches modulated on the previous content are carried into the next plan
  * and rewritten from the new content at gain 1, so a star that stops being
  * eligible (cloud, Moon limb, twilight) never keeps a stale modulated patch
  * in rows the new publication did not repaint. */
 prepare(context){
  // An incomplete draw can have touched any planned rectangle. After a
  // successful draw only the currently modulated rectangles need carrying.
  if(this.plan?.writePending)this.carry=this.plan.rects;
  else if(this.plan&&this.modulated)this.carry=this.plan.activeRects;
  this.context=context;this.plan=null;this.modulated=false;
 }
 /** Presented geometry for a plan. Glass rectangles (style + layout reads) are
  * refreshed at most once per second; the disc is read at every plan. */
 geometry(canvas,now){
  // Both reads force style/layout (getScreenCTM, getComputedStyle); a calendar disc moves far less than a pixel
  // per second and glass only on layout changes, so the presented geometry is refreshed at most once per second.
  if(this.geometryCache&&now-this.geometryCache.at<1000&&now>=this.geometryCache.at&&this.geometryCache.canvas===canvas)return this.geometryCache.value;
  const value=nativeScintillationGeometry(canvas);this.geometryCache={at:now,canvas,value};return value;
 }
 /** True while bytes this layer wrote (modulated, carried or a possibly partial draw) may be on the canvas. */
 holdsCanvasBytes(){return !!(this.modulated||this.carry?.length||this.plan?.pendingCarry||this.plan?.writePending);}
 /** Inactive frame gate with nothing of ours on the canvas: record the reason only (no plan, no layout read). The
  * cadence record restarts, so the first sample after the gate opens has no interval and is refused. */
 idle(reason){this.lastAt=null;this.refusals=0;this.shown=null;this.state={...this.state,active:false,reason,cadenceMs:null};}
 withdraw(reason){this.context=null;this.plan=null;this.modulated=false;this.carry=null;this.shown=null;this.refusals=0;this.state={...this.state,active:false,reason,eligible:0,brightest:null,eligibleStars:[]};}
 ensurePlan(){
  if(this.plan)return this.plan;
  const planStarted=this.clock.now();
  const c=this.context,d=c.disc,key=c.planKey==null?null:[c.planKey,c.width,c.height,c.maskRows,d?[Math.round(d.cx*4),Math.round(d.cy*4),Math.round(d.r*4)].join():''].join('|');
  // Star selection/ownership depends on sources, calendar geometry, presented disc and glass only: reuse it
  // across publications that changed clouds alone. Contrast and base bytes are always re-evaluated.
  const reuse=key&&this.patches&&this.patches.key===key&&this.patches.sources===c.sources&&this.patches.glass===c.glass;
  const patches=reuse?this.patches.plan:planScintillationPatches(c.sources,{mask:c.mask,maskRows:c.maskRows,width:c.width,height:c.height,disc:d??null,glass:c.glass??[]});
  if(!reuse)this.patches={key,sources:c.sources,glass:c.glass,plan:patches};
  const plan={...patches,stars:patches.stars.map(s=>({...s}))};
  // Detectability in the frame actually shown: centre contrast star-on vs star-off.
  const centres=Int32Array.from(plan.stars,s=>s.centre),on=c.pixels(centres,new Float64Array(centres.length).fill(1)),off=c.pixels(centres,new Float64Array(centres.length));
  const eligible=[];
  plan.stars.forEach((s,i)=>{const contrast=Math.max(on[4*i]-off[4*i],on[4*i+1]-off[4*i+1],on[4*i+2]-off[4*i+2]);s.contrast=contrast;if(!scintillationStarGate({altDeg:s.altDeg,vmag:s.vmag,contrastCodes:contrast}))eligible.push(i);});
  const carry=(this.carry??[]).filter(([x,y,w,h])=>x>=0&&y>=0&&w>0&&h>0&&x+w<=plan.width&&y+h<=plan.height);
  const activeRects=eligible.map(i=>plan.stars[i].rect);
  const rects=[...new Map([...activeRects,...carry].map(rect=>[rect.join(),rect])).values()];
  // The patch index set depends on the eligible stars and carried rectangles only; reuse it when unchanged.
  const indexKey=eligible.join()+'|'+carry.map(r=>r.join(',')).join(';');
  if(!(reuse&&this.indexCache?.key===indexKey&&this.indexCache.patches===patches)){
   const seen=new Uint8Array(plan.width*plan.height),list=[];
   for(const [x0,y0,w,h] of rects)for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){const q=y*plan.width+x;if(!seen[q]){seen[q]=1;list.push(q);}}
   const indices=Int32Array.from(list.sort((a,b)=>a-b));
   this.indexCache={key:indexKey,patches,indices,owners:Int32Array.from(indices,q=>plan.owner[q])};
  }
  const {indices,owners}=this.indexCache;
  const eligibleOwner=new Uint8Array(plan.stars.length);for(const i of eligible)eligibleOwner[i]=1;
  this.carry=null;
  // Unmodulated bytes are needed only to restore (gate closing, failure, carried patches); evaluate on demand.
  let base=null;const pixels=c.pixels;
  this.plan={...plan,eligible,eligibleOwner,indices,owners,activeRects,rects,pendingCarry:carry.length>0,get base(){return base??=pixels(indices,new Float64Array(indices.length).fill(1));}};
  this.state={...this.state,planBuilds:(this.state.planBuilds??0)+1,lastPlanMs:this.clock.now()-planStarted,planReused:!!reuse};
  return this.plan;
 }
 /** One image over the patches' bounding box: patch pixels opaque, everything else alpha 0, so the host can
  * composite it with one source-over draw (per-call putImageData overhead dominated in WebKit). Opaque
  * pixels replace the canvas bytes exactly; alpha-0 pixels leave them untouched. */
 write(bytes){
  const plan=this.plan;if(!plan.indices.length){plan.pendingCarry=false;return;}
  if(!plan.patchImage){
   let x0=Infinity,y0=Infinity,x1=-1,y1=-1;for(const [x,y,w,h] of plan.rects){x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x+w);y1=Math.max(y1,y+h);}
   const w=x1-x0,offsets=Int32Array.from(plan.indices,q=>4*((Math.floor(q/plan.width)-y0)*w+q%plan.width-x0));
   plan.patchImage={image:this.context.createImageData(w,y1-y0),x:x0,y:y0,offsets};
  }
  const {image,x,y,offsets}=plan.patchImage,d=image.data;
  // Changed-rectangle write (R0035 round 4, WebKit mitigation): only the patch rectangles whose bytes differ from the
  // last write of this plan reach the canvas, each as its own small draw; when nothing changed nothing is drawn. The
  // bytes are the same as a full write (the depicted signal is unchanged); only canvas damage is reduced.
  if(!plan.rectSlots){const at=new Map();plan.indices.forEach((q,j)=>at.set(q,j));plan.rectSlots=plan.rects.map(([rx,ry,w,h])=>{const js=[];for(let yy=ry;yy<ry+h;yy++)for(let xx=rx;xx<rx+w;xx++)js.push(at.get(yy*plan.width+xx));return Int32Array.from(js);});}
  const prev=plan.writePending?null:plan.written,changed=[];
  plan.rects.forEach((r,i)=>{if(!prev){changed.push(r);return;}for(const j of plan.rectSlots[i])if(prev[4*j]!==bytes[4*j]||prev[4*j+1]!==bytes[4*j+1]||prev[4*j+2]!==bytes[4*j+2]){changed.push(r);return;}});
  for(let j=0;j<offsets.length;j++){const o=offsets[j];d[o]=bytes[4*j];d[o+1]=bytes[4*j+1];d[o+2]=bytes[4*j+2];d[o+3]=255;}
  if(changed.length){
   // A host can throw after drawing part of the patch. The next restore
   // must redraw all planned pixels since the last complete write is stale.
   plan.writePending=true;
   this.context.put(image,x,y,changed);
   plan.writePending=false;
  }
  plan.written=Uint8ClampedArray.from(bytes);this.state={...this.state,rectsDrawn:(this.state.rectsDrawn??0)+changed.length,rectsSkipped:(this.state.rectsSkipped??0)+plan.rects.length-changed.length};
  plan.pendingCarry=false;
 }
 /** Rewrite the unmodulated displayed bytes of every modulated patch. */
 restore(){
  const plan=this.plan;
  // A successor can fail before binding a pixel plan. Pending carry still
  // belongs to the displayed canvas, so the host must clear that surface.
  if(!plan&&this.carry?.length)throw Error('unresolved scintillation carry without a restore plan');
  if(!plan||!this.context||!this.modulated&&!plan.pendingCarry&&!plan.writePending){this.modulated=false;return false;}
  this.write(plan.base);this.modulated=false;return true;
 }
 /** Guard state machine (on -> fading-out -> suspended -> fading-in -> on). Returns 'frame-budget' only while
  * suspended (depth is already 0 there, so the one restore write equals the last displayed bytes: no step). */
 guardStep(now,dtMs){
  const dt=Number.isFinite(dtMs)&&dtMs>0?dtMs:0,m=scintModel;
  if(this.guard==='on'){if(this.costEwma>m.budgetMs)this.guard='fading-out';else if(this.stableSince!=null&&now-this.stableSince>m.stableResetMs)this.backoff=m.backoffMs;}
  if(this.guard==='fading-out'){this.depth=Math.max(0,this.depth-dt/m.fadeMs);if(this.depth===0){this.guard='suspended';this.suspendUntil=now+this.backoff;this.backoff=Math.min(2*this.backoff,m.backoffMaxMs);this.state={...this.state,budgetBackoffs:(this.state.budgetBackoffs??0)+1};}}
  else if(this.guard==='suspended'){if(now>=this.suspendUntil){this.guard='fading-in';this.costEwma=0;}}
  else if(this.guard==='fading-in'){if(this.costEwma>m.budgetMs)this.guard='fading-out';else{this.depth=Math.min(1,this.depth+dt/m.fadeMs);if(this.depth===1){this.guard='on';this.stableSince=now;}}}
  return this.guard==='suspended'?'frame-budget':null;
 }
 /** Called at every presentation opportunity of the owning layer.
  * Cadence: an interval over maxCadenceMs is refused and computes no new value. An ISOLATED refusal holds the
  * bytes already shown (no write); the second consecutive refusal restores base bytes once. Other frame gates
  * restore at once.
  * `republish`: called in the same turn as a new publication, which has just overwritten patch rows with
  * unmodulated bytes. It is not a presentation sample: the cadence record, refusal count and guard are untouched,
  * and it re-renders the factors last shown (same utcMs and depth) on the new content, or base when none is shown. */
 apply(snapshot,now,{republish=false}={}){
  const started=this.clock.now();let cadenceMs=this.state.cadenceMs;
  if(!republish){cadenceMs=this.lastAt==null?null:now-this.lastAt;this.lastAt=now;}
  if(!this.context){this.state={...this.state,active:false,cadenceMs};return false;}
  let reason=scintillationFrameGate({reducedMotion:snapshot?.reducedMotion,paused:snapshot?.paused,timeScale:snapshot?.timeScale??1,cadenceMs:republish?0:cadenceMs,overlay:snapshot?.overlay===true});
  if(republish){if(!reason&&!this.shown)reason='no-shown-sample';}
  else if(reason==='presentation-cadence'){
   this.refusals++;
   if(this.refusals<2&&this.modulated&&!this.plan?.pendingCarry&&!this.plan?.writePending&&!this.carry?.length){this.state={...this.state,reason:'presentation-cadence-hold',cadenceMs,holds:(this.state.holds??0)+1};return false;}
  }else if(!reason){this.refusals=0;reason=this.guardStep(now,cadenceMs);}
  if(reason&&!this.modulated&&!this.plan?.pendingCarry&&!this.plan?.writePending&&!this.carry?.length){this.state={...this.state,active:false,reason,cadenceMs};return false;}
  const plan=this.ensurePlan(),active=!reason&&plan.eligible.length>0;
  const census={planned:plan.stars.length,excluded:plan.excluded,excludedBelow20Deg:plan.excludedLow,undetectable:plan.stars.length-plan.eligible.length};
  const eligibleStars=plan.eligible.map(i=>{const s=plan.stars[i];return {id:s.id,name:s.name,vmag:s.vmag,altDeg:s.altDeg,x:s.x,y:s.y,contrast:s.contrast};});
  if(!active&&!this.modulated&&!plan.pendingCarry&&!plan.writePending){this.state={...this.state,active:false,reason:reason??'no-detectable-star',stars:plan.stars.length,eligible:plan.eligible.length,cadenceMs,brightest:null,eligibleStars,census};return false;}
  const sample=republish&&this.shown?this.shown:{utcMs:snapshot.utcMs,depth:this.depth};
  const t=sample.utcMs/1000,factors=new Float64Array(plan.stars.length).fill(1);
  if(active)for(const i of plan.eligible)factors[i]=1+(stellarScintillationFactor(plan.stars[i].id,t,plan.stars[i].altDeg)-1)*sample.depth;
  const bytes=active?this.context.pixels(plan.indices,Float64Array.from(plan.owners,o=>o>=0&&plan.eligibleOwner[o]?factors[o]:1)):plan.base;
  this.write(bytes);this.modulated=active;this.shown=active?sample:null;
  let brightest=null,sampleSum=0;
  if(plan.eligible.length){const top=plan.eligible[0],b=plan.stars[top];let delta=0;
   const own=[];for(let j=0;j<plan.indices.length;j++)if(plan.owners[j]===top)own.push(j);
   plan.topBase??=this.context.pixels(Int32Array.from(own,j=>plan.indices[j]),new Float64Array(own.length).fill(1));
   own.forEach((j,n)=>{for(let k=0;k<3;k++){sampleSum+=bytes[4*j+k];delta+=Math.abs(bytes[4*j+k]-plan.topBase[4*n+k]);}});
   brightest={id:b.id,name:b.name,vmag:b.vmag,altDeg:b.altDeg,factor:factors[top],rms:scintillationRms(b.altDeg),contrast:b.contrast,pixelDelta:delta};}
  const ms=this.clock.now()-started;
  if(active&&!republish)this.costEwma=scintModel.costAlpha*ms+(1-scintModel.costAlpha)*this.costEwma;
  this.state={...this.state,active,reason:active?null:reason??'no-detectable-star',stars:plan.stars.length,eligible:plan.eligible.length,applications:this.state.applications+(active?1:0),restores:this.state.restores+(active?0:1),republished:(this.state.republished??0)+(republish?1:0),lastApplyMs:ms,maxApplyMs:Math.max(this.state.maxApplyMs,ms),cadenceMs,brightest,sample:sampleSum,eligibleStars,census,guard:this.guard,depth:this.depth,costEwma:this.costEwma};
  return active;
 }
}

/** Host driver, one per layer. It owns WHEN the layer runs: the presentation throttle, the publication record, the
 * frame gate before any plan or layout read, and the failure latch. The host supplies
 *  - displayed(): null while its publication is on screen, else a withdrawal reason (reads no layout);
 *  - context(now): the layer context of the current publication, or null while it cannot be planned yet;
 *  - repaint(reason): repaint the owning canvas completely from its own publication (never withdraw the sky);
 *  - report(reason|null): record, or clear, the host's scintillation error;
 *  - targetKey(): full accepted job identity shared across owners, used for handoff;
 *  - sceneKey(): identity of the displayed scene (the accepted frame / preview value), used only to re-arm.
 * tick() runs at most once per throttleMs; published() runs in the same turn as a new publication (bypassing the
 * throttle) so no presented frame shows base stars between two modulated frames. A failure never restores an
 * older plan over newer content: the layer withdraws and, if bytes it wrote may remain, the host repaints. The
 * failure is latched: no tick retries, and the publication caused by the driver's own repaint does not retry
 * either; the next other publication retries once. After 3 consecutive failures (no successful modulated write in
 * between) the layer is disabled until a publication with a different sceneKey(). A later successful publication
 * clears the report. */
export class NativeScintillationDriver{
 constructor(layer,host,{throttleMs=60}={}){this.layer=layer;this.host=host;this.throttleMs=throttleMs;this.last=-Infinity;this.publications=0;this.planned=-1;this.latched=null;this.failures=0;this.disabled=null;this.awaitRepaint=false;this.sample=null;}
 // Exchange only presentation time and modulation depth. Each receiving host
 // evaluates its own source identities, pixels and masks in its own plan.
 release(reason,restore=false){
  const sample=this.layer.modulated?this.sample:null;
  if(restore&&this.layer.holdsCanvasBytes()){
   try{this.layer.restore();}
   catch(error){this.failed(error);return null;}
  }
  this.sample=null;this.layer.withdraw(reason);this.layer.lastAt=null;this.planned=-1;
  return sample;
 }
 adopt(sample,snapshot,now){
  if(!sample||this.latched||this.disabled||this.layer.guard==='suspended')return;
  if(!sample.target||sample.target!==this.host.targetKey?.())return;
  const age=now-sample.at,utcAge=snapshot.utcMs-sample.utcMs;
  if(!(age>=0&&age<=scintModel.maxCadenceMs&&utcAge>=0&&utcAge<=scintModel.maxCadenceMs))return;
  if(scintillationFrameGate({...snapshot,cadenceMs:age}))return;
  const depth=Math.min(this.layer.depth,sample.depth);
  this.layer.shown={utcMs:sample.utcMs,depth};this.layer.lastAt=sample.at;
  this.sample={...sample,depth};
 }
 tick(snapshot,now){if(now-this.last<this.throttleMs)return false;this.last=now;return this.run(snapshot,now,false);}
 published(snapshot,now){
  this.publications++;
  if(this.disabled){if(this.host.sceneKey?.()===this.disabled.key){this.awaitRepaint=false;return false;}this.disabled=null;this.failures=0;}
  // The repaint this driver requested is not a retry opportunity: stay latched through it.
  if(this.awaitRepaint){this.awaitRepaint=false;return false;}
  const latched=this.latched;this.latched=null;const ok=this.run(snapshot,now,true);if(ok&&latched)this.host.report(null);return ok;
 }
 run(snapshot,now,republish,refreshGeometry=false){
  const measurementSpan=typeof beginNativeMeasurement==='function'?beginNativeMeasurement('scintillation'):null;
  const L=this.layer;
  try{
   const away=this.host.displayed();
   if(away){if(L.context)L.withdraw(away);this.planned=-1;return true;}
   if(this.latched)return false;
   // Inactive frame gate with nothing of ours on the canvas: no plan, no layout read, no timing change.
   const gate=scintillationFrameGate({reducedMotion:snapshot?.reducedMotion,paused:snapshot?.paused,timeScale:snapshot?.timeScale??1,cadenceMs:0,overlay:snapshot?.overlay===true});
   if(gate&&!L.holdsCanvasBytes()){L.idle(gate);return true;}
   const geometryExpired=L.geometryCache&&now-L.geometryCache.at>=1000;
   if(this.planned!==this.publications||!L.context||geometryExpired||refreshGeometry){
    const context=this.host.context(now);
    if(!context){
     // A moved calendar can await mask decode. Restore only the currently
     // displayed plan. A previous publication no longer owns these pixels.
     if(this.planned===this.publications&&L.context){L.restore();L.withdraw('awaiting current geometry');}
     this.planned=-1;return true;
    }
    L.prepare(context);this.planned=this.publications;
   }
   L.apply(snapshot,now,{republish});if(L.modulated){
    this.failures=0;
    if(!republish&&L.state.reason===null)this.sample={...L.shown,at:now,target:this.host.targetKey?.()};
   }else this.sample=null;
   return true;
  }catch(e){return this.failed(e);}
  finally{if(typeof endNativeMeasurement==='function')endNativeMeasurement(measurementSpan);}
 }
 failed(e){
  const L=this.layer;
  this.sample=null;
  const reason='error: '+String(e?.message??e),dirty=L.holdsCanvasBytes();
  L.withdraw(reason);this.planned=-1;this.latched=reason;this.host.report(reason);
  if(++this.failures>=3)this.disabled={key:this.host.sceneKey?.(),reason};
  if(dirty){
   this.awaitRepaint=true;
   try{this.host.repaint(reason);}
   catch(recoveryError){
    const detail=reason+'; repaint error: '+String(recoveryError?.message??recoveryError);
    this.latched=detail;L.withdraw(detail);this.host.report(detail);
    if(this.disabled)this.disabled.reason=detail;
   }
  }
  return false;
 }
}
