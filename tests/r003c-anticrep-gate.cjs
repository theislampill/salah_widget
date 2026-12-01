'use strict';
const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { fixture } = require('./weather-no-timetable-fixture.cjs');
const source = fs.readFileSync(path.join(__dirname, '../src/native/index.html'), 'utf8');
const before = 'antiCrep=ray*0.5';
assert.equal(source.split(before).length, 2, 'unique mutation anchor');

async function run(runtime, hash = '') {
  const h = await fixture({ source: runtime, hash });
  h.run(`
    const originalWeatherDecision = weatherDecision;
    weatherDecision = () => {
      const {e, mid, low, humid, fog, total} = __sample;
      const original = originalWeatherDecision();
      const appearanceCode = fog ? 45 : total === 0 ? 0 : total === 1 ? 3 : 2;
      return {...original, appearanceCode, record: {...original.record, units:"c",
        dew:8+14*humid, cloud:100*total, cloudLow:100*low, cloudMid:100*mid, cloudHigh:0}};
    };
    window.SalahNativeSkyHost.cloudLighting = () => ({sun:{altDeg:__sample.e}});
  `);
  return sample => {
    h.ctx.__sample = sample;
    const style = h.select('.c').style;
    style.removeProperty('--anticrep');
    h.run('paint(atmosphere(model()))');
    const published = style.getPropertyValue('--anticrep');
    assert.match(published, /^\d+(?:\.\d+)?$/, 'paint must publish a numeric inline --anticrep');
    return Number(published);
  };
}

function grid(evaluate) {
  const rows = [];
  for (const e of [-2, 0, 2, 5, 8, 15, 30])
    for (const mid of [0, 0.25, 0.45, 0.7, 0.95])
      for (const low of [0, 0.5])
        for (const humid of [0.2, 0.8])
          for (const fog of [false, true]) {
            const sample = {e, mid, low, humid, fog, total: 0.5};
            rows.push({...sample, css: evaluate(sample)});
          }
  return rows;
}

test('R003C S3-02 gate grid, controls and pinned receipt', async t => {
  const evaluate = await run(source);
  const natural = grid(evaluate);
  assert.deepEqual(grid(evaluate), natural);
  const maximum = rows => Math.max(...rows.map(r => r.css));
  const requireMaximum = rows => assert.equal(maximum(rows), 0.20, 'natural --anticrep cap');
  requireMaximum(natural);
  assert.ok(natural.filter(r => r.e <= 0).every(r => r.css === 0));
  const specimen = {e: 15, mid: 0.45, low: 0, humid: 0.8, fog: false, total: 0.5};
  const clearDry = evaluate({...specimen, mid: 0, humid: 0, total: 0});
  const solidOvercast = evaluate({...specimen, mid: 0.95, low: 0.5, total: 1});
  const forced = (await run(source, '&debugOptic=anticrep'))({...specimen, e: -2, mid: 0, total: 0});
  const requireControls = level => assert.deepEqual([clearDry, solidOvercast, level], [0, 0, 0.64]);
  requireControls(forced);
  const weakerForce = await run(mutatePublisher('antiCrep=0.8', 'antiCrep=0.7'), '&debugOptic=anticrep');
  const weakerLevel = weakerForce({...specimen, e: -2, mid: 0, total: 0});
  assert.equal(weakerLevel, 0.56);
  assert.throws(() => requireControls(weakerLevel), assert.AssertionError);
  const mutant = grid(await run(source.replace(before, 'antiCrep=ray')));
  assert.equal(maximum(mutant), 0.40);
  assert.throws(() => requireMaximum(mutant), /natural --anticrep cap/);
  const actual = {
    rows: natural, naturalMax: maximum(natural), clearDry, solidOvercast, forced,
    mutantMax: maximum(mutant), mutantRejected: true, nullDifferences: 0
  };
  const contracts = path.join(__dirname, '../docs/state-contracts');
  const document = fs.readFileSync(path.join(contracts, 'R003C-S3.md'), 'utf8');
  const binding = document.match(/\[retained VM gate table\]\(\.\.\/real-sky\/evidence\/R003C\/s3-gate\.json\)[^.]+\. SHA-256\s+`([a-f0-9]{64})`/s);
  assert.ok(binding, 'S3 contract must bind the retained gate table');
  const bytes = fs.readFileSync(path.join(contracts, '../real-sky/evidence/R003C/s3-gate.json'));
  assert.equal(createHash('sha256').update(bytes).digest('hex'), binding[1], 'retained gate table digest');
  const pinned = JSON.parse(bytes);
  const requireReceipt = row => assert.deepEqual(row, pinned, 'fresh gate grid and controls must match the retained table');
  requireReceipt(actual);
  const ramp = grid(await run(mutatePublisher('clamp(sm.altDeg/8)*broken', 'clamp(sm.altDeg/7)*broken')));
  assert.throws(() => requireReceipt({...actual, rows: ramp}), /must match the retained table/);
  t.diagnostic(`${natural.length} rows matched; natural max ${actual.naturalMax}, forced ${forced}, half-factor mutant ${actual.mutantMax}; clear-dry ${clearDry}, solid overcast ${solidOvercast}`);
});

function mutatePublisher(expression, replacement) {
  assert.equal(source.split(expression).length, 2, 'unique paint mutation anchor');
  return source.replace(expression, replacement);
}

test('S3-02 distinguishes an absent inline scalar from a fresh zero write', async () => {
  const zero = {e: -2, mid: 0.45, low: 0, humid: 0.8, fog: false, total: 0.5};
  assert.equal((await run(source))(zero), 0);
  const expression = '(0.8*A.antiCrep).toFixed(3)';
  const blankAtZero = await run(mutatePublisher(expression, `A.antiCrep === 0 ? "" : ${expression}`));
  assert.equal(blankAtZero({...zero, e: 15}), 0.2, 'mutant still publishes a positive scalar');
  assert.throws(() => blankAtZero(zero), /paint must publish a numeric inline --anticrep/);
});

test('S3-03 checks the published fan x for the illustrative prayer clock', async t => {
  function check(h) {
    h.clock.wall = Date.parse('2026-09-08T15:55:00Z');
    const [noon, time, x] = JSON.parse(h.run(`(() => {
      today.timings.Dhuhr = '12:00';
      const prayer = model();
      const style = document.querySelector('.c').style;
      style.removeProperty('--antix');
      paint(atmosphere(prayer));
      return JSON.stringify([prayer.noon, prayer.nowAbs, style.getPropertyValue('--antix')]);
    })()`));
    assert.deepEqual([noon, time], [720, 18 * 60 + 55], 'illustrative noon and prayer clock');
    assert.equal(x, '24.6%', 'paint must publish the illustrative inline --antix');
    return x;
  }
  t.diagnostic(`published --antix: ${check(await fixture({source}))}`);
  const constant = await fixture({source: mutatePublisher('A.antiX.toFixed(1)+"%"', '"50%"')});
  assert.throws(() => check(constant), /paint must publish the illustrative inline --antix/);
});
