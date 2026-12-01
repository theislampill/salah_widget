import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { encodeFractional, TABLE_SHA256, VARIANTS } from './r003d_dither.mjs';
import { generateRanks, rankBytes } from './r003d_void_cluster.mjs';
import { RANKS } from './r003d_void_cluster_table.mjs';

const side = 64;
const geometry = {width: side, height: side};
const field = u => new Float64Array(side * side * 3).fill(u);
const mean = rgba => {
  let total = 0;
  for (let i = 0; i < rgba.length; i += 4) total += rgba[i];
  return total / (rgba.length / 4);
};
const encode = (u, variant, frameIndex = 0) => encodeFractional(u, {...geometry, variant, frameIndex});

test('Ulichney 64-square ranks regenerate; every rank occurs exactly once', () => {
  const ranks = generateRanks();
  assert.equal(TABLE_SHA256, '5f92efd5028da836fb32367c57f46fc68faf951974d39f614e53fab20ef1da86');
  assert.deepEqual([...ranks], RANKS);
  assert.deepEqual([...new Set(ranks)].sort((a,b) => a-b), Array.from({length: 4096}, (_, i) => i));
  assert.equal(createHash('sha256').update(rankBytes(ranks)).digest('hex'), TABLE_SHA256);
});

test('candidate rounding, clean mask, and exact endpoints', () => {
  const u = Float64Array.from({length: 3 * side * side}, (_, i) => [0,.23,.5,1.5,64.1,127.25,253.9,254.5,254.77,255,32.75][i % 11]);
  const source = u.slice();
  const cleanMask = Uint8Array.from({length: side*side}, (_, i) => i%7 === 0 ? 255 : 0);
  const base = encode(u,'E0');
  for (const variant of Object.keys(VARIANTS)) {
    const result = encodeFractional(u, {...geometry,variant,cleanMask});
    for (let p = 0; p < cleanMask.length; p++) {
      for (let c = 0; c < 3; c++) {
        const v = u[3*p+c], actual = result[4*p+c];
        if (cleanMask[p] || v <= .5 || v >= 254.5) assert.equal(actual, base[4*p+c]);
        if (variant === 'E1' || variant === 'E2') assert.ok(Math.abs(actual-base[4*p+c]) <= 1);
      }
      assert.equal(result[4*p+3],255);
    }
  }
  assert.deepEqual(u, source);
  for (const v of ['E1','E2']) assert.deepEqual(encode(u,v),encode(u,v,503));
  assert.notDeepEqual(encode(u,'N1'),encode(u,'N1',1));
  const noisy = encode(field(16),'N2');
  assert.ok(noisy.some((v,i) => i%4 !== 3 && Math.abs(v-16) === 2));
});

test('phase sweep measures error against continuous u separately from rounded E0', t => {
  for (const variant of ['E1','E2']) {
    let worstFractional = 0, worstE0 = 0;
    const phases = [...Array.from({length:129},(_,k) => k/128),.001,.124999,.1729,.314159,.500001,.9999];
    for (const phase of phases) {
      const v = 100 + phase, u = field(v), measured = mean(encode(u,variant));
      worstFractional = Math.max(worstFractional,Math.abs(measured-v));
      worstE0 = Math.max(worstE0,Math.abs(measured-Math.floor(v+.5)));
    }
    assert.ok(worstFractional <= .02);
    assert.ok(worstE0 >= .49);
    t.diagnostic(JSON.stringify({control:'flat-mean',variant,phaseCount:phases.length,worstFractional,worstE0}));
  }
});

test('invalid shapes, non-finite values, modes, frames and masks are rejected', () => {
  const opts = {width:1,height:1}, u = [2,2,2];
  for (const extra of [{width:0},{height:1.1},{width:Number.MAX_SAFE_INTEGER},{variant:'constructor'},{variant:'unknown'},
    {frameIndex:-1},{frameIndex:1.1},{frameIndex:Infinity},{cleanMask:[1,0]},{cleanMask:[NaN]},{cleanMask:[2]}]) {
    assert.throws(() => encodeFractional(u,{...opts,...extra}));
  }
  for (const bad of [[0,1],[255.1,0,0],[-.1,0,0],[0,0,NaN],['2',2,2],new BigInt64Array(3),new DataView(new ArrayBuffer(24))]) {
    assert.throws(() => encodeFractional(bad,opts));
  }
  assert.deepEqual(encodeFractional(new Float32Array(u),{...opts,cleanMask:[true]}),Uint8ClampedArray.of(2,2,2,255));
});

// Probe both sides of each site-specific quantizer boundary with exactly
// representable binary fractions. Every E2 rank, including orientation and
// absolute origin, affects the observed result. A histogram alone misses this.
const BAYER_ORACLE = [
   0,32, 8,40, 2,34,10,42, 48,16,56,24,50,18,58,26,
  12,44, 4,36,14,46, 6,38, 60,28,52,20,62,30,54,22,
   3,35,11,43, 1,33, 9,41, 51,19,59,27,49,17,57,25,
  15,47, 7,39,13,45, 5,37, 63,31,55,23,61,29,53,21,
];
function checkPlacement(implementation,variant) {
  const ranks = variant === 'E2' ? RANKS : BAYER_ORACLE;
  const n = Math.sqrt(ranks.length);
  // Straddles two seams on each axis; width is deliberately not a multiple.
  const width = n+3, height = n+5;
  for (const epsilon of [0, -(2**-18)]) {
    const u = Float64Array.from({length:width*height*3},(_,i) => {
      const p = Math.floor(i/3);
      const x = p%width, y = Math.floor(p/width);
      return 100-ranks[(y%n)*n+x%n]/ranks.length+epsilon;
    });
    const bytes = implementation(u,{width,height,variant});
    for (let p = 0; p < width*height; p++) {
      for (let c = 0; c < 3; c++) assert.equal(bytes[4*p+c],epsilon ? 99 : 100);
    }
  }
}

test('each code transition independently fixes Bayer and blue tile rank, origin, and canvas coordinate', () => {
  checkPlacement(encodeFractional,'E1');
  checkPlacement(encodeFractional,'E2');
});

const moduleURL = new URL('./r003d_dither.mjs',import.meta.url);
const tableURL = new URL('./r003d_void_cluster_table.mjs',import.meta.url).href;
async function mutated(find,replace) {
  const original = (await readFile(moduleURL,'utf8')).replaceAll('./r003d_void_cluster_table.mjs',tableURL);
  const changed = original.replace(find,replace);
  assert.notEqual(changed,original);
  const module = await import('data:text/javascript;base64,'+Buffer.from(changed).toString('base64'));
  return module.encodeFractional;
}

test('seeded behavioral mutants expose guard loss, shifted/repeated tile, time dependence and excess amplitude', async () => {
  const guardless = await mutated('value <= .5 || value >= 254.5 ? 0 : d','d');
  const black = field(.25);
  assert.equal(mean(encode(black,'E2')),0);
  assert.equal(mean(guardless(black,{...geometry,variant:'E2'})),.25);
  for (const rhs of ['((x+1) & 63)', '(x & 7)']) {
    const wrongTile = await mutated('E2: (x,y) => RANKS[(y & 63)*64 + (x & 63)]',
      'E2: (x,y) => RANKS[(y & 63)*64 + '+rhs+']');
    assert.throws(() => checkPlacement(wrongTile,'E2'),assert.AssertionError);
  }
  const timeSeeded = await mutated('E2: (x,y) => RANKS[(y & 63)*64 + (x & 63)]',
    'E2: (x,y,f) => RANKS[(y & 63)*64 + ((x+f) & 63)]');
  const gray = field(120.5);
  assert.notDeepEqual(timeSeeded(gray,{...geometry,variant:'E2'}),timeSeeded(gray,{...geometry,variant:'E2',frameIndex:1}));
  const excessive = await mutated('RANKS[(y & 63)*64 + (x & 63)]/4096 - .5',
    '4*(RANKS[(y & 63)*64 + (x & 63)]/4096 - .5)');
  const bytes = excessive(field(120),{...geometry,variant:'E2'});
  assert.ok(bytes.some((v,i) => i%4 !== 3 && Math.abs(v-120) > 1));
  const staticN1 = await mutated("const offset = OFFSETS[variant];","const offset = OFFSETS[variant === 'N1' ? 'E2' : variant];");
  assert.deepEqual(staticN1(gray,{...geometry,variant:'N1'}),staticN1(gray,{...geometry,variant:'N1',frameIndex:1}));
  // Corrupt a table while preserving its permutation and histogram.
  const swapped = [...RANKS];
  [swapped[0],swapped[1]] = [swapped[1],swapped[0]];
  assert.notEqual(createHash('sha256').update(rankBytes(swapped)).digest('hex'),TABLE_SHA256);
});

function lowFrequencyPower(ranks,threshold) {
  // Direct complex DFT (independent of the metrics FFT); average per-pixel
  // power at non-DC integer Fourier modes within a 5/64 cycles/pixel disk.
  let total = 0, modes = 0;
  for (let ky = -5; ky <= 5; ky++) {
    for (let kx = -5; kx <= 5; kx++) {
      const k2 = kx*kx+ky*ky;
      if (k2 === 0 || k2 > 25) continue;
      let re = 0, im = 0;
      for (let p = 0; p < ranks.length; p++) {
        if (ranks[p] >= threshold) continue;
        const phase = 2*Math.PI*(kx*(p%64) + ky*Math.floor(p/64))/64;
        re += Math.cos(phase);
        im += Math.sin(phase);
      }
      total += re*re+im*im;
      modes++;
    }
  }
  return total/(modes*ranks.length);
}

test('dark, middle and light E2 rank cuts suppress low-band power versus seeded shuffled equal counts', t => {
  const white = [...RANKS];
  let state = 0x4dc1f635;
  for (let i = white.length-1; i > 0; i--) {
    state = (Math.imul(state,1664525)+1013904223) >>> 0;
    const j = Math.floor(state/2**32*(i+1));
    [white[i],white[j]] = [white[j],white[i]];
  }
  for (const threshold of [512,1024,2048,3072,3584]) {
    const bluePower = lowFrequencyPower(RANKS,threshold), whitePower = lowFrequencyPower(white,threshold);
    assert.ok(bluePower < whitePower);
    t.diagnostic(JSON.stringify({control:'low-band-power',threshold,bluePower,whitePower}));
  }
});
