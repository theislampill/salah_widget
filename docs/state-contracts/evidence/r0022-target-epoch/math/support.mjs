import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import os from 'node:os';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
export const here=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(here,'../../../../..');
export const controls=process.env.EVIDENCE_CONTROLS_ROOT??path.join(os.tmpdir(),'salah-r0022-target-epoch-controls');
export const roots={current:process.env.EVIDENCE_CURRENT_ROOT??repo,accepted:path.join(controls,'f090'),main:path.join(controls,'main')};
const req=createRequire(import.meta.url),{load}=req(roots.current+'/tests/r001d-harness.cjs');
const read=(p,root=roots.current)=>fs.readFileSync(root+'/'+p,'utf8');
export async function modules(root){
 const imp=p=>import(pathToFileURL(root+'/'+p)),preview=await imp('real-sky/native-preview.mjs'),contract=await imp('real-sky/native-contract.mjs'),{encodeNativeFrame:encode}=await imp('real-sky/native-encoding.mjs'),{NativeSkyEngine}=await imp('real-sky/native-engine.mjs');
 const text=read('real-sky/native-host.mjs',root),accept=text.slice(text.indexOf(' function accept('),text.indexOf('\n function failure('));
 return {preview,contract,encode,NativeSkyEngine,accept};
}
export const mods=Object.fromEntries(await Promise.all(Object.entries(roots).map(async([n,r])=>[n,await modules(r)])));
export const {physicalSkyState}=await import(pathToFileURL(roots.current+'/real-sky/core/src/sky-state.mjs'));
const {NativeStarPreview,joinNativeStarPreview}=await import(pathToFileURL(roots.current+'/real-sky/native-star-preview.mjs'));
const catLine=read('index.html').split('\n').find(x=>x.startsWith('window.SalahStarBootstrap=')).replace('window.SalahStarBootstrap=','');
export const cat=vm.runInNewContext(catLine,{NativeStarPreview});
export function track(start,hash=process.env.SEQ_HASH??'#lat=28.54&lon=-81.38&tz=America%2FNew_York'){
 const h=load({hash});h.run('FOLLOW_WALL_CLOCK=true;renderMoonPBR=()=>{};');
 let painted=null,last=null;
 const capture=t=>{
  if(last!==null&&t<last)throw Error('Track must advance');
  if(painted===null){h.clock.wall=t;h.run('renderMoon();');painted=t;}
  for(let tick=(Math.floor(painted/60000)+1)*60000;tick<=t;tick+=60000){h.clock.wall=tick;h.run('renderMoon();');painted=tick;}
  h.clock.wall=t;last=t;
  const c=h.run('window.SalahNativeSkyHost.capture(false)');
  const fresh=h.run(`nativeLunarSlot(nativeLunarSnapshot(new Date(${t}),lat,lon,SIM))`);
  return {...c,timeScale:1,dpr:1,paused:false,weather:{src:'sim',temp:68,vis:20000},units:'f',lp:0,freshSlot:fresh,paintedAt:painted};
 };
 if(start!==undefined)capture(start);
 return {h,capture};
}
export function factors(s){
 const job=mods.current.contract.nativeJob(s,true),state=physicalSkyState(job.observer),fn=mods.current.preview.nativeMoonAureole;
 const current=fn(s.moonSlot,state,job.options.view),coldPainted=fn({x:s.moonSlot.x,y:s.moonSlot.y},state,job.options.view),coldFresh=fn(s.freshSlot,state,job.options.view);
 const accepted=mods.accepted.preview.nativeMoonAureole(s.freshSlot,state,job.options.view);
 const lag=Math.hypot(s.moonSlot.x-s.moonSlot.registration.x,s.moonSlot.y-s.moonSlot.registration.y);
 return {current,coldPainted,coldFresh,accepted,lag,sun:state.sun.altDeg};
}
export function fixedFactor(s,f){
 const job=mods.current.contract.nativeJob(s,true),state=physicalSkyState(job.observer),src=mods.current.preview.nativeMoonAureole(s.moonSlot,state,job.options.view).source;
 let lo=0,hi=1;for(let i=0;i<55;i++){const m=(lo+hi)/2;if(1-m*m*(3-2*m)>f)lo=m;else hi=m;}
 const distance=8+32*(lo+hi)/2;
 return {...s,moonSlot:{...s.moonSlot,registration:{x:src.x+distance,y:src.y}}};
}
export function engineFor(m){const data=f=>read('vendor/real-sky/data/'+f);return new m.NativeSkyEngine({catalogueText:data('bright-stars.json'),manifestText:data('registered-starlight/runtime-manifest.json'),assetTexts:{128:data('registered-starlight/V-nside128.json')}});}
export function accepted(m,result,request){
 const scope={...m.preview,result,request,job:null,frame:null,status:{renders:0},snapshot:()=>({}),physical:true,lifecycle:{current:()=>true,retract(){}},host:{capture:()=>({solarAnchor:null})},compose(){},publish(){}};
 vm.runInNewContext(m.accept+'\naccept(result,1,request)',scope);if(scope.status.renders!==1)throw Error('accept did not finish');return {...scope.frame,job:request};
}
export function preview(m,s){const p=m.preview.renderNativeBackgroundPreview(s),r=p.raster,sky=m.encode(r.linear,r.effectiveExposure),stars=cat.render(p.job,r.physicalState,{background:sky,exposure:r.effectiveExposure});return joinNativeStarPreview(p,sky,stars);}
export function mainFromCurrent(p,s){
 // A preview has no diffuse contribution. Its retained physical sky is the
 // unchanged raw source. Reuse that exact current-UTC field, then execute main's
 // actual display function, catalogue renderer, byte admission and gas decode.
 const r=p.raster,raw=r.physicalSkyBackgroundLinear;if(!raw)throw Error('No retained raw atmosphere');
 const job=mods.main.contract.nativeJob(s,true),anchor=s.solarAnchor??{x:20,y:40+176*(1-Math.min(1,Math.max(0,r.physicalState.sun.altDeg/40)))};
 const base={width:r.width,height:r.height,linear:raw,backgroundLinear:raw,skyBackgroundLinear:raw,solarAerosolLinear:r.solarAerosolLinear,solarBackgroundLinear:r.solarBackgroundLinear,lunarBackgroundLinear:r.lunarBackgroundLinear,twilightDisplay:r.twilightDisplay,stellarLinear:new Float64Array(raw.length),effectiveExposure:r.effectiveExposure,nominalExposure:r.nominalExposure,physicalState:r.physicalState,atmosphere:r.atmosphere,meanBackgroundY:r.meanBackgroundY};
 const raster=mods.main.preview.nativeSkyPresentation(base,job.options.view,anchor),result={utcMs:s.utcMs,job,raster},sky=mods.main.encode(raster.linear,raster.effectiveExposure),stars=cat.render(job,raster.physicalState,{background:sky,exposure:raster.effectiveExposure});
 return joinNativeStarPreview(result,sky,stars);
}
export function moonOwner(){
 const h=load({hash:'#lat=28.54&lon=-81.38&tz=America%2FNew_York'}),compact=JSON.parse(read('moon/initial-compact-manifest.json'));
 Object.assign(h.ctx,{Uint8Array,fixturePack:new Uint8Array(fs.readFileSync(roots.current+'/moon/assets/initial-compact.bin')),fixtureMoonManifest:{...JSON.parse(read('moon/initial-manifest.json')),sha256:compact.decodedSha256},fixtureCompact:compact,fixtureMoonProfile:JSON.parse(read('moon/BUILD.json')).profile});
 const owner=read('moon/moon-host.js'),units=['asset-digest','surface_v5','moon-detail','moon-calendar','moon-initial','moon-initial-compact','moon-precision','moon-first-paint'];
 h.run(units.map(m=>read('moon/src/'+m+'.mjs')).join('\n')+'\nconst moonConstructionError=null,MOON_DEFAULT_PROFILE=fixtureMoonProfile;\nwindow.SalahMoonInitial=createInitialMoon(decodeCompactReceivers(fixturePack,fixtureCompact),fixtureMoonManifest);\n'+owner.slice(owner.indexOf('const moonHeadInitial='),owner.indexOf('window.SalahPrepareFirstPaint?.();')));
 // Cache only an exactly identical production V5 receiver result while comparing
 // atmosphere variants. Every changed scene reruns the real initial renderer.
 h.run(`let reviewCachedKey=null,reviewCached=null,reviewTables=null;
 const reviewInitial={render(scene,consume){const key=JSON.stringify(scene);if(key!==reviewCachedKey){reviewCached=window.SalahMoonInitial.render(scene,(...tables)=>reviewTables=tables);reviewCachedKey=key;}consume(...reviewTables);return reviewCached;}};
 function reviewMoon(p,s,prepared){return composeNativeHeadMoon(p,s,{},
  {snapshot:nativeLunarSnapshot,presentation:nativeLunarPresentation,scene:nativeCalendarMoonScene},
  {initial:reviewInitial,profile:MOON_DEFAULT_PROFILE,phaseQuantum,canonicalFraction,prefixSurface,boxSurface,sampleField,joinLunarPixel,encode:reviewEncode},prepared);}`);
 h.ctx.reviewEncode=mods.current.encode;
 return {h,prepare:s=>({...h.ctx.SalahMoonHead.prepare(s.utcMs,s.lat,s.lon,{}),slot:s.moonSlot}),compose(p,s,prepared=null){h.ctx.reviewP=p;h.ctx.reviewS=s;h.ctx.reviewPrepared=prepared??this.prepare(s);return h.run('reviewMoon(reviewP,reviewS,reviewPrepared)');}};
}
export function patchDelta(a,b,{radius=.9}={}){
 if(!a?.visible||!b?.visible)return {visible:false};
 const ga=a.geometry,gb=b.geometry;if(ga.dpr!==gb.dpr)throw Error('DPR mismatch');
 const left=Math.max(ga.left,gb.left),right=Math.min(ga.left+ga.width,gb.left+gb.width),top=Math.max(ga.top,gb.top),bottom=Math.min(ga.top+ga.height,gb.top+gb.height);
 const out={max:0,count:0,total:0,witness:null,interiorMax:0,interiorCount:0,interiorTotal:0,interiorWitness:null};
 for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
  const ia=4*((y-ga.top)*ga.width+x-ga.left),ib=4*((y-gb.top)*gb.width+x-gb.left);if(a.rgba[ia+3]!==255||b.rgba[ib+3]!==255)continue;
  const px=(x+.5)/ga.dpr,py=(y+.5)/ga.dpr,d=Math.max(Math.abs(a.rgba[ia]-b.rgba[ib]),Math.abs(a.rgba[ia+1]-b.rgba[ib+1]),Math.abs(a.rgba[ia+2]-b.rgba[ib+2]));
  const point=()=>({device:[x,y],css:[px,py],before:[...a.rgba.slice(ia,ia+3)],after:[...b.rgba.slice(ib,ib+3)]});
  out.total++;if(d)out.count++;if(d>out.max){out.max=d;out.witness=point();}
  if([ga,gb].every(g=>Math.hypot((px-g.x-g.w/2)/(g.w/2),(py-g.y-g.h/2)/(g.h/2))<=radius)){
   out.interiorTotal++;if(d)out.interiorCount++;if(d>out.interiorMax){out.interiorMax=d;out.interiorWitness=point();}
  }
 }
 return out;
}
export function exteriorDelta(a,b,sa,sb,{radius=+(process.env.EXTERIOR_RADIUS??55)}={}){
 const out={max:0,count:0,total:0,witness:null};
 for(let p=0;p<325*530;p++){
  const x=p%325+.5,y=Math.floor(p/325)+.5;
  if([sa.moonSlot,sb.moonSlot].some(q=>Math.hypot(x-q.x,y-q.y)<=radius))continue;
  const i=4*p,d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));out.total++;if(d)out.count++;
  if(d>out.max){out.max=d;out.witness={logical:[x,y],before:[...a.slice(i,i+3)],after:[...b.slice(i,i+3)]};}
 }return out;
}
export function pixelAtPatch(a,pt){if(!a?.visible)return null;const g=a.geometry,[x,y]=pt.device,i=4*((y-g.top)*g.width+x-g.left);if(x<g.left||x>=g.left+g.width||y<g.top||y>=g.top+g.height)return null;return [...a.rgba.slice(i,i+3)];}
const blankExcess=()=>({maxPixelExcess:0,maxChannelExcess:0,positivePixels:0,total:0,pixelWitness:null,channelWitness:null});
function takeExcess(out,C0,C1,M0,M1,where){
 const dc=C0.map((v,k)=>Math.abs(v-C1[k])),dm=M0.map((v,k)=>Math.abs(v-M1[k])),c=Math.max(...dc),m=Math.max(...dm),excess=c-m;
 out.total++;if(excess>0)out.positivePixels++;
 const base=()=>({...where,candidateBefore:C0,candidateAfter:C1,mainBefore:M0,mainAfter:M1,candidateDelta:dc,mainDelta:dm});
 if(excess>out.maxPixelExcess){out.maxPixelExcess=excess;out.pixelWitness={...base(),candidateMax:c,mainMax:m};}
 for(let k=0;k<3;k++)if(dc[k]-dm[k]>out.maxChannelExcess){out.maxChannelExcess=dc[k]-dm[k];out.channelWitness={...base(),channel:k};}
}
export function patchStepExcess(c0,c1,m0,m1){
 if([c0,c1,m0,m1].some(p=>!p?.visible))return {visible:false};
 const patches=[c0,c1,m0,m1],gs=patches.map(p=>p.geometry),out={covered:blankExcess(),interior:blankExcess()};
 const left=Math.max(...gs.map(g=>g.left)),right=Math.min(...gs.map(g=>g.left+g.width)),top=Math.max(...gs.map(g=>g.top)),bottom=Math.min(...gs.map(g=>g.top+g.height));
 for(let y=top;y<bottom;y++)for(let x=left;x<right;x++){
  const ii=gs.map(g=>4*((y-g.top)*g.width+x-g.left));if(patches.some((p,i)=>p.rgba[ii[i]+3]!==255))continue;
  const px=(x+.5)/gs[0].dpr,py=(y+.5)/gs[0].dpr,values=patches.map((p,i)=>[...p.rgba.slice(ii[i],ii[i]+3)]),where={device:[x,y],css:[px,py]};
  takeExcess(out.covered,...values,where);
  if(gs.every(g=>Math.hypot((px-g.x-g.w/2)/(g.w/2),(py-g.y-g.h/2)/(g.h/2))<=.9))takeExcess(out.interior,...values,where);
 }return out;
}
export function exteriorStepExcess(c0,c1,m0,m1,s0,s1,{radius=+(process.env.EXTERIOR_RADIUS??55)}={}){
 const out=blankExcess();
 for(let p=0;p<325*530;p++){
  const x=p%325+.5,y=Math.floor(p/325)+.5;if([s0.moonSlot,s1.moonSlot].some(q=>Math.hypot(x-q.x,y-q.y)<=radius))continue;
  const i=4*p;takeExcess(out,...[c0,c1,m0,m1].map(r=>[r[i],r[i+1],r[i+2]]),{logical:[x,y]});
 }return out;
}
