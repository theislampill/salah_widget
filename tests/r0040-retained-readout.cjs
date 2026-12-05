'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),Module=require('node:module');
const file=path.join(__dirname,'../tools/qa/r0040/retained-readout-proposed.cjs');
function api(){assert(fs.existsSync(file),'the proposed pure retained readout is not implemented');return require(file);}
function input(){return {decision:{amountState:'positive',admittedRateMmH:5,code:63,authority:'model-permitted',expired:false},
  scene:{lightAllowsRain:true,motionAllowsRain:true,cloudAllowsRain:true},
  policy:{id:'TEST-ONLY-explicit-bands',status:'PROPOSED',expiryPolicy:'immediate',rules:[
    {codes:[61,63,65],minRateMmH:0,maxRateMmH:2,regime:'light'},
    {codes:[61,63,65],minRateMmH:2,maxRateMmH:10,regime:'moderate'},
    {codes:[61,63,65],minRateMmH:10,maxRateMmH:null,regime:'heavy'},
    {codes:[51,53,55],minRateMmH:0,maxRateMmH:null,regime:'drizzle'},
    {codes:[80,81,82],minRateMmH:0,maxRateMmH:null,regime:'showers'}]}};}
function deepFreeze(x){if(x&&typeof x==='object'){for(const v of Object.values(x))deepFreeze(v);Object.freeze(x);}return x;}
function mutant(from,to){const source=fs.readFileSync(file,'utf8');assert(source.includes(from),'seed target exists');const m=new Module(file,module);m.filename=file;m.paths=module.paths;m._compile(source.replace(from,to),file);return m.exports;}

test('proposal never fabricates a policy or claims product wiring/qualification',()=>{
  const {deriveRetainedReadout}=api();const x=input();delete x.policy;
  assert.throws(()=>deriveRetainedReadout(x),{code:'POLICY_REQUIRED'});
  const r=deriveRetainedReadout(input());
  assert.equal(r.amountState,'positive');assert.equal(r.regime,'moderate');assert.equal(r.emission,'emitting');
  assert.equal(r.proposalOnly,true);assert.equal(r.productWired,false);assert.equal(r.qualified,false);
  assert.equal(r.expiry.policy,'immediate');assert.equal(r.expiry.recordExpired,false);
  assert.equal(r.emissionBasis,'derived explicit gates; not an observation of particle births');
  assert.match(r.policySha256,/^[a-f0-9]{64}$/);
});
test('explicit inclusive/exclusive bounds and category mapping control classification',()=>{
  const {deriveRetainedReadout}=api();
  for(const [rate,code,want] of [[1.999,63,'light'],[2,63,'moderate'],[9.999,63,'moderate'],[10,63,'heavy'],[5,51,'drizzle'],[5,81,'showers']]){
    const x=input();x.decision.admittedRateMmH=rate;x.decision.code=code;assert.equal(deriveRetainedReadout(x).regime,want);
  }
  const x=input();x.policy.rules=x.policy.rules.filter(r=>r.regime!=='moderate');
  assert.throws(()=>deriveRetainedReadout(x),{code:'POLICY_GAP'});
  x.decision.code=0;assert.throws(()=>deriveRetainedReadout(x),{code:'POLICY_GAP'});
});
test('unavailable, zero and positive-withheld remain distinct with no quantitative emission',()=>{
  const {deriveRetainedReadout}=api();
  for(const [state,rate] of [['unavailable',null],['zero',0],['positive',5],['positive',null]]){
    const x=input();Object.assign(x.decision,{amountState:state,admittedRateMmH:rate,authority:'withheld'});
    const r=deriveRetainedReadout(x);assert.equal(r.amountState,state);assert.equal(r.admittedRateMmH,rate);
    assert.equal(r.categoryCode,63);assert.equal(r.regime,'none');assert.equal(r.emission,'stopped');
  }
});
test('a withheld observation with no selected category preserves unavailable instead of inventing a code',()=>{
  const {deriveRetainedReadout}=api();const x=input();
  Object.assign(x.decision,{amountState:'unavailable',admittedRateMmH:null,code:null,authority:'withheld'});
  const r=deriveRetainedReadout(x);assert.equal(r.categoryCode,null);assert.equal(r.amountState,'unavailable');
  assert.equal(r.regime,'none');assert.equal(r.emission,'stopped');
  const unsupported=input();unsupported.decision.code=null;
  assert.throws(()=>deriveRetainedReadout(unsupported),{code:'UNSUPPORTED_AUTHORITY'});
});
test('each explicit scene gate stops derived emission without erasing the admitted regime',()=>{
  const check=derive=>{for(const field of ['lightAllowsRain','motionAllowsRain','cloudAllowsRain']){
    const x=input();x.scene[field]=false;const r=derive(x);assert.equal(r.regime,'moderate');assert.equal(r.emission,'stopped',field);
  }};
  check(api().deriveRetainedReadout);
  const changed=mutant('scene.lightAllowsRain && scene.motionAllowsRain && scene.cloudAllowsRain','true && scene.motionAllowsRain && scene.cloudAllowsRain');
  assert.throws(()=>check(changed.deriveRetainedReadout),assert.AssertionError,'ignoring the light gate must be killed behaviorally');
});
test('expired or unsupported authority is disclosed as invalid rather than rewritten into apparent safety',()=>{
  const {deriveRetainedReadout}=api();const x=input();x.decision.expired=true;
  assert.throws(()=>deriveRetainedReadout(x),{code:'EXPIRED_AUTHORITY'});
  x.decision.authority='withheld';const r=deriveRetainedReadout(x);
  assert.equal(r.expiry.recordExpired,true);assert.equal(r.emission,'stopped');assert.equal(r.regime,'none');
  for(const change of [{amountState:'unavailable',admittedRateMmH:null},{amountState:'zero',admittedRateMmH:0},{amountState:'positive',admittedRateMmH:null}]){
    const y=input();Object.assign(y.decision,change);assert.throws(()=>deriveRetainedReadout(y),{code:'UNSUPPORTED_AUTHORITY'});
  }
});
test('malformed, overlapping and silently adopted policy inputs are refused',()=>{
  const {deriveRetainedReadout}=api();
  const overlap=input();overlap.policy.rules.push({codes:[63],minRateMmH:4,maxRateMmH:6,regime:'heavy'});
  assert.throws(()=>deriveRetainedReadout(overlap),{code:'POLICY_OVERLAP'});
  const omitted=input();delete omitted.policy.rules[0].maxRateMmH;
  assert.throws(()=>deriveRetainedReadout(omitted),{code:'POLICY_INVALID'});
  const adopted=input();adopted.policy.status='ADOPTED';assert.throws(()=>deriveRetainedReadout(adopted),{code:'POLICY_INVALID'});
  const bounded=input();bounded.policy.expiryPolicy='in-flight-completion';assert.throws(()=>deriveRetainedReadout(bounded),{code:'POLICY_INVALID'});
  for(const change of [{admittedRateMmH:NaN},{admittedRateMmH:-1},{amountState:'unavailable',admittedRateMmH:1},{amountState:'zero',admittedRateMmH:1}]){
    const x=input();Object.assign(x.decision,change);assert.throws(()=>deriveRetainedReadout(x),{code:'OBSERVATION_INVALID'});
  }
  const missing=input();delete missing.scene.cloudAllowsRain;assert.throws(()=>deriveRetainedReadout(missing),{code:'OBSERVATION_INVALID'});
});
test('frozen caller observations remain unchanged and proposed output is deterministic',()=>{
  const {deriveRetainedReadout}=api();const x=deepFreeze(input()),before=JSON.stringify(x);
  const first=deriveRetainedReadout(x),second=deriveRetainedReadout(x);
  assert.deepEqual(first,second);assert.equal(JSON.stringify(x),before);
  const fixture=input();fixture.decision.authority='fixture-supported';assert.equal(deriveRetainedReadout(fixture).emission,'emitting');
});
