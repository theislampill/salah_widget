import test from 'node:test';
import assert from 'node:assert/strict';

import {captureNativeSelectedFrame, captureNativeComposition, NativeCompositionPublication} from '../../real-sky/native-composition-selection.mjs';
import {NativeSolarMaskPublication} from '../../real-sky/native-composition.mjs';
const clearMask = 'linear-gradient(#fff,#fff)';
const raster = (overrides = {}) => ({width: 2, height: 1, effectiveExposure: 12,
  linear: new Float64Array([1,2,3,4,5,6]), backgroundLinear: new Float64Array([1,2,3,4,5,6]),
  stellarLinear: new Float64Array(6), ...overrides});
const selected = (current = () => true, overrides = {}) => captureNativeSelectedFrame({preview: true, raster: raster(overrides)}, {current}).frame;
const support = (surface, width, left = 0) => [{surface, space: 'canvas', left, top: 0, width, height: 1}];
const run = (control, kind, effect) => control[kind](effect) === true;
function fakeCapture({current = () => true, mode = 'unavailable', commit, dispose = () => true, bounds = {left: 0, top: 0, width: 2, height: 2, dpr: 1}} = {}) {
  return {current, dispose, cloud: {}, cloudFactor: 1, lunar: {mode, detail: {current}},
    detail: {compose() { return {schema: 'staged-lunar-composition/1', current, bounds,
      commit: commit ?? (control => control ? run(control, 'write', () => true) : true)}; }}};
}
function owner(card = {}, publication = new NativeSolarMaskPublication(() => {throw Error('Unexpected mask resource');})) {
  return new NativeCompositionPublication({card, publication, owner: {}, registered: () => true});
}
function prepare(parent, overrides = {}) {
  let handle;
  const errors = [], canvas = overrides.context?.canvas ?? {};
  const input = {capture: fakeCapture(), frame: selected(), encode() {}, current: () => true,
    write: control => run(control, 'write', () => true),
    restore: control => run(control, 'write', () => true), restored: () => true,
    withdraw: control => run(control, 'withdraw', () => true), retire: () => true, retired: () => true,
    complete() {}, support: support(canvas, 2), mask: clearMask, context: {canvas}, ...overrides};
  const admitted = parent.stage(input, value => {handle = value;}, error => {errors.push(String(error?.message ?? error));});
  return {handle, admitted, errors, input};
}
function first(parent, overrides = {}) {
  const prepared = prepare(parent, overrides);
  assert.equal(prepared.admitted, true);
  assert.deepEqual(prepared.errors, []);
  const receipt = parent.commit(prepared.handle);
  assert.ok(receipt);
  assert.equal(receipt.complete({retire: () => true, retired: () => true}), true);
  assert.equal(receipt.current(), true);
  return {receipt, ...prepared};
}

test('P01: an issued selection cannot be rebound by a second capture', () => {
  const source = {raster: raster()}; let eligible = true;
  const a = captureNativeSelectedFrame(source, {current: () => eligible});
  eligible = false; assert.equal(a.frame.current(), false);
  const b = captureNativeSelectedFrame(source, {current: () => true});
  assert.notEqual(a.frame, b.frame);
  assert.equal(a.frame.raster, b.frame.raster, 'immutable numeric payload may be reused');
  assert.equal(a.frame.current(), false);
  assert.equal(b.frame.current(), true);
});

test('P02: required actual fields/exposure reject; legitimate missing diffuse and either background alias pass', () => {
  assert.throws(() => captureNativeSelectedFrame({raster: {width: 1, height: 1, linear: new Float64Array(3)}}, {current: () => true}));
  for (const bad of [{width: 0}, {effectiveExposure: 0}, {effectiveExposure: NaN}, {stellarLinear: new Float64Array(3)}, {linear: new Float64Array([1,2,3,4,5,NaN])}])
    assert.throws(() => captureNativeSelectedFrame({raster: raster(bad)}, {current: () => true}));
  const aliasOnly = raster(); aliasOnly.skyBackgroundLinear = aliasOnly.backgroundLinear; delete aliasOnly.backgroundLinear;
  assert.equal(captureNativeSelectedFrame({raster: aliasOnly}, {current: () => true}).frame.current(), true);
  assert.equal('diffusePhysicalLinear' in selected().raster, false, 'preview has no invented diffuse field');
});

test('P03: actual blended payload and metadata are copied together without producer aliases', () => {
  const source = {raster: raster({effectiveExposure: 7, starPreview: {drawn: ['selected-star']}, diffusePhysicalLinear: new Float64Array(6)})};
  const captured = captureNativeSelectedFrame(source, {current: () => true});
  assert.equal(captured.frame.raster.effectiveExposure, 7);
  assert.notEqual(captured.frame.raster.linear, source.raster.linear);
  assert.notEqual(captured.frame.raster.starPreview, source.raster.starPreview);
  source.raster.linear[0] = 99; source.raster.starPreview.drawn.push('later');
  assert.equal(captured.frame.raster.linear[0], 1);
  assert.deepEqual(captured.frame.raster.starPreview.drawn, ['selected-star']);
});

test('P04: ordinary Moon receives the real control and stops after an effect revokes original eligibility', () => {
  let eligible = true, firstEffect = 0, secondEffect = 0, sawControl = false;
  const parent = owner();
  const prepared = prepare(parent, {current: () => eligible, capture: fakeCapture({mode: 'detail', commit(control) {
    sawControl = !!control && ['owns','current','write','restore','withdraw'].every(key => typeof control[key] === 'function');
    if (!control) { firstEffect++; eligible = false; secondEffect++; return true; }
    if (!control.write(() => {firstEffect++; eligible = false;})) return false;
    return control.write(() => {secondEffect++;});
  }})});
  const receipt = parent.commit(prepared.handle);
  assert.equal(sawControl, true); assert.equal(firstEffect, 1); assert.equal(secondEffect, 0);
  assert.equal(receipt.current(), false); assert.equal(receipt.status, 'aborted');
});

test('P05: same-owner replacement must observe actual retirement', () => {
  const parent = owner(); let retireCalls = 0;
  const old = first(parent, {retire() {retireCalls++; return false;}, retired: () => false});
  const next = prepare(parent), receipt = parent.commit(next.handle);
  assert.equal(receipt.complete(), false);
  assert.equal(retireCalls, 1); assert.equal(parent.receipt, old.receipt);
  assert.equal(old.receipt.current(), true);
});

test('P06: explicit same-canvas replacement covers old support without deleting the new canvas', () => {
  const parent = owner(), canvas = {pixels: [0,0,0,0,0,0]}, ctx = {canvas}; let observation = null;
  first(parent, {context: ctx, support: support(canvas, 4),
    write: control => run(control, 'write', () => {canvas.pixels.fill(1, 0, 4);}),
    retire(control, operation) {
      observation = operation;
      assert.equal(operation.candidate.context.canvas, canvas);
      return run(control, 'write', () => {canvas.pixels.fill(0, 2, 4);});
    }, retired: () => canvas.pixels.join() === '9,9,0,0,0,0'});
  const next = prepare(parent, {context: ctx, support: support(canvas, 2),
    write: control => run(control, 'write', () => {canvas.pixels.fill(9, 0, 2);})});
  const receipt = parent.commit(next.handle);
  assert.equal(receipt.complete(), true); assert.ok(observation);
  assert.ok(observation.support.some(rect => rect.width === 4));
  assert.deepEqual(canvas.pixels, [9,9,0,0,0,0]); assert.equal(receipt.current(), true);
});

test('P07: partial replacement restores the complete carried support, not only the old prefix', () => {
  const parent = owner(), canvas = {pixels: [0,0,0,0,0,0]}, ctx = {canvas}; let restoredSupport = null;
  const old = first(parent, {context: ctx, support: support(canvas, 3),
    write: control => run(control, 'write', () => {canvas.pixels.fill(1, 0, 3);}),
    restore(control, _mask, _view, operation) {
      restoredSupport = operation.support;
      return run(control, 'write', () => {canvas.pixels.splice(0, 6, 1,1,1,0,0,0);});
    }, restored: () => canvas.pixels.join() === '1,1,1,0,0,0'});
  const next = prepare(parent, {context: ctx, support: support(canvas, 5), write(control) {
    control.write(() => {canvas.pixels.fill(9, 0, 5);}); throw Error('after visible prefix');
  }});
  const receipt = parent.commit(next.handle);
  assert.equal(receipt.status, 'aborted'); assert.equal(parent.receipt, old.receipt);
  assert.ok(restoredSupport?.some(rect => rect.width === 5));
  assert.deepEqual(canvas.pixels, [1,1,1,0,0,0]);
  assert.ok(old.receipt.support.some(rect => rect.width === 5), 'recovered owner retains carried coverage for its next retirement');
});

test('P08: recovery Moon receives original owns/current even after the candidate expires', () => {
  const parent = owner(); let candidateCurrent = true, oldCurrent = true, oldCommits = 0, recoveryControl = null;
  const old = first(parent, {current: () => oldCurrent, capture: fakeCapture({mode: 'detail', commit(control) {
    oldCommits++; if (oldCommits > 1) recoveryControl = control;
    return control ? run(control, 'write', () => true) : true;
  }})});
  const next = prepare(parent, {current: () => candidateCurrent, write(control) {
    return control.write(() => {candidateCurrent = false;});
  }});
  const receipt = parent.commit(next.handle);
  assert.equal(receipt.status, 'aborted'); assert.equal(old.receipt.current(), true);
  assert.ok(recoveryControl); assert.equal(typeof recoveryControl.owns, 'function'); assert.equal(typeof recoveryControl.current, 'function');
  assert.equal(oldCommits, 2);
});

test('P09: cross-publication restoration keeps predecessor eligibility and shared support', () => {
  const card = {}, previous = owner(card), successor = owner(card), canvas = {pixels: [0,0,0,0]}; let previousEligible = true, restored = 0;
  const old = first(previous, {context: {canvas}, support: support(canvas, 2), current: () => previousEligible,
    write: control => run(control, 'write', () => {canvas.pixels.splice(0,4,1,1,0,0);}),
    restore(control, _mask, _view, operation) {
      assert.equal(control.owns(), true); assert.equal(control.current(), true);
      assert.ok(operation.support.some(rect => rect.width === 4)); restored++;
      return run(control, 'write', () => {canvas.pixels.splice(0,4,1,1,0,0);});
    }, restored: () => canvas.pixels.join() === '1,1,0,0'});
  const next = prepare(successor, {context: {canvas}, support: support(canvas, 4), write(control) {
    control.write(() => {canvas.pixels.fill(9);}); return false;
  }});
  const receipt = successor.commit(next.handle);
  assert.equal(receipt.status, 'aborted'); assert.equal(restored, 1);
  assert.equal(previous.receipt, old.receipt); assert.equal(old.receipt.current(), true);
});

test('P10: failed restoration observation withdraws all affected support under ownership', () => {
  const parent = owner(), canvas = {pixels: [0,0,0,0]}, affected = []; let eligible = true;
  first(parent, {context: {canvas}, support: support(canvas, 2), current: () => eligible,
    write: control => run(control, 'write', () => {canvas.pixels.fill(1,0,2);}),
    restore: () => true, restored: () => false,
    withdraw(control, _view, operation) {affected.push(...operation.support); return run(control, 'withdraw', () => canvas.pixels.fill(0));}});
  const next = prepare(parent, {context: {canvas}, support: support(canvas, 4), write: control => {
    control.write(() => canvas.pixels.fill(9)); return false;
  }, withdraw(control, _view, operation) {affected.push(...operation.support); return run(control, 'withdraw', () => canvas.pixels.fill(0));}});
  const receipt = parent.commit(next.handle);
  assert.equal(receipt.status, 'aborted'); assert.equal(parent.receipt, null);
  assert.ok(affected.some(rect => rect.width === 4)); assert.deepEqual(canvas.pixels, [0,0,0,0]);
});

test('P11: recovery stops when predecessor expires during the first restored Moon effect', () => {
  const parent = owner(); let oldCurrent = true, oldCommits = 0, secondRestoreEffect = 0, withdrew = 0;
  first(parent, {current: () => oldCurrent, capture: fakeCapture({mode: 'detail', commit(control) {
    oldCommits++;
    if (oldCommits === 1) return control ? control.write(() => true) : true;
    if (!control) {oldCurrent = false; secondRestoreEffect++; return true;}
    if (!control.write(() => {oldCurrent = false;})) return false;
    return control.write(() => {secondRestoreEffect++;});
  }}), withdraw: control => run(control, 'withdraw', () => {withdrew++;})});
  const next = prepare(parent, {write: () => false, withdraw: control => run(control, 'withdraw', () => {withdrew++;})});
  const receipt = parent.commit(next.handle);
  assert.equal(receipt.status, 'aborted'); assert.equal(secondRestoreEffect, 0);
  assert.equal(withdrew, 2); assert.equal(parent.receipt, null);
});

test('P12: stale entry operations and successor reentry cannot revoke the active successor', () => {
  const card = {}, parent = owner(card), competitor = owner(card); let blocked = null, foreignDisposed = 0;
  const old = first(parent);
  const next = prepare(parent, {write: control => control.write(() => {
    blocked = prepare(competitor, {capture: fakeCapture({dispose: () => {foreignDisposed++;}})}).admitted;
  })});
  const receipt = parent.commit(next.handle); assert.equal(receipt.complete(), true);
  assert.equal(blocked, false); assert.equal(foreignDisposed, 0);
  assert.equal(old.receipt.abort(), false);
  assert.equal(parent.commit(old.handle), null); assert.equal(receipt.current(), true);
});

test('P13: private predecessor cleanup retries without reopening shared admission or replaying visible work', () => {
  const card = {}, parent = owner(card), competitor = owner(card); let disposals = 0, writes = 0;
  first(parent, {capture: fakeCapture({dispose() {if (++disposals === 1) throw Error('temporary release failure'); return true;}})});
  const next = prepare(parent, {write: control => run(control, 'write', () => {writes++;})}), receipt = parent.commit(next.handle);
  assert.equal(receipt.complete(), true); assert.equal(parent.busy, true);
  assert.equal(prepare(competitor).admitted, false, 'cleanup custody blocks every parent on this card');
  assert.equal(parent.retryCleanup(), true); assert.equal(disposals, 2); assert.equal(writes, 1);
  assert.equal(parent.busy, false); assert.equal(receipt.current(), true);
});

test('P14: owned withdrawal rejects thenables and can retry after the bad callback is removed by its own state', () => {
  const parent = owner(); let bad = true;
  first(parent, {withdraw: control => control.withdraw(() => bad ? Promise.resolve(true) : true)});
  assert.equal(parent.withdraw(), false); assert.equal(parent.busy, true);
  bad = false; assert.equal(parent.retryRecovery(), true); assert.equal(parent.receipt, null);
});

test('P15: cancelling a prepared replacement does not revoke its completed predecessor', () => {
  const parent = owner(); const old = first(parent), next = prepare(parent);
  assert.equal(next.admitted, true); assert.equal(parent.cancelPreparation(), true);
  assert.equal(old.receipt.current(), true); assert.equal(parent.commit(next.handle), null);
});

test('P16: a thenable restore effect is never converted into successful recovery', () => {
  const parent = owner(); let withdrawals = 0;
  first(parent, {restore: control => control.write(() => Promise.resolve(true)), restored: () => true,
    withdraw: control => run(control, 'withdraw', () => {withdrawals++;})});
  const next = prepare(parent, {write: () => false, withdraw: control => run(control, 'withdraw', () => {withdrawals++;})});
  const receipt = parent.commit(next.handle);
  assert.equal(receipt.status, 'aborted'); assert.equal(parent.receipt, null); assert.equal(withdrawals, 2);
});

class CanvasFixture {
  constructor() {this._width=8; this._height=8; this.isConnected=false; this.parentElement=null; this.parentNode=null; this.failZeroOnce=false;}
  get width(){return this._width;} set width(value){if(value===0&&this.failZeroOnce){this.failZeroOnce=false;throw Error('temporary width release');}this._width=value;}
  get height(){return this._height;} set height(value){this._height=value;}
  getBoundingClientRect(){return {left:0,top:0,width:8,height:8,right:8,bottom:8};}
  getContext(){return {resetTransform(){},setTransform(){},clearRect(){},drawImage(){},fillRect(){},createLinearGradient:()=>({addColorStop(){}}),getImageData:(_x,_y,w,h)=>({data:new Uint8ClampedArray(w*h*4)})};}
}
const style={width:'8px',height:'8px',opacity:'1',zoom:'1',transform:'none',filter:'none',borderLeftWidth:'0px',borderRightWidth:'0px',borderTopWidth:'0px',borderBottomWidth:'0px',paddingLeft:'0px',paddingRight:'0px',paddingTop:'0px',paddingBottom:'0px'};
const classes=(...names)=>({contains:name=>names.includes(name)});
function photo(){const attrs={href:'fixture-material',x:'0',y:'0',width:'2',height:'2'};return {isConnected:true,getAttribute:k=>attrs[k]??null,getScreenCTM:()=>({a:1,b:0,c:0,d:1,e:0,f:0})};}
function domFixture(action){
  const saved={window:globalThis.window,document:globalThis.document,getComputedStyle:globalThis.getComputedStyle};
  const originalPhoto=photo(),cloud=new CanvasFixture(),canvas=new CanvasFixture(),created=[],card={classList:classes('moon-ready')};
  for(const c of [cloud,canvas]){c.isConnected=true;c.parentNode=card;}
  const nodes={'.mphoto':originalPhoto,'.moon':{},'.mfeatures':{},'.moon-mask-disc':{getAttribute:()=> '1',getScreenCTM:()=>({a:1,b:0,c:0,d:1,e:0,f:0}),classList:classes('mask-on')},'.c':card,'.cloudcanvas':cloud};
  const authority={},host={reconcileClouds:()=>authority,cloudsCurrent:r=>r===authority,cloudDisplayWeight:()=>1};
  globalThis.window={SalahMoonDetail:{compose(){},captureComposition:()=>({schema:'lunar-presentation-capture/1',mode:'native',current:()=>true,nativeSurface:new CanvasFixture()})}};
  globalThis.document={querySelector:s=>nodes[s]??null,createElement:()=>{const c=new CanvasFixture();created.push(c);return c;}};
  globalThis.getComputedStyle=()=>style;
  try{return action({nodes,cloud,canvas,created,host,originalPhoto});}
  finally{for(const[k,v]of Object.entries(saved)){if(v===undefined)delete globalThis[k];else globalThis[k]=v;}}
}

test('P17: native fallback rejects equal-geometry photo/cloud replacements and destination reparenting', () => {
  for(const change of ['photo','cloud','parent'])domFixture(f=>{
    const capture=captureNativeComposition({canvas:f.canvas,host:f.host,sourceCurrent:()=>true});
    assert.equal(capture.current(),true);
    if(change==='photo'){f.originalPhoto.isConnected=false;f.nodes['.mphoto']=photo();}
    if(change==='cloud'){const replacement=new CanvasFixture();replacement.isConnected=true;f.nodes['.cloudcanvas']=replacement;}
    if(change==='parent')f.canvas.parentNode={};
    assert.equal(capture.current(),false,change);capture.dispose();
  });
});

test('P18: capture cleanup retries the original private canvases after an interrupted release', () => domFixture(f=>{
  const capture=captureNativeComposition({canvas:f.canvas,host:f.host,sourceCurrent:()=>true});
  f.created[0].failZeroOnce=true;
  assert.throws(()=>capture.dispose(),/temporary width release/);
  assert.equal(capture.current(),false);
  assert.doesNotThrow(()=>capture.dispose());
  assert.ok(f.created.every(canvas=>canvas.width===0&&canvas.height===0));
  assert.equal(f.cloud.width,8,'native producer remains untouched');
}));

test('P19: cancellation during pending decode retains the original complete display until private readiness settles', async () => {
  let resolveDecode, releases=0;
  const publication=new NativeSolarMaskPublication(()=>({decode:()=>new Promise(resolve=>{resolveDecode=resolve;})}));
  const parent=owner({},publication),old=first(parent);
  const next=prepare(parent,{mask:'url("fixture:new")',capture:fakeCapture({dispose:()=>{releases++;return true;}})});
  assert.equal(next.admitted,true);assert.equal(parent.cancelPreparation(),false,'private decode is still pending');
  assert.equal(old.receipt.current(),true);assert.equal(parent.busy,true);
  resolveDecode();await Promise.resolve();await Promise.resolve();
  assert.equal(old.receipt.current(),true);assert.equal(parent.busy,false);assert.equal(releases,1);
});

test('P20: cancellation reentry during a visible effect stops later effects and recovers the original predecessor', () => {
  const parent=owner(),old=first(parent);let later=0;
  const next=prepare(parent,{write:control=>control.write(()=>{parent.cancelPreparation();})&&control.write(()=>{later++;})});
  const receipt=parent.commit(next.handle);
  assert.equal(later,0);assert.equal(receipt.status,'aborted');assert.equal(parent.receipt,old.receipt);
  assert.equal(old.receipt.current(),true);assert.equal(parent.busy,false);
});

test('P21: cleanup refuses transferred private canvas custody before changing any dimensions', () => domFixture(f=>{
  const capture=captureNativeComposition({canvas:f.canvas,host:f.host,sourceCurrent:()=>true}),privateCanvas=f.created[0];
  privateCanvas.isConnected=true;privateCanvas.parentNode={};
  assert.throws(()=>capture.dispose(),/custody/);assert.equal(privateCanvas.width,8);
  privateCanvas.isConnected=false;privateCanvas.parentNode=null;
  assert.equal(capture.dispose(),true);assert.ok(f.created.every(canvas=>canvas.width===0&&canvas.height===0));
}));

test('P22: failed preparation retains an explicit retry for a failed private release', () => domFixture(f=>{
  const create=document.createElement;
  document.createElement=()=>{
    const canvas=create();if(f.created.length===1)canvas.failZeroOnce=true;
    if(f.created.length===3)canvas.getContext=()=>null;
    return canvas;
  };
  let failure;
  try{captureNativeComposition({canvas:f.canvas,host:f.host,sourceCurrent:()=>true});}catch(error){failure=error;}
  assert.ok(failure instanceof AggregateError);assert.equal(typeof failure.cleanup?.retry,'function');
  assert.equal(failure.cleanup.retry(),true);assert.ok(f.created.every(canvas=>canvas.width===0&&canvas.height===0));
  assert.equal(f.cloud.width,8);
}));

test('P23: selected-field observations spend the caller original clock before its final eligibility decision', () => {
  let now=0;const originalDeadline=200,gas=new Float64Array(6),value=raster();
  Object.defineProperty(value,'backgroundLinear',{enumerable:true,get(){now++;return gas;}});
  const capture=captureNativeSelectedFrame({raster:value},{current:()=>now<=originalDeadline});
  now=200;assert.equal(capture.frame.current(),false);assert.equal(now,201);
});

test('P24: withdrawal reentry during recovery prevents later restoration effects', () => {
  const parent=owner();let oldCommits=0,later=0,withdrawals=0;
  first(parent,{capture:fakeCapture({mode:'detail',commit(control){
    oldCommits++;
    if(oldCommits!==2)return control?control.write(()=>true):true;
    if(!control){parent.withdraw();later++;return true;}
    if(!control.write(()=>{parent.withdraw();}))return false;
    return control.write(()=>{later++;});
  }}),withdraw:control=>run(control,'withdraw',()=>{withdrawals++;})});
  const next=prepare(parent,{write:()=>false,withdraw:control=>run(control,'withdraw',()=>{withdrawals++;})});
  const receipt=parent.commit(next.handle);
  assert.equal(receipt.status,'aborted');assert.equal(later,0);assert.equal(withdrawals,2);
  assert.equal(parent.receipt,null);assert.equal(parent.busy,false);
});

test('P25: prepared Moon bounds enter old/new recovery support without a host remeasurement', () => {
  const parent=owner();let restoredSupport;
  first(parent,{capture:fakeCapture({mode:'detail',bounds:{left:10,top:12,width:3,height:4,dpr:2}}),
    restore(control,_mask,_view,operation){restoredSupport=operation.support;return control.write(()=>true);}});
  const next=prepare(parent,{capture:fakeCapture({mode:'detail',bounds:{left:20,top:24,width:5,height:6,dpr:2}}),write:()=>false});
  const receipt=parent.commit(next.handle);assert.equal(receipt.status,'aborted');
  assert.ok(restoredSupport?.some(r=>r.space==='viewport-device'&&r.left===10&&r.top===12&&r.width===3&&r.height===4&&r.dpr===2));
  assert.ok(restoredSupport?.some(r=>r.space==='viewport-device'&&r.left===20&&r.top===24&&r.width===5&&r.height===6&&r.dpr===2));
});
