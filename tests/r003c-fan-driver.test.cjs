'use strict';

const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const fs = require('node:fs');
const { createRequire } = require('node:module');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const origin = 'http://127.0.0.1:8310';
const sheet = '.atmo .anticrep{display:none!important}';
const activeStyle = '<style>' + sheet + '</style>';
const entryBytes = '<head><style>.c{overflow:hidden}</style>' + activeStyle +
  '</head><body><div class="anticrep"></div></body>';
const structureFailure = 'one active native fan in its card atmosphere';

function browserDouble({ fan = true, prayer = true, prayerDay = '08-09-2026', documentRequest = true,
  rightPage = true, inert = false, liveStyle = !inert } = {}) {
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
          querySelectorAll: () => inert ? [{ content: { querySelectorAll: () => [style] } }] : []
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
            return { phase: argument.phase, failures: [] };
          }
          const qaState = () => ({
            cache: { prayerLoaded: true, prayerStale: false, prayerDate: '2026-09-08' },
            sim: '2026-09-08 18:55', zone: { live: 'Asia/Riyadh' }
          });
          return vm.runInNewContext('(' + fn + ')(argument)', {
            argument, document: doc, location: new URL(url), window: { qaState }
          });
        }
      };
    }
  };
}

function fixture(file, { args = [], browser = browserDouble(), cli = false } = {}) {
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
    readFileSync: file => file.endsWith('.css') ? sheet : entryBytes
  };
  const moduleDouble = { exports: {} };
  const loadDouble = id => {
    if (id === 'node:fs') return fsDouble;
    if (id === 'node:http') return { createServer };
    if (id === 'node:timers/promises') return { setTimeout: async () => {} };
    if (id === './r003c-chromium.cjs') return { async launch() { effects.launch++; return browser; } };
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

async function sample(browser, entry = 'index.html', inertSheet) {
  const driver = fixture('r003c-fan-browser.cjs');
  await driver.completion;
  return vm.runInContext('sample', driver.context)(browser, origin, entry, true, false, inertSheet);
}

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
