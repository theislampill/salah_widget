'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),Module=require('node:module');
const file=path.resolve(__dirname,'../tools/qa/r0040/performance-selection.cjs');
const {engines,planCells}=require('../tools/qa/r0040/campaign-plan.cjs');
const canonical=x=>JSON.stringify(x,(_key,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function api(){assert.ok(fs.existsSync(file),'the complete-census performance selector is not implemented');return require(file);}
function mutant(from,to){api();const source=fs.readFileSync(file,'utf8');assert.equal(source.split(from).length,2,'one exact selector defect target');
  const changed=new Module(file,module);changed.filename=file;changed.paths=Module._nodeModulePaths(path.dirname(file));changed._compile(source.replace(from,to),file);return changed.exports;}
function fixture(t,presentation='retained',costsById={}){
  const lib=api(),{METRIC_SHA256}=require('../tools/qa/r0040/performance.cjs');
  const rawRoot=fs.mkdtempSync(path.join(os.tmpdir(),'r0040-selection-'));t.after(()=>fs.rmSync(rawRoot,{recursive:true,force:true}));fs.mkdirSync(path.join(rawRoot,'raw'));
  const engineOrder=[...engines],engine='chromium',planned=lib.expectedResearchCensus({engineOrder,engine,presentation});
  const candidate={commit:'1'.repeat(40),tree:'2'.repeat(40),productSha256:'3'.repeat(64),authoredSha256:'4'.repeat(64),instrumentSha256:'5'.repeat(64)};
  const expected={candidate,configSha256:hash('baseline-config'),measurementConfigSha256:hash('measurement-config'),engineOrder,engine,presentation,
    sourceSha256:hash('candidate-'+presentation),parameterSha256ByCell:Object.fromEntries(planned.cells.map(c=>[c.id,hash('parameters-'+c.id)])),metricSha256:METRIC_SHA256,evidenceScope:'source-control'};
  const census={schema:'r0040-performance-census-v1',candidate,configSha256:expected.configSha256,measurementConfigSha256:expected.measurementConfigSha256,
    engineOrder,engine,presentation,researchPlanSha256:planned.researchPlanSha256,metricSha256:METRIC_SHA256,evidenceScope:'source-control',entries:[]};
  for(const [index,cell] of planned.cells.entries()){
    const costs=costsById[cell.id]||Array(20).fill(1),durationMs=cell.durationSeconds*1000,start=1000,end=start+durationMs;
    const binding={schema:'r0040-performance-binding-v1',candidate,configSha256:expected.configSha256,measurementConfigSha256:expected.measurementConfigSha256,
      planSha256:planned.researchPlanSha256,researchPlanSha256:planned.researchPlanSha256,cellId:cell.id,sourceCellId:cell.id,engine,presentation,attemptId:'attempt-'+index,
      sourceSha256:expected.sourceSha256,parameterSha256:expected.parameterSha256ByCell[cell.id],fixtureSha256:hash(canonical(cell.fixture)),requestedRate:1,metricSha256:METRIC_SHA256,durationMs};
    const frames=costs.map((cost,i)=>({id:i,t:start+i*durationMs/costs.length,callbackIds:[],closed:true})),callbacks=[];
    for(const [i,cost] of costs.entries())if(cost>0){const id=callbacks.length;frames[i].callbackIds.push(id);callbacks.push({id,frameId:i,t:frames[i].t,
      entered:frames[i].t+0.125,exited:frames[i].t+0.125+cost,elapsed:cost,error:false});}
    const raw={schema:'r0040-performance-raw-v1',binding,clock:'original-page-performance',interval:{start,end},evidenceScope:'source-control',nativeQualified:false,humanQualified:false,ownerAccepted:false,
      cpuThrottle:{schema:'r0040-cpu-throttle-v1',engine,requestedRate:1,appliedRate:1,method:'fresh-owned-browser-default-1x',status:'APPLIED',binding:structuredClone(binding),
        calibration:{status:'NOT PERFORMED',reason:'baseline research census uses fresh owned default 1x; paired calibration is a performance-stage observation'},
        targetScope:'owned page main-thread; workers/GPU/physical device not established'},
      pageTimeOriginMs:1000000,frames,callbacks,frameCount:frames.length,callbackCount:callbacks.length,completedThrough:end,overflow:{frames:0,callbacks:0},activeWrapper:true};
    const rel='raw/'+index+'.json',bytes=JSON.stringify(raw,null,2)+'\n';fs.writeFileSync(path.join(rawRoot,rel),bytes);
    census.entries.push({cellId:cell.id,status:'COMPLETE',raw:{path:rel,sha256:hash(bytes)}});
  }
  return {rawRoot,census,expected,planned};
}
function rewrite(f,index,change,repin=true){const entry=f.census.entries[index],p=path.join(f.rawRoot,entry.raw.path),raw=JSON.parse(fs.readFileSync(p,'utf8'));change(raw);const b=JSON.stringify(raw)+'\n';fs.writeFileSync(p,b);if(repin)entry.raw.sha256=hash(b);}
function declared(f){return {schema:'r0040-performance-predeclared-v1',kind:'predeclared-not-empirical',candidate:f.expected.candidate,
  measurementConfigSha256:f.expected.measurementConfigSha256,engineOrder:f.expected.engineOrder,engine:f.expected.engine,presentation:f.expected.presentation,
  researchPlanSha256:f.planned.researchPlanSha256,metricSha256:f.expected.metricSha256,sourceCellId:f.planned.cells[0].id,
  reason:'Predeclared source-control scene; no empirical maximum claimed.',fullFrameHeaviest:false,p2Qualified:false,nativeQualified:false,humanQualified:false,ownerAccepted:false};}

test('derives the complete base and applicable A1/A2 census from the actual plan in engine order',()=>{
  const lib=api();
  for(const [presentation,count] of [['retained',48],['physical',52],['layered',100]]){
    const r=lib.expectedResearchCensus({engineOrder:[...engines],engine:'chromium',presentation});assert.equal(r.cells.length,count);
    assert.equal(r.researchPlanSha256,hash(JSON.stringify(planCells({campaign:'research',engines:[...engines]}))));
  }
  assert.throws(()=>lib.expectedResearchCensus({engineOrder:['chromium','chromium'],engine:'chromium',presentation:'retained'}));
});
test('selects maximum p95 from freshly summarized complete raw files, not maximum mean',t=>{
  const lib=api(),planned=lib.expectedResearchCensus({engineOrder:[...engines],engine:'chromium',presentation:'retained'});
  const a=planned.cells[0].id,b=planned.cells[1].id,f=fixture(t,'retained',{[a]:Array(20).fill(2),[b]:[...Array(18).fill(0),3,4]});
  const r=lib.selectHeaviest(f);assert.equal(r.sourceCellId,b);assert.equal(r.selected.perRafCallbackElapsedMs.p95,3);assert.equal(r.selected.perRafCallbackElapsedMs.mean,0.35);
  assert.equal(r.censusCount,48);assert.equal(r.rawFiles.length,48);assert.equal(r.censusConfigSha256,f.expected.configSha256);
  assert.equal(r.fullFrameHeaviest,false);assert.equal(r.p2Qualified,false);assert.equal(r.nativeQualified,false);assert.equal(r.ownerAccepted,false);
  assert.equal(r.kind,'empirical-callback-census');assert.equal(r.evidenceScope,'source-control');assert.match(r.selectionSha256,/^[a-f0-9]{64}$/);
});
test('ties use mean then ASCII cell ID, independent of census entry order',t=>{
  const lib=api(),planned=lib.expectedResearchCensus({engineOrder:[...engines],engine:'chromium',presentation:'retained'});
  const ids=planned.cells.slice(0,3).map(c=>c.id).sort(),f=fixture(t,'retained',{[ids[0]]:Array(20).fill(3),[ids[1]]:Array(20).fill(3),[ids[2]]:[...Array(18).fill(0),3,4]});
  const before=lib.selectHeaviest(f);assert.equal(before.sourceCellId,ids[0]);assert.equal(before.selected.perRafCallbackElapsedMs.mean,3);
  f.census.entries.reverse();const after=lib.selectHeaviest(f);assert.equal(after.sourceCellId,ids[0]);assert.deepEqual(after.rawFiles,before.rawFiles);
});
test('omission, duplicate, unplanned or unfinished cells cannot form a census',t=>{
  const lib=api(),f=fixture(t);const original=structuredClone(f.census.entries);
  for(const entries of [original.slice(1),[...original,original[0]],original.map((e,i)=>i?e:{...e,cellId:'unplanned'}),original.map((e,i)=>i?e:{...e,status:'NOT RUN'})]){
    f.census.entries=entries;assert.throws(()=>lib.selectHeaviest(f));
  }
});
test('wrong engine, presentation, source cell, rate or planned duration refuses even with a repinned raw file',t=>{
  const lib=api();
  for(const [key,value] of [['engine','firefox'],['presentation','physical'],['sourceCellId','another-cell'],['requestedRate',4],['durationMs',1]]){
    const f=fixture(t);rewrite(f,0,r=>{r.binding[key]=value;});assert.throws(()=>lib.selectHeaviest(f),{code:'PERFORMANCE_CENSUS_BINDING'});
  }
});
test('candidate, config, measurement and research-plan identity are externally bound',t=>{
  const lib=api();
  for(const mutate of [r=>{r.binding.candidate.tree='f'.repeat(40);},r=>{r.binding.configSha256='f'.repeat(64);},r=>{r.binding.measurementConfigSha256='f'.repeat(64);},r=>{r.binding.researchPlanSha256='f'.repeat(64);},r=>{r.binding.planSha256='f'.repeat(64);},r=>{r.binding.sourceSha256='f'.repeat(64);},r=>{r.binding.parameterSha256='f'.repeat(64);},r=>{r.binding.fixtureSha256='f'.repeat(64);}]){
    const f=fixture(t);rewrite(f,0,mutate);assert.throws(()=>lib.selectHeaviest(f),{code:'PERFORMANCE_CENSUS_BINDING'});
  }
});
test('changing selected engine order or top-level trusted identities refuses stale census',t=>{
  const lib=api(),f=fixture(t);const original=structuredClone(f.census);
  for(const change of [c=>{c.engineOrder.reverse();},c=>{c.metricSha256='f'.repeat(64);},c=>{c.candidate.commit='f'.repeat(40);},c=>{c.measurementConfigSha256='f'.repeat(64);},c=>{c.configSha256='f'.repeat(64);}]){
    f.census=structuredClone(original);change(f.census);assert.throws(()=>lib.selectHeaviest(f));
  }
});
test('changed raw bytes fail the original pin and changed metric fails after repinning',t=>{
  const lib=api(),f=fixture(t);rewrite(f,0,r=>{r.callbacks[0].elapsed=99;},false);assert.throws(()=>lib.selectHeaviest(f),{code:'PERFORMANCE_CENSUS_HASH'});
  const g=fixture(t);rewrite(g,0,r=>{r.binding.metricSha256='f'.repeat(64);});assert.throws(()=>lib.selectHeaviest(g),{code:'PERFORMANCE_CENSUS_BINDING'});
});
test('absolute, parent, backslash and symlink member paths are refused',t=>{
  const lib=api(),f=fixture(t),original=f.census.entries[0].raw.path;
  for(const value of ['/absolute.json','../outside.json','raw/../0.json','C:\\outside.json','raw\\0.json']){
    f.census.entries[0].raw.path=value;assert.throws(()=>lib.selectHeaviest(f),{code:'PERFORMANCE_CENSUS_PATH'});
  }
  f.census.entries[0].raw.path=original;
  const link=path.join(f.rawRoot,'raw','alias.json');
  try{fs.symlinkSync(path.join(f.rawRoot,original),link);}catch(e){if(['EPERM','EACCES','ENOSYS'].includes(e.code)){t.diagnostic('symlink construction unavailable; lexical path controls still executed');return;}throw e;}
  f.census.entries[0].raw.path='raw/alias.json';assert.throws(()=>lib.selectHeaviest(f),{code:'PERFORMANCE_CENSUS_PATH'});
});
test('duplicated raw path and attempt identity cannot hide omitted acquisition',t=>{
  const lib=api(),f=fixture(t);f.census.entries[1].raw={...f.census.entries[0].raw};assert.throws(()=>lib.selectHeaviest(f));
  const g=fixture(t);rewrite(g,1,r=>{r.binding.attemptId='attempt-0';});assert.throws(()=>lib.selectHeaviest(g));
});
test('incomplete or invalid raw observations cannot be repaired by a COMPLETE manifest label',t=>{
  const lib=api();
  for(const change of [r=>{r.completedThrough=r.interval.start;},r=>{r.overflow.frames=1;},r=>{r.frames=[];r.callbacks=[];},r=>{r.callbacks[0].elapsed=-1;},r=>{r.frames[0].closed=false;}]){
    const f=fixture(t);rewrite(f,0,change);assert.throws(()=>lib.selectHeaviest(f));
  }
});
test('mixed source-control/native scopes and invented qualification flags refuse',t=>{
  const lib=api(),f=fixture(t);rewrite(f,0,r=>{r.evidenceScope='native-page-observation';});assert.throws(()=>lib.selectHeaviest(f));
  const g=fixture(t);rewrite(g,0,r=>{r.nativeQualified=true;});assert.throws(()=>lib.selectHeaviest(g));
});
test('predeclared selection is distinct and has no circular current-config binding',t=>{
  const lib=api(),f=fixture(t),declaration=declared(f);
  const a=lib.verifyPredeclaredDeclaration({declaration,expected:f.expected});
  const b=lib.verifyPredeclaredDeclaration({declaration,expected:{...f.expected,configSha256:hash('later-performance-config')}});
  assert.equal(a.sourceCellId,declaration.sourceCellId);assert.deepEqual(a,b);assert.equal(a.kind,'predeclared-not-empirical');assert.equal(a.fullFrameHeaviest,false);assert.equal(a.p2Qualified,false);
});
test('predeclared stale metric, unknown cell, unsupported claim or config cycle refuses',t=>{
  const lib=api(),f=fixture(t),original=declared(f);
  for(const mutate of [d=>{d.metricSha256='f'.repeat(64);},d=>{d.sourceCellId='unplanned';},d=>{d.p2Qualified=true;},d=>{d.configSha256=f.expected.configSha256;},d=>{d.kind='empirical-callback-census';}]){
    const declaration=structuredClone(original);mutate(declaration);assert.throws(()=>lib.verifyPredeclaredDeclaration({declaration,expected:f.expected}));
  }
});
test('a drive-relative or alternate-data-stream member is unsafe even when an identically pinned POSIX file exists',t=>{
  const lib=api(),f=fixture(t),original=f.census.entries[0].raw.path;
  for(const name of ['C:relative.json','raw/0.json:stream']){
    if(process.platform!=='win32')fs.copyFileSync(path.join(f.rawRoot,original),path.join(f.rawRoot,name));
    f.census.entries[0].raw.path=name;assert.throws(()=>lib.selectHeaviest(f),{code:'PERFORMANCE_CENSUS_PATH'});
  }
});
test('the mean-first ranking defect is killed by the independent maximum-p95 example',t=>{
  const lib=api(),planned=lib.expectedResearchCensus({engineOrder:[...engines],engine:'chromium',presentation:'retained'}),a=planned.cells[0].id,b=planned.cells[1].id;
  const f=fixture(t,'retained',{[a]:Array(20).fill(2),[b]:[...Array(18).fill(0),3,4]});
  const changed=mutant('b.perRafCallbackElapsedMs.p95-a.perRafCallbackElapsedMs.p95||b.perRafCallbackElapsedMs.mean-a.perRafCallbackElapsedMs.mean||',
    'b.perRafCallbackElapsedMs.mean-a.perRafCallbackElapsedMs.mean||b.perRafCallbackElapsedMs.p95-a.perRafCallbackElapsedMs.p95||');
  assert.equal(lib.selectHeaviest(f).sourceCellId,b);assert.throws(()=>assert.equal(changed.selectHeaviest(f).sourceCellId,b),assert.AssertionError);
});
test('the bypassed file-pin defect is killed even by a semantically unchanged raw file edit',t=>{
  const lib=api(),f=fixture(t),changed=mutant('need(hash(bytes)===member.sha256,','need(true,');
  fs.appendFileSync(path.join(f.rawRoot,f.census.entries[0].raw.path),' ');
  const oracle=mod=>assert.throws(()=>mod.selectHeaviest(f),{code:'PERFORMANCE_CENSUS_HASH'});
  oracle(lib);assert.throws(()=>oracle(changed),assert.AssertionError);
});
