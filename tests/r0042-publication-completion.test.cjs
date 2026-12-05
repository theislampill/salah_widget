'use strict';
const assert=require('node:assert/strict');
const {test}=require('node:test');
const {load:loadRuntime,prayerForDate}=require('./r001d-harness.cjs');

process.env.TZ='UTC';

const live='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1';
const sep8='08-09-2026',sep9='09-09-2026';
const riyadh=3*3600000;
const load=options=>loadRuntime({sourcePath:process.env.SALAH_R0042_COMPLETION_SOURCE,...options});
function wall(day,hm){
  return Date.parse('2026-09-'+day+'T'+hm+':00Z')-riyadh;
}
function facts(day){
  const data=prayerForDate(day);
  data.date.hijri.day=1+Number(day.slice(0,2))%25;
  return data;
}
function setup(day,hhmm,withNext=true,onWindowEvent){
  const h=load({hash:live,prayerMode:'stall',onWindowEvent});
  h.clock.wall=wall(day,hhmm);
  h.ctx.seedPrayer=facts(day+'-09-2026');
  h.ctx.seedTomorrow=withNext?facts('09-09-2026'):null;
  h.run('today=seedPrayer;tomorrow=seedTomorrow;lastDate=today.date.gregorian.date;datefmtStr="YYYY-MM-DD";render();');
  h.select('#dateDialog').open=true;
  return h;
}
function faultMarkup(h,selector){
  const query=h.ctx.document.querySelector;
  const element=query(selector);
  let attempts=0,alternate=0,armed=true;
  const wrapped=new Proxy(element,{
    get(target,key,receiver){
      // A real DOM replacement has its own mutator. The harness does not
      // implement it independently, so keep the fault owner here on the
      // public innerHTML property and use the underlying DOM double for storage.
      if(key==='replaceChildren') return ()=>{alternate++;target.innerHTML='';};
      if(key==='insertAdjacentHTML') return (position,html)=>{
        assert.equal(position,'beforeend');
        target.innerHTML+=html;
      };
      return Reflect.get(target,key,receiver);
    },
    set(target,key,value,receiver){
      if(key==='innerHTML' && armed){attempts++;throw new Error('armed markup sink '+selector);}
      return Reflect.set(target,key,value,receiver);
    }
  });
  h.ctx.document.querySelector=name=>name===selector?wrapped:query(name);
  return {armedAttempts:()=>attempts,alternateWrites:()=>alternate,release(){armed=false;}};
}
function assertWithdrawn(h){
  assert.equal(h.select('.cn').textContent,'—');
  assert.equal(h.select('.nt').textContent,'—');
  assert.equal(h.select('.left').textContent,'Prayer times unavailable');
  const rows=h.select('.times').innerHTML;
  assert.equal((rows.match(/class="p"/g)||[]).length,6);
  assert.equal((rows.match(/class="tm">—</g)||[]).length,6);
  assert.equal(h.select('.arc').innerHTML,'');
  assert.equal(h.select('.bar>i').style.width,'');
  assert.equal(h.select('.bar>i').style.visibility,'hidden');
  assert.match(h.select('#ce').innerHTML,/^Gregorian date unavailable$/);
  assert.match(h.select('#ah').innerHTML,/Hijri date unavailable$/);
  assert.equal(h.select('#dateGregorian').textContent,'Gregorian date unavailable');
  assert.equal(h.select('#dateHijri').textContent,'Hijri date unavailable');
  assert.equal(h.select('#datePreview').textContent,'');
  assert.ok(h.select('#datePreview').hidden);
  assert.ok(h.select('#datePreviewLabel').hidden);
  const reason=h.select('#dateReason').textContent;
  assert.match(reason,/^Calendar state unavailable\./);
  assert.equal(h.select('#ah').getAttribute('title'),reason);
  assert.match(h.select('#ceDateButton').getAttribute('aria-label'),/Gregorian date unavailable/);
  assert.match(h.select('#ahDateButton').getAttribute('aria-label'),/Hijri date unavailable/);
  assert.equal(h.select('.c').dataset.stale,'');
  assert.equal(h.run('_lastRender'),null);
}
function frame(h){
  assert.equal(h.advanceFrame(),true,'one existing callback was delivered');
  assert.equal(h.rafs.length,1,'exactly one successor callback is pending');
}

test('P02 live rows setter fault withdraws every prayer and calendar sink while armed',()=>{
  const h=setup('08','18:28');
  assert.equal(h.select('.cn').textContent,'Asr');
  assert.equal(h.select('#dateHijri').textContent,'1448-03-09');
  const fault=faultMarkup(h,'.times');
  h.run('startRenderLoop()');
  h.clock.wall=wall('08','18:38');h.clock.now=16;
  frame(h);
  assert.equal(fault.armedAttempts(),1,'the failed rows setter is reached and never repeated');
  assert.equal(fault.alternateWrites(),1,'the independent rows writer is reached');
  assertWithdrawn(h);
  fault.release();
  h.clock.wall+=1000;h.clock.now+=1000;
  frame(h);
  assert.equal(h.select('.cn').textContent,'Maghrib');
  assert.equal(h.select('.nt').textContent,'20:03');
  assert.equal(h.select('#dateHijri').textContent,'1448-03-10');
});

test('P02 the one valid stale-model frame keeps its dim style and the first model-less return clears it',()=>{
  const h=setup('08','23:55',false);
  h.clock.wall=wall('09','00:00');
  h.run('maintainPrayerDay()');
  assert.equal(h.run('_prayerStale'),true,'the actual day owner set the stale latch');
  h.clock.wall-=1;h.run('render()');
  assert.equal(h.select('.c').dataset.stale,'prayer');
  assert.notEqual(h.select('.cn').textContent,'—');
  h.clock.wall+=1;h.run('render()');
  assertWithdrawn(h);
});

test('P04 an armed footer Hijri markup sink cannot strand the open date dialog',()=>{
  const h=setup('08','12:00');
  assert.equal(h.select('#dateGregorian').textContent,'2026-09-08');
  assert.ok(h.select('#datePreview').textContent);
  const fault=faultMarkup(h,'#ah');
  h.ctx.currentDay=facts(sep9);
  h.clock.wall=wall('09','12:00');
  h.run('today=currentDay;tomorrow=null;lastDate="09-09-2026";render();');
  assert.equal(fault.armedAttempts(),1,'the failed footer setter is reached and never repeated');
  assert.equal(fault.alternateWrites(),1,'the independent footer writer is reached');
  assertWithdrawn(h);
  assert.equal(h.select('#dateDialog').open,true);
  fault.release();
  h.run('render()');
  assert.equal(h.select('#dateGregorian').textContent,'2026-09-09');
  assert.equal(h.select('#dateHijri').textContent,'1448-03-10');
  assert.equal(h.select('#datePreview').textContent,'');
});


test('P03 one rail fault recovers at the next callback in the same sampled second',()=>{
  const h=setup('08','18:28');
  h.run('startRenderLoop()');
  h.clock.wall=wall('08','18:38');h.clock.now=16;
  const rail=h.select('.arc .rail'),realLength=rail.getTotalLength;
  let faults=0;
  rail.getTotalLength=()=>{faults++;rail.getTotalLength=realLength;throw new Error('P03 one-shot rail');};
  frame(h);
  assert.equal(faults,1,'the real fit path reached the one-shot rail fault');
  assertWithdrawn(h);
  assert.equal(h.run('_renderDirty'),false,'no unrelated dirty request remains');
  h.clock.wall+=16;h.clock.now+=16;
  frame(h);
  assert.equal(h.select('.cn').textContent,'Maghrib');
  assert.equal(h.select('.nt').textContent,'20:03');
  assert.equal(h.select('#dateHijri').textContent,'1448-03-10');
});

function frozenLoop(){
  const h=setup('08','18:28');
  const handlers=new Map();
  let intersect;
  h.ctx.document.addEventListener=(kind,handler)=>handlers.set(kind,handler);
  h.ctx.IntersectionObserver=class { constructor(callback){intersect=callback;} observe(){} };
  h.run('window.SalahClock.set({rate:0,utcMs:Date.now()});startRenderLoop()');
  frame(h);
  return {h,
    visibility(value){h.ctx.document.visibilityState=value;handlers.get('visibilitychange')();},
    intersect(value){assert.equal(typeof intersect,'function');intersect([{isIntersecting:value}]);}};
}

test('P07 a failed presentation-only render retries under a frozen clock with no second dirty event',async()=>{
  const {h}=frozenLoop();
  const frozen=h.run('simNow()'),requests=h.requests.length;
  const fault=faultMarkup(h,'.times');
  await h.run('applyConfig({...CONFIG,label:"Frozen publication fixture"})');
  frame(h);
  assert.equal(fault.armedAttempts(),1);
  assertWithdrawn(h);
  fault.release();
  assert.equal(h.run('_renderDirty'),false);
  h.clock.now+=16;frame(h);
  assert.equal(h.run('simNow()'),frozen);
  assert.equal(h.requests.length,requests);
  assert.equal(h.select('.cn').textContent,'Asr');
  assert.equal(h.select('.nt').textContent,'18:33');
  assert.match(h.select('.left').innerHTML,/5m.*left.*until.*Maghrib/);
});

test('P07 persistent row failure attempts once per visible callback and never schedules behind a pause',async()=>{
  const {h,visibility,intersect}=frozenLoop();
  const fault=faultMarkup(h,'.times');
  await h.run('applyConfig({...CONFIG,label:"Persistent publication fixture"})');
  for(let attempt=1;attempt<=3;attempt++){
    h.clock.now+=16;frame(h);
    assert.equal(fault.armedAttempts(),attempt,'one model write per visible callback');
    assertWithdrawn(h);
  }
  visibility('hidden');
  assert.equal(h.rafs.length,0);
  intersect(false);
  visibility('visible');
  assert.equal(h.rafs.length,0,'a visible document still pauses an offscreen card');
  assert.equal(fault.armedAttempts(),3);
  fault.release();
  intersect(true);
  assert.equal(h.rafs.length,1);
  assert.equal(h.select('.cn').textContent,'Asr','the resume task restores prayer before the delivered callback');
  h.clock.now+=16;frame(h);
  assert.equal(h.select('.nt').textContent,'18:33');
});


test('P08 a failed loose Riyadh projection uses verified Riyadh wall parts for prayer and calendar',()=>{
  const h=setup('08','18:28');
  h.clock.wall=wall('08','18:38');
  h.run('window.looseFaults=0;_partsFormatter={formatToParts(){window.looseFaults++;throw new Error("loose projection");}};_partsFormatterZone=tz;render()');
  assert.ok(h.run('window.looseFaults')>0,'the real loose projection failed');
  assert.equal(h.select('.cn').textContent,'Maghrib');
  assert.equal(h.select('.nt').textContent,'20:03');
  assert.equal(h.select('#dateHijri').textContent,'1448-03-10');
});

test('P08 no verified selected-zone projection withdraws prayer and calendar',()=>{
  const h=setup('08','18:28');
  h.clock.wall=wall('08','18:38');
  h.run('_partsFormatter={formatToParts(){throw new Error("loose projection");}};_partsFormatterZone=tz;'
    +'_prayerDayFormatter={formatToParts(){throw new Error("strict projection");}};_prayerDayZone=tz;render()');
  assertWithdrawn(h);
});

test('P08 an incomplete loose projection still requires verified selected-zone parts',()=>{
  const h=setup('08','18:28');
  h.clock.wall=wall('08','18:38');
  h.run('_partsFormatter={formatToParts(){return [{type:"hour",value:"15"}];}};_partsFormatterZone=tz;render()');
  assert.equal(h.select('.cn').textContent,'Maghrib');
  assert.equal(h.select('.nt').textContent,'20:03');
  assert.equal(h.select('#dateHijri').textContent,'1448-03-10');
});

test('P08 a transient failed strict profile is retried at the next visible opportunity while the day stays admitted',()=>{
  const h=setup('08','16:00');
  const today=h.run('today');
  const before=h.select('#dateGregorian').textContent;
  h.run('prayerCivilDay();_zoneDays.clear();window.profileAttempts=0;const realZoneFormatter=zoneFormatter;'
    +'zoneFormatter=zone=>{if(++window.profileAttempts===1) throw new Error("one failed profile");return realZoneFormatter(zone);};');
  h.run('startRenderLoop();_renderDirty=true');
  frame(h);
  assert.equal(h.run('window.profileAttempts'),1,'no immediate rebuild after the failed profile in this prayer sample');
  assert.equal(h.select('.left').textContent,'Countdown unavailable');
  assert.equal(h.select('.cn').textContent,'Asr');
  assert.equal(h.select('#dateGregorian').textContent,before);
  assert.doesNotMatch(h.select('.arc').innerHTML,/class="dot next/);
  assert.doesNotMatch(h.select('.times').innerHTML,/class="p on/);
  h.clock.wall+=2000;h.clock.now+=2000;
  frame(h);
  assert.equal(h.run('today'),today);
  assert.equal(h.run('window.profileAttempts'),2);
  assert.equal(h.select('.nt').textContent,'18:33');
  assert.match(h.select('.left').innerHTML,/2h 32m|2h 33m/);
  const profile=h.run('zoneDay(2026,9,8,tz)');
  assert.equal(h.run('zoneDay(2026,9,8,tz)'),profile,'healthy profile reuse');
});

test('P08 the bounded strict cache still refuses Berlin fold and gap endpoints',()=>{
  const h=setup('08','16:00');
  assert.ok(Number.isNaN(h.run('epochForTzTime(2026,10,25,2,30,"Europe/Berlin")')));
  assert.ok(Number.isNaN(h.run('epochForTzTime(2026,3,29,2,30,"Europe/Berlin")')));
  h.run('for(const d of [1,2,3,4,5]) zoneDay(2026,9,d,tz)');
  assert.equal(h.run('_zoneDays.size'),4);
});

function prayerDot(h,key){
  const match=h.select('.arc').innerHTML.match(new RegExp('<circle[^>]* data-prayer-key="'+key+'"[^>]*>[\\s\\S]*?</circle>'));
  assert.ok(match,'the real SVG has a '+key+' marker');
  return match[0];
}

test('P09 the admitted successor interval removes the old adjustment while leaving the marker on the same geometry',()=>{
  const h=setup('08','22:00');
  h.run('today.meta.method.params.Fajr=89;tomorrow.timings.Fajr="05:25";tomorrow.meta.method.params.Fajr="90 min";render()');
  assert.equal(h.select('.nt').textContent,'05:25');
  const dot=prayerDot(h,'Fajr');
  assert.match(dot,/^<circle class="dot next" cx="63.43"/);
  assert.match(dot,/data-adjustment="unknown"/);
  assert.doesNotMatch(dot,/data-angle=/);
  assert.match(dot,/<title>Fajr: adjustment classification unavailable for an interval-based parameter<\/title>/);
});

test('P09 a numeric successor uses its own solar range while the other marker retains the current record',()=>{
  const h=setup('08','22:00');
  const originalIsha=prayerDot(h,'Isha');
  h.run('today.meta.method.params.Fajr=89;tomorrow.timings.Fajr="05:25";tomorrow.meta.method.params.Fajr=42;tomorrow.timings.Sunrise="07:10";render()');
  const dot=prayerDot(h,'Fajr');
  assert.match(dot,/data-angle="42"/);
  assert.equal(prayerDot(h,'Isha'),originalIsha);
  const fresh=setup('09','04:30',false);
  fresh.run('today.timings.Fajr="05:25";today.meta.method.params.Fajr=42;today.timings.Sunrise="07:10";render()');
  const comparison=prayerDot(fresh,'Fajr');
  for(const attr of ['data-angle','data-solar-min','data-solar-max','data-adjustment']){
    const read=markup=>markup.match(new RegExp(attr+'="([^"]+)"'))[1];
    assert.equal(read(dot),read(comparison),attr);
  }
  assert.ok(h.run('model().selection.target.sourceRecord===tomorrow'));
});

test('P09 identical method and solar inputs retain the exact admitted Fajr marker',()=>{
  const h=setup('08','22:00');
  assert.equal(prayerDot(h,'Fajr'),'<circle class="dot next" cx="55.72" cy="145.13" r="5" data-prayer-key="Fajr" data-adjustment="reachable-angle" data-angle="18.5" data-solar-min="-57.88967536601078" data-solar-max="73.17032463398921"><title>Fajr: selected 18.5 degree depression is within the modeled solar range</title></circle>');
});

function recordProgress(h){
  const fill=h.select('.bar>i'), events=[];
  fill.style=new Proxy(fill.style,{set(target,key,value){
    if(key==='transition'||key==='width') events.push([key,value]);
    return Reflect.set(target,key,value);
  }});
  Object.defineProperty(fill,'offsetWidth',{get(){events.push(['reflow']);return 20;}});
  return events;
}
function snap(width){
  return [['transition','none'],['width',width],['reflow'],['transition','']];
}

test('P10 boundary and late resume snap to actual progress and the same interval retains its transition',()=>{
  const h=setup('08','18:32');
  h.clock.wall=wall('08','18:33')-1000;h.run('render()');
  const events=recordProgress(h);
  h.clock.wall+=2000;h.run('render()');
  assert.deepEqual(events.splice(0),snap('0.0%'));
  h.clock.wall=wall('08','18:40');h.run('render()');
  h.clock.wall=wall('08','19:20');h.run('render()');
  assert.deepEqual(events.splice(0),[['width','7.8%'],['width','52.2%']]);
  const late=setup('08','18:32'),lateEvents=recordProgress(late);
  let visibility;
  late.ctx.document.addEventListener=(name,listener)=>{if(name==='visibilitychange') visibility=listener;};
  late.run('startRenderLoop()');
  late.ctx.document.visibilityState='hidden';visibility();
  late.clock.wall=wall('08','18:43');
  late.ctx.document.visibilityState='visible';visibility();
  assert.deepEqual(lateEvents,snap('11.1%'));
  assert.equal(late.rafs.length,1);
});

test('P11 runtime paused badge shares the render clock on both sets and retains the other display rules',()=>{
  const h=setup('08','18:28'),badge=h.select('.simclock');
  h.run('SalahClock.set({rate:2,utcMs:Date.now()});startRenderLoop()');
  frame(h);
  assert.equal(badge.textContent,'SIM 08-09-2026 18:28:00  ×2');
  h.clock.wall=wall('08','18:38');
  h.run('SalahClock.set({rate:0,utcMs:Date.now()})');
  assert.equal(badge.textContent,'SIM 08-09-2026 18:38:00  paused');
  assert.equal(h.select('.cn').textContent,'Maghrib');
  h.clock.now+=2000;frame(h);
  assert.equal(badge.textContent,'SIM 08-09-2026 18:38:00  paused');
  h.clock.wall=wall('08','19:00');
  h.run('SalahClock.set({rate:0,utcMs:Date.now()})');
  assert.equal(badge.textContent,'SIM 08-09-2026 19:00:00  paused');
  assert.equal(h.run('window.qaState().render.acceptedUtcMs'),wall('08','19:00'));
  h.run('SalahClock.set({rate:2})');
  assert.equal(badge.textContent,'SIM 08-09-2026 19:00:00  ×2');
  h.run('SalahClock.set({live:true})');
  assert.equal(badge.style.display,'none');
  const fragment=load({hash:live+'&simTime=18:28'});
  fragment.run('startRenderLoop()');
  assert.notEqual(fragment.select('.simclock').style.display,'block');
});

function restorationFixture(){
  const documentEvents=new Map(),windowEvents=new Map();
  const h=setup('08','19:00',true,(type,listener)=>windowEvents.set(type,listener));
  h.ctx.document.addEventListener=(type,listener)=>documentEvents.set(type,listener);
  let observe;
  h.ctx.IntersectionObserver=class { constructor(listener){observe=listener;} observe(){} };
  h.run('window.prayerResumeCount=0;const realResume=publishResumePrayer;publishResumePrayer=()=>{window.prayerResumeCount++;realResume();};startRenderLoop()');
  return {h,event:(type,persisted=true)=>windowEvents.get(type)?.({persisted}),
    visibility(value){h.ctx.document.visibilityState=value;documentEvents.get('visibilitychange')();},
    intersection(value){assert.equal(typeof observe,'function');observe([{isIntersecting:value}]);}};
}

test('P12 persisted pageshow updates prayer before any frame when the card never paused',()=>{
  const r=restorationFixture();
  r.h.clock.wall=wall('08','20:18');r.event('pageshow',false);
  assert.equal(r.h.run('window.prayerResumeCount'),0);
  r.event('pageshow');
  assert.equal(r.h.run('window.prayerResumeCount'),1);
  assert.equal(r.h.select('.cn').textContent,'Isha');
  assert.equal(r.h.select('.nt').textContent,'04:47');
  assert.match(r.h.select('.left').innerHTML,/8h 29m/);
  assert.equal(r.h.select('#dateGregorian').textContent,'2026-09-08');
  assert.equal(r.h.select('#dateHijri').textContent,'1448-03-10');
  assert.equal(r.h.run('window.qaState().prayerResume.published'),true);
  assert.equal(r.h.rafs.length,1);
});

for(const order of ['visibility-first','pageshow-first']) test('P12 coalesces '+order+' in one persisted restoration',()=>{
  const r=restorationFixture();
  r.event('pagehide');r.visibility('hidden');
  assert.equal(r.h.rafs.length,0);
  r.h.clock.wall=wall('08','20:18');
  if(order==='visibility-first'){r.visibility('visible');r.event('pageshow');}
  else {
    r.event('pageshow');
    assert.equal(r.h.run('window.prayerResumeCount'),1,'the hidden pageshow itself publishes prayer');
    assert.equal(r.h.select('.cn').textContent,'Isha');
    assert.equal(r.h.rafs.length,0,'a currently hidden page schedules no frame');
    r.visibility('visible');
  }
  assert.equal(r.h.run('window.prayerResumeCount'),1);
  assert.equal(r.h.select('.cn').textContent,'Isha');
  assert.equal(r.h.rafs.length,1);
  r.visibility('hidden');r.visibility('visible');
  assert.equal(r.h.run('window.prayerResumeCount'),2,'a later ordinary resume has its own publication');
  assert.equal(r.h.rafs.length,1);
});

test('P12 restored missing and invalid scenes use the normal withdrawal statuses',()=>{
  const missing=restorationFixture();
  missing.h.run('today=null;tomorrow=null;lastDate=null;');
  missing.event('pageshow');
  assertWithdrawn(missing.h);
  assert.equal(missing.h.run('window.qaState().prayerResume.reason'),'timetable-withdrawn');
  const invalid=restorationFixture();
  invalid.h.run('SIM.time="02:30";FOLLOW_WALL_CLOCK=false;_anchorKind="fragment";_simValid=false;_simInvalidTz=tz;');
  invalid.event('pageshow');
  assert.equal(invalid.h.run('window.qaState().prayerResume.reason'),'not-ready');
  assert.equal(invalid.h.select('.simclock').textContent,'SIM unavailable');
  assert.equal(invalid.h.select('.left').textContent,'Simulation time unavailable');
});

test('P12 a persisted pageshow received while hidden coalesces the later visibility return',()=>{
  const r=restorationFixture();
  r.visibility('hidden');r.h.clock.wall=wall('08','20:18');r.event('pageshow');
  assert.equal(r.h.run('window.prayerResumeCount'),1);
  assert.equal(r.h.select('.nt').textContent,'04:47');
  assert.equal(r.h.rafs.length,0);
  r.visibility('visible');
  assert.equal(r.h.run('window.prayerResumeCount'),1);
  assert.equal(r.h.rafs.length,1);
});

test('P12 a cold invalid scene records not-ready on restoration without starting the loop',()=>{
  const events=new Map();
  const h=load({hash:live.replace('Asia%2FRiyadh','America%2FNew_York')+'&simTime=02:30',
    seedScene:false,onWindowEvent:(name,listener)=>events.set(name,listener)});
  h.clock.wall=Date.parse('2026-03-08T12:00Z');
  h.run('startRenderLoop()');
  assert.equal(h.run('_loopStarted'),false);
  events.get('pageshow')?.({persisted:true});
  assert.equal(h.run('window.qaState().prayerResume.reason'),'not-ready');
  assert.equal(h.select('.simclock').textContent,'SIM unavailable');
  assert.equal(h.rafs.length,0);
});

for(const order of ['visibility-first','pageshow-first']) test('P12 offscreen '+order+' keeps one restoration publication through intersection',()=>{
  const r=restorationFixture(),h=r.h;
  r.event('pagehide');r.visibility('hidden');r.intersection(false);
  assert.equal(h.run('window.prayerResumeCount'),0);
  assert.equal(h.rafs.length,0);
  h.clock.wall=wall('08','20:18');
  if(order==='visibility-first') r.visibility('visible');
  r.event('pageshow');
  assert.equal(h.run('window.prayerResumeCount'),1,'pageshow task publishes while the card is offscreen');
  assert.equal(h.select('.cn').textContent,'Isha');
  assert.equal(h.select('.nt').textContent,'04:47');
  assert.match(h.select('.left').innerHTML,/8h 29m/);
  assert.equal(h.select('#dateGregorian').textContent,'2026-09-08');
  assert.equal(h.select('#dateHijri').textContent,'1448-03-10');
  assert.equal(h.rafs.length,0);
  if(order==='pageshow-first') r.visibility('visible');
  assert.equal(h.run('window.prayerResumeCount'),1,'visible document does not resume an offscreen card');
  assert.equal(h.rafs.length,0);
  r.intersection(true);
  assert.equal(h.run('window.prayerResumeCount'),1,'intersection settles the existing restoration');
  assert.equal(h.rafs.length,1);
  r.intersection(false);
  assert.equal(h.rafs.length,0);
  r.intersection(true);
  assert.equal(h.run('window.prayerResumeCount'),2,'an ordinary later scroll resume publishes separately');
  assert.equal(h.rafs.length,1);
});

test('P12 a later ordinary tab cycle retires an offscreen restoration before a scroll resume',()=>{
  const r=restorationFixture(),h=r.h;
  r.event('pagehide');r.visibility('hidden');r.intersection(false);
  h.clock.wall=wall('08','20:18');r.event('pageshow');r.visibility('visible');
  assert.equal(h.run('window.prayerResumeCount'),1);
  r.visibility('hidden');r.visibility('visible');
  assert.equal(h.run('window.prayerResumeCount'),1);
  assert.equal(h.rafs.length,0);
  r.intersection(true);
  assert.equal(h.run('window.prayerResumeCount'),2,'the fresh visibility cycle is independent of the restoration');
  assert.equal(h.rafs.length,1);
});

test('U7 authority loss with the footer writer armed withdraws before the replacement waits',()=>{
  const h=setup('08','19:00');
  const generation=h.run('_runtimeGeneration'),epoch=h.run('simNow()');
  assert.equal(h.select('#dateHijri').textContent,'1448-03-10');
  const fault=faultMarkup(h,'#ah');
  void h.run('applyConfig({...CONFIG,lat:25.47,label:"Replacement fixture"})');
  assert.equal(h.run('_runtimeGeneration'),generation+1);
  assert.equal(h.run('simNow()'),epoch);
  assert.equal(h.run('today'),null);
  assert.ok(h.requests.some(r=>r.dateStr===sep8),'the replacement function reached the held transport');
  assert.equal(fault.armedAttempts(),1);
  assert.equal(fault.alternateWrites(),1);
  assert.equal(h.select('#dateDialog').open,true);
  assertWithdrawn(h);
});

test('U7 a paused restored prayer failure retries on the next visible frame using its original authority',()=>{
  const r=restorationFixture(),h=r.h;
  const admitted=h.run('today'),generation=h.run('_runtimeGeneration');
  h.clock.wall=wall('08','20:18');
  h.run('SalahClock.set({rate:0,utcMs:Date.now()})');
  const fault=faultMarkup(h,'.times');
  r.event('pagehide');r.visibility('hidden');r.event('pageshow');
  assert.equal(h.run('window.qaState().prayerResume.reason'),'error');
  assert.equal(fault.armedAttempts(),1);
  assertWithdrawn(h);
  assert.equal(h.rafs.length,0);
  fault.release();
  r.visibility('visible');
  assert.equal(h.run('window.prayerResumeCount'),1);
  assertWithdrawn(h);
  h.clock.now+=16;frame(h);
  assert.equal(h.run('today'),admitted);
  assert.equal(h.run('_runtimeGeneration'),generation);
  assert.equal(h.run('simNow()'),wall('08','20:18'));
  assert.equal(h.select('.cn').textContent,'Isha');
  assert.equal(h.select('.nt').textContent,'04:47');
  assert.equal(h.select('#dateHijri').textContent,'1448-03-10');
});

test('U7 first eligible recovery after a boundary fault hydrates directly at 11.1 percent',()=>{
  const h=setup('08','18:32'),width=recordProgress(h);
  const fault=faultMarkup(h,'.times');
  h.run('startRenderLoop()');
  h.clock.wall=wall('08','18:43');h.clock.now=16;
  frame(h);assertWithdrawn(h);
  assert.deepEqual(width.splice(0),[...snap('11.1%'),['width','']]);
  fault.release();
  h.clock.wall+=16;h.clock.now+=16;frame(h);
  assert.deepEqual(width,snap('11.1%'));
  assert.equal(h.select('.cn').textContent,'Maghrib');
  assert.equal(h.select('.nt').textContent,'20:03');
  assert.equal(h.select('#dateHijri').textContent,'1448-03-10');
});
