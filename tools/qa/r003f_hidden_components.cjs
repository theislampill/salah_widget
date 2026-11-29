'use strict';

// Trusted native intrinsics, captured at module load. Calling these getters
// directly reads typed-array internal slots; it never resolves field.length,
// field.constructor, or field[Symbol.toStringTag] through caller prototypes.
const typedArrayPrototype = Object.getPrototypeOf(Float64Array.prototype);
const typedArrayLength = Object.getOwnPropertyDescriptor(typedArrayPrototype, 'length').get;
const typedArrayKind = Object.getOwnPropertyDescriptor(typedArrayPrototype, Symbol.toStringTag).get;

/** Passive source-component witness for a separately admitted hidden diagnostic.
 * Supply the frame returned by the pinned host's read-only realSkyFrame() and
 * explicit logical-raster indices. This function never calls current(), adopts
 * a texture, changes a field, recomposes a frame or infers a displayed identity.
 * Supported source fields have actual Float32Array/Float64Array element types.
 * Ordinary own data records and untampered platform intrinsics are trusted:
 * this is not a purity guarantee for arbitrary Proxy traps or hostile globals.
 * Component samples are diagnostic inputs, not native screenshot photometry.
 */
function sampleHiddenComponents(frame, selection) {
  const own = (object, key, required = true) => {
    if (object === null || typeof object !== 'object') throw new TypeError('Object required for '+key);
    const d = Object.getOwnPropertyDescriptor(object, key);
    if (!d) {
      if (required) throw new TypeError('Missing own data property '+key);
      return undefined;
    }
    if (!Object.hasOwn(d, 'value')) throw new TypeError('Expected own data property '+key);
    return d.value;
  };
  const raster = own(frame, 'raster'), utcMs = own(frame, 'utcMs');
  const width = own(raster, 'width'), height = own(raster, 'height');
  const exposure = own(raster, 'effectiveExposure');
  if (!Number.isSafeInteger(utcMs)) throw new RangeError('Known integer frame UTC required');
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1
      || width * height > 1_000_000) throw new RangeError('Bounded integer raster geometry required');
  if (!Number.isFinite(exposure) || exposure <= 0) throw new RangeError('Known positive exposure required');
  if (own(selection, 'coordinateSpace') !== 'logical-raster-pixel')
    throw new RangeError('Explicit logical-raster-pixel selection required; device projection is not inferred');
  const indices = own(selection, 'indices');
  if (!Array.isArray(indices) || indices.length < 1 || indices.length > 8192)
    throw new RangeError('A complete explicit selection of 1..8192 indices is required; never truncate');
  const copied = [], seen = new Set();
  for (let i = 0; i < indices.length; i++) {
    const index = own(indices, String(i));
    if (!Number.isSafeInteger(index) || index < 0 || index >= width * height || seen.has(index))
      throw new RangeError('Duplicate, missing or invalid logical-raster index');
    copied.push(index); seen.add(index);
  }
  const components = {};
  for (const key of ['skyBackgroundLinear', 'stellarLinear', 'diffusePhysicalLinear']) {
    const field = own(raster, key, false);
    if (field === undefined || field === null) {
      components[key] = {status:'NOT_OBSERVED', samples:null};
      continue;
    }
    if (!ArrayBuffer.isView(field) || Object.hasOwn(field, 'length'))
      throw new TypeError('Expected a native floating-point view without length overrides: '+key);
    const kind = Reflect.apply(typedArrayKind, field, []);
    if (kind !== 'Float32Array' && kind !== 'Float64Array')
      throw new TypeError('Expected an actual floating-point element type: '+key);
    if (Reflect.apply(typedArrayLength, field, []) !== width * height * 3)
      throw new TypeError('Expected exact floating-point RGB field: '+key);
    const samples = [];
    for (const index of copied) for (let channel = 0; channel < 3; channel++) {
      const value = field[index * 3 + channel];
      if (!Number.isFinite(value) || value < 0) throw new RangeError('Invalid sampled component channel: '+key);
      samples.push(value);
    }
    components[key] = {status:'COPIED_SAMPLES', samples};
  }
  return {schema:'r003f-hidden-source-components/1', nativeQualified:false,
    coordinateSpace:'logical-raster-pixel', width, height, indices:copied,
    acceptedFrameUtcMs:utcMs, exposure, components,
    completeComponentPopulation:Object.values(components).every(c=>c.status==='COPIED_SAMPLES'),
    displayedFrameCurrent:null, pngProjectionEstablished:false,
    scope:'Source-component witness only. No render authority, screenshot reconstruction or hidden-control acceptance.',
    notEvaluated:['displayed-versus-accepted frame binding','frame lifetime/currentness',
      'native foreground and CSS composition','device-pixel projection','RGBA transfer','network isolation',
      'P1 hidden-control criterion','physical display','human visual judgment']};
}

module.exports = {sampleHiddenComponents};
