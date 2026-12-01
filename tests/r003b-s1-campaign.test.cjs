'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {campaign,cells,recipe}=require('../tools/qa/r003b_s1_campaign.cjs');
const {validateCampaign}=require('../tools/qa/r003b_campaign_common.cjs');
test('campaign declares every numbered row and every required scene, weather, engine and DPR',()=>{
  assert.doesNotThrow(()=>validateCampaign(campaign,cells));
  for(const engine of ['chromium','firefox','webkit']){
    for(const scene of ['owner','day','fajr','night'])assert.ok(cells.some(c=>c.engine===engine&&c.kind==='geometry'&&c.scene===scene&&c.dpr===1));
    for(const weather of ['cloud50','overcast','rain63','thunder95precip5'])assert.ok(cells.some(c=>c.engine===engine&&c.kind==='weather'&&c.weather===weather));
    for(const dpr of [1.25,1.5,2])assert.ok(cells.some(c=>c.engine===engine&&c.dpr===dpr));
    for(const phase of ['crescent','half','gibbous','full','new'])assert.ok(cells.some(c=>c.engine===engine&&c.moonPhase===phase));
    for(const kind of ['geometry','weather','registration','handoff'])assert.ok(cells.some(c=>c.engine===engine&&c.kind===kind&&c.diagnostic));
  }
});
test('every recipe is a fragment accepted by the shared transport, with real precipitation fixtures',()=>{
  for(const c of cells.filter(c=>c.kind!=='external')){
    const r=recipe(c);assert.ok(r.hash.startsWith('#'),'shared transport requires # in '+c.id);
    const p=new URLSearchParams(r.hash.slice(1));assert.equal(p.get('units'),'c');assert.equal(p.get('simTemp'),'24');
    if(c.weather==='thunder95precip5'){assert.equal(p.get('simWx'),'95');assert.equal(p.get('simPrecip'),'5');assert.equal(r.weather.precipitation,5);}
    if(c.weather==='rain63')assert.equal(p.get('simWx'),'63');
  }
});
test('ordinary first-paint and native timing do not inherit static simTime or held preview',()=>{
  const c=cells.find(c=>c.kind==='handoff'),r=recipe(c,{running:true,holdMs:0}),p=new URLSearchParams(r.hash.replace(/^#/,''));
  assert.equal(p.has('simTime'),false);assert.equal(p.has('timeScale'),false);assert.equal(r.clockMode,'running');assert.equal(r.waitUntil,'commit');
});
test('roomy shadow assay is additional and never silently changes the primary wrapper',()=>{
  const base=recipe(cells.find(c=>c.id==='primary-chromium-owner')),extra=recipe(cells.find(c=>c.id==='shadow-chromium-1'));
  assert.equal(base.host,true);assert.deepEqual(extra.host,{iframeWidth:445,iframeHeight:650,cardInset:60});
});
test('headed Firefox hardware/software preferences are distinct disclosed cells',()=>{
  const hw=recipe(cells.find(c=>c.id==='headed-firefox-hw')),sw=recipe(cells.find(c=>c.id==='headed-firefox-sw'));
  assert.equal(hw.headless,false);assert.equal(sw.headless,false);assert.equal(hw.firefoxUserPrefs['gfx.webrender.all'],true);assert.equal(hw.firefoxUserPrefs['gfx.webrender.software'],false);assert.equal(sw.firefoxUserPrefs['gfx.webrender.software'],true);
});
test('wet cells refuse dry or downgraded weather even if the URL names thunder',()=>{
  const check=require('../tools/qa/r003b_s1_campaign.cjs').weatherAdmission;assert.equal(typeof check,'function');
  assert.equal(check('thunder95precip5',{rawCode:95,modelPrecipMm:5,activePrecip:true,activeThunder:true}),true);
  assert.equal(check('thunder95precip5',{rawCode:95,modelPrecipMm:0,activePrecip:false,activeThunder:false}),false);
  assert.equal(check('thunder95precip5',{rawCode:95,modelPrecipMm:5,activePrecip:true,activeThunder:false}),false);
  assert.equal(check('rain63',null),false);
});
test('headed Firefox aggregate preserves required row FAIL even when the glass path is inconclusive',()=>{
  const aggregate=require('../tools/qa/r003b_s1_campaign.cjs').headedFirefoxVerdict;assert.equal(typeof aggregate,'function');
  const rows=['S1-02','S1-03','S1-06'].map(id=>({id,verdict:'PASS'})),glass=[{stage:'preview',verdict:'PASS'},{stage:'refined',verdict:'PASS'}];
  assert.equal(aggregate(rows,glass).verdict,'PASS');
  for(const id of ['S1-03','S1-06'])assert.equal(aggregate(rows.map(r=>r.id===id?{...r,verdict:'FAIL'}:r),[{stage:'preview',verdict:'INCONCLUSIVE'},{stage:'refined',verdict:'PASS'}]).verdict,'FAIL');
  assert.equal(aggregate(rows.slice(1),glass).verdict,'NOT RUN');assert.equal(aggregate(rows,glass.slice(1)).verdict,'NOT RUN');
});
test('registration wiring checkpoints candidate feature failure before later mutant acquisition fails',async()=>{
  const K=require('../tools/qa/r003b_s1_capture.cjs'),C=require('../tools/qa/r003b_s1_compare.cjs'),driver=require('../tools/qa/r003b_s1_campaign.cjs'),saved={collect:K.collectS1Registration,mutant:K.collectRegistrationMutant,observe:C.observeRegistrationFailures},events=[],rows=[];
  try{
    K.collectS1Registration=async options=>{const value={role:options.subject.role};if(value.role==='candidate')events.push('candidate-feature');options.onRegistration?.(value);if(value.role==='candidate')events.push('candidate-acquired');return value;};
    C.observeRegistrationFailures=options=>{events.push('observed-failure');options.recordRows([{id:'S1-07',verdict:'FAIL',reason:'controlled field failure',evidence:[]}]);return{rows:[]};};
    K.collectRegistrationMutant=async()=>{events.push('mutant');throw Error('later mutant acquisition failed');};
    const cell=cells.find(c=>c.kind==='registration'&&c.variant==='halo');
    await assert.rejects(()=>driver.runCell({cell,outputDir:'boundary-only',openSubject:async role=>({role,close:async()=>{}}),recordRows:value=>rows.push(...value)}),/later mutant/);
    assert.equal(rows[0].verdict,'FAIL');assert.ok(events.indexOf('observed-failure')<events.indexOf('candidate-acquired'));assert.ok(events.indexOf('observed-failure')<events.indexOf('mutant'));
  }finally{K.collectS1Registration=saved.collect;K.collectRegistrationMutant=saved.mutant;C.observeRegistrationFailures=saved.observe;}
});
