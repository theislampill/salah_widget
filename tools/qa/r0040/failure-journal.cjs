'use strict';
// One monotone outcome per owned attempt. Expected control assessments and
// independently observed required failures are separate facts. A first required
// failure is published synchronously before clocks, cleanup or the controller.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const NAME='failure-journal.json',MAX_BYTES=4*1024*1024;
const STATUSES=new Set(['PASS','FAIL','NOT RUN','REVIEW REQUIRED']);
const canonical=value=>JSON.stringify(value,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?
  Object.fromEntries(Object.keys(v).sort().map(key=>[key,v[key]])):v);
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const copy=value=>JSON.parse(JSON.stringify(value));
const immutable=value=>{const result=copy(value);const freeze=v=>{if(v&&typeof v==='object'){
  for(const child of Object.values(v))freeze(child);Object.freeze(v);}};freeze(result);return result;};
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
// Compatibility boundary: these are exactly the published v1 acceptance rules.
// Do not require new event fields or a failed acceptance row of old receipts.
function validateLegacyFailure(failure){
  need(failure?.status==='FAIL'&&typeof failure.reason==='string'&&failure.reason.length>0&&typeof failure.scope==='string', 'observed FAIL required');
  need(failure.nativeQualified===false&&failure.humanQualified===false&&failure.ownerAccepted===false,'failure must retain unqualified evidence scope');
  need(Array.isArray(failure.rowResults)&&failure.rowResults.every(row=>row&&typeof row.row==='string'&&STATUSES.has(row.status)), 'failure rows required');
  need(failure.mutation?.killed!==true,'a killed negative control is not an observed failure');
}
function validateRows(rows){
  need(Array.isArray(rows)&&rows.every(row=>row&&typeof row.row==='string'&&STATUSES.has(row.status)),'failure rows required');
}
function validateAssessment(assessment){
  need(assessment&&STATUSES.has(assessment.status)&&typeof assessment.reason==='string'&&assessment.reason.length>0,'complete assessment required');
  validateRows(assessment.rowResults);
  need(assessment.mutation?.killed!==true||assessment.status==='PASS','a killed assessment must remain a successful control');
}
function validateEvent(event){
  need(event?.schema==='r0040-required-failure-v1'&&typeof event.reason==='string'&&event.reason.length>0,'typed required-failure event required');
  validateRows(event.rowResults);
  if(event.kind==='cell-assessment'){
    need(event.origin==='native-cell-assessment'&&event.phase==='assessment','assessment origin and phase required');
    validateAssessment(event.assessment);
    need(event.assessment.status==='FAIL'&&event.assessment.mutation?.killed!==true,'a killed or successful assessment is not a failure cause');
    need(event.reason===event.assessment.reason&&canonical(event.rowResults)===canonical(event.assessment.rowResults),'assessment event differs from its cause');
  }else if(event.kind==='isolation'){
    need(event.origin==='owned-isolation'&&['requestfinished','environment-finish','instrument-assessment'].includes(event.phase),'isolation origin and phase required');
    const observation=event.observation;
    const known=typeof observation?.error==='string'&&/^ISOLATION FAILURE\b/.test(observation.error)?observation.error:
      Number.isFinite(observation?.summary?.allowedExternal)&&observation.summary.allowedExternal>0?
        'ISOLATION FAILURE: non-loopback request escaped isolation':null;
    need(known!==null&&event.reason===known,'an observed isolation escape or qualifying error is required');
  }else if(event.kind==='cpu-instrument'){
    need(event.origin==='owned-cpu-instrument'&&['restore','release','restoration/release completion'].includes(event.phase),'CPU origin and phase required');
    const observation=event.observation;
    need(typeof observation?.error==='string'&&observation.error.length>0&&observation.receipt&&typeof observation.receipt==='object'
      &&!Array.isArray(observation.receipt),'CPU error and contemporaneous receipt required');
    if(event.phase==='restore')need(observation.receipt.restoration?.status==='FAILED','CPU restore phase requires its observed restoration failure');
    if(event.phase==='release')need(observation.receipt.release?.status==='FAILED','CPU release phase requires its observed release failure');
    // A bounded completion failure can precede the pending protocol operation's
    // final receipt. It does not require that pending operation to have settled.
    need(event.reason==='performance instrument CPU '+event.phase+' failed: '+observation.error,'CPU event differs from its observed error');
  }else refuse('unsupported required-failure origin');
}
function validateCurrentFailure(failure,event){
  need(failure?.status==='FAIL'&&typeof failure.reason==='string'&&failure.reason.length>0&&typeof failure.scope==='string','observed FAIL required');
  need(failure.nativeQualified===false&&failure.humanQualified===false&&failure.ownerAccepted===false,'failure must retain unqualified evidence scope');
  validateRows(failure.rowResults);validateEvent(event);
  if(event.kind==='cell-assessment')need(canonical(failure.assessment)===canonical(event.assessment),'assessment cause differs from the failure snapshot');
  // This exact relation binds the immutable cause to the publication snapshot.
  // Earlier successful negative-control metadata is deliberately not the cause.
  need(canonical(failure.requiredFailure)===canonical(event)&&failure.reason===event.reason&&canonical(failure.rowResults)===canonical(event.rowResults),
    'required-failure event differs from the failure projection');
}
function readFailureJournal(folder,request){
  const file=path.join(folder,NAME);if(!fs.existsSync(file))return null;
  let record;try{record=readJson(file);}catch(error){if(error.code==='FAILURE_JOURNAL')throw error;refuse('cannot read failure journal: '+error.message);}
  const {value,bytes}=record;
  const legacy=value?.schema==='r0040-observed-failure-v1';
  need(legacy?['cell-assessment','isolation'].includes(value.phase):value?.schema==='r0040-observed-failure-v2'&&value.phase===value.event?.kind,'unsupported failure journal');
  need(typeof value.observedAtUtc==='string'&&Number.isFinite(Date.parse(value.observedAtUtc)),'observation timestamp required');
  need(canonical(value.binding)===canonical(bindingFor(request)),'stale or mismatched request/cell/attempt/source identity');
  if(legacy)validateLegacyFailure(value.failure);
  else{validateCurrentFailure(value.failure,value.event);need(value.eventSha256===hash(canonical(value.event)),'failure event digest mismatch');}
  need(value.failure.cellId===request.cell.id&&value.failure.engine===request.cell.engine,'failure cell differs from its request');
  need(value.failureSha256===hash(canonical(value.failure)),'failure payload digest mismatch');
  return {...value.failure,failureJournal:{pathBase:'attempt',path:NAME,bytes:bytes.length,sha256:hash(bytes)},
    recoveredObservedAtUtc:value.observedAtUtc};
}
function publishFailure(folder,request,failure,event){
  const prior=readFailureJournal(folder,request);if(prior)return prior;
  validateCurrentFailure(failure,event);const binding=bindingFor(request);
  const record={schema:'r0040-observed-failure-v2',phase:event.kind,observedAtUtc:new Date().toISOString(),binding,
    event:copy(event),eventSha256:hash(canonical(event)),failure:copy(failure),failureSha256:hash(canonical(failure))};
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
  let state={status:report.status,reason:report.reason,rowResults:copy(report.rowResults||[])},failed=false,assessment=null,requiredFailure=null;
  for(const key of protectedKeys){delete report[key];Object.defineProperty(report,key,{enumerable:true,
    get:()=>key==='rowResults'?copy(state.rowResults):state[key]});}
  for(const key of ['assessment','requiredFailure']){delete report[key];Object.defineProperty(report,key,{enumerable:true,
    get:()=>{const value=key==='assessment'?assessment:requiredFailure;return value?copy(value):undefined;}});}
  const later=proposal=>{(report.laterOutcomes||=[]).push({status:proposal.status,reason:proposal.reason||null});return report;};
  function transition(proposal){
    need(proposal&&STATUSES.has(proposal.status)&&proposal.status!=='FAIL','FAIL requires a causal assessment or observed failure event');
    need(!Object.hasOwn(proposal,'assessment')&&!Object.hasOwn(proposal,'requiredFailure'),'causal snapshots are owned by their dedicated APIs');
    if(failed)return later(proposal);
    state={...state,...Object.fromEntries(protectedKeys.filter(key=>Object.hasOwn(proposal,key)).map(key=>[key,copy(proposal[key])]))};
    for(const [key,value] of Object.entries(proposal))if(!protectedKeys.includes(key))report[key]=copy(value);
    return report;
  }
  function recordFailure(cause){
    validateEvent(cause);
    if(failed){
      return later({status:'FAIL',reason:cause.reason});
    }
    requiredFailure=immutable(cause);state={status:'FAIL',reason:cause.reason,rowResults:copy(cause.rowResults)};
    // Latch before publication: a storage refusal cannot downgrade an already
    // observed in-memory failure. The controller still requires durable bytes.
    failed=true;
    try{
      const saved=publishFailure(attemptDir,request,copy(report),requiredFailure);
      state={status:'FAIL',reason:saved.reason,rowResults:saved.rowResults};report.failureJournal=saved.failureJournal;
      requiredFailure=saved.requiredFailure?immutable(saved.requiredFailure):null;
    }catch(error){report.failureJournalError={code:error.code||'FAILURE_JOURNAL_WRITE',message:error.message};throw error;}
    return report;
  }
  function recordAssessment(proposal){
    validateAssessment(proposal);assessment=immutable(proposal);
    if(Object.hasOwn(proposal,'mutation'))report.mutation=copy(proposal.mutation);
    if(proposal.status!=='FAIL')return transition(proposal);
    return recordFailure({schema:'r0040-required-failure-v1',kind:'cell-assessment',origin:'native-cell-assessment',phase:'assessment',
      reason:proposal.reason,rowResults:copy(proposal.rowResults),assessment:copy(proposal)});
  }
  function observeFailure(proposal){
    need(proposal&&['isolation','cpu-instrument'].includes(proposal.kind),'independent operational failure origin required');
    return recordFailure({schema:'r0040-required-failure-v1',kind:proposal.kind,
      origin:proposal.kind==='isolation'?'owned-isolation':'owned-cpu-instrument',phase:proposal.phase,
      reason:proposal.reason,rowResults:copy(proposal.rowResults),observation:copy(proposal.observation)});
  }
  return {transition,recordAssessment,observeFailure};
}
module.exports={canonical,bindingFor,readFailureJournal,readBoundRequest,createMonotoneOutcome};
