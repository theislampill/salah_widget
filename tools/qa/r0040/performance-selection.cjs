'use strict';
// Selects only the heaviest observed application-rAF callback metric in one
// complete planned stratum. Never a full-frame maximum or a P2 qualification.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {engines,planCells}=require('./campaign-plan.cjs');
const {METRIC_SHA256,summarizePerformance}=require('./performance.cjs');
const canonical=x=>JSON.stringify(x,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const equal=(a,b)=>canonical(a)===canonical(b);
const digest=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const MAX_RAW_BYTES=128*1024*1024;
function need(ok,code,message){if(!ok){const e=new Error(message);e.code=code;throw e;}}
function expectedResearchCensus({engineOrder,engine,presentation}={}){
  need(Array.isArray(engineOrder)&&engineOrder.length>0&&new Set(engineOrder).size===engineOrder.length&&engineOrder.every(e=>engines.includes(e))&&engineOrder.includes(engine),
    'PERFORMANCE_CENSUS_INPUT','a unique supported engine order containing the selected engine is required');
  need(['retained','physical','layered'].includes(presentation),'PERFORMANCE_CENSUS_INPUT','a planned presentation is required');
  const all=planCells({campaign:'research',engines:[...engineOrder]}),cells=all.filter(c=>c.engine===engine&&c.fixture.presentation===presentation);
  need(cells.length>0,'PERFORMANCE_CENSUS_INPUT','the selected research stratum is empty');
  // Campaign plan identity intentionally preserves plan/engine insertion order.
  return {engineOrder:[...engineOrder],engine,presentation,researchPlanSha256:hash(JSON.stringify(all)),cells};
}
function expectedInfo(expected,{empirical=true}={}){
  need(expected&&typeof expected==='object','PERFORMANCE_CENSUS_INPUT','externally supplied expected binding is required');
  const candidate=expected.candidate;
  need(candidate&&Object.keys(candidate).length===5&&['commit','tree'].every(k=>typeof candidate[k]==='string'&&/^[a-f0-9]{40}$/.test(candidate[k]))&&
    ['productSha256','authoredSha256','instrumentSha256'].every(k=>digest(candidate[k])),'PERFORMANCE_CENSUS_INPUT','exact five-field candidate core identity required');
  need(digest(expected.measurementConfigSha256)&&digest(expected.sourceSha256)&&expected.metricSha256===METRIC_SHA256,'PERFORMANCE_CENSUS_INPUT','measurement, candidate-source and current metric pins are required');
  if(empirical)need(digest(expected.configSha256)&&['source-control','native-page-observation'].includes(expected.evidenceScope),'PERFORMANCE_CENSUS_INPUT','baseline census config and explicit evidence scope required');
  return {...expected,candidate:{...candidate},...expectedResearchCensus(expected)};
}
function commonBinding(record,e,{empirical=true}={}){
  need(record&&equal(record.candidate,e.candidate)&&equal(record.engineOrder,e.engineOrder)&&record.engine===e.engine&&record.presentation===e.presentation&&
    record.measurementConfigSha256===e.measurementConfigSha256&&record.researchPlanSha256===e.researchPlanSha256&&record.metricSha256===METRIC_SHA256,
    'PERFORMANCE_CENSUS_BINDING','record does not match the externally bound candidate, measurement, ordered plan or metric');
  if(empirical)need(record.configSha256===e.configSha256&&record.evidenceScope===e.evidenceScope,'PERFORMANCE_CENSUS_BINDING','baseline config or evidence scope mismatch');
}
function readRaw(rawRoot,member){
  need(member&&typeof member.path==='string'&&member.path.length>0&&!path.posix.isAbsolute(member.path)&&!path.win32.isAbsolute(member.path)&&
    !member.path.includes('\\')&&!member.path.includes(':')&&!member.path.includes('\0')&&member.path.split('/').every(p=>p&&p!=='.'&&p!=='..'),
    'PERFORMANCE_CENSUS_PATH','raw member must be a safe relative POSIX path');
  need(digest(member.sha256),'PERFORMANCE_CENSUS_HASH','raw member SHA-256 is missing or invalid');
  let root;try{root=fs.realpathSync(rawRoot);need(fs.statSync(root).isDirectory(),'PERFORMANCE_CENSUS_PATH','raw root must be a directory');}
  catch(error){if(error.code==='PERFORMANCE_CENSUS_PATH')throw error;need(false,'PERFORMANCE_CENSUS_PATH','raw root is unavailable');}
  let filename=root;
  try{
    for(const part of member.path.split('/')){filename=path.join(filename,part);need(!fs.lstatSync(filename).isSymbolicLink(),'PERFORMANCE_CENSUS_PATH','symlink members are not admitted');}
    const stat=fs.lstatSync(filename);need(stat.isFile()&&stat.size>0&&stat.size<=MAX_RAW_BYTES,'PERFORMANCE_CENSUS_PATH','raw member must be a bounded nonempty regular file');
    const bytes=fs.readFileSync(filename);need(hash(bytes)===member.sha256,'PERFORMANCE_CENSUS_HASH','raw bytes changed from their original file pin');
    try{return JSON.parse(bytes.toString('utf8'));}catch{need(false,'PERFORMANCE_CENSUS_RAW','raw member is not valid JSON');}
  }catch(error){if(String(error.code).startsWith('PERFORMANCE_'))throw error;need(false,'PERFORMANCE_CENSUS_PATH','raw member is unavailable');}
}
function selectHeaviest({rawRoot,census,expected}={}){
  const e=expectedInfo(expected);need(typeof rawRoot==='string','PERFORMANCE_CENSUS_INPUT','raw root required');
  need(census?.schema==='r0040-performance-census-v1'&&Array.isArray(census.entries),'PERFORMANCE_CENSUS_INPUT','a versioned census with entries is required');
  commonBinding(census,e);
  const expectedIds=new Set(e.cells.map(c=>c.id)),entries=new Map(),paths=new Set();
  for(const row of census.entries){
    need(row&&expectedIds.has(row.cellId)&&row.status==='COMPLETE','PERFORMANCE_CENSUS_INCOMPLETE','every entry must be a complete planned cell in the selected stratum');
    need(!entries.has(row.cellId),'PERFORMANCE_CENSUS_DUPLICATE','a cell occurs more than once');
    need(row.raw&&typeof row.raw.path==='string'&&!paths.has(row.raw.path),'PERFORMANCE_CENSUS_DUPLICATE','every cell needs a distinct raw member');
    entries.set(row.cellId,row);paths.add(row.raw.path);
  }
  need(entries.size===expectedIds.size,'PERFORMANCE_CENSUS_INCOMPLETE','a planned base or applicable ablation cell is missing');
  const rankings=[],rawFiles=[],attempts=new Set();
  for(const cell of e.cells){
    const entry=entries.get(cell.id),raw=readRaw(rawRoot,entry.raw),b=raw.binding;
    need(digest(e.parameterSha256ByCell?.[cell.id]),'PERFORMANCE_CENSUS_INPUT','every planned cell needs an externally pinned parameter file');
    need(b&&typeof b.attemptId==='string'&&b.attemptId.length>0&&!attempts.has(b.attemptId),'PERFORMANCE_CENSUS_DUPLICATE','raw attempts must have distinct nonempty identities');
    attempts.add(b.attemptId);
    const expectedBinding={schema:'r0040-performance-binding-v1',candidate:e.candidate,configSha256:e.configSha256,measurementConfigSha256:e.measurementConfigSha256,
      planSha256:e.researchPlanSha256,researchPlanSha256:e.researchPlanSha256,cellId:cell.id,sourceCellId:cell.id,engine:e.engine,presentation:e.presentation,
      attemptId:b.attemptId,sourceSha256:e.sourceSha256,parameterSha256:e.parameterSha256ByCell[cell.id],fixtureSha256:hash(canonical(cell.fixture)),
      requestedRate:1,metricSha256:METRIC_SHA256,durationMs:cell.durationSeconds*1000};
    need(equal(b,expectedBinding),'PERFORMANCE_CENSUS_BINDING','raw identity/rate/source/parameters/fixture/duration do not match the planned census');
    need(raw.evidenceScope===e.evidenceScope&&raw.nativeQualified===false&&raw.humanQualified===false&&raw.ownerAccepted===false,'PERFORMANCE_CENSUS_BINDING','raw scope or qualification metadata is inconsistent');
    const summary=summarizePerformance(raw,{expectedBinding,interval:raw.interval}),stats=summary.perRafCallbackElapsedMs;
    need(summary.metricSha256===METRIC_SHA256&&equal(summary.binding,expectedBinding)&&stats&&Number.isSafeInteger(stats.count)&&stats.count>0&&
      ['sum','mean','p95','min','max'].every(k=>finite(stats[k])&&stats[k]>=0)&&stats.sum>0,'PERFORMANCE_CENSUS_RAW','raw observations did not produce a complete, bound callback metric');
    const pin={cellId:cell.id,path:entry.raw.path,sha256:entry.raw.sha256,attemptId:b.attemptId};rawFiles.push(pin);
    rankings.push({sourceCellId:cell.id,attemptId:b.attemptId,raw:{path:entry.raw.path,sha256:entry.raw.sha256},perRafCallbackElapsedMs:{...stats},
      callbackElapsedMs:{...summary.callbackElapsedMs},rafIntervalMs:{...summary.rafIntervalMs}});
  }
  rankings.sort((a,b)=>b.perRafCallbackElapsedMs.p95-a.perRafCallbackElapsedMs.p95||b.perRafCallbackElapsedMs.mean-a.perRafCallbackElapsedMs.mean||
    (a.sourceCellId<b.sourceCellId?-1:a.sourceCellId>b.sourceCellId?1:0));
  rawFiles.sort((a,b)=>a.cellId<b.cellId?-1:a.cellId>b.cellId?1:0);
  const result={schema:'r0040-performance-selection-v1',kind:'empirical-callback-census',status:'COMPLETE_SCOPED_METRIC_CENSUS',
    candidate:e.candidate,censusConfigSha256:e.configSha256,measurementConfigSha256:e.measurementConfigSha256,engineOrder:e.engineOrder,
    researchPlanSha256:e.researchPlanSha256,metricSha256:METRIC_SHA256,engine:e.engine,presentation:e.presentation,evidenceScope:e.evidenceScope,
    sourceSha256:e.sourceSha256,censusSha256:hash(canonical(census)),censusCount:e.cells.length,sourceCellId:rankings[0].sourceCellId,selected:rankings[0],rankings,rawFiles,
    heaviestFor:'summed-application-raf-callback-elapsed-ms-per-original-frame',fullFrameHeaviest:false,p2Qualified:false,nativeQualified:false,humanQualified:false,ownerAccepted:false};
  return {...result,selectionSha256:hash(canonical(result))};
}
function verifyPredeclaredDeclaration({declaration,expected}={}){
  const e=expectedInfo(expected,{empirical:false});
  need(declaration?.schema==='r0040-performance-predeclared-v1'&&declaration.kind==='predeclared-not-empirical','PERFORMANCE_PREDECLARED_INVALID','a separate versioned predeclared record is required');
  need(!Object.hasOwn(declaration,'configSha256')&&!Object.hasOwn(declaration,'censusConfigSha256'),'PERFORMANCE_PREDECLARED_INVALID','a predeclared file cannot bind its containing current config or masquerade as a census');
  commonBinding(declaration,e,{empirical:false});
  const cell=e.cells.find(c=>c.id===declaration.sourceCellId);
  need(cell&&typeof declaration.reason==='string'&&declaration.reason.trim().length>0,'PERFORMANCE_PREDECLARED_INVALID','a planned source cell and explicit rationale are required');
  need(['fullFrameHeaviest','p2Qualified','nativeQualified','humanQualified','ownerAccepted'].every(k=>declaration[k]===false),'PERFORMANCE_PREDECLARED_INVALID','predeclaration cannot claim empirical ranking or acceptance');
  return {schema:'r0040-performance-selection-v1',kind:'predeclared-not-empirical',candidate:e.candidate,measurementConfigSha256:e.measurementConfigSha256,
    engineOrder:e.engineOrder,researchPlanSha256:e.researchPlanSha256,metricSha256:METRIC_SHA256,engine:e.engine,presentation:e.presentation,
    sourceCellId:cell.id,reason:declaration.reason,semanticDeclarationSha256:hash(canonical(declaration)),fullFrameHeaviest:false,p2Qualified:false,
    nativeQualified:false,humanQualified:false,ownerAccepted:false};
}
module.exports={expectedResearchCensus,selectHeaviest,verifyPredeclaredDeclaration};
