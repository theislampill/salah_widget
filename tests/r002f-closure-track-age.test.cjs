'use strict';
// R2F-12: retrieval provenance belongs to the admitted hourly track, not to the
// retained current receipt or the simulated clock. These are actual native
// decision/publication controls, not rendered-browser accessibility evidence.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const F=require('./weather-renewal-fixture.cjs');
const SOURCE=fs.readFileSync(process.env.R2F_CLOSURE_SOURCE||require('./weather-no-timetable-fixture.cjs').sourcePath,'utf8');
const copy=v=>JSON.parse(JSON.stringify(v));
async function preview({age=12000,position='inside',source=SOURCE,metadata='known'}={}){
  const s=await F.scene({source,phaseMs:25000,code:63,precipitation:1.5}),h=s.h;
  s.L.frame();await F.flush();
  h.ctx.__age=age;h.ctx.__position=position;h.ctx.__metadata=metadata;
  h.run(`window.__received=Date.now()-__age;weatherTrack={...weatherTrack,retrievedAt:__metadata==='missing'?undefined:__received};
    const point=__position==='before-first'?weatherTrack.ep[0]-1:__position==='after-last'?weatherTrack.ep.at(-1)+1:
      __position==='first'?weatherTrack.ep[0]:__position==='last'?weatherTrack.ep.at(-1):weatherTrack.ep[1];
    SalahClock.set({rate:0,utcMs:point});`);
  return s;
}
function disclosure(h){
  const q=copy(h.run('qaState()')),header=copy(h.run('_lastWeatherHeader'));
  assert(q.weatherCandidate.previewTrack,'pure candidate must disclose track provenance');
  assert.deepEqual(q.wxTruth.previewTrack,q.weatherCandidate.previewTrack,'public diagnostic carries the same sampled provenance');
  return {track:q.weatherCandidate.previewTrack,q,header};
}
async function inside(source=SOURCE){
  const s=await preview({source}),h=s.h,{track,q,header}=disclosure(h);
  assert.deepEqual(track,{state:'available',range:'inside',retrievedAt:h.run('__received'),retrievalAgeMs:12000});
  assert.equal(q.weatherCandidate.conditionState,'preview-rain');
  assert.equal(header.temperature,23);assert.equal(header.previewTrack.retrievalAgeMs,12000);
  assert.match(header.label,/track retrieval age 12 s/,'accessible header must disclose track age');
  assert.match(header.information.currentText,/informational; not a validity bound/);
  assert.equal(h.select('#wi').getAttribute('aria-label'),header.label,'actual accessible icon uses the information');
  assert.match(h.select('#weather-information').textContent,/track retrieval age 12 s/);
  return s;
}
test('R2F-12 in-range preview publishes track retrieval instant and age in diagnostics and accessible information',()=>inside());
test('R2F-12 both endpoints are inside; outside weather is unavailable but track age remains disclosed',async()=>{
  for(const position of ['first','last','before-first','after-last']){
    const s=await preview({position}),{track,q,header}=disclosure(s.h);
    const range=['first','last'].includes(position)?'inside':position;
    assert.equal(track.range,range);assert.equal(track.state,'available');assert.equal(track.retrievalAgeMs,12000);
    assert.equal(!!q.weatherCandidate.record,range==='inside');
    assert.match(header.label,/track retrieval age 12 s/);
    if(range!=='inside')assert.equal(header.conditionState,'unavailable');
  }
});
async function oldTrack(source=SOURCE){
  const age=3*24*3600000,s=await preview({age,source}),{track,q,header}=disclosure(s.h);
  assert.equal(track.retrievalAgeMs,age,'old track age is disclosed, not replaced by current receipt age');
  assert.equal(q.weatherCandidate.conditionState,'preview-rain','retrieval age is not a forecast-preview validity cutoff');
  assert.equal(header.temperature,23);assert.match(header.label,/track retrieval age 259200 s/);
  assert.equal(q.weatherCandidate.forecast,null,'ordinary forecast metadata may have its independent expiry');
}
test('R2F-12 three-day-old in-range track stays eligible under explicit simulated time',()=>oldTrack());
test('R2F-12 missing and future retrieval metadata are disclosed without invented zero age',async()=>{
  const missing=await preview({metadata:'missing'}),m=disclosure(missing.h);
  assert.equal(m.track.retrievedAt,null);assert.equal(m.track.retrievalAgeMs,null);
  assert.match(m.header.label,/track retrieval age unavailable/);assert.equal(m.header.conditionState,'preview-rain');
  const future=await preview({age:-1000}),f=disclosure(future.h);
  assert.equal(f.track.retrievalAgeMs,-1000);assert.match(f.header.label,/track retrieval timestamp is 1 s in the future/);
  assert.equal(f.header.conditionState,'preview-rain','metadata does not introduce a new preview validity rule');
});
test('R2F-12 absent, empty and foreign-target tracks disclose unavailable provenance rather than current receipt age',async()=>{
  for(const track of ['null','{ep:[],retrievedAt:Date.now(),target:currentWeatherTarget()}',
    '{...weatherTrack,target:{...currentWeatherTarget(),generation:_runtimeGeneration+1}}']){
    const s=await preview(),h=s.h;h.run(`weatherTrack=${track};publishWeatherFacts("track-loss")`);
    const d=disclosure(h);
    assert.deepEqual(d.track,{state:'unavailable',range:'no-track',retrievedAt:null,retrievalAgeMs:null});
    assert.equal(d.header.conditionState,'unavailable');assert.match(d.header.label,/hourly forecast track unavailable/);
  }
});
async function realClock(source=SOURCE){
  const s=await preview({source}),h=s.h,scene=h.run('simNow()');
  s.elapse(5000);const {track}=disclosure(h);
  assert.equal(h.run('simNow()'),scene,'preview scene stays frozen');
  assert.equal(track.retrievalAgeMs,17000,'age advances on the real receipt clock');
  h.run('publishWeatherFacts("age-disclosure")');assert.match(h.run('_lastWeatherHeader.label'),/track retrieval age 17 s/);
}
test('R2F-12 retrieval age advances with real time while simulated time stays frozen',()=>realClock());
test('R2F-12 diagnostic age reads publish, request, store and adopt nothing',async()=>{
  const s=await preview(),h=s.h;
  h.run(`window.__beforeAgeRead={header:_lastWeatherHeader,publication:_weatherFactsPublication,cloud:_cloudPublication,
    information:_weatherInformationCache,decision:_wxDecisionCache,weather,weatherTrack};
    window.__storedAgeRead=0;localStorage.setItem=()=>{__storedAgeRead++;throw Error("diagnostic storage write");};`);
  const count=s.requests(),raster=copy(h.raster);
  for(let i=0;i<4;i++)disclosure(h);
  assert.equal(s.requests(),count);assert.deepEqual(h.raster,raster);
  assert.equal(h.run('__storedAgeRead'),0);
  assert.equal(h.run(`__beforeAgeRead.header===_lastWeatherHeader&&__beforeAgeRead.publication===_weatherFactsPublication&&
    __beforeAgeRead.cloud===_cloudPublication&&__beforeAgeRead.information===_weatherInformationCache&&
    __beforeAgeRead.decision===_wxDecisionCache&&__beforeAgeRead.weather===weather&&__beforeAgeRead.weatherTrack===weatherTrack`),true);
});
test('live and explicit simulated weather do not inherit forecast-preview track metadata',async()=>{
  const s=await preview(),h=s.h;h.run('SalahClock.set({live:true})');
  assert.equal(h.run('qaState().weatherCandidate.previewTrack'),undefined);
  h.run('SIM.wx=63;SIM.precip="2";startWeather(true);SalahClock.set({rate:0,utcMs:Date.now()})');
  assert.equal(h.run('qaState().weatherCandidate.previewTrack'),undefined);
  assert.equal(h.run('qaState().weatherCandidate.record.src'),'sim');
});
test('track-age controls kill wrong clock, omitted disclosure, and an invented age cutoff',async()=>{
  const edits=[
    ['retrievalAgeMs:retrievedAt==null?null:sample.realUtcMs-retrievedAt','retrievalAgeMs:retrievedAt==null?null:sample.sceneUtcMs-retrievedAt',realClock,/retrievalAgeMs|real receipt clock/],
    ['decision.previewTrack=weatherPreviewTrack(overrides.forecastTrack,target,sample);','void 0;',inside,/must disclose track provenance/],
    ['    if(range!=="inside")return null;','    if(range!=="inside"||sample.realUtcMs-track.retrievedAt>21600000)return null;',oldTrack,/validity cutoff/]
  ];
  for(const [from,to,control,message] of edits){
    assert.equal(SOURCE.split(from).length,2,'one exact authored mutation anchor');
    await assert.rejects(()=>control(SOURCE.replace(from,to)),e=>e instanceof assert.AssertionError&&message.test(e.message));
  }
});
