'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { sampleHiddenComponents } = require('../tools/qa/r003f_hidden_components.cjs');

function fixture() {
  return { utcMs: 1234, raster: { width: 3, height: 2, effectiveExposure: 24,
    skyBackgroundLinear: Float64Array.from({length:18}, (_, i) => i / 100),
    stellarLinear: Float64Array.from({length:18}, (_, i) => (18 - i) / 100),
    diffusePhysicalLinear: Float32Array.from({length:18}, (_, i) => i / 1000) } };
}
const selection = () => ({coordinateSpace:'logical-raster-pixel', indices:[1,4]});

test('copies exactly selected logical RGB samples and no qualification authority', () => {
  const frame = fixture(), r = sampleHiddenComponents(frame, selection());
  assert.deepEqual(r.indices, [1,4]);
  assert.deepEqual(r.components.skyBackgroundLinear.samples, [.03,.04,.05,.12,.13,.14]);
  assert.equal(r.acceptedFrameUtcMs, 1234);
  assert.equal(r.nativeQualified, false);
  assert.equal(r.displayedFrameCurrent, null);
  assert.equal(r.pngProjectionEstablished, false);
});
test('does not invoke currentness, surface or presentation accessors', () => {
  const frame = fixture();
  for (const key of ['current','surface','state','detailEnabled'])
    Object.defineProperty(frame, key, {get(){ throw new Error('forbidden '+key); }});
  sampleHiddenComponents(frame, selection());
});
test('returns detached samples and indices without freezing inputs', () => {
  const frame = fixture(), choose = selection(), r = sampleHiddenComponents(frame, choose);
  frame.raster.skyBackgroundLinear[3] = 99; choose.indices[0] = 0;
  assert.equal(r.components.skyBackgroundLinear.samples[0], .03);
  assert.equal(r.indices[0], 1);
  assert.equal(Object.isFrozen(frame.raster), false);
});
test('rejects accessors at each sampled input boundary', () => {
  for (const where of ['frame','raster','field','selection']) {
    const frame = fixture(), choose = selection(); let calls = 0;
    const getter = {get(){ calls++; return 3; }};
    if(where==='frame') Object.defineProperty(frame,'raster',getter);
    if(where==='raster') Object.defineProperty(frame.raster,'width',getter);
    if(where==='field') Object.defineProperty(frame.raster,'stellarLinear',getter);
    if(where==='selection') Object.defineProperty(choose,'indices',getter);
    assert.throws(()=>sampleHiddenComponents(frame,choose), /own data property/);
    assert.equal(calls,0);
  }
});
test('does not substitute absent component for known zero samples', () => {
  const frame=fixture(); delete frame.raster.diffusePhysicalLinear;
  const r=sampleHiddenComponents(frame,selection());
  assert.deepEqual(r.components.diffusePhysicalLinear,{status:'NOT_OBSERVED',samples:null});
  assert.equal(r.completeComponentPopulation,false);
});
test('does not invoke an overridden typed-array length accessor', () => {
  const frame=fixture(); let reads=0;
  Object.defineProperty(frame.raster.stellarLinear,'length',{get(){reads++; return 18;}});
  assert.throws(()=>sampleHiddenComponents(frame,selection()), /length overrides/);
  assert.equal(reads,0);
});
test('rejects nonfinite, negative, wrong length or non-floating component arrays', () => {
  for(const mode of ['nan','negative','length','uint8']) {
    const frame=fixture();
    if(mode==='nan')frame.raster.stellarLinear[3]=NaN;
    if(mode==='negative')frame.raster.stellarLinear[3]=-.1;
    if(mode==='length')frame.raster.stellarLinear=new Float64Array(17);
    if(mode==='uint8')frame.raster.stellarLinear=new Uint8Array(18);
    assert.throws(()=>sampleHiddenComponents(frame,selection()));
  }
});
test('rejects duplicate, out of range, fractional and empty sample indices', () => {
  for(const indices of [[1,1],[-1],[6],[.5],[]])
    assert.throws(()=>sampleHiddenComponents(fixture(),{...selection(),indices}));
});
test('rejects device-pixel coordinates rather than silently mapping to logical pixels', () => {
  assert.throws(()=>sampleHiddenComponents(fixture(),{...selection(),coordinateSpace:'device-pixel'}), /logical-raster/);
});
test('rejects unknown time/exposure and malformed geometry', () => {
  for(const [object,key,value] of [['frame','utcMs',null],['frame','utcMs',NaN],
      ['raster','effectiveExposure',0],['raster','width',1.5],['raster','height',0]]) {
    const frame=fixture(); (object==='frame'?frame:frame.raster)[key]=value;
    assert.throws(()=>sampleHiddenComponents(frame,selection()));
  }
});
test('retention cap rejects instead of truncating the selected population', () => {
  const n=8193, frame={utcMs:1,raster:{width:n,height:1,effectiveExposure:1,
    skyBackgroundLinear:new Float64Array(n*3),stellarLinear:new Float64Array(n*3)}};
  assert.throws(()=>sampleHiddenComponents(frame,{coordinateSpace:'logical-raster-pixel',
    indices:Array.from({length:n},(_,i)=>i)}), /8192/);
});

// R2 regression cases: inherited accessors must remain uninvoked.
test('reads intrinsic view length without invoking a subclass currentness callback', () => {
  const frame=fixture(); let reads=0, currentCalls=0;
  frame.current=()=>{currentCalls++;return true;};
  class SourceField extends Float64Array {
    get length(){reads++;frame.current();return super.length;}
  }
  frame.raster.stellarLinear=new SourceField(18).fill(.25);
  const result=sampleHiddenComponents(frame,selection());
  assert.equal(reads,0); assert.equal(currentCalls,0);
  assert.deepEqual(result.components.stellarLinear.samples,Array(6).fill(.25));
});
test('reads intrinsic view length without invoking an intermediate prototype getter', () => {
  const frame=fixture(); let reads=0;
  const field=new Float64Array(18).fill(.5);
  Object.setPrototypeOf(field,Object.create(Float64Array.prototype,{
    length:{get(){reads++;return 18;}}
  }));
  frame.raster.stellarLinear=field;
  const result=sampleHiddenComponents(frame,selection());
  assert.equal(reads,0);
  assert.deepEqual(result.components.stellarLinear.samples,Array(6).fill(.5));
});
test('validates actual floating element type rather than a forged prototype or tag', () => {
  const frame=fixture(); let reads=0;
  const field=new Uint8Array(18).fill(1);
  Object.setPrototypeOf(field,Float64Array.prototype);
  Object.defineProperty(field,Symbol.toStringTag,{get(){reads++;return 'Float64Array';}});
  frame.raster.stellarLinear=field;
  assert.throws(()=>sampleHiddenComponents(frame,selection()),/floating-point/);
  assert.equal(reads,0);
});
test('does not invoke type-name accessors on a supported floating view', () => {
  const frame=fixture();let reads=0;
  for(const key of ['constructor',Symbol.toStringTag])
    Object.defineProperty(frame.raster.stellarLinear,key,{get(){reads++;throw Error('caller accessor');}});
  const result=sampleHiddenComponents(frame,selection());
  assert.equal(reads,0); assert.equal(result.components.stellarLinear.samples.length,6);
});
