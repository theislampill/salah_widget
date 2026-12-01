'use strict';

// Seeded defects for served test copies only. Normal candidate mathematics is
// defined exclusively in r003f_variants.cjs; no product file is written here.
const assert = require('node:assert/strict');
const variants = require('./r003f_variants.cjs');

const schemaVersion = 'r003f-control-variants-v1';
const CONTROL_METADATA = Object.freeze({
  B2: { rows: ['F-GAIN', 'F-D'], scope: 'calendar scalar in initial and worker',
    description: 'Literal rejected .057 ceiling, using the canonical B2 transform',
    arm: 'B0', fixture: 'f=.08, both senses; same-altitude physical reference',
    expectedCapForCounterexample: .6, auditArm: 'requested arm' },
  'B4-worker-only': { rows: ['F-SURF'], scope: 'worker calendar only; initial stays B0',
    description: 'Use the canonical B4-worker-only variant to omit the initial-tier rule',
    arm: 'B4', fixture: 'matched initial/refined cells with B4 above the B0 gain', auditArm: 'B4' },
  NOCAP: { rows: ['F-GAIN', 'F-D'], scope: 'calendar scalar in initial and worker',
    description: 'Uncapped 2*g0; does not replace g0 with a fixed unit gain',
    fixture: 'f=.08 with B1c, where 2*g0 exceeds .6 and remains below physical' },
  LOWFLOOR: { rows: ['F-GAIN', 'F-KT'], scope: 'calendar scalar in initial and worker',
    description: 'Half of the literal B0 gain, so every positive surface is below B0',
    fixture: 'B6 at any positive physical surface' },
  'per-pixel-floor': { rows: ['F-KT', 'F-INV-4'], scope: 'calendar output in initial and worker',
    description: 'A .04*coverage floor per channel, bounded by that physical channel to reach the native receiver',
    fixture: 'f=.5 or .85 with a nonempty reference lit aperture' },
  'terminator-gamma': { rows: ['F-INV-5'], scope: 'calendar output in initial and worker',
    description: 'Square coverage-normalized luminance while preserving channel ratios',
    fixture: 'f=.15 through .85, same reference masks, every crossing retained' },
  'shifted-blend': { rows: ['F-DB'], scope: 'native capture and first-paint surface blend only',
    description: 'Use clamp((alt+1)/6) while physical-light eligibility remains unchanged',
    fixture: 'alt=-1.95 or -1.5, Sun<-3, f>.02 and presentable surface' },
  'step-blend': { rows: ['F-DB', 'F-TR-2'], scope: 'native capture and first-paint surface blend only',
    description: 'Step surface blend from zero to one immediately above -2 degrees',
    fixture: 'paired complete B0/candidate geometry-minute sequence across -2 through +4' },
  'reverse-blend': { rows: ['F-TR-1'], scope: 'native capture and first-paint surface blend only',
    description: 'Reset surface blend to zero in the interior .5<up<.7 band',
    fixture: 'ordered static altitude sequence including +1,+2,+3 degrees' },
  'forced-light': { rows: ['F-INV-1'], scope: 'both native lunar-presentation owners',
    description: 'Force moonUp=1 in the light-eligibility calculation',
    fixture: 'alt=-20, Sun<-3, f>.02 and presentable surface' },
  'leaky-coverage': { rows: ['F-INV-3'], scope: 'shared initial/refined foreground pixel join',
    description: 'Scale admitted pixel coverage by .9 before direct-light occlusion',
    fixture: 'opaque dark aperture with a coincident star in the Moon-hidden capture' },
  limb10: { rows: ['F-OUT-1'], scope: 'encoded initial/refined local lunar coverage boundary',
    description: 'Add ten sRGB codes to each covered boundary pixel, saturating at 255; leave alpha unchanged',
    fixture: 'native owner census lists every resulting changed pixel outside 1.06 R, if any',
    limitation: 'This control does not guarantee that a coverage boundary lies outside 1.06 R' },
  'sky-tint1': { rows: ['F-INV-2'], scope: 'putImageData on real-sky-canvas and real-sky-preview',
    description: 'Clone each target image and add one red sRGB code, saturating at 255; preserve source pixels and alpha',
    tiers: ['refined'], fixture: 'B0, f=.85, alt=-20; compare pixels outside the lunar influence region' },
});

function replaceExact(source, before, after, count = 1) {
  const pieces = source.split(before);
  assert.equal(pieces.length - 1, count, 'missing or ambiguous control anchor: ' + before);
  return pieces.join(after);
}

function mapSources(index, hostEdit, workerEdit = source => source) {
  const call = /<script id="moon-refinement-code">window\.SalahMoonRuntime(?:\?\.|\.)installWorkerSource\(("(?:(?:\\[\s\S])|[^"\\])*")\)/;
  const match = call.exec(index);
  assert(match, 'inline Moon worker source missing');
  const oldWorker = variants.workerSource(index), worker = workerEdit(oldWorker);
  let host = hostEdit(index.slice(0, match.index));
  // Check the old binding even for controls confined to the host.
  assert.equal(host.split(variants.workerPin(oldWorker)).length - 1, 1, 'worker source pin missing or ambiguous');
  if (worker !== oldWorker) host = variants.replaceOne(host, variants.workerPin(oldWorker), variants.workerPin(worker));
  return host + match[0].replace(match[1], () => JSON.stringify(worker)) + index.slice(match.index + match[0].length);
}

function calendarEdit(source, edit) {
  const first = source.indexOf('function calendarProxy(');
  const last = source.indexOf('function blendCalendarBytes(', first);
  assert(first >= 0 && last > first, 'calendar control boundaries missing');
  return source.slice(0, first) + edit(source.slice(first, last)) + source.slice(last);
}

function setGain(source, expression) {
  const immutable = 'const gain=total>0?Math.min(1,ceiling/total):0;';
  if (source.includes(immutable)) source = variants.replaceOne(source, immutable, immutable.replace('const', 'let'));
  const marker = source.includes('const tint=[.94,1,1.10], ty=')
    ? 'const tint=[.94,1,1.10], ty=' : 'for(let i=0;i<out.length;i++)out[i]=refined[i]*gain;';
  return variants.replaceOne(source, marker, 'gain=' + expression + ';\n' + marker);
}

function calendarDefect(source, control) {
  return calendarEdit(source, code => {
    const base = '(total>0?Math.min(1,ceiling/total):0)';
    if (control === 'NOCAP') return setGain(code, '2*' + base);
    if (control === 'LOWFLOOR') return setGain(code, '.5*' + base);
    const change = control === 'per-pixel-floor'
      ? 'for(let i=0;i<out.length;i++)out[i]=Math.min(refined[i],Math.max(out[i],.04*coverage[Math.floor(i/3)]));'
      : 'for(let i=0;i<coverage.length;i++){const a=coverage[i],y=Y[0]*out[3*i]+Y[1]*out[3*i+1]+Y[2]*out[3*i+2],factor=a>0?y/a:0;for(let k=0;k<3;k++)out[3*i+k]*=factor;}';
    return variants.replaceOne(code, ' return out;', change + '\n return out;');
  });
}

function blendExpression(control, moon) {
  if (control === 'shifted-blend') return `clamp((${moon}.alt+1)/6)`;
  if (control === 'step-blend') return `(${moon}.alt>-2?1:0)`;
  return `(${moon}.up>.5&&${moon}.up<.7?0:${moon}.up)`;
}

function blendDefect(host, control) {
  host = variants.replaceOne(host, 'up:moonSky.up,', 'up:' + blendExpression(control, 'moonSky') + ',');
  host = variants.replaceOne(host, 'up:moon.up,phaseDiameter:g.phaseDiameter',
    'up:' + blendExpression(control, 'moon') + ',phaseDiameter:g.phaseDiameter');
  host = variants.replaceOne(host, 'moon.up===0?calendar:table', 'capture.up===0?calendar:table');
  host = variants.replaceOne(host, 'moon.up>0&&moon.up<1', 'capture.up>0&&capture.up<1');
  return variants.replaceOne(host, 'moon.up*sp[k]+(1-moon.up)*token[k]', 'capture.up*sp[k]+(1-capture.up)*token[k]');
}

function brightenLimb10(rgba, covered, width, height) {
  if (rgba.length !== 4 * covered.length || covered.length !== width * height) throw new RangeError('limb control geometry');
  for (let i = 0; i < covered.length; i++) {
    if (!covered[i]) continue;
    const x = i % width, y = Math.floor(i / width);
    if (x === 0 || x + 1 === width || y === 0 || y + 1 === height
        || !covered[i - 1] || !covered[i + 1] || !covered[i - width] || !covered[i + width]) {
      for (let k = 0; k < 3; k++) rgba[4*i+k] = Math.min(255, rgba[4*i+k] + 10);
    }
  }
  return rgba;
}

function limbDefect(host) {
  const detail = 'const rgba=encode(linear,exposure);for(let i=0;i<covered.length;i++)rgba[4*i+3]=covered[i]?255:0;';
  const head = 'const rgba=support.encode(linear,E);for(let i=0;i<covered.length;i++)rgba[4*i+3]=covered[i]?255:0;';
  const injected = `\n(${brightenLimb10.toString()})(rgba,covered,W,H);`;
  host = variants.replaceOne(host, detail, detail + injected);
  return variants.replaceOne(host, head, head + injected);
}

function installSkyTint1() {
  const prototype = CanvasRenderingContext2D.prototype;
  const original = prototype.putImageData;
  prototype.putImageData = function(image, ...position) {
    const classes = this.canvas?.classList;
    if (classes && (classes.contains('real-sky-canvas') || classes.contains('real-sky-preview'))) {
      const data = new Uint8ClampedArray(image.data);
      for (let i = 0; i < data.length; i += 4) data[i] = Math.min(255, data[i] + 1);
      const replacement = new ImageData(data, image.width, image.height, { colorSpace: image.colorSpace });
      return Reflect.apply(original, this, [replacement, ...position]);
    }
    return Reflect.apply(original, this, [image, ...position]);
  };
}

function controlIndex(index, arm, control, { audit = false } = {}) {
  assert(variants.ARMS.includes(arm), 'control requires one normative candidate arm');
  assert(Object.hasOwn(CONTROL_METADATA, control), 'unknown R003F native control: ' + control);
  assert(typeof audit === 'boolean', 'audit selection must be boolean');
  let output;
  if (control === 'B4-worker-only') {
    assert.equal(arm, 'B4', 'worker-only control starts from B4');
    output = variants.indexFor(index, 'B4-worker-only');
  } else if (control === 'B2') {
    assert.equal(arm, 'B0', 'literal B2 control starts from B0');
    output = variants.indexFor(index, 'B2');
  } else {
    output = variants.indexFor(index, arm);
    if (['NOCAP', 'LOWFLOOR', 'per-pixel-floor', 'terminator-gamma'].includes(control)) {
      output = mapSources(output, source => calendarDefect(source, control), source => calendarDefect(source, control));
    } else if (['shifted-blend', 'step-blend', 'reverse-blend'].includes(control)) {
      output = mapSources(output, source => blendDefect(source, control));
    } else if (control === 'forced-light') {
      output = mapSources(output, source => replaceExact(source, 'moonUp=clamp((moon.alt+2)/6)', 'moonUp=1', 2));
    } else if (control === 'leaky-coverage') {
      output = mapSources(output, source => variants.replaceOne(source, ' const ma=a*opacity,ca=cloud[3],out=[0,0,0];',
        ' a*=.9;\n const ma=a*opacity,ca=cloud[3],out=[0,0,0];'));
    } else if (control === 'limb10') {
      output = mapSources(output, limbDefect);
    } else if (control === 'sky-tint1') {
      output = variants.replaceOne(output, '<head>',
        '<head>\n<script id="r003f-sky-tint1">(' + installSkyTint1.toString() + ')();</script>');
    }
  }
  assert.notEqual(output, variants.indexFor(index, arm), 'control made no executable change');
  return audit ? variants.auditTransformedIndex(output, arm) : output;
}

module.exports = Object.freeze({ schemaVersion, SCHEMA_VERSION: schemaVersion, CONTROL_METADATA, controlIndex });
