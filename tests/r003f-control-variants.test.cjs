'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const vm = require('node:vm');
const variants = require('../tools/qa/r003f_variants.cjs');
const gain = require('../tools/qa/r003f_gain.cjs');
const { controlIndex, CONTROL_METADATA } = require('../tools/qa/r003f_control_variants.cjs');
const index = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const clamp = x => Math.max(0, Math.min(1, x));

function copiedSpan(source, first, last) {
  // Dynamic functions otherwise retain a sliced string's whole HTML backing
  // allocation. Copy only the unchanged executable span under test.
  return Buffer.from(source.slice(first, last), 'utf8').toString('utf8');
}

function calendar(source) {
  const first = source.indexOf('function calendarProxy(');
  const last = source.indexOf('function blendCalendarBytes(', first);
  assert.ok(first >= 0 && last > first);
  return variants.calendarFn(copiedSpan(source, first, last + 'function blendCalendarBytes('.length));
}

function namedFunction(source, name) {
  const start = source.indexOf('function ' + name + '(');
  assert.ok(start >= 0, 'source function missing: ' + name);
  const end = source.indexOf('\n}', start);
  assert.ok(end > start, 'source function boundary missing: ' + name);
  return Function('clamp', copiedSpan(source, start, end + 2) + '\nreturn ' + name + ';')(clamp);
}

function scalarOutput(source) {
  const material = new Float32Array([.25, .25, .25]);
  const coverage = new Float32Array([1]);
  const refined = new Float32Array([.0125, .0125, .0125]);
  return calendar(source)(material, coverage, refined)[0] / refined[0];
}

test('NOCAP raises the real calendar function above its selected cap', () => {
  assert.ok(Math.abs(scalarOutput(controlIndex(index, 'B1c', 'NOCAP')) - .8) < 1e-7);
});

test('LOWFLOOR actually lowers the gain below the B0 surface', () => {
  const baseline = scalarOutput(index);
  const lowered = scalarOutput(controlIndex(index, 'B6', 'LOWFLOOR'));
  assert.ok(lowered < baseline / 1.9);
});

test('leaky coverage makes a direct star visible through a fully covered black Moon', () => {
  const join = namedFunction(controlIndex(index, 'B0', 'leaky-coverage'), 'joinLunarPixel');
  const result = join({ gas: [0, 0, 0], direct: [1, 1, 1], premult: [0, 0, 0],
    coverage: 1, opacity: 1, cloud: [0, 0, 0, 0], exposure: 1 });
  for (const channel of result) assert.ok(Math.abs(channel - .1) < 1e-12);
});

test('forced-light grants actual lunar light below the eligibility altitude', () => {
  const presentation = namedFunction(controlIndex(index, 'B0', 'forced-light'), 'nativeLunarPresentation');
  const result = presentation({ frac: .5, alt: -20 }, -12, false);
  assert.equal(result.moonLightEligible, true);
  assert.ok(result.moonlight > 0);
});

test('the B2 browser control retains its literal ceiling on an unsaturated physical input', () => {
  const output = calendar(controlIndex(index, 'B0', 'B2'))(
    new Float32Array([1, 1, 1]), new Float32Array([1]), new Float32Array([1, 1, 1]));
  for (const value of output) assert.ok(Math.abs(value - .057) < 1e-8);
});

test('B4-worker-only leaves initial bytes at B0 while the worker applies the real B4 rule', () => {
  const source = controlIndex(index, 'B4', 'B4-worker-only');
  const material = new Float32Array([.25, .25, .25]), coverage = new Float32Array([1]);
  const refined = new Float32Array([.3, .3, .3]);
  const baseline = calendar(index)(material, coverage, refined);
  const initial = calendar(source)(material, coverage, refined);
  const worker = calendar(variants.workerSource(source))(material, coverage, refined);
  assert.deepEqual(initial, baseline);
  assert.notDeepEqual(worker, baseline);
  assert.ok(Math.abs(worker[0] - .055) < 1e-8);
});

function tokenRamp(source, levels) {
  const linear = Float32Array.from(levels.flatMap(value => [value, value, value]));
  return Array.from(calendar(source)(new Float32Array(linear.length).fill(.25),
    new Float32Array(levels.length).fill(1), linear)).filter((_, i) => i % 3 === 0);
}

function variation(values) {
  const mean = values.reduce((sum, x) => sum + x, 0) / values.length;
  return Math.sqrt(values.reduce((sum, x) => sum + (x - mean) ** 2, 0) / values.length) / mean;
}

test('per-pixel-floor flattens terrain contrast while staying inside physical-channel admission', () => {
  const levels = Array.from({ length: 100 }, (_, i) => .05 + i / 400);
  const normal = tokenRamp(index, levels);
  const mutated = tokenRamp(controlIndex(index, 'B0', 'per-pixel-floor'), levels);
  assert.ok(variation(mutated) < .9 * variation(normal));
  assert.ok(mutated.every((value, i) => value <= levels[i] + 1e-8));
});

function crossing(values) {
  const level = ((values[0] + values[1]) / 2 + (values.at(-1) + values.at(-2)) / 2) / 2;
  const first = values.findIndex((value, i) => i + 1 < values.length && value <= level && values[i + 1] > level);
  assert.ok(first >= 0, 'fixture has no 50% crossing');
  return first + (level - values[first]) / (values[first + 1] - values[first]);
}

test('terminator gamma moves the actual normalized calendar crossing by more than half a pixel', () => {
  const levels = [.01, .01, .02, .03, .04, .05, .06, .06];
  const normal = tokenRamp(index, levels);
  const gamma = tokenRamp(controlIndex(index, 'B0', 'terminator-gamma'), levels);
  assert.ok(Math.abs(crossing(gamma) - crossing(normal)) > .5);
});

function nativeCaptureWeight(source, altitude) {
  const anchor = 'fraction:moonSky.frac,waxing:!!moonSky.waxing,';
  const at = source.indexOf(anchor);
  assert.ok(at >= 0);
  const match = /up:([^,]+),/.exec(source.slice(at, at + 400));
  assert.ok(match);
  return Function('moonSky', 'clamp', 'return (' + match[1] + ');')(
    { alt: altitude, up: clamp((altitude + 2) / 6) }, clamp);
}

function headPixel(source, altitude) {
  const first = source.indexOf('function nativeHeadMoonGeometry(');
  const last = source.indexOf('function nativeHeadMoonBackgroundRule(', first);
  const compose = Function('MOON_SCALE_MAX', 'clamp', copiedSpan(source, first, last) + '\nreturn composeNativeHeadMoon;')(1, clamp);
  const moon = { valid: true, x: 268, y: 55, scale: 1, frac: .5, waxing: true,
    alt: altitude, up: clamp((altitude + 2) / 6) };
  const snapshot = { timeScale: 1, paused: false, utcMs: 0, lat: 0, lon: 0, dpr: 1 };
  const raster = { starPreview: true, width: 1, height: 1, effectiveExposure: 1,
    physicalState: { sun: { altDeg: -12 } }, skyBackgroundLinear: new Float64Array(3),
    stellarLinear: new Float64Array(3), diffusePhysicalLinear: new Float64Array(3) };
  const owner = { snapshot: () => moon, presentation: () => ({ moonShow: 1 }), scene: capture => capture };
  const support = {
    initial: { render(scene, consume) { consume({ value: .2 }, { value: .02 }); return { surfaceSize: 160, surfaceExtent: 1.08 }; } },
    profile: {}, phaseQuantum: () => .0001, canonicalFraction: fraction => fraction,
    boxSurface: table => [table.value, table.value, table.value, 1],
    sampleField: namedFunction(source, 'sampleField'), joinLunarPixel: namedFunction(source, 'joinLunarPixel'),
    encode(linear) { const rgba = new Uint8ClampedArray(linear.length / 3 * 4);
      for (let i = 0; i < linear.length / 3; i++) for (let k = 0; k < 3; k++) rgba[4*i+k] = Math.round(255*linear[3*i+k]);
      return rgba; },
  };
  return compose({ raster }, snapshot, {}, owner, support).rgba[0];
}

test('shifted, step and reverse blend controls alter both native capture and head pixels', () => {
  for (const [control, altitude, expected] of [['shifted-blend', -1.5, 0], ['step-blend', -1.99, 1], ['reverse-blend', 1.6, 0]]) {
    const mutated = controlIndex(index, 'B0', control);
    assert.equal(nativeCaptureWeight(mutated, altitude), expected, control);
    const code = Math.round(255 * -Math.log1p(-(.02 * (1 - expected) + .2 * expected)));
    assert.equal(headPixel(mutated, altitude), code, control + ' head presentation');
    assert.notEqual(headPixel(index, altitude), code, control + ' control must discriminate');
  }
});

test('limb10 changes only the encoded covered boundary, with clamping and unchanged alpha', () => {
  const source = controlIndex(index, 'B0', 'limb10');
  const first = source.indexOf('const rgba=encode(linear,exposure);');
  const last = source.indexOf('\n  if(selection&&!selectedCurrent())', first);
  assert.ok(first >= 0 && last > first);
  const finish = Function('linear', 'exposure', 'encode', 'covered', 'W', 'H', copiedSpan(source, first, last) + '\nreturn rgba;');
  const covered = new Uint8Array(25);
  for (let y = 1; y <= 3; y++) for (let x = 1; x <= 3; x++) covered[y*5+x] = 1;
  const before = new Uint8ClampedArray(100).fill(200);
  before[4*6] = 250;
  const after = finish([], 1, () => before.slice(), covered, 5, 5);
  for (let i = 0; i < 25; i++) {
    const boundary = covered[i] && i !== 12;
    for (let k = 0; k < 3; k++) assert.equal(after[4*i+k], Math.min(255, before[4*i+k] + (boundary ? 10 : 0)));
    assert.equal(after[4*i+3], covered[i] ? 255 : 0);
  }
  assert.equal(headPixel(source, -20), headPixel(index, -20) + 10, 'same encoded boundary control reaches head pixels');
});

test('sky-tint1 adds exactly one red code per target write without accumulation or source mutation', () => {
  const source = controlIndex(index, 'B0', 'sky-tint1');
  const hook = /<script id="r003f-sky-tint1">([\s\S]*?)<\/script>/.exec(source);
  assert.ok(hook, 'served hook is present');
  assert.equal(source.indexOf('<script'), hook.index, 'hook runs before ordinary host scripts');
  const writes = [];
  class ImageData {
    constructor(data, width, height, options) {
      this.data = data; this.width = width; this.height = height;
      this.colorSpace = options?.colorSpace ?? 'srgb';
    }
  }
  class CanvasRenderingContext2D {
    constructor(className) { this.canvas = { classList: { contains: value => className.split(' ').includes(value) } }; }
    putImageData(image, ...position) { writes.push({ context: this, image, position }); return 'written'; }
  }
  vm.runInNewContext(hook[1], { CanvasRenderingContext2D, ImageData, Uint8ClampedArray });
  const bytes = new Uint8ClampedArray([7, 21, 39, 0, 254, 55, 66, 127, 255, 77, 88, 255]);
  const before = bytes.slice(), pixels = new ImageData(bytes, 3, 1, { colorSpace: 'display-p3' });
  for (const name of ['real-sky-canvas', 'other real-sky-preview active']) {
    const ctx = new CanvasRenderingContext2D(name);
    for (let repeat = 0; repeat < 2; repeat++) {
      assert.equal(ctx.putImageData(pixels, 4, 5, 0, 0, 3, 1), 'written');
      const write = writes.at(-1);
      assert.deepEqual(Array.from(write.image.data), [8, 21, 39, 0, 255, 55, 66, 127, 255, 77, 88, 255]);
      assert.notEqual(write.image, pixels);
      assert.notEqual(write.image.data, bytes);
      assert.equal(write.image.width, 3);
      assert.equal(write.image.height, 1);
      assert.equal(write.image.colorSpace, 'display-p3');
      assert.equal(write.context, ctx);
      assert.deepEqual(write.position, [4, 5, 0, 0, 3, 1]);
      assert.deepEqual(bytes, before);
    }
  }
  for (const name of ['moon-detail', 'real-sky-canvas-extra', '']) {
    const ctx = new CanvasRenderingContext2D(name);
    ctx.putImageData(pixels, 0, 0);
    assert.equal(writes.at(-1).image, pixels, 'ordinary canvases retain their original image');
    assert.deepEqual(bytes, before);
  }
});

function verifyWorkerBinding(source) {
  const match = /MOON_WORKER_PIN=(\{"bytes":\d+,"sha256":"[a-f0-9]{64}"\})/.exec(source);
  assert.ok(match, 'worker pin missing');
  const worker = variants.workerSource(source);
  assert.deepEqual(JSON.parse(match[1]), {
    bytes: Buffer.byteLength(worker), sha256: createHash('sha256').update(worker).digest('hex'),
  });
}

test('all served controls retain valid worker bindings, including optional observation copies', () => {
  for (const control of Object.keys(CONTROL_METADATA)) {
    for (const audit of [false, true]) verifyWorkerBinding(controlIndex(index, CONTROL_METADATA[control].arm ?? 'B0', control, { audit }));
  }
  assert.throws(() => controlIndex(index, 'B0', 'missing-control'), /unknown R003F native control/);
  assert.throws(() => controlIndex(index, 'B4', 'B2'), /starts from B0/);
});

test('calendar defects execute before observation and preserve host/worker output parity for every candidate', () => {
  const material = new Float32Array(24).fill(.25), coverage = new Float32Array(8).fill(1);
  const refined = Float32Array.from([.01, .01, .02, .03, .04, .05, .06, .06].flatMap(value => [value, value, value]));
  const previous = globalThis.__r003fCalendarAudit;
  try {
    for (const arm of variants.ARMS) for (const control of ['NOCAP', 'LOWFLOOR', 'per-pixel-floor', 'terminator-gamma']) {
      const plain = controlIndex(index, arm, control), observed = controlIndex(index, arm, control, { audit: true });
      const expected = calendar(plain)(material, coverage, refined);
      const host = calendar(observed)(material, coverage, refined);
      const hostAudit = globalThis.__r003fCalendarAudit;
      const worker = calendar(variants.workerSource(observed))(material, coverage, refined);
      const workerAudit = globalThis.__r003fCalendarAudit;
      assert.deepEqual(host, expected, arm + '/' + control + ' observation changed output');
      assert.deepEqual(worker, expected, arm + '/' + control + ' worker differs');
      assert.equal(hostAudit.arm, arm);
      assert.equal(hostAudit.gain, workerAudit.gain);
      assert.equal(hostAudit.maxProportionalDeviation, workerAudit.maxProportionalDeviation);
      assert.equal(hostAudit.verdict, workerAudit.verdict);
      if (control === 'LOWFLOOR') assert.equal(hostAudit.notBelowB0, false);
      if (control === 'per-pixel-floor' || control === 'terminator-gamma') {
        assert.equal(hostAudit.verdict, 'FAIL');
        assert.ok(hostAudit.maxProportionalDeviation > 1e-7);
      }
    }
  } finally {
    if (previous === undefined) delete globalThis.__r003fCalendarAudit;
    else globalThis.__r003fCalendarAudit = previous;
  }
});

test('real V5 controls reach the intended gain/output fault while retaining physical-channel admission', async () => {
  const root = path.join(__dirname, '..');
  const kernel = await gain.loadKernel(root);
  const thin = await gain.renderSurface(kernel, { fraction: .08, waxing: false, size: 160 });
  const half = await gain.renderSurface(kernel, { fraction: .5, waxing: false, size: 160 });
  const previous = globalThis.__r003fCalendarAudit;
  try {
    for (const [control, arm, surface] of [['B2', 'B0', thin], ['NOCAP', 'B1c', thin],
      ['LOWFLOOR', 'B6', thin], ['per-pixel-floor', 'B0', half], ['terminator-gamma', 'B0', half]]) {
      const token = calendar(controlIndex(index, arm, control, { audit: true }))(
        surface.material, surface.coverage, surface.linear);
      const observed = globalThis.__r003fCalendarAudit;
      assert.equal(observed.verdict, 'FAIL', control);
      assert.ok(token.every((value, i) => Number.isFinite(value) && value >= 0 && value <= surface.linear[i] + 1e-7),
        control + ' must survive the physical-channel admission so its intended native row can observe it');
      if (control === 'B2') assert.equal(observed.gain, 1);
      if (control === 'NOCAP') assert.ok(observed.gain > .6 && observed.gain < 1);
      if (control === 'LOWFLOOR') assert.ok(observed.gain < observed.g0);
    }
  } finally {
    if (previous === undefined) delete globalThis.__r003fCalendarAudit;
    else globalThis.__r003fCalendarAudit = previous;
  }
});
