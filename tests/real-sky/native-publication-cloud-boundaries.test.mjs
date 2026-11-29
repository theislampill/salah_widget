import test from 'node:test';
import assert from 'node:assert/strict';
import {NativeSolarMaskPublication, captureNativeCloudSnapshot} from '../../real-sky/native-composition.mjs';

// Fresh reviewer controls against the exact imported module. These adapters only
// record DOM ownership and Canvas operations. They do not emulate native pixels,
// browser resource loading, blur, colour, geometry qualification or host callers.
const clear = 'linear-gradient(#fff,#fff)';
const emit = (id, observed) => console.log(JSON.stringify({id, observed}));
const ordinary = write => ({owns: () => true, current: () => true, write: write ?? (() => true)});
const retirement = () => ({retire: () => true, retired: () => true});
function clearStage(p = new NativeSolarMaskPublication()) {
  let stage;
  assert.equal(p.prepare(clear, value => {stage = value;}, error => {throw error;}), true);
  return {p, stage};
}

test('A0 ordinary false original eligibility rejects before writing', () => {
  const {p, stage} = clearStage(); let effects = 0;
  const receipt = stage.commit({...ordinary(c => c.write(() => {effects++;})), current: () => false});
  assert.equal(receipt, null); assert.equal(effects, 0); assert.equal(p.transaction, null);
});

test('A1 owner current accessor must validate and invoke the same captured method', () => {
  const {stage} = clearStage(); let reads = 0, firstCalls = 0, replacementCalls = 0, effects = 0;
  const owner = ordinary(c => c.write(() => {effects++;}));
  Object.defineProperty(owner, 'current', {get() {
    reads++;
    return reads === 1 ? () => {firstCalls++; return false;} : () => {replacementCalls++; return true;};
  }});
  const receipt = stage.commit(owner);
  emit('A1', {reads, firstCalls, replacementCalls, effects, status: receipt?.status ?? null});
  assert.equal(effects, 0, 'the first validated current method rejects this candidate');
  assert.equal(reads, 1); assert.equal(receipt, null);
});

test('A2 owner current must not delegate binding to a function-owned bind method', () => {
  const {stage} = clearStage(); let originalCalls = 0, bindCalls = 0, effects = 0;
  const current = () => {originalCalls++; return false;};
  current.bind = () => {bindCalls++; return () => true;};
  const receipt = stage.commit({...ordinary(c => c.write(() => {effects++;})), current});
  emit('A2', {originalCalls, bindCalls, effects, status: receipt?.status ?? null});
  assert.equal(effects, 0, 'original false eligibility cannot be replaced by a bind hook');
  assert.equal(originalCalls, 1); assert.equal(bindCalls, 0); assert.equal(receipt, null);
});

test('A3 retirement observation accessor must use its first captured method', () => {
  const {stage} = clearStage(), receipt = stage.commit(ordinary());
  let reads = 0, actualObservationCalls = 0, replacementCalls = 0;
  const outgoing = {retire: () => true};
  Object.defineProperty(outgoing, 'retired', {get() {
    reads++;
    return reads === 1 ? () => {actualObservationCalls++; return false;} : () => {replacementCalls++; return true;};
  }});
  const completed = receipt.complete(outgoing);
  emit('A3', {reads, actualObservationCalls, replacementCalls, completed, status: receipt.status});
  assert.equal(completed, false, 'a replacement accessor cannot certify an unretired outgoing owner');
  assert.equal(reads, 1);
});

test('A4 recovery must invoke the exact predecessor current method despite an own bind hook', () => {
  const p = new NativeSolarMaskPublication();
  const prior = clearStage(p).stage.commit(ordinary()); assert.equal(prior.complete(retirement()), true);
  const receipt = clearStage(p).stage.commit(ordinary(() => false));
  let restored = 0, withdrawn = 0, actualCurrentCalls = 0, bindCalls = 0;
  const current = () => {actualCurrentCalls++; return false;};
  current.bind = () => {bindCalls++; return () => true;};
  const result = receipt.abort({current,
    restore: c => c.restore(() => {restored++;}),
    withdraw: c => c.withdraw(() => {withdrawn++;})});
  emit('A4', {result, restored, withdrawn, actualCurrentCalls, bindCalls, status: receipt.status});
  assert.equal(restored, 0, 'expired exact predecessor cannot be restored through a bind substitute');
  assert.equal(withdrawn, 1); assert.equal(bindCalls, 0);
});

function surfaceHarness() {
  let serial = 0;
  const operations = [];
  class Element {
    constructor(tag) {this.tag = tag; this.id = ++serial; this.children = []; this.parentNode = null; this.style = {}; this.attributes = new Map();}
    setAttribute(key, value) {this.attributes.set(key, String(value)); operations.push({op:'set', id:this.id, key, value:String(value)});}
    append(child) {
      if (child.parentNode) child.parentNode.children = child.parentNode.children.filter(item => item !== child);
      child.parentNode = this; this.children.push(child); operations.push({op:'append', id:child.id, parent:this.id});
    }
    remove() {
      if (this.parentNode) this.parentNode.children = this.parentNode.children.filter(item => item !== this);
      this.parentNode = null; operations.push({op:'remove', id:this.id});
    }
  }
  const card = new Element('card'); card.ownerDocument = {createElementNS: (_ns, tag) => new Element(tag)};
  const p = new NativeSolarMaskPublication(() => ({decode() {return new Promise(resolve => {this.resolve = resolve;});}}),
    {card, canvas:{width:325, height:530}, owner:'fresh-review'});
  const load = async name => {
    let stage;
    assert.equal(p.prepare(`url("data:image/png;base64,${name}")`, value => {stage = value;}, error => {throw error;}), true);
    if (p.pending) {const pending = p.pending; pending.image.resolve(); pending.tile.onload();}
    for (let i = 0; i < 8; i++) await Promise.resolve();
    assert.ok(stage); return stage;
  };
  const show = async name => {const r = (await load(name)).commit(ordinary()); assert.equal(r.complete(retirement()), true); return r;};
  return {p, load, show, operations, foreign: () => new Element('foreign')};
}

test('B0 ordinary completion releases exactly the predecessor', async () => {
  const h = surfaceHarness(); await h.show('a'); const old = h.p.surface.visible;
  const receipt = (await h.load('b')).commit(ordinary()); assert.equal(receipt.complete(retirement()), true);
  assert.equal(old.parentNode, null); assert.equal(h.p.surface.mask.children.filter(n => n.tag === 'image').length, 1);
  assert.equal(receipt.current(), true);
});

test('B1 completion must not remove a predecessor tile now in foreign custody', async () => {
  const h = surfaceHarness(); await h.show('a'); const old = h.p.surface.visible;
  const receipt = (await h.load('b')).commit(ordinary()), foreign = h.foreign(); foreign.append(old);
  const before = h.operations.length, completed = receipt.complete(retirement());
  emit('B1', {completed, status:receipt.status, remainedForeign:old.parentNode === foreign, operations:h.operations.slice(before)});
  assert.equal(old.parentNode, foreign, 'unknown foreign custody cannot authorize removal');
  assert.equal(completed, false); assert.ok(h.p.transaction);
});

test('B2 restoration must not steal a predecessor tile from foreign custody', async () => {
  const h = surfaceHarness(); await h.show('a'); const old = h.p.surface.visible;
  const receipt = (await h.load('b')).commit(ordinary()), foreign = h.foreign(); foreign.append(old);
  const before = h.operations.length;
  const recovered = receipt.abort({current:() => true, restore:c => c.restore(() => {}), withdraw:c => c.withdraw(() => {})});
  emit('B2', {recovered, status:receipt.status, remainedForeign:old.parentNode === foreign, operations:h.operations.slice(before)});
  assert.equal(old.parentNode, foreign, 'restoration cannot reparent a foreign-owned predecessor');
});

test('B3 withdrawal must not remove a predecessor tile from foreign custody', async () => {
  const h = surfaceHarness(); await h.show('a'); const old = h.p.surface.visible;
  const receipt = (await h.load('b')).commit(ordinary()), foreign = h.foreign(); foreign.append(old);
  const before = h.operations.length, recovered = receipt.abort({withdraw:c => c.withdraw(() => {})});
  emit('B3', {recovered, status:receipt.status, remainedForeign:old.parentNode === foreign, operations:h.operations.slice(before)});
  assert.equal(old.parentNode, foreign, 'owned withdrawal excludes a resource adopted by an unknown owner');
});

function cloudHarness({ellipse = false} = {}) {
  const source = {width:4, height:4, name:'native'};
  const made = [], state = {clock:0, deadline:10, onCurrent:null, onReady:null, readyCalls:0};
  const canvasFactory = () => {
    const canvas = {width:0, height:0, isConnected:false, getContext:() => context};
    const context = {draws:[], afterRead:null, resetTransform(){}, clearRect(){},
      drawImage(input, ...args) {this.draws.push({input, args, filter:this.filter});},
      createLinearGradient() {return {addColorStop(){}};}, fillRect(){},
      getImageData() {const data = new Uint8ClampedArray(canvas.width * canvas.height * 4).fill(23); this.afterRead?.(); return {data};}};
    canvas.context = context; made.push(canvas); return canvas;
  };
  const bounds = {left:0, top:0, width:ellipse ? 2 : 4, height:4};
  const args = {source, bounds, filter:ellipse ? 'blur(1px)' : 'none', projection:{is2D:true,a:1,b:0,c:0,d:1},
    destination:{bounds:{...bounds}, width:4, height:4, localSize:{width:bounds.width,height:bounds.height}},
    current:() => {state.onCurrent?.(); return state.clock <= state.deadline;}, canvasFactory};
  if (ellipse) args.researchLogicalFilterFactory = plan => ({schema:'research-native-cloud-filter/1', plan,
    value:'url("data:image/svg+xml,%3Csvg%2F%3E#a2-cloud-blur")',
    current:() => true, isReady:() => {state.readyCalls++; state.onReady?.(); return true;}, whenReady:async () => true, dispose(){}});
  const snapshot = captureNativeCloudSnapshot(args);
  return {snapshot, made, source, state};
}

test('C0 ordinary raw reads use private input and return distinct buffers', () => {
  const h = cloudHarness(), crop = {left:0, top:0, width:4, height:4, dpr:1};
  const a = h.snapshot.sampleRaw(crop), b = h.snapshot.sampleRaw(crop);
  assert.notEqual(a, b); assert.deepEqual(a, b); assert.equal(h.made[1].context.draws[0].input, h.made[0]);
  assert.equal(h.snapshot.dispose(), true); assert.equal(h.snapshot.current(), false);
});

test('C1 cloud current must recheck terminal state after its external predicate returns', () => {
  const h = cloudHarness(); let disposed = false;
  h.state.onCurrent = () => {disposed = h.snapshot.dispose();};
  const current = h.snapshot.current();
  emit('C1', {disposed, returnedCurrent:current, nextCurrent:h.snapshot.current(), privateReleased:h.made.every(c => c.width === 0 && c.height === 0)});
  assert.equal(current, false, 'terminal disposal during the current predicate must not return true');
});

test('C2 raw sampling must not return pixels after disposal in the final current predicate', () => {
  const h = cloudHarness(); let armed = false, disposed = false, bytes, error;
  h.state.onCurrent = () => {if (armed) disposed = h.snapshot.dispose();};
  h.made[1].context.afterRead = () => {armed = true;};
  try {bytes = h.snapshot.sampleRaw({left:0, top:0, width:4, height:4, dpr:1});} catch (e) {error = e;}
  emit('C2', {disposed, returnedBytes:bytes?.length ?? 0, error:error?.message ?? null, current:h.snapshot.current()});
  assert.equal(bytes, undefined, 'raw pixels must not escape a snapshot disposed by its own final eligibility observation');
  assert.ok(error);
});

test('C3 logical sampling must check original eligibility after the last resource readiness observation', () => {
  const h = cloudHarness({ellipse:true}); let bytes, error;
  // This is a deterministic adapter for observation cost against an existing
  // owner deadline, not a new production clock, budget, tolerance or grace.
  h.state.onReady = () => {if (h.state.readyCalls === 2) h.state.clock = 11;};
  try {bytes = h.snapshot.sampleLogical();} catch (e) {error = e;}
  emit('C3', {readyCalls:h.state.readyCalls, originalDeadline:h.state.deadline, clockAtReturn:h.state.clock, returnedBytes:bytes?.length ?? 0, error:error?.message ?? null});
  h.snapshot.dispose();
  assert.equal(bytes, undefined, 'the final research readiness observation spent the original deadline');
  assert.ok(error);
});

test('C4 logicalReady cannot report true after its resource observation spends original eligibility', () => {
  const h = cloudHarness({ellipse:true}); h.state.onReady = () => {h.state.clock = 11;};
  const ready = h.snapshot.logicalReady();
  emit('C4', {ready, originalDeadline:h.state.deadline, clockAtReturn:h.state.clock}); h.snapshot.dispose();
  assert.equal(ready, false);
});

test('C5 whenLogicalReady must reject eligibility lost in its final resource observation', async () => {
  const h = cloudHarness({ellipse:true}); h.state.onReady = () => {h.state.clock = 11;};
  let ready, error;
  try {ready = await h.snapshot.whenLogicalReady();} catch (e) {error = e;}
  emit('C5', {ready:ready ?? null, error:error?.message ?? null, originalDeadline:h.state.deadline, clockAtReturn:h.state.clock}); h.snapshot.dispose();
  assert.ok(error, 'the await continuation cannot certify readiness after the original source expires');
});
