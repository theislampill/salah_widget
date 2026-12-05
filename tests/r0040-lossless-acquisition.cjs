'use strict';
const {stopTest}=require('./r0040-stop-fixture.cjs');
// Real child processes and FFV1 bytes. No browser or physical display is used.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {test} = require('node:test');
const crypto = require('node:crypto');

const MODULE = path.resolve(__dirname, '../tools/qa/r0040/display-acquisition.cjs');
const PYTHON = process.env.PYTHON || 'python';
const calibration = {kind:'operator-measured', coordinateSpace:'physical-desktop', dpr:1};
const desktopRect = {x:-405,y:80,width:405,height:550};
function instrument() {
  let api;
  assert.doesNotThrow(() => { api = require(MODULE); }, 'the external acquisition instrument must be callable');
  return api;
}
function temporary(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(),'r0040-acquisition-'));
  t.after(() => fs.rmSync(directory,{recursive:true,force:true}));
  return directory;
}
const read = file => JSON.parse(fs.readFileSync(file,'utf8'));
const hash = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
const flag = (args,name) => args[args.indexOf(name)+1];

test('Windows acquisition explicitly captures a measured desktop region at >=60 without frame resampling', t => {
  const {buildDisplayCommand} = instrument();
  const output = path.join(temporary(t),'capture');
  const command = buildDisplayCommand({output,desktopRect,calibration,fps:60},'win32');
  assert.equal(command.method,'ffmpeg-gdigrab');
  assert.equal(flag(command.args,'-f'),'gdigrab');
  assert.equal(flag(command.args,'-i'),'desktop');
  assert.equal(flag(command.args,'-framerate'),'60');
  assert.equal(flag(command.args,'-offset_x'),'-405');
  assert.equal(flag(command.args,'-offset_y'),'80');
  assert.equal(flag(command.args,'-video_size'),'405x550');
  assert.equal(flag(command.args,'-fps_mode'),'passthrough');
  assert.equal(flag(command.args,'-enc_time_base'),'demux');
  assert.equal(flag(command.args,'-c:v'),'ffv1');
  assert.equal(flag(command.args,'-pix_fmt'),'bgr0');
  assert(command.args.includes('-copyts'));
  assert(!command.args.includes('-r') && !command.args.includes('-vf'));
});

test('a guessed rectangle, non-native DPR, and 59.94 FPS cannot start acquisition', t => {
  const {buildDisplayCommand} = instrument();
  const options = {output:path.join(temporary(t),'capture'),desktopRect,calibration,fps:60};
  assert.throws(()=>buildDisplayCommand({...options,desktopRect:undefined},'win32'),{code:'CALIBRATION'});
  assert.throws(()=>buildDisplayCommand({...options,calibration:undefined},'win32'),{code:'CALIBRATION'});
  assert.throws(()=>buildDisplayCommand({...options,calibration:{...calibration,dpr:2}},'win32'),{code:'CALIBRATION'});
  for (const fps of [59.94,'60000/1001',0,-60,NaN,Infinity]) {
    assert.throws(()=>buildDisplayCommand({...options,fps},'win32'),{code:'FRAME_RATE'});
  }
});

test('a real child failure and stderr are retained; zero exit is required', async t => {
  const {runBoundedProcess} = instrument();
  const file = path.join(temporary(t),'child.stderr');
  await assert.rejects(runBoundedProcess({command:process.execPath,
    args:['-e','process.stderr.write("independent failure");process.exit(7)'],stderrPath:file,timeoutMs:5000}),
    {code:'PROCESS_EXIT',exitCode:7});
  assert.match(fs.readFileSync(file,'utf8'),/independent failure/);
});

stopTest(test,()=>__filename,'process-deadline','a real hung process is killed at its fixed deadline', async () => {
  const {runBoundedProcess} = instrument();
  const begin = performance.now();
  await assert.rejects(runBoundedProcess({command:process.execPath,
    args:['-e','setInterval(()=>{},1000)'],timeoutMs:100}),{code:'PROCESS_TIMEOUT'});
  assert(performance.now()-begin<3000);
});

test('spawn failure is a structured refusal', async t => {
  const {startDisplayCapture} = instrument();
  const output = path.join(temporary(t),'missing');
  const session = await startDisplayCapture({output,desktopRect,calibration,fps:60,
    ffmpeg:path.join(output,'absent-ffmpeg'),display:':9876',timeoutMs:3000,startupTimeoutMs:1000});
  await assert.rejects(session.ready,{code:'PROCESS_START'});
  await session.closed;
  assert.equal(read(path.join(output,'failure.json')).error.code,'PROCESS_START');
  assert(!fs.existsSync(path.join(output,'manifest.json')));
});

stopTest(test,()=>__filename,'capture-cancel','cancellation retains partial original bytes and cannot mint a manifest', async t => {
  const {startSyntheticProcessControl} = instrument();
  const output = path.join(temporary(t),'cancelled');
  const script = 'require("fs").writeFileSync(process.argv[1],"partial-original");process.stdout.write("frame=1\\n");setInterval(()=>{},1000)';
  const session = await startSyntheticProcessControl({output,command:process.execPath,
    args:['-e',script,path.join(output,'window.nut')],fps:60,timeoutMs:5000,startupTimeoutMs:2000});
  await session.ready;
  await session.cancel('operator interruption control');
  assert.equal(fs.readFileSync(path.join(output,'window.nut'),'utf8'),'partial-original');
  assert.equal(read(path.join(output,'failure.json')).error.code,'CANCELLED');
  assert(!fs.existsSync(path.join(output,'manifest.json')));
  await assert.rejects(session.stop({}),{code:'CANCELLED'});
});

stopTest(test,()=>__filename,'capture-startup','startup timeout persists an attempted capture rather than a resumable pass', async t => {
  const {startSyntheticProcessControl} = instrument();
  const output = path.join(temporary(t),'startup-timeout');
  const session = await startSyntheticProcessControl({output,command:process.execPath,
    args:['-e','setInterval(()=>{},1000)'],fps:60,timeoutMs:2000,startupTimeoutMs:100});
  await assert.rejects(session.ready,{code:'STARTUP_TIMEOUT'});
  await session.closed;
  assert.equal(read(path.join(output,'failure.json')).error.code,'STARTUP_TIMEOUT');
  assert(!fs.existsSync(path.join(output,'manifest.json')));
});

test('an unsolicited zero exit is incomplete and cannot be sealed', async t => {
  const {startSyntheticProcessControl} = instrument();
  const output = path.join(temporary(t),'unexpected-exit');
  const session = await startSyntheticProcessControl({output,command:process.execPath,
    args:['-e','process.stdout.write("frame=1\\n");'],fps:60,timeoutMs:2000,startupTimeoutMs:1000});
  await session.closed;
  assert.equal(read(path.join(output,'failure.json')).error.code,'UNEXPECTED_EXIT');
  await assert.rejects(session.stop({}),{code:'UNEXPECTED_EXIT'});
});

test('a stalled post-stop page log has a fixed deadline and retains the original raw seal', {timeout:30000}, async t => {
  const {startSyntheticProcessControl} = instrument();
  const output=path.join(temporary(t),'log-timeout');
  const session=await startSyntheticProcessControl({output,command:PYTHON,
    args:[path.join(__dirname,'r0040-lossless-media.py'),'--raw-control',output],
    python:PYTHON,fps:60,timeoutMs:15000,startupTimeoutMs:10000,toolTimeoutMs:100});
  await session.ready;
  const observed=await Promise.race([
    session.stop({durationMs:3000,readDisplayCapture:()=>new Promise(()=>{})}).catch(error=>error),
    new Promise(resolve=>setTimeout(()=>resolve({code:'UNBOUNDED_PAGE_LOG'}),1000))
  ]);
  assert.equal(observed.code,'LOG_TIMEOUT');
  assert.equal(read(path.join(output,'failure.json')).error.code,'LOG_TIMEOUT');
  assert.equal(read(path.join(output,'raw-seal.json')).raw.sha256,hash(path.join(output,'window.nut')));
  assert(!fs.existsSync(path.join(output,'manifest.json')));
});

test('a real FFV1 control is sealed before conversion and joins the post-stop original log', {timeout:60000}, async t => {
  const {startSyntheticProcessControl,verifyLosslessCapture,compareVerifiedPixelPairs} = instrument();
  const output = path.join(temporary(t),'valid-control');
  const session = await startSyntheticProcessControl({output,command:PYTHON,
    args:[path.join(__dirname,'r0040-lossless-media.py'),'--raw-control',output],
    python:PYTHON,fps:60,timeoutMs:30000,startupTimeoutMs:15000,evidenceScope:'external-desktop-capture'});
  await session.ready;
  let callbackObservedClosed = false;
  const sealed = await session.stop({durationMs:3000,metadata:{test:'independent raw producer'},
    readDisplayCapture:async()=>{
      const acquired = read(path.join(output,'raw-seal.json'));
      callbackObservedClosed = acquired.acquisition.status==='complete';
      return {geometry:{card:[0,0,325,530],marker:[5,538,80,8],dpr:1,viewport:[405,550]},
        markerHistory:Array.from({length:182},(_,i)=>[i,i*1000/60,1700000000000+i*1000/60]),
        pageClock:{preRollMs:10,armedAt:0,targetStart:10,start:1000/60,deadline:1000/60+3000,end:181*1000/60}};
    }});
  assert(callbackObservedClosed);
  assert.equal(sealed.manifestSha256,hash(path.join(output,'manifest.json')));
  assert.equal(read(path.join(output,'raw-seal.json')).raw.sha256,hash(path.join(output,'window.nut')));
  const result = await verifyLosslessCapture({folder:output,expectedManifestSha256:sealed.manifestSha256,
    python:PYTHON,toolTimeoutMs:100000});
  assert.equal(result.verdict,'PASS_SYNTHETIC_CONTROL');
  assert.equal(result.frameCount,182);
  assert.equal(result.nativeQualified,false);
  assert.equal(result.humanQualified,false);
  assert.equal(result.evidenceScope,'synthetic-control');
  await assert.rejects(async()=>compareVerifiedPixelPairs({folder:output,expectedManifestSha256:sealed.manifestSha256,
    python:PYTHON,request:{schema:'salah-r0040-pixel-pairs/1',pageTimeOriginMs:1700000000000,expiryRafMs:100,
      pairs:[{id:'restoration-control',phase:'before-expiry',frames:{present:1,hidden:2,restored:3},
        pose:{method:'held-product-pose',verified:true,evidence:'independent control'}}]}}),{code:'PAIR_RESTORATION'});
  await assert.rejects(verifyLosslessCapture({folder:output,python:PYTHON}),{code:'MISSING_TRUST'});
  await assert.rejects(startSyntheticProcessControl({output,command:process.execPath,args:[],fps:60}),{code:'OUTPUT_EXISTS'});
});
