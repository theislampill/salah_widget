'use strict';
// R002F-A2 (amendment to R002F, issue 96) native transition recipe:
//   node tools/qa/run_r002f_a2_transition.cjs <playwright package> <tree> <out dir> [engines] [scenarios] [frames dir]
// Derived from the R002F continuity recipe (carried on its own evidence branch 4a66c39d, not in this candidate): same
// server, stubs, mocked running clock and 325x530 DPR 1 Asia/Riyadh context, extended to TIME-SYNCHRONISED frame sequences of the weather withdrawal/re-admission TRANSITION.
// EVERY non-loopback request is route-stubbed: Aladhan from tests/r0002-ordinary.json, Open-Meteo by the upstream rule
// current.time = floor(server now - lag, 15 min) with the scenario's condition before/after the boundary B (or HTTP 503
// inside a failure window), RainViewer an empty manifest; anything else is aborted. No provider is contacted.
// The mocked clock is RUNNING: each sample advances it by STEP ms (runFor; default 100) and the loop is paced so that
// at least STEP ms of wall time also elapses per sample (CSS animation runs on wall time and cannot be mocked); the
// achieved wall/mocked ratio is recorded per run so a reader can see how far any wall-clock CSS fade was compressed.
// Per sample: whole-card PNG (from B - PRE), and the FACTUAL timeline: #wt text, #wi text + aria-label, the
// #weather-information text, data-fx/precip/lightning (authority tokens), data-wxp/wxprecip (presented class),
// qaState().wxTruth {activePrecip, displayCondition, conditionState}, selectedWeather() presence, the presentation
// diagnostic (weight/progress) when the tree has one, cloud-canvas painted pixels and alpha mass, and computed --g1 /
// --accent. Image metrics (per-frame luminance/tint steps) are derived from the PNGs by
// tools/qa/r002f_a2_metrics.py. Never uses qaState().clouds.hash. Stubbed provider: not a live-provider measurement.
// Env: R2FA2_B_UTC (boundary, default 2026-09-07T09:15:00Z), R2FA2_STEP (ms), R2FA2_PRE, R2FA2_POST (ms), R2FA2_DET=1
// (deterministic identity capture), R2FA2_INDEX/R2FA2_VARIANT (an evaluation variant of the served page, never committed).
const fs=require('fs'),path=require('path'),http=require('http');
const opticsObserver=require('./optics-sidecar-early-v5.cjs');
const OPTICS=process.env.A2_OPTICS_SIDECARS==='1';
const [pwDir,treeArg,outArg,engArg,scnArg,framesArg]=process.argv.slice(2);
if(!pwDir||!treeArg||!outArg) throw Error('usage: run_r002f_a2_transition.cjs <playwright> <tree> <out> [engines] [scenarios] [frames dir]');
const pw=require(pwDir), root=path.resolve(treeArg), out=path.resolve(outArg), engines=(engArg||'chromium,firefox,webkit').split(',');
const webkitExecutable=process.env.R2FA2_WEBKIT_EXECUTABLE;
if(engines.includes('webkit')){
  if(!webkitExecutable||!path.isAbsolute(webkitExecutable))throw Error('R2FA2_WEBKIT_EXECUTABLE must name an absolute executable file');
  if(!fs.statSync(webkitExecutable).isFile())throw Error('R2FA2_WEBKIT_EXECUTABLE must name a regular file');
  fs.accessSync(webkitExecutable,fs.constants.X_OK);
}
const framesDir=path.resolve(framesArg||path.join(out,'frames')); fs.mkdirSync(out,{recursive:true}); fs.mkdirSync(framesDir,{recursive:true});
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.bin':'application/octet-stream','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg'};
// R2FA2_INDEX=<file> serves that file as /index.html (an evaluation variant of the same tree's generated page).
const srv=http.createServer((q,s)=>{const u=decodeURIComponent(new URL(q.url,'http://x').pathname);const p=u==='/index.html'&&process.env.R2FA2_INDEX?path.resolve(process.env.R2FA2_INDEX):path.join(root,u);
  if(process.env.R2FA2_INDEX&&u==='/index.html'){s.writeHead(200,{'content-type':'text/html'});return fs.createReadStream(p).pipe(s);}
  if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){s.writeHead(404);return s.end();}
  s.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(s);});
const rec=JSON.parse(fs.readFileSync(path.join(__dirname,'historical-prayer-fixture.json'),'utf8'));
const B=Date.parse(process.env.R2FA2_B_UTC||'2026-09-07T09:15:00Z'), TAG=process.env.R2FA2_B_UTC?'-B'+process.env.R2FA2_B_UTC.slice(11,16).replace(':',''):'-B0915';
const STEP=+(process.env.R2FA2_STEP||100), PRE=+(process.env.R2FA2_PRE||1500), DET=process.env.R2FA2_DET==='1'; const WARM=process.env.R2FA2_WARM==='1';
const iso=ms=>new Date(ms+3*3600000).toISOString().slice(0,16);
const RAIN={code:63,precip:2,cloud:95,low:92,mid:90,high:60,vis:10000}, CLEAR={code:0,precip:0,cloud:0,low:0,mid:0,high:0,vis:24000},
  OVER={code:3,precip:0,cloud:100,low:100,mid:95,high:70,vis:14000}, PART={code:2,precip:0,cloud:50,low:30,mid:45,high:35,vis:20000},
  STORM={code:95,precip:5,cloud:100,low:98,mid:96,high:80,vis:6000};
// before/after = provider condition before/after B; lag = provider publication lag; fail = [from,to] ms after B answering 503;
// hide = [from,to] ms (document hidden); reduced = OS reduced motion; loadAt = page load relative to B; post = window after B.
const SCN={
  'late-equal-rain':{before:RAIN,after:RAIN,delay:1800,post:8000},
  'late-equal-after-cutoff':{before:RAIN,after:RAIN,delay:2630,post:8000},
  'late-equal-after-cutoff-reduced':{before:RAIN,after:RAIN,delay:2630,reduced:true,post:8000},
  'late-equal-rain-reduced':{before:RAIN,after:RAIN,delay:1800,reduced:true,post:8000},
  'late-reduced-rain-to-clear':{before:RAIN,after:CLEAR,delay:1200,reduced:true,post:8000},
  'late-rain-to-overcast':{before:RAIN,after:OVER,delay:1200,post:8000},
  'shortened-rain-to-clear':{before:RAIN,after:CLEAR,delay:1200,post:8000},
  'pending-past-deadline':{before:RAIN,after:CLEAR,delay:2800,post:8000},
  'renew-rain':{before:RAIN,after:RAIN,post:6000},'renew-overcast':{before:OVER,after:OVER,post:6000},'renew-partly':{before:PART,after:PART,post:6000},
  'renew-clear':{before:CLEAR,after:CLEAR,post:6000},'renew-storm':{before:STORM,after:STORM,post:6000},
  'clear-to-overcast':{before:CLEAR,after:OVER,post:8000},'rain-to-clear':{before:RAIN,after:CLEAR,post:8000},'overcast-to-rain':{before:OVER,after:STORM,post:8000},
  'late-rain':{before:RAIN,after:RAIN,lag:5000,post:30000},'fail-rain':{before:RAIN,after:RAIN,fail:[0,40000],post:30000},
  'hidden-rain':{before:RAIN,after:RAIN,hide:[-500,6000],post:9000},
  // A page load 20 s before B: its request opens the 60 s retry spacing, so the boundary renewal waits for it (gap ~40 s).
  'cooldown-rain':{before:RAIN,after:RAIN,loadAt:-20000,post:50000},'reduced-rain':{before:RAIN,after:RAIN,reduced:true,post:6000},
  // A slow provider: every reply after B arrives DELAY mocked ms after its request (renewal at B+3 s -> reply ~B+6.2 s,
  // i.e. mid-exit with the 5 s bound): the late-reply retarget case.
  'slow-rain':{before:RAIN,after:RAIN,delay:3200,post:12000},'slow-rain-to-clear':{before:RAIN,after:CLEAR,delay:3200,post:12000},
  'renew-overcast-long':{before:OVER,after:OVER,post:12000},'reduced-rain-to-clear':{before:RAIN,after:CLEAR,reduced:true,post:8000},
  'warm-renew-rain':{before:RAIN,after:RAIN,loadAt:-75000,post:12000},'warm-renew-overcast':{before:OVER,after:OVER,loadAt:-75000,post:12000},
  'warm-clear-to-overcast':{before:CLEAR,after:OVER,loadAt:-75000,post:12000},'warm-late-rain':{before:RAIN,after:RAIN,lag:5000,loadAt:-75000,post:26000},
  'warm-fail-rain':{before:RAIN,after:RAIN,fail:[0,40000],loadAt:-75000,post:12000},'warm-rain-to-clear':{before:RAIN,after:CLEAR,loadAt:-75000,post:12000},
  'fail-rain-recover':{before:RAIN,after:RAIN,fail:[0,40000],post:70000},
  // Steady scenes (no boundary inside the window): deterministic same-time frames for main-versus-candidate identity.
  'steady-rain':{before:RAIN,after:RAIN,post:-100},'steady-partly':{before:PART,after:PART,post:-100},'steady-overcast':{before:OVER,after:OVER,post:-100},
  'steady-clear':{before:CLEAR,after:CLEAR,post:-100},'steady-storm':{before:STORM,after:STORM,post:-100},
};
const assetHashes=Object.fromEntries(['index.html', 'real-sky/native-sky.js','moon/moon-host.js','real-sky/native-sky.css'].map(f=>[f,require('crypto').createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex')]));
const scenarios=(scnArg||'renew-rain').split(',');
const opticsSourceContract=OPTICS?opticsObserver.bindSource(root,process.env.R2FA2_INDEX):null;
const readEarlyScrim=()=>{
  const card=document.querySelector('.c'),scrim=card?.querySelector('.scrim'),preview=window.SalahSkyPreview?.state;
  if(!scrim)return {missing:true,now:Date.now(),mono:performance.now()};
  const style=getComputedStyle(scrim),rect=scrim.getBoundingClientRect();
  return {now:Date.now(),mono:performance.now(),opacity:style.opacity,target:style.getPropertyValue('--weather-scrim-target'),
    projected:card.classList.contains('a2-scrim-projected'),authored:card.style.getPropertyValue('--a2-scrim-opacity'),
    geometry:{x:rect.x,y:rect.y,width:rect.width,height:rect.height},
    transition:{property:style.transitionProperty,duration:style.transitionDuration,delay:style.transitionDelay,timing:style.transitionTimingFunction},
    animations:scrim.getAnimations().map(a=>({type:a.constructor.name,transitionProperty:a.transitionProperty??null,
      playState:a.playState,currentTime:a.currentTime,startTime:a.startTime,playbackRate:a.playbackRate,
      progress:a.effect?.getComputedTiming().progress??null,duration:a.effect?.getComputedTiming().duration??null})),
    preview:{draws:preview?.draws??null,publication:preview?.publication??null,retained:preview?.retained??null,
      blend:preview?.blend??null,utcMs:preview?.utcMs??null}};
};
const LOOK=`(()=>{const c=document.querySelector('.c'),cv=document.querySelector('.cloudcanvas');let painted=0,mass=0,sx=0,sy=0;
  try{const d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;for(let i=3;i<d.length;i+=4){if(d[i]){painted++;mass+=d[i];const k=(i-3)>>2;sx+=(k%cv.width)*d[i];sy+=Math.floor(k/cv.width)*d[i];}}}catch(e){painted=-1;}
  let wx=null,pres=null;try{const q=window.qaState();wx={activePrecip:q.wxTruth.activePrecip,displayCondition:q.wxTruth.displayCondition,conditionState:q.wxTruth.conditionState};pres=q.weatherPresentation||null;}catch(e){wx={error:String(e)};}
  const cs=getComputedStyle(c),wi=document.querySelector('#wi'),info=document.querySelector('#weather-information');
  return {now:Date.now(),sel:!!selectedWeather(),step:weather&&weather.currentValidAt,wt:document.querySelector('#wt').textContent,wi:wi.textContent,wiAria:wi.getAttribute('aria-label'),
    info:info?info.textContent:null,fx:c.dataset.fx,precip:c.dataset.precip,lightning:c.dataset.lightning,wxp:c.dataset.wxp??null,wxprecip:c.dataset.wxprecip??null,wxTruth:wx,pres,
    selectedReceiptAt:selectedWeather()?.retrievedAt??null,layerDifference:window.__r2fa2LayerRead(),
    decorativePalette:(()=>{const style=getComputedStyle(c);const text=document.querySelector('.foc .nt');
     const row=document.querySelector('.p.on'),rowStyle=row&&getComputedStyle(row);
     const focus=document.querySelector('.buckle.interactive'),focusStyle=focus&&getComputedStyle(focus);
     return {computed:style.getPropertyValue('--decoration-accent').trim(),effectiveColor:text?getComputedStyle(text).color:null,
       optional:c.style.getPropertyValue('--a2-decor-accent').trim(),native:style.getPropertyValue('--accent').trim(),
       neutral:c.classList.contains('a2-neutral-palette'),appearance:c.dataset.appearance,
       nextRow:rowStyle?{background:rowStyle.backgroundImage,color:rowStyle.color,border:rowStyle.borderColor}:null,
       focusOutline:focusStyle?{color:focusStyle.outlineColor,style:focusStyle.outlineStyle,width:focusStyle.outlineWidth}:null};})(),

    prayerTransitionControl:(()=>{const row=klass=>document.querySelector('.p.'+klass+' b')?.textContent??null;
     const focus=document.querySelector('.buckle.interactive');
     return {current:row('now'),next:row('on'),settingsFocused:!!focus&&document.activeElement===focus,
       currentWeatherParty:document.querySelector('#wi')?.getAttribute('aria-label')??null};})(),

    scrim:(()=>{const n=document.querySelector('.scrim');const v=getComputedStyle(n);
     return {opacity:v.opacity,ordinaryTarget:v.getPropertyValue('--weather-scrim-target'),
      projected:c.classList.contains('a2-scrim-projected'),authored:c.style.getPropertyValue('--a2-scrim-opacity')};})(),

    painted,mass,cx:mass?sx/mass:null,cy:mass?sy/mass:null,g1:cs.getPropertyValue('--g1').trim(),accent:cs.getPropertyValue('--accent').trim(),rainOp:c.style.getPropertyValue('--rain-op'),
    qaClouds:(()=>{try{const q=window.qaState();return {authority:q.clouds.authority??null,ready:q.clouds.ready,low:q.clouds.low,presented:q.clouds.presented??null,stars:q.stars.authority??null};}catch(e){return null;}})(),
    starOps:[...document.querySelectorAll('.stars circle')].filter(e=>e.style.display!=='none').slice(0,40).map(e=>+getComputedStyle(e).opacity),
    sunpulse:cs.getPropertyValue('--sunpulse').trim(),mrad:cs.getPropertyValue('--mrad').trim(),airDrift:(()=>{try{return window.qaState().sky.airDrift;}catch(e){return null;}})(),
    badge:document.querySelector('.real-sky-status')?.textContent??null,exposed:(window.__r2exp||[]).splice(0),
    rs:(()=>{try{const s=window.realSkyState?.();if(!s)return null;const l=s.lifecycle||{};return {status:s.status,renders:s.renders,requests:l.requests,accepted:l.accepted,superseded:l.superseded,rejected:l.rejected,invalidations:l.invalidations,pending:l.pending,avail:l.availability?.reason??null,execMs:l.availability?.executionMs??null,errors:s.errors??[],reason:s.reason??null};}catch(e){return null;}})(),
    key:cloudSceneIdentity(),seed:_cloudFieldSeed,population:_cloudMotion.population,hidden:document.visibilityState,webfonts:document.documentElement.classList.contains('webfonts'),footer:(()=>{const e=document.querySelector('.d');if(!e)return null;const s=getComputedStyle(e);return {font:s.fontFamily.slice(0,40),color:s.color,op:s.opacity,filter:s.filter};})(),cls:c.className,
    sky:(()=>{const r=document.querySelector('.real-sky-canvas'),p=document.querySelector('.real-sky-preview');let st=null,ps=null;try{st=window.realSkyState?.()?.status??null;}catch(e){}let pd=null,pw=null,pm=null,held=null,utc=null,age=null,reason=null,blend=null,optical=null;try{const q=window.SalahSkyPreview?.state;ps=q?.status??null;pd=q?.draws??null;pw=q?.native?.weatherSource??null;pm=(q?.deadlineMisses||[]).length;held=q?.retained??null;utc=q?.utcMs??null;age=q?.publication?.ageMs??null;reason=q?.deadlineMisses?.at(-1)?.reason??null;blend=q?.blend??null;
     const o=q?.composition?.opticalCloud;
     if(o){const columns=Array.from(o.columnAlpha);
        optical={weight:o.weight,columns,rawReceipt:q.composition.cloudAuthority,draw:q.draws,at:q.publication?.at,
          withheld:document.querySelectorAll('.wfx .drop[data-a2-optical-rain-hidden]').length};
     }}catch(e){}
      return {refined:r?r.style.visibility||'':null,preview:p?p.style.visibility||'':null,composed:c.classList.contains('real-sky-composed'),previewReady:c.classList.contains('real-sky-preview-ready'),status:st,previewStatus:ps,draws:pd,weatherSource:pw,misses:pm,previewHeld:held,previewUtcMs:utc,previewAgeMs:age,previewLastMiss:reason,previewBlend:blend,opticalCloud:optical};})()};})()`;
async function run(engine,base,sc){
  const S=SCN[sc]; if(!S) throw Error('unknown scenario '+sc); const T0=S.loadAt!=null?B+S.loadAt-1000:B-66000, post=+(process.env.R2FA2_POST||S.post);
  const b=await pw[engine].launch({headless:true,...(engine==='webkit'?{executablePath:webkitExecutable}:{})}); try { const c=await b.newContext({viewport:{width:325,height:530},deviceScaleFactor:1,serviceWorkers:"block",timezoneId:'Asia/Riyadh',reducedMotion:S.reduced?'reduce':'no-preference'});
  let pageNow=T0, page=null; const requests=[], net={loopback:0,fulfilled:0,aborted:0,allowedNonLoopback:0,allowedLocalBlob:0,hosts:{},continuedRequests:[],abortedRequests:[],policy:'Only exact loopback HTTP origin continues; optional blob URLs must have that exact origin; all providers synthetic; socket egress not measured'};
  // Network isolation (binding): the catch-all route is installed BEFORE any page exists and is never removed or narrowed;
  // only the loopback base continues; provider hosts are fulfilled from fixtures; everything else is aborted.
  const allowLocalBlob=process.env.A2_LOCAL_BLOB==='1';
  const pageClock=async()=>{ try{ return await page.evaluate(()=>Date.now()); }catch(e){ return pageNow; } };
  await c.route('**/*',async r=>{const u=r.request().url(); let host='';try{host=new URL(u).hostname;}catch(e){}
    const parsed=new URL(u);
    if(parsed.origin===base&&(host==='127.0.0.1'||(allowLocalBlob&&parsed.protocol==='blob:'))){
      if(parsed.protocol==='blob:')net.allowedLocalBlob++;else net.loopback++;
      net.continuedRequests.push({url:u,method:r.request().method(),kind:parsed.protocol==='blob:'?'same-origin-local-blob':'loopback-http'});return r.continue();}
    net.hosts[host]=(net.hosts[host]||0)+1;
    const json=body=>(net.fulfilled++,r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)}));
    if(host==='api.aladhan.com'){const m=/timings\/(\d\d-\d\d-\d{4})/.exec(u);const x=JSON.parse(JSON.stringify(rec));x.meta.timezone='Asia/Riyadh';if(m)x.date.gregorian.date=m[1];return json({code:200,status:'OK',data:x});}
    if(host==='api.open-meteo.com'){let now=await pageClock();requests.push(now-B);
      if(S.delay&&now-B>=0){ const due=now+S.delay; while((now=await pageClock())<due) await new Promise(r=>setTimeout(r,15)); }
      if(S.fail&&now-B>=S.fail[0]&&now-B<S.fail[1]) return (net.fulfilled++,r.fulfill({status:503,contentType:'text/plain',headers:{'access-control-allow-origin':'*'},body:'stub outage'}));
      const q=Math.floor((now-(S.lag||0))/900000)*900000,hr=q-q%3600000,W=q>=B?S.after:S.before;
      return json({timezone:'Asia/Riyadh',elevation:600,current:{time:iso(q),interval:900,weather_code:W.code,temperature_2m:24,apparent_temperature:26,relative_humidity_2m:80,
        dew_point_2m:18,wind_speed_10m:6,wind_direction_10m:225,wind_gusts_10m:9,cloud_cover:W.cloud,cloud_cover_low:W.low,cloud_cover_mid:W.mid,cloud_cover_high:W.high,precipitation:W.precip,rain:W.precip,showers:0,snowfall:0,is_day:1,visibility:W.vis},
        hourly:{time:[iso(hr),iso(hr+3600000),iso(hr+7200000)],temperature_2m:[24,24,24],weather_code:[W.code,W.code,W.code],cloud_cover:[W.cloud,W.cloud,W.cloud],precipitation:[W.precip,W.precip,W.precip]}});}
    if(host==='api.rainviewer.com') return json({radar:{past:[]}});
    net.aborted++;if(net.abortedRequests.length<200)net.abortedRequests.push(u);return r.abort();});
  const p=await c.newPage(); page=p; const errors=[]; p.on('pageerror',e=>errors.push(String(e)));
  if(OPTICS)await p.addInitScript(opticsObserver.installOpticsObserver,{B,contract:opticsSourceContract,indexURL:base+'/index.html'});
  // Passive diagnostic: retain a reference to the already-written numerical plane
  // during the window, then measure differences after the mocked step is complete.
  await p.addInitScript(B=>{
    const write=CanvasRenderingContext2D.prototype.putImageData;
    let whole=null, previous=null, writes=0;
    const bands=[[0,166],[166,330],[330,530]];
    CanvasRenderingContext2D.prototype.putImageData=function(image,x,y,...rest){
      const result=write.call(this,image,x,y,...rest);
      const relative=Date.now()-B;
      if((relative<=200||(relative>=2800&&relative<=7600))&&x===0&&y===0&&image.width===325&&
         this.canvas.classList.contains('real-sky-preview')){
        if(image.height===530)whole=image.data;
        writes++;
      }
      return result;
    };
    function diff(a,b){
      if(!a||!b)return null;
      return bands.map(([from,to])=>{
        let sum=0;
        for(let i=325*from*4;i<325*to*4;i+=4){
          sum+=Math.abs(.2126*(a[i]-b[i])+.7152*(a[i+1]-b[i+1])+.0722*(a[i+2]-b[i+2]));
        }
        return sum/(325*(to-from));
      });
    }
    window.__r2fa2LayerRead=()=>{
      const relative=Date.now()-B;
      if(![100,200].includes(relative)&&(relative<3000||relative>7500))return null;
      const preview=document.querySelector('.real-sky-preview');
      if(!whole||!preview||preview.style.visibility!=='visible')return null;
      const composed=preview.getContext('2d').getImageData(0,0,325,530).data;
      const row={writes,backgroundBands:diff(whole,previous?.whole),
        previewWithForegroundBands:diff(composed,previous?.composed)};
      // Early diagnostic: two extra readbacks at100/200; later existing reads remain unchanged.
      window.__a2OpticsSample?.({whole,composed,preview});
      previous={whole,composed}; writes=0;
      return row;
    };
  },B);
  if(process.env.A2_CLOUD_RECEIPT_TRACE==='1')await p.addInitScript(B=>{
    const proto=CanvasRenderingContext2D.prototype;
    const clear=proto.clearRect,draw=proto.drawImage,fill=proto.fill,write=proto.putImageData;
    const tracked=new WeakMap(),rows=[];
    const time=()=>Date.now()-B;
    const active=()=>time()>=3400&&time()<=7500;
    const owner=()=>typeof cloudPublicationReceipt==='function'?cloudPublicationReceipt():null;
    const ids=new Map();
    const record=(action,details={})=>{
      const receipt=owner();
      const cover=typeof cloudState==='undefined'?null:[cloudState.covLow,cloudState.covMid,cloudState.covHigh];
      const windowForCloud=typeof _a2CloudWindow==='undefined'?null:_a2CloudWindow;
      const decay=windowForCloud?.decay;
      const clock=performance.now();
      const expectedPendingCover=decay?.fromPending&&clock<windowForCloud.deadline?
        decay.cover.map(cover=>cover*Math.max(0,(windowForCloud.deadline-clock)/(windowForCloud.deadline-decay.start))):null;
      details={...details,cover,expectedPendingCover,cutoff:windowForCloud?.deadline??null};
      if(receipt&&!ids.has(receipt))ids.set(receipt,ids.size+1);
      rows.push({time:time(),mono:performance.now(),action,receipt:receipt?{id:ids.get(receipt),state:receipt.state,reason:receipt.reason}:null,
        trace:(new Error()).stack?.split('\n').slice(2,7),...details});
    };
    proto.clearRect=function(...args){
      const inspect=active()&&this.canvas.classList.contains('cloudcanvas');
      const output=clear.apply(this,args);
      if(inspect){tracked.set(this.canvas,{fills:0});record('native-cloud-canvas-clear');}
      return output;
    };
    proto.fill=function(...args){
      const output=fill.apply(this,args),track=tracked.get(this.canvas);
      if(track&&active()&&++track.fills===1)record('native-cloud-first-fill');
      return output;
    };
    proto.drawImage=function(image,...args){
      const output=draw.call(this,image,...args);
      if(active()&&image?.classList?.contains('cloudcanvas'))
        record('foreground-captured-native-cloud',{fills:tracked.get(image)?.fills??null});
      return output;
    };
    proto.putImageData=function(image,...args){
      const output=write.call(this,image,...args);
      if(active()&&this.canvas.classList.contains('real-sky-preview'))
        record(image.height===530?'numerical-preview-commit':'composed-foreground-commit',{rows:image.height});
      return output;
    };
    const style=CSSStyleDeclaration.prototype.setProperty, attr=Element.prototype.setAttribute;
    CSSStyleDeclaration.prototype.setProperty=function(name,value,...rest){
      const result=style.call(this,name,value,...rest);
      if(active()&&['--accent','--rain-op','--native-sun-cloud-mask'].includes(name))
        record('style-write',{name,value});
      return result;
    };
    Element.prototype.setAttribute=function(name,value){
      const result=attr.call(this,name,value);
      if(active()&&name==='opacity'&&(this.localName==='image'||this.localName==='rect')&&this.parentElement?.localName==='mask')
        record('solar-mask-tile-write',{tile:this.localName,visible:value,tag:this.parentElement.id});
      return result;
    };
    window.__r2fa2DrainCloudTrace=()=>rows.splice(0);
  },B);
  await p.addInitScript(B=>{
    const events=[];
    window.__a2WeatherReturnTrace=(label,details)=>{
      const t=Date.now()-B;
      if(t>=3400&&t<=7500&&events.length<300)
        events.push({label,t,mono:performance.now(),...details});
    };
    window.__a2ReadWeatherReturnTrace=()=>events;
  },B);
  if(process.env.A2_FAIL_RENDER_ONCE==='1')await p.addInitScript(B=>{
    const OriginalWorker=window.Worker,cells=[];
    window.__a2RenderFailureEvents=cells;
    window.Worker=class WatchedWorker extends OriginalWorker{
      postMessage(message,...rest){
        const at=Date.now()-B;
        const selected=typeof selectedWeather==='function'?selectedWeather():null;
        // Native atmospheric render RPC uses a serial id and the reference job.
        // Do not intercept boot, other workers, pre-admission or duplicate work.
        if(!cells.length&&message?.kind==='render'&&message.job?.native&&message.id!=null&&
            at>=4800&&at<=5050&&selected?.retrievedAt>=B+4800){
          const marker={kind:'error',id:message.id,error:'A2 contained current-sky render RPC failure'};
          cells.push({at,serial:message.id,recordAt:selected.retrievedAt-B,jobScene:message.job.native.sceneIdentity??null,
            deliveredAt:null});
          queueMicrotask(()=>{
            cells[0].deliveredAt=Date.now()-B;
            this.dispatchEvent(new MessageEvent('message',{data:marker}));
          });
          return;
        }
        return super.postMessage(message,...rest);
      }
    };
  },B);
  // Visibility control for the hidden case: the widget reads document.visibilityState and listens for visibilitychange.
  await p.addInitScript(()=>{let hidden=false;Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>hidden?'hidden':'visible'});
    Object.defineProperty(document,'hidden',{configurable:true,get:()=>hidden});window.__r2fa1Hide=h=>{hidden=h;document.dispatchEvent(new Event('visibilitychange'));};});
  // State-based base-sky exposure detector (the startup advisory's condition, observation only): after the first preview
  // publication, a rendering opportunity at which neither the preview nor the refined canvas is presented shows the
  // plain CSS base sky. Records the page clock (ms) of each such rAF; drained by every sample.
  await p.addInitScript(()=>{window.__r2exp=[];let ready=false;const tick=()=>{try{const c=document.querySelector('.c');if(c){
      if(c.classList.contains('real-sky-preview-ready'))ready=true;
      if(ready&&!document.hidden){const pv=document.querySelector('.real-sky-preview'),rc=document.querySelector('.real-sky-canvas');
        const shown=(c.classList.contains('real-sky-preview-ready')&&pv&&pv.style.visibility!=='hidden')||(c.classList.contains('real-sky-composed')&&rc&&rc.style.visibility==='visible');
        if(!shown&&window.__r2exp.length<500)window.__r2exp.push(Date.now());}}}catch(e){}requestAnimationFrame(tick);};requestAnimationFrame(tick);});
  // R2FA2_SCREENCAST=1 (Chromium): composited frames (CDP screencast, damage-driven, JPEG) saved while the page clock is
  // inside R2FA2_SCWIN=<from>,<to> ms relative to B, or during page load until weather is first selected + 3 s.
  let cdp=null,scDir=null,scN=0,scLoad=true,scLoadEnd=null;const scWin=(process.env.R2FA2_SCWIN||'').split(',').map(Number);
  if(process.env.R2FA2_SCREENCAST==='1'&&engine==='chromium'){ cdp=await c.newCDPSession(p); scDir=path.join(framesDir,'sc-'+engine+'-'+path.basename(root)+(process.env.R2FA2_VARIANT?'-'+process.env.R2FA2_VARIANT:'')+'-'+sc+TAG); fs.mkdirSync(scDir,{recursive:true});
    cdp.on('Page.screencastFrame',async f=>{ try{ await cdp.send('Page.screencastFrameAck',{sessionId:f.sessionId}); }catch(e){}
      const rel=pageNow-B, keep=(scLoad&&(scLoadEnd===null||pageNow<scLoadEnd))||(scWin.length===2&&rel>=scWin[0]&&rel<=scWin[1]);
      if(keep&&scN<3000){ fs.writeFileSync(path.join(scDir,String(scN++).padStart(5,'0')+'_'+(scLoad?'L':'W')+'_'+rel+'.jpg'),Buffer.from(f.data,'base64')); } });
    await cdp.send('Page.startScreencast',{format:'jpeg',quality:92,everyNthFrame:1}); }
  await p.clock.install({time:new Date(T0)}); await p.clock.pauseAt(new Date(T0+1000));
  await p.goto(base+'/index.html#lat=24.47&lon=39.61&label=Madinah&method=4&seed=1&tz=Asia%2FRiyadh&qa=1'+(process.env.R2FA2_TRIAL==='1'?'&a2=1':'')+(process.env.A2_CONTROL_PRAYER_REVISION==='1'?'&preferLocal=1':''));
  const step=async ms=>{await p.clock.runFor(ms);pageNow=await p.evaluate(()=>Date.now());};
  for(let i=0;i<80&&!(await p.evaluate(()=>{try{return window.eval('_loopStarted&&!!selectedWeather()&&(_cloudReady||cloudState.tgtLow+cloudState.tgtMid+cloudState.tgtHigh<0.05)')}catch(e){return false}}));i++) await step(250);
  pageNow=await p.evaluate(()=>Date.now());
  const loadExposed=await p.evaluate(()=>window.__r2exp.splice(0));   // exposures during load, through the first admission
  if(cdp){ scLoadEnd=pageNow+3000; while(pageNow<scLoadEnd){ const w0=Date.now(); await step(100); const sp=Date.now()-w0; if(sp<100) await new Promise(r=>setTimeout(r,100-sp)); } loadExposed.push(...await p.evaluate(()=>window.__r2exp.splice(0))); }
  scLoad=false;
  const startAt=B-PRE-4000;
  // R2FA2_WARM=1 (refined-sky cost runs): never jump; run real-time (wall-paced 250 ms steps) up to the window so the
  // refined worker can publish a current frame before B. Otherwise jump (no frames), then run 4 s of real frames.
  if(WARM){ while(pageNow<startAt){ const w0=Date.now(); await step(Math.min(250,startAt-pageNow)); const sp=Date.now()-w0; if(sp<250) await new Promise(r=>setTimeout(r,250-sp)); } }
  else { if(pageNow<startAt-4000){ await p.clock.fastForward(startAt-4000-pageNow); } pageNow=await p.evaluate(()=>Date.now()); if(pageNow<startAt) await step(startAt-pageNow); }
  const VAR=process.env.R2FA2_VARIANT?'-'+process.env.R2FA2_VARIANT:'';
  const tag=`${engine}-${path.basename(root)}${VAR}-${sc}${TAG}`, fd=path.join(framesDir,tag); fs.mkdirSync(fd,{recursive:true});
  const addPrayerRevision=process.env.A2_CONTROL_PRAYER_REVISION==='1';
  let prayerRevision=null,contrastSwitch=null;
  const samples=[]; let n=0, hiddenNow=false; const wall0=Date.now(); let mock0=null;
  while(pageNow<B+post){
    const w0=Date.now(); const st=(pageNow-B>6000&&post>9000)?Math.max(STEP,250):STEP;
    // Visibility changes BEFORE the step, so a sample after resume follows at least one real (mocked) frame, as a
    // browser runs its rAF callbacks before it composites the first visible frame.
    if(S.hide){ const rel=pageNow+st-B,want=rel>=S.hide[0]&&rel<S.hide[1]; if(want!==hiddenNow){ hiddenNow=want; await p.evaluate(h=>window.__r2fa1Hide(h),want); } }
    await step(st);
    if(mock0===null) mock0=pageNow;
    if(addPrayerRevision&&pageNow>=B+6200&&!prayerRevision){
      prayerRevision=await p.evaluate(baseRecord=>{
        const shown=window.SalahSkyPreview?.state;
        if(!shown?.blend||!shown.composition?.opticalCloud)return {accepted:false,reason:'current transition not displayed'};
        const node=document.querySelector('.buckle.interactive');
        node?.focus({preventScroll:true});
        const currentDay=prayerCivilDay(),data=structuredClone(baseRecord);
        data.meta.timezone='Asia/Riyadh';data.date.gregorian.date=currentDay;
        data.timings.Asr='12:15';
        const before={current:document.querySelector('.p.now b')?.textContent,next:document.querySelector('.p.on b')?.textContent};
        const accepted=adoptPrayerBundle(data,currentDay,null,true,false);
        return {accepted,at:Date.now(),before,transition:shown.blend,draw:shown.draws,
          settingsFocused:!!node&&document.activeElement===node};
      },rec);
    }
    if(addPrayerRevision&&prayerRevision?.accepted&&pageNow>=B+6750&&!contrastSwitch){
      contrastSwitch=await p.evaluate(async()=>{
        const card=document.querySelector('.c'),generation=_runtimeGeneration,before=card.dataset.appearance;
        await applyConfig({...CONFIG,appearance:'contrast'},{save:false});
        return {at:Date.now(),before,after:card.dataset.appearance,sameGeneration:generation===_runtimeGeneration};
      });
    }
    const s=await p.evaluate(LOOK); s.t=s.now-B; s.wall=Date.now()-wall0; samples.push(s);
    // R2FA2_DET=1: deterministic capture for identity — wait (wall time, mocked clock stopped) until the refined lifecycle
    // has nothing pending, then screenshot with CSS animations disabled (infinite ones at their initial state).
    if(s.t>=-PRE&&!hiddenNow){ s.frame=`f${String(n++).padStart(4,'0')}_t${s.t}.png`;
      if(DET){ for(let i=0;i<60&&await p.evaluate(()=>{try{return !!window.realSkyState?.()?.lifecycle?.pending;}catch(e){return false;}});i++) await new Promise(r=>setTimeout(r,50)); }
      const early=s.t===100||s.t===200;
      if(early)s.earlyScreenshotBracket={beforeWall:Date.now()-wall0,before:await p.evaluate(readEarlyScrim)};
      await p.screenshot({path:path.join(fd,s.frame),...(DET?{animations:'disabled'}:{})});
      if(early){s.earlyScreenshotBracket.afterWall=Date.now()-wall0;s.earlyScreenshotBracket.after=await p.evaluate(readEarlyScrim);} }
    const spent=Date.now()-w0; if(spent<st) await new Promise(r=>setTimeout(r,st-spent));
  }
  const readCloudReceiptTrace=process.env.A2_CLOUD_RECEIPT_TRACE==='1'?await p.evaluate(()=>window.__r2fa2DrainCloudTrace()):null;
  const returnTrace=await p.evaluate(()=>window.__a2ReadWeatherReturnTrace());
  const controlledRenderFailure=await p.evaluate(()=>window.__a2RenderFailureEvents??[]);
  const opticsSamples=OPTICS?await p.evaluate(()=>window.__a2OpticsDrain?.()??{issues:['observer was not installed'],samples:[]}):null;

  if(net.allowedNonLoopback!==0) throw Error('network isolation violated: '+JSON.stringify(net));
  const cloudReceiptTrace=readCloudReceiptTrace;
  const mockSpan=samples.at(-1).now-mock0, wallSpan=samples.at(-1).wall;
  // FACTUAL timeline verdict: after the first withdrawn (visible) sample, no factual surface may show the old record's claims
  // until a sample whose own selected record is present again.
  const off=samples.find(s=>s.t>0&&!s.sel&&s.hidden!=='hidden'); const stale=[];
  // A hidden document is not presented (its loop is stopped); its DOM is not a claim anyone sees and is not judged.
  if(off) for(const s of samples.filter(x=>x.t>=off.t&&x.hidden!=='hidden')){ if(s.sel) break;
    if(s.wt!==''||s.wi!=='—'||!/Weather unavailable/.test(s.wiAria||'')||s.precip!=='off'||s.lightning!=='off'||s.fx!=='unavailable'||
      (s.wxTruth&&(s.wxTruth.activePrecip!==false||s.wxTruth.displayCondition!=='unavailable'))||(s.info&&!/Current: unknown/.test(s.info))) stale.push({t:s.t,wt:s.wt,wi:s.wi,precip:s.precip,fx:s.fx,wxTruth:s.wxTruth}); }
  const back=off&&samples.find(s=>s.t>off.t&&s.sel);
  return {host:{platform:process.platform,arch:process.arch,headless:true,renderer:"Linux WPE diagnostic; not Windows or Safari evidence",playwright:require(path.join(pwDir,"package.json")).version},engine,browserVersion:b.version(),assetHashes,tree:path.basename(root),variant:process.env.R2FA2_VARIANT||null,scenario:sc,boundary:new Date(B).toISOString(),stepMs:STEP,wallPerMock:+(wallSpan/mockSpan).toFixed(3),requestsRelativeToB:requests.filter(t=>t>-200000),
    cloudReceiptTrace,returnTrace,controlledRenderFailure,prayerRevision,contrastSwitch,opticsSamples,
    observedIndexSha256:process.env.R2FA2_INDEX?require('crypto').createHash('sha256').update(fs.readFileSync(process.env.R2FA2_INDEX)).digest('hex'):null,withdrawnAtMs:off?off.t:null,readmittedAtMs:back?back.t:null,staleFactualSamples:stale,
    identity:{keys:[...new Set(samples.map(s=>s.key))],seeds:[...new Set(samples.map(s=>s.seed))],populations:[...new Set(samples.map(s=>s.population))]},
    network:net,pageErrors:errors,framesDir:fd,screencastDir:scDir,loadExposed:loadExposed.map(t=>t-B),
    exposures:samples.flatMap(s=>(s.exposed||[]).map(t=>t-B)),samples};
 }finally{ await b.close(); }
}
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const base='http://127.0.0.1:'+srv.address().port; let bad=false;
  for(const engine of engines) for(const sc of scenarios){ try{ const r=await run(engine,base,sc);
      if(OPTICS){
        try{r.opticsSidecars=opticsObserver.writeSidecars({payload:r.opticsSamples,out,
          tag:`${engine}-${path.basename(root)}${process.env.R2FA2_VARIANT?'-'+process.env.R2FA2_VARIANT:''}-${sc}${TAG}`,receipt:r,observerPath:__filename});}
        catch(error){r.opticsSidecars={status:'NOT_OBTAINED',error:String(error?.stack??error)};}
      }
      delete r.opticsSamples;
      fs.writeFileSync(path.join(out,`${engine}-${path.basename(root)}${process.env.R2FA2_VARIANT?'-'+process.env.R2FA2_VARIANT:''}-${sc}${TAG}.json`),JSON.stringify(r,null,1));
      const {samples,...summary}=r; console.log(JSON.stringify(summary)); }
    catch(e){ bad=true; console.log(JSON.stringify({engine,scenario:sc,error:String(e&&e.message||e),stack:String(e&&e.stack||e)})); } }
  srv.close(); process.exit(bad?2:0);
})().catch(e=>{console.error(e);process.exit(1);});
