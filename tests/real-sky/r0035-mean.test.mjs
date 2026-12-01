import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as actual from '../../real-sky/native-scintillation.mjs';

const source=fs.readFileSync(new URL('../../real-sky/native-scintillation.mjs',import.meta.url),'utf8');
const T0=Date.parse('2026-11-15T20:00:00Z')/1000;
const cap=.005;
function mean(m,id,t,alt,hz=20){let sum=0;for(let i=0;i<60*hz;i++)sum+=m.stellarScintillationFactor(id,t+i/hz,alt)-1;return sum/(60*hz);}
function witness(m){assert(Math.abs(mean(m,'hyg:3035',T0,3))<=cap,'hyg:3035 must meet the retained absolute 0.005 cap');}
function life(m){
 for(const id of ['hyg:3035','hyg:A','Sirius']){
  const f=m.stellarScintillationFactor(id,T0,20);
  for(const dt of [10,60])assert(Math.abs(m.stellarScintillationFactor(id,T0+dt,20)-f)>.001,id+' remains distinguishable at '+dt+' seconds');
 }
 assert.notEqual(m.stellarScintillationFactor('hyg:1',T0,20),m.stellarScintillationFactor('hyg:2',T0,20));
}
function bound(m){
 let maximum=0;for(const id of ['hyg:3035','hyg:A','Sirius'])for(let i=0;i<1200;i++)maximum=Math.max(maximum,Math.abs(m.stellarScintillationFactor(id,T0+i/20,3)-1));
 assert(maximum<=.3+1e-12,'the output bound is unchanged');assert(maximum>.1,'zero or negligible modulation cannot pass');
}
async function mutated(from,to){assert.equal(source.split(from).length,2,'unique seeded location');return import('data:text/javascript;base64,'+Buffer.from(source.replace(from,to).replace("from './native-measurement.mjs'",'from '+JSON.stringify(new URL('../../real-sky/native-measurement.mjs',import.meta.url).href))).toString('base64'));}

test('R0035-MEAN-01 historical hyg:3035 RED is repaired at the prior 0.005 cap',()=>witness(actual));
test('R0035-MEAN-02 original 60 IDs and five altitudes retain the prior absolute cap',()=>{
 let worst=0;
 for(let s=0;s<60;s++)for(const alt of [3,10,30,60,89])worst=Math.max(worst,Math.abs(mean(actual,'hyg:'+(1000+s*37),T0,alt)));
 assert(worst<=cap,'all original windows: '+worst);
});
test('R0035-MEAN-03 independent epochs, phases, IDs and admitted 10/20/60Hz uniform grids',()=>{
 for(const start of [0,1435239932.271,T0+17.123,T0+86400.019])for(const id of ['hyg:0','hyg:7083','hyg:120404','α-scope-control'])for(const alt of [3,30,89])for(const hz of [10,20,60]){
  const bias=Math.abs(mean(actual,id,start,alt,hz));assert(bias<=cap,JSON.stringify({id,start,alt,hz,bias}));
 }
});
test('R0035-MEAN-04 finite-lag boundary identity gives a population-independent 60s bound',()=>{
 // q is the bounded existing surrogate; this checks the cancellation identity,
 // not an empirical tolerance fitted to the sampled star population.
 const raw=(id,t,alt)=>Math.max(-.3,Math.min(.3,actual.scintillationRms(alt)*actual.scintillationSeries(id,t)));
 for(const hz of [10,20,60])for(const start of [0,T0+.137])for(const id of ['hyg:3035','hyg:7083']){
  const lag=hz/2,n=60*hz;let boundary=0;
  for(let j=0;j<lag;j++)boundary+=(raw(id,start+(n-lag+j)/hz,3)-raw(id,start+(-lag+j)/hz,3))/(2*n);
  const observed=mean(actual,id,start,3,hz);
  assert(Math.abs(observed-boundary)<2e-6,'uniform-grid telescoping, including binary64 UTC resolution');
  assert(Math.abs(observed)<=.0025+2e-6,'stronger mathematical bound leaves room below the proposed cap');
 }
});
test('R0035-MEAN-05 same-star 10s/60s changes, identity and hard amplitude bound survive',()=>{life(actual);bound(actual);});
test('R0035-MEAN-06 altitude dependence survives the DC-rejection filter',()=>{
 const variance=alt=>{let sum=0;for(let s=0;s<20;s++)for(let j=0;j<1200;j++){const d=actual.stellarScintillationFactor('hyg:'+s,T0+j/20,alt)-1;sum+=d*d;}return sum/24000;};
 assert(variance(10)>variance(45)&&variance(45)>variance(85));
 for(const alt of [-10,0])assert.equal(actual.stellarScintillationFactor('hyg:3035',T0,alt),1);
});
test('R0035-MEAN mutant: removing DC rejection revives the actual old failure',async()=>{
 const m=await mutated('return 1+(bounded(tSeconds)-bounded(tSeconds-scintModel.dcLagSeconds))/2;','return 1+bounded(tSeconds);');assert.throws(()=>witness(m));witness(actual);
});
test('R0035-MEAN mutant: final positive DC offset cannot be hidden by a correct underlying series',async()=>{
 const m=await mutated('return 1+(bounded(tSeconds)-bounded(tSeconds-scintModel.dcLagSeconds))/2;','return 1.006+(bounded(tSeconds)-bounded(tSeconds-scintModel.dcLagSeconds))/2;');assert.throws(()=>witness(m));
});
test('R0035-MEAN mutant: a zero lag cannot pass by cancelling all motion',async()=>{
 const m=await mutated('dcLagSeconds:.5','dcLagSeconds:0');assert.throws(()=>life(m));
});
test('R0035-MEAN mutant: doubling the difference violates the preserved hard bound',async()=>{
 const m=await mutated('return 1+(bounded(tSeconds)-bounded(tSeconds-scintModel.dcLagSeconds))/2;','return 1+bounded(tSeconds)-bounded(tSeconds-scintModel.dcLagSeconds);');assert.throws(()=>bound(m));
});
