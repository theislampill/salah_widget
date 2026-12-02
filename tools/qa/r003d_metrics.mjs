// Pure measurements for offline R003D evaluations. The grain criterion remains held.
import { checkShape, pixelCount } from './r003d_dither.mjs';
import { bytesToXYZ, fftPlan, responseMap } from './r003d_visual_noise.mjs';

function checkBytes(data,pixels,label) {
  checkShape(data,4*pixels,label);
  const byteStorage = data instanceof Uint8Array || data instanceof Uint8ClampedArray;
  for (let p = 0; p < pixels; p++) {
    if (data[4*p+3] !== 255) throw new RangeError('Expected opaque '+label);
    if (byteStorage) continue;
    for (let c = 0; c < 3; c++) {
      const v = data[4*p+c];
      if (!Number.isInteger(v) || v < 0 || v > 255) throw new RangeError('Invalid byte in '+label);
    }
  }
}

function changed(previous,current,i) {
  return previous[i] !== current[i] || previous[i+1] !== current[i+1] || previous[i+2] !== current[i+2];
}

export function evaluateTransition({previousE0,e0,previousVariant,rgba,width,height,frameIndex}) {
  const pixels = pixelCount(width,height);
  if (!Number.isSafeInteger(frameIndex) || frameIndex < 1) throw new RangeError('Invalid transition index');
  for (const frame of [previousE0,e0,previousVariant,rgba]) checkBytes(frame,pixels,'sequence frame');
  let e0ChangedPixels = 0, variantChangedPixels = 0, drivenPixels = 0;
  for (let p = 0; p < pixels; p++) {
    const refChanged = changed(previousE0,e0,4*p);
    const variantChanged = changed(previousVariant,rgba,4*p);
    if (refChanged) e0ChangedPixels++;
    if (variantChanged) variantChangedPixels++;
    if (!refChanged && variantChanged) drivenPixels++;
  }
  return {frameIndex, drivenPixels, drivenFraction:drivenPixels/pixels,
    e0ChangedPixels, variantChangedPixels, e0Repeat:e0ChangedPixels === 0, variantRepeat:variantChangedPixels === 0};
}

export function evaluateSequence({e0Frames,variantFrames,width,height}) {
  if (!Array.isArray(e0Frames) || !Array.isArray(variantFrames) ||
      e0Frames.length < 2 || e0Frames.length !== variantFrames.length) {
    throw new RangeError('Expected at least two paired sequence frames');
  }
  const transitions = [];
  let maxDrivenFraction = 0, e0RepeatCount = 0, variantRepeatCount = 0;
  for (let f = 1; f < e0Frames.length; f++) {
    const t = evaluateTransition({previousE0:e0Frames[f-1],e0:e0Frames[f],
      previousVariant:variantFrames[f-1],rgba:variantFrames[f],width,height,frameIndex:f});
    transitions.push(t);
    maxDrivenFraction = Math.max(maxDrivenFraction,t.drivenFraction);
    if (t.e0Repeat) e0RepeatCount++;
    if (t.variantRepeat) variantRepeatCount++;
  }
  return {frameCount:e0Frames.length, transitions, maxDrivenFraction, e0RepeatCount, variantRepeatCount};
}

function sinSquaredWindow(n) {
  return Float64Array.from({length:n}, (_, i) => Math.sin(Math.PI*(i+.5)/n)**2);
}

function structure(width,height,fractional,rgb) {
  const pixels = width*height;
  const re = new Float64Array(pixels), im = new Float64Array(pixels);
  const colR = new Float64Array(height), colI = new Float64Array(height);
  const amplitude = new Float64Array(pixels);
  const wx = sinSquaredWindow(width), wy = sinSquaredWindow(height);
  const fftX = fftPlan(width), fftY = fftPlan(height);
  for (let c = 0; c < 3; c++) {
    let sum = 0;
    for (let i = 0; i < pixels; i++) {
      re[i] = rgb[3*i+c] - fractional[3*i+c];
      sum += re[i];
    }
    if (re.every(value => value === re[0])) continue;
    const mean = sum/pixels;
    im.fill(0);
    for (let y = 0; y < height; y++) {
      const at = y*width;
      for (let x = 0; x < width; x++) re[at+x] = (re[at+x]-mean)*wx[x]*wy[y];
      fftX(re.subarray(at,at+width),im.subarray(at,at+width));
    }
    for (let x = 0; x < width; x++) {
      for (let y = 0; y < height; y++) {
        colR[y] = re[y*width+x];
        colI[y] = im[y*width+x];
      }
      fftY(colR,colI);
      for (let y = 0; y < height; y++) amplitude[y*width+x] += colR[y]**2 + colI[y]**2;
    }
  }
  const dr = 1/Math.min(width,height);
  const rings = new Float64Array(2+Math.ceil(Math.SQRT1_2/dr));
  const counts = new Uint32Array(rings.length);
  const ringAt = new Uint32Array(pixels);
  let maximum = 0;
  for (let p = 1; p < pixels; p++) {
    const x = p%width, y = Math.floor(p/width);
    const fx = Math.min(x,width-x)/width, fy = Math.min(y,height-y)/height;
    const ring = Math.round(Math.hypot(fx,fy)/dr);
    amplitude[p] = Math.sqrt(amplitude[p]/3);
    rings[ring] += amplitude[p];
    counts[ring]++;
    ringAt[p] = ring;
    maximum = Math.max(maximum,amplitude[p]);
  }
  let peakRatio = 0, winningBin = null;
  for (let p = 1; p < pixels; p++) {
    // Disregard amplitudes at FFT numerical roundoff; the denominator always
    // averages all non-DC bins in the annulus, including the candidate peak.
    if (amplitude[p] <= 1e-12*maximum) continue;
    const ring = ringAt[p];
    const ratio = amplitude[p] / (rings[ring]/counts[ring]);
    if (ratio > peakRatio) {
      peakRatio = ratio;
      const x = p%width, y = Math.floor(p/width);
      winningBin = {xBin:x,yBin:y,ring,ringBins:counts[ring],
        fxCyclesPerPixel:(x <= width/2 ? x : x-width)/width,
        fyCyclesPerPixel:(y <= height/2 ? y : y-height)/height};
    }
  }
  return {peakRatio,winningBin,ringWidthCyclesPerPixel:dr,
    method:'full-frame half-sample Hann, channel-mean-subtracted (byte minus u), RMS RGB FFT amplitude / non-DC annular mean'};
}

// Same display black/white luminance, sRGB EOTF, and XYZ matrix as the
// prototype's bytesToXYZ, evaluated continuously at the unquantized stimulus.
function idealXYZ(u) {
  const xyz = new Float64Array(u.length);
  const light = v => {
    const s = v/255;
    return .1 + 119.9 * (s <= .04045 ? s/12.92 : ((s+.055)/1.055)**2.4);
  };
  for (let i = 0; i < u.length; i += 3) {
    const r = light(u[i]), g = light(u[i+1]), b = light(u[i+2]);
    xyz[i] = .4124*r + .3576*g + .1805*b;
    xyz[i+1] = .2126*r + .7152*g + .0722*b;
    xyz[i+2] = .0193*r + .1192*g + .9505*b;
  }
  return xyz;
}

function contour(width,height,fractional,rgb) {
  const {data} = responseMap({width,height,xyz:bytesToXYZ(rgb),meanXYZ:idealXYZ(fractional),amendment:'A'});
  // Remove only the spatially constant color error. A phased flat field must
  // not score as a contour just because the ideal and rounded means differ.
  const pixels = width*height;
  let variance = 0;
  for (let c = 0; c < 3; c++) {
    let mean = 0;
    for (let p = 0; p < pixels; p++) mean += data[3*p+c]/pixels;
    for (let p = 0; p < pixels; p++) variance += (data[3*p+c]-mean)**2/pixels;
  }
  return {lowPassErrorRms:Math.sqrt(variance),
    method:'spatial standard deviation of S-CIELAB-filtered signed Lab error versus continuous u; root-sum of channel variances',
    units:'Lab',interpretation:'contour proxy; spatial texture can contribute to the same statistic'};
}

export function evaluateFrame({fractional,e0,rgba,width,height}) {
  const pixels = pixelCount(width,height);
  checkShape(fractional,3*pixels,'fractional RGB');
  checkBytes(e0,pixels,'E0 RGBA');
  checkBytes(rgba,pixels,'variant RGBA');
  const rgb = new Uint8Array(pixels*3);
  let maxAbsDelta = 0, sumDelta = 0, sumError = 0;
  for (let p = 0; p < pixels; p++) {
    for (let c = 0; c < 3; c++) {
      const i = 3*p+c, j = 4*p+c, u = fractional[i];
      if (!Number.isFinite(u) || u < 0 || u > 255) throw new RangeError('Invalid fractional code');
      rgb[i] = rgba[j];
      const delta = rgba[j]-e0[j];
      maxAbsDelta = Math.max(maxAbsDelta,Math.abs(delta));
      sumDelta += delta;
      sumError += rgb[i]-u;
    }
  }
  return {maxAbsDelta,meanDeltaFromE0:sumDelta/(3*pixels),meanErrorFromFractional:sumError/(3*pixels),
    structure:structure(width,height,fractional,rgb),contour:contour(width,height,fractional,rgb),
    grain:{status:'HELD',reason:'The filed grain criterion does not reject N2. No replacement threshold has been adopted.'}};
}
