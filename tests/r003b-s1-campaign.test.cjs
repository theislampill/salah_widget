'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {campaign,cells,recipe}=require('../tools/qa/r003b_s1_campaign.cjs');
const {validateCampaign}=require('../tools/qa/r003b_campaign_common.cjs');
test('viewing X29 maps only to the three existing scintillation cells with the scoped 45 minute lifetime',()=>{
  const shared=require('../tools/qa/r003b_campaign_common.cjs');assert.equal(cells.length,75);assert.ok(campaign.requiredRows.includes('X29'));
  const viewing=cells.filter(c=>c.rowIds.includes('X29'));assert.equal(viewing.length,3);assert.deepEqual(viewing.map(c=>c.engine),['chromium','firefox','webkit']);
  for(const c of viewing){assert.equal(c.kind,'scintillation');assert.deepEqual(c.rowIds,['S1-10','X29']);assert.equal(c.timeoutMs,2700000);assert.deepEqual(c.viewingSupplement,shared.makeViewingPlan({scope:'s1-canvas'}));assert.equal(c.viewingSupplement.inventory.filter(i=>i.kind==='still').length,27);}
  assert.equal(campaign.requiredRows.filter(id=>/^S1-/.test(id)).length,17);
});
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

// These run the actual runCell callers. Only browser/I/O and fitted observations
// are bounded doubles; an acquired required failure must precede every later
// throwing persistence, cleanup, control, and role boundary.
function patch(t,object,key,value){const previous=object[key];object[key]=value;t.after(()=>{if(previous===undefined)delete object[key];else object[key]=previous;});}
function callerBoundary(t,kind,{failure='write',badGeometry=false}={}){
  const driver=require('../tools/qa/r003b_s1_campaign.cjs'),K=require('../tools/qa/r003b_s1_capture.cjs'),A=require('../tools/qa/r003b_s1_analysis.cjs'),C=require('../tools/qa/r003b_s1_compare.cjs'),rows=[],events=[];
  const cell=cells.find(c=>c.kind===kind&&(kind==='weather'?c.weather==='cloud50':kind==='geometry'?c.scene==='day':true));
  const image={width:325,height:530,data:new Uint8Array(325*530*4).fill(20)};for(let p=0;p<325*530;p++)image.data[4*p+3]=255;
  patch(t,K,'waitForStage',async()=>{});patch(t,K,'saveArtifact',()=>({path:'boundary-only',bytes:1,sha256:'0'.repeat(64)}));
  patch(t,C,'validateTripletMetadata',()=>({valid:true}));patch(t,C,'validateTriplet',()=>({valid:true}));patch(t,C,'validateCaptureBinding',()=>true);patch(t,C,'loadImage',()=>image);
  patch(t,A,'crop',im=>im);patch(t,A,'enlarge',im=>im);patch(t,A,'translateImage',im=>({...im,translation:.5}));
  patch(t,A,'estimateCloudShift',(_a,b)=>({valid:true,dx:b.translation??.2,dy:0}));
  let captures=0,opens=0;
  const record=(role,stage='refined',variant='base')=>({meta:{role,stage,variant,dpr:1,scene:cell.scene},synchronized:true,clockStable:true,artifacts:{firstPaint0:{path:'first-paint.png'},preview:{path:'preview.png'},refined:{path:'refined.png'}},before:{stage,publication:stage,clock:0,hashes:{refined:'one',preview:'one'},cardHost:[0,0,325,530],cardBorder:{left:0,top:0,right:0,bottom:0},layers:{cloud:{visibility:'visible'},preview:{hostRect:role==='candidate'?[badGeometry?1:0,0,325,530]:[1,1,323,528],ratio:[1,1]},refined:{hostRect:role==='candidate'?[badGeometry?1:0,0,325,530]:[1,1,323,528],ratio:[1,1]}},features:{body:{x:20,y:20,opacity:1}},rain:[],refined:{scintillationError:'controlled stellar patch failure'},scintillation:{refined:{eligible:1}}},after:{stage,publication:stage}});
  patch(t,K,'captureStable',async args=>{const r=record(args.subject.role,args.stage,args.meta.variant);args.onCapture?.(r);events.push('capture:'+args.subject.role+':'+r.meta.variant);if(failure==='capture-write'&&((kind==='geometry'&&args.subject.role==='candidate'&&r.meta.variant==='base')||(kind==='weather'&&r.meta.variant==='domClouds')))throw Error('controlled capture persistence failed');return r;});
  patch(t,K,'withCss',async(subject,_css,fn)=>{const value=await fn();if(failure==='control-cleanup')throw Error('controlled control cleanup failed');return value;});
  patch(t,K,'performanceSample',async({subject})=>({durationMs:3000,frames:180,meanMs:subject.role==='candidate'?100:16,p95Ms:subject.role==='candidate'?110:18,releaseToComposedMs:400,domCanvasBackingBytes:1234,displayedCanvasArea:172250}));
  patch(t,K,'captureRecord',async args=>{if(captures++)throw Error('controlled later capture failed');const r=record(args.subject.role);args.onCapture?.(r);return r;});
  patch(t,A,'estimateShift',()=>({valid:true,dx:0,dy:0}));
  const png=A.encodePng(image);patch(t,A,'verifyArtifact',()=>png);
  let fits=0;patch(t,A,'fitGaussianPeak',()=>({valid:true,x:20+(fits++%2)*2,y:20}));
  patch(t,K,'captureSeries',async args=>{const frames=['first-paint','preview','refined'].map((stage,i)=>({deadlineMs:i*50,actualMs:i*50,stage,stageAfter:stage,identity:stage,identityAfter:stage,capture:record(args.subject.role,stage)})),value={frames,errors:[],coverage:{complete:true}};args.onObservation?.(value);events.push('series:'+args.subject.role);if(failure==='capture-write'&&args.subject.role==='candidate')throw Error('controlled series persistence failed');return value;});
  const mask=new Uint8Array(image.width*image.height).fill(1);patch(t,A,'regionMasks',()=>Object.fromEntries(['sky','outside','straightBorder','shadow','glass','cornerRing','edgeBand'].map(k=>[k,mask])));
  patch(t,C,'compareTriplet',()=>({frozen:true,outside:true,border:true,shadow:true,pixels:{regions:{cornerRing:{controlMax:0}}},rows:[{id:'S1-03',verdict:'PASS'},{id:'S1-06',verdict:'PASS'}]}));
  patch(t,A,'comparePixels',()=>({unattributed:[{x:1,y:1}]}));
  const ctx={cell,outputDir:'boundary-only',recordRows:value=>{events.push('checkpoint');rows.push(...value);},writeJSON:async()=>{events.push('report');if(failure==='write')throw Error('controlled report persistence failed');},openSubject:async role=>{opens++;events.push('open:'+role);if(failure==='next-role'&&((kind==='weather'&&role==='control')||(kind==='performance'&&opens===9)))throw Error('controlled later role failed');const ordinal=opens;return{role,frame:{evaluate:async()=>({})},close:async()=>{events.push('close:'+role);if(failure==='close'&&((kind==='weather'&&role==='baseline')||(kind==='performance'&&ordinal===8)||(kind==='handoff'&&role==='candidate')||(kind==='geometry'&&role==='candidate')))throw Error('controlled close failed');}};}};
  return{driver,ctx,rows,events};
}
for(const [kind,id,failures]of [['weather','S1-08',['write','close','next-role','control-cleanup','capture-write']],['performance','S1-13',['write','close','next-role']],['handoff','S1-09',['write','close','capture-write']]]){
  for(const failure of failures)test(kind+' acquired FAIL is checkpointed before '+failure,async t=>{
    const h=callerBoundary(t,kind,{failure});await assert.rejects(()=>h.driver.runCell(h.ctx),/controlled/);assert.ok(h.rows.some(r=>r.id===id&&r.verdict==='FAIL'),JSON.stringify(h.events));assert.equal(h.rows.some(r=>r.verdict==='PASS'),false,'partial checkpoint cannot grant PASS');
  });
}
test('geometry checkpoints a conclusive candidate rectangle failure before raw persistence or later mutants',async t=>{const h=callerBoundary(t,'geometry',{failure:'capture-write',badGeometry:true});await assert.rejects(()=>h.driver.runCell(h.ctx),/controlled/);assert.ok(h.rows.some(r=>r.id==='S1-02'&&r.verdict==='FAIL'),JSON.stringify(h.events));});
test('live scintillation checkpoints the first acquired patch error before a later frame throws',async t=>{const h=callerBoundary(t,'scintillation',{failure:'later-capture'});await assert.rejects(()=>h.driver.runCell(h.ctx),/controlled later capture/);assert.ok(h.rows.some(r=>r.id==='S1-10'&&r.verdict==='FAIL'),JSON.stringify(h.events));});

test('geometry preserves an interior failure before layout-control cleanup, without using a missing reversal as a failure oracle',async t=>{
  const h=callerBoundary(t,'geometry',{failure:'later-control'}),K=require('../tools/qa/r003b_s1_capture.cjs'),C=require('../tools/qa/r003b_s1_compare.cjs');
  patch(t,C,'compareTriplet',()=>({frozen:true,outside:true,border:true,shadow:true,pixels:{regions:{cornerRing:{controlMax:0}}},rows:[{id:'S1-03',verdict:'PASS'},{id:'S1-06',verdict:'FAIL',reason:'controlled unexplained interior delta',evidence:[]}]}));
  patch(t,K,'withCss',async(_subject,css,fn)=>{const value=await fn();if(css===K.VARIANTS.baselineLayout){h.events.push('layout-cleanup');throw Error('controlled layout cleanup failed');}return value;});
  await assert.rejects(()=>h.driver.runCell(h.ctx),/controlled layout cleanup/);assert.ok(h.rows.some(r=>r.id==='S1-06'&&r.verdict==='FAIL'));
  assert.ok(h.events.indexOf('checkpoint')<h.events.indexOf('layout-cleanup'));
});
test('geometry refuses a premature interior failure when its layout-reversal observation is missing',async t=>{
  const h=callerBoundary(t,'geometry',{failure:'capture-write'}),C=require('../tools/qa/r003b_s1_compare.cjs');
  patch(t,C,'compareTriplet',()=>({frozen:true,outside:true,border:true,shadow:true,pixels:{regions:{cornerRing:{controlMax:0}}},rows:[{id:'S1-03',verdict:'PASS'},{id:'S1-06',verdict:'FAIL'}]}));
  await assert.rejects(()=>h.driver.runCell(h.ctx),/controlled/);assert.equal(h.rows.some(r=>r.id==='S1-06'),false);assert.equal(h.rows.some(r=>r.verdict==='PASS'),false);
});
test('headed geometry checkpoints the aggregate dependency failure before candidate persistence fails',async t=>{
  const h=callerBoundary(t,'geometry',{failure:'capture-write'}),C=require('../tools/qa/r003b_s1_compare.cjs');h.ctx.cell={...h.ctx.cell,headed:true,rowIds:['S1-02','S1-03','S1-06','S1-12']};
  patch(t,C,'compareTriplet',()=>({frozen:false,outside:true,border:true,shadow:true,pixels:{regions:{cornerRing:{controlMax:0}}},rows:[{id:'S1-03',verdict:'FAIL',reason:'controlled frozen geometry failure',evidence:[]},{id:'S1-06',verdict:'PASS'}]}));
  await assert.rejects(()=>h.driver.runCell(h.ctx),/controlled/);for(const id of ['S1-03','S1-12'])assert.ok(h.rows.some(r=>r.id===id&&r.verdict==='FAIL'));
});

const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const A=require('../tools/qa/r003b_s1_analysis.cjs'),K=require('../tools/qa/r003b_s1_capture.cjs');
test('actual registration caller checkpoints acquired Moon leakage before raw arm archive fails',async t=>{
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'s1-moon-archive-boundary-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const width=40,height=40,make=value=>{const data=new Uint8Array(width*height*4);for(let p=0;p<width*height;p++)data.set([value,value,value,255],p*4);return{width,height,data};},normal=make(20),on=make(20);on.data.set([27,27,27,255],(20*width+20)*4);
  const png=A.encodePng(normal),url='data:image/png;base64,'+png.toString('base64'),variants={};
  for(const [name,im]of Object.entries({on,repeat:on,off:normal,challenge:normal,transparentOff:normal,transparentChallenge:make(40),restore:on})){
    const linear=Float64Array.from({length:width*height*3},(_,j)=>im.data[Math.floor(j/3)*4+j%3]/255);
    variants[name]={png:'data:image/png;base64,'+A.encodePng(im).toString('base64'),linearBase64:Buffer.from(linear.buffer).toString('base64'),width,height};
  }
  const probe={available:true,source:'actual-moon-presenter',nativeNow:20,owner:'refined',sourceIdentity:'paired-frame',sourceUtcMs:123,geometry:{cx:20,cy:20,r:12},input:{stellarSeparated:true,coverageMutant:true,challengeApplied:true,restored:true,compositeOpaque:true},variants};
  const state={stage:'refined',publication:'paired-frame',clock:123,renderedClock:123,nativeNow:20,dpr:1,hashes:{preview:'stable',refined:'stable'},urls:{preview:url,refined:url,cloud:url,moon:url},layers:{refined:{hostRect:[0,0,40,40],backing:[40,40]},moon:{visibility:'visible'}},features:{moon:{active:true,cx:20,cy:20,r:12}},refined:{displayed:{identity:'paired-frame',utcMs:123}}};
  let frame=0;const testSubject={identity:{commit:'a'.repeat(40),tree:'b'.repeat(40),runtimeDigest:'c'.repeat(64)},role:'baseline',browser:{version:()=> 'boundary-only'},host:{kind:'boundary-test'},page:{screenshot:async()=>png,viewportSize:()=>({width,height})},frame:{frameElement:async()=>({boundingBox:async()=>({x:0,y:0})}),evaluate:async fn=>{if(fn===K.probeMoonContribution)return structuredClone(probe);if(fn.toString().includes('requestAnimationFrame')){if(frame++)throw Error('controlled later Moon frame failed');return;}return structuredClone(state);}},close:async()=>{}};
  const rows=[],events=[],write=fs.writeFileSync;t.after(()=>{fs.writeFileSync=write;});
  fs.writeFileSync=function(name,...args){if(String(name).endsWith('-opacity-000-on.png')){events.push('moon-archive');throw Error('controlled Moon arm archive failed');}return write.call(this,name,...args);};
  const driver=require('../tools/qa/r003b_s1_campaign.cjs'),cell=driver.cells.find(c=>c.kind==='registration'&&c.moonPhase==='crescent');
  await assert.rejects(()=>driver.runCell({cell,outputDir:root,openSubject:async()=>testSubject,recordRows:value=>{events.push('checkpoint');rows.push(...value);},writeJSON:async()=>{}}),/controlled later Moon frame/);
  assert.equal(rows[0].id,'S1-07');assert.equal(rows[0].verdict,'FAIL');assert.ok(events.indexOf('checkpoint')<events.indexOf('moon-archive'),JSON.stringify(events));
  assert.ok(fs.existsSync(path.join(root,'baseline-registration-opacity-000-failure.json')));
});

for(const jump of [true,false])test('actual handoff caller retains its first transition before a later archive read fails: jump='+jump,async t=>{
  const h=callerBoundary(t,'handoff',{failure:'close'}),C=require('../tools/qa/r003b_s1_compare.cjs'),read=C.loadImage;
  if(!jump)patch(t,A,'fitGaussianPeak',()=>({valid:true,x:20,y:20}));
  patch(t,C,'loadImage',(root,record,name)=>{if(record.meta.role==='candidate'&&record.meta.stage==='refined'){h.events.push('later-archive-read');throw Error('controlled later transition raw archive failed');}return read(root,record,name);});
  await assert.rejects(()=>h.driver.runCell(h.ctx),/controlled close/);assert.equal(h.rows.some(r=>r.id==='S1-09'&&r.verdict==='FAIL'),jump);if(jump)assert.ok(h.events.indexOf('checkpoint')<h.events.indexOf('later-archive-read'),JSON.stringify(h.events));
});
test('actual handoff caller adjudicates card discontinuity before later feature inputs are absent',async t=>{
  const h=callerBoundary(t,'handoff',{failure:'close'}),C=require('../tools/qa/r003b_s1_compare.cjs'),read=C.loadImage;patch(t,A,'fitGaussianPeak',()=>({valid:true,x:20,y:20}));
  patch(t,C,'loadImage',(root,record,name)=>{const im=read(root,record,name);if(record.meta.role==='candidate'&&record.meta.stage==='refined'){if(name==='refined'){h.events.push('later-feature-read');throw Error('controlled feature raw archive failed');}return{...im,data:Uint8Array.from(im.data,(v,i)=>i%4===3?v:v+10)};}return im;});
  await assert.rejects(()=>h.driver.runCell(h.ctx),/controlled close/);assert.ok(h.rows.some(r=>r.id==='S1-09'&&r.verdict==='FAIL'));assert.ok(h.events.indexOf('checkpoint')<h.events.indexOf('later-feature-read'),JSON.stringify(h.events));
});
for(const excess of [true,false])test('actual periodicity caller adjudicates each crop before a later crop fails: excess='+excess,async t=>{
  const h=callerBoundary(t,'geometry',{failure:'none'});h.ctx.cell={...h.ctx.cell,scene:'owner',rowIds:['S1-11']};let count=0;
  patch(t,A,'periodicity',()=>{count++;if(count===8){h.events.push('later-crop');throw Error('controlled later crop failed');}return{residualStd:excess&&count===7?2:1,x:{ampGrey:1},y:{ampGrey:1}};});
  const r=await h.driver.runCell(h.ctx);assert.equal(r.rows.find(r=>r.id==='S1-11').verdict,excess?'FAIL':'INCONCLUSIVE');assert.equal(h.rows.some(r=>r.id==='S1-11'&&r.verdict==='FAIL'),excess);if(excess)assert.ok(h.events.indexOf('checkpoint')<h.events.indexOf('later-crop'),JSON.stringify(h.events));
});
test('actual geometry caller forwards the comparator checkpoint before later raw image access',async t=>{
  const h=callerBoundary(t,'geometry',{failure:'none'}),C=require('../tools/qa/r003b_s1_compare.cjs'),compare=C.compareTriplet,read=C.loadImage;
  patch(t,C,'compareTriplet',args=>{args.recordRows([{id:'S1-03',verdict:'FAIL',reason:'controlled bound geometry failure',evidence:[]}]);return compare(args);});
  patch(t,C,'loadImage',(root,record,name)=>{if(record.meta.role==='candidate'){h.events.push('later-image');throw Error('controlled later image read failed');}return read(root,record,name);});
  await assert.rejects(()=>h.driver.runCell(h.ctx),/controlled later image/);assert.ok(h.rows.some(r=>r.id==='S1-03'&&r.verdict==='FAIL'));assert.ok(h.events.indexOf('checkpoint')<h.events.indexOf('later-image'));
});

for(const supplementalFailure of [false,true])test('viewing caller retains S1-10 FAIL and supplies synchronous raw adapters before supplement failure='+supplementalFailure,async t=>{
  const driver=require('../tools/qa/r003b_s1_campaign.cjs'),shared=require('../tools/qa/r003b_campaign_common.cjs'),capture=require('../tools/qa/r003b_s1_capture.cjs'),compare=require('../tools/qa/r003b_s1_compare.cjs'),events=[],observed=[];let clockRead=0,pixel=0;
  // Synthetic Node-only caller schedule: no browser clock is modified by this test.
  patch(t,globalThis,'performance',{now:()=>{const at=clockRead++;return Math.floor(at/3)*30000+(at%3===2?20001:0);}});
  patch(t,capture,'waitForStage',async()=>{});
  const acquired=args=>{
    if(args.meta?.viewingItem){assert.equal(args.strictLayers,false);const value={schema:'synthetic-adapter-only'};args.onCapture(value);return value;}
    const value={before:{refined:{scintillationError:'known acquired native error'},scintillation:{refined:{eligible:1}}}};args.onCapture?.(value);return value;
  };
  patch(t,capture,'captureRecord',async args=>{events.push(args.meta?.viewingItem?'watch-raw':'filed-raw');return acquired(args);});
  patch(t,capture,'captureStable',async args=>{events.push('fixed-raw');return acquired(args);});
  patch(t,compare,'loadImage',()=>({width:1,height:1,data:Uint8Array.from([++pixel,0,0,255])}));
  patch(t,shared,'collectViewingSupplement',async(ctx,adapters)=>{
    events.push('supplement');assert.ok(observed.some(row=>row.id==='S1-10'&&row.verdict==='FAIL'));assert.equal(adapters.initScripts[0].script,capture.initObservation);assert.equal(adapters.initScripts[0].arg.holdMs,0);
    let callbacks=0;for(const target of [null,123])await adapters.capture({meta:{viewingItem:'synthetic-only',viewingTargetUtcMs:target},onCapture:()=>callbacks++});assert.equal(callbacks,2);
    if(supplementalFailure)throw Error('controlled supplemental acquisition failed');
    return{row:{id:'X29',verdict:'OWNER',reason:'synthetic complete acquisition; no visual verdict',evidence:[]},packet:{schema:'synthetic-packet-only',acquisitionStatus:'COMPLETE'}};
  });
  const ctx={cell:cells.find(c=>c.kind==='scintillation'),outputDir:'synthetic-caller-only',recordRows:rows=>{events.push('checkpoint');observed.push(...rows);},openSubject:async role=>({role,frame:{evaluate:async()=>({nativeClock:true})},close:async()=>{}}),writeJSON:async()=>events.push('report')};
  if(supplementalFailure)await assert.rejects(()=>driver.runCell(ctx),/controlled supplemental/);
  else{const result=await driver.runCell(ctx);assert.equal(result.rows.find(r=>r.id==='S1-10').verdict,'FAIL');assert.equal(result.rows.find(r=>r.id==='X29').verdict,'OWNER');assert.equal(result.measurements.viewingSupplement.acquisitionStatus,'COMPLETE');}
  assert.ok(events.indexOf('checkpoint')<events.indexOf('supplement'));assert.ok(events.includes('watch-raw'));assert.ok(events.includes('fixed-raw'));
});
