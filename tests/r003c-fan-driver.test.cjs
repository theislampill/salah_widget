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

const structureFailure = 'one active native fan in its card atmosphere';
const currentDay = '08-09-2026';
const activeFanRule = fs.readFileSync(path.join(__dirname, '../src/native/index.html'), 'utf8')
  .match(/^\.atmo \.anticrep\{[^{}]*\}/m)[0];

const entryBytes = '<head><style>.c{overflow:hidden}</style><style>' + activeFanRule + '</style>' + activeStyle +
  '</head><body><div class="anticrep"></div></body>';

function completeObservation(phase,seed) {
  return {
    phase,mismatches:[],binding:{bound:true,active:true,hideMatched:true,inventory:2},
    realisation:seed ? {id:seed.id,property:seed.property,target:seed.target ?? 'fan',stage:seed.stage ?? 'exposed',
      specified:seed.value,actual:'changed',requested:'changed',withoutSeed:'baseline',markerFound:true,supported:true,
      ...(['--anticrep','--antix'].includes(seed.property) ? {consumer:{name:seed.property === '--anticrep' ? 'opacity' : 'center-x',
        target:'fan',unit:seed.property === '--anticrep' ? 'number' : 'css-px',actual:1,requested:1,withoutSeed:0}} : {})} : null,hidden: { box: { x: 0, y: 0, width: 0, height: 0 } },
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

function browserDouble({ fan = true, prayer = true, prayerDay = currentDay, documentRequest = true,fontRequest = true,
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
          if (documentRequest) { await route(target.split('#')[0]);
            if (target.includes('/index.html')) await route(origin + '/real-sky/native-sky.css'); }
          if (prayer) await route('https://api.aladhan.com/v1/timings/' + prayerDay);
          if (fontRequest) void route('https://fonts.googleapis.com/css2').then(() => { fontReady = true; });
        },
        async close() {},
        async evaluate(fn, argument) {
          if (fn.name === 'entryBinding') return {bound:true,active:true};
          if (fn.name === 'browserChecks') {
            observations.push(argument.phase);
            return observe(argument.phase,argument.seed);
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

function fixture(file, { args = [], browser = browserDouble(), cli = false, property, stream,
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
  function createServer(handler) {
    const server = new EventEmitter();
    if (handler) server.on('request',handler);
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
    existsSync: value => !removed.has(value),
    mkdtempSync: prefix => prefix + 'fixture',
    mkdirSync() {},
    rmSync(value) { removed.add(value); },
    writeFileSync() { effects.write++; },
    createReadStream() { assert.ok(stream,'an IO stream must be supplied for this control');return stream; },
    readFileSync: read
  };
  const removed = new Set();
  const moduleDouble = { exports: {} };
  const loadDouble = id => {
    if (id === 'node:fs') return fsDouble;
    if (id === 'node:http') return { createServer };
    if (id === 'node:timers/promises') return { setTimeout: async () => {} };
    if (id === './r003c-fan-transport.cjs') {
      function receipt(url, expectedSha256) {
        const body = read(new URL(url).pathname);
        const sha256 = load('node:crypto').createHash('sha256').update(body).digest('hex');
        assert.equal(sha256,expectedSha256,'fixture served digest');
        return {body,headers:{},receipt:{url,sha256,expectedSha256,bytes:Buffer.byteLength(body),status:200}};
      }
      return {
        async boundResponse(url, expectedSha256) { return receipt(url, expectedSha256); },
        entryDelivery() {
          // These tests double HTTP. The transport controls exercise the actual loopback server.
          return { bind(_entry, expectedSha256, receipts) {
            return { allow(url) { receipts.push(receipt(url.href, expectedSha256).receipt); return true; },
              settle() {}, release() {} };
          }};
        }
      };
    }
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
    require: loadDouble, module: moduleDouble, __dirname, process: processDouble, URL, structuredClone,setTimeout,clearTimeout,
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
  const {createSite, sample} = vm.runInContext('module.exports', driver.context);
  return sample(browser, origin, entry, true, false, inertSheet, {site:createSite('font')});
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

test('the sampler preserves the engine lane observation without a Node token veto', async () => {
  const reading = await sample(browserDouble({authoredCss:activeFanRule.replaceAll('#000','#000000'),
    observe:phase => ({...completeObservation(phase),mismatches:phase === 'explicit class'
      ? [{label:'authored mask lane -webkit-mask-image',detail:'engine witness'}] : []})}));
  assert.deepEqual(Array.from(reading.mismatches,row => row.label),['authored mask lane -webkit-mask-image']);
  assert.equal(reading.settled,true);
});
test('sampling and late settlement failures retain both original causes', async () => {
  const sampling = new Error('sampling observation failed'),cleanup = new Error('late font route timed out');
  const browser = browserDouble({observe:() => {throw sampling;}}),create = browser.page;
  browser.page = async (...args) => ({...await create(...args),close:async () => {throw cleanup;}});
  await assert.rejects(sample(browser),error => {assert.deepEqual(Array.from(error.errors),[sampling,cleanup]);return true;});
});
test('late settlement failure withholds an otherwise clean sample', async () => {
  const late = new Error('late font route timed out'),browser = browserDouble(),create = browser.page;
  browser.page = async (...args) => ({...await create(...args),close:async () => {throw late;}});
  await assert.rejects(sample(browser),error => error === late);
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
  const result = await campaign(campaignOptions('--named-mutants', async (entry,_,options) => ({...await sample(browserDouble({
    observe:entry === 'index.html' ? emptyObservation : completeObservation}),entry),identity:options.identity})));
  assert.deepEqual({ ...result }, {controls:1,targets:2,detected:0,survived:0,unmeasured:1,unconstructed:1});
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
    measure:async (entry,_,options) => {
      if (entry === 'offline.html') throw new Error('synthetic timetable request missing');
      return {settled:true,identity:options.identity,structure:{fan:0,nested:0},
        failures:[structureFailure],mismatches:[{label:structureFailure,stage:'structure',target:'fan'}]};
    }
  });
  assert.deepEqual({ ...result }, {controls:1,targets:2,detected:1,survived:0,unmeasured:1,unconstructed:0});
  assert.equal(overlays.length, 2);
  assert.equal(overlays.at(-1), undefined);
  const verdicts = driver.output.map(line => JSON.parse(line.slice('R003C mutation '.length)));
  assert.deepEqual(verdicts.map(({ entry, result }) => [entry, result]),
    [['index.html', 'DETECTED'], ['offline.html', 'UNMEASURED']]);
});

const campaignOptions = (selector, measure) => ({
  args: new Set([selector]), root: 'root', scratch: 'scratch',
  site: { use() {} }, entries: ['index.html', 'offline.html'], generated: 'real-sky/native-sky.css',
  measure:async (...args) => ({identity:args[2].identity,...await measure(...args)})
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
      return {settled:true,results:[],failures:[],mismatches:[]};
    }));
    assert.deepEqual({ ...result }, { controls: 2, targets: 4, detected: 0,
      survived:0,unmeasured:0,unconstructed:4 });
    assert.deepEqual(measuredEntries, unbuiltEntries.length === 1
      ? ['offline.html', 'index.html', 'offline.html'] : ['index.html', 'offline.html']);
    const verdicts = driver.output.map(line => JSON.parse(line.slice('R003C mutation '.length)));
    assert.equal(verdicts.length, 4);
    assert.deepEqual(verdicts.filter(row => row.error).map(row => row.entry),unbuiltEntries);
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
  const result = await campaign(campaignOptions('--named-mutants', () => ({settled:true,results:[],failures:[],mismatches:[]})));
  assert.deepEqual({ ...result }, {controls:2,targets:3,detected:0,survived:0,unmeasured:0,unconstructed:3});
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
      if (method === 'Browser.close') child.emit('close',0,null);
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

function measured(label,phase = 'explicit class',seed) {
  const detail = 'expected the baseline value, got the changed value';
  return {settled:true,results:[completeObservation(phase,seed)],failures:[`${phase}: ${label} ${detail}`],
    mismatches:[{phase,label,detail,stage:seed?.stage ?? 'exposed',target:seed?.target ?? 'fan'}]};
}

function assertAttributedTargets(driver, result, variants) {
  const verdicts = driver.output.map(line => JSON.parse(line.slice('R003C mutation '.length)));
  assert.deepEqual({ ...result }, { controls: variants, targets: 2 * variants,
    detected:variants,survived:variants,unmeasured:0,unconstructed:0});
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
    const result = await campaign(campaignOptions('--generated-mutants',(entry,_,options) => measured(entry === 'index.html' ? expected : unrelated,'explicit class',options.seed)));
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
  const result = await campaign(campaignOptions('--named-mutants',(entry,_,options) => measured('B computed display',entry === 'index.html' ? 'explicit class' : 'before loader',options.seed)));
  assertAttributedTargets(driver, result, 1);
});

for (const [name,alter] of [
  ['shadowed declaration',proof => {proof.withoutSeed = proof.actual;}],
  ['unsupported declaration',proof => {proof.supported = false;}],
  ['unmarked declaration',proof => {proof.markerFound = false;}],
  ['wrong target',proof => {proof.target = 'body';}],
  ['wrong stage',proof => {proof.stage = 'exposed';}],
  ['different requested declaration',proof => {proof.specified = 'grid';}]
]) {
  test('a ' + name + ' cannot earn detection credit from a correct mismatch label', async () => {
    const driver = fixture('r003c-fan-mutants.cjs'),campaign = namedCampaign(driver,['font-class-show']);
    const result = await campaign(campaignOptions('--named-mutants',(entry,_,{seed}) => {
      const reading = measured('B computed display','explicit class',seed);
      alter(reading.results[0].realisation);return reading;
    }));
    assert.deepEqual({...result},{controls:1,targets:2,detected:0,survived:0,unmeasured:0,unconstructed:2});
  });
}
test('a realised seed cannot borrow a detector witness from another root phase', async () => {
  const driver = fixture('r003c-fan-mutants.cjs'),campaign = namedCampaign(driver,['font-class-show']);
  const result = await campaign(campaignOptions('--named-mutants',(entry,_,{seed}) => {
    const reading = measured('B computed display','explicit class',seed);
    reading.results[0].phase = 'before loader';return reading;
  }));
  assert.deepEqual({...result},{controls:1,targets:2,detected:0,survived:2,unmeasured:0,unconstructed:0});
});
test('an exposed seed cannot borrow the same property label from its hidden-stage detector', async () => {
  const driver = fixture('r003c-fan-mutants.cjs',{property:'filter'}),campaign = vm.runInContext('campaign',driver.context);
  const result = await campaign(campaignOptions('--generated-mutants',(entry,_,{seed}) => {
    const reading = measured('computed filter','explicit class',seed);reading.mismatches[0].stage = 'hidden';return reading;
  }));
  assert.deepEqual({...result},{controls:11,targets:22,detected:0,survived:22,unmeasured:0,unconstructed:0});
});
test('a stale measurement identity is unmeasured even with a realised seed and exact detector label', async () => {
  const driver = fixture('r003c-fan-mutants.cjs'),campaign = namedCampaign(driver,['font-class-show']);
  const result = await campaign(campaignOptions('--named-mutants',(entry,_,{seed}) => ({
    ...measured('B computed display','explicit class',seed),identity:{entrySha256:'0'.repeat(64),sheetSha256:'0'.repeat(64)}
  })));
  assert.deepEqual({...result},{controls:1,targets:2,detected:0,survived:0,unmeasured:2,unconstructed:0});
});
test('seed overrides are inserted at the governing fan rule and preserve its baseline declaration', () => {
  const {authored,generatedVariants} = require('./r003c-fan-mutation-inputs.cjs');
  const rule = '.atmo .anticrep{position:absolute;opacity:var(--anticrep,0);width:560px}';
  const original = '<style>.irrelevant{color:red}</style><style>' + rule + '</style>';
  const changed = authored('.atmo .anticrep{width:600px}')(original);
  assert.ok(changed.includes(rule + '.atmo .anticrep{width:600px}'));
  assert.ok(changed.startsWith('<style>.irrelevant{color:red}</style>'));
  const seeded = generatedVariants('opacity','.37')[0](original);
  assert.ok(seeded.includes(rule));assert.equal((seeded.match(/--r003c-seed:/g) ?? []).length,1);
  const {controls} = require('./r003c-fan-mutants.cjs');
  for (const name of ['constant-opacity-1','removed-centering-transform']) {
    assert.ok(controls.find(row => row[0] === name)[2](original).includes(rule),name + ' leaves a counterfactual baseline');
  }
});
test('the full campaign visits all 1192 entry targets when every engine observation is unavailable', async () => {
  const {prepareEntry} = require('./r003c-fan-cascade.cjs'),root = path.join(__dirname,'..');
  const emitted = fs.readFileSync(path.join(root,'real-sky/native-sky.css'),'utf8');
  const inputs = Object.fromEntries(['index.html','offline.html'].map(entry => [entry,
    prepareEntry(entry,fs.readFileSync(path.join(root,entry)),emitted).fixture]));
  const driver = fixture('r003c-fan-mutants.cjs',{read:file => file.endsWith('.css') ? emitted : inputs[path.basename(file)]});
  const campaign = vm.runInContext('campaign',driver.context);let measured = 0;
  const result = await campaign(campaignOptions('--mutants',() => {measured++;throw new Error('engine unavailable fixture');}));
  assert.equal(measured,1192);
  assert.deepEqual({...result},{controls:598,targets:1192,detected:0,survived:0,unmeasured:1192,unconstructed:0});
  assert.equal(driver.output.length,1192);
  assert.ok(driver.output.every(line => JSON.parse(line.slice('R003C mutation '.length)).result === 'UNMEASURED'));
});
test('the real sampler withholds a clean sample when its parked font fulfillment times out late', {timeout:20000}, async t => {
  // Healthy DOM observations are doubles. Sampler and CDP lifetime are real;
  // the parked font fulfillment reply alone is dropped at the real deadline.
  const input = new EventEmitter(),output = new EventEmitter(),child = new EventEmitter();
  output.setEncoding = () => output;child.stdio = [null,null,null,input,output];
  child.kill = () => child.emit('close',null,'SIGTERM');
  const deliver = frame => output.emit('data',JSON.stringify(frame) + '\0');
  const domBrowser = browserDouble({documentRequest:false,prayer:false,fontRequest:false});
  const dom = await domBrowser.page(() => assert.fail('DOM double cannot fulfil a routed request'));
  let disposed = false,dropped = 0;
  input.write = bytes => {
    const {id,method,params} = JSON.parse(bytes.slice(0,-1));
    if (method === 'Fetch.fulfillRequest' && params.requestId === 'font') {dropped++;return;}
    queueMicrotask(async () => {
      let result = {
        'Browser.getVersion':{product:'late sampler protocol double'},'Target.createBrowserContext':{browserContextId:'context'},
        'Target.createTarget':{targetId:'target'},'Target.attachToTarget':{sessionId:'session'}
      }[method] ?? {};
      if (method === 'Page.navigate') {
        await dom.goto(params.url);result = {frameId:'main',loaderId:'entry'};
        for (const [requestId,url] of [['entry',params.url.split('#')[0]],['css',origin + '/real-sky/native-sky.css'],
          ['prayer','https://api.aladhan.com/v1/timings/' + currentDay],['font','https://fonts.googleapis.com/css2']]) {
          deliver({sessionId:'session',method:'Fetch.requestPaused',params:{requestId,request:{url}}});
        }
        await new Promise(resolve => setImmediate(resolve));
        deliver({sessionId:'session',method:'Page.frameNavigated',params:{frame:{id:'main',loaderId:'entry'}}});
      }
      if (method === 'Runtime.evaluate') {
        const at = params.expression.lastIndexOf(')(');
        const fn = vm.runInNewContext('(' + params.expression.slice(1,at) + ')');
        const argument = JSON.parse(params.expression.slice(at+2,-1) || 'null');
        result = {result:{value:await dom.evaluate(fn,argument)}};
      }
      if (method === 'Target.disposeBrowserContext') disposed = true;
      deliver({id,result});if (method === 'Browser.close') child.emit('close',0,null);
    });
  };
  const adapter = loadAdapter('r003c-chromium.cjs',{'node:child_process':{spawn:() => child},'node:fs':{existsSync:() => true}});
  const browser = await adapter.launch('profile',origin),started = Date.now();
  try {
    await assert.rejects(sample(browser),/Chromium protocol timeout: Fetch.fulfillRequest/);
    assert.equal(dropped,1);assert.equal(disposed,true);
    assert.deepEqual(domBrowser.observations,['before loader','explicit class']);
    t.diagnostic('real 12000ms protocol deadline; no sample returned; elapsed=' + (Date.now()-started) + 'ms');
  } finally {await browser.close();}
});

for (const event of ['connect', 'upgrade']) {
  test('proxy owns a handed-off ' + event + ' socket before refusing it and retains a peer reset', async () => {
    const driver = fixture('r003c-fan-browser.cjs');
    const proxy = vm.runInContext('refusingProxy', driver.context)();
    const socket = new EventEmitter();
    Object.assign(socket, {localAddress:'127.0.0.1',remoteAddress:'127.0.0.1',localPort:8311,remotePort:49200});
    let response = '', destroyed = false;
    socket.end = bytes => {
      assert.ok(socket.listenerCount('error') > 0, 'detached socket has an error owner before the 403 write');
      response += bytes;
    };
    socket.destroy = () => { destroyed = true; socket.emit('close', true); };
    proxy.server.emit(event, {method:event === 'connect' ? 'CONNECT' : 'GET',url:'aus5.mozilla.org:443',headers:{}},socket);
    assert.match(response, /^HTTP\/1\.1 403 Forbidden/);
    assert.doesNotThrow(() => socket.emit('error',Object.assign(new Error('read ECONNRESET'),{code:'ECONNRESET',syscall:'read'})));
    assert.equal(destroyed,true);
    assert.equal(proxy.attempts.length,1);
    const state = proxy.diagnostics();
    assert.ok(state.events.some(row => row.event === 'peer-reset-after-refusal' && row.role === 'proxy' && row.method === (event === 'connect' ? 'CONNECT' : 'GET')));
    assert.ok(state.events.some(row => row.event === 'socket-close'));
    assert.throws(() => proxy.assertIsolated(),/unrouted attempt/,'a handled reset never erases the forbidden attempt');
  });
}

test('unexpected proxy socket errors remain command failures after refusal', () => {
  const driver = fixture('r003c-fan-browser.cjs');
  const proxy = vm.runInContext('refusingProxy', driver.context)();
  const socket = new EventEmitter();
  socket.end = () => {};
  socket.destroy = () => socket.emit('close',true);
  proxy.server.emit('connect',{method:'CONNECT',url:'example.test:443',headers:{}},socket);
  assert.doesNotThrow(() => socket.emit('error',Object.assign(new Error('write EPIPE'),{code:'EPIPE',syscall:'write'})));
  assert.throws(() => proxy.assertHealthy(),/EPIPE/);
  assert.equal(proxy.attempts.length,1);
});

test('font route has an explicit empty outcome that cannot start the fixture TTF', async () => {
  const driver = fixture('r003c-fan-browser.cjs');
  const counts = {font:0};
  const route = vm.runInContext('routeFor',driver.context)(origin,'index.html',Promise.resolve('empty'),counts);
  const response = await route('https://fonts.googleapis.com/css2');
  assert.equal(response.body,'');
  assert.equal(response.headers['content-type'],'text/css');
  assert.deepEqual(Array.from(counts.fontDispositions),['empty']);
});

test('three-phase font route retains the real local fixture stylesheet', async () => {
  const driver = fixture('r003c-fan-browser.cjs');
  const counts = {font:0};
  const route = vm.runInContext('routeFor',driver.context)(origin,'index.html',Promise.resolve('load'),counts);
  const response = await route('https://fonts.googleapis.com/css2');
  assert.match(response.body,/@font-face/);
  assert.match(response.body,/http:\/\/127\.0\.0\.1:8310\/fixture\.ttf/);
  assert.deepEqual(Array.from(counts.fontDispositions),['load']);
});

for (const [name,full,fail,expected] of [['two-phase',false,false,'empty'],['three-phase',true,false,'load'],['early failure',true,true,'empty']]) {
  test('sampler gives its parked font route the ' + name + ' close disposition', async () => {
    const driver = fixture('r003c-fan-browser.cjs');
    const browser = browserDouble({observe:fail ? emptyObservation : completeObservation});
    const makePage = browser.page.bind(browser);
    const fonts = [];
    browser.page = async route => {
      const page = await makePage(async url => {
        const result = await route(url);
        if (url.startsWith('https://fonts.googleapis.com/')) fonts.push(result.body);
        return result;
      });
      page.close = async () => { await new Promise(resolve => setImmediate(resolve)); };
      return page;
    };
    const {createSite, sample} = vm.runInContext('module.exports', driver.context);
    const task = sample(browser,origin,'index.html',true,full,undefined,{site:createSite('font')});
    if (fail) await assert.rejects(task,/B fan box/); else await task;
    assert.equal(fonts.length,1);
    if (expected === 'empty') assert.equal(fonts[0],''); else assert.match(fonts[0],/@font-face/);
  });
}

test('a normal TCP proxy refusal forwards no bytes and still fails strict isolation', async () => {
  const net = require('node:net');
  const {once} = require('node:events');
  const {refusingProxy,listen} = require('./r003c-fan-browser.cjs');
  let forwarded = 0;
  const target = net.createServer(socket => {forwarded++;socket.destroy();});
  target.listen(0,'127.0.0.1');
  await once(target,'listening');
  const proxy = refusingProxy();
  const address = new URL(await listen(proxy.server));
  const client = net.connect(Number(address.port),'127.0.0.1');
  let response = '';
  client.setEncoding('utf8');client.on('data',bytes => {response += bytes;});
  try {
    await once(client,'connect');
    client.write('CONNECT 127.0.0.1:' + target.address().port + ' HTTP/1.1\r\nHost: local-control\r\n\r\n');
    await once(client,'close');
    assert.match(response,/^HTTP\/1\.1 403 Forbidden/);
    assert.equal(forwarded,0);
    assert.equal(proxy.attempts.length,1);
    assert.equal(proxy.attempts[0].method,'CONNECT');
    await proxy.close();
    assert.equal(proxy.diagnostics().openSockets.length,0);
    assert.ok(proxy.diagnostics().events.some(row => row.event === 'socket-close'));
    proxy.assertHealthy();
    assert.throws(() => proxy.assertIsolated(),/unrouted attempt/);
  } finally {
    client.destroy();await proxy.close();await new Promise(resolve => target.close(resolve));
  }
});

test('network settlement waits for owned socket close after the HTTP server acknowledgement', async () => {
  const {networkOwner} = require('./r003c-fan-browser.cjs');
  const server = new EventEmitter();server.listening = true;
  server.close = callback => {server.listening = false;callback();};
  const socket = new EventEmitter();socket.destroy = () => {};
  const owner = networkOwner(server,'site');server.emit('connection',socket);
  let settled = false;
  const closing = owner.close().then(() => {settled = true;});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(settled,false,'server close acknowledgement cannot stand in for socket close');
  socket.emit('error',Object.assign(new Error('late socket failure'),{code:'EPIPE'}));
  socket.emit('close',true);
  await closing;
  assert.equal(owner.diagnostics().openSockets.length,0);
  assert.throws(() => owner.assertHealthy(),/late socket failure/);
});

test('repair-controls visits the four diagnosed seed kinds on both entries without substituting other targets', async () => {
  const {prepareEntry} = require('./r003c-fan-cascade.cjs'),root = path.join(__dirname,'..');
  const emitted = fs.readFileSync(path.join(root,'real-sky/native-sky.css'),'utf8');
  const inputs = Object.fromEntries(['index.html','offline.html'].map(entry => [entry,
    prepareEntry(entry,fs.readFileSync(path.join(root,entry)),emitted).fixture]));
  const driver = fixture('r003c-fan-mutants.cjs',{read:file => file.endsWith('.css') ? emitted : inputs[path.basename(file)]});
  const result = await vm.runInContext('campaign',driver.context)(campaignOptions('--repair-controls',() => {
    throw new Error('native fixture unavailable');
  }));
  assert.deepEqual({...result},{controls:4,targets:8,detected:0,survived:0,unmeasured:8,unconstructed:0});
  const rows = driver.output.map(line => JSON.parse(line.slice('R003C mutation '.length)));
  assert.deepEqual([...new Set(rows.map(row => row.name))].sort(),
    ['card-shadow-removed','family---anticrep-5','family---antix-5','root-language-changed']);
  assert.ok(rows.every(row => row.result === 'UNMEASURED'));
});

for (const [name,args,reason] of [
  ['unscoped duration',['--startup-ms=60000'],/requires --startup-probe/],
  ['wrong engine',['--startup-probe','--engine=webkit'],/requires --engine=firefox/],
  ['short hold',['--startup-probe','--engine=firefox','--startup-ms=31000'],/60000/],
  ['fractional hold',['--startup-probe','--engine=firefox','--startup-ms=60000.5'],/integer/],
  ['mixed campaign',['--startup-probe','--engine=firefox','--mutants'],/cannot select a campaign/]
]) {
  test('startup CLI refuses ' + name + ' before network or launch effects', async () => {
    const driver = fixture('r003c-fan-browser.cjs',{cli:true,args});
    await driver.completion;
    assert.equal(driver.processDouble.exitCode,2);
    assert.match(driver.errors.join('\n'),reason);
    assert.deepEqual(driver.effects,{guard:0,listen:0,launch:0,write:0});
  });
}

test('a site read error after headers fails through owned cleanup without a second header write', () => {
  const stream = new EventEmitter();stream.pipe = () => {};stream.destroy = () => {};
  const driver = fixture('r003c-fan-browser.cjs',{stream});
  const site = vm.runInContext('createSite',driver.context)('font');
  const socket = new EventEmitter();socket.destroy = () => socket.emit('close',true);
  const response = new EventEmitter();let headers = 0,destroyed = false;
  response.writeHead = () => {assert.equal(headers++,0,'headers cannot be written again');response.headersSent = true;return response;};
  response.end = () => {};
  response.destroy = () => {destroyed = true;response.emit('close');};
  site.server.emit('request',{url:'/real-sky/native-sky.js',method:'GET',headers:{host:'127.0.0.1:8310'},socket},response);
  stream.emit('open');
  assert.doesNotThrow(() => stream.emit('error',new Error('seeded interrupted file read')));
  assert.equal(destroyed,true);
  assert.equal(headers,1);
  assert.throws(() => site.assertHealthy(),/seeded interrupted file read/);
  assert.doesNotThrow(() => response.emit('error',new Error('seeded response failure')));
  assert.throws(() => site.assertHealthy(),error => {
    assert.match(error.message,/site network failed/);
    assert.equal(error.errors.length,2);
    assert.match(error.errors[0].message,/seeded interrupted file read/);
    assert.match(error.errors[1].message,/seeded response failure/);
    return true;
  });
});
