'use strict';
// Independent R2 source-component boundary review. No native host/frame is acquired.
const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const {sampleHiddenComponents} = require('../tools/qa/r003f_hidden_components.cjs');

const selection=()=>({coordinateSpace:'logical-raster-pixel',indices:[0,3,7]});
function fixture(field=new Float64Array(24).fill(.25)){
  return {utcMs:123456,raster:{width:4,height:2,effectiveExposure:12,
    skyBackgroundLinear:new Float32Array(24).fill(.5),stellarLinear:field,
    diffusePhysicalLinear:new Float64Array(24).fill(0)}};
}
const samples=r=>r.components.stellarLinear.samples;
function report(name,value){console.log(JSON.stringify({probe:name,...value}));}

test('actual supported element types copy exactly through byte-offset views',()=>{
  for(const Type of [Float32Array,Float64Array]){
    const backing=new Type(30).fill(99);
    const field=new Type(backing.buffer,Type.BYTES_PER_ELEMENT*3,24);
    field.fill(.25);
    const r=sampleHiddenComponents(fixture(field),selection());
    assert.deepEqual(samples(r),Array(9).fill(.25));
    assert.equal(backing[0],99);assert.equal(backing[27],99);
    assert.equal(r.nativeQualified,false);assert.equal(r.displayedFrameCurrent,null);
  }
});

test('foreign-realm Float32 and Float64 source records and indices are accepted by brand',()=>{
  for(const name of ['Float32Array','Float64Array']){
    const foreign=vm.runInNewContext(`({frame:{utcMs:1000,raster:{width:4,height:2,effectiveExposure:2,
      stellarLinear:new ${name}(24).fill(.75)}},selection:{coordinateSpace:'logical-raster-pixel',indices:[0,3,7]}})`);
    assert.equal(foreign.frame.raster.stellarLinear instanceof globalThis[name],false);
    assert.equal(ArrayBuffer.isView(foreign.frame.raster.stellarLinear),true);
    const result=sampleHiddenComponents(foreign.frame,foreign.selection);
    assert.deepEqual(samples(result),Array(9).fill(.75));
    assert.equal(result.completeComponentPopulation,false);
    report('foreign-realm-'+name,{accepted:true,ownRealmInstanceof:false,samples:samples(result)});
  }
});

test('foreign-realm subclass accessors cannot invoke currentness or type callbacks',()=>{
  let reads=0,currentCalls=0;
  const field=vm.runInNewContext(`(()=>{const a=new (class extends Float64Array {
    get length(){read();current();return super.length;}
    get [Symbol.toStringTag](){read();return 'Uint8Array';}
  })(24).fill(.375);
    Object.defineProperty(Object.getPrototypeOf(a),'constructor',{get(){read();return null;}});
    return a;})()`,{read:()=>{reads++;},current:()=>{currentCalls++;}});
  const result=sampleHiddenComponents(fixture(field),selection());
  assert.deepEqual(samples(result),Array(9).fill(.375));
  assert.equal(reads,0);assert.equal(currentCalls,0);
  report('foreign-subclass-accessors',{reads,currentCalls,accepted:true});
});

test('genuine floating views remain valid with null or unrelated prototypes',()=>{
  for(const prototype of [null,Object.create(null),Uint8Array.prototype]){
    const field=new Float64Array(24).fill(.125);
    Object.setPrototypeOf(field,prototype);
    assert.equal(ArrayBuffer.isView(field),true);
    const result=sampleHiddenComponents(fixture(field),selection());
    assert.deepEqual(samples(result),Array(9).fill(.125));
  }
});

test('inherited length constructor tag buffer and numeric getters remain uninvoked',()=>{
  const field=new Float64Array(24).fill(.625);let reads=0;
  const prototype=Object.create(Float64Array.prototype);
  for(const key of ['length','constructor','buffer','byteOffset','byteLength',Symbol.toStringTag,'0'])
    Object.defineProperty(prototype,key,{get(){reads++;throw Error('unexpected inherited read');}});
  Object.setPrototypeOf(field,prototype);
  const result=sampleHiddenComponents(fixture(field),selection());
  assert.deepEqual(samples(result),Array(9).fill(.625));assert.equal(reads,0);
});

test('forged floating prototypes do not admit any non-floating native view type',()=>{
  const constructors=[Int8Array,Uint8Array,Uint8ClampedArray,Int16Array,Uint16Array,Int32Array,Uint32Array,BigInt64Array,BigUint64Array];
  const rejected=[];
  for(const Type of constructors){
    const field=new Type(24);let reads=0;
    Object.setPrototypeOf(field,Float64Array.prototype);
    Object.defineProperty(field,Symbol.toStringTag,{get(){reads++;return 'Float64Array';}});
    Object.defineProperty(field,'constructor',{get(){reads++;return Float64Array;}});
    assert.equal(ArrayBuffer.isView(field),true);
    assert.equal(field instanceof Float64Array,true);
    assert.throws(()=>sampleHiddenComponents(fixture(field),selection()),/actual floating-point element type/);
    assert.equal(reads,0);rejected.push(Type.name);
  }
  report('non-floating-native-brands',{rejected});
});

test('forged DataView and Buffer views are rejected without accessor evaluation',()=>{
  for(const [name,field] of [['DataView',new DataView(new ArrayBuffer(192))],['Buffer',Buffer.alloc(24)]]){
    let reads=0;Object.setPrototypeOf(field,Float64Array.prototype);
    Object.defineProperty(field,Symbol.toStringTag,{get(){reads++;return 'Float64Array';}});
    assert.throws(()=>sampleHiddenComponents(fixture(field),selection()),/actual floating-point element type/);
    assert.equal(reads,0);report('forged-'+name,{rejected:true,accessorReads:reads});
  }
});

test('foreign-realm forged integer views still reject by actual native brand',()=>{
  let reads=0;
  const field=vm.runInNewContext(`(()=>{const a=new Uint8Array(24);Object.setPrototypeOf(a,Float64Array.prototype);
    Object.defineProperty(a,Symbol.toStringTag,{get(){read();return 'Float64Array';}});return a;})()`,{read:()=>{reads++;}});
  assert.throws(()=>sampleHiddenComponents(fixture(field),selection()),/actual floating-point element type/);
  assert.equal(reads,0);
});

test('plain objects and typed-array proxies cannot masquerade as native views',()=>{
  let traps=0;
  const genuine=new Float64Array(24).fill(.25);
  const proxy=new Proxy(genuine,{get(){traps++;throw Error('proxy get');},getOwnPropertyDescriptor(){traps++;throw Error('proxy descriptor');}});
  const fake=Object.create(Float64Array.prototype);
  assert.throws(()=>sampleHiddenComponents(fixture(fake),selection()),/native floating-point view/);
  assert.throws(()=>sampleHiddenComponents(fixture(proxy),selection()),/native floating-point view/);
  assert.equal(traps,0);
});

test('own data and getter length overrides reject before caller evaluation',()=>{
  for(const mode of ['data','getter']){
    const field=new Float64Array(24);let reads=0;
    Object.defineProperty(field,'length',mode==='data'?{value:24}:{get(){reads++;return 24;}});
    assert.throws(()=>sampleHiddenComponents(fixture(field),selection()),/length overrides/);
    assert.equal(reads,0);
  }
});

test('detached local and foreign-realm floating buffers reject before sampling',()=>{
  for(const realm of ['local','foreign']){
    const field=realm==='local'?new Float64Array(24).fill(.25):vm.runInNewContext('new Float32Array(24).fill(.25)');
    const buffer=field.buffer;
    structuredClone(buffer,{transfer:[buffer]});
    assert.equal(buffer.byteLength,0);assert.equal(ArrayBuffer.isView(field),true);
    assert.throws(()=>sampleHiddenComponents(fixture(field),selection()),/exact floating-point RGB field/);
    report('detached-'+realm,{rejected:true,byteLength:buffer.byteLength});
  }
});

test('undersized and oversized true floating views reject by internal element count',()=>{
  for(const length of [0,23,25,192]){
    const field=new Float32Array(length);
    Object.setPrototypeOf(field,Object.create(Float32Array.prototype,{length:{get(){throw Error('untrusted length');}}}));
    assert.throws(()=>sampleHiddenComponents(fixture(field),selection()),/exact floating-point RGB field/);
  }
});

test('resizable buffer views reject when resized below the required field population',()=>{
  const buffer=new ArrayBuffer(192,{maxByteLength:384});
  assert.equal(buffer.resizable,true,'The recorded Node runtime must support this exercised boundary');
  const field=new Float64Array(buffer,0,24);field.fill(.25);
  assert.deepEqual(samples(sampleHiddenComponents(fixture(field),selection())),Array(9).fill(.25));
  buffer.resize(96);
  assert.throws(()=>sampleHiddenComponents(fixture(field),selection()),/exact floating-point RGB field/);
  report('out-of-bounds-resizable-view',{rejected:true,bufferByteLength:buffer.byteLength});
});

test('shared backing memory is copied without aliases but confers no lifetime authority',()=>{
  const backing=new SharedArrayBuffer(24*Float64Array.BYTES_PER_ELEMENT);
  const field=new Float64Array(backing).fill(.25);
  const result=sampleHiddenComponents(fixture(field),selection());
  field.fill(.875);
  assert.deepEqual(samples(result),Array(9).fill(.25));
  assert.equal(result.displayedFrameCurrent,null);
  assert.equal(result.nativeQualified,false);
  assert.ok(result.notEvaluated.includes('frame lifetime/currentness'));
});

test('return values preserve unknown components and do not mutate frozen source records',()=>{
  const field=new Float64Array(24).fill(.5);
  const frame=fixture(field);delete frame.raster.diffusePhysicalLinear;
  const choose=selection();Object.freeze(choose.indices);Object.freeze(choose);
  Object.freeze(frame.raster);Object.freeze(frame);
  const original=Array.from(field);
  const result=sampleHiddenComponents(frame,choose);
  assert.deepEqual(Array.from(field),original);
  assert.deepEqual(result.components.diffusePhysicalLinear,{status:'NOT_OBSERVED',samples:null});
  assert.equal(result.completeComponentPopulation,false);
  result.indices[0]=6;result.components.stellarLinear.samples[0]=99;
  assert.deepEqual(choose.indices,[0,3,7]);assert.equal(field[0],.5);
});
