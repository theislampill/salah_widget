'use strict';
// Custody/status source controls: real files, SHA-256 and Ed25519; explicitly
// synthetic media-reader adapter. No FFmpeg, browser, human or owner evidence.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const path=require('node:path'),os=require('node:os'),crypto=require('node:crypto'),Module=require('node:module');
const sourceFile=path.resolve(__dirname,'../tools/qa/r0040/research-pack.cjs');
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=p=>JSON.parse(fs.readFileSync(p,'utf8'));
const write=(p,v)=>{fs.mkdirSync(path.dirname(p),{recursive:true});fs.writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const pin=(root,name)=>({path:name,bytes:fs.statSync(path.join(root,name)).size,sha256:digest(fs.readFileSync(path.join(root,name)))});
function load(source=fs.readFileSync(sourceFile,'utf8')){
  const m=new Module(sourceFile,module);m.filename=sourceFile;const realRequire=Module.createRequire(sourceFile);let decoderCalls=0;
  m.require=id=>id==='./display-acquisition.cjs'?{verifyLosslessCapture:async({folder})=>{decoderCalls++;return read(path.join(folder,'../verification.json'));}}:realRequire(id);
  m._compile(source,sourceFile);return {api:m.exports,decoderCalls:()=>decoderCalls};
}
function mutant(from,to){const source=fs.readFileSync(sourceFile,'utf8');assert.equal(source.split(from).length,2,'one exact seeded-defect target');return load(source.replace(from,to)).api;}
function fixture(t,{declared=true,idForm=false}={}){
  const work=fs.mkdtempSync(path.join(os.tmpdir(),'r0040-custody-control-'));t.after(()=>fs.rmSync(work,{recursive:true,force:true}));
  const root=path.join(work,'evidence');fs.mkdirSync(root);const loaded=load(),api=loaded.api;
  const keys=crypto.generateKeyPairSync('ed25519'),privateKeyPath=path.join(work,'control-private.pem');
  fs.writeFileSync(privateKeyPath,keys.privateKey.export({type:'pkcs8',format:'pem'}),{mode:0o600});
  fs.writeFileSync(path.join(root,'source.txt'),'synthetic custody source; no product/native claim\n');
  fs.writeFileSync(path.join(root,'protocol.md'),'PROPOSED synthetic source-control protocol\n');
  for(const name of ['answers','pairs','sessions'])fs.writeFileSync(path.join(root,name+'.csv'),'anonymous_id,trial_id\n');
  const sourceSha256=pin(root,'source.txt').sha256,candidate={commit:'a'.repeat(40),tree:'b'.repeat(40),productSha256:sourceSha256,authoredSha256:sourceSha256,instrumentSha256:'c'.repeat(64)};
  const expectedCells=[];
  for(const engine of ['chromium','firefox','webkit']){
    const id=engine+'-moonless-dry--retained',name='parameters/'+id+'.json';
    write(path.join(root,name),{schema:'r0040-cell-parameters-v1',cellId:id,sourceSha256,values:{condition:'dry',amount:0,intervalSeconds:900}});
    expectedCells.push({id,engine,block:'moonless',condition:'dry',presentation:'retained',sourceSha256,parameterSha256:pin(root,name).sha256,sceneSignature:'d'.repeat(64),noRainCellId:id});
  }
  const design={schema:'r0040-research-design-v1',studyId:'custody-source-controls',candidate,planSha256:digest(api.canonicalJson(expectedCells)),engines:['chromium','firefox','webkit'],blocks:['moonless'],expectedCells};
  write(path.join(root,'design.json'),design);
  write(path.join(root,'protocol.json'),{schema:'r0040-prospective-protocol-v1',studyId:design.studyId,status:'PROPOSED',document:pin(root,'protocol.md'),
    answerSheets:['answers','pairs','sessions'].map(n=>pin(root,n+'.csv')),commitments:{population:'1'.repeat(64),devices:'2'.repeat(64),randomisation:'3'.repeat(64),thresholds:'4'.repeat(64),exclusions:'5'.repeat(64)},exposureTimes:[]});
  const designSha256=pin(root,'design.json').sha256,protocolSha256=pin(root,'protocol.json').sha256;
  const pins={schema:'r0040-research-media-pins-v1',designSha256,protocolSha256,entries:[]};
  const report={schema:'r0040-campaign-v1',campaign:'research',diagnose:false,status:'PASS',identity:{...candidate,configSha256:'e'.repeat(64)},planSha256:design.planSha256,nativeQualified:false,humanQualified:false,ownerAccepted:false,cells:[]};
  for(const cell of expectedCells){
    const folder=cell.id+'/attempt-001',capture=folder+'/capture';fs.mkdirSync(path.join(root,capture),{recursive:true});
    fs.writeFileSync(path.join(root,capture,'window.nut'),'explicit synthetic placeholder; no decoder executed\n');
    write(path.join(root,capture,'raw-seal.json'),{schema:'salah-r0040-raw-seal/1',evidenceScope:'synthetic-control'});
    const metadata={...cell,cellId:cell.id,designSha256,protocolSha256};delete metadata.id;
    write(path.join(root,capture,'result.json'),{schema:'salah-r0040-display-capture/1',evidenceScope:'synthetic-control',metadata});
    write(path.join(root,capture,'manifest.json'),{schema:'salah-r0040-lossless-manifest/1',evidenceScope:'synthetic-control',files:Object.fromEntries(['window.nut','raw-seal.json','result.json'].map(name=>{
      const p=pin(root,capture+'/'+name);return [name,{bytes:p.bytes,sha256:p.sha256}];}))});
    write(path.join(root,folder,'verification.json'),{schema:'salah-r0040-lossless-verification/1',verdict:'PASS_SYNTHETIC_CONTROL',nativeQualified:false,humanQualified:false,evidenceScope:'synthetic-control',cadence:{eligible:true},frameCount:182});
    const rowResults=['R40-L1','R40-H1'].map(row=>({[idForm?'id':'row']:row,status:'PASS',reason:'source control only'}));
    const terminal={status:'PASS',reason:'Source control only',scope:'synthetic-control',rowResults};
    const attempt={number:1,folder,startedUtc:'2026-12-01T01:00:00Z',endedUtc:'2026-12-01T01:00:04Z',...terminal};
    write(path.join(root,folder,'attempt.json'),attempt);write(path.join(root,folder,'terminal.json'),terminal);
    report.cells.push({id:cell.id,engine:cell.engine,type:'research',...(declared?{acceptanceRows:['R40-L1','R40-H1']}:{}),status:'PASS',attempts:[attempt]});
    pins.entries.push({cellId:cell.id,attempt:1,manifest:pin(root,capture+'/manifest.json'),verification:pin(root,folder+'/verification.json'),parameters:pin(root,'parameters/'+cell.id+'.json'),source:pin(root,'source.txt')});
  }
  write(path.join(root,'report.json'),report);write(path.join(root,'media-pins.json'),pins);
  return {work,root,api,keys,privateKeyPath,report,pins,decoderCalls:loaded.decoderCalls};
}
function options(f,out='pack.json'){
  return {root:f.root,privateKeyPath:f.privateKeyPath,out,...Object.fromEntries([['report','Report'],['design','Design'],['protocol','Protocol'],['mediaPins','MediaPins']].flatMap(([role,title])=>{
    const name=role==='mediaPins'?'media-pins.json':role+'.json';return [[role+'Path',name],['expected'+title+'Sha256',pin(f.root,name).sha256]];}))};
}
function trusted(f,out='pack.json'){
  const publicBytes=f.keys.publicKey.export({type:'spki',format:'der'});return {...options(f,out),manifestPath:out,expectedPublicKeyFingerprint:digest(publicBytes)};
}
function persist(f,cell=f.report.cells[0],index=cell.attempts.length-1,{terminal=true}={}){
  const attempt=cell.attempts[index];write(path.join(f.root,attempt.folder,'attempt.json'),attempt);
  if(terminal)write(path.join(f.root,attempt.folder,'terminal.json'),{status:attempt.status,scope:attempt.scope,reason:attempt.reason,
    ...(Object.hasOwn(attempt,'rowResults')?{rowResults:attempt.rowResults}:{}),...(attempt.acquisitionStatus?{acquisitionStatus:attempt.acquisitionStatus}:{})});
  write(path.join(f.root,'report.json'),f.report);
}
function history(f,settings={}){
  const {status='FAIL',terminal=true,ended=true}=settings,rowResults=Object.hasOwn(settings,'rowResults')?settings.rowResults:[];
  const cell=f.report.cells[0],current=cell.attempts[0],old=current.folder,next=cell.id+'/attempt-002';
  fs.renameSync(path.join(f.root,old),path.join(f.root,next));current.number=2;current.folder=next;
  const prior={number:1,folder:old,startedUtc:'2026-12-01T00:00:00Z',...(ended?{endedUtc:'2026-12-01T00:00:04Z'}:{}),status,scope:'synthetic-control',reason:'retained source-control history',...(rowResults===undefined?{}:{rowResults})};
  cell.attempts.unshift(prior);persist(f,cell,0,{terminal});persist(f,cell,1);
  fs.writeFileSync(path.join(f.root,old,'history.log'),'original history must remain in the inventory\n');
  const entry=f.pins.entries[0];entry.attempt=2;for(const role of ['manifest','verification'])entry[role].path=entry[role].path.replace(old+'/',next+'/');
  write(path.join(f.root,'media-pins.json'),f.pins);return prior;
}
async function sealed(f,out='pack.json',api=f.api){const r=await api.sealResearchPack(options(f,out));assert.equal(r.status,'SEALED_CUSTODY');return r;}
function resign(f,envelope,out='pack.json'){
  envelope.signature=crypto.sign(null,Buffer.from('r0040-research-pack-v1\0'+f.api.canonicalJson(envelope.manifest)),f.keys.privateKey).toString('base64');
  assert.ok(crypto.verify(null,Buffer.from('r0040-research-pack-v1\0'+f.api.canonicalJson(envelope.manifest)),f.keys.publicKey,Buffer.from(envelope.signature,'base64')));
  write(path.join(f.root,out),envelope);
}
async function legacyEnvelope(f,out='pack.json'){
  await sealed(f,out);const envelope=read(path.join(f.root,out)),m=envelope.manifest;
  // Explicit published80ade995 layout, independently of the reader's projection.
  const pick=(value,names)=>Object.fromEntries(names.map(name=>{assert.ok(Object.hasOwn(value,name));return [name,value[name]];}));
  envelope.manifest=pick(m,['schema','studyId','scope','inputs','candidate','planSha256','campaignStatus','cells','attempts',
    'retainedFailureCount','retainedUnrunCount','adoption','ownerKeyFingerprint','studyAdmission','nativeQualified','humanQualified','ownerAccepted','files']);
  envelope.manifest.cells=m.cells.map(cell=>pick(cell,['id','engine','block','condition','presentation','status','selectedAttempt','evidenceScope',
    'source','parameters','sceneSignature','noRainCellId','mediaManifest','verification','frameCount','verifiedReceiptCanonicalSha256']));
  envelope.manifest.attempts=m.attempts.map(attempt=>pick(attempt,['cellId','number','folder','status','scope','completed','recordSha256','reportRecordSha256']));
  resign(f,envelope,out);return envelope;
}
function signedStaleRows(f,status){
  const cell=f.report.cells[0],attempt=cell.attempts[0];attempt.rowResults[0].status=status;attempt.acquisitionStatus='complete';persist(f);
  const envelope=read(path.join(f.root,'pack.json')),m=envelope.manifest;m.inputs.report=pin(f.root,'report.json');
  m.files=m.files.map(p=>pin(f.root,p.path));
  const record=m.attempts.find(a=>a.cellId===cell.id&&a.number===attempt.number);record.recordSha256=pin(f.root,attempt.folder+'/attempt.json').sha256;record.reportRecordSha256=digest(f.api.canonicalJson(attempt));
  const normalized=attempt.rowResults.map(row=>{const result={...row,row:row.row??row.id};delete result.id;return result;});
  if(record.rowResults)record.rowResults=normalized;if(m.cells[0].rowResults)m.cells[0].rowResults=normalized;
  resign(f,envelope);
}
test('root envelope binds its path, real signature and rows without claiming native or human acceptance',async t=>{
  const f=fixture(t),r=await sealed(f),v=await f.api.verifyResearchPack(trusted(f));const m=read(path.join(f.root,'pack.json')).manifest;
  assert.equal(v.status,'VERIFIED_CUSTODY');assert.equal(m.envelopePath,'pack.json');assert.equal(m.cells[0].rowResults[0].status,'PASS');
  assert.equal(m.attempts[0].rowResults[0].row,'R40-L1');assert.equal(r.nativeQualified,false);assert.equal(r.humanQualified,false);assert.equal(r.ownerAccepted,false);assert.equal(r.studyAdmission.admitted,false);
});
test('matching terminal/attempt FAIL or NOT RUN rows cannot hide beneath current aggregate PASS',async t=>{
  for(const status of ['FAIL','NOT RUN']){const f=fixture(t);f.report.cells[0].attempts[0].rowResults[0].status=status;persist(f);
    await assert.rejects(f.api.sealResearchPack(options(f)),{code:'ROW_RESULTS_AGGREGATE'});assert.equal(f.decoderCalls(),0);}
});
test('a stale PASS above a REVIEW REQUIRED row refuses rather than erasing review',async t=>{
  const f=fixture(t),attempt=f.report.cells[0].attempts[0];attempt.rowResults[0].status='REVIEW REQUIRED';attempt.acquisitionStatus='complete';persist(f);
  await assert.rejects(f.api.sealResearchPack(options(f)),{code:'ROW_RESULTS_AGGREGATE'});
});
test('consistent complete REVIEW REQUIRED keeps leaf status and its admission blocker',async t=>{
  const f=fixture(t),cell=f.report.cells[0],attempt=cell.attempts[0];f.report.status=cell.status=attempt.status='REVIEW REQUIRED';attempt.rowResults[0].status='REVIEW REQUIRED';attempt.acquisitionStatus='complete';persist(f);
  const r=await sealed(f),v=await f.api.verifyResearchPack(trusted(f)),m=read(path.join(f.root,'pack.json')).manifest;
  assert.ok(r.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));assert.ok(v.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));
  assert.equal(m.cells[0].rowResults[0].status,'REVIEW REQUIRED');assert.equal(m.attempts[0].rowResults[0].status,'REVIEW REQUIRED');
});
test('current review requires completion on the attempt even if its terminal claims complete',async t=>{
  for(const value of [undefined,'not-started',null,false]){
    const f=fixture(t),cell=f.report.cells[0],attempt=cell.attempts[0];f.report.status=cell.status=attempt.status='REVIEW REQUIRED';attempt.rowResults[0].status='REVIEW REQUIRED';
    if(value!==undefined)attempt.acquisitionStatus=value;persist(f);
    const file=path.join(f.root,attempt.folder,'terminal.json'),terminal=read(file);terminal.acquisitionStatus='complete';write(file,terminal);
    await assert.rejects(f.api.sealResearchPack(options(f)),{code:'INCOMPLETE_MATRIX'});
  }
});
test('current PASS and review preserve optional terminal completion across supported row spellings',async t=>{
  for(const status of ['PASS','REVIEW REQUIRED'])for(const idForm of [false,true])for(const declared of [false,true])for(const complete of [false,true]){
    const f=fixture(t,{idForm,declared}),cell=f.report.cells[0],attempt=cell.attempts[0];f.report.status=cell.status=attempt.status=status;attempt.rowResults[0].status=status;
    if(status==='REVIEW REQUIRED')attempt.acquisitionStatus='complete';persist(f);
    const file=path.join(f.root,attempt.folder,'terminal.json'),terminal=read(file);if(complete)terminal.acquisitionStatus='complete';else delete terminal.acquisitionStatus;write(file,terminal);
    const r=await sealed(f),v=await f.api.verifyResearchPack(trusted(f));assert.equal(v.status,'VERIFIED_CUSTODY');
    for(const result of [r,v]){assert.equal(result.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'),status==='REVIEW REQUIRED');assert.equal(result.studyAdmission.admitted,false);}
  }
});
test('explicit terminal completion cannot contradict a completed current attempt',async t=>{
  for(const status of ['PASS','REVIEW REQUIRED'])for(const value of ['not-started',null,false]){
    const f=fixture(t),cell=f.report.cells[0],attempt=cell.attempts[0];f.report.status=cell.status=attempt.status=status;attempt.rowResults[0].status=status;attempt.acquisitionStatus='complete';persist(f);
    const file=path.join(f.root,attempt.folder,'terminal.json'),terminal=read(file);terminal.acquisitionStatus=value;write(file,terminal);
    await assert.rejects(f.api.sealResearchPack(options(f)),{code:'CURRENT_TERMINAL_MISMATCH'});assert.equal(f.decoderCalls(),0);
  }
});
test('historical review may omit completion on either record while retaining its review blocker',async t=>{
  for(const attemptComplete of [false,true])for(const terminalComplete of [false,true]){
    const f=fixture(t),prior=history(f,{status:'REVIEW REQUIRED',rowResults:[{id:'R40-L1',status:'REVIEW REQUIRED'},{id:'R40-H1',status:'PASS'}]});
    if(attemptComplete)prior.acquisitionStatus='complete';persist(f,f.report.cells[0],0);
    const file=path.join(f.root,prior.folder,'terminal.json'),terminal=read(file);if(terminalComplete)terminal.acquisitionStatus='complete';else delete terminal.acquisitionStatus;write(file,terminal);
    const r=await sealed(f),v=await f.api.verifyResearchPack(trusted(f));assert.equal(v.status,'VERIFIED_CUSTODY');
    for(const result of [r,v])assert.ok(result.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));
  }
});
test('explicit historical completion contradictions refuse without discarding adverse history',async t=>{
  const f=fixture(t),prior=history(f,{status:'REVIEW REQUIRED',rowResults:[{row:'R40-L1',status:'REVIEW REQUIRED'},{row:'R40-H1',status:'PASS'}]});
  prior.acquisitionStatus='complete';persist(f,f.report.cells[0],0);
  const file=path.join(f.root,prior.folder,'terminal.json'),terminal=read(file);terminal.acquisitionStatus='not-started';write(file,terminal);
  await assert.rejects(f.api.sealResearchPack(options(f)),{code:'ATTEMPT_TERMINAL_MISMATCH'});assert.equal(f.decoderCalls(),0);
});
test('campaign PASS cannot mask a current cell that consistently requires review',async t=>{
  const f=fixture(t),cell=f.report.cells[0],attempt=cell.attempts[0];cell.status=attempt.status='REVIEW REQUIRED';attempt.rowResults[0].status='REVIEW REQUIRED';attempt.acquisitionStatus='complete';persist(f);
  await assert.rejects(f.api.sealResearchPack(options(f)),{code:'ROW_RESULTS_AGGREGATE'});
});
test('campaign review with clean cells remains a valid conservative result',async t=>{
  const f=fixture(t);f.report.status='REVIEW REQUIRED';write(path.join(f.root,'report.json'),f.report);const r=await sealed(f);
  assert.ok(r.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));assert.equal((await f.api.verifyResearchPack(trusted(f))).status,'VERIFIED_CUSTODY');
});
test('missing, empty or malformed current rows and unknown status vocabulary refuse',async t=>{
  for(const value of [undefined,[],null,{},[{row:'R40-L1'}],[{row:'R40-L1',status:'PASSED'}],[{row:'R40-L1',status:null}],[null]]){
    const f=fixture(t),attempt=f.report.cells[0].attempts[0];if(value===undefined)delete attempt.rowResults;else attempt.rowResults=value;persist(f);
    await assert.rejects(f.api.sealResearchPack(options(f)));}
});
test('declared row sets reject missing, extra and duplicate identities',async t=>{
  for(const change of [rows=>rows.slice(1),rows=>[...rows,{row:'R40-EXTRA',status:'PASS'}],rows=>[...rows,rows[0]]]){
    const f=fixture(t),attempt=f.report.cells[0].attempts[0];attempt.rowResults=change(attempt.rowResults);persist(f);
    await assert.rejects(f.api.sealResearchPack(options(f)),e=>['ROW_RESULTS_SET','ROW_RESULTS_DUPLICATE'].includes(e.code));}
});
test('malformed declared row inventories refuse before media qualification',async t=>{
  for(const value of [[],['R40-L1','R40-L1'],'R40-L1',[null]]){const f=fixture(t);f.report.cells[0].acceptanceRows=value;write(path.join(f.root,'report.json'),f.report);
    await assert.rejects(f.api.sealResearchPack(options(f)),{code:'ROW_RESULTS_SET'});assert.equal(f.decoderCalls(),0);}
});
test('legacy id and current row spellings normalize without adding a new mandatory schema field',async t=>{
  const f=fixture(t,{declared:false,idForm:true}),attempt=f.report.cells[0].attempts[0],file=path.join(f.root,attempt.folder,'terminal.json'),terminal=read(file);
  terminal.rowResults=terminal.rowResults.map(({id,...row})=>({...row,row:id}));write(file,terminal);
  await sealed(f);const m=read(path.join(f.root,'pack.json')).manifest;assert.equal(m.cells[0].rowResults[0].row,'R40-L1');assert.equal(m.cells[0].rowResults[0].id,undefined);
  assert.equal((await f.api.verifyResearchPack(trusted(f))).status,'VERIFIED_CUSTODY');
});
test('conflicting id/row aliases and duplicate aliases refuse',async t=>{
  for(const change of [rows=>{rows[0].id='R40-CONFLICT';},rows=>{rows.push({id:rows[0].row,status:'PASS'});}]){
    const f=fixture(t,{declared:false}),attempt=f.report.cells[0].attempts[0];change(attempt.rowResults);persist(f);await assert.rejects(f.api.sealResearchPack(options(f)));}
});
test('valid prior cleanup FAIL may be more adverse than its passed or absent rows',async t=>{
  for(const rows of [undefined,[],[{row:'R40-L1',status:'PASS'}],[{row:'R40-L1',status:'PASS'},{row:'R40-H1',status:'PASS'}]]){
    const f=fixture(t),prior=history(f,{status:'FAIL',rowResults:rows});const r=await sealed(f),m=read(path.join(f.root,'pack.json')).manifest;
    assert.equal(m.retainedFailureCount,1);assert.equal(m.attempts[0].status,'FAIL');assert.deepEqual(m.attempts[0].rowResults,rows||[]);assert.equal(m.attempts[0].rowResultsRecorded,rows!==undefined);
    assert.ok(m.files.some(p=>p.path===prior.folder+'/history.log'));assert.ok(r.studyAdmission.reasons.includes('RETAINED_FAILURE_HISTORY_REVIEW_REQUIRED'));
    assert.equal((await f.api.verifyResearchPack(trusted(f))).retainedFailureCount,1);}
});
test('valid prior NOT RUN without observations is retained without inventing rows',async t=>{
  const f=fixture(t);history(f,{status:'NOT RUN',rowResults:undefined,terminal:false,ended:false});const r=await sealed(f),m=read(path.join(f.root,'pack.json')).manifest;
  assert.equal(m.retainedUnrunCount,1);assert.deepEqual(m.attempts[0].rowResults,[]);assert.equal(m.attempts[0].completed,false);assert.ok(r.studyAdmission.reasons.includes('RETAINED_FAILURE_HISTORY_REVIEW_REQUIRED'));
});
test('earlier review rows still block eligibility after the current cell passes',async t=>{
  const f=fixture(t);history(f,{status:'REVIEW REQUIRED',rowResults:[{row:'R40-L1',status:'REVIEW REQUIRED'},{row:'R40-H1',status:'PASS'}]});
  const r=await sealed(f),m=read(path.join(f.root,'pack.json')).manifest;assert.equal(m.cells[0].status,'PASS');assert.equal(m.attempts[0].rowResults[0].status,'REVIEW REQUIRED');
  assert.ok(r.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));assert.ok((await f.api.verifyResearchPack(trusted(f))).studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));
});
test('historical PASS cannot mask FAIL/NOT RUN/review leaves',async t=>{
  for(const status of ['FAIL','NOT RUN','REVIEW REQUIRED']){const f=fixture(t);history(f,{status:'PASS',rowResults:[{row:'R40-L1',status},{row:'R40-H1',status:'PASS'}]});
    await assert.rejects(f.api.sealResearchPack(options(f)),{code:'ROW_RESULTS_AGGREGATE'});}
});
test('malformed historical leaves are not excused by a parent FAIL',async t=>{
  for(const rows of [[{row:'R40-L1'}],[{row:'R40-L1',status:'unknown'}],[{row:'R40-L1',status:'PASS'},{id:'R40-L1',status:'PASS'}],[{row:'R40-EXTRA',status:'PASS'}]]){
    const f=fixture(t);history(f,{status:'FAIL',rowResults:rows});await assert.rejects(f.api.sealResearchPack(options(f)));}
});
test('historical terminal observations must agree with their recorded attempt',async t=>{
  const f=fixture(t),prior=history(f,{status:'PASS',rowResults:[{row:'R40-L1',status:'PASS'},{row:'R40-H1',status:'PASS'}]});
  const file=path.join(f.root,prior.folder,'terminal.json'),terminal=read(file);terminal.rowResults[0].status='FAIL';write(file,terminal);
  await assert.rejects(f.api.sealResearchPack(options(f)),e=>['ROW_RESULTS_AGGREGATE','ATTEMPT_TERMINAL_MISMATCH'].includes(e.code));
});
test('a newly signed and externally repinned stale pack is checked by the same verification boundary',async t=>{
  for(const status of ['FAIL','NOT RUN','REVIEW REQUIRED']){const f=fixture(t);await sealed(f);signedStaleRows(f,status);
    await assert.rejects(f.api.verifyResearchPack(trusted(f)),{code:'ROW_RESULTS_AGGREGATE'});}
});
test('fresh nested output immediately verifies and is the sole envelope inventory exclusion',async t=>{
  const f=fixture(t),out=f.report.cells[0].attempts[0].folder+'/research-pack.json';await sealed(f,out);
  const v=await f.api.verifyResearchPack(trusted(f,out)),m=read(path.join(f.root,out)).manifest;assert.equal(v.status,'VERIFIED_CUSTODY');assert.equal(m.envelopePath,out);
  assert.ok(!m.files.some(p=>p.path===out));assert.ok(m.files.some(p=>p.path===f.report.cells[0].attempts[0].folder+'/terminal.json'));
});
test('nested output preserves a prior signed pack and every pre-existing attempt file',async t=>{
  const f=fixture(t),folder=f.report.cells[0].attempts[0].folder,prior=folder+'/prior-pack.json',out=folder+'/new-pack.json';await sealed(f,prior);
  fs.writeFileSync(path.join(f.root,folder,'unrelated.txt'),'pre-existing unrelated attempt evidence\n');
  await sealed(f,out);const m=read(path.join(f.root,out)).manifest;assert.ok(m.files.some(p=>p.path===prior));assert.ok(m.files.some(p=>p.path===folder+'/unrelated.txt'));
  assert.equal((await f.api.verifyResearchPack(trusted(f,out))).status,'VERIFIED_CUSTODY');
  fs.appendFileSync(path.join(f.root,prior),' ');await assert.rejects(f.api.verifyResearchPack(trusted(f,out)),{code:'MANIFEST_CONTENT_CHANGED'});
});
test('new unrelated files and same-named envelopes elsewhere cannot evade the attempt census',async t=>{
  for(const suffix of ['later-observation.txt','subfolder/research-pack.json']){
    const f=fixture(t),folder=f.report.cells[0].attempts[0].folder,out=folder+'/research-pack.json';await sealed(f,out);
    const file=path.join(f.root,folder,suffix);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,'new file after custody seal\n');
    await assert.rejects(f.api.verifyResearchPack(trusted(f,out)),{code:'MANIFEST_CONTENT_CHANGED'});
  }
});
test('an existing output is refused without overwriting or excluding its evidence bytes',async t=>{
  const f=fixture(t),out=f.report.cells[0].attempts[0].folder+'/existing.json';write(path.join(f.root,out),{original:true});const before=fs.readFileSync(path.join(f.root,out));
  await assert.rejects(f.api.sealResearchPack(options(f,out)),{code:'OUTPUT_EXISTS'});assert.deepEqual(fs.readFileSync(path.join(f.root,out)),before);assert.equal(f.decoderCalls(),0);
});
test('a signed envelope cannot be relocated or repurposed to exclude another current path',async t=>{
  const f=fixture(t);await sealed(f);const copy='copied-pack.json';fs.copyFileSync(path.join(f.root,'pack.json'),path.join(f.root,copy));
  await assert.rejects(f.api.verifyResearchPack(trusted(f,copy)),{code:'ENVELOPE_PATH'});
});
test('a valid prior PASS preserves its complete rows without inventing adverse history',async t=>{
  const f=fixture(t);history(f,{status:'PASS',rowResults:[{id:'R40-L1',status:'PASS'},{id:'R40-H1',status:'PASS'}]});
  const r=await sealed(f),m=read(path.join(f.root,'pack.json')).manifest;assert.equal(m.attempts.length,4);assert.equal(m.retainedFailureCount,0);
  assert.ok(!r.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));assert.ok(!r.studyAdmission.reasons.includes('RETAINED_FAILURE_HISTORY_REVIEW_REQUIRED'));
  assert.equal((await f.api.verifyResearchPack(trusted(f))).status,'VERIFIED_CUSTODY');
});
test('unknown aggregate statuses cannot enter current or historical custody',async t=>{
  for(const level of ['report','cell','attempt','history']){
    const f=fixture(t);if(level==='report')f.report.status='COMPLETE';else if(level==='cell')f.report.cells[0].status='COMPLETE';
    else if(level==='attempt')f.report.cells[0].attempts[0].status='COMPLETE';else history(f,{status:'COMPLETE',rowResults:[]});
    if(level!=='history')persist(f);await assert.rejects(f.api.sealResearchPack(options(f)));
  }
});
test('the aggregate-bypass defect is killed at both seal and verify with a real valid signature',async t=>{
  const bad=mutant("need(children.every(value => STATUS_RANK.get(status) >= STATUS_RANK.get(value)), 'ROW_RESULTS_AGGREGATE');","need(true, 'ROW_RESULTS_AGGREGATE');");
  const f=fixture(t);f.report.cells[0].attempts[0].rowResults[0].status='FAIL';persist(f);
  const oracle=api=>assert.rejects(api.sealResearchPack(options(f)),{code:'ROW_RESULTS_AGGREGATE'});
  await oracle(f.api);await assert.rejects(()=>oracle(bad),assert.AssertionError);
  assert.equal((await bad.verifyResearchPack(trusted(f))).status,'VERIFIED_CUSTODY');
  await assert.rejects(f.api.verifyResearchPack(trusted(f)),{code:'ROW_RESULTS_AGGREGATE'});
});
test('the dropped historical review effect is killed by the retained eligibility reason',async t=>{
  const bad=mutant("if (report.status === 'REVIEW REQUIRED' || histories.some(attempt => attempt.status === 'REVIEW REQUIRED' ||\n    attempt.rowResults.some(row => row.status === 'REVIEW REQUIRED'))) reasons.push('ACCEPTANCE_REVIEW_REQUIRED');",
    "if (report.status === 'REVIEW REQUIRED' || cells.some(cell => cell.status === 'REVIEW REQUIRED')) reasons.push('ACCEPTANCE_REVIEW_REQUIRED');");
  const oracle=async api=>{const f=fixture(t);history(f,{status:'REVIEW REQUIRED',rowResults:[{row:'R40-L1',status:'REVIEW REQUIRED'},{row:'R40-H1',status:'PASS'}]});
    const r=await api.sealResearchPack(options(f));assert.ok(r.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));};
  await oracle(load().api);await assert.rejects(()=>oracle(bad),assert.AssertionError);
});
test('the self-inventory defect refuses an otherwise valid freshly nested envelope',async t=>{
  const bad=mutant('name !== envelopePath &&','true &&'),f=fixture(t),out=f.report.cells[0].attempts[0].folder+'/research-pack.json';
  await sealed(f,out);assert.equal((await f.api.verifyResearchPack(trusted(f,out))).status,'VERIFIED_CUSTODY');
  await assert.rejects(bad.verifyResearchPack(trusted(f,out)),e=>['OUTPUT_OVERLAPS_INPUT','MANIFEST_CONTENT_CHANGED'].includes(e.code));
});
test('an overbroad basename exclusion is killed by a new same-named attempt member',async t=>{
  const bad=mutant('name !== envelopePath &&','path.posix.basename(name) !== path.posix.basename(envelopePath) &&'),f=fixture(t),folder=f.report.cells[0].attempts[0].folder,out=folder+'/research-pack.json';
  await sealed(f,out);const next=path.join(f.root,folder,'unrelated','research-pack.json');fs.mkdirSync(path.dirname(next));fs.writeFileSync(next,'later unrelated evidence\n');
  const oracle=api=>assert.rejects(api.verifyResearchPack(trusted(f,out)),{code:'MANIFEST_CONTENT_CHANGED'});
  await oracle(f.api);await assert.rejects(()=>oracle(bad),assert.AssertionError);
});
test('the missing signed envelope-path check is killed by root-level relocation',async t=>{
  const bad=mutant("need(typeof envelope.manifest.envelopePath === 'string' &&\n    relative(envelope.manifest.envelopePath) === relative(options.manifestPath), 'ENVELOPE_PATH');","need(true, 'ENVELOPE_PATH');");
  const f=fixture(t);await sealed(f);fs.copyFileSync(path.join(f.root,'pack.json'),path.join(f.root,'relocated.json'));
  const oracle=api=>assert.rejects(api.verifyResearchPack(trusted(f,'relocated.json')),{code:'ENVELOPE_PATH'});
  await oracle(f.api);await assert.rejects(()=>oracle(bad),assert.AssertionError);
});
test('valid published-v1 root and outside-attempt envelopes remain verifiable after fresh semantic checks',async t=>{
  for(const out of ['pack.json','exports/pack.json'])for(const review of [false,true])for(const form of [{declared:true,idForm:false},{declared:false,idForm:true}]){
    const f=fixture(t,form);
    if(review){const cell=f.report.cells[0],attempt=cell.attempts[0];f.report.status=cell.status=attempt.status='REVIEW REQUIRED';attempt.rowResults[0].status='REVIEW REQUIRED';attempt.acquisitionStatus='complete';persist(f);
      const file=path.join(f.root,attempt.folder,'terminal.json'),terminal=read(file);delete terminal.acquisitionStatus;write(file,terminal);}
    fs.mkdirSync(path.dirname(path.join(f.root,out)),{recursive:true});const envelope=await legacyEnvelope(f,out),signedBytes=fs.readFileSync(path.join(f.root,out));
    assert.equal(Object.hasOwn(envelope.manifest,'envelopePath'),false);
    const r=await f.api.verifyResearchPack(trusted(f,out));assert.equal(r.status,'VERIFIED_CUSTODY');assert.equal(r.envelopePathSigned,false);
    assert.equal(r.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'),review);assert.deepEqual(fs.readFileSync(path.join(f.root,out)),signedBytes);
    assert.equal(r.nativeQualified,false);assert.equal(r.humanQualified,false);assert.equal(r.ownerAccepted,false);assert.equal(r.studyAdmission.admitted,false);
  }
});
test('conflating terminal and attempt completion roles is killed by valid legacy review verification',async t=>{
  const bad=mutant('validateTerminalAcquisition(terminal, attempt, attempt === last);','validateAttemptAcquisition(terminal, attempt === last);');
  for(const out of ['pack.json','exports/pack.json']){
    const f=fixture(t),cell=f.report.cells[0],attempt=cell.attempts[0];f.report.status=cell.status=attempt.status='REVIEW REQUIRED';attempt.rowResults[0].status='REVIEW REQUIRED';attempt.acquisitionStatus='complete';persist(f);
    const file=path.join(f.root,attempt.folder,'terminal.json'),terminal=read(file);delete terminal.acquisitionStatus;write(file,terminal);
    fs.mkdirSync(path.dirname(path.join(f.root,out)),{recursive:true});await legacyEnvelope(f,out);const before=fs.readFileSync(path.join(f.root,out));
    const oracle=async api=>{const result=await api.verifyResearchPack(trusted(f,out));assert.equal(result.status,'VERIFIED_CUSTODY');assert.ok(result.studyAdmission.reasons.includes('ACCEPTANCE_REVIEW_REQUIRED'));};
    await oracle(f.api);await assert.rejects(()=>oracle(bad),{code:'INCOMPLETE_MATRIX'});assert.deepEqual(fs.readFileSync(path.join(f.root,out)),before);
  }
});
test('dropping the current attempt completion requirement is killed by incomplete review refusal',async t=>{
  const bad=mutant("if (current && attempt.status === 'REVIEW REQUIRED') need(attempt.acquisitionStatus === 'complete', 'INCOMPLETE_MATRIX');","if (false) need(attempt.acquisitionStatus === 'complete', 'INCOMPLETE_MATRIX');");
  const f=fixture(t),cell=f.report.cells[0],attempt=cell.attempts[0];f.report.status=cell.status=attempt.status='REVIEW REQUIRED';attempt.rowResults[0].status='REVIEW REQUIRED';persist(f);
  const file=path.join(f.root,attempt.folder,'terminal.json'),terminal=read(file);terminal.acquisitionStatus='complete';write(file,terminal);
  const oracle=api=>assert.rejects(api.sealResearchPack(options(f)),{code:'INCOMPLETE_MATRIX'});
  await oracle(f.api);await assert.rejects(()=>oracle(bad),assert.AssertionError);
});
test('discarding explicit terminal completion conflicts is killed before media verification',async t=>{
  const bad=mutant('need(terminal.acquisitionStatus === attempt.acquisitionStatus,','need(true,');
  const f=fixture(t),attempt=f.report.cells[0].attempts[0];attempt.acquisitionStatus='complete';persist(f);
  const file=path.join(f.root,attempt.folder,'terminal.json'),terminal=read(file);terminal.acquisitionStatus='not-started';write(file,terminal);
  const oracle=api=>assert.rejects(api.sealResearchPack(options(f)),{code:'CURRENT_TERMINAL_MISMATCH'});
  await oracle(f.api);assert.equal(f.decoderCalls(),0);await assert.rejects(()=>oracle(bad),assert.AssertionError);
});
test('a valid legacy signature and format cannot bypass fresh FAIL/NOT RUN/review row semantics',async t=>{
  for(const status of ['FAIL','NOT RUN','REVIEW REQUIRED']){
    const f=fixture(t);await legacyEnvelope(f);signedStaleRows(f,status);
    assert.equal(Object.hasOwn(read(path.join(f.root,'pack.json')).manifest,'envelopePath'),false);
    await assert.rejects(f.api.verifyResearchPack(trusted(f)),{code:'ROW_RESULTS_AGGREGATE'});
  }
});
test('a historically broken nested legacy envelope receives no fabricated self-inventory exemption',async t=>{
  const f=fixture(t),out=f.report.cells[0].attempts[0].folder+'/legacy-pack.json';await legacyEnvelope(f,out);
  await assert.rejects(f.api.verifyResearchPack(trusted(f,out)),{code:'MANIFEST_CONTENT_CHANGED'});
});
test('legacy verification inventories every new attempt file, including a same-named pack',async t=>{
  const f=fixture(t);await legacyEnvelope(f);const file=path.join(f.root,f.report.cells[0].attempts[0].folder,'pack.json');
  fs.writeFileSync(file,'new unrelated attempt evidence; never an implicit envelope exemption\n');
  await assert.rejects(f.api.verifyResearchPack(trusted(f)),{code:'MANIFEST_CONTENT_CHANGED'});
});
test('claiming legacy shape does not discard signed extra metadata during comparison',async t=>{
  const f=fixture(t);await sealed(f);const envelope=read(path.join(f.root,'pack.json'));delete envelope.manifest.envelopePath;resign(f,envelope);
  await assert.rejects(f.api.verifyResearchPack(trusted(f)),{code:'MANIFEST_CONTENT_CHANGED'});
});
