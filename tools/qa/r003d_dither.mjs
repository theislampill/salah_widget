// Offline canvas-coordinate quantizers, shared by Node and the static campaign page.
import { RANKS } from './r003d_void_cluster_table.mjs';
export { TABLE_SHA256 } from './r003d_void_cluster_table.mjs';

export const VARIANTS = Object.freeze({
  E0: 'fractional half-up reference (actual E0 comes from the native encoder)',
  E1: 'static Bayer 8x8, half-code amplitude',
  E2: 'static void-and-cluster 64x64, half-code amplitude',
  N1: 'frame-dependent translation of E2, half-code amplitude',
  N2: 'static coordinate-hashed white noise, two-code amplitude',
  N3: 'static Bayer 4x4, one-code amplitude',
});

function bayer(side) {
  let ranks = [0];
  for (let n = 1; n < side; n *= 2) {
    const next = new Uint8Array(4 * n * n);
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        const origin = y*2*n+x, base = 4*ranks[y*n+x];
        next[origin] = base;
        next[origin+n] = base+2;
        next[origin+2*n*n] = base+3;
        next[origin+2*n*n+n] = base+1;
      }
    }
    ranks = next;
  }
  return ranks;
}
const BAYER8 = bayer(8);
const BAYER4 = bayer(4);

// 32-bit integer mixer with an independent public seed. Hash the coordinates,
// so N2 is static and changing the canvas stride preserves overlap pixels.
function whiteOffset(x,y) {
  let h = Math.imul(x,0x9e3779b1) ^ Math.imul(y,0x85ebca77) ^ 0xa3615d7f;
  h = Math.imul(h ^ (h >>> 16),0x7feb352d);
  h = Math.imul(h ^ (h >>> 15),0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 2**30 - 2;
}

const OFFSETS = {
  E0: () => 0,
  E1: (x,y) => BAYER8[(y & 7)*8 + (x & 7)]/64 - .5,
  E2: (x,y) => RANKS[(y & 63)*64 + (x & 63)]/4096 - .5,
  N1: (x,y,f) => RANKS[((y+29*(f%64)) & 63)*64 + ((x+17*(f%64)) & 63)]/4096 - .5,
  N2: whiteOffset,
  N3: (x,y) => BAYER4[(y & 3)*4 + (x & 3)]/8 - 1,
};

export function pixelCount(width,height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width < 1 || height < 1 || !Number.isSafeInteger(4*width*height)) {
    throw new RangeError('Expected positive integer frame dimensions');
  }
  return width*height;
}

export function checkShape(values,length,label) {
  if (!(Array.isArray(values) || ArrayBuffer.isView(values)) || values.length !== length) {
    throw new RangeError('Invalid array shape for '+label);
  }
}

export function encodeFractional(u, {width,height,variant='E1',frameIndex=0,cleanMask=null}) {
  const pixels = pixelCount(width,height);
  checkShape(u,pixels*3,'fractional RGB');
  if (typeof variant !== 'string' || !Object.hasOwn(VARIANTS,variant)) throw new RangeError('Unknown variant');
  if (!Number.isSafeInteger(frameIndex) || frameIndex < 0) throw new RangeError('Invalid frame index');
  if (cleanMask !== null) checkShape(cleanMask,pixels,'clean pixel mask');
  const offset = OFFSETS[variant];
  const rgba = new Uint8ClampedArray(4*pixels);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const p = y*width+x;
      const mask = cleanMask === null ? 0 : cleanMask[p];
      if (mask !== 0 && mask !== 1 && mask !== 255 && typeof mask !== 'boolean') {
        throw new RangeError('Invalid clean pixel mask value');
      }
      const d = mask ? 0 : offset(x,y,frameIndex);
      for (let c = 0; c < 3; c++) {
        const value = u[3*p+c];
        if (!Number.isFinite(value) || value < 0 || value > 255) throw new RangeError('Invalid fractional code');
        const delta = value <= .5 || value >= 254.5 ? 0 : d;
        rgba[4*p+c] = Math.floor(value + .5 + delta);
      }
      rgba[4*p+3] = 255;
    }
  }
  return rgba;
}
