// Whole inline runtime in a VM. DOM/canvas/network/clock boundaries are doubles;
// source functions (including render, atmosphere, paint and PBR) remain real.
// This proves call/state behavior, not browser compositing or texture beauty.
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');
const path = require('node:path');
const {nativeInlineRuntime,SetupError}=require('./native-inline-runtime.cjs');
const root = path.resolve(__dirname, '..');
const sha = bytes => crypto.createHash('sha256').update(bytes).digest('hex');

function makeElement(tag = 'div') {
  const props = new Map(), attrs = new Map(), classes = new Set();
  // DOMStringMap reflects the same data-* attributes used for independent native readback.
  const dataset=new Proxy(Object.create(null),{set(map,key,value){map[key]=String(value);return true;}});
  const dataKey=name=>name.slice(5).replace(/-([a-z])/g,(_,letter)=>letter.toUpperCase());
  const el = {
    tagName: tag, dataset, children: [], textContent: '', _html: '', width: 300, height: 300,
    style: {setProperty(k,v){props.set(k,String(v));}, getPropertyValue(k){return props.get(k)||'';}, removeProperty(k){props.delete(k);}},
    classList: {add(...s){s.forEach(v=>classes.add(v));}, remove(...s){s.forEach(v=>classes.delete(v));},
      contains(s){return classes.has(s);}, toggle(s,on){if(on)classes.add(s);else classes.delete(s);}},
    setAttribute(k,v){if(k.startsWith('data-'))dataset[dataKey(k)]=v;else attrs.set(k,String(v));},
    getAttribute(k){return k.startsWith('data-')?dataset[dataKey(k)]??null:attrs.get(k)??null;},
    removeAttribute(k){if(k.startsWith('data-'))delete dataset[dataKey(k)];else attrs.delete(k);}, replaceChildren(...nodes){this.innerHTML='';for(const node of nodes)this.appendChild(node);}, appendChild(c){this.children.push(c);return c;},
    addEventListener(){}, removeEventListener(){}, focus(){},
    getBoundingClientRect(){return {x:0,y:0,top:0,left:0,right:325,bottom:530,width:325,height:530};},
    getTotalLength(){return 295;}, getPointAtLength(x){return {x,y:104};}, getScreenCTM(){return {};},
    ownerSVGElement:{createSVGPoint(){return {x:0,y:0,matrixTransform(){return {x:this.x,y:this.y};}};}},
    querySelector(){return null;}, querySelectorAll(sel){return this.children.filter(c=>c.tagName===sel);},
    getContext(){return this.ctx;}, toDataURL(){this.exports=(this.exports||0)+1;return 'data:image/png;base64,VM_BOUNDARY';},
  };
  Object.defineProperty(el,'innerHTML',{get(){return this._html;},set(s){
    this._html=s; this.children=[];
    const childTag=s.includes('<circle')?'circle':s.includes('<g ')?'g':null;
    if(childTag) for(const m of s.matchAll(new RegExp('<'+childTag+'(?:\\s|>)','g'))) this.children.push(makeElement(childTag));
  }});
  el.ctx = {
    createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4),width:w,height:h};},
    getImageData(x,y,w,h){if(this.error)throw new Error('image-read-failure');return {data:this.data||new Uint8ClampedArray(w*h*4)};},
    putImageData(d){this.data=d.data;this.puts=(this.puts||0)+1;}, drawImage(){},
    clearRect(){},beginPath(){},arc(){},fill(){},createRadialGradient(){return {addColorStop(){}};},
    measureText(t){return {width:String(t).length*15};},
  };
  return el;
}

function prayerForDate(dateStr) {
  const match=/^(\d{2})-(\d{2})-(\d{4})$/.exec(dateStr);
  if(!match) throw new Error('fixture needs a captured DD-MM-YYYY request date');
  const [,day,month,year]=match;
  return {timings:{Fajr:day==='09'?'04:47':'04:46',Sunrise:'06:05',Dhuhr:'12:19',Asr:'15:48',Maghrib:'18:33',Sunset:'18:33',Isha:'20:03'},
    meta:{timezone:'Asia/Riyadh',method:{id:4,params:{Fajr:18.5,Isha:'90 min'}}},
    date:{gregorian:{date:dateStr,day:+day,month:{number:+month,en:'September'},year:+year},
      hijri:{day:+day+18,month:{number:3,en:'Rabi'},year:1448}}};
}

function load({sourcePath=path.join(root,'index.html'), source, debugMoon=false, extraHash='', hash, prayerMode='healthy', prayerFailures=0,
  initialStorage=[], seedScene=true}={}) {
  const html=source||fs.readFileSync(sourcePath,'utf8');
  const inline=nativeInlineRuntime(html);
  // Hold only the final entrypoint so pre-first-render and ordered fixtures are possible.
  const runtime=inline.replace(/\nboot\(\);\s*$/, '\n');
  if(runtime===inline)throw new SetupError('boot interception did not match actual entrypoint');
  const elements=new Map(), storage=new Map(initialStorage), warnings=[], rafs=[], frameOwners=new Map(), tasks=[], timers=new Map(), requests=[], timerEvents=[],images=[];
  const clock={now:0,wall:Date.parse('2026-09-08T19:00:00Z')}; let timerId=0,frameId=0,failures=prayerFailures;
  class FixtureDate extends Date {
    constructor(...args){super(...(args.length?args:[clock.wall]));}
    static now(){return clock.wall;}
  }
  const select=s=>{if(!elements.has(s))elements.set(s,makeElement(s==='.cloudcanvas'?'canvas':'div'));return elements.get(s);};
  const prayer=prayerForDate('08-09-2026');
  const documentListeners=new Map();
  const sandbox={URLSearchParams,URL,Intl,Math,Date:FixtureDate,Uint8ClampedArray,Float32Array,Float64Array,Promise,
    console:{warn(s){warnings.push(s);},log(){}}, navigator:{language:'en-US'},
    location:{hash:hash||'#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1&simTime=22:00&simMoon=0.5&simWax=1&simMoonAlt=20&simMoonH=42'+(debugMoon?'&debugMoon=1':'')+extraHash},
    performance:{now:()=>clock.now}, Image:class {constructor(){images.push(this);}set src(v){this._src=v;}},
    localStorage:{getItem(k){return storage.get(k)||null;},setItem(k,v){storage.set(k,String(v));},removeItem(k){storage.delete(k);}},
    document:{querySelector:select,getElementById:id=>select('#'+id),createElement:makeElement,
      querySelectorAll:s=>s==='.stars circle'?select('.stars').children:[],visibilityState:'visible',
      addEventListener(type,callback){
        if(!documentListeners.has(type))documentListeners.set(type,new Set());
        documentListeners.get(type).add(callback);
      },
      removeEventListener(type,callback){documentListeners.get(type)?.delete(callback);},
      dispatchEvent(event){
        for(const callback of [...(documentListeners.get(event.type)||[])])callback.call(this,event);
        return !event.defaultPrevented;
      },
      createRange(){let el;return {selectNodeContents(e){el=e;},getBoundingClientRect(){return el.getBoundingClientRect();}};},
      fonts:{ready:Promise.resolve(),addEventListener(){},check(){return true;} }},
    getComputedStyle(el){return {getPropertyValue:k=>el.style.getPropertyValue(k),opacity:el.style.opacity||'1',fontFamily:'sans-serif',animationName:'tw'};},
    requestAnimationFrame(fn){
      const id=++frameId,owned=()=>{if(!frameOwners.delete(id))return;fn(clock.now);};
      frameOwners.set(id,owned);rafs.push(owned);return id;
    },
    cancelAnimationFrame(id){const owned=frameOwners.get(id),i=rafs.indexOf(owned);frameOwners.delete(id);if(i>=0)rafs.splice(i,1);},
    MessageChannel:class {
      constructor(){
        let receiverClosed=false,senderClosed=false;
        this.port1={onmessage:null,close(){receiverClosed=true;}};
        this.port2={close(){senderClosed=true;},postMessage:data=>{
          if(!senderClosed)tasks.push(()=>{if(!receiverClosed)this.port1.onmessage?.({data});});
        }};
      }
    },
    setTimeout(fn,delay=0,...args){const id=++timerId;timers.set(id,{at:clock.now+Math.max(0,+delay||0),fn,args});return id;},
    clearTimeout(id){timers.delete(id);}, AbortController,
    fetch:async url=>{if(!String(url).includes('aladhan.com'))throw new Error('fixture denies network '+url);
      const dateStr=/\/timings\/(\d{2}-\d{2}-\d{4})(?:\?|$)/.exec(String(url))?.[1];
      requests.push({url:String(url),dateStr});
      if(prayerMode==='stall')return new Promise(()=>{});
      if(failures-->0)return {ok:false,status:500,json:async()=>({code:500,status:'ERROR'})};
      return {ok:true,status:200,json:async()=>({code:200,status:'OK',data:prayerForDate(dateStr)})};},
  };
  sandbox.window=sandbox; sandbox.matchMedia=()=>({matches:false});
  const ctx=vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(root,'config.js'),'utf8'),ctx,{filename:'config.js'});
  vm.runInContext(runtime,ctx,{filename:'index.html:inline'});
  const run=code=>vm.runInContext(code,ctx);
  ctx.__fixturePrayer=prayer;
  ctx.__fixtureNextPrayer=prayerForDate('09-09-2026');
  ctx.__fixtureWeatherCurrent={time:'2026-09-08T22:00',interval:900,weather_code:2,
    temperature_2m:24,apparent_temperature:24,relative_humidity_2m:55,dew_point_2m:15,
    wind_speed_10m:3,wind_direction_10m:225,wind_gusts_10m:5,precipitation:0,rain:0,showers:0,snowfall:0,
    is_day:1,cloud_cover:30,cloud_cover_low:0,cloud_cover_mid:8,cloud_cover_high:28,visibility:20000};
  if(seedScene) run("today=__fixturePrayer; tomorrow=__fixtureNextPrayer; lastDate='08-09-2026'; _simBase=Date.parse('2026-09-08T19:00:00Z'); _simTz=tz; _rafT0=0; TIMESCALE=0; weather=typeof admitWeatherRecord==='function'?admitWeatherRecord(__fixtureWeatherCurrent,{lat,lon,units:'c',zone:tz,retrievedAt:Date.now()}):{code:2,cloud:30,cloudLow:0,cloudMid:8,cloudHigh:28,precip:0,temp:24,feels:24,rh:55,dew:15,vis:20000,wind:3,windDir:225,gust:5,rain:0,showers:0,snow:0,isDay:1,units:'c',src:'synthetic-test'}; buildStars();");
  warnings.length=0;
  function advanceTimer(){
    const next=[...timers].sort((a,b)=>a[1].at-b[1].at||a[0]-b[0])[0]; if(!next)return false;
    const [id,timer]=next; timers.delete(id);
    const delta=Math.max(0,timer.at-clock.now);clock.now+=delta;clock.wall+=delta;
    timerEvents.push({id,at:clock.now});timer.fn(...timer.args);return true;
  }
  function advanceFrame(){const callback=rafs.shift();if(!callback)return false;callback();return true;}
  function advanceTask(){const callback=tasks.shift();if(!callback)return false;callback();return true;}
  // Every await has a finite host turn budget. Ready message/frame callbacks run
  // before jumping to a future timer; the actual two-frame/task boot boundary is
  // retained. Controlled frame delivery advances no claimed browser/wall time.
  async function complete(operation,{turns=64,driveTimers=true}={}){
    let settled=false,rejected=false,result,error;
    Promise.resolve(operation).then(v=>{settled=true;result=v;},e=>{settled=true;rejected=true;error=e;});
    for(let i=0;i<turns&&!settled;i++){
      await new Promise(resolve=>setImmediate(resolve));
      if(!settled&&!advanceTask()&&!advanceFrame()&&driveTimers)advanceTimer();
    }
    if(!settled)throw new Error('INCOMPLETE: fixture operation did not settle within '+turns+' owned turns');
    if(rejected)throw error;return result;
  }
  async function drain(turns=4){for(let i=0;i<turns;i++){await new Promise(resolve=>setImmediate(resolve));advanceTimer();}}
  return {run,ctx,elements,select,warnings,rafs,tasks,clock,storage,timers,requests,timerEvents,images,advanceTimer,advanceFrame,advanceTask,complete,drain,
    sourceHash:sha(Buffer.from(html)),runtimeHash:sha(Buffer.from(runtime)),sourcePath};
}

function syntheticDisc(bright=false) {
  const width=300,height=300,radius=144,data=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const r=Math.hypot(x-width/2,y-height/2),i=(y*width+x)*4;
    if(r<=radius){data[i]=data[i+1]=data[i+2]=(bright||r<100)?255:0;data[i+3]=255;}
  }
  return {width,height,radius,data};
}
module.exports={load,makeElement,prayerForDate,syntheticDisc,sha,root};
