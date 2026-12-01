'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const A=require('../tools/qa/r003b_s1_analysis.cjs');
const file=path.resolve(__dirname,'../tools/qa/r003b_s1_compare.cjs');
const C=fs.existsSync(file)?require(file):{};
function need(name){assert.equal(typeof C[name],'function',name+' custody checker not implemented');return C[name];}
const ident={commit:'a'.repeat(40),tree:'b'.repeat(40),runtimeDigest:'c'.repeat(64)};
function bind(root,record){const {binding,...payload}=record,bytes=Buffer.from(A.canonicalJSON(payload)),name=record.meta.role+'-capture.json';fs.writeFileSync(path.join(root,name),bytes);record.binding={path:name,bytes:bytes.length,sha256:A.sha256(bytes)};return record;}
function fixture(t){
  const root=fs.mkdtempSync(path.join(os.tmpdir(),'s1-custody-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
  const bytes=A.encodePng({width:8,height:8,data:new Uint8Array(8*8*4).fill(20)});fs.writeFileSync(path.join(root,'raw.png'),bytes);const artifact={path:'raw.png',bytes:bytes.length,sha256:A.sha256(bytes)};
  const fixture={schema:'r003b-subject-fixture/1',instant:'1970-01-01T00:00:00.123Z',epochMs:123,clockMode:'fixed',entry:'index.html',search:'',hash:'#scene=owner'};fixture.digest=A.sha256(Buffer.from(A.canonicalJSON(fixture)));
  const effective={url:'/index.html#scene=owner',native:{lat:1,lon:2,units:'c',timeScale:1}};
  const capture=role=>bind(root,{schema:'r003b-s1-capture/1',identity:{...ident,...(role==='candidate'?{commit:'d'.repeat(40),tree:'e'.repeat(40)}:{})},fixture,meta:{role,cell:'chromium-owner-dpr1',engine:'chromium',version:'1.2.3',dpr:1,scene:'owner',weather:'clear',stage:'preview',variant:'base'},before:{fixture,effective,stage:'preview',publication:'job1',clock:123,renderedClock:123,hashes:{preview:'f00'}},after:{fixture,effective,stage:'preview',publication:'job1',clock:123,renderedClock:123,hashes:{preview:'f00'}},artifacts:{host:artifact,preview:artifact,refined:artifact,cloud:artifact},synchronized:true});
  return{root,baseline:capture('baseline'),control:capture('control'),candidate:capture('candidate')};
}
test('capture custody accepts complete matching raw inputs but refuses every missing role',t=>{const p=fixture(t);assert.equal(need('validateTriplet')(p).valid,true);for(const role of ['baseline','control','candidate'])assert.throws(()=>C.validateTriplet({...p,[role]:undefined}),new RegExp(role));});
test('same-tree control really binds both commit and tree identities',t=>{const p=fixture(t);p.control.identity.tree='9'.repeat(40);assert.throws(()=>need('validateTriplet')(p),/control.*identity/);});
test('internally stable captures at different native times cannot be a comparison triplet',t=>{const p=fixture(t);p.candidate.before.clock=p.candidate.after.clock=456;assert.throws(()=>need('validateTriplet')(p),/clock|time/);});
test('a reused accepted raster timestamp is rejected even when current native time and the capture manifest agree',t=>{const p=fixture(t);p.candidate.before.renderedClock=p.candidate.after.renderedClock=122;bind(p.root,p.candidate);assert.throws(()=>need('validateTriplet')(p),/rendered|raster.*time/);});
test('equal cell labels cannot admit different effective inputs or reused capture manifests',t=>{
  const p=fixture(t);p.candidate.before.effective={url:'/index.html#lat=5',native:{lat:5}};p.candidate.after.effective=p.candidate.before.effective;assert.throws(()=>need('validateTriplet')(p),/fixture|effective|manifest/);
});
test('stale scene, weather, engine and DPR cells cannot be used as controls',t=>{for(const key of ['scene','weather','engine','version','dpr']){const p=fixture(t);p.control.meta[key]='wrong';assert.throws(()=>need('validateTriplet')(p),/cell|metadata/);}});
test('raw-pixel checksum is checked before the derived comparison',t=>{const p=fixture(t);fs.appendFileSync(path.join(p.root,'raw.png'),'extra');assert.throws(()=>need('validateTriplet')(p),/artifact identity/);});
test('missing raw canvas fails even when a composite screenshot exists',t=>{const p=fixture(t);delete p.candidate.artifacts.preview;assert.throws(()=>need('validateTriplet')(p),/preview/);});
test('handoff race cannot become a synchronized still by setting a boolean',t=>{const p=fixture(t);p.candidate.after.publication='other';assert.throws(()=>need('validateTriplet')(p),/synchron/);});
test('expected inventory refuses omitted engine or scene captures rather than silently skipping',t=>{const p=fixture(t),expected=[{engine:'chromium',scene:'owner',weather:'clear',dpr:1,stage:'preview'},{engine:'webkit',scene:'day',weather:'clear',dpr:1,stage:'preview'}];assert.throws(()=>need('assertInventory')([p.baseline],expected),/missing.*webkit/);});
test('headed Firefox glass delta at or below0.03 is inconclusive, never PASS',()=>{assert.equal(need('glassVerdict')(.03).verdict,'INCONCLUSIVE');assert.match(C.glassVerdict(0).reason,/owner.*glass.*not exercised/);assert.equal(C.glassVerdict(.031).verdict,'PASS');assert.throws(()=>C.glassVerdict(null),/missing/);});
test('registration join refuses a boolean-only mutant without archived observation',t=>{
  const p=fixture(t),wrap=r=>({schema:'r003b-s1-registration/1',capture:r,identity:r.identity,meta:r.meta,requiredFeatures:['sun'],features:{sun:{valid:true,x:2,y:2},body:{valid:true,x:2,y:2},halo:{valid:true,x:2,y:2}}});
  assert.throws(()=>need('compareRegistration')({root:p.root,baseline:wrap(p.baseline),control:wrap(p.control),candidate:wrap(p.candidate),mutant:{detected:true}}),/mutant.*capture|discriminator.*capture/);
});
function registrationFixture(t,{sameLayout=false,wrongField=false}={}){
  const p=fixture(t),baselineRect=sameLayout?[30,20,325,530]:[31,21,323,528],candidateRect=[30,20,325,530];
  const points=sameLayout?{baseline:{x:82,y:220},candidate:{x:82,y:220}}:{baseline:{x:82.68,y:220.24528301886792},candidate:{x:82,y:220}};
  const wrap=(r,rect,point)=>{
    r.before.layers={preview:{hostRect:rect,backing:[325,530]}};bind(p.root,r);
    const calibration={schema:'r003b-s1-position-calibration/1',valid:true,axes:['x','y'],scaleCss:{x:rect[2]/325,y:rect[3]/530},cases:Array.from({length:4},(_,i)=>({valid:true,truth:{x:10+i/4,y:20+i/4},observed:{x:10+i/4+.01,y:20+i/4+.01},artifact:r.artifacts.host}))};
    return{schema:'r003b-s1-registration/1',capture:r,identity:r.identity,meta:r.meta,requiredFeatures:['sun'],features:{sun:{valid:true,domain:'sky-canvas',layer:'preview',...point,calibration},body:{valid:true,x:20,y:40},halo:{valid:true,x:20,y:40}}};
  };
  const baseline=wrap(p.baseline,baselineRect,points.baseline),control=wrap(p.control,baselineRect,points.baseline),candidate=wrap(p.candidate,candidateRect,wrongField?{x:points.baseline.x+.2,y:points.baseline.y+.1}:points.candidate);
  const mutant={schema:'r003b-s1-registration-mutant/1',capture:p.candidate,detected:true};
  return{root:p.root,baseline,control,candidate,mutant};
}
test('registration rejects a wrong subpixel field even when its displacement is below1px',t=>{
  const r=need('compareRegistration')(registrationFixture(t,{wrongField:true}));assert.equal(r.rows[0].verdict,'FAIL');assert.match(r.rows[0].reason,/shift field/);
});
test('registration records the rectangle-derived field and measured residual instead of a universal1px permission',t=>{
  const r=need('compareRegistration')(registrationFixture(t));assert.equal(r.rows[0].verdict,'PASS');const f=r.measurements.features.sun.field;
  assert.equal(Number(f.expectedPosition.x.toFixed(9)),82);assert.equal(Number(f.expectedPosition.y.toFixed(9)),220);
  assert.equal(Number(f.coefficients.x.slope.toFixed(12)),.006153846154);assert.equal(Number(f.coefficients.y.slope.toFixed(12)),.003773584906);
  assert.ok(Math.abs(f.residual.x)<1e-10&&Math.abs(f.residual.y)<1e-10);assert.ok(f.envelope.x<.03&&f.envelope.y<.03);
});
test('combined comparison with equal observed layouts expects zero S1 shift',t=>{
  const r=need('compareRegistration')(registrationFixture(t,{sameLayout:true}));assert.equal(r.rows[0].verdict,'PASS');assert.deepEqual(r.measurements.features.sun.field.expectedDelta,{x:0,y:0});
});
test('missing positional calibration cannot earn a registration PASS',t=>{
  const f=registrationFixture(t);delete f.candidate.features.sun.calibration;const r=need('compareRegistration')(f);assert.notEqual(r.rows[0].verdict,'PASS');assert.match(r.rows[0].reason,/calibration/);
});
test('integer DOM horizon rows are not admitted as a measured canvas shift field',()=>{
  const width=325,height=530,data=new Uint8Array(width*height*4);for(let y=0;y<height;y++)for(let x=0;x<width;x++){const v=20+(x%7<3&&y===160?130:0);data.set([v,v,v,255],(y*width+x)*4);}
  const calibration=A.calibratePositionFit('horizon',{image:{width,height,data},box:[10,155,300,10],nominal:{x:162.5,y:160},scaleCss:{x:1,y:1}});
  const record=rect=>({meta:{dpr:1},capture:{meta:{stage:'refined'},before:{layers:{refined:{hostRect:rect,backing:[325,530]}}}},features:{horizon:{valid:true,domain:'dom-reference',x:162.5,y:160,calibration}}});
  const r=need('registrationField')({name:'horizon',baseline:record([1,1,323,528]),control:record([1,1,323,528]),candidate:record([0,0,325,530])});assert.equal(r.valid,false);assert.match(r.reason,/DOM|canvas|precision/);
  const coarse=[record([1,1,323,528]),record([1,1,323,528]),record([0,0,325,530])];for(const item of coarse)item.features.horizon.domain='sky-canvas';const unresolved=C.registrationField({name:'horizon',baseline:coarse[0],control:coarse[1],candidate:coarse[2]});assert.equal(unresolved.valid,false);assert.match(unresolved.reason,/precision/);
});
test('complete morphology screening without actual stellar and opacity pairs never proves no stars',t=>{
  const f=registrationFixture(t);for(const r of [f.baseline,f.control,f.candidate]){r.requiredFeatures=['moon'];r.features.moon={...r.features.sun,domain:'moon-canvas',layer:'preview',calibration:{...r.features.sun.calibration,scaleCss:{x:1,y:1}}};}
  f.candidate.moonPixels={complete:true,suspects:[],frameRecords:[]};f.candidate.plantedStar={detected:true};
  const r=need('compareRegistration')(f);assert.equal(r.rows[0].verdict,'INCONCLUSIVE');assert.match(r.rows[0].reason,/stellar.*opacity.*unresolved/);
});
test('current Moon owner diagnostic cannot replace the literal filed Moon displacement acceptance',t=>{
  const f=registrationFixture(t);for(const r of [f.baseline,f.control,f.candidate]){r.capture.before.layers.moon={hostRect:[60,180,44,44],backing:[44,44]};bind(f.root,r.capture);r.requiredFeatures=['moon'];r.features.moon={...r.features.sun,x:82,y:202,domain:'moon-canvas',layer:'moon',calibration:{...r.features.sun.calibration,scaleCss:{x:1,y:1}}};}
  f.candidate.moonPixels={complete:true,suspects:[],frameRecords:[]};f.candidate.plantedStar={detected:true};const r=need('compareRegistration')(f);
  assert.equal(r.rows[0].verdict,'FAIL');assert.equal(r.measurements.features.moon.physicalOwnerField.pass,true);assert.equal(r.measurements.features.moon.field.pass,false);
});
test('a residual beyond its measured envelope stays FAIL even when precision is insufficient for a positive field claim',t=>{
  const f=registrationFixture(t,{wrongField:true});for(const r of [f.baseline,f.control,f.candidate])for(const c of r.features.sun.calibration.cases){c.observed.x=c.truth.x+.3;c.observed.y=c.truth.y+.3;}
  const r=need('compareRegistration')(f);assert.equal(r.rows[0].verdict,'FAIL');assert.ok(r.measurements.features.sun.field.precisionInsufficient.length>0);
});
test('registration checkpoints an observed field FAIL before a later calibration artifact is missing',t=>{
  const f=registrationFixture(t,{wrongField:true}),observed=[];for(const r of [f.baseline,f.control,f.candidate]){r.requiredFeatures=['sun','horizon'];r.features.horizon={valid:true,domain:'sky-canvas',layer:'preview',x:10,y:20,calibration:{schema:'r003b-s1-position-calibration/1',valid:true,axes:['y'],scaleCss:{x:1,y:1},cases:Array.from({length:4},(_,i)=>({valid:true,truth:{y:20+i/4},observed:{y:20+i/4},artifact:{path:'missing-calibration.png',bytes:1,sha256:'f'.repeat(64)}}))}};}
  assert.throws(()=>need('compareRegistration')({...f,recordRows:rows=>observed.push(...rows)}),/ENOENT|missing-calibration/);assert.equal(observed[0]?.verdict,'FAIL');
});
test('partial registration observer retains a proven field FAIL before any mutant or later acquisition exists',t=>{
  const f=registrationFixture(t,{wrongField:true}),observed=[];delete f.mutant;
  const r=need('observeRegistrationFailures')({...f,recordRows:rows=>observed.push(...rows)});assert.equal(r.rows[0].verdict,'FAIL');assert.equal(observed[0].verdict,'FAIL');
  const complete=registrationFixture(t),quiet=C.observeRegistrationFailures(complete);assert.deepEqual(quiet.rows,[]);assert.equal(quiet.verdict,undefined);
});
