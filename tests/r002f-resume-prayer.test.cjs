'use strict';
// R002F-A2 slice S1 (issue 96; docs/state-contracts/R002F.md "A2 slice 1"): prayer text is published FIRST in
// the task that clears the pause. After a simulated hide and a clock advance across Fajr, local midnight,
// Maghrib and a +6 h jump, the prayer DOM (current/next rows, countdown, bar, arc, Gregorian and Hijri date
// text) must be current at the END of the visibility handler, before any animation frame runs. "Current" is
// what the widget's own first frame then writes at the same clock (the frame is the reference, not a second
// implementation). Controls: no boundary; the Moon request still runs inside the same task, after the prayer
// publication. The prayer-only stage precedes the separate weather publisher and does not write a full-frame receipt.
// VM harness over the generated root index.html (tests/r001d-harness.cjs): DOM/clock doubles, network denied
// except the stubbed prayer fixture. R2F_RESUME_SOURCE=<generated index.html> runs the rows against another
// tree (the RED baseline on main). This is a synthesised visibilitychange in a VM: it proves task ordering
// only, never what a real engine paints.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const {load,prayerForDate}=require('./r001d-harness.cjs');
const sourcePath=process.env.R2F_RESUME_SOURCE?path.resolve(process.env.R2F_RESUME_SOURCE):path.join(__dirname,'..','index.html');
const SOURCE=fs.readFileSync(sourcePath,'utf8');
const LIVE='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1';   // no simTime: the clock follows Date.now()
const RIYADH=3*3600000;
const utc=(day,hm)=>Date.parse(`2026-09-${day}T${hm}:00Z`)-RIYADH;   // Riyadh wall time to UTC ms

// A Moon runtime double that records, at each request, the prayer DOM it observes and how many frames ran.
const MOON_STUB='window.__moon=[];window.__frames=0;'
  +'window.SalahMoonRuntime={request(){window.__moon.push({cn:document.querySelector(".cn").textContent,ce:document.querySelector("#ce").innerHTML,'
  +'ah:document.querySelector("#ah").innerHTML,frames:window.__frames});return false;},'
  +'surface(){return null},observe(){return null},invalidate(){},finishInitialDocument(){},get state(){return {}},get disposed(){return false}};';
const prayerDom=h=>({cn:h.select('.cn').textContent,nt:h.select('.nt').textContent,left:h.select('.left').innerHTML||h.select('.left').textContent,
  times:h.select('.times').innerHTML,arc:h.select('.arc').innerHTML,bar:h.select('.bar>i').style.width,ce:h.select('#ce').innerHTML,ah:h.select('#ah').innerHTML});

function resumeHarness(day,hm,src=SOURCE){
  const h=load({source:src,hash:LIVE});
  h.clock.wall=utc(day,hm);
  const d=+day, ds=n=>String(n).padStart(2,'0')+'-09-2026';
  h.ctx.__today=prayerForDate(ds(d));h.ctx.__tomorrow=prayerForDate(ds(d+1));
  h.run(MOON_STUB+`today=__today;tomorrow=__tomorrow;lastDate='${ds(d)}';`
    +'window.__ls={};document.addEventListener=(t,f)=>{window.__ls[t]=f;};');
  h.run('render();startRenderLoop();');
  frame(h);
  return h;
}
function frame(h){h.run('window.__frames++');assert.equal(h.advanceFrame(),true,'a frame was pending');}
function hide(h){h.run('document.visibilityState="hidden";window.__ls.visibilitychange();');assert.equal(h.rafs.length,0,'hidden: no frame pending');}
function show(h){h.run('document.visibilityState="visible";window.__ls.visibilitychange();');}
function advance(h,ms){h.clock.wall+=ms;h.clock.now+=ms;}
// Hide, advance the clock while hidden, show; read the prayer DOM at the end of the handler, then run the
// widget's first frame at the same clock and read the reference.
function cell(day,hm,ms,src=SOURCE){
  const h=resumeHarness(day,hm,src);
  const before=prayerDom(h);hide(h);advance(h,ms);
  h.run('window.__moon.length=0;');show(h);
  const atTaskEnd=prayerDom(h),moon=JSON.parse(h.run('JSON.stringify(window.__moon)'));
  assert.equal(h.rafs.length,1,'the resume scheduled exactly one frame and none has run');
  frame(h);
  return {h,before,atTaskEnd,reference:prayerDom(h),moon};
}
function current(c,changed){
  for(const k of changed)assert.notDeepEqual(c.reference[k],c.before[k],'the boundary changes '+k+' (fixture sanity)');
  assert.deepEqual(c.atTaskEnd,c.reference,'prayer DOM is current at the end of the visibility handler, before any frame');
}

test('R2F-A2-S1 across Fajr: current prayer, next row and countdown current at task end',()=>current(cell('09','04:40',10*60000),['cn','times','left']));
test('R2F-A2-S1 across local midnight: Gregorian date current at task end',()=>current(cell('08','23:55',10*60000),['ce']));
test('R2F-A2-S1 across Maghrib: prayer rows, countdown and Hijri day/preview current at task end',()=>current(cell('08','18:28',10*60000),['cn','times','left','ah']));
test('R2F-A2-S1 +6 h hide (Maghrib, Isha and midnight): rows, countdown and both dates current at task end',()=>current(cell('08','18:28',6*3600000),['cn','times','left','ce']));
test('R2F-A2-S1 control: a resume with no clock advance changes no prayer text',()=>{
  const c=cell('08','13:01',0);
  assert.deepEqual(c.atTaskEnd,c.before);assert.deepEqual(c.reference,c.before);
});
const PRAYER_ORDER_ASSERTION='the Moon request observes prayer already current';
function moonOrder(src){
  const c=cell('08','18:28',10*60000,src);
  assert.equal(c.moon.length,1,'exactly one Moon request in the restoring task');
  assert.equal(c.moon[0].frames,1,'it ran before any post-resume frame (only the pre-hide frame had run)');
  assert.deepEqual({cn:c.moon[0].cn,ce:c.moon[0].ce,ah:c.moon[0].ah},{cn:c.reference.cn,ce:c.reference.ce,ah:c.reference.ah},PRAYER_ORDER_ASSERTION);
}
test('R2F-A2-S1 control: the Moon request stays inside the restoring task, after the prayer publication',()=>moonOrder(SOURCE));
test('R2F-A2-S1 scope: prayer-only stage is followed by weather, then Moon and the final weather fence, with no full frame receipt',()=>{
  const h=resumeHarness('08','18:28');
  h.run(`window.__r0=_lastRender; window.__resumeOrder=[]; let __insidePrayer=false;
    const __pr=publishResumePrayer, __wx=publishWeatherFacts, __moonRequest=SalahMoonRuntime.request;
    publishResumePrayer=function(...args){__insidePrayer=true;try{return __pr(...args);}finally{__insidePrayer=false;__resumeOrder.push('prayer-complete');}};
    publishWeatherFacts=function(stage){__resumeOrder.push(__insidePrayer?'weather-inside-prayer':stage);return __wx(stage);};
    SalahMoonRuntime.request=function(...args){__resumeOrder.push('moon');return __moonRequest.apply(this,args);};`);
  hide(h);advance(h,10*60000);show(h);
  assert.equal(h.run('_lastRender===window.__r0'),true,'the full-frame receipt is not rewritten by the resume stage');
  assert.deepEqual(Array.from(h.run('__resumeOrder')),['prayer-complete','resume-before-exposure','moon','resume-final'],
    'the prayer-only stage returns before its sibling weather publisher; the Moon sees both ready in the same task');
  const pr=JSON.parse(h.run('JSON.stringify(qaState().prayerResume)'));
  assert.equal(pr.stage,'prayer-resume');assert.equal(pr.published,true);assert.equal(pr.reason,null);assert.equal(pr.acceptedUtcMs,h.clock.wall,'publication used the current clock');
  frame(h);
  assert.equal(h.run('_lastRender!==window.__r0&&_lastRender.acceptedUtcMs'),h.clock.wall,'the first frame writes the full receipt');
});

test('R2F-A2-S1 not-ready resume replaces the earlier successful record',()=>{
  const h=resumeHarness('08','18:28');
  hide(h);show(h);
  const before=h.run('qaState().prayerResume');
  assert.equal(before.published,true);
  hide(h);advance(h,1000);
  h.run('window.__preHideFrame=qaState().render;window.__moon.length=0;');
  h.run('SIM.time="18:28";FOLLOW_WALL_CLOCK=false;_simValid=false;_simInvalidTz=tz;');
  show(h);
  const attempt=h.run('qaState().prayerResume');
  assert.equal(attempt.published,false,'the previous successful resume is no longer current');
  assert.equal(attempt.reason,'not-ready');
  assert.equal(attempt.stage,'prayer-resume');
  assert.equal(attempt.acceptedUtcMs,null);
  assert.ok(attempt.atMs>before.atMs);
  assert.ok(Object.isFrozen(attempt));
  assert.equal(h.run('!!window.__preHideFrame&&qaState().render===window.__preHideFrame'),true,
    'the readiness return retains the last full frame receipt');
  assert.equal(h.run('window.__moon.length'),1,'the Moon request ran in the restoring task');
});

test('R2F-A2-S1 no timetable for the new day withdraws prayer without recording publication',()=>{
  const h=resumeHarness('08','23:55');
  assert.notEqual(h.select('.cn').textContent,'—','the pre-hide timetable was displayed');
  hide(h);advance(h,10*60000);
  h.run('tomorrow=null;');
  show(h);
  assert.equal(h.run('model()'),null,'neither cache nor promotion supplied the new day during the task');
  assert.equal(h.select('.cn').textContent,'—','the previous prayer was withdrawn');
  assert.equal(h.run('qaState().render'),null,'withdrawal clears the full-render receipt');
  const attempt=h.run('qaState().prayerResume');
  assert.equal(attempt.published,false);
  assert.equal(attempt.reason,'timetable-withdrawn');
  assert.equal(attempt.acceptedUtcMs,null);
});

test('R2F-A2-S1 day-maintenance fault is reported even when prayer publishes',()=>{
  const h=resumeHarness('08','18:28');
  hide(h);advance(h,10*60000);
  h.run('maintainPrayerDay=()=>{throw new Error("injected day-maintenance fault");};');
  show(h);
  const attempt=h.run('qaState().prayerResume');
  assert.equal(h.run('qaState().renderFaults["prayer-resume-day"].count'),1);
  assert.equal(attempt.published,true);
  assert.equal(attempt.acceptedUtcMs,h.clock.wall);
  assert.equal(attempt.reason,'day-maintenance-error');
});

for(const [faultSite,faultStage] of [['prefetchPrayerDay','prayer'],['publishPrayerStage','prayer-resume']]){
  test('R2F-A2-S1 '+faultSite+' throw records an error and leaves the Moon request in the same task',()=>{
    const h=resumeHarness('08','18:28');
    hide(h);
    h.run('window.__preHideFrame=qaState().render;');
    h.run('window.__moon.length=0;'+faultSite+'=()=>{window.__attempt=qaState().prayerResume;throw new Error("injected prayer fault");};');
    show(h);
    const attempt=h.run('qaState().prayerResume');
    assert.equal(attempt?.reason,'error');
    assert.equal(attempt.published,false);
    assert.equal(attempt.acceptedUtcMs,null);
    assert.ok(Object.isFrozen(attempt));
    assert.equal(h.run('window.__attempt.reason'),'pending');
    assert.equal(h.run('window.__attempt.published'),false);
    assert.equal(h.run('Object.isFrozen(window.__attempt)'),true);
    assert.equal(h.run('qaState().renderFaults["'+faultStage+'"].count'),1);
    if(faultStage==='prayer')assert.equal(h.run('qaState().render'),null,'the prayer failure clears the full-render receipt');
    else assert.equal(h.run('!!window.__preHideFrame&&qaState().render===window.__preHideFrame'),true,
      'the outer resume fault retains the last full frame receipt');
    assert.equal(h.run('window.__moon.length'),1,'the Moon request ran in the restoring task');
    assert.equal(h.run('window.__moon[0].frames'),1,'no post-resume frame ran');
  });
}

// Mutation control (candidate source only): the publication moved after the Moon request must be detected by the
// order control through an actual assertion failure (an unapplied anchor is a setup error, not a kill).
const CALL='if(resumed){runRenderStage("prayer-resume",publishResumePrayer);runRenderStage("weather-facts",()=>publishWeatherFacts("resume-before-exposure"));}';
const MOON='if(resumed){ try{ window.SalahMoonRuntime?.request(); updateSkySurface(); }';
const isPrayerOrderFailure=e=>e instanceof assert.AssertionError&&e.message.split('\n',1)[0]===PRAYER_ORDER_ASSERTION;
test('R2F-A2-S1 mutant: publication after the Moon request is killed',{skip:!!process.env.R2F_RESUME_SOURCE&&'mutation anchors belong to the candidate source'},()=>{
  assert.equal(SOURCE.split(CALL).length,2,'one publication anchor');assert.equal(SOURCE.split(MOON).length,2,'one Moon anchor');
  const mutant=SOURCE.replace(CALL,()=>'if(resumed){runRenderStage("weather-facts",()=>publishWeatherFacts("resume-before-exposure"));}').replace(MOON,()=>'if(resumed){ try{ window.SalahMoonRuntime?.request(); runRenderStage("prayer-resume",publishResumePrayer); updateSkySurface(); }');
  moonOrder(SOURCE);
  assert.throws(()=>moonOrder(mutant),isPrayerOrderFailure);
  const missingMoon=SOURCE.replace(MOON,()=>'if(resumed){ try{ updateSkySurface(); }');
  assert.throws(()=>moonOrder(missingMoon),e=>{
    assert.equal(e.message.split('\n',1)[0],'exactly one Moon request in the restoring task');
    assert.equal(isPrayerOrderFailure(e),false,'a missing Moon request is not an ordering counterexample');
    return true;
  });
});
