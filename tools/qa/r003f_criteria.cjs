'use strict';

const M = require('./r003f_metrics.cjs');
const weights = [0.2126, 0.7152, 0.0722];

function encode(linear) {
  const v = Math.max(0, Math.min(1, linear));
  return Math.round(255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055));
}

function prepare(baseline, reference, geometry, offset, gain0) {
  if (baseline.width !== reference.width || baseline.height !== reference.height) {
    throw new Error('B0 and REF dimensions differ');
  }
  if (!(gain0 >= 0 && gain0 < 1)) throw new Error('E(g) requires a declared B0 gain below 1');
  const radius = M.radiusMap(reference, geometry);
  const refY = M.Yplane(reference);
  const baseY = M.Yplane(baseline);
  const {lit, dark, p95} = M.masks(reference, geometry, offset);
  const interior = [], disc = [], band = [], darkSide = [];
  const surface = new Float64Array(reference.data.length);
  const foreground = new Float64Array(reference.data.length);
  for (let p = 0; p < radius.length; p++) {
    if (radius[p] >= 0.985) continue;
    interior.push(p);
    const y = refY[p] - offset;
    if (y <= 0.05 * p95) darkSide.push(p);
    if (radius[p] < 0.9) {
      disc.push(p);
      if (y > 0.05 * p95 && y < 0.5 * p95) band.push(p);
    }
    for (let k = 0; k < 3; k++) {
      const i = 4 * p + k;
      const ref = M.DEC[reference.data[i]];
      surface[i] = (ref - M.DEC[baseline.data[i]]) / (1 - gain0);
      foreground[i] = ref - surface[i];
    }
  }
  return {baseline, reference, gain0, geometry, offset, lit, dark, band, disc, interior, darkSide,
    radius, refY, baseY, surface, foreground};
}

function expected(model, gain) {
  if (!(gain >= 0 && gain <= 1)) throw new Error('invalid declared gain');
  const data = Buffer.from(model.baseline.data);
  for (const p of model.interior) {
    for (let k = 0; k < 3; k++) {
      const i = 4 * p + k;
      data[i] = encode(model.foreground[i] + gain * model.surface[i]);
    }
  }
  return {...model.baseline, data};
}

function fit(x, y, indices) {
  if (indices.length < 2) return null;
  const x0 = x[indices[0]], y0 = y[indices[0]];
  const mx = x0 + M.mean(indices.map(p => x[p] - x0));
  const my = y0 + M.mean(indices.map(p => y[p] - y0));
  let xx = 0, yy = 0, xy = 0;
  for (const p of indices) {
    const a = x[p] - mx, b = y[p] - my;
    xx += a * a;
    yy += b * b;
    xy += a * b;
  }
  if (!(xx > 0)) return null;
  const slope = xy / xx;
  const rms = Math.sqrt(M.mean(indices.map(p => ((y[p] - my) - slope * (x[p] - mx)) ** 2)));
  return {slope, rms, r: yy > 0 ? xy / Math.sqrt(xx * yy) : null};
}

function evaluate(model, capture, gain) {
  if (capture.width !== model.reference.width || capture.height !== model.reference.height) {
    throw new Error('candidate and REF dimensions differ');
  }
  const {refY, baseY, lit, dark, band} = model;
  const y = M.Yplane(capture), e = M.Yplane(expected(model, gain));
  const r = fit(refY, y, lit)?.r ?? null;
  const expectedR = fit(refY, e, lit)?.r ?? null;
  const slope = fit(e, y, lit)?.slope ?? null;
  const darkApplies = dark.length > 20;
  const darkR = darkApplies ? fit(refY, y, dark)?.r ?? null : null;
  const baselineR = darkApplies ? fit(refY, baseY, dark)?.r ?? null : null;
  const terrainPass = expectedR == null ? null : r != null && r >= expectedR - 0.003;
  const slopePass = slope == null ? null : Math.abs(slope - 1) <= 0.03;
  const darkPass = baselineR == null ? null : darkR != null && darkR >= baselineR - 0.05;
  const required = [terrainPass, slopePass, ...(darkApplies ? [darkPass] : [])];

  const contrast = lit.length && dark.length ? M.median(lit.map(p => refY[p])) - M.median(dark.map(p => refY[p])) : null;
  const residualFor = values => {
    const f = fit(refY, values, band);
    return f && f.slope > 0 && contrast > 0 ? f.rms / (f.slope * contrast) : null;
  };
  const residual = residualFor(y), expectedResidual = residualFor(e);
  return {
    inv4c: {r, expectedR, slope, darkR, baselineR, terrainPass, slopePass, darkPass,
      pass: required.includes(false) ? false : required.every(v => v === true) ? true : null},
    inv5c: {residual, expectedResidual, samples: band.length,
      pass: residual == null || expectedResidual == null ? null : residual <= expectedResidual + 0.003}
  };
}

// Seeded defects act in linear light and are re-encoded to 8 bits. No defects enter the served source.
function mutate(model, capture, kind, {floorQuantile = 0.25} = {}) {
  const {width, height} = capture;
  const data = Buffer.from(capture.data);
  const {foreground, interior, lit, dark, darkSide, disc, radius} = model;
  const linear = i => M.DEC[capture.data[i]];
  const y = M.Yplane(capture);
  const write = (p, channels) => channels.forEach((v, k) => { data[4 * p + k] = encode(v); });
  const rgb = (p, fn) => weights.map((_, k) => fn(4 * p + k));
  const surface = p => rgb(p, i => linear(i) - foreground[i]);
  const surfaceY = p => surface(p).reduce((sum, value, k) => sum + weights[k] * value, 0);

  switch (kind) {
    case 'floor': {
      const floor = M.pct(lit.map(p => y[p]), floorQuantile);
      for (const p of interior) {
        if (y[p] < floor) write(p, rgb(p, i => y[p] > 0 ? linear(i) * floor / y[p] : floor));
      }
      break;
    }
    case 'blur': {
      const taps = [-3, -2, -1, 0, 1, 2, 3].map(d => [d, Math.exp(-d * d / 2)]);
      const horizontal = new Float64Array(data.length);
      const scan = (p, vertical, read) => {
        let total = 0;
        const channels = [0, 0, 0];
        for (const [d, weight] of taps) {
          const x = p % width + (vertical ? 0 : d);
          const yy = Math.floor(p / width) + (vertical ? d : 0);
          const q = yy * width + x;
          if (x < 0 || x >= width || yy < 0 || yy >= height || radius[q] >= 0.985) continue;
          total += weight;
          for (let k = 0; k < 3; k++) channels[k] += weight * read(4 * q + k);
        }
        return channels.map(v => v / total);
      };
      for (const p of interior) horizontal.set(scan(p, false, linear), 4 * p);
      for (const p of interior) write(p, scan(p, true, i => horizontal[i]));
      break;
    }
    case 'compression': {
      const means = weights.map((_, k) => M.mean(disc.map(p => surface(p)[k])));
      for (const p of interior) write(p, surface(p).map((v, k) => foreground[4 * p + k] + means[k] + 0.8 * (v - means[k])));
      break;
    }
    case 'earthshine': {
      const medians = weights.map((_, k) => M.median(dark.map(p => linear(4 * p + k))));
      for (const p of darkSide) write(p, medians);
      break;
    }
    case 'gamma': {
      const median = M.median(lit.map(surfaceY));
      for (const p of interior) {
        const value = surfaceY(p);
        if (!(value > 0 && median > 0)) continue;
        const scale = median * (value / median) ** 0.7 / value;
        write(p, surface(p).map((v, k) => foreground[4 * p + k] + scale * v));
      }
      break;
    }
    case 'translation':
      for (let p = 0; p < radius.length; p++) {
        if (radius[p] < 1.12 && p % width > 0) write(p, rgb(p - 1, linear));
      }
      break;
    default:
      throw new Error('unknown R003F seeded defect');
  }
  return {...capture, data};
}

module.exports = {prepare, expected, evaluate, mutate};
