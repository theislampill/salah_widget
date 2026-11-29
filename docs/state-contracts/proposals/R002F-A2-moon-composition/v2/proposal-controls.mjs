// PROPOSED controls, not executed at preparation. Inner Moon source only.
// Real R003F producer/lifecycle, actual filters, native pixels and cost remain
// separate requirements. Root serial Node lease is required before execution.
import fs from 'node:fs';import vm from 'node:vm';import crypto from 'node:crypto';import assert from 'node:assert/strict';import {pathToFileURL,fileURLToPath} from 'node:url';
const root=process.argv[2];if(!root)throw new Error('Exact source root argument required');
const {nativeCloudChannel,validateNativeRGBA}=await import(pathToFileURL(root+'/real-sky/native-cloud-transfer.mjs'));
const {encodeNativeDisplay}=await import(pathToFileURL(root+'/real-sky/native-host.mjs'));
const original=fs.readFileSync(new URL('./inputs/moon/src/moon-detail.mjs',import.meta.url),'utf8');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function surface(level=1,calendar=true){
 const size=32,linear=new Float64Array(size*size*3),coverage=new Float64Array(size*size),calendarLinear=new Float64Array(linear.length);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=y*size+x,a=Math.max(0,Math.min(1,15-Math.hypot(x-15.5,y-15.5)));coverage[i]=a;
  for(let k=0;k<3;k++){linear[3*i+k]=a*level*(.03+.5*(x+2*y+k)/100);calendarLinear[3*i+k]=a*(.005+.03*(x+y+k)/65);}}
 return {identity:'same-material-label',size,extent:1,linear,coverage,...(calendar?{calendarLinear}:{})};
}
function frame(level=1,exposure=12){
 const width=16,height=20,N=width*height*3;const field=(s)=>Float64Array.from({length:N},(_,i)=>s*(1+(i%31)/31));
 return {preview:false,current:()=>true,raster:{width,height,effectiveExposure:exposure,skyBackgroundLinear:field(.005*level),stellarLinear:field(.002*level),diffusePhysicalLinear:field(.001*level)}};
}
function instance(source){
 const s={x:240.25,y:42.5,w:62,h:62,dpr:1,opacity:1,up:1,rect:{left:0,top:0,width:325,height:530},cloud:null,adopted:null,calls:0,publishes:[],canvases:[],surfaceReads:0,upReads:0,cloudReads:0,placements:0,failNextWrite:false};
 const classes=new Set(['moon-ready','real-sky-composed','real-sky-preview-ready']);const sky={after(cv){s.placements++;cv.previousSibling=sky;cv.isConnected=true;}};
 const card={clientLeft:0,clientTop:0,offsetWidth:325,offsetHeight:530,classList:{contains:x=>classes.has(x)},getBoundingClientRect:()=>({left:0,top:0,width:325,height:530}),querySelector:()=>sky,prepend(cv){cv.isConnected=true;}};
 const photo={getScreenCTM:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),getAttribute:n=>({x:s.x,y:s.y,width:s.w,height:s.h})[n]};
 const group={kind:'group'},features={kind:'features'},disc={kind:'disc',classList:{contains:()=>true}},base={getBoundingClientRect:()=>s.rect},cloud={kind:'cloud',getBoundingClientRect:()=>({...s.rect,bottom:s.rect.top+s.rect.height})};
 const nodes={'.c':card,'.mphoto':photo,'.moon':group,'.mfeatures':features,'.moon-mask-disc':disc,'.real-sky-canvas':base,'.real-sky-preview':base};
 const document={querySelector:n=>n==='.cloudcanvas'?(s.cloud?cloud:null):nodes[n],createElement(tag){assert.equal(tag,'canvas');const cv={width:0,height:0,style:{},setAttribute(){},remove(){this.isConnected=false;},getContext(){return ctx;}};
  const ctx={resetTransform(){},clearRect(){},drawImage(){},createLinearGradient(){return {addColorStop(){}};},fillRect(){},getImageData(x,y,w,h){s.cloudReads++;const data=new Uint8ClampedArray(w*h*4);if(s.cloud)for(let i=0;i<w*h;i++)data.set(s.cloud,4*i);return {data};},putImageData(im){if(s.failNextWrite){s.failNextWrite=false;throw new Error('injected visible write failure');}s.publishes.push({w:im.width,h:im.height,bytes:Buffer.from(im.data),style:cv.style});}};s.canvases.push(cv);return cv;}};
 const context={document,window:{SalahMoonRuntime:{surface:()=>{s.surfaceReads++;return s.adopted;},get presentationUp(){s.upReads++;return s.up;}}},getComputedStyle:n=>({opacity:n===group?s.opacity:1,filter:'none'}),performance,Float64Array,Uint8Array,Uint8ClampedArray,ImageData:class{constructor(data,width,height){Object.assign(this,{data,width,height});}},nativeCloudChannel,validateNativeRGBA,__count:()=>s.calls++,get devicePixelRatio(){return s.dpr;}};
 const instrumented=source.replace('function boxSurface(p,x0,y0,x1,y1){','function boxSurface(p,x0,y0,x1,y1){__count();');assert.notEqual(instrumented,source);
 const api=vm.runInNewContext(instrumented+'\nstartMoonDetail();',context);const adopt=v=>{s.adopted=v;api.adopt(v);};
 const compose=f=>{const before=s.calls,p=s.publishes.length;api.compose(f,encodeNativeDisplay);return {samples:s.calls-before,publishes:s.publishes.length-p,visible:api.state.visible,hash:s.publishes.length?sha(s.publishes.at(-1).bytes):null,pixels:s.publishes.at(-1)?.w*s.publishes.at(-1)?.h};};
 return {s,api,adopt,compose,classes,base};
}
const candidate=fs.readFileSync(new URL('./proposed/moon/src/moon-detail.mjs',import.meta.url),'utf8');
const records=[];
function test(name,fn){fn();records.push({name,status:'PASS_INNER_SOURCE_CONTROL'});}
function selected(owner,f,{bytes=[80,100,130,120],factor=1,authority=()=>true}={}){
 const adopted=owner.s.adopted,up=owner.s.up,raw=Uint8ClampedArray.from(bytes);
 const token=owner.api.captureComposition({canvas:owner.base,bounds:{...owner.s.rect},up,
  current:()=>owner.s.adopted===adopted&&owner.s.up===up&&authority()});
 let samples=0;
 const selection=Object.freeze({schema:'native-composition-selection/1',frame:f,canvas:owner.base,moon:token,
  current:authority,cloudFactor:factor,cloud:{sampleRaw({left,top,width,height,dpr}){
   assert(Number.isInteger(left)&&Number.isInteger(top)&&Number.isInteger(width)&&Number.isInteger(height)&&dpr>0);
   samples++;const result=new Uint8ClampedArray(width*height*4);for(let i=0;i<width*height;i++)result.set(raw,4*i);return result;
  }}});
 return {token,selection,samples:()=>samples,compose:()=>owner.api.compose(f,encodeNativeDisplay,selection)};
}
function fresh(){const b=instance(candidate);b.adopt(surface());return b;}
function lastHash(b){return b.s.publishes.length?sha(b.s.publishes.at(-1).bytes):null;}
test('legacy two-argument output remains equal across clouds/opacity/DPR/atmosphere',()=>{
 const a=instance(original),b=fresh();a.adopt(surface());
 for(const [dpr,opacity,cloud,up,level] of [[1,1,null,1,1],[1,.4,[80,100,130,120],1,2],[2,.8,[100,90,70,200],.375,3]]){
  for(const o of [a,b])Object.assign(o.s,{dpr,opacity,cloud,up});
  const f=frame(level);a.compose(f);b.compose(f);assert.equal(lastHash(b),lastHash(a));
 }
});
test('factor one staged bytes equal legacy output with matching captured cloud',()=>{
 const a=instance(original),b=fresh();a.adopt(surface());a.s.cloud=[80,100,130,120];const f=frame();a.compose(f);
 const p=selected(b,f),stage=p.compose();assert(stage);assert.equal(b.s.publishes.length,0);assert.equal(b.s.placements,0);
 assert.equal(stage.commit(),true);assert.equal(lastHash(b),lastHash(a));assert.equal(stage.commit(),false);
});
test('selected path does not read adopting surface/presentationUp/live cloud',()=>{
 const b=fresh();b.s.cloud=[1,2,3,240];const p=selected(b,frame()),before={surface:b.s.surfaceReads,up:b.s.upReads,cloud:b.s.cloudReads};
 const stage=p.compose();assert(stage);assert.equal(p.samples(),1);assert.deepEqual({surface:b.s.surfaceReads,up:b.s.upReads,cloud:b.s.cloudReads},before);assert(stage.commit());
});
test('same authority cloud redraw cannot change an already captured device sample',()=>{
 const a=fresh(),b=fresh(),f=frame();const pa=selected(a,f),pb=selected(b,f);b.s.cloud=[255,0,0,250];
 assert(pa.compose().commit());assert(pb.compose().commit());assert.equal(lastHash(a),lastHash(b));
});
test('return factor .27 is applied once after captured alpha',()=>{
 const a=instance(original),b=fresh();a.adopt(surface());const expected=Uint8ClampedArray.from([80,100,130,200]);expected[3]*=.27;
 a.s.cloud=Array.from(expected);const f=frame();a.compose(f);assert(selected(b,f,{bytes:[80,100,130,200],factor:.27}).compose().commit());assert.equal(lastHash(b),lastHash(a));
});
test('invalid cloud factor refuses before any visible write',()=>{
 const b=fresh(),p=selected(b,frame(),{factor:1.01});assert.throws(p.compose,/Lunar selected cloud capture/);assert.equal(b.s.publishes.length,0);
});
test('changed adopted table with identical material label rejects captured token',()=>{
 const b=fresh(),p=selected(b,frame()),stage=p.compose();b.adopt(surface(.5));assert.equal(p.token.current(),false);assert.equal(stage.commit(),false);assert.equal(b.s.publishes.length,0);
});
test('A to B to A material transition never revives old capture',()=>{
 const b=fresh(),material=b.s.adopted,p=selected(b,frame());b.adopt(surface(.5));b.adopt(material);assert.equal(p.token.current(),false);assert.equal(p.compose(),null);
});
test('changed opacity before final commit rejects without hiding previous detail',()=>{
 const b=fresh(),f=frame();assert(selected(b,f).compose().commit());const before=lastHash(b),count=b.s.publishes.length;
 const p=selected(b,frame(2)),stage=p.compose();b.s.opacity=.4;assert.equal(stage.commit(),false);assert.equal(lastHash(b),before);assert.equal(b.s.publishes.length,count);assert.equal(b.api.state.visible,true);
});
test('changed presentation-up before final commit rejects',()=>{
 const b=fresh(),p=selected(b,frame()),stage=p.compose();b.s.up=.4;assert.equal(stage.commit(),false);assert.equal(b.s.publishes.length,0);
});
test('selected destination bounds changes reject original capture',()=>{
 const b=fresh(),p=selected(b,frame()),stage=p.compose();b.s.rect={...b.s.rect,left:.5};assert.equal(stage.commit(),false);assert.equal(b.s.publishes.length,0);
});
test('explicit selected destination works before refined class publication',()=>{
 const b=fresh();b.classes.delete('real-sky-composed');b.classes.delete('real-sky-preview-ready');const f=frame();f.preview=false;
 const p=selected(b,f),stage=p.compose();assert(stage);assert.equal(b.s.publishes.length,0);assert(stage.commit());assert.equal(b.api.state.skyOwner,'refined-sky');
});
test('forged opaque Moon token is rejected rather than trusted by shape',()=>{
 const b=fresh(),f=frame(),p=selected(b,f);assert.equal(b.api.compose(f,encodeNativeDisplay,{...p.selection,moon:{schema:'lunar-composition-capture/1',current:()=>true}}),null);assert.equal(b.s.publishes.length,0);
});
test('explicit null and primitive selections refuse without legacy adopting read',()=>{
 const b=fresh(),f=frame(),before=b.s.surfaceReads;
 for(const selection of [null,false,0,'invalid'])assert.equal(b.api.compose(f,encodeNativeDisplay,selection),null);
 assert.equal(b.s.surfaceReads,before);assert.equal(b.s.publishes.length,0);
});
test('owner authority loss before commit rejects exact prepared bytes',()=>{
 const b=fresh();let current=true;const p=selected(b,frame(),{authority:()=>current}),stage=p.compose();current=false;assert.equal(stage.commit(),false);assert.equal(b.s.publishes.length,0);
});
test('changed selected raster object rejects pending stage',()=>{
 const b=fresh(),f=frame(),p=selected(b,f),stage=p.compose();f.raster=frame(2).raster;assert.equal(stage.commit(),false);assert.equal(b.s.publishes.length,0);
});
test('in-place replacement of consumed raster field reference or exposure rejects',()=>{
 for(const field of ['stellarLinear','diffusePhysicalLinear','skyBackgroundLinear','effectiveExposure']){
  const b=fresh(),f=frame(),p=selected(b,f),stage=p.compose();
  f.raster[field]=field==='effectiveExposure'?13:Float64Array.from(f.raster[field]);
  assert.equal(stage.commit(),false);assert.equal(b.s.publishes.length,0);
 }
});
test('clear and disposal revoke pending stages',()=>{
 for(const operation of ['clear','dispose']){const b=fresh(),p=selected(b,frame()),stage=p.compose();b.api[operation]();assert.equal(stage.commit(),false);assert.equal(b.s.publishes.length,0);}
});
test('exact unchanged staged output skips only when commit succeeds',()=>{
 const b=fresh(),f=frame();assert(selected(b,f).compose().commit());const p=selected(b,f),stage=p.compose(),count=b.s.publishes.length,skips=b.api.state.skips;
 assert.equal(b.api.state.skips,skips);assert(stage.commit());assert.equal(b.s.publishes.length,count);assert.equal(b.api.state.skips,skips+1);
});
test('prepared cache-hit A rejects after another valid stage B overwrites visible bytes',()=>{
 const b=fresh(),f=frame(),a=selected(b,f);assert(a.compose().commit());
 const cachedA=a.compose(),count=b.s.publishes.length,skips=b.api.state.skips;
 assert(selected(b,f,{bytes:[200,70,50,200]}).compose().commit());const hashB=lastHash(b);
 assert.equal(cachedA.current(),false);assert.equal(cachedA.commit(),false);assert.equal(b.s.publishes.length,count+1);assert.equal(lastHash(b),hashB);assert.equal(b.api.state.skips,skips);
});
test('failed visible write invalidates byte-cache so eligible restoration really writes',()=>{
 const b=fresh(),f=frame(),old=selected(b,f);assert(old.compose().commit());const hash=lastHash(b),count=b.s.publishes.length;
 const cachedOld=old.compose();
 const next=selected(b,f,{bytes:[200,70,50,200]}).compose();b.s.failNextWrite=true;assert.throws(()=>next.commit(),/injected visible write failure/);assert.equal(next.commit(),false);
 assert.equal(cachedOld.current(),false);assert.equal(cachedOld.commit(),false);
 const restored=old.compose();assert(restored);assert(restored.commit());assert.equal(b.s.publishes.length,count+1);assert.equal(lastHash(b),hash);
});
console.log(JSON.stringify({status:'PASS_INNER_SOURCE_CONTROLS_ONLY',baselineSha256:sha(original),candidateSha256:sha(candidate),cases:records,
 limitations:'Simulated DOM/canvas transport and a constant captured-cloud crop. Real R003F producer/adoption/lifecycle, common filter/transform sampler, actual Moon opacity/native pixels, complete publication/rollback/retirement, physical/human and performance qualification are not executed by this instrument.'},null,2));
