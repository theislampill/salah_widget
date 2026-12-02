// R003D public offline-frame display campaign. Node 22+ and a local Playwright installation.
import path from 'node:path';
import os from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
import {execFileSync,spawn} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {mkdir,mkdtemp,open,readFile,readdir,rename,rm,stat,writeFile} from 'node:fs/promises';
import {inventory,requested,executeOrder,controlFailures,summarize,launchSpec,expectedFrames} from './r003d_campaign_plan.mjs';
import {identity,envelope,checkEnvelope,publish,readJson,requireMeasurements} from './r003d_campaign_receipts.mjs';
import {verifyStyle} from './r003d_campaign_worker.mjs';
const qa=path.dirname(fileURLToPath(import.meta.url)),repo=path.resolve(qa,'../..');
const hex=b=>createHash('sha256').update(b).digest('hex');
const signature=v=>hex(JSON.stringify(v));
const require=createRequire(import.meta.url);
const workerPath=path.join(qa,'r003d_campaign_worker.mjs');
async function fileHash(name){
  const hash=createHash('sha256');
  for await(const chunk of createReadStream(name))hash.update(chunk);
  return hash.digest('hex');
}
async function atomic(file,body){
  const temp=file+'.'+randomUUID()+'.tmp';
  await writeFile(temp,JSON.stringify(body,null,2)+'\n',{flag:'wx'});
  await rename(temp,file);
}
export function parseArgs(argv){
  const opts={timeoutMs:900000,resume:false,diagnose:false,headed:null};
  const flags={'--playwright':'playwright','--corpus':'corpus','--out':'out','--cell':'cell','--timeout-ms':'timeoutMs','--headed-firefox':'headed'};
  const seen=new Set();
  for(let i=0;i<argv.length;i++){
    const [arg,...parts]=argv[i].split('=');
    if(seen.has(arg))throw Error('duplicate '+arg);seen.add(arg);
    if(['--diagnose','--resume'].includes(arg)&&!parts.length){opts[arg.slice(2)]=true;continue;}
    if(!Object.hasOwn(flags,arg))throw Error('unknown flag '+arg);
    const v=parts.length?parts.join('='):argv[++i];
    if(!v||v.startsWith('--'))throw Error('missing value for '+arg);
    opts[flags[arg]]=v;
  }
  for(const k of ['corpus','out','playwright'])if(!opts[k])throw Error('missing --'+k);
  opts.timeoutMs=Number(opts.timeoutMs);
  if(!Number.isSafeInteger(opts.timeoutMs)||opts.timeoutMs<1||opts.timeoutMs>2147483647)throw Error('invalid --timeout-ms');
  if(opts.headed&&!['hardware','software'].includes(opts.headed))throw Error('unknown --headed-firefox preference');
  opts.corpus=path.resolve(opts.corpus);opts.out=path.resolve(opts.out);
  return opts;
}
export async function resolvePackage(input){
  const local=path.resolve(input.startsWith('file:')?fileURLToPath(input):input);
  const info=await stat(local).catch(err=>{if(err.code==='ENOENT')return null;throw err;});
  if(info){
    if(path.basename(local)==='package.json')return require.resolve(path.dirname(local));
    return require.resolve(local);
  }
  return require.resolve(input,{paths:[process.cwd(),qa]});
}
export async function manifestIdentity(dir) {
  const file=await readFile(path.join(dir,'manifest.json'));
  const sha=hex(file);
  if((await readFile(path.join(dir,'manifest.sha256'),'utf8')).trim()!==sha)throw Error('manifest SHA-256 mismatch');
  return {manifest:JSON.parse(file),sha};
}
export function verifyReference(manifest,reference,{sequenceRequired=true}={}){
  const fields=['schema','width','height','sourceCommit','productSourceDigest','productSources','ownerNearWhiteMask','oneUlpControl'];
  const groups=['scenes','refined','controls','sequence'];
  const frameFields=['id','sceneId','utc','fixture','width','height','exposure','hashes','parity'];
  const normalized=v=>JSON.stringify(v,(_k,obj)=>obj&&typeof obj==='object'&&!Array.isArray(obj)?
    Object.fromEntries(Object.keys(obj).sort().map(key=>[key,obj[key]])):obj);
  for(const key of fields)if(normalized(manifest[key])!==normalized(reference[key]))throw Error('retained corpus mismatch: '+key);
  for(const group of groups){
    if(group==='sequence'&&!sequenceRequired&&manifest.sequence?.length===0)continue;
    if(!Array.isArray(reference[group])||manifest[group]?.length!==reference[group].length)throw Error('retained corpus mismatch: '+group);
    for(const [i,frame] of reference[group].entries())for(const key of frameFields){
      if(normalized(manifest[group][i][key])!==normalized(frame[key]))throw Error('retained corpus mismatch: '+frame.id+' '+key);
    }
  }
}
export async function engineIdentities(pw,names){
  const engines={};
  for(const engine of names){
    try{
      const exe=pw[engine].executablePath();
      engines[engine]={executable:path.basename(exe),sha:await fileHash(exe)};
    }catch(e){engines[engine]={problem:'Engine executable identity unavailable ('+(e.code||e.name)+')'};}
  }
  return engines;
}
async function bindInputs(opts,cells) {
  const {manifest,sha}=await manifestIdentity(opts.corpus);
  const {verifyCorpus}=await import('./r003d_corpus.mjs');
  await verifyCorpus(opts.corpus);
  const reference=await readFile(path.join(repo,'docs/state-contracts/evidence/R003D/offline-20261201/corpus-manifest.json'));
  verifyReference(manifest,JSON.parse(reference),{sequenceRequired:cells.some(c=>c.kind==='sequence')});
  if(cells.some(c=>c.kind==='sequence') && manifest.sequence?.length!==120)throw Error('120 sequence frames required; generate corpus with --sequence');
  for(const f of manifest.productSources)if(await fileHash(path.join(repo,f.path))!==f.sha256)throw Error('product source digest mismatch '+f.path);
  await verifyStyle();
  const entry=await resolvePackage(opts.playwright);
  const module=await import(pathToFileURL(entry)),pw=module.default||module;
  const files=(await readdir(qa)).filter(f=>/^r003d_.*\.(mjs|html|py)$/.test(f)).sort();
  const instruments=await Promise.all(files.map(async name=>[name,await fileHash(path.join(qa,name))]));
  const engines=await engineIdentities(pw,new Set(inventory(opts.headed).map(c=>c.engine)));
  const packageJSON=await findPackage(entry);
  const cloudReference=path.join(repo,'docs/state-contracts/evidence/R003D/offline-20261201/cloud-transition.json');
  const cloudSha=await fileHash(cloudReference).catch(e=>{if(e.code==='ENOENT'&&!cells.some(c=>c.kind==='cloud-sequence'))return null;throw e;});
  const config={cloudReferenceSha:cloudSha,schema:'r003d-campaign/2',manifestSha:sha,referenceSha:hex(reference),productSourceDigest:manifest.productSourceDigest,
    candidate:execFileSync('git',['rev-parse','HEAD'],{cwd:repo,encoding:'utf8'}).trim(),instruments,engines,
    playwright:packageJSON.version,entryDigest:await fileHash(entry),headed:opts.headed,
    host:signature([os.hostname(),os.platform(),os.release(),os.arch(),os.cpus()[0]?.model]),node:process.version};
  return {config,entry,sha};
}
async function findPackage(entry){
  let dir=path.dirname(entry);
  while(true){
    try{const pkg=JSON.parse(await readFile(path.join(dir,'package.json'),'utf8'));if(pkg.version)return pkg;}
    catch(e){if(e.code!=='ENOENT')throw e;}
    const next=path.dirname(dir);if(next===dir)throw Error('package version unavailable');dir=next;
  }
}
export function supervise(args,signal,budget){
  return new Promise(resolve=>{
    const command=process.platform==='win32'?'python':'python3';
    const supervisor=spawn(command,[path.join(qa,'r003d_campaign_supervisor.py'),...args],{
      detached:true,windowsHide:true,stdio:['pipe','pipe','pipe']});
    let output='',error='',done=false;
    const cancel=()=>{if(!supervisor.stdin.destroyed)supervisor.stdin.end('!');};
    const finish=result=>{if(done)return;done=true;clearTimeout(timer);signal?.removeEventListener('abort',cancel);resolve(result);};
    const watchdogDeadline=performance.now()+budget+30000;
    let timer;
    function arm(){
      const remaining=watchdogDeadline-performance.now();
      if(remaining>0){timer=setTimeout(arm,Math.min(2147483647,Math.ceil(remaining)));return;}
      cancel();finish({cleanup:'UNVERIFIED',reason:'scope supervisor failed to confirm termination'});
    }
    arm();
    signal?.addEventListener('abort',cancel,{once:true});if(signal?.aborted)cancel();
    supervisor.stdin.on('error',()=>{});
    supervisor.stdout.on('data',b=>output+=b);supervisor.stderr.on('data',b=>error+=b);
    supervisor.on('error',e=>finish({cleanup:'UNVERIFIED',reason:e.message}));
    supervisor.once('close',code=>{
      try{if(code!==0)throw Error(error||'scope supervisor crashed');finish(JSON.parse(output));}
      catch(e){finish({cleanup:'UNVERIFIED',reason:e.message});}
    });
  });
}
export async function boundedChild(input,{worker=workerPath,timeoutMs,signal,scope=supervise}){
  if(signal?.aborted)return {status:'NOT RUN',reason:'interrupted',cleanup:'VERIFIED'};
  const temp=input.outDir||await mkdtemp(path.join(os.tmpdir(),'r003d-scope-'));
  const request=path.join(temp,'launch.json'),answer=path.join(temp,'answer.json');
  try{
    await writeFile(request,JSON.stringify(input),{flag:'wx'});
    const outcome=await scope([process.execPath,worker,request,answer,String(timeoutMs)],signal,timeoutMs);
    if(outcome.cleanup!=='VERIFIED'||outcome.reason)return {status:'NOT RUN',...outcome};
    return {...await readJson(answer),cleanup:'VERIFIED'};
  }finally{if(!input.outDir)await rm(temp,{recursive:true,force:true});}
}
const allVariants=['E0','E1','E2','N1','N2','N3'];
export function expectedFiles(cell){
  const files=[];
  if(cell.kind==='alias'||cell.kind==='diagnose')files.push('period4-card.png');
  if(['scene','glass','control','diagnose'].includes(cell.kind)){
    const prefixes=cell.kind==='scene'||(cell.kind==='glass'&&cell.fixture==='owner-clear')?['','refined-']:[''];
    for(const prefix of prefixes){
    for(const v of ['control','diagnose'].includes(cell.kind)?allVariants:allVariants.slice(0,3))
      for(const state of ['off','on'])for(const region of ['card','rows','source'])files.push(prefix+[v,state,region].join('-')+'.png');
    files.push(prefix+'E0-repeat-rows.png');
    }
  }
  if(cell.kind==='cloud-sequence')for(const v of ['E0','E1','E2'])for(let i=0;i<60;i++)files.push(v+'-'+String(i).padStart(3,'0')+'-card.png');
  if(cell.kind==='sequence')for(const v of allVariants)for(let i=0;i<120;i++)files.push(v+'-'+String(i).padStart(3,'0')+'-card.png');
  return files.sort();
}
export async function validateReceipt(record,{cell,binding,out,manifestSha}){
  if(!/^attempt-[\w-]+$/.test(record?.attempt))throw Error('invalid attempt directory');
  const dir=path.join(out,cell.id,record.attempt);
  const start=await readJson(path.join(dir,'start.json'));
  const id={schema:'r003d-attempt/2',cell,binding,manifestSha:manifestSha??start.manifestSha,attempt:record.attempt};
  if(signature(start)!==signature(id))throw Error('wrong attempt identity');
  checkEnvelope(record,id);
  const p=record.payload;
  if(!['MEASURED','FAIL','NOT RUN'].includes(p?.status))throw Error('unknown receipt status');
  if(p.status==='NOT RUN'){if(!p.reason)throw Error('missing nonexecution reason');return p;}
  const disk=await readJson(path.join(dir,'worker.json'));
  if(signature(disk)!==signature(record))throw Error('worker receipt differs from returned receipt');
  const e=p.environment;
  if(e?.engine!==cell.engine||e?.geometry?.layout!==cell.layout||JSON.stringify(e.launch)!==JSON.stringify(launchSpec(cell.engine,cell.headed))||
    !e.executable||!e.geometry.userAgent||!e.geometry.platform||!e.clips?.source||!e.clips?.rows||!e.clips?.card||
    e.glassRuleSHA256!=='b8756566543d8691eb0fc4e2fb14e777fb11cf5b864d01d5a3953f51b8e9c10b'||
    signature(e.loadedFrames)!==signature(expectedFrames(cell)))throw Error('worker environment or observed fixture mismatch');
  if(!p.environment?.engineVersion||p.grain!=='HELD'||!Array.isArray(p.failures)||
    (p.status==='FAIL')!==Boolean(p.failures.length))throw Error('lost failure or incomplete evidence');
  requireMeasurements(cell,p);
  if(JSON.stringify(controlFailures(cell,p))!==JSON.stringify(p.failures))throw Error('lost failure or inconsistent observed controls');
  if(!/^attempt-[\w-]+$/.test(record.attempt))throw Error('invalid attempt directory');
  const keys=Object.keys(p.files).sort(),expected=expectedFiles(cell);
  if(JSON.stringify(keys)!==JSON.stringify(expected))throw Error('missing or unexpected capture');
  const m=p.measurements;
  if(!m||(['control','scene','diagnose','glass'].includes(cell.kind)&&!m.frames?.[cell.kind==='diagnose'?'ramp':cell.fixture]?.variants?.E2?.glass))throw Error('missing measurements');
  if(cell.kind==='sequence'&&allVariants.some(v=>m.sequence?.[v]?.length!==120))throw Error('truncated sequence');
  if(cell.kind==='timing'&&allVariants.some(v=>m.timing?.[v]?.repeats!==100))throw Error('incomplete timings');
  if(['diagnose','alias'].includes(cell.kind)&&!Number.isFinite(m.alias?.driftPx))throw Error('missing alias control');
  for(const k of keys)if(await fileHash(path.join(out,cell.id,record.attempt,k))!==p.files[k])throw Error('capture digest mismatch '+k);
  return p;
}
async function maybeJSON(file){try{return JSON.parse(await readFile(file,'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
async function verifiedScope(dir,scope){
  if(!scope||!/^attempt-[\w-]+$/.test(scope.attempt)||!inventory().concat(inventory('hardware'),inventory('software')).some(c=>c.id===scope.cell))return false;
  const attempt=path.join(dir,scope.cell,scope.attempt);
  const start=await maybeJSON(path.join(attempt,'start.json'));
  if(!start||start.binding!==scope.binding||start.cell.id!==scope.cell||start.attempt!==scope.attempt)return false;
  for(const file of ['scope-proof.json','scope.json']){
    const p=await maybeJSON(path.join(attempt,file));
    if(p?.cleanup==='VERIFIED'&&p.cell===scope.cell&&p.binding===scope.binding&&p.attempt===scope.attempt&&p.manifestSha===start.manifestSha)return true;
  }
  return false;
}
async function prepareLock(dir){
  const file=path.join(dir,'campaign.lock'),guard=path.join(dir,'recovery.lock');
  async function own(){
    const f=await open(file,'wx');try{await f.writeFile(String(process.pid));}finally{await f.close();}
  }
  try{await own();}
  catch(e){
    if(e.code!=='EEXIST')throw e;
    const g=await open(guard,'wx');await g.close();
    try{
      const pid=Number(await readFile(file,'utf8'));
      let alive=true;
      if(Number.isSafeInteger(pid)&&pid>0){try{process.kill(pid,0);}catch(err){if(err.code==='ESRCH')alive=false;else throw err;}}
      const scope=await maybeJSON(path.join(dir,'active-scope.json'));
      if(alive||!await verifiedScope(dir,scope))throw Error('output locked: prior process active or scope cleanup unverified; inspect campaign.lock and active-scope.json');
      await rm(file);await own();
    }finally{await rm(guard);}
  }
  return ()=>rm(file,{force:true});
}
export async function runCampaign(opts,{bind=bindInputs,execute=boundedChild,signal}={}){
  const all=inventory(opts.headed),scope=requested(all,opts);
  await mkdir(opts.out,{recursive:true});
  const release=await prepareLock(opts.out),block=path.join(opts.out,'active-scope.json');
  try{
    const marker=path.join(opts.out,'campaign.json'),summary=path.join(opts.out,'report.json');
    const prior=await maybeJSON(marker);
    if(prior&&!opts.resume)throw Error('existing campaign requires --resume or a fresh output');
    if(!prior && (await readdir(opts.out)).some(n=>n!=='campaign.lock'&&n!=='preflight.json'))throw Error('output must be a fresh campaign directory');
    let input;
    try{input=await bind(opts,scope);}
    catch(e){
      const fail=await executeOrder(scope,async()=>({status:'NOT RUN',reason:'preflight: '+e.message}),{diagnose:true});
      await atomic(path.join(opts.out,'preflight.json'),fail);return fail;
    }
    const binding=signature(input.config);
    if(prior&&(prior.binding!==binding||signature(prior.config)!==binding))throw Error('stale resume binding; use fresh output');
    if(!prior)await atomic(marker,{binding,config:input.config,inventory:all});
    const previousScope=await maybeJSON(block);
    if(previousScope){
      if(!await verifiedScope(opts.out,previousScope))throw Error('prior process scope cleanup unverified; no new launch');
      await rm(block);
    }
    let blocked=false;
    const readCell=async cell=>{
      const dir=path.join(opts.out,cell.id),names=await readdir(dir).catch(e=>{if(e.code==='ENOENT')return [];throw e;});
      const attempts=names.filter(n=>/^attempt-\d{6}-[\w-]+$/.test(n)).sort();
      const history=[],observed=[];
      let latest={status:'NOT RUN',reason:'no attempt'};
      for(const name of attempts){
        const d=path.join(dir,name),id=identity({cell,binding,manifestSha:input.sha,outDir:d});
        const item={attempt:name,failures:[]};
        try{
          const start=await readJson(path.join(d,'start.json'));if(signature(start)!==signature(id))throw Error('wrong attempt start');
          for(const f of (await readdir(d)).filter(f=>f.startsWith('failure-')&&f.endsWith('.json'))){
            const obs=await readJson(path.join(d,f));checkEnvelope(obs,id);
            if(obs.payload.status!=='OBSERVED FAILURE'||!obs.payload.reason)throw Error('invalid partial observation');
            item.failures.push({reason:obs.payload.reason,source:f});
          }
          // A worker can finish before a crash in teardown. Its observed FAIL
          // survives even if the controller subsequently times the attempt out.
          const native=await maybeJSON(path.join(d,'worker.json'));
          if(native){
            const w=await validateReceipt(native,{cell,binding,out:opts.out,manifestSha:input.sha});
            for(const reason of w.failures||[])item.failures.push({reason,source:'worker.json'});
          }
          const outcome=await maybeJSON(path.join(d,'outcome.json'));
          latest=outcome?await validateReceipt(outcome,{cell,binding,out:opts.out,manifestSha:input.sha}):
            {status:'NOT RUN',reason:'interrupted before terminal receipt'};
          item.current=latest.status;item.reason=latest.reason;
        }catch(e){latest={status:'NOT RUN',reason:e.message};item.current=latest.status;item.reason=e.message;}
        history.push(item);observed.push(...item.failures.map(f=>({...f,attempt:name})));
      }
      return {...latest,latestStatus:latest.status,latestReason:latest.reason,history,
        status:observed.length?'FAIL':latest.status,reason:observed.length?observed[0].reason:latest.reason,observedFailures:observed};
    };
    const result=await executeOrder(scope,async cell=>{
      const dir=path.join(opts.out,cell.id);await mkdir(dir,{recursive:true});
      const current=path.join(dir,'result.json');
      const priorCell=await readCell(cell);
      try{
        const index=await maybeJSON(current);
        if(index)await validateReceipt(index,{cell,binding,out:opts.out,manifestSha:input.sha});
      }catch(e){
        if(!opts.cell)throw e;
        await rename(current,path.join(dir,'rejected-'+randomUUID()+'.json'));
      }
      if(priorCell.status!=='NOT RUN'&&!opts.cell&&!opts.diagnose)return priorCell;
      const attempt=path.join(dir,'attempt-'+String(priorCell.history.length+1).padStart(6,'0')+'-'+randomUUID());
      await mkdir(attempt);
      const job={cell,binding,outDir:attempt,corpus:opts.corpus,playwrightEntry:input.entry,manifestSha:input.sha};
      await publish(path.join(attempt,'start.json'),identity(job));
      await atomic(current,envelope(job,{status:'NOT RUN',reason:'interrupted before durable completion'}));
      const scopeId={cell:cell.id,attempt:path.basename(attempt),binding,manifestSha:input.sha};
      await atomic(block,scopeId);
      let obtained;
      try{
        const issue=input.config.engines?.[cell.engine]?.problem;
        obtained=issue?{status:'NOT RUN',reason:issue,cleanup:'VERIFIED'}:await execute(job,{timeoutMs:opts.timeoutMs,signal});
      }
      catch(e){obtained={status:'NOT RUN',reason:e.message,cleanup:'UNVERIFIED'};}
      const {cleanup,...returned}=obtained;
      let terminal;
      if(cleanup!=='VERIFIED'||returned.status==='NOT RUN'){
        terminal=envelope(job,{status:'NOT RUN',reason:returned.reason||'process scope cleanup unverified',cleanup});
      }else{
        try{await validateReceipt(returned,{cell,binding,out:opts.out,manifestSha:input.sha});terminal=returned;}
        catch(e){terminal=envelope(job,{status:'NOT RUN',reason:e.message,cleanup});}
      }
      await publish(path.join(attempt,'outcome.json'),terminal);await atomic(current,terminal);
      await publish(path.join(attempt,'scope.json'),{...scopeId,cleanup:cleanup||'UNVERIFIED'});
      if(cleanup==='VERIFIED')await rm(block);else blocked=true;
      return await readCell(cell);
    },{diagnose:opts.diagnose,stopped:()=>Boolean(signal?.aborted)||blocked});
    const ledger=new Map();
    for(const cell of all)ledger.set(cell.id,await readCell(cell));
    const global=summarize(all,ledger);
    const report={...result,binding,inventory:all.length,scope:opts.cell?'single':opts.diagnose?'diagnostics':'full',
      campaign:global};
    await atomic(summary,report);return report;
  }finally{
    const active=await stat(block).catch(e=>{if(e.code==='ENOENT')return null;throw e;});
    if(!active)await release();
  }
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const opts=parseArgs(process.argv.slice(2)),abort=new AbortController();
    process.once('SIGINT',()=>abort.abort());process.once('SIGTERM',()=>abort.abort());
    const result=await runCampaign(opts,{signal:abort.signal});
    console.log(JSON.stringify(result,null,2));process.exitCode=result.acquisition==='MEASURED'?0:1;
  }catch(e){console.error(e.message);process.exitCode=1;}
}
