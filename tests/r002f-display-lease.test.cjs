'use strict';
// R002F-A2 candidate (issue 96; docs/state-contracts/R002F.md section 10): display lease, sky cross-fade with live
// celestials, eased cloud deck. Owner direction 2026-11-30: ease the sky and clouds toward the valid new state, keep
// a continuous sky while the successor is prepared, never freeze or restore stale Moon/star state.
// Node/VM only. The authored hosts run in a VM with real contract, composition, encoder, cloud transfer and star
// join modules; canvas, worker, image decode and the native cloud painter are doubles with a controlled clock.
// This proves state, ordering and byte arithmetic, never what an engine paints (see _prep EXPERIMENT for that).
// R2FA2_ROOT=<tree> runs the same rows against another tree (main: the RED baseline; rows marked [RED on main]).
const test=process.env.R2FA2_LIB?()=>{}:require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),crypto=require('node:crypto');
const {pathToFileURL}=require('node:url');
const ROOT=process.env.R2FA2_ROOT?path.resolve(process.env.R2FA2_ROOT):path.join(__dirname,'..');
const mod=name=>import(pathToFileURL(path.join(ROOT,'real-sky',name)).href);
const read=rel=>fs.readFileSync(path.join(ROOT,rel),'utf8');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const flush=async()=>{for(let i=0;i<8;i++)await Promise.resolve();};

let M=null;
async function modules(){
 if(M)return M;
 const [C,K,E,T,P,L]=await Promise.all(['native-contract.mjs','native-composition.mjs','native-encoding.mjs','native-cloud-transfer.mjs','native-star-preview.mjs','native-lifecycle.mjs'].map(mod));
 return M={C,K,E,T,P,L};
}
// Weather -> a smooth, clearly distinct gas level (blue-weighted). Absent record -> the neutral default.
const gasOf=w=>w?0.004+0.03*(1-Math.min(1,(w.vis??20000)/20000))+0.0004*((w.temp??10)-10):0.004+0.0004*0;
const starValue=utc=>0.02+(Math.floor(utc/1000)%7)*0.012;   // star light encodes its own render second
const STAR=[100,300],GAS=[101,300],MOON=[200,182],CLOUD=[10,10];
const at=(bytes,[x,y],w=325)=>bytes[4*(y*w+x)];
const moonTag=t=>20+Math.floor(t/250);
const WEATHER={clear:{vis:20000,temp:26},overcast:{vis:10000,temp:20},wet:{vis:3000,temp:22}};

// ——— preview host rig ———
async function previewRig({decodeMs:decode0=0,reduced=false,weather=WEATHER.clear,alpha=120,source=read('real-sky/native-preview-host.mjs'),extinction=false,sharedClasses}={}){
 const {C,K,E,T,P}=await modules();
 let now=0,decodeMs=decode0;const st={weather,paused:false,reduced,alpha},pending=[],classes=sharedClasses??new Set(),styles={},commits=[],samples=[];
 const fb=new Uint8ClampedArray(325*530*4);let lastFg=null,lastFgAlpha=null,lastFgCaptureAt=null;
 const outputs=new WeakMap();
 class Publication extends K.NativeSolarMaskPublication{constructor(){super(()=>({decode(){return new Promise((res,rej)=>pending.push({due:now+decodeMs,res,rej}));}}));}}
 const ctx={putImageData(image,x=0,y=0){fb.set(image.data,4*325*y);if(image.height<530){lastFg=image;const o=outputs.get(image.data);lastFgAlpha=o?.alpha??null;lastFgCaptureAt=o?.at??null;}},drawImage(){},getImageData:()=>({data:new Uint8ClampedArray(325*530*4)})};
 const canvases=[],canvas=()=>{const c={style:{},width:325,height:530,setAttribute(){},getContext:()=>ctx,remove(){},getBoundingClientRect:()=>({left:0,top:0,width:325,height:530})};canvases.push(c);return c;};
 const card={prepend(){},style:{setProperty(k,v){styles[k]=v;if(k==='--native-sun-cloud-mask')commit(v);},removeProperty(k){delete styles[k];}},classList:{contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x)}};
 const capture=()=>({utcMs:1.7e12+now*(st.timeScale??1),generation:st.generation??1,timeScale:st.timeScale??1,sceneIdentity:st.scene??'A',lat:21.42,lon:39.83,heightM:0,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:st.weather?{...st.weather,src:'model'}:undefined,units:'c',reducedMotion:st.reduced,paused:st.paused,solarAnchor:null,presentationDeferred:st.presentationDeferred});
 const stars={render(job,_state,_display,visualAtmosphere){const linear=new Float64Array(325*530*3),p=3*(STAR[1]*325+STAR[0]),v=starValue(job.observer.utcMs)*(extinction?Math.exp(-3*(visualAtmosphere??job.options.atmosphere).aerosolTau550):1);linear[p]=linear[p+1]=linear[p+2]=v;return {linear,width:325,height:530,drawn:1,sources:[],diagnostics:{utcMs:job.observer.utcMs}};}};
 const s={window:{},document:{querySelector:q=>q==='.c'?card:null,createElement:canvas},Uint8ClampedArray,Float64Array,structuredClone,performance:{now:()=>now},requestAnimationFrame:()=>1,cancelAnimationFrame(){},
  ImageData:class{constructor(data,w,h){this.data=data;this.width=w;this.height=h;}},getComputedStyle:()=>({opacity:'1'}),
  ...C,...K,...E,...T,...P,NativeSolarMaskPublication:Publication,
  NativeForegroundCapture:class{bottom(){return 0;}capture(rows){const c=new Uint8ClampedArray(325*rows*4),m=new Uint8ClampedArray(325*rows*4);for(let p=0;p<325*Math.min(rows,180);p++){c[4*p]=c[4*p+1]=c[4*p+2]=230;c[4*p+3]=st.alpha;}
   if(rows>MOON[1]){const q=4*(MOON[1]*325+MOON[0]);m[q]=moonTag(now);m[q+3]=255;}return {cloudRGBA:c,moonRGBA:m,cloudAuthority:{revision:1},native:{capturedAt:now}};}
   prepareSolarMask(c){let a=0;for(let i=3;i<c.length;i+=4)a=Math.max(a,c[i]);return a?'url("data:image/png;base64,a'+a+'")':'linear-gradient(#fff,#fff)';}},
  nativeCloudDisplayFrame(region,cloud,moon){const out=T.nativeCloudDisplayFrame(region,cloud,moon);let a=0;for(let i=3;i<cloud.length;i+=4)a=Math.max(a,cloud[i]);outputs.set(out,{alpha:a,at:now});return out;},
  renderNativeBackgroundPreview(c){const job=C.nativeJob(c,true),g=gasOf(c.weather),linear=new Float64Array(325*530*3);for(let i=0;i<linear.length;i+=3){linear[i]=g;linear[i+1]=g*1.1;linear[i+2]=g*1.4;}
   return {job,utcMs:c.utcMs,quality:'rig',raster:{linear,width:325,height:530,effectiveExposure:24,physicalState:{sun:{altDeg:30},moon:{altDeg:-10}}}};}};
 delete s.NativeScintillationLayer;delete s.NativeScintillationDriver;
 s.window.SalahNativeSkyHost={reconcileClouds:()=>({revision:1}),cloudsCurrent:()=>true,capture};
 s.window.SalahMoonDetail={clear(){},clearFor(){},compose(){}};s.window.SalahStarBootstrap=stars;
 const visible=()=>canvases[0]?.style.visibility==='visible'&&classes.has('real-sky-preview-ready');
 function commit(mask){
  const rec={t:now,utc:null,mask,maskAlpha:mask.startsWith('url')?+/a(\d+)"/.exec(mask)[1]:0,fgAlpha:lastFgAlpha,captureAt:lastFgCaptureAt,gas:at(fb,GAS),star:at(fb,STAR),moon:lastFg?at(lastFg.data,MOON):null,hash:sha(fb)};
  commits.push(rec);queueMicrotask(()=>{rec.utc=s.window.SalahSkyPreview?.state.utcMs;});   // read after the publication turn ends
 }
 vm.createContext(s);vm.runInContext(source.replace(/^import .*;\r?\n/gm,'').replace('export function startNativeSkyPreview','function startNativeSkyPreview')+'\nstartNativeSkyPreview();',s);
 const rig={s,st,classes,commits,samples,fb,visible,get now(){return now;},preview:()=>s.window.SalahSkyPreview,setDecode(ms){decodeMs=ms;},
  async step(ms=50,present=true){now+=ms;for(const d of pending.filter(d=>d.due<=now)){pending.splice(pending.indexOf(d),1);d.res();await flush();}
   if(present)s.window.SalahSkyPreview.present(now);await flush();samples.push({t:now,visible:visible(),pending:pending.length});},
  async run(until,each=()=>{}){while(now<until){each(now);await this.step();}},
  get pendingCount(){return pending.length;}};
 return rig;
}
// Expected star code over the displayed gas neighbour (exact inverse of that code at E=24, then the star's light).
function starMatches(M,c){
 const g=M.K.nativeInverseCode(c.gas,24),expect=M.E.encodeNativeFrame(Float64Array.of(g+starValue(c.utc),0,0),24)[0];
 return Math.abs(expect-c.star)<=1;
}
// Expected Moon byte: that capture's opaque Moon texel over the displayed gas, through the real cloud/Moon transfer.
function moonExpected(M,gasCodeValue,t){return M.T.nativeCloudDisplayFrame(new Uint8ClampedArray([gasCodeValue,0,0,255]),new Uint8ClampedArray(4),new Uint8ClampedArray([moonTag(t),0,0,255]))[0];}
function snapRatio(commits,from,to){
 const total=Math.abs(to-from)||1;let worst=0;
 for(let i=1;i<commits.length;i++)worst=Math.max(worst,Math.abs(commits[i].gas-commits[i-1].gas)/total);
 return worst;
}
const gasCode=(M,w)=>{const g=gasOf(w);return M.E.encodeNativeFrame(Float64Array.of(g,g*1.1,g*1.4),24)[0];};

// Scenario: settle on A, switch to B (and the deck alpha with it) at 1000 ms, watch 12 s.
async function previewScenario({from,to,decodeMs,reduced=false,source,change=1000,until=13000}){
 const r=await previewRig({decodeMs:0,reduced,weather:from,source});
 await r.run(change);r.setDecode(decodeMs);
 const before=r.commits.length;
 r.st.weather=to;r.st.alpha=to===null?120:150;
 await r.run(until);
 return {r,before,after:r.commits.slice(before),settled:r.samples.filter(x=>x.t>=600)};
}

test('contract: weather-only identity moves, lease bounds and the ease curve',async()=>{
 const {C}=await modules();
 assert.equal(C.NATIVE_DISPLAY_LEASE_MS,5000);assert.equal(C.NATIVE_SKY_EASE_MS,3000);assert.equal(C.NATIVE_RESUME_EASE_HIDDEN_MS,5000);
 const base={utcMs:1.7e12,generation:1,sceneIdentity:'A',lat:1,lon:2,heightM:0,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{vis:20000,temp:26,src:'m'},units:'c'};
 const id=x=>C.nativeIdentity({...base,...x});
 assert.equal(C.nativeWeatherOnlyMove(id({}),id({weather:{vis:3000,temp:22,src:'m'}})),true);
 assert.equal(C.nativeWeatherOnlyMove(id({}),id({weather:undefined})),true,'expiry to no record is weather-only');
 assert.equal(C.nativeWeatherOnlyMove(id({}),id({})),false,'no move');
 for(const other of [{lat:1.5},{generation:2},{sceneIdentity:'B'},{reducedMotion:true},{camera:{...base.camera,azDeg:90}},{units:'f'}])
  assert.equal(C.nativeWeatherOnlyMove(id({}),id({...other,weather:{vis:3000,temp:22,src:'m'}})),false,JSON.stringify(other));
 const job=C.nativeJob(base,true),lease={job,grantedAt:100};
 assert.equal(C.nativeDisplayLeaseCurrent(lease,{...base,weather:{vis:1,temp:1,src:'m'}},5100),true);
 assert.equal(C.nativeDisplayLeaseCurrent(lease,{...base,weather:{vis:1,temp:1,src:'m'}},5101),false,'wall-time bound');
 assert.equal(C.nativeDisplayLeaseCurrent(lease,{...base,utcMs:base.utcMs+30001},200),false,'30 s fence still applies');
 assert.equal(C.nativeDisplayLeaseCurrent(lease,{...base,paused:true},200),false,'pause ends it');
 assert.equal(C.nativeDisplayLeaseCurrent(lease,{...base,lat:3},200),false,'non-weather move ends it');
 assert.equal(C.nativeResultCurrent(job,{...base,weather:{vis:1,temp:1,src:'m'}}),false,'the lease never makes the job current');
 let prev=-1;for(let p=0;p<=1.0001;p+=.05){const e=C.nativeSkyEase(p);assert(e>=prev);prev=e;}
 assert.equal(C.nativeSkyEase(0),0);assert.equal(C.nativeSkyEase(1),1);
 const src=read('src/native/index.html');assert.match(src,/const CLOUD_EASE_MS=3000,CLOUD_EASE_HOLD_MS=5000;/,'the deck ease uses the same named duration and hold as the sky');
});

test('blend operators: w=0 and w=1 reproduce the endpoints, intermediate values stay between them',async()=>{
 const {K,E}=await modules();
 const a=Float64Array.from({length:30},(_,i)=>i*.003),b=Float64Array.from({length:30},(_,i)=>.09-i*.002);
 const enc=(x,e)=>E.encodeNativeFrame(x,e);
 assert.deepEqual(enc(K.nativeBlendGasLinear(a,18,b,24,1),24),enc(b,24));
 assert.deepEqual(enc(K.nativeBlendGasLinear(a,18,b,24,0),24),enc(a,18),'w=0 shows the outgoing display at its own exposure');
 const A=enc(a,18),B=enc(b,24);
 assert.deepEqual(K.nativeBlendDisplayBytes(A,B,0),A);assert.deepEqual(K.nativeBlendDisplayBytes(A,B,1),B);
 const mid=K.nativeBlendDisplayBytes(A,B,.5);for(let i=0;i<mid.length;i++)if(i%4!==3)assert(mid[i]>=Math.min(A[i],B[i])&&mid[i]<=Math.max(A[i],B[i]));
});

const PAIRS=[['clear→overcast',WEATHER.clear,WEATHER.overcast],['wet→clear',WEATHER.wet,WEATHER.clear],['expiry→none',WEATHER.wet,null]];
function checkPreview(M,{after,settled},from,to){
  const blank=settled.filter(x=>!x.visible);
  assert.equal(blank.length,0,'samples with no presenter: '+JSON.stringify(blank.slice(0,3)));
  assert(after.length>=2,'successor committed');
  const g0=gasCode(M,from),g1=gasCode(M,to);
  assert.equal(after.at(-1).gas,g1,'settles on the fresh render of the new state');
  const ratio=snapRatio([{gas:g0},...after],g0,g1);
  assert(ratio<=0.25,`largest single gas step is ${(ratio*100).toFixed(1)}% of the change (a snap is 100%)`);
  for(const c of after){
   assert(starMatches(M,c),'stars are the current frame\'s own: '+JSON.stringify(c));
   assert(c.utc>=1.7e12+1000,'never the leased frame\'s time');
   assert.equal(c.fgAlpha,c.maskAlpha,'Sun mask and displayed deck are one capture');
   assert(c.captureAt>=1000,'Moon/foreground captured after the change');
   assert.equal(c.moon,moonExpected(M,c.gas,c.captureAt),'Moon bytes are that capture\'s');
  }
}
for(const [name,from,to] of PAIRS)for(const decodeMs of [0,500,2000,6000])
 test(`preview ${name}, mask decode ${decodeMs} ms: always presented, eased, live celestials, matched Sun mask [RED on main]`,async()=>{
  checkPreview(await modules(),await previewScenario({from,to,decodeMs}),from,to);
 });

test('preview interruption mid-ease eases from what is on screen',async()=>{
 const M=await modules(),r=await previewRig({decodeMs:0,weather:WEATHER.clear});
 await r.run(1000);const before=r.commits.length;r.st.weather=WEATHER.wet;
 await r.run(2200);const mid=r.commits.at(-1).gas;r.st.weather=WEATHER.overcast;
 await r.run(9000);const after=r.commits.slice(before),total=Math.abs(gasCode(M,WEATHER.wet)-gasCode(M,WEATHER.clear));
 const firstAfter=r.commits.find(c=>c.t>2200);
 assert(Math.abs(firstAfter.gas-mid)<=Math.ceil(total*.1),`first frame after the interruption continues from the screen (${mid} -> ${firstAfter.gas})`);
 assert(snapRatio(after,0,total)<=0.25);assert.equal(after.at(-1).gas,gasCode(M,WEATHER.overcast));
 assert(r.samples.filter(x=>x.t>=600).every(x=>x.visible));
});

test('preview unchanged renewal: no lease and no transition (byte-identical presentation)',async()=>{
 const run=async renew=>{const r=await previewRig({decodeMs:0,weather:{...WEATHER.clear}});await r.run(1000);if(renew)r.st.weather={...WEATHER.clear};await r.run(6000);return r.commits.map(c=>c.hash);};
 assert.deepEqual(await run(true),await run(false));
});

test('preview reduced motion: one truthful swap at readiness, no blank, no intermediate gas',async()=>{
 const M=await modules(),{after,settled}=await previewScenario({from:WEATHER.clear,to:WEATHER.wet,decodeMs:500,reduced:true});
 assert(settled.every(x=>x.visible));
 const g0=gasCode(M,WEATHER.clear),g1=gasCode(M,WEATHER.wet);
 assert(after.every(c=>c.gas===g1),'no cross-fade values: '+[...new Set(after.map(c=>c.gas))]);
 assert(after.every(c=>starMatches(M,c)));void g0;
});

test('preview return to page within the bound: first frame current (stars, Moon, UTC) easing from the pre-hide sky [RED on main]',async()=>{
 const M=await modules(),r=await previewRig({decodeMs:400,weather:WEATHER.clear});await r.run(1000);
 const preHide=r.commits.at(-1).gas;r.st.paused=true;r.preview().update();await r.step();assert.equal(r.visible(),false,'hidden while paused');
 await r.run(4000);r.st.weather=WEATHER.wet;r.st.alpha=150;r.st.paused=false;const n=r.commits.length;await r.step();
 assert.equal(r.visible(),true,'presented at the first opportunity while the successor mask decodes');
 const first=r.commits[n];assert(first.utc>=1.7e12+4000,'a new render, never the cached pre-hide raster');
 assert(starMatches(M,first));assert.equal(first.moon,moonExpected(M,first.gas,first.captureAt));assert(first.captureAt>=4000);
 assert(Math.abs(first.gas-preHide)<=1,'eases from the pre-hide gas');
 await r.run(9000);assert.equal(r.commits.at(-1).gas,gasCode(M,WEATHER.wet));
 assert(r.samples.filter(x=>x.t>4000).every(x=>x.visible));
});

test('preview return after a long hide starts from the current frame directly',async()=>{
 const M=await modules(),r=await previewRig({decodeMs:0,weather:WEATHER.clear});await r.run(1000);
 r.st.paused=true;r.preview().update();await r.step();await r.run(9100);r.st.weather=WEATHER.wet;r.st.alpha=150;r.st.paused=false;const n=r.commits.length;
 await r.run(9300);assert.equal(r.commits[n].gas,gasCode(M,WEATHER.wet),'no ease from a stale pre-hide sky');
});

for(const weather of [WEATHER.clear,null])test('long return publishes current celestials while the changed mask decodes ('+(weather?'same weather':'expired weather')+')',async()=>{
 const M=await modules(),r=await previewRig();await r.run(1000);
 r.st.paused=true;r.preview().update();await r.step(5500);
 r.st.paused=false;r.st.weather=weather;r.st.alpha=150;r.setDecode(600);const n=r.commits.length;await r.step();
 assert.equal(r.pendingCount,1);assert(r.visible(),'a pending mask cannot leave both presenters inactive');
 const first=r.commits[n];assert.equal(first.utc,1.7e12+r.now);assert(starMatches(M,first));
 assert.equal(first.moon,moonExpected(M,first.gas,first.captureAt));assert.equal(first.gas,gasCode(M,weather));
 await r.run(7400);assert.equal(r.commits.at(-1).maskAlpha,150);
});

test('short return during an ease preserves the displayed gas with the same incoming identity',async()=>{
 const r=await previewRig();await r.run(1000);
 r.st.weather=WEATHER.wet;await r.run(1800);
 const previous=r.commits.at(-1).gas;r.st.paused=true;r.preview().update();await r.step(1000);
 r.st.paused=false;const n=r.commits.length;await r.step();
 assert.equal(r.commits[n].gas,previous,'resume from the displayed gas, even though the incoming job identity did not change');
});

test('look away and return during native driving without a paused animation callback',async()=>{
 const r=await previewRig({weather:WEATHER.wet});await r.run(1000);
 r.st.paused=true;r.preview().pause?.(); // lifecycle notification, no animation callbacks while stopped
 r.st.paused=false;const n=r.commits.length;await r.step(3000);
 assert.equal(r.commits[n].utc,1.7e12+r.now,'first publication must not use the pre-hide stellar job');
});

test('restoring preview publishes through its matched pair without touching the weather receipt',async()=>{
 const M=await modules(),r=await previewRig();await r.run(1000);
 r.st.paused=true;r.preview().pause();await r.step(6500,false);
 let writes=0;const host=r.s.window.SalahNativeSkyHost;host.reconcileClouds=()=>{writes++;return {revision:1};};
 r.st.paused=false;r.st.presentationDeferred=true;r.st.alpha=150;r.setDecode(600);
 const n=r.commits.length;r.preview().update();
 assert.equal(r.commits.length,n,'ordinary async callback cannot enter the restoring stage');
 r.preview().resume();await flush();
 const current=r.commits[n];assert(r.visible());assert.equal(r.pendingCount,0,'resume uses an already decoded display pair');
 assert.equal(current.utc,1.7e12+r.now);assert(starMatches(M,current));assert.equal(current.moon,moonExpected(M,current.gas,current.captureAt));
 assert.equal(writes,0,'no weather reconciliation in the restoring task');
 r.st.presentationDeferred=false;await r.step();
 assert(writes>0,'the native frame can now reconcile weather');assert.equal(r.pendingCount,1);
});

function handoffPair(r,job,alpha=103){
 const cloudRGBA=new Uint8ClampedArray(325*183*4);for(let i=3;i<cloudRGBA.length;i+=4)cloudRGBA[i]=alpha;
 const mask='url("data:image/png;base64,a'+alpha+'")';
 return {job,cloudRGBA,rows:183,mask,resource:{mask,image:{}},gas:new Uint8ClampedArray(325*530*4).fill(40)};
}

test('the outgoing refined pair takes precedence over the covered preview and survives a second interruption',async()=>{
 const M=await modules(),r=await previewRig();await r.run(1000);
 const pair=handoffPair(r,M.C.nativeJob(r.s.window.SalahNativeSkyHost.capture(),true));
 r.st.weather=WEATHER.wet;r.st.alpha=150;r.setDecode(600);
 const n=r.commits.length;r.preview().hold(pair);await r.step();
 assert.equal(r.commits[n].gas,40,'the concealed preview cannot supply the outgoing gas');
 assert.equal(r.commits[n].maskAlpha,103);
 r.st.weather=WEATHER.overcast;r.st.alpha=170;r.setDecode(6000);const second=r.commits.length;await r.step();
 assert.equal(r.commits[second].utc,1.7e12+r.now);assert.equal(r.commits[second].maskAlpha,103);
 await r.run(6300);assert(r.samples.every(s=>s.visible));assert.equal(r.pendingCount,1,'the new mask decode survives expiry of the original hold');
 await r.run(7600);assert.equal(r.commits.at(-1).maskAlpha,170);
});

test('a second weather move can bridge the committed mask decoded by the other presenter',async()=>{
 const M=await modules(),r=await previewRig();await r.run(1000);
 const pair=handoffPair(r,M.C.nativeJob(r.s.window.SalahNativeSkyHost.capture(),true));
 r.preview().clear('refined owner');r.preview().hold(pair);
 r.st.weather=WEATHER.wet;r.st.alpha=150;r.setDecode(6000);await r.step();
 assert(r.visible());assert.equal(r.commits.at(-1).maskAlpha,103,'the transferred proof is for a distinct mask');
 r.st.weather=WEATHER.overcast;r.st.alpha=170;const n=r.commits.length;await r.step();
 assert(r.commits[n],'the successor publishes independently of the pending decode');
 assert.equal(r.commits[n].maskAlpha,103);
 assert.equal(r.commits[n].utc,1.7e12+r.now);
});

test('a handoff followed by pause and a new scene uses neither the old gas nor its mask',async()=>{
 const M=await modules(),r=await previewRig();await r.run(1000);
 r.preview().hold(handoffPair(r,M.C.nativeJob(r.s.window.SalahNativeSkyHost.capture(),true)));
 r.st.paused=true;r.preview().update();await r.step(3000);
 r.st.paused=false;r.st.scene='B';r.st.generation=2;r.st.weather=WEATHER.wet;r.st.alpha=150;r.setDecode(900);
 const n=r.commits.length;await r.step();
 assert(r.visible());assert.equal(r.commits[n].gas,gasCode(M,WEATHER.wet));assert.equal(r.commits[n].maskAlpha,0);
});

test('identical renewal holds stellar attenuation but uses the current projection',async()=>{
 const r=await previewRig({weather:WEATHER.wet,extinction:true}),M=await modules();await r.run(1000);
 r.st.weather=null;await r.run(3500);r.st.weather=WEATHER.wet;await r.run(5000);
 for(const c of r.commits){
  const gas=M.K.nativeInverseCode(c.gas,24),expected=M.E.encodeNativeFrame(Float64Array.of(gas+starValue(c.utc)*Math.exp(-3*.315),0,0),24)[0];
  assert(Math.abs(c.star-expected)<=1,'wet attenuation at current UTC through the unchanged renewal: '+JSON.stringify(c));
 }
});

test('preview accepts a refined lease hand-off: current frame over the matched pair, eased from the refined gas',async()=>{
 const M=await modules(),r=await previewRig({decodeMs:3000,weather:WEATHER.clear});await r.run(4000);
 const pair=handoffPair(r,M.C.nativeJob(r.s.window.SalahNativeSkyHost.capture(),true),120);
 r.st.weather=WEATHER.wet;r.st.alpha=150;r.preview().clear('refined withdrew');const n=r.commits.length;
 r.preview().hold(pair);r.preview().update();await r.step();
 assert.equal(r.visible(),true);const first=r.commits[n];
 assert.equal(first.gas,40,'starts from the refined presentation');assert.equal(first.fgAlpha,first.maskAlpha);assert(starMatches(M,first));
});

// ——— the two RED continuity probes of _prep/out/staged-publication-probe.mjs, on the tracked preview harness ———
async function probeHost(){
 const {C,K}=await modules();
 const harness=fs.readFileSync(path.join(__dirname,'real-sky','native-preview-host.test.mjs'),'utf8');
 const body=harness.slice(harness.indexOf('const source='),harness.indexOf('function initialHead()'));
 const names=['nativeResultCurrent','nativeIdentity','nativeWeatherOnlyMove','nativeDisplayLeaseCurrent','nativeDisplayWeatherSame','nativeEaseAtmosphere','nativeSkyEaseAllowed','nativeSkyEase','NATIVE_DISPLAY_LEASE_MS','NATIVE_SKY_EASE_MS','NATIVE_RESUME_EASE_HIDDEN_MS','nativeBlendDisplayBytes','nativeClearSolarMask'];
 const adapter=body.replace("new URL('../../real-sky/native-preview-host.mjs',import.meta.url)",JSON.stringify(path.join(ROOT,'real-sky','native-preview-host.mjs')))
  .replace("new URL('../../real-sky/native-host.mjs',import.meta.url)",JSON.stringify(path.join(ROOT,'real-sky','native-host.mjs')))
  .replace('nativeResultCurrent:(j,c)=>j.generation===c.generation&&Math.abs(c.utcMs-j.utcMs)<=30000,',names.join(',')+',')
  .replace('job:{utcMs:c.utcMs,generation:c.generation}','job:nativeJob(c,true)')
  .replace('lat:1,lon:2})','lat:1,lon:2,heightM:0,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:{temp:30,vis:3000}})');
 assert.notEqual(adapter,body);
 const values=names.map(n=>C[n]??K[n]);
 return new Function('fs','vm','NativeForegroundCapture','NativeSolarMaskPublication','nativeJob',...names,adapter+'\nreturn host;')(fs,vm,K.NativeForegroundCapture,K.NativeSolarMaskPublication,C.nativeJob,...values);
}
test('probe: no atmospheric display gap when refined weather changes and the successor mask is pending [RED on main]',async()=>{
 const host=await probeHost(),h=host({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true});await h.finishMask();assert(h.visible);
 const capture=h.s.window.SalahNativeSkyHost.capture;h.classes.add('real-sky-composed');h.changeMask();
 h.s.window.SalahNativeSkyHost.capture=()=>({...capture(),weather:{temp:21,vis:16000}});h.withdraw(900);
 const during={refined:h.classes.has('real-sky-composed'),preview:h.visible,decode:h.pendingCount};
 assert.equal(during.decode,1,'the staged replacement is genuinely pending');
 await h.finishMask(1900);assert(h.visible,'completing decode recovers the successor');
 assert(during.refined||during.preview,JSON.stringify(during));
});
test('probe: hide/return across a weather change presents atmosphere at the first native paint opportunity [RED on main]',async()=>{
 const host=await probeHost(),h=host({foregroundMs:0,skyMs:1,timeScale:1,deferMask:true});await h.finishMask();assert(h.visible);
 const capture=h.s.window.SalahNativeSkyHost.capture;h.classes.add('real-sky-composed');
 h.s.window.SalahNativeSkyHost.capture=()=>({...capture(),paused:true});h.withdraw(900);
 assert(!h.visible&&!h.classes.has('real-sky-composed'));h.changeMask();
 h.s.window.SalahNativeSkyHost.capture=()=>({...capture(),weather:{temp:21,vis:16000}});h.present(3900,3900);
 const during={refined:h.classes.has('real-sky-composed'),preview:h.visible,decode:h.pendingCount};
 assert.equal(during.decode,1,'the resumed replacement is genuinely pending');
 await h.finishMask(4900);assert(h.visible&&h.state.utcMs>=3900,'the late preview is a new render, not retained bytes');
 assert(during.refined||during.preview,JSON.stringify(during));
});

// ——— refined host rig: the whole startNativeSky with a controlled worker, decode and clock ———
async function refinedRig({decodeMs:decode0=0,workerMs=300,reduced=false,weather=WEATHER.clear,alpha=120,source=read('real-sky/native-host.mjs'),extinction=false,sharedClasses,preview,gasScale=1}={}){
 const {C,K,E,T,L}=await modules();
 let now=0,animate=null,timer=null,decodeMs=decode0;const st={weather,paused:false,reduced,alpha,workerMs},pending=[],jobs=[],classes=sharedClasses??new Set(),styles={},commits=[],samples=[],holds=[];
 const fb=new Uint8ClampedArray(325*530*4);let lastFg=null;const outputs=new WeakMap();
 class Publication extends K.NativeSolarMaskPublication{constructor(){super(()=>({decode(){return new Promise((res,rej)=>pending.push({due:now+decodeMs,res,rej}));}}));}}
 const ctx={putImageData(image,x=0,y=0){fb.set(image.data,4*325*y);lastFg=image;},drawImage(){},clearRect(){fb.fill(0);}};
 const canvases=[],element=()=>{const c={style:{},dataset:{},textContent:'',title:'',width:325,height:530,className:'',setAttribute(){},getContext:()=>ctx,remove(){},getBoundingClientRect:()=>({left:0,top:0,width:325,height:530})};canvases.push(c);return c;};
 const card={prepend(){},append(){},style:{setProperty(k,v){styles[k]=v;if(k==='--native-sun-cloud-mask')commit(v);},removeProperty(k){delete styles[k];}},classList:{contains:x=>classes.has(x),add:x=>classes.add(x),remove:x=>classes.delete(x)}};
 const capture=()=>({utcMs:1.7e12+now,generation:1,timeScale:1,sceneIdentity:'A',lat:21.42,lon:39.83,heightM:0,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},weather:st.weather?{...st.weather,src:'model'}:undefined,units:'c',reducedMotion:st.reduced,paused:st.paused,solarAnchor:null});
 const raster=(job)=>{
  const w=lastWeatherFor.get(job),gas=gasOf(w)*gasScale,n=325*530*3,sky=new Float64Array(n),stellar=new Float64Array(n),linear=new Float64Array(n),p=3*(STAR[1]*325+STAR[0]);
  for(let i=0;i<n;i+=3){sky[i]=gas;sky[i+1]=gas*1.1;sky[i+2]=gas*1.4;}stellar[p]=stellar[p+1]=stellar[p+2]=starValue(job.observer.utcMs)*(extinction?Math.exp(-3*job.options.atmosphere.aerosolTau550):1);for(let i=0;i<n;i++)linear[i]=sky[i]+stellar[i];
  return {width:325,height:530,linear,skyBackgroundLinear:sky,stellarLinear:stellar,effectiveExposure:24};};
 const lastWeatherFor=new WeakMap();
 class Client{constructor(){}run(job){lastWeatherFor.set(job,st.weather);return new Promise(res=>jobs.push({due:now+st.workerMs,res:()=>res({status:'ready',utcMs:job.observer.utcMs,raster:raster(job)})}));}dispose(){}}
 class Lifecycle extends L.NativeSkyLifecycle{constructor(o){super({...o,now:()=>now});}}
 const previewStub={state:{status:'pending'},frame:null,clear(){},update(){},leasable:()=>false,hold(p){holds.push({t:now,pair:p});}};
 const s={window:{SalahSkyPreview:preview??previewStub},document:{querySelector:q=>q==='.c'?card:null,createElement:element,addEventListener(){},removeEventListener(){}},Uint8ClampedArray,Float64Array,structuredClone,
  performance:{now:()=>now},requestAnimationFrame:fn=>(animate=fn,1),cancelAnimationFrame(){},setInterval:fn=>(timer=fn,1),clearInterval(){},URL,Blob,
  ImageData:class{constructor(data,w,h){this.data=data;this.width=w;this.height=h;}},getComputedStyle:()=>({opacity:'1'}),
  ...C,...K,...E,...T,NativeSolarMaskPublication:Publication,NativeSkyLifecycle:Lifecycle,ReferenceRenderClient:Client,requireNativeWorker(){},
  nativeAtmosphereFields(){throw Error('not used');},nativeSkyPresentation(x){return x;},physicalSkyState:()=>({sun:{altDeg:30},moon:{altDeg:-10}}),
  NativeForegroundCapture:class{bottom(){return 0;}capture(rows){const c=new Uint8ClampedArray(325*rows*4),m=new Uint8ClampedArray(325*rows*4);for(let p=0;p<325*Math.min(rows,180);p++){c[4*p]=c[4*p+1]=c[4*p+2]=230;c[4*p+3]=st.alpha;}
   if(rows>MOON[1]){const q=4*(MOON[1]*325+MOON[0]);m[q]=moonTag(now);m[q+3]=255;}const cloudRGBA=c;outputs.set(cloudRGBA,now);return {cloudRGBA,moonRGBA:m,cloudAuthority:{revision:1},native:{capturedAt:now}};}
   prepareSolarMask(c){let a=0;for(let i=3;i<c.length;i+=4)a=Math.max(a,c[i]);return a?'url("data:image/png;base64,a'+a+'")':'linear-gradient(#fff,#fff)';}}};
 delete s.NativeScintillationLayer;delete s.NativeScintillationDriver;
 s.window.SalahNativeSkyHost={reconcileClouds:()=>({revision:1}),cloudsCurrent:()=>true,capture};
 s.window.SalahStarBootstrap={render(job,_state,_display,visualAtmosphere){const linear=new Float64Array(325*530*3),p=3*(STAR[1]*325+STAR[0]);
  linear[p]=linear[p+1]=linear[p+2]=starValue(job.observer.utcMs)*(extinction?Math.exp(-3*(visualAtmosphere??job.options.atmosphere).aerosolTau550):1);
  return {linear,sources:[],diagnostics:{utcMs:job.observer.utcMs}};}};
 s.window.SalahMoonDetail={clear(){},compose(){}};
 const visible=()=>classes.has('real-sky-composed')&&canvases[0]?.style.visibility==='visible';
 function commit(mask){
  const rec={t:now,utc:null,mask,maskAlpha:mask.startsWith('url')?+/a(\d+)"/.exec(mask)[1]:0,cloud:at(fb,CLOUD),cloudGas:at(fb,[10,200]),gas:at(fb,GAS),star:at(fb,STAR),moon:at(fb,MOON),hash:sha(fb)};
  commits.push(rec);queueMicrotask(()=>{const displayed=s.window.SalahRealSky?.state.displayed;rec.utc=displayed?.utcMs;rec.stellarUtc=displayed?.stellarUtcMs??rec.utc;});
 }
 const body=source.replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
 vm.createContext(s);vm.runInContext(body+'\nstartNativeSky({}, "", true);',s);
 const rig={s,st,classes,commits,samples,holds,fb,visible,get now(){return now;},setDecode(ms){decodeMs=ms;},
  async step(ms=100){now+=ms;await flush();
   for(const j of jobs.filter(j=>j.due<=now)){jobs.splice(jobs.indexOf(j),1);j.res();await flush();}
   for(const d of pending.filter(d=>d.due<=now)){pending.splice(pending.indexOf(d),1);d.res();await flush();}
   if(now%500===0)timer?.();await flush();animate?.(now);await flush();samples.push({t:now,visible:visible()});},
  async run(until){while(now<until)await this.step();}};
 return rig;
}
// Deck alpha -> the code the committed bytes show at CLOUD (computed by the same real cloud transfer over that gas).
async function cloudCode(M,gasCodeValue,alpha){
 const region=new Uint8ClampedArray([gasCodeValue,gasCodeValue,gasCodeValue,255]),cloud=new Uint8ClampedArray([230,230,230,alpha]);
 return M.T.nativeCloudDisplayFrame(region,cloud,null)[0];
}
const CHANGE=1500;
async function refinedScenario({from,to,decodeMs,workerMs=300,reduced=false,source,until=CHANGE+14500}){
 const r=await refinedRig({decodeMs:0,workerMs:300,reduced,weather:from,source});
 await r.run(CHANGE);r.setDecode(decodeMs);r.st.workerMs=workerMs;const before=r.commits.length;
 r.st.weather=to;r.st.alpha=to===null?120:150;
 await r.run(until);
 return {r,before,after:r.commits.slice(before),settled:r.samples.filter(x=>x.t>=CHANGE)};
}
for(const [name,from,to] of PAIRS)for(const decodeMs of [0,500,2000,6000])
 test(`refined ${name}, mask decode ${decodeMs} ms: lease keeps the sky presented, cross-fades with live stars [RED on main]`,async()=>{
  const M=await modules(),{r,after,settled}=await refinedScenario({from,to,decodeMs});
  const blank=settled.filter(x=>!x.visible);assert.equal(blank.length,0,'samples with no refined presenter: '+JSON.stringify(blank.slice(0,3)));
  assert.equal(r.holds.length,0,'no hand-off needed');
  const g0=gasCode(M,from),g1=gasCode(M,to);
  assert.equal(after.at(-1).gas,g1,'settles on the new frame');
  assert(snapRatio([{gas:g0},...after],g0,g1)<=0.25,'no snap: '+after.map(c=>c.gas).join(','));
  for(const c of after){
   assert(starMatches(M,{...c,utc:c.stellarUtc}),'stars match the sampled stellar UTC: '+JSON.stringify({gas:c.gas,star:c.star,utc:c.stellarUtc}));
   assert(c.moon>=moonTag(CHANGE),'Moon captured after the change');
   // Sun mask and displayed deck are one capture: the committed cloud pixel is the mask's alpha over that gas.
   const expect=await cloudCode(M,c.cloudGas,c.maskAlpha);
   assert(Math.abs(c.cloud-expect)<=1,`mask/deck matched: ${c.cloud} vs ${expect}`);
  }
 });

test('refined: a worker slower than the lease hands a matched pair and the displayed gas to the preview, never re-shows the leased frame',async()=>{
 const {r}=await refinedScenario({from:WEATHER.clear,to:WEATHER.wet,decodeMs:0,workerMs:7000});
 assert.equal(r.holds.length,1,'one hand-off at lease expiry');const h=r.holds[0];
 assert(h.t>=CHANGE+5000&&h.t<=CHANGE+5300,'at the named bound (grant is observed on the next 100 ms step): '+h.t);
 assert.equal(h.pair.mask,r.commits.filter(c=>c.t<=h.t).at(-1).mask,'the last committed (live-deck) mask of the leased presentation');assert.equal(h.pair.gas.length,325*530*4);
 assert(r.samples.filter(x=>x.t>h.t&&x.t<CHANGE+7000).every(x=>!x.visible),'the expired leased frame is not shown again');
});

test('a weather lease continues publishing Moon over its matched pair while a changed mask is pending',async()=>{
 const r=await refinedRig({weather:WEATHER.wet});await r.run(2000);
 r.st.weather=null;r.st.alpha=150;r.setDecode(6000);r.st.workerMs=7000;
 await r.run(6800);
 assert(r.visible());const last=r.commits.at(-1);
 assert(last.t>=6700,'Moon publishes during the pending decode');
 assert.equal(last.moon,moonExpected(await modules(),last.gas,last.t),'the latest Moon backing texel joins over gas');
 assert.equal(last.maskAlpha,120,'the decoded pair stays matched');
});

async function sharedHosts(){
 const p=await previewRig(),r=await refinedRig({sharedClasses:p.classes,preview:p.preview(),gasScale:.65});
 const advance=async(until)=>{while(r.now<until){await p.step(100,false);await r.step();p.preview().present(p.now);await flush();}};
 return {p,r,advance};
}
test('both authored hosts hand off the visible refined gas at timeout even with a covered preview',async()=>{
 const {p,r,advance}=await sharedHosts();
 await advance(2000);assert(r.visible());const pre=r.commits.at(-1).gas;
 assert.notEqual(p.commits.at(-1).gas,pre,'concealed preview has a distinguishable endpoint');
 p.st.weather=r.st.weather=WEATHER.wet;p.st.alpha=r.st.alpha=150;p.setDecode(600);r.setDecode(600);r.st.workerMs=7000;
 const n=p.commits.length;await advance(7400);
 assert(!r.visible());assert(p.visible());assert(p.commits[n]);
 assert.equal(p.commits[n].gas,r.commits.at(-1).gas,'first uncovered preview starts from the actually displayed refinement');
});

test('a short return after a long refined presentation uses the true pre-hide owner',async()=>{
 const M=await modules(),{p,r,advance}=await sharedHosts();await advance(34000);assert(r.visible());
 const outgoing=r.commits.at(-1);assert(p.commits.at(-1).utc<1.7e12+4000,'the covered preview is old');
 p.st.paused=r.st.paused=true;
 if(p.preview().pause)p.preview().pause();else p.preview().update();
 const refined=r.s.window.SalahRealSky;
 if(refined.pausePresentation)refined.pausePresentation();else refined.request(true);
 await p.step(3000,false);await r.step(3000);
 p.st.paused=r.st.paused=false;p.st.weather=r.st.weather=WEATHER.wet;p.st.alpha=r.st.alpha=150;p.setDecode(900);
 p.st.presentationDeferred=!!p.preview().resume;
 const n=p.commits.length;if(p.preview().resume)p.preview().resume();else p.preview().update();
 await flush();
 assert(p.visible(),'first restoring publication has a presenter');const first=p.commits[n];
 assert.equal(first.gas,outgoing.gas);assert.equal(first.utc,1.7e12+p.now);assert(starMatches(M,first));
});

test('expiry starts the gas ease while the successor cloud resource is still pending',async()=>{
 const M=await modules(),r=await refinedRig({weather:WEATHER.wet});await r.run(2000);
 const wet=gasCode(M,WEATHER.wet),neutral=gasCode(M,null);
 r.st.weather=null;r.st.alpha=150;r.setDecode(10000);await r.run(8200);
 const c=r.commits.at(-1);
 assert(c.gas<wet&&c.gas>neutral,'gas progresses after its own five-second hold');
 assert.equal(c.maskAlpha,120,'the displayed pair is still atomic while that decode is pending');
 assert(r.samples.every(x=>x.t<2000||x.visible));
});

test('a slow worker cannot lend its old star raster to a weather lease',async()=>{
 const r=await refinedRig({weather:WEATHER.wet});await r.run(3000);r.st.workerMs=9000;await r.run(9000);
 r.st.weather=null;await r.run(14000);
 const c=r.commits.at(-1);
 assert(c.stellarUtc>=1.7e12+13000,'the star sample has an independent current UTC through the gas lease');
 assert(starMatches(await modules(),{...c,utc:c.stellarUtc}),'the bytes agree with that stellar UTC');
});

test('refined identical renewal does not switch to unavailable-weather stellar extinction during the hold',async()=>{
 const M=await modules(),r=await refinedRig({weather:WEATHER.wet,extinction:true});await r.run(1500);
 r.st.weather=null;await r.run(4000);r.st.weather=WEATHER.wet;await r.run(6000);
 for(const c of r.commits){
  const gas=M.K.nativeInverseCode(c.gas,24),expected=M.E.encodeNativeFrame(Float64Array.of(gas+starValue(c.stellarUtc)*Math.exp(-3*.315),0,0),24)[0];
  assert(Math.abs(c.star-expected)<=1,'wet attenuation at current UTC: '+JSON.stringify(c));
 }
});

test('QA distinguishes a leased sky from accepted live weather',async()=>{
 const r=await refinedRig({weather:WEATHER.wet});await r.run(2000);r.st.weather=null;r.st.workerMs=7000;
 await r.run(2500);assert(r.s.window.realSkyState().lease);
 const f=await fixture();f.ctx.window.realSkyState=r.s.window.realSkyState;f.run(read('real-sky/native-host-hooks.js'));
 assert.equal(f.run('qaState().realSky.displayAuthority'),'display-only');
 assert.equal(f.run('qaState().realSky.displayedUtcMs'),r.commits.at(-1).utc);
});

test('an accelerated clock swaps sky gas without intermediate values',async()=>{
 const M=await modules(),r=await previewRig();r.st.timeScale=2;await r.run(1000);
 r.st.weather=WEATHER.wet;r.st.alpha=150;const n=r.commits.length;await r.run(4800);
 const endpoints=[gasCode(M,WEATHER.clear),gasCode(M,WEATHER.wet)];
 assert(r.commits.slice(n).every(c=>endpoints.includes(c.gas)));assert.equal(r.commits.at(-1).gas,endpoints[1]);
});

test('refined steady state with constant weather is unchanged by the candidate (hash pinned from main 004339e4)',async()=>{
 const r=await refinedRig({decodeMs:0,weather:WEATHER.clear});
 await r.run(3000);r.st.alpha=140;await r.run(6000);r.st.alpha=160;await r.run(9500);
 const digest=sha(JSON.stringify(r.commits.map(c=>[c.t,c.mask,c.hash])));
 if(process.env.R2FA2_PRINT)console.log('refined steady',digest);
 assert(r.commits.length>=6&&new Set(r.commits.map(c=>c.mask)).size===3,'the fixed scene set exercises moving clouds and new masks');
 assert.equal(digest,STEADY.refined);
});
test('preview steady state with constant weather is unchanged by the candidate (hash pinned from main 004339e4)',async()=>{
 const r=await previewRig({decodeMs:0,weather:WEATHER.clear});
 await r.run(3000);r.st.alpha=140;await r.run(6000);r.st.alpha=160;await r.run(9500);
 const digest=sha(JSON.stringify(r.commits.map(c=>[c.t,c.mask,c.hash])));
 if(process.env.R2FA2_PRINT)console.log('preview steady',digest);
 assert(r.commits.length>=6&&new Set(r.commits.map(c=>c.mask)).size===3,'the fixed scene set exercises moving clouds and new masks');
 assert.equal(digest,STEADY.preview);
});
const STEADY={refined:'92cc8199883f5e202b1848f574d1a74f734eda580726d51d63a408c14085d2d5',preview:'cccbc715c232a20154a439a6dfec66e2f564b58968f2d40aa81a08738ef3fed0',clouds:'22918fe61091a9906cb029e593c34e0994a5673613210dd21d6757b439bfcfbf'};

// ——— native cloud deck (authored src/native/index.html through the R000B weather fixture) ———
const {fixture,loopDriver}=require('./weather-no-timetable-fixture.cjs');
const nativeSource=()=>process.env.R2FA2_ROOT?read('src/native/index.html'):undefined;
function deck(f){return f.read();}
async function expiryRun({reduced=false,source=nativeSource()}={}){
 const f=await fixture({reduced,source});const out=[];
 for(let t=0;t<9000;t+=77){f.at(890000+t);f.run('paintClouds(simNow()/1000)');}   // accumulate drift so a phase restart is visible
 const before=deck(f);f.at(900000);f.run('render()');f.at(900077);f.run('paintClouds(simNow()/1000);tieRainToClouds()');const authority=deck(f);
 for(let t=154;t<=8700;t+=77){f.at(900000+t);f.run('paintClouds(simNow()/1000);tieRainToClouds()');out.push({t,...deck(f)});}
 return {f,before,authority,out};
}
function checkExpiry({before,authority,out}){
 assert(before.cov.some(x=>x>0.1),'a presented deck before expiry');
 assert.equal(authority.publication.state,'withdrawn-unavailable');assert.deepEqual(authority.targets,[0,0,0]);assert.equal(authority.ready,false);
 assert.equal(authority.fx,'unavailable');assert.equal(authority.precip,'off');assert.equal(authority.lightning,'off');
 const sum=x=>x.cov[0]+x.cov[1]+x.cov[2];
 assert(sum(out[0])>0.1,'the deck is still presented right after expiry (eases, no snap)');
 for(let i=1;i<out.length;i++){assert(sum(out[i])<=sum(out[i-1])+1e-12,'monotone');assert.equal(out[i].population,before.population,'no reseed');
  for(let d=0;d<3;d++)assert(Math.abs(out[i].phase[d]-out[i-1].phase[d])<0.002||Math.abs(Math.abs(out[i].phase[d]-out[i-1].phase[d])-1.25)<0.002,'phase continuous');
  assert.equal(out[i].precip,'off');assert.equal(out[i].fx,'unavailable');}
 assert(out.filter(x=>x.t<5000).every(x=>sum(x)===sum(before)),'held unchanged for CLOUD_EASE_HOLD_MS');
 assert.deepEqual(out.at(-1).cov,[0,0,0],'reaches none after hold + CLOUD_EASE_MS');
 assert(out.find(x=>sum(x)===0).t>=7900,'not faster than the named hold and duration');
 assert(before.phase.some(x=>Math.abs(x)>0.004),'drift accumulated before expiry (control)');
 for(let d=0;d<3;d++)assert(Math.abs(out[0].phase[d]-before.phase[d])<0.02,'phase continuous across the authority instant (1.2 s of drift)');
}
test('deck: expiry withdraws authority at the instant, holds the presented deck for the lease, then eases it to none (one population, continuous phase)',async()=>checkExpiry(await expiryRun()));
test('deck: reduced motion keeps the immediate truthful swap',async()=>{
 const {authority}=await expiryRun({reduced:true});assert.deepEqual(authority.cov,[0,0,0]);assert.equal(authority.ready,false);
});
// A provider lapse (publication lag above the renewal margin) withdraws at the step boundary and re-admits later
// through the actual loop; on main the deck is zeroed and then snaps back (D-2F-1).
const R2F=require('./weather-renewal-fixture.cjs');
for(const route of ['visibility','intersection','persisted pageshow'])test('restoring task writes current native Sun and Moon geometry via '+route,async()=>{
 const f=await fixture();
 f.run('window.SalahNativeSkyHost.cloudLighting=()=>({sun:{altDeg:simNow()<window.__night?30:-30,azDeg:90},sample:()=>null});');
 f.ctx.__night=f.clock.wall+1000;
 if(route==='intersection')f.run('window.IntersectionObserver=class{constructor(fn){window.__intersection=fn;}observe(){}};');
 if(route==='persisted pageshow')f.run('window.__page={};window.addEventListener=(type,fn)=>{window.__page[type]=fn;};');
 const loop=loopDriver(f);loop.frame();
 const observe=()=>JSON.parse(f.run('JSON.stringify([document.querySelector(".c").style.getPropertyValue("--sunbodyamt"),moonSky.up,moonSky.frac,moonSky._epochMin,document.querySelector(".moon").getAttribute("transform")])'));
 const change=on=>{
  if(route==='visibility')loop.visibility(on?'visible':'hidden');
  else if(route==='intersection')f.run('window.__intersection([{isIntersecting:'+on+'}]);');
  else f.run('window.__page.'+(on?'pageshow':'pagehide')+'?.({persisted:true});');
 };
 const before=observe();change(false);f.at(890000+8*3600000);change(true);
 const restored=observe();assert.notDeepEqual(restored,before);
 loop.frame();assert.deepEqual(restored,observe(),'resume writes the same body geometry as the first native frame');
});
test('the real bound elevation is a display-only dependency of expiry and readmission',async()=>{
 const {C}=await modules(),f=await fixture();f.run(read('real-sky/native-host-hooks.js'));
 assert.equal(f.run('SalahNativeSkyHost.acceptedElevation(640,_runtimeGeneration,lat,lon)'),true);
 const accepted=f.run('SalahNativeSkyHost.capture(false)'),job=C.nativeJob(accepted,true);
 f.at(900001);const expired=f.run('SalahNativeSkyHost.capture(false)');
 assert.deepEqual([accepted.heightM,expired.heightM],[640,0]);assert.equal(C.nativeResultCurrent(job,expired),false);
 assert.equal(C.nativeWeatherOnlyMove(C.nativeIdentity(accepted),C.nativeIdentity(expired)),true);
 assert.equal(C.nativeWeatherOnlyMove(C.nativeIdentity(expired),C.nativeIdentity(accepted)),true);
 assert.equal(C.nativeWeatherOnlyMove(C.nativeIdentity(expired),C.nativeIdentity({...accepted,heightM:641})),false,'reject unbound elevation change');

 const p=await previewRig({weather:accepted.weather});
 let actual=accepted;
 const host=p.s.window.SalahNativeSkyHost,capture=host.capture;
 host.capture=()=>{const {utcMs,paused,reducedMotion,presentationDeferred}=capture();return {...actual,utcMs,paused,reducedMotion,presentationDeferred};};
 await p.run(1000);const g=p.commits.at(-1).gas;
 actual=expired;p.st.alpha=150;p.setDecode(600);let n=p.commits.length;await p.step();
 assert(p.visible()&&p.pendingCount===1);assert.equal(p.commits[n].gas,g,'eligible-to-expired bound height keeps the outgoing gas during decode');
 f.freshAtNow();f.ctx.__renewed=f.payload().current;
 f.run('weather=admitWeatherRecord(__renewed,{units,zone:tz,retrievedAt:Date.now(),target:currentWeatherTarget()});');
 actual=f.run('SalahNativeSkyHost.capture(false)');
 assert.equal(actual.heightM,640);assert(actual.weather);
 n=p.commits.length;await p.step();
 assert(p.visible());assert.equal(p.commits[n].gas,g,'identical real readmission cancels the gas ease');
});

test('daylight deck hold preserves commanded gradient tint and wind until unchanged readmission',async()=>{
 const sc=await R2F.scene({phaseMs:10000});
 sc.h.run('window.SalahNativeSkyHost.cloudLighting=()=>({sun:{altDeg:30,azDeg:90},utcMs:simNow(),sample:()=>null});');
 const cv=sc.h.select('.cloudcanvas');let fills=[];
 cv.ctx.clearRect=()=>{fills=[];};cv.ctx.createRadialGradient=()=>({addColorStop(at,color){if(at===0)fills.push(color);}});
 const look=()=>({tint:Array.from(sc.h.run('cloudState.tMid')),wind:Array.from(sc.h.run('[cloudState.wx,cloudState.wspd]')),fills});
 await sc.run(R2F.B+900);const before=look();assert(before.fills.length);
 await sc.run(R2F.B+1100);assert.deepEqual(look().tint,before.tint);assert.deepEqual(look().wind,before.wind);
 assert(Math.abs(Number(look().fills[0].split(',')[0].slice(5))-Number(before.fills[0].split(',')[0].slice(5)))<=2,'actual puff tint command continues through expiry');
 await sc.run(R2F.B+4500);assert.deepEqual(look().tint,before.tint);assert.deepEqual(look().wind,before.wind);
});

test('a short hide pauses a partially eased cloud deck independently of motion phase',async()=>{
 const sc=await R2F.scene({phaseMs:25000,lagMs:20000});await sc.run(R2F.B+5500);
 const before=sc.look();assert(before.cov.every(x=>x>0));sc.L.visibility('hidden');
 sc.elapse(2800);sc.L.visibility('visible');sc.L.frame();
 const after=sc.look();assert.deepEqual(after.cov,before.cov);assert.deepEqual(after.phase,before.phase);
});

test('the deck integrates its last presented wind up to the next eased sample',async()=>{
 const sc=await R2F.scene({phaseMs:25000,lagMs:20000});await sc.run(R2F.B+5500);
 const read=()=>JSON.parse(sc.h.run('JSON.stringify({phase:_cloudMotion.phase[0],at:_cloudMotion.lastRt,wind:cloudState.wx*cloudState.wspd})'));
 const before=read();sc.elapse(77);sc.h.run('paintClouds(simNow()/1000)');const after=read();
 assert.notEqual(after.wind,before.wind,'the rendered wind is easing during this interval');
 const distance=before.wind*(after.at-before.at)/1000*.024;
 const expected=(before.phase-distance+1.25)%1.25;
 assert(Math.abs(after.phase-expected)<=1e-12,'the newly sampled wind cannot act retroactively');
});
async function lapseRun(source=nativeSource()){
 const sc=await R2F.scene({lagMs:20000,phaseMs:25000,source});
 const frames=await sc.run(R2F.B+90000);return frames;
}
test('deck: a lapse eases out and the renewed record eases back in (same population, continuous phase) [RED on main]',async()=>{
 const frames=await lapseRun(),sum=x=>x.cov[0]+x.cov[1]+x.cov[2];
 const off=frames.findIndex(x=>x.t>0&&!x.sel),on=frames.findIndex((x,i)=>i>off&&x.sel);
 assert(off>0&&on>off,'a genuine lapse and renewal in this scene');
 assert.equal(frames[off].precip,'off');assert.equal(frames[off].fx,'unavailable');assert.equal(frames[off].lightning,'off');
 assert(sum(frames[off])>0.5,'the deck is still presented at the authority instant');
 let worst=0;for(let i=1;i<frames.length;i++){
  for(let d=0;d<3;d++)worst=Math.max(worst,Math.abs(frames[i].cov[d]-frames[i-1].cov[d]));
  assert.equal(frames[i].population,frames[0].population,'no reseed');assert.equal(frames[i].seed,frames[0].seed);
 }
 assert(worst<=0.06,`largest per-frame coverage step ${worst.toFixed(3)} (a snap is ~0.9)`);
 const back=frames.slice(on);assert(sum(back.at(-1))>2,'re-established');
 for(let i=1;i<back.length;i++)assert(sum(back[i])>=sum(back[i-1])-1e-9,'eases in monotonically');
});

test('deck steady state: constant valid weather inside one provider step is unchanged by the candidate (hash pinned from main 004339e4)',async()=>{
 const sc=await R2F.scene({lagMs:0,phaseMs:10000,source:nativeSource()}),frames=await sc.run(R2F.B-20000);
 assert(frames.length>200&&frames.every(f=>f.sel),'constant valid weather throughout');
 const digest=sha(JSON.stringify(frames.map(f=>[f.t,f.cov,f.phase,f.population,f.precip,f.lightning,f.fx,f.header,f.step])));
 if(process.env.R2FA2_PRINT)console.log('clouds steady',digest);
 assert.equal(digest,STEADY.clouds);
});

test('deck: an unchanged on-time renewal across the provider boundary shows no transition at all [RED on main]',async()=>{
 const sc=await R2F.scene({lagMs:0,phaseMs:10000,source:nativeSource()}),frames=await sc.run(R2F.B+40000);
 const off=frames.findIndex(x=>x.t>0&&!x.sel);assert(off>0,'the boundary withdraws authority for the renewal gap');
 assert.equal(frames[off].precip,'off','authority still withdraws at the instant');
 const cov=JSON.stringify(frames[0].cov);assert(frames.every(x=>JSON.stringify(x.cov)===cov),'deck coverage never moves');
});
test('preview: an unchanged renewal after a short expiry gap shows no transition at all [RED on main]',async()=>{
 const r=await previewRig({decodeMs:200,weather:WEATHER.wet});await r.run(1000);const g=r.commits.at(-1).gas;
 r.st.weather=null;await r.run(3500);r.st.weather=WEATHER.wet;await r.run(12000);
 assert(r.samples.filter(x=>x.t>=600).every(x=>x.visible),'always presented');
 assert(r.commits.every(c=>c.gas===g),'gas never moves: '+[...new Set(r.commits.map(c=>c.gas))]);
});
test('refined: an unchanged renewal after a short expiry gap shows no transition at all [RED on main]',async()=>{
 const r=await refinedRig({decodeMs:0,weather:WEATHER.wet});await r.run(CHANGE);const g=r.commits.at(-1).gas;
 r.st.weather=null;await r.run(CHANGE+2500);r.st.weather=WEATHER.wet;await r.run(CHANGE+10000);
 assert(r.samples.filter(x=>x.t>=CHANGE).every(x=>x.visible),'always presented');
 assert(r.commits.every(c=>c.gas===g),'gas never moves: '+[...new Set(r.commits.map(c=>c.gas))]);
});

// ——— seeded defects: each must be killed by the rows above ———
function mutate(text,before,after){assert.equal(text.split(before).length,2,'one mutation anchor: '+before);return text.replace(before,after);}
const PREVIEW=()=>read('real-sky/native-preview-host.mjs');
const previewMutants=[
 ['snap (no cross-fade: the successor gas at w=0)','nativeBlendDisplayBytes(t.from,t.toGas,w)','t.toGas'],
 ['empty frame (no lease: withdraw on a weather move)','const kept=leaseable(s);','const kept=null;'],
 ['leased frame\'s stars shown as current','catalogue.render(t.pre.job,t.pre.raster.physicalState,','catalogue.render(t.fromWeatherJob??t.pre.job,t.pre.raster.physicalState,'],
];
for(const [name,before,after] of previewMutants)test('mutant killed: preview '+name,async()=>{
 const M=await modules(),source=mutate(PREVIEW(),before,after);
 await assert.rejects(async()=>checkPreview(M,await previewScenario({from:WEATHER.clear,to:WEATHER.wet,decodeMs:500,source}),WEATHER.clear,WEATHER.wet));
});
test('mutant killed: deck reseed at the ease (population/phase restart)',async()=>{
 if(process.env.R2FA2_ROOT)return;   // candidate-only mutation anchor
 const source=mutate(read('src/native/index.html'),'function beginCloudEase(toNone){ const S=cloudState;','function beginCloudEase(toNone){ _cloudMotion.key=null; const S=cloudState;');
 await assert.rejects(async()=>checkExpiry(await expiryRun({source})));
});
test('mutant killed: the deck lease extends authority (rain/effects/header held while the deck fades)',async()=>{
 if(process.env.R2FA2_ROOT)return;
 const source=mutate(read('src/native/index.html'),'if(decision&&changed){withdrawWeatherEffects(decision,reason);','if(decision&&changed&&!_cloudEase){withdrawWeatherEffects(decision,reason);');
 await assert.rejects(async()=>checkExpiry(await expiryRun({source})));
});

module.exports={previewRig,refinedRig,refinedScenario,previewScenario,WEATHER,gasCode,modules};
