'use strict';

// Issue 145, baseline acceptance probes. Run explicitly: node --test tests/r0040-rain-red.cjs.
// It intentionally exits 1 on main. CSS/pixel rows also need the native browser recipe.
const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {scene} = require('./weather-renewal-fixture.cjs');

// R0028 rowInventory reads the column-zero literal test/later registrations below.
const later = process.argv.includes('--phase1') ? () => {} : test;
const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'src/native/index.html'), 'utf8');
const read = (h, expression) => JSON.parse(h.run(`JSON.stringify(${expression})`));
const round = (value, places = 3) => +value.toFixed(places);

async function rain({amount = 1.25, interval = 900, code = 63, wind = 5, direction = 270,
  gust = wind, hash = '', preview = false, sourceOverride} = {}) {
  const {h} = await scene({code, interval, hash, source: sourceOverride, precipitation: amount,
    mutate(_fixture, body) {
      Object.assign(body.current, {precipitation: amount, wind_speed_10m: wind,
        wind_direction_10m: direction, wind_gusts_10m: gust});
      return body;
    }});
  if (preview) h.run('ADVANCING=true; weather={...weather,src:"forecast",previewRange:null}; _wxDecisionCache=null');
  const result = read(h, `(() => {
    const d = weatherDecision(), a = atmosphere(model());
    return {lane:d.lane, eligible:!!d.record, amount:d.record?.precip, exactNull:d.record?.precip===null, gust:d.record?.gust,
      rate:d.model.quantity?.averageRateMmH, precip:d.visualPermissions.rain, renderCode:d.renderCode, appearance:d.appearanceCode,
      amountState:d.model.state, observed:d.observedPresent, note:d.modelDowngrade,
      label:a.info.label, opacity:a.rainOp, slant:a.rainSlant};
  })()`);
  assert(result.eligible, 'scene must reach the weather decision with an eligible synthetic record');
  return {h, result};
}

function dropPopulation(h) {
  return read(h, `(() => {
    const fx = document.getElementById("wxfx");
    if (!fx.children.some(x => x.className === "drop")) buildWeather();
    return fx.children.filter(x => x.className === "drop").map(x => ({
      left:x.style.left, height:x.style.height, width:x.style.width || "1.5px", duration:parseFloat(x.style.animationDuration)
    }));
  })()`);
}

const phase = (seconds, duration) => seconds / duration - Math.round(seconds / duration);
const opacityAt = rate => Math.min(1, 0.42 + 0.6 * Math.max(0, Math.min(1, (rate / 4 - 0.1) / 6)));
const centreAngle = distance => Math.atan2(Math.abs(distance), 142) * 180 / Math.PI;

later('R40-D1 four rates do not reuse a fixed set of repeating spawn columns (Phase 3 RED)', async t => {
  const rows = [];
  for (const amount of [0.3, 1.25, 3, 5]) {
    const {h, result} = await rain({amount});
    assert.equal(result.precip, true);
    const first = dropPopulation(h);
    assert(first.length, 'positive control must reach an emitting scene');
    h.clock.wall += 4200;
    h.clock.now += 4200;
    h.run('render()');
    const next = dropPopulation(h);
    const repeated = first.filter(x => Number.isFinite(x.duration) &&
      Math.abs(phase(4.2, x.duration)) < 1e-6 && next.some(y => x.left === y.left && x.duration === y.duration));
    rows.push({amount, population: first.length, fixedAt42s: repeated.length});
  }
  t.diagnostic(JSON.stringify(rows));
  assert(rows.every(row => row.fixedAt42s / row.population < 0.1), 'fixed spawn column and phase recur at 4.2 s');
});

later('R40-D2 rate changes geometry, beyond opacity (Phase 3 RED)', async t => {
  const rows = [];
  for (const amount of [0.3, 1.25, 3]) {
    const {h, result} = await rain({amount, wind: 0});
    rows.push({amount, opacity: result.opacity, shape: dropPopulation(h).map(x => [x.height, x.duration, x.width])});
  }
  t.diagnostic(JSON.stringify(rows.map(row => ({amount: row.amount, opacity: row.opacity, count: row.shape.length,
    lengths: [...new Set(row.shape.map(x => x[0]))], durations: [...new Set(row.shape.map(x => x[1]))],
    widths: [...new Set(row.shape.map(x => x[2]))]}))));
  assert(rows.every(row => row.shape.length), 'all three positive fixtures must present drops');
  assert.equal(new Set(rows.map(row => JSON.stringify(row.shape))).size, rows.length, 'rates share the same geometry');
});

test('R40-D3 opacity consumes rate, with the 900 s mapping preserved', async t => {
  // Literal body cells are distinct from equal-rate parity: the three 3600 s
  // amounts below were absent from the original probe. Expected numbers were
  // derived from issue 145 D.5, not from the implementation under test.
  const cells = [
    [0.3, 900, 1.2, 0.44], [0.3, 3600, 0.3, 0.42],
    [1.25, 900, 5, 0.535], [1.25, 3600, 1.25, 0.44125],
    [3, 900, 12, 0.71], [3, 3600, 3, 0.485],
  ];
  async function literal(sourceOverride) {
    const rows = [];
    for (const [amount, interval, rate, expected] of cells) {
      const result = (await rain({amount, interval, preview: interval === 3600, sourceOverride})).result;
      assert.equal(result.lane, interval === 3600 ? 'preview' : 'live');
      assert.equal(result.rate, rate, 'quantity disclosure must retain the record interval');
      rows.push({amount, interval, rate, actual: result.opacity, expected});
    }
    return rows;
  }
  const literalCells = await literal();
  assert(literalCells.every(row => Math.abs(row.actual - row.expected) < 1e-12), 'literal D3 amount/interval mapping');
  const equalRateCells = [];
  for (const rate of [1.2, 5, 12]) {
    for (const interval of [900, 3600]) {
      const result = (await rain({amount: rate * interval / 3600, interval, preview: interval === 3600})).result;
      assert.equal(result.lane, interval === 3600 ? 'preview' : 'live');
      assert.equal(result.rate, rate, 'the independent label/quantity path must resolve the equal rate');
      equalRateCells.push({rate, interval, actual: round(result.opacity), expected: round(opacityAt(rate))});
    }
  }
  assert.deepEqual(equalRateCells.map(row => row.actual), equalRateCells.map(row => row.expected));
  const anchor = 'const rainAmountAt900s=decision.rainRateMmH==null?null:decision.rainRateMmH/4;';
  assert.equal(source.split(anchor).length, 2, 'one exact rate consumer for the seeded defect');
  const wrong = await literal(source.replace(anchor, 'const rainAmountAt900s=pmm;'));
  const failures = wrong.filter(row => Math.abs(row.actual - row.expected) >= 1e-12);
  assert.deepEqual(failures.map(row => [row.amount, row.interval]), [[0.3, 3600], [1.25, 3600], [3, 3600]],
    'raw interval amount must fail every hourly literal cell and preserve the 900 s controls');
  t.diagnostic(JSON.stringify({acceptanceRow: 'R40-D3', literalCells, equalRateCells,
    mutations: [{name: 'raw-interval-amount', killed: true, failures}]}));
});

test('R40-D4 opposing winds follow the camera projection at both azimuths', async t => {
  const rows = [];
  for (const [az, expected] of [[180, [-1, 1, 0, 0]], [90, [0, 0, 1, -1]]]) {
    for (const [i, direction] of [270, 90, 0, 180].entries()) {
      const {result} = await rain({direction, hash: '&skyAz=' + az});
      rows.push({az, direction, actual: Math.sign(round(result.slant)) || 0, expected: expected[i]});
    }
  }
  const {result} = await rain({wind: 0});
  assert.equal(result.slant, 0, 'calm control');
  t.diagnostic(JSON.stringify(rows));
  assert.deepEqual(rows.map(row => row.actual), rows.map(row => row.expected));
});

test('R40-D5 lean discriminates the absolute angle, across rates and wind speeds', async t => {
  // Approved G-11a/b: k = 1.0, uncapped.
  const filedFlat = [28, 53, 69, 23, 46, 64, 20, 42, 61];
  const projected = [36.989, 62.030, 75.130, 30.512, 55.834, 71.254, 27.286, 52.208, 68.807];
  const previousSource = execFileSync('git', ['show', '87462245013f94bb9a23435f200f7b88b0ccce07:src/native/index.html'],
    {cwd:root, encoding:'utf8'});
  const measured = [], historical = [];
  for (const amount of [0.3, 1.25, 3]) {
    for (const wind of [2, 5, 10]) {
      const {result} = await rain({amount, wind});
      const previous = await rain({amount, wind, sourceOverride:previousSource});
      measured.push(round(centreAngle(result.slant), 2));
      historical.push(round(centreAngle(previous.result.slant), 2));
    }
  }
  const matches = angles => projected.every((x, i) => Math.abs(angles[i] - x) <= 3);
  assert(matches(projected), 'calibrated positive control');
  assert(historical.every((angle,i)=>Math.abs(angle-filedFlat[i])<=3),'historical product retains the flat comparator');
  assert(historical.every((angle,i)=>Math.abs(angle-projected[i])>3),'historical product misses every projected target');
  assert(!matches(projected.map(x => x - 7)), 'ordinal-only negative control');
  const {result:flat} = await rain({hash:'&skyAlt=0'});
  const {result:rolled} = await rain({hash:'&skyRoll=10'});
  const {result:pole} = await rain({hash:'&skyAlt=90'});
  assert.equal(round(centreAngle(flat.slant),2),46.17,'explicit level camera keeps the flat projection');
  assert.equal(round(centreAngle(rolled.slant),2),46.17,'unsupported rolled camera keeps the flat presentation');
  assert.equal(pole.slant,0,'no finite downward projection at the pole');
  t.diagnostic(JSON.stringify({measured, projected, historical, filedFlat}));
  assert(matches(measured), 'absolute angle deviates from the selected tilted-camera targets');
});

test('R40-D6 admitted gust has a documented, testable disposition', async t => {
  const runs = [];
  for (const gust of [5, 20, null]) {
    const {result,h} = await rain({gust});
    assert.equal(result.gust, gust, 'fixture must admit distinct gust maxima');
    const trace = [];
    for (let i = 0; i <= 30; i++) {
      trace.push(h.run('atmosphere(model()).rainSlant'));
      h.clock.wall += 1000;
      h.clock.now += 1000;
    }
    runs.push({gust, min: Math.min(...trace), max: Math.max(...trace)});
  }
  t.diagnostic(JSON.stringify(runs));
  const contract = path.join(root, 'docs/state-contracts/R0040.md');
  const text = fs.existsSync(contract) ? fs.readFileSync(contract, 'utf8') : '';
  assert.match(text, /G-11c.*(?:documented as unused|declared variance)/i,
    'main admits the gust but has no owner-decided, testable disposition');
  if (/G-11c.*documented as unused/i.test(text)) {
    assert.equal(runs[0].min, runs[1].min);
    assert.equal(runs[0].max, runs[1].max);
    assert.equal(runs[0].min, runs[2].min);
    assert.equal(runs[0].max, runs[2].max);
  }
});

test('R40-D7 translated drop body has an orientation owner', t => {
  const end = source.match(/@keyframes fall\{[^\n]*100%\{transform:([^;]+);/);
  assert(end, 'source anchor for the legacy drop animation');
  t.diagnostic(end[1]);
  assert.match(end[1], /rotate(?:Z)?\(|matrix\(/, 'fall displacement does not align the body axis');
});

test('R40-D8 category styles do not advertise declarations that always lose', async t => {
  const {h} = await rain();
  const drops = dropPopulation(h);
  assert(drops.length);
  const styles = source.split('\n').filter(line => /data-fx=(?:drizzle|thunder).*\.drop.*animation-duration:/.test(line));
  t.diagnostic(JSON.stringify({inline: [...new Set(drops.map(x => x.duration))], categorical: styles}));
  assert(!(styles.length && drops.every(drop => Number.isFinite(drop.duration))),
    'inline drop durations defeat both class rules; browser control also checks drizzle opacity');
});

test('R40-D9 reduced-motion rule has an explicit rain presentation outcome', t => {
  const motion = source.split('@media (prefers-reduced-motion:reduce)')[1]?.split('}'+String.fromCharCode(10)+'/*')[0];
  assert(motion, 'find native reduced-motion styles');
  const rainRules = motion.split('\n').filter(line => line.includes('.drop'));
  t.diagnostic(rainRules.join('\n'));
  assert.match(motion, /\.drop[^{}]*\{[^}]*(?:display\s*:\s*none|opacity\s*:)/s,
    'cancelling animation alone exposes the unauthored base-frame opacity');
});

test('R40-D10 streaks are withheld below the horizon; no scene-coloured streak rule', async t => {
  assert.match(source, /data-rain-light=none[^{}]*\{display:none!important\}/,
    'fixed pale light reaches a scene whose actual environment can be dark');
  assert.doesNotMatch(source, /data-rain-light=scene/, 'a scene-coloured streak failed the measured luminance control');
  assert.match(source, /const rainLight=sm\.altDeg>=0\?"day":"none";/, 'daylight keeps the streaks; below the horizon withholds them');
  const {h} = await rain();
  const row = read(h, '(() => { const a = atmosphere(model()); return {sunAltitude:model().sunAlt ?? null, light:a.rainLight, opacity:a.rainOp}; })()');
  t.diagnostic(JSON.stringify(row));
  assert.equal(row.light, 'none', 'the fixture instant is night: streaks withheld');
  assert(row.opacity > 0, 'the rain decision stays positive; only the particle display is withheld');
});

test('R40-D11 distinguishes positive, zero and unavailable, including explicit SIM', async t => {
  const cells = {};
  for (const [name, amount, token] of [['positive', 2, '2'], ['zero', 0, '0'], ['unavailable', null, 'unavailable']]) {
    cells[name] = {};
    for (const [lane, hash] of [['live',''], ['sim','&simWx=63&simCloud=95&simPrecip=' + token]]) {
      const {h,result} = await rain({amount,hash});
      h.run('render()');
      const sinks = read(h, `{title:$("#wi").title,aria:$("#wi").getAttribute("aria-label")}`);
      cells[name][lane] = {...result,...sinks};
    }
  }
  const dry = (await rain({amount: null, code: 3})).result;
  assert.equal(dry.amountState, 'unknown', 'non-precipitation null does not become measured zero');
  assert.equal(dry.precip, false);
  assert(cells.positive.live.precip && cells.positive.sim.precip, 'positive control');
  t.diagnostic(JSON.stringify(cells));
  assert.equal(cells.unavailable.live.precip, false);
  assert.equal(cells.zero.live.precip, false);
  assert.equal(cells.unavailable.sim.precip, false);
  assert.equal(cells.zero.sim.precip, false);
  assert.equal(cells.unavailable.sim.exactNull, true, 'explicit unavailable fixture must not become NaN or zero');
  assert.equal(cells.unavailable.live.renderCode, cells.unavailable.sim.renderCode, 'unavailable lane parity');
  assert.equal(cells.zero.live.renderCode, cells.zero.sim.renderCode, 'zero lane parity');
  assert.doesNotMatch(cells.unavailable.live.note, /→/, 'no contradictory dry downgrade note beside the model category');
  assert.equal(cells.unavailable.live.renderCode, 63, 'unavailable keeps the rain icon/category');
  assert.equal(cells.unavailable.live.appearance, 3, 'G-5 T-B uses the cover look');
  for (const sink of ['title','aria']) {
    assert.match(cells.unavailable.live[sink], /^Model estimate: rain — amount unavailable; not observed(?:;|$)/);
    assert.match(cells.unavailable.sim[sink], /^SIM weather preview: Rain — amount unavailable; not observed(?:;|$)/);
  }
  assert.equal(cells.zero.live.renderCode, 3, 'G-5b presents the dry cover category');
});

later('R40-D12 Sun ownership observation (outside the R0040 change scope)', async t => {
  const {h} = await rain();
  const values = read(h, '["clear","overcast","rain"].map(cls=>nativeSolarPresentation(24,{haze:0.2,cloud:0.95},cls))');
  const [clear, overcast, wet] = values;
  t.diagnostic(JSON.stringify(values.map(v => ({body:v.sunRadiometry.bodyRadianceScale, rays:v.sunCloudT}))));
  assert(wet.sunRadiometry.bodyRadianceScale < clear.sunRadiometry.bodyRadianceScale &&
    wet.sunCloudT <= overcast.sunCloudT, 'rain/overcast transmittance and body ownership need a Sun work order');
});
