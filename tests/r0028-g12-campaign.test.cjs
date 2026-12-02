'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const driver = require('../tools/qa/r0028_g12b_native.cjs');

const subject = {commit: 'a'.repeat(40), tree: 'b'.repeat(40), entry: 'c'.repeat(40)};
function binding(cell) {
  return {schema: 1, attempt: randomUUID(), subject, cell, playwright: '1.60.0'};
}
function observed(cell) {
  return {
    source: 'sim (simulation)', lane: 'preview', modelCategory: 'thunder',
    rawCode: 95, precip: cell.endsWith('-wet') ? 5 : 0,
    display: cell.endsWith('-wet') ? 'thunder' : 'cloud', dataFx: cell.endsWith('-wet') ? 'thunder' : 'cloud',
    permission: cell.endsWith('-wet'), visualPermission: cell.endsWith('-wet'),
    hash: driver.fragment(cell), date: '2026-09-08T09:30:00.000Z', timezone: 'Asia/Riyadh',
    dpr: 1, width: 325, height: 530, reduced: true
  };
}
test('R28-G12 wet evidence checks source, thunder presentation and both lightning permissions independently', () => {
  const cell = 'chromium-wet', good = observed(cell);
  assert.deepEqual(driver.checkObservation(cell, good), []);
  for (const [field, value] of Object.entries({
    source: 'current (Open-Meteo model estimate)', lane: 'live', modelCategory: 'clear', display: 'cloud',
    dataFx: 'clear', permission: false, visualPermission: false, rawCode: 63, precip: 0
  })) {
    assert.ok(driver.checkObservation(cell, {...good, [field]: value}).includes(field), field);
  }
  const dry = observed('chromium-dry');
  assert.deepEqual(driver.checkObservation('chromium-dry', dry), []);
  for (const [field, value] of Object.entries({permission: true, visualPermission: true, dataFx: 'thunder', display: 'rain'})) {
    assert.ok(driver.checkObservation('chromium-dry', {...dry, [field]: value}).includes(field), field);
  }
});
test('R28-G12 fixture requires the specified origin, target, method, school and supported frozen day', () => {
  const href = 'https://api.aladhan.com/v1/timings/08-09-2026?method=4&school=0&longitude=39.61&latitude=24.47';
  assert.equal(driver.prayerFixture(new URL(href)).data.date.gregorian.day, 8);
  assert.equal(driver.prayerFixture(new URL(href.replace('08-09', '09-09'))).data.date.gregorian.day, 9);
  for (const bad of [href.replace('https:', 'http:'), href.replace('aladhan.com', 'aladhan.com.invalid'),
    href.replace('08-09', '28-09'), href.replace('method=4', 'method=2'), href + '&method=4', href.replace('39.61', '38.61')]) {
    assert.equal(driver.prayerFixture(new URL(bad)), null, bad);
  }
});
test('R28-G12 diagnosis attempts all six cells after both failure and timeout; ordinary run stops; a cell retries alone', () => {
  const visit = [];
  const run = cell => {
    visit.push(cell);
    if (cell === 'chromium-wet') return {status: 'FAIL'};
    if (cell === 'firefox-wet') throw Object.assign(new Error('bounded worker timeout'), {code: 'ETIMEDOUT'});
    return {status: 'PASS'};
  };
  const results = driver.executePlan(driver.plan(true), true, run);
  assert.deepEqual(visit, ['chromium-wet','chromium-dry','firefox-wet','firefox-dry','webkit-wet','webkit-dry']);
  assert.equal(results['firefox-wet'].status, 'NOT RUN');
  assert.match(results['firefox-wet'].reason, /timeout/i);
  assert.equal(results['webkit-dry'].status, 'PASS');
  visit.length = 0;
  const stopped = driver.executePlan(driver.plan(false), false, run);
  assert.deepEqual(visit, ['chromium-wet']);
  assert.equal(stopped['webkit-wet'].status, 'NOT RUN');
  assert.deepEqual(driver.plan(false, 'firefox-wet'), ['firefox-wet']);
});
test('R28-G12 refuses stale attempt, source, cell, viewport, clock, escaped request, missing fixture and damaged trace', t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'r28-g12-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const id = binding('chromium-wet');
  const fixture = 'https://api.aladhan.com/v1/timings/08-09-2026';
  const capture = {
    binding: id, browserVersion: '123', observation: observed(id.cell), isolation: {ok: true, allowedOffLoopback: 0},
    requests: [{action:'fulfill', url: fixture}], served: [{file:'index.html', complete: true, blob: subject.entry}],
    files: {}
  };
  for (const name of driver.ARTIFACTS) {
    fs.writeFileSync(path.join(dir, name), 'fresh-' + name);
    capture.files[name] = driver.fileHash(path.join(dir,name));
  }
  assert.equal(driver.assess(id, capture, dir).status, 'PASS');
  for (const altered of [{...id, attempt:randomUUID()}, {...id, cell:'firefox-wet'}, {...id, subject:{...subject, commit:'d'.repeat(40)}}]) {
    assert.throws(() => driver.assess(altered, capture, dir), /binding/i);
  }
  for (const change of [{dpr:2}, {width:1}, {date:'2026-09-09'}, {hash:driver.fragment('chromium-dry')}]) {
    assert.throws(() => driver.assess(id, {...capture, observation:{...capture.observation,...change}}, dir), /environment/i);
  }
  assert.throws(() => driver.assess(id, {...capture, requests:[]}, dir), /fixture/i);
  assert.throws(() => driver.assess(id, {...capture, isolation:{ok:true,allowedOffLoopback:1}}, dir), /isolation/i);
  assert.throws(() => driver.assess(id, {...capture, served:[{file:'index.html',complete:true,blob:'9'.repeat(40)}]}, dir), /entry/i);
  const mismatch = driver.assess(id, {...capture, observation:{...capture.observation, permission:false}}, dir);
  assert.equal(mismatch.status, 'FAIL');
  assert.equal(mismatch.C07, 'REFER R002F');
  fs.appendFileSync(path.join(dir,'trace.zip'),'stale');
  assert.throws(() => driver.assess(id, capture, dir), /trace.zip/);
});
test('R28-G12 resume checks the original captures and timings; a timeout never publishes PASS or replaces its attempt', t => {
  const base = fs.mkdtempSync(path.join(os.tmpdir(),'r28-resume-'));
  t.after(() => fs.rmSync(base,{recursive:true,force:true}));
  const out = path.join(base,'old'), host = {playwright:'1.60.0'}, runId = randomUUID();
  driver.freshDirectory(out);
  assert.throws(() => driver.freshDirectory(out), /EEXIST/);
  const pw = {dir:base,version:host.playwright}, cells = driver.plan(false);
  const results = driver.executePlan(cells,false,cell => driver.runCell(cell,subject,pw,out,runId,
    () => ({error:{code:'ETIMEDOUT'}})));
  assert.equal(results['chromium-wet'].status,'NOT RUN');
  assert.match(results['chromium-wet'].reason,/deadline/);
  const report = {schema:1,subject,host,runId,cells,results};
  fs.writeFileSync(path.join(out,'report.json'), JSON.stringify(report));
  assert.equal(driver.readPrior(out,subject,host,'chromium-wet').results['webkit-wet'].status,'NOT RUN');
  assert.throws(() => driver.readPrior(out,{...subject,tree:'9'.repeat(40)},host,'chromium-wet'),/binding/);
  assert.throws(() => driver.readPrior(out,subject,{playwright:'different'},'chromium-wet'),/binding/);
  // A summary with no terminal capture cannot turn an interrupted attempt into credited evidence.
  report.results['chromium-wet'].status = 'PASS';
  fs.writeFileSync(path.join(out,'report.json'), JSON.stringify(report));
  assert.throws(() => driver.readPrior(out,subject,host,'webkit-wet'));
  assert.equal(driver.aggregate({'webkit-wet':{status:'PASS'}}),'NOT RUN');
});
test('R28-G12 loopback server streams the pinned Git entry even when a newer working file is present', async t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'r28-entry-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  const git = (...args) => require('node:child_process').execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  git('init','-q');
  const file = path.join(root,'index.html');
  fs.writeFileSync(file,'candidate bytes');
  git('add','index.html');
  git('-c','user.name=G12','-c','user.email=fixture','-c','commit.gpgsign=false','commit','-qm','fixture');
  const commit = git('rev-parse','HEAD'), entry = git('rev-parse','HEAD:index.html');
  fs.writeFileSync(file,'wrong working bytes');
  const served = [], server = await driver.serve({commit},served,root);
  t.after(async () => { server.closeAllConnections(); await new Promise(resolve => server.close(resolve)); });
  const url = 'http://127.0.0.1:' + server.address().port;
  assert.equal(await (await fetch(url + '/index.html')).text(),'candidate bytes');
  assert.deepEqual(served,[{file:'index.html',blob:entry,complete:true}]);
  assert.equal((await fetch(url + '/wrong.html')).status,404);
});
test('R28-G12 resume retains the first product failure, including interruption after capture and before report update', t => {
  const out = fs.mkdtempSync(path.join(os.tmpdir(),'r28-fail-'));
  t.after(() => fs.rmSync(out,{recursive:true,force:true}));
  const cell = 'chromium-wet', dir = path.join(out,cell), host = {playwright:'1.60.0'};
  fs.mkdirSync(dir);
  const id = {...binding(cell),runId:randomUUID()};
  const capture = {binding:id,browserVersion:'123',observation:{...observed(cell),dataFx:'clear'},
    requests:[{action:'fulfill',url:'https://api.aladhan.com/v1/timings/08-09-2026'}],
    isolation:{ok:true,allowedOffLoopback:0},served:[{file:'index.html',complete:true,blob:subject.entry}],files:{}};
  for (const name of driver.ARTIFACTS) {
    fs.writeFileSync(path.join(dir,name),'evidence');
    capture.files[name] = driver.fileHash(path.join(dir,name));
  }
  fs.writeFileSync(path.join(dir,'input.json'),JSON.stringify(id));
  fs.writeFileSync(path.join(dir,'capture.json'),JSON.stringify(capture));
  const cells = driver.plan(false);
  const report = {schema:1,subject,host,runId:id.runId,cells,results:Object.fromEntries(cells.map(c => [c,{status:'NOT RUN',reason:'not started'}]))};
  const save = () => fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(report));
  save();
  const prior = driver.readPrior(out,subject,host,'firefox-wet').results;
  assert.equal(prior[cell].status,'FAIL');
  assert.equal(prior[cell].C07,'REFER R002F');
  assert.throws(() => driver.readPrior(out,subject,host,cell),/NOT RUN cell/);
  report.results[cell] = prior[cell];
  save();
  assert.deepEqual(driver.readPrior(out,subject,host,'webkit-wet').results[cell],prior[cell]);
  report.results[cell].status = 'PASS';
  save();
  assert.throws(() => driver.readPrior(out,subject,host,'webkit-wet'),/verdict mismatch/);
});
test('R28-G12 initial report reconciles worker interruption with the exact terminal capture and carries its verdict through resume', t => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(),'r28-initial-'));
  t.after(() => fs.rmSync(root,{recursive:true,force:true}));
  // Exercise the real post-capture Git identity check on a clean miniature candidate.
  const rel = 'tools/qa/r0028_g12b_native.cjs', installed = path.join(root,rel);
  fs.mkdirSync(path.dirname(installed),{recursive:true});
  fs.copyFileSync(require.resolve('../tools/qa/r0028_g12b_native.cjs'),installed);
  fs.writeFileSync(path.join(root,'index.html'),'candidate');
  const git = (...args) => require('node:child_process').execFileSync('git',args,{cwd:root,encoding:'utf8'}).trim();
  git('init','-q');
  git('add',rel,'index.html');
  git('-c','user.name=G12','-c','user.email=fixture','-c','commit.gpgsign=false','commit','-qm','candidate');
  const subject = {commit:git('rev-parse','HEAD'),tree:git('rev-parse','HEAD^{tree}'),entry:git('rev-parse','HEAD:index.html')};
  const candidate = require(installed), cells = candidate.plan(false), cell = cells[0], host = {playwright:'1.60.0'};
  function run(processResult, fixture) {
    const out = fs.mkdtempSync(path.join(root,'run-')), runId = randomUUID();
    const results = candidate.executePlan(cells,false,cellId => candidate.runCell(cellId,subject,{dir:root,version:host.playwright},out,runId,
      () => {
        const dir = path.join(out,cellId), binding = JSON.parse(fs.readFileSync(path.join(dir,'input.json'),'utf8'));
        if (fixture !== 'missing') {
          const capture = {binding,browserVersion:'123',observation:{...observed(cellId),dataFx:fixture === 'positive' ? 'thunder' : 'clear'},
            isolation:{ok:true,allowedOffLoopback:0},requests:[{action:'fulfill',url:'https://api.aladhan.com/v1/timings/08-09-2026'}],
            served:[{file:'index.html',complete:true,blob:subject.entry}],files:{}};
          for (const name of candidate.ARTIFACTS) {
            fs.writeFileSync(path.join(dir,name),'evidence');
            capture.files[name] = candidate.fileHash(path.join(dir,name));
          }
          if (fixture === 'stale') capture.binding = {...binding,attempt:randomUUID()};
          if (fixture === 'damaged') fs.appendFileSync(path.join(dir,'trace.zip'),'changed');
          fs.writeFileSync(path.join(dir,'capture.json'),JSON.stringify(capture));
        }
        if (fixture === 'source-drift') fs.writeFileSync(path.join(root,'index.html'),'changed during capture');
        return processResult;
      }), results => fs.writeFileSync(path.join(out,'report.json'),JSON.stringify({schema:1,subject,host,runId,cells,results})));
    if (fixture === 'source-drift') fs.writeFileSync(path.join(root,'index.html'),'candidate');
    return {out,results};
  }
  for (const [terminal,reason] of [
    [{error:{code:'ETIMEDOUT'}}, /deadline/],
    [{status:2,stderr:'worker aborted after capture'}, /worker aborted after capture/]
  ]) {
    const {out,results} = run(terminal,'contradiction');
    assert.equal(results[cell].status,'FAIL');
    assert.deepEqual(results[cell].failures,['dataFx']);
    assert.equal(results[cell].C07,'REFER R002F');
    assert.match(results[cell].interruption,reason);
    assert.equal(candidate.aggregate(results),'FAIL');
    assert.throws(() => candidate.readPrior(out,subject,host,cell),/NOT RUN cell/);
    const retained = candidate.readPrior(out,subject,host,'firefox-wet').results;
    assert.deepEqual(retained[cell],results[cell]);
    assert.equal(candidate.aggregate({...retained,'firefox-wet':{status:'PASS'}}),'FAIL');
    const changed = run(terminal,'source-drift');
    assert.equal(changed.results[cell].status,'NOT RUN');
    assert.equal(candidate.readPrior(changed.out,subject,host,cell).results[cell].status,'NOT RUN');
    for (const fixture of ['positive','missing','stale','damaged']) {
      const attempt = run(terminal,fixture), other = attempt.results;
      assert.equal(other[cell].status,'NOT RUN',fixture);
      assert.match(other[cell].reason,reason,fixture);
      assert.equal(other[cell].C07,undefined,fixture);
      assert.equal(candidate.aggregate(other),'NOT RUN',fixture);
      assert.equal(candidate.readPrior(attempt.out,subject,host,cell).results[cell].status,'NOT RUN',fixture);
    }
  }
});
