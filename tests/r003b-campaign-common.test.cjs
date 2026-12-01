'use strict';
// Synthetic orchestration controls only: these tests launch no browser and make no native acceptance claim.
// Each test exercises a production boundary that can otherwise hide a required failure.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const fsp = fs.promises;
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const vm = require('node:vm');
const { execFileSync, spawn } = require('node:child_process');
const { createRepository, makeTar, createFakePlaywright } = require('./r003b-campaign-fixture.cjs');
let api = {};
try { api = require('../tools/qa/r003b_campaign_common.cjs'); } catch (e) { if (e.code !== 'MODULE_NOT_FOUND') throw e; }
function required(name) { assert.equal(typeof api[name], 'function', name + ' must implement the campaign boundary'); return api[name]; }
const scratch = async t => { const d = await fsp.mkdtemp(path.join(os.tmpdir(), 'r003b-common-test-')); t.after(() => fsp.rm(d,{recursive:true,force:true})); return d; };
const row = (id, verdict, reason='synthetic control observation') => ({id,verdict,reason});
const cells = [
  {id:'chromium-control',engine:'chromium',dpr:1,rowIds:['R-1'],diagnostic:true,timeoutMs:500},
  {id:'firefox-control',engine:'firefox',dpr:1,rowIds:['R-1'],diagnostic:true,timeoutMs:500},
  {id:'webkit-control',engine:'webkit',dpr:1,rowIds:['R-1'],diagnostic:true,timeoutMs:500}
];

test('operator syntax preserves equal-form values and rejects unknown, duplicate or contradictory selection', () => {
  const parse = required('parseOptions');
  assert.deepEqual(parse(['--list']), {list:true});
  const o = parse(['--candidate=main^{commit}','--baseline','refs/heads/main','--out=C:\\captured evidence','--cell=firefox-control','--headed']);
  assert.equal(o.candidate,'main^{commit}'); assert.equal(o.baseline,'refs/heads/main'); assert.equal(o.out,'C:\\captured evidence'); assert.equal(o.cell,'firefox-control'); assert.equal(o.headed,true);
  assert.throws(()=>parse(['--cell']),/requires a value/);
  assert.throws(()=>parse(['--cell=a','--cell=b']),/duplicate/);
  assert.throws(()=>parse(['--unknown']),/unknown/);
  assert.throws(()=>parse(['--diagnose','--cell=a']),/cannot combine/);
  assert.throws(()=>parse(['--timeout-ms=NaN']),/positive/);
});

test('every engine and every declared row remains in the validated cell population', () => {
  const validate = required('validateCampaign');
  const c = {id:'synthetic',version:'1',requiredRows:['R-1']};
  assert.equal(validate(c,cells).cells.length,3);
  assert.throws(()=>validate(c,cells.slice(0,2)),/webkit/);
  assert.throws(()=>validate({...c,requiredRows:['R-1','R-2']},cells),/R-2/);
  assert.throws(()=>validate(c,[...cells,{...cells[0]}]),/duplicate/);
  assert.throws(()=>validate(c,cells.map(x=>({...x,diagnostic:false}))),/diagnostic/);
});

test('required cells cannot disappear behind another cell PASS or an empty collector result', () => {
  const normalize = required('normalizeResult'), aggregate = required('aggregateReport');
  const n = normalize(cells[0],{rows:[],measurements:{synthetic:true}});
  assert.equal(n.rows[0].verdict,'NOT RUN');
  const report = aggregate({cells,requiredRows:['R-1'],attempts:[{cellId:cells[0].id,rows:[row('R-1','PASS')]}]});
  assert.equal(report.rows[0].verdict,'NOT RUN'); assert.equal(report.cells.length,3);
  assert.equal(report.cells[1].verdict,'NOT RUN');
  const failed = aggregate({cells,requiredRows:['R-1'],attempts:[{cellId:cells[0].id,rows:[row('R-1','FAIL')]},{cellId:cells[0].id,rows:[row('R-1','PASS')]}]});
  assert.equal(failed.rows[0].verdict,'FAIL'); assert.equal(failed.cells[0].verdict,'FAIL');
  assert.equal(failed.cells[0].attemptCount,2);
  assert.throws(()=>normalize(cells[0],{rows:[row('R-9','PASS')]}),/unexpected row/);
  assert.throws(()=>normalize(cells[0],{rows:[row('R-1','PASS'),row('R-1','PASS')]}),/duplicate/);
});

test('immutable subject identity resolves valid git revision syntax and refuses mismatched trees', async t => {
  const d=await scratch(t), repo=createRepository(d); const resolve=required('resolveSubject');
  const id=await resolve(repo.root,repo.base+'^{commit}');
  assert.equal(id.commit,repo.base); assert.equal(id.tree,repo.baseTree);
  assert.throws(()=>execFileSync('git',['-C',repo.root,'rev-parse','no-such-revision'],{stdio:'pipe'}));
  await assert.rejects(resolve(repo.root,repo.base,{expectedTree:repo.candidateTree}),/tree identity/);
  await assert.rejects(resolve(repo.root,'--help'),/revision/);
});

test('archive uses exact committed runtime bytes, excludes docs, and cleanup never owns its parent', async t => {
  const d=await scratch(t), repo=createRepository(d), resolve=required('resolveSubject'), archive=required('archiveSubject');
  fs.writeFileSync(path.join(repo.root,'index.html'),'DIRTY WORKTREE');
  const subject=await archive(repo.root,await resolve(repo.root,repo.base),{parent:d});
  assert.equal(fs.readFileSync(path.join(subject.root,'index.html'),'utf8'),'<html>baseline runtime</html>');
  assert.equal(fs.existsSync(path.join(subject.root,'docs','history.bin')),false);
  assert.ok(subject.identity.selectedPaths.includes('index.html'));
  assert.match(subject.identity.runtimeDigest,/^[a-f0-9]{64}$/);
  const marker=path.join(d,'keep.txt');fs.writeFileSync(marker,'owner file');
  await subject.close();assert.equal(fs.existsSync(subject.root),false);assert.equal(fs.readFileSync(marker,'utf8'),'owner file');
});

test('archive extraction rejects traversal, symlinks and files outside the committed selection', async t => {
  const d=await scratch(t), extract=required('safeExtractTar');
  for(const [name,type,allowed] of [['../escape','0',['../escape']],['symlink','2',['symlink']],['extra.txt','0',['index.html']]]){
    const file=path.join(d,'bad.tar');fs.writeFileSync(file,makeTar([{name,type,data:'bad'}]));
    await assert.rejects(extract(file,path.join(d,'unpack'+Math.random()),allowed),/unsafe|unsupported|selected/);
  }
  assert.equal(fs.existsSync(path.join(d,'escape')),false);
});

test('loopback streams large entries and refuses traversal or symlink readback', async t => {
  const d=await scratch(t), serve=required('createLoopbackServer');
  fs.writeFileSync(path.join(d,'index.html'),Buffer.alloc(2*1024*1024,120));
  const server=await serve(d);t.after(()=>server.close());
  const response=await fetch(server.origin+'/index.html'); assert.equal(response.status,200);assert.equal((await response.arrayBuffer()).byteLength,2*1024*1024);
  const status=await new Promise((resolve,reject)=>http.get(server.origin+'/%2e%2e%2foutside',(res)=>{res.resume();resolve(res.statusCode);}).on('error',reject));
  assert.equal(status,403);
});

test('network policy admits only the exact fixture origin and never remote or lookalike origins', () => {
  const classify=required('classifyRequest'), origin='http://127.0.0.1:31001';
  for(const u of ['https://example.invalid/x',origin+'.attacker.invalid/x','http://127.0.0.1:31002/x','file:///index.html','ws://127.0.0.1:31001']) assert.equal(classify(u,origin).action,'abort',u);
  assert.equal(classify(origin+'/index.html',origin).action,'continue');
  assert.equal(classify('data:image/png;base64,eA==',origin).action,'continue');
});

test('fixture clock changes only Date and in-page provider replies use canonical prayer fields', async () => {
  const init=required('installFixture'); const originalPerformance={now:()=>42}; const originalRaf=()=>7;
  const ordinary=JSON.parse(fs.readFileSync(path.join(__dirname,'r0002-ordinary.json'),'utf8'));
  const requests=[];const sandbox={Date,Response,URL,Promise,JSON,Object,Reflect,Math,Number,String,Array,Intl,performance:originalPerformance,requestAnimationFrame:originalRaf,navigator:{geolocation:{}},fetch:async input=>{requests.push(String(input));throw new Error('network forbidden in synthetic fixture');}};
  sandbox.window=sandbox;sandbox.globalThis=sandbox;
  vm.runInNewContext('('+init.toString()+')('+JSON.stringify({ordinary,instant:'2026-09-07T19:15:00Z',timezone:'America/New_York',weather:{code:2,cloud:40,cloudHigh:40},clockMode:'fixed'})+')',sandbox);
  assert.equal(sandbox.Date.now(),1788808500000); // Independently calculated 2026-09-07 19:15 UTC.
  assert.equal(sandbox.performance,originalPerformance); assert.equal(sandbox.requestAnimationFrame,originalRaf);
  sandbox.__r003bFixtureClock.advance(1800000);assert.equal(sandbox.Date.now(),Date.parse('2026-09-07T19:45:00Z'));
  const prayer=await (await sandbox.fetch('https://api.aladhan.com/v1/timings/07-09-2026')).json();assert.equal(prayer.data.timings.Fajr,'05:00');assert.equal(prayer.data.meta.timezone,'America/New_York');
  const weather=await (await sandbox.fetch('https://api.open-meteo.com/v1/forecast')).json();assert.equal(weather.current.cloud_cover_high,40);assert.equal(weather.hourly.time.length,72);assert.equal(requests.length,0);
});

test('browser boundary installs routes and fixtures before navigation, blocks remote attempts and records zero allowed', async t => {
  const d=await scratch(t), create=required('createIsolatedSubject');
  fs.writeFileSync(path.join(d,'index.html'),'<html>synthetic route boundary</html>');
  const PW=createFakePlaywright();
  const subject=await create({PW,subject:{root:d,identity:{commit:'a'.repeat(40),tree:'b'.repeat(40)}},cell:cells[0],options:{headless:true},overrides:{host:false},ordinary:{timings:{Fajr:'05:00'},date:{gregorian:{}},meta:{timezone:'UTC'}}});
  await subject.page.requestSynthetic('https://provider.invalid/private');
  assert.equal(subject.network.externalAllowed,0);assert.equal(subject.network.blocked.length,1);assert.equal(subject.network.requests.find(x=>x.url.includes('provider.invalid')).action,'abort');
  await subject.close();assert.equal(PW.state.ordered.join(','),'launch,context,route,websocket,init,page,navigate,context-close,browser-close');
});

async function exerciseDriver(t, behavior='pass') {
  const d=await scratch(t), repo=createRepository(d);
  const driver=path.join(repo.root,'driver.cjs'), common=path.resolve(__dirname,'../tools/qa/r003b_campaign_common.cjs');
  fs.writeFileSync(driver,`'use strict';\nconst {runCampaign}=require(${JSON.stringify(common)});\nconst fs=require('node:fs'),path=require('node:path');\nconst cells=${JSON.stringify(cells.map(c=>({...c,timeoutMs:1500})))};\nconst campaign={id:'synthetic-controller-test',version:'1',requiredRows:['R-1'],driver:__filename,registrationFiles:['driver.cjs'],evidenceKind:'synthetic-unit-control'};\nrunCampaign({campaign,cells,argv:process.argv.slice(2),runCell:async({cell,options,writeJSON,outputDir})=>{\n const behavior=${JSON.stringify(behavior)};\n if(behavior==='timeout'&&cell.engine==='chromium'){setInterval(()=>{},1000);await new Promise(()=>{});}\n if(behavior==='crash'&&cell.engine==='chromium')process.exit(19);\n if(behavior==='fail'&&cell.engine==='chromium')return {rows:[{id:'R-1',verdict:'FAIL',reason:'seeded native-collector surrogate'}]};\n if(behavior==='missing-evidence')return {rows:[{id:'R-1',verdict:'PASS',reason:'bad collector references missing capture',evidence:['missing.png']}]};\n if(behavior==='resume-once'&&cell.engine==='chromium'&&!fs.existsSync(path.join(options.out,'permit.txt'))){setInterval(()=>{},1000);await new Promise(()=>{});}\n await writeJSON('synthetic.json',{synthetic:true});fs.writeFileSync(path.join(outputDir,'unlisted.raw'),'synthetic raw evidence');\n return {rows:[{id:'R-1',verdict:'PASS',reason:'synthetic orchestration observation; never native acceptance',evidence:['synthetic.json']}],measurements:{synthetic:true}};\n}}).then(result=>{process.exitCode=result.exitCode}).catch(e=>{console.error(e.message);process.exitCode=2});\n`);
  const out=path.join(d,'results');
  const args=[driver,'--repo',repo.root,'--baseline',repo.base,'--candidate',repo.candidate,'--out',out];
  const run=extra=>new Promise((resolve,reject)=>{const child=spawn(process.execPath,[...args,...extra],{stdio:['ignore','pipe','pipe']});let stdout='',stderr='';child.stdout.on('data',b=>stdout+=b);child.stderr.on('data',b=>stderr+=b);child.on('error',reject);child.on('close',(code,signal)=>resolve({code,signal,stdout,stderr,report:fs.existsSync(path.join(out,'report.json'))?JSON.parse(fs.readFileSync(path.join(out,'report.json'),'utf8')):null}));});
  return {d,repo,driver,out,args,run};
}

test('list requires no browser package and emits the complete exact cell population', async t => {
  required('runCampaign');const x=await exerciseDriver(t);const output=execFileSync(process.execPath,[x.driver,'--list'],{encoding:'utf8'});const list=JSON.parse(output);assert.equal(list.cells.length,3);assert.deepEqual(list.engines,['chromium','firefox','webkit']);
});

test('diagnose attempts every engine after an earlier failure and reports one consolidated result', async t => {
  required('runCampaign');const x=await exerciseDriver(t,'fail'),run=await x.run(['--diagnose']);
  assert.equal(run.code,1,run.stderr);assert.equal(run.report.attempts.length,3);assert.equal(run.report.rows[0].verdict,'FAIL');assert.deepEqual(run.report.cells.map(c=>c.verdict),['FAIL','PASS','PASS']);assert.equal(run.report.evidenceKind,'synthetic-unit-control');
});

test('exact-cell execution cannot promote an incomplete campaign to PASS', async t => {
  required('runCampaign');const x=await exerciseDriver(t),run=await x.run(['--cell=firefox-control']);
  assert.equal(run.code,2,run.stderr);assert.equal(run.report.attempts.length,1);assert.deepEqual(run.report.cells.map(c=>c.verdict),['NOT RUN','PASS','NOT RUN']);assert.equal(run.report.rows[0].verdict,'NOT RUN');
});

test('timeout, crash and missing captures are retained as unsuccessful attempts', async t => {
  required('runCampaign');for(const behavior of ['timeout','crash','missing-evidence']){const x=await exerciseDriver(t,behavior),run=await x.run(['--diagnose','--timeout-ms=700']);assert.notEqual(run.code,0,run.stderr);assert.equal(run.report.attempts.length,3);assert.equal(run.report.cells[0].verdict,'NOT RUN');assert.match(run.report.attempts[0].rows[0].reason,behavior==='timeout'?/timeout/i:behavior==='crash'?/crash|exit/i:/missing.*evidence|missing.*capture/i);}
});

test('resume preserves prior timeout attempts and rejects changed source or tree binding', async t => {
  required('runCampaign');const x=await exerciseDriver(t,'resume-once');const first=await x.run(['--diagnose','--timeout-ms=700']);assert.equal(first.report.cells[0].verdict,'NOT RUN');fs.writeFileSync(path.join(x.out,'permit.txt'),'synthetic test control');
  const resumed=await x.run(['--resume','--cell=chromium-control','--timeout-ms=1500']);assert.equal(resumed.code,0,resumed.stderr);assert.equal(resumed.report.attempts.length,4);assert.equal(resumed.report.attempts[0].rows[0].verdict,'NOT RUN');assert.equal(resumed.report.rows[0].verdict,'PASS');
  fs.appendFileSync(x.driver,'\n// harness has changed\n');const stale=await x.run(['--resume','--cell=chromium-control']);assert.notEqual(stale.code,0);assert.match(stale.stderr,/binding|stale|mismatch/i);assert.equal(stale.report.attempts.length,4);
});

test('interruption leaves an explicit unfinished attempt and all unstarted cells visible', async t => {
  required('runCampaign');const x=await exerciseDriver(t,'timeout');
  const run=await new Promise((resolve,reject)=>{const child=spawn(process.execPath,[...x.args,'--diagnose','--timeout-ms=10000'],{stdio:['ignore','pipe','pipe']});let stderr='';child.stderr.on('data',b=>stderr+=b);child.on('error',reject);const timer=setInterval(()=>{const file=path.join(x.out,'report.json');if(fs.existsSync(file)){const report=JSON.parse(fs.readFileSync(file,'utf8'));if(report.attempts.length){clearInterval(timer);child.kill('SIGINT');}}},25);child.on('close',code=>{clearInterval(timer);resolve({code,stderr});});});
  const report=JSON.parse(fs.readFileSync(path.join(x.out,'report.json'),'utf8'));assert.notEqual(run.code,0,run.stderr);assert.equal(report.attempts.length,1);assert.equal(report.attempts[0].status,'INTERRUPTED');assert.ok(report.cells.every(c=>c.verdict==='NOT RUN'));
});

test('lossless capture options accept Windows executable paths and refuse sub-30fps acquisition',()=>{
 const parse=required('parseOptions');const p=parse(['--capture-ffmpeg=C:\\Program Files\\ffmpeg.exe','--capture-ffprobe','C:\\Tools\\ffprobe.exe','--capture-fps=60']);assert.equal(p['capture-fps'],60);assert.equal(p['capture-ffmpeg'],'C:\\Program Files\\ffmpeg.exe');assert.throws(()=>parse(['--capture-fps=25']),/30/);
});

test('missing engine stays as a required NOT RUN cell after other synthetic engines complete',async t=>{
 required('runCampaign');const x=await exerciseDriver(t);const pw=path.join(x.repo.root,'synthetic-playwright.cjs');
 fs.writeFileSync(pw,`const {createFakePlaywright}=require(${JSON.stringify(path.join(__dirname,'r003b-campaign-fixture.cjs'))});module.exports=createFakePlaywright();delete module.exports.webkit;`);
 let code=fs.readFileSync(x.driver,'utf8').replace('cell,options,writeJSON','cell,options,writeJSON,openSubject').replace("const behavior=", "await openSubject('candidate',{host:false}); const behavior=");fs.writeFileSync(x.driver,code);
 const run=await x.run(['--diagnose','--playwright',pw]);assert.equal(run.code,2,run.stderr);assert.deepEqual(run.report.cells.map(c=>c.verdict),['PASS','PASS','NOT RUN']);assert.match(run.report.attempts[2].rows[0].reason,/engine unavailable.*webkit/);
});

test('campaign lifetime cuts off a live worker and preserves unstarted cells',async t=>{
 required('runCampaign');const x=await exerciseDriver(t,'timeout');const run=await x.run(['--diagnose','--timeout-ms=20000','--campaign-timeout-ms=1200']);assert.equal(run.code,2,run.stderr);assert.ok(run.report.attempts.length<=1);assert.ok(run.report.cells.every(c=>c.verdict==='NOT RUN'));assert.equal(run.report.runs[0].stopped,'campaign-timeout');
});

test('resume refuses changed product refs without altering preserved evidence',async t=>{
 required('runCampaign');const x=await exerciseDriver(t);const first=await x.run(['--diagnose']);assert.equal(first.code,0,first.stderr);x.args[x.args.indexOf('--candidate')+1]=x.repo.base;const stale=await x.run(['--resume','--cell=chromium-control']);assert.notEqual(stale.code,0);assert.match(stale.stderr,/binding mismatch/);assert.equal(stale.report.attempts.length,3);
});

test('seeded wrong-verdict and missing-required-cell controller defects are killed',()=>{
 const Module=require('node:module'),file=path.resolve(__dirname,'../tools/qa/r003b_campaign_common.cjs'),source=fs.readFileSync(file,'utf8');
 const load=text=>{const compiled=new Module(file,module);compiled.filename=file;compiled.paths=Module._nodeModulePaths(path.dirname(file));compiled._compile(text,file);return compiled.exports;};
 const assertVerdict=module=>{const report=module.aggregateReport({cells,requiredRows:['R-1'],attempts:[{cellId:cells[0].id,rows:[row('R-1','PASS')]}]});assert.equal(report.cells.length,3);assert.equal(report.rows[0].verdict,'NOT RUN');};
 assertVerdict(api);
 const allPass=source.replace("function combine(values) { return VERDICTS.find(v=>values.includes(v))||'NOT RUN'; }","function combine(values) { return 'PASS'; }");assert.notEqual(allPass,source);assert.throws(()=>assertVerdict(load(allPass)),assert.AssertionError);
 const omitted=source.replace('const cellResults=cells.map(cell=>{','const cellResults=cells.filter(cell=>attempts.some(a=>a.cellId===cell.id)).map(cell=>{');assert.notEqual(omitted,source);assert.throws(()=>assertVerdict(load(omitted)),assert.AssertionError);
});

test('host side panel records body and all optic centres on the same native frame clock',()=>{
 const init=required('hostPanelInit');let pending;const panel={textContent:''},optics={};for(const [i,name]of ['sunbody','sunhalo','sundogs','sunpillar','godray'].entries())optics['.'+name]={getBoundingClientRect:()=>({x:10+i,y:20+i,width:i?4:0,height:i?6:0})};
 const child={performance:{now:()=>1234.5},document:{querySelector:s=>optics[s]}};const context={document:{querySelector:s=>s==='iframe'?{contentWindow:child}:panel},requestAnimationFrame:f=>{pending=f;},JSON,window:null};context.window=context;vm.runInNewContext('('+init.toString()+')()',context);pending(2000);const sample=context.__r003bFrames[0];assert.equal(sample.nativeTime,1234.5);assert.equal(sample.hostTime,2000);assert.equal(sample.index,0);assert.equal(sample.body.x,10);assert.deepEqual(Object.keys(sample.optics),['sunhalo','sundogs','sunpillar','godray']);assert.equal(sample.optics.godray.y,27);assert.match(panel.textContent,/sunhalo/);
});

test('weather shorthand is Celsius and converts values when product requests Fahrenheit',async()=>{
 const init=required('installFixture'),ordinary=JSON.parse(fs.readFileSync(path.join(__dirname,'r0002-ordinary.json'),'utf8'));const context={Date,Response,URL,Promise,JSON,Object,Reflect,Math,Number,String,Array,Intl,performance:{now:()=>1},navigator:{},fetch:()=>{throw Error('unexpected network');}};context.window=context;context.globalThis=context;
 vm.runInNewContext('('+init.toString()+')('+JSON.stringify({ordinary,instant:'2026-09-07T19:15:00Z',timezone:'UTC',weather:{temperature:24,dewPoint:14}})+')',context);
 const result=await(await context.fetch('https://api.open-meteo.com/v1/forecast?temperature_unit=fahrenheit')).json();assert.equal(result.current.temperature_2m,75.2);assert.equal(result.current.dew_point_2m,57.2);assert.equal(result.hourly.temperature_2m[0],75.2);assert.equal(result.current_units.temperature_2m,'°F');
});

function combinedModule(){let combined={};try{combined=require('../tools/qa/r003b_combined_campaign.cjs');}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}assert.equal(typeof combined.makeCells,'function','combined driver must enumerate its required native cells');return combined;}

test('combined campaign retains every phase, forced optic/time and natural scene in every engine',()=>{
 const combined=combinedModule(),population=combined.makeCells();assert.equal(population.length,48);
 for(const engine of ['chromium','firefox','webkit']){const subset=population.filter(c=>c.engine===engine);assert.equal(subset.length,16);for(const phase of ['crescent','half','gibbous','full','new'])assert.ok(subset.some(c=>c.scene.moonPhase===phase&&c.rowIds.includes('S1-07')));for(const optic of ['halo','sundogs','pillar'])for(const time of ['05:50','12:30','18:55'])assert.ok(subset.some(c=>c.scene.optic===optic&&c.scene.time===time&&c.rowIds.includes('S2-08')));assert.ok(subset.some(c=>c.scene.id==='natural-cirrus'&&c.rowIds.includes('S1-07')&&c.rowIds.includes('S2-08')));assert.ok(subset.some(c=>c.scene.id==='crepuscular'&&c.rowIds.includes('S2-08')));assert.ok(subset.some(c=>c.diagnostic));}
 assert.ok(population.every(c=>c.dpr===1&&Number.isFinite(c.timeoutMs)));
});

test('combined subject scope refuses either single slice and a stale generated canvas rule',()=>{
 const combined=combinedModule();assert.equal(typeof combined.assertCombinedScope,'function');
 const s1='.real-sky-canvas{inset:-1px;width:calc(100% + 2px);height:calc(100% + 2px)}.real-sky-preview{inset:-1px;width:calc(100% + 2px);height:calc(100% + 2px)}';
 const native='<style>.c{transition:--sunvx 2.4s ease,--sunvy 2.4s ease}.atmo .sunbody{transition:transform 2.4s ease}.atmo .suncorner{transition:transform 2.4s ease}</style><script>c.style.setProperty("--sunlift",sunLift);c.style.setProperty("--sunx2",sunX2);c.style.setProperty("--sunvx",sunX2);c.style.setProperty("--sunvy",sunLift);</script>';
 assert.equal(combined.assertCombinedScope({builder:s1,generatedCSS:s1,native}).slices.join(','),'S1,S2');
 assert.throws(()=>combined.assertCombinedScope({builder:s1,generatedCSS:s1,native:native.replace('setProperty("--sunvy",sunLift)','setProperty("--sunvy",(sunLiftPx/530*100)+"%")')}),/S2/);
 assert.throws(()=>combined.assertCombinedScope({builder:s1.replaceAll('inset:-1px','inset:0'),generatedCSS:s1,native}),/S1/);
 assert.throws(()=>combined.assertCombinedScope({builder:s1,generatedCSS:s1.replaceAll('inset:-1px','inset:0'),native}),/generated/);
 assert.throws(()=>combined.assertCombinedScope({builder:s1,generatedCSS:s1,native:native.replaceAll('--sunvy 2.4s ease','--sunvy 1.1s linear')}),/S2/);
});

test('resume refuses missing retained artifacts and binds the host runtime environment',async t=>{
 required('runCampaign');const x=await exerciseDriver(t),first=await x.run(['--diagnose']);assert.equal(first.code,0,first.stderr);assert.equal(first.report.binding.environment.platform,process.platform);assert.equal(first.report.binding.environment.node,process.version);
 fs.unlinkSync(path.join(x.out,first.report.attempts[0].artifactDirectory,'unlisted.raw'));const resumed=await x.run(['--resume','--cell=firefox-control']);assert.notEqual(resumed.code,0);assert.match(resumed.stderr,/artifact.*missing|missing.*artifact/i);assert.equal(resumed.report.attempts.length,3);
});

test('unambiguous equals-form paths beginning with dashes remain valid operator input',()=>{
 const parse=required('parseOptions');assert.equal(parse(['--out=--evidence'])['out'],'--evidence');assert.throws(()=>parse(['--out','--evidence']),/requires a value/);
});

test('capture rates above240 are accepted when they meet the filed minimum30fps',()=>{
 const parse=required('parseOptions');assert.equal(parse(['--capture-fps=360'])['capture-fps'],360);
});
