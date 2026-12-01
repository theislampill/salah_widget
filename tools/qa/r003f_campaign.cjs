'use strict';
// Offline planning/reduction and the sole current entry point for both native campaigns.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const os=require('node:os');
const {spawn,spawnSync}=require('node:child_process');
const {parseArgs}=require('node:util');
const {createPlan,recipes}=require('./r003f_campaign_plan.cjs');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const hashFile=file=>digest(fs.readFileSync(file));
function stable(value){if(Array.isArray(value))return value.map(stable);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])]));return value;}
const canonical=value=>JSON.stringify(stable(value));
function atomic(file,text){const temp=file+'.tmp-'+process.pid;const fd=fs.openSync(temp,'w',0o600);try{fs.writeFileSync(fd,text);fs.fsyncSync(fd);}finally{fs.closeSync(fd);}fs.renameSync(temp,file);}
function under(root,relative){assert.equal(typeof relative,'string','artifact path required');const file=path.resolve(root,relative);assert(!path.isAbsolute(relative)&&file.startsWith(path.resolve(root)+path.sep),'artifact escapes output');if(fs.existsSync(file))assert(fs.realpathSync(file).startsWith(fs.realpathSync(root)+path.sep),'artifact symlink escapes output');return file;}
function inventory(root,directory){const artifacts=[];function walk(folder){if(!fs.existsSync(folder))return;for(const e of fs.readdirSync(folder,{withFileTypes:true})){const file=path.join(folder,e.name);assert(!e.isSymbolicLink(),'evidence symlink is not an artifact');if(e.isDirectory())walk(file);else if(e.isFile())artifacts.push({path:path.relative(root,file).split(path.sep).join('/'),sha256:hashFile(file)});}}walk(directory);return artifacts;}
class CampaignLock {
  constructor(directory,resume=false){
    fs.mkdirSync(directory,{recursive:true});this.file=path.join(directory,'campaign.lock');
    this.owner={pid:process.pid,hostname:os.hostname(),nonce:crypto.randomBytes(16).toString('hex')};
    if(fs.existsSync(this.file)){
      const old=JSON.parse(fs.readFileSync(this.file,'utf8'));assert.equal(old.hostname,os.hostname(),'campaign locked by another host; verify the owner stopped before recovery');
      let live=true;try{process.kill(old.pid,0);}catch(error){if(error.code==='ESRCH')live=false;}
      assert(!live,'campaign active or locked');assert(resume,'dead campaign lock requires --resume');fs.unlinkSync(this.file);
    }
    const fd=fs.openSync(this.file,'wx',0o600);try{fs.writeFileSync(fd,JSON.stringify(this.owner));}finally{fs.closeSync(fd);}
  }
  release(){if(fs.existsSync(this.file)){const current=JSON.parse(fs.readFileSync(this.file,'utf8'));assert.equal(current.nonce,this.owner.nonce,'campaign lock owner changed');fs.unlinkSync(this.file);}}
}
function interruptedResult(root,attempt){
  const dir=under(root,attempt),result={state:'NOT_RUN',rows:[],reason:'interrupted before durable terminal result; partial artifacts retained'};
  let expectedNetworkControl=false;try{expectedNetworkControl=JSON.parse(fs.readFileSync(path.join(dir,'job.json'),'utf8')).expectedFailure===true;}catch{}
  const report=path.join(dir,'measurement.json');
  try{if(fs.existsSync(report)){const measured=JSON.parse(fs.readFileSync(report,'utf8'));if(nestedFailure(measured))Object.assign(result,measured,{state:'FAIL',reason:'required failure recovered from interrupted durable measurement'});}}catch{result.reason+='; malformed measurement retained';}
  for(const name of ['captures/captures.json','captures/manifest.json']){
    const file=path.join(dir,name);try{if(!expectedNetworkControl&&fs.existsSync(file)&&nestedFailure(JSON.parse(fs.readFileSync(file,'utf8')))){result.state='FAIL';result.reason='required acquisition failure recovered after interruption';}}catch{result.reason+='; partial JSON retained';}
  }
  const network=path.join(dir,'captures','network.json');
  try{if(fs.existsSync(network)){const proof=JSON.parse(fs.readFileSync(network,'utf8'));const unexpected=expectedNetworkControl?(proof.actualAllowedOffLoopback>1||proof.actualExternalResponses>0):proof.ok===false||proof.allowedOffLoopback>0;if(unexpected){result.state='FAIL';result.reason='required network failure recovered after interruption';}}}catch{result.reason+='; partial network JSON retained';}
  result.artifacts=inventory(root,dir);return result;
}

class RunLedger {
  constructor(directory,binding,resume=false){
    this.dir=path.resolve(directory);this.binding=stable(binding);this.events=[];
    const manifest=path.join(this.dir,'binding.json');this.journal=path.join(this.dir,'attempts.jsonl');
    if(fs.existsSync(manifest)){
      assert(resume,'output exists; use --resume with the same binding');
      assert.equal(canonical(JSON.parse(fs.readFileSync(manifest))),canonical(this.binding),'resume binding differs');
      const raw=fs.existsSync(this.journal)?fs.readFileSync(this.journal,'utf8'):'';
      try{this.events=raw.split('\n').filter(Boolean).map(s=>JSON.parse(s));}catch{throw Error('invalid attempt journal; original bytes retained');}
      let seq=0;const opened=new Map();
      for(const e of this.events){
        assert.equal(e.seq,++seq,'attempt journal sequence differs');
        assert(['BEGIN','END'].includes(e.kind),'invalid attempt journal event');
        if(e.kind==='BEGIN'){assert(!opened.has(e.attempt),'duplicate journal attempt');opened.set(e.attempt,e);}
        else{
          assert(opened.has(e.attempt)&&opened.get(e.attempt).id===e.id,'unmatched journal result');
          assert(!opened.get(e.attempt).ended,'duplicate journal result');opened.get(e.attempt).ended=true;
          for(const a of e.result.artifacts??[])assert.equal(hashFile(under(this.dir,a.path)),a.sha256,'retained artifact differs');
        }
      }
      for(const e of opened.values())if(!e.ended)this.end(e.attempt,interruptedResult(this.dir,e.attempt));
    }else{
      assert(!resume,'resume requires an existing binding');
      fs.mkdirSync(this.dir,{recursive:true});assert.equal(fs.readdirSync(this.dir).filter(n=>n!=='campaign.lock').length,0,'fresh output must be empty');
      atomic(manifest,JSON.stringify(this.binding,null,2)+'\n');atomic(this.journal,'');
    }
  }
  append(event){this.events.push({seq:this.events.length+1,...event});atomic(this.journal,this.events.map(e=>JSON.stringify(e)).join('\n')+'\n');}
  begin(id){assert(/^[a-z0-9][a-z0-9_-]*$/.test(id),'bad cell id');const attempt=id+'--'+(this.attempts(id).length+1);this.append({kind:'BEGIN',attempt,id,at:new Date().toISOString()});return attempt;}
  end(attempt,result){
    const start=this.events.find(e=>e.kind==='BEGIN'&&e.attempt===attempt);assert(start,'unknown attempt');assert(!this.events.some(e=>e.kind==='END'&&e.attempt===attempt),'attempt already terminal');
    assert(['PASS','FAIL','INCONCLUSIVE','NOT_RUN','OWNER'].includes(result.state),'invalid terminal state');
    this.append({kind:'END',id:start.id,attempt,at:new Date().toISOString(),result});
  }
  attempts(id){return this.events.filter(e=>e.id===id&&e.kind==='BEGIN').map(e=>({...e,result:this.events.find(x=>x.kind==='END'&&x.attempt===e.attempt)?.result}));}
  current(id){const all=this.attempts(id);const failed=all.find(a=>a.result?.state==='FAIL');return failed?{...failed.result,reason:'required failure retained in this bound campaign; use a new reviewed subject after repair'}:all.at(-1)?.result;}
}

function nestedFailure(value){if(value==='FAIL')return true;if(Array.isArray(value))return value.some(nestedFailure);return !!value&&typeof value==='object'&&Object.entries(value).some(([k,v])=>!['history','priorFailures','reason','expectedFailure','expectedObservation'].includes(k)&&nestedFailure(v));}
function rowSummary(required,rows){
  if(rows.some(nestedFailure))return {state:'FAIL',rows,reason:'a required observation failed'};
  const missing=required.filter(id=>!rows.some(r=>r.id===id));
  if(missing.length)return {state:'INCONCLUSIVE',rows,reason:'missing rows: '+missing.join(',')};
  if(rows.some(r=>!['PASS','OWNER','NOT_APPLICABLE'].includes(r.verdict)))return {state:'INCONCLUSIVE',rows,reason:'unqualified or inconclusive required observation'};
  if(rows.some(r=>r.verdict==='OWNER'))return {state:'OWNER',rows,reason:'owner input or viewing remains'};
  return {state:'PASS',rows};
}
function combine(results){const states=results.map(r=>r?.state??'NOT_RUN');return states.includes('FAIL')?'FAIL':states.includes('NOT_RUN')?'NOT_RUN':states.includes('INCONCLUSIVE')?'INCONCLUSIVE':states.includes('OWNER')?'OWNER':'PASS';}

async function runChild(command,args,{cwd,timeoutMs,logPrefix}){
  assert(Number.isSafeInteger(timeoutMs)&&timeoutMs>0,'positive bounded timeout required');
  const out=fs.openSync(logPrefix+'.stdout.log','wx',0o600),err=fs.openSync(logPrefix+'.stderr.log','wx',0o600);
  const start=Date.now();let child;let timedOut=false;let launchError=null;
  try{return await new Promise(resolve=>{
    child=spawn(command,args,{cwd,stdio:['ignore',out,err],detached:process.platform!=='win32',windowsHide:true});
    const timer=setTimeout(()=>{timedOut=true;if(process.platform==='win32')spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore',windowsHide:true});else{try{process.kill(-child.pid,'SIGKILL');}catch{child.kill('SIGKILL');}}},timeoutMs);
    child.once('error',e=>{launchError=e.code??e.name;});
    child.once('close',(exitCode,signal)=>{clearTimeout(timer);resolve({state:exitCode===0&&!timedOut?'PASS':'NOT_RUN',exitCode,signal,timedOut,launchError,elapsedMs:Date.now()-start});});
  });}finally{fs.closeSync(out);fs.closeSync(err);}
}

async function executeJobs(jobs,ledger,execute,{diagnose=false,resume=false,continueAfterFailures=false,forceCell=false}={}){
  for(const job of jobs){
    const previous=ledger.current(job.id);
    if(resume&&!forceCell&&previous&&(['PASS','OWNER'].includes(previous.state)||(continueAfterFailures&&previous.state==='FAIL')))continue;
    const attempt=ledger.begin(job.id);let result;
    try{result=await execute(job,attempt);}catch(error){result=interruptedResult(ledger.dir,attempt);result.reason+='; executor exception: '+error.name;}
    ledger.end(attempt,result);
    process.stdout.write(JSON.stringify({cell:job.id,attempt,state:result.state,reason:result.reason??null})+'\n');
    if(!diagnose&&!continueAfterFailures&&result.state==='FAIL')break;
  }
  const cells=jobs.map(j=>({id:j.id,rowIds:j.rowIds??[],...(ledger.current(j.id)??{state:'NOT_RUN',rows:[],reason:'not executed'})}));
  return {schemaVersion:'r003f-campaign-result-v1',state:combine(cells),cells};
}

function parseOptions(argv){
  const options={};for(const k of ['campaign','root','output','commit','source-repo','cell','engine','playwright','python','owner-decisions','phase1-receipt'])options[k]={type:'string'};
  for(const k of ['list','diagnose','resume','help','sheets','continue-after-failures','reduce-only'])options[k]={type:'boolean'};
  const {values}=parseArgs({args:argv,options});values.campaign??='phase1';
  assert(['phase1','p1'].includes(values.campaign),'campaign must be phase1 or p1');
  if(values.engine)assert(['chromium','firefox','webkit'].includes(values.engine),'unknown engine');return values;
}

function verifyArchive(repo,commit,root){
  assert(/^[0-9a-f]{40}$/.test(commit),'--commit must be the full immutable commit');
  const kind=spawnSync('git',['-C',repo,'cat-file','-t',commit],{encoding:'utf8'});
  assert(kind.status===0&&kind.stdout.trim()==='commit','subject must identify a commit object');
  const listed=spawnSync('git',['-C',repo,'ls-tree','-r','-z',commit],{encoding:'utf8',maxBuffer:16000000});
  assert.equal(listed.status,0,'cannot resolve subject tree');let files=0;let bytes=0;const expected=new Set();
  for(const row of listed.stdout.split('\0').filter(Boolean)){
    const [header,name]=row.split('\t');const [mode,type,want]=header.split(' ');assert.equal(type,'blob','non-file archive entries require explicit support');
    expected.add(name);const file=under(root,name);assert(fs.existsSync(file),'archive is missing a tracked file: '+name);
    assert.equal(mode==='120000',fs.lstatSync(file).isSymbolicLink(),'archive file kind differs: '+name);
    const data=mode==='120000'?Buffer.from(fs.readlinkSync(file)):fs.readFileSync(file);
    const actual=crypto.createHash('sha1').update('blob '+data.length+'\0').update(data).digest('hex');assert.equal(actual,want,'archive differs: '+name);files++;bytes+=data.length;
  }
  function extras(directory){for(const e of fs.readdirSync(directory,{withFileTypes:true})){const file=path.join(directory,e.name);if(e.isDirectory())extras(file);else assert(expected.has(path.relative(root,file).split(path.sep).join('/')),'archive contains untracked bytes');}}extras(root);
  const tree=spawnSync('git',['-C',repo,'rev-parse',commit+'^{tree}'],{encoding:'utf8'});assert.equal(tree.status,0);
  return {commit,tree:tree.stdout.trim(),files,bytes};
}

const INSTRUMENT_FILES=Object.freeze(['r003f_campaign.cjs','r003f_campaign_plan.cjs','r003f_acquire.cjs',
  'r003f_variants.cjs','r003f_control_variants.cjs','r003f_metrics.py','r003f_campaign_measure.py',
  'r003f_campaign_aggregate.py','r003f_campaign_spread.py','r003f_raster_readback.cjs','r003f_hidden_core.py','r003f_hidden_png.py','r0040/png.cjs',
  'r0033_isolation.cjs','v1_net_guard.cjs','r003f/original-page-functions.cjs']);
function bindInstruments(repo,commit,instrumentRoot=__dirname,files=INSTRUMENT_FILES){
  const listed=spawnSync('git',['-C',repo,'ls-tree','-r','-z',commit,'--',...files.map(n=>'tools/qa/'+n)],{encoding:'utf8',maxBuffer:1000000});
  assert.equal(listed.status,0,'cannot resolve instrument tree');
  const blobs=new Map(listed.stdout.split('\0').filter(Boolean).map(row=>{const [head,name]=row.split('\t');return[name,head.split(' ')[2]];}));
  return Object.fromEntries(files.map(name=>{
    const bytes=fs.readFileSync(under(instrumentRoot,name));
    const blob=crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
    assert.equal(blob,blobs.get('tools/qa/'+name),'instrument differs from subject commit: '+name);
    return[name,digest(bytes)];
  }));
}

async function verifyPhase1Receipt({file,subject,instruments,python,repo,run=runChild}){
  file=path.resolve(file);const before=fs.readFileSync(file),phase1=JSON.parse(before);
  const lease=new CampaignLock(path.dirname(file));
  let temp;
  try{
    temp=fs.mkdtempSync(path.join(os.tmpdir(),'r003f-phase1-receipt-'));
    const verified=await run(python??'python',[path.join(__dirname,'r003f_campaign_aggregate.py'),
      '--output',path.dirname(file),'--verify-phase1-receipt',file,'--producer-lease',lease.owner.nonce],
      {cwd:repo,timeoutMs:900000,logPrefix:path.join(temp,'verify')});
    assert.equal(verified.exitCode,0,'current durable Phase 1 receipt verification failed; reduce Phase 1 and retain its failures');
    assert(before.equals(fs.readFileSync(file)),'Phase 1 receipt changed during verification');
    assert(phase1.phase1Ready===true,'Phase 1 causal gates are not ready; keep their failed/withheld rows');
    assert.equal(canonical(phase1.subject),canonical(subject),'Phase 1 subject differs');
    assert.equal(canonical(phase1.instruments),canonical(instruments),'Phase 1 instruments differ');
    return phase1;
  }finally{try{if(temp)fs.rmSync(temp,{recursive:true,force:true});}finally{lease.release();}}
}

async function reduceCampaign({output,repo,python,owner,sheets=false,run=runChild}){
  const stamp=Date.now()+'-'+crypto.randomBytes(8).toString('hex'),result={state:'INCONCLUSIVE'};
  // Sheets are a reducer input. Their manifest must exist in this invocation.
  if(sheets){
    const generated=await run(python??'python',[path.join(__dirname,'r003f_campaign_measure.py'),'--sheets',output],
      {cwd:repo,timeoutMs:600000,logPrefix:path.join(output,'sheets-'+stamp)});
    result.sheets={exitCode:generated.exitCode};
  }
  const aggregateFile=path.join(output,'aggregate-'+stamp+'.json');
  assert(!fs.existsSync(aggregateFile),'aggregate publication path already exists');
  const args=[path.join(__dirname,'r003f_campaign_aggregate.py'),'--output',output,'--out',aggregateFile];
  if(owner)args.push('--owner',path.resolve(owner));
  const logPrefix=path.join(output,'reduce-'+stamp);
  const reduced=await run(python??'python',args,{cwd:repo,timeoutMs:900000,logPrefix});
  result.reduction={...reduced,stdoutLog:path.basename(logPrefix)+'.stdout.log',stderrLog:path.basename(logPrefix)+'.stderr.log'};
  const stdout=logPrefix+'.stdout.log';
  if(fs.existsSync(stdout)&&fs.statSync(stdout).size<=65536){
    try{const diagnostic=JSON.parse(fs.readFileSync(stdout,'utf8'));result.reduction.diagnostic=diagnostic;
      if(diagnostic.state==='FAIL')result.state='FAIL';}catch{/* Raw bounded logs remain the evidence when no JSON terminal exists. */}
  }
  if(fs.existsSync(aggregateFile)){
    const bytes=fs.readFileSync(aggregateFile),aggregation=JSON.parse(bytes);
    atomic(path.join(output,'aggregate.json'),bytes);
    result.aggregation={path:path.basename(aggregateFile),sha256:digest(bytes),state:aggregation.state};
    const expected={PASS:0,FAIL:4,INCONCLUSIVE:2,NOT_RUN:2,OWNER:3}[aggregation.state];
    result.state=result.state==='FAIL'||aggregation.state==='FAIL'?'FAIL':reduced.exitCode===expected?aggregation.state:'INCONCLUSIVE';
  }
  if(sheets&&result.sheets.exitCode!==0&&result.state!=='FAIL')result.state='INCONCLUSIVE';
  return result;
}

async function main(argv=process.argv.slice(2)){
  const a=parseOptions(argv);if(a.help){console.log('R003F: --campaign phase1|p1 --list | --root <git-archive> --commit <40hex> --output <private-dir> [--diagnose] [--resume] [--cell <id>] [--engine <engine>] [--sheets]');return;}
  const plan=createPlan(a.campaign,{diagnose:!!a.diagnose});
  let jobs=plan.jobs;if(a.engine)jobs=jobs.filter(j=>j.engine===a.engine);if(a.cell){assert(jobs.some(j=>j.id===a.cell),'unknown cell');jobs=jobs.filter(j=>j.id===a.cell);}
  if(a.list){console.log(JSON.stringify({...plan,jobs},null,2));return;}
  assert(a.root&&a.output&&a.commit,'--root, --commit and --output are required');
  const repo=path.resolve(a['source-repo']??path.join(__dirname,'../..')),root=path.resolve(a.root),output=path.resolve(a.output);
  assert(!output.startsWith(repo+path.sep)&&!output.startsWith(root+path.sep),'private output must be outside repository and served archive');
  const subject=verifyArchive(repo,a.commit,root);
  const instruments=bindInstruments(repo,a.commit);
  const owner=a['owner-decisions']?JSON.parse(fs.readFileSync(a['owner-decisions'],'utf8')):null;
  if(owner){assert.equal(owner.schemaVersion,'r003f-owner-decisions-v1','owner receipt schema required');assert.equal(canonical(owner.subject),canonical(subject),'owner receipt is for another subject');assert(typeof owner.receipt==='string'&&owner.receipt.length>0&&/^\d{4}-\d\d-\d\d$/.test(owner.date),'dated owner receipt required');assert(Object.hasOwn(owner,'F_U'),'explicit optional F_U disposition required');for(const key of ['F_L','M_D'])assert(Number.isFinite(owner[key]),key+' must be finite');assert(owner.F_U===null||Number.isFinite(owner.F_U),'F_U must be finite or null');}
  if(a.campaign==='p1'&&!a.diagnose&&!a['reduce-only']){
    assert(a['phase1-receipt'],'P1 requires --phase1-receipt from the decisive baseline/causal campaign');
    await verifyPhase1Receipt({file:a['phase1-receipt'],subject,instruments,python:a.python,repo});
  }
  const binding={schemaVersion:1,campaign:a.campaign,diagnose:!!a.diagnose,subject,planSha256:digest(canonical(plan)),instruments};
  const lock=new CampaignLock(output,!!a.resume);
  try {
  const ledger=new RunLedger(output,binding,!!a.resume);
  atomic(path.join(output,'plan.json'),JSON.stringify(plan,null,2)+'\n');
  const summary=await executeJobs(a['reduce-only']?[]:jobs,ledger,async(job,attempt)=>{
    const dir=path.join(output,attempt);fs.mkdirSync(dir);const captures=path.join(dir,'captures');
    const cells=recipes(job);atomic(path.join(dir,'job.json'),JSON.stringify(job,null,2)+'\n');atomic(path.join(dir,'cells.json'),JSON.stringify(cells,null,2)+'\n');
    const args=[path.join(__dirname,'r003f_acquire.cjs'),'--root',root,'--out',captures,'--cells',path.join(dir,'cells.json'),'--engine',job.engine,'--dpr',String(job.dpr),'--timeout','150000','--raster',job.raster??'default','--attempt',attempt];
    if(a.playwright)args.push('--playwright',a.playwright);
    const processResult=await runChild(process.execPath,args,{cwd:repo,timeoutMs:Math.max(job.timeoutMs,cells.length*156000+30000),logPrefix:path.join(dir,'acquire')});
    const reportFile=path.join(dir,'measurement.json');
    const pyArgs=[path.join(__dirname,'r003f_campaign_measure.py'),'--job',path.join(dir,'job.json'),'--captures',captures,'--out',reportFile];
    const measured=await runChild(a.python??'python',pyArgs,{cwd:repo,timeoutMs:120000,logPrefix:path.join(dir,'measure')});
    let result=fs.existsSync(reportFile)?JSON.parse(fs.readFileSync(reportFile,'utf8')):{state:'NOT_RUN',rows:[],reason:'no durable measurement result'};
    const rowState=rowSummary(job.rowIds,result.rows??[]);if(result.state!=='FAIL'&&rowState.state==='FAIL')result={...result,state:'FAIL',reason:rowState.reason};
    else if(result.state==='PASS'&&rowState.state!=='PASS')result={...result,state:rowState.state,reason:rowState.reason};
    if(processResult.timedOut){result={...result,state:nestedFailure(result)?'FAIL':'NOT_RUN',reason:'acquisition process timed out; initial and partial captures retained'};}
    if(!job.expectedFailure&&processResult.exitCode!==0&&result.state==='PASS')result={...result,state:'NOT_RUN',reason:'acquisition did not complete'};
    if(measured.exitCode!==0&&result.state==='PASS')result={...result,state:'NOT_RUN',reason:'measurement process did not complete'};
    const artifacts=inventory(output,dir);
    return {...result,acquisition:processResult,measurement:measured,artifacts};
  },{diagnose:!!a.diagnose,resume:!!a.resume,continueAfterFailures:!!a['continue-after-failures'],forceCell:!!a.cell});
  // This reports the entire frozen plan, including cells not selected by --cell/--engine.
  const all=plan.jobs.map(j=>({id:j.id,rowIds:j.rowIds,...(ledger.current(j.id)??{state:'NOT_RUN',rows:[],reason:'not executed'})}));
  const report={...summary,state:combine(all),cells:all,subject,diagnose:!!a.diagnose,GF0:'NOT_ESTABLISHED_BY_COMMAND_EXIT',limitations:['No owner decision is inferred.','A complete acquisition does not imply a passing row.','WebKit is not Safari.']};
  atomic(path.join(output,'results.json'),JSON.stringify(report,null,2)+'\n');
  const reduction=await reduceCampaign({output,repo,python:a.python,owner:a['owner-decisions'],sheets:!!a.sheets});
  if(report.state==='FAIL')reduction.state='FAIL';
  Object.assign(report,reduction);
  atomic(path.join(output,'results.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify({campaign:a.campaign,state:report.state,cells:all.length,counts:all.reduce((o,c)=>(o[c.state]=(o[c.state]??0)+1,o),{})}));
  process.exitCode={PASS:0,FAIL:4,INCONCLUSIVE:2,NOT_RUN:2,OWNER:3}[report.state];
  } finally {lock.release();}
}
if(require.main===module)main().catch(error=>{console.error(error.message);process.exitCode=2;});
module.exports={RunLedger,CampaignLock,runChild,executeJobs,rowSummary,parseOptions,verifyArchive,bindInstruments,INSTRUMENT_FILES,hashFile,canonical,reduceCampaign,verifyPhase1Receipt,main};
