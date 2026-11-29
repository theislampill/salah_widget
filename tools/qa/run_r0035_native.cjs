'use strict';
// R0035 native recipe (issue 102, branch (i): presentation-rate stellar scintillation).
// Serves an unchanged generated tree on 127.0.0.1 and routes EVERY non-local request: Aladhan gets the ordinary
// fixture; Open-Meteo is answered in-page by a fixture shim (or 503 for "no weather"); RainViewer is rejected;
// Google Fonts 503; anything else aborted. No real provider, no real geolocation. Browser zone forced to the
// site zone; clock mocked at --instant and RUNNING (real-time, timeScale 1); OS reduced motion per --reduced.
//
// One invocation = one tree x one engine x one scene. Phases:
//  1. wait for the presented real-sky layer (refined composed, else preview);
//  2. in-page sampling at ~20 Hz for --seconds: 7x7 patch byte sums and centre RGB of three anchor stars (highest,
//     lowest >= 3 deg, brightest; bright-catalogue members inside the card), the producer state, rAF intervals,
//     long tasks (Chromium) and the Moon-disc region of the canvas;
//  3. --shots N card screenshots at --shotMs (the clip/contact-sheet frames);
//  4. --debug: reads the &debugMotion=1 overlay at 10 s and 61 s.
// Usage: node tools/qa/run_r0035_native.cjs --root <tree> --out <fresh dir> --engine chromium --scene clear-madinah
//        [--seconds 20] [--shots 40] [--shotMs 250] [--reduced reduce|no-preference] [--hash "&motion=full"] [--debug]
//        [--playwright <path to the playwright package>]
const fs = require('node:fs'), path = require('node:path'), http = require('node:http');
const argv = process.argv.slice(2), args = {};
for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) args[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
const PW = require(args.playwright || 'playwright'), { launchIsolated } = require('./r0035_isolated_browser.cjs');
const root = path.resolve(args.root), out = path.resolve(args.out); fs.mkdirSync(out, { recursive: true });
const engine = args.engine || 'chromium', seconds = +(args.seconds || 20), shots = +(args.shots || 0), shotMs = +(args.shotMs || 250);
const SCENES = {
  // moonless (1-day Moon set), clear, Madinah 22:30 local
  'clear-madinah': { hash: '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh', instant: '2026-11-10T19:30:00Z', tz: 'Asia/Riyadh', wx: null },
  // moonless, clear, Oslo 21:30 local (different star altitudes)
  'clear-oslo': { hash: '#lat=59.91&lon=10.75&label=Oslo&method=3&tz=Europe/Oslo', instant: '2026-11-10T20:30:00Z', tz: 'Europe/Oslo', wx: null },
  // moonlit: near-full Moon up, clear
  'moonlit-madinah': { hash: '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh', instant: '2026-11-24T19:30:00Z', tz: 'Asia/Riyadh', wx: null },
  // first-quarter Moon up in the evening, clear
  'quarter-madinah': { hash: '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh', instant: '2026-11-17T17:30:00Z', tz: 'Asia/Riyadh', wx: null },
  // crescent Moon in the evening, clear
  // waxing gibbous Moon up, clear
  'gibbous-madinah': { hash: '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh', instant: '2026-11-21T19:30:00Z', tz: 'Asia/Riyadh', wx: null },
  'crescent-madinah': { hash: '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh', instant: '2026-11-12T15:45:00Z', tz: 'Asia/Riyadh', wx: null },
  // hazy: moonless, admitted visibility 4 km (aerosol scenario), clear sky
  'hazy-madinah': { hash: '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh', instant: '2026-11-10T19:30:00Z', tz: 'Asia/Riyadh', wx: { code: 0, cloud: 0, vis: 4000, isDay: 0 } },
  // broken cloud drifting over stars, moonless
  'cloud-madinah': { hash: '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh', instant: '2026-11-10T19:30:00Z', tz: 'Asia/Riyadh', wx: { code: 2, cloud: 55, vis: 24000, isDay: 0 } },
  // late astronomical twilight (sun about -14 deg)
  'twilight-madinah': { hash: '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh', instant: '2026-11-10T15:45:00Z', tz: 'Asia/Riyadh', wx: null },
  // daylight control
  // REAL machine clock (--realClock): a site where it is currently night (Recife, UTC-3), for vsync-true timing.
  'realclock-recife': { hash: '#lat=-8.05&lon=-34.9&label=Recife&method=3&tz=America/Recife', instant: null, tz: 'America/Recife', wx: null },
  'realclock-madinah': { hash: '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh', instant: null, tz: 'Asia/Riyadh', wx: null },
  'realclock-praia': { hash: '#lat=14.93&lon=-23.51&label=Praia&method=3&tz=Atlantic/Cape_Verde', instant: null, tz: 'Atlantic/Cape_Verde', wx: null },
  'realclock-lima': { hash: '#lat=-12.05&lon=-77.04&label=Lima&method=3&tz=America/Lima', instant: null, tz: 'America/Lima', wx: null },
  'realclock-tonga': { hash: '#lat=-21.14&lon=-175.2&label=Nukualofa&method=3&tz=Pacific/Tongatapu', instant: null, tz: 'Pacific/Tongatapu', wx: null },
  'realclock-kiritimati': { hash: '#lat=1.87&lon=-157.4&label=Kiritimati&method=3&tz=Pacific/Kiritimati', instant: null, tz: 'Pacific/Kiritimati', wx: null },
  'realclock-fiji': { hash: '#lat=-18.14&lon=178.44&label=Suva&method=3&tz=Pacific/Fiji', instant: null, tz: 'Pacific/Fiji', wx: null },
  'day-madinah': { hash: '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia/Riyadh', instant: '2026-11-10T09:30:00Z', tz: 'Asia/Riyadh', wx: null },
};
const scene = SCENES[args.scene]; if (!scene) throw new Error('unknown scene ' + args.scene);
const ordinary = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'tests', 'r0002-ordinary.json'), 'utf8'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.png': 'image/png', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.webp': 'image/webp' };
// EVALUATION-ONLY variant switch (--variant amp=K,glass=a|b|c[,depth=D]). It never touches the tree or the product
// default: the static server rewrites the SERVED bytes of index.html and real-sky/native-sky.js (the two bundles that
// carry native-scintillation.mjs), each exact anchor exactly once per file, and fails otherwise. amp scales the zenith
// and saturation rms (the +-0.3 factor clamp is unchanged); glass b drops prayer rows from the frosted-glass set;
// glass c keeps every star but scales its modulation depth by D where its patch meets glass.
const variant = Object.fromEntries(String(args.variant || 'amp=1,glass=a').split(',').map(kv => kv.split('=')));
variant.amp = variant.amp === 'switch' ? 'switch' : +(variant.amp || 1); variant.glass = variant.glass || 'a'; variant.depth = +(variant.depth || 0.35);
function patchServed(text) {
  const edits = [];
  if (typeof variant.amp === 'number' && variant.amp !== 1) edits.push(['zenithRms:.02,saturationRms:.10,', `zenithRms:${+(0.02 * variant.amp).toFixed(4)},saturationRms:${+(0.10 * variant.amp).toFixed(4)},`]);
  if (variant.glass === 'b') edits.push(["'.c .p,.c .e,.c .wt,.c .buckle'", "'.c .e,.c .wt,.c .buckle'"]);
  if (variant.glass === 'c') edits.push(["if(underGlass)return 'under-glass';", ''],
    ['stars.push({id:s.id,name:s.name??null,vmag:s.vmag,altDeg:s.altDeg,x:s.x,y:s.y,centre,rect});', `stars.push({id:s.id,name:s.name??null,vmag:s.vmag,altDeg:s.altDeg,x:s.x,y:s.y,centre,rect,glassDepth:glass.some(g=>scintIntersects(rect,g))?${variant.depth}:1});`],
    ['factors[i]=1+(stellarScintillationFactor(plan.stars[i].id,t,plan.stars[i].altDeg)-1)*this.depth;', 'factors[i]=1+(stellarScintillationFactor(plan.stars[i].id,t,plan.stars[i].altDeg)-1)*this.depth*(plan.stars[i].glassDepth??1);']);
  if (variant.amp === 'switch' || variant.glass === 'switch') edits.length = 0, edits.push(
    // In-page switchable form (evaluation only): amplitude, glass treatment and depth read page globals so one page,
    // one refined frame and one paused clock can show every variant for the byte-containment proof.
    [' return scintModel.saturationRms*Math.tanh(scintModel.zenithRms*x**scintModel.airmassExponent/scintModel.saturationRms);', ' return (globalThis.__R0035_AMP??1)*scintModel.saturationRms*Math.tanh(scintModel.zenithRms*x**scintModel.airmassExponent/scintModel.saturationRms);'],
    ["'.c .p,.c .e,.c .wt,.c .buckle'", "(globalThis.__R0035_GLASS==='b'?'.c .e,.c .wt,.c .buckle':'.c .p,.c .e,.c .wt,.c .buckle')"],
    ["if(underGlass)return 'under-glass';", "if(underGlass&&globalThis.__R0035_GLASS!=='c')return 'under-glass';"],
    ['stars.push({id:s.id,name:s.name??null,vmag:s.vmag,altDeg:s.altDeg,x:s.x,y:s.y,centre,rect});', 'stars.push({id:s.id,name:s.name??null,vmag:s.vmag,altDeg:s.altDeg,x:s.x,y:s.y,centre,rect,glassDepth:globalThis.__R0035_GLASS==="c"&&glass.some(g=>scintIntersects(rect,g))?(globalThis.__R0035_DEPTH??0.35):1});'],
    ['factors[i]=1+(stellarScintillationFactor(plan.stars[i].id,t,plan.stars[i].altDeg)-1)*this.depth;', 'factors[i]=1+(stellarScintillationFactor(plan.stars[i].id,t,plan.stars[i].altDeg)-1)*this.depth*(plan.stars[i].glassDepth??1);'],
    // A variant switch re-plans at once: geometry is re-read and the refined host re-prepares (optional per bundle).
    ['now-this.geometryCache.at<1000', 'now-this.geometryCache.at<(globalThis.__R0035_KEY!==undefined?0:1000)'],
    ['if(scintillationDraws!==status.presentationDraws||!scintillation.context){', 'if(scintillationDraws!==status.presentationDraws||!scintillation.context||globalThis.__R0035_KEY!==globalThis.__R0035_SEEN){globalThis.__R0035_SEEN=globalThis.__R0035_KEY;', 'optional']);
  // EVALUATION-ONLY attribution arms (--arm): off = producer never runs; nowrite = computes, never writes;
  // damage = writes unchanged bytes (rms 0); rects = only changed patch rectangles drawn, each separately;
  // c120 = apply about every 110 ms. Each rewrites served bytes only.
  const arm = args.arm || null;
  if (arm === 'off') edits.push(['if(!scintillation||now-lastScintillation<60)return;', 'return;']);
  if (arm === 'nowrite') edits.push(['this.write(bytes);this.modulated=active;', 'this.modulated=active;']);
  if (arm === 'damage') edits.push([' return scintModel.saturationRms*Math.tanh(scintModel.zenithRms*x**scintModel.airmassExponent/scintModel.saturationRms);', ' return 0;']);
  if (arm === 'rects') edits.push(['  const {image,x,y,offsets}=plan.patchImage,d=image.data;\n  for(let j=0;j<offsets.length;j++){const o=offsets[j];d[o]=bytes[4*j];d[o+1]=bytes[4*j+1];d[o+2]=bytes[4*j+2];d[o+3]=255;}\n  this.context.put(image,x,y);', '  const {image,x,y,offsets}=plan.patchImage,d=image.data;\n  if(!plan.rectSlots){const at=new Map();plan.indices.forEach((q,j)=>at.set(q,j));plan.rectSlots=plan.rects.map(([rx,ry,w,h])=>{const js=[];for(let yy=ry;yy<ry+h;yy++)for(let xx=rx;xx<rx+w;xx++)js.push(at.get(yy*plan.width+xx));return Int32Array.from(js);});}\n  const prev=plan.written,changed=[];\n  plan.rects.forEach((r,i)=>{if(!prev){changed.push(r);return;}for(const j of plan.rectSlots[i])if(prev[4*j]!==bytes[4*j]||prev[4*j+1]!==bytes[4*j+1]||prev[4*j+2]!==bytes[4*j+2]){changed.push(r);return;}});\n  for(let j=0;j<offsets.length;j++){const o=offsets[j];d[o]=bytes[4*j];d[o+1]=bytes[4*j+1];d[o+2]=bytes[4*j+2];d[o+3]=255;}\n  if(changed.length)this.context.put(image,x,y,changed);plan.written=Uint8ClampedArray.from(bytes);'], ["put:(image,x,y)=>{if(!patchCanvas||patchCanvas.width!==image.width||patchCanvas.height!==image.height){patchCanvas=document.createElement('canvas');patchCanvas.width=image.width;patchCanvas.height=image.height;}patchCanvas.getContext('2d').putImageData(image,0,0);ctx.drawImage(patchCanvas,x,y);}", "put:(image,x,y,rects)=>{if(!patchCanvas||patchCanvas.width!==image.width||patchCanvas.height!==image.height){patchCanvas=document.createElement('canvas');patchCanvas.width=image.width;patchCanvas.height=image.height;}patchCanvas.getContext('2d').putImageData(image,0,0);if(!rects)ctx.drawImage(patchCanvas,x,y);else for(const [rx,ry,w,h] of rects)ctx.drawImage(patchCanvas,rx-x,ry-y,w,h,rx,ry,w,h);}"]);
  if (args.maxVmag) edits.push(['contrastCodes:2,maxVmag:4.5,', `contrastCodes:2,maxVmag:${+args.maxVmag},`]);
  if (arm === 'c120') edits.push(['if(!scintillation||now-lastScintillation<60)return;', 'if(!scintillation||now-lastScintillation<110)return;']);
  for (const [a, b, optional] of edits) {
    if (optional && text.split(a).length === 1) continue; if (text.split(a).length !== 2) throw new Error('variant anchor not unique: ' + a.slice(0, 40)); text = text.replace(a, b); }
  return text;
}
function serve(dir) {
  const server = http.createServer((req, res) => {
    const u = new URL(req.url, 'http://x'), p = path.normalize(path.join(dir, decodeURIComponent(u.pathname)));
    if (!p.startsWith(dir) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'content-type': TYPES[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' });
    if (/[\\/](index\.html|native-sky\.js)$/.test(p)) return res.end(patchServed(fs.readFileSync(p, 'utf8')));
    fs.createReadStream(p).pipe(res);
  });
  return new Promise(r => server.listen(0, '127.0.0.1', () => r({ server, base: 'http://127.0.0.1:' + server.address().port })));
}
const GEO = `(()=>{const geo={getCurrentPosition(ok,bad){bad&&bad({code:1,message:"denied by fixture"});},watchPosition(){return 0;},clearWatch(){}};
 Object.defineProperty(Navigator.prototype,'geolocation',{get(){return geo;},configurable:true});})();`;
function weatherShim(wx, offset, zone) {
  return `(()=>{const nf=window.fetch.bind(window),W=${JSON.stringify(wx)},OFF=${offset},ZONE=${JSON.stringify(zone)};
 const iso=ms=>new Date(ms+OFF*1000).toISOString().slice(0,16);
 const json=v=>Promise.resolve(new Response(JSON.stringify(v),{status:200,headers:{'Content-Type':'application/json'}}));
 window.fetch=(input,init)=>{const u=String(input&&input.url||input);
  if(u.includes('api.open-meteo.com')){if(!W)return Promise.resolve(new Response('',{status:503}));const w=Date.now(),m=Math.floor(w/60000)*60000,h0=Math.floor(w/3600000)*3600000-7200000,N=72,t=[],arr=f=>Array.from({length:N},(_,i)=>f(i));
   for(let i=0;i<N;i++)t.push(iso(h0+i*3600000));
   return json({timezone:ZONE,utc_offset_seconds:OFF,elevation:600,
    current:{time:iso(m),interval:900,weather_code:W.code,temperature_2m:22,apparent_temperature:22,relative_humidity_2m:40,dew_point_2m:8,wind_speed_10m:3,wind_direction_10m:90,wind_gusts_10m:5,cloud_cover:W.cloud,precipitation:0,is_day:W.isDay,visibility:W.vis},
    hourly:{time:t,temperature_2m:arr(()=>22),weather_code:arr(()=>W.code),precipitation:arr(()=>0),cloud_cover:arr(()=>W.cloud),relative_humidity_2m:arr(()=>40),wind_speed_10m:arr(()=>3),visibility:arr(()=>W.vis),is_day:arr(()=>W.isDay)}});}
  if(u.includes('api.rainviewer.com'))return Promise.reject(new TypeError('controlled radar unavailable'));
  return nf(input,init);};})();`;
}
const OFFSETS = { 'Asia/Riyadh': 10800, 'Europe/Oslo': 3600, 'America/Recife': -10800, 'Atlantic/Cape_Verde': -3600, 'America/Lima': -18000, 'Pacific/Tongatapu': 46800, 'Pacific/Kiritimati': 50400, 'Pacific/Fiji': 43200 };
(async () => {
  const { server, base } = await serve(root);
  // Network isolation: tools/qa/r0035_isolated_browser.cjs installs the catch-all route before any page exists,
  // continues loopback only, logs every request and fails on any non-loopback escape. Fixtures below FULFIL.
  const { context, finish } = await launchIsolated(PW, engine, { viewport: { width: 420, height: 640 }, deviceScaleFactor: 1, timezoneId: scene.tz, locale: 'en-US', reducedMotion: args.reduced || 'no-preference' }, async (route, url, host) => {
    const m = url.match(/\/timings\/([^/?]+)/);
    if (host === 'api.aladhan.com' && m) { const [d, mo, y] = m[1].split('-'); const r = JSON.parse(JSON.stringify(ordinary)); r.date.gregorian = { ...r.date.gregorian, date: m[1], day: d, month: { number: +mo, en: 'November' }, year: y }; r.meta = { ...r.meta, timezone: scene.tz };
      await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body: JSON.stringify({ code: 200, status: 'OK', data: r }) }); return true; }
    if (/open-meteo\.com$|fonts\.(googleapis|gstatic)\.com$/.test(host)) { await route.fulfill({ status: 503, body: '' }); return true; }
    return false;
  });
  if (args.arm === 'nobackdrop') await context.addInitScript(`addEventListener('DOMContentLoaded',()=>{const st=document.createElement('style');st.textContent='*{backdrop-filter:none!important;-webkit-backdrop-filter:none!important}';document.head.appendChild(st);});`);
  await context.addInitScript(GEO); await context.addInitScript(weatherShim(scene.wx, OFFSETS[scene.tz], scene.tz));
  const page = await context.newPage(), errors = [];
  page.on('pageerror', e => errors.push(String(e).slice(0, 300)));
  if (!args.realClock) await page.clock.install({ time: new Date(scene.instant) });
  const hash = scene.hash + (args.hash || '') + (args.debug ? '&debugMotion=1' : '') + '&qa=1';
  await page.goto(base + '/index.html' + hash);
  const t0 = Date.now();
  await page.waitForFunction(() => { const c = document.querySelector('.c'); return c && (c.classList.contains('real-sky-composed')); }, null, { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(2500);
  const ready = { composed: await page.evaluate(() => document.querySelector('.c').classList.contains('real-sky-composed')), waitMs: Date.now() - t0 };
  // Calendar disc circle in card pixels (the card screenshot and the 325x530 sky canvas share coordinates at DPR 1).
  const rowRects = await page.evaluate(() => { const c = document.querySelector('.c').getBoundingClientRect();
    return [...document.querySelectorAll('.c .p')].map(e => { const r = e.getBoundingClientRect(); return [r.left - c.left, r.top - c.top, r.width, r.height]; }).filter(r => r[2] > 0); });
  const discCircle = await page.evaluate(() => { const el = document.querySelector('.moon-mask-disc'), m = el && el.getScreenCTM(), c = document.querySelector('.c').getBoundingClientRect();
    return m ? { cx: m.e - c.left, cy: m.f - c.top, r: Number(el.getAttribute('r')) * Math.hypot(m.a, m.b), maskOn: el.classList.contains('mask-on') } : null; });
  const info = await page.evaluate(() => { const q = window.qaState ? qaState() : {}; const f = window.realSkyFrame && realSkyFrame();
    return { sunEl: q.sunEl, moon: q.moonTruth || null, wx: q.wx, stars: q.stars, sun: f && f.raster && f.raster.physicalState && f.raster.physicalState.sun && f.raster.physicalState.sun.altDeg,
      moonAlt: f && f.raster && f.raster.physicalState && f.raster.physicalState.moon && f.raster.physicalState.moon.altDeg, exposure: f && f.raster && f.raster.effectiveExposure,
      producer: window.SalahRealSky && window.SalahRealSky.scintillation || window.SalahSkyPreview && window.SalahSkyPreview.scintillation || null, refinedStatus: window.realSkyState && realSkyState().status, refinedReason: window.realSkyState && (realSkyState().reason || (realSkyState().availability||{}).reason), reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches }; });
  // Phase 2: in-page sampling.
  // --perf S: S seconds of rAF intervals and producer apply times, with NO canvas readback (unless --perfReadback,
  // which adds the earlier harness's 50 ms getImageData sampling, to measure that harness's own overhead).
  // --screencast S (Chromium): CDP screencast of the composited page for S seconds, PNG frames with the
  // compositor's own timestamps (frames are emitted only when the page changes: no duplicates, no interpolation),
  // plus the page's rAF intervals during capture to measure the capture's own overhead.
  let screencast = null;
  if (args.screencast && engine === 'chromium') {
    const sc = path.join(out, 'sc'); fs.mkdirSync(sc, { recursive: true });
    const cardRect = await page.evaluate(() => { const r = document.querySelector('.c').getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; });
    const cdp = await context.newCDPSession(page), frames = [];
    cdp.on('Page.screencastFrame', f => { const i = frames.length; fs.writeFileSync(path.join(sc, `f${String(i).padStart(5, '0')}.png`), Buffer.from(f.data, 'base64')); frames.push(f.metadata.timestamp); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}); });
    const rafDuring = page.evaluate(async seconds => { const r = []; let last = performance.now(); const t0 = last; await new Promise(res => { const loop = n => { r.push(n - last); last = n; if (n - t0 < seconds * 1000) requestAnimationFrame(loop); else res(); }; requestAnimationFrame(loop); }); return r.slice(3); }, +args.screencast);
    await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 1 });
    const raf = await rafDuring; await cdp.send('Page.stopScreencast'); await new Promise(r => setTimeout(r, 300));
    screencast = { cardRect, timestamps: frames, rafDuringCapture: raf };
  }
  if (args.rafBaseline) screencast = { ...(screencast || {}), rafWithoutCapture: await page.evaluate(async seconds => { const r = []; let last = performance.now(); const t0 = last; await new Promise(res => { const loop = n => { r.push(n - last); last = n; if (n - t0 < seconds * 1000) requestAnimationFrame(loop); else res(); }; requestAnimationFrame(loop); }); return r.slice(3); }, +args.rafBaseline) };
  // --rafSeries S: per animation frame, the 3x3 centre sum of every modulated star of the presented layer (a canvas
  // readback per frame; its overhead is measured by the rAF intervals it records).
  let rafSeries = null;
  if (args.rafSeries) rafSeries = await page.evaluate(async seconds => {
    const card = document.querySelector('.c'), cv = card.classList.contains('real-sky-composed') ? document.querySelector('.real-sky-canvas') : document.querySelector('.real-sky-preview'), x = cv.getContext('2d', { willReadFrequently: false });
    const p = (card.classList.contains('real-sky-composed') ? window.SalahRealSky : window.SalahSkyPreview)?.scintillation, f = window.realSkyFrame && realSkyFrame();
    // Main has no producer: sample the same bright in-card stars from the refined frame's sources instead.
    const stars = ((p && p.eligibleStars && p.eligibleStars.length ? p.eligibleStars : ((f && f.sources) || []).filter(s => s.vmag <= 4.5 && s.altDeg > 0 && s.x > 2 && s.x < 323 && s.y > 2 && s.y < 528).sort((a, b) => a.vmag - b.vmag)) || []).slice(0, 40);
    const t = [], v = stars.map(() => []), c = stars.map(() => []), draws = []; let t0 = null;
    await new Promise(res => { const loop = n => { t0 ??= n; const d = x.getImageData(0, 0, cv.width, cv.height).data; stars.forEach((s, i) => { let sum = 0; for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) { const o = 4 * ((Math.floor(s.y) + yy) * cv.width + Math.floor(s.x) + xx); sum += d[o] + d[o + 1] + d[o + 2]; } v[i].push(sum); const o = 4 * (Math.floor(s.y) * cv.width + Math.floor(s.x)); c[i].push(Math.max(d[o], d[o + 1], d[o + 2])); }); t.push(n - t0); draws.push(window.realSkyState ? realSkyState().presentationDraws : null); if (n - t0 < seconds * 1000) requestAnimationFrame(loop); else res(); }; requestAnimationFrame(loop); });
    return { stars: stars.map(s => ({ id: s.id, vmag: s.vmag, altDeg: s.altDeg, x: s.x, y: s.y })), t, v, c, draws };
  }, +args.rafSeries);
  // --census: glass/Moon/magnitude census of the refined frame's stars (centre under glass vs 1-sigma / 3-sigma
  // margin only; Moon disc; magnitude), from the DOM geometry the producer reads.
  let census = null;
  if (args.census) census = await page.evaluate(() => {
    const cv = document.querySelector('.real-sky-canvas'), r = cv.getBoundingClientRect(), sx = cv.width / r.width, sy = cv.height / r.height, f = realSkyFrame();
    const glass = [...document.querySelectorAll('.c .p,.c .e,.c .wt,.c .buckle')].map(g => { const cs = getComputedStyle(g), fl = cs.backdropFilter || cs.webkitBackdropFilter; if (!fl || fl === 'none' || cs.display === 'none') return null; const b = g.getBoundingClientRect(); const blur = Number((/blur\(([\d.]+)px\)/.exec(fl) || [])[1] || 0); return { x: (b.left - r.left) * sx, y: (b.top - r.top) * sy, w: b.width * sx, h: b.height * sy, blur }; }).filter(Boolean);
    const el = document.querySelector('.moon-mask-disc'), m = el && el.getScreenCTM(), disc = m && el.classList.contains('mask-on') ? { cx: (m.e - r.left) * sx, cy: (m.f - r.top) * sy, r: Number(el.getAttribute('r')) * Math.hypot(m.a, m.b) * sx } : null;
    const hit = (s, k, pad) => glass.some(g => { const gx0 = g.x - k * g.blur, gy0 = g.y - k * g.blur, gx1 = g.x + g.w + k * g.blur, gy1 = g.y + g.h + k * g.blur; return s.x + pad >= gx0 && s.x - pad < gx1 && s.y + pad >= gy0 && s.y - pad < gy1; });
    const rows = (f.sources || []).filter(s => s.x >= 0 && s.x < cv.width && s.y >= 0 && s.y < cv.height).map(s => ({ id: s.id, vmag: s.vmag, altDeg: s.altDeg, x: s.x, y: s.y,
      centreUnderGlass: hit(s, 0, 0), patchIn1Sigma: hit(s, 1, 5), patchIn3Sigma: hit(s, 3, 5), nearMoon: !!disc && Math.hypot(s.x - disc.cx, s.y - disc.cy) < disc.r + 6.5 }));
    return { glass, disc, stars: rows };
  });
  let perf = null;
  if (args.setAmp !== undefined) await page.evaluate(a => { globalThis.__R0035_AMP = a; }, +args.setAmp);
  if (args.perf) perf = await page.evaluate(async ([seconds, readback]) => {
    const card = document.querySelector('.c'), raf = [], applies = [], withPlan = []; let last = performance.now(), go = true, lastApply = null, lastBuilds = null;
    const loop = n => { raf.push(n - last); last = n; const p = (card.classList.contains('real-sky-composed') ? window.SalahRealSky : window.SalahSkyPreview)?.scintillation;
      if (p && p.applications + p.restores !== lastApply) { applies.push(p.lastApplyMs); withPlan.push(p.planBuilds !== lastBuilds); lastBuilds = p.planBuilds; lastApply = p.applications + p.restores; } if (go) requestAnimationFrame(loop); };
    requestAnimationFrame(loop); const t0 = performance.now();
    while (performance.now() - t0 < seconds * 1000) {
      if (readback) { const cv = card.classList.contains('real-sky-composed') ? document.querySelector('.real-sky-canvas') : document.querySelector('.real-sky-preview'), x = cv.getContext('2d'); for (let i = 0; i < 3; i++) x.getImageData(100 + i * 50, 100, 7, 7); x.getImageData(216, 2, 107, 107); }
      await new Promise(r => setTimeout(r, readback ? 50 : 250));
    }
    go = false; const p = (card.classList.contains('real-sky-composed') ? window.SalahRealSky : window.SalahSkyPreview)?.scintillation;
    const q = (a, f) => { const b = [...a].sort((u, v) => u - v); return b.length ? b[Math.min(b.length - 1, Math.floor(b.length * f))] : null; };
    const r = raf.slice(5);
    return { composed: card.classList.contains('real-sky-composed'), frames: r.length, rafP50: q(r, .5), rafP95: q(r, .95), rafMax: Math.max(...r), applies: applies.length, applyP50: q(applies, .5), applyP95: q(applies, .95), applyMax: applies.length ? Math.max(...applies) : null, producer: p ? { active: p.active, reason: p.reason, eligible: p.eligible, budgetBackoffs: p.budgetBackoffs, planBuilds: p.planBuilds } : null, readback,
      applyWithPlanP50: q(applies.filter((_, i) => withPlan[i]), .5), applyWithPlanMax: Math.max(0, ...applies.filter((_, i) => withPlan[i])), applyNoPlanP95: q(applies.filter((_, i) => !withPlan[i]), .95), planShare: withPlan.filter(Boolean).length / Math.max(1, withPlan.length) };
  }, [+args.perf, !!args.perfReadback]);
  const samples = args.perf ? { anchors: [], series: [], raf: [], longs: [], discBox: null, discDistinct: 0, discSamples: 0, eligibleInDisc: null, producer: null } : await page.evaluate(async ([seconds, wanted]) => {
    const card = document.querySelector('.c'), cv = () => card.classList.contains('real-sky-composed') ? document.querySelector('.real-sky-canvas') : document.querySelector('.real-sky-preview');
    // Anchors: --anchors ids if given (so main and candidate sample the same stars); else the producer's eligible
    // stars (not under glass/Moon); else bright-catalogue stars in the card.
    const presented = () => card.classList.contains('real-sky-composed') ? (window.SalahRealSky && window.SalahRealSky.scintillation) : (window.SalahSkyPreview && window.SalahSkyPreview.scintillation);
    const prod0 = presented(), f0 = realSkyFrame(), f = f0 && f0.sources ? f0 : { sources: (prod0 && prod0.eligibleStars) || [] }, eligible = new Set(((prod0 && prod0.eligibleStars) || []).map(s => s.id));
    let src = (f && f.sources || []).filter(s => s.vmag <= 2.5 && s.altDeg > 3 && s.x > 8 && s.x < 317 && s.y > 8 && s.y < 520);
    if (wanted && wanted[0] === 'bright5') src = (f && f.sources || []).filter(s => s.altDeg > 3 && s.x > 8 && s.x < 317 && s.y > 8 && s.y < 520).sort((a, b) => a.vmag - b.vmag).slice(0, 5);
    else if (wanted && wanted.some(w => w.includes('~'))) src = wanted.map(w => { const [id, x, y, altDeg, vmag] = w.split('~'); return { id, x: +x, y: +y, altDeg: +altDeg, vmag: +vmag }; });
    else if (wanted) src = (f && f.sources || []).filter(s => wanted.includes(s.id)); else if (eligible.size) src = (f && f.sources || []).filter(s => eligible.has(s.id));
    const pick = []; const add = s => { if (s && !pick.includes(s)) pick.push(s); };
    add([...src].sort((a, b) => b.altDeg - a.altDeg)[0]); add([...src].sort((a, b) => a.altDeg - b.altDeg)[0]); add([...src].sort((a, b) => a.vmag - b.vmag)[0]);
    for (const s of [...src].sort((a, b) => a.vmag - b.vmag)) if (pick.length < (wanted && wanted[0] === 'bright5' ? 5 : 3)) add(s);
    const anchors = pick.map(s => ({ id: s.id, name: s.name, vmag: s.vmag, altDeg: s.altDeg, x: s.x, y: s.y }));
    const disc = document.querySelector('.moon-mask-disc'), cr = cv().getBoundingClientRect();
    let discBox = null; const dEl = [disc, document.querySelector('.mphoto'), document.querySelector('.moon')].find(e => e && e.getBoundingClientRect().width > 2); if (dEl) { const r = dEl.getBoundingClientRect(); discBox = { x: Math.round((r.left - cr.left) * 325 / cr.width), y: Math.round((r.top - cr.top) * 530 / cr.height), w: Math.round(r.width * 325 / cr.width), h: Math.round(r.height * 530 / cr.height) }; }
    const raf = []; let last = performance.now(), running = true; const loop = n => { raf.push(n - last); last = n; if (running) requestAnimationFrame(loop); }; requestAnimationFrame(loop);
    const longs = []; try { const o = new PerformanceObserver(l => { for (const e of l.getEntries()) longs.push(e.duration); }); o.observe({ type: 'longtask', buffered: false }); } catch (e) {}
    const series = [], discSums = [], start = performance.now();
    while (performance.now() - start < seconds * 1000) {
      const c = cv(), ctx = c.getContext('2d'), row = { t: performance.now() - start, layer: card.classList.contains('real-sky-composed') ? 'refined' : 'preview', a: [] };
      for (const a of anchors) { const x0 = Math.max(0, Math.floor(a.x) - 3), y0 = Math.max(0, Math.floor(a.y) - 3), d = ctx.getImageData(x0, y0, 7, 7).data; let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2]; const cc = ctx.getImageData(Math.floor(a.x), Math.floor(a.y), 1, 1).data; row.a.push([s, cc[0], cc[1], cc[2]]); }
      const p = presented(); row.p = p ? { active: p.active, reason: p.reason, eligible: p.eligible, f: p.brightest && p.brightest.factor, id: p.brightest && p.brightest.id, ms: p.lastApplyMs } : null;
      if (discBox && discBox.w > 2) { const d = ctx.getImageData(Math.max(0, discBox.x), Math.max(0, discBox.y), Math.min(discBox.w, 325 - discBox.x), Math.min(discBox.h, 530 - discBox.y)).data; let h = 0; for (let i = 0; i < d.length; i++) h = (h * 31 + d[i]) >>> 0; discSums.push(h); }
      series.push(row); await new Promise(r => setTimeout(r, 50));
    }
    running = false;
    const prod = presented();
    const eligibleInDisc = discBox && prod && prod.eligibleStars ? prod.eligibleStars.filter(s => { const cx = discBox.x + discBox.w / 2, cy = discBox.y + discBox.h / 2; return Math.hypot(s.x - cx, s.y - cy) < discBox.w / 2; }).map(s => s.id) : null;
    const moonInfo = { detail: !!(window.SalahMoonRuntime && window.SalahMoonRuntime.detailEnabled), discEl: dEl ? dEl.getAttribute('class') : null, maskOn: !!(disc && disc.classList.contains('mask-on')) };
    return { moonInfo, anchors, series, raf, longs, discBox, discDistinct: new Set(discSums).size, discSamples: discSums.length, eligibleInDisc, producer: prod };
  }, [seconds, args.anchors ? String(args.anchors).split(',') : null]);
  // Phase 2b (--stepped N): deterministic comparison frames. The page clock is paused at the SAME absolute instant
  // (scene instant + --at seconds) in every run and advanced in --stepMs steps with clock.runFor, so frame k of every
  // variant shows the same simulated time; only the variant differs. Worker results still arrive in real time.
  const stepped = [];
  if (args.stepped) {
    const T = Date.parse(scene.instant) + (+(args.at || 35)) * 1000, stepMs = +(args.stepMs || 100);
    for (;;) { const now = await page.evaluate(() => Date.now()); if (now > T - 500) throw new Error('stepped: boot overran the pause instant'); if (now >= T - 2500) break; await new Promise(r => setTimeout(r, 100)); }
    await page.clock.pauseAt(new Date(T));
    const ids = samples.anchors;
    for (let k = 0; k < +args.stepped; k++) {
      await page.clock.runFor(stepMs);
      const file = path.join(out, `step-${String(k).padStart(3, '0')}.png`); await page.locator('.c').screenshot({ path: file });
      stepped.push(await page.evaluate(ids => { const c = document.querySelector('.c'), cv = c.classList.contains('real-sky-composed') ? document.querySelector('.real-sky-canvas') : document.querySelector('.real-sky-preview'), x = cv.getContext('2d');
        const p = (c.classList.contains('real-sky-composed') ? window.SalahRealSky : window.SalahSkyPreview)?.scintillation;
        return { t: Date.now(), layer: c.classList.contains('real-sky-composed') ? 'refined' : 'preview', active: p && p.active, reason: p && p.reason,
          a: ids.map(s => { const d = x.getImageData(Math.floor(s.x), Math.floor(s.y), 1, 1).data, q = x.getImageData(Math.floor(s.x) - 1, Math.floor(s.y) - 1, 3, 3).data; let sum = 0; for (let i = 0; i < q.length; i += 4) sum += q[i] + q[i + 1] + q[i + 2]; return [d[0], d[1], d[2], sum]; }) }; }, ids));
    }
  }
  // Phase 2c (--stills N, after --stepped): settled frames for byte comparison across variants. Each still advances
  // the paused clock 100 ms, waits 3 s of real time so any worker result for that simulated instant is accepted and
  // published, then advances one 16 ms frame so the producer applies, and captures.
  const stills = [];
  if (args.stepped && args.stills) for (let k = 0; k < +args.stills; k++) {
    await page.clock.runFor(100); await new Promise(r => setTimeout(r, 3000)); await page.clock.runFor(16);
    const file = path.join(out, `still-${k}.png`); await page.locator('.c').screenshot({ path: file });
    stills.push(await page.evaluate(() => { const s = window.realSkyState && realSkyState(); return { t: Date.now(), displayedUtcMs: s && s.displayed && s.displayed.utcMs, draws: s && s.presentationDraws }; }));
  }
  // Phase 2d (--switchStills, with --variant amp=switch): one page, one paused clock: capture x1/a, then switch the
  // page globals to each variant, let the producer re-plan (geometry cache 1 s), capture; x1/a is captured again at
  // the end. Every capture records the displayed refined frame so byte comparisons use the same frame.
  const switchStills = [];
  if (args.switchStills) {
    const seq = [['x1a', 1, 'a'], ['x1a-t', 1, 'a'], ['x2a', 2, 'a'], ['x3a', 3, 'a'], ['x4a', 4, 'a'], ['x1b', 1, 'b'], ['x1c', 1, 'c'], ['x3b', 3, 'b'], ['x3c', 3, 'c'], ['x1a-end', 1, 'a']];
    for (const [name, amp, glass] of seq) {
      await page.evaluate(([a, g, n]) => { globalThis.__R0035_AMP = a; globalThis.__R0035_GLASS = g; globalThis.__R0035_KEY = n; }, [amp, glass, name]);
      await page.clock.runFor(50); await new Promise(r => setTimeout(r, 600)); await page.clock.runFor(16);
      const file = path.join(out, `switch-${name}.png`); await page.locator('.c').screenshot({ path: file });
      switchStills.push({ name, amp, glass, file: path.basename(file), ...(await page.evaluate(() => { const s = window.realSkyState && realSkyState(), p = window.SalahRealSky && window.SalahRealSky.scintillation;
        return { t: Date.now(), displayedUtcMs: s && s.displayed && s.displayed.utcMs, active: p && p.active, reason: p && p.reason, eligible: p && p.eligible, eligibleStars: p && p.eligibleStars }; })) });
    }
  }
  // Phase 2e (--gates): browser-level proof of the paused and settings-panel gates, and a patch-level pixel record
  // across refined-frame publications (every animation frame for --publishSeconds).
  const gates = {};
  if (args.gates) {
    const prod = () => page.evaluate(() => { const c = document.querySelector('.c'), o = c.classList.contains('real-sky-composed') ? window.SalahRealSky : window.SalahSkyPreview; const p = o && o.scintillation; return p ? { layer: p.layer, active: p.active, reason: p.reason } : null; });
    gates.before = await prod();
    await page.evaluate(() => document.querySelector('.c').classList.add('paused')); await page.waitForTimeout(1200); gates.pausedClass = await prod();
    await page.evaluate(() => document.querySelector('.c').classList.remove('paused')); await page.waitForTimeout(1500); gates.afterPaused = await prod();
    // The settings panel is opened through the product's own opener (the buckle is not interactive for a fixed site).
    await page.evaluate(() => _openSettings()); await page.waitForTimeout(1200); gates.settingsOpen = await prod(); gates.settingsClassOn = await page.evaluate(() => document.querySelector('.c').classList.contains('settings-open'));
    await page.evaluate(() => _closeSettings()); await page.waitForTimeout(1500); gates.afterSettings = await prod();
    // --publishAmp 0 (with --variant amp=switch) records the same publications with every gain 1 (unmodulated control).
    if (args.publishAmp !== undefined) await page.evaluate(a => { globalThis.__R0035_AMP = a; }, +args.publishAmp);
    gates.publish = await page.evaluate(async seconds => {
      const cv = document.querySelector('.real-sky-canvas'), x = cv.getContext('2d'), p = window.SalahRealSky.scintillation, stars = (p && p.eligibleStars) || [];
      const rects = stars.map(s => [Math.max(0, Math.floor(s.x) - 5), Math.max(0, Math.floor(s.y) - 5)]);
      const read = () => rects.map(([rx, ry]) => x.getImageData(rx, ry, 11, 11).data);
      let prev = read(), prevDraws = realSkyState().presentationDraws; const steps = []; const t0 = performance.now();
      while (performance.now() - t0 < seconds * 1000) {
        await new Promise(r => requestAnimationFrame(r));
        const cur = read(), draws = realSkyState().presentationDraws; let mx = 0;
        for (let i = 0; i < cur.length; i++) for (let j = 0; j < cur[i].length; j += 4) for (let k = 0; k < 3; k++) mx = Math.max(mx, Math.abs(cur[i][j + k] - prev[i][j + k]));
        steps.push({ publish: draws !== prevDraws, maxPatchStep: mx }); prev = cur; prevDraws = draws;
      }
      const pub = steps.filter(s => s.publish).map(s => s.maxPatchStep), non = steps.filter(s => !s.publish).map(s => s.maxPatchStep);
      const q = (a, f) => a.length ? [...a].sort((u, v) => u - v)[Math.min(a.length - 1, Math.floor(a.length * f))] : null;
      return { frames: steps.length, publishes: pub.length, publishStepMax: pub.length ? Math.max(...pub) : null, publishStepP50: q(pub, .5), nonPublishStepP50: q(non, .5), nonPublishStepP99: q(non, .99), nonPublishStepMax: non.length ? Math.max(...non) : null, stars: rects.length };
    }, +(args.publishSeconds || 12));
  }
  // Phase 3: card screenshots.
  const frames = [];
  for (let i = 0; i < shots; i++) { const file = path.join(out, `frame-${String(i).padStart(3, '0')}.png`); const t = Date.now(); await page.locator('.c').screenshot({ path: file }); frames.push({ file: path.basename(file), at: t }); const wait = shotMs - (Date.now() - t); if (wait > 0) await page.waitForTimeout(wait); }
  // Phase 4: debugMotion overlay.
  const overlay = [];
  // The overlay keeps 61 one-second samples: its 60 s delta exists only once the history is full (about 61 s after
  // the overlay starts, which follows boot). Read at 10 s, then wait (bounded) for a numeric 60 s field.
  const readOverlay = () => page.evaluate(() => (document.querySelector('.dbgmotion') || {}).textContent || null);
  if (args.debug) {
    const e10 = (Date.now() - t0) / 1000; if (e10 < 10) await page.waitForTimeout((10 - e10) * 1000);
    overlay.push({ atS: Math.round((Date.now() - t0) / 1000), text: await readOverlay() });
    // Node-side wall-clock polling (the page clock is mocked; in-page polling timers are not relied on).
    for (let i = 0; i < 95 && !/starΔ[^\n]*60s -?\d/.test((await readOverlay()) || ''); i++) await new Promise(r => setTimeout(r, 1000));
    overlay.push({ atS: Math.round((Date.now() - t0) / 1000), text: await readOverlay() });
  }
  const final = await page.evaluate(() => ({ composed: document.querySelector('.c').classList.contains('real-sky-composed'), producer: (document.querySelector('.c').classList.contains('real-sky-composed') ? window.SalahRealSky && window.SalahRealSky.scintillation : window.SalahSkyPreview && window.SalahSkyPreview.scintillation) || null, preview: window.SalahSkyPreview && window.SalahSkyPreview.scintillation || null, qaStars: window.qaState && qaState().stars }));
  const network = await finish(); server.close();
  const result = { network, census, arm: args.arm || null, perf, screencast, rafSeries, discCircle, rowRects, variant, stepped, stills, switchStills, gates, engine, scene: args.scene, root: path.basename(root), instant: scene.instant, hash, reduced: args.reduced || 'no-preference', ready, info, samples, frames, overlay, final, errors, externalHosts: network.hosts };
  fs.writeFileSync(path.join(out, 'result.json'), JSON.stringify(result));
  const a = samples.series.map(r => r.a.map(x => x[0]));
  const spread = samples.anchors.map((_, i) => { const v = a.map(r => r[i]); const m = v.reduce((p, q) => p + q, 0) / v.length; return { mean: +m.toFixed(1), min: Math.min(...v), max: Math.max(...v), relSpread: +((Math.max(...v) - Math.min(...v)) / m).toFixed(4) }; });
  const rafs = samples.raf.slice(5).sort((x, y) => x - y), p95 = rafs[Math.floor(rafs.length * .95)];
  if (perf) console.log("PERF " + JSON.stringify(perf));
  console.log(JSON.stringify({ engine, scene: args.scene, composed: ready.composed, finalComposed: final.composed, refined: info.refinedStatus + '/' + info.refinedReason, layer: final.producer && final.producer.layer, sunEl: info.sunEl, sun: info.sun, moonAlt: info.moonAlt, producer: final.producer && { active: final.producer.active, reason: final.producer.reason, eligible: final.producer.eligible, maxApplyMs: final.producer.maxApplyMs }, anchors: samples.anchors.map((s, i) => ({ id: s.id, name: s.name, alt: +s.altDeg.toFixed(1), vmag: s.vmag, ...spread[i] })), rafP95: p95 && +p95.toFixed(1), longTasks: samples.longs.length, disc: samples.discBox, moonInfo: samples.moonInfo, discDistinct: samples.discDistinct, discSamples: samples.discSamples, eligibleInDisc: samples.eligibleInDisc, overlay: overlay.map(o => o.text && o.text.split('\n').find(l => l.startsWith('starΔ'))), errors: errors.length, external: network.hosts, allowedExternal: network.allowedExternal }));
})().catch(e => { console.error(e); process.exit(1); });
