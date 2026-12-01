/** Recovered evidence must reproduce the retained pre-interruption measurements. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import assert from 'node:assert/strict';
import {HERE} from './model.mjs';
const get=f=>JSON.parse(fs.readFileSync(path.join(HERE,f),'utf8'));
const previous=get('recovery-checkpoint.json'),annual=get('annual-results.json'),history=get('history-results.json'),oracle=get('oracle-domains.json'),replays=get('replays.json'),trace=get('final-model-trace-check.json');
const checks=[];
function same(label,actual,expected,tolerance=0){assert(typeof actual==='number'&&typeof expected==='number'?Math.abs(actual-expected)<=tolerance:actual===expected,label+': '+actual+' != '+expected);checks.push({label,actual,expected,matched:true});}
for(const old of previous.annualRows){const now=annual.rows.find(x=>x.policy===old.policy);assert(now);for(const k of ['submissions','adoptions','cancelled','scopeInvalidations'])same(old.policy+'.'+k,now[k],old[k]);same(old.policy+'.initialSeconds',now.postFirstRefinedAbsentMs/1000,old.initialSeconds);same(old.policy+'.targetDifferentHours',now.acceptedTargetDifferentHours,old.targetDifferentHours,1e-9);}
const row=p=>history.rows.find(x=>x.policy===p),old=previous.history;
same('originalHybridYearCensoredTails',row('mixed-taper-current-band').wholeYearCensoredTails,old.originalHybridYearCensoredTails);
same('originalHybridMaxQualifiedSeconds',row('mixed-taper-current-band').qualifiedMaximumHistorySeconds,null);
same('originalHybridLargestFiniteSeconds',row('mixed-taper-current-band').largestObservedFiniteDurableHistorySeconds,old.originalHybridLargestFiniteSeconds);
same('originalHybridHUnionHours',row('mixed-taper-current-band').unionForcingHistoryHours,old.originalHybridHUnionHours,1e-9);
same('recordBandMaxSeconds',row('mixed-taper-record-band').qualifiedMaximumHistorySeconds,old.recordBandMaxSeconds);
same('recordBandHUnionHours',row('mixed-taper-record-band').unionForcingHistoryHours,old.recordBandHUnionHours,1e-9);
same('mixedFullW_SMaxSeconds',row('mixed-full-lead').qualifiedMaxForcingExitHistorySeconds,old.mixedFullW_SMaxSeconds);
same('mixedFullW_SHUnionHours',row('mixed-full-lead').unionForcingHistoryHours,old.mixedFullW_SHUnionHours,1e-9);
const r=row('mixed-taper-shadow-main-rendezvous');same('rendezvousMaxSeconds',r.qualifiedMaximumHistorySeconds,old.rendezvousMaxSeconds);same('rendezvousHUnionHours',r.unionForcingHistoryHours,old.rendezvousHUnionHours,1e-9);same('rendezvousAll25BeforeNextT',r.localTailsRejoinedBeforeNextT===25,true);same('rendezvousAdditionalInitialSecondsVsRecord',r.postFirstRefinedAbsentSeconds-row('mixed-taper-qualified-dispatch').postFirstRefinedAbsentSeconds,old.rendezvousAdditionalInitialSecondsVsRecord);same('rendezvousMaxInitialReplacementsPerH',r.maximumInitialReplacementsWithinOneH,old.rendezvousMaxInitialReplacementsPerH);same('rendezvousMaxInitialSecondsPerH',r.maximumInitialTierSecondsWithinOneH,old.rendezvousMaxInitialSecondsPerH);same('rendezvousTPlusHIntervalsWithMoreJobs',r.forcingPlusHistoryIntervalsWithMoreSubmissionsThanMain,old.rendezvousTPlusHIntervalsWithMoreJobs);same('rendezvousMaxTPlusHJobIncrease',r.maximumForcingPlusHistorySubmissionIncrease,old.rendezvousMaxTPlusHJobIncrease);
for(const [k,v] of Object.entries(previous.domains))same('domain.'+k,oracle[k],v,1e-12);
same('vmTraceCases',trace.cases,65);same('allVmTracesMatched',trace.allMatched,true);
const primary=replays.rows.filter(x=>x.case==='feb-primary');same('primary main submissions',primary[0].vm.stats.submissions,2);same('primary main adoptions',primary[0].vm.stats.adoptions,1);same('primary sign submissions',primary[1].vm.stats.submissions,30);same('primary sign adoptions',primary[1].vm.stats.adoptions,0);
const hashes=Object.fromEntries(['annual-results.json','history-results.json','oracle-domains.json','replays.json','boundaries.json','rendezvous-validation.json','final-model-trace-check.json','model.mjs'].map(f=>[f,crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE,f))).digest('hex')]));
const output={evidenceClass:'Fresh regeneration after workspace interruption compared against retained verified aggregate outputs, with65 fresh exact-host VM cases',productPin:previous.productPin,allMatched:true,checks:checks.length,priorAnnualSha256:previous.priorAnnualSha256,priorModelSha256:previous.priorModelSha256,newHashes:hashes,detail:checks,limits:['Old raw result bytes were lost; byte identity to old annual JSON is not asserted.','Source reconstruction and elapsed-time/hash fields can differ; the stated numerical aggregate results are compared explicitly.']};
fs.writeFileSync(path.join(HERE,'recovery-verification.json'),JSON.stringify(output,null,2)+'\n');console.log(JSON.stringify({allMatched:true,checks:checks.length,newHashes:hashes}));
