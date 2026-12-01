'use strict';
// R003B native campaign custody and orchestration. This file contains no acceptance observations.
// Product bytes come only from immutable git archives; browser collectors run in killable workers.
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const crypto = require('node:crypto');
const { execFile, spawn } = require('node:child_process');
const { promisify } = require('node:util');
const execFileAsync = promisify(execFile);
const ENGINES = Object.freeze(['chromium', 'firefox', 'webkit']);
const VERDICTS = Object.freeze(['FAIL', 'NOT RUN', 'INCONCLUSIVE', 'OWNER', 'PASS']);
const SCHEMA = 'r003b-campaign/1';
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
  const seen=new Set();for(const row of result.rows){if(!row||!cell.rowIds.includes(row.id))throw new Error('unexpected row '+row?.id);if(seen.has(row.id))throw new Error('duplicate row '+row.id);seen.add(row.id);if(!VERDICTS.includes(row.verdict))throw new Error('invalid verdict for '+row.id);if(typeof row.reason!=='string'||!row.reason.trim())throw new Error('explicit reason required for '+row.id);}
  const rows=cell.rowIds.map(id=>result.rows.find(r=>r.id===id)||{id,verdict:'NOT RUN',reason:'collector omitted required row'});
  return {...result,rows,verdict:combine(rows.map(r=>r.verdict))};
}
function combine(values) { return VERDICTS.find(v=>values.includes(v))||'NOT RUN'; }
function aggregateReport({cells,requiredRows,attempts}) {
  const cellResults=cells.map(cell=>{
    const history=attempts.filter(a=>a.cellId===cell.id),last=history.at(-1);
    const rows=cell.rowIds.map(id=>{
      const failed=history.flatMap(a=>a.rows||[]).find(r=>r.id===id&&r.verdict==='FAIL');
      return failed||last?.rows?.find(r=>r.id===id)||{id,verdict:'NOT RUN',reason:'required cell has not completed'};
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
function installFixture({ordinary,instant,timezone,weather={},clockMode='fixed',cardInset=0}){
  const NativeDate=Date,clock={epoch:typeof instant==='number'?instant:NativeDate.parse(instant),anchor:performance.now(),mode:clockMode};
  if(!Number.isFinite(clock.epoch))throw new Error('invalid fixture instant');
  const now=()=>clock.epoch+(clock.mode==='running'?performance.now()-clock.anchor:0);
  function FixtureDate(...args){if(!new.target)return new NativeDate(now()).toString();return Reflect.construct(NativeDate,args.length?args:[now()],new.target);}
  Object.setPrototypeOf(FixtureDate,NativeDate);FixtureDate.prototype=NativeDate.prototype;FixtureDate.now=now;globalThis.Date=FixtureDate;
  window.__r003bFixtureClock={set(value){const n=typeof value==='number'?value:NativeDate.parse(value);if(!Number.isFinite(n))throw new Error('invalid fixture clock value');clock.epoch=n;clock.anchor=performance.now();},advance(ms){if(!Number.isFinite(ms))throw new Error('invalid fixture advance');clock.epoch=now()+ms;clock.anchor=performance.now();},get mode(){return clock.mode;},now};
  const ledger=window.__r003bFixture={fixtureRequests:[],geo:[],clock:{mode:clockMode,instant,timezone},fontPolicy:'external fonts blocked; system fallback is part of this controlled environment'};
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
async function createIsolatedSubject({PW,subject,cell,options={},overrides={},ordinary,signal}){
  const guard=require('./v1_net_guard.cjs');guard.install();
  if(signal?.aborted)throw new Error('cell interrupted before subject launch');
  if(!PW[cell.engine]||typeof PW[cell.engine].launch!=='function'){const e=new Error('engine unavailable: '+cell.engine);e.code='ENGINE_UNAVAILABLE';throw e;}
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
    let host=overrides.host===false?null:typeof overrides.host==='object'?overrides.host:{};
    const hash=overrides.hash??cell.hash??'#lat=28.5383&lon=-81.3792&label=Central%20FL&method=2&tz=America%2FNew_York&seed=1';if(!hash.startsWith('#'))throw new Error('scene hash must begin with #');
    let productURL;
    server=await createLoopbackServer(subject.root,{hostHTML:()=>hostDocument(productURL,host||{})});
    productURL=server.origin+'/'+(overrides.entry||options.entry||'index.html')+hash;
    const headless=overrides.headless??!(options.headed||(options['headed-firefox']&&cell.engine==='firefox'));
    const args=cell.engine==='chromium'?['--disable-background-networking','--disable-component-update','--disable-domain-reliability','--no-pings','--disable-sync','--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1']:[];
    browser=await PW[cell.engine].launch({headless,args,proxy:{server:'http://127.0.0.1:'+proxy.address().port,bypass:'127.0.0.1'},...(cell.engine==='firefox'?{firefoxUserPrefs:{...FIREFOX_PREFS,...overrides.firefoxUserPrefs}}:{})});
    const timezone=overrides.timezoneId??overrides.timezone??cell.timezone??'America/New_York';
    const viewport=overrides.viewport??{width:host?.syncPanel?1000:Math.max(445,(host?.iframeWidth??325)+120),height:Math.max(650,(host?.iframeHeight??530)+120)};
    context=await browser.newContext({viewport,deviceScaleFactor:cell.dpr,timezoneId:timezone,locale:'en-US',reducedMotion:overrides.reducedMotion??cell.reducedMotion??'no-preference',serviceWorkers:'block',permissions:[]});
    context.setDefaultTimeout?.(Math.min(options['timeout-ms']??cell.timeoutMs,30000));const routed=new WeakSet();
    await context.route('**/*',async route=>{const request=route.request(),url=request.url(),classification=classifyRequest(url,server.origin);routed.add(request);const entry={url,action:classification.action,reason:classification.reason,type:request.resourceType()};network.requests.push(entry);if(classification.action==='continue'){if(/^https?:/i.test(url)&&new URL(url).origin!==server.origin)network.externalAllowed++;return route.continue();}network.blocked.push(entry);return route.abort();});
    if(typeof context.routeWebSocket!=='function')throw new Error('Playwright routeWebSocket is required; no navigation permitted');
    await context.routeWebSocket(/.*/,ws=>{network.websockets.push({url:ws.url(),action:'close'});ws.close();});
    context.on('requestfinished',request=>{const url=request.url();if(!routed.has(request)&&!(/^(data|blob|about):/i.test(url))){network.unrouted.push({url,outcome:'finished'});network.externalAllowed++;}});
    context.on('requestfailed',request=>{const url=request.url();if(!routed.has(request)&&!(/^(data|blob|about):/i.test(url)))network.unrouted.push({url,outcome:'failed'});});
    context.on('response',response=>{if(typeof response.serverAddr!=='function')return;const check=response.serverAddr().then(address=>{if(address?.ipAddress){network.serverAddresses.push(address.ipAddress);if(!guard.isLoopback(address.ipAddress))network.externalAllowed++;}}).catch(()=>{});pending.add(check);check.finally(()=>pending.delete(check));});
    await context.addInitScript(installFixture,{ordinary,instant:overrides.instant??cell.instant??'2026-09-07T19:15:00Z',timezone,weather:overrides.weather??cell.weather??{},clockMode:overrides.clockMode??cell.clockMode??'fixed',cardInset:host?.cardInset??0});
    for(const init of overrides.initScripts||[]){if(init&&typeof init==='object'&&'script'in init)await context.addInitScript(init.script,init.arg);else await context.addInitScript(init);}
    page=await context.newPage();page.setDefaultTimeout?.(Math.min(options['timeout-ms']??cell.timeoutMs,30000));const errors=[];page.on('pageerror',e=>errors.push(String(e.message||e)));
    if(overrides.beforeNavigate)await overrides.beforeNavigate({page,context});
    const hostUrl=host?server.origin+'/__r003b_host.html':null;await page.goto(hostUrl||productURL,{waitUntil:overrides.waitUntil??'domcontentloaded',timeout:Math.min(options['timeout-ms']??cell.timeoutMs,45000)});
    if(host){const element=await page.waitForSelector('#r003b-widget',{state:'attached'});frame=await element.contentFrame();if(!frame)throw new Error('product iframe missing');await frame.waitForURL(url=>url.href.startsWith(server.origin+'/'+(overrides.entry||options.entry||'index.html')),{waitUntil:overrides.waitUntil??'domcontentloaded'});}else frame=page;
    if(signal?.aborted)throw new Error('cell interrupted during launch');
    return {browser,context,page,frame,url:productURL,hostUrl,host:host?{iframeWidth:325,iframeHeight:530,cardInset:0,...host}:null,identity:subject.identity,network,errors,engineVersion:browser.version(),close};
  }catch(e){await close();throw e;}
}
module.exports={SCHEMA,ENGINES,VERDICTS,parseOptions,validateCampaign,normalizeResult,aggregateReport,resolveSubject,readSubjectSource,archiveSubject,safeExtractTar,createLoopbackServer,classifyRequest,installFixture,createIsolatedSubject,writeJSON,hashFile,sha256,stable,hostDocument,hostPanelInit};

function attemptRows(cell,reason,verdict='NOT RUN'){return cell.rowIds.map(id=>({id,verdict,reason}));}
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
      if(!prefix&&['worker.stdout.log','worker.stderr.log','worker-input.json','worker-result.json'].includes(entry.name))continue;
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
  const cell=cells.find(c=>c.id===manifest.cell.id);if(!cell||stable(cell)!==stable(manifest.cell))throw new Error('worker cell specification mismatch');
  const current=await harnessIdentity(manifest.options.repo,campaign,registrationFiles);const {driver:unused,...identity}=current;
  if(stable(identity)!==stable(manifest.harness))throw new Error('worker harness binding mismatch');
  require('./v1_net_guard.cjs').install();
  const opened=[],abort=new AbortController();let result;
  const write=(relative,value)=>{safeRelative(relative);return writeJSON(path.join(manifest.outputDir,...relative.split('/')),value);};
  try{
    const openSubject=async(role,overrides={})=>{
      if(!['baseline','control','candidate'].includes(role))throw new Error('unknown subject role '+role);
      const {PW}=loadPlaywright(manifest.options.playwright,manifest.options.repo);
      const openedSubject=await createIsolatedSubject({PW,subject:manifest.subjects[role],cell,options:manifest.options,overrides,ordinary:manifest.ordinary,signal:abort.signal});openedSubject.role=role;opened.push({role,subject:openedSubject});return openedSubject;
    };
    result=normalizeResult(cell,await runCell({cell,options:manifest.options,subjects:Object.fromEntries(Object.entries(manifest.subjects).map(([role,s])=>[role,s.identity])),outputDir:manifest.outputDir,openSubject,writeJSON:write,signal:abort.signal}));
    if(manifest.evidenceKind==='native-browser'&&!opened.length)throw new Error('native collector opened no archived browser subject');
    result.artifacts=await verifyArtifacts(result,manifest.outputDir);
  }catch(e){result={rows:attemptRows(cell,String(e.code?e.code+': ':'')+String(e.message||e)),verdict:'NOT RUN',error:{name:e.name,message:e.message,code:e.code??null}};}
  finally{abort.abort();for(const {subject} of opened)await subject.close();}
  result.network=opened.map(({role,subject})=>({role,engine:cell.engine,engineVersion:subject.engineVersion,identity:subject.identity,ledger:subject.network,errors:subject.errors}));
  for(const item of result.network)if(item.ledger.externalAllowed!==0){result.rows=attemptRows(cell,'network isolation failed: external allowed requests = '+item.ledger.externalAllowed,'FAIL');result.verdict='FAIL';}
  result.verdict=combine(result.rows.map(r=>r.verdict));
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
    if(status!=='COMPLETED')return {status,rows:attemptRows(manifest.cell,reason),verdict:'NOT RUN',process:outcome};
    let envelope;try{envelope=JSON.parse(await fsp.readFile(manifest.resultFile,'utf8'));}catch{return {status:'CRASHED',rows:attemptRows(manifest.cell,'worker crash or exit without a complete result (exit '+outcome.code+', signal '+outcome.signal+')'),verdict:'NOT RUN',process:outcome};}
    if(envelope.schema!=='r003b-worker-result/1'||envelope.token!==manifest.token||envelope.bindingDigest!==manifest.bindingDigest||envelope.cellId!==manifest.cell.id)throw new Error('worker result binding mismatch');
    const normalized=normalizeResult(manifest.cell,envelope.result);
    if(outcome.code!==0&&normalized.verdict==='PASS')return {status:'CRASHED',rows:attemptRows(manifest.cell,'worker exited unsuccessfully after writing PASS'),verdict:'NOT RUN',process:outcome};
    return {...normalized,status:'COMPLETED',process:outcome};
  }catch(e){await killProcessTree(child);return {status:'CRASHED',rows:attemptRows(manifest.cell,'worker execution failed: '+e.message),verdict:'NOT RUN'};}
  finally{clearTimeout(timer);interrupt.stop=null;stdout.end();stderr.end();}
}
function reportDigest(report){const {reportDigest:ignored,...rest}=report;return sha256(stable(rest));}
async function acquireOutput(out,resume){
  if(!resume){await fsp.mkdir(path.dirname(out),{recursive:true});try{await fsp.mkdir(out);}catch(e){if(e.code==='EEXIST')throw new Error('output directory already exists; use --resume with matching inputs or choose a fresh directory');throw e;}}
  else if(!fs.existsSync(path.join(out,'report.json')))throw new Error('--resume requires an existing campaign report');
  const lock=path.join(out,'.r003b-lock.json'),token=crypto.randomBytes(24).toString('hex');
  async function claim(){await fsp.writeFile(lock,JSON.stringify({pid:process.pid,token}),{flag:'wx'});}
  try{await claim();}catch(e){if(e.code!=='EEXIST')throw e;let prior;try{prior=JSON.parse(await fsp.readFile(lock,'utf8'));}catch{throw new Error('output lock is malformed; refusing ambiguous custody');}
    let alive=true;try{process.kill(prior.pid,0);}catch(check){if(check.code==='ESRCH')alive=false;}
    if(alive||!resume)throw new Error('campaign output is owned by another live process');
    await fsp.rename(lock,lock+'.interrupted-'+crypto.randomBytes(6).toString('hex'));await claim();
  }
  return async()=>{const current=JSON.parse(await fsp.readFile(lock,'utf8').catch(()=>'{}'));if(current.token===token)await fsp.unlink(lock);};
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
  if(options.resume){report=JSON.parse(await fsp.readFile(path.join(out,'report.json'),'utf8'));if(report.schema!==SCHEMA||report.reportDigest!==reportDigest(report))throw new Error('resume report integrity mismatch');if(report.bindingDigest!==bindingDigest||stable(report.binding)!==stable(binding))throw new Error('resume binding mismatch: stale subjects, cells, harness, browser or environment');await verifyRetainedArtifacts(report,out);}
  const release=await acquireOutput(out,!!options.resume),archives=[];
  let interrupted=null,active={stop:null,reason:null},campaignTimer;
  const onSignal=signal=>{interrupted=signal;active.reason='INTERRUPTED';if(active.stop)void active.stop('INTERRUPTED');};
  process.once('SIGINT',onSignal);process.once('SIGTERM',onSignal);
  const campaignLimit=options['campaign-timeout-ms']??(cells.reduce((n,c)=>n+(options['timeout-ms']??c.timeoutMs),0)+180000);
  const flush=async()=>{const aggregate=aggregateReport({cells,requiredRows:campaign.requiredRows,attempts:report.attempts});Object.assign(report,aggregate,{updatedAt:new Date().toISOString()});report.reportDigest=reportDigest(report);await writeJSON(path.join(out,'report.json'),report);};
  try{
    report??={schema:SCHEMA,campaign:{id:campaign.id,version:campaign.version},evidenceKind,binding,bindingDigest,createdAt:new Date().toISOString(),attempts:[],runs:[],driverNetwork:{externalAllowed:0,blocked:processGuard.state.refused},note:evidenceKind==='synthetic-unit-control'?'Synthetic orchestration controls only; this is not native acceptance evidence.':'PASS is an explicit collector verdict and requires every mapped cell. WebKit is not Safari.'};
    for(const attempt of report.attempts)if(attempt.status==='RUNNING'){attempt.status='INTERRUPTED';attempt.rows=attemptRows(cells.find(c=>c.id===attempt.cellId),'prior process stopped before recording completion');attempt.verdict='NOT RUN';attempt.endedAt=new Date().toISOString();}
    report.runs.push({startedAt:new Date(started).toISOString(),mode:options.diagnose?'diagnose':options.cell?'cell':'campaign',cell:options.cell??null,resume:!!options.resume,timeoutMs:options['timeout-ms']??null,campaignTimeoutMs:campaignLimit});await flush();
    campaignTimer=setTimeout(()=>{interrupted='campaign-timeout';active.reason='CAMPAIGN_TIMEOUT';if(active.stop)void active.stop('CAMPAIGN_TIMEOUT');},Math.max(1,campaignLimit-(Date.now()-started)));
    const archivedBaseline=await archiveSubject(repo,baseline);archives.push(archivedBaseline);const archivedCandidate=await archiveSubject(repo,candidate);archives.push(archivedCandidate);
    const subjects={baseline:archivedBaseline,control:archivedBaseline,candidate:archivedCandidate};report.subjectRuntime={baseline:archivedBaseline.identity,control:archivedBaseline.identity,candidate:archivedCandidate.identity};await flush();
    const selected=cells.filter(c=>options.cell?c.id===options.cell:options.diagnose?c.diagnostic:true);
    for(const cell of selected){
      if(interrupted)break;
      const previous=report.cells.find(c=>c.id===cell.id);if(options.resume&&!options.cell&&!options.diagnose&&previous?.verdict==='PASS')continue;
      const index=report.attempts.length+1,id=String(index).padStart(5,'0')+'-'+cell.id,outputDir=path.join(out,'attempts',id);await fsp.mkdir(outputDir,{recursive:true});
      const attempt={id,cellId:cell.id,status:'RUNNING',startedAt:new Date().toISOString(),rows:attemptRows(cell,'cell started but has not completed'),verdict:'NOT RUN',artifactDirectory:'attempts/'+id};report.attempts.push(attempt);await flush();
      if(interrupted){attempt.status='INTERRUPTED';attempt.rows=attemptRows(cell,'campaign interrupted before worker launch');await flush();break;}
      const manifest={schema:'r003b-worker/1',token:crypto.randomBytes(24).toString('hex'),bindingDigest,harness:harnessBound,evidenceKind,cell,options,ordinary,outputDir,resultFile:path.join(outputDir,'worker-result.json'),subjects:Object.fromEntries(Object.entries(subjects).map(([role,s])=>[role,{root:s.root,identity:s.identity}]))};
      const result=await launchWorker({driver,manifestFile:path.join(outputDir,'worker-input.json'),manifest,timeoutMs:options['timeout-ms']??cell.timeoutMs,interrupt:active});Object.assign(attempt,result,{endedAt:new Date().toISOString()});
      // Runtime paths and the random worker token are process custody, not portable evidence.
      await fsp.unlink(path.join(outputDir,'worker-input.json')).catch(()=>{});await fsp.unlink(path.join(outputDir,'worker-result.json')).catch(()=>{});
      await flush();process.stdout.write(JSON.stringify({cell:cell.id,verdict:attempt.verdict,status:attempt.status})+'\n');
      if(!options.diagnose&&!options['keep-going']&&['FAIL','NOT RUN'].includes(attempt.verdict))break;
    }
    report.runs.at(-1).endedAt=new Date().toISOString();report.runs.at(-1).stopped=interrupted||null;await flush();
    process.stdout.write(JSON.stringify({campaign:campaign.id,verdict:report.verdict,rows:report.rows,report:'report.json'})+'\n');return report;
  }finally{clearTimeout(campaignTimer);process.removeListener('SIGINT',onSignal);process.removeListener('SIGTERM',onSignal);if(active.stop)await active.stop('INTERRUPTED');for(const archive of archives)await archive.close();await release();}
}
module.exports.runCampaign=runCampaign;
module.exports.reportDigest=reportDigest;
