'use strict';
// R002F-A2 host integration fixture. The authored preview/refined publishers,
// currentness rules, lifecycle, mask publication and composition operators run
// unchanged in one VM/window. Only numerical render, DOM/canvas, image decode
// and worker transport boundaries are controlled. This is not browser evidence.
// R2FA2_ROOT selects another complete product checkout, including the rejected
// 0b0f8f737dc38986c41a6eb2ae9af095737f5934 candidate, without copying runtime code.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {pathToFileURL} = require('node:url');

const WIDTH = 325, HEIGHT = 530, UTC = 1700000000000;
const RGB_BYTES = WIDTH * HEIGHT * 3 * Float64Array.BYTES_PER_ELEMENT;
const STAR = [100, 300], GAS = [101, 300], MOON = [200, 182], CLOUD = [10, 10];
const WEATHER = Object.freeze({
  clear: Object.freeze({vis:20000,temp:26}),
  overcast: Object.freeze({vis:10000,temp:20}),
  wet: Object.freeze({vis:3000,temp:22})
});
const productRoot = () => path.resolve(process.env.R2FA2_ROOT || path.join(__dirname, '..'));
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const gasOf = w => w ? .004 + .03 * (1 - Math.min(1, (w.vis ?? 20000) / 20000)) + .0004 * ((w.temp ?? 10) - 10) : .004;
const starValue = utc => .02 + (Math.floor(utc / 1000) % 7) * .012;
const moonTag = now => Math.min(240, 20 + Math.floor(now / 250));
const at = (bytes, [x, y]) => bytes[4 * (y * WIDTH + x)];
const cache = new Map();
async function imported(root, relative) {
  const filename = path.resolve(root, relative);
  if (!cache.has(filename)) cache.set(filename, import(pathToFileURL(filename).href));
  return cache.get(filename);
}
async function hostBindings(root, filename, source) {
  const bindings = {};
  for (const match of source.matchAll(/import\s*\{([\s\S]*?)\}\s*from\s*['"]([^'"]+)['"]\s*;/g)) {
    const module = await imported(root, path.join(path.dirname(filename), match[2]));
    for (const name of match[1].split(',').map(s => s.trim()).filter(Boolean)) {
      const [exported, local = exported] = name.split(/\s+as\s+/);
      assert(exported in module, 'Missing real imported binding ' + exported + ' in ' + match[2]);
      bindings[local] = module[exported];
    }
  }
  return bindings;
}
function observeSource(source, lane) {
  // Observation only: no scheduling, publication or admission branch is changed.
  const names = lane === 'refined'
    ? ['frame','job','pendingJob','lease','transition','paintedFrame','paintedJob','previousPresentation','previousSolarResource','solarPublication','sampledStars','display']
    : ['value','pendingValue','lease','transition','handoff','resumeSeed','shownPreview','solarPublication','display'];
  const fields = names.map(name => `${name}:typeof ${name}==='undefined'?null:${name}`).join(',');
  const anchor = lane === 'refined' ? /window\.SalahRealSky\s*=\s*instance\s*=\s*\{/ : /window\.SalahSkyPreview\s*=\s*preview\s*=\s*\{/;
  assert(anchor.test(source), 'Host registration observation anchor: ' + lane);
  const observed=source.replace(anchor, match => match + `__testInspect:()=>({${fields}}),`);
  const write=/card\.style\.setProperty\('--native-sun-cloud-mask',solarMask\)/g;
  const shown=lane==='refined'?"(typeof shown==='undefined'?(capture.shownFrame??capture.acceptedFrame):shown)":"(typeof shown==='undefined'?next:shown)";
  const job=lane==='refined'?'acceptedJob':"(typeof job==='undefined'?next.job:job)";
  return observed.replace(write,match=>`__r2fa2Publication(${JSON.stringify(lane)},${shown},${job});${match}`);
}
function retained(root) {
  const seen = new Set(), buffers = new Set();
  let bytes = 0, arrays = 0;
  function walk(value) {
    if (!value || typeof value !== 'object' || seen.has(value)) return;
    seen.add(value);
    if (ArrayBuffer.isView(value)) {
      arrays++;
      if (!buffers.has(value.buffer)) { buffers.add(value.buffer); bytes += value.buffer.byteLength; }
      return;
    }
    for (const child of Object.values(value)) walk(child);
  }
  walk(root);
  return {bytes, arrays, objects:seen.size};
}
function ancestry(frame) {
  const seen = new Set();
  let depth = 0;
  while (frame?.nativeTransition?.source && !seen.has(frame)) {
    seen.add(frame); depth++; frame = frame.nativeTransition.source;
  }
  return depth;
}

// Observe the real per-display operators without replacing their arithmetic or
// returned objects. Numerical source-array custody supplies origin; endpoint
// labels and display metadata never manufacture a measured origin. Per-instance
// wrappers leave simultaneous fixture instances and module prototypes alone.
function observeGasCustody(display, gasTimes) {
  if (!display) return;
  if (display.gasOperator?.at) {
    const original = display.gasOperator.at;
    display.gasOperator.at = function(input, weight) {
      const a = gasTimes.get(input.from.gasLinear ?? input.from.gasRGBA);
      const b = gasTimes.get(input.to.gasLinear ?? input.to.gasRGBA);
      const value = original.call(this, input, weight);
      const origin = weight === 0 ? a : weight === 1 ? b :
        Number.isFinite(a) && Number.isFinite(b) ? Math.min(a, b) : undefined;
      const borrowed = [input.from.gasLinear, input.from.gasRGBA, input.to.gasLinear, input.to.gasRGBA].includes(value.gasLinear);
      if (!borrowed && !gasTimes.has(value.gasLinear) && Number.isFinite(origin)) gasTimes.set(value.gasLinear, origin);
      return value;
    };
  }
  if (display.lightJoin?.join) {
    const original = display.lightJoin.join;
    display.lightJoin.join = function(input) {
      const origin = gasTimes.get(input.gasLinear ?? input.gasRGBA);
      const value = original.call(this, input);
      if (Number.isFinite(origin)) {
        for (const array of [value.raster.skyBackgroundLinear, value.raster.backgroundLinear, value.raster.gasRGBA])
          if (array && array !== input.gasLinear && array !== input.gasRGBA && !gasTimes.has(array)) gasTimes.set(array, origin);
      }
      return value;
    };
  }
}

async function hostRig({
  root = productRoot(), lanes = ['preview', 'refined'], weather = WEATHER.clear,
  alpha = 120, workerMs = 300, decodeMs = 0, displayMs = 0, gasScale = 1, reduced = false,
  source = {}, bindings = {}, windowValues = {}, numerics = {}, hashPublication = null,
  stellarTransmission = () => 1
} = {}) {
  const [C,K,E,T,P,L] = await Promise.all([
    'native-contract.mjs','native-composition.mjs','native-encoding.mjs',
    'native-cloud-transfer.mjs','native-star-preview.mjs','native-lifecycle.mjs'
  ].map(name => imported(root, 'real-sky/' + name)));
  const sourceFiles = {preview:'real-sky/native-preview-host.mjs',refined:'real-sky/native-host.mjs'};
  const sources = {}, realBindings = {};
  for (const lane of lanes) {
    sources[lane] = source[lane] ?? fs.readFileSync(path.join(root, sourceFiles[lane]), 'utf8');
    Object.assign(realBindings, await hostBindings(root, sourceFiles[lane], sources[lane]));
  }
  let now = 0, sequence = 0, activeCanvas = null, lastShown = null, publication = null;
  const state = {weather,alpha,workerMs,decodeMs,displayMs,reduced,paused:false,generation:1,scene:'A',timeScale:1};
  const classes = new Set(), styles = {}, canvases = [], commits = [], samples = [], stellarSamples = [];
  const pending = [], jobs = [], displayJobs = [], displayWorkers = [], rafs = new Map(), timers = new Map(), listeners = new Map();
  const stellarTimes = new WeakMap(), gasTimes = new WeakMap(), jobWeather = new WeakMap();
  const windows = {...windowValues};
  const capture = () => ({
    utcMs:(numerics.utc??UTC)+now*state.timeScale,generation:state.generation,timeScale:state.timeScale,
    sceneIdentity:state.scene,lat:numerics.lat??21.42,lon:numerics.lon??39.83,heightM:numerics.height??0,
    camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},
    weather:state.weather?{...state.weather,src:'model'}:undefined,units:'c',
    reducedMotion:state.reduced,paused:state.paused,solarAnchor:null,
    presentationDeferred:state.presentationDeferred
  });
  const laneOf = canvas => canvas?.className === 'real-sky-canvas' ? 'refined' : canvas?.className === 'real-sky-preview' ? 'preview' : null;
  function rememberGas(raster,utc){
    for(const value of [raster?.skyBackgroundLinear,raster?.backgroundLinear,raster?.gasRGBA])if(value&&typeof value==='object')gasTimes.set(value,utc);
  }
  function observePublication(lane,shown,job){
    const metadata=windows.SalahSkyDisplay?.metadata?.get(shown),raster=shown.raster;
    const gas=shown.atmosphereRGBA??raster.gasRGBA??raster.skyBackgroundLinear??raster.backgroundLinear??raster.linear;
    publication={lane,shown,job,utc:capture().utcMs,epoch:state.generation,scene:state.scene,
      gasOriginUtc:gasTimes.get(gas)??job?.observer?.utcMs??shown.utcMs,
      gasOriginMeasured:gasTimes.has(gas),reportedGasOriginUtc:metadata?.originUtcMs??shown.nativeDisplay?.gasOriginUtcMs??job?.observer?.utcMs};
  }
  function record(mask) {
    const canvas = activeCanvas, lane = laneOf(canvas);
    if (!lane) return;
    const image = canvas.bytes;
    const item = {t:now,owner:lane,mask,maskAlpha:/base64,a(\d+)/.test(mask)?+RegExp.$1:0,
      gas:at(image,GAS),star:at(image,STAR),moon:at(image,MOON),cloud:at(image,CLOUD),cloudGas:at(image,[10,200]),
      planeUtc:stellarTimes.get(publication?.shown?.raster?.stellarLinear??lastShown?.raster?.stellarLinear) ?? publication?.shown?.raster?.starPreview?.utcMs ?? lastShown?.raster?.starPreview?.utcMs ?? null,
      planeValue:(publication?.shown?.raster?.stellarLinear??lastShown?.raster?.stellarLinear)?.[3*(STAR[1]*WIDTH+STAR[0])],
      acceptedUtc:publication?.utc??capture().utcMs,generation:publication?.epoch??state.generation,scene:publication?.scene??state.scene,
      gasOriginUtc:publication?.gasOriginUtc,gasOriginMeasured:publication?.gasOriginMeasured,reportedGasOriginUtc:publication?.reportedGasOriginUtc,
      declaredStellarUtc:publication?.shown?.nativeDisplay?.stellarUtcMs??publication?.shown?.raster?.starPreview?.utcMs??publication?.job?.observer?.utcMs};
    if(hashPublication)item.hash=hashPublication(image);
    commits.push(item);
    queueMicrotask(() => {
      const status = lane === 'refined' ? windows.SalahRealSky?.state : windows.SalahSkyPreview?.state;
      item.utc = lane === 'refined' ? status?.displayed?.utcMs : status?.utcMs;
      item.stellarUtc = status?.displayed?.stellarUtcMs ?? status?.catalogue?.utcMs ?? item.utc;
      item.captureAt = (status?.last?.composition ?? status?.composition)?.capturedAt;
      item.held = !!(status?.last?.composition ?? status?.composition)?.heldCloudCapture;
      if(windows.SalahSkyDisplay)item.display={...windows.SalahSkyDisplay.state};
    });
  }
  const card = {
    prepend(){},append(){},
    style:{setProperty(key,value){styles[key]=value;if(key==='--native-sun-cloud-mask')record(value);},removeProperty(key){delete styles[key];}},
    classList:{contains:key=>classes.has(key),add:key=>classes.add(key),remove:key=>classes.delete(key)}
  };
  function element() {
    const canvas = {style:{},dataset:{},className:'',width:WIDTH,height:HEIGHT,bytes:new Uint8ClampedArray(WIDTH*HEIGHT*4),
      textContent:'',title:'',setAttribute(){},remove(){this.removed=true;},getBoundingClientRect:()=>({left:0,top:0,width:WIDTH,height:HEIGHT})};
    const context = {
      putImageData(image,x=0,y=0){canvas.bytes.set(image.data,4*(WIDTH*y+x));if(laneOf(canvas))activeCanvas=canvas;},
      clearRect(){canvas.bytes.fill(0);},drawImage(){},
      getImageData:()=>({data:new Uint8ClampedArray(canvas.bytes)})
    };
    canvas.getContext = () => context;
    canvases.push(canvas);return canvas;
  }
  class Publication extends K.NativeSolarMaskPublication {
    constructor(){super(()=>({decode(){return new Promise((resolve,reject)=>pending.push({due:now+state.decodeMs,resolve,reject}));}}));}
  }
  function stars(job, _physical, _display, atmosphere) {
    const linear = new Float64Array(WIDTH*HEIGHT*3), p = 3*(STAR[1]*WIDTH+STAR[0]);
    const optical=atmosphere??job.options.atmosphere,value=starValue(job.observer.utcMs)*stellarTransmission(optical,job);
    stellarSamples.push({at:now,utcMs:job.observer.utcMs,atmosphere:{...optical},value});
    linear[p]=linear[p+1]=linear[p+2]=value;
    stellarTimes.set(linear,job.observer.utcMs);
    return {linear,width:WIDTH,height:HEIGHT,drawn:1,sources:[],sample:{identity:job.native.identity,utcMs:job.observer.utcMs,physicalState:_physical??null,atmosphere:optical},diagnostics:{utcMs:job.observer.utcMs,quality:'controlled fixture stars'}};
  }
  function render(job, value, scale=1) {
    const gas = gasOf(value)*scale, length=WIDTH*HEIGHT*3, sky=new Float64Array(length);
    for(let i=0;i<length;i+=3){sky[i]=gas;sky[i+1]=gas*1.1;sky[i+2]=gas*1.4;}
    const stellar=stars(job).linear, linear=new Float64Array(length);
    for(let i=0;i<length;i++)linear[i]=sky[i]+stellar[i];
    gasTimes.set(sky,job.observer.utcMs);
    return {width:WIDTH,height:HEIGHT,linear,skyBackgroundLinear:sky,stellarLinear:stellar,effectiveExposure:24,
      physicalState:{sun:{altDeg:30},moon:{altDeg:-10}}};
  }
  // New-host adaptation: use the actual asynchronous client and numerical
  // engine's endpoint validation, display mixing, composition and encoding.
  // The controlled worker supplies only synthetic astronomical samples, the
  // same explicitly bounded dependency as the historical physical worker above.
  // Legacy checkouts have no display-preparation module and use their own path.
  if(fs.existsSync(path.join(root,'real-sky/native-display-client.mjs'))&&fs.existsSync(path.join(root,'real-sky/native-display-engine.mjs'))){
    const [{NativeDisplayClient},{NativeDisplayEngine}]=await Promise.all([
      imported(root,'real-sky/native-display-client.mjs'),imported(root,'real-sky/native-display-engine.mjs')
    ]);
    class DisplayWorker {
      constructor(){this.engine=null;this.closed=false;this.origins=null;displayWorkers.push(this);}
      emit(data){if(!this.closed)this.onmessage?.({data});}
      postMessage(message){
        if(this.closed)throw Error('Controlled display worker terminated');
        if(message.kind==='boot'){
          // Catalogue acquisition/sampling is the numerical test boundary.
          // All preparation after sample() is the actual product engine.
          const engine=Object.create(NativeDisplayEngine.prototype);
          Object.assign(engine,{endpoints:null,stars:null,samples:0,disposed:false,catalogue:{stars:[]},identity:{sha256:'controlled-catalogue',totalRecords:0},quality:'controlled-catalogue'});
          engine.sample=function(job,atmosphere){
            const sampled=stars(job,null,null,atmosphere),sample={id:++this.samples,identity:job.native.identity,key:String(job.observer.utcMs),utcMs:job.observer.utcMs,atmosphere,
              physicalState:{sun:{altDeg:30},moon:{altDeg:-10}},linear:sampled.linear,sources:[],drawn:1,sampleMs:0};
            this.stars=sample;return {sample,sampled:true};
          };
          this.engine=engine;queueMicrotask(()=>this.emit({kind:'ready'}));return;
        }
        if(message.endpoints){
          const origin=endpoint=>gasTimes.get(endpoint.gasLinear??endpoint.gasRGBA)??endpoint.utcMs;
          this.origins={from:origin(message.endpoints.from),to:origin(message.endpoints.to)};
        }
        const input=structuredClone(message),origins=this.origins;
        const run=()=>{
          if(this.closed)return;
          try{
            if(input.endpoints)this.engine.setEndpoints(input.endpoints);
            const result=this.engine.prepare(input.request),raster=result.raster;
            const stellarLinear=new Float64Array(raster.stellarLinear);
            stellarTimes.set(stellarLinear,stellarTimes.get(raster.stellarLinear));
            const origin=input.request.weight===1?origins.to:input.request.weight===0?origins.from:Math.min(origins.from,origins.to);
            rememberGas(raster,origin);
            this.emit({kind:'result',id:input.id,result:{...result,raster:{...raster,stellarLinear,diffusePhysicalLinear:null}},stellarChanged:true,hasDiffuse:raster.diffusePhysicalLinear!==null});
          }catch(error){this.emit({kind:'error',id:input.id,error:String(error.message??error)});}
        };
        if(state.displayMs===0)queueMicrotask(run);else displayJobs.push({due:now+state.displayMs,run});
      }
      terminate(){this.closed=true;this.engine?.dispose();}
    }
    windows.SalahCreateDisplayClient=(pack)=>new NativeDisplayClient(pack,{workerFactory:()=>new DisplayWorker()});
  }
  class Client {
    run(job){
      jobWeather.set(job,state.weather);
      return new Promise((resolve,reject)=>jobs.push({due:now+state.workerMs,reject,
        resolve:async()=>{
          const result=numerics.engine?await numerics.engine.render(job):{status:'ready',utcMs:job.observer.utcMs,raster:render(job,jobWeather.get(job),gasScale)};
          if(result.raster?.stellarLinear)stellarTimes.set(result.raster.stellarLinear,job.observer.utcMs);
          rememberGas(result.raster,job.observer.utcMs);
          resolve(result);
        }}));
    }
    dispose(){}
  }
  class Lifecycle extends L.NativeSkyLifecycle {constructor(options){super({...options,now:()=>now});}}
  const foreground = class {
    bottom(){return 0;}
    capture(rows){
      const cloudRGBA=new Uint8ClampedArray(WIDTH*rows*4),moonRGBA=new Uint8ClampedArray(WIDTH*rows*4);
      for(let p=0;p<WIDTH*Math.min(rows,180);p++){cloudRGBA[4*p]=cloudRGBA[4*p+1]=cloudRGBA[4*p+2]=230;cloudRGBA[4*p+3]=state.alpha;}
      if(rows>MOON[1]){const p=4*(MOON[1]*WIDTH+MOON[0]);moonRGBA[p]=moonTag(now);moonRGBA[p+3]=255;}
      return {cloudRGBA,moonRGBA,cloudAuthority:{revision:1},native:{capturedAt:now}};
    }
    prepareSolarMask(bytes){let alpha=0;for(let i=3;i<bytes.length;i+=4)alpha=Math.max(alpha,bytes[i]);return alpha?'url("data:image/png;base64,a'+alpha+'")':'linear-gradient(#fff,#fff)';}
  };
  const sandbox = {
    ...realBindings,...C,...K,...E,...T,...P,
    window:windows,document:{querySelector:selector=>selector==='.c'?card:null,createElement:element,
      addEventListener(name,fn){listeners.set(name,fn);},removeEventListener(name){listeners.delete(name);}},
    Uint8ClampedArray,Uint8Array,Float64Array,ArrayBuffer,structuredClone,URL,Blob,
    performance:{now:()=>now},
    requestAnimationFrame(fn){const id=++sequence;rafs.set(id,fn);return id;},cancelAnimationFrame(id){rafs.delete(id);},
    setInterval(fn,interval){const id=++sequence;timers.set(id,{fn,interval,next:now+interval});return id;},clearInterval(id){timers.delete(id);},
    ImageData:class{constructor(data,width,height){this.data=data;this.width=width;this.height=height;}},
    __r2fa2Publication:observePublication,
    getComputedStyle:()=>({opacity:'1'}),
    NativeSolarMaskPublication:Publication,NativeForegroundCapture:foreground,NativeSkyLifecycle:Lifecycle,ReferenceRenderClient:Client,
    NativeScintillationLayer:undefined,NativeScintillationDriver:undefined,
    // The controlled producer already supplies complete display fields. The
    // scientific mode replaces both adapters with the real numerical owners.
    requireNativeWorker(){},nativeAtmosphereFields:numerics.nativeAtmosphereFields??(()=>({})),nativeSkyPresentation:numerics.nativeSkyPresentation??(value=>value),
    physicalSkyState:numerics.physicalSkyState??(()=>({sun:{altDeg:30},moon:{altDeg:-10}})),
    renderNativeBackgroundPreview(current){
      if(numerics.preview){const value=numerics.preview(current);rememberGas(value.raster,value.job.observer.utcMs);if(value.raster.linear)gasTimes.set(value.raster.linear,value.job.observer.utcMs);return value;}
      const job=C.nativeJob(current,true),raster=render(job,current.weather);raster.linear=raster.skyBackgroundLinear;
      raster.physicalState={sun:{altDeg:30},moon:{altDeg:-10}};
      return {job,utcMs:current.utcMs,quality:'controlled-physics',raster};
    },
    joinNativeStarPreview(preview,background,sampled){
      const value=P.joinNativeStarPreview(preview,background,sampled);
      if(value.atmosphereRGBA)gasTimes.set(value.atmosphereRGBA,gasTimes.get(background)??preview.job.observer.utcMs);
      stellarTimes.set(value.raster.stellarLinear,sampled.diagnostics?.utcMs??preview.job.observer.utcMs);return value;
    },
    encodeNativeFrame(linear,exposure){const bytes=E.encodeNativeFrame(linear,exposure);if(gasTimes.has(linear))gasTimes.set(bytes,gasTimes.get(linear));return bytes;},
    ...(K.nativeBlendGasLinear?{nativeBlendGasLinear(from,fromExposure,to,toExposure,weight){const out=K.nativeBlendGasLinear(from,fromExposure,to,toExposure,weight);const a=gasTimes.get(from),b=gasTimes.get(to);if(Number.isFinite(a)&&Number.isFinite(b))gasTimes.set(out,weight===1?b:weight===0?a:Math.min(a,b));return out;}}:{}),
    ...(K.nativeBlendDisplayBytes?{nativeBlendDisplayBytes(from,to,weight){const out=K.nativeBlendDisplayBytes(from,to,weight);const a=gasTimes.get(from),b=gasTimes.get(to);if(Number.isFinite(a)&&Number.isFinite(b))gasTimes.set(out,weight===1?b:weight===0?a:Math.min(a,b));return out;}}:{}),
    ...bindings
  };
  windows.SalahNativeSkyHost={reconcileClouds:()=>({revision:1}),cloudsCurrent:()=>true,capture};
  windows.SalahStarBootstrap=numerics.catalogue??{render:stars};
  windows.SalahMoonDetail={clear(){},clearFor(){},compose(frame){lastShown=frame;}};
  vm.createContext(sandbox);
  for(const lane of lanes){
    const executable=observeSource(sources[lane],lane).replace(/^import[\s\S]*?from\s*['"][^'"]+['"]\s*;\s*\n/gm,'').replace(/^export\s+/gm,'');
    const start=lane==='preview'?'startNativeSkyPreview()':'startNativeSky({}, "", true)';
    vm.runInContext(`(()=>{${executable}\n${start};})()`,sandbox,{filename:sourceFiles[lane]});
  }
  observeGasCustody(windows.SalahSkyDisplay, gasTimes);
  const visible = lane => {
    const canvas=canvases.find(value=>laneOf(value)===lane&&!value.removed);
    return !!canvas&&canvas.style.visibility==='visible'&&(lane==='refined'?classes.has('real-sky-composed'):classes.has('real-sky-preview-ready')&&!classes.has('real-sky-composed'));
  };
  const shown = () => visible('refined')?'refined':visible('preview')?'preview':null;
  const rig = {
    root,modules:{C,K,E,T,P,L},sandbox,window:windows,state,classes,styles,canvases,commits,samples,stellarSamples,capture,visible,shown,
    get now(){return now;},get pendingCount(){return pending.length;},get workerCount(){return jobs.length;},
    inspect(lane='refined'){return (lane==='refined'?windows.SalahRealSky:windows.SalahSkyPreview)?.__testInspect()??null;},
    latest(lane=shown()){return commits.findLast(item=>item.owner===lane)??null;},
    retained(){return retained({preview:this.inspect('preview'),refined:this.inspect('refined'),display:windows.SalahSkyDisplay,workers:displayWorkers.filter(worker=>!worker.closed).map(worker=>worker.engine),lastShown});},
    ancestry(){return ancestry(this.inspect('refined')?.paintedFrame??lastShown);},
    async rejectWorkers(){for(const job of jobs.splice(0))job.reject(new Error('Controlled worker failure'));await flush();},
    async rejectDecodes(){for(const decode of pending.splice(0))decode.reject(new Error('Controlled decode failure'));await flush();},
    async resolveDecodes(){for(const decode of pending.splice(0))decode.resolve();await flush();},
    async pause(){state.paused=true;windows.SalahRealSky?.pausePresentation?.();windows.SalahSkyPreview?.pause?.();await flush();},
    async resume(){state.paused=false;state.presentationDeferred=true;if(windows.SalahSkyPreview?.resume)windows.SalahSkyPreview.resume();else windows.SalahSkyDisplay?.resume?.(capture(),now);await flush();state.presentationDeferred=false;windows.SalahRealSky?.request?.(true);windows.SalahSkyPreview?.present?.(now);await flush();},
    async step(ms=100,{present=true}={}){
      now+=ms;await flush();
      for(const job of jobs.filter(value=>value.due<=now)){jobs.splice(jobs.indexOf(job),1);await job.resolve();await flush();}
      for(const decode of pending.filter(value=>value.due<=now)){pending.splice(pending.indexOf(decode),1);decode.resolve();await flush();}
      for(const work of displayJobs.filter(value=>value.due<=now)){displayJobs.splice(displayJobs.indexOf(work),1);work.run();await flush();}
      for(const timer of timers.values())if(timer.next<=now){timer.next=now+timer.interval;timer.fn();await flush();}
      if(present){
        const callbacks=[...rafs.entries()];for(const [id] of callbacks)rafs.delete(id);
        for(const [,callback] of callbacks){callback(now);await flush();}
        windows.SalahSkyPreview?.present(now);await flush();
      }
      const owner=shown(),last=this.latest(owner);samples.push({t:now,owner,gas:last?.gas,frameAt:last?.t});
    },
    async run(until,each){while(now<until){each?.(this);await this.step(Math.min(100,until-now));}},
    async dispose(){windows.SalahRealSky?.dispose({previewHandoff:false});windows.SalahSkyPreview?.dispose();windows.SalahSkyDisplay?.dispose?.();for(const worker of displayWorkers)worker.terminate();pending.length=0;jobs.length=0;displayJobs.length=0;rafs.clear();timers.clear();lastShown=null;await flush();}
  };
  await flush();return rig;
}

module.exports={hostRig,productRoot,WEATHER,UTC,WIDTH,HEIGHT,RGB_BYTES,gasOf,starValue,moonTag,retained,ancestry,flush,observeGasCustody};
