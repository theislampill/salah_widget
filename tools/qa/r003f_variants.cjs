'use strict';

const assert = require('node:assert/strict');
const {createHash} = require('node:crypto');

const gainLine = 'const gain=total>0?Math.min(1,ceiling/total):0;';
const outputLoop = 'for(let i=0;i<out.length;i++)out[i]=refined[i]*gain;';
const baseGain = 'const g0=total>0?Math.min(1,ceiling/total):0;';
const workerCall = 'window.SalahMoonRuntime?.installWorkerSource(';
const pinPattern = /const MOON_WORKER_PIN=(\{"bytes":\d+,"sha256":"[a-f0-9]{64}"\});/g;
const sha = bytes => createHash('sha256').update(bytes).digest('hex');

const rules = {
  B0: gainLine,
  B1c: baseGain + 'const gain=Math.max(g0,Math.min(.6,2*g0));',
  B4: baseGain + `
    let gain=g0;
    const yy=Float64Array.from(coverage,(_,i)=>Y[0]*refined[3*i]+Y[1]*refined[3*i+1]+Y[2]*refined[3*i+2]);
    const p=yy.slice().sort()[Math.floor(.995*(yy.length-1))];
    let sum=0,count=0;
    for(let i=0;i<yy.length;i++){
      if(yy[i]>=.25*p&&coverage[i]>.5){sum+=yy[i]/coverage[i];count++;}
    }
    if(count)gain=Math.max(g0,Math.min(.5,.055/(sum/count)));
  `,
  B6: baseGain + 'const gain=Math.max(g0,Math.min(.6,Math.max(1.5*g0,.19)));',
  B2: 'const gain=total>0?Math.min(1,ceiling*(.057/.020)/total):0;',
  NOCAP: baseGain + 'const gain=2*g0;',
  LOWFLOOR: baseGain + 'const gain=Math.min(.6,Math.max(1.5*g0,.19));'
};
const toneLoop = `
  const tint=[.94,1,1.10],ty=Y[0]*tint[0]+Y[1]*tint[1]+Y[2]*tint[2];
  for(let i=0;i<coverage.length;i++){
    const q=[refined[3*i]*gain,refined[3*i+1]*gain,refined[3*i+2]*gain];
    const luminance=Y[0]*q[0]+Y[1]*q[1]+Y[2]*q[2];
    for(let k=0;k<3;k++)out[3*i+k]=Math.max(0,.4*q[k]+.6*luminance*tint[k]/ty);
  }
`;
const candidates = ['B0', 'B1c', 'B4', 'B6', 'B0+T', 'B1c+T', 'B4+T', 'B6+T'];
const blendControls = {
  'shifted-blend': moon => `clamp((${moon}.alt+1)/6)`,
  'step-blend': moon => `(${moon}.alt>-2?1:0)`,
  'reverse-blend': moon => `(${moon}.up>.5&&${moon}.up<.7?0:${moon}.up)`
};
const forceLight = ['moonUp=clamp((moon.alt+2)/6)', 'moonUp=1', 2];

const hostControls = {
  'surface-unavailable': ['function startMoonDetail(){', 'function startMoonDetail(){throw new Error("R003F synthetic surface unavailable");'],
  'leaky-coverage': ['direct[k]*(1-a)+', 'direct[k]*(1-.9*a)+'],
  'limb-bright': ['const rgba=encode(linear,exposure);for(let i=0;i<covered.length;i++)rgba[4*i+3]=covered[i]?255:0;', 'const rgba=encode(linear,exposure);for(let i=0;i<covered.length;i++){if(covered[i]&&i%W>0&&i%W<W-1&&i>=W&&i<W*(H-1)&&(!covered[i-1]||!covered[i+1]||!covered[i-W]||!covered[i+W]))for(let k=0;k<3;k++)rgba[4*i+k]=Math.min(255,rgba[4*i+k]+10);rgba[4*i+3]=covered[i]?255:0;}'],
};

function replaceExact(source, before, after, count = 1) {
  const parts = source.split(before);
  assert.equal(parts.length - 1, count, `R003F overlay anchor count for ${before}`);
  return parts.join(after);
}

function calendarFunction(source) {
  const start = source.indexOf('function calendarProxy(');
  const end = source.indexOf('function blendCalendarBytes(', start);
  assert.ok(start >= 0 && end > start, 'calendarProxy boundaries');
  const code = source.slice(start, end);
  assert.equal(code.split(gainLine).length - 1, 1, 'B0 gain anchor');
  assert.equal(code.split(outputLoop).length - 1, 1, 'B0 output anchor');
  return code;
}

function editCalendar(code, id) {
  const [rule, tone] = id.split('+');
  assert.ok(Object.hasOwn(rules, rule) && (id === rule || id === rule + '+T'), 'unknown calendar arm');
  let out = replaceExact(code, gainLine, rules[rule]);
  if (tone) out = replaceExact(out, outputLoop, toneLoop);
  return out;
}

function inspect(html) {
  const call = html.indexOf(workerCall);
  const end = html.indexOf(');\n', call);
  const initialStart = html.indexOf('<script id="moon-initial-code">');
  const initialEnd = html.indexOf('</script>', initialStart);
  assert.ok(call >= 0 && end > call && initialStart >= 0 && initialEnd > initialStart, 'Moon script boundaries');
  assert.equal(html.split(workerCall).length - 1, 1, 'worker source call anchor');
  const match = [...html.matchAll(pinPattern)];
  assert.equal(match.length, 1, 'Moon worker pin anchor');
  const literalStart = call + workerCall.length;
  const worker = JSON.parse(html.slice(literalStart, end));
  const pin = JSON.parse(match[0][1]);
  assert.deepEqual(pin, {bytes: Buffer.byteLength(worker), sha256: sha(worker)}, 'worker pin does not match source');
  return {worker, pin, pinText: match[0][0], literalStart, end, initialStart, initialEnd};
}

function overlay(html, id, {initial = false, control = null, probeSource = null, initialProbeSource = null} = {}) {
  assert.ok(candidates.includes(id) || id === 'B2' || id === 'NOCAP', 'unknown served arm');
  const info = inspect(html);
  const host = html.slice(info.initialStart, info.initialEnd);
  const hostCode = calendarFunction(host), workerCode = calendarFunction(info.worker);
  assert.equal(hostCode, workerCode, 'B0 host and worker calendar source differ');
  const defects = control ? control.split(',') : [];
  let editedCode = editCalendar(hostCode, id);
  if (probeSource) {
    assert.equal(id, 'B0');
    editedCode = replaceExact(editedCode, 'return out;', probeSource + '\n return out;');
  }
  let worker = replaceExact(info.worker, workerCode, editedCode);
  if (probeSource) {
    const post = 'self.postMessage({kind,id:job.id,identity:job.identity,...r},';
    worker = replaceExact(worker, post, "if(kind==='result')console.info('r003f-declared:'+JSON.stringify({identity:r.physicalIdentity,gains:globalThis.__r003fDeclared}));" + post);
  }
  const pin = {bytes: Buffer.byteLength(worker), sha256: sha(worker)};
  if (id !== 'B0' || probeSource) {
    const literal = JSON.stringify(worker).replace(/<\/script/gi, s => s.replace('/', '\\/'))
      .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
    html = html.slice(0, info.literalStart) + literal + html.slice(info.end);
    if (!defects.includes('worker-only')) html = replaceExact(html, host, replaceExact(host, hostCode, editedCode));
    html = replaceExact(html, info.pinText, 'const MOON_WORKER_PIN=' + JSON.stringify(pin) + ';');
    assert.equal(inspect(html).worker, worker, 'worker literal round trip');
  }
  if (initialProbeSource) {
    assert.ok(id === 'B0' && !control && !probeSource, 'initial gain probe requires a separate B0 replay');
    const anchor = 'result.calendarLinear=calendarLinear;';
    html = replaceExact(html, host, replaceExact(host, anchor, initialProbeSource(hostCode) + anchor));
  }
  for (const defect of defects) {
    if (defect === 'worker-only') continue;
    if (Object.hasOwn(hostControls, defect)) {
      const current = inspect(html);
      const host = html.slice(current.initialStart, current.initialEnd);
      html = replaceExact(html, host, replaceExact(host, ...hostControls[defect]));
    } else if (Object.hasOwn(blendControls, defect)) {
      const weight = blendControls[defect];
      html = replaceExact(html, 'up:moonSky.up,', `up:${weight('moonSky')},`);
      const current = inspect(html);
      const host = html.slice(current.initialStart, current.initialEnd);
      let head = replaceExact(host, 'up:moon.up,phaseDiameter:g.phaseDiameter', `up:${weight('moon')},phaseDiameter:g.phaseDiameter`);
      head = replaceExact(head, 'moon.up===0?calendar:table', 'capture.up===0?calendar:table');
      head = replaceExact(head, 'moon.up>0&&moon.up<1', 'capture.up>0&&capture.up<1');
      head = replaceExact(head, 'moon.up*sp[k]+(1-moon.up)*token[k]', 'capture.up*sp[k]+(1-capture.up)*token[k]');
      html = replaceExact(html, host, head);
    } else {
      assert.equal(defect, 'forced-light', 'unknown native control');
      html = replaceExact(html, ...forceLight);
    }
    assert.deepEqual(inspect(html).pin, pin, 'native control must leave the worker pin bound');
  }
  // Withhold refinement source while retaining the initial receiver and all identity guards.
  if (initial) html = replaceExact(html, workerCall, 'void(0,');
  return {html, pin};
}

const hasBlendControl = control => control?.split(',').some(name => Object.hasOwn(blendControls, name)) ?? false;
module.exports = {sha, candidates, calendarFunction, editCalendar, inspect, overlay, hasBlendControl};
