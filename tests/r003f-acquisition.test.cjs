'use strict';

// Acquisition qualification only: this typed Playwright double never starts a
// browser. It uses the real loopback server, isolation routes, files and receipts.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const vm = require('node:vm');
const { createHash } = require('node:crypto');
const api = require('../tools/qa/r003f_acquire.cjs');
const original = require('../tools/qa/r003f/original-page-functions.cjs');
const guard = require('../tools/qa/v1_net_guard.cjs');
const isolation = require('../tools/qa/r0033_isolation.cjs');

const hash = value => createHash('sha256').update(value).digest('hex');
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==', 'base64');
function localBytes(url) {
  return new Promise((resolve, reject) => http.get(url, response => {
    const chunks = [];
    response.on('data', chunk => chunks.push(chunk));
    response.on('error', reject);
    response.on('end', () => resolve({ bytes: Buffer.concat(chunks), headers: response.headers, status: response.statusCode, chunks: chunks.length }));
  }).on('error', reject));
}
function refusedProxyBytes(proxy, target) {
  const endpoint = new URL(proxy);
  assert.equal(endpoint.hostname, '127.0.0.1');
  return new Promise((resolve, reject) => {
    const request = http.request({ hostname: '127.0.0.1', port: endpoint.port, path: target,
      headers: { Host: new URL(target).host } }, response => {
      const chunks = [];
      response.on('data', chunk => chunks.push(chunk));
      response.on('error', reject);
      response.on('end', () => resolve({ status: response.statusCode, bytes: Buffer.concat(chunks) }));
    });
    request.on('error', reject); request.end();
  });
}
function setup(t) {
  const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'r003f-acquisition-'));
  const root = path.join(temporary, 'source'), out = path.join(temporary, 'out');
  fs.mkdirSync(path.join(root, 'tests'), { recursive: true });
  fs.writeFileSync(path.join(root, 'index.html'), '<!doctype html><title>Real fixture bytes, fake browser</title>');
  fs.writeFileSync(path.join(root, 'tests', 'r0002-ordinary.json'), JSON.stringify({ meta: {}, date: { gregorian: {} } }));
  t.after(() => fs.rmSync(temporary, { recursive: true, force: true }));
  return { root, out, engine: 'chromium', dpr: 1, timeout: 6000, raster: 'default', audit: false, cells: [{ id: 'baseline', f: .85, wax: false, tier: 'refined' }] };
}
function fakePlaywright(scenario = {}) {
  let elapsed = 100000;
  const calls = [], contexts = [];
  const note = (kind, detail = {}) => calls.push({ kind, ...detail });
  const sleep = async ms => { elapsed += ms; };
  function engine(name) {
    return { launch: async options => {
      note('launch', { engine: name, options, guardInstalled: guard.state.installed });
      const refusingProxy = options.proxy.server;
      if (scenario.launchError) throw Error('controlled launch failure');
      const browser = {
        version: () => 'fake-native-protocol-1',
        newBrowserCDPSession: async () => ({ send: async method => {
          assert.equal(method, 'SystemInfo.getInfo');
          return { gpu: { featureStatus: { rasterization: scenario.rasterization ?? 'enabled' }, devices: [] } };
        }, detach: async () => {} }),
        newContext: async options => {
          const routes = [], listeners = new Map(), pages = [];
          let websocketReady = false;
          note('newContext', { options });
          const emit = (name, value) => { for (const handler of listeners.get(name) ?? []) handler(value); };
          async function request(url) {
            const req = { url: () => url, resourceType: () => 'document' };
            let disposition;
            for (const [pattern, handler] of routes) {
              assert.equal(pattern, '**/*');
              await handler({ request: () => req, continue: async () => { disposition = 'continue'; },
                abort: async () => { disposition = 'abort'; }, fulfill: async () => { disposition = 'fulfill'; } });
            }
            note('disposition', { url, disposition });
            emit(disposition === 'abort' ? 'requestfailed' : 'requestfinished', req);
            if (disposition !== 'continue') return null;
            if (url === 'http://r003f-negative.invalid/control') {
              const response = await refusedProxyBytes(refusingProxy, url);
              note('realProxyRefusal', { target: url, status: response.status });
              emit('response', { url: () => url, serverAddr: async () => ({ ipAddress: '127.0.0.1' }) });
              return response;
            }
            assert.equal(new URL(url).hostname, '127.0.0.1', 'double must never make an external request');
            const result = await localBytes(url);
            emit('response', { url: () => url, serverAddr: async () => ({ ipAddress: '127.0.0.1' }) });
            return result;
          }
          const context = {
            route: async (pattern, handler) => { note('route', { pages: pages.length }); routes.push([pattern, handler]); },
            routeWebSocket: async () => { note('routeWebSocket', { pages: pages.length }); websocketReady = true; },
            on: (name, handler) => { listeners.set(name, [...listeners.get(name) ?? [], handler]); },
            newPage: async () => {
              assert.equal(routes.length, 1, 'catch-all route must precede page');
              assert(websocketReady, 'WebSocket route must precede page');
              note('newPage');
              const pageEvents = new Map();
              let reads = 0, screenshots = 0, translated = false, reference = false, hidden = false, absent = false;
              let utcMs = Date.parse('2026-11-15T09:42:00Z'), rate = 0, anchor = elapsed;
              let weatherText = null, nativeClockPreview = false, weatherFixture = {};
              const state = () => {
                const states = scenario.states ?? ['initial-v5', 'initial-v5', 'initial-v5', 'refined-terrain'];
                const tier = scenario.initialForever ? 'initial-v5' : states[Math.min(reads++, states.length - 1)];
                const produced = Math.floor((utcMs + (elapsed - anchor) * rate) / 60000);
                const altitudeDeg = scenario.motion ? -3 + (produced - Math.floor(Date.parse('2026-11-03T05:42:00Z') / 60000)) / 4 : -20;
                const light = { eligible: !absent && altitudeDeg > -2, illumination: 0, beam: 0, cloudLight: 0, localStarWash: 0, localGlow: 0, halo: 0, corona: 0, paraselenae: 0 };
                return { card: { x: 0, y: 0, width: 325, height: 530 }, disc: { x: 220 + (scenario.moveAfterScreenshot && screenshots ? 1 : 0), y: 10 + (translated ? 60 : 0), width: 90, height: 90 },
                  header: [{ x: 70, y: 15, width: 100, height: 25 }], buckle: { x: 100, y: 15, width: 100, height: 25 },
                  strap: { x: 180, y: 15, width: weatherText ? 128 : 65, height: 20 }, strapText: weatherText ?? 'Clear',
                  strapFilters: scenario.filtersRemoved ? ['none', 'none'] : ['blur(4px)', 'blur(4px)'],
                  tier: absent || scenario.daySourceUnavailable ? null : tier, quality: tier === 'refined-terrain' ? 'empirical-adaptive' : 'initial-v5', current: true,
                  composed: true, moonReady: !absent && !scenario.daySourceUnavailable, up: reference ? 1 : Math.max(0, Math.min(1, (altitudeDeg + 2) / 6)),
                  truth: { phaseFraction: scenario.phase ?? .85, waxing: false, moonAltitudeDeg: altitudeDeg, moonlightOpacity: 0,
                    displayMode: absent ? 'surface-unavailable' : scenario.daySourceUnavailable ? 'day-suppressed' : 'refined-calendar', lunarLight: light,
                    currentGeometry: { produced: { epochMinute: produced } },
                    lastConsumed: { observation: { produced: { epochMinute: produced }, altitudeDeg, phaseFraction: scenario.phase ?? .85, light } } },
                  beam: '0', solar: { nativeLunarElevation: scenario.sun ?? -30 }, acceptedUtcMs: produced * 60000 };
              };
              const rects = () => Object.fromEntries(['.sky .moon', '.sky .moon-mask-geometry', '.moon-detail-canvas'].map(selector =>
                [selector, { x: 0, y: translated ? (scenario.staleDetailGeometry && selector === '.moon-detail-canvas' ? 0 : 60) : 0, width: 325, height: 530 }]));
              const page = {
                clock: new Proxy({ setFixedTime: async time => {
                  utcMs = time; rate = 0; anchor = elapsed; note('staticFixedTime', { time });
                } }, { get(target, key) {
                  if (scenario.motion) throw Error('FORBIDDEN: a Playwright clock API was consulted for motion');
                  return target[key];
                } }),
                on: (name, callback) => { pageEvents.set(name, callback); },
                addInitScript: async (fn, argument) => {
                  note('initScript', { fn: fn.name, argument });
                  if (fn === api.PAGE.installAbsentRuntime) absent = true;
                  if (fn === api.PAGE.installWeather) weatherFixture = argument.weather;
                },
                goto: async url => {
                  note('goto', { url });
                  const response = await request(url);
                  if (scenario.crash) pageEvents.get('crash')?.();
                  if (scenario.pageError) pageEvents.get('pageerror')?.(Error('controlled page error'));
                  return { body: async () => scenario.wrongBytes ? Buffer.from('wrong selected arm') : response.bytes,
                    headers: () => response.headers, status: () => response.status, url: () => url };
                },
                waitForFunction: async () => {},
                addStyleTag: async ({ content }) => {
                  note('style', { content });
                  if (content.includes('60px')) translated = true;
                  if (content.includes('opacity:0') || content.includes('opacity: 0')) hidden = true;
                  if (content.includes('backdrop-filter:none')) scenario.filtersRemoved = true;
                  return { evaluate: async () => { translated = false; hidden = false; } };
                },
                evaluate: async (fn, argument) => {
                  note('evaluate', { fn: fn.name, argument });
                  if (scenario.crash) throw Error('Target page, context or browser has been closed');
                  if (fn === original.readState) return state();
                  if (fn === original.readPixelContext) return { skyIndices: [1, 2, 3], ownerRuns: argument.owners ? [[0, 172250, 'div.c']] : [], ownerLabels: argument.owners ? ['div.c'] : [] };
                  if (fn === api.PAGE.setNativeClock) {
                    const native = vm.runInNewContext('({' + fn.toString() + '}).setNativeClock', { window: { SalahClock: { set: value => {
                      utcMs = value.utcMs; rate = value.rate; anchor = elapsed; nativeClockPreview = !value.live; note('nativeClock', value); return value;
                    } } } });
                    return native(argument);
                  }
                  if (fn === api.PAGE.setProfile) { reference = argument === 'reference'; return argument; }
                  if (fn === api.PAGE.readPresentationDetails) return { devicePixelRatio: options.deviceScaleFactor, runtimeAvailable: !absent,
                    presentable: absent ? false : null, moonGeometry: rects(), hiddenLayers: hidden ? ['0', '0', '0', '0'] : ['1', '1', '1', '1'],
                    actualWeather: { code: scenario.wrongWeather ? 0 : weatherFixture.code ?? 0, cloud: weatherFixture.cover ?? 0,
                      rh: weatherFixture.humidity ?? 70, vis: weatherFixture.visibility ?? 24000 },
                    weatherTruth: { consumed: { fixture: true }, rawCode: scenario.wrongWeather ? 0 : weatherFixture.code ?? 0,
                      lane: nativeClockPreview ? 'preview' : 'live' } };
                  if (fn === api.PAGE.readCloudPlane) return { width: 1, height: 1, count: 1, meanAlpha: .5, fractionAlphaAtLeastHalf: 1, discRgba: [10, 20, 30, 128] };
                  if (fn === api.PAGE.paintBoundary) return;
                  if (fn === api.PAGE.headerNoop) return 'transform';
                  if (fn === api.PAGE.weatherText) { weatherText = argument; return; }
                  if (fn === api.PAGE.readEnvironment) return { devicePixelRatio: options.deviceScaleFactor, userAgent: 'typed-double', platform: 'fake', rafObserved: true };
                  if (fn === api.PAGE.requestNetworkControl) {
                    if (scenario.networkControlThrows) throw Error('controlled network page failure');
                    const response = await request(argument); return { rejected: true, status: response?.status ?? null };
                  }
                  throw Error('Unimplemented typed page operation: ' + fn.name);
                },
                locator: selector => ({ screenshot: async () => { assert.equal(selector, '.c'); screenshots++; elapsed += scenario.screenshotMs ?? 1; note('screenshot'); return PNG; } }),
                video: () => options.recordVideo ? { path: async () => path.join(options.recordVideo.dir, 'fake-video.webm') } : null,
                close: async () => {
                  note('page.close');
                  if (options.recordVideo) fs.writeFileSync(path.join(options.recordVideo.dir, 'fake-video.webm'), 'fake protocol video');
                  if (scenario.pageCloseError) throw Error('controlled page close failure');
                },
              };
              pages.push(page); return page;
            },
            close: async () => { note('context.close'); if (scenario.contextCloseError) throw Error('controlled context close failure'); },
          };
          if (scenario.noRouteWebSocket) delete context.routeWebSocket;
          contexts.push(context); return context;
        },
        close: async () => { note('browser.close'); if (scenario.browserCloseError) throw Error('controlled browser close failure'); },
      };
      return browser;
    } };
  }
  return { playwright: { chromium: engine('chromium'), firefox: engine('firefox'), webkit: engine('webkit') }, calls, contexts, now: () => elapsed, sleep };
}
const json = (out, name) => JSON.parse(fs.readFileSync(path.join(out, name), 'utf8'));

test('initial evidence survives a refined timeout and is never relabelled refined or passed', async t => {
  const options = setup(t), fake = fakePlaywright({ initialForever: true });
  options.timeout = 600;
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 2);
  assert.equal(result.status, 'NOT_RUN');
  const partial = json(options.out, 'baseline.initial.json'), main = json(options.out, 'baseline.json');
  assert.equal(partial.tier, 'initial');
  assert.equal(partial.state.tier, 'initial-v5');
  assert.equal(partial.sha256, hash(fs.readFileSync(path.join(options.out, 'baseline.initial.png'))));
  assert.equal(main.status, 'NOT_RUN');
  assert.equal(main.initialRetained, true);
  assert.equal(fs.existsSync(path.join(options.out, 'baseline.png')), false);
  assert.equal(json(options.out, 'captures.json').cells[0].status, 'NOT_RUN');
});

test('real isolation routes precede pages; served product and every PNG are hash-bound with current DOM owners', async t => {
  const options = setup(t), fake = fakePlaywright();
  options.cells[0].samePageRepeat = true;
  options.cells[0].headerNoop = true;
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 0, JSON.stringify(result));
  assert(fake.calls.findIndex(call => call.kind === 'route') < fake.calls.findIndex(call => call.kind === 'newPage'));
  assert(fake.calls.findIndex(call => call.kind === 'staticFixedTime') < fake.calls.findIndex(call => call.kind === 'goto'));
  assert.equal(fake.calls.find(call => call.kind === 'launch').guardInstalled, true);
  for (const file of fs.readdirSync(options.out).filter(name => name.endsWith('.png'))) {
    const receipt = json(options.out, file.slice(0, -4) + '.json');
    assert.equal(receipt.sha256, hash(fs.readFileSync(path.join(options.out, file))));
    assert.equal(receipt.servedIndexSha256, hash(fs.readFileSync(path.join(options.root, 'index.html'))));
    assert.equal(receipt.version, 'fake-native-protocol-1');
    assert.equal(receipt.dpr, 1);
    assert(receipt.pixelContext.ownerRuns.length > 0);
    assert(receipt.pixelContext.sameDomVerified);
  }
  assert.equal(json(options.out, 'network.json').allowedOffLoopback, 0);
  assert.equal(json(options.out, 'network.json').proofComplete, true);
});

test('an altered navigation body is a FAIL, not an acquisition timeout', async t => {
  const options = setup(t), fake = fakePlaywright({ wrongBytes: true });
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 4);
  assert.equal(json(options.out, 'baseline.json').status, 'FAIL');
  assert.match(json(options.out, 'baseline.json').error.message, /bytes/);
});

test('crash and page error records survive failures in all cleanup layers, including the network verdict', async t => {
  const options = setup(t), fake = fakePlaywright({ crash: true, pageError: true, pageCloseError: true, contextCloseError: true, browserCloseError: true });
  const result = await api.runAcquisition(options, fake);
  assert.notEqual(result.exitCode, 0);
  const cell = json(options.out, 'baseline.json'), manifest = json(options.out, 'manifest.json');
  assert.equal(cell.crashed, true);
  assert.match(cell.pageErrors.join(' '), /controlled page error/);
  assert.equal(json(options.out, 'network.json').allowedOffLoopback, 0);
  assert.equal(json(options.out, 'network.json').ok, true);
  assert.equal(json(options.out, 'network.json').proofComplete, false);
  assert(manifest.cleanupErrors.length >= 3);
});

test('scoped external-continue fault exercises the installed route and real refusing proxy, then restores policy', async t => {
  const options = setup(t), fake = fakePlaywright();
  const originalClassify = isolation.classify;
  options.networkControl = true;
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 3);
  const network = json(options.out, 'network.json');
  assert.equal(network.ok, false);
  assert.equal(network.actualAllowedOffLoopback, 1);
  assert.equal(network.actualExternalResponses, 0);
  assert.equal(network.refusedAtProxy, 1);
  assert.equal(network.seededControlCount, 1);
  assert.equal(network.controls[0].classifierRestored, true);
  assert.equal(network.controls[0].status, 'DETECTED');
  assert.equal(isolation.classify, originalClassify);
  assert(fake.calls.some(call => call.kind === 'realProxyRefusal' && call.status === 403));
  assert(fake.calls.some(call => call.kind === 'disposition' && call.url === 'http://r003f-negative.invalid/control' && call.disposition === 'continue'));
  assert.equal(isolation.classify('http://r003f-negative.invalid/control', {}).action, 'abort');
  assert(!JSON.stringify(network).includes('syntheticControl'));
});

test('a failed scoped network probe restores the original route policy and retains the incomplete control receipt', async t => {
  const options = setup(t), fake = fakePlaywright({ networkControlThrows: true });
  const originalClassify = isolation.classify; options.networkControl = true;
  const result = await api.runAcquisition(options, fake);
  assert.notEqual(result.exitCode, 0);
  assert.equal(isolation.classify, originalClassify);
  const network = json(options.out, 'network.json');
  assert.equal(network.seededControlCount, 0);
  assert.equal(network.controls[0].classifierRestored, true);
  assert.equal(network.controls[0].status, 'NOT_RUN');
  assert.equal(network.actualExternalResponses, 0);
});

test('streaming file responses hash exact disk bytes without admitting traversal', async t => {
  const options = setup(t), bytes = Buffer.alloc(2 * 1024 * 1024 + 31, 77);
  fs.writeFileSync(path.join(options.root, 'large.bin'), bytes);
  const server = await api.createFixtureServer(options.root, { audit: false });
  t.after(() => server.close());
  server.select({ id: 'stream', arm: 'B0', tier: 'refined' });
  const response = await localBytes(server.origin + '/large.bin');
  assert.equal(hash(response.bytes), hash(bytes));
  assert(response.chunks > 1);
  assert.equal((await localBytes(server.origin + '/%2e%2e%2foutside')).status, 404);
  await new Promise(resolve => setImmediate(resolve));
  assert(server.responses.some(item => item.path === '/large.bin' && item.complete && item.sha256 === hash(bytes)));
});

test('requested disabled raster is distinguished from an actual software-raster observation', async t => {
  const options = setup(t), fake = fakePlaywright({ rasterization: 'enabled' });
  options.raster = 'disabled';
  await api.runAcquisition(options, fake);
  assert(fake.calls.find(call => call.kind === 'launch').options.args.includes('--disable-gpu-rasterization'));
  const receipt = json(options.out, 'baseline.json');
  assert.equal(receipt.raster.requested, 'disabled');
  assert.equal(receipt.raster.disabledVerified, false);
  assert(receipt.withheldRows.includes('F-OUT-3'));
});

test('Firefox native raster readback binds the launched process and observes only after a capture', async t => {
  const options=setup(t),fake=fakePlaywright();options.engine='firefox';options.attempt='filed-cell--1';
  let browser,serverClosed=false,connected=false;const observed=[];
  fake.playwright.firefox.launchServer=async launch=>{assert.equal(launch.host,'127.0.0.1');browser=await fake.playwright.firefox.launch(launch);return{process:()=>({pid:1234}),wsEndpoint:()=> 'ws://127.0.0.1:12345/fake',close:async()=>{serverClosed=true;}};};
  fake.playwright.firefox.connect=async()=>browser;
  fake.playwright.firefox.executablePath=()=>process.execPath;
  const rasterReadback={firefoxLaunchOptions:(launch,{port})=>{assert.ok(port>0);return{...launch,args:[...launch.args,'--marionette']};},
    connectFirefoxRaster:async identity=>{
      assert.equal(identity.processId,1234);assert.equal(identity.executablePath,process.execPath);connected=true;
      return{read:async capture=>{
        assert.ok(fake.calls.some(c=>c.kind==='screenshot'),'observation follows actual PNG capture');
        assert.equal(capture.attemptId,'filed-cell--1');assert.match(capture.captureSha256,/^[a-f0-9]{64}$/);
        assert.equal(new URLSearchParams(new URL(capture.expectedUrl).hash.slice(1)).get('r003fSession'),capture.sessionNonce);
        observed.push(capture);return{requested:capture.requested,actualMode:'software',modeVerified:true,disabledVerified:true,enabledVerified:false,
          observationSource:'fixture-native-gfxInfo',captureSha256:capture.captureSha256,attemptId:capture.attemptId};},close:async()=>({status:'closed'})};
    }};
  await api.runAcquisition(options,{...fake,rasterReadback});
  assert(connected);assert(serverClosed);assert.ok(observed.length>0);
  const receipt=JSON.parse(fs.readFileSync(path.join(options.out,'baseline.json')));
  assert.equal(receipt.raster.captureSha256,receipt.sha256);assert.equal(receipt.raster.actualMode,'software');
});

test('motion uses the native clock, retains every sample and associates exact-minute reference and G0 receipts', async t => {
  const options = setup(t), fake = fakePlaywright({ motion: true, phase: .314, states: ['refined-terrain'] });
  options.timeout = 150000;
  options.cells = [{ id: 'motion', owner: true, f: .314, wax: false, motion: true, reducedMotion: false, tier: 'refined', timeoutMs: 600000 }];
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 0, JSON.stringify(result));
  const frames = json(options.out, 'motion.frames.json');
  assert.equal(frames.length, 50);
  assert(fake.calls.some(call => call.kind === 'goto' && call.url.includes('timeScale=60')));
  assert(fake.calls.some(call => call.kind === 'nativeClock' && call.rate === 60 && call.utcMs === Date.parse('2026-11-03T05:42:00Z')));
  assert(fake.calls.some(call => call.kind === 'newContext' && call.options.recordVideo && call.options.reducedMotion === 'no-preference'));
  assert.equal(fake.calls.some(call => call.kind === 'staticFixedTime'), false);
  for (const frame of frames) {
    assert(Number.isFinite(frame.wallMs));
    assert(Number.isInteger(frame.geometryMinuteBefore));
    assert(Number.isInteger(frame.geometryMinuteAfter));
    assert(frame.reference.capture && frame.g0.capture);
    const reference = json(options.out, frame.reference.capture + '.json');
    const g0 = json(options.out, frame.g0.capture + '.json');
    assert.equal(reference.geometryMinute, frame.geometryMinuteAfter);
    assert.equal(g0.geometryMinute, frame.geometryMinuteAfter);
    assert.equal(reference.contextSerial, json(options.out, frame.capture + '.json').contextSerial);
  }
  assert(fs.existsSync(path.join(options.out, 'motion.webm')));
});

test('motion gaps and mismatched minute brackets remain present, never filtered to a prettier sequence', async t => {
  const options = setup(t), fake = fakePlaywright({ motion: true, phase: .314, states: ['refined-terrain'], screenshotMs: 2100 });
  options.timeout = 90000;
  options.cells = [{ id: 'dropped', owner: true, f: .314, motion: true, tier: 'refined', motionFrames: 3 }];
  await api.runAcquisition(options, fake);
  const frames = json(options.out, 'dropped.frames.json');
  assert.equal(frames.length, 3);
  assert(frames.some(frame => !frame.sameConsumedMinute));
  assert(frames.some(frame => frame.gapFromPreviousMinute > 1));
  assert.equal(json(options.out, 'dropped.json').status, 'NOT_RUN');
});

test('ordinary regression motion uses rate one, preserves reduced motion and does not invent DB3 replay evidence', async t => {
  for (const dpr of [1,2]) {
  const options=setup(t),fake=fakePlaywright({motion:true,phase:.314,states:['refined-terrain']});
  options.dpr=dpr;
  options.timeout=150000;options.cells=[{id:'motion',owner:true,f:.314,wax:false,motion:true,motionKind:'regression',motionRate:1,reducedMotion:true,tier:'refined',timeoutMs:600000}];
  const result=await api.runAcquisition(options,fake);
  assert.equal(result.status,'COMPLETE');
  assert(fake.calls.some(c=>c.kind==='nativeClock'&&c.rate===1));
  assert(!fake.calls.some(c=>c.kind==='nativeClock'&&c.rate===60));
  const frames=json(options.out,'motion.frames.json');assert.equal(frames.length,50);
  assert(frames.every(f=>f.reference===null&&f.g0===null));
  assert(!fake.calls.some(c=>c.kind==='staticFixedTime'));
  assert.equal(json(options.out,'motion.json').dpr,dpr);
  }
});

test('every planned motion recipe is admitted by the acquisition option boundary', () => {
  const {createPlan,recipes}=require('../tools/qa/r003f_campaign_plan.cjs');
  for(const campaign of ['phase1','p1'])for(const job of createPlan(campaign).jobs.filter(j=>j.scene.motion)){
    const options={root:'.',out:'private-fixture',engine:job.engine,dpr:job.dpr,cells:recipes(job)};
    assert.doesNotThrow(()=>api.validateOptions(options),job.id);
  }
  assert.throws(()=>api.validateOptions({root:'.',out:'private-fixture',dpr:2,cells:[{id:'moonrise',motion:true,tier:'refined'}]}),/DPR 1/);
});

test('Moon-away and absent-runtime probes record their applied intervention and observed geometry', async t => {
  const options = setup(t), fake = fakePlaywright();
  options.cells = [{ id: 'away', f: .85, tier: 'refined', moonAway: true }, { id: 'absent', f: .85, tier: 'refined', surfaceUnavailable: true }];
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 0, JSON.stringify(result));
  const away = json(options.out, 'away.json'), absent = json(options.out, 'absent.json');
  assert.equal(away.interventions.moonAway.cssPx, 60);
  assert.equal(away.interventions.moonAway.detailGeometryVerified, true);
  assert.equal(absent.interventions.surfaceUnavailable.kind, 'runtime-absent-init-property');
  assert.equal(absent.presentation.runtimeAvailable, false);
  assert.equal(absent.presentation.presentable, false);
});

test('launch failure has a concrete diagnostic and still closes the refusing proxy', async t => {
  const options = setup(t), fake = fakePlaywright({ launchError: true });
  options.diagnose = true;
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 2);
  assert.match(json(options.out, 'diagnosis.json').error.message, /launch failure/);
  assert.equal(json(options.out, 'network.json').allowedOffLoopback, 0);
});

test('initial candidates use a refined physical reference in the same isolated context', async t => {
  const options = setup(t), fake = fakePlaywright();
  options.cells = [{ id: 'a', f: .85, tier: 'refined', contextGroup: 'pair' },
    { id: 'physical-mask', f: .85, tier: 'initial', reference: true, contextGroup: 'pair' }];
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 0, JSON.stringify(result));
  const a = json(options.out, 'a.json'), b = json(options.out, 'physical-mask.json');
  assert.equal(a.contextSerial, b.contextSerial);
  assert.equal(b.requestedTier, 'initial');
  assert.equal(b.tier, 'refined');
  assert.equal(b.state.tier, 'refined-terrain');
  assert.equal(b.state.up, 1);
  assert.equal(fs.existsSync(path.join(options.out, 'physical-mask.initial.png')), false);
});

test('a context without the WebSocket catch-all fails before it can create a page', async t => {
  const options = setup(t), fake = fakePlaywright({ noRouteWebSocket: true });
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 2);
  assert.equal(fake.calls.some(call => call.kind === 'newPage'), false);
  assert.match(json(options.out, 'baseline.json').error.message, /routeWebSocket/);
});

test('a detail canvas left at the old position is a failed Moon-away discriminator', async t => {
  const options = setup(t), fake = fakePlaywright({ staleDetailGeometry: true });
  options.cells[0].moonAway = true;
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 4);
  assert.match(json(options.out, 'baseline.json').error.message, /moon-detail-canvas/);
});

test('changed geometry between PNG and same-DOM ownership census fails and retains the PNG', async t => {
  const options = setup(t), fake = fakePlaywright({ moveAfterScreenshot: true, states: ['refined-terrain'] });
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 4);
  const receipt = json(options.out, 'baseline.json');
  assert.equal(receipt.pixelContext.sameDomVerified, false);
  assert.equal(receipt.sha256, hash(fs.readFileSync(path.join(options.out, 'baseline.png'))));
});

test('the observed solar gate defeats a mislabeled daytime-ineligibility fixture', async t => {
  const options = setup(t), fake = fakePlaywright({ sun: -30 });
  options.cells[0].sunAbove = true;
  options.cells[0].instant = '2026-11-15T17:00:00Z';
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 4);
  assert.match(json(options.out, 'baseline.json').error.message, /Sun at or above/);
});

test('a genuine daytime no-light observation is captured without pretending the withheld Moon is refined', async t => {
  const options = setup(t), fake = fakePlaywright({ sun: 25, daySourceUnavailable: true });
  options.cells[0].sunAbove = true;
  options.cells[0].instant = '2026-11-15T17:00:00Z';
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 0, JSON.stringify(result));
  const receipt = json(options.out, 'baseline.json');
  assert.equal(receipt.tier, 'day-withheld');
  assert.equal(receipt.requestedTier, 'refined');
  assert.equal(receipt.state.solar.nativeLunarElevation, 25);
  assert.equal(receipt.state.truth.lunarLight.eligible, false);
  assert.equal(fs.existsSync(path.join(options.out, 'baseline.initial.png')), false);
});

test('calendar audit binding rejects wrong physical identity, profile, scene, worker job and tier', () => {
  const accepted = { identity: 'physical:1', profile: 'profile:1', scene: { fraction: .85, waxing: false } };
  const audit = { physicalIdentity: accepted.identity, profileIdentity: accepted.profile, scene: accepted.scene,
    source: 'result', jobId: 12, jobIdentity: { key: 'job:12' }, gain: .2 };
  const message = { kind: 'result', id: 12, identity: { key: 'job:12' }, physicalIdentity: accepted.identity,
    profileIdentity: accepted.profile, audit };
  const state = { tier: 'refined-terrain', accepted };
  assert.equal(api.bindCalendarAudit({ workers: [message] }, state).binding.status, 'BOUND');
  for (const mutant of [
    { ...message, physicalIdentity: 'old' }, { ...message, id: 11 }, { ...message, identity: { key: 'old' } },
    { ...message, kind: 'preview' }, { ...message, audit: { ...audit, physicalIdentity: 'old' } },
    { ...message, audit: { ...audit, profileIdentity: 'wrong' } },
    { ...message, audit: { ...audit, scene: { fraction: .85, waxing: true } } },
  ]) assert.equal(api.bindCalendarAudit({ workers: [mutant] }, state).binding.status, 'NOT_RUN');
  assert.equal(api.bindCalendarAudit({ workers: [message] }, { ...state, tier: 'initial-v5' }).binding.status, 'NOT_RUN');
  const initial = { ...audit, source: 'initial-v5' };
  assert.equal(api.bindCalendarAudit({ initial }, { ...state, tier: 'initial-v5' }).binding.status, 'BOUND');
  assert.equal(api.bindCalendarAudit({ initial: { ...initial, physicalIdentity: 'stale' } }, { ...state, tier: 'initial-v5' }).binding.status, 'NOT_RUN');
  assert.equal(api.bindCalendarAudit({ workers: [message] }, state, 'B4').binding.status, 'NOT_RUN');
});

test('a wrong weather code cannot silently become a clear weather capture', async t => {
  const options = setup(t), fake = fakePlaywright({ wrongWeather: true });
  options.cells[0].weather = { code: 2, cover: 50, visibility: 5000, humidity: 90 };
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 4);
  const receipt = json(options.out, 'baseline.json');
  assert.equal(receipt.weatherFixture.admitted, false);
  assert.match(receipt.error.message, /Weather fixture/);
  assert.equal(receipt.weatherFixture.actual.code, 0);
  assert.equal(receipt.weatherFixture.expected.code, 2);
});

test('weather control records exact actual conditions and cloud bytes', async t => {
  const options = setup(t), fake = fakePlaywright();
  options.cells[0].weather = { code: 0, cover: 0, visibility: 5000, humidity: 90 };
  const result = await api.runAcquisition(options, fake);
  assert.equal(result.exitCode, 0, JSON.stringify(result));
  const receipt = json(options.out, 'baseline.json');
  assert.equal(receipt.weatherFixture.admitted, true);
  assert.deepEqual(receipt.weatherFixture.actual, { code: 0, cloud: 0, rh: 90, vis: 5000 });
  assert.equal(receipt.cloudOverDisc.sha256, hash(fs.readFileSync(path.join(options.out, receipt.cloudOverDisc.file))));
});

test('weather shim admits a fresh current record and a separate historical native-clock track without replacing Date', async () => {
  const nativeDate = Date, target = Date.parse('2026-11-03T05:42:00Z');
  const sandbox = { Date: nativeDate, URL, Response, location: { href: 'http://127.0.0.1/index.html' },
    window: { fetch: async () => { throw Error('unexpected fixture transport'); } } };
  const install = vm.runInNewContext('({' + api.PAGE.installWeather.toString() + '}).installWeather', sandbox);
  install({ utcMs: target, weather: { code: 2, cover: 50, humidity: 90, visibility: 5000 } });
  const before = Date.now();
  const body = await (await sandbox.window.fetch('https://api.open-meteo.com/v1/forecast')).json();
  const current = Date.parse(body.current.time + ':00Z') - body.utc_offset_seconds * 1000;
  assert(Math.abs(current - before) < 61000);
  assert(body.hourly.time.some(time => time.startsWith('2026-11-03')));
  assert.equal(body.current.weather_code, 2);
  assert.equal(body.current.relative_humidity_2m, 90);
  assert.equal(sandbox.Date, nativeDate);
});

test('passive worker observer receives the unchanged result and binds only its audit metadata', () => {
  let constructed;
  class NativeWorker {
    constructor(url) { this.url = url; this.listeners = []; constructed = this; }
    addEventListener(name, fn) { assert.equal(name, 'message'); this.listeners.push(fn); }
  }
  const sandbox = { Worker: NativeWorker }; sandbox.window = sandbox;
  vm.runInNewContext('({' + api.PAGE.installAuditObserver.toString() + '}).installAuditObserver()', sandbox);
  new sandbox.Worker('blob:local-fixture');
  const message = { kind: 'result', id: 2, identity: { key: 'real' }, physicalIdentity: 'p', profileIdentity: 'q',
    _r003fCalendarAudit: { source: 'result', jobId: 2 }, rgba: new Uint8Array([1, 2, 3, 4]) };
  const previous = JSON.stringify(message);
  assert.equal(constructed.listeners.length, 1);
  constructed.listeners[0]({ data: message });
  assert.equal(JSON.stringify(message), previous);
  assert.equal(sandbox.__r003fWorkerAudits.length, 1);
  assert.equal(sandbox.__r003fWorkerAudits[0].audit, message._r003fCalendarAudit);
  assert.equal('rgba' in sandbox.__r003fWorkerAudits[0], false);
});

test('actual generated index is streamed with canonical audit/control transforms and a separate plain motion identity', async t => {
  const root = path.resolve(__dirname, '..');
  const server = await api.createFixtureServer(root);
  t.after(() => server.close());
  const audited = server.select({ id: 'audited', arm: 'B0', tier: 'refined' });
  const actual = await localBytes(server.origin + '/index.html');
  assert.equal(hash(actual.bytes), audited.servedIndexSha256);
  assert.notEqual(audited.servedIndexSha256, audited.productIndexSha256);
  const plain = server.select({ id: 'motion', arm: 'B0', motion: true, tier: 'refined' });
  assert.equal(plain.servedIndexSha256, plain.productIndexSha256);
  const seeded = server.select({ id: 'b2', arm: 'B0', control: 'B2', tier: 'refined' });
  assert.notEqual(seeded.servedIndexSha256, audited.servedIndexSha256);
  assert.equal(seeded.controlReceipt.control, 'B2');
  assert.equal(seeded.controlReceipt.servedIndexSha256, seeded.servedIndexSha256);
  const bytes = await localBytes(server.origin + '/index.html');
  assert.equal(hash(bytes.bytes), seeded.servedIndexSha256);
  assert.throws(() => server.select({ id: 'unknown', arm: 'B0', control: 'unknown' }), /Unknown native control/);
});
