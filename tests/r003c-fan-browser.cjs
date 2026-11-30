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
const { browserChecks } = require('./r003c-fan-observation.cjs');

const root = path.resolve(__dirname, '..');
const entries = ['index.html', 'offline.html'];
const generated = 'real-sky/native-sky.css';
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
function routeFor(origin, fontGate, counts) {
  const fonts = [['Inter', 400], ['Inter', 600], ['Fraunces', 600]].map(([family, weight]) =>
    '@font-face{font-family:' + family + ';font-weight:' + weight + ';src:url("' + origin + '/fixture.ttf")}').join('');
  return async raw => {
    const url = new URL(raw);
    if (url.origin === origin || ['about:', 'data:', 'blob:'].includes(url.protocol)) return true;
    if (url.origin === 'https://fonts.googleapis.com' && url.pathname === '/css2') {
      counts.font++;
      await fontGate;
      return fixture(fonts, 'text/css');
    }
    const date = url.pathname.match(/^\/v1\/timings\/(\d{2})-(\d{2})-(\d{4})$/);
    if (date && url.origin === 'https://api.aladhan.com') {
      counts.prayer++;
      const [, day, month, year] = date;
      const result = structuredClone(prayer);
      Object.assign(result.date.gregorian, { date: date[0].split('/').at(-1), day, year,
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
    try {
      if (await page.evaluate(fn)) return;
    } catch (error) {
      if (!/execution context was destroyed|cannot find context with specified id/i.test(error.message)) throw error;
    }
    await delay(60);
  }
  throw new Error('fixture did not reach ' + label);
}

async function sample(browser, origin, entry, forced, full = true) {
  const gate = Promise.withResolvers();
  const counts = { font: 0, prayer: 0, aborted: 0 };
  const page = await browser.page(routeFor(origin, gate.promise, counts));
  try {
    const scene = '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&qa=1' +
      '&simTime=18:55&simWx=0&simCloud=0&simHumid=0' + (forced ? '&debugOptic=anticrep' : '');
    await page.goto(origin + '/' + entry + scene);
    await waitFor(page, () => document.readyState !== 'loading' && !!document.querySelector('.c'), 'parsed entry');
    // Missing/inert fan is a measured failure. It must not be turned into a readiness timeout.
    const structure = await page.evaluate(() => ({
      fan: document.querySelectorAll('.anticrep').length,
      nested: document.querySelectorAll('.c > .atmo > div.anticrep').length
    }));
    if (structure.fan !== 1 || structure.nested !== 1) return { failures: ['one active native fan in its card atmosphere'], structure };
    await waitFor(page, () => {
      const card = document.querySelector('.c');
      if (!card.style.getPropertyValue('--antix') ||
        card.classList.contains('sky-pending') || card.classList.contains('sky-initializing')) return false;
      const state = window.qaState?.();
      return state?.cache.prayerLoaded && !state.cache.prayerStale &&
        state.cache.prayerDate === state.sim.split(' ')[0] && state.zone?.live === 'Asia/Riyadh';
    }, 'current timetable and steady optic publication');
    const results = [];
    for (const phase of ['before loader', 'explicit class']) {
      results.push(await page.evaluate(browserChecks, { phase, forced }));
    }
    gate.resolve();
    if (full) {
      await waitFor(page, () => document.documentElement.classList.contains('webfonts'), 'font loader class');
      assert.equal(counts.font, 1, 'synthetic font stylesheet consumed once');
      results.push(await page.evaluate(browserChecks, { phase: 'loader applied', forced }));
    }
    assert.ok(counts.prayer > 0, 'synthetic timetable request observed');
    return { results, counts, failures: results.flatMap(row => row.failures.map(failure => row.phase + ': ' + failure)) };
  } finally {
    gate.resolve();
    await page.close();
  }
}

async function main() {
  guard.install();
  const args = new Set(process.argv.slice(2));
  const engine = [...args].find(arg => arg.startsWith('--engine='))?.split('=')[1] ?? 'chromium';
  assert.ok(['chromium', 'firefox', 'webkit'].includes(engine), 'unknown engine');
  const temp = fs.realpathSync(process.env.R003C_SCRATCH_ROOT ||
    (process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA, 'Temp') : '/tmp'));
  const relative = path.relative(fs.realpathSync(root), temp);
  assert.ok(path.isAbsolute(relative) || relative.startsWith('..' + path.sep), 'scratch must be outside the worktree');
  const font = fontFixture();
  const scratch = fs.realpathSync(fs.mkdtempSync(path.join(temp, 'r003c-fan-')));
  assert.equal(path.dirname(scratch), temp, 'resolved scratch is a direct child of the selected temp directory');
  const site = createSite(font);
  const proxy = refusingProxy();
  let browser;
  try {
    const origin = await listen(site.server);
    const proxyOrigin = await listen(proxy.server);
    browser = engine === 'chromium' ? await chromium.launch(path.join(scratch, 'profile'), proxyOrigin) :
      await require('./r003c-fan-playwright.cjs').launch(engine, proxyOrigin);
    console.log(JSON.stringify({ engine, product: browser.product, fontFixtureSha256: sha(font),
      stylesheetSha256: sha(fs.readFileSync(path.join(root, generated))),
      entries: Object.fromEntries(entries.map(name => [name, sha(fs.readFileSync(path.join(root, name)))])) }));
    let failures = 0;
    const results = [];
    for (const entry of entries) {
      for (const forced of [false, true]) {
        const result = await sample(browser, origin, entry, forced);
        console.log(JSON.stringify({ entry, forced, ...result }));
        failures += result.failures.length;
        results.push({ name: entry + (forced ? ' forced' : ' default'), status: result.failures.length ? 'FAIL' : 'PASS' });
      }
    }
    if (args.has('--mutants') || args.has('--named-mutants') || args.has('--generated-mutants')) {
      assert.equal(failures, 0, 'baseline browser checks must pass before scoring controls');
      const { campaign } = require('./r003c-fan-mutants.cjs');
      failures += await campaign({ args, root, scratch, site, entries, generated,
        measure: (entry, forced) => sample(browser, origin, entry, forced, false) });
    }
    await browser.close();
    browser = null;
    assert.deepEqual(proxy.attempts, [], 'refusing proxy observed an unrouted attempt');
    assert.deepEqual(guard.state.refused, [], 'Node refused an outbound attempt');
    console.log(JSON.stringify({ status: failures ? 'FAIL' : 'PASS', results, failures }));
    process.exitCode = failures ? 1 : 0;
  } finally {
    try { if (browser) await browser.close(); } finally {
      for (const server of [site.server, proxy.server]) {
        if (server.listening) await new Promise(resolve => server.close(resolve));
      }
      fs.rmSync(scratch, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 });
    }
  }
}

main().catch(error => {
  console.error(error);
  process.exitCode = 2;
});
