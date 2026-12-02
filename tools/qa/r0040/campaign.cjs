'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {spawn,spawnSync}=require('node:child_process');
const {engines,planCells}=require('./campaign-plan.cjs');
const {readFailureJournal,readBoundRequest}=require('./failure-journal.cjs');
const ROOT=path.resolve(__dirname,'../../..');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const atomic=(file,value)=>{const tmp=file+'.tmp-'+process.pid;fs.writeFileSync(tmp,JSON.stringify(value,null,2)+'\n');fs.renameSync(tmp,file);};
function parseArgs(argv) {
  const result={campaign:null,out:null,engines:[...engines],diagnose:false,resume:false,cell:null,config:null,list:false};
  const values=new Set(['campaign','out','engines','cell','config']);
  const flags=new Set(['diagnose','resume','list']);const used=new Set();
  for(let i=0;i<argv.length;i++){
    const item=argv[i],match=/^--([a-z-]+)(?:=(.*))?$/.exec(item);
    if(!match||used.has(match[1]))throw Error('invalid or duplicate option '+item);
    const [,key,equal]=match;used.add(key);
    if(flags.has(key)){if(equal!==undefined)throw Error('flag takes no value '+key);result[key]=true;continue;}
    if(!values.has(key))throw Error('unknown option '+key);
    const value=equal===undefined?argv[++i]:equal;
    if(!value||value.startsWith('--'))throw Error('missing value '+key);
    result[key]=key==='engines'?value.split(','):value;
  }
  if(!['instrument','phase1','research','performance'].includes(result.campaign))throw Error('campaign must be instrument, phase1, research or performance');
  if(!result.out&&!result.list)throw Error('--out is required');
  if(!result.engines.length||new Set(result.engines).size!==result.engines.length||result.engines.some(e=>!engines.includes(e)))throw Error('engines must name Playwright chromium, firefox, webkit once each');
  return result;
}
function sourceIdentity(config,root=ROOT) {
  const git=args=>{const p=spawnSync('git',args,{cwd:root,encoding:'utf8',timeout:15000});if(p.status!==0)throw Error('cannot bind Git source: '+p.stderr);return p.stdout.trim();};
  const commit=git(['rev-parse','HEAD']),tree=git(['rev-parse','HEAD^{tree}']);
  if(git(['diff','--name-only','HEAD']))throw Error('candidate sources are dirty; commit before native acquisition');
  if(git(['ls-files','--others','--exclude-standard','--','tools/qa/r0040','tests/r0040*']))throw Error('untracked instruments cannot enter a committed candidate');
  const paths=[];function walk(dir){for(const d of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){if(d.name==='__pycache__')continue;const p=path.join(dir,d.name);if(d.isDirectory())walk(p);else if(/\.(cjs|py|json)$/.test(d.name))paths.push(p);}}walk(path.join(root,'tools/qa/r0040'));
  paths.push(path.join(root,'tools/qa/r0041/iso.cjs'));
  const inventory=paths.map(p=>({path:path.relative(root,p).split(path.sep).join('/'),sha256:hash(fs.readFileSync(p))}));
  return {commit,tree,productSha256:hash(fs.readFileSync(path.join(root,'offline.html'))),
    authoredSha256:hash(fs.readFileSync(path.join(root,'src/native/index.html'))),
    instrumentSha256:hash(JSON.stringify(inventory)),configSha256:config?hash(fs.readFileSync(config)):null};
}
function adjudicateExpiry(packet) {
  const pending=reason=>({status:'NOT RUN',reason});
  if(packet?.clock!=='original-page-performance')return pending('one original page performance clock required');
  if(!packet.mediaVerified||!packet.pixelReviewComplete)return pending('verified native media and complete actual pixel review required');
  const rows=packet.frames;if(!Array.isArray(rows)||rows.length<3)return pending('missing expiry frames');
  const ids=new Set();for(let i=0;i<rows.length;i++){
    const r=rows[i];if(!Number.isSafeInteger(r.id)||ids.has(r.id)||!Number.isFinite(r.t)||typeof r.authority!=='boolean'||!Number.isSafeInteger(r.pixels)||r.pixels<0)return pending('missing or invalid actual pixel/authority observation');
    ids.add(r.id);if(i&&(r.id<=rows[i-1].id||r.t<=rows[i-1].t||r.t-rows[i-1].t>50))return pending('unqualified ordering or greater-than-50ms gap');
  }
  const claim=rows.findIndex(r=>r.id===packet.claimFrame);
  if(claim<1||!rows.slice(0,claim).some(r=>r.authority&&r.pixels>0))return pending('positive emitted-pixel control before claim required');
  const failures=rows.slice(claim).filter(r=>r.authority||r.pixels!==0);
  return {status:failures.length?'FAIL':'PASS',reason:failures.length?'after-expiry authority or pixels':'zero actual drawn pixels after the claim',violations:failures.map(r=>r.id)};
}
async function executeCell(cell,attemptDir,options,identity,dependencies={}) {
  const request={schema:'r0040-worker-request-v1',attemptId:options.attemptId||crypto.randomUUID(),cell,identity,planSha256:hash(JSON.stringify(planCells({...options,cell:null}))),config:options.config?JSON.parse(fs.readFileSync(options.config,'utf8')):null,
    configSource:options.config?{path:path.resolve(options.config),sha256:identity.configSha256}:null};
  atomic(path.join(attemptDir,'request.json'),request);
  const output=fs.openSync(path.join(attemptDir,'worker.log'),'wx');
  return await new Promise(resolve=>{
    const child=spawn(process.execPath,[dependencies.workerPath||path.join(__dirname,'campaign-native.cjs'),'--request',path.join(attemptDir,'request.json')],
      {cwd:ROOT,stdio:['ignore',output,output],detached:process.platform!=='win32',env:{...process.env,NODE_TEST_CONTEXT:''}});
    let interruption=null,finished=false;
    const kill=reason=>{if(finished)return;interruption=reason;if(process.platform==='win32')spawnSync('taskkill',['/PID',String(child.pid),'/T','/F'],{timeout:10000,windowsHide:true});else try{process.kill(-child.pid,'SIGKILL');}catch{}};
    const abort=()=>kill('operator interruption');
    const timer=setTimeout(()=>kill('owned cell timeout'),cell.budgetSeconds*1000+15000);
    options.signal?.addEventListener('abort',abort,{once:true});if(options.signal?.aborted)abort();
    const finish=(error,code)=>{if(finished)return;finished=true;clearTimeout(timer);options.signal?.removeEventListener('abort',abort);fs.closeSync(output);
      // A bound first failure is authoritative across every process-ending
      // route. No success is reconstructed from a journal or a stranded file.
      try{
        const failure=readFailureJournal(attemptDir,request);
        if(failure)return resolve({...failure,...(interruption?{interruption}:{}),workerExitCode:code??null,recoveredFrom:'failure-journal'});
      }catch(refusal){return resolve({status:'NOT RUN',reason:'failure journal refused: '+refusal.message,rowResults:[],scope:'instrument-refusal',
        nativeQualified:false,humanQualified:false,ownerAccepted:false});}
      if(error)return resolve({status:'NOT RUN',reason:'worker launch failed: '+error.message,rowResults:[],scope:'native-not-obtained'});
      const file=path.join(attemptDir,'terminal.json');
      if(interruption){
        return resolve({status:'NOT RUN',reason:interruption+'; required native observations were not completed',rowResults:[],scope:'native-not-obtained'});
      }
      if(!fs.existsSync(file))return resolve({status:'NOT RUN',reason:'worker crashed or interrupted without terminal result; exit '+code,rowResults:[],scope:'native-not-obtained'});
      try{const result=JSON.parse(fs.readFileSync(file));if(result.status==='FAIL')return resolve({status:'NOT RUN',reason:'terminal FAIL has no valid bound failure journal',rowResults:[],scope:'instrument-refusal'});
        if(code!==0&&result.status==='PASS')throw Error('nonzero worker exit conflicts with PASS');resolve(result);}
      catch(e){resolve({status:'FAIL',reason:'invalid terminal: '+e.message,rowResults:[],scope:'instrument'});}
    };
    child.once('error',e=>finish(e));child.once('close',code=>finish(null,code));
  });
}
async function runCampaign(options,dependencies={}) {
  const planned=planCells(options),identity=dependencies.identity||sourceIdentity(options.config);
  const planHash=hash(JSON.stringify(planCells({...options,cell:null})));
  const out=path.resolve(options.out),file=path.join(out,'report.json');let report;
  if(options.resume){
    report=JSON.parse(fs.readFileSync(file,'utf8'));
    if(report.schema!=='r0040-campaign-v1'||JSON.stringify(report.identity)!==JSON.stringify(identity)||report.planSha256!==planHash||report.campaign!==options.campaign||report.diagnose!==options.diagnose)throw Error('resume source/config/plan identity mismatch');
    const expected=planCells({...options,cell:null});
    if(!Array.isArray(report.cells)||report.cells.length!==expected.length||report.cells.some((c,i)=>
      Object.keys(expected[i]).some(k=>JSON.stringify(c[k])!==JSON.stringify(expected[i][k]))))throw Error('resume differs from immutable plan');
    for(const c of report.cells){
      if(!Array.isArray(c.attempts)||c.attempts.some((a,i)=>a.number!==i+1||a.folder!==c.id+'/attempt-'+String(i+1).padStart(3,'0')||!['PASS','FAIL','NOT RUN','REVIEW REQUIRED'].includes(a.status)))throw Error('invalid retained attempt history');
      if(c.status!==(c.attempts.at(-1)?.status||'NOT RUN'))throw Error('current status differs from retained attempt history');
      // Recover the immutable first failure even when the controller had
      // already recorded a downgraded terminal. Earlier attempts remain visible.
      for(const a of c.attempts){
        const folder=path.join(out,a.folder);if(!fs.existsSync(path.join(folder,'failure-journal.json')))continue;
        const plannedCell=expected.find(row=>row.id===c.id);
        const request=readBoundRequest(folder,{cell:plannedCell,identity,planSha256:planHash,attemptId:a.attemptId});
        const recovered=readFailureJournal(folder,request);
        if(recovered&&a.status!=='FAIL')Object.assign(a,recovered,{recoveredUtc:new Date().toISOString()});
        if(recovered)atomic(path.join(folder,'attempt.json'),a);
      }
      c.status=c.attempts.at(-1)?.status||'NOT RUN';
    }
    report.historicalFailures=report.cells.flatMap(c=>c.attempts.filter(a=>a.status==='FAIL').map(a=>({cellId:c.id,attempt:a.number,folder:a.folder,reason:a.reason||null})));
    report.status=report.cells.some(c=>c.status==='FAIL')?'FAIL':report.cells.every(c=>c.status==='PASS')?'PASS':report.cells.some(c=>c.status==='REVIEW REQUIRED')?'REVIEW REQUIRED':'NOT RUN';
    atomic(file,report);
  }else{
    fs.mkdirSync(out,{recursive:false});
    report={schema:'r0040-campaign-v1',campaign:options.campaign,diagnose:options.diagnose,identity,planSha256:planHash,
      nativeQualified:false,humanQualified:false,ownerAccepted:false,status:'NOT RUN',historicalFailures:[],interrupted:false,
      cells:planCells({...options,cell:null}).map(c=>({...c,status:'NOT RUN',attempts:[]}))};
    atomic(file,report);
  }
  const execute=dependencies.execute||executeCell;
  for(const cell of planned){
    if(options.signal?.aborted){report.interrupted=true;atomic(file,report);break;}
    const row=report.cells.find(c=>c.id===cell.id);if(!row)throw Error('resume cell missing from immutable plan');
    if(options.resume&&!options.cell&&row.status==='PASS')continue;
    const number=row.attempts.length+1,relative=cell.id+'/attempt-'+String(number).padStart(3,'0');
    const folder=path.join(out,relative);fs.mkdirSync(path.dirname(folder),{recursive:true});fs.mkdirSync(folder,{recursive:false});
    const attempt={number,attemptId:crypto.randomUUID(),status:'NOT RUN',reason:'attempt started; no terminal evidence yet',folder:relative,startedUtc:new Date().toISOString()};
    row.attempts.push(attempt);row.status='NOT RUN';atomic(file,report);
    let result;
    try{result=await execute(cell,folder,{...options,attemptId:attempt.attemptId},identity);}
    catch(e){result={status:e.code==='CELL_TIMEOUT'?'NOT RUN':'FAIL',reason:e.message,rowResults:[],scope:'instrument'};}
    if(!result||!['PASS','FAIL','NOT RUN','REVIEW REQUIRED'].includes(result.status)||typeof result.scope!=='string'||!Array.isArray(result.rowResults))
      result={status:'FAIL',reason:'incomplete terminal worker result',rowResults:[],scope:'instrument'};
    Object.assign(attempt,result,{endedUtc:new Date().toISOString()});row.status=attempt.status;
    report.interrupted=!!options.signal?.aborted;
    report.historicalFailures=report.cells.flatMap(c=>c.attempts.filter(a=>a.status==='FAIL').map(a=>({cellId:c.id,attempt:a.number,folder:a.folder,reason:a.reason||null})));
    report.status=report.cells.some(c=>c.status==='FAIL')?'FAIL':report.cells.every(c=>c.status==='PASS')?'PASS':report.cells.some(c=>c.status==='REVIEW REQUIRED')?'REVIEW REQUIRED':'NOT RUN';
    atomic(path.join(folder,'attempt.json'),attempt);atomic(file,report);
    if(report.interrupted||(!options.diagnose&&(attempt.status==='FAIL'||attempt.status==='NOT RUN')))break;
  }
  return report;
}
if(require.main===module)(async()=>{
  const options=parseArgs(process.argv.slice(2));
  if(options.list){process.stdout.write(JSON.stringify({schema:'r0040-cells-v1',cells:planCells(options)},null,2)+'\n');return;}
  const config=options.config?JSON.parse(fs.readFileSync(options.config,'utf8')):null;
  if(!config?.reservationFile)throw Error('config.reservationFile must name the shared native-campaign reservation');
  const lock=path.resolve(config.reservationFile);fs.mkdirSync(path.dirname(lock),{recursive:true});
  const fd=fs.openSync(lock,'wx');fs.writeFileSync(fd,JSON.stringify({owner:'R0040',pid:process.pid,startedUtc:new Date().toISOString()})+'\n');fs.closeSync(fd);
  const abort=new AbortController(),interrupt=()=>abort.abort();process.on('SIGINT',interrupt);process.on('SIGTERM',interrupt);
  try{const report=await runCampaign({...options,signal:abort.signal});process.stdout.write(JSON.stringify({campaign:report.campaign,status:report.status,interrupted:report.interrupted,historicalFailures:report.historicalFailures,cells:report.cells.map(c=>({id:c.id,status:c.status})),nativeQualified:false,humanQualified:false},null,2)+'\n');process.exitCode=report.status==='PASS'?0:2;}
  finally{process.removeListener('SIGINT',interrupt);process.removeListener('SIGTERM',interrupt);fs.unlinkSync(lock);}
})().catch(e=>{process.stderr.write('R0040 campaign: '+e.message+'\n');process.exitCode=2;});
module.exports={parseArgs,planCells,sourceIdentity,adjudicateExpiry,runCampaign,executeCell};
