'use strict';

const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const { load } = require('./r001d-harness.cjs');

const origin = 'http://127.0.0.1:8310';
const sheet = '.atmo .anticrep{display:none!important}';
const activeStyle = '<style>' + sheet + '</style>';
const entryBytes = '<head><style>.c{overflow:hidden}</style>' + activeStyle +
  '</head><body><div class="anticrep"></div></body>';
const structureFailure = 'one active native fan in its card atmosphere';
const currentDay = '08-09-2026';
const activeFanRule = fs.readFileSync(path.join(__dirname, '../src/native/index.html'), 'utf8')
  .match(/^\.atmo \.anticrep\{[^{}]*\}/m)[0];

function completeObservation(phase) {
  return {
    phase, mismatches: [], hidden: { box: { x: 0, y: 0, width: 0, height: 0 } },
    exposed: { box: { x: -199.54, y: 365.16, width: 560, height: 560 },
      card: { x: 0, y: 0, width: 325, height: 530 }, atmo: { x: 1, y: 1, width: 323, height: 528 } },
    centerX: 79.46, centerY: 644.16, cutoff: 406.57
  };
}

function widgetPrayerState(data) {
  const runtime = load();
  runtime.ctx.__routedPrayer = data;
  assert.equal(runtime.run('adoptPrayerBundle(__routedPrayer, prayerCivilDay(), null, true, false)'), true);
  return runtime.run('qaState()');
}

let currentPrayerState;
async function makeCurrentPrayerState(route) {
  const response = await route('https://api.aladhan.com/v1/timings/' + currentDay);
  return widgetPrayerState(JSON.parse(response.body).data);
}

function browserDouble({ fan = true, prayer = true, prayerDay = currentDay, documentRequest = true,
  rightPage = true, inert = false, liveStyle = !inert, observe = completeObservation,
  authoredCss = activeFanRule } = {}) {
  const observations = [];
  return {
    product: 'offline double',
    observations,
    async close() {},
    async page(route) {
      let url;
      let fontReady = false;
      const style = { textContent: sheet, sheet: inert ? null : {} };
      const doc = {
        readyState: 'complete',
        head: {
          querySelectorAll: selector => selector === ':scope > style'
            ? [{ textContent: authoredCss, sheet: {} }]
            : inert ? [{ content: { querySelectorAll: () => [style] } }] : []
        },
        documentElement: { classList: { contains: name => name === 'webfonts' && fontReady } },
        querySelector: () => ({
          style: { getPropertyValue: () => '24.6%' },
          classList: { contains: () => false }
        }),
        querySelectorAll: selector => selector === 'style' ? (liveStyle ? [style] : []) : (fan ? [1] : [])
      };
      return {
        async goto(target) {
          url = rightPage ? target : target.replace('index.html', 'offline.html');
          if (documentRequest) await route(target.split('#')[0]);
          if (prayer) await route('https://api.aladhan.com/v1/timings/' + prayerDay);
          void route('https://fonts.googleapis.com/css2').then(() => { fontReady = true; });
        },
        async close() {},
        async evaluate(fn, argument) {
          if (fn.name === 'browserChecks') {
            observations.push(argument.phase);
            return observe(argument.phase);
          }
          const qaState = () => currentPrayerState;
          return vm.runInNewContext('(' + fn + ')(argument)', {
            argument, document: doc, location: new URL(url), window: { qaState }, matchMedia: () => ({ matches: true })
          });
        }
      };
    }
  };
}

function fixture(file, { args = [], browser = browserDouble(), cli = false, property,
  read = file => file.endsWith('.css') ? sheet : entryBytes } = {}) {
  const filename = require.resolve('./' + file);
  const load = createRequire(filename);
  const output = [];
  const errors = [];
  const effects = { guard: 0, listen: 0, launch: 0, write: 0 };
  const fixtureRoot = path.parse(__dirname).root;
  const temp = path.join(fixtureRoot, 'r003c-test-fixture');
  const processDouble = { argv: ['', '', ...args], platform: process.platform,
    env: { R003C_FIXTURE_FONT: 'font.ttf', R003C_SCRATCH_ROOT: temp } };
  function createServer() {
    const server = new EventEmitter();
    server.listen = () => {
      effects.listen++;
      server.listening = true;
      queueMicrotask(() => server.emit('listening'));
    };
    server.address = () => ({ port: 8310 });
    server.close = done => done();
    return server;
  }
  const fsDouble = {
    realpathSync: value => value,
    existsSync: () => true,
    mkdtempSync: prefix => prefix + 'fixture',
    mkdirSync() {},
    rmSync() {},
    writeFileSync() { effects.write++; },
    readFileSync: read
  };
  const moduleDouble = { exports: {} };
  const loadDouble = id => {
    if (id === 'node:fs') return fsDouble;
    if (id === 'node:http') return { createServer };
    if (id === 'node:timers/promises') return { setTimeout: async () => {} };
    if (id === './r003c-chromium.cjs') return { async launch() { effects.launch++; return browser; } };
    if (id === './r003c-fan-mutants.cjs') return {
      assertCompatibleSelectors: load(id).assertCompatibleSelectors,
      campaign: () => assert.fail('invalid CLI arguments reached the campaign')
    };
    if (property && id === './r003c-fan-mutation-inputs.cjs') {
      const inputs = load(id);
      return { ...inputs, changedValues: { [property]: inputs.changedValues[property] } };
    }
    if (id.endsWith('/v1_net_guard.cjs')) return {
      install() {
        if (!cli) throw new Error('CLI disabled for this test');
        effects.guard++;
      },
      state: { get refused() { return vm.runInContext('[]', context); } }
    };
    return load(id);
  };
  loadDouble.main = cli ? moduleDouble : null;
  const context = vm.createContext({
    require: loadDouble, module: moduleDouble, __dirname, process: processDouble, URL, structuredClone,
    console: { log: line => output.push(line), error: error => errors.push(error.message) }
  });
  const completion = vm.runInContext(fs.readFileSync(filename, 'utf8'), context, { filename });
  return { context, completion, output, errors, effects, processDouble };
}

test.before(async () => {
  // Hold QA ready for the wrong/missing request negatives, so they test request identity alone.
  const driver = fixture('r003c-fan-browser.cjs');
  const route = vm.runInContext('routeFor', driver.context)(origin, 'index.html', Promise.resolve(),
    { prayer: 0, prayerDates: [] });
  currentPrayerState = await makeCurrentPrayerState(route);
  assert.equal(currentPrayerState.cache.prayerDate, currentDay);
});

test('routed prayer identity agrees with the day published by the native widget', async () => {
  const driver = fixture('r003c-fan-browser.cjs');
  const counts = { prayer: 0, prayerDates: [] };
  const route = vm.runInContext('routeFor', driver.context)(origin, 'index.html', Promise.resolve(), counts);
  const state = await makeCurrentPrayerState(route);
  assert.equal(state.cache.prayerLoaded, true);
  assert.equal(state.cache.prayerStale, false);
  assert.equal(state.zone.live, 'Asia/Riyadh');
  assert.equal(state.cache.prayerDate, state.sim.split(' ')[0]);
  assert.deepEqual(counts.prayerDates, [state.cache.prayerDate]);
});

test('browser command emits four named cases and exactly one bare terminal JSON object', async () => {
  const cli = fixture('r003c-fan-browser.cjs', { cli: true });
  await cli.completion;
  assert.deepEqual(cli.errors, []);
  const jsonLines = cli.output.filter(line => line.trimStart().startsWith('{'));
  assert.equal(jsonLines.length, 1, 'diagnostics must be outside the terminal JSON protocol');
  assert.equal(jsonLines[0], cli.output.at(-1));
  assert.deepEqual(JSON.parse(jsonLines[0]).results, [
    { name: 'index.html default', status: 'PASS' }, { name: 'index.html forced', status: 'PASS' },
    { name: 'offline.html default', status: 'PASS' }, { name: 'offline.html forced', status: 'PASS' }
  ]);
  assert.equal(cli.processDouble.exitCode, 0);
});

const emptyObservation = phase => ({ phase, mismatches: [] });

test('clean callbacks without measurements cannot earn baseline PASS or a terminal receipt', async () => {
  const cli = fixture('r003c-fan-browser.cjs', { cli: true, browser: browserDouble({ observe: emptyObservation }) });
  await cli.completion;
  assert.equal(cli.processDouble.exitCode, 2);
  assert.match(cli.errors.join('\n'), /before loader.*B fan box/);
  assert.ok(cli.output.every(line => !line.startsWith('{')));
});

async function sample(browser, entry = 'index.html', inertSheet) {
  const driver = fixture('r003c-fan-browser.cjs');
  await driver.completion;
  return vm.runInContext('sample', driver.context)(browser, origin, entry, true, false, inertSheet);
}

test('the sampler releases a parked font route when the page adapter rejects setup', async () => {
  let released = false;
  const setupError = new Error('page setup fixture');
  await assert.rejects(sample({
    async page(route) {
      void route('https://fonts.googleapis.com/css2').then(() => { released = true; });
      throw setupError;
    }
  }), error => error === setupError);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(released, true);
});

for (const [name, change, message] of [
  ['phase identity', result => { result.phase = 'loader applied'; }, /observation phase/],
  ['B fan box', result => { delete result.hidden.box; }, /B fan box/],
  ['A1 fan box', result => { delete result.exposed; }, /A1 fan box/],
  ['finite A1 layout', result => { result.exposed.card.width = Infinity; }, /A1 card box/],
  ['finite A1 center', result => { result.centerX = null; }, /finite A1 center and cutoff/],
  ['finite A1 cutoff', result => { result.cutoff = NaN; }, /finite A1 center and cutoff/]
]) {
  test('a clean observation requires ' + name, async () => {
    await assert.rejects(sample(browserDouble({ observe: phase => {
      const result = completeObservation(phase);
      if (phase === 'explicit class') change(result);
      return result;
    } })), message);
  });
}

test('a measured generated hide binding failure can omit A1 layout', async () => {
  const reading = await sample(browserDouble({ observe: phase => {
    const { hidden } = completeObservation(phase);
    return { phase, hidden, mismatches: [{ label: 'active generated hide group' }] };
  } }));
  assert.deepEqual([...reading.failures], [
    'before loader: active generated hide group', 'explicit class: active generated hide group'
  ]);
});

const withoutPrefix = activeFanRule.replace(/-webkit-mask-image:[^;]+;/, '');
const missingMaskLane = 'authored compatibility lane -webkit-mask-image';

async function authoredLaneFailures(authoredCss) {
  const reading = await sample(browserDouble({ authoredCss }));
  return Array.from(reading.mismatches, ({ phase, label }) => phase + ': ' + label);
}

test('authored mask lanes are read from the top-level fan rule', async () => {
  assert.notEqual(withoutPrefix, activeFanRule);
  assert.deepEqual(await authoredLaneFailures(activeFanRule), []);
  assert.deepEqual(await authoredLaneFailures(withoutPrefix), ['before loader: ' + missingMaskLane]);
});

for (const [name, wrap] of [
  ['commented', rule => '/* ' + rule + ' */'],
  ['quoted', rule => ':root{--inert:"' + rule.replace(/\s+/g, ' ') + '"}'],
  ['print-only', rule => '@media print{' + rule + '}']
]) {
  test('a ' + name + ' fan rule cannot supply an authored mask lane', async () => {
    assert.deepEqual(await authoredLaneFailures(wrap(activeFanRule) + '\n' + withoutPrefix),
      ['before loader: ' + missingMaskLane]);
  });
}

test('the sampler reports a changed authored mask even when the engine double has no mismatch', async () => {
  const changed = activeFanRule.replace(/-webkit-mask-image:[^;]+;/, '-webkit-mask-image:none;');
  assert.notEqual(changed, activeFanRule);
  assert.deepEqual(await authoredLaneFailures(changed), ['before loader: authored mask lane -webkit-mask-image']);
});

test('a missing fan is scoreable only after independent document and timetable admission', async () => {
  const admitted = await sample(browserDouble({ fan: false }));
  assert.deepEqual([...admitted.failures], [structureFailure]);
  await assert.rejects(sample(browserDouble({ fan: false, prayer: false })), /timetable request/);
  await assert.rejects(sample(browserDouble({ fan: false, prayerDay: '09-09-2026' })), /timetable request/);
  await assert.rejects(sample(browserDouble({ fan: false, documentRequest: false })), /entry request/);
  await assert.rejects(sample(browserDouble({ fan: false, rightPage: false })), /entry URL/);
});

test('offline inert-sheet mutation encloses the complete style element', () => {
  const driver = fixture('r003c-fan-mutants.cjs');
  const mutation = vm.runInContext("controls.find(([name]) => name === 'offline-inert-sheet')[2]", driver.context);
  assert.equal(mutation(entryBytes, sheet), entryBytes.replace(activeStyle, '<template>' + activeStyle + '</template>'));
});

test('offline inert-sheet mutation requires the inert DOM before a binding failure can count', async () => {
  const active = browserDouble();
  await assert.rejects(sample(active, 'offline.html', sheet), /inert generated stylesheet/);
  assert.deepEqual(active.observations, []);
  await assert.rejects(sample(browserDouble({ inert: true, liveStyle: true }), 'offline.html', sheet),
    /inert generated stylesheet/);
  const inert = browserDouble({ inert: true });
  await sample(inert, 'offline.html', sheet);
  assert.deepEqual(inert.observations, ['before loader', 'explicit class']);
});

test('conflicting mutation selectors are rejected before listening or launch', async () => {
  const cli = fixture('r003c-fan-browser.cjs', { cli: true, args: ['--named-mutants', '--generated-mutants'] });
  await cli.completion;
  assert.match(cli.errors.join('\n'), /cannot combine --named-mutants and --generated-mutants/);
  assert.equal(cli.effects.listen, 0);
  assert.equal(cli.effects.launch, 0);
  assert.equal(cli.processDouble.exitCode, 2);
});

for (const [args, message] of [
  [['--generated-mutant'], /unknown option: --generated-mutant/],
  [['--engine=chromium=extra'], /unknown engine/],
  [['--engine=chromium', '--engine=firefox'], /one engine/],
  [['--mutants', '--named-mutants'], /cannot combine --mutants and --named-mutants/]
]) {
  test('CLI refuses ' + args.join(' ') + ' before any effects', async () => {
    const cli = fixture('r003c-fan-browser.cjs', { cli: true, args });
    await cli.completion;
    assert.equal(cli.processDouble.exitCode, 2);
    assert.match(cli.errors.join('\n'), message);
    assert.deepEqual(cli.effects, { guard: 0, listen: 0, launch: 0, write: 0 });
    assert.deepEqual(cli.output, []);
  });
}

test('an incomplete clean observation leaves the mutation target unmeasured', async () => {
  const driver = fixture('r003c-fan-mutants.cjs');
  const campaign = vm.runInContext(`
    controls.splice(0, controls.length, controls.find(([name]) => name === 'font-class-show'));
    campaign;
  `, driver.context);
  const result = await campaign(campaignOptions('--named-mutants', entry => sample(browserDouble({
    observe: entry === 'index.html' ? emptyObservation : completeObservation
  }), entry)));
  assert.deepEqual({ ...result }, { controls: 1, targets: 2, detected: 0, survived: 1, unmeasured: 1 });
  const verdicts = driver.output.map(line => JSON.parse(line.slice('R003C mutation '.length)));
  assert.match(verdicts[0].error, /before loader.*B fan box/);
});

test('mutation campaign rejects an empty entry population', async () => {
  const driver = fixture('r003c-fan-mutants.cjs');
  const campaign = vm.runInContext('campaign', driver.context);
  await assert.rejects(campaign({
    args: new Set(['--named-mutants']), root: 'root', scratch: 'scratch',
    site: { use() {} }, entries: [], generated: 'real-sky/native-sky.css',
    measure: () => assert.fail('no target should be measured')
  }), /both canonical entries/);
  assert.equal(driver.effects.write, 0);
});

test('mutation campaign reconciles admitted and unmeasured structural targets separately', async () => {
  const driver = fixture('r003c-fan-mutants.cjs');
  const campaign = vm.runInContext(`
    controls.splice(0, controls.length, controls.find(([name]) => name === 'inert-fan'));
    campaign;
  `, driver.context);
  const overlays = [];
  const result = await campaign({
    args: new Set(['--named-mutants']), root: 'root', scratch: 'scratch',
    site: { use: directory => overlays.push(directory) },
    entries: ['index.html', 'offline.html'], generated: 'real-sky/native-sky.css',
    measure: entry => sample(browserDouble({ fan: false, prayer: entry === 'index.html' }), entry)
  });
  assert.deepEqual({ ...result }, { controls: 1, targets: 2, detected: 1, survived: 0, unmeasured: 1 });
  assert.equal(overlays.length, 2);
  assert.equal(overlays.at(-1), undefined);
  const verdicts = driver.output.map(line => JSON.parse(line.slice('R003C mutation '.length)));
  assert.deepEqual(verdicts.map(({ entry, result }) => [entry, result]),
    [['index.html', 'DETECTED'], ['offline.html', 'UNMEASURED']]);
});

const campaignOptions = (selector, measure) => ({
  args: new Set([selector]), root: 'root', scratch: 'scratch',
  site: { use() {} }, entries: ['index.html', 'offline.html'], generated: 'real-sky/native-sky.css',
  measure
});

const namedCampaign = (driver, names) => vm.runInContext(`
  controls.splice(0, controls.length, ...controls.filter(([name]) => ${JSON.stringify(names)}.includes(name)));
  campaign;
`, driver.context);

for (const [name, control, read, unbuiltEntries] of [
  ['entry anchor', 'inert-fan',
    file => file.endsWith('index.html') ? entryBytes.replace('class="anticrep">', 'class="anticrep" >') :
      file.endsWith('.css') ? sheet : entryBytes, ['index.html']],
  ['shared sheet anchor', 'removed-hide', file => file.endsWith('.css') ? sheet : entryBytes,
    ['index.html', 'offline.html']]
]) {
  test('campaign records a missing ' + name + ' and measures later targets', async () => {
    const driver = fixture('r003c-fan-mutants.cjs', { read });
    const campaign = namedCampaign(driver, [control, 'font-class-show']);
    const measuredEntries = [];
    const result = await campaign(campaignOptions('--named-mutants', entry => {
      measuredEntries.push(entry);
      return { failures: [], mismatches: [] };
    }));
    assert.deepEqual({ ...result }, { controls: 2, targets: 4, detected: 0,
      survived: 4 - unbuiltEntries.length, unmeasured: unbuiltEntries.length });
    assert.deepEqual(measuredEntries, unbuiltEntries.length === 1
      ? ['offline.html', 'index.html', 'offline.html'] : ['index.html', 'offline.html']);
    const verdicts = driver.output.map(line => JSON.parse(line.slice('R003C mutation '.length)));
    assert.equal(verdicts.length, 4);
    assert.deepEqual(verdicts.filter(row => row.result === 'UNMEASURED').map(row => row.entry), unbuiltEntries);
    for (const row of verdicts.filter(row => row.name === control && unbuiltEntries.includes(row.entry))) {
      assert.match(row.error, /one mutation anchor/);
      assert.ok(!('entrySha256' in row) && !('sheetSha256' in row) && !('witness' in row));
    }
    assert.ok(verdicts.slice(2).every(row => row.name === 'font-class-show' && /^[a-f0-9]{64}$/.test(row.entrySha256)));
  });
}

test('campaign refuses an unchanged mutation subject and still measures the next control', async () => {
  const driver = fixture('r003c-fan-mutants.cjs');
  const campaign = vm.runInContext(`
    controls.splice(0, controls.length, ['noop', 'index.html', html => html, []],
      controls.find(([name]) => name === 'font-class-show'));
    campaign;
  `, driver.context);
  const result = await campaign(campaignOptions('--named-mutants', () => ({ failures: [], mismatches: [] })));
  assert.deepEqual({ ...result }, { controls: 2, targets: 3, detected: 0, survived: 2, unmeasured: 1 });
  const first = JSON.parse(driver.output[0].slice('R003C mutation '.length));
  assert.match(first.error, /noop changes the served subject/);
  assert.ok(!('entrySha256' in first) && !('sheetSha256' in first));
});

function loadAdapter(file, doubles) {
  const filename = require.resolve('./' + file);
  const module = { exports: {} };
  const load = createRequire(filename);
  vm.runInNewContext(fs.readFileSync(filename, 'utf8'), {
    module, require: name => doubles[name] ?? load(name), process: { env: { R003C_CHROMIUM: 'fixture' } },
    setTimeout, clearTimeout, Buffer
  }, { filename });
  return module.exports;
}

function chromiumFixture({ rejectDispose = false } = {}) {
  const events = [];
  const setupError = 'fixture Fetch.enable rejection';
  const disposeError = 'fixture disposal rejection';
  const child = new EventEmitter();
  const output = new EventEmitter();
  output.setEncoding = () => output;
  function deliver(message) { output.emit('data', JSON.stringify(message) + '\0'); }
  const input = new EventEmitter();
  const allocated = new Set();
  let count = 0;
  input.write = bytes => {
    const { id, method, params } = JSON.parse(bytes.slice(0, -1));
    events.push(method);
    const result = {
      'Browser.getVersion': { product: 'protocol double' },
      'Target.createBrowserContext': { browserContextId: 'context-' + (count + 1) },
      'Target.createTarget': { targetId: 'target-' + count },
      'Target.attachToTarget': { sessionId: 'session-' + count }
    }[method] ?? {};
    if (method === 'Target.createBrowserContext') allocated.add('context-' + ++count);
    if (method === 'Target.disposeBrowserContext' && !rejectDispose) allocated.delete(params.browserContextId);
    const error = method === 'Fetch.enable' ? { message: setupError } :
      method === 'Target.disposeBrowserContext' && rejectDispose ? { message: disposeError } : undefined;
    queueMicrotask(() => {
      deliver({ id, error, result });
      if (method === 'Browser.close') child.emit('close');
    });
  };
  child.stdio = [null, null, null, input, output];
  const adapter = loadAdapter('r003c-chromium.cjs', {
    'node:child_process': { spawn: () => child }, 'node:fs': { existsSync: () => true }
  });
  return { adapter, allocated, events, setupError, disposeError, emitStale: () =>
    deliver({ sessionId: 'session-' + count, method: 'Fetch.requestPaused',
      params: { requestId: 'stale', request: { url: origin } } }) };
}

function playwrightFixture({ rejectDispose = false } = {}) {
  const events = [];
  const allocated = new Set();
  const setupError = new Error('fixture newPage rejection');
  const disposeError = new Error('fixture close rejection');
  const browser = {
    version: () => 'driver double',
    async close() {},
    async newContext() {
      const context = {
        async route() {},
        async routeWebSocket() {},
        async newPage() { events.push('newPage'); throw setupError; },
        async close() {
          events.push('close');
          if (rejectDispose) throw disposeError;
          allocated.delete(context);
        }
      };
      events.push('newContext');
      allocated.add(context);
      return context;
    }
  };
  const adapter = loadAdapter('r003c-fan-playwright.cjs', { playwright: { firefox: { launch: async () => browser } } });
  return { adapter, allocated, events, setupError, disposeError };
}

test('Chromium disposes each failed setup context and removes its session listener before retry', async () => {
  const { adapter, allocated, events, setupError, emitStale } = chromiumFixture();
  const browser = await adapter.launch('profile', origin);
  let routed = 0;
  try {
    for (let attempt = 1; attempt <= 2; attempt++) {
      await assert.rejects(browser.page(() => { routed++; return false; }), { message: 'Fetch.enable: ' + setupError });
      emitStale();
      await new Promise(resolve => setImmediate(resolve));
      assert.equal(allocated.size, 0);
      assert.equal(routed, 0);
      assert.deepEqual(events.filter(name => /createBrowserContext|disposeBrowserContext/.test(name)),
        Array(attempt).fill(['Target.createBrowserContext', 'Target.disposeBrowserContext']).flat());
    }
  } finally { await browser.close(); }
});

test('Playwright closes each failed setup context before retry and preserves the setup error', async () => {
  const { adapter, allocated, events, setupError } = playwrightFixture();
  const browser = await adapter.launch('firefox', origin);
  try {
    for (let attempt = 1; attempt <= 2; attempt++) {
      await assert.rejects(browser.page(() => false), error => error === setupError);
      assert.equal(allocated.size, 0);
      assert.deepEqual(events, Array(attempt).fill(['newContext', 'newPage', 'close']).flat());
    }
  } finally { await browser.close(); }
});

for (const [driver, fake, engine, create] of [
  ['Chromium', chromiumFixture, 'profile', 'Target.createBrowserContext'],
  ['Playwright', playwrightFixture, 'firefox', 'newContext']
]) {
  test(driver + ' withholds later contexts if disposal fails during page setup', async () => {
    const { adapter, events, setupError, disposeError } = fake({ rejectDispose: true });
    const browser = await adapter.launch(engine, origin);
    const message = error => error.message ?? error;
    try {
      let failure;
      await assert.rejects(browser.page(() => false), error => {
        failure = error;
        assert.match(error.message, /page setup.*cleanup/i);
        assert.ok(error.errors.some(item => item.message.includes(message(setupError))));
        assert.ok(error.errors.some(item => item.message.includes(message(disposeError))));
        return true;
      });
      await assert.rejects(browser.page(() => false), error => error === failure);
      assert.equal(events.filter(name => name === create).length, 1);
    } finally { await browser.close(); }
  });
}

function measured(label, phase = 'explicit class') {
  const detail = 'expected the baseline value, got the changed value';
  return { failures: [`${phase}: ${label} ${detail}`], mismatches: [{ phase, label, detail }] };
}

function assertAttributedTargets(driver, result, variants) {
  const verdicts = driver.output.map(line => JSON.parse(line.slice('R003C mutation '.length)));
  assert.deepEqual({ ...result }, { controls: variants, targets: 2 * variants,
    detected: variants, survived: variants, unmeasured: 0 });
  assert.ok(verdicts.filter(row => row.entry === 'index.html').every(row => row.result === 'DETECTED'));
  assert.ok(verdicts.filter(row => row.entry === 'offline.html').every(row => row.result === 'SURVIVED'));
}

for (const [property, expected, unrelated] of [
  ['position', 'computed position', 'computed background-position'],
  ['background-position', 'computed background-position', 'computed background-size'],
  ['transition-duration', 'computed transition-duration', 'computed transition-delay'],
  ['-webkit-mask-position', 'computed mask-position', 'computed mask-size'],
  ['mask', 'computed mask-image', 'computed mask-position']
]) {
  test(`${property} mutants require an attributable witness on each entry`, async () => {
    const driver = fixture('r003c-fan-mutants.cjs', { property });
    const campaign = vm.runInContext('campaign', driver.context);
    const result = await campaign(campaignOptions('--generated-mutants', entry =>
      measured(entry === 'index.html' ? expected : unrelated)));
    const { generatedVariants, changedValues } = require('./r003c-fan-mutation-inputs.cjs');
    assertAttributedTargets(driver, result, generatedVariants(property, changedValues[property]).length);
  });
}

test('the font-class control requires a display mismatch in the explicit class phase', async () => {
  const driver = fixture('r003c-fan-mutants.cjs');
  const campaign = vm.runInContext(`
    controls.splice(0, controls.length, controls.find(([name]) => name === 'font-class-show'));
    campaign;
  `, driver.context);
  const result = await campaign(campaignOptions('--named-mutants', entry =>
    measured('B computed display', entry === 'index.html' ? 'explicit class' : 'before loader')));
  assertAttributedTargets(driver, result, 1);
});
