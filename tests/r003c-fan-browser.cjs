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
const { boundResponse, entryDelivery } = require('./r003c-fan-transport.cjs');

const root = path.resolve(__dirname, '..');
const entries = ['index.html', 'offline.html'];
const generated = 'real-sky/native-sky.css';
const selectors = ['--mutants', '--named-mutants', '--generated-mutants', '--repair-controls'];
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
  return {bytes:fs.readFileSync(filename),identity:{path:filename,
    selectedBy:filename === process.env.R003C_FIXTURE_FONT ? 'R003C_FIXTURE_FONT' : 'platform fixture search'}};
}

function respond(res, type, body) {
  res.writeHead(200, { 'content-type': type, 'cache-control': 'no-store', 'access-control-allow-origin': '*' });
  res.end(body);
}

function errorRecord(error) {
  return {name:error?.name,message:error?.message ?? String(error),code:error?.code,syscall:error?.syscall,
    ...(error?.errors ? {causes:[...error.errors].map(errorRecord)} : {}),
    ...(error?.failedTerms ? {failedTerms:error.failedTerms} : {}),
    ...(error?.firefoxReadback ? {firefoxReadback:error.firefoxReadback} : {}),
    ...(error?.browserIdentity ? {browserIdentity:error.browserIdentity} : {}),
    ...(error?.diagnostics ? {diagnostics:error.diagnostics} : {})};
}

// A handed-off CONNECT/upgrade socket has lost Node's HTTP error owner.
// Keep ownership through refusal and close, independently of the HTTP server.
function networkOwner(server, role, onDiagnostic = () => {}) {
  const started = Date.now(), sockets = new Map(), socketSettlements = new Map(), events = [], failures = [];
  let serial = 0, eventCount = 0;
  const record = (event, state, extra = {}) => {
    const row = {role,event,elapsedMs:Date.now()-started,...state,...extra};
    eventCount++;
    events.push(row);
    if (events.length > 256) events.shift();
    if (role === 'proxy' || event.includes('error')) onDiagnostic(row);
    return row;
  };
  function own(socket) {
    if (sockets.has(socket)) return sockets.get(socket);
    const state = {socketId:role + '-' + (++serial),localPort:socket.localPort ?? null,
      remotePort:socket.remotePort ?? null,localLoopback:['127.0.0.1','::1','::ffff:127.0.0.1'].includes(socket.localAddress),
      remoteLoopback:['127.0.0.1','::1','::ffff:127.0.0.1'].includes(socket.remoteAddress),refusal:false};
    sockets.set(socket,state);
    const closed = Promise.withResolvers();
    socketSettlements.set(socket,closed);
    socket.on('error',error => {
      const peerReset = state.refusal && error.code === 'ECONNRESET' && error.syscall === 'read';
      record(peerReset ? 'peer-reset-after-refusal' : 'socket-error',state,{error:errorRecord(error)});
      if (!peerReset) failures.push(error);
      socket.destroy();
    });
    socket.once('close',hadError => {
      record('socket-close',state,{hadError:!!hadError});
      sockets.delete(socket);
      socketSettlements.delete(socket);
      closed.resolve();
    });
    record('socket-open',state);
    return state;
  }
  server.on('connection',own);
  server.on('error',error => { failures.push(error);record('server-error',{}, {error:errorRecord(error)}); });
  function request(req,socket = req.socket) {
    const state = socket ? own(socket) : {};
    const method = String(req.method || '').slice(0,20);
    let target = '<invalid target>';
    try {
      if (method === 'CONNECT' || /^[^/]+:\d+$/.test(req.url)) target = new URL('http://' + req.url).host;
      else { const url = new URL(req.url,'http://127.0.0.1');target = url.protocol + '//' + url.host + url.pathname; }
    } catch {}
    Object.assign(state,{method,target,userAgent:String(req.headers?.['user-agent'] || '').slice(0,160)});
    record('request',state);
    return state;
  }
  function assertHealthy() {
    if (failures.length) throw combined(failures,role + ' network failed');
  }
  function fail(error, state, event = 'request-error') {
    failures.push(error);
    record(event,state,{error:errorRecord(error)});
  }
  return {request,record,fail,assertHealthy,diagnostics:() => ({role,eventCount,retainedEvents:events.length,
    events:[...events],openSockets:[...sockets.values()],failures:failures.map(errorRecord)}),
    async close() {
      let timer;
      try {
        await Promise.race([
          (async () => {
            if (server.listening) await new Promise((resolve,reject) => server.close(error => error ? reject(error) : resolve()));
            while (socketSettlements.size) await Promise.all([...socketSettlements.values()].map(state => state.promise));
          })(),
          new Promise((_,reject) => { timer = setTimeout(() => {
            const error = new Error(role + ' server close timed out with ' + sockets.size + ' sockets');
            failures.push(error);record('close-error',{}, {error:errorRecord(error)});
            for (const socket of sockets.keys()) socket.destroy();
            reject(error);
          },5000); })
        ]);
      } finally { clearTimeout(timer); }
    }};
}

function createSite(font, onDiagnostic) {
  let overlay;
  const resolveFile = name => {
    const candidate = overlay && path.join(overlay, name);
    return candidate && fs.existsSync(candidate) ? candidate : path.join(root, name);
  };
  const deliveries = entryDelivery(name => fs.readFileSync(resolveFile(name)));
  const server = http.createServer((req, res) => {
    const request = owner.request(req);
    res.on('error',error => { owner.fail(error,request,'response-error');res.destroy(); });
    if (req.headers.host !== '127.0.0.1:' + server.address().port ||
      !req.url.startsWith('/') || req.url.startsWith('//') || req.url.includes('\\')) {
      res.writeHead(403).end();
      return;
    }
    const name = new URL(req.url, 'http://127.0.0.1').pathname.slice(1);
    if (entries.includes(name)) {
      const pending = deliveries.serve(req, res, name);
      if (!pending) res.writeHead(403).end();
      else pending.catch(error => {
        owner.fail(error,request,'entry-stream-error');
        if (!res.headersSent && !res.destroyed) res.writeHead(500).end();
        else res.destroy();
      });
      return;
    }
    if (name === 'fixture.ttf') return respond(res, 'font/ttf', font);
    if (name === 'review-fan-override.css' || name === 'other.css') {
      return respond(res, 'text/css', name.startsWith('review') ? '.c .atmo .anticrep{display:block!important}' : '');
    }
    const ext = path.extname(name);
    const asset = /^(?:real-sky\/|moon\/|config\.js$)/.test(name) && !name.split('/').includes('..');
    if (req.method !== 'GET' || !asset) {
      res.writeHead(404).end();
      return;
    }
    const stream = fs.createReadStream(resolveFile(name));
    stream.once('open', () => res.writeHead(200, { 'content-type': mime[ext] ?? 'application/octet-stream',
      'cache-control': 'no-store' }));
    stream.once('error', error => {
      owner.fail(error,request,'file-read-error');
      if (res.headersSent || res.destroyed) res.destroy();
      else res.writeHead(404).end();
    });
    res.once('close', () => stream.destroy());
    stream.pipe(res);
  });
  const owner = networkOwner(server,'site',onDiagnostic);
  return { server,...owner,bindEntry:deliveries.bind,use(directory) { overlay = directory; } };
}

function refusingProxy(onDiagnostic) {
  const attempts = [];
  const server = http.createServer((req, res) => {
    const state = owner.request(req);
    state.refusal = true;
    attempts.push(owner.record('refused',state,{status:403}));
    res.writeHead(403).end();
  });
  const owner = networkOwner(server,'proxy',onDiagnostic);
  for (const event of ['connect', 'upgrade']) {
    server.on(event, (req, socket) => {
      const state = owner.request(req,socket);
      state.refusal = true;
      attempts.push(owner.record('refused',state,{handoff:event,status:403}));
      socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n',() => socket.destroy());
    });
  }
  return {server,attempts,...owner,assertIsolated() {
    assert.deepEqual(attempts,[],'refusing proxy observed an unrouted attempt');
  }};
}

const fixture = (body, type) => ({ body, headers: { 'content-type': type, 'access-control-allow-origin': '*' } });
function routeFor(origin, entry, fontGate, counts, identity, delivery) {
  const fonts = [['Inter', 400], ['Inter', 600], ['Fraunces', 600]].map(([family, weight]) =>
    '@font-face{font-family:' + family + ';font-weight:' + weight + ';src:url("' + origin + '/fixture.ttf")}').join('');
  return async raw => {
    const url = new URL(raw);
    if (url.origin === origin && !url.username && !url.password) {
      if (url.pathname === '/' + entry) {
        counts.entry++;
        return delivery.allow(url);
      }
      if (entries.includes(url.pathname.slice(1))) {
        counts.aborted++;
        return false;
      }
      const expected = url.pathname === '/' + generated ? identity?.sheetSha256 : null;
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
      const disposition = await fontGate;
      assert.ok(disposition === 'load' || disposition === 'empty','parked font route requires an explicit outcome');
      (counts.fontDispositions ??= []).push(disposition);
      return fixture(disposition === 'load' ? fonts : '', 'text/css');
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
  let fontDisposition = 'parked';
  const releaseFont = disposition => {
    if (fontDisposition !== 'parked') return;
    fontDisposition = disposition;
    gate.resolve(disposition);
  };
  const counts = {entry:0,font:0,prayer:0,prayerDates:[],aborted:0,served:[]};
  const generatedCss = options.generatedCss ?? fs.readFileSync(path.join(root,generated),'utf8');
  const identity = options.identity ?? {entrySha256:sha(fs.readFileSync(path.join(root,entry))),sheetSha256:sha(generatedCss)};
  assert.equal(sha(generatedCss),identity.sheetSha256,'supplied stylesheet identity matches its bytes');
  let page, reading, delivery;
  const errors = [];
  try {
    delivery = options.site.bindEntry(entry,identity.entrySha256,counts.served);
    page = await browser.page(routeFor(origin,entry,gate.promise,counts,identity,delivery),() => releaseFont('empty'));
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
    await delivery.settle();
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
      releaseFont(full ? 'load' : 'empty');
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
  releaseFont('empty');
  try { await page?.close(); } catch (error) { errors.push(error); }
  try { await delivery?.settle(); } catch (error) { if (!errors.includes(error)) errors.push(error); }
  finally { delivery?.release(); }
  const diagnostics = {fontDisposition,requests:page?.diagnostics?.()};
  if (errors.length) {
    const error = combined(errors,'sample and settlement failed');
    error.diagnostics = {sample:diagnostics,causes:errors.filter(cause => cause !== error).map(errorRecord),
      previous:error.diagnostics};
    throw error;
  }
  assert.ok(reading,'settled sample requires an observation');
  reading.diagnostics = diagnostics;
  reading.settled = true;
  return reading;
}
function combined(errors,message) {
  return errors.length === 1 ? errors[0] : new AggregateError(errors,message + ': ' + errors.map(error => error.message).join('; '));
}

async function main() {
  const argv = process.argv.slice(2);
  const engines = argv.filter(arg => arg.startsWith('--engine='));
  const durations = argv.filter(arg => arg.startsWith('--startup-ms='));
  for (const arg of argv) {
    assert.ok(selectors.includes(arg) || ['--equivalents','--startup-probe'].includes(arg) || engines.includes(arg) ||
      durations.includes(arg), 'unknown option: ' + arg);
  }
  assert.ok(engines.length <= 1, 'specify at most one engine');
  const engine = engines[0]?.slice('--engine='.length) ?? 'chromium';
  assert.ok(['chromium', 'firefox', 'webkit'].includes(engine), 'unknown engine: ' + engine);
  const args = new Set(argv);
  const startup = args.has('--startup-probe');
  assert.ok(durations.length <= 1,'specify at most one startup duration');
  assert.ok(startup || !durations.length,'startup duration requires --startup-probe');
  const durationText = durations[0]?.slice('--startup-ms='.length) ?? '60000';
  const startupMs = Number(durationText);
  assert.ok(/^\d+$/.test(durationText) && startupMs >= 60000 && startupMs <= 86400000,
    'startup duration must be an integer from 60000 through 86400000 ms');
  const mutationsRequested = selectors.some(flag => args.has(flag));
  assert.ok(!startup || engine === 'firefox','startup probe requires --engine=firefox');
  assert.ok(!startup || (!mutationsRequested && !args.has('--equivalents')),'startup probe cannot select a campaign');
  const mutants = mutationsRequested || args.has('--equivalents') ? require('./r003c-fan-mutants.cjs') : null;
  mutants?.assertCompatibleSelectors(args);
  guard.install();
  const temp = fs.realpathSync(process.env.R003C_SCRATCH_ROOT ||
    (process.platform === 'win32' ? path.join(process.env.LOCALAPPDATA, 'Temp') : '/tmp'));
  const relative = path.relative(fs.realpathSync(root), temp);
  assert.ok(path.isAbsolute(relative) || relative.startsWith('..' + path.sep), 'scratch must be outside the worktree');
  const {bytes:font,identity:fontIdentity} = fontFixture();
  const scratch = fs.realpathSync(fs.mkdtempSync(path.join(temp, 'r003c-fan-')));
  assert.equal(path.dirname(scratch), temp, 'resolved scratch is a direct child of the selected temp directory');
  const diagnostic = row => console.log('R003C diagnostic ' + JSON.stringify(row));
  const site = createSite(font,diagnostic);
  const proxy = refusingProxy(diagnostic);
  let browser, terminal, browserIdentity, closedBrowser;
  const errors = [];
  try {
    const origin = await listen(site.server);
    const proxyOrigin = await listen(proxy.server);
    diagnostic({event:'invocation',engine,parentPid:process.pid,scratch,profile:path.join(scratch,'profile'),node:process.version});
    browser = engine === 'chromium' ? await chromium.launch(path.join(scratch, 'profile'), proxyOrigin,{onDiagnostic:diagnostic}) :
      await require('./r003c-fan-playwright.cjs').launch(engine, proxyOrigin,{scratch,onDiagnostic:diagnostic});
    browserIdentity = browser.identity;
    console.log('R003C identity ' + JSON.stringify({ engine, product: browser.product, browser:browserIdentity,
      fontFixture:{...fontIdentity,sha256:sha(font)},fontFixtureSha256: sha(font),
      stylesheetSha256: sha(fs.readFileSync(path.join(root, generated))),
      entries: Object.fromEntries(entries.map(name => [name, sha(fs.readFileSync(path.join(root, name)))])) }));
    if (engine === 'firefox') {
      assert.equal(typeof browser.startupReadback,'function','Firefox requires effective startup policy and preference readback');
      diagnostic({event:'firefox-startup-readback',stage:'before-widget',reading:await browser.startupReadback()});
    }
    let failures = 0;
    const results = [];
    if (startup) {
      for (let remaining = startupMs;remaining > 0;) {
        const interval = Math.min(15000,remaining);
        await delay(interval);
        remaining -= interval;
        diagnostic({event:'startup-hold',engine,requestedMs:startupMs,remainingMs:remaining});
      }
      results.push({name:'firefox startup isolation without widget navigation',status:'PASS'});
    }
    for (const entry of startup ? [] : entries) {
      for (const forced of [false, true]) {
        const result = await sample(browser, origin, entry, forced, true, undefined, {site});
        console.log('R003C sample ' + JSON.stringify({ entry, forced, ...result }));
        failures += result.failures.length;
        results.push({ name: entry + (forced ? ' forced' : ' default'), status: result.failures.length ? 'FAIL' : 'PASS' });
      }
    }
    let mutations, equivalence;
    if (mutationsRequested) {
      assert.equal(failures, 0, 'baseline browser checks must pass before scoring controls');
      mutations = await mutants.campaign({ args, root, scratch, site, entries, generated,
        measure:(entry,inertSheet,options) => sample(browser,origin,entry,true,false,inertSheet,{...options,site}) });
    }
    if (args.has('--equivalents')) {
      assert.equal(failures,0,'baseline browser checks must pass before equivalent inputs');
      equivalence = await mutants.equivalenceCampaign({root,scratch,site,entries,generated,
        measure:(entry,forced,options) => sample(browser,origin,entry,forced,true,undefined,{...options,site})});
    }
    if (engine === 'firefox') diagnostic({event:'firefox-startup-readback',stage:'before-close',reading:await browser.startupReadback()});
    const closing = browser;
    browser = null;
    closedBrowser = closing;
    await closing.close();
    const status = failures || mutations?.survived || equivalence?.failed ? 'FAIL' :
      mutations?.unmeasured || mutations?.unconstructed || equivalence?.unmeasured ? 'INCOMPLETE' : 'PASS';
    terminal = {status,scope:startup ? 'firefox startup isolation only' : 'fan browser observations',results,failures,mutations,equivalence};
  } catch (error) { errors.push(error); }
  if (browser) {
    closedBrowser = browser;
    try { await browser.close(); } catch (error) { errors.push(error); }
  }
  for (const owner of [site,proxy]) {
    try { await owner.close(); } catch (error) { errors.push(error); }
    try { owner.assertHealthy(); } catch (error) { errors.push(error); }
  }
  try { proxy.assertIsolated(); } catch (error) { errors.push(error); }
  try { assert.deepEqual(guard.state.refused, [], 'Node refused an outbound attempt'); } catch (error) { errors.push(error); }
  diagnostic({event:'network-settled',site:site.diagnostics(),proxy:proxy.diagnostics(),
    nodeRefusals:guard.state.refused,browser:closedBrowser?.identity ?? browserIdentity});
  try {
    fs.rmSync(scratch,{recursive:true,force:true,maxRetries:3,retryDelay:100});
    assert.equal(fs.existsSync(scratch),false,'per-invocation scratch removed');
    diagnostic({event:'scratch-removed',scratch});
  }
  catch (error) { errors.push(error); }
  if (errors.length) {
    const error = combined(errors,'browser run and cleanup failed');
    diagnostic({event:'fatal',error:errorRecord(error),scratch});
    throw error;
  }
  assert.ok(terminal,'completed browser run requires a terminal result');
  terminal.isolation = {proxyArrivals:proxy.attempts.length,nodeRefusals:guard.state.refused.length};
  terminal.cleanup = {browserClosed:true,serversClosed:true,scratchRemoved:true};
  console.log(JSON.stringify(terminal));
  process.exitCode = terminal.status === 'PASS' ? 0 : terminal.status === 'FAIL' ? 1 : 2;
}
module.exports = {main,sample,observePhase,routeFor,createSite,refusingProxy,networkOwner,listen,combined,errorRecord};
if (require.main === module) main().catch(error => { console.error(error);process.exitCode = 2; });
