// Source-contract controls under a recording canvas adapter, with no native pixels.
// Derived from recovered cloud V3 controls 766f5fef78afaced7e699f3274b82a1f04683fc1490daed21d09689f28577e6b.
// Assertions/adapters are retained; imports and test reporting are the explicit portability delta.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as imported from '../../real-sky/native-composition.mjs';
const capture=imported.captureNativeCloudSnapshot;
assert.equal(typeof capture,'function','required opt-in captureNativeCloudSnapshot API absent');

// This adapter gives deterministic ownership and coordinate observations. Its
// nearest-neighbour draw and scalar alpha mask deliberately do NOT implement
// browser interpolation, premultiplication, colour space, clipping or blur.
// Filter strings are recorded, not evaluated. Byte assertions below are source
// semantics under this adapter and must never be relabelled native pixel PASS.
class Canvas {
 constructor(name='private'){
  this.name=name;this.isConnected=false;this._width=0;this._height=0;this._pixels=new Uint8ClampedArray();
  this.context=new Context(this);this.forbidRead=false;this.failContext=false;
 }
 get width(){if(this.forbidRead)throw new Error('live source width read');return this._width;}
 set width(value){this._width=value;this.resize();}
 get height(){if(this.forbidRead)throw new Error('live source height read');return this._height;}
 set height(value){this._height=value;this.resize();}
 get pixels(){if(this.forbidRead)throw new Error('live source pixel read');return this._pixels;}
 resize(){this._pixels=new Uint8ClampedArray(this._width*this._height*4);this.context?.resetState();}
 getContext(){if(this.forbidRead)throw new Error('live source context read');return this.failContext?null:this.context;}
}
class Context {
 constructor(canvas){this.canvas=canvas;this.draws=[];this.gradients=[];this.afterDraw=null;this.afterRead=null;this.returnBorrowed=false;this.resetState();}
 resetState(){this.globalAlpha=1;this.globalCompositeOperation='source-over';this.filter='none';this.fillStyle=null;}
 resetTransform(){}
 clearRect(){this.canvas.pixels.fill(0);}
 drawImage(source,x,y,width=source.width,height=source.height){
  const src=source.pixels,sw=source.width,sh=source.height,c=this.canvas;
  this.draws.push({source,sourceWidth:sw,sourceHeight:sh,x,y,width,height,filter:this.filter,alpha:this.globalAlpha});
  for(let py=0;py<c.height;py++)for(let px=0;px<c.width;px++){
   const fx=(px+.5-x)/width,fy=(py+.5-y)/height;
   if(fx<0||fx>=1||fy<0||fy>=1)continue;
   const from=4*(Math.floor(fy*sh)*sw+Math.floor(fx*sw)),to=4*(py*c.width+px);
   for(let k=0;k<4;k++)c.pixels[to+k]=src[from+k]*(k===3?this.globalAlpha:1);
  }
  this.afterDraw?.();
 }
 createLinearGradient(x0,y0,x1,y1){
  const gradient={x0,y0,x1,y1,stops:[],addColorStop(at,colour){this.stops.push([at,colour.includes('rgba')?0:1]);}};
  this.gradients.push(gradient);return gradient;
 }
 fillRect(){
  assert.equal(this.globalCompositeOperation,'destination-in');
  const g=this.fillStyle,c=this.canvas;
  for(let y=0;y<c.height;y++){
   const t=(y+.5-g.y0)/(g.y1-g.y0);let alpha=g.stops.at(-1)[1];
   if(t<=g.stops[0][0])alpha=g.stops[0][1];
   else for(let i=1;i<g.stops.length;i++)if(t<=g.stops[i][0]){
    const [at,a]=g.stops[i],[prev,b]=g.stops[i-1];alpha=b+(a-b)*(t-prev)/(at-prev);break;
   }
   for(let x=0;x<c.width;x++){
    const offset=4*(y*c.width+x);c.pixels[offset+3]*=alpha;
    if(c.pixels[offset+3]===0)for(let k=0;k<3;k++)c.pixels[offset+k]=0;
   }
  }
 }
 getImageData(){const data=this.returnBorrowed?this.canvas.pixels:this.canvas.pixels.slice();this.afterRead?.();return {data};}
}
function paint(source,seed=11,alpha=128){
 for(let y=0;y<source.height;y++)for(let x=0;x<source.width;x++){
  const i=4*(y*source.width+x);source.pixels.set([(seed+13*x+7*y)%256,37,91,alpha],i);
 }
}
function fixture(overrides={}){
 const source=new Canvas('native-source');source.width=8;source.height=100;paint(source);
 const made=[],state={current:true,throwCurrent:false};
 const bounds={left:0,top:0,width:8,height:100},destination={bounds:{...bounds},width:8,height:100};
 const args={source,bounds,destination,filter:'none',projection:{is2D:true,a:1,b:0,c:0,d:1},displayWeight:.5,authority:Object.freeze({epoch:7}),
  current:()=>{if(state.throwCurrent)throw new Error('unavailable authority');return state.current;},
  canvasFactory:()=>{const c=new Canvas();made.push(c);return c;},...overrides};
 return {source,made,state,args,start:()=>capture(args)};
}
function crop(bytes,fullWidth,left,top,width,height){
 const result=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)result.set(bytes.subarray(4*((top+y)*fullWidth+left),4*((top+y)*fullWidth+left+width)),4*y*width);
 return result;
}
// Register the preserved controls as ordinary Node tests against the actual module.
const check=(id,fn)=>test(id,{concurrency:false},fn);
function expectReject(args,pattern){assert.throws(()=>capture(args),pattern);}

check('C01-original-144x232-copy-not-logical-upsample',()=>{
 const f=fixture();f.source.width=144;f.source.height=232;paint(f.source);const s=f.start();
 assert.equal(f.made[0].width,144);assert.equal(f.made[0].height,232);
 assert.equal(f.made[0].context.draws[0].width,144);assert.equal(f.made[0].context.draws[0].height,232);
 s.sampleRaw({left:0,top:5,width:8,height:12,dpr:1});
 assert.equal(f.made[1].context.draws.at(-1).source,f.made[0]);s.dispose();
});
check('C02-same-authority-source-redraw-keeps-captured-A',()=>{
 const f=fixture(),s=f.start(),a=s.sampleLogical();paint(f.source,151,211);
 assert.deepEqual(s.sampleLogical(),a);assert.equal(s.metadata.authority,f.args.authority);
 const next=f.start();assert.notDeepEqual(next.sampleLogical(),a);s.dispose();next.dispose();
});
check('C03-source-and-DOM-forbidden-after-capture',()=>{
 const f=fixture(),s=f.start();f.source.forbidRead=true;
 const oldDoc=globalThis.document,oldStyle=globalThis.getComputedStyle;
 globalThis.document=new Proxy({},{get(){throw new Error('live DOM read');}});
 globalThis.getComputedStyle=()=>{throw new Error('live style read');};
 try{s.sampleLogical();s.sampleRaw({left:1,top:6,width:3,height:5,dpr:1});assert.equal(s.current(),true);}
 finally{globalThis.document=oldDoc;globalThis.getComputedStyle=oldStyle;s.dispose();}
});
check('C04-native-weight-is-metadata-never-applied-twice',()=>{
 const f=fixture(),s=f.start(),a=s.sampleLogical();assert.equal(a[4*(10*8+2)+3],128);
 const other=capture({...f.args,displayWeight:.27});assert.deepEqual(other.sampleLogical(),a);
 assert.equal(s.metadata.displayWeight,.5);assert.equal(other.metadata.displayWeight,.27);
 assert.equal(Object.hasOwn(s.metadata,'cloudFactor'),false);s.dispose();other.dispose();
});
check('C05-new-output-even-with-borrowed-adapter-readback',()=>{
 const f=fixture(),s=f.start();f.made[1].context.returnBorrowed=true;
 const a=s.sampleLogical(),saved=a.slice(),b=s.sampleLogical();assert.notEqual(a,b);a.fill(255);
 assert.deepEqual(s.sampleLogical(),saved);assert.deepEqual(b,saved);s.dispose();
});
check('C06-input-bound-and-projection-aliases-cannot-retarget',()=>{
 const f=fixture(),s=f.start(),a=s.sampleLogical();
 f.args.bounds.left=40;f.args.destination.bounds.top=90;f.args.destination.width=77;f.args.projection.a=9;
 assert.deepEqual(s.sampleLogical(),a);assert.equal(s.metadata.bounds.left,0);assert.equal(s.metadata.projection.a,1);
 assert.throws(()=>{s.metadata.bounds.left=1;},TypeError);assert.throws(()=>{s.metadata.maskStops[1]=.5;},TypeError);s.dispose();
});
check('C07-equalbounds-logical-and-device-use-identical-mapping',()=>{
 const f=fixture(),s=f.start();assert.deepEqual(s.sampleLogical(),s.sampleRaw({left:0,top:0,width:8,height:100,dpr:1}));s.dispose();
});
check('C08-cropped-device-equals-same-mapping-full-region',()=>{
 const f=fixture(),s=f.start(),full=s.sampleRaw({left:0,top:0,width:8,height:100,dpr:1});
 assert.deepEqual(s.sampleRaw({left:2,top:7,width:4,height:21,dpr:1}),crop(full,8,2,7,4,21));s.dispose();
});
check('C09-unequal-source-destination-bounds-map-explicitly',()=>{
 const f=fixture();f.args.bounds={left:11.25,top:21.75,width:8,height:100};
 f.args.destination={bounds:{left:10,top:20,width:12,height:120},width:12,height:120};const s=f.start();
 assert.deepEqual(s.sampleLogical(),s.sampleRaw({left:10,top:20,width:12,height:120,dpr:1}));
 const d=f.made[1].context.draws.at(-1);assert.deepEqual([d.x,d.y,d.width,d.height],[1.25,1.75,8,100]);s.dispose();
});
check('C10-fractional-origin-and-DPR-are-captured',()=>{
 const f=fixture();f.args.bounds={left:10.25,top:20.5,width:8,height:100};const s=f.start();
 s.sampleRaw({left:20,top:41,width:17,height:200,dpr:2});const d=f.made[1].context.draws.at(-1);
 assert.deepEqual([d.x,d.y,d.width,d.height],[.5,0,16,200]);s.dispose();
});
check('C11-filter-uses-full-CSS-projection-and-output-scale',()=>{
 const f=fixture({filter:'blur(0.55px)',projection:{is2D:true,a:2,b:0,c:0,d:2}}),s=f.start();
 s.sampleRaw({left:0,top:0,width:12,height:150,dpr:1.5});
 assert.equal(f.made[1].context.draws.at(-1).filter,`blur(${.55*1.5*2}px)`);
 assert.equal(f.made[1].context.filter,'none');s.dispose();
});
check('C12-mask-stops-and-origin-survive-fractional-crop',()=>{
 const f=fixture();f.args.bounds={left:0,top:10.25,width:8,height:100};const s=f.start();
 s.sampleRaw({left:0,top:20,width:16,height:80,dpr:2});const g=f.made[1].context.gradients.at(-1);
 assert.deepEqual([g.y0,g.y1],[.5,200.5]);assert.deepEqual(g.stops,[[0,0],[.03,1],[.24,1],[.34,0],[1,0]]);s.dispose();
});
check('C13-prefix-rows-do-not-shorten-native-mask',()=>{
 const f=fixture(),s=f.start(),full=s.sampleLogical(),prefix=s.sampleLogical({rows:20});
 assert.deepEqual(prefix,full.slice(0,8*20*4));assert.equal(f.made[1].context.gradients.at(-1).y1,100);s.dispose();
});
check('C14-original-alpha-preserved-before-native-mask',()=>{
 const f=fixture();paint(f.source,11,91);const s=f.start(),a=s.sampleLogical();
 assert.equal(a[4*(10*8)+3],91);assert.ok(a[4*8+3]>0&&a[4*8+3]<91);assert.equal(a[4*(40*8)+3],0);s.dispose();
});
check('C15-mask-extended-clear-and-rows-restored-between-samples',()=>{
 const f=fixture(),s=f.start(),full=s.sampleLogical();s.sampleLogical({rows:1});assert.deepEqual(s.sampleLogical(),full);
 assert.ok(s.sampleRaw({left:200,top:0,width:8,height:100,dpr:1}).every(v=>v===0));s.dispose();
});
check('C16-different-selected-bounds-and-extents-reject',()=>{
 const f=fixture(),s=f.start();assert.throws(()=>s.sampleLogical({bounds:{left:1,top:0,width:8,height:100}}),/destination changed/);
 assert.throws(()=>s.sampleLogical({width:9}),/destination changed/);assert.throws(()=>s.sampleLogical({rows:101}),/destination changed/);s.dispose();
});
check('C17-unknown-rotated-skewed-reflected-and-nonuniform-projection-reject',()=>{
 for(const projection of [null,{}, {is2D:false,a:1,b:0,c:0,d:1},{is2D:true,a:1,b:.1,c:0,d:1},{is2D:true,a:1,b:0,c:.1,d:1},{is2D:true,a:-1,b:0,c:0,d:-1},{is2D:true,a:1,b:0,c:0,d:2}]){
  const f=fixture({projection});expectReject(f.args,/positive uniform/);assert.equal(f.made.length,0);
 }
});
check('C18-nonuniform-logical-destination-with-no-filter-maps-both-axes',()=>{
 const f=fixture();f.args.destination.bounds.height=101;const s=f.start();s.sampleLogical();
 const d=f.made[1].context.draws.at(-1);assert.equal(d.width,8);assert.equal(d.height,100/(101/100));
 assert.equal(d.filter,'none');s.dispose();
});
check('C19-unknown-and-malformed-filter-reject',()=>{
 for(const filter of [undefined,'','blur(1..2px)','blur(-1px)','brightness(0.5)','blur(1px) opacity(.5)']){
  const f=fixture({filter});expectReject(f.args,/Unsupported captured cloud filter/);assert.equal(f.made.length,0);
 }
});
check('C20-bounds-dimensions-weight-and-crop-budget-reject',()=>{
 for(const patch of [{bounds:{left:NaN,top:0,width:8,height:100}},{displayWeight:-.1},{displayWeight:1.1},{destination:{bounds:{left:0,top:0,width:8,height:100},width:0,height:100}},
  {destination:{bounds:{left:0,top:0,width:8,height:100},width:8,height:100,localSize:{width:0,height:100}}}]){
  const f=fixture(patch);expectReject(f.args,/bounds|weight|budget|extent/);
 }
 const f=fixture(),s=f.start();for(const crop of [{left:.5,top:0,width:8,height:1,dpr:1},{left:0,top:0,width:8,height:1,dpr:0},{left:0,top:0,width:2048,height:2048,dpr:1}])assert.throws(()=>s.sampleRaw(crop),/crop|budget/);s.dispose();
});
check('C21-invalid-before-capture-does-not-allocate',()=>{
 const f=fixture();f.state.current=false;expectReject(f.args,/no longer current/);assert.equal(f.made.length,0);
});
check('C22-invalid-during-copy-releases-only-private-storage',()=>{
 const f=fixture();f.args.canvasFactory=()=>{const c=new Canvas();f.made.push(c);if(f.made.length===1)c.context.afterDraw=()=>{f.state.current=false;};return c;};
 expectReject(f.args,/no longer current/);assert.ok(f.made.every(c=>c.width===0&&c.height===0));assert.equal(f.source.width,8);
});
check('C23-invalid-during-read-returns-no-buffer-and-stays-revoked',()=>{
 const f=fixture(),s=f.start();f.made[1].context.afterRead=()=>{f.state.current=false;};
 assert.throws(()=>s.sampleLogical(),/no longer current/);f.state.current=true;assert.equal(s.current(),false);
 assert.throws(()=>s.sampleLogical(),/no longer current/);s.dispose();
});
check('C24-current-error-revokes-permanently',()=>{
 const f=fixture(),s=f.start();f.state.throwCurrent=true;assert.equal(s.current(),false);f.state.throwCurrent=false;
 assert.equal(s.current(),false);assert.throws(()=>s.sampleLogical(),/no longer current/);s.dispose();
});
check('C25-first-factory-source-alias-leaves-source-untouched',()=>{
 const f=fixture(),before=f.source.pixels.slice();f.args.canvasFactory=()=>f.source;expectReject(f.args,/private canvases/);
 assert.equal(f.source.width,8);assert.equal(f.source.height,100);assert.deepEqual(f.source.pixels,before);
});
check('C26-second-factory-source-alias-leaves-source-untouched',()=>{
 const f=fixture(),before=f.source.pixels.slice();let calls=0;const owned=new Canvas();owned.width=9;owned.height=9;
 f.args.canvasFactory=()=>++calls===1?owned:f.source;expectReject(f.args,/private canvases/);
 assert.equal(owned.width,0);assert.equal(owned.height,0);assert.equal(f.source.width,8);assert.deepEqual(f.source.pixels,before);
});
check('C27-connected-factory-canvas-never-enters-cleanup',()=>{
 const f=fixture(),foreign=new Canvas();foreign.width=19;foreign.height=23;paint(foreign);foreign.isConnected=true;
 const before=foreign.pixels.slice();f.args.canvasFactory=()=>foreign;expectReject(f.args,/private canvases/);
 assert.equal(foreign.width,19);assert.equal(foreign.height,23);assert.deepEqual(foreign.pixels,before);
});
check('C28-duplicate-private-factory-and-null-context-clean-up',()=>{
 const f=fixture(),one=new Canvas();f.args.canvasFactory=()=>one;expectReject(f.args,/private canvases/);assert.equal(one.width,0);
 const g=fixture();g.args.canvasFactory=()=>{const c=new Canvas();c.failContext=true;g.made.push(c);return c;};
 expectReject(g.args,/unavailable/);assert.ok(g.made.every(c=>c.width===0&&c.height===0));assert.equal(g.source.width,8);
});
check('C29-dispose-is-terminal-idempotent-and-source-safe',()=>{
 const f=fixture(),s=f.start(),original=f.source.pixels.slice();assert.equal(s.dispose(),true);assert.equal(s.dispose(),false);
 assert.equal(s.current(),false);assert.throws(()=>s.sampleLogical(),/no longer current/);assert.ok(f.made.every(c=>c.width===0&&c.height===0));
 assert.equal(f.source.width,8);assert.deepEqual(f.source.pixels,original);
});
check('C30-source-dimension-change-during-copy-rejects',()=>{
 const f=fixture();f.args.canvasFactory=()=>{const c=new Canvas();f.made.push(c);if(f.made.length===1)c.context.afterDraw=()=>{f.source.width=7;};return c;};
 expectReject(f.args,/dimensions changed/);assert.ok(f.made.every(c=>c.width===0&&c.height===0));
});
check('C31-legacy-capture-body-and-entry-path-retained',()=>{
 assert.equal(typeof imported.NativeForegroundCapture,'function');
 const body=imported.NativeForegroundCapture.prototype.capture.toString();
 assert.ok(body.includes('window.SalahNativeSkyHost.reconcileClouds(true)'));
 assert.equal(body.includes('captureNativeCloudSnapshot'),false);
});

// Explicit recording-only resource. It does not load an SVG or compute blur.
const fakeFilterValue='url("data:image/svg+xml,%3Csvg%2F%3E#a2-cloud-blur")';
function researchFixture({ready=true}={}){
 const f=fixture({filter:'blur(.55px)'});f.args.bounds={left:21,top:21,width:323,height:528,right:344,bottom:549};
 f.args.destination={bounds:{...f.args.bounds},width:325,height:530,localSize:{width:323,height:528}};
 const resourceState={ready,failed:false,disposed:0,record:null,plan:null};
 f.args.researchLogicalFilterFactory=plan=>{
  resourceState.plan=plan;
  return resourceState.record={schema:'research-native-cloud-filter/1',plan,value:fakeFilterValue,
   isReady:()=>resourceState.ready,current:()=>!resourceState.failed&&!resourceState.disposed,
   whenReady:async()=>{if(!resourceState.ready||resourceState.failed)throw new Error('mock resource unavailable');},
   dispose:()=>{resourceState.disposed++;}};
 };
 return {...f,resourceState};
}
check('C32-native-border-plan-retains-both-axes-and-refuses-missing-filter',()=>{
 const f=researchFixture();f.args.researchLogicalFilterFactory=null;const s=f.start(),p=s.metadata.logicalPlan;
 assert.equal(p.stepX,323/325);assert.equal(p.stepY,528/530);assert.notEqual(p.stepX,p.stepY);
 assert.equal(p.sigmaX,.55/(323/325));assert.equal(p.sigmaY,.55/(528/530));assert.notEqual(p.sigmaX,p.sigmaY);
 assert.equal(p.filterKind,'two-axis-required');assert.equal(s.logicalReady(),false);
 assert.throws(()=>s.sampleLogical(),/Two-axis cloud filter/);
 assert.equal(s.sampleRaw({left:21,top:21,width:30,height:40,dpr:1}).length,30*40*4);s.dispose();
});
check('C33-native-border-research-receipt-maps-full-logical-extent',()=>{
 const f=researchFixture(),s=f.start();assert.equal(s.logicalReady(),true);assert.equal(s.sampleLogical().length,325*530*4);
 const d=f.made[1].context.draws.at(-1),g=f.made[1].context.gradients.at(-1);
 assert.deepEqual([d.x,d.y,d.width,d.height],[0,0,325,530]);assert.deepEqual([g.y0,g.y1],[0,530]);
 assert.equal(d.source,f.made[0]);assert.equal(d.filter,fakeFilterValue);assert.equal(f.resourceState.plan,s.metadata.logicalPlan);
 assert.equal(s.metadata.logicalFilterScope,'research-only; no canonical admission');s.dispose();
});
check('C34-static-uniform-1p1-counterexample-uses-canonical-affine-steps',()=>{
 const f=fixture({filter:'blur(.55px)',projection:{is2D:true,a:1.1,b:0,c:0,d:1.1}});
 f.args.bounds={left:0,top:0,width:325*1.1,height:530*1.1};f.args.destination={bounds:{...f.args.bounds},width:325,height:530};
 assert.notEqual(325/f.args.bounds.width,530/f.args.bounds.height);
 const s=f.start(),p=s.metadata.logicalPlan;assert.equal(p.stepX,1.1);assert.equal(p.stepY,1.1);assert.equal(p.filterKind,'scalar');
 assert.equal(p.sigmaX,.55);assert.equal(p.sigmaY,.55);assert.equal(s.sampleLogical().length,325*530*4);s.dispose();
});
check('C35-captured-local-extent-admits-uniform-scale-without-quotient-inference',()=>{
 for(const [width,height,k] of [[357.5,583,1.1],[487.5,795,1.5],[325*.7877000000000001,530*.7877000000000001,.7877000000000001]]){
  const f=fixture({filter:'blur(.55px)',projection:{is2D:true,a:k,b:0,c:0,d:k}});
  f.args.bounds={left:20,top:20,width,height};f.args.destination={bounds:{...f.args.bounds},width:325,height:530,localSize:{width:325,height:530}};
  const s=f.start(),p=s.metadata.logicalPlan;assert.equal(p.stepX,k);assert.equal(p.stepY,k);assert.equal(p.filterKind,'scalar');
  assert.equal(p.mappingBasis,'captured-css-local-extent-and-uniform-projection');f.args.destination.localSize.width=1;
  s.sampleLogical();assert.equal(f.made[1].context.draws.at(-1).filter,'blur(0.55px)');assert.equal(p.localSize.width,325);s.dispose();
 }
});
check('C36-actual-nonuniform-CSS-matrix-still-rejects-without-epsilon',()=>{
 const f=fixture({projection:{is2D:true,a:1.1,b:0,c:0,d:1.1000000000000003}});
 expectReject(f.args,/positive uniform/);assert.equal(f.made.length,0);
});
check('C37-original-Moon-bottom-endpoint-operation-order',()=>{
 const f=fixture();f.args.bounds={left:0,top:.1,width:325,height:528,bottom:528.1};const s=f.start();
 s.sampleRaw({left:0,top:17,width:147,height:121,dpr:.75});const g=f.made[1].context.gradients.at(-1);
 assert.notEqual(528.1*.75-17,(.1*.75-17)+528*.75);assert.equal(g.y1,528.1*.75-17);
 assert.equal(s.metadata.bounds.bottom,528.1);s.dispose();
});
check('C38-captured-endpoints-are-owned-and-explicit-retargeting-rejects',()=>{
 const f=fixture();f.args.bounds.bottom=100;f.args.destination.bounds.bottom=100;const s=f.start();f.args.bounds.bottom=1000;
 s.sampleRaw({left:0,top:0,width:8,height:100,dpr:1});assert.equal(f.made[1].context.gradients.at(-1).y1,100);
 assert.throws(()=>s.sampleLogical({bounds:{left:0,top:0,width:8,height:100,bottom:101}}),/destination changed/);s.dispose();
});
check('C39-pending-research-resource-refuses-logical-without-silent-blur',()=>{
 const f=researchFixture({ready:false}),s=f.start();assert.equal(s.current(),true);assert.equal(s.logicalReady(),false);
 assert.throws(()=>s.sampleLogical(),/Two-axis cloud filter/);assert.equal(f.made[1].context.draws.length,0);
 s.sampleRaw({left:21,top:21,width:20,height:20,dpr:1});assert.equal(f.made[1].context.draws.at(-1).filter,'blur(0.55px)');
 f.resourceState.ready=true;assert.equal(s.logicalReady(),true);s.sampleLogical();s.dispose();
});
check('C40-resource-value-and-method-aliases-are-captured-once',()=>{
 const f=researchFixture(),s=f.start();f.resourceState.record.value='blur(999px)';f.resourceState.record.isReady=()=>false;
 s.sampleLogical();assert.equal(f.made[1].context.draws.at(-1).filter,fakeFilterValue);s.dispose();
});
check('C41-research-resource-failure-during-read-yields-no-logical-result',()=>{
 const f=researchFixture(),s=f.start();f.made[1].context.afterRead=()=>{f.resourceState.failed=true;};
 assert.throws(()=>s.sampleLogical(),/filter changed during sampling/);assert.equal(s.logicalReady(),false);s.dispose();
});
check('C42-filter-factory-failure-cleans-only-owned-canvases',()=>{
 const f=researchFixture(),before=f.source.pixels.slice();f.args.researchLogicalFilterFactory=()=>{throw new Error('resource setup failed');};
 expectReject(f.args,/setup failed/);assert.ok(f.made.every(c=>c.width===0&&c.height===0));assert.deepEqual(f.source.pixels,before);
});
check('C43-unbound-or-external-filter-resource-is-not-admitted',()=>{
 for(const mode of ['wrong-plan','external-url']){
  const f=researchFixture(),factory=f.args.researchLogicalFilterFactory;
  f.args.researchLogicalFilterFactory=plan=>{const r=factory(plan);if(mode==='wrong-plan')r.plan={...plan};else r.value='url("https://example.invalid/filter.svg#f")';return r;};
  expectReject(f.args,/Unbound research cloud filter/);assert.ok(f.made.every(c=>c.width===0&&c.height===0));
 }
});
check('C44-resource-disposal-is-once-and-foreign-source-stays-intact',()=>{
 const f=researchFixture(),s=f.start(),before=f.source.pixels.slice();assert.equal(s.dispose(),true);assert.equal(s.dispose(),false);
 assert.equal(f.resourceState.disposed,1);assert.equal(s.logicalReady(),false);assert.deepEqual(f.source.pixels,before);
});
check('C45-native-weight-still-not-reapplied-in-ellipse-research-route',()=>{
 const f=researchFixture();f.args.displayWeight=.27;const s=f.start(),bytes=s.sampleLogical();
 assert.equal(bytes[4*(50*325+10)+3],128);assert.equal(s.metadata.displayWeight,.27);s.dispose();
});
const asyncCheck=check;
await asyncCheck('C46-original-currentness-rechecked-after-resource-wait',async()=>{
 const f=researchFixture({ready:false});let release;const pending=new Promise(resolve=>{release=resolve;});const factory=f.args.researchLogicalFilterFactory;
 f.args.researchLogicalFilterFactory=plan=>{const r=factory(plan);r.whenReady=()=>pending.then(()=>{f.resourceState.ready=true;});return r;};
 const s=f.start(),waiting=s.whenLogicalReady();f.state.current=false;release();await assert.rejects(waiting,/no longer current/);
 f.state.current=true;assert.equal(s.current(),false);s.dispose();
});
await asyncCheck('C47-ready-research-resource-does-not-grant-canonical-acceptance',async()=>{
 const f=researchFixture(),s=f.start();assert.equal(await s.whenLogicalReady(),true);
 assert.equal(s.metadata.logicalFilterScope,'research-only; no canonical admission');s.dispose();
 await assert.rejects(s.whenLogicalReady(),/no longer current/);
});

// V3 contrary controls. C01-C47 above retain their exact V2 assertions.
const externalFilterValue='url("https://example.invalid/cloud.svg#a2-cloud-blur")';
const privateReleased=f=>f.made.every(c=>c.width===0&&c.height===0);
check('C48-exact-independent-compound-reference-is-rejected',()=>{
 const f=researchFixture(),factory=f.args.researchLogicalFilterFactory,before=f.source.pixels.slice();
 f.args.researchLogicalFilterFactory=plan=>({...factory(plan),value:fakeFilterValue+' '+externalFilterValue});
 let s,error;try{s=f.start();s.sampleLogical({rows:1});}catch(e){error=e;}finally{s?.dispose();}
 assert.ok(error,'compound resource must not be admitted');assert.match(error.message,/Unbound research cloud filter/);
 assert.equal(f.resourceState.disposed,0);assert.equal(privateReleased(f),true);assert.deepEqual(f.source.pixels,before);
});
check('C49-whole-reference-grammar-rejects-escapes-malformed-and-extra-tokens',()=>{
 const invalid=[
  'url("data:image/svg+xml,bad%#a2-cloud-blur")',
  'url("data:image/svg+xml,%GG#a2-cloud-blur")',
  'url("data:image/svg+xml,<svg/>#a2-cloud-blur")',
  'url("data:image/svg+xml,%3Csvg%2F%3E#other#a2-cloud-blur")',
  'url("data:image/svg+xml,abc\\22#a2-cloud-blur")',
  fakeFilterValue+' '+fakeFilterValue,
  fakeFilterValue+'\n',fakeFilterValue+' ', ' '+fakeFilterValue,
  'url("data:image/svg+xml,#a2-cloud-blur")'
 ];
 for(const value of invalid){
  const f=researchFixture(),factory=f.args.researchLogicalFilterFactory;
  f.args.researchLogicalFilterFactory=plan=>({...factory(plan),value});
  let s,error;try{s=f.start();}catch(e){error=e;}finally{s?.dispose();}
  assert.ok(error,'malformed or multiple reference was admitted: '+JSON.stringify(value));
  assert.match(error.message,/Unbound research cloud filter/);assert.equal(f.resourceState.disposed,0);assert.equal(privateReleased(f),true);
 }
});
check('C50-one-encoded-data-reference-preserves-admitted-value',()=>{
 const xml='<svg xmlns="http://www.w3.org/2000/svg"><g id="a2-cloud-blur" data-label="()!~*\'-._ "/></svg>';
 for(const payload of [encodeURIComponent(xml),encodeURIComponent(xml).replace(/%[0-9A-F]{2}/g,x=>x.toLowerCase())]){
  const value='url("data:image/svg+xml,'+payload+'#a2-cloud-blur")',f=researchFixture(),factory=f.args.researchLogicalFilterFactory;
  f.args.researchLogicalFilterFactory=plan=>({...factory(plan),value});const s=f.start();
  try{s.sampleLogical({rows:1});assert.equal(f.made[1].context.draws.at(-1).filter,value);}finally{s.dispose();}
  assert.equal(f.resourceState.disposed,1);
 }
});
check('C51-independent-fourth-read-accessor-cannot-change-used-value',()=>{
 const f=researchFixture(),factory=f.args.researchLogicalFilterFactory;let reads=0;
 f.args.researchLogicalFilterFactory=plan=>{const r=factory(plan);Object.defineProperty(r,'value',{get(){return ++reads<=3?fakeFilterValue:externalFilterValue;}});return r;};
 const s=f.start();try{s.sampleLogical({rows:1});assert.equal(reads,1);assert.equal(f.made[1].context.draws.at(-1).filter,fakeFilterValue);}
 finally{s.dispose();}
});
check('C52-invalid-first-accessor-value-is-not-replaced-before-validation',()=>{
 const f=researchFixture(),factory=f.args.researchLogicalFilterFactory;let reads=0;
 f.args.researchLogicalFilterFactory=plan=>{const r=factory(plan);Object.defineProperty(r,'value',{get(){return ++reads===1?externalFilterValue:fakeFilterValue;}});return r;};
 let s,error;try{s=f.start();}catch(e){error=e;}finally{s?.dispose();}
 assert.ok(error,'the first captured external reference must reject');assert.match(error.message,/Unbound research cloud filter/);
 assert.equal(reads,1);assert.equal(f.resourceState.disposed,0);assert.equal(privateReleased(f),true);
});
await asyncCheck('C53-all-resource-fields-and-methods-are-read-once-and-bound',async()=>{
 const f=researchFixture(),reads={},calls={isReady:0,current:0,whenReady:0,dispose:0};let record;
 f.args.researchLogicalFilterFactory=plan=>{
  record={};const values={schema:'research-native-cloud-filter/1',plan,value:fakeFilterValue};
  for(const name of Object.keys(calls))values[name]=function(){assert.equal(this,record);calls[name]++;return name==='whenReady'?Promise.resolve(true):true;};
  for(const [name,value] of Object.entries(values))Object.defineProperty(record,name,{get(){reads[name]=(reads[name]??0)+1;
   if(reads[name]>1&&typeof value==='function')return function(){throw new Error('replacement accessor method '+name);};return value;}});
  return record;
 };
 const s=f.start();try{assert.equal(await s.whenLogicalReady(),true);s.sampleLogical({rows:1});assert.equal(s.logicalReady(),true);}
 finally{s.dispose();}
 assert.deepEqual(reads,{schema:1,plan:1,value:1,isReady:1,current:1,whenReady:1,dispose:1});
 for(const name of ['isReady','current','whenReady'])assert.ok(calls[name]>0,name+' must use its captured function');
 assert.equal(calls.dispose,1);assert.equal(privateReleased(f),true);
});
check('C54-invalid-first-method-accessor-retains-factory-ownership',()=>{
 for(const name of ['isReady','current','whenReady','dispose']){
  const f=researchFixture(),factory=f.args.researchLogicalFilterFactory;let reads=0;
  f.args.researchLogicalFilterFactory=plan=>{const r=factory(plan),method=r[name];Object.defineProperty(r,name,{get(){return ++reads===1?null:method;}});return r;};
  assert.throws(()=>f.start(),/Unbound research cloud filter/);assert.equal(reads,1);assert.equal(f.resourceState.disposed,0);assert.equal(privateReleased(f),true);
 }
});
check('C55-throwing-resource-accessor-cleans-canvases-without-taking-resource',()=>{
 for(const name of ['schema','plan','value','isReady','current','whenReady','dispose']){
  const f=researchFixture(),factory=f.args.researchLogicalFilterFactory,before=f.source.pixels.slice();let reads=0;
  f.args.researchLogicalFilterFactory=plan=>{const r=factory(plan);Object.defineProperty(r,name,{get(){reads++;throw new Error('injected field failure '+name);}});return r;};
  assert.throws(()=>f.start(),new RegExp('injected field failure '+name));assert.equal(reads,1);
  assert.equal(f.resourceState.disposed,0);assert.equal(privateReleased(f),true);assert.deepEqual(f.source.pixels,before);
 }
});
await asyncCheck('C56-captured-functions-cannot-substitute-their-own-bind-method',async()=>{
 const f=researchFixture(),factory=f.args.researchLogicalFilterFactory;let bindReads=0;
 f.args.researchLogicalFilterFactory=plan=>{const r=factory(plan);for(const name of ['isReady','current','whenReady','dispose'])
  Object.defineProperty(r[name],'bind',{get(){bindReads++;throw new Error('uncaptured method substitution');}});return r;};
 const s=f.start();try{assert.equal(await s.whenLogicalReady(),true);s.sampleLogical({rows:1});}finally{s.dispose();}
 assert.equal(bindReads,0);assert.equal(f.resourceState.disposed,1);
});
function reciprocalCollisionFixture({local=true,filter='blur(.55px)',research=false}={}){
 const f=researchFixture(),width=235.04,height=383.29600000000005;
 f.args.bounds={left:0,top:0,width,height,right:width,bottom:height};
 f.args.destination={bounds:{...f.args.bounds},width:325,height:530,...(local?{localSize:{width,height}}:{})};
 f.args.filter=filter;if(!research)f.args.researchLogicalFilterFactory=null;return f;
}
check('C57-exact-independent-local-step-collision-keeps-distinct-sigmas',()=>{
 const f=reciprocalCollisionFixture(),x=235.04/325,y=383.29600000000005/530;
 assert.notEqual(x,y);assert.equal(1/x,1/y);assert.notEqual(.55/x,.55/y);
 const s=f.start();try{const p=s.metadata.logicalPlan;assert.equal(p.legacyScalar,false);assert.equal(p.filterKind,'two-axis-required');
  assert.equal(p.sigmaX,.55/x);assert.equal(p.sigmaY,.55/y);assert.equal(s.logicalReady(),false);assert.throws(()=>s.sampleLogical(),/Two-axis cloud filter/);
 }finally{s.dispose();}
});
check('C58-measured-basis-reciprocal-collision-also-keeps-both-axes',()=>{
 const f=reciprocalCollisionFixture({local:false}),s=f.start();try{const p=s.metadata.logicalPlan;
  assert.notEqual(p.stepX,p.stepY);assert.equal(p.scaleX,p.scaleY);assert.equal(p.legacyScalar,false);
  assert.equal(p.sigmaX,.55/(235.04/325));assert.equal(p.sigmaY,.55/(383.29600000000005/530));
  assert.equal(p.filterKind,'two-axis-required');assert.equal(s.logicalReady(),false);
 }finally{s.dispose();}
});
check('C59-collision-research-plan-retains-original-deviations',()=>{
 const f=reciprocalCollisionFixture({research:true}),s=f.start();try{const p=s.metadata.logicalPlan;
  assert.equal(f.resourceState.plan,p);assert.equal(p.legacyScalar,false);assert.notEqual(p.sigmaX,p.sigmaY);
  s.sampleLogical({rows:1});assert.equal(f.made[1].context.draws.at(-1).filter,fakeFilterValue);
  assert.deepEqual(p.draw,{x:0,y:0,width:325,height:530,maskTop:0,maskBottom:530});
 }finally{s.dispose();}
 assert.equal(f.resourceState.disposed,1);
});
check('C60-zero-deviation-does-not-prove-uniform-affine-basis',()=>{
 for(const filter of ['none','blur(0px)']){
  const f=reciprocalCollisionFixture({filter}),s=f.start();try{const p=s.metadata.logicalPlan;
   assert.equal(p.sigmaX,0);assert.equal(p.sigmaY,0);assert.equal(p.legacyScalar,false);assert.equal(s.logicalReady(),true);
   s.sampleLogical({rows:1});assert.equal(f.made[1].context.draws.at(-1).filter,filter);
  }finally{s.dispose();}
 }
});
check('C61-genuine-uniform-map-keeps-different-exact-legacy-expression',()=>{
 assert.notEqual(.55/.6,.55*325/195);
 for(const local of [false,true]){
  const f=fixture({filter:'blur(.55px)'});f.args.bounds={left:15.25,top:20.5,width:195,height:318};
  f.args.destination={bounds:{...f.args.bounds},width:325,height:530,...(local?{localSize:{width:195,height:318}}:{})};
  const s=f.start();try{const p=s.metadata.logicalPlan;assert.equal(p.stepX,.6);assert.equal(p.stepY,.6);assert.equal(p.legacyScalar,true);
   assert.equal(p.sigmaX,.55*325/195);assert.equal(p.sigmaY,.55*325/195);s.sampleLogical({rows:71});
   const d=f.made[1].context.draws.at(-1),g=f.made[1].context.gradients.at(-1);
   assert.deepEqual([d.x,d.y,d.width,d.height],[0,0,325,530]);assert.deepEqual([g.y0,g.y1],[0,530]);
   assert.equal(d.filter,`blur(${.55*325/195}px)`);assert.equal(d.source,f.made[0]);
  }finally{s.dispose();}
 }
});

