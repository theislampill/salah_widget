'use strict';

// Strict static capture subset, not a general PNG decoder. No colour conversion,
// sample-depth normalization, resampling, alpha flattening or native admission.
// PNG Third Edition (2025), sections 5, 9, 10 and 11; Node 24.14.0 built-ins.
const zlib = require('node:zlib');
const {createHash} = require('node:crypto');
const SIGNATURE = Buffer.from('89504e470d0a1a0a', 'hex');
const LIMITS = Object.freeze({maxInputBytes: 64 * 1024 * 1024, maxPixels: 16 * 1024 * 1024, maxChunks: 4096});
const SRGB_CHRM = [31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000];
const META_LENGTH = Object.freeze({sRGB: 1, gAMA: 4, cHRM: 32, pHYs: 9});
const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');
function requireThat(value, message) { if (!value) throw new Error('R0040 PNG: ' + message); }

function decodePng8(input, options = {}) {
  requireThat(Buffer.isBuffer(input), 'input must be a Buffer');
  requireThat(options !== null && typeof options === 'object' && !Array.isArray(options), 'options must be an object');
  for (const key of Object.keys(options)) requireThat(Object.hasOwn(LIMITS, key) || key === 'requireOpaque', 'unknown option ' + key);
  const limits = {...LIMITS};
  for (const key of Object.keys(LIMITS)) {
    if (options[key] !== undefined) {
      requireThat(Number.isSafeInteger(options[key]) && options[key] > 0 && options[key] <= LIMITS[key], key + ' must be a positive integer no greater than ' + LIMITS[key]);
      limits[key] = options[key];
    }
  }
  requireThat(options.requireOpaque === undefined || typeof options.requireOpaque === 'boolean', 'requireOpaque must be Boolean');
  requireThat(input.length <= limits.maxInputBytes, 'input byte bound exceeded');
  requireThat(input.length >= 8 && input.subarray(0, 8).equals(SIGNATURE), 'invalid full signature');
  requireThat(typeof zlib.crc32 === 'function', 'Node 24.14.0 CRC support is required');

  let offset = 8, count = 0, header = null, dataStarted = false, dataEnded = false, ended = false;
  const idat = [], metadata = {}, chunks = [];
  while (offset < input.length) {
    requireThat(++count <= limits.maxChunks, 'chunk count bound exceeded');
    requireThat(input.length - offset >= 12, 'truncated chunk header or CRC');
    const length = input.readUInt32BE(offset);
    requireThat(length <= 0x7fffffff, 'chunk length exceeds PNG integer range');
    requireThat(length <= input.length - offset - 12, 'truncated chunk data bounds');
    const typeBytes = input.subarray(offset + 4, offset + 8);
    requireThat([...typeBytes].every(b => (b >= 65 && b <= 90) || (b >= 97 && b <= 122)), 'invalid chunk type bytes');
    requireThat(typeBytes[2] >= 65 && typeBytes[2] <= 90, 'invalid reserved chunk type bit');
    const type = typeBytes.toString('ascii');
    const data = input.subarray(offset + 8, offset + 8 + length);
    const expectedCrc = input.readUInt32BE(offset + 8 + length);
    requireThat(zlib.crc32(input.subarray(offset + 4, offset + 8 + length)) === expectedCrc, 'CRC mismatch for ' + type);
    chunks.push({type, length});
    requireThat(header || type === 'IHDR', 'IHDR must be first');
    if (dataStarted && type !== 'IDAT') dataEnded = true;

    if (type === 'IHDR') {
      requireThat(header === null && count === 1 && length === 13, 'exactly one first 13-byte IHDR required');
      const width = data.readUInt32BE(0), height = data.readUInt32BE(4);
      requireThat(width > 0 && height > 0 && width <= 0x7fffffff && height <= 0x7fffffff, 'invalid dimensions');
      const pixels = width * height;
      requireThat(Number.isSafeInteger(pixels) && pixels <= limits.maxPixels, 'pixel bound exceeded');
      requireThat(data[8] === 8, 'only 8-bit samples are supported; no normalization');
      requireThat(data[9] === 2 || data[9] === 6, 'only RGB/RGBA colour types are supported');
      requireThat(data[10] === 0 && data[11] === 0 && data[12] === 0, 'unsupported compression, filter method or interlace');
      header = {width, height, bitDepth: 8, colorType: data[9], channels: data[9] === 6 ? 4 : 3, pixels};
    } else if (type === 'IDAT') {
      requireThat(!dataEnded, 'IDAT chunks must be consecutive');
      dataStarted = true; idat.push(data);
    } else if (type === 'IEND') {
      requireThat(length === 0 && dataStarted, 'empty IEND must follow IDAT');
      requireThat(offset + 12 === input.length, 'trailing bytes after IEND');
      ended = true;
    } else if (Object.hasOwn(META_LENGTH, type)) {
      requireThat(!dataStarted, type + ' must precede IDAT in this profile');
      requireThat(!Object.hasOwn(metadata, type), 'duplicate ' + type);
      requireThat(length === META_LENGTH[type], 'invalid ' + type + ' length');
      const integerCount = {gAMA: 1, cHRM: 8, pHYs: 2}[type] ?? 0;
      for (let i = 0; i < integerCount; i++) requireThat(data.readUInt32BE(4 * i) <= 0x7fffffff, type + ' exceeds PNG integer range');
      if (type === 'sRGB') {
        requireThat(data[0] <= 3, 'invalid sRGB rendering intent'); metadata.sRGB = data[0];
      } else if (type === 'gAMA') {
        requireThat(data.readUInt32BE(0) > 0, 'invalid zero gAMA'); metadata.gAMA = data.readUInt32BE(0);
      } else if (type === 'cHRM') {
        metadata.cHRM = Array.from({length: 8}, (_, i) => data.readUInt32BE(i * 4));
      } else {
        requireThat(data[8] <= 1, 'invalid pHYs unit');
        metadata.pHYs = {x: data.readUInt32BE(0), y: data.readUInt32BE(4), unit: data[8]};
      }
    } else {
      throw new Error('R0040 PNG: unsupported chunk in strict capture profile: ' + type);
    }
    offset += 12 + length;
  }
  requireThat(ended && header && dataStarted, 'incomplete PNG stream');
  if (Object.hasOwn(metadata, 'sRGB')) {
    requireThat(!Object.hasOwn(metadata, 'gAMA') || metadata.gAMA === 45455, 'sRGB/gAMA contradiction in strict profile');
    requireThat(!Object.hasOwn(metadata, 'cHRM') || metadata.cHRM.every((v, i) => v === SRGB_CHRM[i]), 'sRGB/cHRM contradiction in strict profile');
  }

  const compressed = Buffer.concat(idat);
  requireThat(compressed.length >= 6 && (compressed[0] & 15) === 8 && (compressed[0] >>> 4) <= 7 && !(compressed[1] & 32) && ((compressed[0] << 8) + compressed[1]) % 31 === 0, 'invalid zlib header or preset dictionary');
  const {width, height, channels, pixels} = header;
  const stride = width * channels, expected = (stride + 1) * height;
  let inflated;
  try { inflated = zlib.inflateSync(compressed, {info: true, maxOutputLength: expected}); }
  catch (error) { throw new Error('R0040 PNG: zlib decode/length failure: ' + error.code, {cause: error}); }
  requireThat(inflated.engine.bytesWritten === compressed.length, 'trailing or concatenated zlib stream');
  const raw = inflated.buffer;
  requireThat(raw.length === expected, 'decoded scanline length mismatch');
  const output = Buffer.alloc(pixels * 4);
  let previous = Buffer.alloc(stride), current = Buffer.alloc(stride), allOpaque = true;
  for (let y = 0; y < height; y++) {
    const filter = raw[y * (stride + 1)];
    requireThat(filter <= 4, 'unknown scanline filter');
    for (let x = 0; x < stride; x++) {
      const left = x < channels ? 0 : current[x - channels], above = previous[x], corner = x < channels ? 0 : previous[x - channels];
      let prediction = 0;
      if (filter === 1) prediction = left;
      else if (filter === 2) prediction = above;
      else if (filter === 3) prediction = Math.floor((left + above) / 2);
      else if (filter === 4) {
        const p = left + above - corner;
        const a = Math.abs(p - left), b = Math.abs(p - above), c = Math.abs(p - corner);
        prediction = a <= b && a <= c ? left : b <= c ? above : corner;
      }
      current[x] = (raw[y * (stride + 1) + 1 + x] + prediction) & 255;
    }
    for (let x = 0; x < width; x++) {
      const to = 4 * (y * width + x), from = channels * x;
      output[to] = current[from]; output[to + 1] = current[from + 1]; output[to + 2] = current[from + 2];
      output[to + 3] = channels === 4 ? current[from + 3] : 255;
      if (output[to + 3] !== 255) allOpaque = false;
    }
    [previous, current] = [current, previous];
  }
  requireThat(options.requireOpaque !== true || allOpaque, 'opaque alpha precondition failed');
  return {
    width, height, bitDepth: 8, colorType: header.colorType, data: output,
    alphaSource: channels === 4 ? 'rgba' : 'rgb-implicit-opaque', allOpaque,
    color: {encoding: Object.hasOwn(metadata, 'sRGB') ? 'srgb-chunk' : 'unlabelled', renderingIntent: metadata.sRGB ?? null, gammaInteger: metadata.gAMA ?? null, chromaticities: metadata.cHRM ?? null},
    physicalDimensions: metadata.pHYs ?? null, chunks,
    pngBytes: input.length, rgbaBytes: output.length, pngSha256: sha256(input), rgbaSha256: sha256(output),
    nativeQualified: false,
  };
}

function cli(args) {
  const fs = require('node:fs'), path = require('node:path');
  const values = {}; let requireOpaque = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--require-opaque') { requireThat(!requireOpaque, 'duplicate option'); requireOpaque = true; }
    else {
      requireThat((arg === '--input' || arg === '--out') && values[arg] === undefined && i + 1 < args.length, 'usage: --input file.png --out NEW_DIRECTORY [--require-opaque]');
      values[arg] = args[++i];
    }
  }
  requireThat(values['--input'] && values['--out'], 'input and fresh output directory are required');
  // Acquire the descriptor without waiting for a FIFO writer, then use fstat
  // on that same descriptor. A path-only stat followed by open has a race.
  requireThat(Number.isInteger(fs.constants.O_NONBLOCK) && fs.constants.O_NONBLOCK > 0, 'CLI requires nonblocking file-open support; Buffer API remains available');
  const fd = fs.openSync(values['--input'], fs.constants.O_RDONLY | fs.constants.O_NONBLOCK);
  let input;
  try {
    const stat = fs.fstatSync(fd);
    requireThat(stat.isFile() && stat.size <= LIMITS.maxInputBytes, 'regular input file within byte bound required');
    input = Buffer.alloc(stat.size); let received = 0;
    while (received < input.length) {
      const n = fs.readSync(fd, input, received, input.length - received, null);
      requireThat(n > 0, 'input shortened while reading'); received += n;
    }
    requireThat(fs.readSync(fd, Buffer.alloc(1), 0, 1, null) === 0, 'input grew while reading');
  } finally { fs.closeSync(fd); }
  const {data, ...metadata} = decodePng8(input, {requireOpaque});
  fs.mkdirSync(values['--out']); // Exclusive; never replace an earlier reduction.
  fs.writeFileSync(path.join(values['--out'], 'pixels.rgba'), data, {flag: 'wx'});
  const receipt = {schema: 'r0040-png8-receipt/1', ...metadata, decoderSha256: sha256(fs.readFileSync(__filename)), nodeVersion: process.version, requireOpaque};
  fs.writeFileSync(path.join(values['--out'], 'receipt.json'), JSON.stringify(receipt, null, 2) + '\n', {flag: 'wx'});
  process.stdout.write(JSON.stringify(receipt) + '\n');
}
module.exports = {decodePng8};
if (require.main === module) {
  try { cli(process.argv.slice(2)); }
  catch (error) { process.stderr.write(error.message + '\n'); process.exitCode = 2; }
}
