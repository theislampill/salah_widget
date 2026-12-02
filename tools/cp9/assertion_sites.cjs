'use strict';

const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const cp=require('node:child_process');
const {createHash}=require('node:crypto');

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const identity=file=>({path:fs.realpathSync(file),sha256:sha(fs.readFileSync(file))});

function createAssertionSuite({fixturePath,sourcePath}) {
  const owner=identity(fixturePath),source=identity(sourcePath),suite=path.basename(fixturePath,'.cjs');
  const observer=process[Symbol.for('salah-runtime-evidence.assertions/1')];
  if (process.env.SALAH_EVIDENCE_DIR && !observer) throw new Error('assertion runtime recorder is unavailable');
  const inventoryPath=path.join(__dirname,'assertion_site_inventory.cjs');
  const parsed=cp.spawnSync(process.execPath,['--expose-internals',inventoryPath,owner.path],{encoding:'utf8'});
  if (parsed.error || parsed.status!==0) throw new Error('assertion site inventory refused: '+(parsed.error?.message||parsed.stderr.trim()));
  const inventory=JSON.parse(parsed.stdout),inventoryById=new Map(inventory.map(item=>[item.id,item]));
  const sites=new Map(),cases=[],issues=[],outcomes=[];
  let active=null,started=false,finished=false;
  const emit=(event,data)=>observer?.record(event,{suite,owner,...data});
  function problem(message) {
    issues.push(message);emit('assertion.issue',{message});
    const error=new Error(message);error.name='AssertionEvidenceError';throw error;
  }
  function members(values) {
    if (!Array.isArray(values) || values.length===0 || values.some(value=>typeof value!=='string'||!value) || new Set(values).size!==values.length) {
      problem('assertion members must be an explicit nonempty unique string list');
    }
    return values.slice();
  }
  function callerLocation(exclude) {
    const prior=Error.prepareStackTrace;
    try {
      Error.prepareStackTrace=(_,stack)=>stack;
      const holder={};Error.captureStackTrace(holder,exclude);
      const frame=holder.stack[0];
      return {path:frame.getFileName(),line:frame.getLineNumber(),column:frame.getColumnNumber()};
    } finally {Error.prepareStackTrace=prior;}
  }
  function site(id,caseName,comparison,expected=['once']) {
    if (started || sites.has(id)) problem('duplicate or late assertion site registration: '+id);
    const declaration=inventoryById.get(id);
    if (!declaration || typeof caseName!=='string' || typeof comparison!=='function') problem('undeclared assertion site: '+id);
    if (!Object.hasOwn(assert,declaration.operator) || typeof assert[declaration.operator]!=='function') problem('unsupported assertion comparison: '+id);
    const state={id,case:caseName,declaration,members:expected===null?null:members(expected),executions:new Map()};
    sites.set(id,state);
    function execute(member,args,location,method) {
      if (!active || active.name!==caseName || finished) problem('assertion site is outside its declared case: '+id);
      const expectedLocation=declaration.invocation;
      if (path.resolve(location.path)!==owner.path || location.line!==expectedLocation.line || location.column!==expectedLocation.column || method!==expectedLocation.method) {
        problem('assertion site invoked from another lexical location: '+id+' at '+location.line+':'+location.column+', expected '+expectedLocation.line+':'+expectedLocation.column);
      }
      if (!state.members || !state.members.includes(member)) problem('undeclared assertion member: '+id+'/'+member);
      if (state.executions.has(member)) problem('duplicate assertion member execution: '+id+'/'+member);
      const observation={site:id,member,state:'started'};state.executions.set(member,observation);
      emit('assertion.site.start',{case:caseName,site:id,member,location});
      try {
        comparison(...args);observation.state='pass';observation.kind='assertion';
      } catch (error) {
        observation.state=error instanceof assert.AssertionError?'fail':'error';
        observation.kind=error instanceof assert.AssertionError?'assertion':'error';
        observation.errorName=error?.name||typeof error;observation.message=String(error?.message??error).split('\n')[0];
        if (observation.state==='error') {
          emit('assertion.site.outcome',{case:caseName,...observation});throw error;
        }
      }
      emit('assertion.site.outcome',{case:caseName,...observation});
      // Comparison failures accumulate so every explicitly declared loop member
      // is observed. Errors evaluating arguments still occur before this call.
    }
    function check(...args){return execute('once',args,callerLocation(check),'check');}
    function at(member,...args){return execute(member,args,callerLocation(at),'at');}
    return Object.freeze({check,at,members(values){
      if (!active || active.name!==caseName || state.members!==null || state.executions.size) problem('assertion membership must be fixed once before execution: '+id);
      state.members=members(values);emit('assertion.site.members',{case:caseName,site:id,members:state.members});
    }});
  }
  function test(name,fn) {
    if (started || typeof name!=='string' || !name || typeof fn!=='function' || cases.some(item=>item[0]===name)) problem('duplicate or invalid assertion case registration: '+name);
    cases.push([name,fn]);
  }
  async function run(selected=cases) {
    if (started) problem('assertion suite started twice');
    started=true;
    if (inventory.length!==sites.size || inventory.some(item=>!sites.has(item.id))) problem('assertion registration differs from executable source');
    const names=selected.map(item=>item[0]);
    if (!names.length || new Set(names).size!==names.length || selected.some(item=>!cases.includes(item))) problem('invalid selected assertion case population');
    emit('assertion.suite.start',{source,helpers:[identity(__filename),identity(inventoryPath)],cases:names});
    for (const state of sites.values()) if(names.includes(state.case)) {
      emit('assertion.site.register',{case:state.case,site:state.id,members:state.members,declaration:state.declaration});
    }
    for (const [name,fn] of selected) {
      active={name};emit('assertion.case.start',{case:name});
      let directFailure=null;
      try {await fn();} catch(error) {
        directFailure={kind:error instanceof assert.AssertionError?'assertion':'error',errorName:error?.name||typeof error,message:String(error?.message??error).split('\n')[0]};
      }
      const selectedSites=[...sites.values()].filter(item=>item.case===name);
      const assertions=selectedSites.flatMap(item=>[...item.executions.values()]);
      const missing=selectedSites.flatMap(item=>item.members===null?[{site:item.id,member:null}]:item.members.filter(member=>!item.executions.has(member)).map(member=>({site:item.id,member})));
      if (missing.length && !directFailure) {
        const message='declared assertion site members were not executed';
        issues.push(message);emit('assertion.issue',{case:name,message,missing});
        directFailure={kind:'coverage',errorName:'AssertionEvidenceError',message};
      }
      const failures=assertions.filter(item=>item.state==='fail');
      const state=directFailure||failures.length?'fail':'pass';
      const outcome={case:name,state,directFailure,failedSites:failures.map(item=>({site:item.site,member:item.member})),missing};
      outcomes.push(outcome);emit('assertion.case.outcome',outcome);
      if (state==='pass') console.log('PASS '+name);
      else console.log('FAIL '+name+' :: '+(directFailure?.message||failures[0].message));
      active=null;
    }
    finished=true;
    const summary={declared:names.length,executed:outcomes.length,missing:names.length-outcomes.length,pass:outcomes.filter(item=>item.state==='pass').length,fail:outcomes.filter(item=>item.state==='fail').length,complete:issues.length===0,issues:issues.slice()};
    emit('assertion.suite.stop',summary);
    return {...summary,outcomes,sites:[...sites.values()].filter(item=>names.includes(item.case)).map(item=>({site:item.id,case:item.case,members:item.members,declaration:item.declaration,outcomes:[...item.executions.values()]}))};
  }
  return Object.freeze({site,test,run,cases});
}

module.exports={createAssertionSuite};
