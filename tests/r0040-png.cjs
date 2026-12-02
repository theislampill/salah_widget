'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const {createHash} = require('node:crypto');
const {decodePng8} = require('../tools/qa/r0040/png.cjs');
const signature = Buffer.from('89504e470d0a1a0a', 'hex');
const digest = b => createHash('sha256').update(b).digest('hex');

// Independent bitwise fixture CRC; the decoder uses Node's built-in CRC.
function crc(bytes) {
  let value = 0xffffffff;
  for (const byte of bytes) {
    value ^= byte;
    for (let bit = 0; bit < 8; bit++) value = (value >>> 1) ^ ((value & 1) ? 0xedb88320 : 0);
  }
  return (value ^ 0xffffffff) >>> 0;
}
function chunk(type, data = Buffer.alloc(0)) {
  const head = Buffer.alloc(8), tail = Buffer.alloc(4);
  head.writeUInt32BE(data.length); head.write(type, 4, 4, 'latin1');
  tail.writeUInt32BE(crc(Buffer.concat([head.subarray(4), data])));
  return Buffer.concat([head, data, tail]);
}
function ihdr({width = 2, height = 2, depth = 8, type = 6, compression = 0, filter = 0, interlace = 0} = {}) {
  const b = Buffer.alloc(13);
  b.writeUInt32BE(width); b.writeUInt32BE(height, 4);
  b.set([depth, type, compression, filter, interlace], 8);
  return chunk('IHDR', b);
}
const rgba = [3, 117, 251, 255, 201, 0, 77, 128, 254, 13, 64, 0, 80, 96, 241, 254];
const rgb = [3, 117, 251, 201, 0, 77, 254, 13, 64, 80, 96, 241];
const raw = Buffer.from([0, ...rgba.slice(0, 8), 0, ...rgba.slice(8)]);
const compressed = zlib.deflateSync(raw);
function png({header = ihdr(), middle = [], data = compressed, after = [], end = chunk('IEND')} = {}) {
  return Buffer.concat([signature, header, ...middle, chunk('IDAT', data), ...after, end]);
}
function paeth(a, b, c) {
  const distances = [Math.abs(b - c), Math.abs(a - c), Math.abs(a + b - 2 * c)];
  return [a, b, c][distances.indexOf(Math.min(...distances))];
}
function filtered(samples, bpp, filters) {
  const rows = [];
  for (let y = 0; y < 2; y++) {
    const row = [filters[y]], f = filters[y];
    for (let x = 0; x < 2 * bpp; x++) {
      const n = y * 2 * bpp + x;
      const left = x < bpp ? 0 : samples[n - bpp];
      const above = y === 0 ? 0 : samples[n - 2 * bpp];
      const corner = y === 0 || x < bpp ? 0 : samples[n - 3 * bpp];
      const prediction = [0, left, above, Math.floor((left + above) / 2), paeth(left, above, corner)][f];
      row.push((samples[n] - prediction + 256) % 256);
    }
    rows.push(Buffer.from(row));
  }
  return Buffer.concat(rows);
}
function uints(...values) { const b = Buffer.alloc(values.length * 4); values.forEach((v, i) => b.writeUInt32BE(v, 4 * i)); return b; }
const srgbChrm = [31270, 32900, 64000, 33000, 30000, 60000, 15000, 6000];

test('known CRC vector and exact straight RGBA samples survive all five filters', () => {
  assert.equal(crc(Buffer.from('123456789')), 0xcbf43926);
  for (let f = 0; f < 5; f++) {
    const input = png({data: zlib.deflateSync(filtered(rgba, 4, [f, f]))});
    const out = decodePng8(input);
    assert.deepEqual([...out.data], rgba, `filter ${f}`);
    assert.equal(out.width, 2); assert.equal(out.height, 2);
    assert.equal(out.allOpaque, false); assert.equal(out.alphaSource, 'rgba');
    assert.equal(out.pngSha256, digest(input)); assert.equal(out.rgbaSha256, digest(Buffer.from(rgba)));
    assert.equal(out.nativeQualified, false);
  }
});

test('RGB has explicit opaque alpha; channel stride is correct for every filter', () => {
  const expected = rgb.flatMap((v, i) => i % 3 === 2 ? [v, 255] : [v]);
  for (let f = 0; f < 5; f++) {
    const out = decodePng8(png({header: ihdr({type: 2}), data: zlib.deflateSync(filtered(rgb, 3, [f, f]))}), {requireOpaque: true});
    assert.deepEqual([...out.data], expected); assert.equal(out.allOpaque, true);
    assert.equal(out.alphaSource, 'rgb-implicit-opaque');
  }
});

test('consecutive split IDAT including empty chunks is one complete stream', () => {
  const input = Buffer.concat([signature, ihdr(), chunk('IDAT'), chunk('IDAT', compressed.subarray(0, 5)), chunk('IDAT', compressed.subarray(5)), chunk('IEND')]);
  assert.deepEqual([...decodePng8(input).data], rgba);
});

test('opaque admission is strict and does not flatten, premultiply, or repair alpha', () => {
  assert.throws(() => decodePng8(png(), {requireOpaque: true}), /opaque/i);
  const pixels = rgba.map((v, i) => i % 4 === 3 ? 255 : v);
  assert.equal(decodePng8(png({data: zlib.deflateSync(filtered(pixels, 4, [0, 0]))}), {requireOpaque: true}).allOpaque, true);
  assert.throws(() => decodePng8(png(), {requireOpaque: 'true'}), /requireOpaque/);
});

test('unlabelled or gamma-only data is not silently declared sRGB', () => {
  assert.equal(decodePng8(png()).color.encoding, 'unlabelled');
  const g = decodePng8(png({middle: [chunk('gAMA', uints(45455)), chunk('cHRM', uints(...srgbChrm))]}));
  assert.equal(g.color.encoding, 'unlabelled'); assert.equal(g.color.gammaInteger, 45455);
  assert.deepEqual(g.color.chromaticities, srgbChrm);
  const s = decodePng8(png({middle: [chunk('sRGB', Buffer.from([0])), chunk('gAMA', uints(45455)), chunk('cHRM', uints(...srgbChrm)), chunk('pHYs', Buffer.concat([uints(3780, 3780), Buffer.from([1])]))]}));
  assert.equal(s.color.encoding, 'srgb-chunk'); assert.equal(s.color.renderingIntent, 0);
  assert.deepEqual(s.physicalDimensions, {x: 3780, y: 3780, unit: 1});
  assert.deepEqual([...s.data], rgba);
});

test('full signature and every critical/ancillary CRC are validated', () => {
  for (let i = 0; i < signature.length; i++) { const b = png(); b[i] ^= 1; assert.throws(() => decodePng8(b), /signature/i); }
  for (const type of ['IHDR', 'IDAT', 'IEND', 'gAMA']) {
    const b = png({middle: [chunk('gAMA', uints(45455))]});
    const pos = b.indexOf(Buffer.from(type)), len = b.readUInt32BE(pos - 4);
    b[pos + 4 + len] ^= 1;
    assert.throws(() => decodePng8(b), /CRC/);
  }
});

test('truncation, trailing bytes, chunk bounds and excessive chunk lengths fail', () => {
  const full = png();
  for (const n of [0, 1, 7, 8, 10, 20, full.length - 1, full.length - 12]) assert.throws(() => decodePng8(full.subarray(0, n)));
  assert.throws(() => decodePng8(Buffer.concat([full, Buffer.from([0])])), /trailing/i);
  const huge = png(); huge.writeUInt32BE(0x80000000, 8); assert.throws(() => decodePng8(huge), /length/i);
  const long = png(); long.writeUInt32BE(999999, 8); assert.throws(() => decodePng8(long), /truncated|bounds/i);
});

test('critical ordering and singleton declarations cannot be ambiguous', () => {
  const invalid = [
    Buffer.concat([signature, chunk('IDAT', compressed), ihdr(), chunk('IEND')]),
    png({middle: [ihdr()]}),
    png({after: [chunk('gAMA', uints(45455)), chunk('IDAT', compressed)]}),
    png({middle: [chunk('sRGB', Buffer.from([0])), chunk('sRGB', Buffer.from([0]))]}),
    Buffer.concat([signature, ihdr(), chunk('IEND')]),
    png({end: chunk('IEND', Buffer.from([0]))}),
    png({middle: [chunk('sRgB', Buffer.from([0]))]}),
    png({middle: [chunk('A1CD')]}),
  ];
  for (const b of invalid) assert.throws(() => decodePng8(b));
});

test('unsupported sample/colour/animation interpretations are refused, never normalized', () => {
  for (const depth of [1, 2, 4, 16]) assert.throws(() => decodePng8(png({header: ihdr({depth})})), /8.bit/i);
  for (const type of [0, 3, 4]) assert.throws(() => decodePng8(png({header: ihdr({type})})), /RGB/);
  for (const field of ['compression', 'filter', 'interlace']) assert.throws(() => decodePng8(png({header: ihdr({[field]: 1})})));
  for (const type of ['tRNS', 'iCCP', 'cICP', 'sBIT', 'acTL', 'fcTL', 'fdAT', 'PLTE', 'mDCV', 'cLLI', 'tEXt', 'vpAg', 'ABCD']) {
    assert.throws(() => decodePng8(png({middle: [chunk(type)]})), /unsupported/i, type);
  }
});

test('metadata sizes, invalid values, colour contradictions and late metadata fail', () => {
  const meta = [
    [chunk('sRGB')], [chunk('sRGB', Buffer.from([4]))], [chunk('gAMA', uints(0))],
    [chunk('gAMA', Buffer.alloc(3))], [chunk('cHRM', Buffer.alloc(31))],
    [chunk('sRGB', Buffer.from([0])), chunk('gAMA', uints(50000))],
    [chunk('sRGB', Buffer.from([0])), chunk('cHRM', uints(...srgbChrm.map((v, i) => v + (i === 0 ? 1 : 0))))],
    [chunk('pHYs', Buffer.concat([uints(1, 1), Buffer.from([2])]))],
    [chunk('pHYs', Buffer.alloc(8))],
  ];
  for (const middle of meta) assert.throws(() => decodePng8(png({middle})));
  assert.throws(() => decodePng8(png({after: [chunk('sRGB', Buffer.from([0]))]})), /precede.*IDAT/i);
});

test('complete zlib stream and exact decoded byte count are required', () => {
  const invalid = [compressed.subarray(0, compressed.length - 1), Buffer.concat([compressed, Buffer.from([0])]), Buffer.concat([compressed, compressed]), zlib.deflateSync(raw.subarray(0, -1)), zlib.deflateSync(Buffer.concat([raw, Buffer.from([0])])), Buffer.from([0, 0, 0])];
  for (const data of invalid) assert.throws(() => decodePng8(png({data})), /zlib|length|stream|deflate/i);
  const badAdler = Buffer.from(compressed); badAdler[badAdler.length - 1] ^= 1;
  assert.throws(() => decodePng8(png({data: badAdler})), /zlib|deflate/i);
  const dictionary = zlib.deflateSync(raw, {dictionary: Buffer.from('fixture')});
  assert.throws(() => decodePng8(png({data: dictionary})), /dictionary|zlib/i);
});

test('PNG metadata integers respect the specified unsigned 31-bit range', () => {
  const invalid = [
    chunk('gAMA', uints(0x80000000)),
    chunk('cHRM', uints(0x80000000, ...srgbChrm.slice(1))),
    chunk('pHYs', Buffer.concat([uints(0x80000000, 1), Buffer.from([1])])),
    chunk('pHYs', Buffer.concat([uints(1, 0x80000000), Buffer.from([1])])),
  ];
  for (const item of invalid) assert.throws(() => decodePng8(png({middle: [item]})), /integer range/);
});

test('unknown scanline filter fails rather than behaving like None', () => {
  for (const position of [0, 9]) {
    const b = Buffer.from(raw); b[position] = 5;
    assert.throws(() => decodePng8(png({data: zlib.deflateSync(b)})), /filter/i);
  }
});

test('trusted resource bounds reject oversized declarations before output allocation', () => {
  assert.throws(() => decodePng8(png(), {maxPixels: 3}), /pixel/i);
  assert.throws(() => decodePng8(png(), {maxInputBytes: 8}), /input/i);
  assert.throws(() => decodePng8(png(), {maxChunks: 2}), /chunk/i);
  assert.throws(() => decodePng8(png(), {toString: 1}), /unknown option/);
  for (const value of [0, -1, NaN, Infinity, '4', 1.5]) assert.throws(() => decodePng8(png(), {maxPixels: value}), /maxPixels/);
  for (const width of [0, 0x80000000]) assert.throws(() => decodePng8(png({header: ihdr({width})})), /dimension/i);
  assert.throws(() => decodePng8(png({header: ihdr({width: 0x7fffffff, height: 0x7fffffff})})), /pixel|dimension/i);
});

test('CLI retains exact bytes, metadata and digests and refuses an existing output', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r0040-png-'));
  try {
    const input = path.join(dir, 'input.png'), out = path.join(dir, 'decoded'); fs.writeFileSync(input, png());
    const cli = path.resolve(__dirname, '../tools/qa/r0040/png.cjs');
    const first = spawnSync(process.execPath, [cli, '--input', input, '--out', out], {encoding: 'utf8', timeout: 5000});
    if (!(Number.isInteger(fs.constants.O_NONBLOCK) && fs.constants.O_NONBLOCK > 0)) {
      // The received CLI explicitly excludes hosts without this capability;
      // its separately exercised Buffer API is the Windows campaign interface.
      assert.equal(first.status, 2, first.stderr);
      assert.match(first.stderr, /nonblocking file-open support/);
      assert.equal(fs.existsSync(out), false);
      return;
    }
    assert.equal(first.status, 0, first.stderr);
    assert.deepEqual([...fs.readFileSync(path.join(out, 'pixels.rgba'))], rgba);
    const receipt = JSON.parse(fs.readFileSync(path.join(out, 'receipt.json')));
    assert.equal(receipt.nativeQualified, false); assert.equal(receipt.color.encoding, 'unlabelled');
    assert.equal(receipt.rgbaSha256, digest(Buffer.from(rgba))); assert.equal(receipt.pngSha256, digest(png()));
    const second = spawnSync(process.execPath, [cli, '--input', input, '--out', out], {encoding: 'utf8', timeout: 5000});
    assert.notEqual(second.status, 0); assert.deepEqual([...fs.readFileSync(path.join(out, 'pixels.rgba'))], rgba);
  } finally { fs.rmSync(dir, {recursive: true}); }
});

test('CLI rejects directories and POSIX FIFOs without waiting for data', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r0040-png-special-'));
  try {
    const cases = [{name: 'directory', input: dir}];
    if (process.platform !== 'win32') {
      const fifo = path.join(dir, 'no-writer.fifo');
      const make = spawnSync('mkfifo', [fifo], {encoding: 'utf8', timeout: 3000});
      assert.equal(make.status, 0, make.stderr);
      cases.push({name: 'fifo-with-no-writer', input: fifo});
    }
    t.diagnostic(JSON.stringify({platform: process.platform, exercisedInputs: cases.map(c => c.name)}));
    for (const {name, input} of cases) {
      const out = path.join(dir, 'out-' + name);
      const run = spawnSync(process.execPath, [path.resolve(__dirname, '../tools/qa/r0040/png.cjs'), '--input', input, '--out', out], {encoding: 'utf8', timeout: 3000});
      assert.equal(run.error, undefined, name + ' must return without external timeout');
      assert.equal(run.status, 2, run.stderr);
      assert.equal(fs.existsSync(out), false);
    }
  } finally { fs.rmSync(dir, {recursive: true}); }
});
