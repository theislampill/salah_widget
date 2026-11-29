'use strict';
// Pure admission controls; the VM exercises evaluator reads, not a browser.
const assert = require('node:assert/strict');
const test = require('node:test');
const vm = require('node:vm');
let api;
try { api = require('../tools/qa/r0035-observation.cjs'); }
catch (error) { if (error.code !== 'MODULE_NOT_FOUND') throw error; }
const H = 'a'.repeat(64), J = 'b'.repeat(64), PNG = 'c'.repeat(64);
const UTC = Date.parse('2026-11-10T19:30:00Z');
const HASH = '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh&qa=1';
const clone = x => structuredClone(x);

function witness(mode = 'ordinary') {
  const reduce = mode !== 'ordinary', full = mode === 'override', effective = reduce && !full;
  const identity = JSON.stringify(['24.47|39.61|Asia/Riyadh|wall', 0, 24.47, 39.61, 0,
    {azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0}, null, 0, effective, true, 'c', 'Asia/Riyadh', 1,
    'default zero; no bound eligible weather height', null]);
  const plan = {schema:'salah-r0035-observation-plan/1', captureCount:2, maxCaptureMs:1000,
    resources:[{path:'/index.html',sha256:H,mime:'text/html'},
      {path:'/real-sky/native-sky.css',sha256:J,mime:'text/css'}],
    scenario:{id:'clear-madinah-'+mode, hash:HASH+(full?'&motion=full':''),
      sceneIdentity:'24.47|39.61|Asia/Riyadh|wall', generation:0,
      config:{lat:24.47,lon:39.61,tz:'Asia/Riyadh',method:'4',units:'c'},
      utcRange:[UTC,UTC+20000],sunElRange:[-90,-18],
      wx:{code:null,cloud:null,temp:null,rh:null,vis:null,wind:null},
      motion:{reducedMotion:reduce,motionFull:full,timeScale:1},
      gate:effective?'reduced-motion':'active'}};
  const box = (x,y,width,height) => ({x,y,width,height,display:'block',visibility:'visible',opacity:1,effectiveOpacity:1});
  function snapshot(at, draws, displayedUtc) {
    return {schema:'salah-r0035-page-observation/1', faults:[], atMs:at, wallUtcMs:UTC+at,
      hash:plan.scenario.hash, config:clone(plan.scenario.config),sunEl:-40,wx:clone(plan.scenario.wx),
      motion:{...plan.scenario.motion,followWallClock:true,paused:false,hidden:false,overlay:false},
      selected:{layer:'refined',selector:'.real-sky-canvas',producer:{layer:'refined',active:!effective,
        reason:effective?'reduced-motion':null,eligible:effective?0:3,cadenceMs:66.7,applications:20,restores:0}},
      status:{physical:true,status:'ready',errors:[],scintillationError:null,presentationDraws:draws,
        displayed:{identity,utcMs:displayedUtc,retained:false}},
      geometry:{devicePixelRatio:1,
        card:{...box(0,0,325,530),clientWidth:323,clientHeight:528,position:'relative',boxSizing:'border-box'},
        canvas:{...box(1,1,323,528),width:323,height:528,backingWidth:325,backingHeight:530,
          position:'absolute',pointerEvents:'none',zIndex:'0'},
        buckle:box(150,20,25,25),footer:{...box(26,495,273,14),text:'10 Nov 2026 • 30 Jumada I 1448'},
        rows:Array.from({length:6},(_,i)=>({...box(16,290+i*31,293,25),text:'Prayer '+i+' 00:00'})),
        fonts:{status:'loaded',webfonts:false,cardFontFamily:'system-ui'}}};
  }
  const record = {schema:'salah-r0035-observation/1',scenarioId:plan.scenario.id,
    resources:plan.resources.map(r=>({path:r.path,sourceSha256:r.sha256,responseSha256:r.sha256,
      status:200,contentType:r.mime+'; charset=utf-8'})),
    captures:[0,1].map(i=>({index:i,beforeHostMs:90+i*2000,startMs:100+i*2000,
      endMs:200+i*2000,afterHostMs:210+i*2000,
      png:{sha256:PNG,width:325,height:530},
      before:snapshot(900+i*2000,10+i*2,UTC+800+i*2000),
      after:snapshot(1200+i*2000,10+i*2,UTC+800+i*2000)}))};
  return {plan,record,snapshot};
}
function admit(plan, record) {
  assert.equal(typeof api?.admitObservation,'function','admission implementation is required');
  return api.admitObservation(plan,record);
}
function reject(edit, code) {
  const {plan,record}=witness(); edit(plan,record);
  const r=admit(plan,record); assert.equal(r.admitted,false);
  assert.ok(r.errors.some(x=>x.includes(code)),JSON.stringify(r));
}

test('complete exact-bound steady witness is admitted only as observations',()=>{
  const {plan,record}=witness(), before=clone({plan,record});
  const r=admit(plan,record);
  assert.equal(r.admitted,true); assert.deepEqual(r.errors,[]);
  assert.equal(r.nativeQualified,false); assert.equal(r.exactScreenshotPublication,'NOT_ESTABLISHED');
  assert.deepEqual({plan,record},before);
});
test('ordinary publication advancement does not require frozen UTC or draw count',()=>{
  const {plan,record}=witness();
  record.captures[0].after.status.presentationDraws=11;
  record.captures[0].after.status.displayed.utcMs=UTC+1000;
  const r=admit(plan,record); assert.equal(r.admitted,true);
  assert.equal(r.joins[0],'advancing-steady-scene-bracket');
});
test('recomposition of the same numerical frame may increment presentationDraws',()=>{
  const {plan,record}=witness();record.captures[0].after.status.presentationDraws=11;
  assert.equal(admit(plan,record).admitted,true);
});
test('host capture and page performance clocks are ordered separately',()=>{
  const {plan,record}=witness();
  for(const c of record.captures)for(const k of ['beforeHostMs','startMs','endMs','afterHostMs'])c[k]+=1000000;
  assert.equal(admit(plan,record).admitted,true);
});
for(const mode of ['reduced','override'])test(mode+' motion state has its actual gate reason',()=>{
  const {plan,record}=witness(mode);assert.equal(admit(plan,record).admitted,true);
  record.captures[0].after.selected.producer.reason=mode==='reduced'?null:'reduced-motion';
  assert.equal(admit(plan,record).admitted,false);
});
test('wrong source bytes and wrong response bytes both reject',()=>{
  reject((p,r)=>r.resources[0].sourceSha256=J,'source');
  reject((p,r)=>r.resources[0].responseSha256=J,'response');
  reject((p,r)=>r.resources.pop(),'resource');
  reject((p,r)=>r.resources.push(clone(r.resources[0])),'resource');
});
test('CSS MIME alone and geometry alone cannot admit unstyled content',()=>{
  reject((p,r)=>r.resources[1].contentType='text/plain','mime');
  reject((p,r)=>r.captures[0].before.geometry.card.width=357,'geometry');
  reject((p,r)=>r.captures[0].before.geometry.canvas.position='static','geometry');
  reject((p,r)=>r.captures[0].before.geometry.canvas.width=325,'geometry');
});
test('missing sample and duplicate sequence number reject',()=>{
  reject((p,r)=>r.captures.pop(),'capture-count');
  reject((p,r)=>r.captures[1].index=0,'index');
});
test('wrong selected owner and latest diagnostic frame cannot replace displayed state',()=>{
  reject((p,r)=>r.captures[0].before.selected.layer='preview','selected');
  reject((p,r)=>{const b=r.captures[0].before;b.realSkyFrame={utcMs:UTC};delete b.status.displayed;},'displayed');
  reject((p,r)=>r.captures[0].before.selected.producer.layer='preview','producer');
});
test('identity changes, counter rollback and UTC change without draw reject',()=>{
  reject((p,r)=>{const d=r.captures[0].after.status.displayed;const x=JSON.parse(d.identity);x[1]=1;d.identity=JSON.stringify(x);},'identity');
  reject((p,r)=>r.captures[0].after.status.presentationDraws=9,'display-join');
  reject((p,r)=>r.captures[0].after.status.displayed.utcMs+=1,'display-join');
});
test('retained/error states and expired displayed numerical frame reject',()=>{
  reject((p,r)=>r.captures[0].before.status.displayed.retained=true,'displayed');
  reject((p,r)=>r.captures[0].before.status.errors.push('render fault'),'status');
  reject((p,r)=>r.captures[0].before.status.displayed.utcMs-=31000,'displayed');
});
test('weather, solar and location admission is measured against declared scenario',()=>{
  reject((p,r)=>r.captures[0].before.wx.cloud=55,'scenario');
  reject((p,r)=>r.captures[0].before.sunEl=10,'scenario');
  reject((p,r)=>r.captures[0].before.config.lat=0,'scenario');
  reject((p,r)=>r.captures[0].before.motion.followWallClock=false,'motion');
});
test('six unclipped rows, visible footer and centered buckle are required',()=>{
  reject((p,r)=>r.captures[0].before.geometry.rows.pop(),'geometry');
  reject((p,r)=>r.captures[0].before.geometry.footer.y=525,'geometry');
  reject((p,r)=>r.captures[0].before.geometry.buckle.x=130,'geometry');
  reject((p,r)=>r.captures[0].before.geometry.fonts.status='loading','fonts');
});
test('missing display metadata and a transparent ancestor cannot claim visible UI',()=>{
  reject((p,r)=>delete r.captures[0].before.geometry.footer.display,'geometry');
  reject((p,r)=>r.captures[0].before.geometry.rows[0].effectiveOpacity=0,'geometry');
});
test('malformed encoded native identity does not pass on its selected fields alone',()=>{
  reject((p,r)=>{for(const c of r.captures)for(const o of [c.before,c.after]){
    const id=JSON.parse(o.status.displayed.identity);id[4]=null;o.status.displayed.identity=JSON.stringify(id);
  }},'identity');
});
test('declared no-detectable-star scene is admitted without claiming active twinkle',()=>{
  const {plan,record}=witness();plan.scenario.gate='no-detectable-star';
  for(const c of record.captures)for(const o of [c.before,c.after])Object.assign(o.selected.producer,
    {active:false,reason:'no-detectable-star',eligible:0});
  assert.equal(admit(plan,record).admitted,true);
  record.captures[0].after.selected.producer.eligible=1;
  assert.equal(admit(plan,record).admitted,false);
});
test('bad dimensions, hashes and crossed capture clocks reject',()=>{
  reject((p,r)=>r.captures[0].png.width=324,'png');
  reject((p,r)=>r.captures[0].png.sha256='bad','png');
  reject((p,r)=>r.captures[0].startMs=1300,'capture-time');
  reject((p,r)=>r.captures[0].after.atMs=800,'page-clock');
});
test('nonfinite, wrong-type and cyclic input fail closed',()=>{
  reject((p,r)=>r.captures[0].before.sunEl=NaN,'data');
  reject((p,r)=>r.captures[0].before.status.presentationDraws='10','status');
  reject((p,r)=>r.circular=r,'data');
  assert.equal(admit(null,{}).admitted,false);
});
test('accessors are rejected without invocation',()=>{
  const {plan,record}=witness();let calls=0;
  Object.defineProperty(record,'trap',{enumerable:true,get(){calls++;throw Error('getter ran');}});
  assert.equal(admit(plan,record).admitted,false);assert.equal(calls,0);
});

test('serialized evaluator reads actual fields without diagnostic-frame or adopting Moon calls',()=>{
  assert.equal(typeof api?.evaluatePageObservation,'function','passive evaluator is required');
  const {plan,record}=witness(), s=record.captures[0].before;
  const cls={contains:n=>n==='real-sky-composed'};
  function element(g){return {width:g.backingWidth,height:g.backingHeight,clientWidth:g.clientWidth,
    clientHeight:g.clientHeight,textContent:g.text??'',classList:cls,
    getBoundingClientRect:()=>({x:g.x,y:g.y,width:g.width,height:g.height}),styleValues:g};}
  const nodes={'.c':element(s.geometry.card),'.real-sky-canvas':element(s.geometry.canvas),
    '.buckle':element(s.geometry.buckle),'.d':element(s.geometry.footer)};
  const rows=s.geometry.rows.map(element), calls=[];let duplicateCanvas=false;
  const sandbox={performance:{now:()=>900},Date:{now:()=>UTC+900},devicePixelRatio:1,
    URLSearchParams,location:{hash:plan.scenario.hash},TIMESCALE:1,FOLLOW_WALL_CLOCK:true,
    matchMedia:()=>({matches:false}),getComputedStyle:e=>({...e.styleValues,fontFamily:'system-ui'}),
    document:{hidden:false,fonts:{status:'loaded'},documentElement:{classList:{contains:()=>false}},
      querySelector:q=>nodes[q]??null,querySelectorAll:q=>q==='.c .p'?rows:
        q==='.real-sky-canvas'&&duplicateCanvas?[nodes[q],nodes[q]]:nodes[q]?[nodes[q]]:[]},
    window:{qaState:()=>({config:s.config,sunEl:s.sunEl,wx:s.wx}),realSkyState:()=>s.status,
      SalahRealSky:{scintillation:s.selected.producer},
      realSkyFrame(){calls.push('frame');throw Error('not selected authority');},
      SalahMoonRuntime:{surface(){calls.push('surface');throw Error('adoption');}},
      setTimeout(){calls.push('timer');throw Error('timer');}}};
  const observed=vm.runInNewContext('('+api.evaluatePageObservation.toString()+')()',sandbox);
  assert.deepEqual(calls,[]);assert.deepEqual(Array.from(observed.faults),[]);
  assert.equal(observed.status.displayed.identity,s.status.displayed.identity);
  assert.equal(observed.selected.selector,'.real-sky-canvas');
  assert.equal(observed.geometry.rows.length,6);assert.equal(observed.sunEl,-40);
  assert.equal(observed.motion.timeScale,1);
  plan.captureCount=1;record.captures.length=1;
  record.captures[0].before=JSON.parse(JSON.stringify(observed));
  record.captures[0].after=JSON.parse(JSON.stringify(observed));
  assert.equal(admit(plan,record).admitted,true);
  rows[0].parentElement={styleValues:{display:'block',visibility:'visible',opacity:0}};
  const obscured=vm.runInNewContext('('+api.evaluatePageObservation.toString()+')()',sandbox);
  assert.equal(obscured.geometry.rows[0].effectiveOpacity,0);
  record.captures[0].after=JSON.parse(JSON.stringify(obscured));
  assert.equal(admit(plan,record).admitted,false);
  duplicateCanvas=true;
  const ambiguous=vm.runInNewContext('('+api.evaluatePageObservation.toString()+')()',sandbox);
  assert.ok(ambiguous.faults.includes('selected canvas count'));
});


test('array prototype accessors are rejected without executing inherited code',()=>{
  const {plan,record}=witness();let called=0;
  const proto=Object.create(Array.prototype);
  Object.defineProperty(proto,'every',{get(){called++;return Array.prototype.every;}});
  Object.setPrototypeOf(plan.scenario.utcRange,proto);
  const result=admit(plan,record);
  assert.equal(result.admitted,false);assert.equal(called,0);
});
test('inherited resource iteration cannot bypass actual response identity',()=>{
  const {plan,record}=witness();record.resources[0].responseSha256=J;
  const proto=Object.create(Array.prototype);
  proto[Symbol.iterator]=function*(){};proto.some=()=>true;
  Object.setPrototypeOf(plan.resources,proto);
  assert.equal(admit(plan,record).admitted,false);
});
test('a numeric-looking nonindex key cannot conceal a missing prayer row',()=>{
  const {plan,record}=witness();const rows=record.captures[0].before.geometry.rows;
  delete rows[0];rows['4294967295']=null;
  assert.equal(rows.length,6);assert.equal(Reflect.ownKeys(rows).length,7);
  assert.equal(admit(plan,record).admitted,false);
});
