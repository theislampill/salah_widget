// Fresh non-author V2 controls. Exact proposed source with simulated DOM/canvas.
// This is not browser, native lifecycle, numerical-model or performance proof.
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';

const [root, proposal] = process.argv.slice(2);
assert(root && proposal, 'Exact captured source and immutable proposal required');
const sha = data => crypto.createHash('sha256').update(data).digest('hex');
const candidate = fs.readFileSync(proposal + '/proposed/moon/src/moon-detail.mjs', 'utf8');
assert.equal(sha(candidate), '6eb55cfa74c6abc0f18f7c37eb272a7368c13680581fe94fafd23b06b9cdae9b');
const {nativeCloudChannel, validateNativeRGBA} = await import(pathToFileURL(root + '/real-sky/native-cloud-transfer.mjs'));
const {encodeNativeDisplay} = await import(pathToFileURL(root + '/real-sky/native-host.mjs'));
const results = [];
function test(id, run) {
  const evidence = {};
  try { run(evidence); results.push({id, status:'PASS_INDEPENDENT_SOURCE_CONTROL', evidence}); }
  catch (error) { results.push({id, status:'FAIL_REQUIREMENT', evidence,
    error:{name:error.name, message:error.message, actual:error.actual, expected:error.expected}}); }
}
function material() {
  const size=16, coverage=new Float64Array(size*size), linear=new Float64Array(size*size*3);
  for(let y=0;y<size;y++)for(let x=0;x<size;x++) {
    const i=y*size+x,a=Math.max(0,Math.min(1,7.5-Math.hypot(x-7.5,y-7.5)));
    coverage[i]=a; for(let k=0;k<3;k++)linear[3*i+k]=a*(.06+.003*x+.002*y+.01*k);
  }
  return {identity:'independent-v2-material',size,extent:1,linear,coverage};
}
function frame(level=1) {
  const width=10,height=14,N=width*height*3;
  const field=base=>Float64Array.from({length:N},(_,i)=>base*(1+(i%19)/41));
  return {preview:false,current:()=>true,raster:{width,height,effectiveExposure:12,
    skyBackgroundLinear:field(.008*level),stellarLinear:field(.004*level),diffusePhysicalLinear:field(.002*level)}};
}
function rig() {
  const state={revision:0,writes:0,placements:0,liveReads:0,liveCloudReads:0,
    bytes:null,width:0,height:0,failStyle:false,clock:100,
    bounds:{left:.25,top:.5,width:325,height:530},dpr:1,opacity:.85,up:1};
  const sky={after(cv){state.placements++;cv.previousSibling=sky;cv.isConnected=true;}};
  const classes=new Set(['moon-ready','real-sky-composed']);
  const card={offsetWidth:325,offsetHeight:530,clientLeft:0,clientTop:0,
    getBoundingClientRect:()=>({...state.bounds}),querySelector:()=>sky,
    classList:{contains:x=>classes.has(x)},prepend(cv){state.placements++;cv.isConnected=true;}};
  const photo={getScreenCTM:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),
    getAttribute:name=>({x:238.25,y:43.75,width:46,height:46})[name]};
  const group={},features={},disc={classList:{contains:()=>true}};
  const base={getBoundingClientRect:()=>({...state.bounds})};
  const nodes={'.c':card,'.mphoto':photo,'.moon':group,'.mfeatures':features,
    '.moon-mask-disc':disc,'.real-sky-canvas':base,'.real-sky-preview':base};
  const document={querySelector:name=>nodes[name]??null,createElement(tag){
    assert.equal(tag,'canvas');const main=!state.main;
    const style=new Proxy({}, {set(target,key,value){
      if(main&&state.failStyle&&key==='left'){state.failStyle=false;throw new Error('independent CSS write failure after pixels');}
      target[key]=value;return true;
    }});
    const cv={style,isConnected:false,setAttribute(){},remove(){this.isConnected=false;}};
    if(main)state.main=cv;
    let width=0,height=0;
    Object.defineProperties(cv,{
      width:{get:()=>width,set:value=>{width=value;if(main)state.bytes=null;}},
      height:{get:()=>height,set:value=>{height=value;if(main)state.bytes=null;}}
    });
    const context={resetTransform(){},clearRect(){},drawImage(){},fillRect(){},
      createLinearGradient:()=>({addColorStop(){}}),
      getImageData(_x,_y,w,h){state.liveCloudReads++;return {data:new Uint8ClampedArray(w*h*4)};},
      putImageData(image){if(main){state.writes++;state.bytes=new Uint8ClampedArray(image.data);state.width=image.width;state.height=image.height;}}};
    cv.getContext=()=>context;return cv;
  }};
  const context={document,performance:{now:()=>state.clock},Float64Array,Uint8Array,Uint8ClampedArray,
    ImageData:class{constructor(data,width,height){assert.equal(data.length,width*height*4);Object.assign(this,{data,width,height});}},
    nativeCloudChannel,validateNativeRGBA,
    getComputedStyle:node=>({opacity:node===group?state.opacity:1,filter:'none'}),
    get devicePixelRatio(){return state.dpr;},
    window:{SalahMoonRuntime:{surface(){state.liveReads++;return true;},get presentationUp(){state.liveReads++;return state.up;}}}};
  const api=vm.runInNewContext(candidate+'\nstartMoonDetail();',context);
  api.adopt(material());
  return {state,api,base,card,photo,classes};
}
function selection(owner,f,{colour=[60,85,120,155],factor=1,mutable=false}={}) {
  const revision=owner.state.revision,current=()=>owner.state.revision===revision;
  const moon=owner.api.captureComposition({canvas:owner.base,bounds:{...owner.state.bounds},up:owner.state.up,current});
  assert(moon);
  const cloud={sampleRaw({left,top,width,height,dpr}){
    assert(Number.isInteger(left)&&Number.isInteger(top)&&dpr>0);
    const data=new Uint8ClampedArray(width*height*4);for(let i=0;i<width*height;i++)data.set(colour,i*4);return data;
  }};
  const value={schema:'native-composition-selection/1',frame:f,canvas:owner.base,moon,cloud,cloudFactor:factor,current};
  if(!mutable){Object.freeze(cloud);Object.freeze(value);}
  return {value,stage:(encode=encodeNativeDisplay)=>owner.api.compose(f,encode,value)};
}
const bytesHash=o=>o.state.bytes?sha(o.state.bytes):null;

for(const key of ['schema','frame','canvas','moon','cloud','cloudFactor','current','sampleRaw']) {
  test('MUTABLE-ARGUMENT-'+key,e=>{
    const o=rig(),f=frame(),s=selection(o,f,{mutable:true}),staged=s.stage();assert(staged);
    const changes={schema:'different/schema',frame:frame(),canvas:{getBoundingClientRect:()=>({...o.state.bounds})},
      moon:selection(o,f).value.moon,cloud:{sampleRaw:s.value.cloud.sampleRaw},cloudFactor:.27,current:()=>true};
    if(key==='sampleRaw')s.value.cloud.sampleRaw=function(...args){return changes.cloud.sampleRaw(...args);};
    else s.value[key]=changes[key];
    e.current=staged.current();e.commit=staged.commit();e.writes=o.state.writes;
    assert.equal(e.current,false);assert.equal(e.commit,false);assert.equal(e.writes,0);
  });
}
test('OPAQUE-CROSS-INSTANCE',e=>{
  const a=rig(),b=rig(),f=frame(),sa=selection(a,f),sb=selection(b,f);
  e.result=b.api.compose(f,encodeNativeDisplay,{...sb.value,moon:sa.value.moon});
  assert.equal(e.result,null);assert.equal(b.state.writes,0);
});
test('PREPARATION-SAMPLER-THROW-PRESERVES-PREDECESSOR',e=>{
  const o=rig(),f=frame(),a=selection(o,f);assert(a.stage().commit());const before=bytesHash(o),cached=a.stage();
  const b=selection(o,frame(2),{mutable:true});b.value.cloud.sampleRaw=()=>{throw new Error('independent sample failure');};
  assert.throws(()=>b.stage(),/independent sample failure/);
  e.before=before;e.after=bytesHash(o);e.cachedCurrent=cached.current();e.cachedCommit=cached.commit();
  assert.equal(e.after,before);assert.equal(e.cachedCurrent,true);assert.equal(e.cachedCommit,true);assert.equal(o.state.writes,1);
});
test('PREPARATION-ENCODER-REVOCATION',e=>{
  const o=rig(),f=frame(),s=selection(o,f);
  const result=s.stage((linear,exposure)=>{o.state.revision++;return encodeNativeDisplay(linear,exposure);});
  e.result=result;e.writes=o.state.writes;e.placements=o.state.placements;
  assert.equal(result,null);assert.equal(e.writes,0);assert.equal(e.placements,0);
});
test('PREPARATION-ADOPTION-DURING-SAMPLE',e=>{
  const o=rig(),f=frame(),s=selection(o,f,{mutable:true}),sample=s.value.cloud.sampleRaw;
  s.value.cloud.sampleRaw=request=>{o.api.adopt(material());return sample(request);};
  e.result=s.stage();e.current=s.value.moon.current();
  assert.equal(e.result,null);assert.equal(e.current,false);assert.equal(o.state.writes,0);
});
test('OWNERSHIP-OLD-STAGE-AFTER-SUCCESSOR',e=>{
  const o=rig(),a=selection(o,frame()),old=a.stage();assert(old);
  o.state.revision++;const b=selection(o,frame(4));assert(b.stage().commit());const next=bytesHash(o);
  e.oldCurrent=old.current();e.oldCommit=old.commit();e.successor=next;e.after=bytesHash(o);e.visible=o.api.state.visible;
  assert.equal(e.oldCurrent,false);assert.equal(e.oldCommit,false);assert.equal(e.after,next);assert.equal(e.visible,true);assert.equal(o.state.writes,1);
});
test('CSS-PARTIAL-FAILURE-REQUIRES-REAL-RESTORATION',e=>{
  const o=rig(),f=frame(),a=selection(o,f);assert(a.stage().commit());const original=bytesHash(o),cached=a.stage();
  const b=selection(o,frame(4)),failed=b.stage();o.state.failStyle=true;
  assert.throws(()=>failed.commit(),/independent CSS write failure after pixels/);
  const damaged=bytesHash(o);assert.notEqual(damaged,original);assert.equal(failed.commit(),false);assert.equal(cached.current(),false);
  const restore=a.stage();assert(restore.commit());
  e.original=original;e.damaged=damaged;e.restored=bytesHash(o);e.writes=o.state.writes;
  assert.equal(e.restored,original);assert.equal(e.writes,3);
});
test('ONE-USE-CACHE-SKIP',e=>{
  const o=rig(),f=frame(),a=selection(o,f);assert(a.stage().commit());const skip=a.stage();
  e.first=skip.commit();e.second=skip.commit();e.skips=o.api.state.skips;e.writes=o.state.writes;
  assert.equal(e.first,true);assert.equal(e.second,false);assert.equal(e.skips,1);assert.equal(e.writes,1);
});
test('UNKNOWN-CURRENTNESS-READ',e=>{
  const o=rig(),f=frame(),s=selection(o,f,{mutable:true});let throws=false;
  s.value.current=()=>{if(throws)throw new Error('independent current read failure');return true;};
  const stage=s.stage();assert(stage);throws=true;
  e.current=stage.current();e.commit=stage.commit();assert.equal(e.current,false);assert.equal(e.commit,false);assert.equal(o.state.writes,0);
});
test('BORROWED-NONCLAMPED-CLOUD-REFUSAL',e=>{
  const o=rig(),s=selection(o,frame(),{mutable:true});s.value.cloud.sampleRaw=({width,height})=>new Uint8Array(width*height*4);
  assert.throws(()=>s.stage(),/must own clamped bytes/);e.writes=o.state.writes;assert.equal(e.writes,0);
});
test('RETURN-FACTOR-ZERO',e=>{
  const a=rig(),b=rig(),f=frame();assert(selection(a,f,{factor:0}).stage().commit());
  assert(selection(b,f,{colour:[0,0,0,0]}).stage().commit());
  e.zeroFactor=bytesHash(a);e.clearCapture=bytesHash(b);assert.equal(e.zeroFactor,e.clearCapture);
});
test('SELECTED-PURITY-AFTER-REPEATED-CURRENT',e=>{
  const o=rig(),s=selection(o,frame()),stage=s.stage();assert(stage);
  for(let i=0;i<20;i++){assert(s.value.moon.current());assert(stage.current());}
  Object.assign(e,{liveReads:o.state.liveReads,liveCloudReads:o.state.liveCloudReads,writes:o.state.writes,placements:o.state.placements});
  assert.equal(e.liveReads,0);assert.equal(e.liveCloudReads,0);assert.equal(e.writes,0);assert.equal(e.placements,0);
});

const failed=results.filter(x=>x.status==='FAIL_REQUIREMENT').length;
console.log(JSON.stringify({schema:'moon-v2-fresh-independent-controls/1',status:failed?'GAP_REQUIREMENT':'PASS_BOUNDED_INDEPENDENT_CONTROLS_ONLY',
  candidateSha256:sha(candidate),counts:{total:results.length,passed:results.length-failed,failed},cases:results,
  limitations:'Exact proposed consumer; simulated DOM/canvas; real imported cloud transfer and encoder. Callback revocation/adoption and CSS throw are controlled fault injections, not observed native lifecycle events. No full producer, browser filter, physical model, experiential fidelity, transaction completion, performance or owner acceptance claim.'},null,2));
process.exitCode=failed?1:0;
