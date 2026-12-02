// Offline, single-frame R003D research instruments. See r003d_visual_noise.md.
const PPD = 39.58;
const WINDOW = 40;
const RGB_XYZ = [
  [0.4124, 0.3576, 0.1805],
  [0.2126, 0.7152, 0.0722],
  [0.0193, 0.1192, 0.9505],
];
const XYZ_A = [
  [0.2787336, 0.7218031, -0.1065520],
  [-0.4487736, 0.2898056, 0.0771569],
  [0.0859513, -0.5899859, 0.5011089],
];
const XYZ_E = [
  [1.0503, 0.0271, -0.0233],
  [0.0391, 0.973, -0.00927],
  [-0.00241, 0.00266, 0.918],
];
const SPREADS = [[0.0283, 0.133, 4.336], [0.0392, 0.494], [0.0536, 0.386]];
const GAINS = [[0.921, 0.105, -0.108], [0.531, 0.330], [0.488, 0.371]];
const CHROMA_A_WEIGHT = 0.338;
const CHROMA_B_WEIGHT = 0.395;

function inverse3([[a,b,c],[d,e,f],[g,h,i]]) {
  const adjugate = [[e*i-f*h, c*h-b*i, b*f-c*e],
    [f*g-d*i, a*i-c*g, c*d-a*f], [d*h-e*g, b*g-a*h, a*e-b*d]];
  const determinant = a*adjugate[0][0] + b*adjugate[1][0] + c*adjugate[2][0];
  return adjugate.map(row => row.map(v => v/determinant));
}

const A_XYZ = inverse3(XYZ_A);
const E_XYZ = inverse3(XYZ_E);
const DISPLAY = Float64Array.from({length:256}, (_, byte) => {
  const s = byte / 255;
  return 0.1 + 119.9 * (s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4);
});
const roundByte = v => Math.min(255, Math.max(0, Math.floor(v + 0.5)));
const guarded = v => v <= 0.5 || v >= 254.5;

function dimensions(width, height) {
  if (!Number.isSafeInteger(width) || width <= 0 || !Number.isSafeInteger(height) ||
      height <= 0 || !Number.isSafeInteger(3 * width * height)) {
    throw new RangeError('Expected positive integer dimensions');
  }
  return width * height;
}

function checkArray(values, label, expectedLength) {
  if (!(Array.isArray(values) || ArrayBuffer.isView(values)) ||
      !Number.isSafeInteger(values.length) || values.length < 1 ||
      (expectedLength !== undefined && values.length !== expectedLength)) {
    throw new RangeError('Invalid array shape for ' + label);
  }
}

function checkTriples(values, label, length, kind) {
  checkArray(values,label,length);
  if (values.length % 3 !== 0) throw new RangeError(label + ' must contain interleaved triples');
  for (let i = 0; i < values.length; i++) {
    const v = values[i];
    if (!Number.isFinite(v) || (kind && (v < 0 || v > 255)) ||
        (kind === 'byte' && !Number.isInteger(v))) throw new RangeError('Invalid value in ' + label);
  }
}

function checkAmendment(amendment) {
  if (amendment !== 'A' && amendment !== 'B') throw new RangeError('Expected amendment A or B');
}

function transformTriple(matrix, x, y, z, out, index) {
  for (let c = 0; c < 3; c++) {
    const row = matrix[c];
    out[index+c] = row[0]*x + row[1]*y + row[2]*z;
  }
}

function toXYZ(values, light) {
  const out = new Float64Array(values.length);
  for (let i = 0; i < values.length; i += 3) {
    transformTriple(RGB_XYZ,light(values[i]),light(values[i+1]),light(values[i+2]),out,i);
  }
  return out;
}

export function bytesToXYZ(rgb) {
  checkTriples(rgb,'rgb',undefined,'byte');
  return toXYZ(rgb,n => DISPLAY[n]);
}

function cleanQuantizer(family) {
  if (family.quantizer === 'round') return roundByte;
  if (family.quantizer === 'floor') return Math.floor;
  throw new RangeError('Unknown clean quantizer');
}

function expectedLight(family) {
  if (family?.kind === 'clean') {
    const quantize = cleanQuantizer(family);
    return u => DISPLAY[quantize(u)];
  }
  if (family?.kind === 'uniform') {
    const a = family.amplitude;
    if (!(Number.isFinite(a) && a > 0)) throw new RangeError('Expected finite positive amplitude');
    return u => {
      // Use thresholds relative to u, preserving half-bin ties even for tiny a.
      // Compute a normalized CDF to avoid overflow of the interval length 2a.
      let previous = 0, mean = 0;
      for (let n = 0; n < 256; n++) {
        const next = n === 255 ? 1 : Math.min(1, Math.max(0, 0.5 + 0.5*((n+0.5-u)/a)));
        mean += (next-previous)*DISPLAY[n];
        if (next === 1) break;
        previous = next;
      }
      return mean;
    };
  }
  if (family?.kind === 'tile') {
    const count = dimensions(family.width,family.height);
    checkArray(family.offsets,'tile offsets',count);
    const histogram = new Map();
    for (const d of family.offsets) {
      if (!Number.isFinite(d)) throw new RangeError('Expected finite tile offsets');
      histogram.set(d,(histogram.get(d) ?? 0)+1);
    }
    const bins = new Float64Array(256);
    return u => {
      bins.fill(0);
      for (const [d,multiplicity] of histogram) {
        const n = Math.min(255,Math.max(0,Math.floor(u+0.5+d)));
        bins[n] += multiplicity;
      }
      let mean = 0;
      for (let n = 0; n < bins.length; n++) mean += (bins[n]/count)*DISPLAY[n];
      return mean;
    };
  }
  throw new RangeError('Unknown dither family');
}

export function meanStimulus(sourceCodes, family) {
  checkTriples(sourceCodes,'sourceCodes',undefined,'code');
  const mean = expectedLight(family);
  if (family.kind === 'clean') return toXYZ(sourceCodes,mean);
  const cached = new Map();
  return toXYZ(sourceCodes,u => {
    if (guarded(u)) return DISPLAY[roundByte(u)];
    if (!cached.has(u)) cached.set(u,mean(u));
    return cached.get(u);
  });
}

// In-place forward radix-2 FFT. Tables and working buffers live for one map.
function radix2Plan(n) {
  const reversed = new Uint32Array(n);
  for (let i = 1; i < n; i++) reversed[i] = (reversed[i >> 1] >>> 1) + (i % 2)*(n/2);
  const cos = new Float64Array(n/2), sin = new Float64Array(n/2);
  for (let k = 0; k < n/2; k++) {
    const phase = -2*Math.PI*k/n;
    cos[k] = Math.cos(phase);
    sin[k] = Math.sin(phase);
  }
  return (real, imag) => {
    for (let i = 0; i < n; i++) {
      const j = reversed[i];
      if (i >= j) continue;
      const r = real[i], s = imag[i];
      real[i] = real[j]; imag[i] = imag[j];
      real[j] = r; imag[j] = s;
    }
    for (let span = 2; span <= n; span *= 2) {
      const half = span/2, step = n/span;
      for (let base = 0; base < n; base += span) {
        for (let j = base, k = 0; j < base+half; j++, k += step) {
          const right = j+half;
          const r = cos[k]*real[right] - sin[k]*imag[right];
          const s = sin[k]*real[right] + cos[k]*imag[right];
          real[right] = real[j]-r; imag[right] = imag[j]-s;
          real[j] += r; imag[j] += s;
        }
      }
    }
  };
}

export function fftPlan(n) {
  if ((n & (n-1)) === 0) return radix2Plan(n);
  // Bluestein's chirp convolution. Only the linear convolution is padded.
  const m = 2 ** Math.ceil(Math.log2(2*n-1));
  const fft = radix2Plan(m);
  const chirpR = new Float64Array(n), chirpI = new Float64Array(n);
  const kernelR = new Float64Array(m), kernelI = new Float64Array(m);
  for (let k = 0; k < n; k++) {
    const phase = Math.PI*((k*k) % (2*n))/n;
    chirpR[k] = Math.cos(phase); chirpI[k] = -Math.sin(phase);
    kernelR[k] = chirpR[k]; kernelI[k] = -chirpI[k];
    if (k) { kernelR[m-k] = kernelR[k]; kernelI[m-k] = kernelI[k]; }
  }
  fft(kernelR,kernelI);
  const workR = new Float64Array(m), workI = new Float64Array(m);
  return (real,imag) => {
    workR.fill(0,n); workI.fill(0,n);
    for (let k = 0; k < n; k++) {
      workR[k] = real[k]*chirpR[k] - imag[k]*chirpI[k];
      workI[k] = real[k]*chirpI[k] + imag[k]*chirpR[k];
    }
    fft(workR,workI);
    for (let k = 0; k < m; k++) {
      const r = workR[k]*kernelR[k] - workI[k]*kernelI[k];
      // Conjugate product for inverse via a second forward FFT.
      workI[k] = -(workR[k]*kernelI[k] + workI[k]*kernelR[k]);
      workR[k] = r;
    }
    fft(workR,workI);
    for (let k = 0; k < n; k++) {
      real[k] = (workR[k]*chirpR[k] + workI[k]*chirpI[k])/m;
      imag[k] = (workR[k]*chirpI[k] - workI[k]*chirpR[k])/m;
    }
  };
}

function transfer(amendment, c, f) {
  if (amendment === 'A') {
    const w = GAINS[c], s = SPREADS[c];
    let sum = 0, weight = 0;
    for (let j = 0; j < w.length; j++) {
      sum += w[j]*Math.exp(-(Math.PI**2) * s[j]**2 * f**2);
      weight += w[j];
    }
    return sum/weight;
  }
  if (f === 0) return 0;
  if (c === 0) return 75*f**0.8*Math.exp(-0.2*f)/102.16;
  if (c === 1) return (109.1413*Math.exp(-0.0004*f**3.4244) +
    93.5971*Math.exp(-0.0037*f**2.1677))/202.7384;
  return Math.exp(-0.1039*f**1.6487);
}

function mirrorFilter(width,height,amendment) {
  const W = 2*width, H = 2*height;
  const real = new Float64Array(W*H), imag = new Float64Array(W*H);
  const colR = new Float64Array(H), colI = new Float64Array(H);
  const fftX = fftPlan(W), fftY = fftPlan(H);
  function fft2D() {
    for (let y = 0; y < H; y++) {
      const at = y*W;
      fftX(real.subarray(at,at+W),imag.subarray(at,at+W));
    }
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) {
        colR[y] = real[y*W+x]; colI[y] = imag[y*W+x];
      }
      fftY(colR,colI);
      for (let y = 0; y < H; y++) {
        real[y*W+x] = colR[y]; imag[y*W+x] = colI[y];
      }
    }
  }
  // |signed frequency| is symmetric, so each quadrant shares this gain table.
  const stride = width+1;
  const gains = [0,1,2].map(c => Float64Array.from({length:stride*(height+1)},(_,i) =>
    transfer(amendment,c,PPD*Math.hypot((i%stride)/W,Math.floor(i/stride)/H))));
  return channels => {
    for (let c = 0; c < 3; c++) {
      const plane = channels[c];
      if (plane.every(v => v === plane[0])) {
        plane.fill(plane[0]*gains[c][0]);
        continue;
      }
      for (let y = 0; y < H; y++) {
        const source = Math.min(y,H-1-y)*width;
        for (let x = 0; x < W; x++) real[y*W+x] = plane[source+Math.min(x,W-1-x)];
      }
      imag.fill(0);
      fft2D();
      for (let y = 0; y < H; y++) {
        const row = Math.min(y,H-y)*stride;
        for (let x = 0; x < W; x++) {
          const i = y*W+x, gain = gains[c][row+Math.min(x,W-x)];
          real[i] *= gain;
          imag[i] *= -gain;
        }
      }
      fft2D(); // Real part of the conjugated inverse, before normalization.
      for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
        plane[y*width+x] = real[y*W+x]/(W*H);
      }
    }
  };
}

function filteredXYZ(values, mean, filter, method) {
  const count = values.length/3;
  const channels = Array.from({length:3},() => new Float64Array(count));
  const temp = new Float64Array(3);
  for (let p = 0; p < count; p++) {
    const i = 3*p;
    if (method === 'A') {
      transformTriple(XYZ_A,values[i],values[i+1],values[i+2],temp,0);
      for (let c = 0; c < 3; c++) channels[c][p] = temp[c];
    } else {
      transformTriple(XYZ_E,values[i]-mean[i],values[i+1]-mean[i+1],values[i+2]-mean[i+2],temp,0);
      channels[0][p] = temp[1];
      channels[1][p] = temp[0]-temp[1];
      channels[2][p] = 0.4*(temp[1]-temp[2]);
    }
  }
  filter(channels);
  const result = new Float64Array(values.length);
  for (let p = 0; p < count; p++) {
    const a = channels[0][p], b = channels[1][p], c = channels[2][p];
    if (method === 'A') transformTriple(A_XYZ,a,b,c,result,3*p);
    else transformTriple(E_XYZ,a+b,a,a-c/0.4,result,3*p);
  }
  return result;
}

const delta = 6/29;
const labF = t => t > delta**3 ? Math.cbrt(t) : t/(3*delta**2) + 4/29;
function lab(x,y,z,out,i) {
  const fx = labF(x/114.06), fy = labF(y/120), fz = labF(z/130.68);
  out[i] = 116*fy-16;
  out[i+1] = 500*(fx-fy);
  out[i+2] = 200*(fy-fz);
}

export function responseMap({width,height,xyz,meanXYZ,amendment}) {
  const length = 3*dimensions(width,height);
  checkAmendment(amendment);
  checkTriples(xyz,'xyz',length);
  checkTriples(meanXYZ,'meanXYZ',length);
  const data = new Float64Array(length);
  const result = {width,height,amendment,data};
  if (xyz.every((v,i) => v === meanXYZ[i])) return result;
  const filter = mirrorFilter(width,height,amendment);
  const filtered = filteredXYZ(xyz,meanXYZ,filter,amendment);
  const baseline = amendment === 'A' ? filteredXYZ(meanXYZ,null,filter,'A') : meanXYZ;
  const ref = new Float64Array(3);
  for (let i = 0; i < length; i += 3) {
    if (amendment === 'B') {
      for (let c = 0; c < 3; c++) filtered[i+c] += baseline[i+c];
    }
    lab(filtered[i],filtered[i+1],filtered[i+2],data,i);
    lab(baseline[i],baseline[i+1],baseline[i+2],ref,0);
    for (let c = 0; c < 3; c++) data[i+c] -= ref[c];
  }
  return result;
}

export function scoreResponse({width,height,data,amendment}, region = {x:0,y:0,width,height}) {
  checkTriples(data,'response data',3*dimensions(width,height));
  checkAmendment(amendment);
  const {x,y,width:w,height:h} = region;
  if (![x,y,w,h].every(Number.isSafeInteger) || x < 0 || y < 0 ||
      w < WINDOW || h < WINDOW || w > width-x || h > height-y) {
    throw new RangeError('Expected a contained rectangular region with a complete 40x40 window');
  }
  const nx = w-WINDOW+1, ny = h-WINDOW+1;
  const energy = new Float64Array(nx*ny);
  const weights = amendment === 'A' ? [1,1,1] : [1,CHROMA_A_WEIGHT,CHROMA_B_WEIGHT];
  const rowMean = new Float64Array(nx*h), rowM2 = new Float64Array(nx*h);
  // Combine 40 equal-length rows via within-row and between-row sums of squares.
  // Subtract a local origin first to keep small fluctuations on a large DC stable.
  for (let c = 0; c < 3; c++) {
    for (let j = 0; j < h; j++) for (let i = 0; i < nx; i++) {
      const start = ((y+j)*width+x+i)*3+c, origin = data[start];
      let sum = 0, squares = 0;
      for (let k = 1; k < WINDOW; k++) {
        const d = data[start+3*k]-origin;
        sum += d;
        squares += d*d;
      }
      const row = j*nx+i;
      rowMean[row] = origin+sum/WINDOW;
      rowM2[row] = Math.max(0,squares-sum*sum/WINDOW);
    }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const pos = j*nx+i, origin = rowMean[pos];
      let within = 0, sum = 0, squares = 0;
      for (let k = 0; k < WINDOW; k++) {
        const row = pos+k*nx, d = rowMean[row]-origin;
        within += rowM2[row];
        sum += d;
        squares += d*d;
      }
      const between = Math.max(0,squares-sum*sum/WINDOW);
      energy[pos] += weights[c]**2*(within+WINDOW*between);
    }
  }
  let best = 0;
  for (let i = 1; i < energy.length; i++) if (energy[i] > energy[best]) best = i;
  return {score:Math.sqrt(energy[best])/WINDOW, x:x+best%nx, y:y+Math.floor(best/nx), windows:nx*ny};
}

export function evaluate({width,height,sourceCodes,rgb,family,amendment,region}) {
  const length = 3*dimensions(width,height);
  checkTriples(sourceCodes,'sourceCodes',length,'code');
  checkTriples(rgb,'rgb',length,'byte');
  if (family?.kind === 'clean') {
    const quantize = cleanQuantizer(family);
    if (!rgb.every((v,i) => v === quantize(sourceCodes[i]))) {
      throw new RangeError('Rendered bytes disagree with declared clean quantizer');
    }
  }
  const response = responseMap({width,height,amendment,xyz:bytesToXYZ(rgb),meanXYZ:meanStimulus(sourceCodes,family)});
  return {...scoreResponse(response,region),response};
}
