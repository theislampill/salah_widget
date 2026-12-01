'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const V = require('./r003f_variants.cjs');

const root = path.resolve(__dirname, '../..');
const phases = [0.01, 0.04, 0.08, 0.15, 0.314, 0.5, 0.75, 0.85, 0.99];
const caps = {B1c: 0.6, B4: 0.5, B6: 0.6};
const Y = [0.2126, 0.7152, 0.0722];

function luminance(rgb, i) {
  return Y[0] * rgb[i] + Y[1] * rgb[i + 1] + Y[2] * rgb[i + 2];
}

// Independent §E.1 oracle. Sum by pixel, select B4's lit set separately.
function formula(material, coverage, refined) {
  const yy = Float64Array.from(coverage, (_, p) => luminance(refined, 3 * p));
  const sum = yy.reduce((a, b) => a + b, 0);
  const ceiling = coverage.reduce((a, c, p) => a + 0.020 * luminance(material, 3 * p) * c, 0);
  const g0 = sum ? Math.min(1, ceiling / sum) : 0;
  const sorted = yy.slice().sort();
  const cutoff = sorted[Math.floor(0.995 * (sorted.length - 1))] * 0.25;
  let count = 0, lit = 0;
  yy.forEach((value, p) => {
    if (coverage[p] > 0.5 && value >= cutoff) {
      lit += value / coverage[p];
      count++;
    }
  });
  return {B0: g0, B1c: Math.max(g0, Math.min(0.6, g0 + g0)),
    B4: count ? Math.max(g0, Math.min(0.5, 0.055 * count / lit)) : g0,
    B6: Math.max(g0, Math.min(0.6, Math.max(g0 + g0 / 2, 0.19)))};
}

function compile(code) {
  return Function(code + '\nreturn calendarProxy;')();
}

function bytesEqual(a, b) {
  return Buffer.from(a.buffer, a.byteOffset, a.byteLength).equals(Buffer.from(b.buffer, b.byteOffset, b.byteLength));
}

function verifySurface(actual, base, refined, gain, tone, atCap) {
  if (atCap && !tone) assert.ok(bytesEqual(actual, base), 'at-cap B0 bytes differ');
  const tint = [0.94, 1, 1.10], tintY = luminance(tint, 0);
  let maxError = 0, maxToneLuminanceError = 0;
  for (let i = 0; i < refined.length; i += 3) {
    const lum = gain * luminance(refined, i);
    for (let k = 0; k < 3; k++) {
      const q = refined[i + k] * gain;
      const want = tone ? 0.4 * q + 0.6 * lum * tint[k] / tintY : q;
      maxError = Math.max(maxError, Math.abs(actual[i + k] - want));
    }
    if (tone) maxToneLuminanceError = Math.max(maxToneLuminanceError, Math.abs(luminance(actual, i) - lum));
  }
  assert.ok(maxError <= 6e-8, 'surface violates independent formula: ' + maxError);
  return {maxError, maxToneLuminanceError, bytesEqualB0: bytesEqual(actual, base)};
}

function verifySense(scene, fraction, waxing) {
  const axis = 2 * fraction - 1;
  const transverse = (waxing ? 1 : -1) * Math.sqrt(1 - axis * axis);
  assert.equal(scene.waxing, waxing, 'kernel waxing sense contradicts F-GAIN row');
  assert.ok(Math.abs(scene.sun[0] - axis) < 1e-12 && Math.abs(scene.sun[1] - transverse) < 1e-12 &&
    Math.abs(scene.sun[2]) < 1e-12, 'kernel Sun orientation contradicts F-GAIN row');
}

async function verify({tree = root, sizes: requestedSizes} = {}) {
  const moon = path.join(tree, 'moon'), readMoon = name => fs.readFileSync(path.join(moon, name));
  const units = ['asset-digest', 'surface_v5', 'moon-detail', 'moon-calendar', 'moon-engine', 'moon-quality', 'moon-precision'];
  const source = units.map(unit => readMoon('src/' + unit + '.mjs').toString('utf8')).join('\n');
  const api = Function(source + '\nreturn {MoonEngine,canonicalScene,calendarProxy};')();
  const precision = readMoon('src/moon-precision.mjs').toString('utf8');
  const sizeMatch = precision.match(/return \{size:(\d+),outSize:300,diameter:288,/);
  assert.ok(sizeMatch, 'shipped native canonical scene size anchor');
  const sizes = requestedSizes ?? [160, Number(sizeMatch[1])];
  const manifest = JSON.parse(readMoon('asset-manifest.json'));
  const engine = await api.MoonEngine.create({wasm: readMoon('moon_kernel.wasm'), dem: readMoon(manifest.assets.dem.path),
    colour: readMoon(manifest.assets.colour.path), manifest});
  const sourceCode = V.calendarFunction(source);
  const compiled = {};
  const overlays = {};
  for (const entry of ['index.html', 'offline.html']) {
    const html = fs.readFileSync(path.join(tree, entry), 'utf8');
    overlays[entry] = {};
    for (const id of V.candidates) {
      const arm = V.overlay(html, id);
      const info = V.inspect(arm.html);
      const host = arm.html.slice(info.initialStart, info.initialEnd);
      const intended = V.editCalendar(sourceCode, id);
      assert.ok(host.includes(intended) && info.worker.includes(intended), entry + ' ' + id + ' has drifted calendar copies');
      if (id === 'B0') assert.equal(html, arm.html);
      compiled[id] = compile(intended);
      overlays[entry][id] = {sha256: V.sha(arm.html), workerPin: info.pin};
    }
  }
  const mutants = Object.fromEntries(['B2', 'NOCAP', 'LOWFLOOR'].map(id => [id, compile(V.editCalendar(sourceCode, id))]));
  const rows = [];
  const controls = {baseline: false, B2: false, capRemoved: false, floorBelowBaseline: false, senseSwapped: false};
  for (const size of sizes) {
    for (const f of phases) {
      for (const waxing of [true, false]) {
        const result = await engine.render(api.canonicalScene({fraction: f, waxing, size}),
          {qualityFields: true, rowOwner: [0, size]});
        verifySense(result.scene, f, waxing);
        assert.throws(() => verifySense(result.scene, f, !waxing), /kernel waxing sense/);
        controls.senseSwapped = true;
        const samples = new Float64Array(engine.e.memory.buffer, engine.e.get_pixels(), size * size * 24);
        const material = Float32Array.from({length: size * size * 3}, (_, i) => samples[24 * Math.floor(i / 3) + 6 + i % 3]);
        const {surfaceCoverage: coverage, surfaceLinear: refined} = result;
        const gains = formula(material, Float64Array.from(coverage), refined);
        const input = [material, coverage, refined];
        const base = api.calendarProxy(...input);
        const rules = {};
        for (const id of V.candidates) {
          const [rule, tone] = id.split('+');
          const g = gains[rule], g0 = gains.B0, cap = caps[rule] ?? 1;
          const atCap = g0 >= cap;
          assert.ok(g >= g0 && g <= Math.max(g0, cap));
          rules[id] = {g, atCap, ...verifySurface(compiled[id](...input), base, refined, g, tone, atCap)};
        }
        if (size === 160 && f === 0.99 && waxing) {
          assert.equal(gains.B0.toFixed(3), '0.028');
          controls.baseline = [gains.B1c, gains.B4, gains.B6].every(gain => {
            try { verifySurface(base, base, refined, gain, false, false); return false; } catch { return true; }
          });
        }
        if (f === 0.08) {
          const b2 = mutants.B2(...input);
          controls.B2 ||= bytesEqual(b2, refined) && gains.B0 < caps.B1c;
        }
        const pivot = refined.findIndex(v => v > 0.1);
        const sample = pivot >= 0 ? pivot : refined.findIndex(v => v > 0.001);
        if (sample >= 0) {
          const noCap = mutants.NOCAP(...input)[sample] / refined[sample];
          const lowFloor = mutants.LOWFLOOR(...input)[sample] / refined[sample];
          controls.capRemoved ||= noCap > Math.max(gains.B0, caps.B1c) + 1e-6;
          controls.floorBelowBaseline ||= lowFloor < gains.B0 - 1e-6;
        }
        rows.push({f, waxing, size, kernelScene: {waxing: result.scene.waxing, sun: result.scene.sun}, rules});
      }
    }
  }
  for (const [name, killed] of Object.entries(controls)) assert.ok(killed, 'surviving F-GAIN control: ' + name);
  return {schema: 'r003f-gain/1', sizes, overlays, controls, rows};
}

if (require.main === module) {
  verify().then(result => console.log(JSON.stringify(result, null, 2))).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
// Used only in a separate diagnostic replay. REF and B0 screenshots use the raw entry.
function probeSource() {
  return '(' + function declare(material, coverage, refined) {
    const Y = [0.2126, 0.7152, 0.0722];
    const luminance = LUMINANCE;
    const formula = FORMULA;
    globalThis.__r003fDeclared = formula(material, coverage, refined);
  }.toString().replace('LUMINANCE', luminance.toString()).replace('FORMULA', formula.toString()) +
  ')(material,coverage,refined);';
}

// A diagnostic B0 initial replay measures the intervention that the worker-only
// seed omits. It reads the receiver's actual inputs and leaves its output intact.
function initialProbeSource(calendar) {
  const variants = V.candidates.filter(id => id !== 'B0').map(id =>
    `${JSON.stringify(id)}:(${V.editCalendar(calendar, id)})`).join(',');
  return '(' + function declareInitial(material, coverage, refined, baseline, identity, recipes) {
    const Y = [0.2126, 0.7152, 0.0722];
    const luminance = LUMINANCE;
    const formula = FORMULA;
    const gains = formula(material, coverage, refined);
    const interventions = {};
    for (const [arm, render] of Object.entries(recipes)) {
      const output = render(material, coverage, refined);
      const bytesEqualB0 = output.every((value, i) => Object.is(value, baseline[i]));
      interventions[arm] = {g0: gains.B0, g: gains[arm.split('+')[0]], bytesEqualB0};
    }
    console.info('r003f-initial:' + JSON.stringify({identity, interventions}));
  }.toString().replace('LUMINANCE', luminance.toString()).replace('FORMULA', formula.toString()) +
    `)(material,coverage,linear,calendarLinear,result.physicalIdentity,{${variants}});`;
}

module.exports = {verify, formula, probeSource, initialProbeSource};
