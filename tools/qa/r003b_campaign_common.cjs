'use strict';
// R003B native campaign custody and orchestration. This file contains no acceptance observations.
// Product bytes come only from immutable git archives; browser collectors run in killable workers.
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const net = require('node:net');
const crypto = require('node:crypto');
const { execFile, spawn } = require('node:child_process');
const { promisify } = require('node:util');
const execFileAsync = promisify(execFile);
const ENGINES = Object.freeze(['chromium', 'firefox', 'webkit']);
const VERDICTS = Object.freeze(['FAIL', 'NOT RUN', 'INCONCLUSIVE', 'OWNER', 'PASS']);
const SCHEMA = 'r003b-campaign/1';
const OBSERVATION_FILE = 'worker-observations.json';
const TERMINAL_FILE = 'worker-terminal.json';
const WORKER_FILES = ['worker.stdout.log','worker.stderr.log','worker-input.json','worker-result.json',OBSERVATION_FILE,TERMINAL_FILE];
const WORKER_LEASES = new Set();
const sha256 = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
const stable = value => JSON.stringify(canonical(value));
function canonical(value) {
  if (Array.isArray(value)) return value.map(canonical);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])]));
  return value;
}
function safeRelative(name) {
  if (typeof name !== 'string' || !name || name.includes('\\') || name.includes('\0') || name.startsWith('/') || /^[a-z]:/i.test(name) || name.split('/').some(p => p === '..' || p === '.' || p === '')) throw new Error('unsafe relative path: ' + String(name));
  return name;
}
function inside(root, file) { const r = path.relative(root, file); return r === '' || (!r.startsWith('..' + path.sep) && r !== '..' && !path.isAbsolute(r)); }
async function hashFile(file) { const h=crypto.createHash('sha256'); for await (const b of fs.createReadStream(file)) h.update(b); return h.digest('hex'); }
async function writeJSON(file, value) {
  await fsp.mkdir(path.dirname(file), {recursive:true});
  const temp=file+'.tmp-'+process.pid+'-'+crypto.randomBytes(6).toString('hex');
  await fsp.writeFile(temp, JSON.stringify(value,null,2)+'\n', {flag:'wx'});
  await fsp.rename(temp,file);
}
function parseOptions(argv) {
  const booleans = new Set(['list','diagnose','resume','headed','headed-firefox','keep-going']);
  const values = new Set(['baseline','candidate','out','repo','baseline-tree','candidate-tree','entry','cell','playwright','timeout-ms','campaign-timeout-ms','capture-ffmpeg','capture-ffprobe','capture-fps']);
  const result={};
  for (let i=0;i<argv.length;i++) {
    const token=argv[i]; if (!token.startsWith('--')) throw new Error('unknown positional argument: '+token);
    const equal=token.indexOf('='), name=token.slice(2,equal<0?undefined:equal);
    if (!booleans.has(name)&&!values.has(name)) throw new Error('unknown option --'+name);
    if (Object.hasOwn(result,name)) throw new Error('duplicate option --'+name);
    if (booleans.has(name)) { if(equal>=0) throw new Error('--'+name+' takes no value'); result[name]=true; }
    else { const value=equal>=0?token.slice(equal+1):argv[++i]; if(value==null||value===''||(equal<0&&value.startsWith('--'))) throw new Error('--'+name+' requires a value'); result[name]=value; }
  }
  for (const key of ['timeout-ms','campaign-timeout-ms']) if(key in result) { const n=Number(result[key]); if(!Number.isSafeInteger(n)||n<=0)throw new Error('--'+key+' must be a positive integer');result[key]=n; }
  if('capture-fps' in result){const n=Number(result['capture-fps']);if(!Number.isSafeInteger(n)||n<30)throw new Error('--capture-fps must be a safe integer of at least 30');result['capture-fps']=n;}
  if(result.diagnose&&result.cell)throw new Error('cannot combine --diagnose and --cell');
  if(result.list&&Object.keys(result).some(k=>!['list','repo'].includes(k)))throw new Error('cannot combine --list with execution options');
  if(result.entry&&!['index.html','offline.html'].includes(result.entry))throw new Error('--entry must be index.html or offline.html');
  for(const k of ['baseline-tree','candidate-tree'])if(result[k]&&!/^[a-f0-9]{40,64}$/i.test(result[k]))throw new Error('--'+k+' must be an exact git tree object id');
  return result;
}
function validateCampaign(campaign, cells) {
  if(!campaign||typeof campaign.id!=='string'||!campaign.id||typeof campaign.version!=='string')throw new Error('campaign id and version are required');
  if(!Array.isArray(campaign.requiredRows)||!campaign.requiredRows.length||new Set(campaign.requiredRows).size!==campaign.requiredRows.length)throw new Error('campaign requiredRows must be a nonempty unique array');
  if(!Array.isArray(cells)||!cells.length)throw new Error('campaign requires cells');
  const ids=new Set(), covered=new Set();
  for(const cell of cells){
    if(!cell||typeof cell.id!=='string'||!/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(cell.id))throw new Error('unsafe cell id');
    if(ids.has(cell.id))throw new Error('duplicate cell '+cell.id);ids.add(cell.id);
    if(!ENGINES.includes(cell.engine))throw new Error('unsupported engine '+cell.engine);
    if(!Number.isFinite(cell.dpr)||cell.dpr<=0)throw new Error('invalid DPR in '+cell.id);
    if(!Array.isArray(cell.rowIds)||!cell.rowIds.length||new Set(cell.rowIds).size!==cell.rowIds.length)throw new Error('rowIds required and unique in '+cell.id);
    if(!Number.isInteger(cell.timeoutMs)||cell.timeoutMs<=0)throw new Error('finite timeoutMs required in '+cell.id);
    for(const row of cell.rowIds){if(!campaign.requiredRows.includes(row))throw new Error('unexpected required row '+row);covered.add(row);}
  }
  for(const row of campaign.requiredRows)if(!covered.has(row))throw new Error('required row has no cell: '+row);
  for(const engine of ENGINES){if(!cells.some(c=>c.engine===engine))throw new Error('missing engine '+engine);if(!cells.some(c=>c.engine===engine&&c.diagnostic))throw new Error('missing diagnostic control for '+engine);}
  return {campaign,cells:[...cells].sort((a,b)=>(a.priority??100)-(b.priority??100)||cells.indexOf(a)-cells.indexOf(b))};
}
function normalizeResult(cell, result) {
  if(!result||!Array.isArray(result.rows))throw new Error('collector must return explicit rows');
  const seen=new Set();for(const row of result.rows){const error=rowError(cell,row);if(error)throw new Error(error);if(seen.has(row.id))throw new Error('duplicate row '+row.id);seen.add(row.id);}
  const rows=cell.rowIds.map(id=>result.rows.find(r=>r.id===id)||{id,verdict:'NOT RUN',reason:'collector omitted required row'});
  return {...result,rows,verdict:combine(rows.map(r=>r.verdict))};
}
function combine(values) { return VERDICTS.find(v=>values.includes(v))||'NOT RUN'; }
function terminalObservation(attempt){
  const terminal=attempt.observationStream?.terminal;
  return attempt.observationStream?.state==='TERMINAL'&&terminal?.schema==='r003b-observation-terminal/1'&&terminal.attemptId===attempt.id&&terminal.cellId===attempt.cellId&&terminal.tokenDigest===attempt.failureCustody?.tokenDigest&&terminal.proof?.kind==='exclusive-kernel-lease'&&terminal.digest===checkpointDigest(terminal);
}
function aggregateReport({cells,requiredRows,attempts}) {
  const cellResults=cells.map(cell=>{
    const history=attempts.filter(a=>a.cellId===cell.id),last=history.at(-1);
    const unsettled=history.some(a=>!terminalObservation(a));
    const rows=cell.rowIds.map(id=>{
      const failed=history.flatMap(a=>[...(a.failureObservations?.failures||[]),...(a.observationStream?.terminal?.checkpoint?.failures||[]),...(a.rows||[])]).find(r=>r.id===id&&r.verdict==='FAIL');
      return failed||(unsettled?{id,verdict:'NOT RUN',reason:'a prior observation stream has not been proved terminal'}:last?.rows?.find(r=>r.id===id))||{id,verdict:'NOT RUN',reason:'required cell has not completed'};
    });
    return {...cell,rows,verdict:combine(rows.map(r=>r.verdict)),attemptCount:history.length,attemptIds:history.map(a=>a.id).filter(Boolean)};
  });
  const rows=requiredRows.map(id=>{const members=cellResults.filter(c=>c.rowIds.includes(id));return {id,verdict:combine(members.map(c=>c.rows.find(r=>r.id===id).verdict)),cells:members.map(c=>({id:c.id,verdict:c.rows.find(r=>r.id===id).verdict})),reason:'Every mapped cell is required; earlier FAIL observations remain binding.'};});
  const verdict=combine(rows.map(r=>r.verdict));return {cells:cellResults,rows,verdict,exitCode:verdict==='PASS'?0:verdict==='FAIL'?1:2};
}
async function git(repo,args,options={}) {
  const r=await execFileAsync('git',['-C',repo,...args],{encoding:'utf8',maxBuffer:16*1024*1024,timeout:60000,...options});return r.stdout.trim();
}
async function resolveSubject(repo,ref,{expectedTree}={}) {
  if(typeof ref!=='string'||!ref||ref.startsWith('-')||ref.includes('\0'))throw new Error('invalid git revision');
  let commit,tree;try{commit=await git(repo,['rev-parse','--verify','--end-of-options',ref+'^{commit}']);tree=await git(repo,['rev-parse',commit+'^{tree}']);}catch(e){throw new Error('cannot resolve immutable git revision '+ref+': '+e.message);}
  if(!/^[a-f0-9]{40,64}$/.test(commit)||!/^[a-f0-9]{40,64}$/.test(tree))throw new Error('invalid commit/tree identity');
  if(expectedTree&&tree!==expectedTree.toLowerCase())throw new Error('subject tree identity mismatch');
  return {commit,tree};
}
async function readSubjectSource(repo,identity,relative) {safeRelative(relative);return (await execFileAsync('git',['-C',repo,'show',identity.commit+':'+relative],{encoding:'utf8',maxBuffer:16*1024*1024,timeout:60000})).stdout;}
function runtimePath(name){return ['index.html','offline.html','config.js','GENERATED.json'].includes(name)||name.startsWith('real-sky/')||name.startsWith('moon/');}
async function safeExtractTar(tarFile,destination,selectedPaths) {
  await fsp.mkdir(destination,{recursive:true});const root=await fsp.realpath(destination),allowed=new Set(selectedPaths),seen=new Set();
  const file=await fsp.open(tarFile,'r');let offset=0,pax={};
  const read=async(count,pos)=>{const b=Buffer.alloc(count);const r=await file.read(b,0,count,pos);if(r.bytesRead!==count)throw new Error('truncated git archive');return b;};
  const field=(b,start,n)=>b.subarray(start,start+n).toString('utf8').replace(/\0.*$/s,'');
  try{
    while(true){const h=await read(512,offset);offset+=512;if(h.every(b=>b===0))break;
      const stored=parseInt(field(h,148,8).trim(),8),checksum=h.reduce((n,b,i)=>n+(i>=148&&i<156?32:b),0);if(stored!==checksum)throw new Error('invalid tar checksum');
      const type=String.fromCharCode(h[156]||48),size=parseInt(field(h,124,12).trim()||'0',8);if(!Number.isSafeInteger(size)||size<0)throw new Error('invalid archive size');
      let name=field(h,0,100),prefix=field(h,345,155);if(prefix)name=prefix+'/'+name;
      if(type==='x'||type==='g'){
        if(size>1024*1024)throw new Error('unsafe PAX metadata size');const data=(await read(size,offset)).toString('utf8');const next={};
        for(let i=0;i<data.length;){const space=data.indexOf(' ',i),length=Number(data.slice(i,space));if(space<0||!Number.isInteger(length)||length<=space-i||i+length>data.length)throw new Error('unsafe PAX record');const rec=data.slice(space+1,i+length-1),eq=rec.indexOf('=');if(eq<0)throw new Error('unsafe PAX key');next[rec.slice(0,eq)]=rec.slice(eq+1);i+=length;}
        if(type==='x')pax=next;offset+=Math.ceil(size/512)*512;continue;
      }
      if(pax.path)name=pax.path;if(pax.linkpath)throw new Error('unsupported archive link');pax={};
      if(type==='5'){const trimmed=name.replace(/\/$/,'');safeRelative(trimmed);if(![...allowed].some(p=>p.startsWith(trimmed+'/')))throw new Error('directory not in selected runtime');await fsp.mkdir(path.join(root,trimmed),{recursive:true});}
      else if(type==='0'){
        safeRelative(name);if(!allowed.has(name))throw new Error('archive entry not selected: '+name);if(seen.has(name))throw new Error('duplicate archive entry');seen.add(name);
        const dest=path.join(root,...name.split('/'));if(!inside(root,dest))throw new Error('unsafe archive path');await fsp.mkdir(path.dirname(dest),{recursive:true});
        const realParent=await fsp.realpath(path.dirname(dest));if(!inside(root,realParent))throw new Error('unsafe archive symlink parent');
        const output=await fsp.open(dest,'wx',0o600);try{let remaining=size,pos=offset;while(remaining){const n=Math.min(1024*1024,remaining),b=await read(n,pos);await output.write(b);remaining-=n;pos+=n;}}finally{await output.close();}
      }else throw new Error('unsupported archive entry type '+type);
      offset+=Math.ceil(size/512)*512;
    }
    for(const name of allowed)if(!seen.has(name))throw new Error('missing selected archive entry '+name);
  }finally{await file.close();}
  return {selectedPaths:[...seen].sort()};
}
async function archiveSubject(repo,identity,{parent=os.tmpdir()}={}) {
  const names=(await git(repo,['ls-tree','-rz','--name-only',identity.commit])).split('\0').filter(Boolean).filter(runtimePath).sort();
  for(const required of ['index.html','offline.html','config.js','GENERATED.json'])if(!names.includes(required))throw new Error('required runtime file missing: '+required);
  const owner=await fsp.mkdtemp(path.join(path.resolve(parent),'r003b-subject-')),token=crypto.randomBytes(24).toString('hex'),marker=path.join(owner,'.owner');await fsp.writeFile(marker,token,{flag:'wx'});
  const root=path.join(owner,'runtime'),tar=path.join(owner,'runtime.tar');
  async function close(){const current=await fsp.readFile(marker,'utf8').catch(()=>null);if(current!==token)throw new Error('refusing cleanup without matching owned-directory marker');await fsp.rm(owner,{recursive:true,force:true});}
  try{
    // Direct argv, never a shell or giant DevTools string. Git archives exact immutable object IDs.
    await git(repo,['archive','--format=tar','--output='+tar,identity.commit,'--','index.html','offline.html','config.js','GENERATED.json','real-sky','moon']);
    await safeExtractTar(tar,root,names);await fsp.unlink(tar);
    const files=[];for(const name of names){const stat=await fsp.stat(path.join(root,name));files.push({path:name,bytes:stat.size,sha256:await hashFile(path.join(root,name))});}
    const generated=JSON.parse(await fsp.readFile(path.join(root,'GENERATED.json'),'utf8'));
    for(const file of files){const expected=generated.files?.[file.path];if(expected&&expected.sha256!==file.sha256)throw new Error('generated runtime digest mismatch: '+file.path);if(expected?.bytes!=null&&expected.bytes!==file.bytes)throw new Error('generated runtime size mismatch: '+file.path);}
    return {root,identity:{...identity,selectedPaths:names,files,runtimeDigest:sha256(stable(files))},close};
  }catch(e){await close();throw e;}
}
const TYPES={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.bin':'application/octet-stream','.wasm':'application/wasm','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.woff2':'font/woff2'};
function hostPanelInit(){
  window.__r003bFrames=[];let index=0;
  function frame(hostTime){
    const sample={index:index++,hostTime,nativeTime:null,body:null,optics:{},ready:false};
    try{
      const child=document.querySelector('iframe').contentWindow;
      sample.nativeTime=child.performance.now();
      const centre=selector=>{const element=child.document.querySelector(selector);if(!element)throw new Error('missing '+selector);const r=element.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2};};
      sample.body=centre('.sunbody');
      for(const optic of ['sunhalo','sundogs','sunpillar','godray'])sample.optics[optic]=centre('.'+optic);
      sample.ready=true;
    }catch(e){sample.error=String(e.message||e);}
    if(window.__r003bFrames.length<30000)window.__r003bFrames.push(sample);
    document.querySelector('#r003b-sidepanel').textContent='frame '+sample.index+'\nhost '+hostTime.toFixed(3)+' ms\nnative '+sample.nativeTime+' ms\nbody '+JSON.stringify(sample.body)+'\n'+JSON.stringify(sample.optics,null,2);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
function hostDocument(productURL,host={}){
  const width=host.iframeWidth??325,height=host.iframeHeight??530,panel=!!host.syncPanel;
  for(const n of [width,height])if(!Number.isFinite(n)||n<1||n>4096)throw new Error('invalid host dimensions');
  const encoded=JSON.stringify(productURL).replace(/</g,'\\u003c');
  return '<!doctype html><meta charset="utf-8"><title>R003B isolated host</title><style>html,body{margin:0;min-height:100%;background-color:#344051;background-image:repeating-linear-gradient(45deg,#ffffff06 0 2px,transparent 2px 8px)}body{padding:60px;display:flex;gap:36px;align-items:flex-start}iframe{border:0;display:block;width:'+width+'px;height:'+height+'px;background:transparent}aside{color:white;font:14px monospace;white-space:pre;min-width:300px}</style><iframe id="r003b-widget" title="Prayer widget"></iframe><aside id="r003b-sidepanel">R003B capture host</aside><script>document.getElementById("r003b-widget").src='+encoded+';'+(panel?'('+hostPanelInit.toString()+')();':'')+'</script>';
}
async function createLoopbackServer(root,{hostHTML}={}) {
  const realRoot=await fsp.realpath(root),sockets=new Set();
  const server=http.createServer(async(req,res)=>{try{
    const raw=(req.url||'/').split('?')[0];let name;try{name=decodeURIComponent(raw);}catch{res.writeHead(400);return res.end();}
    if(hostHTML&&name==='/__r003b_host.html'){res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-store'});return res.end(typeof hostHTML==='function'?hostHTML():hostHTML);}
    const relative=name.replace(/^\//,'')||'index.html';try{safeRelative(relative);}catch{res.writeHead(403);return res.end();}
    const file=path.resolve(realRoot,...relative.split('/'));if(!inside(realRoot,file)){res.writeHead(403);return res.end();}
    const real=await fsp.realpath(file).catch(()=>null);if(!real){res.writeHead(404);return res.end();}if(!inside(realRoot,real)){res.writeHead(403);return res.end();}
    const stat=await fsp.stat(real);if(!stat.isFile()){res.writeHead(404);return res.end();}
    res.writeHead(200,{'content-type':TYPES[path.extname(real)]||'application/octet-stream','content-length':stat.size,'cache-control':'no-store','x-content-type-options':'nosniff'});
    if(req.method==='HEAD')return res.end();const input=fs.createReadStream(real);input.on('error',()=>res.destroy());input.pipe(res);
  }catch{if(!res.headersSent)res.writeHead(500);res.end();}});
  server.on('connection',socket=>{sockets.add(socket);socket.once('close',()=>sockets.delete(socket));});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {origin:'http://127.0.0.1:'+server.address().port,close:async()=>{for(const socket of sockets)socket.destroy();await new Promise(resolve=>server.close(resolve));}};
}
function classifyRequest(raw,origin){
  let u;try{u=new URL(raw);}catch{return {action:'abort',reason:'invalid-url'};}
  if(['data:','blob:','about:'].includes(u.protocol))return {action:'continue',reason:'local-scheme'};
  if(u.protocol==='http:'&&u.origin===origin&&u.hostname==='127.0.0.1')return {action:'continue',reason:'fixture-origin'};
  return {action:'abort',reason:'not-fixture-origin'};
}
// Passed to addInitScript; deliberately self-contained. Date is the sole replaced clock API.
function installFixture({ordinary,instant,timezone,weather={},clockMode='fixed',cardInset=0,configuration=null}){
  const NativeDate=Date,clock={epoch:typeof instant==='number'?instant:NativeDate.parse(instant),anchor:performance.now(),mode:clockMode};
  if(!Number.isFinite(clock.epoch))throw new Error('invalid fixture instant');
  const now=()=>clock.epoch+(clock.mode==='running'?performance.now()-clock.anchor:0);
  function FixtureDate(...args){if(!new.target)return new NativeDate(now()).toString();return Reflect.construct(NativeDate,args.length?args:[now()],new.target);}
  Object.setPrototypeOf(FixtureDate,NativeDate);FixtureDate.prototype=NativeDate.prototype;FixtureDate.now=now;globalThis.Date=FixtureDate;
  window.__r003bFixtureClock={set(value){const n=typeof value==='number'?value:NativeDate.parse(value);if(!Number.isFinite(n))throw new Error('invalid fixture clock value');clock.epoch=n;clock.anchor=performance.now();},advance(ms){if(!Number.isFinite(ms))throw new Error('invalid fixture advance');clock.epoch=now()+ms;clock.anchor=performance.now();},get mode(){return clock.mode;},now};
  const freeze=value=>{if(value&&typeof value==='object'){for(const item of Object.values(value))freeze(item);Object.freeze(value);}return value;};
  const ledger=window.__r003bFixture={fixtureRequests:[],geo:[],clock:{mode:clockMode,instant,timezone},configuration:configuration?freeze(configuration):null,fontPolicy:'external fonts blocked; system fallback is part of this controlled environment'};
  const nativeFetch=window.fetch.bind(window),reply=body=>Promise.resolve(new Response(JSON.stringify(body),{status:200,headers:{'content-type':'application/json','access-control-allow-origin':'*'}}));
  const localISO=ms=>{const p=new Intl.DateTimeFormat('en-CA',{timeZone:timezone,year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(new NativeDate(ms));const get=k=>p.find(x=>x.type===k).value;return get('year')+'-'+get('month')+'-'+get('day')+'T'+get('hour')+':'+get('minute');};
  window.fetch=(input,init)=>{const raw=String(input&&input.url||input);let u;try{u=new URL(raw,globalThis.location?.href||'http://127.0.0.1/');}catch{return nativeFetch(input,init);}
    if(u.hostname==='api.aladhan.com'){
      ledger.fixtureRequests.push({provider:'prayer',path:u.pathname,at:performance.now()});const m=/\/timings\/(\d{2})-(\d{2})-(\d{4})$/.exec(u.pathname);if(!m)return Promise.reject(new TypeError('unsupported prayer fixture route'));
      const data=JSON.parse(JSON.stringify(ordinary));data.meta={...data.meta,timezone};data.date={...data.date,gregorian:{...data.date?.gregorian,date:m[1]+'-'+m[2]+'-'+m[3],day:m[1],month:{number:Number(m[2]),en:new Intl.DateTimeFormat('en',{month:'long',timeZone:'UTC'}).format(new NativeDate(Number(m[3]),Number(m[2])-1,15))},year:m[3]}};return reply({code:200,status:'OK',data});
    }
    if(u.hostname==='api.open-meteo.com'){
      ledger.fixtureRequests.push({provider:'weather',path:u.pathname,at:performance.now()});const wall=now(),start=Math.floor(wall/3600000)*3600000-7200000,arr=v=>Array.from({length:72},()=>v),fahrenheit=u.searchParams.get('temperature_unit')==='fahrenheit',temperature=c=>fahrenheit?Number((c*9/5+32).toFixed(8)):c;
      const current={time:localISO(Math.floor(wall/60000)*60000),interval:900,weather_code:weather.code??0,temperature_2m:temperature(weather.temperature??24),apparent_temperature:temperature(weather.temperature??24),relative_humidity_2m:weather.rh??55,dew_point_2m:temperature(weather.dewPoint??14),wind_speed_10m:weather.wind??3,wind_direction_10m:weather.windDirection??90,wind_gusts_10m:weather.gust??5,cloud_cover:weather.cloud??0,cloud_cover_low:weather.cloudLow??0,cloud_cover_mid:weather.cloudMid??0,cloud_cover_high:weather.cloudHigh??0,precipitation:weather.precipitation??0,rain:weather.rain??0,showers:weather.showers??0,snowfall:weather.snowfall??0,is_day:weather.isDay??1,visibility:weather.visibility??24000,...weather.current};
      const hourly={time:Array.from({length:72},(_,i)=>localISO(start+i*3600000))};for(const key of ['weather_code','temperature_2m','relative_humidity_2m','dew_point_2m','wind_speed_10m','wind_direction_10m','wind_gusts_10m','cloud_cover','cloud_cover_low','cloud_cover_mid','cloud_cover_high','precipitation','rain','showers','snowfall','is_day','visibility'])hourly[key]=arr(current[key]);Object.assign(hourly,weather.hourly||{});
      return reply({timezone,elevation:weather.elevation??30,current_units:{temperature_2m:u.searchParams.get('temperature_unit')==='fahrenheit'?'°F':'°C',wind_speed_10m:'m/s'},current,hourly});
    }
    return nativeFetch(input,init);
  };
  if(navigator.geolocation){const denied=(_,failure)=>{ledger.geo.push({at:performance.now(),outcome:'fixture-denied'});if(typeof failure==='function')failure({code:1,message:'R003B fixture: geolocation is disabled'});};try{Object.defineProperty(navigator,'geolocation',{configurable:true,value:{getCurrentPosition:denied,watchPosition(...args){denied(...args);return 0;},clearWatch(){}}});}catch{navigator.geolocation.getCurrentPosition=denied;navigator.geolocation.watchPosition=denied;}}
  if(cardInset){const place=()=>{const style=document.createElement('style');style.dataset.r003bFixture='exterior-shadow';style.textContent='.c{margin:'+cardInset+'px!important}';(document.head||document.documentElement).appendChild(style);};if(document.documentElement)place();else document.addEventListener('DOMContentLoaded',place,{once:true});}
}
const FIREFOX_PREFS=Object.freeze({'app.update.auto':false,'app.update.enabled':false,'app.update.timerFirstInterval':2000000000,'extensions.update.enabled':false,'extensions.getAddons.cache.enabled':false,'browser.safebrowsing.malware.enabled':false,'browser.safebrowsing.phishing.enabled':false,'network.captive-portal-service.enabled':false,'network.connectivity-service.enabled':false,'services.settings.server':'http://127.0.0.1:9/','toolkit.telemetry.enabled':false,'datareporting.healthreport.uploadEnabled':false,'media.gmp-manager.updateEnabled':false,'media.gmp-provider.enabled':false,'network.dns.disablePrefetch':true,'network.prefetch-next':false});
function deepFreeze(value){if(value&&typeof value==='object'){for(const item of Object.values(value))deepFreeze(item);Object.freeze(value);}return value;}
function subjectFixture(cell,options,overrides,ordinary){
  if(!ordinary||typeof ordinary!=='object')throw new Error('canonical prayer fixture is required');
  const canonicalZone=value=>new Intl.DateTimeFormat('en',{timeZone:value}).resolvedOptions().timeZone;
  if(overrides.timezoneId&&overrides.timezone&&canonicalZone(overrides.timezoneId)!==canonicalZone(overrides.timezone))throw new Error('contradictory fixture timezone options');
  const timezone=canonicalZone(overrides.timezoneId??overrides.timezone??cell.timezone??'America/New_York');
  const rawInstant=overrides.instant??cell.instant??'2026-09-07T19:15:00Z',epochMs=typeof rawInstant==='number'?rawInstant:Date.parse(rawInstant);
  if(!Number.isFinite(epochMs))throw new Error('invalid fixture instant');
  const clockMode=overrides.clockMode??cell.clockMode??'fixed';if(!['fixed','running'].includes(clockMode))throw new Error('invalid fixture clock mode');
  const rawWeather=overrides.weather??cell.weather??{};if(!rawWeather||typeof rawWeather!=='object'||Array.isArray(rawWeather))throw new Error('fixture weather must be an object');
  const defaults={code:0,temperature:24,rh:55,dewPoint:14,wind:3,windDirection:90,gust:5,cloud:0,cloudLow:0,cloudMid:0,cloudHigh:0,precipitation:0,rain:0,showers:0,snowfall:0,isDay:1,visibility:24000,elevation:30};
  const weather={...rawWeather};for(const [key,value]of Object.entries(defaults))weather[key]??=value;
  const host=overrides.host===false?null:{iframeWidth:325,iframeHeight:530,cardInset:0,syncPanel:false,...(typeof overrides.host==='object'?overrides.host:{})};
  if(host){for(const size of [host.iframeWidth,host.iframeHeight])if(!Number.isFinite(size)||size<1||size>4096)throw new Error('invalid host dimensions');if(!Number.isFinite(host.cardInset)||host.cardInset<0)throw new Error('invalid card inset');host.syncPanel=!!host.syncPanel;}
  const viewport=overrides.viewport??{width:host?.syncPanel?1000:Math.max(445,(host?.iframeWidth??325)+120),height:Math.max(650,(host?.iframeHeight??530)+120)};
  if(!Number.isInteger(viewport.width)||viewport.width<=0||!Number.isInteger(viewport.height)||viewport.height<=0)throw new Error('invalid fixture viewport');
  if(!Number.isFinite(cell.dpr)||cell.dpr<=0)throw new Error('invalid fixture DPR');
  const reducedMotion=overrides.reducedMotion??cell.reducedMotion??'no-preference';if(!['reduce','no-preference'].includes(reducedMotion))throw new Error('invalid fixture reduced motion');
  const entry=overrides.entry??options.entry??'index.html';if(!['index.html','offline.html'].includes(entry))throw new Error('invalid fixture entry');
  const rawHash=overrides.hash??cell.hash??('#lat=28.5383&lon=-81.3792&label=Central%20FL&method=2&tz='+encodeURIComponent(timezone)+'&seed=1');if(typeof rawHash!=='string'||!rawHash.startsWith('#'))throw new Error('scene hash must begin with #');
  const hash=new URL('http://127.0.0.1/'+entry+rawHash).hash,hashTimezone=new URLSearchParams(hash.slice(1)).get('tz');
  if(hashTimezone&&canonicalZone(hashTimezone)!==timezone)throw new Error('contradictory fixture timezone and scene hash');
  const initScripts=(overrides.initScripts||[]).map(init=>sha256(stable(typeof init==='object'&&init&&'script'in init?{script:String(init.script),arg:init.arg??null}:typeof init==='function'?{script:String(init)}:init)));
  const headless=overrides.headless??!(options.headed||(options['headed-firefox']&&cell.engine==='firefox'));
  if(overrides.firefoxUserPrefs!==undefined&&(!overrides.firefoxUserPrefs||typeof overrides.firefoxUserPrefs!=='object'||Array.isArray(overrides.firefoxUserPrefs)))throw new Error('Firefox preferences must be an object');
  // These exact recorded options drive launch; no second unrecorded override path.
  // The ephemeral refusing proxy address is added only after its loopback bind.
  const launch={headless,args:cell.engine==='chromium'?['--disable-background-networking','--disable-component-update','--disable-domain-reliability','--no-pings','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1']:[],...(cell.engine==='firefox'?{firefoxUserPrefs:{...FIREFOX_PREFS,...overrides.firefoxUserPrefs}}:{})};
  const value=JSON.parse(JSON.stringify({schema:'r003b-subject-fixture/1',instant:new Date(epochMs).toISOString(),epochMs,clockMode,timezone,weather,reducedMotion,viewport,dpr:cell.dpr,entry,hash,search:'',host,prayerDigest:sha256(stable(ordinary)),headless,launch,initScripts,beforeNavigate:overrides.beforeNavigate?sha256(String(overrides.beforeNavigate)):null},(_,item)=>{if(typeof item==='number'&&!Number.isFinite(item))throw new Error('non-finite fixture value');return item;}));
  value.digest=sha256(stable(value));return deepFreeze(value);
}
async function createIsolatedSubject({PW,subject,cell,options={},overrides={},ordinary,signal}){
  const guard=require('./v1_net_guard.cjs');guard.install();
  if(signal?.aborted)throw new Error('cell interrupted before subject launch');
  if(!PW[cell.engine]||typeof PW[cell.engine].launch!=='function'){const e=new Error('engine unavailable: '+cell.engine);e.code='ENGINE_UNAVAILABLE';throw e;}
  const prayer=JSON.parse(stable(ordinary)),initScripts=(overrides.initScripts||[]).map(init=>init&&typeof init==='object'&&'script'in init?{script:init.script,arg:init.arg===undefined?undefined:JSON.parse(JSON.stringify(init.arg))}:init&&typeof init==='object'?JSON.parse(JSON.stringify(init)):init),beforeNavigate=overrides.beforeNavigate;
  const fixture=subjectFixture(cell,options,{...overrides,initScripts,beforeNavigate},prayer);
  const network={externalAllowed:0,requests:[],blocked:[],proxyBlocked:[],unrouted:[],websockets:[],serverAddresses:[],fixture:null,nodeRefused:[]},nodeStart=guard.state.refused.length,pending=new Set();
  const proxy=http.createServer((req,res)=>{network.proxyBlocked.push({url:req.url,kind:'http'});res.writeHead(403);res.end('R003B loopback isolation');});
  const proxySockets=new Set();proxy.on('connection',s=>{proxySockets.add(s);s.once('close',()=>proxySockets.delete(s));});proxy.on('connect',(req,socket)=>{network.proxyBlocked.push({url:req.url,kind:'connect'});socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');});proxy.on('upgrade',(req,socket)=>{network.proxyBlocked.push({url:req.url,kind:'upgrade'});socket.destroy();});
  await new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(0,'127.0.0.1',resolve);});
  let browser,context,page,server,closing=false,frame;
  async function close(){if(closing)return;closing=true;
    if(frame?.evaluate&&!page?.isClosed?.())network.fixture=await frame.evaluate(()=>window.__r003bFixture||null).catch(()=>null);
    if(context)await context.close().catch(()=>{});if(browser)await browser.close().catch(()=>{});await Promise.allSettled([...pending]);
    network.nodeRefused=guard.state.refused.slice(nodeStart);if(server)await server.close();for(const s of proxySockets)s.destroy();await new Promise(resolve=>proxy.close(resolve));
  }
  try{
    const {host,hash,entry,headless,timezone,viewport,reducedMotion}=fixture;
    let productURL;
    server=await createLoopbackServer(subject.root,{hostHTML:()=>hostDocument(productURL,host||{})});
    productURL=server.origin+'/'+entry+hash;
    browser=await PW[cell.engine].launch({...fixture.launch,proxy:{server:'http://127.0.0.1:'+proxy.address().port,bypass:'127.0.0.1'}});
    context=await browser.newContext({viewport,deviceScaleFactor:fixture.dpr,timezoneId:timezone,locale:'en-US',reducedMotion,serviceWorkers:'block',permissions:[]});
    context.setDefaultTimeout?.(Math.min(options['timeout-ms']??cell.timeoutMs,30000));const routed=new WeakSet();
    await context.route('**/*',async route=>{const request=route.request(),url=request.url(),classification=classifyRequest(url,server.origin);routed.add(request);const entry={url,action:classification.action,reason:classification.reason,type:request.resourceType()};network.requests.push(entry);if(classification.action==='continue'){if(/^https?:/i.test(url)&&new URL(url).origin!==server.origin)network.externalAllowed++;return route.continue();}network.blocked.push(entry);return route.abort();});
    if(typeof context.routeWebSocket!=='function')throw new Error('Playwright routeWebSocket is required; no navigation permitted');
    await context.routeWebSocket(/.*/,ws=>{network.websockets.push({url:ws.url(),action:'close'});ws.close();});
    context.on('requestfinished',request=>{const url=request.url();if(!routed.has(request)&&!(/^(data|blob|about):/i.test(url))){network.unrouted.push({url,outcome:'finished'});network.externalAllowed++;}});
    context.on('requestfailed',request=>{const url=request.url();if(!routed.has(request)&&!(/^(data|blob|about):/i.test(url)))network.unrouted.push({url,outcome:'failed'});});
    context.on('response',response=>{if(typeof response.serverAddr!=='function')return;const check=response.serverAddr().then(address=>{if(address?.ipAddress){network.serverAddresses.push(address.ipAddress);if(!guard.isLoopback(address.ipAddress))network.externalAllowed++;}}).catch(()=>{});pending.add(check);check.finally(()=>pending.delete(check));});
    await context.addInitScript(installFixture,{ordinary:prayer,instant:fixture.epochMs,timezone,weather:fixture.weather,clockMode:fixture.clockMode,cardInset:host?.cardInset??0,configuration:fixture});
    for(const init of initScripts){if(init&&typeof init==='object'&&'script'in init)await context.addInitScript(init.script,init.arg);else await context.addInitScript(init);}
    page=await context.newPage();page.setDefaultTimeout?.(Math.min(options['timeout-ms']??cell.timeoutMs,30000));const errors=[];page.on('pageerror',e=>errors.push(String(e.message||e)));
    if(beforeNavigate)await beforeNavigate({page,context});
    const hostUrl=host?server.origin+'/__r003b_host.html':null;await page.goto(hostUrl||productURL,{waitUntil:overrides.waitUntil??'domcontentloaded',timeout:Math.min(options['timeout-ms']??cell.timeoutMs,45000)});
    if(host){const element=await page.waitForSelector('#r003b-widget',{state:'attached'});frame=await element.contentFrame();if(!frame)throw new Error('product iframe missing');await frame.waitForURL(url=>url.href.startsWith(server.origin+'/'+entry),{waitUntil:overrides.waitUntil??'domcontentloaded'});}else frame=page;
    if(new URL(frame.url()).href!==new URL(productURL).href)throw new Error('subject navigation does not match its bound fixture URL');
    if(signal?.aborted)throw new Error('cell interrupted during launch');
    return {browser,context,page,frame,url:productURL,hostUrl,host,fixture,identity:subject.identity,network,errors,engineVersion:browser.version(),close};
  }catch(e){await close();throw e;}
}
module.exports={SCHEMA,ENGINES,VERDICTS,parseOptions,validateCampaign,normalizeResult,aggregateReport,resolveSubject,readSubjectSource,archiveSubject,safeExtractTar,createLoopbackServer,classifyRequest,installFixture,createIsolatedSubject,writeJSON,hashFile,sha256,stable,hostDocument,hostPanelInit};

function attemptRows(cell,reason,verdict='NOT RUN'){return cell.rowIds.map(id=>({id,verdict,reason}));}
function rowError(cell,row){
  if(!row||!cell.rowIds.includes(row.id))return 'unexpected row '+row?.id;
  if(!VERDICTS.includes(row.verdict))return 'invalid verdict for '+row.id;
  if(typeof row.reason!=='string'||!row.reason.trim())return 'explicit reason required for '+row.id;
  return null;
}
function failureRows(cell,rows){
  // Failure authority is independent of capture/completion authority. Snapshot only
  // validated row fields so caller mutation or unserialisable metrics cannot revoke it.
  const failures=new Map();
  for(const row of rows||[])if(!rowError(cell,row)&&row.verdict==='FAIL'&&!failures.has(row.id)){
    const saved={id:row.id,verdict:'FAIL',reason:row.reason};
    if(Array.isArray(row.evidence)&&row.evidence.every(p=>typeof p==='string'))saved.evidence=[...row.evidence];
    failures.set(row.id,saved);
  }
  return cell.rowIds.filter(id=>failures.has(id)).map(id=>failures.get(id));
}
function withFailures(cell,result,failures){
  const saved=failureRows(cell,[...failures,...(result.rows||[])]);
  const rows=cell.rowIds.map(id=>saved.find(r=>r.id===id)||result.rows?.find(r=>r.id===id)||{id,verdict:'NOT RUN',reason:'required row has not completed'});
  return {...result,rows,verdict:combine(rows.map(r=>r.verdict))};
}
function incompleteResult(cell,reason,failures,extra={}){
  return withFailures(cell,{...extra,rows:attemptRows(cell,reason)},failures);
}
function checkpointDigest(value){const {digest:unused,...bound}=value;return sha256(stable(bound));}
function writeCheckpoint(file,value){
  // No await between accepting a FAIL and its atomic checkpoint. fsync protects the
  // observation before later artifact reads, disposal, or a parent kill can happen.
  const temporary=file+'.tmp-'+process.pid+'-'+crypto.randomBytes(6).toString('hex');
  let fd;
  try{fd=fs.openSync(temporary,'wx');fs.writeFileSync(fd,JSON.stringify(value)+'\n');fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;fs.renameSync(temporary,file);}
  finally{if(fd!==undefined)fs.closeSync(fd);if(fs.existsSync(temporary))fs.unlinkSync(temporary);}
}
function createFailureLedger(manifest,cell){
  let failures=[],sequence=0;
  const recordRows=rows=>{
    if(!Array.isArray(rows))throw new Error('collector must return explicit rows');
    const next=failureRows(cell,[...failures,...rows]);
    const envelope={schema:'r003b-worker-observations/1',token:manifest.token,bindingDigest:manifest.bindingDigest,attemptId:manifest.attemptId??null,cellId:cell.id,sequence:++sequence,failures:next};
    envelope.digest=checkpointDigest(envelope);failures=next;writeCheckpoint(path.join(manifest.outputDir,OBSERVATION_FILE),envelope);
    // A malformed sibling does not erase the valid FAILs checkpointed above.
    const seen=new Set();for(const row of rows){const error=rowError(cell,row);if(error)throw new Error(error);if(seen.has(row.id))throw new Error('duplicate row '+row.id);seen.add(row.id);}
    return {sequence,failures:failureRows(cell,failures)};
  };
  recordRows([]);
  return {recordRows,snapshot:()=>({sequence,failures:failureRows(cell,failures)})};
}
async function readFailureCheckpoint({cell,outputDir,token,tokenDigest,bindingDigest,attemptId=null}){
  const file=path.join(outputDir,OBSERVATION_FILE),stat=await fsp.lstat(file).catch(error=>{if(error.code==='ENOENT')return null;throw error;});
  if(!stat)return null;
  if(!stat.isFile()||stat.isSymbolicLink())throw new Error('failure checkpoint must be a regular file');
  const envelope=JSON.parse(await fsp.readFile(file,'utf8'));
  if(envelope.schema!=='r003b-worker-observations/1'||typeof envelope.token!=='string'||(token?envelope.token!==token:sha256(envelope.token)!==tokenDigest)||envelope.bindingDigest!==bindingDigest||envelope.attemptId!==attemptId||envelope.cellId!==cell.id||envelope.digest!==checkpointDigest(envelope))throw new Error('failure checkpoint binding or integrity mismatch');
  if(!Number.isSafeInteger(envelope.sequence)||envelope.sequence<1)throw new Error('invalid failure checkpoint sequence');
  const checked=normalizeResult(cell,{rows:envelope.failures});
  if(envelope.failures.some(row=>row.verdict!=='FAIL'))throw new Error('failure checkpoint cannot grant completion authority');
  return {sequence:envelope.sequence,digest:envelope.digest,failures:failureRows(cell,checked.rows)};
}
function observationIdentity({cell,token,tokenDigest,bindingDigest,attemptId=null}){
  return {bindingDigest,attemptId,cellId:cell.id,tokenDigest:token?sha256(token):tokenDigest};
}
function kernelLeaseAddress(kind,key,platform=process.platform){
  const digest=sha256(kind+'\0'+key),name='r003b-'+kind+'-'+digest;
  if(platform==='win32')return '\\\\.\\pipe\\'+name;
  // Some Linux execution hosts prohibit AF_UNIX but admit loopback TCP. A fixed
  // 127/8 endpoint is still a process-owned exclusive kernel resource. Never
  // choose another endpoint on collision: that would split one stream's fence.
  if(platform==='linux'){const bytes=Buffer.from(digest,'hex');return {host:'127.'+[0,1,2].map(i=>1+bytes[i]%254).join('.'),port:16384+bytes.readUInt16BE(3)%49152};}
  throw new Error('kernel observation custody requires Linux or Windows');
}
async function acquireKernelLease(kind,key){
  const address=kernelLeaseAddress(kind,key),server=net.createServer(socket=>socket.destroy());
  const acquired=await new Promise((resolve,reject)=>{
    // Windows can report an existing first-instance named pipe as EACCES. Both
    // outcomes mean ownership is unavailable; neither permits a second endpoint.
    const failed=error=>{if(['EADDRINUSE','EACCES'].includes(error.code))resolve(false);else reject(error);};
    server.once('error',failed);server.listen({...(typeof address==='string'?{path:address}:address),exclusive:true},()=>{server.removeListener('error',failed);resolve(true);});
  });
  if(!acquired)return null;
  server.unref();let closed=false;
  return {id:sha256(stable(address)),async close(){if(closed)return;closed=true;await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve()));}};
}
async function acquireObservationLease(input){return acquireKernelLease('observations',stable(observationIdentity(input)));}
async function readTerminalSeal(input){
  const file=path.join(input.outputDir,TERMINAL_FILE),stat=await fsp.lstat(file).catch(error=>{if(error.code==='ENOENT')return null;throw error;});
  if(!stat)return null;
  if(!stat.isFile()||stat.isSymbolicLink())throw new Error('observation terminal seal must be a regular file');
  const terminal=JSON.parse(await fsp.readFile(file,'utf8')),identity=observationIdentity(input);
  const leaseId=sha256(stable(kernelLeaseAddress('observations',stable(identity))));
  if(terminal.schema!=='r003b-observation-terminal/1'||Object.entries(identity).some(([key,value])=>terminal[key]!==value)||terminal.digest!==checkpointDigest(terminal)||terminal.proof?.kind!=='exclusive-kernel-lease'||terminal.proof.id!==leaseId)throw new Error('observation terminal seal binding or integrity mismatch');
  return terminal;
}
async function admitObservationWriter(manifest){
  const lease=await acquireObservationLease(manifest);
  if(!lease)throw new Error('observation stream is owned or ownership is unverified; duplicate worker refused');
  // The worker never voluntarily releases this lease. An unref listener does not
  // keep Node alive, but its kernel ownership lasts until this process ends.
  // A delayed worker must check the permanent seal while owning the same fence
  // used by recovery, before any checkpoint or collector can execute.
  try{if(await readTerminalSeal(manifest))throw new Error('observation stream is terminal; delayed worker refused');}
  catch(error){await lease.close();throw error;}
  WORKER_LEASES.add(lease);
}
async function settleObservationStream(input,{waitUntil=Date.now()+5000,cancelled=()=>false}={}){
  if(!Number.isFinite(waitUntil))throw new Error('finite observation recovery deadline required');
  while(true){
    const lease=await acquireObservationLease(input);
    if(lease){
      try{
        // Reading the checkpoint BEFORE obtaining this fence is provisional only.
        // Exclusive ownership proves no admitted writer remains; the seal prevents
        // a previously spawned, not-yet-admitted worker from starting afterwards.
        const checkpoint=await readFailureCheckpoint(input),existing=await readTerminalSeal(input);
        if(existing&&stable(existing.checkpoint)!==stable(checkpoint))throw new Error('terminal observation checkpoint changed after sealing');
        const terminal=existing||{schema:'r003b-observation-terminal/1',...observationIdentity(input),checkpoint,proof:{kind:'exclusive-kernel-lease',id:lease.id},sealedAt:new Date().toISOString()};
        if(!existing){terminal.digest=checkpointDigest(terminal);writeCheckpoint(path.join(input.outputDir,TERMINAL_FILE),terminal);}
        return {checkpoint,observationStream:{state:'TERMINAL',terminal}};
      }finally{await lease.close();}
    }
    if(cancelled()||Date.now()>=waitUntil){
      const checkpoint=await readFailureCheckpoint(input);
      return {checkpoint,observationStream:{state:'UNVERIFIED',reason:cancelled()?'recovery interrupted while the observation writer still owns its kernel lease':'observation writer has not released its kernel lease before the bounded recovery deadline'}};
    }
    await new Promise(resolve=>setTimeout(resolve,Math.min(100,Math.max(1,waitUntil-Date.now()))));
  }
}
function internalWorkerPath(name){return WORKER_FILES.some(file=>name===file||name.startsWith(file+'.tmp-'));}
module.exports.kernelLeaseAddress=kernelLeaseAddress;
module.exports.acquireObservationLease=acquireObservationLease;
module.exports.settleObservationStream=settleObservationStream;
async function harnessIdentity(repo,campaign,registrationFiles){
  const driver=path.resolve(campaign.driver||process.argv[1]);
  const supplied=[...(campaign.registrationFiles||[]),...(registrationFiles||[])];
  const files=new Map();
  for(const input of [driver,...supplied.map(p=>path.resolve(repo,p)),__filename,path.join(__dirname,'v1_net_guard.cjs'),path.join(repo,'tests/r0002-ordinary.json')]){
    const absolute=path.resolve(input),relative=inside(repo,absolute)?path.relative(repo,absolute).split(path.sep).join('/'):'framework/'+path.basename(absolute);
    const stat=await fsp.lstat(absolute);if(!stat.isFile()||stat.isSymbolicLink())throw new Error('harness file must be a regular file: '+relative);
    const value={path:relative,bytes:stat.size,sha256:await hashFile(absolute)};
    if(files.has(relative)&&stable(files.get(relative))!==stable(value))throw new Error('ambiguous harness file identity '+relative);files.set(relative,value);
  }
  return {gitCommit:await git(repo,['rev-parse','HEAD']),files:[...files.values()].sort((a,b)=>a.path.localeCompare(b.path)),driver};
}
function loadPlaywright(request,repo){
  const resolved=require.resolve(request||'playwright',{paths:[repo,__dirname]});return {PW:require(resolved),resolved};
}
async function playwrightIdentity(options,repo,evidenceKind){
  if(evidenceKind==='synthetic-unit-control')return {kind:'synthetic-unit-control',version:'none; no browser launched'};
  try{const {PW,resolved}=loadPlaywright(options.playwright,repo);let current=path.dirname(resolved),pkg=null;for(let i=0;i<5;i++){const file=path.join(current,'package.json');if(fs.existsSync(file)){const data=JSON.parse(await fsp.readFile(file,'utf8'));if(data.name&&data.version){pkg={name:data.name,version:data.version,sha256:await hashFile(file)};break;}}current=path.dirname(current);}
    return {kind:'playwright',package:pkg||{version:'unknown',sha256:await hashFile(resolved)},engines:ENGINES.map(engine=>({engine,available:typeof PW[engine]?.launch==='function',executablePresent:typeof PW[engine]?.executablePath==='function'?fs.existsSync(PW[engine].executablePath()):false}))};
  }catch(e){return {kind:'unavailable',reason:'Playwright module cannot be loaded: '+e.code};}
}
async function artifactInventory(outputDir){
  const result=[];
  async function walk(directory,prefix=''){
    for(const entry of await fsp.readdir(directory,{withFileTypes:true})){
      const name=prefix+entry.name;
      if(!prefix&&internalWorkerPath(entry.name))continue;
      safeRelative(name);const file=path.join(directory,entry.name);
      if(entry.isSymbolicLink())throw new Error('artifact symlinks are not admitted: '+name);
      if(entry.isDirectory())await walk(file,name+'/');
      else if(entry.isFile()){const stat=await fsp.stat(file);result.push({path:name,bytes:stat.size,sha256:await hashFile(file)});}
      else throw new Error('unsupported artifact type: '+name);
    }
  }
  await walk(outputDir);return result.sort((a,b)=>a.path.localeCompare(b.path));
}
async function verifyArtifacts(result,outputDir){
  for(const row of result.rows){
    if(row.evidence==null)continue;
    if(!Array.isArray(row.evidence))throw new Error('evidence must be an array of relative artifact paths');
    for(const name of row.evidence){safeRelative(name);const file=path.join(outputDir,...name.split('/'));const real=await fsp.realpath(file).catch(()=>null);if(!real||!inside(outputDir,real)||(await fsp.stat(real)).isFile()===false)throw new Error('missing evidence capture: '+name);}
  }
  // Hash raw captures and subdirectories too, including artifacts referenced from collector JSON.
  return artifactInventory(outputDir);
}
async function verifyRetainedArtifacts(report,out){
  for(const attempt of report.attempts){
    if(attempt.observationStream?.state==='TERMINAL'){
      safeRelative(attempt.artifactDirectory);
      const input={cell:{id:attempt.cellId},outputDir:path.join(out,...attempt.artifactDirectory.split('/')),attemptId:attempt.id,bindingDigest:report.bindingDigest,tokenDigest:attempt.failureCustody?.tokenDigest};
      const terminal=await readTerminalSeal(input);
      if(!terminal||stable(terminal)!==stable(attempt.observationStream.terminal))throw new Error('retained observation terminal seal missing or mismatched: '+attempt.id);
    }
    if(!attempt.artifacts)continue;
    safeRelative(attempt.artifactDirectory);
    const directory=path.join(out,...attempt.artifactDirectory.split('/'));
    for(const artifact of attempt.artifacts){
      safeRelative(artifact.path);const file=path.join(directory,...artifact.path.split('/'));
      const stat=await fsp.lstat(file).catch(()=>null);
      if(!stat||!stat.isFile()||stat.isSymbolicLink())throw new Error('retained artifact missing or unsafe: '+attempt.id+'/'+artifact.path);
      if(stat.size!==artifact.bytes||await hashFile(file)!==artifact.sha256)throw new Error('retained artifact hash mismatch: '+attempt.id+'/'+artifact.path);
    }
  }
}
async function runWorker({campaign,cells,runCell,argv,registrationFiles}){
  if(argv.length!==2||argv[0]!=='--_r003b-worker')throw new Error('invalid internal worker invocation');
  const manifest=JSON.parse(await fsp.readFile(argv[1],'utf8'));
  if(manifest.schema!=='r003b-worker/1'||!process.env.R003B_WORKER_TOKEN||manifest.token!==process.env.R003B_WORKER_TOKEN)throw new Error('internal worker requires its parent custody token');
  if(manifest.workerDeadline!==undefined){
    if(!Number.isSafeInteger(manifest.workerDeadline))throw new Error('invalid worker fallback deadline');
    if(manifest.workerDeadline<=Date.now())throw new Error('worker admission deadline has expired');
    // Parent timers give the normal verdict. This independent bound remains live
    // if the supervising process is killed before it can terminate its worker.
    const fallback=setTimeout(()=>{void killProcessTree({pid:process.pid,kill:signal=>process.kill(process.pid,signal)});},Math.max(1,manifest.workerDeadline-Date.now()));fallback.unref();
  }
  await admitObservationWriter(manifest);
  const cell=cells.find(c=>c.id===manifest.cell.id);if(!cell||stable(cell)!==stable(manifest.cell))throw new Error('worker cell specification mismatch');
  const current=await harnessIdentity(manifest.options.repo,campaign,registrationFiles);const {driver:unused,...identity}=current;
  if(stable(identity)!==stable(manifest.harness))throw new Error('worker harness binding mismatch');
  require('./v1_net_guard.cjs').install();
  const opened=[],abort=new AbortController(),ledger=createFailureLedger(manifest,cell);let result;
  const write=(relative,value)=>{safeRelative(relative);if(internalWorkerPath(relative))throw new Error('reserved worker custody path: '+relative);return writeJSON(path.join(manifest.outputDir,...relative.split('/')),value);};
  const unfinished=(error,stage)=>incompleteResult(cell,String(error.code?error.code+': ':'')+String(error.message||error),ledger.snapshot().failures,{...result,completion:{status:'INCOMPLETE',stage},error:{name:error.name,message:error.message,code:error.code??null}});
  const recordNetwork=()=>{
    const network=opened.map(({role,subject})=>({role,engine:cell.engine,engineVersion:subject.engineVersion,identity:subject.identity,ledger:subject.network,errors:subject.errors}));
    for(const item of network)if(item.ledger.externalAllowed!==0)ledger.recordRows(attemptRows(cell,'network isolation failed: external allowed requests = '+item.ledger.externalAllowed,'FAIL'));
    return network;
  };
  try{
    const openSubject=async(role,overrides={})=>{
      if(!['baseline','control','candidate'].includes(role))throw new Error('unknown subject role '+role);
      const {PW}=loadPlaywright(manifest.options.playwright,manifest.options.repo);
      const openedSubject=await createIsolatedSubject({PW,subject:manifest.subjects[role],cell,options:manifest.options,overrides,ordinary:manifest.ordinary,signal:abort.signal});openedSubject.role=role;opened.push({role,subject:openedSubject});return openedSubject;
    };
    const returned=await runCell({cell,options:manifest.options,subjects:Object.fromEntries(Object.entries(manifest.subjects).map(([role,s])=>[role,s.identity])),outputDir:manifest.outputDir,openSubject,writeJSON:write,recordRows:ledger.recordRows,signal:abort.signal});
    ledger.recordRows(returned?.rows);
    result=withFailures(cell,normalizeResult(cell,returned),ledger.snapshot().failures);
    if(manifest.evidenceKind==='native-browser'&&!opened.length)throw new Error('native collector opened no archived browser subject');
    result.artifacts=await verifyArtifacts(result,manifest.outputDir);
  }catch(e){result=unfinished(e,'collection-or-artifacts');}
  // Completion failures never overwrite observation authority. A hanging close is
  // killed by the parent, which reads the same already durable failure checkpoint.
  result.network=recordNetwork();abort.abort();
  for(const {subject} of opened)try{await subject.close();}catch(e){result=unfinished(e,'cleanup');}
  result.network=recordNetwork();result=withFailures(cell,result,ledger.snapshot().failures);
  result.failureObservations=ledger.snapshot();result.completion??={status:'COMPLETE'};
  await writeJSON(manifest.resultFile,{schema:'r003b-worker-result/1',token:manifest.token,bindingDigest:manifest.bindingDigest,cellId:cell.id,result});
  return {exitCode:result.verdict==='FAIL'?1:result.verdict==='PASS'?0:2};
}
async function killProcessTree(child){
  if(!child?.pid)return;
  if(process.platform==='win32')await execFileAsync('taskkill',['/PID',String(child.pid),'/T','/F'],{timeout:5000,windowsHide:true}).catch(()=>{});
  else try{process.kill(-child.pid,'SIGKILL');}catch(e){if(e.code!=='ESRCH')try{child.kill('SIGKILL');}catch{}}
}
async function launchWorker({driver,manifestFile,manifest,timeoutMs,interrupt}){
  await writeJSON(manifestFile,manifest);
  const stdout=fs.createWriteStream(path.join(manifest.outputDir,'worker.stdout.log'),{flags:'wx'}),stderr=fs.createWriteStream(path.join(manifest.outputDir,'worker.stderr.log'),{flags:'wx'});
  let child,status='COMPLETED',reason=null,timer;
  try{
    const completion=new Promise((resolve,reject)=>{
      child=spawn(process.execPath,[driver,'--_r003b-worker',manifestFile],{cwd:manifest.options.repo,env:{...process.env,R003B_WORKER_TOKEN:manifest.token},stdio:['ignore','pipe','pipe'],detached:process.platform!=='win32',windowsHide:true});
      child.stdout.pipe(stdout);child.stderr.pipe(stderr);child.once('error',reject);child.once('close',(code,signal)=>resolve({code,signal}));
    });
    const stop=async kind=>{if(status!=='COMPLETED')return;status=kind;reason=kind==='TIMEOUT'?'cell timeout after '+timeoutMs+' ms':kind==='CAMPAIGN_TIMEOUT'?'campaign lifetime exhausted':'campaign interrupted';await killProcessTree(child);};
    interrupt.stop=stop;
    timer=setTimeout(()=>{void stop('TIMEOUT');},timeoutMs);
    if(interrupt.reason)await stop(interrupt.reason);
    const outcome=await completion;
    let checkpoint=null,checkpointError=null,normalized=null,resultError=null,settlement=null;
    try{settlement=await settleObservationStream({...manifest,attemptId:manifest.attemptId??null});checkpoint=settlement.checkpoint;}catch(e){checkpointError=e;try{checkpoint=await readFailureCheckpoint({...manifest,attemptId:manifest.attemptId??null});}catch{}}
    try{
      const envelope=JSON.parse(await fsp.readFile(manifest.resultFile,'utf8'));
      if(envelope.schema!=='r003b-worker-result/1'||envelope.token!==manifest.token||envelope.bindingDigest!==manifest.bindingDigest||envelope.cellId!==manifest.cell.id)throw new Error('worker result binding mismatch');
      normalized=normalizeResult(manifest.cell,envelope.result);
    }catch(e){resultError=e;}
    const failures=failureRows(manifest.cell,[...(checkpoint?.failures||[]),...(normalized?.rows||[])]);
    const observationStream=settlement?.observationStream||{state:'UNVERIFIED',reason:checkpointError?.message||'observation termination was not verified'};
    const unfinished=(why,executionStatus)=>incompleteResult(manifest.cell,why,failures,{status:observationStream.state==='TERMINAL'?executionStatus:'RUNNING',process:outcome,failureObservations:checkpoint,observationStream,completion:{status:'INCOMPLETE',stage:'worker-execution'}});
    if(observationStream.state!=='TERMINAL')return unfinished('worker observation stream remains unverified: '+observationStream.reason,'CRASHED');
    if(status!=='COMPLETED')return unfinished(reason+(checkpointError?'; '+checkpointError.message:''),status);
    if(checkpointError)return unfinished('worker failure checkpoint refused: '+checkpointError.message,'CRASHED');
    if(resultError)return unfinished('worker crash or exit without a complete result (exit '+outcome.code+', signal '+outcome.signal+'): '+resultError.message,'CRASHED');
    if(!checkpoint)return unfinished('worker exited without its failure checkpoint','CRASHED');
    if(outcome.signal||![0,1,2].includes(outcome.code)||(outcome.code!==0&&normalized.verdict==='PASS'))return unfinished('worker exited unsuccessfully after writing a result','CRASHED');
    return {...withFailures(manifest.cell,normalized,failures),status:'COMPLETED',process:outcome,failureObservations:checkpoint,observationStream};
  }catch(e){
    await killProcessTree(child);let checkpoint=null,settlement=null;
    try{settlement=await settleObservationStream({...manifest,attemptId:manifest.attemptId??null});checkpoint=settlement.checkpoint;}catch{try{checkpoint=await readFailureCheckpoint({...manifest,attemptId:manifest.attemptId??null});}catch{}}
    const observationStream=settlement?.observationStream||{state:'UNVERIFIED',reason:'worker execution and termination could not be verified'};
    return incompleteResult(manifest.cell,'worker execution failed: '+e.message,checkpoint?.failures||[],{status:observationStream.state==='TERMINAL'?'CRASHED':'RUNNING',failureObservations:checkpoint,observationStream});
  }
  finally{clearTimeout(timer);interrupt.stop=null;stdout.end();stderr.end();}
}
function reportDigest(report){const {reportDigest:ignored,...rest}=report;return sha256(stable(rest));}
async function acquireOutput(out,resume){
  if(!resume){await fsp.mkdir(path.dirname(out),{recursive:true});try{await fsp.mkdir(out);}catch(e){if(e.code==='EEXIST')throw new Error('output directory already exists; use --resume with matching inputs or choose a fresh directory');throw e;}}
  else if(!fs.existsSync(path.join(out,'report.json')))throw new Error('--resume requires an existing campaign report');
  const real=await fsp.realpath(out),lease=await acquireKernelLease('output',process.platform==='win32'?real.toLowerCase():real);
  if(!lease)throw new Error('campaign output is owned by another live controller or its kernel ownership is unverified');
  const lock=path.join(out,'.r003b-lock.json'),token=crypto.randomBytes(24).toString('hex');
  try{await writeJSON(lock,{schema:'r003b-output-custody/2',pid:process.pid,token,kernelLease:lease.id});}catch(error){await lease.close();throw error;}
  // PID is informational only. Kernel ownership ends with the actual controller,
  // so PID reuse or a stale file never authorizes killing or stealing a process.
  return async()=>{try{const current=JSON.parse(await fsp.readFile(lock,'utf8').catch(()=>'{}'));if(current.token===token)await fsp.unlink(lock);}finally{await lease.close();}};
}
async function runCampaign({campaign,cells,runCell,argv=process.argv.slice(2),registrationFiles=[]}){
  const validated=validateCampaign(campaign,cells);cells=validated.cells;
  if(argv[0]==='--_r003b-worker')return runWorker({campaign,cells,runCell,argv,registrationFiles});
  const options=parseOptions(argv);
  if(options.list){const listing={schema:SCHEMA,campaign:{id:campaign.id,version:campaign.version},engines:ENGINES,requiredRows:campaign.requiredRows,cells,estimatedMaximumMs:cells.reduce((n,c)=>n+c.timeoutMs,0),note:'Cell lifetimes are upper bounds; no native observation is made by --list.'};process.stdout.write(JSON.stringify(listing,null,2)+'\n');return {exitCode:0,...listing};}
  for(const key of ['baseline','candidate','out'])if(!options[key])throw new Error('--'+key+' is required');
  if(options.cell&&!cells.some(c=>c.id===options.cell))throw new Error('unknown exact cell id '+options.cell);
  const started=Date.now(),repo=path.resolve(options.repo||path.join(__dirname,'..','..')),out=path.resolve(options.out);options.repo=repo;options.out=out;options.entry??='index.html';
  const processGuard=require('./v1_net_guard.cjs');processGuard.install();
  const evidenceKind=campaign.evidenceKind||'native-browser';if(!['native-browser','synthetic-unit-control'].includes(evidenceKind))throw new Error('invalid evidence kind');
  const baseline=await resolveSubject(repo,options.baseline,{expectedTree:options['baseline-tree']}),candidate=await resolveSubject(repo,options.candidate,{expectedTree:options['candidate-tree']});
  const scopeReceipt=campaign.validateSubjects?await campaign.validateSubjects({baseline,candidate,repo,readSource:(identity,name)=>readSubjectSource(repo,identity,name)}):null;
  const harness=await harnessIdentity(repo,campaign,registrationFiles),{driver,...harnessBound}=harness;
  const browser=await playwrightIdentity(options,repo,evidenceKind),ordinary=JSON.parse(await fsp.readFile(path.join(repo,'tests/r0002-ordinary.json'),'utf8'));
  const binding={campaign:{id:campaign.id,version:campaign.version},evidenceKind,scopeReceipt,subjects:{baseline,control:baseline,candidate},harness:harnessBound,playwright:browser,cells,requiredRows:campaign.requiredRows,environment:{platform:process.platform,arch:process.arch,node:process.version,osRelease:os.release(),entry:options.entry,headed:!!options.headed,headedFirefox:!!options['headed-firefox'],captureFps:options['capture-fps']??60},fixture:{prayer:sha256(stable(ordinary)),clock:'Date only; performance, timers and requestAnimationFrame remain native',version:1}};
  const bindingDigest=sha256(stable(binding));let report;
  const release=await acquireOutput(out,!!options.resume),archives=[];
  let interrupted=null,active={stop:null,reason:null},campaignTimer;
  const onSignal=signal=>{interrupted=signal;active.reason='INTERRUPTED';if(active.stop)void active.stop('INTERRUPTED');};
  process.once('SIGINT',onSignal);process.once('SIGTERM',onSignal);
  const campaignLimit=options['campaign-timeout-ms']??(cells.reduce((n,c)=>n+(options['timeout-ms']??c.timeoutMs),0)+180000);
  const flush=async()=>{const aggregate=aggregateReport({cells,requiredRows:campaign.requiredRows,attempts:report.attempts});Object.assign(report,aggregate,{updatedAt:new Date().toISOString()});report.reportDigest=reportDigest(report);await writeJSON(path.join(out,'report.json'),report);};
  try{
    // Read after taking exclusive controller ownership: a crashed predecessor may
    // have flushed a newer report while this process was resolving its inputs.
    if(options.resume){
      report=JSON.parse(await fsp.readFile(path.join(out,'report.json'),'utf8'));if(report.schema!==SCHEMA||report.reportDigest!==reportDigest(report))throw new Error('resume report integrity mismatch');if(report.bindingDigest!==bindingDigest||stable(report.binding)!==stable(binding))throw new Error('resume binding mismatch: stale subjects, cells, harness, browser or environment');await verifyRetainedArtifacts(report,out);
    }
    report??={schema:SCHEMA,campaign:{id:campaign.id,version:campaign.version},evidenceKind,binding,bindingDigest,createdAt:new Date().toISOString(),attempts:[],runs:[],driverNetwork:{externalAllowed:0,blocked:processGuard.state.refused},note:evidenceKind==='synthetic-unit-control'?'Synthetic orchestration controls only; this is not native acceptance evidence.':'PASS is an explicit collector verdict and requires every mapped cell. WebKit is not Safari.'};
    campaignTimer=setTimeout(()=>{interrupted='campaign-timeout';active.reason='CAMPAIGN_TIMEOUT';if(active.stop)void active.stop('CAMPAIGN_TIMEOUT');},Math.max(1,campaignLimit-(Date.now()-started)));
    for(const attempt of report.attempts)if(attempt.observationStream?.state!=='TERMINAL'){
      safeRelative(attempt.artifactDirectory);const cell=cells.find(c=>c.id===attempt.cellId);
      if(!cell||attempt.failureCustody?.schema!=='r003b-failure-custody/1'||!/^[a-f0-9]{64}$/.test(attempt.failureCustody.tokenDigest)||!Number.isSafeInteger(attempt.workerDeadline))throw new Error('resume unfinished attempt has no bound observation custody and deadline');
      process.stdout.write(JSON.stringify({cell:cell.id,recovery:'waiting for the previous observation stream to become terminal'})+'\n');
      const settled=await settleObservationStream({cell,outputDir:path.join(out,...attempt.artifactDirectory.split('/')),tokenDigest:attempt.failureCustody.tokenDigest,bindingDigest,attemptId:attempt.id},{waitUntil:Math.min(attempt.workerDeadline+5000,started+campaignLimit),cancelled:()=>!!interrupted});
      const terminal=settled.observationStream.state==='TERMINAL',checkpoint=settled.checkpoint;
      Object.assign(attempt,incompleteResult(cell,terminal?'prior process stopped before recording completion':settled.observationStream.reason,[...(attempt.failureObservations?.failures||[]),...(attempt.rows||[]),...(checkpoint?.failures||[])],{status:terminal?'INTERRUPTED':'RUNNING',failureObservations:checkpoint,observationStream:settled.observationStream,...(terminal?{endedAt:new Date().toISOString()}:{})}));
    }
    report.runs.push({startedAt:new Date(started).toISOString(),mode:options.diagnose?'diagnose':options.cell?'cell':'campaign',cell:options.cell??null,resume:!!options.resume,timeoutMs:options['timeout-ms']??null,campaignTimeoutMs:campaignLimit});await flush();
    if(report.attempts.some(attempt=>attempt.observationStream?.state!=='TERMINAL')){
      report.runs.at(-1).endedAt=new Date().toISOString();report.runs.at(-1).stopped=interrupted||'recovery-unverified';await flush();
      process.stdout.write(JSON.stringify({campaign:campaign.id,verdict:report.verdict,rows:report.rows,report:'report.json',recovery:'prior observation stream remains active or unverified; no retry started'})+'\n');return report;
    }
    const archivedBaseline=await archiveSubject(repo,baseline);archives.push(archivedBaseline);const archivedCandidate=await archiveSubject(repo,candidate);archives.push(archivedCandidate);
    const subjects={baseline:archivedBaseline,control:archivedBaseline,candidate:archivedCandidate};report.subjectRuntime={baseline:archivedBaseline.identity,control:archivedBaseline.identity,candidate:archivedCandidate.identity};await flush();
    const selected=cells.filter(c=>options.cell?c.id===options.cell:options.diagnose?c.diagnostic:true);
    for(const cell of selected){
      if(interrupted)break;
      const previous=report.cells.find(c=>c.id===cell.id);if(options.resume&&!options.cell&&!options.diagnose&&previous?.verdict==='PASS')continue;
      const index=report.attempts.length+1,id=String(index).padStart(5,'0')+'-'+cell.id,outputDir=path.join(out,'attempts',id);await fsp.mkdir(outputDir,{recursive:true});
      const token=crypto.randomBytes(24).toString('hex');
      const timeoutMs=options['timeout-ms']??cell.timeoutMs;
      const manifest={schema:'r003b-worker/1',token,attemptId:id,workerDeadline:Date.now()+Math.min(timeoutMs,Math.max(1,campaignLimit-(Date.now()-started)))+2000,bindingDigest,harness:harnessBound,evidenceKind,cell,options,ordinary,outputDir,resultFile:path.join(outputDir,'worker-result.json'),subjects:Object.fromEntries(Object.entries(subjects).map(([role,s])=>[role,{root:s.root,identity:s.identity}]))};
      const attempt={id,cellId:cell.id,status:'RUNNING',startedAt:new Date().toISOString(),rows:attemptRows(cell,'cell started but has not completed'),verdict:'NOT RUN',artifactDirectory:'attempts/'+id,failureCustody:{schema:'r003b-failure-custody/1',tokenDigest:sha256(token)},workerDeadline:manifest.workerDeadline,observationStream:{state:'OPEN'}};report.attempts.push(attempt);await flush();
      if(interrupted){const settled=await settleObservationStream(manifest);Object.assign(attempt,incompleteResult(cell,'campaign interrupted before worker launch',settled.checkpoint?.failures||[],{status:'INTERRUPTED',observationStream:settled.observationStream,failureObservations:settled.checkpoint,endedAt:new Date().toISOString()}));await flush();break;}
      const result=await launchWorker({driver,manifestFile:path.join(outputDir,'worker-input.json'),manifest,timeoutMs,interrupt:active});Object.assign(attempt,result,{endedAt:new Date().toISOString()});
      // Commit recovered observations to the report before removing recovery files.
      // A parent crash between these steps leaves either the checkpoint or final rows.
      await flush();
      // Runtime paths and the random worker token are process custody, not portable evidence.
      if(attempt.observationStream.state==='TERMINAL'){
        await fsp.unlink(path.join(outputDir,'worker-input.json')).catch(()=>{});await fsp.unlink(path.join(outputDir,'worker-result.json')).catch(()=>{});await fsp.unlink(path.join(outputDir,OBSERVATION_FILE)).catch(()=>{});
      }else{interrupted='worker-quiescence-unverified';report.runtimeCleanup={state:'retained',reason:'runtime archives remain owned by an unverified observation worker'};}
      process.stdout.write(JSON.stringify({cell:cell.id,verdict:attempt.verdict,status:attempt.status})+'\n');
      if(interrupted||!options.diagnose&&!options['keep-going']&&['FAIL','NOT RUN'].includes(attempt.verdict))break;
    }
    report.runs.at(-1).endedAt=new Date().toISOString();report.runs.at(-1).stopped=interrupted||null;await flush();
    process.stdout.write(JSON.stringify({campaign:campaign.id,verdict:report.verdict,rows:report.rows,report:'report.json'})+'\n');return report;
  }finally{clearTimeout(campaignTimer);process.removeListener('SIGINT',onSignal);process.removeListener('SIGTERM',onSignal);if(active.stop)await active.stop('INTERRUPTED');if(!report?.attempts.some(attempt=>attempt.observationStream?.state!=='TERMINAL'))for(const archive of archives)await archive.close();await release();}
}
module.exports.runCampaign=runCampaign;
module.exports.reportDigest=reportDigest;

// AGENTS X29 supplemental acquisition. These TEST-only helpers prepare viewing
// evidence; a completed packet remains OWNER, never an automatic visual PASS.
const VIEWING_MODES=Object.freeze(['normal','reduced','motionfull']);
const VIEWING_ROLES=Object.freeze(['baseline','control','candidate']);
const VIEWING_CALIBRATION=Object.freeze(['beforeWriteRefused','pixelsMatch','sameTimeNewFrameRefused','delayedWrongFrameRefused','clearRefused','restored']);
const VIEWING_STILLS=deepFreeze([
  {scene:'sunrise',instant:'2026-11-13T11:55:00Z',solar:'rising',weather:{code:0,cloud:0,cloudLow:0,cloudMid:0,cloudHigh:0},planningSunAltitudeDeg:.898223633899011},
  {scene:'sunset',instant:'2026-11-13T22:25:00Z',solar:'setting',weather:{code:0,cloud:0,cloudLow:0,cloudMid:0,cloudHigh:0},planningSunAltitudeDeg:.7764567215358887},
  {scene:'moonlit-clouds',instant:'2026-11-24T23:30:00Z',lunar:true,clouds:true,weather:{code:2,cloud:50,cloudLow:20,cloudMid:25,cloudHigh:5}},
  {scene:'sundogs',instant:'2026-11-13T11:55:00Z',solar:'low',optic:'sundogs',permission:'--sundogs',debugOptic:'sundogs',weather:{code:2,cloud:35,cloudLow:0,cloudMid:20,cloudHigh:30,temperature:-5,rh:80,dewPoint:-8,wind:2}},
  {scene:'pillar',instant:'2026-11-13T11:55:00Z',solar:'low',optic:'pillar',permission:'--sunpillar',debugOptic:'pillar',weather:{code:2,cloud:35,cloudLow:0,cloudMid:20,cloudHigh:30,temperature:-5,rh:80,dewPoint:-8,wind:2}},
  {scene:'crepuscular',instant:'2026-11-13T13:00:00Z',solar:'day',optic:'godray',permission:'--ray',debugOptic:'anticrep',hiddenAnticrep:true,weather:{code:2,cloud:50,cloudLow:0,cloudMid:45,cloudHigh:5,temperature:25,rh:80,dewPoint:18,wind:2},planningSunAltitudeDeg:13.781624314009687},
  {scene:'lunar-halo',instant:'2026-11-24T23:30:00Z',lunar:true,optic:'lunarHalo',permission:'--mhalo',lunarPermission:'halo',debugOptic:'lunarhalo',weather:{code:2,cloud:35,cloudLow:0,cloudMid:20,cloudHigh:30,temperature:-5,rh:80,dewPoint:-8,wind:2}},
  {scene:'paraselene',instant:'2026-11-24T23:30:00Z',lunar:true,optic:'paraselene',permission:'--mparhelia',lunarPermission:'paraselenae',debugOptic:'paraselene',weather:{code:2,cloud:35,cloudLow:0,cloudMid:20,cloudHigh:30,temperature:-5,rh:80,dewPoint:-8,wind:2}},
  {scene:'lunar-corona',instant:'2026-11-24T23:30:00Z',lunar:true,optic:'corona',permission:'--mcorona',lunarPermission:'corona',weather:{code:2,cloud:45,cloudLow:10,cloudMid:35,cloudHigh:0,temperature:12,rh:80,dewPoint:9,wind:2,visibility:12000}}
]);
const viewingPlans=new Map();
function makeViewingPlan({scope='shared-watch-delta'}={}){
  if(!['shared-watch-delta','s1-canvas'].includes(scope))throw new Error('unsupported viewing acquisition scope');
  if(viewingPlans.has(scope))return viewingPlans.get(scope);
  const scenes={day:'2026-11-13T17:30:00Z',fajr:'2026-11-13T10:50:00Z',night:'2026-11-14T03:30:00Z'},deltaT0=Date.parse('2026-11-13T17:00:00Z'),deltaOffsetsMs=[0,300000,900000,3600000,86400000],inventory=[];
  for(const mode of VIEWING_MODES){
    for(const [scene,instant]of Object.entries(scenes))for(const role of VIEWING_ROLES)inventory.push({id:'watch-'+scene+'-'+mode+'-'+role,kind:'watch',scene,instant,mode,role,slotsMs:[0,10000,20000]});
    for(const role of VIEWING_ROLES)inventory.push({id:'delta-'+mode+'-'+role,kind:'delta',scene:'forecast-day',instant:new Date(deltaT0).toISOString(),mode,role,targets:deltaOffsetsMs.map(offset=>deltaT0+offset),targetActions:['initial-painted-load','public-clock-seek','public-clock-seek','public-clock-seek','public-clock-seek']});
  }
  if(scope==='s1-canvas')for(const recipe of VIEWING_STILLS)for(const role of VIEWING_ROLES)inventory.push({...recipe,id:'still-'+recipe.scene+'-'+role,kind:'still',mode:'normal',role,settleMs:6000,targets:[Date.parse(recipe.instant)],targetActions:['initial-painted-load'],...(recipe.lunar?{planningEphemeris:{source:'real-sky/core/src/sky-state.mjs; planning only, actual native eligibility required',sunAltitudeDeg:-13.420055913129314,moonAltitudeDeg:11.334279258706843,moonFraction:.9963273198177832,moonOverrides:false}}:{})});
  const fixtureRecipes={};for(const item of inventory){item.fixtureKey=item.kind+'-'+item.scene+'-'+item.mode;if(!fixtureRecipes[item.fixtureKey]){const {initScripts,...recipe}=viewingOverrides(item);fixtureRecipes[item.fixtureKey]=recipe;}}
  const plan={schema:'r003b-viewing-plan/1',rowId:'X29',acquisitionScope:scope,timeoutMs:scope==='s1-canvas'?2700000:1800000,watchSlotsMs:[0,10000,20000],deltaT0,deltaOffsetsMs,inventory,fixtureRecipes,scope:'20s real-time-clock watches, discrete simulated forecast deltas and explicitly scoped stills; native cadence disclosed, no video-FPS or visual PASS claim'};
  const frozen=deepFreeze({...plan,digest:sha256(stable(plan))});viewingPlans.set(scope,frozen);return frozen;
}
function viewingForecast(t0){
  const fields={weather_code:[],temperature_2m:[],apparent_temperature:[],relative_humidity_2m:[],dew_point_2m:[],wind_speed_10m:[],wind_direction_10m:[],wind_gusts_10m:[],cloud_cover:[],cloud_cover_low:[],cloud_cover_mid:[],cloud_cover_high:[],precipitation:[],rain:[],showers:[],snowfall:[],is_day:[],visibility:[],time:[]},formatter=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  for(let i=0;i<72;i++){
    const hour=i-2,at=t0+hour*3600000,parts=formatter.formatToParts(at),get=key=>parts.find(p=>p.type===key).value;
    const wet=hour>=24,overcast=hour>=1&&!wet,values={weather_code:wet?63:overcast?3:2,temperature_2m:24,apparent_temperature:24,relative_humidity_2m:55,dew_point_2m:13,wind_speed_10m:5,wind_direction_10m:225,wind_gusts_10m:7,cloud_cover:wet?95:overcast?100:50,cloud_cover_low:hour>=1?55:20,cloud_cover_mid:wet?30:overcast?35:25,cloud_cover_high:hour>=1?10:5,precipitation:wet?5:0,rain:wet?5:0,showers:0,snowfall:0,is_day:Number(get('hour'))>=7&&Number(get('hour'))<18?1:0,visibility:24000,time:get('year')+'-'+get('month')+'-'+get('day')+'T'+get('hour')+':'+get('minute')};
    for(const [key,value]of Object.entries(values))fields[key].push(value);
  }
  return fields;
}
function viewingOverrides(item){
  if(!VIEWING_MODES.includes(item.mode)||!VIEWING_ROLES.includes(item.role)||!['watch','delta','still'].includes(item.kind))throw new Error('unsupported viewing recipe');
  const still=item.kind==='still'?VIEWING_STILLS.find(recipe=>recipe.scene===item.scene):null;if(item.kind==='still'&&!still)throw new Error('unsupported viewing still');
  const hash=new URLSearchParams({lat:'28.5383',lon:'-81.3792',label:'Central FL',method:'2',tz:'America/New_York',units:'c',seed:'1'});if(item.mode==='motionfull')hash.set('motion','full');
  const night=item.scene==='night'||still?.lunar,weather={code:night?0:2,temperature:24,rh:55,dewPoint:13,wind:5,windDirection:225,gust:7,cloud:night?0:50,cloudLow:night?0:20,cloudMid:night?0:25,cloudHigh:night?0:5,precipitation:0,rain:0,showers:0,snowfall:0,isDay:item.scene==='day'||item.kind==='delta'||still&&!still.lunar?1:0,visibility:24000,elevation:30,...still?.weather};
  if(still){hash.set('timeScale','0');if(still.debugOptic)hash.set('debugOptic',still.debugOptic);}
  if(item.kind==='delta')weather.hourly=viewingForecast(Date.parse(item.instant));
  return {hash:'#'+hash.toString(),instant:item.instant,clockMode:item.kind==='watch'?'running':'fixed',timezone:'America/New_York',weather,reducedMotion:item.mode==='normal'?'no-preference':'reduce',headless:false,host:{syncPanel:true},viewport:{width:1000,height:650},initScripts:[{script:installViewingPublication,arg:{observerSource:observeViewingPublications.toString(),identifierSource:viewingFrameIdentifier.toString(),calibrationSource:calibrateViewingCanvas.toString()}}]};
}
function viewingFrameIdentifier(frame){
  window.__r003bViewingIds??=new WeakMap();window.__r003bViewingNextId??=1;
  if(!window.__r003bViewingIds.has(frame))window.__r003bViewingIds.set(frame,window.__r003bViewingNextId++);
  return window.__r003bViewingIds.get(frame);
}
// Same bounded protocol as the existing S2 TEST publication observer: observe the
// actual refined context's write, then confirm this identical accepted object and
// the owner's presentation counter in the same microtask boundary. UTC equality
// alone cannot grant publication. No compose/request or product source rewrite.
function observeViewingPublications({context,getFrame,getState,identify,now=()=>performance.now(),enqueue=queueMicrotask}){
  const saved=new Map(),wrappers=new Map();let active=true,sequence=0,receipt=null,error=null;
  const invalidate=reason=>{receipt=null;error=reason;sequence++;};
  function wrap(name,handler){const descriptor=Object.getOwnPropertyDescriptor(context,name),original=context[name];if(typeof original!=='function')throw new Error('canvas '+name+' unavailable');saved.set(name,descriptor);const wrapper=function(...args){return handler.call(this,original,args);};wrappers.set(name,wrapper);Object.defineProperty(context,name,{value:wrapper,writable:true,configurable:true});}
  function dispose(){active=false;receipt=null;let restored=true;for(const [name,wrapper]of wrappers){if(context[name]!==wrapper){restored=false;continue;}const descriptor=saved.get(name);if(descriptor)Object.defineProperty(context,name,descriptor);else delete context[name];}return {restored};}
  try{
    wrap('putImageData',function(original,args){let frame,before;try{frame=getFrame();before=getState()?.presentationDraws;}catch(e){error=String(e.message||e);}
      let result;try{result=Reflect.apply(original,this,args);}catch(e){invalidate('native canvas write threw');throw e;}
      if(this!==context||!active)return result;const writeSequence=++sequence;receipt=null;
      try{const at=now();enqueue(()=>{if(!active||writeSequence!==sequence)return;try{const after=getState()?.presentationDraws;if(!frame||getFrame()!==frame||!Number.isSafeInteger(before)||!Number.isSafeInteger(after)||after<=before){error='native write was not confirmed for the same accepted frame';return;}receipt={frame,frameId:identify(frame),writeSequence,at,presentationDraws:after};error=null;}catch(e){error=String(e.message||e);}});}catch(e){error=String(e.message||e);}
      return result;
    });
    wrap('clearRect',function(original,args){if(this===context)invalidate('native canvas cleared');return Reflect.apply(original,this,args);});
  }catch(e){dispose();throw e;}
  return {get sequence(){return sequence;},read(frame){if(!active||!receipt||receipt.frame!==frame||getFrame()!==frame)return {verdict:'NOT RUN',reason:error??'no observed publication of this exact accepted frame',writeSequence:sequence};const {frame:unused,...bound}=receipt;return {verdict:'PASS',...bound};},dispose};
}
async function calibrateViewingCanvas(observe){
  const checks={},canvas=document.createElement('canvas');canvas.width=2;canvas.height=2;const context=canvas.getContext('2d'),a={utcMs:1},b={utcMs:1},ids=new WeakMap([[a,1],[b,2]]),state={presentationDraws:0};let frame=a,observation;
  try{
    if(!context)throw new Error('detached calibration canvas unavailable');observation=observe({context,getFrame:()=>frame,getState:()=>state,identify:value=>ids.get(value)});
    checks.beforeWriteRefused=observation.read(a).verdict==='NOT RUN';const image=context.createImageData(2,2);for(let i=0;i<4;i++)image.data.set([17,101,233,255],i*4);
    context.putImageData(image,0,0);state.presentationDraws++;await Promise.resolve();checks.pixelsMatch=observation.read(a).verdict==='PASS'&&Array.from(context.getImageData(0,0,1,1).data).join(',')==='17,101,233,255';
    frame=b;checks.sameTimeNewFrameRefused=observation.read(b).verdict==='NOT RUN';context.putImageData(image,0,0);frame=a;state.presentationDraws++;await Promise.resolve();checks.delayedWrongFrameRefused=observation.read(a).verdict==='NOT RUN';
    context.putImageData(image,0,0);state.presentationDraws++;await Promise.resolve();context.clearRect(0,0,2,2);checks.clearRefused=observation.read(a).verdict==='NOT RUN';
  }catch(error){return {schema:'r003b-viewing-calibration/1',checks,error:String(error.message)};}
  finally{if(observation)checks.restored=observation.dispose().restored;}
  return {schema:'r003b-viewing-calibration/1',checks,actualDetachedCanvas:true,knownRGBA:[17,101,233,255],clock:'native performance/rAF unchanged'};
}
function installViewingPublication({observerSource,identifierSource,calibrationSource}){
  const observe=(0,eval)('('+observerSource+')'),identify=(0,eval)('('+identifierSource+')'),calibrate=(0,eval)('('+calibrationSource+')'),prototype=HTMLCanvasElement.prototype,descriptor=Object.getOwnPropertyDescriptor(prototype,'getContext'),original=prototype.getContext;
  if(window.__r003bViewingBootstrap)throw new Error('viewing publication bootstrap already installed');
  window.__r003bViewingCalibration={pending:true};calibrate(observe).then(result=>{window.__r003bViewingCalibration=result;},error=>{window.__r003bViewingCalibration={error:String(error)};});
  const restore=()=>{if(prototype.getContext===acquire){if(descriptor)Object.defineProperty(prototype,'getContext',descriptor);else delete prototype.getContext;return true;}return prototype.getContext===original;};
  function acquire(...args){const context=Reflect.apply(original,this,args);if(args[0]==='2d'&&this.classList?.contains('real-sky-canvas')){restore();try{if(!context||window.__r003bViewingPublication)throw new Error('refined context unavailable or ambiguous');window.__r003bViewingPublication=observe({context,getFrame:()=>window.realSkyFrame?.(),getState:()=>window.realSkyState?.(),identify});}catch(error){window.__r003bViewingSetupError=String(error.message);}}return context;}
  Object.defineProperty(prototype,'getContext',{value:acquire,writable:true,configurable:true});window.__r003bViewingBootstrap={dispose:()=>({restored:restore()})};window.__r003bViewingIdentify=identify;
}
function readViewingState(){
  const frame=window.realSkyFrame?.(),state=window.realSkyState?.(),native=window.SalahNativeSkyHost?.capture(false),canvas=document.querySelector('.real-sky-canvas'),style=canvas?getComputedStyle(canvas):null,card=document.querySelector('.c'),qa=window.qaState?.(),timeBefore=performance.now(),dateNow=Date.now(),timeAfter=performance.now();
  return {nativeNow:timeAfter,timeBefore,timeAfter,dateNow,fixture:window.__r003bFixture?.configuration,clockMode:window.__r003bFixtureClock?.mode,url:location.pathname+location.search+location.hash,reducedMotion:matchMedia('(prefers-reduced-motion: reduce)').matches,motionfull:card?.classList.contains('motionfull')??false,nativeUtcMs:native?.utcMs,acceptedUtcMs:frame?.utcMs??state?.last?.utcMs,displayedUtcMs:state?.displayed?.utcMs,frameId:frame?window.__r003bViewingIdentify?.(frame):null,publication:frame?window.__r003bViewingPublication?.read(frame):null,acceptedInputIdentity:frame?.native?.identity??null,currentInputIdentity:native&&window.__r003bViewingNativeIdentity?window.__r003bViewingNativeIdentity(native):null,calibration:window.__r003bViewingCalibration,setupError:window.__r003bViewingSetupError??null,visible:!!canvas&&card?.classList.contains('real-sky-composed')&&style.display!=='none'&&style.visibility==='visible'&&Number(style.opacity)>0&&document.visibilityState==='visible',native,cache:qa?.cache??null,weatherTruth:qa?.wxTruth??null};
}
// Pure reads of the actual, current native presentation. A force flag or a
// recipe name alone is never an eligible still. No product/optical state is set.
function readViewingStillState(){
  const card=document.querySelector('.c'),bounds=card?.getBoundingClientRect(),css=card?getComputedStyle(card):null,qa=window.qaState?.(),frame=window.realSkyFrame?.(),physical=frame?.raster?.physicalState;
  const node=selector=>{
    const element=document.querySelector(selector);if(!element||!bounds)return {exists:false};
    const rect=element.getBoundingClientRect(),own=getComputedStyle(element);let opacity=1,shown=true;
    for(let parent=element;parent;parent=parent.parentElement){const style=getComputedStyle(parent);shown&&=style.display!=='none'&&style.visibility==='visible';opacity*=Number(style.opacity);}
    const intersection=Math.max(0,Math.min(rect.right,bounds.right)-Math.max(rect.left,bounds.left))*Math.max(0,Math.min(rect.bottom,bounds.bottom)-Math.max(rect.top,bounds.top));
    return {exists:true,display:own.display,visibility:own.visibility,opacity:Number(own.opacity),effectiveOpacity:opacity,rect:[rect.left,rect.top,rect.width,rect.height],intersection,visible:shown&&Number.isFinite(opacity)&&opacity>0&&intersection>0};
  };
  const record=qa?.weatherCandidate?.record;
  return {schema:'r003b-viewing-stimulus/1',nativeNow:performance.now(),fixtureDigest:window.__r003bFixture?.configuration?.digest,url:location.pathname+location.search+location.hash,frameId:frame?window.__r003bViewingIdentify?.(frame):null,acceptedUtcMs:frame?.utcMs,physical:physical?{utcMs:physical.utcMs,sun:{altDeg:physical.sun?.altDeg,azDeg:physical.sun?.azDeg},moon:{altDeg:physical.moon?.altDeg,illuminatedFraction:physical.moon?.illuminatedFraction}}:null,solarElevationDeg:qa?.sunEl,weather:record?Object.fromEntries(['code','cloud','cloudLow','cloudMid','cloudHigh','temp','rh','dew','wind','vis'].map(key=>[key,record[key]??null])):null,overrides:qa?.cache?.overrides??null,moon:qa?.moonTruth??null,permissions:Object.fromEntries(['--sundogs','--sunpillar','--ray','--anticrep','--mhalo','--mparhelia','--mcorona'].map(key=>[key,Number.parseFloat(css?.getPropertyValue(key)??'')])),nodes:Object.fromEntries(Object.entries({body:'.sunbody',sundogs:'.sundogs',pillar:'.sunpillar',godray:'.godray',lunarHalo:'.mhalo',paraselene:'.mparhelia',corona:'.mcorona',anticrep:'.anticrep'}).map(([key,selector])=>[key,node(selector)]))};
}
function admitViewingStill(readback,{item,subject,publication}){
  if(item.kind!=='still')throw new Error('still admission requires a listed still');
  if(!readback)return {ready:false,reason:'actual native still readback is missing'};
  if(readback?.schema!=='r003b-viewing-stimulus/1'||readback.fixtureDigest!==subject.fixture.digest||readback.url!=='/'+subject.fixture.entry+(subject.fixture.search??'')+subject.fixture.hash)throw viewingError('still stimulus fixture/navigation binding differs','FAIL');
  if(readback?.nodes?.anticrep?.visible===true)throw viewingError('inactive native anticrep layer became visibly presented','FAIL');
  const target=Date.parse(item.instant),pending=reason=>({ready:false,reason}),visible=node=>node?.exists===true&&node.visible===true&&Number.isFinite(node.effectiveOpacity)&&node.effectiveOpacity>0&&node.intersection>0;
  if(!Number.isFinite(readback.nativeNow)||readback.frameId!==publication.frameId||readback.acceptedUtcMs!==target||readback.physical?.utcMs!==target)return pending('still stimulus lacks the exact accepted physical frame');
  if(readback.nodes?.anticrep?.display!=='none')return pending('native anticrep hidden-preservation readback is incomplete');
  const expected=subject.fixture.weather,w=readback.weather;
  if(!w||['code','cloud','cloudLow','cloudMid','cloudHigh'].some(key=>w[key]!==expected[key]))return pending('still weather/layer inputs have not been observed as configured');
  for(const [observed,configured]of Object.entries({temp:'temperature',rh:'rh',dew:'dewPoint',wind:'wind',vis:'visibility'}))if(w[observed]!==expected[configured])return pending('still physical weather input differs from its fixture: '+observed);
  if(!Array.isArray(readback.overrides)||readback.overrides.some(name=>/^simMoon|^simWax$/.test(name)))return pending('still has absent override disclosure or conflicting native/refined Moon simulation');
  const sun=readback.physical.sun;
  if(item.solar){
    if(!Number.isFinite(sun?.altDeg)||!Number.isFinite(sun.azDeg)||!Number.isFinite(readback.solarElevationDeg)||sun.altDeg<=0||readback.solarElevationDeg<=0||!visible(readback.nodes.body))return pending('required visible physical Sun is unavailable');
    if(item.solar!=='day'&&(sun.altDeg>=6||readback.solarElevationDeg>=6))return pending('required low-Sun stimulus is unavailable');
    if(item.solar==='rising'&&sun.azDeg>=180||item.solar==='setting'&&sun.azDeg<=180)return pending('Sun is on the wrong rising/setting side');
  }
  if(item.lunar){
    const moon=readback.moon,light=moon?.lunarLight,consumed=moon?.lastConsumed,geometry=consumed?.observation,real=readback.physical.moon;
    if(!Number.isFinite(sun?.altDeg)||sun.altDeg>=-3||!Number.isFinite(real?.altDeg)||real.altDeg<=0||!Number.isFinite(real.illuminatedFraction)||real.illuminatedFraction<=.02)return pending('real ephemeris does not permit the named moonlit night');
    if(moon?.surface?.status!=='v5-terrain'||!moon.surface.identity||moon.observation?.current!==true||moon.observation?.wouldPresent!==true||moon.physicalMoonVisible!==true||moon.calendarMoonVisible!==true||light?.eligible!==true||!(light.illumination>0))return pending('presented refined Moon/light permission is unavailable');
    const civil=new Intl.DateTimeFormat('en-GB',{timeZone:subject.fixture.timezone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(target),minute=Number(civil.find(p=>p.type==='hour').value)*60+Number(civil.find(p=>p.type==='minute').value);
    if(consumed?.status!=='completed'||consumed.fresh!==true||geometry?.fresh!==true||geometry.expected?.epochMinute!==Math.floor(target/60000)||geometry.expected?.minute!==minute||geometry.expected?.context!=='28.5383|-81.3792|America/New_York'||stable(geometry.produced)!==stable(geometry.expected))return pending('consumed Moon geometry is stale or belongs to another target');
    if(item.clouds&&!(expected.cloud>0&&light.cloudLight>0))return pending('actual moonlit-cloud permission is absent');
    if(item.lunarPermission&&!(light[item.lunarPermission]>0))return pending('actual lunar-optic permission is absent: '+item.lunarPermission);
  }
  if(item.optic&&(!(readback.permissions?.[item.permission]>0)||!visible(readback.nodes?.[item.optic])))return pending('required visible optic is unavailable: '+item.optic);
  return {ready:true,claim:'named stimulus acquired only; physical and experiential judgment remain OWNER'};
}
function viewingError(reason,verdict='NOT RUN'){return Object.assign(new Error(reason),{viewingVerdict:verdict});}
function admitViewingPublication(state,targetUtcMs=null,publicationAfter=null){
  if(state?.setupError)throw viewingError('publication setup: '+state.setupError,'FAIL');
  const calibration=state?.calibration;
  if(!calibration||calibration.pending)return {ready:false,reason:'native detached-canvas calibration pending'};
  if(calibration.schema!=='r003b-viewing-calibration/1'||calibration.error||calibration.actualDetachedCanvas!==true||stable(calibration.knownRGBA)!=='[17,101,233,255]'||VIEWING_CALIBRATION.some(key=>calibration.checks?.[key]!==true))throw viewingError('native publication calibration failed','FAIL');
  const p=state.publication;
  if(!state.visible||!Number.isFinite(state.nativeNow)||!Number.isSafeInteger(state.frameId)||p?.verdict!=='PASS'||p.frameId!==state.frameId||!Number.isFinite(p.at)||!Number.isSafeInteger(p.writeSequence)||p.writeSequence<1||!Number.isSafeInteger(p.presentationDraws)||p.presentationDraws<1||!Number.isFinite(state.acceptedUtcMs)||state.acceptedUtcMs!==state.displayedUtcMs)return {ready:false,reason:'no actual confirmed publication of the accepted frame'};
  if(typeof state.acceptedInputIdentity!=='string'||!state.acceptedInputIdentity||state.acceptedInputIdentity!==state.currentInputIdentity)return {ready:false,reason:'accepted frame inputs differ from the current archived native identity'};
  if(targetUtcMs!==null&&[state.nativeUtcMs,state.acceptedUtcMs,state.displayedUtcMs].some(value=>value!==targetUtcMs))return {ready:false,reason:'accepted/painted/native clock has not reached the exact requested UTC'};
  if(publicationAfter&&(p.at<publicationAfter.at||p.writeSequence<=publicationAfter.writeSequence||state.frameId===publicationAfter.frameId))return {ready:false,reason:'no fresh accepted-and-painted object after the actual clock request'};
  return {ready:true,frameId:state.frameId,writeSequence:p.writeSequence,targetUtcMs:state.displayedUtcMs};
}
function viewingDataReady(state){
  const cache=state?.cache;if(!cache?.prayerLoaded||!cache.currentEligible||!cache.forecastTrackLoaded||cache.prayerStale!==false||!Number.isFinite(state.nativeUtcMs)||!state.fixture?.timezone)return false;
  const parts=new Intl.DateTimeFormat('en-GB',{timeZone:state.fixture.timezone,day:'2-digit',month:'2-digit',year:'numeric'}).formatToParts(state.nativeUtcMs),part=key=>parts.find(p=>p.type===key).value;
  return cache.prayerDate===part('day')+'-'+part('month')+'-'+part('year');
}
function validateViewingClock(first,last,mode,instant){
  for(const value of [first,last])if(!Number.isFinite(value?.dateNow)||!Number.isFinite(value.timeBefore)||!Number.isFinite(value.timeAfter)||value.timeAfter<value.timeBefore)throw viewingError('viewing native Date bracket is absent or contradictory','FAIL');
  if(mode==='fixed'){if(first.dateNow!==instant||last.dateNow!==instant)throw viewingError('fixed Date changed while the public native clock was seeking','FAIL');return {mode,dateNow:instant};}
  if(mode!=='running')throw viewingError('unknown viewing clock mode','FAIL');
  const elapsed=last.dateNow-first.dateNow,lower=last.timeBefore-first.timeAfter,upper=last.timeAfter-first.timeBefore,roundoff=Number.EPSILON*Math.max(Math.abs(first.dateNow),Math.abs(last.dateNow),Math.abs(first.timeBefore),Math.abs(last.timeAfter))*4;
  if(elapsed<lower-roundoff||elapsed>upper+roundoff)throw viewingError('running Date fixture did not follow the unmodified native clock','FAIL');
  return {mode,elapsed,lower,upper,binary64RoundoffBoundMs:roundoff};
}
function viewingPixelDelta(before,after){
  if(!before||!after||before.width!==after.width||before.height!==after.height||before.data?.length!==before.width*before.height*4||after.data?.length!==after.width*after.height*4)throw new Error('raw viewing image dimensions mismatch');
  const data=Buffer.alloc(before.data.length);let changedPixels=0,maxCodeDelta=0,totalCodeDelta=0;
  for(let i=0;i<data.length;i+=4){let changed=false;for(let c=0;c<3;c++){const difference=Math.abs(before.data[i+c]-after.data[i+c]);data[i+c]=difference;maxCodeDelta=Math.max(maxCodeDelta,difference);totalCodeDelta+=difference;changed||=difference!==0;}data[i+3]=255;if(changed)changedPixels++;}
  return {changedPixels,maxCodeDelta,totalCodeDelta,pixels:before.width*before.height,image:{width:before.width,height:before.height,data},claim:'raw pixel difference only; motion eligibility and physical/experiential judgment remain OWNER'};
}
Object.assign(module.exports,{makeViewingPlan,viewingOverrides,observeViewingPublications,calibrateViewingCanvas,installViewingPublication,readViewingState,admitViewingPublication,viewingPixelDelta,validateViewingClock,readViewingStillState,admitViewingStill});
function viewingNativeAdapters(){
  return {
    read:subject=>subject.frame.evaluate(readViewingState),
    stimulus:subject=>subject.frame.evaluate(readViewingStillState),
    async waitStill(subject,{item,signal}){
      const started=performance.now();let reason='no native readback',last=null;
      while(performance.now()-started<30000){
        if(signal?.aborted)throw viewingError('still stimulus acquisition interrupted');
        const publication=await subject.frame.evaluate(readViewingState),stimulus=await subject.frame.evaluate(readViewingStillState);last={publication,stimulus};let admission;
        try{admission=admitViewingStill(stimulus,{item,subject,publication});}catch(error){error.viewingObservation=last;throw error;}
        if(admission.ready&&admitViewingPublication(publication,Date.parse(item.instant)).ready)return {publication,stimulus};reason=admission.reason??'current actual paint is unavailable';
        await new Promise(resolve=>setTimeout(resolve,30));
      }
      throw Object.assign(viewingError('named still stimulus remained unavailable: '+reason,'INCONCLUSIVE'),{viewingObservation:last});
    },
    async waitReady(subject,{targetUtcMs=null,publicationAfter=null,signal}={}){
      // Import the immutable subject's existing identity contract; do not clone
      // its R0034 accepted-input rules into a second TEST implementation.
      await subject.frame.evaluate(async()=>{if(!window.__r003bViewingNativeIdentity){const module=await import(new URL('/real-sky/native-contract.mjs',location.href).href);window.__r003bViewingNativeIdentity=module.nativeIdentity;}});
      const started=performance.now();let last;
      while(performance.now()-started<30000){
        if(signal?.aborted)throw viewingError('viewing acquisition interrupted');
        last=await subject.frame.evaluate(readViewingState);if(admitViewingPublication(last,targetUtcMs,publicationAfter).ready&&viewingDataReady(last))return last;
        await new Promise(resolve=>setTimeout(resolve,30));
      }
      throw viewingError('actual accepted-and-painted target / fixture data did not become ready: '+(last?(admitViewingPublication(last,targetUtcMs,publicationAfter).reason??'fixture data not ready'):'no readback'));
    },
    waitElapsed:(subject,start,offset)=>subject.frame.evaluate(({start,offset})=>new Promise((resolve,reject)=>{const deadline=start+offset,timer=setTimeout(()=>reject(new Error('native watch rAF deadline exceeded')),Math.max(10000,deadline-performance.now()+10000));function step(now){if(now>=deadline){clearTimeout(timer);resolve(now);}else requestAnimationFrame(step);}requestAnimationFrame(step);}),{start,offset}),
    seek:(subject,target)=>subject.frame.evaluate(utcMs=>{if(typeof window.SalahClock?.set!=='function')throw new Error('native public clock control missing');const at=performance.now(),result=window.SalahClock.set({utcMs,rate:0});return {at,result};},target),
    timeline:subject=>subject.frame.evaluate(()=>window.__r003bS1??null)
  };
}
function validateViewingFixture(subject,item,options,expectedIdentity){
  const f=subject.fixture;
  if(!f||f.schema!=='r003b-subject-fixture/1'||f.digest!==checkpointDigest(f))throw viewingError('viewing fixture digest missing or mismatched','FAIL');
  if(subject.role!==item.role||stable(subject.identity)!==stable(expectedIdentity))throw viewingError('viewing subject role or immutable archive identity mismatch','FAIL');
  for(const key of ['hash','clockMode','timezone','reducedMotion','headless','viewport'])if(stable(f[key])!==stable(options[key]))throw viewingError('viewing effective fixture mismatch: '+key,'FAIL');
  if(f.instant!==new Date(options.instant).toISOString()||stable(f.weather)!==stable(options.weather)||f.dpr!==1||f.entry!=='index.html')throw viewingError('viewing clock/weather/DPR/entry mismatch','FAIL');
  if(!f.host?.syncPanel||f.host.iframeWidth!==325||f.host.iframeHeight!==530||f.host.cardInset!==0)throw viewingError('viewing requires the unmodified 325x530 iframe and external panel','FAIL');
  if(!/^[a-f0-9]{64}$/.test(f.prayerDigest))throw viewingError('viewing prayer fixture digest missing','FAIL');
}
function validateViewingState(state,subject,item){
  if(stable(state?.fixture)!==stable(subject.fixture)||state.url!=='/'+subject.fixture.entry+(subject.fixture.search??'')+subject.fixture.hash)throw viewingError('observed viewing fixture/navigation mismatch','FAIL');
  if(state.clockMode!==subject.fixture.clockMode||state.reducedMotion!==(item.mode!=='normal')||state.motionfull!==(item.mode==='motionfull'))throw viewingError('observed viewing clock/media/override mismatch','FAIL');
  if(!Number.isFinite(state.nativeNow)||state.nativeNow!==state.timeAfter)throw viewingError('viewing native time is unavailable');
  validateViewingNative(state.native,subject,item,state.nativeUtcMs);
  validateViewingClock(state,state,subject.fixture.clockMode,Date.parse(subject.fixture.instant));
  if(!viewingDataReady(state))throw viewingError('viewing fixture data is not ready for its native civil day');
}
function validateViewingNative(native,subject,item,utcMs){
  if(!native)throw viewingError('viewing actual native inputs are unavailable');
  const params=new URLSearchParams(subject.fixture.hash.slice(1)),rate=item.kind==='still'?0:item.kind==='watch'||utcMs===Date.parse(item.instant)?1:0;
  if(native.lat!==Number(params.get('lat'))||native.lon!==Number(params.get('lon'))||native.tz!==subject.fixture.timezone||native.units!==params.get('units')||native.reducedMotion!==(item.mode==='reduced')||native.timeScale!==rate)throw viewingError('viewing actual native location/mode differs from its declared fixture','FAIL');
}
function viewingArtifact(root,record,artifact){
  if(!artifact||!Number.isSafeInteger(artifact.bytes)||artifact.bytes<1||!/^[a-f0-9]{64}$/.test(artifact.sha256||''))throw viewingError('viewing raw artifact descriptor missing');
  try{safeRelative(artifact.path);}catch(error){throw viewingError(error.message,'FAIL');}
  let bytes=record?._acquired?.[artifact.path];
  if(!bytes){
    const file=path.join(root,...artifact.path.split('/'));let real,stat;
    try{real=fs.realpathSync(file);stat=fs.lstatSync(file);}catch{throw viewingError('viewing raw artifact is missing: '+artifact.path);}
    if(!inside(root,real)||!stat.isFile()||stat.isSymbolicLink())throw viewingError('viewing raw artifact path is unsafe','FAIL');bytes=fs.readFileSync(real);
  }
  if(bytes.length!==artifact.bytes||sha256(bytes)!==artifact.sha256)throw viewingError('viewing raw artifact hash mismatch: '+artifact.path,'FAIL');
  return bytes;
}
function validateViewingCapture(root,record,{subject,item,cell,targetUtcMs}){
  if(record?.schema!=='r003b-s1-capture/1'||record.meta?.role!==item.role||record.meta?.cell!==cell.id||record.meta?.engine!==cell.engine||record.meta?.viewingItem!==item.id||record.meta?.version!==subject.engineVersion||record.meta?.dpr!==1||record.meta?.stage!=='refined')throw viewingError('viewing acquired capture role/cell/engine metadata mismatch','FAIL');
  if(stable(record.identity)!==stable(subject.identity)||stable(record.fixture)!==stable(subject.fixture))throw viewingError('viewing acquired capture identity/configuration mismatch','FAIL');
  for(const value of [record.before,record.after]){
    if(stable(value?.fixture)!==stable(subject.fixture)||value.effective?.url!=='/'+subject.fixture.entry+(subject.fixture.search??'')+subject.fixture.hash)throw viewingError('viewing capture observed a different fixture/navigation','FAIL');
    if(value.stage!=='refined'||!Number.isFinite(value.nativeNow)||!Number.isFinite(value.renderedClock))throw viewingError('viewing refined pixels or native timestamp missing');
    validateViewingNative(value.effective.native,subject,item,value.clock);
    if(targetUtcMs!==null&&(value.clock!==targetUtcMs||value.renderedClock!==targetUtcMs))throw viewingError('viewing capture is stale for its exact native target');
  }
  if(targetUtcMs!==null&&(!record.synchronized||!record.clockStable))throw viewingError('simulated delta capture is not synchronized at the fixed target');
  const png=require('./r003b_s1_analysis.cjs');
  for(const name of ['host','refined','cloud']){
    const image=png.decodePng(viewingArtifact(root,record,record.artifacts?.[name]));
    const backing=record.before.layers?.[name]?.backing;if(backing&&(image.width!==backing[0]||image.height!==backing[1]))throw viewingError('viewing raw dimensions contradict the actual canvas','FAIL');
  }
  const manifest=JSON.parse(viewingArtifact(root,record,record.binding)),{binding:unused,...bound}=record;
  if(stable(manifest)!==stable(bound))throw viewingError('viewing capture manifest does not bind its raw images','FAIL');
}
function viewingDeltaArtifacts(outputDir,first,next,stem){
  const png=require('./r003b_s1_analysis.cjs'),regions={};
  for(const name of ['host','refined','cloud']){
    const a=png.decodePng(viewingArtifact(outputDir,first,first.artifacts[name])),b=png.decodePng(viewingArtifact(outputDir,next,next.artifacts[name])),{image,...metrics}=viewingPixelDelta(a,b),bytes=png.encodePng(image),relative=stem+'-'+name+'.png';
    safeRelative(relative);fs.writeFileSync(path.join(outputDir,relative),bytes,{flag:'wx'});regions[name]={...metrics,before:first.artifacts[name],after:next.artifacts[name],difference:{path:relative,bytes:bytes.length,sha256:sha256(bytes)}};
  }
  return {regions,claim:'native-resolution absolute difference; whole-host changes alone cannot prove sky motion'};
}
async function collectViewingSupplement(context,provided={}){
  const {cell,subjects,openSubject,outputDir,writeJSON:write,recordRows,signal,options={}}=context,plan=cell.viewingSupplement,adapters={...viewingNativeAdapters(),...provided};
  if(stable(plan)!==stable(makeViewingPlan({scope:plan?.acquisitionScope}))||!cell.rowIds.includes('X29'))throw new Error('viewing supplement requires its exact listed X29 recipe');
  if(typeof recordRows!=='function'||typeof adapters.capture!=='function')throw new Error('viewing supplement requires synchronous row custody and raw acquisition');
  const packet={schema:'r003b-viewing-packet/1',cellId:cell.id,engine:cell.engine,planDigest:plan.digest,acquisitionScope:plan.acquisitionScope,subjects,fixtureRecipes:plan.fixtureRecipes,acquisitionStatus:'NOT RUN',visualVerdicts:{physical:'OWNER',experiential:'OWNER'},entries:plan.inventory.map(item=>({...item,acquisitionStatus:'NOT RUN',observations:[],deltas:[],errors:[]})),limitations:['This supplement covers only its listed watches/deltas/scoped stills; other applicable X29 evidence, named judges and the skeptic panel retain their separate obligations.','Sparse 0/10/20s raw captures and a real headed watch are not >=30fps video.','Running Date roles begin from the same fixture instant but their actual native start/capture times are retained; no cross-role identical-time pixel verdict is inferred.','Simulated time deltas do not prove a continuously watched hour/day or a live current-weather adoption transition.','No acquisition or numeric delta grants a visual PASS.']};
  let knownFailure=null,engineVersion=null;const fixtures=new Map(),stillCaptures=new Map();
  const fail=(error,entry)=>{
    const verdict=error.viewingVerdict??'NOT RUN',reason=String(error.message||error);entry.errors.push({verdict,reason,...(error.viewingObservation?{observation:error.viewingObservation}:{})});entry.acquisitionStatus=combine([entry.acquisitionStatus==='COMPLETE'?'PASS':entry.acquisitionStatus,verdict]);
    if(verdict==='FAIL'&&!knownFailure){knownFailure={id:'X29',verdict:'FAIL',reason,evidence:[]};const delivered=recordRows([knownFailure]);if(delivered?.then)throw new Error('viewing failure checkpoint must be synchronous');}
  };
  const protect=(entry,fn)=>{try{return fn();}catch(error){fail(error,entry);throw error;}};
  const abort=()=>{if(signal?.aborted)throw viewingError('viewing acquisition interrupted');};
  if(stable(subjects?.control)!==stable(subjects?.baseline)||!subjects?.baseline){fail(viewingError('viewing control must reopen the exact baseline archive','FAIL'),packet.entries[0]);}
  else if(!options.headed||options.entry&&options.entry!=='index.html'||signal?.aborted){packet.reason=signal?.aborted?'interrupted before supplemental acquisition':'whole-scene watch requires --headed and index.html';}
  else for(let itemIndex=0;itemIndex<plan.inventory.length;itemIndex++){
    const item=plan.inventory[itemIndex],entry=packet.entries[itemIndex],opts=viewingOverrides(item);opts.initScripts.push(...(provided.initScripts||[]));let subject;
    try{
      abort();subject=await openSubject(item.role,opts);protect(entry,()=>validateViewingFixture(subject,item,opts,subjects[item.role]));
      if(typeof subject.engineVersion!=='string'||!subject.engineVersion||engineVersion&&engineVersion!==subject.engineVersion)throw viewingError('A/A2/B viewing browser version differs or is missing','FAIL');engineVersion=subject.engineVersion;
      const prior=fixtures.get(item.fixtureKey);
      if(prior&&prior!==subject.fixture.digest)throw viewingError('A/A2/B viewing fixture configurations differ','FAIL');fixtures.set(item.fixtureKey,subject.fixture.digest);
      entry.identity=subject.identity;entry.fixture=subject.fixture;entry.engineVersion=subject.engineVersion;
      await adapters.waitReady(subject,{targetUtcMs:item.kind==='watch'?null:Date.parse(item.instant),signal});
      let start=await adapters.read(subject);protect(entry,()=>{validateViewingState(start,subject,item);if(!admitViewingPublication(start,item.kind==='watch'?null:Date.parse(item.instant)).ready)throw viewingError('viewing subject lacks an actual painted initial frame');});
      entry.startedNativeMs=start.nativeNow;entry.clockEvents=[];
      if(item.kind==='still'){entry.stimulusReads=[];await adapters.waitElapsed(subject,start.nativeNow,item.settleMs);const ready=await adapters.waitStill(subject,{item,signal});if(ready)entry.readiness=ready;}
      const steps=item.kind==='watch'?item.slotsMs:item.targets;
      for(let index=0;index<steps.length;index++){
        abort();const step=steps[index],targetUtcMs=item.kind==='watch'?null:step;let publicationAfter=null;
        if(item.kind==='watch')await adapters.waitElapsed(subject,start.nativeNow,step);
        else if(index>0){
          const prior=await adapters.read(subject);protect(entry,()=>validateViewingState(prior,subject,item));
          const result=await adapters.seek(subject,targetUtcMs);entry.clockEvents.push({kind:'public-clock-seek',requestedUtcMs:targetUtcMs,result});
          const returned=result?.result;if(returned?.utcMs!==targetUtcMs||returned?.rate!==0||!Number.isFinite(result.at)||result.at<prior.nativeNow)throw viewingError('public native clock did not adopt the requested fixed target with a native request timestamp','FAIL');
          publicationAfter={at:result.at,writeSequence:prior.publication?.writeSequence,frameId:prior.frameId};
          if(!Number.isSafeInteger(publicationAfter.writeSequence)||!Number.isSafeInteger(publicationAfter.frameId))throw viewingError('clock request lacks its preceding actual publication');
          await adapters.waitReady(subject,{targetUtcMs,publicationAfter,signal});
        }
        const before=await adapters.read(subject);protect(entry,()=>{validateViewingState(before,subject,item);validateViewingClock(start,before,subject.fixture.clockMode,Date.parse(item.instant));if(!admitViewingPublication(before,targetUtcMs,publicationAfter).ready)throw viewingError('no actual fresh accepted-and-painted frame for this sample');});
        if(item.kind!=='watch'&&index===0)entry.clockEvents.push({kind:'initial-painted-load',requestedUtcMs:targetUtcMs,nativeNow:before.nativeNow,publication:before.publication,frameId:before.frameId});
        const stimulusBefore=item.kind==='still'?await adapters.stimulus(subject):null;
        if(item.kind==='still')entry.stimulusReads.push({phase:'before',readback:stimulusBefore});
        if(item.kind==='still')protect(entry,()=>{const admitted=admitViewingStill(stimulusBefore,{item,subject,publication:before});if(!admitted.ready)throw viewingError('named still stimulus unavailable before capture: '+admitted.reason,'INCONCLUSIVE');});
        if(item.kind==='watch'&&before.nativeNow-start.nativeNow<step)throw viewingError('native watch sample precedes its declared real-time slot','FAIL');
        const stem='viewing-'+item.id+'-'+String(index).padStart(2,'0'),meta={role:item.role,cell:cell.id,engine:cell.engine,scene:item.scene,weather:item.kind==='still'?'listed-'+item.scene:item.kind==='delta'?'synthetic-72h-forecast':item.scene==='night'?'clear':'cloud50',variant:'viewing-'+item.mode,viewingKind:item.kind,viewingItem:item.id,viewingTargetUtcMs:targetUtcMs,...(stimulusBefore?{viewingStimulusDigest:sha256(stable(stimulusBefore))}:{})};let acquired=null;
        const capture=await adapters.capture({subject,outputDir,stem,meta,stage:'refined',signal,onCapture:record=>{acquired=record;protect(entry,()=>{validateViewingCapture(outputDir,record,{subject,item,cell,targetUtcMs});if(item.kind==='still')validateViewingStillCapture(outputDir,record,{item,stimulus:stimulusBefore});});}});
        if(acquired!==capture)throw viewingError('viewing adapter omitted its synchronous acquired observation','FAIL');
        protect(entry,()=>validateViewingCapture(outputDir,capture,{subject,item,cell,targetUtcMs}));
        const after=await adapters.read(subject);protect(entry,()=>{validateViewingState(after,subject,item);validateViewingClock(start,after,subject.fixture.clockMode,Date.parse(item.instant));if(!admitViewingPublication(after,targetUtcMs,publicationAfter).ready||after.frameId!==before.frameId||after.publication.writeSequence<before.publication.writeSequence||capture.before.renderedClock!==before.displayedUtcMs||capture.after.renderedClock!==after.displayedUtcMs)throw viewingError('accepted publication changed across the actual raw capture');if(capture.before.nativeNow<before.nativeNow||capture.after.nativeNow<capture.before.nativeNow||after.nativeNow<capture.after.nativeNow)throw viewingError('actual raw capture is outside its native read brackets','FAIL');});
        const stimulusAfter=item.kind==='still'?await adapters.stimulus(subject):null;if(item.kind==='still'){entry.stimulusReads.push({phase:'after',readback:stimulusAfter});protect(entry,()=>{const admitted=admitViewingStill(stimulusAfter,{item,subject,publication:after});if(!admitted.ready)throw viewingError('named still stimulus unavailable after capture: '+admitted.reason,'INCONCLUSIVE');});}
        const observation={slot:index,requestedElapsedMs:item.kind==='watch'?step:null,actualElapsedMs:capture.before.nativeNow-start.nativeNow,targetUtcMs,publicationAfter,before,after,capture,...(item.kind==='still'?{stimulusBefore,stimulusAfter}:{})};entry.observations.push(observation);
        if(index>0)entry.deltas.push(protect(entry,()=>viewingDeltaArtifacts(outputDir,entry.observations[0].capture,capture,stem+'-delta')));
      }
      if(item.kind==='still'){
        const pair=stillCaptures.get(item.scene)||{};pair[item.role]=entry.observations[0].capture;stillCaptures.set(item.scene,pair);
        if(item.role!=='baseline'){if(!pair.baseline)throw viewingError('still A/A2/B baseline capture is missing');entry.comparison=protect(entry,()=>viewingDeltaArtifacts(outputDir,pair.baseline,pair[item.role],'viewing-still-'+item.scene+'-baseline-'+item.role));}
      }
      if(item.kind==='watch'){
        entry.timeline=await adapters.timeline(subject);const frames=entry.timeline?.frames?.filter(frame=>Number.isFinite(frame.now)&&frame.now>=start.nativeNow&&frame.now<=entry.observations.at(-1).after.nativeNow)??[];
        if(entry.timeline?.nativeClock!==true||frames.length<2)throw viewingError('native watch timing evidence is missing');
        const gaps=frames.slice(1).map((frame,i)=>frame.now-frames[i].now);if(gaps.some(gap=>gap<=0))throw viewingError('native watch rAF chronology is contradictory','FAIL');
        entry.cadence={frames:frames.length,firstMs:frames[0].now,lastMs:frames.at(-1).now,maxGapMs:Math.max(...gaps),intervalsMs:gaps,requestedSlotsMs:item.slotsMs,actualSlotsMs:entry.observations.map(x=>x.actualElapsedMs),videoFPSClaim:null};
        if(entry.observations.at(-1).actualElapsedMs<20000||entry.observations.at(-1).actualElapsedMs>60000)throw viewingError('watch capture did not remain within the 20s recipe / 15–60s viewing interval');
        entry.clockEvidence=validateViewingClock(start,entry.observations.at(-1).after,subject.fixture.clockMode,Date.parse(item.instant));
      }
      if(subject.network.externalAllowed!==0)throw viewingError('viewing isolation admitted an external request','FAIL');
      entry.acquisitionStatus='COMPLETE';
    }catch(error){if(!entry.errors.some(e=>e.reason===String(error.message||error)))fail(error,entry);}
    finally{if(subject)try{await subject.close();if(subject.network.externalAllowed!==0)throw viewingError('viewing isolation admitted an external request during cleanup','FAIL');}catch(error){fail(error,entry);}}
    if(entry.acquisitionStatus!=='COMPLETE')break;
  }
  const statuses=packet.entries.map(entry=>entry.acquisitionStatus);packet.acquisitionStatus=knownFailure?'FAIL':statuses.every(status=>status==='COMPLETE')?'COMPLETE':combine(statuses.filter(status=>status!=='COMPLETE'));
  const verdict=knownFailure?'FAIL':packet.acquisitionStatus==='COMPLETE'?'OWNER':packet.acquisitionStatus;
  const row=knownFailure||{id:'X29',verdict,reason:packet.acquisitionStatus==='COMPLETE'?'Complete raw viewing acquisition; physical/experiential judgments and the real-watch record remain OWNER':packet.reason??(packet.entries.flatMap(entry=>entry.errors).map(error=>error.reason).join('; ')||'required supplemental acquisitions remain NOT RUN'),evidence:['viewing-supplement.json']};
  recordRows([row]);await write('viewing-supplement.json',packet);return {row,packet};
}
function validateViewingStillCapture(root,record,{item,stimulus}){
  if(!stimulus||record.meta.viewingStimulusDigest!==sha256(stable(stimulus)))throw viewingError('still raw capture does not bind its actual stimulus readback','FAIL');
  const png=require('./r003b_s1_analysis.cjs');
  if(item.lunar)png.decodePng(viewingArtifact(root,record,record.artifacts?.moon));
  if(item.clouds){const cloud=png.decodePng(viewingArtifact(root,record,record.artifacts?.cloud));let present=false;for(let i=3;i<cloud.data.length;i+=4)if(cloud.data[i]>0){present=true;break;}if(!present)throw viewingError('moonlit-cloud raw layer has no acquired cloud pixels','INCONCLUSIVE');}
}
Object.assign(module.exports,{viewingNativeAdapters,collectViewingSupplement,validateViewingCapture,viewingArtifact});
