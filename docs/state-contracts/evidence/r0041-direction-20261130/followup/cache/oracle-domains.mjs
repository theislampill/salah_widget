/** Domain-only post-analysis: no cache or scheduler resimulation. */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {HERE,phaseBoundaries,POLL} from './model.mjs';
const annual=JSON.parse(fs.readFileSync(path.join(HERE,'annual-results.json'),'utf8'));
const oraclePath=path.join(HERE,'../../astronomy/horizons_comparison.json'),oracle=JSON.parse(fs.readFileSync(oraclePath,'utf8'));
const start=Date.parse(annual.fixture.start),end=Date.parse(annual.fixture.end),iso=t=>new Date(t).toISOString();
const S=phaseBoundaries(start,end).roots.map(r=>Math.ceil((r.at-start)/POLL)*POLL+start);
const jdMs=jd=>(jd-2440587.5)*86400000;
const D=oracle.extrema.map(r=>Math.ceil((jdMs(r.horizons_jd_utc)-start)/POLL)*POLL+start);
if(S.length!==25||D.length!==25)throw Error('Expected25 root pair domains');
const WS=annual.domains.wrong.map(x=>({start:Date.parse(x.start),end:Date.parse(x.end)}));
const residual=S.map((t,i)=>({start:Math.min(t,D[i]),end:Math.max(t,D[i])})).filter(x=>x.end>x.start);
const uncertain=oracle.extrema.map(r=>{
  const [a,b]=r.horizons_bracket_jd_utc.map(jdMs),first=Math.ceil((a-start)/POLL)*POLL+start;
  return {start:first,end:first<=b?Math.floor((b-start)/POLL)*POLL+start+POLL:first};
}).filter(x=>x.end>x.start);
const inside=(t,xs)=>xs.some(x=>x.start<=t&&t<x.end);
const knots=[...new Set([start,end,...WS.flatMap(x=>[x.start,x.end]),...residual.flatMap(x=>[x.start,x.end]),...uncertain.flatMap(x=>[x.start,x.end])])].sort((a,b)=>a-b);
function select(predicate){const out=[];let a=null;for(let i=0;i<knots.length-1;i++){const t=knots[i];if(predicate(t)){if(a===null)a=t;}else if(a!==null){out.push({start:a,end:t});a=null;}}if(a!==null)out.push({start:a,end});return out;}
const WD=select(t=>inside(t,WS)!==inside(t,residual));
const WDstrict=select(t=>inside(t,WD)&&!inside(t,uncertain)),Rstrict=select(t=>inside(t,residual)&&!inside(t,uncertain));
const freshWrongOutsideWD=select(t=>inside(t,WS)&&inside(t,residual)&&!inside(t,WD)&&!inside(t,uncertain));
const bothWrong=select(t=>inside(t,WD)&&inside(t,residual)&&!inside(t,uncertain));
const hours=xs=>xs.reduce((s,x)=>s+x.end-x.start,0)/3600000;
const serialize=xs=>xs.map(x=>({startUtc:iso(x.start),endUtc:iso(x.end),seconds:(x.end-x.start)/1000}));
const output={evidenceClass:'Exact250ms domain algebra for retained held-:37 fixture, using retained DE441 root brackets; no scheduler resimulation or pixel claim',fixture:annual.fixture,
  definitions:{W_S:'Main effective lead differs from candidate Schlyter analytic direction. This is the actual direct target-law forcing of full-lead cache replay, not independent oracle authority.',W_DE441:'Main effective lead differs from retained DE441 root-sign schedule. Midpoint schedule and bracket-excluded definite set are reported separately.',R:'Candidate Schlyter analytic direction differs from retained DE441 root-sign schedule. It is a model-timing residual, not cache history.',U_DE:'Quarter-second polls that lie within a retained DE441 root localization bracket; removed from definite comparisons. It is measurement localization, not an authority dead band or a new Schlyter model allowance.',identity:'Outside U_DE, W_S = symmetric difference(W_DE441,R), since all three effective directions are +/-1.',scope:'The measured W_S-exit H is not qualification of an independent W_DE441-only pixel amendment. Fresh wrong candidate targets can occur outside W_DE441, and existing caches carry additional H.'},
  W_S_hours:hours(WS),W_DE441_midpoint_hours:hours(WD),W_DE441_definite_hours:hours(WDstrict),R_midpoint_hours:hours(residual),R_definite_hours:hours(Rstrict),uncertainPollSeconds:hours(uncertain)*3600,
  freshCandidateWrongWhileMainCorrectDefiniteHours:hours(freshWrongOutsideWD),bothMainAndCandidateWrongDefiniteHours:hours(bothWrong),
  intervals:{W_S:serialize(WS),W_DE441_midpoint:serialize(WD),W_DE441_definite:serialize(WDstrict),R_midpoint:serialize(residual),R_definite:serialize(Rstrict),U_DE:serialize(uncertain),freshCandidateWrongWhileMainCorrect:serialize(freshWrongOutsideWD)},
  hashes:{oracle:crypto.createHash('sha256').update(fs.readFileSync(oraclePath)).digest('hex'),annual:crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE,'annual-results.json'))).digest('hex'),script:crypto.createHash('sha256').update(fs.readFileSync(path.join(HERE,'oracle-domains.mjs'))).digest('hex')}};
fs.writeFileSync(path.join(HERE,'oracle-domains.json'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify(Object.fromEntries(Object.entries(output).filter(([k])=>k.endsWith('Hours')||k.endsWith('_hours')||k==='uncertainPollSeconds')),null,2));
