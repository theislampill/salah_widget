'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { once } = require('node:events');
const { setTimeout: delay } = require('node:timers/promises');
const guard = require('../tools/qa/v1_net_guard.cjs');
const chromium = require('./r003c-chromium.cjs');
const prayer = require('./r0002-ordinary.json');
const { browserChecks, maskImage } = require('./r003c-fan-observation.cjs');
const { boundResponse } = require('./r003c-fan-transport.cjs');

const root = path.resolve(__dirname, '..');
const entries = ['index.html', 'offline.html'];
const generated = 'real-sky/native-sky.css';
const selectors = ['--mutants', '--named-mutants', '--generated-mutants'];
const sha = value => require('node:crypto').createHash('sha256').update(value).digest('hex');
const mime = { '.css': 'text/css', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.html': 'text/html; charset=utf-8', '.wasm': 'application/wasm', '.ttf': 'font/ttf', '.png': 'image/png', '.webp': 'image/webp' };

async function listen(server) {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

function fontFixture() {
  const candidates = [process.env.R003C_FIXTURE_FONT,
    process.env.WINDIR && path.join(process.env.WINDIR, 'Fonts', 'arial.ttf'),
    '/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',
    '/usr/share/fonts/truetype/liberation2/LiberationSans-Regular.ttf',
    '/System/Library/Fonts/Supplemental/Arial.ttf'];
  const filename = candidates.find(candidate => candidate && fs.existsSync(candidate));
  assert.ok(filename, 'no local TTF fixture; set R003C_FIXTURE_FONT');
  return fs.readFileSync(filename);
}

function respond(res, type, body) {
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  res.end(body);
}

function createSite(font) {
  let overlay;
  const server = http.createServer((req, res) => {
    const name = new URL(req.url, 'http://127.0.0.1').pathname.slice(1);
    if (name === 'fixture.ttf') return respond(res, 'font/ttf', font);
    if (name === 'review-fan-override.css' || name === 'other.css') {
      return respond(res, 'text/css', name.startsWith('review') ? '.c .atmo .anticrep{display:block!important}' : '');
    }
    const ext = path.extname(name);
    const asset = /^(?:real-sky\/|moon\/|config\.js$)/.test(name) && !name.split('/').includes('..');
    if (req.method !== 'GET' || (!entries.includes(name) && !asset)) {
      res.writeHead(404).end();
      return;
    }
    const candidate = overlay && path.join(overlay, name);
    const file = candidate && fs.existsSync(candidate) ? candidate : path.join(root, name);
    const stream = fs.createReadStream(file);
    stream.once('open', () => res.writeHead(200, { 'content-type': mime[ext] ?? 'application/octet-stream',
      'cache-control': 'no-store' }));
    stream.once('error', () => res.writeHead(404).end());
    res.once('close', () => stream.destroy());
    stream.pipe(res);
  });
  return { server, use(directory) { overlay = directory; } };
}

function refusingProxy() {
  const attempts = [];
  const server = http.createServer((req, res) => {
    attempts.push(req.url);
    res.writeHead(403).end();
  });
  for (const event of ['connect', 'upgrade']) {
    server.on(event, (req, socket) => {
      attempts.push(req.url);
      socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');
    });
  }
  return { server, attempts };
}

const fixture = (body, type) => ({ body, headers: { 'content-type': type, 'access-control-allow-origin': '*' } });
function routeFor(origin, entry, fontGate, counts, identity) {
  const fonts = [['Inter', 400], ['Inter', 600], ['Fraunces', 600]].map(([family, weight]) =>
    '@font-face{font-family:' + family + ';font-weight:' + weight + ';src:url("' + origin + '/fixture.ttf")}').join('');
  return async raw => {
    const url = new URL(raw);
    if (url.origin === origin) {
      if (url.pathname === '/' + entry) counts.entry++;
      const expected = url.pathname === '/' + entry ? identity?.entrySha256 :
        url.pathname === '/' + generated ? identity?.sheetSha256 : null;
      if (expected) {
        const response = await boundResponse(url.href, expected);
        counts.served.push(response.receipt);
        return response;
      }
      return true;
    }
    if (['about:', 'data:', 'blob:'].includes(url.protocol)) return true;
    if (url.origin === 'https://fonts.googleapis.com' && url.pathname === '/css2') {
      counts.font++;
      await fontGate;
      return fixture(fonts, 'text/css');
    }
    const date = url.pathname.match(/^\/v1\/timings\/((\d{2})-(\d{2})-(\d{4}))$/);
    if (date && url.origin === 'https://api.aladhan.com') {
      counts.prayer++;
      const [, requestDay, day, month, year] = date;
      counts.prayerDates.push(requestDay);
      const result = structuredClone(prayer);
      Object.assign(result.date.gregorian, { date: requestDay, day, year,
        month: { number: +month, en: new Intl.DateTimeFormat('en', { month: 'long', timeZone: 'UTC' })
          .format(new Date(Date.UTC(+year, +month - 1, +day))) } });
      result.meta.timezone = 'Asia/Riyadh';
      return fixture(JSON.stringify({ code: 200, status: 'OK', data: result }), 'application/json');
    }
    counts.aborted++;
    return false;
  };
}

async function waitFor(page, fn, label, timeout = 22000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const ready = await page.evaluate(fn);
    if (ready) return ready;
    await delay(60);
  }
  throw new Error('fixture did not reach ' + label);
}

function requireBox(box, label) {
  assert.ok(box && ['x', 'y', 'width', 'height'].every(field => Number.isFinite(box[field])),
    label + ' requires a finite rectangle');
}

async function observePhase(page, phase, forced, options = {}) {
  const reading = await page.evaluate(browserChecks, { phase, forced, maskImage,
    generatedCss:options.generatedCss,seed:options.seed });
  assert.equal(reading?.phase, phase, 'observation phase matches the requested ' + phase);
  assert.ok(Array.isArray(reading.mismatches), phase + ': expected observation mismatches array');
  requireBox(reading.hidden?.box, phase + ': B fan box');
  // A missing active hide group is itself a measured failure and prevents the A1 control.
  if (!reading.exposed && reading.mismatches.some(({ label }) => label === 'active generated hide group')) return reading;
  requireBox(reading.exposed?.box, phase + ': A1 fan box');
  requireBox(reading.exposed.card, phase + ': A1 card box');
  requireBox(reading.exposed.atmo, phase + ': A1 atmosphere box');
  if (reading.mismatches.length === 0) {
    assert.ok([reading.centerX, reading.centerY, reading.cutoff].every(Number.isFinite),
      phase + ': expected finite A1 center and cutoff');
  }
  return reading;
}

function entryBinding(generatedCss) {
  const offline = location.pathname.endsWith('/offline.html');
  const final = [...document.head.querySelectorAll(':scope > style, :scope > link[rel~="stylesheet"]')].at(-1);
  const bound = offline ? final?.tagName === 'STYLE' && final.textContent === generatedCss :
    final?.tagName === 'LINK' && new URL(final.href).origin === location.origin &&
    new URL(final.href).pathname === '/real-sky/native-sky.css';
  return {bound:!!bound,active:!!(bound && final.sheet && !final.sheet.disabled && matchMedia(final.media || 'all').matches)};
}

async function sample(browser, origin, entry, forced, full = true, inertSheet, options = {}) {
  const gate = Promise.withResolvers();
  const counts = {entry:0,font:0,prayer:0,prayerDates:[],aborted:0,served:[]};
  const generatedCss = options.generatedCss ?? fs.readFileSync(path.join(root,generated),'utf8');
  const identity = options.identity ?? {entrySha256:sha(fs.readFileSync(path.join(root,entry))),sheetSha256:sha(generatedCss)};
  assert.equal(sha(generatedCss),identity.sheetSha256,'supplied stylesheet identity matches its bytes');
  let page, reading;
  const errors = [];
  try {
    page = await browser.page(routeFor(origin,entry,gate.promise,counts,identity),() => gate.resolve());
    const scene = '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&qa=1' +
      '&simTime=18:55&simWx=0&simCloud=0&simHumid=0' + (forced ? '&debugOptic=anticrep' : '');
    const target = origin + '/' + entry + scene;
    await page.goto(target);
    await waitFor(page, () => document.readyState !== 'loading' && !!document.querySelector('.c'), 'parsed entry');
    // Observe structure before waiting for the fixture, but score it only after admission.
    const { url, ...structure } = await page.evaluate(() => ({
      url: location.href, fan: document.querySelectorAll('.anticrep').length,
      nested: document.querySelectorAll('.c > .atmo > div.anticrep').length
    }));
    assert.equal(url, target, 'parsed entry URL matches the served target');
    assert.ok(counts.entry > 0, 'local entry request observed');
    assert.ok(counts.served.some(receipt => new URL(receipt.url).pathname === '/' + entry &&
      receipt.sha256 === identity.entrySha256),'digest-checked entry response delivered to the browser');
    const prayerDate = await waitFor(page, () => {
      const card = document.querySelector('.c');
      if (!card.style.getPropertyValue('--antix') ||
        card.classList.contains('sky-pending') || card.classList.contains('sky-initializing')) return false;
      const state = window.qaState?.();
      if (state?.cache.prayerLoaded && !state.cache.prayerStale &&
        state.cache.prayerDate === state.sim.split(' ')[0] && state.zone?.live === 'Asia/Riyadh') return state.cache.prayerDate;
      return false;
    }, 'current timetable and steady optic publication');
    assert.ok(counts.prayerDates.includes(prayerDate), 'synthetic timetable request observed for ' + prayerDate);
    if (inertSheet !== undefined) {
      const binding = await page.evaluate(sheet => ({
        inert: [...document.head.querySelectorAll(':scope > template')].flatMap(template =>
          [...template.content.querySelectorAll('style')])
          .filter(style => style.sheet === null && style.textContent === sheet).length,
        live: [...document.querySelectorAll('style')].filter(style => style.textContent === sheet).length
      }), inertSheet);
      assert.ok(binding.inert === 1 && binding.live === 0, 'expected one inert generated stylesheet and no live copy');
    }
    if (structure.fan !== 1 || structure.nested !== 1) {
      const binding = await page.evaluate(entryBinding,generatedCss);
      assert.ok(binding.bound && binding.active,'structural sample requires its active generated sheet binding');
      if (entry === 'index.html') assert.ok(counts.served.some(receipt =>
        new URL(receipt.url).pathname === '/' + generated && receipt.sha256 === identity.sheetSha256),
        'structural sample requires its digest-checked generated stylesheet');
      const label = 'one active native fan in its card atmosphere';
      reading = {failures:[label],mismatches:[{label,stage:'structure',target:'fan'}],structure,counts,identity};
    } else {
      const results = [];
      for (const phase of ['before loader','explicit class']) {
        results.push(await observePhase(page,phase,forced,{...options,generatedCss}));
      }
      gate.resolve();
      if (full) {
        await waitFor(page,() => document.documentElement.classList.contains('webfonts'),'font loader class');
        assert.equal(counts.font,1,'synthetic font stylesheet consumed once');
        results.push(await observePhase(page,'loader applied',forced,{...options,generatedCss}));
      }
      const mismatches = results.flatMap(({phase,mismatches}) => mismatches.map(mismatch => ({phase,...mismatch})));
      const failures = mismatches.map(({phase,label,detail}) => phase + ': ' + label + (detail ? ' ' + detail : ''));
      if (entry === 'index.html' && !mismatches.some(({label}) =>
        ['generated sheet binding','generated sheet active on screen'].includes(label))) {
        assert.ok(counts.served.some(receipt => new URL(receipt.url).pathname === '/' + generated &&
          receipt.sha256 === identity.sheetSha256),'digest-checked generated stylesheet delivered to the browser');
      }
      reading = {results,counts,identity,structure,failures,mismatches};
    }
  } catch (error) { errors.push(error); }
  // Every observation is provisional until request and context settlement.
  // Release the gate on setup failure too, and preserve both error causes.
  gate.resolve();
  try { await page?.close(); } catch (error) { errors.push(error); }
  if (errors.length) throw combined(errors,'sample and settlement failed');
  assert.ok(reading,'settled sample requires an observation');
  reading.settled = true;
  return reading;
}
function combined(errors,message) {
  return errors.length === 1 ? errors[0] : new AggregateError(errors,message + ': ' + errors.map(error => error.message).join('; '));
}

async function main() {
  const argv = process.argv.slice(2);
  const engines = argv.filter(arg => arg.startsWith('--engine='));
  for (const arg of argv) {
    assert.ok(selectors.includes(arg) || arg === '--equivalents' || engines.includes(arg), 'unknown option: ' + arg);
  }
  assert.ok(engines.length <= 1, 'specify at most one engine');
  const engine = engines[0]?.slice('--engine='.length) ?? 'chromium';
  assert.ok(['chromium', 'firefox', 'webkit'].includes(engine), 'unknown engine: ' + engine);
  const args = new Set(argv);
  const mutationsRequested = selectors.some(flag => args.has(flag));
  const mutants = mutationsRequested || args.has('--equivalents') ? require('./r003c-fan-mutants.cjs') : null;
  mutants?.assertCompatibleSelectors(args);
  guard.install();
  const temp = fs.realpathSync(process.env.R003C_SCRATCH_ROOT ||
    (process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA, 'Temp') : '/tmp'));
  const relative = path.relative(fs.realpathSync(root), temp);
  assert.ok(path.isAbsolute(relative) || relative.startsWith('..' + path.sep), 'scratch must be outside the worktree');
  const font = fontFixture();
  const scratch = fs.realpathSync(fs.mkdtempSync(path.join(temp, 'r003c-fan-')));
  assert.equal(path.dirname(scratch), temp, 'resolved scratch is a direct child of the selected temp directory');
  const site = createSite(font);
  const proxy = refusingProxy();
  let browser, terminal;
  const errors = [];
  try {
    const origin = await listen(site.server);
    const proxyOrigin = await listen(proxy.server);
    browser = engine === 'chromium' ? await chromium.launch(path.join(scratch, 'profile'), proxyOrigin) :
      await require('./r003c-fan-playwright.cjs').launch(engine, proxyOrigin);
    console.log('R003C identity ' + JSON.stringify({ engine, product: browser.product, fontFixtureSha256: sha(font),
      stylesheetSha256: sha(fs.readFileSync(path.join(root, generated))),
      entries: Object.fromEntries(entries.map(name => [name, sha(fs.readFileSync(path.join(root, name)))])) }));
    let failures = 0;
    const results = [];
    for (const entry of entries) {
      for (const forced of [false, true]) {
        const result = await sample(browser, origin, entry, forced);
        console.log('R003C sample ' + JSON.stringify({ entry, forced, ...result }));
        failures += result.failures.length;
        results.push({ name: entry + (forced ? ' forced' : ' default'), status: result.failures.length ? 'FAIL' : 'PASS' });
      }
    }
    let mutations, equivalence;
    if (mutationsRequested) {
      assert.equal(failures, 0, 'baseline browser checks must pass before scoring controls');
      mutations = await mutants.campaign({ args, root, scratch, site, entries, generated,
        measure:(entry,inertSheet,options) => sample(browser,origin,entry,true,false,inertSheet,options) });
    }
    if (args.has('--equivalents')) {
      assert.equal(failures,0,'baseline browser checks must pass before equivalent inputs');
      equivalence = await mutants.equivalenceCampaign({root,scratch,site,entries,generated,
        measure:(entry,forced,options) => sample(browser,origin,entry,forced,true,undefined,options)});
    }
    const closing = browser;
    browser = null;
    await closing.close();
    assert.deepEqual(proxy.attempts, [], 'refusing proxy observed an unrouted attempt');
    assert.deepEqual(guard.state.refused, [], 'Node refused an outbound attempt');
    const status = failures || mutations?.survived || equivalence?.failed ? 'FAIL' :
      mutations?.unmeasured || mutations?.unconstructed || equivalence?.unmeasured ? 'INCOMPLETE' : 'PASS';
    terminal = {status,results,failures,mutations,equivalence};
  } catch (error) { errors.push(error); }
  if (browser) { try { await browser.close(); } catch (error) { errors.push(error); } }
  for (const server of [site.server,proxy.server]) {
    if (server.listening) {
      try { await new Promise((resolve,reject) => server.close(error => error ? reject(error) : resolve())); }
      catch (error) { errors.push(error); }
    }
  }
  try { fs.rmSync(scratch,{recursive:true,force:true,maxRetries:3,retryDelay:100}); }
  catch (error) { errors.push(error); }
  if (errors.length) throw combined(errors,'browser run and cleanup failed');
  assert.ok(terminal,'completed browser run requires a terminal result');
  console.log(JSON.stringify(terminal));
  process.exitCode = terminal.status === 'PASS' ? 0 : terminal.status === 'FAIL' ? 1 : 2;
}
module.exports = {main,sample,observePhase,routeFor,createSite,listen,combined};
if (require.main === module) main().catch(error => { console.error(error);process.exitCode = 2; });
