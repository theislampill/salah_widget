'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const A=require('../tools/qa/r003b_s1_analysis.cjs');
const file=path.resolve(__dirname,'../tools/qa/r003b_s1_compare.cjs');
const C=fs.existsSync(file)?require(file):{};
function need(name){assert.equal(typeof C[name],'function',name+' custody checker not implemented');return C[name];}
const ident={commit:'a'.repeat(40),tree:'b'.repeat(40),runtimeDigest:'c'.repeat(64)};
function fixture(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'s1-custody-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));const bytes=A.encodePng({width:8,height:8,data:new Uint8Array(8*8*4).fill(20)});fs.writeFileSync(path.join(root,'raw.png'),bytes);const artifact={path:'raw.png',bytes:bytes.length,sha256:A.sha256(bytes)};const capture=(role)=>({schema:'r003b-s1-capture/1',identity:{...ident,...(role==='candidate'?{commit:'d'.repeat(40),tree:'e'.repeat(40)}:{})},meta:{role,cell:'chromium-owner-dpr1',engine:'chromium',version:'1.2.3',dpr:1,scene:'owner',weather:'clear',stage:'preview',variant:'base'},before:{stage:'preview',publication:'job1',clock:123,hashes:{preview:'f00'}},after:{stage:'preview',publication:'job1',clock:123,hashes:{preview:'f00'}},artifacts:{host:artifact,preview:artifact,refined:artifact,cloud:artifact},synchronized:true});return{root,baseline:capture('baseline'),control:capture('control'),candidate:capture('candidate')};}
test('capture custody accepts complete matching raw inputs but refuses every missing role',t=>{const p=fixture(t);assert.equal(need('validateTriplet')(p).valid,true);for(const role of ['baseline','control','candidate'])assert.throws(()=>C.validateTriplet({...p,[role]:undefined}),new RegExp(role));});
test('same-tree control really binds both commit and tree identities',t=>{const p=fixture(t);p.control.identity.tree='9'.repeat(40);assert.throws(()=>need('validateTriplet')(p),/control.*identity/);});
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
    r.before.layers={preview:{hostRect:rect,backing:[325,530]}};
    const calibration={schema:'r003b-s1-position-calibration/1',valid:true,axes:['x','y'],scaleCss:{x:rect[2]/325,y:rect[3]/530},cases:Array.from({length:4},(_,i)=>({valid:true,truth:{x:10+i/4,y:20+i/4},observed:{x:10+i/4+.01,y:20+i/4+.01},artifact:r.artifacts.host}))};
    return{schema:'r003b-s1-registration/1',capture:r,identity:r.identity,meta:r.meta,requiredFeatures:['sun'],features:{sun:{valid:true,...point,calibration},body:{valid:true,x:20,y:40},halo:{valid:true,x:20,y:40}}};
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
