'use strict';
// Preparation only. Never wired into native qaState, weather authority or storage.
const crypto=require('node:crypto');
const REGIMES=new Set(['drizzle','light','moderate','heavy','showers']);
const AUTHORITIES=new Set(['withheld','model-permitted','fixture-supported']);
function demand(ok,code,message){if(!ok){const error=new Error(message);error.code=code;throw error;}}
function record(x){return x!==null&&typeof x==='object'&&!Array.isArray(x);}
function keysExactly(x,keys){return Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));}
function canonical(x){if(Array.isArray(x))return x.map(canonical);if(record(x))return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));return x;}
function validatePolicy(policy){
  demand(record(policy),'POLICY_REQUIRED','An explicit proposed class/rate policy is required; there is no default regime mapping.');
  demand(keysExactly(policy,['id','status','expiryPolicy','rules'])&&typeof policy.id==='string'&&policy.id.trim()
    &&policy.status==='PROPOSED'&&policy.expiryPolicy==='immediate'&&Array.isArray(policy.rules)&&policy.rules.length>0,
    'POLICY_INVALID','Supply an identified PROPOSED immediate-expiry policy with explicit rules.');
  for(const rule of policy.rules){
    demand(record(rule)&&keysExactly(rule,['codes','minRateMmH','maxRateMmH','regime'])
      &&Array.isArray(rule.codes)&&rule.codes.length>0&&new Set(rule.codes).size===rule.codes.length
      &&rule.codes.every(c=>Number.isSafeInteger(c)&&c>=0)
      &&Number.isFinite(rule.minRateMmH)&&rule.minRateMmH>=0
      &&(rule.maxRateMmH===null||(Number.isFinite(rule.maxRateMmH)&&rule.maxRateMmH>rule.minRateMmH))
      &&REGIMES.has(rule.regime),'POLICY_INVALID','Each rule needs explicit codes, inclusive lower/exclusive upper rate bounds, and a permitted regime.');
  }
  for(let i=0;i<policy.rules.length;i++)for(let j=i+1;j<policy.rules.length;j++){
    const a=policy.rules[i],b=policy.rules[j];
    const overlap=Math.max(a.minRateMmH,b.minRateMmH)<Math.min(a.maxRateMmH??Infinity,b.maxRateMmH??Infinity);
    demand(!(overlap&&a.codes.some(c=>b.codes.includes(c))),'POLICY_OVERLAP','Two rules could classify the same category/rate observation.');
  }
  return crypto.createHash('sha256').update(JSON.stringify(canonical(policy))).digest('hex');
}
function deriveRetainedReadout(input){
  demand(record(input),'OBSERVATION_INVALID','Decision, scene and explicit policy are required.');
  const policySha256=validatePolicy(input.policy),{decision,scene,policy}=input;
  demand(record(decision)&&record(scene),'OBSERVATION_INVALID','Supplied decision and scene facts must be records.');
  const {amountState,admittedRateMmH:rate,code,authority,expired}=decision;
  demand(['positive','zero','unavailable'].includes(amountState)&&AUTHORITIES.has(authority)
    &&typeof expired==='boolean'&&(code===null||(Number.isSafeInteger(code)&&code>=0))
    &&(rate===null||(Number.isFinite(rate)&&rate>=0))
    &&['lightAllowsRain','motionAllowsRain','cloudAllowsRain'].every(k=>typeof scene[k]==='boolean'),
    'OBSERVATION_INVALID','Amount, rate, category, authority, expiry and every explicit scene gate must be observed or declared inputs.');
  demand(amountState!=='unavailable'||rate===null,'OBSERVATION_INVALID','Unavailable amount cannot carry an admitted quantitative rate.');
  demand(amountState!=='zero'||rate===null||rate===0,'OBSERVATION_INVALID','Zero amount cannot carry a positive rate.');
  demand(amountState!=='positive'||rate===null||rate>0,'OBSERVATION_INVALID','A positive amount cannot carry a zero rate.');
  const permitted=authority!=='withheld';
  demand(!(expired&&permitted),'EXPIRED_AUTHORITY','Expired permission is contradictory input; do not silently recode it as safe.');
  demand(!permitted||(amountState==='positive'&&rate!==null&&rate>0&&code!==null),'UNSUPPORTED_AUTHORITY','Quantitative rain authority lacks a supporting admitted positive rate or selected category.');
  let regime='none';
  if(permitted){
    const rules=policy.rules.filter(r=>r.codes.includes(code)&&rate>=r.minRateMmH&&(r.maxRateMmH===null||rate<r.maxRateMmH));
    demand(rules.length===1,'POLICY_GAP','The explicit proposed policy does not classify this admitted category/rate.');
    regime=rules[0].regime;
  }
  const emitting=permitted && scene.lightAllowsRain && scene.motionAllowsRain && scene.cloudAllowsRain;
  return {schema:'r0040-proposed-retained-readout-v1',proposalOnly:true,productWired:false,qualified:false,
    policyId:policy.id,policySha256,amountState,admittedRateMmH:rate,categoryCode:code,regime,
    regimeBasis:permitted?'caller-supplied proposed class/rate rules':'no quantitative regime authority; category may remain separately presented',
    emission:emitting?'emitting':'stopped',emissionBasis:'derived explicit gates; not an observation of particle births',
    expiry:{policy:policy.expiryPolicy,recordExpired:expired},
    observedAuthority:authority,sceneGates:{lightAllowsRain:scene.lightAllowsRain,motionAllowsRain:scene.motionAllowsRain,cloudAllowsRain:scene.cloudAllowsRain},
    scope:'Pure proposed diagnostic over caller-supplied facts; no product authority, pixel claim, owner acceptance or storage/network action.'};
}
module.exports={deriveRetainedReadout,validatePolicy};
