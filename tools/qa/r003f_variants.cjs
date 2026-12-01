'use strict';

// One executable definition for the browser test copies and headless F-GAIN.
// These transforms never write product bytes. Historical capture receipts keep
// their historical recipe identity; this route has an explicit new version.
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');

const SCHEMA_VERSION = 'r003f-variants-v2';
const ARMS = Object.freeze(['B0', 'B0-T', 'B1c', 'B1c-T', 'B4', 'B4-T', 'B6', 'B6-T']);
const CAPS = Object.freeze({ B1c: .6, B4: .5, B6: .6 });
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const gainLine = 'const gain=total>0?Math.min(1,ceiling/total):0;';
const outputLine = 'for(let i=0;i<out.length;i++)out[i]=refined[i]*gain;';

function percentileLinear(values, q) {
  if (!values.length || !Number.isFinite(q) || q < 0 || q > 1) throw new RangeError('percentile population or probability');
  const sorted = Float64Array.from(values);
  for (const value of sorted) if (!Number.isFinite(value)) throw new RangeError('non-finite percentile sample');
  sorted.sort();
  const h = (sorted.length - 1) * q;
  const lo = Math.floor(h), hi = Math.ceil(h);
  return sorted[lo] + (h - lo) * (sorted[hi] - sorted[lo]);
}

const RULE_METADATA = Object.freeze({
  schemaVersion: SCHEMA_VERSION,
  B0: { ceiling: .020 },
  B2: { ceiling: .057, role: 'rejected physical-equality control', alias: 'control' },
  B1c: { multiplier: 2, cap: .6 },
  B4: { lit: .055, cap: .5, percentile: .995, population: 'all raster samples including zeros',
    method: 'linear interpolation: sorted x, h=(N-1)*q, x[floor(h)]+(h-floor(h))*(x[ceil(h)]-x[floor(h)])' },
  B6: { floor: .19, multiplier: 1.5, cap: .6 },
  T: { desaturation: .6, tint: [.94, 1, 1.10], protectedByteConflict: 'retained for owner decision; never exempt from D1' },
});

const gains = Object.freeze({
  B0: '',
  B1c: 'gain=Math.max(gain,Math.min(.6,2*gain));',
  B4: [
    'const yy=Float64Array.from(coverage,(_,i)=>Y[0]*refined[3*i]+Y[1]*refined[3*i+1]+Y[2]*refined[3*i+2]);',
    `const p=(${percentileLinear.toString()})(yy,.995);`,
    'let sum=0,count=0;',
    'for(let i=0;i<yy.length;i++)if(yy[i]>=.25*p&&coverage[i]>.5){sum+=yy[i]/coverage[i];count++;}',
    'if(count&&sum>0)gain=Math.max(gain,Math.min(.5,.055/(sum/count)));',
  ].join('\n'),
  B6: 'gain=Math.max(gain,Math.min(.6,Math.max(1.5*gain,.19)));',
});
const tone = [
  'const tint=[.94,1,1.10], ty=Y.reduce((sum,w,k)=>sum+w*tint[k],0);',
  'for(let i=0;i<out.length;i+=3){',
  ' const yl=gain*(Y[0]*refined[i]+Y[1]*refined[i+1]+Y[2]*refined[i+2]);',
  ' for(let k=0;k<3;k++)out[i+k]=Math.max(0,.4*refined[i+k]*gain+.6*yl*tint[k]/ty);',
  '}',
].join('\n');

function replaceOne(text, anchor, next) {
  const at = text.indexOf(anchor);
  assert(at >= 0 && text.indexOf(anchor, at + anchor.length) < 0, 'missing or ambiguous anchor: ' + anchor);
  return text.slice(0, at) + next + text.slice(at + anchor.length);
}

function workerPin(source) {
  return 'MOON_WORKER_PIN=' + JSON.stringify({ bytes: Buffer.byteLength(source), sha256: sha(source) });
}

function editCalendar(source, arm) {
  const [rule, cue, extra] = (arm === 'control' ? 'B2' : arm).split('-');
  assert((Object.hasOwn(gains, rule) || rule === 'B2') && (!cue || cue === 'T') && !extra, 'unknown arm: ' + arm);
  if (rule === 'B2') source = replaceOne(source, 'ceiling+=Y[k]*.020*c*a;', 'ceiling+=Y[k]*.057*c*a;');
  else if (gains[rule]) source = replaceOne(source, gainLine, gainLine.replace('const', 'let') + '\n' + gains[rule]);
  return cue ? replaceOne(source, outputLine, tone) : source;
}

function workerMatch(index) {
  const call = /<script id="moon-refinement-code">window\.SalahMoonRuntime(?:\?\.|\.)installWorkerSource\(("(?:(?:\\[\s\S])|[^"\\])*")\)/;
  const match = call.exec(index);
  assert(match, 'inline Moon worker literal missing');
  return match;
}

function workerSource(index) {
  return JSON.parse(workerMatch(index)[1]);
}

function indexFor(index, arm) {
  if (arm === 'B0') return index;
  const match = workerMatch(index), oldHost = index.slice(0, match.index);
  if (arm === 'opacity-mutant') {
    return replaceOne(oldHost, 'premult:sp,coverage:a,opacity:g.opacity',
      'premult:sp.map(value=>.9*value),coverage:.9*a,opacity:g.opacity') + index.slice(match.index);
  }
  const workerOnly = arm === 'B4-worker-only';
  const oldWorker = JSON.parse(match[1]), newWorker = editCalendar(oldWorker, workerOnly ? 'B4' : arm);
  assert.notEqual(newWorker, oldWorker, 'worker arm made no change');
  const newHost = workerOnly ? oldHost : editCalendar(oldHost, arm);
  if (!workerOnly) assert.notEqual(newHost, oldHost, 'initial arm made no change');
  return replaceOne(newHost, workerPin(oldWorker), workerPin(newWorker))
    + match[0].replace(match[1], () => JSON.stringify(newWorker)) + index.slice(match.index + match[0].length);
}

function calendarFn(source) {
  const start = source.indexOf('function calendarProxy(');
  const end = source.indexOf('function blendCalendarBytes(', start);
  assert(start >= 0 && end > start, 'calendar source missing');
  // Materialize only the small function text. A V8 sliced string can otherwise
  // keep the entire generated HTML alive through Function's source retention.
  const code = Buffer.from(source.slice(start, end), 'utf8').toString('utf8');
  return Function(code + '\nreturn calendarProxy;')();
}

function observeCalendar(material, coverage, refined, out, gain, arm, cap, before) {
  // Executed inside a test copy after the unchanged output operator. Recompute
  // B0 from its literal .020 integral, not the candidate's edited ceiling.
  const weights = [.2126, .7152, .0722];
  let ceiling = 0, total = 0, finite = Number.isFinite(gain), coverageUnchanged = coverage.length === before.length;
  for (let i = 0; i < coverage.length; i++) {
    const a = coverage[i];
    finite = finite && Number.isFinite(a) && a >= 0 && a <= 1;
    coverageUnchanged = coverageUnchanged && Object.is(a, before[i]);
    for (let k = 0; k < 3; k++) {
      const c = material[3*i+k], v = refined[3*i+k], output = out[3*i+k];
      finite = finite && Number.isFinite(c) && c >= 0 && c <= 1 && Number.isFinite(v)
        && v >= 0 && v <= a + 1e-6 && Number.isFinite(output) && output >= 0;
      ceiling += weights[k] * .020 * c * a;
      total += weights[k] * v;
    }
  }
  const g0 = total > 0 ? Math.min(1, ceiling / total) : 0;
  let matchesB0Bytes = out.length === refined.length, maxProportionalDeviation = 0, maxLuminanceDeviation = 0;
  for (let i = 0; i < out.length; i += 3) {
    let expectedY = 0, observedY = 0;
    for (let k = 0; k < 3; k++) {
      // Object.is distinguishes signed zero; finite admission excludes NaN.
      matchesB0Bytes = matchesB0Bytes && Object.is(out[i+k], Math.fround(refined[i+k] * g0));
      maxProportionalDeviation = Math.max(maxProportionalDeviation, Math.abs(out[i+k] - refined[i+k] * gain));
      expectedY += weights[k] * refined[i+k] * gain;
      observedY += weights[k] * out[i+k];
    }
    maxLuminanceDeviation = Math.max(maxLuminanceDeviation, Math.abs(expectedY - observedY));
  }
  const protectedToken = cap !== null && g0 >= cap, notBelowB0 = gain >= g0;
  const raisedWithinCap = cap === null ? gain <= 1 : gain <= Math.max(g0, cap);
  const tone = arm.endsWith('-T'), failures = [];
  if (!finite) failures.push('non-finite or inadmissible calendar samples');
  if (!coverageUnchanged) failures.push('calendar transform changed coverage');
  if (!notBelowB0) failures.push('gain below B0');
  if (!raisedWithinCap) failures.push('raised gain exceeds Gmax');
  if (protectedToken && !matchesB0Bytes) failures.push('protected D1 bytes differ from B0');
  if (arm === 'B0' && !matchesB0Bytes) failures.push('B0 bytes differ from literal B0');
  if (!tone && maxProportionalDeviation > 1e-7) failures.push('per-pixel gain is not proportional');
  if (tone && maxLuminanceDeviation > 1e-7) failures.push('tone changed per-pixel luminance');
  return { schemaVersion: 'r003f-calendar-audit-v1', arm, sampleCount: coverage.length,
    g0, gain, cap, physicalTotalY: total, b0CeilingY: ceiling, finite, coverageUnchanged,
    notBelowB0, raisedWithinCap, protectedToken, matchesB0Bytes,
    maxProportionalDeviation, maxLuminanceDeviation, failures,
    verdict: failures.length ? 'FAIL' : total <= 0 ? 'INCONCLUSIVE' : tone && cap === null ? 'OWNER' : 'PASS' };
}

function instrumentCalendar(source, arm, cap) {
  const start = source.indexOf('function calendarProxy('), end = source.indexOf('function blendCalendarBytes(', start);
  assert(start >= 0 && end > start, 'calendar source missing for audit');
  let code = source.slice(start, end);
  code = replaceOne(code, ' const out=new Float32Array(material.length)',
    ' const __r003fCoverageBefore=coverage.slice();\n const out=new Float32Array(material.length)');
  const observation = [
    'try{',
    ' const __r003fPrevious=globalThis.__r003fCalendarAudit;',
    ` const __r003fObservation=(${observeCalendar.toString()})(material,coverage,refined,out,gain,${JSON.stringify(arm)},${JSON.stringify(cap)},__r003fCoverageBefore);`,
    ' __r003fObservation.callSerial=(Number.isSafeInteger(__r003fPrevious?.callSerial)?__r003fPrevious.callSerial:0)+1;',
    ' globalThis.__r003fCalendarAudit=__r003fObservation;',
    '}catch(__r003fError){globalThis.__r003fCalendarAudit={schemaVersion:"r003f-calendar-audit-v1",verdict:"INCONCLUSIVE",reason:"calendar observation failed"};}',
  ].join('\n');
  code = replaceOne(code, ' return out;', observation + '\n return out;');
  return source.slice(0, start) + code + source.slice(end);
}

function auditTransformedIndex(transformedIndex, arm) {
  // Static observation only. It adds arithmetic and metadata, so the acquisition
  // driver must keep motion/frame-timing captures on the uninstrumented route.
  const match = workerMatch(transformedIndex), oldWorker = JSON.parse(match[1]);
  const rule = (arm === 'control' ? 'B2' : arm).split('-')[0];
  const cap = CAPS[rule] ?? (rule === 'B2' ? .6 : null);
  let host = instrumentCalendar(transformedIndex.slice(0, match.index), arm, cap);
  const initial = 'result.calendarLinear=calendarLinear;result.calendarRgba=initialReceiverCodes(calendarTable,scene,size);';
  host = replaceOne(host, initial, initial + '\n'
    + '  globalThis.__r003fCalendarAudit={...globalThis.__r003fCalendarAudit,source:"initial-v5",physicalIdentity:result.physicalIdentity,profileIdentity:result.profileIdentity,scene:result.scene};'
    + '\n  result._r003fCalendarAudit=globalThis.__r003fCalendarAudit;');
  let worker = instrumentCalendar(oldWorker, arm, cap);
  const post = 'self.postMessage({kind,id:job.id,identity:job.identity,...r},';
  worker = replaceOne(worker, post,
    'self.postMessage({kind,id:job.id,identity:job.identity,...r,_r003fCalendarAudit:{...globalThis.__r003fCalendarAudit,source:kind,jobId:job.id,jobIdentity:job.identity,physicalIdentity:r.physicalIdentity,profileIdentity:r.profileIdentity,scene:r.scene}},');
  return replaceOne(host, workerPin(oldWorker), workerPin(worker))
    + match[0].replace(match[1], () => JSON.stringify(worker)) + transformedIndex.slice(match.index + match[0].length);
}

function auditIndex(index, arm) {
  return auditTransformedIndex(indexFor(index, arm), arm);
}

function admitCalendarAudit(observation, expected) {
  const withheld = reason => ({ schemaVersion: 'r003f-calendar-audit-admission-v1', verdict: 'INCONCLUSIVE', reason });
  if (!observation || observation.schemaVersion !== 'r003f-calendar-audit-v1') return withheld('calendar observation missing');
  if (!expected || !expected.physicalIdentity || !expected.profileIdentity || !expected.scene || !expected.source || !expected.arm)
    return withheld('accepted calendar identity missing');
  for (const key of ['physicalIdentity', 'profileIdentity', 'source', 'arm']) {
    if (observation[key] !== expected[key]) return withheld('calendar observation identity differs: ' + key);
  }
  if (JSON.stringify(observation.scene) !== JSON.stringify(expected.scene)) return withheld('calendar observation scene differs');
  if (!['g0', 'gain', 'physicalTotalY', 'b0CeilingY'].every(key => Number.isFinite(observation[key]))
      || observation.physicalTotalY <= 0 || !Number.isSafeInteger(observation.sampleCount) || observation.sampleCount <= 0)
    return withheld('calendar observation has invalid numerical inputs');
  for (const key of ['finite', 'coverageUnchanged', 'notBelowB0', 'raisedWithinCap', 'protectedToken', 'matchesB0Bytes']) {
    if (typeof observation[key] !== 'boolean') return withheld('calendar observation field missing: ' + key);
  }
  const rule = (expected.arm === 'control' ? 'B2' : expected.arm).split('-')[0];
  const cap = CAPS[rule] ?? (rule === 'B2' ? .6 : null);
  if (observation.cap !== cap || observation.g0 < 0 || observation.g0 > 1
      || observation.g0 !== Math.min(1, observation.b0CeilingY / observation.physicalTotalY))
    return withheld('calendar observation integral or cap differs');
  if (observation.protectedToken !== (cap !== null && observation.g0 >= cap)
      || observation.notBelowB0 !== (observation.gain >= observation.g0)
      || observation.raisedWithinCap !== (observation.gain <= (cap === null ? 1 : Math.max(observation.g0, cap))))
    return withheld('calendar observation property flags contradict its measurements');
  const failed = observation.verdict === 'FAIL' || observation.failures?.length || !observation.finite
    || !observation.coverageUnchanged || observation.gain < observation.g0
    || observation.gain > (cap === null ? 1 : Math.max(observation.g0, cap))
    || (cap !== null && observation.g0 >= cap && !observation.matchesB0Bytes)
    || (expected.arm === 'B0' && !observation.matchesB0Bytes);
  return { schemaVersion: 'r003f-calendar-audit-admission-v1', verdict: failed ? 'FAIL'
    : observation.verdict === 'PASS' ? 'PASS' : observation.verdict === 'OWNER' ? 'OWNER' : 'INCONCLUSIVE', observation };
}

module.exports = Object.freeze({ SCHEMA_VERSION, ARMS, CAPS, RULE_METADATA,
  indexFor, workerPin, workerSource, calendarFn, editCalendar, percentileLinear, replaceOne,
  auditIndex, auditTransformedIndex, admitCalendarAudit });
