'use strict';
// Source/mechanism and finite-cohort mathematics only. This is not a renderer,
// an authority adapter, a native observation, or an adopted expiry policy.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {execFileSync}=require('node:child_process');
const MAIN='7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3';
const NATIVE_SHA256='a9545ee8b9a1d1c71422642c0cef9893047f8c9c7ba6c55fbae71d857278afce';
const PARAMS=['x0Px','y0Px','velocityXPxPerMs','velocityYPxPerMs','rateMmH','alphaPeak'];
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const finite=x=>typeof x==='number'&&Number.isFinite(x);
function need(ok,code,message){if(!ok){const e=new Error(message);e.code=code;throw e;}}
function sourceSpan(source,name,start,end){
  const a=source.indexOf(start),b=source.indexOf(end,a+start.length);
  need(a>=0&&b>a,'SOURCE_SPAN_MISSING','pinned mechanism span missing');
  const first=source.lastIndexOf('\n',a)+1,last=source.lastIndexOf('\n',b)+1;
  const lineStart=source.slice(0,first).split('\n').length,lineEnd=source.slice(0,last).split('\n').length-1;
  const text=source.split('\n').slice(lineStart-1,lineEnd).join('\n');
  return {name,lineStart,lineEnd,sha256:hash(text),text};
}
function auditRetainedSource(bytes){
  need(Buffer.isBuffer(bytes)||typeof bytes==='string','INPUT_INVALID','native source bytes required');
  need(hash(bytes)===NATIVE_SHA256,'SOURCE_MISMATCH','native source does not match the pinned retained main');
  const source=bytes.toString(),spans=[
    sourceSpan(source,'drop-style','.wfx .drop{position:absolute;','.wfx .flake{'),
    sourceSpan(source,'fall-keyframes','@keyframes fall{','@keyframes snowfall{'),
    sourceSpan(source,'condition-gates','.c[data-precip=on][data-fx=rain]','.c[data-precip=on][data-fx=snow]'),
    sourceSpan(source,'drop-construction','  for(let i=0;i<32;i++)','  for(let i=0;i<40;i++){'),
    sourceSpan(source,'withdrawal','function withdrawWeatherEffects(','function withdrawCloudState('),
    sourceSpan(source,'cloud-column-gate','function tieRainToClouds(){','// ---- ATMOSPHERE STATE')
  ];
  const by=Object.fromEntries(spans.map(s=>[s.name,s.text])),build=by['drop-construction'];
  const count=build.match(/for\(let i=0;i<(\d+);i\+\+\)/),duration=build.match(/animationDuration:\(([\d.]+)\+\(i%(\d+)\)\*([\d.]+)\)\.toFixed\((\d+)\)/),delay=build.match(/animationDelay:\(-\(i\*([\d.]+)\)\)\.toFixed\((\d+)\)/);
  const from=by['fall-keyframes'].match(/translate\(0,(-?[\d.]+)px\)/),to=by['fall-keyframes'].match(/translate\(var\(--rain-slant,0px\),(-?[\d.]+)px\)/);
  need(count&&duration&&delay&&from&&to,'SOURCE_SPAN_MISSING','pinned mechanism expression missing');
  const poolSize=Number(count[1]),cycleDurationsMs=Array.from({length:Number(duration[2])},(_,i)=>Math.round(Number((Number(duration[1])+i*Number(duration[3])).toFixed(Number(duration[4])))*1000));
  const withdrawsAllPhases=by.withdrawal.includes('c.dataset.rainLight="none"')&&by.withdrawal.includes('c.dataset.precip="off"')&&by.withdrawal.includes('c.style.setProperty(key,"0")')&&by['drop-style'].includes('display:none!important');
  return {sourceCommit:MAIN,nativeSha256:NATIVE_SHA256,sourcePath:'src/native/index.html',spans:spans.map(({text,...s})=>s),
    mechanism:{poolSize,cycleDurationsMs,latestNegativeDelayMs:Number((-(poolSize-1)*Number(delay[1])).toFixed(Number(delay[2])))*1000,
      iteration:by['drop-style'].includes('animation:fall linear infinite')?'infinite':'unrecognized',
      verticalDisplacementPx:Number(to[1])-Number(from[1]),opacityPhasePercent:[...by['fall-keyframes'].matchAll(/(\d+)%\{/g)].map(m=>Number(m[1])),
      birthDeathLedger:false,withdrawsAllPhases,cloudColumnGate:by['cloud-column-gate'].includes('_colDens[col]/mx > 0.16'),physicalTtlEstablished:false},
    evidenceKind:'pinned-source-analysis',nativeQualified:false,physicalQualified:false};
}
function options(input){
  need(input&&finite(input.expiryMs)&&finite(input.maxLifetimeMs)&&input.maxLifetimeMs>0&&['immediate','finite-completion'].includes(input.policy),'INPUT_INVALID','finite expiry, declared positive lifetime bound and explicit policy required');
  return {expiryMs:input.expiryMs,maxLifetimeMs:input.maxLifetimeMs,policy:input.policy};
}
function normalizeDrop(input,maxLifetimeMs){
  need(input&&typeof input.id==='string'&&input.id.length>0&&input.id.length<=128&&finite(input.birthMs)&&finite(input.ttlMs)&&input.ttlMs>0&&input.ttlMs<=maxLifetimeMs&&input.params,'INPUT_INVALID','finite, identified, bounded droplet required');
  need(PARAMS.every(k=>finite(input.params[k]))&&input.params.rateMmH>0&&input.params.alphaPeak>=0&&input.params.alphaPeak<=1,'INPUT_INVALID','explicit finite admitted parameters required');
  const params=Object.freeze(Object.fromEntries(PARAMS.map(k=>[k,input.params[k]]))),deathMs=input.birthMs+input.ttlMs;
  need(finite(deathMs)&&finite(params.x0Px+params.velocityXPxPerMs*input.ttlMs)&&finite(params.y0Px+params.velocityYPxPerMs*input.ttlMs),'INPUT_INVALID','trajectory endpoint must remain finite');
  return Object.freeze({id:input.id,birthMs:input.birthMs,ttlMs:input.ttlMs,deathMs,params});
}
function cssShapedAlpha(phase,peak){return peak*(phase<0.22?phase/0.22:phase<=0.6?1:(1-phase)/0.4);}
function createCohort(input){
  const {expiryMs,maxLifetimeMs,policy}=options(input),admitted=new Map();let lastMs=-Infinity;
  function advance(timeMs){need(finite(timeMs),'INPUT_INVALID','finite model time required');need(timeMs>=lastMs,'TIME_REWIND','model time cannot rewind');lastMs=timeMs;}
  return Object.freeze({
    admit(value){
      const item=normalizeDrop(value,maxLifetimeMs),{birthMs}=item;advance(birthMs);
      if(birthMs >= expiryMs)return Object.freeze({admitted:false,id:item.id,reason:'AUTHORITY_EXPIRED'});
      need(!admitted.has(item.id),'DUPLICATE_ID','an admitted identity cannot renew its parameters or lifetime');
      admitted.set(item.id,item);return Object.freeze({admitted:true,id:item.id,birthMs,deathMs:item.deathMs});
    },
    observe(timeMs){
      advance(timeMs);const authorityActive=timeMs<expiryMs,particles=[];
      for(const item of admitted.values()){
        const alive=item.birthMs<=timeMs&&timeMs < item.deathMs;
        if(!alive||(policy==='immediate'&&!authorityActive))continue;
        const elapsed=timeMs-item.birthMs;
        particles.push({id:item.id,birthMs:item.birthMs,ttlMs:item.ttlMs,deathMs:item.deathMs,params: item.params,
          xPx:item.params.x0Px+item.params.velocityXPxPerMs*elapsed,yPx:item.params.y0Px+item.params.velocityYPxPerMs*elapsed,
          alpha:cssShapedAlpha(elapsed/item.ttlMs,item.params.alphaPeak)});
      }
      return {timeMs,policy,newEmissionAllowed:authorityActive,factualRateLabelAllowed:authorityActive,particles,
        requiresOwnerAmendment:policy==='finite-completion',researchOnly:true,productWired:false,nativeQualified:false,physicalQualified:false,ownerAccepted:false};
    }
  });
}
// This verifier takes the original admitted input separately. It never trusts
// a sampled death time or parameter readout to define the expected trajectory.
function verifyTrace(input){
  const {expiryMs,maxLifetimeMs,policy}=options(input);
  need(Array.isArray(input.admitted)&&Array.isArray(input.observations)&&input.observations.length>0,'INPUT_INVALID','original admissions and nonempty observations required');
  const original=input.admitted.map(x=>normalizeDrop(x,maxLifetimeMs)),byId=new Map(original.map(x=>[x.id,x]));
  need(byId.size===original.length&&original.every(x=>x.birthMs<expiryMs),'INPUT_INVALID','original cohort must have distinct pre-expiry admissions');
  const violations=[];let previous=-Infinity;
  for(const row of input.observations){
    need(row&&finite(row.timeMs)&&Array.isArray(row.particles),'INPUT_INVALID','finite original observation required');
    need(row.timeMs>=previous,'TIME_REWIND','trace time cannot rewind');previous=row.timeMs;
    const rowViolations=[],add=(code,id=null)=>rowViolations.push({timeMs:row.timeMs,code,id});
    const allowed=row.timeMs<expiryMs;
    if(row.newEmissionAllowed!==allowed||row.factualRateLabelAllowed!==allowed)add('EXPIRED_AUTHORITY');
    const expected=new Set(original.filter(d=>row.timeMs>=d.birthMs&&row.timeMs<d.birthMs+d.ttlMs&&(policy==='finite-completion'||allowed)).map(d=>d.id)),seen=new Set();
    for(const actual of row.particles){
      need(actual&&typeof actual.id==='string','INPUT_INVALID','identified particle observation required');
      if(seen.has(actual.id))add('DUPLICATE_PARTICLE',actual.id);seen.add(actual.id);
      const prior=byId.get(actual.id);if(!prior){add('UNADMITTED_PARTICLE',actual.id);continue;}
      if(!expected.has(actual.id))add(row.timeMs>=prior.deathMs?'PAST_ORIGINAL_DEATH':'POLICY_MEMBERSHIP',actual.id);
      if(actual.birthMs!==prior.birthMs||actual.ttlMs!==prior.ttlMs||actual.deathMs!==prior.birthMs+prior.ttlMs)add('DEATH_RENEWAL',actual.id);
      if(!actual.params||PARAMS.some(k=>actual.params[k]!==prior.params[k]))add('PARAMETER_RENEWAL',actual.id);
      const elapsed=row.timeMs-prior.birthMs,phase=elapsed/prior.ttlMs,p=prior.params;
      const expectedAlpha=p.alphaPeak*(phase<0.22?phase/0.22:phase>0.6?(1-phase)/0.4:1);
      const equal=(a,b)=>finite(a)&&Math.abs(a-b)<=1e-8;
      if(!equal(actual.xPx,p.x0Px+p.velocityXPxPerMs*elapsed)||!equal(actual.yPx,p.y0Px+p.velocityYPxPerMs*elapsed)||!equal(actual.alpha,expectedAlpha))add('TRAJECTORY',actual.id);
    }
    for(const id of expected)if(!seen.has(id))add('MISSING_PARTICLE',id);
    violations.push(...rowViolations);
  }
  const lastDeathMs=Math.max(expiryMs,...original.map(x=>x.deathMs));
  const coverage={beforeExpiry:input.observations.some(x=>x.timeMs<expiryMs),atExpiry:input.observations.some(x=>x.timeMs===expiryMs),atOrAfterLastDeath:input.observations.some(x=>x.timeMs>=lastDeathMs)};
  coverage.complete=Object.values(coverage).every(Boolean);
  return {status:violations.length?'VIOLATIONS':coverage.complete?'CONFORMS_TO_DECLARED_MODEL':'INCOMPLETE_MODEL_TRACE',violations,coverage,
    originalAdmissionSha256:hash(JSON.stringify(original)),researchOnly:true,nativeQualified:false,physicalQualified:false,ownerAccepted:false};
}
function runInvestigation(nativeBytes){
  const source=auditRetainedSource(nativeBytes),lifetimes=[180,...source.mechanism.cycleDurationsMs,1150],phases=[0,0.001,0.22,0.6,0.999,1],cells=[];
  for(const policy of ['immediate','finite-completion'])for(const ttlMs of lifetimes)for(const phaseFraction of phases){
    const expiryMs=2000,birthMs=expiryMs-ttlMs*phaseFraction,cohort=createCohort({expiryMs,maxLifetimeMs:1150,policy});
    const input={id:'cohort-1',birthMs,ttlMs,params:{x0Px:0,y0Px:-10,velocityXPxPerMs:0.02,velocityYPxPerMs:142/ttlMs,rateMmH:5,alphaPeak:0.5}};
    const observations=[];
    if(phaseFraction===0)observations.push(cohort.observe(expiryMs-1));
    const receipt=cohort.admit(input),admitted=receipt.admitted?[input]:[];
    const deathMs=birthMs+ttlMs,remainingAtExpiryMs=receipt.admitted?Math.max(0,deathMs-expiryMs):0;
    const times=[expiryMs,expiryMs+remainingAtExpiryMs/2,Math.max(expiryMs,deathMs),Math.max(expiryMs,deathMs)+1];
    if(phaseFraction>0)times.push((birthMs+expiryMs)/2);
    for(const t of [...new Set(times)].sort((a,b)=>a-b))observations.push(cohort.observe(t));
    const trace=verifyTrace({expiryMs,maxLifetimeMs:1150,policy,admitted,observations});
    cells.push({id:`${policy}-ttl${ttlMs}-phase${phaseFraction}`,policy,ttlMs,phaseFraction,birthAdmitted:receipt.admitted,remainingAtExpiryMs,admitted,observations,trace});
  }
  const finiteCells=cells.filter(x=>x.policy==='finite-completion');
  return {schema:'r0040-inflight-research-v1',status:'SOURCE_AND_ANALYTICAL_RESEARCH',source,
    assumptions:{expiryInstant:'first expired instant, not the last inclusive valid instant',timeUnit:'ms',positionUnit:'CSS px in an analytical plane',rateUnit:'mm/h admitted input, not measured weather',
      motion:'constant declared velocity and immutable lifetime',opacity:'declared CSS-shaped envelope; no optical or light calibration',
      extraLifetimeInputsMs:[180,1150],extraLifetimeBasis:'historical research range used as sensitivity inputs, not a measured bound'},
    cells,modelViolationCount:cells.reduce((n,c)=>n+c.trace.violations.length,0),
    bounds:{cssCycleSupremumMs:Math.max(...source.mechanism.cycleDurationsMs),sampledCssMaxRemainingMs:Math.max(...finiteCells.filter(x=>source.mechanism.cycleDurationsMs.includes(x.ttlMs)).map(x=>x.remainingAtExpiryMs)),sampledDeclaredMaxRemainingMs:Math.max(...finiteCells.map(x=>x.remainingAtExpiryMs))},
    claims:{sourceMechanismAudited:true,declaredModelOnly:true,physicalPlausibilityEstablished:false,nativeNaturalnessEstablished:false,g4Decided:false,productWired:false,ownerAccepted:false}};
}
module.exports={auditRetainedSource,createCohort,verifyTrace,runInvestigation};
if(require.main===module){
  try{
    need(process.argv.length<=3,'INPUT_INVALID','provide at most one authored native source path');
    let bytes;
    try{
      bytes=process.argv[2]
        ?fs.readFileSync(process.argv[2])
        :execFileSync('git',['show',MAIN+':src/native/index.html'],{cwd:path.resolve(__dirname,'../../..')});
    }catch{need(false,'SOURCE_READ_FAILED','cannot read the explicit source or pinned historical Git blob');}
    const result=runInvestigation(bytes);process.stdout.write(JSON.stringify(result,null,2)+'\n');process.exitCode=result.modelViolationCount?1:0;
  }catch(error){process.stderr.write(JSON.stringify({status:'ERROR',code:error.code||'RESEARCH_ERROR',message:error.message})+'\n');process.exitCode=2;}
}
