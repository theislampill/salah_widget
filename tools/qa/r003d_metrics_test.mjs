import assert from 'node:assert/strict';
import { test } from 'node:test';
import { encodeFractional } from './r003d_dither.mjs';
import { evaluateFrame, evaluateSequence, evaluateTransition } from './r003d_metrics.mjs';
const flat = (width,height,value) => new Float64Array(3*width*height).fill(value);
function measure(u,width,height,variant) {
  const opts = {width,height};
  const e0 = encodeFractional(u,{...opts,variant:'E0'});
  const rgba = encodeFractional(u,{...opts,variant});
  return evaluateFrame({fractional:u,e0,rgba,...opts});
}

test('ramp contours and periodic control discriminate against clean flat field', t => {
  const width = 96, height = 65;
  const ramp = Float64Array.from({length:width*height*3},(_,i) => 85.25+(Math.floor(i/3)%width)/32);
  const clean = measure(ramp,width,height,'E0');
  assert.ok(clean.contour.lowPassErrorRms > .02);
  const scores = {E0:clean.contour.lowPassErrorRms};
  for (const v of ['E1','E2']) {
    scores[v] = measure(ramp,width,height,v).contour.lowPassErrorRms;
    assert.ok(scores[v] < scores.E0);
  }
  t.diagnostic(JSON.stringify({control:'slow-ramp',width,height,scores}));
  const field = flat(64,64,128.25);
  assert.equal(measure(field,64,64,'E0').structure.peakRatio,0);
  const n3 = measure(field,64,64,'N3');
  assert.ok(n3.structure.peakRatio > 3);
  assert.equal(n3.grain.status,'HELD');
  t.diagnostic(JSON.stringify({control:'flat-structure',width:64,height:64,u:128.25,E0:0,N3:n3.structure.peakRatio}));
});

test('120 repeated inputs isolate dither-driven motion and exact-presentation skip', t => {
  const width = 27, height = 25, u = flat(width,height,128.5);
  const baseline = encodeFractional(u,{width,height,variant:'E0'});
  const e0Frames = Array(120).fill(baseline);
  for (const variant of ['E1','E2','N1','N2','N3']) {
    const variantFrames = Array.from({length:120},(_,frameIndex) => encodeFractional(u,{width,height,variant,frameIndex}));
    const result = evaluateSequence({e0Frames,variantFrames,width,height});
    assert.equal(result.transitions.length,119);
    assert.equal(result.e0RepeatCount,119);
    t.diagnostic(JSON.stringify({control:'static-input-sequence',variant,width,height,frames:120,
      minimumDrivenFraction:Math.min(...result.transitions.map(x => x.drivenFraction)),
      maximumDrivenFraction:result.maxDrivenFraction,variantRepeatCount:result.variantRepeatCount,e0RepeatCount:result.e0RepeatCount}));
    if (variant === 'N1') {
      assert.ok(result.transitions.every(t => t.drivenFraction > .005));
      assert.equal(result.variantRepeatCount,0);
    } else {
      assert.equal(result.maxDrivenFraction,0);
      assert.equal(result.variantRepeatCount,119);
    }
  }
});

test('temporal numerator counts pixels whose RGB changed only in the variant', () => {
  const width = 3, height = 1, ref = Uint8Array.of(2,2,2,255,2,2,2,255,2,2,2,255);
  const e0 = ref.slice(), rgba = ref.slice();
  e0[1]++; rgba[2]++; rgba[4]++; rgba[5]++;
  const args = {previousE0:ref, previousVariant:ref, e0, rgba, width,height,frameIndex:1};
  const t = evaluateTransition(args);
  assert.equal(t.e0ChangedPixels,1);
  assert.equal(t.variantChangedPixels,2);
  assert.equal(t.drivenPixels,1);
  assert.equal(t.drivenFraction,1/3);
  assert.throws(() => evaluateTransition({...args,rgba:null}));
  assert.throws(() => evaluateTransition({...args,rgba:[...rgba.slice(0,-1),254]}));
  assert.throws(() => evaluateSequence({width,height,e0Frames:[ref,ref],variantFrames:[ref]}));
  assert.throws(() => evaluateSequence({width,height,e0Frames:[ref],variantFrames:[ref]}));
  assert.throws(() => evaluateFrame({width,height,e0:ref,rgba:ref,fractional:flat(3,1,Infinity)}));
});

test('whole rectangular structure FFT agrees with independent complex DFT and radial means', () => {
  const width = 9, height = 7;
  const u = flat(width,height,100);
  const e0 = encodeFractional(u,{width,height,variant:'E0'}), rgba = e0.slice();
  for (let p = 0; p < width*height; p++) {
    rgba[4*p] += (13*p*p+5*p+6)%9 - 4;
    rgba[4*p+1] += Math.round(3*Math.cos(2*Math.PI*(2*(p%width)/width + Math.floor(p/width)/height)));
  }
  const mean = [0,0,0];
  for (let p = 0; p < width*height; p++) {
    for (let c = 0; c < 3; c++) mean[c] += (rgba[4*p+c]-100)/(width*height);
  }
  const rings = new Map();
  for (let ky = 0; ky < height; ky++) {
    for (let kx = 0; kx < width; kx++) {
      if (kx === 0 && ky === 0) continue;
      let power = 0;
      for (let c = 0; c < 3; c++) {
        let re = 0, im = 0;
        for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
          const window = Math.sin(Math.PI*(x+.5)/width)**2 * Math.sin(Math.PI*(y+.5)/height)**2;
          const value = (rgba[4*(y*width+x)+c] - 100 - mean[c])*window;
          const phase = -2*Math.PI*(kx*x/width+ky*y/height);
          re += value*Math.cos(phase);
          im += value*Math.sin(phase);
        }
        power += re*re+im*im;
      }
      const radius = Math.hypot(Math.min(kx,width-kx)/width,Math.min(ky,height-ky)/height);
      const ring = Math.round(radius*Math.min(width,height));
      if (!rings.has(ring)) rings.set(ring,[]);
      rings.get(ring).push(Math.sqrt(power/3));
    }
  }
  const worst = Math.max(...Array.from(rings.values(),amplitudes =>
    Math.max(...amplitudes)/(amplitudes.reduce((a,b) => a+b,0)/amplitudes.length)));
  const result = evaluateFrame({width,height,e0,rgba,fractional:u});
  assert.ok(Math.abs(result.structure.peakRatio-worst) < 1e-12);
});
