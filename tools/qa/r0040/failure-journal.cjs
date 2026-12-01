'use strict';
// One monotone outcome per owned attempt. An observed FAIL is published
// synchronously before control returns to clocks, cleanup or the controller.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const NAME='failure-journal.json',MAX_BYTES=4*1024*1024;
const STATUSES=new Set(['PASS','FAIL','NOT RUN','REVIEW REQUIRED']);
const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const copy=value=>JSON.parse(JSON.stringify(value));
function refuse(reason){const error=Error('FAILURE_JOURNAL: '+reason);error.code='FAILURE_JOURNAL';throw error;}
function need(ok,reason){if(!ok)refuse(reason);}
function bindingFor(request){
  need(request?.schema==='r0040-worker-request-v1'&&typeof request.cell?.id==='string'&&typeof request.cell?.engine==='string','complete worker request required');
  need(typeof request.attemptId==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(request.attemptId),'unique attempt ID required');
  need(/^[0-9a-f]{64}$/.test(request.planSha256||'')&&request.identity&&typeof request.identity==='object','plan and source identity required');
  return {requestSha256:hash(canonical(request)),attemptId:request.attemptId,cellId:request.cell.id,
    engine:request.cell.engine,identity:copy(request.identity),planSha256:request.planSha256};
}
function readJson(file){
  const stat=fs.lstatSync(file);need(stat.isFile()&&!stat.isSymbolicLink()&&stat.size>0&&stat.size<=MAX_BYTES,'bounded regular record required');
  const bytes=fs.readFileSync(file);let value;try{value=JSON.parse(bytes);}catch{refuse('malformed JSON');}
  return {value,bytes};
}
function validateFailure(failure){
  need(failure?.status==='FAIL'&&typeof failure.reason==='string'&&failure.reason.length>0&&typeof failure.scope==='string', 'observed FAIL required');
  need(failure.nativeQualified===false&&failure.humanQualified===false&&failure.ownerAccepted===false,'failure must retain unqualified evidence scope');
  need(Array.isArray(failure.rowResults)&&failure.rowResults.every(row=>row&&typeof row.row==='string'&&STATUSES.has(row.status)), 'failure rows required');
  need(failure.mutation?.killed!==true,'a killed negative control is not an observed failure');
}
function readFailureJournal(folder,request){
  const file=path.join(folder,NAME);if(!fs.existsSync(file))return null;
  let record;try{record=readJson(file);}catch(error){if(error.code==='FAILURE_JOURNAL')throw error;refuse('cannot read failure journal: '+error.message);}
  const {value,bytes}=record;
  need(value?.schema==='r0040-observed-failure-v1'&&['cell-assessment','isolation'].includes(value.phase),'unsupported failure journal');
  need(typeof value.observedAtUtc==='string'&&Number.isFinite(Date.parse(value.observedAtUtc)),'observation timestamp required');
  need(canonical(value.binding)===canonical(bindingFor(request)),'stale or mismatched request/cell/attempt/source identity');
  validateFailure(value.failure);
  need(value.failure.cellId===request.cell.id&&value.failure.engine===request.cell.engine,'failure cell differs from its request');
  need(value.failureSha256===hash(canonical(value.failure)),'failure payload digest mismatch');
  return {...value.failure,failureJournal:{pathBase:'attempt',path:NAME,bytes:bytes.length,sha256:hash(bytes)},
    recoveredObservedAtUtc:value.observedAtUtc};
}
function publishFailure(folder,request,failure,phase){
  const prior=readFailureJournal(folder,request);if(prior)return prior;
  validateFailure(failure);const binding=bindingFor(request);
  need(['cell-assessment','isolation'].includes(phase),'observed failure phase required');
  const record={schema:'r0040-observed-failure-v1',phase,observedAtUtc:new Date().toISOString(),binding,
    failure:copy(failure),failureSha256:hash(canonical(failure))};
  const bytes=Buffer.from(JSON.stringify(record,null,2)+'\n');need(bytes.length<=MAX_BYTES,'failure journal exceeds bound');
  const target=path.join(folder,NAME),temporary=target+'.tmp-'+crypto.randomUUID();
  let fd;
  try{
    fd=fs.openSync(temporary,'wx',0o600);fs.writeFileSync(fd,bytes);fs.fsyncSync(fd);fs.closeSync(fd);fd=undefined;
    // The controller exclusively creates this attempt directory. Never replace
    // an existing first failure, even if a caller tries to reuse the attempt.
    if(fs.existsSync(target)){fs.unlinkSync(temporary);return readFailureJournal(folder,request);}
    fs.renameSync(temporary,target);
  }finally{if(fd!==undefined)fs.closeSync(fd);if(fs.existsSync(temporary))fs.unlinkSync(temporary);}
  return {...failure,failureJournal:{pathBase:'attempt',path:NAME,bytes:bytes.length,sha256:hash(bytes)}};
}
function readBoundRequest(folder,{cell,identity,planSha256,attemptId}){
  const request=readJson(path.join(folder,'request.json')).value;
  need(request.attemptId===attemptId&&canonical(request.cell)===canonical(cell)&&canonical(request.identity)===canonical(identity)
    &&request.planSha256===planSha256,'retained request differs from its campaign attempt');
  bindingFor(request);return request;
}
function createMonotoneOutcome(report,{request,attemptDir}){
  const protectedKeys=['status','reason','rowResults'];
  let state={status:report.status,reason:report.reason,rowResults:copy(report.rowResults||[])},failed=false;
  for(const key of protectedKeys){delete report[key];Object.defineProperty(report,key,{enumerable:true,
    get:()=>key==='rowResults'?copy(state.rowResults):state[key]});}
  function transition(proposal,phase){
    need(proposal&&STATUSES.has(proposal.status),'valid outcome transition required');
    if(failed){
      (report.laterOutcomes||=[]).push({status:proposal.status,reason:proposal.reason||null});
      return report;
    }
    const next={...state,...Object.fromEntries(protectedKeys.filter(key=>Object.hasOwn(proposal,key)).map(key=>[key,copy(proposal[key])]))};
    for(const [key,value] of Object.entries(proposal))if(!protectedKeys.includes(key))report[key]=value;
    state=next;
    if(next.status==='FAIL'){
      // Latch before durable publication too: even a storage refusal cannot
      // turn an already observed in-memory FAIL into NOT RUN in a later catch.
      failed=true;
      try{
        const saved=publishFailure(attemptDir,request,copy(report),phase);
        state={status:'FAIL',reason:saved.reason,rowResults:saved.rowResults};report.failureJournal=saved.failureJournal;
      }catch(error){report.failureJournalError={code:error.code||'FAILURE_JOURNAL_WRITE',message:error.message};throw error;}
    }
    return report;
  }
  return {transition};
}
module.exports={canonical,bindingFor,readFailureJournal,readBoundRequest,createMonotoneOutcome};
