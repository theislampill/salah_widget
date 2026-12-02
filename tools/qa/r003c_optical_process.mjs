/** Process custody only. Optical/result admission remains the caller's job. */
import {spawn} from 'node:child_process';
import {mkdir,readFile,writeFile,rename,unlink} from 'node:fs/promises';
import {createHash,randomUUID} from 'node:crypto';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const helper=fileURLToPath(new URL('./r003c_process_owner.py',import.meta.url));
const schema='r003c-owned-process-result-v1';
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');

async function atomicJson(path,value){
  const temporary=path+'.tmp-'+randomUUID();
  try{await writeFile(temporary,JSON.stringify(value,null,2)+'\n',{flag:'wx',mode:0o600});await rename(temporary,path);}
  finally{await unlink(temporary).catch(error=>{if(error.code!=='ENOENT')throw error;});}
}

function errorText(error){return String(error?.message??error);}

export async function runOwnedProcess({argv,cwd,logPath,receiptPath,timeoutMs,signal,python='python'}){
  if(!Array.isArray(argv)||!argv.length||!argv[0]||argv.some(a=>typeof a!=='string'||a.includes('\0')))
    throw new TypeError('argv must contain executable and string arguments without NUL');
  if(!Number.isFinite(timeoutMs)||timeoutMs<=0)throw new TypeError('timeoutMs must be finite and positive');
  if(typeof python!=='string'||!python||python.includes('\0'))throw new TypeError('python must name an executable');
  if(signal&&(typeof signal.aborted!=='boolean'||typeof signal.addEventListener!=='function'||typeof signal.removeEventListener!=='function'))
    throw new TypeError('signal must be an AbortSignal');
  const directory=resolve(cwd),log=resolve(logPath),receipt=resolve(receiptPath),runId=randomUUID();
  if(log===receipt)throw new TypeError('logPath and receiptPath must differ');
  await mkdir(dirname(receipt),{recursive:true});await mkdir(dirname(log),{recursive:true});
  // A unique receipt is reserved before launch. An older invocation cannot be
  // overwritten or offered as the result of this one.
  await writeFile(receipt,JSON.stringify({schema,runId,phase:'reserved'})+'\n',{flag:'wx',mode:0o600});
  const request={schema:'r003c-owned-process-request-v1',runId,argv,cwd:directory,logPath:log,
    receiptPath:receipt,timeoutMs,terminateGraceMs:2000,cleanupTimeoutMs:5000};
  const bytes=JSON.stringify(request)+'\n',requestSha256=hash(bytes);
  const requestPath=join(dirname(receipt),'.process-request-'+runId+'.json');
  let child,ownerExit=null,ownerSignal=null,stderr='',launchError=null,forced=false,abortSent=false;
  let deadlineTimer,killTimer,abortTimer;
  const stopOwner=()=>{
    forced=true;
    try{child?.kill('SIGTERM');}catch(error){launchError??=error;}
    killTimer=setTimeout(()=>{try{child?.kill('SIGKILL');}catch(error){launchError??=error;}},2000);
  };
  const abort=()=>{
    if(abortSent)return;abortSent=true;
    if(child?.stdin&&!child.stdin.destroyed)child.stdin.write(JSON.stringify({action:'abort',runId})+'\n',()=>{});
    // The owner normally finishes within 2s grace + 5s verification. A lost
    // supervisor withholds cleanup credit instead of leaving this await open.
    abortTimer=setTimeout(stopOwner,12000);
  };
  let result;
  try{
    await writeFile(requestPath,bytes,{flag:'wx',mode:0o600});
    if(signal?.aborted){
      abortSent=true;
      result={schema,runId,requestSha256,phase:'finished',ownerKind:'not-started',exitCode:130,
        workerExitCode:null,signal:null,terminationReason:'aborted-before-launch',timedOut:false,
        interrupted:true,ok:false,errors:[],cleanup:{complete:true,errors:[],scope:'no worker was created'}};
    }else{
      child=spawn(python,[helper,'--request',requestPath,'--receipt',receipt,'--run-id',runId],{
        cwd:directory,stdio:['pipe','ignore','pipe'],detached:process.platform!=='win32',windowsHide:true});
      child.stdin.on('error',error=>{if(!['EPIPE','ERR_STREAM_DESTROYED'].includes(error.code))launchError??=error;});
      child.stderr.on('data',chunk=>{stderr=(stderr+chunk.toString()).slice(-8192);});
      signal?.addEventListener('abort',abort,{once:true});
      if(signal?.aborted)abort();
      deadlineTimer=setTimeout(stopOwner,timeoutMs+12000);
      await new Promise(resolveExit=>{
        child.once('error',error=>{launchError=error;});
        child.once('close',(code,terminatedBy)=>{ownerExit=code;ownerSignal=terminatedBy;resolveExit();});
      });
      try{
        const candidate=JSON.parse(await readFile(receipt,'utf8'));
        if(candidate.schema!==schema||candidate.runId!==runId||candidate.requestSha256!==requestSha256||candidate.phase!=='finished')
          throw Error('owner receipt is stale, mismatched or not terminal');
        if(typeof candidate.cleanup?.complete!=='boolean'||!Array.isArray(candidate.cleanup?.errors)||!Array.isArray(candidate.errors))
          throw Error('owner receipt lacks cleanup/error observations');
        result=candidate;
      }catch(error){
        result={schema,runId,requestSha256,phase:'finished',ownerKind:'unverified-supervisor',exitCode:125,
          workerExitCode:null,signal:ownerSignal,terminationReason:'owner-receipt-unavailable',timedOut:false,
          interrupted:abortSent,ok:false,errors:[{phase:'read-owner-receipt',message:errorText(error)}],
          cleanup:{complete:false,errors:[{phase:'supervisor',message:'No verified terminal ownership receipt'}]}};
      }
      if(launchError)result.errors.push({phase:'supervisor-launch',message:errorText(launchError)});
      if(forced||ownerSignal||ownerExit!==0&&ownerExit!==2){
        result.cleanup.complete=false;
        result.cleanup.errors.push({phase:'supervisor-terminal',message:'Supervisor ended outside its bounded terminal protocol',exitCode:ownerExit,signal:ownerSignal,forced});
      }
      if((abortSent||signal?.aborted)&&!result.interrupted){
        result.interrupted=true;result.terminationReason='parent-aborted';
      }
      if(result.interrupted)result.exitCode=130;
      else if(result.timedOut)result.exitCode=124;
      else if(result.errors.length||!result.cleanup.complete||result.cleanup.errors.length)result.exitCode=125;
      result.ok=result.exitCode===0&&result.cleanup.complete&&!result.cleanup.errors.length&&!result.errors.length&&!result.interrupted&&!result.timedOut;
      result.supervisor={exitCode:ownerExit,signal:ownerSignal,forced,stderr};
    }
  }catch(error){
    result={schema,runId,requestSha256,phase:'finished',ownerKind:'not-started',exitCode:125,
      workerExitCode:null,signal:null,terminationReason:'wrapper-error',timedOut:false,interrupted:abortSent,
      ok:false,errors:[{phase:'wrapper',message:errorText(error)}],
      cleanup:{complete:!child,errors:child?[{phase:'wrapper',message:'supervisor custody not verified'}]:[]}};
  }finally{
    clearTimeout(deadlineTimer);clearTimeout(abortTimer);clearTimeout(killTimer);
    signal?.removeEventListener('abort',abort);
    child?.stdin?.destroy();
    await unlink(requestPath).catch(error=>{if(error.code!=='ENOENT')result?.errors.push({phase:'request-delete',message:errorText(error)});});
  }
  if(result.errors.length){result.ok=false;if(result.exitCode===0)result.exitCode=125;}
  try{await writeFile(log,'',{flag:'wx'});}catch(error){if(error.code!=='EEXIST'){result.errors.push({phase:'log-create',message:errorText(error)});result.ok=false;result.exitCode=125;}}
  await atomicJson(receipt,result);
  return result;
}
