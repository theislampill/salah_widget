'use strict';
// Owner-machine acquisition recipe; NOT a product regression verdict. No browser was run when authored.
// Usage and interpretation: docs/real-sky/evidence/twilight-chroma-seam-20261130/BROWSER-RECIPE.md
require('./v1_net_guard.cjs').install();
const fs=require('node:fs'),path=require('node:path'),http=require('node:http');
const {createHash}=require('node:crypto'),{execFileSync}=require('node:child_process');
const {gzipSync,deflateSync}=require('node:zlib'),iso=require('./r0033_isolation.cjs');
const {decodePng}=require('./r0041/png.cjs');
const args={};for(let i=2;i<process.argv.length;i+=2){if(!process.argv[i].startsWith('--')||process.argv[i+1]==null)throw Error('Use --name value pairs');args[process.argv[i].slice(2)]=process.argv[i+1];}
const sha=b=>createHash('sha256').update(b).digest('hex'),json=(p,v)=>fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),realMs=()=>Number(process.hrtime.bigint())/1e6;
const ROOT=path.resolve(args.root||'.'),OUT=path.resolve(args.out||'twilight-browser-new');
let ownsOutput=false;
const WITNESS='docs/real-sky/evidence/twilight-chroma-seam-20261130/numerical/results.json';
const WIDTH=325,HEIGHT=530,GUARD='if(solarShown&&colour?.referenceRGB&&projection&&shoulderWeight>0){';
const TYPES={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.png':'image/png','.svg':'image/svg+xml','.wasm':'application/wasm','.gz':'application/octet-stream','.bin':'application/octet-stream'};
function png(data,w,h){
 const chunk=(type,b)=>{const c=Buffer.concat([Buffer.from(type),b]);let crc=0xffffffff;for(const v of c){crc^=v;for(let j=0;j<8;j++)crc=(crc>>>1)^((crc&1)?0xedb88320:0);}const n=Buffer.alloc(4),s=Buffer.alloc(4);n.writeUInt32BE(b.length);s.writeUInt32BE((crc^0xffffffff)>>>0);return Buffer.concat([n,c,s]);};
 const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=6;
 const scan=Buffer.alloc(h*(4*w+1));for(let y=0;y<h;y++)Buffer.from(data.buffer,data.byteOffset+y*4*w,4*w).copy(scan,y*(4*w+1)+1);
 return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]);
}
function crop(file,x,y,w,h){const p=decodePng(fs.readFileSync(file)),b=new Uint8Array(w*h*4);for(let j=0;j<h;j++)b.set(p.data.subarray(((y+j)*p.width+x)*4,((y+j)*p.width+x+w)*4),j*w*4);return png(b,w,h);}
function raw(file,url){if(!/^data:image\/png;base64,/.test(url))throw Error('Missing PNG data URL');fs.writeFileSync(file,Buffer.from(url.split(',')[1],'base64'));}
function identity(root){
 const files=['index.html','real-sky/native-preview.mjs','real-sky/native-sky.js','real-sky/native-worker.js','real-sky/native-data.js','GENERATED.json'];
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'GENERATED.json'),'utf8')),hashes={};
 for(const f of files){const b=fs.readFileSync(path.join(root,f));hashes[f]=sha(b);if(manifest.files[f]&&manifest.files[f].sha256!==hashes[f])throw Error('Generated manifest mismatch: '+f);}
 return {commit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),dirty:execFileSync('git',['status','--short'],{cwd:root,encoding:'utf8'}).trim(),sha256:hashes};
}
function serve(root,off,changes){
 const memory=new Map();if(off)for(const [name,count] of [['index.html',1],['real-sky/native-sky.js',2],['real-sky/native-worker.js',1]]){
  const before=fs.readFileSync(path.join(root,name),'utf8');if(before.split(GUARD).length-1!==count)throw Error('Limiter-off anchor count drift: '+name);
  const after=before.split(GUARD).join(GUARD.replace('if(','if(false&&'));memory.set(name,Buffer.from(after));changes.push({file:name,count,beforeSha256:sha(before),servedSha256:sha(after)});
 }
 return http.createServer((req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1'),f=decodeURIComponent(u.pathname).replace(/^\/+/,''),p=path.resolve(root,f);
  if(!p.startsWith(root+path.sep)||!fs.existsSync(p)||!fs.statSync(p).isFile()){res.writeHead(404);res.end();return;}
  res.writeHead(200,{'content-type':TYPES[path.extname(p)]||'application/octet-stream','cache-control':'no-store'});if(memory.has(f))res.end(memory.get(f));else fs.createReadStream(p).pipe(res);
 }catch(e){res.writeHead(500);res.end(String(e));}});
}
// Synthetic timetable only: exact date follows the request; these times are NOT prayer correctness evidence.
function fixture(u){const m=u.hostname==='api.aladhan.com'&&/\/v1\/timings\/(\d{2}-\d{2}-\d{4})/.exec(u.pathname);if(!m)return null;
 const [d,mo,y]=m[1].split('-').map(Number);return {code:200,status:'OK',data:{timings:{Fajr:'05:40',Sunrise:'07:00',Dhuhr:'13:10',Asr:'16:35',Sunset:'19:10',Maghrib:'19:10',Isha:'20:30'},date:{gregorian:{date:m[1],day:String(d).padStart(2,'0'),month:{number:mo,en:'March'},year:String(y)},hijri:{date:'01-10-1447',day:'1',month:{number:10,en:'Shawwal'},year:'1447'}},meta:{timezone:'America/New_York'}}};
}
function fragment(arm,minute,lane){
 const p=new URLSearchParams({lat:'40',lon:'-75',label:'Twilight QA',method:'2',school:'0',time:'24',tz:'America/New_York',units:'c',lp:'0',appearance:'glass',skyAz:'180',skyAlt:'45',skyFov:'90',skyRoll:'0',simWx:'0',simCloud:'0',simTemp:'10',simHumid:'50',simWind:'0',simPrecip:'0',motion:'full'});
 if(lane!=='startup'){p.set('simTime',minute);p.set('timeScale',lane==='clip'?'1':'0');}
 if(!['main','default'].includes(arm))p.set('debugTwilightChroma',arm);return '#'+p;
}
// Read-only publication recorder. It never calls surface(), request(), compose(), update(), or a renderer.
function observe(){
 const events=[],seen=new Set();let first=null,seq=0;
 const read=()=>{const c=document.querySelector('.c'),h=window.SalahNativeSkyHost?.capture(false),r=window.realSkyState?.(),p=window.SalahSkyPreview?.state;
  const tier=c?.classList.contains('real-sky-composed')?'refined':c?.classList.contains('real-sky-preview-ready')?'preview':document.querySelector('#native-first-paint')?'firstpaint':'none';
  const item=tier==='refined'?r?.displayed:tier==='preview'?p?.native:tier==='firstpaint'?first?.value?.native:null;
  return {tier,utcMs:tier==='refined'?r?.displayed?.utcMs:tier==='preview'?p?.utcMs:first?.value?.utcMs,identity:tier==='refined'?r?.displayed?.identity:item?.identity??first?.value?.job?.native?.identity,
   acceptedUtcMs:h?.utcMs,host:h,refined:r,preview:p,visible:!document.hidden,simClock:document.querySelector('.simclock')?.textContent,atPerformanceMs:performance.now()};};
 const add=(kind,extra={})=>{try{const s=read(),key=kind==='firstpaint-prepared'?kind:[s.tier,s.identity,s.utcMs].join('|');if(seen.has(key)||!s.identity)return;seen.add(key);
  let dataURL=null;if(s.tier==='firstpaint'){const urls=[...document.querySelector('#native-first-paint')?.textContent.matchAll(/url\("(data:image\/png;base64,[^"]+)"\)/g)||[]];dataURL=urls.at(-1)?.[1]??null;}
  else{const cv=document.querySelector(s.tier==='refined'?'.real-sky-canvas':'.real-sky-preview');if(cv)dataURL=cv.toDataURL();}
  events.push({n:++seq,kind,...s,dataURL,...extra});
 }catch(e){events.push({n:++seq,kind:'observer-error',error:String(e),atPerformanceMs:performance.now()});}};
 Object.defineProperty(window,'SalahFirstPaint',{configurable:true,get:()=>first,set(v){first=v;if(v?.error)events.push({n:++seq,kind:'firstpaint-error',error:v.error,atPerformanceMs:performance.now()});else if(v)add('firstpaint-prepared',{snapshot:v.snapshot,preparedAt:v.preparedAt,capturedAt:v.capturedAt});}});
 const put=CanvasRenderingContext2D.prototype.putImageData;CanvasRenderingContext2D.prototype.putImageData=function(...a){const at=performance.now(),r=put.apply(this,a);if(this.canvas.classList.contains('real-sky-canvas'))queueMicrotask(()=>add('refined-put-observed',{putAtPerformanceMs:at}));return r;};
 setInterval(()=>add('sampled'),100);
 window.__twilightCapture={read,events};
}
function geometry(){
 const one=selector=>{const e=document.querySelector(selector);if(!e)return null;const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {rect:{x:r.x,y:r.y,width:r.width,height:r.height},backing:e.tagName==='CANVAS'?[e.width,e.height]:null,transform:s.transform,zoom:s.zoom,visibility:s.visibility,display:s.display,opacity:s.opacity,background:s.backgroundImage,backdrop:s.backdropFilter,webkitBackdrop:s.webkitBackdropFilter,border:s.borderTopWidth};};
 return {dpr:devicePixelRatio,visualScale:visualViewport?.scale??null,card:one('.c'),preview:one('.real-sky-preview'),refined:one('.real-sky-canvas'),times:one('.times'),rows:[...document.querySelectorAll('.times .p')].map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return {x:r.x,y:r.y,width:r.width,height:r.height,classes:e.className,opacity:s.opacity,background:s.backgroundImage,backdrop:s.backdropFilter,webkitBackdrop:s.webkitBackdropFilter};}),footer:one('.d'),glassSupport:CSS.supports('backdrop-filter','blur(7px)')||CSS.supports('-webkit-backdrop-filter','blur(7px)'),fonts:document.documentElement.classList.contains('webfonts')?'web':'fallback',appearance:document.querySelector('.c')?.dataset.appearance};
}
function validGeometry(g,initial=false){return g.dpr===1&&g.visualScale===1&&g.card?.rect.width===WIDTH&&g.card.rect.height===HEIGHT&&g.card.transform==='none'&&g.appearance!=='contrast'&&(initial||g.rows.length===6)&&['preview','refined'].every(k=>!g[k]||g[k].backing[0]===325&&g[k].backing[1]===530&&g[k].rect.width===323&&g[k].rect.height===528);}
const key=s=>[s?.tier,s?.identity,s?.utcMs].join('|');
async function shot(page,dir,label){
 const before=await page.evaluate(()=>window.__twilightCapture.read()),g=await page.evaluate(geometry);if(!validGeometry(g,before.tier==='firstpaint'))throw Error('Geometry/DPR/layout mismatch');
 const b=await page.locator('.c').screenshot({animations:'allow'}),after=await page.evaluate(()=>window.__twilightCapture.read());
 const name=label+'.card.png';fs.writeFileSync(path.join(dir,name),b);fs.writeFileSync(path.join(dir,label+'.lower.png'),crop(path.join(dir,name),0,265,325,265));
 const r=g.times?.rect,c=g.card.rect;let lowerPanel=null;if(r){const x=Math.max(0,Math.floor(r.x-c.x)),y=Math.max(0,Math.floor(r.y-c.y)),w=Math.min(325-x,Math.ceil(r.width)),h=Math.min(530-y,Math.ceil(r.height));if(w>0&&h>0){lowerPanel={x,y,w,h};fs.writeFileSync(path.join(dir,label+'.times.png'),crop(path.join(dir,name),x,y,w,h));}}
 const record={before,after,geometry:g,lowerPanel,sha256:sha(b),atRealUtc:new Date().toISOString(),identityStable:key(before)===key(after)};json(path.join(dir,label+'.capture.json'),record);return record;
}
async function run(PW,engine,arm,f,lane){
 const root=arm==='main'?path.resolve(args.baseline):ROOT,dir=path.join(OUT,engine,arm.replace(':','-'),String(f.elevation),lane);fs.mkdirSync(dir,{recursive:true});
 const rec={schema:'twilight-browser-acquisition/1',engine,arm,lane,witness:f,control:args.control==='off'?'limiter-disabled served-byte transform':'unaltered served bytes',scope:'Synthetic clock/weather/timetable; real browser renderer, timers, rAF, workers and compositor. Acquisition is not visual acceptance.',result:'INCOMPLETE',changes:[],pageErrors:[],events:[],captures:{}};
 let S,C,page,server,lastN=0,video,finish=0;
 try{
  rec.source=identity(root);if(arm==='main'&&rec.source.commit!=='004339e4741a4478c49dc963489f4ad50f3cf20d')throw Error('Baseline is not pinned main');
  server=serve(root,args.control==='off',rec.changes);await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  rec.executable=PW[engine].executablePath();if(!fs.existsSync(rec.executable))throw Error('Browser executable missing: '+rec.executable);
  S=await iso.launch(PW,engine,{headless:args.headed!=='1'});rec.engineVersion=S.browser.version();
  C=await S.context({viewport:{width:420,height:640},deviceScaleFactor:1,timezoneId:'America/New_York',locale:'en-US',reducedMotion:'no-preference',recordVideo:{dir:path.join(dir,'video'),size:{width:420,height:640}}},{origin,fixture});
  await C.context.addInitScript(observe);page=await C.newPage();video=page.video();page.on('pageerror',e=>rec.pageErrors.push(String(e.stack||e)));page.setDefaultTimeout(10000);
  if(!page.clock?.setFixedTime)throw Error('Playwright clock.setFixedTime is required');await page.clock.setFixedTime(new Date(f.utcMs));
  rec.url=origin+'/index.html'+fragment(arm,new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(f.utcMs)),lane);
  rec.clock={dateFixedUtc:f.utc,timezone:'America/New_York',nativeControl:lane==='startup'?null:{utcMs:f.utcMs,rate:lane==='clip'?1:0}};
  await page.goto(rec.url,{waitUntil:'commit'});await page.waitForFunction(()=>window.SalahClock&&window.__twilightCapture,null,{timeout:60000});
  if(lane!=='startup')await page.evaluate(({utcMs,rate})=>window.SalahClock.set({utcMs,rate}),rec.clock.nativeControl);
  const start=realMs(),deadline=start+120000;let readyAt=null,clipStart=null,initialKey=null,firstSample=null;
  while(realMs()<deadline){
   const chunk=await page.evaluate(n=>({events:window.__twilightCapture.events.filter(e=>e.n>n),state:window.__twilightCapture.read()}),lastN);
   for(const e of chunk.events){lastN=Math.max(lastN,e.n);const name='publication-'+String(e.n).padStart(4,'0')+'.raw.png';if(e.dataURL){raw(path.join(dir,name),e.dataURL);e.rawFile=name;delete e.dataURL;}e.receivedAtRealUtc=new Date().toISOString();rec.events.push(e);}
   const s=chunk.state,ok=s.tier==='refined'&&s.refined?.displayed?.identity&&s.refined.displayed.utcMs===s.refined.presentationUtcMs&&!s.refined.displayed.retained&&s.visible&&Math.abs(s.acceptedUtcMs-s.utcMs)<=30000;
   if(['firstpaint','preview','refined'].includes(s.tier)&&!rec.captures[s.tier])rec.captures[s.tier]=await shot(page,dir,s.tier);
   if(ok&&lane!=='clip'&&s.utcMs===f.utcMs){readyAt??=realMs();if(realMs()-readyAt>=2200){rec.captures.refined=await shot(page,dir,'refined');rec.final=s;finish=realMs();break;}}
   if(ok&&lane==='clip'&&!clipStart){clipStart=realMs();initialKey=key(s);firstSample=s;rec.clipStart={realUtc:new Date().toISOString(),nativeUtcMs:s.acceptedUtcMs,performanceMs:s.atPerformanceMs,initialDisplayedKey:initialKey};rec.captures.clipStart=await shot(page,dir,'clip-start');}
   if(clipStart&&realMs()-clipStart>=60000){finish=realMs();rec.clipEnd={realUtc:new Date().toISOString(),nativeUtcMs:s.acceptedUtcMs,performanceMs:s.atPerformanceMs};rec.durationMs=finish-clipStart;rec.nativeAdvanceMs=s.acceptedUtcMs-firstSample.acceptedUtcMs;rec.final=s;rec.captures.clipEnd=await shot(page,dir,'clip-end');break;}
   await sleep(100);
  }
  rec.geometry=await page.evaluate(geometry);rec.qa=await page.evaluate(()=>{const q=window.qaState?.();if(q?.clouds)delete q.clouds.hash;return q;});
  rec.phaseEvidence=Object.fromEntries(['firstpaint','preview','refined'].map(t=>[t,{raw:rec.events.some(e=>e.tier===t&&e.rawFile),card:rec.captures[t]?.identityStable===true?'CAPTURED':'NOT_CAPTURED'}]));
  if(lane==='clip'){
   const pubs=rec.events.filter(e=>e.tier==='refined'&&e.atPerformanceMs>rec.clipStart?.performanceMs&&key(e)!==initialKey&&e.refined?.displayed?.retained===false&&e.refined.displayed.utcMs===e.refined.presentationUtcMs&&Math.abs(e.acceptedUtcMs-e.utcMs)<=30000);
   rec.newDisplayedPublications=[...new Set(pubs.map(key))];rec.clipCriteria={elapsed60s:rec.durationMs>=60000,advanceAtOne:Math.abs(rec.nativeAdvanceMs-rec.durationMs)<1000,newPublications:rec.newDisplayedPublications.length>=2,visible:pubs.every(e=>e.visible),realTimers:true};
  }
  const latest=rec.final,d=latest?.refined?.displayed?.presentation?.twilightChroma?.diagnostic,h=latest?.host;
  rec.checks={finished:!!finish,geometry:validGeometry(rec.geometry),refined:latest?.tier==='refined'&&!!latest?.refined?.displayed?.identity,diagnostic:['main','default'].includes(arm)?d==null:d?.key===arm,physicalFixture:h?.lat===40&&h?.lon===-75&&h?.heightM===0&&h?.units==='c'&&h?.weather?.temp===10&&h?.weather?.vis===20000&&h?.lp===0,prayerRows:rec.qa?.cache?.prayerLoaded===true,errors:rec.pageErrors.length===0&&latest?.refined?.errors?.length===0,pairedCard:rec.captures[lane==='clip'?'clipEnd':'refined']?.identityStable===true,clip:lane!=='clip'||Object.values(rec.clipCriteria).every(Boolean)};
  rec.result=Object.values(rec.checks).every(Boolean)?'ACQUIRED':'INCOMPLETE';
 }catch(e){rec.error=String(e.stack||e);rec.result='ERROR';}
 finally{
  if(C)try{await C.context.close();if(video)rec.video=path.relative(dir,await video.path());}catch(e){rec.closeError=String(e);rec.result='ERROR';}
  if(S){await S.settle();rec.isolation=S.verdict();json(path.join(dir,'requests.json'),{verdict:rec.isolation,requests:S.ledger.requests});try{await S.close();}catch(e){rec.closeError=String(e);rec.result='ERROR';}if(!rec.isolation.ok)rec.result='ISOLATION_FAILURE';}
  if(server)await new Promise(r=>server.close(r));json(path.join(dir,'record.json'),rec);
 }
 console.log(JSON.stringify({engine,arm,elevation:f.elevation,lane,result:rec.result,out:dir}));return rec.result;
}
// Pair analysis uses signed differences BEFORE a maximum. No claimed visibility threshold or floating-code result.
function compare(){
 const off=path.resolve(args.compare),rows=[];function visit(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())visit(p);else if(e.name==='refined.card.png'){
  const rel=path.relative(OUT,p),other=path.join(off,rel),a=JSON.parse(fs.readFileSync(path.join(dir,'refined.capture.json'))),b=JSON.parse(fs.readFileSync(path.join(path.dirname(other),'refined.capture.json'))),onRecord=JSON.parse(fs.readFileSync(path.join(dir,'record.json'))),offRecord=JSON.parse(fs.readFileSync(path.join(path.dirname(other),'record.json')));
  const onRaw=onRecord.events.filter(x=>x.tier==='refined'&&x.rawFile).at(-1),offRaw=offRecord.events.filter(x=>x.tier==='refined'&&x.rawFile).at(-1);
  if(onRecord.changes.length||offRecord.changes.length!==3||JSON.stringify(onRecord.source.sha256)!==JSON.stringify(offRecord.source.sha256)||!a.identityStable||!b.identityStable||a.before.utcMs!==b.before.utcMs||onRaw?.utcMs!==a.before.utcMs||offRaw?.utcMs!==b.before.utcMs||JSON.stringify(a.geometry)!==JSON.stringify(b.geometry))throw Error('Pair source/control/alignment/identity/geometry differs: '+rel);
  for(const [surface,onFile,offFile] of [['card',p,other],['raw',path.join(dir,onRaw.rawFile),path.join(path.dirname(other),offRaw.rawFile)]]){
   const c=decodePng(fs.readFileSync(onFile)),o=decodePng(fs.readFileSync(offFile));if(c.width!==325||c.height!==530||o.width!==325||o.height!==530)throw Error('PNG shape');
   const mask=decodePng(fs.readFileSync(path.join(ROOT,'docs/real-sky/evidence/twilight-chroma-seam-20261130/numerical','refined-atmosphere-sun-minus'+Math.abs(onRecord.witness.elevation)+'-gate-mask.png'))),signed=[],heat=new Uint8Array(325*530*4);let max=0,gateMax=0,gateEdges=0;
   for(let y=265;y<530;y++)for(let x=0;x<325;x++){const p=y*325+x,r=[0,1,2].map(k=>c.data[4*p+k]-o.data[4*p+k]);for(const n of [x<324?p+1:null,y<529?p+325:null])if(n!==null){const v=r.map((z,k)=>c.data[4*n+k]-o.data[4*n+k]-z);signed.push([p,n,...v]);max=Math.max(max,...v.map(Math.abs));if(surface==='raw'&&!onRecord.witness.replay&&mask.data[4*p]!==mask.data[4*n]){gateEdges++;gateMax=Math.max(gateMax,...v.map(Math.abs));}}for(let k=0;k<3;k++)heat[4*p+k]=Math.max(0,Math.min(255,128+8*r[k]));heat[4*p+3]=255;}
   fs.writeFileSync(path.join(dir,surface+'.signed-lower-edges.json.gz'),gzipSync(JSON.stringify({schema:'signed-paired-edges/1',order:'[p,n,ER,EG,EB]',definition:'(C[n]-C[p])-(O[n]-O[p])',width:325,rows:signed})));
   fs.writeFileSync(path.join(dir,surface+'.signed-effect-x8.png'),png(heat,325,530));rows.push({case:path.relative(OUT,dir),surface,maxLowerAllEdgeResidual:max,retainedBaselineContour:surface==='raw'&&!onRecord.witness.replay?{edges:gateEdges,maxSignedResidual:gateMax}:null,scope:'All lower edges retained; all-edge maximum descriptive only. Apply the numerical union mask and inspect aligned native-size crops for the defect verdict.'});
  }
 }}}visit(OUT);json(path.join(OUT,'paired-residual-summary.json'),rows);console.log(JSON.stringify({result:'MEASURED',pairs:rows.length}));
}
(async()=>{
 if(args.compare){compare();return;}
 if(fs.existsSync(OUT))throw Error('Output must be a new directory');fs.mkdirSync(OUT,{recursive:true});ownsOutput=true;
 const PW=require(args.playwright||'playwright'),meta={node:process.version,platform:process.platform,arch:process.arch,playwright:require(path.join(path.dirname(require.resolve(args.playwright||'playwright')),'package.json')).version,argv:process.argv.slice(2),atRealUtc:new Date().toISOString()};json(path.join(OUT,'run.json'),meta);
 const frames=JSON.parse(fs.readFileSync(path.join(ROOT,WITNESS))).frames.filter(f=>f.tier==='preview').map(({elevation,utc,utcMs})=>({elevation,utc,utcMs}));
 const levels=(args.elevations||'-3,-4,-5,-6,-7,-8,-9').split(',').map(Number),arms=(args.arms||'main,A:0.1,B,C:0.1').split(','),lanes=(args.lanes||'still').split(','),engines=(args.engines||'chromium,firefox,webkit').split(',');
 if(levels.some(n=>!frames.some(f=>f.elevation===n))||arms.some(a=>!['main','default','B'].includes(a)&&!/^[AC]:(0\.05|0\.1|0\.2)$/.test(a))||lanes.some(l=>!['startup','still','clip'].includes(l))||engines.some(e=>!['chromium','firefox','webkit'].includes(e)))throw Error('Unsupported matrix value');
 if(arms.includes('main')&&!args.baseline)throw Error('--baseline must name the pinned main checkout');
 const chosen=frames.filter(f=>levels.includes(f.elevation));if(args['utc-ms']!=null){const n=Number(args['utc-ms']);if(chosen.length!==1||lanes.some(l=>l!=='still')||!Number.isFinite(n))throw Error('--utc-ms requires one elevation label and still lane');const f=chosen[0];chosen[0]={...f,referenceUtcMs:f.utcMs,utcMs:n,utc:new Date(n).toISOString(),replay:true};}
 let incomplete=false;for(const engine of engines)for(const arm of arms)for(const f of chosen)for(const lane of lanes)if(await run(PW,engine,arm,f,lane)!=='ACQUIRED')incomplete=true;
 // A browser launch failure may leave the imported isolation helper's refusing proxy open; every receipt is already saved.
 process.stdout.write('',()=>process.stderr.write('',()=>process.exit(incomplete?2:0)));
})().catch(e=>{if(ownsOutput)json(path.join(OUT,'setup-error.json'),{result:'ERROR',error:String(e.stack||e)});console.error(e);process.exitCode=1;});
