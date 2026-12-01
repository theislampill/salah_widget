'use strict';
// R002F C.4: reproduce the filed historical model using its exact authored owners.
// These are controlled polling/record observations, not native renderer, provider,
// current-candidate, physical-fidelity or owner-acceptance evidence.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const { execFileSync, spawnSync } = require('node:child_process');
const { test } = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const LOCATOR = '5b84647686c28a3ce557fba2c2e6a801d0c0cb73:src/native/index.html';
const SOURCE_SHA = 'b09f51ed5d48f8b3978b5644e3661fee3935886744e4b320853a1c5bb815ffd8';
const PROBE = 'docs/audit/post-rlgwo/probes/B/wx-quarter-gap-probe.cjs';
const PROBE_SHA = '24278738469cae7c93552cf45ca2f3f834efeb2e3374e5fe7c503e26f8474c42';
const REGIONS = [
  { name: 'request-owner', start: 'function cacheKey(){', end: '// Read only the selected legacy main-format envelope.',
    bytes: 2262, sha256: '23cefa8b79428fc20e988915ce6db1255ce50023bca9f0ab73c1ea0448eee856' },
  { name: 'weather-owner', start: '// ---- weather (Open-Meteo:', end: '// ---- accurate Moon position',
    bytes: 48055, sha256: 'b34a049b64f326b25643f27830f1c90bde314b4fb3eb7854ca11bf67297c15b9' }
];
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const plain = value => JSON.parse(JSON.stringify(value));
const T0 = Date.parse('2026-11-12T06:15:00Z');
const STEP = 900000, HOUR = 3600000, POLL = 30000;
const realDate = Date;
const isoRiyadh = ms => new realDate(ms + 3 * HOUR).toISOString().slice(0, 16);

function setupError(message) {
  const error = new Error('SETUP_INCOMPLETE: ' + message);
  error.name = 'SetupError'; error.code = 'SETUP_INCOMPLETE';
  return error;
}
function uniqueRegion(source, definition) {
  const { start, end } = definition;
  assert.equal(source.split(start).length, 2, definition.name + ': unique start');
  assert.equal(source.split(end).length, 2, definition.name + ': unique end');
  const i = source.indexOf(start), j = source.indexOf(end);
  assert.ok(j > i, definition.name + ': ordered boundaries');
  return source.slice(i, j);
}
function loadHistoricalSource() {
  let bytes;
  try {
    bytes = execFileSync('git', ['show', LOCATOR], { cwd: ROOT, maxBuffer: 2 * 1024 * 1024,
      env: { ...process.env, GIT_NO_LAZY_FETCH: '1', GIT_TERMINAL_PROMPT: '0' },
      stdio: ['ignore', 'pipe', 'pipe'], timeout: 10000 });
  } catch (error) {
    throw setupError('exact historical Git input unavailable: ' + LOCATOR + '; no current-source fallback');
  }
  if (bytes.length !== 392804 || sha(bytes) !== SOURCE_SHA) throw setupError('historical source bytes do not match the full source pin');
  const source = bytes.toString('utf8');
  for (const region of REGIONS) {
    const part = Buffer.from(uniqueRegion(source, region));
    assert.equal(part.length, region.bytes, region.name + ': byte length');
    assert.equal(sha(part), region.sha256, region.name + ': exact source region');
  }
  return { bytes, source };
}
let baseline;
try { baseline = loadHistoricalSource(); }
catch (error) { console.error(error.message); process.exit(2); }

// Only the external clock, storage and deterministic provider are fixtures. The
// actual historical guards, requests, admission, adoption and interpolation run.
function model(source, { wall = T0, skewMs = 0, lagMs = 0, track = null } = {}) {
  let deviceWall = wall, elapsed = 0;
  const origin = wall, requests = [], storage = new Map(), timers = new Set();
  class FakeDate extends realDate {
    constructor(...args) { super(...(args.length ? args : [deviceWall])); }
    static now() { return deviceWall; }
  }
  const context = {
    console, Math, JSON, Date: FakeDate, Promise, Number, Object, Array, Set, Map, String, Error, Intl, isFinite,
    AbortController, performance: { now: () => elapsed },
    setTimeout(callback, ms) {
      const timer = setTimeout(() => { timers.delete(timer); callback(); }, ms);
      timers.add(timer); return timer;
    },
    clearTimeout(timer) { timers.delete(timer); clearTimeout(timer); },
    localStorage: { getItem: key => storage.get(key) ?? null, setItem: (key, value) => storage.set(key, value), removeItem: key => storage.delete(key) },
    fetch: async url => {
      assert.ok(url.startsWith('https://api.open-meteo.com/v1/forecast?'), 'fixture must receive the real weather request');
      const serverWall = deviceWall - skewMs;
      const validAt = Math.floor((serverWall - lagMs) / STEP) * STEP;
      requests.push({ elapsedMs: elapsed, deviceWallMs: deviceWall, serverWallMs: serverWall,
        publicationLagMs: lagMs, returnedCurrentValidAt: validAt });
      const hour = validAt - validAt % HOUR;
      return { ok: true, status: 200, json: async () => ({ timezone: 'Asia/Riyadh', elevation: 600,
        current: { time: isoRiyadh(validAt), interval: 900, weather_code: 3, temperature_2m: 20, cloud_cover: 95, precipitation: 0 },
        current_units: { temperature_2m: '°C', cloud_cover: '%', precipitation: 'mm' },
        hourly: track || { time: [isoRiyadh(hour), isoRiyadh(hour + HOUR)], temperature_2m: [20, 20], weather_code: [3, 3] },
        hourly_units: { temperature_2m: '°C', cloud_cover: '%' } }) };
    }
  };
  vm.createContext(context);
  const code = REGIONS.map(region => uniqueRegion(source, region)).join('\n');
  vm.runInContext(`
    var lat=24.47,lon=39.61,units="c",tz="Asia/Riyadh",_cacheTz=tz,method="4",school="0",SIM={wx:null},ADVANCING=false,_clockPreview=false,
      CONFIG={source:"hash",locationEvidence:{intent:"fixed-site",source:"hash"}},_renderDirty=false,_prayerCooldown={current:null,prefetch:null};
    const _RAFNOW=()=>performance.now(), enc=encodeURIComponent, clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
    function zoneFormatter(z){return new Intl.DateTimeFormat("en-US",{timeZone:z});}
    function epochForTzTime(y,mo,d,h,mi){return Date.UTC(y,mo-1,d,h,mi)-3*3600000;}
    ${code}
    globalThis.__baseline={fetchWeather,retryGate,selectedWeather,weatherEligibility,wxAt,
      get weather(){return weather},get track(){return weatherTrack},
      get request(){return _wxRequests.weather},get slot(){return _requestSlots.weather},get busy(){return wxBusy}};
  `, context, { filename: 'R002F-exact-historical-owners.js', timeout: 1000 });
  const owner = context.__baseline;
  function at(ms) {
    assert.ok(ms >= deviceWall, 'model observations advance monotonically');
    deviceWall = ms; elapsed = ms - origin;
  }
  function snapshot() {
    const w = owner.weather, eligibility = owner.weatherEligibility(w, deviceWall);
    return { elapsedMs: elapsed, deviceWallMs: deviceWall, selected: !!owner.selectedWeather(deviceWall),
      currentValidAt: w?.currentValidAt ?? null, retrievedAt: w?.retrievedAt ?? null,
      sourceAgeMs: eligibility.sourceAgeMs, receiptAgeMs: eligibility.receiptAgeMs,
      gate: owner.retryGate('weather', deviceWall, elapsed) };
  }
  async function poll(ms) {
    at(ms);
    const before = snapshot(), count = requests.length;
    await owner.fetchWeather(); // The real gate executes even on denied opportunities.
    assert.equal(owner.busy, false, 'settled weather attempt releases busy state');
    assert.equal(owner.slot, null, 'settled weather attempt releases its request slot');
    assert.equal(timers.size, 0, 'settled weather attempt clears its actual deadline timer');
    if (requests.length !== count) {
      assert.equal(requests.length, count + 1, 'one request per poll');
      assert.equal(owner.request?.state, 'received', 'fixture reaches real successful body settlement');
      assert.ok(owner.weather && owner.track, 'real current and track admission must both succeed');
      assert.equal(owner.weather.currentValidAt, requests.at(-1).returnedCurrentValidAt, 'actual admitted provider timestamp');
      assert.equal(owner.weather.retrievedAt, deviceWall, 'actual receipt timestamp');
      assert.equal(storage.size, 1, 'actual admission persists its captured weather cache');
    }
    return { ...snapshot(), selectedBeforePoll: before.selected, gateBeforePoll: before.gate, fetched: requests.length !== count };
  }
  return { at, snapshot, poll, requests, owner };
}

async function phaseObservation(source, phaseSec, lagSec) {
  const boundary = T0 + STEP;
  const h = model(source, { wall: boundary - 120000, lagMs: lagSec * 1000 });
  const initial = await h.poll(boundary - 120000), trace = [];
  assert.equal(initial.selected, true, 'phase healthy initial current');
  assert.equal(initial.currentValidAt, T0, 'phase initial previous provider step');
  for (let offset = phaseSec * 1000 - 120000; offset < 0; offset += POLL) trace.push(await h.poll(boundary + offset));
  h.at(boundary); const atBoundary = h.snapshot();
  h.at(boundary + 1); const afterBoundary = h.snapshot();
  let restored = null;
  for (let offset = phaseSec * 1000; offset <= phaseSec * 1000 + 120000; offset += POLL) {
    const row = await h.poll(boundary + offset); trace.push(row);
    if (row.selected && row.currentValidAt === boundary) { restored = row; break; }
  }
  return { kind: 'historical-record-model', phaseSec, lagSec, initial, atBoundary, afterBoundary,
    gapSinceBoundaryMs: restored ? restored.deviceWallMs - boundary : null,
    firstObservedIneligibleToRestoreMs: restored ? restored.deviceWallMs - afterBoundary.deviceWallMs : null,
    requests: h.requests, polls: trace };
}
function checkPhase(observation) {
  const { phaseSec, lagSec } = observation;
  assert.equal(observation.atBoundary.selected, true, 'inclusive 900000ms boundary');
  assert.equal(observation.afterBoundary.selected, false, 'expiry withdraws at B+1ms before any later acquisition');
  assert.equal(observation.afterBoundary.currentValidAt, T0, 'direct boundary observation uses the original retained step');
  const delayed = lagSec === 5 && phaseSec === 1;
  assert.equal(observation.gapSinceBoundaryMs, (phaseSec + (delayed ? 60 : 0)) * 1000, 'historical boundary gap respects actual 60s retry spacing');
  assert.equal(observation.requests.length, delayed ? 3 : 2, 'count includes separate initial acquisition and old-step miss when present');
  assert.ok(observation.polls.every(row => !row.fetched || !row.selectedBeforePoll), 'no replacement while historical current is still selected');
  if (delayed) {
    const miss = observation.polls.find(row => row.deviceWallMs === T0 + STEP + 1000);
    const blocked = observation.polls.find(row => row.deviceWallMs === T0 + STEP + 31000);
    assert.equal(miss.currentValidAt, T0, 'lag returns the old provider step');
    assert.equal(miss.selected, false, 'old response does not renew expired source authority');
    assert.equal(blocked.gateBeforePoll, 'cooldown', '31s poll is blocked by the real retry owner');
    assert.equal(blocked.fetched, false, 'blocked poll makes no request');
  }
}

// An exact sampling convention for the table's rounded fractions: device starts
// on the provider grid, server=device-skew, 120 samples after polls 0..3570s.
const OFFSET_CELLS = [
  { id: 'BEHIND-0MIN', skewMs: 0, requests: 4, selected: 120, filedApproximateFraction: 1 },
  { id: 'BEHIND-5MIN', skewMs: -300000, requests: 4, selected: 120, filedApproximateFraction: 1 },
  { id: 'BEHIND-20MIN', skewMs: -1200000, requests: 60, selected: 0, filedApproximateFraction: 0 },
  { id: 'AHEAD-3SEC', skewMs: 3000, requests: 5, selected: 119, filedApproximateFraction: 0.99 },
  { id: 'AHEAD-5MIN', skewMs: 300000, requests: 24, selected: 81, filedApproximateFraction: 0.68 },
  { id: 'AHEAD-20MIN', skewMs: 1200000, requests: 60, selected: 0, filedApproximateFraction: 0 }
];
async function offsetObservation(source, cell) {
  const h = model(source, { skewMs: cell.skewMs }), polls = [];
  for (let index = 0; index < 120; index++) polls.push(await h.poll(T0 + index * POLL));
  const selected = polls.filter(row => row.selected).length;
  return { kind: 'historical-record-model', id: cell.id, deviceMinusServerMs: cell.skewMs,
    window: { deviceStartMs: T0, lastPollOffsetMs: 3570000, pollSpacingMs: POLL, samples: 120, samplePosition: 'post-poll', latencyMs: 0 },
    selectedSamples: selected, sampleCount: polls.length, selectedFraction: selected / polls.length,
    filedApproximateFraction: cell.filedApproximateFraction, requests: h.requests, polls };
}
function checkOffset(observation, cell) {
  assert.equal(observation.sampleCount, 120, 'exact one-hour post-poll sample population');
  assert.equal(observation.selectedSamples, cell.selected, 'historical selected-sample numerator: ' + cell.id);
  assert.equal(observation.requests.length, cell.requests, 'historical hourly request count: ' + cell.id);
  assert.equal(Number(observation.selectedFraction.toFixed(2)), cell.filedApproximateFraction, 'filed rounded selected fraction');
  for (let index = 1; index < observation.requests.length; index++) {
    assert.ok(observation.requests[index].elapsedMs - observation.requests[index - 1].elapsedMs >= 60000, 'actual requests retain elapsed retry spacing');
  }
  if (Math.abs(cell.skewMs) === 1200000) {
    assert.ok(observation.polls.every(row => row.selected === false), 'persistent disagreement never becomes selected');
    assert.ok(observation.requests.every((row, index) => row.elapsedMs === index * 60000), 'all sixty request starts, including elapsed zero');
    assert.ok(observation.polls.every(row => cell.skewMs < 0 ? row.sourceAgeMs < 0 : row.sourceAgeMs > STEP), 'future and expired records remain distinct');
  }
}

const TRACK_CELLS = [
  { id: 'MINUS-24H', hours: -24, temp: 10, cloud: 0, code: 0 },
  { id: 'START', hours: 0, temp: 10, cloud: 0, code: 0 },
  { id: 'PLUS-1.5H', hours: 1.5, temp: 25, cloud: 75, code: 95 },
  { id: 'END-2H', hours: 2, temp: 30, cloud: 100, code: 95 },
  { id: 'PLUS-720H', hours: 720, temp: 30, cloud: 100, code: 95 }
];
async function trackObservation(source, cell) {
  const track = { time: [0, 1, 2].map(hour => isoRiyadh(T0 + hour * HOUR)),
    temperature_2m: [10, 20, 30], cloud_cover: [0, 50, 100], weather_code: [0, 3, 95] };
  const h = model(source, { track });
  const acquisition = await h.poll(T0);
  assert.equal(acquisition.selected, true, 'track fixture also admits healthy current');
  assert.deepEqual(plain(h.owner.track.ep), [T0, T0 + HOUR, T0 + 2 * HOUR], 'three actual admitted track samples span two hours');
  return { kind: 'historical-track-model', id: cell.id, queryOffsetHours: cell.hours,
    admittedTrack: plain(h.owner.track), result: plain(h.owner.wxAt(T0 + cell.hours * HOUR)), requests: h.requests };
}
function checkTrack(observation, cell) {
  assert.equal(observation.result.temp, cell.temp, 'actual wxAt numeric interpolation: ' + cell.id);
  assert.equal(observation.result.cloud, cell.cloud, 'actual wxAt cloud interpolation/endpoint: ' + cell.id);
  assert.equal(observation.result.code, cell.code, 'actual wxAt categorical step/endpoint: ' + cell.id);
  assert.equal(observation.result.src, 'forecast', 'historical sampled result retains forecast origin');
  assert.equal(observation.requests.length, 1, 'track is obtained by one actual fetch/admission');
}

const MUTANTS = {
  spacing: { from: 'const _WX_RETRY=60*1000, _wxRetry=', to: 'const _WX_RETRY=30*1000, _wxRetry=',
    discriminator: 'historical boundary gap respects actual 60s retry spacing' },
  'future-age': { from: 'sourceAge>=0&&sourceAge<=_WX_CURRENT_TTL&&receiptAge>=0', to: 'sourceAge<=_WX_CURRENT_TTL&&receiptAge>=0',
    discriminator: 'historical selected-sample numerator: BEHIND-20MIN' },
  interpolation: { from: 'f=clamp((ms-T.ep[i0])/span);', to: 'f=0;',
    discriminator: 'actual wxAt numeric interpolation: PLUS-1.5H' }
};
function mutatedSource(name) {
  const mutant = MUTANTS[name];
  assert.ok(mutant, 'known behavioral mutant');
  assert.equal(baseline.source.split(mutant.from).length, 2, 'one exact historical mutation anchor: ' + name);
  return baseline.source.replace(mutant.from, mutant.to);
}
async function childControl(name) {
  const source = name === 'original-continuity' ? baseline.source : mutatedSource(name);
  let observation;
  try {
    if (name === 'spacing' || name === 'original-continuity') {
      observation = await phaseObservation(source, 1, name === 'spacing' ? 5 : 0);
      if (name === 'original-continuity') assert.equal(observation.afterBoundary.selected, true, 'original continuous-current counterfactual at B+1ms');
      else checkPhase(observation);
    } else if (name === 'future-age') {
      const cell = OFFSET_CELLS[2]; observation = await offsetObservation(source, cell); checkOffset(observation, cell);
    } else if (name === 'interpolation') {
      const cell = TRACK_CELLS[2]; observation = await trackObservation(source, cell); checkTrack(observation, cell);
    } else throw new Error('unknown child control');
    console.log(JSON.stringify({ control: name, status: 'SURVIVED', sourceSha256: sha(source), observation }));
    process.exitCode = 0;
  } catch (error) {
    const expectedAssertion = error.code === 'ERR_ASSERTION';
    console.log(JSON.stringify({ control: name, status: expectedAssertion ? 'ASSERTION_FAILED' : 'SETUP_FAILED',
      historicalSourceSha256: SOURCE_SHA, exercisedSourceSha256: sha(source),
      change: MUTANTS[name] || null, error: { name: error.name, code: error.code, message: error.message,
        expected: error.expected, actual: error.actual }, observation }));
    process.exitCode = expectedAssertion ? 1 : 2;
  }
}
function runChild(name) {
  const child = spawnSync(process.execPath, [__filename, '--control=' + name], { cwd: ROOT, encoding: 'utf8',
    maxBuffer: 4 * 1024 * 1024, timeout: 30000, env: { ...process.env, GIT_NO_LAZY_FETCH: '1' } });
  assert.equal(child.error, undefined, 'control must launch and terminate normally');
  assert.equal(child.signal, null, 'control cannot be killed or timed out');
  assert.equal(child.status, 1, 'control must genuinely exit on its behavioral assertion');
  const result = JSON.parse(child.stdout);
  assert.equal(result.status, 'ASSERTION_FAILED', 'setup failures do not kill a behavioral mutant');
  assert.equal(result.error.code, 'ERR_ASSERTION');
  const discriminator = name === 'original-continuity' ? 'original continuous-current counterfactual at B+1ms' : MUTANTS[name].discriminator;
  assert.ok(result.error.message.startsWith(discriminator), 'expected behavioral assertion, not an unrelated failure');
  return { exitCode: child.status, stderr: child.stderr, result };
}

const control = process.argv.find(arg => arg.startsWith('--control='));
if (control) {
  childControl(control.slice('--control='.length)).catch(error => { console.error(error.stack); process.exitCode = 2; });
} else {
  test('C4 source custody: exact original authored blob and two unique owner regions', t => {
    t.diagnostic(JSON.stringify({ kind: 'source-custody', locator: LOCATOR, bytes: baseline.bytes.length, sha256: SOURCE_SHA,
      regions: REGIONS, instrumentSha256: sha(fs.readFileSync(__filename)),
      historicalModelCells: 19, sampleConvention: 'device at provider-grid T0; server=device-skew; 120 post-poll samples at 0,30,...,3570s; zero latency' }));
    assert.equal(8 + OFFSET_CELLS.length + TRACK_CELLS.length, 19, 'the nineteen original C.4 cells remain separate');
  });
  for (const lagSec of [0, 5]) for (const phaseSec of [1, 10, 20, 29]) {
    test(`C4 phase ${phaseSec}s with publication lag ${lagSec}s observes original withdrawal and replacement`, async t => {
      const observation = await phaseObservation(baseline.source, phaseSec, lagSec);
      t.diagnostic(JSON.stringify(observation)); checkPhase(observation);
    });
  }
  for (const cell of OFFSET_CELLS) {
    test(`C4 hourly offset ${cell.id}: exact requests and 120 post-poll selections`, async t => {
      const observation = await offsetObservation(baseline.source, cell);
      t.diagnostic(JSON.stringify(observation)); checkOffset(observation, cell);
    });
  }
  for (const cell of TRACK_CELLS) {
    test(`C4 admitted two-hour track ${cell.id}: actual wxAt interpolation or endpoint hold`, async t => {
      const observation = await trackObservation(baseline.source, cell);
      t.diagnostic(JSON.stringify(observation)); checkTrack(observation, cell);
    });
  }
  test('F1-A.2 unchanged original quarter-gap probe replays against the exact historical authored file', t => {
    const probeBytes = fs.readFileSync(path.join(ROOT, PROBE));
    assert.equal(sha(probeBytes), PROBE_SHA, 'unchanged original probe bytes');
    const temporaryRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'r002f-original-probe-'));
    try {
      fs.mkdirSync(path.join(temporaryRoot, 'src', 'native'), { recursive: true });
      fs.writeFileSync(path.join(temporaryRoot, 'src', 'native', 'index.html'), baseline.bytes);
      assert.equal(sha(fs.readFileSync(path.join(temporaryRoot, 'src', 'native', 'index.html'))), SOURCE_SHA, 'probe input exact byte custody');
      const child = spawnSync(process.execPath, [path.join(ROOT, PROBE), temporaryRoot], { cwd: ROOT, encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024 });
      t.diagnostic(JSON.stringify({ kind: 'original-probe-replay', sourceLocator: LOCATOR, sourceSha256: SOURCE_SHA,
        probe: PROBE, probeSha256: PROBE_SHA, exitCode: child.status, stdout: child.stdout, stderr: child.stderr,
        boundaryCheckScope: 'The original probe queries earlier boundaries after the 31-minute run using its final retained record. Fresh boundary withdrawal is observed separately in the eight phase cells.' }));
      assert.equal(child.error, undefined); assert.equal(child.signal, null); assert.equal(child.status, 0, 'original probe genuine exit');
      const result = JSON.parse(child.stdout);
      assert.equal(result.fetches, 3); assert.equal(result.anyFetchWhileStillSelected, false);
      assert.deepEqual(result.pollsFindingNoEligibleCurrent, ['06:30:20', '06:45:20']);
      assert.deepEqual(result.boundaryCheck, [{ utc: '06:30:00.001', selected: false }, { utc: '06:45:00.001', selected: false }], 'retain original retrospective output without treating it as a fresh boundary observation');
    } finally { fs.rmSync(temporaryRoot, { recursive: true, force: true }); }
  });
  test('C4 original continuity RED: unmodified historical source fails the continuous-current counterfactual', t => {
    t.diagnostic(JSON.stringify(runChild('original-continuity')));
  });
  for (const name of Object.keys(MUTANTS)) {
    test('C4 behavioral mutant ' + name + ' is rejected by its actual-source oracle', t => {
      t.diagnostic(JSON.stringify(runChild(name)));
    });
  }
}
