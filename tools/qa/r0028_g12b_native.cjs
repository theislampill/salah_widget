'use strict';
// R0028 G-12(b). See docs/state-contracts/R0028-g12-windows.md for the campaign and receipt format.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const os = require('node:os');
const {createHash, randomUUID} = require('node:crypto');
const {isDeepStrictEqual, parseArgs} = require('node:util');
const {execFileSync, spawn, spawnSync} = require('node:child_process');
const ROOT = path.resolve(__dirname, '../..');
const ENGINES = ['chromium', 'firefox', 'webkit'];
const ARTIFACTS = ['events.jsonl', 'trace.zip'];
const DATE = '2026-09-08T09:30:00.000Z';
const TZ = 'Asia/Riyadh';
const CURRENT_FIXTURE = 'https://api.aladhan.com/v1/timings/08-09-2026';
const BUDGET_MS = 120000;
const GIT_ENV = {...process.env, GIT_NO_LAZY_FETCH: '1', GIT_ALLOW_PROTOCOL: '', GIT_TERMINAL_PROMPT:'0'};

function gitAt(root, ...args) {
  return execFileSync('git', args, {cwd: root, env: GIT_ENV, encoding: 'utf8', stdio:['ignore','pipe','pipe']}).trim();
}
const git = (...args) => gitAt(ROOT,...args);
function source(commit) {
  if (!/^[a-f0-9]{40}$/i.test(commit) || git('rev-parse','HEAD') !== commit.toLowerCase())
    throw new Error('Expected the full reviewed commit checked out as HEAD');
  git('diff','--quiet','HEAD','--');
  return {commit:commit.toLowerCase(), tree:git('rev-parse','HEAD^{tree}'), entry:git('rev-parse','HEAD:index.html')};
}
function fileHash(file) {
  const fd = fs.openSync(file, 'r'), hash = createHash('sha256'), block = Buffer.alloc(65536);
  try {
    let size;
    while ((size = fs.readSync(fd, block, 0, block.length, null)) > 0) hash.update(block.subarray(0, size));
    return hash.digest('hex');
  } finally { fs.closeSync(fd); }
}
function plan(diagnose, cell) {
  const all = ENGINES.flatMap(engine => [engine + '-wet', engine + '-dry']);
  if (cell !== undefined) {
    if (diagnose || !all.includes(cell)) throw new Error('Choose --diagnose or one valid --cell ENGINE-wet/ENGINE-dry');
    return [cell];
  }
  return diagnose ? all : all.filter(id => id.endsWith('-wet'));
}
function fragment(cell) {
  return '#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&simWx=95&simPrecip=' +
    (cell.endsWith('-wet') ? '5' : '0') + '&qa=1';
}
function prayerFixture(url) {
  const date = url.pathname.match(/^\/v1\/timings\/(0[89]-09-2026)$/);
  const fields = {latitude:'24.47', longitude:'39.61', method:'4', school:'0'};
  if (url.origin !== 'https://api.aladhan.com' || url.username || url.password || !date ||
      [...url.searchParams].length !== 4 || Object.entries(fields).some(([k,v]) => url.searchParams.get(k) !== v)) return null;
  const day = Number(date[1].slice(0,2));
  return {code:200, status:'OK', data:{
    timings:{Fajr:'04:46', Sunrise:'06:05', Dhuhr:'12:19', Asr:'15:48', Maghrib:'18:33', Sunset:'18:33', Isha:'20:03'},
    meta:{timezone:TZ, method:{id:4, params:{Fajr:18.5, Isha:'90 min'}}},
    date:{gregorian:{date:date[1], day, month:{number:9,en:'September'},year:2026},
      hijri:{day:day + 18, month:{number:3,en:'Rabi'},year:1448}}
  }};
}
function checkObservation(cell, observation) {
  const wet = cell.endsWith('-wet');
  const expected = {source:'sim (simulation)', lane:'preview', rawCode:95, precip:wet ? 5 : 0,
    permission:wet, visualPermission:wet};
  if (wet) Object.assign(expected, {modelCategory:'thunder',display:'thunder',dataFx:'thunder'});
  const failures = Object.keys(expected).filter(key => observation[key] !== expected[key]);
  if (!wet) {
    for (const key of ['display','dataFx']) if (!['clear','cloud','overcast'].includes(observation[key])) failures.push(key);
  }
  return failures;
}
function assess(id, capture, dir) {
  if (!isDeepStrictEqual(capture.binding, id) || !capture.browserVersion) throw new Error('Capture binding mismatch');
  for (const name of [...ARTIFACTS, ...(capture.files?.['card.png'] ? ['card.png'] : [])]) {
    const file = path.join(dir,name);
    if (!fs.existsSync(file) || !fs.statSync(file).size || fileHash(file) !== capture.files?.[name]) throw new Error('Missing or changed ' + name);
  }
  const environment = {hash:fragment(id.cell), date:DATE, timezone:TZ, dpr:1, width:325, height:530, reduced:true};
  if (Object.entries(environment).some(([k,v]) => capture.observation?.[k] !== v)) throw new Error('Unconfirmed cell environment');
  if (!capture.isolation?.ok || capture.isolation.allowedOffLoopback !== 0) throw new Error('Isolation failed');
  if (!capture.requests?.some(r => r.action === 'fulfill' && r.url === CURRENT_FIXTURE)) throw new Error('Missing routed prayer fixture');
  if (!capture.served?.some(r => r.file === 'index.html' && r.complete && r.blob === id.subject.entry)) throw new Error('Unconfirmed source entry');
  const failures = checkObservation(id.cell, capture.observation), wet = id.cell.endsWith('-wet');
  return {status:failures.length ? 'FAIL' : 'PASS', failures,
    C07: wet ? (failures.length ? 'REFER R002F' : 'NOT APPLICABLE') : 'CONTROL ONLY'};
}
function notRun(reason) { return {status:'NOT RUN',reason}; }
function executePlan(cells, diagnose, run, publish = () => {}) {
  const results = Object.fromEntries(cells.map(cell => [cell, notRun('not started')]));
  publish(results);
  for (const cell of cells) {
    try { results[cell] = run(cell); }
    catch (error) { results[cell] = notRun(error.message); }
    publish(results);
    if (!diagnose && results[cell].status !== 'PASS') break;
  }
  return results;
}
function aggregate(results) {
  if (Object.values(results).some(row => row.status === 'FAIL')) return 'FAIL';
  if (ENGINES.every(e => results[e + '-wet']?.status === 'PASS')) return 'PASS';
  return 'NOT RUN';
}

// Resolve the path in the pinned tree and stream its Git blob over loopback. The browser protocol
// carries only compact observations. Neither working-tree overlays nor old output can supply bytes.
const TYPES = {'.html':'text/html', '.js':'text/javascript', '.mjs':'text/javascript', '.css':'text/css',
  '.json':'application/json','.wasm':'application/wasm','.woff2':'font/woff2','.woff':'font/woff',
  '.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.webp':'image/webp','.gz':'application/gzip'};
async function serve(subject, served, root = ROOT) {
  const server = http.createServer((req,res) => {
    let file, blob;
    try {
      file = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname).slice(1);
      if (req.method !== 'GET' || !file || file.split('/').some(part => !part || part === '..' || part === '.') ||
          /[\x00-\x1f\\:]/.test(file)) throw new Error('not a resource');
      blob = gitAt(root,'rev-parse','--verify',subject.commit + ':' + file);
    } catch { res.writeHead(404); res.end(); return; }
    const row = {file,blob,complete:false};
    served.push(row);
    res.setHeader('content-type',TYPES[path.extname(file)] || 'application/octet-stream');
    res.setHeader('cache-control','no-store');
    const child = spawn('git',['cat-file','blob',blob],{cwd:root,env:GIT_ENV,stdio:['ignore','pipe','ignore']});
    child.stdout.pipe(res,{end:false});
    res.on('close', () => { if (!res.writableEnded) child.kill(); });
    child.on('error', () => res.destroy());
    child.on('close', code => {
      if (code === 0 && !res.destroyed) { row.complete = true; res.end(); }
      else res.destroy();
    });
  });
  await new Promise((resolve,reject) => { server.once('error',reject); server.listen(0,'127.0.0.1',resolve); });
  return server;
}

function observationInPage() {
  const q = window.qaState()?.wxTruth || {};
  return {source:q.currentWeatherSource,lane:q.lane,modelCategory:q.model?.category,rawCode:q.rawCode,
    precip:q.modelPrecipMm,display:q.displayCondition,dataFx:document.querySelector('.c')?.dataset.fx,
    permission:q.permissions?.lightning,visualPermission:q.visualPermissions?.lightning,hash:location.hash,
    date:new Date().toISOString(),timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,
    dpr:devicePixelRatio,width:innerWidth,height:innerHeight,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches};
}
async function worker(dir, packageDir) {
  require('./v1_net_guard.cjs').install();
  const PW = require(packageDir), isolation = require('./r0033_isolation.cjs');
  const id = JSON.parse(fs.readFileSync(path.join(dir,'input.json'),'utf8'));
  const log = (kind,value) => fs.appendFileSync(path.join(dir,'events.jsonl'), JSON.stringify({at:new Date().toISOString(),kind,value}) + '\n');
  log('start',id);
  const served = [], server = await serve(id.subject,served);
  const origin = 'http://127.0.0.1:' + server.address().port;
  let isolated, context, captured, tracing = false;
  try {
    isolated = await isolation.launch(PW,id.cell.split('-')[0]);
    const ctx = await isolated.context({viewport:{width:325,height:530},deviceScaleFactor:1,locale:'en-US',timezoneId:TZ,
      reducedMotion:'reduce'},{origin,fixture:prayerFixture});
    context = ctx.context;
    await context.tracing.start({screenshots:false,snapshots:false,sources:false});
    tracing = true;
    const page = await ctx.newPage();
    page.on('pageerror', e => log('pageerror',String(e.message).slice(0,1024)));
    page.on('console', e => { if (['warning','error'].includes(e.type())) log(e.type(),e.text().slice(0,1024)); });
    await page.clock.setFixedTime(new Date(DATE));
    const response = await page.goto(origin + '/index.html' + fragment(id.cell),{waitUntil:'domcontentloaded',timeout:35000});
    if (!response?.ok()) throw new Error('Navigation did not return the candidate entry');
    // Wait for a product readback independently of the weather assertions. An incorrect settled weather observation must terminate as FAIL.
    await page.waitForFunction(() => typeof window.qaState === 'function',null,{timeout:20000});
    await new Promise(resolve => setTimeout(resolve,3000));
    const observation = await page.evaluate(observationInPage);
    log('observation',observation);
    let card = false;
    try { await page.screenshot({path:path.join(dir,'card.png'),timeout:8000}); card = true; }
    catch (e) { log('optional-card-unavailable',e.message); }
    captured = {binding:id,browserVersion:isolated.browser.version(),observation,files:{},card};
  } finally {
    try { if (tracing) await context.tracing.stop({path:path.join(dir,'trace.zip')}); }
    finally {
      try { if (context) await context.close(); }
      finally {
        try { if (isolated) { await isolated.close(); await isolated.settle(); } }
        finally { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); }
      }
    }
    if (isolated) log('network',{ledger:isolated.ledger, verdict:isolated.verdict(),served});
  }
  captured.isolation = isolated.verdict();
  captured.requests = isolated.ledger.requests;
  captured.served = served;
  for (const name of [...ARTIFACTS,...(captured.card ? ['card.png'] : [])]) captured.files[name] = fileHash(path.join(dir,name));
  // An interruption can leave only the worker's terminal record for a later coordinator.
  // Seal the exact checked subject before making that record eligible for recovery.
  verifyCaptureSource(id.subject);
  fs.writeFileSync(path.join(dir,'capture.tmp'),JSON.stringify(captured,null,2),{flag:'wx'});
  fs.renameSync(path.join(dir,'capture.tmp'),path.join(dir,'capture.json'));
}

function verifyCaptureSource(expected) {
  if (!isDeepStrictEqual(source(expected.commit),expected)) throw new Error('Source changed during capture');
}

// The worker publishes capture.json atomically after trace and isolation closure. Process
// termination is separate evidence. Both the first report and resume apply this same rule.
function reconcileCapture(id, dir, pending = null) {
  const terminal = path.join(dir,'interruption.json');
  let interruption;
  if (fs.existsSync(terminal)) {
    const record = JSON.parse(fs.readFileSync(terminal,'utf8'));
    if (!isDeepStrictEqual(record.binding,id) || typeof record.reason !== 'string' || !record.reason)
      throw new Error('Worker interruption binding mismatch');
    interruption = record.reason;
    pending = notRun(interruption);
  }
  const file = path.join(dir,'capture.json');
  if (pending && !fs.existsSync(file)) return pending;
  try {
    const capture = JSON.parse(fs.readFileSync(file,'utf8'));
    const checked = {...assess(id,capture,dir),attempt:id.attempt,browserVersion:capture.browserVersion};
    if (pending && checked.status === 'PASS') return pending;
    return interruption ? {...checked,interruption} : checked;
  } catch (error) {
    if (!interruption) throw error;
    return notRun(interruption + ' (capture rejected: ' + error.message + ')');
  }
}
function runCell(cell, subject, pw, out, runId, launch = spawnSync) {
  const dir = path.join(out,cell);
  fs.mkdirSync(dir);
  const id = {schema:1,attempt:randomUUID(),runId,subject,cell,playwright:pw.version};
  fs.writeFileSync(path.join(dir,'input.json'),JSON.stringify(id,null,2),{flag:'wx'});
  const processResult = launch(process.execPath,[__filename,'--worker',dir,pw.dir],{
    timeout:BUDGET_MS,killSignal:'SIGKILL',stdio:['ignore','pipe','pipe'],encoding:'utf8',maxBuffer:64000
  });
  if (processResult.error || processResult.status !== 0) {
    const reason = processResult.error?.code === 'ETIMEDOUT' ? 'cell exceeded 120 second wall deadline'
      : processResult.error?.message || processResult.stderr?.trim() || 'worker interrupted';
    fs.writeFileSync(path.join(dir,'interruption.tmp'),JSON.stringify({binding:id,reason}),{flag:'wx'});
    fs.renameSync(path.join(dir,'interruption.tmp'),path.join(dir,'interruption.json'));
  }
  const captureFile = path.join(dir,'capture.json');
  if (fs.existsSync(captureFile)) {
    try { verifyCaptureSource(subject); }
    catch (error) {
      // Retain the evidence with its failed source check. A later clean checkout cannot
      // turn this rejected attempt into a terminal product observation during resume.
      fs.renameSync(captureFile,path.join(dir,'source-rejected-capture.json'));
      return notRun('Post-capture source check failed: ' + error.message);
    }
  }
  return reconcileCapture(id,dir);
}
function writeReport(out, report) {
  const temp = path.join(out,'report.' + randomUUID() + '.tmp');
  fs.writeFileSync(temp,JSON.stringify(report,null,2) + '\n',{flag:'wx'});
  fs.renameSync(temp,path.join(out,'report.json'));
}
function freshDirectory(out) {
  // An existing directory could contain a valid-looking result from a different attempt.
  fs.mkdirSync(path.dirname(out),{recursive:true});
  fs.mkdirSync(out);
}
function readPrior(dir, subject, host, cell) {
  const prior = JSON.parse(fs.readFileSync(path.join(dir,'report.json'),'utf8'));
  const legalPlans = [plan(true),plan(false),...plan(true).map(c => [c])];
  if (prior.schema !== 1 || !isDeepStrictEqual(prior.subject,subject) || !isDeepStrictEqual(prior.host,host) ||
      typeof prior.runId !== 'string' || !legalPlans.some(cells => isDeepStrictEqual(cells,prior.cells)) ||
      !isDeepStrictEqual(Object.keys(prior.results),prior.cells)) throw new Error('Prior campaign binding mismatch');
  const results = {};
  for (const id of prior.cells) {
    const row = prior.results[id], cellDir = path.join(dir,id);
    if (!['PASS','FAIL','NOT RUN'].includes(row.status)) throw new Error('Invalid prior cell status');
    if (row.status === 'NOT RUN' && !fs.existsSync(path.join(cellDir,'capture.json'))) {
      results[id] = row;
      continue;
    }
    const binding = JSON.parse(fs.readFileSync(path.join(cellDir,'input.json'),'utf8'));
    if (!isDeepStrictEqual(binding.subject,subject) || binding.schema !== 1 || binding.runId !== prior.runId ||
        binding.cell !== id || binding.playwright !== host.playwright || (row.status !== 'NOT RUN' && binding.attempt !== row.attempt))
      throw new Error('Prior cell binding mismatch: ' + id);
    const pending = row.status === 'NOT RUN' ? row : null;
    const checked = reconcileCapture(binding,cellDir,pending);
    if (!pending && !isDeepStrictEqual(checked,row)) throw new Error('Prior cell verdict mismatch: ' + id);
    results[id] = checked;
  }
  if (results[cell]?.status !== 'NOT RUN') throw new Error('Resume requires a NOT RUN cell from the prior plan');
  return {prior,results};
}
function campaign() {
  const {values:v} = parseArgs({options:{
    commit:{type:'string'},playwright:{type:'string'},out:{type:'string'},cell:{type:'string'},resume:{type:'string'},diagnose:{type:'boolean'}
  }});
  if (!v.commit || !v.playwright || !v.out) throw new Error('Required: --commit FULL_SHA --playwright PACKAGE_DIR --out NEW_DIR');
  const subject = source(v.commit), cells = plan(v.diagnose,v.cell);
  const dir = fs.realpathSync(v.playwright);
  const pkg = JSON.parse(fs.readFileSync(path.join(dir,'package.json'),'utf8'));
  if (pkg.name !== 'playwright' || !pkg.version) throw new Error('Expected the installed playwright package directory');
  const pw = {dir,version:pkg.version}, out = path.resolve(v.out);
  const host = {platform:process.platform,release:os.release(),arch:process.arch,node:process.version,playwright:pw.version};
  if (v.resume && !v.cell) throw new Error('--resume PRIOR_DIR requires --cell');
  const saved = v.resume ? readPrior(path.resolve(v.resume),subject,host,v.cell) : null;
  const runId = saved?.prior.runId || randomUUID(), allCells = saved?.prior.cells || cells;
  // Keep each prior attempt intact. Each successful resume produces a self-contained new directory.
  freshDirectory(out);
  if (saved) {
    for (const id of allCells) {
      if (saved.results[id].status !== 'NOT RUN') fs.cpSync(path.join(v.resume,id),path.join(out,id),{recursive:true});
    }
  }
  const report = {schema:1,runId,subject,started:new Date().toISOString(),host,cells:allCells,resumedFrom:saved ? {started:saved.prior.started,reportSha256:fileHash(path.join(v.resume,'report.json')),cell:v.cell,previous:saved.results[v.cell]} : null,rows:{C04:'separate offline docs-contract',C05:'separate policy mutant',
      C06:'G-12(b) wet cells in all three engines',C07:'conditional on confirmed wet mismatch'},fixture:{date:DATE,timezone:TZ,
      viewport:[325,530],dpr:1,reducedMotion:'reduce',wet:fragment('chromium-wet'),dry:fragment('chromium-dry')},cellBudgetMs:BUDGET_MS};
  const publish = results => {
    report.results = {...saved?.results,...results};
    report.C06 = aggregate(Object.fromEntries(Object.entries(report.results).filter(([c]) => c.endsWith('-wet'))));
    writeReport(out,report);
  };
  const results = executePlan(cells,v.diagnose,cell => runCell(cell,subject,pw,out,runId),publish);
  report.finished = new Date().toISOString();
  publish(results);
  console.log(JSON.stringify(report,null,2));
  return Object.values(report.results).every(row => row.status === 'PASS') ? 0 : 1;
}
if (require.main === module) {
  if (process.argv[2] === '--worker') {
    worker(process.argv[3],process.argv[4]).catch(e => { console.error(e.message); process.exit(2); });
  } else {
    try { process.exitCode = campaign(); }
    catch (e) { console.error(e.message); process.exitCode = 2; }
  }
}
module.exports = {ARTIFACTS,assess,checkObservation,executePlan,fileHash,fragment,freshDirectory,plan,prayerFixture,aggregate,readPrior,runCell,serve};
