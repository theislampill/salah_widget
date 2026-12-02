'use strict';
const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');
const {readFileSync} = require('node:fs');
const path = require('node:path');
const {test} = require('node:test');
const {load, prayerForDate} = require('./r001d-harness.cjs');

process.env.TZ = 'UTC'; // The stored location must differ from the synthetic host.
const source = readFileSync(process.env.SALAH_R0042_SOURCE || path.join(__dirname, '../index.html'), 'utf8');
const riyadh = 'Asia/Riyadh', newYork = 'America/New_York';
const sep8 = '08-09-2026', sep9 = '09-09-2026';
const mar8 = '08-03-2026', mar9 = '09-03-2026';
const storedLocation = {v:1, lat:24.47, lon:39.61, label:'Fixture A', method:4, tz:riyadh, datefmt:'YYYY-MM-DD'};
const otherLocation = {lat:40.71, lon:-74, label:'Fixture B', method:4, tz:newYork, datefmt:'YYYY-MM-DD'};

function timetable(day, zone) {
  const data = prayerForDate(day);
  data.meta.timezone = zone;
  data.date.hijri.day = 1 + Number(day.slice(0,2)) % 25;
  return data;
}

function fixture({html=source, cache, simTime, now='2026-09-08T21:10:00Z'}={}) {
  const initialStorage = [['salah_widget:config:v1', JSON.stringify(storedLocation)]];
  if (cache) initialStorage.push(['salah:24.47|39.61|Asia/Riyadh|4|0', JSON.stringify({date:cache.day,data:timetable(cache.day,cache.zone)})]);
  const h = load({source:html, seedScene:false, initialStorage, hash:'#local=1'+(simTime ? '&simTime='+simTime : '')});
  h.clock.wall = Date.parse(now);
  assert.equal(h.run('CONFIG.source'), 'localStorage');
  assert.equal(h.run('tz'), riyadh);
  assert.equal(h.run('today'), null);

  const events = new Map();
  const listen = target => target.addEventListener = (event, handler) => events.set(event+':'+target.eventKey, handler);
  const dialog = h.select('#dateDialog');
  dialog.open = false;
  dialog.showModal = () => { dialog.open = true; };
  for (const id of ['#dateDialog','#ceDateButton','#ahDateButton','#dateClose']) {
    const node = h.select(id);
    node.eventKey = id;
    listen(node);
  }
  // The general harness stores text and markup separately. The status sink
  // needs browser-like replacement of one when the other is assigned.
  const status = {...h.select('.left')};
  h.elements.set('.left',status);
  let statusText = '', statusMarkup = '';
  Object.defineProperties(status, {
    textContent:{get:()=>statusText,set(value){ statusText=value; statusMarkup=''; }},
    innerHTML:{get:()=>statusMarkup,set(value){ statusMarkup=value; statusText=''; }},
  });
  const requests = [];
  h.ctx.fetch = url => {
    const parsed = new URL(url);
    if (parsed.hostname !== 'api.aladhan.com') return Promise.reject(new Error('offline fixture'));
    const day = parsed.pathname.split('/').at(-1);
    const lat = Number(parsed.searchParams.get('latitude'));
    let release;
    const body = new Promise(resolve => {
      release = (zone, timings={}) => {
        const data = timetable(day,zone);
        Object.assign(data.timings,timings);
        resolve({code:200, status:'OK', data});
      };
    });
    requests.push({day, lat, release, atDispatch:display(h)});
    return Promise.resolve({ok:true, json:()=>body});
  };
  function openDates() {
    const click = events.get('click:#ceDateButton');
    assert.equal(typeof click, 'function');
    click();
    assert.equal(dialog.open, true);
  }
  function visibility(state) {
    h.ctx.document.visibilityState = state;
    h.ctx.document.dispatchEvent({type:'visibilitychange'});
  }
  function apply(config=otherLocation) {
    h.ctx.nextLocation = config;
    return h.run('applyConfig(nextLocation)');
  }
  function cacheForLocation(day, zone) {
    h.storage.set(h.run('cacheKey()'), JSON.stringify({date:day,data:timetable(day,zone)}));
  }
  return {...h, requests, openDates, visibility, apply, cacheForLocation};
}

const turn = () => new Promise(resolve => setImmediate(resolve));
async function atRequest(h, day, lat=storedLocation.lat) {
  for (let i=0; i<12; i++) {
    const request = h.requests.find(r=>r.day===day && r.lat===lat && !r.claimed);
    if (request) { request.claimed=true; return request; }
    await turn();
  }
  assert.fail('expected a held timetable body for '+day+' at fixture latitude '+lat);
}

function display(h) {
  const text = selector => h.select(selector).textContent;
  const html = selector => h.select(selector).innerHTML;
  const attr = (selector,name) => h.select(selector).getAttribute(name);
  const progress = h.select('.bar>i').style;
  return {
    current:text('.cn'), next:text('.nt'), status:text('.left')||html('.left'),
    rows:html('.times'), arc:html('.arc'), progress:[progress.width,progress.visibility],
    stale:h.select('.c').dataset.stale||'',
    ce:html('#ce'), ah:html('#ah'), title:attr('#ah','title'),
    ceLabel:attr('#ceDateButton','aria-label'), ahLabel:attr('#ahDateButton','aria-label'),
    open:h.select('#dateDialog').open, gregorian:text('#dateGregorian'), hijri:text('#dateHijri'),
    preview:text('#datePreview'), previewHidden:h.select('#datePreview').hidden,
    previewLabelHidden:h.select('#datePreviewLabel').hidden, reason:text('#dateReason'),
  };
}

function assertWithdrawn(d, {open=true, status='Prayer times unavailable'}={}) {
  assert.equal(d.open, open);
  assert.deepEqual([d.gregorian,d.hijri,d.preview,d.previewHidden,d.previewLabelHidden], [
    'Gregorian date unavailable','Hijri date unavailable','',true,true,
  ]);
  assert.equal(d.ce,'Gregorian date unavailable');
  assert.equal(d.ah,'Hijri date unavailable');
  assert.match(d.reason,/^Calendar state unavailable\./);
  assert.equal(d.title,d.reason);
  assert.equal(d.ceLabel,'Show complete Gregorian date: Gregorian date unavailable');
  assert.equal(d.ahLabel,'Show complete Hijri date: Hijri date unavailable. '+d.reason);
  assert.deepEqual([d.current,d.next,d.status,d.arc,d.progress,d.stale],['—','—',status,'',['','hidden'],'']);
  assert.equal(d.rows,['Fajr','Sunrise','Dhuhr','Asr','Maghrib','Isha'].map(
    name=>'<div class="p" data-prayer-key="'+name+'"><b>'+name+'</b><span class="tm">—</span></div>').join(''));
}

async function reachBootLoader(h) {
  const operation = h.run('boot()');
  // Each rendering opportunity delivers the callbacks already queued for it.
  // The weather-only startup callback runs alongside the paint handoff.
  for (let opportunity=0; opportunity<2; opportunity++) {
    const queued=h.rafs.length;
    assert(queued>0,'boot has a pending rendering opportunity');
    for(let i=0;i<queued;i++) assert.equal(h.advanceFrame(),true);
  }
  assert.equal(h.advanceTask(),true);
  await turn();
  return {operation};
}

async function warmBootBoundary(html=source) {
  const h = fixture({html,cache:{day:sep9,zone:riyadh}});
  assert.equal(h.run('Intl.DateTimeFormat().resolvedOptions().timeZone'),'UTC');
  const {operation} = await reachBootLoader(h);
  const initial = await atRequest(h,sep9);
  assert.equal(h.run('_loopStarted'),false);
  h.openDates();
  const cached = display(h);
  assert.deepEqual([cached.current,cached.next,cached.gregorian,cached.hijri],
    ['Isha','04:47','2026-09-09','1448-03-10']);
  initial.release(newYork);
  const corrected = await atRequest(h,sep8);
  assert.equal(h.run('tz'),newYork);
  assert.equal(h.run('_loopStarted'),false);
  const weatherOnly = h.run('typeof _weatherBootstrap !== "undefined" && _weatherBootstrap?.raf != null');
  assert.equal(h.rafs.length,Number(weatherOnly),'only the weather startup owner may be pending');
  const held = display(h);
  h.clock.now += 2000;
  h.clock.wall += 2000;
  if(weatherOnly) assert.equal(h.advanceFrame(),true);
  await turn();
  assert.deepEqual(display(h),held);
  if (process.env.SALAH_R0042_PROBE) console.log('boot cache / held:',JSON.stringify({cached,held}));
  corrected.release(newYork);
  await operation;
  const recovered = display(h);
  assert.deepEqual([recovered.current,recovered.next,recovered.gregorian,recovered.hijri],
    ['Asr','18:33','2026-09-08','1448-03-09']);
  return {held, atDispatch:corrected.atDispatch};
}

test('P06 boot with a stored location and warm timetable cache withdraws before the corrected-day await', async () => {
  const {held, atDispatch} = await warmBootBoundary();
  assertWithdrawn(atDispatch);
  assertWithdrawn(held);
});

test('P06 early location apply before the first timetable admits only the replacement body', async () => {
  const h = fixture();
  const {operation} = await reachBootLoader(h);
  const old = await atRequest(h,sep9);
  h.openDates();
  assertWithdrawn(display(h));
  const applying = h.apply();
  const held = display(h);
  const replacement = await atRequest(h,sep8,otherLocation.lat);
  old.release(riyadh);
  await operation;
  await turn();
  assert.equal(h.run('today'),null);
  assert.equal(h.run('_loopStarted'),false);
  assert.deepEqual(display(h),held);
  if (process.env.SALAH_R0042_PROBE) console.log('early apply held:',JSON.stringify(held));
  replacement.release(newYork);
  await applying;
  const recovered = display(h);
  assert.deepEqual([recovered.current,recovered.next,recovered.gregorian,recovered.hijri],
    ['Asr','18:33','2026-09-08','1448-03-09']);
  assertWithdrawn(held);
});

function advance(h, ms) {
  h.clock.now += ms;
  h.clock.wall += ms;
}

function frame(h) {
  assert.equal(h.rafs.length,1,'one render-loop frame is pending');
  assert.equal(h.advanceFrame(),true);
}

async function healthy({html=source, preview=false}={}) {
  const day = preview ? mar8 : sep9;
  const successor = preview ? mar9 : '10-09-2026';
  const h = fixture({html,cache:{day,zone:riyadh},simTime:preview?'02:30':null,
    now:preview?'2026-03-08T05:00:00Z':undefined});
  const {operation} = await reachBootLoader(h);
  (await atRequest(h,successor)).release(riyadh);
  (await atRequest(h,day)).release(riyadh);
  await operation;
  frame(h);
  h.openDates();
  const shown = display(h);
  assert.deepEqual([shown.current,shown.gregorian,shown.hijri,shown.previewHidden,shown.previewLabelHidden],
    ['Isha',preview?'2026-03-08':'2026-09-09',preview?'1448-03-09':'1448-03-10',false,false]);
  assert.ok(shown.preview.length > 0, 'a successor preview was published before the stimulus');
  assert.ok(shown.arc.length > 0, 'the old scene has prayer arc markers');
  return h;
}

function assertNewYork(shown) {
  assert.deepEqual([shown.current,shown.next,shown.gregorian,shown.hijri,shown.open],
    ['Asr','18:33','2026-09-08','1448-03-09',true]);
  assert.match(shown.reason,/Zone America\/New_York;/);
  assert.match(shown.status,/until-prayer">Maghrib/);
  assert.match(shown.rows,/class="p on  " data-prayer-key="Maghrib"/);
  assert.match(shown.arc,/dot next/);
}

function requestRefresh(h) {
  h.clock.now += 61000; // expire the existing monotonic acquisition cooldown; hold the wall epoch
  return h.run('loadPrayerData()');
}

async function broadApplyBoundary(html=source) {
  const h = await healthy({html});
  const applying = h.apply();
  const afterCall = display(h);
  assert.equal(h.run('_lastRender'),null);
  const request = await atRequest(h,sep8,otherLocation.lat);
  const held = display(h);
  advance(h,16);
  frame(h);
  assertWithdrawn(display(h));
  request.release(newYork);
  await applying;
  frame(h);
  assertNewYork(display(h));
  return {atDispatch:request.atDispatch, afterCall, held};
}

test('P06 running broad apply clears every prayer and calendar sink before dispatch or yield', async () => {
  const {atDispatch, afterCall, held} = await broadApplyBoundary();
  for (const sample of [atDispatch, afterCall, held]) assertWithdrawn(sample);
});

function watchAuthorityWrites(h) {
  const writes = [];
  for (const selector of ['.cn', '.left', '#dateGregorian', '#dateHijri', '#dateReason']) {
    const node = h.select(selector);
    const descriptor = Object.getOwnPropertyDescriptor(node, 'textContent');
    let text = node.textContent;
    Object.defineProperty(node, 'textContent', {
      configurable:true,
      get() { return descriptor?.get ? descriptor.get.call(this) : text; },
      set(value) {
        writes.push([selector,value]);
        if (descriptor?.set) descriptor.set.call(this,value);
        else text = value;
      },
    });
  }
  return writes;
}

function assertDirectPublication(writes, shown) {
  assert.deepEqual(writes.filter(([selector,value]) =>
    (selector==='.cn' && value==='—') || (selector==='.left' && value==='Prayer times unavailable') ||
    (selector==='#dateGregorian' && value==='Gregorian date unavailable') ||
    (selector==='#dateHijri' && value==='Hijri date unavailable')), [],
  'no interim unavailable writes to prayer or open dialog');
  assert.ok(writes.some(([selector,value]) => selector==='#dateReason' && value===shown.reason),
    'the operation directly wrote the new calendar');
}

async function eligibleLocationCacheBoundary(html=source) {
  const h = await healthy({html});
  // The accepted cache metadata differs from the configured hint.
  const location = {...otherLocation,tz:'Europe/London'};
  h.storage.set('salah:40.71|-74|Europe/London|4|0',
    JSON.stringify({date:sep8,data:timetable(sep8,newYork)}));
  const writes = watchAuthorityWrites(h);
  const applying = h.apply(location);
  const afterCall = display(h);
  const request = await atRequest(h,sep8,location.lat);
  const beforeSettlement = writes.slice();
  request.release(newYork);
  await applying;
  return {afterCall,atDispatch:request.atDispatch,writes:beforeSettlement};
}

test('P06 broad apply publishes a ready replacement cache before returning or dispatching a request', async () => {
  const {afterCall,atDispatch,writes} = await eligibleLocationCacheBoundary();
  assertNewYork(afterCall);
  assertNewYork(atDispatch);
  assertDirectPublication(writes,afterCall);
});

test('P06 a same-day network body is published directly as the zone is adopted', async () => {
  const h = fixture({cache:{day:sep8,zone:riyadh},now:'2026-09-08T17:10:00Z'});
  const {operation} = await reachBootLoader(h);
  (await atRequest(h,sep9)).release(riyadh);
  (await atRequest(h,sep8)).release(riyadh);
  await operation;
  frame(h);
  h.openDates();
  assert.equal(display(h).current,'Isha');
  const refreshing = requestRefresh(h);
  const request = await atRequest(h,sep8);
  const writes = watchAuthorityWrites(h);
  request.release(newYork);
  await refreshing;
  const shown = display(h);
  assert.equal(h.run('tz'),newYork);
  assert.equal(h.rafs.length,1,'the render-loop callback was held');
  assert.deepEqual([shown.current,shown.next,shown.gregorian,shown.hijri],
    ['Dhuhr','15:48','2026-09-08','1448-03-09']);
  assert.match(shown.reason,/Zone America\/New_York;/);
  assertDirectPublication(writes,shown);
});

async function runningZoneBoundary(html=source) {
  const h = await healthy({html});
  const refreshing = requestRefresh(h);
  (await atRequest(h,sep9)).release(newYork);
  const corrected = await atRequest(h,sep8);
  assert.equal(h.run('tz'),newYork);
  assert.equal(h.run('model()'),null,'the old record is ineligible in the adopted zone');
  assert.equal(h.rafs.length,1,'the render-loop callback was held');
  return {h, refreshing, corrected};
}

test('P06 running network zone adoption clears the old scene before the corrected-day request', async () => {
  const {h, refreshing, corrected} = await runningZoneBoundary();
  const held = display(h);
  const receipt = h.run('_lastRender');
  advance(h,16);
  frame(h);
  const during = display(h);
  assert.equal(during.current,'—');
  assert.equal(during.preview,'');
  assert.equal(during.gregorian,'Gregorian date unavailable');
  assert.equal(during.hijri,'Hijri date unavailable');
  corrected.release(newYork);
  await refreshing;
  frame(h);
  assertNewYork(display(h));
  assertWithdrawn(corrected.atDispatch);
  assertWithdrawn(held);
  assert.equal(receipt,null);
});

test('P06 an eligible cache replacement is published before dispatching a corrected-day request', async () => {
  const h = await healthy();
  const refreshing = requestRefresh(h);
  const initial = await atRequest(h,sep9);
  h.cacheForLocation(sep8,newYork);
  const writes = watchAuthorityWrites(h);
  initial.release(newYork);
  const corrected = await atRequest(h,sep8);
  const shown = display(h);
  assertNewYork(shown);
  assertNewYork(corrected.atDispatch);
  assertDirectPublication(writes,shown);
  corrected.release(newYork);
  await refreshing;
});

test('P06 a different zone from the corrected body directly replaces an intervening eligible publication', async () => {
  const {h, refreshing, corrected} = await runningZoneBoundary();
  h.cacheForLocation(sep8,newYork);
  frame(h); // real maintenance admits the newly available local New York record
  assertNewYork(display(h));
  const writes = watchAuthorityWrites(h);
  corrected.release('America/Los_Angeles'); // still the requested civil day, now a third zone
  await refreshing;
  const held = display(h);
  assert.equal(h.run('today.meta.timezone'),'America/Los_Angeles');
  assert.match(held.reason,/Zone America\/Los_Angeles;/);
  assertDirectPublication(writes,held);
  frame(h);
  assert.deepEqual(display(h),held);
});

test('P06 cache-zone adoption withdraws a published timetable even when the cache day itself is ineligible', async () => {
  const h = await healthy();
  h.cacheForLocation('07-09-2026',newYork);
  const refreshing = requestRefresh(h);
  const replacement = await atRequest(h,sep8);
  const held = display(h);
  assert.equal(h.run('_tzAdoptedSource'),'cache');
  assert.equal(h.run('today.meta.timezone'),'Asia/Riyadh');
  assert.equal(h.run('model()'),null);
  replacement.release(newYork);
  await refreshing;
  frame(h);
  assertNewYork(display(h));
  assertWithdrawn(replacement.atDispatch);
  assertWithdrawn(held);
});

test('P06 unchanged authority, including same-zone cache/network refresh and presentation apply, has the pinned main DOM bytes', async () => {
  const h = await healthy();
  const shown = display(h);
  const digest = createHash('sha256').update(JSON.stringify(shown)).digest('hex');
  if (process.env.SALAH_R0042_PROBE) console.log('unchanged-authority main DOM SHA-256:',digest);
  assert.equal(digest,'f9eeadca755ab0111362b044db61f9b649d4481981ab777dbee902219cc164c3');
  const refreshing = requestRefresh(h);
  const sameZone = await atRequest(h,sep9);
  assert.deepEqual(sameZone.atDispatch,shown);
  assert.deepEqual(display(h),shown);
  sameZone.release(riyadh);
  await refreshing;
  frame(h);
  assert.deepEqual(display(h),shown);
  const requestCount = h.requests.length;
  const renaming = h.apply(h.run('({...CONFIG,label:"Fixture rename"})'));
  assert.equal(h.requests.length,requestCount,'presentation-only apply starts no request');
  await renaming;
  frame(h);
  assert.deepEqual(display(h),shown);
});

function assertInvalidDisplay(h, status='Simulation time unavailable') {
  assert.equal(h.run('Number.isNaN(simNow()) && _simBase===null'),true,'the New York gap really invalidates the anchor');
  for (const selector of ['.sky','#wxfx','.climate','.arc','.bar','.cn','.times','.d']) {
    assert.equal(h.select(selector).style.visibility,'hidden',selector);
  }
  assert.equal(h.select('.simclock').textContent,'SIM unavailable');
  assert.equal(h.select('.simclock').style.display,'block');
  assertWithdrawn(display(h),{status});
}

function assertInvalid(h, status='Simulation time unavailable') {
  assertInvalidDisplay(h,status);
  assert.equal(h.run('_lastRender'),null,'no earlier successful full-render receipt survives');
}

async function invalidLoaderBoundary(html=source) {
  const h = await healthy({html,preview:true});
  h.visibility('hidden');
  assert.equal(h.rafs.length,0);
  const refreshing = requestRefresh(h);
  (await atRequest(h,mar8)).release(newYork);
  await refreshing;
  assert.equal(h.run('tz'),newYork);
  assert.equal(h.run('_tzAdoptedSource'),'network');
  assert.equal(h.requests.filter(r=>r.day===mar8).length,2);
  return h;
}

test('P05 loader withdraws the open calendar when New York makes the Riyadh preview anchor invalid', async () => {
  assertInvalid(await invalidLoaderBoundary());
});

async function firstInvalidObserver(html=source, {paused=false}={}) {
  const h = await healthy({html,preview:true});
  if (paused) {
    h.visibility('hidden');
    h.visibility('visible');
    assert.equal(h.run('_prayerResume.published'),true);
    h.visibility('hidden');
  }
  // Isolate each guard as the first observer: use the real configuration
  // binder without the apply reset, so another path cannot clear these sinks.
  h.ctx.gapLocation = otherLocation;
  h.run('bindConfig(SalahConfig.normalize(gapLocation))');
  assert.equal(h.run('Number.isNaN(simNow())'),true);
  assert.equal(display(h).gregorian,'2026-03-08');
  return h;
}

function assertNotReadyResume(h) {
  assert.equal(h.run('qaState().prayerResume.reason'),'not-ready');
  assert.equal(h.run('_prayerResume.published'),false);
  assert.equal(h.run('_prayerResume.acceptedUtcMs'),null);
  assert.equal(h.rafs.length,1,'resume queued a frame without delivering it');
}

test('P05 resume withdraws retained prayer and open dialog in the restoring task before any callback', async () => {
  const h = await firstInvalidObserver(source,{paused:true});
  h.visibility('visible');
  assertNotReadyResume(h);
  assertInvalid(h);
});

test('P05 unready resume under unchanged authority withdraws visible facts while retaining the historical frame', async () => {
  const h = await healthy({preview:true});
  const historical = h.run('_lastRender');
  assert.ok(historical && historical.generation===h.run('_runtimeGeneration') && historical.zone===h.run('tz'));
  h.visibility('hidden');
  advance(h,1000);
  h.run('_simValid=false;_simBase=null;_simInvalidTz=tz;');
  h.visibility('visible');
  assertNotReadyResume(h);
  assertInvalidDisplay(h);
  assert.equal(h.run('_lastRender'),historical,'same-authority not-ready return retains only the last historical frame');
});

test('P05 an offscreen optical capture is an observation before genuine resume', async () => {
  const h=await healthy({preview:true});
  const historical=h.run('_lastRender');
  assert.ok(historical);
  h.visibility('hidden');
  assert.equal(h.rafs.length,0);
  h.run('_simValid=false; _simBase=null; _simInvalidTz=tz;');
  const before=display(h);
  assert.equal(h.run('window.SalahNativeSkyHost.capture(false).sceneIdentity'),null);
  assert.deepEqual(display(h),before,'a scene identity read must not publish or retire prayer');
  assert.equal(h.run('_lastRender'),historical);
  h.visibility('visible');
  assertNotReadyResume(h);
  assertInvalidDisplay(h);
  assert.equal(h.run('_lastRender'),historical);
  frame(h);
  assertInvalid(h);
});

test('P05 optional optical capture cannot retire history within the restoring task', async () => {
  const h=await healthy({preview:true});
  const historical=h.run('_lastRender');
  assert.ok(historical);
  h.visibility('hidden');
  h.run('_simValid=false; _simBase=null; _simInvalidTz=tz;');
  let atOptional;
  h.ctx.SalahMoonRuntime={
    request(){
      const before=h.run('_lastRender');
      const capture=h.run('window.SalahNativeSkyHost.capture(false)');
      atOptional={before,after:h.run('_lastRender'),identity:capture.sceneIdentity};
      return false;
    },
    surface(){ return null; },
  };
  h.visibility('visible');
  assertNotReadyResume(h);
  assertInvalidDisplay(h);
  assert.ok(atOptional,'the real optional stage ran after prayer');
  assert.equal(atOptional.identity,null);
  assert.equal(atOptional.before,historical);
  assert.equal(atOptional.after,historical,'optional observer cannot clear the receipt');
  assert.equal(h.run('_lastRender'),historical,'task return preserves the matching historical frame');
  frame(h);
  assertInvalid(h);
});

test('P05 a real invalid frame before a pause retires history and resume does not recreate it', async () => {
  const h=await healthy({preview:true});
  assert.ok(h.run('_lastRender'));
  h.run('_simValid=false; _simBase=null; _simInvalidTz=tz;');
  frame(h);
  assertInvalid(h);
  h.visibility('hidden');
  h.visibility('visible');
  assertNotReadyResume(h);
  assertInvalid(h);
});

test('P05 unready resume clears a retired generation even when the zone is unchanged', async () => {
  const h = await healthy({preview:true});
  const historical = h.run('_lastRender');
  assert.ok(historical);
  h.visibility('hidden');
  h.run('beginRuntimeGeneration(); _simValid=false; _simBase=null; _simInvalidTz=tz;');
  assert.equal(historical.zone,h.run('tz'));
  assert.equal(historical.generation+1,h.run('_runtimeGeneration'));
  h.visibility('visible');
  assertNotReadyResume(h);
  assertInvalid(h);
});

test('P05 every invalid loop callback withdraws prayer and dialog without requiring a full render', async () => {
  const h = await firstInvalidObserver();
  const samples = [];
  for (const delta of [16,984,1000]) {
    advance(h,delta);
    frame(h);
    samples.push(display(h));
  }
  assertInvalid(h);
  for (const sample of samples) assertWithdrawn(sample,{status:'Simulation time unavailable'});
});

test('P05 an already-invalid preview also withdraws on entry to the loader', async () => {
  const h = await firstInvalidObserver();
  const before = h.requests.length;
  await h.run('loadPrayerData()');
  assert.equal(h.requests.length,before,'invalid civil day starts no request');
  assertInvalid(h);
});

test('P05 integrated adoption, invalid resume and frames, direct render status, then valid recovery before Moon work', async () => {
  const h = await invalidLoaderBoundary();
  h.visibility('visible');
  assertNotReadyResume(h);
  const samples = [display(h)];
  for (const delta of [16,984,1000]) {
    advance(h,delta);
    frame(h);
    samples.push(display(h));
  }
  h.run('render()');
  assertInvalid(h,'Prayer times unavailable');
  h.visibility('hidden');
  const returning = {...storedLocation, lat:21.42};
  const applying = h.apply(returning);
  (await atRequest(h,mar8,returning.lat)).release(riyadh);
  await applying;
  assert.equal(h.run('_lastRender'),null,'the held recovery did not produce a full render');
  let atMoon;
  h.ctx.SalahMoonRuntime = {
    request(){ atMoon ??= display(h); return false; },
    surface(){ return null; },
  };
  h.visibility('visible');
  const recovered = display(h);
  assert.equal(h.run('_prayerResume.published'),true);
  assert.equal(h.run('_lastRender'),null);
  assert.equal(h.rafs.length,1);
  assert.deepEqual(atMoon,recovered,'Moon work sees the same recovered publication as the task return');
  assert.equal(h.run('_renderFaults.has("moon-resume")'),false,'the recovery control uses a healthy optional boundary');
  assert.deepEqual([recovered.current,recovered.gregorian,recovered.hijri,recovered.open],
    ['Isha','2026-03-08','1448-03-09',true]);
  assert.match(recovered.reason,/Zone Asia\/Riyadh;/);
  for (const selector of ['.sky','#wxfx','.climate','.arc','.bar','.cn','.times','.d']) {
    assert.notEqual(h.select(selector).style.visibility,'hidden',selector);
  }
  for (const sample of samples) assertWithdrawn(sample,{status:'Simulation time unavailable'});
});

async function supersededSettlement(html=source) {
  const h = fixture({html});
  let releaseSettlement;
  h.ctx.holdSettlement = data => new Promise(resolve => { releaseSettlement = () => resolve(data); });
  // Hold the admitted transport result at the last await, before the loader's
  // continuation. A body released before transport admission is already
  // rejected by its independent abort/attempt fence (covered at cold boot).
  h.run(`const realFetchTimings=fetchTimings;
    fetchTimings=async(day,op)=>{
      const data=await realFetchTimings(day,op);
      return op?.kind==="current" && op.lat===24.47 ? holdSettlement(data) : data;
    };`);
  const {operation} = await reachBootLoader(h);
  const departed = await atRequest(h,sep9);
  departed.release(riyadh);
  await turn();
  assert.equal(typeof releaseSettlement,'function','transport admitted the departing result before the hold');
  assert.equal(h.run('today'),null);
  h.openDates();

  const replacement = {...storedLocation,lat:21.42};
  const applying = h.apply(replacement);
  (await atRequest(h,sep9,replacement.lat)).release(riyadh,{Fajr:'05:07'});
  await applying;
  const current = display(h);
  assert.equal(current.next,'05:07');
  releaseSettlement();
  await operation;
  frame(h);
  return {current,afterLateSettlement:display(h)};
}

test('P06 a superseded loader continuation cannot replace the new generation timetable', async () => {
  const {current, afterLateSettlement} = await supersededSettlement();
  assert.deepEqual(afterLateSettlement,current);
});

test('P01 preservation: a one-millisecond midnight split withdraws, then maintenance promotes the successor', async () => {
  const h = fixture({cache:{day:sep8,zone:riyadh},now:'2026-09-08T20:59:59.999Z'});
  const {operation} = await reachBootLoader(h);
  (await atRequest(h,sep9)).release(riyadh);
  (await atRequest(h,sep8)).release(riyadh);
  await operation;
  frame(h);
  h.openDates();
  assert.equal(display(h).gregorian,'2026-09-08');
  assert.equal(h.run('tomorrow.date.gregorian.date'),sep9);
  h.ctx.stepWallClock = () => advance(h,1);
  h.run(`const realMaintain=maintainPrayerDay;
    maintainPrayerDay=()=>{
      realMaintain();
      maintainPrayerDay=realMaintain;
      stepWallClock();
    };`);
  frame(h);
  assert.equal(h.run('today.date.gregorian.date'),sep8);
  assertWithdrawn(display(h));
  frame(h);
  assert.equal(h.run('today.date.gregorian.date'),sep9);
  assert.equal(display(h).gregorian,'2026-09-09');
  assert.equal(display(h).hijri,'1448-03-10');
});

function editOnce(html, before, after) {
  assert.equal(typeof before,'string','required seeded-defect anchor');
  assert.equal(html.split(before).length,2,'exactly one seeded-defect anchor');
  assert.notEqual(before,after);
  return html.replace(before,after);
}

function rejectsOldDialog(check, oldDate) {
  return assert.rejects(check, error =>
    error.code==='ERR_ASSERTION' && error.stack.includes('at assertWithdrawn (') &&
    error.actual?.[0]===oldDate && error.expected?.[0]==='Gregorian date unavailable');
}

const invalidWithdrawal = /if\(caller!=="render"\) runRenderStage\("prayer",\(\)=>\{[^}]+\}\);/.exec(source)?.[0];

test('R0042 mutant P05: hiding the footer without clearing the dialog is rejected', async () => {
  const mutant = editOnce(source,invalidWithdrawal,invalidWithdrawal.replace('withdrawnPrayerStage','withdrawPrayerPresentation'));
  const h = await invalidLoaderBoundary(mutant);
  await rejectsOldDialog(async()=>assertInvalid(h),'2026-03-08');
});

test('R0042 mutant P05: withdrawal only on direct render is rejected at a loop callback', async () => {
  const mutant = editOnce(source,invalidWithdrawal,'/* defer to direct render */');
  const h = await firstInvalidObserver(mutant);
  frame(h);
  await rejectsOldDialog(async()=>assertInvalid(h),'2026-03-08');
});

test('R0042 mutant P05: restoring the retired calendar projection on resume is rejected', async () => {
  const mutant = editOnce(source,
    '  _prayerResume=Object.freeze({...attempt,reason:"pending"});\n  try{\n    if(!simulationReady("resume")){',
    '  _prayerResume=Object.freeze({...attempt,reason:"pending"});\n  const retired=_lastDateTruth;\n  try{\n    if(!simulationReady("resume")){\n      if(retired) renderCalendarDates(retired);');
  const h = await firstInvalidObserver(mutant,{paused:true});
  h.visibility('visible');
  assertNotReadyResume(h);
  await rejectsOldDialog(async()=>assertInvalid(h),'2026-03-08');
});

test('R0042 mutant P06: a prayer-only broad reset is rejected before the request can yield', async () => {
  const mutant = editOnce(source,
    'if(afterLocationPrayer || (cacheZoneChanged && (_loopStarted || !cachedAdopted))) publishAuthorityPrayer();',
    'if(afterLocationPrayer) withdrawPrayerPresentation(); else if(cacheZoneChanged) publishAuthorityPrayer();');
  const {atDispatch} = await broadApplyBoundary(mutant);
  await rejectsOldDialog(async()=>assertWithdrawn(atDispatch),'2026-09-09');
});

test('R0042 mutant P06: deferring zone withdrawal to the next publication is rejected at dispatch', async () => {
  const mutant = editOnce(source,
    '        promoteAvailableAuthorityDay(day);\n        publishAuthorityPrayer();',
    '        promoteAvailableAuthorityDay(day);\n        _renderDirty=true;');
  const {atDispatch} = await warmBootBoundary(mutant);
  await rejectsOldDialog(async()=>assertWithdrawn(atDispatch),'2026-09-09');
});

test('R0042 mutant P06: unchecked settlement of a late loader body is rejected by the published next prayer', async () => {
  // Remove both post-transport ownership fences for this loader path. Removing
  // only one leaves the other to reject the admitted-but-superseded result.
  let mutant = editOnce(source,'let data=await fetchTimings(requested,op);\n    if(!prayerResultEligible(op)) return;',
    'let data=await fetchTimings(requested,op);');
  mutant = editOnce(mutant,'const adopted=adoptPrayerBundle(data,requested,op);',
    'const adopted=adoptPrayerBundle(data,requested);');
  const {current, afterLateSettlement} = await supersededSettlement(mutant);
  assert.throws(()=>assert.deepEqual(afterLateSettlement,current),error=>
    error.code==='ERR_ASSERTION' && error.actual.next==='04:47' && error.expected.next==='05:07');
});

test('R0042 mutant P06: a clear before ready publication is rejected even when the final DOM is correct', async () => {
  const mutant = editOnce(source,'    publishPrayerStage(false);',
    '    withdrawnPrayerStage();\n    publishPrayerStage(false);');
  const {afterCall,atDispatch,writes} = await eligibleLocationCacheBoundary(mutant);
  assertNewYork(afterCall);
  assertNewYork(atDispatch);
  assert.throws(()=>assertDirectPublication(writes,afterCall),
    error=>error.code==='ERR_ASSERTION' && /no interim unavailable writes/.test(error.message));
});
