/** Native acquisition for R003C. A completed acquisition is not an optical or owner verdict.
 * Product entries are streamed by HTTP, never returned through a DevTools route body.
 * This module launches nothing on import. Native execution belongs to the explicit campaign CLI.
 */
import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { performance } from 'node:perf_hooks';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const json = value => JSON.stringify(value,(_k,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a.localeCompare(b))):v);
const errorRow = error => ({name:error?.name??'Error',message:error?.message??String(error),code:error?.code??null});
const pause = ms => new Promise(resolve=>setTimeout(resolve,ms));
const isLoopback = host => ['127.0.0.1','::1','::ffff:127.0.0.1','[::1]'].includes(host);
const mime = {'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript',
  '.json':'application/json','.wasm':'application/wasm','.ttf':'font/ttf','.woff':'font/woff','.woff2':'font/woff2',
  '.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'};
async function fileHash(file) {
  const digest=createHash('sha256');let bytes=0;
  for await(const chunk of createReadStream(file)){digest.update(chunk);bytes+=chunk.length;}
  return {sha256:digest.digest('hex'),bytes};
}
async function limit(promise,ms,label) {
  let timer;try{return await Promise.race([promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(new Error(label+' timed out')),ms);})]);}
  finally{clearTimeout(timer);}
}
function ownServer(server,role) {
  const ledger={role,failures:[],arrivals:[],served:[],openSockets:0,closed:false},sockets=new Set();let closing;
  const fail=error=>ledger.failures.push(errorRow(error));
  server.on('error',fail);
  server.on('connection',socket=>{
    sockets.add(socket);ledger.openSockets=sockets.size;
    socket.on('error',error=>{if(!(socket.refused&&error.code==='ECONNRESET'))fail(error);socket.destroy();});
    socket.once('close',()=>{sockets.delete(socket);ledger.openSockets=sockets.size;});
  });
  server.on('clientError',(error,socket)=>{fail(error);socket.destroy();});
  return {ledger,fail,async listen(){server.listen(0,'127.0.0.1');await once(server,'listening');return 'http://127.0.0.1:'+server.address().port;},
    close(){return closing??=(async()=>{
      const closed=server.listening?new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve())):Promise.resolve();
      const settlements=[...sockets].map(socket=>new Promise(resolve=>{socket.once('close',resolve);socket.destroy();}));
      try{await limit(Promise.all([closed,...settlements]),5000,role+' close');}
      catch(error){fail(error);throw error;}finally{ledger.closed=!server.listening&&sockets.size===0;}
    })();}};
}
function send(res,status,type,body){res.writeHead(status,{'content-type':type,'cache-control':'no-store','access-control-allow-origin':'*'});res.end(body);}
function escapeHTML(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

/** Validate bound files before listening, then hash the bytes of every completed stream. */
export async function createStreamSite({builds,fontBytes}) {
  const roots={},expectedFiles={},pending=new Set();
  for(const [variant,build] of Object.entries(builds??{})){
    if(!/^[A-Za-z0-9_-]+$/.test(variant)||!build?.identity?.entries)throw new Error('Missing build identity: '+variant);
    roots[variant]=await fs.realpath(build.root);
    if(build.identity.generatedSha256){
      const inventory=await fs.readFile(path.join(roots[variant],'GENERATED.json'));
      if(hash(inventory)!==build.identity.generatedSha256)throw new Error('Generated asset inventory identity mismatch: '+variant);
      expectedFiles[variant]=JSON.parse(inventory).files??{};
    }else expectedFiles[variant]={};
    const expected={...build.identity.entries,...(build.identity.sheetSha256?{'real-sky/native-sky.css':{sha256:build.identity.sheetSha256}}:{})};
    for(const [entry,identity] of Object.entries(expected)){
      if(!['index.html','offline.html','real-sky/native-sky.css'].includes(entry)||!/^[a-f0-9]{64}$/.test(identity?.sha256))throw new Error('Invalid bound entry identity');
      const actual=await fileHash(path.join(roots[variant],entry));
      if(actual.sha256!==identity.sha256||identity.bytes!=null&&actual.bytes!==identity.bytes)throw new Error('Build identity digest mismatch: '+variant+'/'+entry);
    }
  }
  const server=http.createServer((req,res)=>{handle(req,res).catch(error=>{owner.fail(error);if(!res.headersSent)send(res,500,'text/plain','stream failed');else res.destroy();});});
  const owner=ownServer(server,'site');
  async function handle(req,res){
    res.on('error',owner.fail);
    if(req.method!=='GET'&&req.method!=='HEAD')return send(res,405,'text/plain','method refused');
    let pathname;try{pathname=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);}catch{return send(res,404,'text/plain','invalid path');}
    if(pathname.includes('\\')||pathname.split('/').includes('..'))return send(res,404,'text/plain','outside tree');
    if(pathname==='/favicon.ico')return send(res,204,'image/x-icon','');
    if(pathname==='/__fixture/font.ttf')return send(res,200,'font/ttf',fontBytes);
    if(pathname==='/host'){
      const q=new URL(req.url,'http://127.0.0.1').searchParams,src=q.get('src');
      if(!src||!/^\/[A-Za-z0-9_-]+\/(?:index|offline)\.html#/.test(src))return send(res,400,'text/plain','bad host source');
      return send(res,200,'text/html',`<!doctype html><meta charset="utf-8"><style>html,body{margin:0;width:400px;height:600px;overflow:hidden}body{background-color:#506259;background-image:repeating-linear-gradient(32deg,#52695f 0 3px,#3e5147 3px 6px,#68756a 6px 9px)}iframe{position:absolute;left:37px;top:35px;width:325px;height:530px;border:0;background:transparent}</style><iframe title="Native Salah card" src="${escapeHTML(src)}"></iframe>`);
    }
    const [,variant,...parts]=pathname.split('/'),relative=parts.join('/'),root=roots[variant];
    if(!root||!relative||!(/^(?:index\.html|offline\.html|config\.js|real-sky\/.+|moon\/.+)$/.test(relative)))return send(res,404,'text/plain','not a product asset');
    let file;try{file=await fs.realpath(path.join(root,relative));}catch{return send(res,404,'text/plain','missing asset');}
    if(!file.startsWith(root+path.sep))return send(res,404,'text/plain','outside tree');
    const stat=await fs.stat(file);if(!stat.isFile())return send(res,404,'text/plain','not a file');
    const receipt={path:variant+'/'+relative,variant,bytes:0,sha256:null,complete:false};owner.ledger.served.push(receipt);
    const expected=expectedFiles[variant][relative]?.sha256??builds[variant].identity.entries[relative]?.sha256??(relative==='real-sky/native-sky.css'?builds[variant].identity.sheetSha256:null);
    res.writeHead(200,{'content-type':mime[path.extname(relative)]??'application/octet-stream','content-length':stat.size,'cache-control':'no-store'});
    if(req.method==='HEAD'){receipt.head=true;res.end();return;}
    const stream=createReadStream(file,{highWaterMark:64*1024}),digest=createHash('sha256');
    let settle;const settlement=new Promise(resolve=>{settle=resolve;});pending.add(settlement);
    const done=()=>{pending.delete(settlement);settle();};
    const finished=()=>{if(receipt.readComplete&&res.writableFinished){receipt.complete=receipt.bytes===stat.size;done();}};
    stream.on('data',chunk=>{receipt.bytes+=chunk.length;digest.update(chunk);});
    stream.on('error',error=>{owner.fail(error);res.destroy();});
    stream.on('end',()=>{receipt.sha256=digest.digest('hex');receipt.readComplete=true;if(expected&&receipt.sha256!==expected)owner.fail(new Error('Served identity mismatch: '+receipt.path));finished();});
    res.on('finish',finished);
    res.on('close',()=>{if(!res.writableFinished){owner.fail(new Error('Incomplete streamed response: '+receipt.path));done();}stream.destroy();});
    stream.pipe(res);
  }
  try{return {origin:await owner.listen(),ledger:owner.ledger,close:owner.close,async settle(){await limit(Promise.all([...pending]),5000,'stream settlement');}};}catch(error){await owner.close();throw error;}
}

export async function createRefusingProxy(){
  const server=http.createServer((req,res)=>{record(req);send(res,403,'text/plain','refused');});
  const owner=ownServer(server,'proxy');
  const record=req=>{req.socket.refused=true;owner.ledger.arrivals.push({method:req.method,target:req.url,at:performance.now()});};
  for(const event of ['connect','upgrade'])server.on(event,(req,socket)=>{record(req);socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n',()=>socket.destroy());});
  try{return {origin:await owner.listen(),ledger:owner.ledger,close:owner.close};}catch(error){await owner.close();throw error;}
}

function civilDays(cell){
  const d=new Date(cell.date+'T12:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==cell.date)throw new Error('Invalid fixture date');
  const day=date=>`${String(date.getUTCDate()).padStart(2,'0')}-${String(date.getUTCMonth()+1).padStart(2,'0')}-${date.getUTCFullYear()}`;
  const current=day(d);d.setUTCDate(d.getUTCDate()+1);return [current,day(d)];
}
function validPrayer(record,requestedDate,cell){
  const g=record?.date?.gregorian,h=record?.date?.hijri;
  return g?.date===requestedDate&&String(g.day).padStart(2,'0')===requestedDate.slice(0,2)&&+g.month?.number===+requestedDate.slice(3,5)&&String(g.year)===requestedDate.slice(6)&&
    record.meta?.timezone===cell.site.zone&&typeof h?.date==='string'&&+h.day>=1&&+h.day<=30&&+h.month?.number>=1&&+h.month?.number<=12&&+h.year>0&&typeof h.month.en==='string'&&
    ['Fajr','Sunrise','Dhuhr','Asr','Sunset','Maghrib','Isha'].every(key=>/^(?:[01]\d|2[0-3]):[0-5]\d(?:\s|$)/.test(record.timings?.[key]??''));
}
/** A small finite fixture policy; a product entry can only take the HTTP continue branch. */
export function createFixturePolicy({origin,cell,prayerFixture,state={prayerAvailable:true}}){
  const dates=civilDays(cell),css=[['Inter',400],['Inter',600],['Fraunces',600]].map(([family,weight])=>
    `@font-face{font-family:"${family}";font-style:normal;font-weight:${weight};src:url("${origin}/__fixture/font.ttf") format("truetype");font-display:swap}`).join('\n');
  return async raw=>{
    let u;try{u=new URL(raw);}catch{return {action:'abort',reason:'invalid-url'};}
    if(u.origin===origin)return {action:'continue',reason:'owned-loopback-stream'};
    if(['data:','blob:','about:'].includes(u.protocol))return {action:'continue',reason:'local-scheme'};
    if(u.origin==='https://fonts.googleapis.com'&&u.pathname==='/css2')return {action:'fulfill',contentType:'text/css',body:css,reason:'local-font-stylesheet',fixtureSha256:hash(css)};
    const requested=u.pathname.match(/^\/v1\/timings\/(\d{2}-\d{2}-\d{4})$/)?.[1];
    if(u.origin==='https://api.aladhan.com'&&requested){
      if(!dates.includes(requested)||+u.searchParams.get('latitude')!==+cell.site.lat||+u.searchParams.get('longitude')!==+cell.site.lon||String(u.searchParams.get('method'))!==String(cell.site.method)||!['0',null].includes(u.searchParams.get('school')))return {action:'abort',reason:'prayer-request-binding-mismatch'};
      if(state.prayerAvailable===false)return {action:'fulfill',status:503,contentType:'application/json',body:'{"code":503,"status":"deliberate timetable-loss fixture"}',reason:'deliberate-prayer-withdrawal'};
      try{
        const value=await prayerFixture(cell,requested),data=value?.data??value;
        if(!validPrayer(data,requested,cell))return {action:'abort',reason:'prayer-payload-binding-mismatch'};
        let payload=structuredClone(data),status=200,diagnosticControl;
        if(cell.kind==='fixture-control'){
          diagnosticControl=cell.fixtureControl;
          if(diagnosticControl==='wrong-date'){
            const wrong=new Date(cell.date+'T12:00:00Z');wrong.setUTCDate(wrong.getUTCDate()-1);
            const wrongDate=`${String(wrong.getUTCDate()).padStart(2,'0')}-${String(wrong.getUTCMonth()+1).padStart(2,'0')}-${wrong.getUTCFullYear()}`;
            const altered=await prayerFixture(cell,wrongDate);payload=altered?.data??altered;
          }else if(diagnosticControl==='missing-hijri')delete payload.date.hijri;
          else if(diagnosticControl==='missing-next-day'&&requested===dates[1]){payload=null;status=503;}
          else if(diagnosticControl!=='missing-next-day')throw new Error('Unknown fixture control');
        }
        const body=JSON.stringify({code:status,status:status===200?'OK':'deliberate missing next day',data:payload});if(Buffer.byteLength(body)>64*1024)throw new Error('Prayer fixture exceeds small-fixture limit');
        return {action:'fulfill',status,contentType:'application/json',body,reason:diagnosticControl?'negative-calendar-fixture':'local-prayer-fixture',fixtureSha256:hash(body),requestedDate:requested,diagnosticControl};
      }catch(error){return {action:'abort',reason:'prayer-fixture-error',error:errorRow(error)};}
    }
    return {action:'abort',reason:'unexpected-network-request'};
  };
}

/** Listeners stay attached through context close; settle includes late route/address failures. */
export async function bindContextRoutes(context,{policy,network,label}){
  const routed=new WeakMap(),pending=new Set(),active=new Set();let closing=false;
  const failure=error=>network.failures.push({...errorRow(error),context:label});
  const track=promise=>{const owned=Promise.resolve(promise).catch(failure);pending.add(owned);owned.finally(()=>pending.delete(owned));return owned;};
  const ended=request=>{
    active.delete(request);const raw=request.url(),disposition=routed.get(request);
    if(!disposition&&!/^(data|blob|about):/.test(raw))network.unexpected.push({url:raw,reason:'unrouted-request',context:label});
  };
  context.on('request',request=>active.add(request));
  context.on('requestfinished',ended);
  context.on('requestfailed',request=>{ended(request);failure(new Error('Request failed: '+request.url()+' '+(request.failure?.()?.errorText??'unknown')));});
  context.on('close',()=>{if(!closing)failure(new Error('Context closed before acquisition settled'));});
  context.on('response',response=>track((async()=>{
    const disposition=routed.get(response.request());
    if(disposition?.action==='fulfill')return; // fixture responses have no remote socket to attest
    const address=await response.serverAddr();
    if(address?.ipAddress&&!isLoopback(address.ipAddress))network.unexpected.push({url:response.url(),reason:'response-off-loopback',address,context:label});
    if(!address&&/^https?:/.test(response.url()))failure(new Error('HTTP response has no observable socket address: '+response.url()));
  })()));
  await context.route('**/*',route=>track((async()=>{
    const request=route.request();let decision;
    try{
      decision=await policy(request.url());routed.set(request,decision);
      network.requests.push({url:request.url(),type:request.resourceType?.()??null,context:label,...decision,body:undefined});
      if(decision.action==='continue')await route.continue();
      else if(decision.action==='fulfill'){
        if(Buffer.byteLength(decision.body??'')>64*1024)throw new Error('Route fixture too large');
        await route.fulfill({status:decision.status??200,contentType:decision.contentType,headers:{'access-control-allow-origin':'*','cache-control':'no-store'},body:decision.body});
      }else{network.unexpected.push({url:request.url(),reason:decision.reason,context:label});await route.abort('blockedbyclient');}
    }catch(error){failure(error);try{await route.abort('failed');}catch(abortError){failure(abortError);}}
  })()));
  if(typeof context.routeWebSocket!=='function')throw new Error('Playwright routeWebSocket is required before creating a page');
  await context.routeWebSocket(/.*/,socket=>track((async()=>{network.unexpected.push({url:socket.url(),reason:'websocket-refused',context:label});await socket.close();})()));
  return {beginClose(){closing=true;},async settle(){await limit((async()=>{while(pending.size)await Promise.all([...pending]);})(),5000,'route settlement');
    if(active.size)failure(new Error(active.size+' requests did not settle'));},pending:()=>pending.size};
}

export function admitSample(s,cell){
  const failures=[],need=(ok,why)=>{if(!ok)failures.push(why);},[today,tomorrow]=civilDays(cell),q=s?.qa,d=q?.dateTruth;
  need(q?.cache?.prayerLoaded===true&&q.cache.prayerStale===false&&q.cache.prayerDate===today,'current timetable');
  need(q?.zone?.live===cell.site.zone,'live timezone');need(q?.sim?.startsWith(today+' '),'scene date');
  if(['pair','fixture-control'].includes(cell.kind))need(q?.sim===today+' '+cell.time,'exact frozen scene time');
  need(d?.requestedGregorianDay===today&&d?.loadedGregorianDay===today&&d?.timezone===cell.site.zone,'dateTruth day and zone');
  need(typeof d?.gregorianText==='string'&&d.gregorianText.length>0&&s?.footer?.gregorian===d.gregorianText,'Gregorian footer');
  need(typeof d?.hijriText==='string'&&d.hijriText.length>0&&s?.footer?.hijri===d.hijriText,'Hijri footer');
  const after=cell.time>='18:00';
  need(d?.beforeOrAfterMaghrib===(after?'after':'before')&&d?.maghribRollAvailable===true&&d?.maghribRollApplied===after&&d?.unavailableReason===null&&
    d?.selectedSource===(after?'tomorrow':'today')&&d?.selectedGregorianDay===(after?tomorrow:today)&& (after?d?.previewDay===null:!!d?.previewDay),'calendar boundary and next-day fixture');
  need(s?.fonts?.classApplied===true&&[['Inter','400'],['Inter','600'],['Fraunces','600']].every(([family,weight])=>s.fonts?.faces?.some(f=>f.family.replace(/["']/g,'')===family&&f.weight===weight&&f.status==='loaded')),'loaded fixture font faces');
  need(s?.card?.width===325&&s?.card?.height===530,'325x530 card');
  need(s?.servedEntry===true,'delivered entry digest');
  need(Array.isArray(s?.phase?.canvases)&&s.phase.canvases.length>0&&s.phase.canvases.every(c=>c.width>0&&c.height>0&&c.readable===true&&/^[a-f0-9]{64}$/.test(c.sha256??'')),'canvas backing byte identities');
  need(s?.phase?.moon&&s.phase.moon.status!=='pending'&&s.phase.moon.quality!=='pending','observed Moon tier');
  need(!s?.classes?.some(c=>['sky-pending','sky-initializing'].includes(c)),'settled scene');
  need(Number.isFinite(s?.fan?.scalar)&&Number.isFinite(s?.fan?.opacity),'fan scalar and opacity observations');
  return {ok:failures.length===0,failures};
}
export function comparePhases(samples){
  if(samples.length<2)return {ok:false,failures:['missing paired samples']};
  const failures=[],reference=samples[0]?.phase;
  for(const [i,sample] of samples.entries()){
    if(!reference?.frozen||sample.phase?.frozen!==true)failures.push('sample '+i+': not a frozen pair');
    if(json(sample.phase)!==json(reference))failures.push('sample '+i+': backing, cloud, star, rain, animation phase or Moon tier mismatch');
  }
  return {ok:failures.length===0,failures};
}

function validateCell(cell,builds){
  if(!cell||!/^[-A-Za-z0-9_]+$/.test(cell.id??'')||!['pair','withdrawal','fixture-control','motion'].includes(cell.kind))throw new Error('Invalid cell identity or kind');
  if(!['chromium','firefox','webkit'].includes(cell.engine)||![1,2].includes(cell.dpr)||!['index.html','offline.html'].includes(cell.entry))throw new Error('Invalid engine, DPR or entry');
  civilDays(cell);
  const parts=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:cell.site?.zone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new Date(cell.utcMs)).map(p=>[p.type,p.value]));
  if(`${parts.year}-${parts.month}-${parts.day}`!==cell.date||`${parts.hour}:${parts.minute}`!==cell.time)throw new Error('Cell date/time does not match its UTC and timezone');
  if(!Number.isFinite(cell.site.lat)||!Number.isFinite(cell.site.lon)||Math.abs(cell.site.lat)>90||Math.abs(cell.site.lon)>180||cell.site.method==null)throw new Error('Invalid site fixture');
  if(!['broken','clear','overcast','rain','thunder'].includes(cell.weather)||!['forced','natural'].includes(cell.mode)||!['static','full','reduced','override','snap'].includes(cell.motion))throw new Error('Invalid condition fixture');
  if(cell.kind==='fixture-control'&&!['wrong-date','missing-hijri','missing-next-day'].includes(cell.fixtureControl))throw new Error('Invalid negative fixture control');
  const variants=cell.kind==='pair'?['B','A1',...(cell.controls?['alpha1','opacity1']:[])]:cell.kind==='fixture-control'?['B']:cell.kind==='withdrawal'?['A1',...(cell.action==='no-timetable'?['resetRevert']:[])]:['B','A1'];
  for(const variant of variants)if(!builds[variant]?.identity?.entries?.[cell.entry]?.sha256)throw new Error('Missing build identity: '+variant+'/'+cell.entry);
  return variants;
}

export async function runCell(options){
  const result={schema:'r003c-optical-browser-cell/1',status:'NOT_RUN',reason:'Acquisition has not started',
    observations:{acquisitionOnly:true,cellId:options.cell?.id,rowIds:options.cell?.rowIds??[],samples:[],traces:[]},
    artifacts:[],network:{requests:[],unexpected:[],proxyArrivals:[],failures:[],served:[]},
    cleanup:{contextsClosed:0,browserClosed:false,siteClosed:false,proxyClosed:false,errors:[]}};
  try{validateCell(options.cell,options.builds??{});if(options.signal?.aborted)throw new Error('Cell interrupted before acquisition');}catch(error){result.reason=error.message;return result;}
  return acquireCell(options,result);
}

/** Live captures offset epoch only: performance, timers and rAF retain their native clocks. */
export function installEpochOffset({utcMs}){
  const Original=Date,offset=utcMs-Original.now();
  function EpochDate(...args){if(new.target)return args.length?new Original(...args):new Original(Original.now()+offset);return new Original(Original.now()+offset).toString();}
  Object.setPrototypeOf(EpochDate,Original);EpochDate.prototype=Original.prototype;EpochDate.now=()=>Original.now()+offset;
  globalThis.Date=EpochDate;globalThis.__r003cEpoch={kind:'epoch-offset-only',offsetMs:offset,utcMs,monotonicUntouched:true,workerClock:'not replaced'};
}

export function installWriteProbe(){
  const s=globalThis.__r003c={frame:0,lastWrite:null,writes:[],frames:[],faults:[],active:false,truncated:false};
  const original=CSSStyleDeclaration.prototype.setProperty;
  CSSStyleDeclaration.prototype.setProperty=function(key,value,priority){
    const target=document.querySelector('.c');
    if(s.faultWeather&&key==='--rain-op'&&this===target?.style){
      const stack=new Error().stack??'';
      if(stack.includes('withdrawWeatherEffects')){s.faults.push({kind:'weather-reset-before-anticrep',frame:s.frame,nowMs:performance.now(),stack});throw new Error('R003C deliberate weather-withdrawal reset fault');}
    }
    const result=original.call(this,key,value,priority);
    if(key==='--anticrep'&&this===target?.style){
      const write={value:Number(value),specified:String(value),frame:s.frame,nowMs:performance.now(),dateMs:Date.now()};
      s.lastWrite=write;if(s.writes.length<50000)s.writes.push(write);else s.truncated=true;
    }
    return result;
  };
  s.start=()=>{
    s.active=true;s.frames=[];s.writes=[];s.started=performance.now();
    const tick=timestamp=>{
      if(!s.active)return;
      const c=document.querySelector('.c'),fan=c?.querySelector('.anticrep'),style=fan&&getComputedStyle(fan);s.frame++;
      const row={frame:s.frame,nowMs:performance.now(),rafTimestamp:timestamp,dateMs:Date.now(),scalar:c?Number(c.style.getPropertyValue('--anticrep')):null,
        opacity:style?Number(style.opacity):null,display:style?.display??null,visibility:style?.visibility??null,classes:c?[...c.classList]:[],
        lastWrite:s.lastWrite,prayerLoaded:typeof today!=='undefined'&&!!today,frameGapMs:s.frames.length?timestamp-s.frames.at(-1).rafTimestamp:null};
      if(s.frames.length<50000)s.frames.push(row);else s.truncated=true;
      requestAnimationFrame(tick);
    };requestAnimationFrame(tick);
  };
}

/** Explicit synthetic fault/scene stimuli. These call the existing authored state owners. */
export function applyNativeStimulus({action,utcMs,snap=false,nextWeather}){
  const s=window.__r003c,c=document.querySelector('.c'),fan=c.querySelector('.anticrep'),css=getComputedStyle(fan);
  s.before={scalar:Number(c.style.getPropertyValue('--anticrep')),opacity:Number(css.opacity),display:css.display,fast:c.classList.contains('fast'),
    transitionSeconds:Math.max(...css.transitionDuration.split(',').map(x=>parseFloat(x)*(x.trim().endsWith('ms')?.001:1)))};
  s.stimulusFrame=s.frame+1;s.stimulus={afterObservedFrame:s.frame,nowMs:performance.now(),dateMs:Date.now(),action};
  if(action==='scene')s.actionResult=window.SalahClock.set({rate:snap?1:0,utcMs:utcMs+60000});
  else if(action==='no-timetable'){s.faultWeather=true;today=null;tomorrow=null;lastDate=null;_prayerStale=true;_renderDirty=true;render();}
  else if(action==='weather'){weather=null;weatherTrack=null;weatherSynthetic=null;_wxDecisionCache=null;_renderDirty=true;reconcileCloudPublication();render();}
  else if(action==='weather-transition'){Object.assign(SIM,{wx:String(nextWeather.wx),cloud:String(nextWeather.cloud),humid:String(nextWeather.humid),precip:String(nextWeather.precip)});startWeather(true);_wxDecisionCache=null;_renderDirty=true;render();}
  else throw new Error('Unsupported native stimulus: '+action);
}

/** Read copied canvas RGBA without acquiring or changing a product canvas context. */
export async function readCanvasBackings(){
  return Promise.all([...document.querySelectorAll('canvas')].map(async canvas=>{
    const box=canvas.getBoundingClientRect(),row={className:canvas.className,width:canvas.width,height:canvas.height,rect:{x:box.x,y:box.y,width:box.width,height:box.height},readable:false};
    try{
      if(!canvas.width||!canvas.height)throw new Error('Empty canvas backing');
      const copy=document.createElement('canvas');copy.width=canvas.width;copy.height=canvas.height;
      const context=copy.getContext('2d',{willReadFrequently:true});context.drawImage(canvas,0,0);
      const bytes=context.getImageData(0,0,copy.width,copy.height).data;
      const digest=await crypto.subtle.digest('SHA-256',bytes);row.sha256=[...new Uint8Array(digest)].map(b=>b.toString(16).padStart(2,'0')).join('');
      row.nonzeroAlpha=0;for(let i=3;i<bytes.length;i+=4)if(bytes[i])row.nonzeroAlpha++;row.readable=true;
    }catch(error){row.error=String(error.message??error);}
    return row;
  }));
}

const weatherParameters={broken:{wx:2,cloud:50,humid:65,precip:0},clear:{wx:0,cloud:0,humid:40,precip:0},
  overcast:{wx:3,cloud:100,humid:75,precip:0},rain:{wx:61,cloud:75,humid:88,precip:3},thunder:{wx:95,cloud:85,humid:90,precip:5}};
function sceneFragment(cell){
  const w=weatherParameters[cell.weather],q=new URLSearchParams({lat:String(cell.site.lat),lon:String(cell.site.lon),label:cell.site.id,method:String(cell.site.method),tz:cell.site.zone,qa:'1',
    simWx:String(w.wx),simCloud:String(w.cloud),simHumid:String(w.humid),simPrecip:String(w.precip),simWind:'3',simWindDir:'225'});
  if(['pair','fixture-control'].includes(cell.kind))q.set('simTime',cell.time);
  if(cell.motion==='snap')q.set('timeScale','1');
  if(cell.motion==='override')q.set('motion','full');
  if(cell.mode==='forced')q.set('debugOptic','anticrep');
  return '#'+q;
}

/** Read-only text runs. Raw fill alpha and group opacity are separate observations. */
export function observeTextRuns(){
  const c=document.querySelector('.c');if(!c)return [];
  const card=c.getBoundingClientRect();
  const ownerPath=element=>{const indices=[];let el=element;while(el!==c&&el.parentElement){indices.unshift([...el.parentElement.children].indexOf(el));el=el.parentElement;}return el===c?indices:null;};
  const text=[];let serial=0;
  for(const [region,selector] of [['header','.h'],['footer','.d'],...Array.from({length:6},(_,i)=>['row'+(i+1),'.times .p:nth-child('+(i+1)+')'])]){
    const parent=document.querySelector(selector);if(!parent)continue;
    const walker=document.createTreeWalker(parent,NodeFilter.SHOW_TEXT);let node;
    while((node=walker.nextNode()))if(node.textContent.trim()){
      const el=node.parentElement,cs=getComputedStyle(el),range=document.createRange();range.selectNodeContents(node);
      const opacity=(()=>{let value=1,p=el;while(p){value*=Number(getComputedStyle(p).opacity);if(p===c)break;p=p.parentElement;}return value;})();
      const cv=document.createElement('canvas');cv.width=cv.height=1;const cx=cv.getContext('2d');cx.fillStyle=cs.webkitTextFillColor||cs.color;cx.fillRect(0,0,1,1);
      const rgba=[...cx.getImageData(0,0,1,1).data];rgba[3]/=255;
      for(const [rangeIndex,r] of [...range.getClientRects()].entries())if(r.width&&r.height)text.push({id:region+'-'+(++serial),region,text:node.textContent.trim(),rect:{x:r.x-card.x,y:r.y-card.y,width:r.width,height:r.height},
        ownerPath:ownerPath(el),nodeIndex:[...el.childNodes].indexOf(node),rangeIndex,
        color:rgba,cssColor:cs.color,textFillColor:cs.webkitTextFillColor,fontSize:cs.fontSize,fontWeight:cs.fontWeight,effectiveOpacity:opacity,textShadow:cs.textShadow});
    }
  }
  return text;
}

/** Deliberate contrast-only mutation. The original owners and ancestor styles are never changed. */
export function contrastDiagnostic({action,texts=[],target=null,dpr=1}){
  const key='__r003cContrastDiagnostic',selector='.h,.h *,.d,.d *,.times .p,.times .p *';
  const box=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height};};
  const same=(a,b)=>['x','y','width','height'].every(k=>Number.isFinite(a?.[k])&&Math.abs(a[k]-b[k])<=.02);
  const ownerFor=text=>{let owner=document.querySelector('.c');if(!Array.isArray(text?.ownerPath))throw new Error('Unbound text owner');
    for(const index of text.ownerPath){if(!Number.isInteger(index)||index<0)throw new Error('Invalid text owner path');owner=owner?.children[index];}
    const node=owner?.childNodes[text.nodeIndex];if(!node||node.nodeType!==3||node.textContent.trim()!==text.text)throw new Error('Text owner changed before contrast diagnostic');return {owner,node};};
  if(action==='end'){
    const state=globalThis[key];if(!state)return {complete:true,removed:0};
    const errors=[];for(const node of [...state.nodes,state.style])if(node)try{node.remove();}catch(error){errors.push(String(error.message??error));}
    for(const saved of [...state.restores].reverse())try{
      if(saved.value==='')saved.el.style.removeProperty(saved.property);else saved.el.style.setProperty(saved.property,saved.value,saved.priority);
      if(saved.el.style.getPropertyValue(saved.property)!==saved.value||saved.el.style.getPropertyPriority(saved.property)!==saved.priority)errors.push('Original text style did not restore');
    }catch(error){errors.push(String(error.message??error));}
    for(const saved of state.attributes)try{
      if(!saved.present&&saved.el.style.length===0)saved.el.removeAttribute('style');
      if(saved.el.hasAttribute('style')!==saved.present)errors.push('Original style-attribute presence did not restore');
    }catch(error){errors.push(String(error.message??error));}
    const remaining=[...state.nodes,state.style].filter(node=>node?.parentElement).length;
    if(!remaining&&errors.length===0)delete globalThis[key];return {complete:errors.length===0&&remaining===0,removed:state.nodes.length+(state.style?1:0),restoredProperties:state.restores.length,remaining,errors};
  }
  if(action==='begin'){
    if(globalThis[key]||document.getElementById('r003c-contrast-diagnostic'))return {ok:false,reason:'existing contrast diagnostic not owned by this capture'};
    if(!CSS.supports('-webkit-text-fill-color','transparent'))return {ok:false,reason:'text fill suppression unsupported'};
    const state={nodes:[],style:null,restores:[],attributes:[]};globalThis[key]=state;
    if(target){
      const {owner}=ownerFor(target),descendants=[...owner.querySelectorAll('*')].map(el=>({el,fill:getComputedStyle(el).webkitTextFillColor,shadow:getComputedStyle(el).textShadow}));
      const set=(el,property,value)=>{if(!state.attributes.some(saved=>saved.el===el))state.attributes.push({el,present:el.hasAttribute('style')});
        state.restores.push({el,property,value:el.style.getPropertyValue(property),priority:el.style.getPropertyPriority(property)});el.style.setProperty(property,value,'important');};
      set(owner,'-webkit-text-fill-color','transparent');set(owner,'text-shadow','none');
      // Suppressing an owner's own text must not change its child markers or their shadows.
      for(const child of descendants){set(child.el,'-webkit-text-fill-color',child.fill);set(child.el,'text-shadow',child.shadow);}
      state.target=target;state.owner=owner;
      return {ok:getComputedStyle(owner).webkitTextFillColor==='rgba(0, 0, 0, 0)',isolatedOwner:true,ownerPath:target.ownerPath,
        descendantsPreserved:descendants.length,method:'only target owner fill/shadow suppressed; every other native glyph/backdrop input retained'};
    }
    state.style=document.createElement('style');
    state.style.id='r003c-contrast-diagnostic';state.style.textContent=selector+'{-webkit-text-fill-color:transparent!important;text-shadow:none!important}';document.head.append(state.style);
    const targets=[...document.querySelectorAll(selector)];
    return {ok:targets.length>0&&targets.every(el=>getComputedStyle(el).webkitTextFillColor==='rgba(0, 0, 0, 0)'),count:targets.length,
      method:'text fill and text shadow suppressed; original opacity, blend, backdrop and stacking contexts retained'};
  }
  if(action!=='swatches'||!globalThis[key])return {ok:false,reason:'contrast suppression was not installed',texts:[]};
  const state=globalThis[key],card=document.querySelector('.c'),cardBox=box(card),readings=[];
  if(state.owner&&(texts.length!==1||texts[0].id!==state.target.id))return {ok:false,reason:'isolated capture requires exactly its target swatch',texts:[]};
  for(const text of texts){
    const reading={id:text.id,plannedRect:text.rect,geometryVerified:false,sampleRect:null};readings.push(reading);
    try{
      if(![1,2].includes(dpr)||!Array.isArray(text.ownerPath))throw new Error('Unbound text owner or DPR');
      const {owner,node}=ownerFor(text);
      const range=document.createRange();range.selectNodeContents(node);const current=range.getClientRects()[text.rangeIndex];
      const original=current&&{x:current.x-cardBox.x,y:current.y-cardBox.y,width:current.width,height:current.height};
      if(!same(original,text.rect))throw new Error('Text geometry changed before swatch placement');
      const rawFill=text.textFillColor&&text.textFillColor!=='currentcolor'?text.textFillColor:text.cssColor;
      if(!rawFill||!CSS.supports('background-color',rawFill))throw new Error('Raw text fill is not a supported color');
      const swatch=document.createElement('span');state.nodes.push(swatch);swatch.className='r003c-contrast-swatch';swatch.setAttribute('aria-hidden','true');
      for(const [property,value] of Object.entries({all:'initial',position:'absolute',display:'block',left:'0px',top:'0px',width:text.rect.width+'px',height:text.rect.height+'px',
        'box-sizing':'border-box',margin:'0px',padding:'0px',border:'0px',opacity:'1','background-color':rawFill,'background-image':'none',
        'pointer-events':'none','z-index':'auto','mix-blend-mode':'normal',filter:'none','backdrop-filter':'none','-webkit-backdrop-filter':'none',transform:'none','box-shadow':'none','border-radius':'0px'}))swatch.style.setProperty(property,value,'important');
      owner.append(swatch);
      const zero=box(swatch);swatch.style.setProperty('left',(cardBox.x+text.rect.x-zero.x)+'px','important');swatch.style.setProperty('top',(cardBox.y+text.rect.y-zero.y)+'px','important');
      const pageRect=box(swatch),actual={x:pageRect.x-cardBox.x,y:pageRect.y-cardBox.y,width:pageRect.width,height:pageRect.height};
      const inset=1/dpr,sampleRect={x:actual.x+inset,y:actual.y+inset,width:actual.width-2*inset,height:actual.height-2*inset};
      const interior=Math.floor((sampleRect.x+sampleRect.width)*dpr)>Math.ceil(sampleRect.x*dpr)&&Math.floor((sampleRect.y+sampleRect.height)*dpr)>Math.ceil(sampleRect.y*dpr);
      const cs=getComputedStyle(swatch),ownStyles=cs.opacity==='1'&&cs.mixBlendMode==='normal'&&cs.filter==='none';
      reading.actualRect=actual;reading.pageRect=pageRect;reading.sampleRect=sampleRect;reading.rawFill=rawFill;reading.opacityAppliedBy='original browser ancestor groups';
      reading.geometryVerified=same(actual,text.rect)&&interior&&sampleRect.x>=0&&sampleRect.y>=0&&sampleRect.x+sampleRect.width<=cardBox.width&&sampleRect.y+sampleRect.height<=cardBox.height&&ownStyles;
      if(!reading.geometryVerified)reading.error='Swatch geometry, interior pixel extent or own composition did not qualify';
    }catch(error){reading.error=String(error.message??error);}
  }
  // Two overlapping probes can change one another's composition. Do not silently measure them.
  for(let i=0;i<readings.length;i++)for(let j=i+1;j<readings.length;j++){
    const a=readings[i].sampleRect,b=readings[j].sampleRect;if(!a||!b)continue;
    if(Math.min(a.x+a.width,b.x+b.width)>Math.max(a.x,b.x)&&Math.min(a.y+a.height,b.y+b.height)>Math.max(a.y,b.y)){
      readings[i].geometryVerified=readings[j].geometryVerified=false;readings[i].error=readings[j].error='Overlapping diagnostic swatch interiors';
    }
  }
  return {ok:readings.length===texts.length&&readings.length>0&&readings.every(r=>r.geometryVerified),texts:readings,edgeInsetDevicePixels:1,
    method:'raw text-fill color inside original text owner; browser composes each ancestor opacity and backdrop exactly once'};
}

/** Owns suppression and swatches even when either screenshot or setup rejects. */
export async function captureContrast({frame,texts,dpr,capture,assemble}){
  const result={ok:false,allTextHidden:null,background:null,foreground:null,texts:[],backgroundSources:[],foregroundSources:[],cleanup:{complete:false},restorations:[]};
  const artifact=value=>{if(!value||typeof value.path!=='string'||!/^[a-f0-9]{64}$/.test(value.sha256??''))throw new Error('Contrast source frame lacks a bound path and digest');return value;};
  const finish=async id=>{let settled;try{settled=await frame.evaluate(contrastDiagnostic,{action:'end'});}catch(error){settled={complete:false,error:errorRow(error)};}result.restorations.push({id,...settled});return settled;};
  try{
    result.hide=await frame.evaluate(contrastDiagnostic,{action:'begin'});
    if(!result.hide.ok)throw new Error(result.hide.reason??'Text suppression did not qualify');
    result.allTextHidden=artifact(await capture('all-background')).path;
    if(!(await finish('all-text-hidden')).complete)throw new Error('Global diagnostic did not restore');
    for(const [index,text] of texts.entries()){
      let recorded;
      try{
        const hidden=await frame.evaluate(contrastDiagnostic,{action:'begin',target:text});if(!hidden.ok||!hidden.isolatedOwner)throw new Error('Isolated owner suppression did not qualify');
        const backgroundSource=artifact(await capture('background',{id:text.id,index}));
        const swatches=await frame.evaluate(contrastDiagnostic,{action:'swatches',texts:[text],dpr}),swatch=swatches.texts[0];
        const foregroundSource=artifact(await capture('foreground',{id:text.id,index}));
        if(!swatches.ok||!swatch?.geometryVerified)throw new Error('Isolated swatch placement did not qualify');
        recorded={...text,originalRect:text.rect,rect:swatch.sampleRect,sampleRect:swatch.sampleRect,isolatedOwner:true,placementVerified:true,
          restorationVerified:false,backgroundSource,foregroundSource,swatch:{...swatch,sourcePath:foregroundSource.path}};
        result.texts.push(recorded);result.backgroundSources.push({id:text.id,...backgroundSource,sampleRect:swatch.sampleRect});result.foregroundSources.push({id:text.id,...foregroundSource,sampleRect:swatch.sampleRect});
      }finally{const restored=await finish(text.id);if(recorded)recorded.restorationVerified=restored.complete;if(!restored.complete)throw new Error('Original owner styles did not restore');}
    }
    if(!texts.length||typeof assemble!=='function')throw new Error('Matched local contrast assembly is required');
    result.background=await assemble(result.allTextHidden,result.backgroundSources,{kind:'background'});
    result.foreground=await assemble(result.allTextHidden,result.foregroundSources,{kind:'foreground'});
    result.assembly={method:'exact interior pixel copy from separate matched native source frames',colorArithmetic:false,otherGlyphsPreserved:true};
    result.ok=result.texts.length===texts.length&&result.texts.every(t=>t.placementVerified&&t.restorationVerified);
  }catch(error){result.error=errorRow(error);}
  finally{await finish('final');result.cleanup={complete:result.restorations.every(r=>r.complete)};result.ok=result.ok&&result.cleanup.complete;}
  return result;
}

/** Diagnostic mosaics copy measured pixels; they do not synthesize foreground alpha or color. */
export async function assembleContrastForeground(basePng,samples,{dpr=1}={}){
  const {decodePng,encodePng}=await import('./r003c_optical_protocol.mjs'),base=decodePng(basePng),data=Buffer.from(base.data),seen=new Set();
  if(![1,2].includes(dpr)||!samples.length)throw new Error('Contrast assembly needs samples and a supported DPR');
  for(const sample of samples){
    const source=decodePng(sample.png),r=sample.sampleRect;
    if(source.width!==base.width||source.height!==base.height||!r)throw new Error('Contrast source frame dimensions or sample rectangle differ');
    const x0=Math.ceil(r.x*dpr),y0=Math.ceil(r.y*dpr),x1=Math.floor((r.x+r.width)*dpr),y1=Math.floor((r.y+r.height)*dpr);
    if(![x0,y0,x1,y1].every(Number.isFinite)||x0<0||y0<0||x1>base.width||y1>base.height||x1<=x0||y1<=y0)throw new Error('No valid fully interior sample pixels');
    for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
      const pixel=y*base.width+x,at=pixel*4;if(seen.has(pixel))throw new Error('Overlapping contrast sample interiors');seen.add(pixel);
      if(source.data[at+3]!==255)throw new Error('Contrast source is not host-composited opaque pixels');
      for(let channel=0;channel<4;channel++)data[at+channel]=source.data[at+channel];
    }
  }
  return encodePng({width:base.width,height:base.height,data});
}

function observePage({frozen=false,elapsedMs=null}={}){
  const q=window.qaState?.()??null,c=document.querySelector('.c'),fan=c?.querySelector('.anticrep'),style=fan?getComputedStyle(fan):null;
  const rect=el=>el?{x:el.getBoundingClientRect().x,y:el.getBoundingClientRect().y,width:el.getBoundingClientRect().width,height:el.getBoundingClientRect().height}:null;
  const cleanText=selector=>{const el=document.querySelector(selector)?.cloneNode(true);if(!el)return null;el.querySelectorAll('*').forEach(child=>child.remove());return el.textContent.trim();};
  const animation=a=>({target:a.effect?.target?.className?.baseVal??a.effect?.target?.className??null,name:a.animationName??a.transitionProperty??null,time:a.currentTime,state:a.playState});
  const regions={header:rect(document.querySelector('.h')),footer:rect(document.querySelector('.d')),sky:rect(c),cloud:rect(document.querySelector('.cloudcanvas')),fan:{x:0,y:380,width:325,height:150}};
  document.querySelectorAll('.times .p').forEach((el,i)=>{regions['row'+(i+1)]=rect(el);});
  const stars=q?.stars?.scintillation;
  return {qa:q,card:rect(c),classes:c?[...c.classList]:[],fonts:{classApplied:document.documentElement.classList.contains('webfonts'),faces:[...document.fonts].map(f=>({family:f.family,weight:f.weight,status:f.status})),status:document.fonts.status},
    footer:{gregorian:cleanText('#ce'),hijri:cleanText('#ah')},fan:style?{scalar:Number(c.style.getPropertyValue('--anticrep')),display:style.display,opacity:Number(style.opacity),visibility:style.visibility,transition:style.transitionDuration,rect:rect(fan)}:null,
    phase:{frozen,elapsedMs,documentMonotonicMs:performance.now(),dateMs:Date.now(),canvases:[],cloudHash:q?.clouds?.hash,cloudAlpha:q?.clouds?.alpha,
      cloudCoverage:q?.clouds?{low:q.clouds.low,mid:q.clouds.mid,high:q.clouds.high,targets:q.clouds.targets}:null,
      stars:stars?{active:stars.active,reason:stars.reason,sample:stars.sample,depth:stars.depth,brightest:stars.brightest,eligibleStars:stars.eligibleStars}:null,
      rain:[...document.querySelectorAll('.drop,.flake')].map(el=>({transform:getComputedStyle(el).transform,opacity:getComputedStyle(el).opacity})),
      moon:q?.moonTruth?.surface?{status:q.moonTruth.surface.status,quality:q.moonTruth.surface.quality,visibleSource:q.moonTruth.surface.visibleSource,displayMode:q.moonTruth.displayMode}:null,
      animations:document.getAnimations().filter(a=>!a.effect?.target?.classList?.contains('anticrep')).map(animation)},regions,texts:[],clock:{epoch:window.__r003cEpoch??null,dateMs:Date.now(),monotonicMs:performance.now(),fast:c?.classList.contains('fast')??null,visibility:document.visibilityState}};
}

async function acquireCell({cell,builds,outDir,fontPath,timeoutMs=180000,signal,playwright},result){
  const started=performance.now(),controller=new AbortController(),deadline=started+timeoutMs;
  let site,proxy,browser,closingBrowser=false,launched=false,runDir,timer,abortClose,nodeGuard,refusalStart=0;
  const check=()=>{if(controller.signal.aborted)throw new Error('Cell interrupted or timed out');};
  const remaining=()=>Math.max(1,Math.floor(deadline-performance.now()));
  const abort=()=>{controller.abort();if(browser&&!closingBrowser){closingBrowser=true;abortClose=browser.close().catch(error=>result.cleanup.errors.push(errorRow(error)));}};
  signal?.addEventListener('abort',abort,{once:true});timer=setTimeout(abort,timeoutMs);
  const artifacts=result.artifacts,network=result.network;
  const save=async(file,bytes,meta={})=>{
    await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,bytes);
    const relative=path.relative(outDir,file).split(path.sep).join('/');artifacts.push({path:relative,sha256:hash(bytes),bytes:bytes.length,...meta});return relative;
  };
  const png=async(page,file,clip,meta={})=>{
    check();const bytes=await page.screenshot({type:'png',clip,animations:'allow',omitBackground:false,timeout:remaining()});return save(file,bytes,{kind:'png',...meta});
  };
  try{
    check();if(!fontPath)throw new Error('Explicit local fontPath is required');
    nodeGuard=(await import('./v1_net_guard.cjs')).default;refusalStart=nodeGuard.state.refused.length;nodeGuard.install();
    const fontBytes=await fs.readFile(fontPath);if(!fontBytes.length||fontBytes.length>16*1024*1024)throw new Error('Invalid local font fixture size');
    const {prayerFixture}=await import('./r003c_optical_protocol.mjs');
    const variants=validateCell(cell,builds),ownedBuilds=Object.fromEntries(variants.map(v=>[v,builds[v]]));
    result.observations.binding={builds:Object.fromEntries(variants.map(v=>[v,builds[v].identity])),fixture:{sha256:cell.fixtureSha256??null,fontSha256:hash(fontBytes),fontBytes:fontBytes.length,date:cell.date,time:cell.time,utcMs:cell.utcMs,site:cell.site,weather:cell.weather,mode:cell.mode,motion:cell.motion,syntheticHijri:true}};
    site=await createStreamSite({builds:ownedBuilds,fontBytes});proxy=await createRefusingProxy();check();
    await fs.mkdir(outDir,{recursive:true});runDir=await fs.mkdtemp(path.join(outDir,'capture-'));
    const pw=playwright??await import('playwright'),type=pw[cell.engine];if(typeof type?.launch!=='function')throw new Error('Playwright engine unavailable: '+cell.engine);
    const firefoxUserPrefs=cell.engine==='firefox'?(await import('./r0033_isolation.cjs')).default.FIREFOX_PREFS:undefined;
    browser=await type.launch({headless:true,timeout:remaining(),proxy:{server:proxy.origin,bypass:'127.0.0.1'},firefoxUserPrefs,
      ...(cell.engine==='chromium'?{args:['--disable-background-networking','--disable-component-update','--disable-domain-reliability','--disable-sync','--no-first-run','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']}:{} )});
    launched=true;check();result.observations.engine={name:cell.engine,version:browser.version(),executableSelection:'bundled playwright.'+cell.engine+' (no channel or executable override)',webkitIsSafari:false};
    browser.on('disconnected',()=>{if(!closingBrowser)network.failures.push({message:'Browser disconnected unexpectedly'});});
    const sequence=cell.kind==='pair'?['B','B',...variants.filter(v=>v!=='B')]:variants;
    const repeats={};
    for(const variant of sequence){
      check();const repeat=repeats[variant]=(repeats[variant]??0)+1,label=variant+'-'+repeat,dir=path.join(runDir,label),state={prayerAvailable:true};
      let context,routeOwner,frame,page,contextClosing=false;
      const sample={variant,repeat,paths:{},admission:{ok:false,failures:['sample not acquired']}};result.observations.samples.push(sample);
      try{
        context=await browser.newContext({viewport:{width:400,height:600},deviceScaleFactor:cell.dpr,timezoneId:cell.site.zone,locale:'en-US',serviceWorkers:'block',
          reducedMotion:['reduced','override'].includes(cell.motion)?'reduce':'no-preference',acceptDownloads:false});
        context.setDefaultTimeout(remaining());
        routeOwner=await bindContextRoutes(context,{policy:createFixturePolicy({origin:site.origin,cell,prayerFixture,state}),network,label});
        const frozen=['pair','fixture-control'].includes(cell.kind);
        if(!frozen)await context.addInitScript(installEpochOffset,{utcMs:cell.utcMs});
        await context.addInitScript(installWriteProbe);
        page=await context.newPage();page.on('crash',()=>network.failures.push({context:label,message:'Page crashed'}));
        page.on('pageerror',error=>network.failures.push({...errorRow(error),context:label}));
        page.on('close',()=>{if(!contextClosing)network.failures.push({context:label,message:'Page closed before acquisition finished'});});
        if(frozen){if(!page.clock?.install)throw new Error('Playwright static clock unavailable');await page.clock.install({time:new Date(cell.utcMs-60000)});await page.clock.pauseAt(new Date(cell.utcMs));}
        const src='/'+variant+'/'+cell.entry+sceneFragment(cell);
        await page.goto(site.origin+'/host?'+new URLSearchParams({src}),{waitUntil:'domcontentloaded',timeout:remaining()});
        frame=page.frames().find(f=>f.url().startsWith(site.origin+'/'+variant+'/'+cell.entry));if(!frame)throw new Error('Product iframe was not observed');
        const phaseMs=15000;
        if(frozen){
          for(let elapsed=0;elapsed<phaseMs;elapsed+=250){check();await page.clock.runFor(250);await pause(10);}
          await frame.evaluate(phase=>{for(const a of document.getAnimations()){a.pause();const t=a.effect?.getComputedTiming();a.currentTime=a.animationName?phase:Number.isFinite(t?.endTime)?t.endTime:phase;}},phaseMs);
        }else{
          const readyUntil=Math.min(deadline-1000,performance.now()+20000);
          while(performance.now()<readyUntil){
            check();const ready=await frame.evaluate(()=>{const q=window.qaState?.(),c=document.querySelector('.c');return !!(q?.cache.prayerLoaded&&!q.cache.prayerStale&&q.dateTruth?.maghribRollAvailable&&document.documentElement.classList.contains('webfonts')&&c&&!c.classList.contains('sky-pending')&&!c.classList.contains('sky-initializing'));});
            if(ready)break;await pause(100);
          }
        }
        await site.settle();check();
        const reading=await frame.evaluate(observePage,{frozen,elapsedMs:frozen?phaseMs:null});
        reading.texts=await frame.evaluate(observeTextRuns);
        reading.phase.canvases=await frame.evaluate(readCanvasBackings);
        reading.servedEntry=site.ledger.served.some(s=>s.path===variant+'/'+cell.entry&&s.complete&&s.sha256===builds[variant].identity.entries[cell.entry].sha256);
        Object.assign(sample,reading);sample.admission=admitSample(sample,cell);
        const box=await frame.locator('.c').boundingBox();if(!box)throw new Error('Card has no screenshot box');
        const localClip=rect=>({x:box.x+rect.x,y:box.y+rect.y,width:rect.width,height:rect.height});
        sample.paths.card=await png(page,path.join(dir,'card.png'),box,{variant,repeat,role:'full-card'});
        sample.paths.host=await png(page,path.join(dir,'host.png'),{x:0,y:0,width:400,height:600},{variant,repeat,role:'textured-host'});
        sample.paths.fan=await png(page,path.join(dir,'fan.png'),localClip({x:0,y:380,width:325,height:150}),{variant,repeat,role:'viewing-fan-crop'});
        if(frozen){
          for(const [name,rect] of Object.entries(sample.regions))if(rect&&rect.width>0&&rect.height>0&&!['sky','cloud','fan'].includes(name))sample.paths[name]=await png(page,path.join(dir,name+'.png'),localClip(rect),{variant,repeat,role:name});
          const originalTexts=sample.texts;
          const contrast=await captureContrast({frame,texts:originalTexts,dpr:cell.dpr,capture:async(kind,info)=>{
            const file=kind==='all-background'?path.join(dir,'all-text-hidden-background.png'):path.join(dir,'contrast-sources',info.id+'-'+kind+'.png');
            const captured=await png(page,file,box,{variant,repeat,role:kind==='all-background'?'all-text-hidden-diagnostic':'isolated-owner-'+kind,textId:info?.id??null,diagnostic:true});
            const entry=artifacts.find(a=>a.path===captured);return {path:captured,sha256:entry.sha256};
          },assemble:async(base,sources,{kind})=>{
            const bytes=await assembleContrastForeground(await fs.readFile(path.join(outDir,base)),await Promise.all(sources.map(async source=>({...source,png:await fs.readFile(path.join(outDir,source.path))}))),{dpr:cell.dpr});
            return save(path.join(dir,'composited-'+kind+'.png'),bytes,{kind:'png',variant,repeat,role:'matched-isolated-owner-'+kind+'-mosaic',diagnostic:true});
          }});
          sample.paths.background=contrast.background;sample.paths.foreground=contrast.foreground;sample.paths.allTextHidden=contrast.allTextHidden;
          const restored=await frame.evaluate(observePage,{frozen:true,elapsedMs:phaseMs});restored.phase.canvases=await frame.evaluate(readCanvasBackings);restored.texts=await frame.evaluate(observeTextRuns);
          const boxesRestored=json({card:sample.card,regions:sample.regions,texts:originalTexts})===json({card:restored.card,regions:restored.regions,texts:restored.texts});
          sample.texts=contrast.texts.length?contrast.texts:originalTexts;sample.contrast={...contrast,phaseRestored:comparePhases([sample,restored]).ok,boxesRestored,rawColorsAreDiagnosticOnly:true};
          if(!contrast.ok||!sample.contrast.phaseRestored||!boxesRestored||!['header','footer','row1','row2','row3','row4','row5','row6'].every(key=>sample.regions[key]&&sample.texts.some(t=>t.region===key))){sample.admission.ok=false;sample.admission.failures.push('complete same-phase browser-composited foreground/background acquisition with restored geometry');}
        }else if(sample.admission.ok){
          const trace=await captureLive({cell,variant,frame,page,box,dir,check,save,png,state,remaining,sample});result.observations.traces.push(trace);
        }
        const sampleBytes=Buffer.from(json({...sample,paths:sample.paths})+'\n');sample.paths.observation=await save(path.join(dir,'observation.json'),sampleBytes,{kind:'observation',variant,repeat});
      }catch(error){sample.error=errorRow(error);sample.admission.ok=false;sample.admission.failures.push(error.message);if(controller.signal.aborted)throw error;}
      finally{
        contextClosing=true;routeOwner?.beginClose();
        if(context)try{await limit(context.close(),6000,'context close');result.cleanup.contextsClosed++;}catch(error){result.cleanup.errors.push(errorRow(error));}
        try{await routeOwner?.settle();}catch(error){result.cleanup.errors.push(errorRow(error));}
      }
    }
    if(cell.kind==='pair')result.observations.matching=comparePhases(result.observations.samples);
    if(cell.kind==='motion')result.observations.matching={ok:result.observations.samples.length===2&&json(result.observations.samples[0].phase?.moon)===json(result.observations.samples[1].phase?.moon),scope:'observed initial Moon tier only; live pixels are not a static pair'};
    if(cell.kind==='fixture-control'){
      const s=result.observations.samples[0],q=s?.qa,realised=network.requests.some(r=>r.diagnosticControl===cell.fixtureControl);
      const observedRejection=cell.fixtureControl==='wrong-date'?q?.cache?.prayerLoaded===false:cell.fixtureControl==='missing-hijri'?!!q?.dateTruth&&!q.dateTruth.hijriText:q?.dateTruth?.maghribRollAvailable===false&&q?.dateTruth?.maghribRollApplied===false;
      result.observations.controlVerdict={kind:cell.fixtureControl,realised,observedRejection,usablePair:false};
      result.status=realised&&observedRejection&&s?.fonts?.classApplied&&s?.servedEntry&&!s?.error?'PASS':'INCONCLUSIVE';
    }else result.status=result.observations.samples.every(s=>s.admission.ok)&&result.observations.matching?.ok!==false&&
      (!['motion','withdrawal'].includes(cell.kind)||result.observations.traces.length===sequence.length&&result.observations.traces.every(t=>t.complete))?'PASS':'INCONCLUSIVE';
    result.reason=result.status==='PASS'?'Acquisition complete; acceptance and owner decisions are not assigned':'Required observation, matching, admission or diagnostic control missing';
  }catch(error){result.status=launched?'INCONCLUSIVE':'NOT_RUN';result.reason=error.message;result.observations.error=errorRow(error);}
  finally{
    clearTimeout(timer);signal?.removeEventListener('abort',abort);closingBrowser=true;
    if(browser)try{await limit(abortClose??browser.close(),7000,'browser close');result.cleanup.browserClosed=true;}catch(error){result.cleanup.errors.push(errorRow(error));}
    if(site){try{await site.settle();await site.close();}catch(error){result.cleanup.errors.push(errorRow(error));try{await site.close();}catch{}}
      network.served.push(...site.ledger.served);network.failures.push(...site.ledger.failures);result.cleanup.siteClosed=site.ledger.closed;}
    if(proxy){try{await proxy.close();}catch(error){result.cleanup.errors.push(errorRow(error));}network.proxyArrivals.push(...proxy.ledger.arrivals);network.failures.push(...proxy.ledger.failures);result.cleanup.proxyClosed=proxy.ledger.closed;}
    network.nodeRefusals=nodeGuard?.state.refused.slice(refusalStart)??[];network.failures.push(...network.nodeRefusals.map(row=>({message:'Node nonloopback request refused',...row})));
    result.cleanup.complete=(!browser||result.cleanup.browserClosed)&&(!site||result.cleanup.siteClosed)&&(!proxy||result.cleanup.proxyClosed)&&result.cleanup.errors.length===0;
    if(network.unexpected.length||network.proxyArrivals.length||network.failures.length||!result.cleanup.complete){if(launched)result.status='INCONCLUSIVE';result.reason+='; isolation, late failure or cleanup did not qualify';}
    result.observations.timing={elapsedMs:performance.now()-started,timeoutMs,clock:['pair','fixture-control'].includes(cell.kind)?'static Playwright clock; fixed CSS animation phase':'real performance/timers/rAF; Date epoch offset only'};
  }
  return result;
}

export function qualifyTraceAcquisition(trace,kind){
  const failures=[],first=trace.frames?.[0],last=trace.frames?.at(-1),duration=last?.nowMs-first?.nowMs;
  if(trace.truncated||!Number.isFinite(duration)||duration<(kind==='motion'?30000:8000))failures.push('full real observation interval missing');
  if(kind==='withdrawal'&&(!trace.frames?.some(f=>f.frame===trace.stimulusFrame)||!Number.isFinite(trace.stimulus?.nowMs)||trace.stimulus.nowMs-first?.nowMs<2000||last?.nowMs-trace.stimulus.nowMs<6000))failures.push('two pre-stimulus and six post-stimulus seconds missing');
  return {complete:failures.length===0,failures};
}

async function captureLive({cell,variant,frame,page,box,dir,check,save,png,state,remaining,sample}){
  const motion=cell.kind==='motion',durationMs=motion?30000:8000,atMs=motion?15000:2000;
  await frame.evaluate(()=>window.__r003c.start());
  await frame.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
  const started=performance.now(),captures=[];let stimulated=false,lastCapture=null,nextCapture=0,stopAt=started+durationMs;
  while(performance.now()<stopAt){
    check();const elapsed=performance.now()-started;
    if(!stimulated&&elapsed>=atMs&&(!motion||cell.action==='weather-transition')){
      if(cell.action==='no-timetable')state.prayerAvailable=false;
      await frame.evaluate(applyNativeStimulus,{action:cell.action,utcMs:cell.utcMs,snap:cell.motion==='snap',nextWeather:weatherParameters[cell.targetWeather??(['rain','thunder'].includes(cell.weather)?'clear':'rain')]});
      stimulated=true;stopAt=Math.max(stopAt,performance.now()+(motion?15000:6000));
    }
    if(elapsed>=nextCapture){
      const before=await frame.evaluate(()=>({nowMs:performance.now(),dateMs:Date.now(),frame:window.__r003c.frame}));
      const file=await png(page,path.join(dir,'frames',String(captures.length).padStart(5,'0')+'.png'),box,{variant,role:'live-frame',captureIndex:captures.length});
      const after=await frame.evaluate(()=>({nowMs:performance.now(),frame:window.__r003c.frame}));
      captures.push({path:file,before,after,captureDurationMs:after.nowMs-before.nowMs,captureGapMs:lastCapture==null?null:before.nowMs-lastCapture});lastCapture=before.nowMs;nextCapture=performance.now()-started+250;
    }else await pause(Math.min(30,nextCapture-elapsed));
  }
  await frame.evaluate(()=>new Promise(resolve=>requestAnimationFrame(resolve)));
  const raw=await frame.evaluate(()=>{const s=window.__r003c;s.active=false;return {frames:s.frames,writes:s.writes,faults:s.faults,stimulusFrame:s.stimulusFrame??null,stimulus:s.stimulus??null,before:s.before??null,truncated:s.truncated,actionResult:s.actionResult??null};});
  const after=await frame.evaluate(observePage,{frozen:false,elapsedMs:null});
  after.phase.canvases=await frame.evaluate(readCanvasBackings);
  const affected=raw.frames.filter(f=>f.frame>=raw.stimulusFrame),first=affected[0];
  const fault={weatherResetRealised:raw.faults.length>=2,timetableMissing:affected.length>0&&affected.every(f=>f.prayerLoaded===false),
    resetRevertRealised:variant==='resetRevert'&&first?.scalar===.64&&!raw.writes.some(w=>w.nowMs>=raw.stimulus?.nowMs&&w.nowMs<=first.nowMs&&w.value===0)};
  const trace={clock:'real',variant,action:cell.action??'steady',control:variant==='resetRevert',...raw,fault,captures,
    before:raw.before??{scalar:sample.fan.scalar,opacity:sample.fan.opacity,fast:sample.clock.fast,transitionSeconds:parseFloat(sample.fan.transition)},
    after:{qa:after.qa,phase:after.phase,clock:after.clock},media:{format:'PNG frame sequence',video:false,requestedIntervalMs:250},
    ...qualifyTraceAcquisition(raw,cell.kind),
    summary:{rafFrames:raw.frames.length,pngFrames:captures.length,maxRafGapMs:Math.max(0,...raw.frames.map(f=>f.frameGapMs??0)),maxPngGapMs:Math.max(0,...captures.map(f=>f.captureGapMs??0)),durationMs:performance.now()-started,afterAdmission:admitSample({...after,servedEntry:sample.servedEntry},cell),clockMocked:false}};
  if(captures.length<2){trace.complete=false;trace.failures.push('PNG sequence missing');}
  trace.path=await save(path.join(dir,'trace.json'),Buffer.from(json(trace)+'\n'),{kind:'trace',variant});
  trace.jsonlPath=await save(path.join(dir,'trace.jsonl'),Buffer.from([...raw.frames.map(x=>({type:'frame',...x})),...raw.writes.map(x=>({type:'write',...x})),...raw.faults.map(x=>({type:'fault',...x}))].sort((a,b)=>a.nowMs-b.nowMs).map(json).join('\n')+'\n'),{kind:'trace-jsonl',variant});
  return trace;
}
