'use strict';

// F-GAIN on the authored kernel and archived assets. Runtime screenshots are separate.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { parseArgs } = require('node:util');
const { indexFor } = require('./r003f_capture.cjs');

const arms = ['B0', 'B0-T', 'B1c', 'B1c-T', 'B4', 'B4-T', 'B6', 'B6-T'];
const cap = { B1c: .6, B4: .5, B6: .6 };
const weights = [.2126, .7152, .0722];

function calendarFn(servedIndex) {
  const start = servedIndex.indexOf('function calendarProxy(');
  const end = servedIndex.indexOf('function blendCalendarBytes(', start);
  assert(start >= 0 && end > start, 'calendar source missing');
  return Function(servedIndex.slice(start, end) + '\nreturn calendarProxy;')();
}

function metrics(linear, values, comparison) {
  let reference = 0, token = 0, maxToneDeviation = 0, changedSamples = 0;
  for (let i = 0; i < linear.length; i += 3) {
    let baseY = 0, outputY = 0, comparisonY = 0;
    for (let k = 0; k < 3; k++) {
      baseY += weights[k] * linear[i+k];
      outputY += weights[k] * values[i+k];
      comparisonY += weights[k] * comparison[i+k];
      if (values[i+k] !== comparison[i+k]) changedSamples++;
    }
    reference += baseY;
    token += outputY;
    maxToneDeviation = Math.max(maxToneDeviation, Math.abs(outputY-comparisonY));
  }
  assert(reference > 0, 'empty physical surface');
  return { gain: token/reference, changedSamples, maxToneDeviation };
}

function tokenBytes(token) {
  return Buffer.from(token.buffer, token.byteOffset, token.byteLength);
}

function mutant(arm, from, to) {
  const index = arm.indexOf(from);
  assert(index >= 0, 'gain mutant anchor missing');
  return calendarFn(arm.slice(0, index) + to + arm.slice(index + from.length));
}

async function main() {
  const { values } = parseArgs({ options: {
    root: { type: 'string' }, out: { type: 'string' }, mutations: { type: 'boolean' },
  } });
  assert(values.root && values.out, 'required --root <exact archived tree> --out <new result.jsonl>');
  const root = path.resolve(values.root);
  const moon = path.join(root, 'moon');
  const units = ['asset-digest.mjs', 'surface_v5.mjs', 'moon-detail.mjs', 'moon-calendar.mjs',
    'moon-engine.mjs', 'moon-quality.mjs', 'moon-precision.mjs'];
  const code = units.map(name => fs.readFileSync(path.join(moon, 'src', name), 'utf8')).join('\n');
  const { MoonEngine, canonicalScene } = Function(code + '\nreturn { MoonEngine, canonicalScene };')();
  const index = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const transforms = Object.fromEntries(arms.map(arm => [arm, calendarFn(indexFor(index, arm))]));
  const counters = { forcedB2: null, uncappedB1c: null, loweredB6: null, swappedSense: null };
  const mutants = values.mutations && {
    forcedB2: calendarFn(indexFor(index, 'control')),
    uncappedB1c: mutant(indexFor(index, 'B1c'), 'Math.min(.6,2*gain)', '2*gain'),
    loweredB6: mutant(indexFor(index, 'B6'), 'Math.max(gain,Math.min(.6,Math.max(1.5*gain,.19)))', '.5*gain'),
  };
  const manifest = JSON.parse(fs.readFileSync(path.join(moon, 'asset-manifest.json'), 'utf8'));
  const bytes = name => new Uint8Array(fs.readFileSync(path.join(moon, name)));
  const engine = await MoonEngine.create({ wasm: bytes('moon_kernel.wasm'),
    dem: bytes(manifest.assets.dem.path), colour: bytes(manifest.assets.colour.path), manifest });
  const output = fs.openSync(values.out, 'wx');
  const phaseToken = new Map();
  try {
    for (const size of values.mutations ? [160] : [160, 540]) {
      for (const fraction of [.01, .04, .08, .15, .314, .5, .75, .85, .99]) {
        for (const waxing of [false, true]) {
          const scene = canonicalScene({ fraction, waxing, size });
          const result = await engine.render(scene, { radial: 8, azimuth: 32, qualityFields: true });
          const { surfaceLinear: linear, surfaceCoverage: coverage } = result;
          const wasm = new Float64Array(engine.e.memory.buffer, engine.e.get_pixels(), size*size*24);
          const material = new Float32Array(size*size*3);
          for (let i = 0; i < coverage.length; i++) {
            for (let k = 0; k < 3; k++) material[3*i+k] = wasm[24*i+6+k];
          }
          const tokens = Object.fromEntries(arms.map(arm => [arm, transforms[arm](material, coverage, linear)]));
          const g0 = metrics(linear, tokens.B0, tokens.B0).gain;
          if (mutants) {
            if (fraction === .08 && !waxing) {
              const gain = metrics(linear, mutants.forcedB2(material, coverage, linear), tokens.B0).gain;
              counters.forcedB2 = { size, fraction, waxing, g0, gain, detected: Math.abs(gain - 1) < 1e-7 && gain > Math.max(g0, .6) };
            }
            const uncapped = metrics(linear, mutants.uncappedB1c(material, coverage, linear), tokens.B0).gain;
            if (!counters.uncappedB1c && uncapped > Math.max(g0, .6) + 1e-7) {
              counters.uncappedB1c = { size, fraction, waxing, g0, gain: uncapped, detected: true };
            }
            const lowered = metrics(linear, mutants.loweredB6(material, coverage, linear), tokens.B0).gain;
            if (!counters.loweredB6 && lowered < g0 - 1e-7) {
              counters.loweredB6 = { size, fraction, waxing, g0, gain: lowered, detected: true };
            }
            if (fraction === .08) {
              if (!waxing) phaseToken.set(fraction, tokens.B0);
              else counters.swappedSense = { size, fraction, detected: !tokenBytes(tokens.B0).equals(tokenBytes(phaseToken.get(fraction))) };
            }
            continue;
          }
          for (const arm of arms) {
            const [rule, tone] = arm.split('-');
            const info = metrics(linear, tokens[arm], tone ? tokens[rule] : tokens.B0);
            const baseGain = tone ? metrics(linear, tokens[rule], tokens.B0).gain : info.gain;
            const protectedToken = cap[rule] !== undefined && g0 >= cap[rule];
            const matchesB0Bytes = tokenBytes(tokens[arm]).equals(tokenBytes(tokens.B0));
            assert(baseGain >= g0 - 1e-7, 'candidate lowered B0');
            if (cap[rule]) {
              assert(baseGain <= Math.max(g0, cap[rule]) + 1e-7, 'candidate exceeded gain bound');
              if (!tone && protectedToken) assert(matchesB0Bytes, 'no-raise branch changed B0 bytes');
            }
            if (tone) assert(info.maxToneDeviation <= 1e-7, 'tone cue changed per-pixel luminance');
            fs.writeSync(output, JSON.stringify({ size, fraction, waxing, arm, quadrature: 256,
              g0, cap: cap[rule], protectedToken, matchesB0Bytes,
              protectedD1: protectedToken ? (matchesB0Bytes ? 'PASS' : 'FAIL') : null, ...info }) + '\n');
          }
        }
      }
    }
  } finally {
    fs.closeSync(output);
  }
  if (mutants) {
    fs.appendFileSync(values.out, JSON.stringify(counters, null, 2) + '\n');
    assert(Object.values(counters).every(control => control?.detected), 'a seeded gain mutant survived');
  }
  console.log(mutants ? 'Detected four gain controls' : 'Wrote 288 gain receipts');
}
main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});

