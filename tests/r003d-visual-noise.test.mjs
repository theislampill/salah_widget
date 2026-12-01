import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as instrument from '../tools/qa/r003d_visual_noise.mjs';

const { bytesToXYZ, meanStimulus, responseMap, scoreResponse, evaluate } = instrument;
const methods = ['A', 'B'];
const rgbMatrix = [[.4124,.3576,.1805], [.2126,.7152,.0722], [.0193,.1192,.9505]];
const opponentA = [[.2787336,.7218031,-.1065520], [-.4487736,.2898056,.0771569], [.0859513,-.5899859,.5011089]];
const illuminantE = [[1.0503,.0271,-.0233], [.0391,.973,-.00927], [-.00241,.00266,.918]];
const times = (matrix, v) => matrix.map(row => row.reduce((s, a, c) => s + a * v[c], 0));
const display = n => .1 + 119.9 * (n / 255 <= .04045 ? n / 255 / 12.92 : ((n / 255 + .055) / 1.055) ** 2.4);
const byte = v => Math.max(0, Math.min(255, Math.floor(v + .5)));
const family = amplitude => ({kind:'uniform', amplitude});

function near(actual, expected, tolerance, label = 'numerical oracle') {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    `${label}: observed ${actual}, expected ${expected} ± ${tolerance}`);
}

function vectorNear(actual, expected, tolerance, label) {
  assert.equal(actual.length, expected.length);
  expected.forEach((n, i) => near(actual[i], n, tolerance, label));
}

function pixels(w, h, pixel) {
  const result = new Float64Array(w * h * 3);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) result.set(pixel(x,y), 3 * (w*y+x));
  }
  return result;
}

function rng(seed) {
  let state = seed >>> 0;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    return (state >>> 0) / 2 ** 32;
  };
}

function rendered(width, height, code, amplitude, seed) {
  const random = rng(seed);
  return Uint8Array.from(pixels(width, height, () => {
    const n = byte(code + (2 * random() - 1) * amplitude);
    return [n,n,n];
  }));
}

test('independent display XYZ vectors include black pedestal, white, primaries and EOTF break', () => {
  for (const codes of [[0,0,0], [255,255,255], [255,0,0], [0,255,0], [0,0,255], [10,11,127]]) {
    vectorNear(bytesToXYZ(codes), times(rgbMatrix, codes.map(display)), 1e-12);
  }
  vectorNear(bytesToXYZ([0,0,0]), [.09505,.1,.1089], 1e-12);
  vectorNear(bytesToXYZ([255,255,255]), [114.06,120,130.68], 1e-12);
});

test('four explicit noise-free ramps score exactly zero only for their declared clean quantizer', () => {
  const width = 45, height = 41;
  const ramps = [
    (x,y) => Array(3).fill(40 + .37*x + .19*y),
    (x,y) => [210 - .66*x, 90 + .31*y, 13 + .72*x],
    (x,y) => [83 + .49*x, 103 + .28*x, 181 - .11*x],
    (x,y) => [.02 + .021*x + .007*y, 254.99 - .019*y, 127.5 + .125*(x-y)],
  ];
  for (const ramp of ramps) {
    const sourceCodes = pixels(width,height,ramp);
    for (const quantizer of ['round','floor']) {
      const rgb = Uint8Array.from(sourceCodes, quantizer === 'round' ? byte : Math.floor);
      const clean = {kind:'clean', quantizer};
      for (const amendment of methods) {
        const result = evaluate({width,height,sourceCodes,rgb,amendment,family:clean});
        assert.equal(result.score, 0);
        assert.ok(result.response.data.every(v => v === 0));
        assert.deepEqual([result.x,result.y,result.windows], [0,0,12]);
      }
      rgb[rgb.length-1] ^= 1;
      assert.throws(() => evaluate({width,height,sourceCodes,rgb,amendment:'A',family:clean}));
    }
  }
});

// For integer amplitude and quarter-code inputs every outcome has a preimage
// composed of these exact quarter-code cells. Midpoints avoid tie conventions.
function mass(code, amplitude) {
  const bins = new Map();
  for (let i = 0; i < 8 * amplitude; i++) {
    const n = byte(code - amplitude + (i+.5)/4);
    bins.set(n, (bins.get(n) ?? 0) + 1 / (8*amplitude));
  }
  return bins;
}

test('enumerated byte masses and variance agree at integer, quarter and half phase; decode each outcome', () => {
  const explicitMasses = [[.25,.5,.25], [.125,.5,.375], [.5,.5]];
  for (const [j,phase] of [0,.25,.5].entries()) {
    const code = 128+phase;
    for (const a of [1,2,4,8]) {
      const bins = mass(code,a);
      if (a === 1) assert.deepEqual([...bins.values()], explicitMasses[j]);
      let mean = 0, variance = 0, light = 0;
      for (const [n,p] of bins) {
        mean += p*n;
        variance += p*(n-code)**2;
        light += p*display(n);
      }
      assert.equal(mean,code);
      near(variance, a*a/3 + 1/6 - phase*phase, 1e-13);
      vectorNear(meanStimulus([code,code,code], family(a)), times(rgbMatrix,[light,light,light]), 2e-13);
      assert.ok(light > display(mean));
    }
  }
});

test('uniform means integrate clipped tails and guard each endpoint channel inclusively', () => {
  const values = [.25,.5,.75,1,254,254.25,254.5,254.75,255];
  for (const code of values) {
    const bins = code <= .5 || code >= 254.5 ? new Map([[byte(code),1]]) : mass(code,4);
    const expected = [...bins].reduce((v,[n,p]) => v+p*display(n),0);
    vectorNear(meanStimulus([code,code,code],family(4)), times(rgbMatrix,Array(3).fill(expected)), 2e-13);
  }
  // A finite amplitude can be tiny beside the source code, or exceed half MAX_VALUE.
  const half = (display(128)+display(129))/2;
  vectorNear(meanStimulus([128.5,128.5,128.5],family(1e-18)), times(rgbMatrix,Array(3).fill(half)), 2e-13);
  const extremes = (display(0)+display(255))/2;
  vectorNear(meanStimulus([128,128,128],family(Number.MAX_VALUE)), times(rgbMatrix,Array(3).fill(extremes)), 2e-13);
});

test('half-code uniform dither introduces zero integer-phase texture and positive quarter/half-phase texture', () => {
  for (const phase of [0,.25,.5]) {
    const width = 40, height = 40, code = 128+phase;
    const sourceCodes = new Float64Array(width*height*3).fill(code);
    const rgb = rendered(width,height,code,.5,0x9342da);
    for (const amendment of methods) {
      const result = evaluate({width,height,sourceCodes,rgb,family:family(.5),amendment});
      if (phase === 0) assert.equal(result.score,0);
      else assert.ok(result.score > 0);
    }
  }
});

test('8x8 and 64x64 tile means enumerate every cyclic translation, including rare offsets and guard', () => {
  for (const size of [8,64]) {
    const offsets = Array.from({length:size*size}, (_,i) => (i%11-5)/3);
    offsets[offsets.length-1] = 17;
    const tile = {kind:'tile',width:size,height:size,offsets};
    const codes = [129.25,.5,254.5];
    const mean = codes.map(code => offsets.reduce((sum,d) =>
      sum+display(byte(code + (code <= .5 || code >= 254.5 ? 0 : d))),0) / offsets.length);
    vectorNear(meanStimulus(codes,tile), times(rgbMatrix,mean), 2e-11);
    const width = 40, height = 40;
    const sourceCodes = pixels(width,height,() => codes);
    const rgb = Uint8Array.from(pixels(width,height,(x,y) =>
      [byte(codes[0]+offsets[(y%size)*size+x%size]),1,255]));
    for (const amendment of methods) {
      assert.ok(evaluate({width,height,sourceCodes,rgb,family:tile,amendment}).score > 0);
    }
  }
});

const amplitudes = [1,2,4,8];
const heldOutSeeds = [0x5eb19d37,0x7ca4106b,0xd2603f85];

test('tile support in one quantizer bin reproduces its exact display stimulus', () => {
  const source = [48,119,212];
  const offsets = Array.from({length:64}, (_,i) => -.49 + i*.98/63);
  assert.deepEqual(meanStimulus(source,{kind:'tile',width:8,height:8,offsets}), bytesToXYZ(source));
});

test('paired held-out iid controls increase strictly and median ratios follow local-linear RMS', t => {
  const width = 48, height = 44;
  for (const amendment of methods) {
    for (const phase of [0,.25,.5]) {
      const code = 128+phase;
      const sourceCodes = new Float64Array(width*height*3).fill(code);
      const ratios = heldOutSeeds.map(seed => {
        const scores = amplitudes.map(a => evaluate({width,height,sourceCodes,
          rgb:rendered(width,height,code,a,seed),family:family(a),amendment}).score);
        assert.ok(scores.slice(1).every((s,i) => s > scores[i]));
        return scores.map(s => s/scores[1]);
      });
      const medians = amplitudes.map((a,i) => ratios.map(row => row[i]).sort((x,y) => x-y)[1]);
      const variance = a => a*a/3 + 1/6 - phase*phase;
      const theory = amplitudes.map(a => Math.sqrt(variance(a)/variance(2)));
      if (phase === 0) vectorNear(theory,[.577350269,1,1.914854216,3.785938897],1e-9);
      medians.forEach((r,i) => near(r,theory[i],.15*theory[i], 'held-out maximum-window ratio'));
      t.diagnostic(`${amendment} phase ${phase} median ratios ${medians.map(r => r.toFixed(6)).join(' ')}`);
    }
  }
});

function oracleLab(xyz) {
  const f = xyz.map((n,i) => {
    const t = n/[114.06,120,130.68][i];
    return t > 216/24389 ? Math.cbrt(t) : (24389*t/27+16)/116;
  });
  return [116*f[1]-16,500*(f[0]-f[1]),200*(f[1]-f[2])];
}

// Solve the colour system via pivoted elimination, independently of the implementation.
function solve(matrix, b) {
  const rows = matrix.map((row,i) => [...row,b[i]]);
  for (let j = 0; j < 3; j++) {
    let pivot = j;
    for (let i = j+1; i < 3; i++) if (Math.abs(rows[i][j]) > Math.abs(rows[pivot][j])) pivot = i;
    [rows[j],rows[pivot]] = [rows[pivot],rows[j]];
    rows[j] = rows[j].map(v => v/rows[j][j]);
    for (let i = 0; i < 3; i++) {
      if (i !== j) rows[i] = rows[i].map((v,k) => v-rows[i][j]*rows[j][k]);
    }
  }
  return rows.map(row => row[3]);
}

function transfer(method,c,f) {
  if (method === 'B') {
    if (f === 0) return 0;
    return [75/102.16*f**.8*Math.exp(-.2*f),
      (109.1413*Math.exp(-.0004*f**3.4244)+93.5971*Math.exp(-.0037*f**2.1677))/202.7384,
      Math.exp(-.1039*f**1.6487)][c];
  }
  const pairs = [
    [[.0283,.921],[.133,.105],[4.336,-.108]],
    [[.0392,.531],[.494,.330]],
    [[.0536,.488],[.386,.371]],
  ][c];
  return pairs.reduce((s,[spread,w]) => s+w*Math.exp(-((Math.PI*spread*f)**2)),0)
    / pairs.reduce((s,[,w]) => s+w,0);
}

// Brute-force complex 2-D forward and inverse sums. No production FFT or Lab utilities.
function directPlane(w,h,plane,method,c) {
  const W = 2*w, H = 2*h;
  const freq = [];
  for (let l = 0; l < H; l++) for (let k = 0; k < W; k++) {
    let re = 0, im = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const v = plane[Math.min(y,H-1-y)*w+Math.min(x,W-1-x)];
      const phase = 2*Math.PI*(k*x/W+l*y/H);
      re += v*Math.cos(phase);
      im -= v*Math.sin(phase);
    }
    const f = 39.58*Math.hypot(Math.min(k,W-k)/W,Math.min(l,H-l)/H);
    const gain = transfer(method,c,f)/(W*H);
    freq.push([re*gain,im*gain,k,l]);
  }
  return plane.map((_,i) => freq.reduce((s,[re,im,k,l]) => {
    const phase = 2*Math.PI*(k*(i%w)/W + l*Math.floor(i/w)/H);
    return s+re*Math.cos(phase)-im*Math.sin(phase);
  },0));
}

function referenceFields(w,h,values,method) {
  const vectors = Array.from({length:w*h}, (_,i) => {
    const xyz = Array.from(values.slice(3*i,3*i+3));
    if (method === 'A') return times(opponentA,xyz);
    const [x,y,z] = times(illuminantE,xyz);
    return [y,x-y,.4*(y-z)];
  });
  const planes = [0,1,2].map(c => directPlane(w,h,vectors.map(v => v[c]),method,c));
  return vectors.map((_,i) => {
    const [a,b,c] = planes.map(p => p[i]);
    return method === 'A' ? solve(opponentA,[a,b,c]) : solve(illuminantE,[a+b,a,a-c/.4]);
  });
}

test('non-power-of-two 5x3 field matches mirrored direct 2-D DFT through both colour pipelines', () => {
  const width = 5, height = 3;
  const xyz = pixels(width,height,(x,y) => [18*Math.sin(x*y+1)-6,4+x*y,2-10*Math.cos(x+.7*y)]);
  const meanXYZ = pixels(width,height,(x,y) => [1+x-2*y,8+Math.sin(x-y),.6+y]);
  for (const amendment of methods) {
    const actual = responseMap({width,height,xyz,meanXYZ,amendment});
    let expected;
    if (amendment === 'A') {
      const img = referenceFields(width,height,xyz,'A');
      const mu = referenceFields(width,height,meanXYZ,'A');
      expected = img.flatMap((v,i) => oracleLab(v).map((n,c) => n-oracleLab(mu[i])[c]));
    } else {
      const r = referenceFields(width,height,xyz.map((n,i) => n-meanXYZ[i]),'B');
      expected = r.flatMap((v,i) => {
        const mu = Array.from(meanXYZ.slice(3*i,3*i+3));
        return oracleLab(mu.map((n,c) => n+v[c])).map((n,c) => n-oracleLab(mu)[c]);
      });
    }
    vectorNear(actual.data,expected,2e-9,'direct DFT with signed Lab branch');
  }
});

function cosineOracle(api) {
  const width = 19, height = 19, k = 9, l = 6;
  const mu = [32,30,29], contrast = solve(opponentA,[2,0,0]);
  const basis = (k,x) => Math.cos(Math.PI*k*(x+.5)/width);
  // Both oblique modes have the same radial frequency. Their sum has spatial
  // rank two and the radial transfer must apply the predicted gain to both.
  const mode = (x,y) => basis(k,x)*basis(l,y) + .5*basis(l,x)*basis(k,y);
  const meanXYZ = pixels(width,height,() => mu);
  const xyz = pixels(width,height,(x,y) => mu.map((v,c) => v+contrast[c]*mode(x,y)));
  const gain = transfer('A',0,39.58*Math.hypot(k/(2*width),l/(2*height)));
  const expected = pixels(width,height,(x,y) => {
    const filtered = mu.map((v,c) => v+contrast[c]*gain*mode(x,y));
    return oracleLab(filtered).map((n,c) => n-oracleLab(mu)[c]);
  });
  vectorNear(api.responseMap({width,height,xyz,meanXYZ,amendment:'A'}).data,
    expected,1e-9,'A radial oblique cosine gain');
}

function chromaWeightOracle(api) {
  const data = pixels(40,40,(x,y) => [4,100 + ((x+y)%2 ? -3 : 3),8]);
  near(api.scoreResponse({width:40,height:40,amendment:'B',data}).score,
    .338*3,1e-12,'B amplitude-weighted chroma RMS');
}

test('numerical controls kill executed A spread and B amplitude-weight mutants', async t => {
  const source = await readFile(new URL('../tools/qa/r003d_visual_noise.mjs', import.meta.url),'utf8');
  for (const [original,altered,oracle,label] of [
    ['0.0283','0.0566',cosineOracle,'A radial oblique cosine gain'],
    ['0.338','1.000',chromaWeightOracle,'B amplitude-weighted chroma RMS'],
  ]) {
    oracle(instrument);
    const mutated = source.replace(original,altered);
    assert.notEqual(mutated,source);
    const mutant = await import('data:text/javascript;base64,'+Buffer.from(mutated).toString('base64'));
    assert.throws(() => oracle(mutant), error => {
      assert.equal(error.code,'ERR_ASSERTION');
      assert.ok(error.message.startsWith(label));
      t.diagnostic('Killed mutant: '+error.message);
      return true;
    });
  }
});

test('B removes DC from all three opponents, including a constant chromatic residual', () => {
  const width = 11, height = 7;
  const xyz = pixels(width,height,() => [35,12,85]);
  const meanXYZ = pixels(width,height,() => [15,25,30]);
  const result = responseMap({width,height,xyz,meanXYZ,amendment:'B'});
  vectorNear(result.data,new Float64Array(xyz.length),1e-10);
});

test('full-canvas local patch maximum survives ROI restriction; coordinates and window counts are absolute', () => {
  const width = 83, height = 77, random = rng(0x58a36b9);
  const meanXYZ = pixels(width,height,() => [30,30,32]);
  const xyz = pixels(width,height,(x,y) => {
    const n = x >= 24 && x < 57 && y >= 20 && y < 51 ? 8*(random()-.5) : 0;
    return [30+n,30+n,32+n];
  });
  for (const amendment of methods) {
    const response = responseMap({width,height,xyz,meanXYZ,amendment});
    const whole = scoreResponse(response);
    assert.ok(whole.x > 0 && whole.x < width-40 && whole.y > 0 && whole.y < height-40);
    assert.equal(whole.windows,(width-39)*(height-39));
    const one = scoreResponse(response,{x:whole.x,y:whole.y,width:40,height:40});
    assert.deepEqual(one,{...whole,windows:1});
    // Independent two-pass population moments at the winning window.
    const variance = [0,1,2].map(c => {
      const samples = [];
      for (let j = 0; j < 40; j++) for (let i = 0; i < 40; i++) {
        samples.push(response.data[3*((whole.y+j)*width+whole.x+i)+c]);
      }
      const mean = samples.reduce((s,v) => s+v,0)/1600;
      return samples.reduce((s,v) => s+(v-mean)**2,0)/1600;
    });
    const [l,a,b] = variance;
    near(whole.score,amendment === 'A' ? Math.sqrt(l+a+b) : Math.sqrt(l+.338**2*a+.395**2*b),1e-12);
    const sub = scoreResponse(response,{x:whole.x-1,y:whole.y-1,width:42,height:42});
    assert.deepEqual(sub,{...whole,windows:9});
    for (const region of [{x:0,y:0,width:39,height:40},{x:-1,y:0,width:40,height:40},
      {x:width-39,y:0,width:40,height:40},{x:.5,y:0,width:40,height:40}]) {
      assert.throws(() => scoreResponse(response,region));
    }
  }
});

test('pooled population RMS subtracts each signed channel mean; tied windows keep raster order', () => {
  const data = pixels(42,41,(x,y) => {
    const sign = (x+y)%2 ? 1 : -1;
    return [7+sign,-21+2*sign,3-4*sign];
  });
  for (const amendment of methods) {
    const result = scoreResponse({width:42,height:41,data,amendment});
    near(result.score, amendment === 'A' ? Math.sqrt(21) : Math.hypot(1,.338*2,.395*4),1e-12);
    assert.deepEqual([result.x,result.y,result.windows],[0,0,6]);
  }
});

// Signed orthonormal 2-D DCT coefficients give a flat white PSD except DC.
// Blue is the SAME realization restricted to upper-quadrant diagonal frequencies.
function spectralFields(size) {
  const random = rng(0xe74c031);
  const basis = Array.from({length:size},(_,k) => Array.from({length:size},(_,x) =>
    Math.sqrt((k === 0 ? 1 : 2)/size)*Math.cos(Math.PI*k*(x+.5)/size)));
  const coefficients = basis.map((_,k) => basis.map((_,l) => k+l === 0 ? 0 : (random() < .5 ? -1 : 1)));
  return [false,true].map(blue => {
    const rows = basis.map((_,x) => basis.map((_,l) => coefficients.reduce((s,row,k) =>
      s + (blue && (k < .75*size || l < .75*size) ? 0 : basis[k][x]*row[l]),0)));
    const flat = Array.from({length:size*size},(_,i) => rows[i%size].reduce((s,v,l) =>
      s+v*basis[l][Math.floor(i/size)],0));
    const rms = Math.sqrt(flat.reduce((s,v) => s+v*v,0)/flat.length);
    return flat.map(v => v/rms);
  });
}

test('equal linear RGB RMS flat-spectrum and high-frequency fixtures order correctly before quantization', t => {
  const width = 40, height = 40;
  const fields = spectralFields(width);
  const mu = times(rgbMatrix,[27,27,27]);
  const meanXYZ = pixels(width,height,() => mu);
  const stimuli = fields.map(values => {
    near(Math.sqrt(values.reduce((s,v) => s+v*v,0)/values.length),1,1e-13);
    return pixels(width,height,(x,y) => {
      const delta = values[y*width+x];
      return times(rgbMatrix,[27+delta,27+delta,27+delta]);
    });
  });
  for (const amendment of methods) {
    const [white,blue] = stimuli.map(xyz => scoreResponse(responseMap({width,height,xyz,meanXYZ,amendment})).score);
    assert.ok(blue < white && blue > 0);
    t.diagnostic(`${amendment} analytic flat/high scores ${white.toFixed(8)} / ${blue.toFixed(8)}`);
  }
});

test('equal-histogram quantized white and high-frequency tile families retain the predicted score order', t => {
  const width = 40, height = 40, count = width*height;
  const expectedCounts = [200,400,400,400,200];
  const ordered = expectedCounts.flatMap((n,j) => Array(n).fill(126+j));
  const [,highField] = spectralFields(width);
  const ranks = Array.from({length:count}, (_,i) => i).sort((a,b) => highField[a]-highField[b] || a-b);
  const high = new Array(count);
  ranks.forEach((pixel,rank) => { high[pixel] = ordered[rank]; });
  const white = [...ordered], random = rng(0x394e1b75);
  for (let i = count-1; i > 0; i--) {
    const j = Math.floor(random()*(i+1));
    [white[i],white[j]] = [white[j],white[i]];
  }
  const sourceCodes = new Float64Array(3*count).fill(128);
  const meanLight = ordered.reduce((s,n) => s+display(n),0)/count;
  const tiles = [white,high].map(values => {
    const counts = new Array(5).fill(0);
    let energy = 0;
    for (const n of values) {
      counts[n-126]++;
      energy += (display(n)-meanLight)**2;
    }
    assert.deepEqual(counts,expectedCounts);
    const rgb = Uint8Array.from(values.flatMap(n => [n,n,n]));
    const tile = {kind:'tile',width,height,offsets:values.map(n => n-128)};
    return {rgb, family:tile, lightRMS:Math.sqrt(energy/count)};
  });
  const [flat,shaped] = tiles;
  near(flat.lightRMS,shaped.lightRMS,1e-13);
  assert.deepEqual(meanStimulus(sourceCodes,flat.family),meanStimulus(sourceCodes,shaped.family));
  for (const amendment of methods) {
    const [whiteScore,highScore] = tiles.map(tile => evaluate({width,height,sourceCodes,
      rgb:tile.rgb,family:tile.family,amendment}).score);
    assert.ok(whiteScore > highScore && highScore > 0);
    t.diagnostic(`${amendment} quantized shuffled/high scores ${whiteScore.toFixed(8)} / ${highScore.toFixed(8)}, per-channel linear RMS ${flat.lightRMS.toFixed(8)}`);
  }
});

test('invalid dimensions, nonfinite data, unknown amendments/families and malformed tiles fail closed', () => {
  const args = {width:1,height:1,xyz:[0,1,2],meanXYZ:[0,1,2],amendment:'A'};
  for (const override of [{width:0},{height:2.2},{width:Infinity},{xyz:[1,2]},{meanXYZ:[1,0,NaN]},{amendment:'C'}]) {
    assert.throws(() => responseMap({...args,...override}));
  }
  for (const bad of [undefined,{kind:'clean',quantizer:'identity'},family(NaN),family(0),family(Infinity),
    {kind:'tile',width:2,height:1,offsets:[1]},{kind:'tile',width:0,height:1,offsets:[]},
    {kind:'tile',width:1,height:1,offsets:[Infinity]},{kind:'observed'}]) {
    assert.throws(() => meanStimulus([1,2,3],bad));
  }
  for (const bad of [[0,0,NaN],[.1,-1,2],[1,2,256],[1,2],[]]) {
    assert.throws(() => meanStimulus(bad,family(1)));
  }
  for (const bad of [[0,1,1.5],[1,2,256],[0,1,Infinity]]) assert.throws(() => bytesToXYZ(bad));
  assert.throws(() => scoreResponse({width:40,height:40,amendment:'A',data:new Float64Array(4800).fill(NaN)}));
});
