'use strict';
// R002F (issue 96) row R2F-09 continuity recipe:
//   node tools/qa/run_r002f_continuity.cjs <playwright package> <tree> <out dir> [engines] [scenarios] [frames dir]
// Serves <tree> (a generated index.html) on loopback and drives it ACROSS an Open-Meteo provider-step boundary with
// Playwright's mocked clock (Date, timers, requestAnimationFrame and performance.now), forced timezone Asia/Riyadh,
// card 325x530 at DPR 1. EVERY non-loopback request is route-stubbed: Aladhan from tests/r0002-ordinary.json,
// Open-Meteo by the upstream rule current.time = floor(server now - lag, 15 min), RainViewer an empty manifest;
// anything else is aborted. No provider is contacted. The mocked clock is RUNNING in 250 ms (500 ms for lag5) steps
// (runFor), not frozen at one instant. Scenarios: rain (63, 2 mm), cloudy (3, 0 mm), lag5 (rain, the provider
// publishes the new step 5 s late: the early renewal misses and the withdrawal lasts until the ordinary poll).
// Poll phase ~25 s. Per step it samples selection/readiness, cloud-canvas painted pixels and alpha centroid, header
// text, the cloud identity (cloudSceneIdentity key, _cloudFieldSeed, _cloudMotion population/phase/life/wander) and a
// stride-8 alpha mask of the cloud canvas, and (from B-3 s) a whole-card PNG into <frames dir> (default <out>/frames).
// Derived: request/adoption/gap times in mocked ms, identity equality before/after, the Pearson correlation of the
// cloud alpha mask between the last pre-boundary sample and the first settled sample after re-establishment versus
// a same-tree control (a pre-boundary sample separated from the last one by the same elapsed time), centroid drift.
// R002F_CONT_LONG=1 widens rain/cloudy to B-4 s..B+34 s at 2 fps (needed for a tree whose renewal waits for the next poll).
// R002F_CONT_B_UTC=<ISO instant> moves the boundary (default 09:00Z = 12:00 Riyadh, which is also the Dhuhr prayer
// instant; 09:15Z gives a boundary with no prayer change). Never uses qaState().clouds.hash. Evidence under a stubbed provider, not a live-provider measurement.
const fs=require('fs'),path=require('path'),http=require('http');
const [pwDir,treeArg,outArg,engArg,scnArg,framesArg]=process.argv.slice(2);
if(!pwDir||!treeArg||!outArg) throw Error('usage: run_r002f_continuity.cjs <playwright> <tree> <out> [engines] [scenarios] [frames dir]');
const pw=require(pwDir), root=path.resolve(treeArg), out=path.resolve(outArg), engines=(engArg||'chromium,firefox,webkit').split(','), scenarios=(scnArg||'rain,cloudy,lag5').split(',');
const framesDir=path.resolve(framesArg||path.join(out,'frames')); fs.mkdirSync(out,{recursive:true}); fs.mkdirSync(framesDir,{recursive:true});
const MIME={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.png':'image/png','.bin':'application/octet-stream','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp','.jpg':'image/jpeg'};
const srv=http.createServer((q,s)=>{const p=path.join(root,decodeURIComponent(new URL(q.url,'http://x').pathname));
  if(!p.startsWith(root)||!fs.existsSync(p)||fs.statSync(p).isDirectory()){s.writeHead(404);return s.end();}
  s.writeHead(200,{'content-type':MIME[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(s);});
const rec=JSON.parse(fs.readFileSync(path.join(__dirname,'..','..','tests','r0002-ordinary.json'),'utf8'));
const B=Date.parse(process.env.R002F_CONT_B_UTC||'2026-09-07T09:00:00Z'), SUFFIX=(process.env.R002F_CONT_B_UTC?'-B'+process.env.R002F_CONT_B_UTC.slice(11,16).replace(':',''):'')+(process.env.R002F_CONT_LONG?'-long':''), iso=ms=>new Date(ms+3*3600000).toISOString().slice(0,16);
const SCN={rain:{code:63,precip:2,cloud:95,lag:0,step:250,pre:3000,post:9000},cloudy:{code:3,precip:0,cloud:95,lag:0,step:250,pre:3000,post:9000},lag5:{code:63,precip:2,cloud:95,lag:5000,step:500,pre:30000,post:34000}};
if(process.env.R002F_CONT_LONG){ for(const k of ['rain','cloudy']) Object.assign(SCN[k],{step:500,post:34000}); }   // long window: the pre-R002F tree stays withdrawn until the next ~30 s poll
const STRIDE=8;
const LOOK=`(()=>{const c=document.querySelector('.c'),cv=document.querySelector('.cloudcanvas');let painted=0,sx=0,sy=0,mass=0;const a=[];
  try{const W=cv.width,H=cv.height,d=cv.getContext('2d').getImageData(0,0,W,H).data;
    for(let y=0;y<H;y++)for(let x=0;x<W;x++){const v=d[(y*W+x)*4+3];if(v){painted++;sx+=x*v;sy+=y*v;mass+=v;}}
    for(let y=0;y<H;y+=${STRIDE})for(let x=0;x<W;x+=${STRIDE})a.push(d[(y*W+x)*4+3]);}catch(e){painted=-1;}
  const r=(typeof retryDiagnostics==='function')?retryDiagnostics():{};
  return {now:Date.now(),sel:!!selectedWeather(),ready:_cloudReady,painted,cx:mass?sx/mass:null,cy:mass?sy/mass:null,a,
  wt:document.querySelector('#wt').textContent,precip:c.dataset.precip,lightning:c.dataset.lightning,step:weather&&weather.currentValidAt,
  key:cloudSceneIdentity(),seed:_cloudFieldSeed,population:_cloudMotion.population,phase:_cloudMotion.phase.slice(),life:_cloudMotion.life.slice(),wander:_cloudMotion.wander,
  renewal:r&&r.renewal?r.renewal.stage:null};})()`;
const pearson=(x,y)=>{const n=x.length;let mx=0,my=0;for(let i=0;i<n;i++){mx+=x[i];my+=y[i];}mx/=n;my/=n;let sxy=0,sxx=0,syy=0;
  for(let i=0;i<n;i++){const a=x[i]-mx,b=y[i]-my;sxy+=a*b;sxx+=a*a;syy+=b*b;}return sxx&&syy?sxy/Math.sqrt(sxx*syy):null;};
const mad=(x,y)=>{let s=0;for(let i=0;i<x.length;i++)s+=Math.abs(x[i]-y[i]);return s/x.length;};
async function run(engine,base,sc){
  const S=SCN[sc], T0=B+25000-150000;
  const b=await pw[engine].launch(); const c=await b.newContext({viewport:{width:325,height:530},deviceScaleFactor:1,timezoneId:'Asia/Riyadh',reducedMotion:'no-preference'});
  let pageNow=T0, page=null; const requests=[];
  const pageClock=async()=>{ try{ return await page.evaluate(()=>Date.now()); }catch(e){ return pageNow; } };
  await c.route('**/*',async r=>{const u=r.request().url(); if(u.startsWith(base)) return r.continue();
    const json=body=>r.fulfill({status:200,contentType:'application/json',headers:{'access-control-allow-origin':'*'},body:JSON.stringify(body)});
    if(u.includes('api.aladhan.com')){const m=/timings\/(\d\d-\d\d-\d{4})/.exec(u);const x=JSON.parse(JSON.stringify(rec));x.meta.timezone='Asia/Riyadh';if(m)x.date.gregorian.date=m[1];return json({code:200,status:'OK',data:x});}
    if(u.includes('api.open-meteo.com')){const now=await pageClock();requests.push(now-B);const q=Math.floor((now-S.lag)/900000)*900000,hr=q-q%3600000;
      return json({timezone:'Asia/Riyadh',elevation:600,current:{time:iso(q),interval:900,weather_code:S.code,temperature_2m:24,apparent_temperature:26,relative_humidity_2m:80,
        dew_point_2m:18,wind_speed_10m:6,wind_direction_10m:225,wind_gusts_10m:9,cloud_cover:S.cloud,cloud_cover_low:92,cloud_cover_mid:90,cloud_cover_high:60,precipitation:S.precip,rain:S.precip,showers:0,snowfall:0,is_day:1,visibility:10000},
        hourly:{time:[iso(hr),iso(hr+3600000),iso(hr+7200000)],temperature_2m:[24,24,24],weather_code:[S.code,S.code,S.code],cloud_cover:[S.cloud,S.cloud,S.cloud],precipitation:[S.precip,S.precip,S.precip]}});}
    if(u.includes('api.rainviewer.com')) return json({radar:{past:[]}});
    return r.abort();});
  const p=await c.newPage(); page=p; const errors=[]; p.on('pageerror',e=>errors.push(String(e)));
  await p.clock.install({time:new Date(T0)}); await p.clock.pauseAt(new Date(T0+1000));   // only runFor advances the mocked clock
  await p.goto(base+'/index.html#lat=24.47&lon=39.61&label=Madinah&method=4&seed=1&tz=Asia%2FRiyadh');
  const step=async ms=>{await p.clock.runFor(ms);pageNow=await p.evaluate(()=>Date.now());};
  for(let i=0;i<60&&!(await p.evaluate(()=>{try{return window.eval('_loopStarted&&!!selectedWeather()&&_cloudReady')}catch(e){return false}}));i++) await step(250);
  pageNow=await p.evaluate(()=>Date.now());
  const startAt=B-S.pre-1000; if(pageNow<startAt) await step(startAt-pageNow);
  const tag=`${engine}-${path.basename(root)}-${sc}${SUFFIX}`, fd=path.join(framesDir,tag); fs.mkdirSync(fd,{recursive:true});
  const samples=[]; let n=0;
  while(pageNow<B+S.post){ await step(S.step); const s=await p.evaluate(LOOK); s.t=s.now-B; samples.push(s);
    if(s.t>=-3000){ s.frame=`f${String(n++).padStart(3,'0')}_t${s.t}.png`; await p.screenshot({path:path.join(fd,s.frame)}); } }
  await b.close();
  const recordBefore=samples[0].step, off=samples.find(s=>s.t>0&&!s.sel);
  const settled=off&&samples.find(s=>s.t>off.t&&s.sel&&s.ready&&s.painted>0), back=off&&samples.find(s=>s.t>off.t&&s.sel);
  const adopted=samples.find(s=>s.t>0&&s.step>recordBefore);
  const lastBefore=[...samples].reverse().find(s=>s.t<0&&s.sel&&s.painted>0), firstAfter=settled;
  const gapSamples=off?samples.filter(s=>s.t>=off.t&&(!settled||s.t<settled.t)):[];
  const sameId=(x,y)=>!!(x&&y)&&x.key===y.key&&x.seed===y.seed&&x.population===y.population;
  const dPhase=(x,y)=>x&&y?x.phase.map((v,i)=>+(y.phase[i]-v).toFixed(4)):null;
  let corrBA=null,madBA=null,control=null;
  if(lastBefore&&firstAfter){ corrBA=pearson(lastBefore.a,firstAfter.a); madBA=mad(lastBefore.a,firstAfter.a);
    const dt=firstAfter.t-lastBefore.t, ctl=samples.filter(s=>s.t<lastBefore.t&&s.sel&&s.painted>0&&Math.abs((lastBefore.t-s.t)-dt)<=S.step/2+1).slice(-1);
    control=ctl.length?{elapsedMs:lastBefore.t-ctl[0].t,corr:pearson(ctl[0].a,lastBefore.a),mad:mad(ctl[0].a,lastBefore.a)}:{note:'no pre-boundary sample separated by the same elapsed time',elapsedMs:dt}; }
  const pre=samples.filter(s=>s.t<0&&s.painted>0), post=samples.filter(s=>settled&&s.t>=settled.t&&s.painted>0);
  const slope=a=>a.length>1?{pxPerS:+((a[a.length-1].cx-a[0].cx)/((a[a.length-1].t-a[0].t)/1000)).toFixed(3),over:[a[0].t,a[a.length-1].t]}:null;
  const strip=s=>{const {a,...r}=s;return r;};
  return {engine,tree:path.basename(root),scenario:sc,sampleStepMs:S.step,providerLagMs:S.lag,recordStepBefore:recordBefore,requestsRelativeToB:requests.filter(t=>t>-200000),
    withdrawnAtMs:off?off.t:null,selectedAgainAtMs:back?back.t:null,deckBackAtMs:settled?settled.t:null,adoptedAtMs:adopted?adopted.t:null,
    gapMs:off&&settled?settled.t-off.t:null,
    withdrawnFramesShowNothing:gapSamples.every(s=>s.painted===0&&!s.ready&&s.wt===''&&s.precip==='off'&&s.lightning==='off'),
    identity:{keyBeforeAfterEqual:sameId(lastBefore,firstAfter),keyBefore:lastBefore&&lastBefore.key,seedBefore:lastBefore&&lastBefore.seed,seedAfter:firstAfter&&firstAfter.seed,
      populationBefore:lastBefore&&lastBefore.population,populationAfter:firstAfter&&firstAfter.population,
      phaseBefore:lastBefore&&lastBefore.phase,phaseAfter:firstAfter&&firstAfter.phase,phaseAdvance:dPhase(lastBefore,firstAfter),
      lifeBefore:lastBefore&&lastBefore.life,lifeAfter:firstAfter&&firstAfter.life,wanderBefore:lastBefore&&lastBefore.wander,wanderAfter:firstAfter&&firstAfter.wander},
    structure:{lastBeforeT:lastBefore&&lastBefore.t,firstAfterT:firstAfter&&firstAfter.t,paintedBefore:lastBefore&&lastBefore.painted,paintedAfter:firstAfter&&firstAfter.painted,
      alphaCorrelation:corrBA,alphaMeanAbsDiff:madBA,control},
    centroid:{before:lastBefore&&[lastBefore.cx,lastBefore.cy],after:firstAfter&&[firstAfter.cx,firstAfter.cy],preSlope:slope(pre),postSlope:slope(post)},
    pageErrors:errors,framesDir:fd,samples:samples.map(strip)};
}
(async()=>{await new Promise(r=>srv.listen(0,'127.0.0.1',r)); const base='http://127.0.0.1:'+srv.address().port; let bad=false;
  for(const engine of engines) for(const sc of scenarios){ try{ const r=await run(engine,base,sc);
      fs.writeFileSync(path.join(out,`${engine}-${path.basename(root)}-${sc}${SUFFIX}.json`),JSON.stringify(r,null,1));
      const {samples,...summary}=r; console.log(JSON.stringify(summary)); }
    catch(e){ bad=true; console.log(JSON.stringify({engine,scenario:sc,error:String(e&&e.message||e)})); } }
  srv.close(); process.exit(bad?2:0);
})().catch(e=>{console.error(e);process.exit(1);});
