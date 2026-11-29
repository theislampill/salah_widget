import test from 'node:test';
import assert from 'node:assert/strict';
import {NativeSolarMaskPublication, captureNativeCloudSnapshot} from '../../real-sky/native-composition.mjs';

// Adjacent repair controls against the actual imported class/helper. DOM and
// Canvas adapters record ownership and operations, not browser/native pixels.
const clear = 'linear-gradient(#fff,#fff)';
const emit = (id, observed) => console.log(JSON.stringify({id, observed}));
const ordinary = (write = () => true) => ({owns:() => true, current:() => true, write});
const retirement = () => ({retire:() => true, retired:() => true});
function prepared(p = new NativeSolarMaskPublication()) {
  let stage;
  assert.equal(p.prepare(clear, value => {stage = value;}, error => {throw error;}), true);
  return {p, stage};
}

test('P1 stage capture preserves a reentrant inner commit', () => {
  const {stage} = prepared(); let inner, innerWrites = 0, outerWrites = 0;
  const owner = {owns:() => true, current:() => true, get write() {
    inner = stage.commit(ordinary(c => c.write(() => {innerWrites++;})));
    return c => c.write(() => {outerWrites++;});
  }};
  const outer = stage.commit(owner);
  assert.equal(outer, null); assert.equal(inner.status, 'committed');
  assert.equal(inner.complete(retirement()), true); assert.equal(inner.current(), true);
  assert.equal(innerWrites, 1); assert.equal(outerWrites, 0);
});

test('R1 reentrant completion during retirement capture must preserve the winning completed receipt', () => {
  const {p, stage} = prepared(), receipt = stage.commit(ordinary()); let inner;
  const outer = receipt.complete({get retire() {
    inner = receipt.complete(retirement());
    return () => true;
  }, retired:() => true});
  emit('R1', {inner, outer, status:receipt.status, current:receipt.current(), stillCompleted:p.completed === receipt, transaction:p.transaction?.phase ?? null});
  assert.equal(inner, true); assert.equal(outer, false);
  assert.equal(receipt.status, 'complete', 'a stale outer completion must not overwrite an already complete receipt');
  assert.equal(receipt.current(), true); assert.equal(p.completed, receipt);
});

test('R2 reentrant completion during recovery capture must preserve the winning completed receipt', () => {
  const {p, stage} = prepared(), receipt = stage.commit(ordinary()); let inner, withdrawals = 0;
  const outer = receipt.abort({get withdraw() {
    inner = receipt.complete(retirement());
    return c => c.withdraw(() => {withdrawals++;});
  }});
  emit('R2', {inner, outer, status:receipt.status, current:receipt.current(), stillCompleted:p.completed === receipt, withdrawals});
  assert.equal(inner, true); assert.equal(outer, false); assert.equal(withdrawals, 0);
  assert.equal(receipt.status, 'complete', 'an obsolete outer recovery must not revoke a completed receipt');
  assert.equal(receipt.current(), true);
});

function maskHarness() {
  let serial = 0; const operations = [];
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
  const card = new Element('card'); card.ownerDocument = {createElementNS:(_ns, tag) => new Element(tag)};
  const p = new NativeSolarMaskPublication(() => ({decode() {return new Promise(resolve => {this.resolve = resolve;});}}),
    {card, canvas:{width:325, height:530}, owner:'repair-review'});
  const load = async name => {
    let stage;
    assert.equal(p.prepare(`url("data:image/png;base64,${name}")`, value => {stage = value;}, error => {throw error;}), true);
    if (p.pending) {const pending = p.pending; pending.image.resolve(); pending.tile.onload();}
    for (let i = 0; i < 8; i++) await Promise.resolve();
    assert.ok(stage); return stage;
  };
  const show = async name => {const receipt = (await load(name)).commit(ordinary()); assert.equal(receipt.complete(retirement()), true); return receipt;};
  return {p, operations, load, show, foreign:() => new Element('foreign')};
}

test('R3 a final retirement observation cannot transfer custody and still authorize old removal', async () => {
  const h = maskHarness(); await h.show('a'); const predecessor = h.p.surface.visible;
  const receipt = (await h.load('b')).commit(ordinary()), foreign = h.foreign(); let observations = 0;
  const before = h.operations.length;
  const completed = receipt.complete({retire:() => true, retired:() => {
    // The first observation confirms the outgoing parent is retired. A later
    // observation reenters another custodian, while source/parent eligibility
    // remains true. It does not grant old code permission over the foreign node.
    if (++observations === 2) foreign.append(predecessor);
    return true;
  }});
  emit('R3', {completed, status:receipt.status, observations, remainedForeign:predecessor.parentNode === foreign, operations:h.operations.slice(before)});
  assert.equal(predecessor.parentNode, foreign, 'custody captured before a callback cannot authorize deletion after that callback transfers it');
  assert.equal(completed, false); assert.ok(h.p.transaction);
});

test('P2 removal that silently leaves an owned tile attached retains failed transaction custody', async () => {
  const h = maskHarness(); await h.show('a'); const predecessor = h.p.surface.visible;
  const receipt = (await h.load('b')).commit(ordinary()); predecessor.remove = () => {};
  assert.equal(receipt.complete(retirement()), false); assert.equal(receipt.status, 'failed');
  assert.equal(predecessor.parentNode, h.p.surface.mask); assert.ok(h.p.transaction);
  assert.match(receipt.errors[0].message, /remains attached/);
});

function cloudHarness(method) {
  const made = []; let snapshot, disposed = false;
  const canvasFactory = () => {
    const context = {resetTransform(){}, clearRect(){}, drawImage(){}, createLinearGradient(){return {addColorStop(){}};}, fillRect(){}};
    const canvas = {width:0, height:0, isConnected:false, getContext:() => context}; made.push(canvas); return canvas;
  };
  const bounds = {left:0, top:0, width:2, height:4};
  snapshot = captureNativeCloudSnapshot({source:{width:4,height:4}, bounds, filter:'blur(1px)', projection:{is2D:true,a:1,b:0,c:0,d:1},
    destination:{bounds:{...bounds},width:4,height:4,localSize:{width:2,height:4}}, current:() => true, canvasFactory,
    researchLogicalFilterFactory:plan => ({schema:'research-native-cloud-filter/1',plan,value:'url("data:image/svg+xml,%3Csvg%2F%3E#a2-cloud-blur")',
      current:() => {if (method === 'current') disposed = snapshot.dispose(); return true;},
      isReady:() => {if (method === 'isReady') disposed = snapshot.dispose(); return true;},
      whenReady:async () => true, dispose(){}})});
  return {snapshot, made, wasDisposed:() => disposed};
}
for (const method of ['current', 'isReady']) test(`P3-${method} resource callback disposal cannot cross logical readiness`, () => {
  const h = cloudHarness(method);
  assert.equal(h.snapshot.logicalReady(), false); assert.equal(h.wasDisposed(), true); assert.equal(h.snapshot.current(), false);
  assert.ok(h.made.every(canvas => canvas.width === 0 && canvas.height === 0));
});
