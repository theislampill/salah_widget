import fs from 'node:fs';
import vm from 'node:vm';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {createHash} from 'node:crypto';
import {roots,modules,engineFor,accepted} from './support.mjs';
const candidate=roots.current,oldRoot=roots.accepted;
const require=createRequire(import.meta.url),{load}=require(roots.main+'/tests/r001d-harness.cjs');
const native=load({sourcePath:roots.main+'/index.html',hash:'#lat=28.54&lon=-81.38&tz=America%2FNew_York&simTime=00:00&seed=1'});
const camera={type:'camera',width:325,height:530,azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0};
function snapshot(instant){const utcMs=Date.parse(instant),moonSlot=JSON.parse(native.run(`(()=>{const m=nativeLunarSnapshot(new Date(${utcMs}),28.54,-81.38,SIM);return JSON.stringify({x:Number(m.x.toFixed(1)),y:Number(m.y.toFixed(1))});})()`));return {utcMs,lat:28.54,lon:-81.38,heightM:0,sceneIdentity:'r0022-epoch-fixed-identity',generation:0,camera,units:'f',lp:0,timeScale:0,weather:{src:'sim',temp:68,vis:20000},moonSlot};}
const hash=x=>createHash('sha256').update(ArrayBuffer.isView(x)?Buffer.from(x.buffer,x.byteOffset,x.byteLength):x).digest('hex');
function compare(a,b){let channels=0,worst=0,sum=0,minDelta=Infinity,maxDelta=-Infinity,nonfinite=0;for(let i=0;i<a.length;i++){const d=b[i]-a[i];if(!Number.isFinite(d))nonfinite++;if(d!==0)channels++;worst=Math.max(worst,Math.abs(d));sum+=Math.abs(d);minDelta=Math.min(minDelta,d);maxDelta=Math.max(maxDelta,d);}return {channels,worst,meanAbs:sum/a.length,minDelta,maxDelta,nonfinite};}
if(!process.env.LOG_FILE)throw Error('Set LOG_FILE to a new result path.');
fs.closeSync(fs.openSync(process.env.LOG_FILE,'wx'));
const output=row=>fs.appendFileSync(process.env.LOG_FILE,JSON.stringify(row)+'\n');
const onlyStartup=process.env.FIXED_ONLY_STARTUP==='1';
const b=await modules(oldRoot),c=await modules(candidate),be=onlyStartup?null:engineFor(b),ce=onlyStartup?null:engineFor(c);
const cases={proxy:'2026-11-30T11:08:00Z',aligned:'2026-11-23T05:00:00Z',new:'2026-01-17T11:50:00Z',down:'2026-11-30T02:00:00Z',outside:'2026-11-30T05:00:00Z',day:'2026-11-30T17:13:00Z'};
const results=[];
const check=(name,tier,x,y,extra={})=>{const row={name,tier,oldHash:hash(x),newHash:hash(y),difference:compare(x,y),...extra};results.push(row);output(row);console.log(JSON.stringify({name,tier,worst:row.difference.worst,moonWorst:row.moonPatch?.worst??null}));};
if(!onlyStartup)for(const [name,time] of Object.entries(cases)){
 const s=snapshot(time);
 for(const rate of [0,120]){
  const x=b.preview.renderNativeBackgroundPreview({...s,timeScale:rate}).raster,y=c.preview.renderNativeBackgroundPreview({...s,timeScale:rate}).raster;
  check(name,rate?'fast-preview':'preview',b.encode(x.linear,x.effectiveExposure),c.encode(y.linear,y.effectiveExposure));
 }
 const bj=b.contract.nativeJob(s,true),cj=c.contract.nativeJob(s,true);
 const x=accepted(b,await be.render(bj),bj).raster,y=accepted(c,await ce.render(cj),cj).raster;
 check(name,'refined',b.encode(x.linear,x.effectiveExposure),c.encode(y.linear,y.effectiveExposure));
}
be?.dispose();ce?.dispose();
const realmText=fs.readFileSync(candidate+'/moon/tests/r0033-recovery.test.cjs','utf8');
const realm=vm.runInNewContext(realmText.slice(realmText.indexOf('function realm()'),realmText.indexOf('const generated='))+'\nrealm',{vm,URL,Blob,TextEncoder,atob,structuredClone,Uint8ClampedArray,Uint8Array,Uint16Array,Int16Array,Float32Array,Float64Array,Math,JSON});
const setup=async root=>{
 const {NativeStarPreview}=await import(pathToFileURL(root+'/real-sky/native-star-preview.mjs'));
 const rig=realm(),wrapper=fs.readFileSync(root+'/moon/moon-host.js','utf8');rig.run(wrapper.slice(0,wrapper.lastIndexOf('\nwindow.SalahMoonRuntime')));
 const decl=fs.readFileSync(root+'/index.html','utf8').split('\n').find(l=>l.startsWith('window.SalahStarBootstrap=')).replace('window.SalahStarBootstrap=','');
 return {head:rig.w.SalahMoonHead,cat:vm.runInNewContext(decl,{NativeStarPreview}),first:await import(pathToFileURL(root+'/real-sky/native-first-paint.mjs'))};
};
const owners=[await setup(oldRoot),await setup(candidate)];
let clock=0;Date.now=()=>clock;globalThis.devicePixelRatio=1;globalThis.matchMedia=()=>({matches:false});
globalThis.location={hash:'#lat=28.54&lon=-81.38&tz=America%2FNew_York'};
globalThis.ImageData=class{constructor(data,width,height){Object.assign(this,{data,width,height});}};
for(const [name,time] of Object.entries(cases)){
 const frames=[];clock=Date.parse(time);
 for(const owner of owners){
  globalThis.document={head:{append(){}},createElement:()=>({getContext:()=>({putImageData(){}}),toDataURL:()=> 'data:image/png;node-boundary-double'})};
  globalThis.window={SalahConfig:{resolve:()=>({cfg:{lat:28.54,lon:-81.38,tz:'America/New_York',units:'f'}})},SalahMoonHead:owner.head,SalahStarBootstrap:owner.cat};
  owner.first.prepareNativeFirstPaint();const p=window.SalahFirstPaint;if(p?.error||!p?.value)throw Error(p?.error??'no first paint');frames.push(p);
 }
 const [x,y]=frames;check(name,'actual-startup',x.value.rgba,y.value.rgba,{moonPatch:x.moon.visible&&y.moon.visible?compare(x.moon.rgba,y.moon.rgba):null,geometryIdentical:JSON.stringify(x.moon.geometry)===JSON.stringify(y.moon.geometry),visible:[x.moon.visible,y.moon.visible]});
}
const failed=results.filter(x=>x.difference.channels||x.moonPatch?.channels||x.geometryIdentical===false);
output({kind:'summary',cases:results.length,failed:failed.length});
if(results.length!==(onlyStartup?6:24)||failed.length)process.exitCode=1;
