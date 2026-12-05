'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),path=require('node:path'),fs=require('node:fs');
const file=path.join(__dirname,'../tools/qa/r0040/native-fixtures.cjs');
function api(){assert(fs.existsSync(file),'native fixture transport must exist');return require(file);}
async function loaded(options={}){
  const {installFixture}=api();let now=Date.parse('2030-01-01T00:00:00Z');
  const Clock=class extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}};
  let calls=0;const c=vm.createContext({Date:Clock,URL,Response,Promise,setTimeout,clearTimeout,performance:{now:()=>now},
    location:{href:'http://127.0.0.1/'},fetch:async()=>{calls++;throw Error('unexpected provider escape');}});c.window=c;
  c.options={utc:options.expiry?'2026-11-15T09:14:10Z':'2026-11-15T09:00:00Z',code:63,amount:1.25,wind:5,direction:270,gust:null,expiry:false,prayers:{},...options};
  vm.runInContext('('+installFixture.toString()+')(options)',c);
  return {c,advance:ms=>{now+=ms;},calls:()=>calls};
}
test('native fixtures preserve null, zero, own interval and model provenance without a provider request',async()=>{
  for(const amount of [null,0,1.25]){
    const {c,calls}=await loaded({amount});const r=await c.fetch('https://api.open-meteo.com/v1/forecast');const b=await r.json();
    assert.equal(b.current.precipitation,amount);assert.equal(b.current.interval,900);assert.equal(b.current.weather_code,63);assert.equal(calls(),0);
  }
});
test('fixture astronomy Date advances at 1x while original performance clock remains untouched',async()=>{
  const {c,advance}=await loaded();const originalPerf=c.performance;const start=vm.runInContext('Date.now()',c);advance(73);
  assert.equal(vm.runInContext('Date.now()',c)-start,73);assert.equal(c.performance,originalPerf);
});
test('T2 provider failure and unchanged original source time survive renewal attempts',async()=>{
  const {c,advance}=await loaded({expiry:true,providerFailure:true});
  const a=await(await c.fetch('https://api.open-meteo.com/v1/forecast')).json();
  assert.equal(Date.parse(a.current.time+'+03:00')+900000-Date.parse(c.options.utc),50000);
  advance(51000);const r=await c.fetch('https://api.open-meteo.com/v1/forecast');
  assert.equal(r.status,503);assert.equal(c.__r40Provider[0].sourceTime,a.current.time);assert.equal(c.__r40Provider[1].status,503);
});
test('T2 refuses an anchor whose minute-only provider syntax would silently change the expiry deadline',async()=>{
  await assert.rejects(loaded({expiry:true,utc:'2026-11-15T09:00:00Z'}),/exact minute/);
});
test('fixture transport does not forward unrecognized remote hosts',async()=>{
  const {c,calls}=await loaded();await assert.rejects(c.fetch('https://unapproved.invalid/data'),/isolation/);assert.equal(calls(),0);
});
test('horizon anchor may be set once before acquisition without touching original performance and is absent in T2',async()=>{
  const {c,advance}=await loaded({horizon:'sunrise',crossingUtc:'2026-11-15T03:41:05.280Z'});
  const target=Date.parse(c.options.crossingUtc)-7500,performanceClock=c.performance;
  assert.equal(typeof c.__r40SetHorizonUtc,'function');c.__r40SetHorizonUtc(target);
  assert.equal(vm.runInContext('Date.now()',c),target);advance(100);assert.equal(vm.runInContext('Date.now()',c),target+100);
  assert.equal(c.performance,performanceClock);assert.equal(c.__r40FixtureClock.interventions.length,1);
  assert.throws(()=>c.__r40SetHorizonUtc(target),/one-use/);
  assert.equal((await loaded({expiry:true})).c.__r40SetHorizonUtc,undefined);
});
