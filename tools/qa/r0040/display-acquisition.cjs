'use strict';
const {stopOwnedProcess}=require('./owned-process-stop.cjs');
// External recorder only. This module never obtains product pixels through CDP.
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const {spawn} = require('node:child_process');
const {performance} = require('node:perf_hooks');

const PYTHON_TOOL = path.join(__dirname,'verify-native-media.py');
const MAX_OUTPUT = 16*1024*1024;

class CaptureError extends Error {
  constructor(code,message,details={}) { super(message); this.name='CaptureError'; this.code=code; Object.assign(this,details); }
}
const demand = (condition,code,message) => { if (!condition) throw new CaptureError(code,message); };
const digest = bytes => crypto.createHash('sha256').update(bytes).digest('hex');
async function fileDigest(file) {
  const hash = crypto.createHash('sha256');
  for await (const bytes of fs.createReadStream(file)) hash.update(bytes);
  return hash.digest('hex');
}
async function writeNew(file,value) {
  const handle=await fsp.open(file,'wx');
  try { await handle.writeFile(JSON.stringify(value,null,2)+'\n'); await handle.sync(); }
  finally { await handle.close(); }
}
function boundedInteger(value,name,min=1,max=600000) {
  demand(Number.isSafeInteger(value)&&value>=min&&value<=max,'OPTIONS',`${name} must be an integer in ${min}..${max}`);
  return value;
}
function frameRate(value=60) {
  const literal=String(value);
  demand(/^(?:\d+(?:\.\d+)?|\d+\/\d+)$/.test(literal),'FRAME_RATE','fps must be an explicit positive number or rational');
  const [top,bottom='1']=literal.split('/');
  const rate=Number(top)/Number(bottom);
  demand(Number.isFinite(rate)&&rate>=60&&rate<=1000,'FRAME_RATE','requested capture must be >=60.000 and <=1000 FPS');
  return literal;
}
function captureOptions(options) {
  demand(options&&typeof options==='object','OPTIONS','capture options are required');
  demand(typeof options.output==='string'&&path.isAbsolute(options.output),'OPTIONS','output must name a fresh absolute capture directory');
  const timeoutMs=boundedInteger(options.timeoutMs??30000,'timeoutMs');
  const startupTimeoutMs=boundedInteger(options.startupTimeoutMs??Math.min(10000,timeoutMs),'startupTimeoutMs');
  demand(startupTimeoutMs<=timeoutMs,'OPTIONS','startup deadline must not exceed the original capture deadline');
  return {...options,output:path.resolve(options.output),fps:frameRate(options.fps),timeoutMs,startupTimeoutMs,
    stopTimeoutMs:boundedInteger(options.stopTimeoutMs??5000,'stopTimeoutMs'),
    toolTimeoutMs:boundedInteger(options.toolTimeoutMs??30000,'toolTimeoutMs'),
    ffmpeg:options.ffmpeg??'ffmpeg',ffprobe:options.ffprobe??'ffprobe',python:options.python??'python'};
}

function buildDisplayCommand(input,platform=process.platform) {
  const options=captureOptions(input), rect=options.desktopRect, calibration=options.calibration;
  demand(rect&&['x','y','width','height'].every(key=>Number.isSafeInteger(rect[key]))
    &&rect.width>0&&rect.height>0&&rect.width*rect.height<=16777216,'CALIBRATION',
    'a measured physical desktop rectangle with integral coordinates is required');
  demand(calibration&&['operator-measured','native-window-query'].includes(calibration.kind)
    &&calibration.coordinateSpace==='physical-desktop'&&calibration.dpr===1,'CALIBRATION',
    'record actual window/desktop calibration at native DPR1; there is no guessed rectangle');
  const device=platform==='win32'?'gdigrab':platform==='linux'?'x11grab':null;
  demand(device,'PLATFORM','external acquisition is implemented for Windows GDI and Linux X11 only');
  const args=['-hide_banner','-loglevel','error','-n','-progress','pipe:1','-stats_period','0.05',
    '-f',device,'-draw_mouse','0','-framerate',options.fps,'-video_size',`${rect.width}x${rect.height}`];
  if(device==='gdigrab') args.push('-show_region','0','-offset_x',String(rect.x),'-offset_y',String(rect.y),'-i','desktop');
  else {
    const display=options.display??process.env.DISPLAY;
    demand(typeof display==='string'&&/^:[0-9]+(?:\.[0-9]+)?$/.test(display),'DISPLAY',
      'an explicit local X11 DISPLAY is required');
    args.push('-grab_x',String(rect.x),'-grab_y',String(rect.y),'-i',display);
  }
  args.push('-map','0:v:0','-an','-c:v','ffv1','-level','3','-pix_fmt','bgr0',
    '-fps_mode','passthrough','-enc_time_base','demux','-copyts','-avoid_negative_ts','disabled',
    '-threads','1','-f','nut',path.join(options.output,'window.nut'));
  return {command:options.ffmpeg,args,method:`ffmpeg-${device}`};
}

function runBoundedProcess({command,args=[],timeoutMs=30000,stderrPath,maxOutputBytes=MAX_OUTPUT}) {
  // A verifier contains several separately bounded decoder/probe processes.
  // Its outer deadline includes those finite stages without shortening a valid
  // caller-supplied per-tool deadline. Recording itself remains <=600000 ms.
  boundedInteger(timeoutMs,'timeoutMs',1,4201000);
  boundedInteger(maxOutputBytes,'maxOutputBytes',1,MAX_OUTPUT);
  demand(typeof command==='string'&&command.length>0&&Array.isArray(args)&&args.every(a=>typeof a==='string'),
    'OPTIONS','a program and string argument array are required');
  return new Promise((resolve,reject)=>{
    let output=[],errors=[],outBytes=0,errBytes=0,failure=null;
    let descriptor;
    try { if(stderrPath) descriptor=fs.openSync(stderrPath,'wx'); }
    catch(error) { reject(new CaptureError('OUTPUT_EXISTS',error.message)); return; }
    const child=spawn(command,args,{stdio:['ignore','pipe','pipe'],windowsHide:true,shell:false});
    const stop=(error)=>{ if(!failure) failure=error; stopOwnedProcess(child,error.code); };
    const timer=setTimeout(()=>stop(new CaptureError('PROCESS_TIMEOUT','process exceeded its fixed deadline')),timeoutMs);
    child.on('error',error=>{ failure??=new CaptureError('PROCESS_START',error.message); });
    child.stdout.on('data',chunk=>{
      outBytes+=chunk.length;
      if(outBytes<=maxOutputBytes) output.push(chunk);
      else stop(new CaptureError('PROCESS_OUTPUT','stdout exceeded the instrument bound'));
    });
    child.stderr.on('data',chunk=>{
      errBytes+=chunk.length;
      if(errBytes<=maxOutputBytes) {
        errors.push(chunk);
        if(descriptor!==undefined) fs.writeSync(descriptor,chunk);
      } else stop(new CaptureError('PROCESS_OUTPUT','stderr exceeded the instrument bound'));
    });
    child.on('close',(exitCode,signal)=>{
      clearTimeout(timer);
      if(descriptor!==undefined) fs.closeSync(descriptor);
      const details={exitCode,signal,stdout:Buffer.concat(output).toString('utf8'),stderr:Buffer.concat(errors).toString('utf8')};
      if(!failure&&exitCode!==0) failure=new CaptureError('PROCESS_EXIT',`process exited ${exitCode} (${signal??'no signal'})`);
      if(failure) { Object.assign(failure,details); reject(failure); }
      else resolve(details);
    });
  });
}

async function pythonResult(action,folder,trustName,trust,options) {
  const args=[PYTHON_TOOL,action,folder,trustName,trust,'--ffmpeg',options.ffmpeg??'ffmpeg',
    '--ffprobe',options.ffprobe??'ffprobe','--timeout-ms',String(options.toolTimeoutMs??30000)];
  let completed;
  try {
    completed=await runBoundedProcess({command:options.python??'python',args,
      timeoutMs:(options.toolTimeoutMs??30000)*6+1000});
  } catch(error) {
    let verdict;
    try { verdict=JSON.parse(error.stdout); } catch {}
    if(verdict?.error?.code) throw new CaptureError(verdict.error.code,verdict.error.message,{verification:verdict});
    throw error;
  }
  let value;
  try { value=JSON.parse(completed.stdout); }
  catch { throw new CaptureError('PROCESS_OUTPUT','media reader did not return one JSON verdict'); }
  demand(value&&typeof value==='object','PROCESS_OUTPUT','media reader returned an invalid verdict');
  return value;
}

async function verifyLosslessCapture(options) {
  demand(options&&typeof options.folder==='string','OPTIONS','capture folder is required');
  demand(typeof options.expectedManifestSha256==='string'&&/^[a-fA-F0-9]{64}$/.test(options.expectedManifestSha256),
    'MISSING_TRUST','an independently retained expectedManifestSha256 is required');
  return pythonResult('verify',path.resolve(options.folder),'--manifest-sha256',options.expectedManifestSha256,options);
}

async function compareVerifiedPixelPairs(options) {
  demand(options&&typeof options.folder==='string','OPTIONS','capture folder is required');
  demand(typeof options.expectedManifestSha256==='string'&&/^[a-fA-F0-9]{64}$/.test(options.expectedManifestSha256),
    'MISSING_TRUST','an independently retained expectedManifestSha256 is required');
  demand(options.request&&typeof options.request==='object','PAIR_INPUT','the explicit paired-frame request is required');
  const literal=JSON.stringify(options.request);
  demand(Buffer.byteLength(literal)<=65536,'PAIR_INPUT','pair request exceeds 64 KiB');
  // File transport avoids the Windows command-line length limit. The temporary
  // file belongs only to this invocation; no capture member is rewritten.
  const scratch=await fsp.mkdtemp(path.join(os.tmpdir(),'r0040-pair-request-'));
  try {
    const requestFile=path.join(scratch,'request.json');
    await fsp.writeFile(requestFile,literal,{flag:'wx'});
    const args=[path.join(__dirname,'paired-pixels.py'),path.resolve(options.folder),
      '--manifest-sha256',options.expectedManifestSha256,'--request-file',requestFile,
      '--ffmpeg',options.ffmpeg??'ffmpeg','--ffprobe',options.ffprobe??'ffprobe',
      '--timeout-ms',String(options.toolTimeoutMs??30000)];
    let completed;
    try { completed=await runBoundedProcess({command:options.python??'python',args,
      timeoutMs:(options.toolTimeoutMs??30000)*7+1000}); }
    catch(error) {
      let value;
      try { value=JSON.parse(error.stdout); } catch {}
      if(value?.verdict==='FAIL_PIXEL_ASSERTION'&&value.schema==='salah-r0040-paired-pixel-readback/1') return value;
      if(value?.error?.code) throw new CaptureError(value.error.code,value.error.message,{verification:value});
      throw error;
    }
    try { return JSON.parse(completed.stdout); }
    catch { throw new CaptureError('PROCESS_OUTPUT','paired reader did not return one JSON verdict'); }
  } finally {
    await fsp.rm(scratch,{recursive:true,force:true});
  }
}

async function launchCapture(options,command,scope,method) {
  try { await fsp.mkdir(options.output); }
  catch(error) { throw new CaptureError(error.code==='EEXIST'?'OUTPUT_EXISTS':'OUTPUT_DIRECTORY',error.message); }
  const output=options.output, events=path.join(output,'events.jsonl');
  const started=performance.now();
  const event=(type,detail={})=>fs.appendFileSync(events,JSON.stringify({type,hostMonotonicMs:performance.now(),...detail})+'\n');
  const commandReceipt={program:path.basename(command.command),args:command.args.map(arg=>
    arg===path.join(output,'window.nut')?'window.nut':arg===output?'CAPTURE_DIRECTORY':arg)};
  await writeNew(path.join(output,'attempt.json'),{schema:'salah-r0040-capture-attempt/1',evidenceScope:scope,
    startedAt:new Date().toISOString(),requestedFps:options.fps,timeoutMs:options.timeoutMs,
    startupTimeoutMs:options.startupTimeoutMs,command:commandReceipt,
    desktopRect:options.desktopRect??null,calibration:options.calibration??null,
    instrumentSha256:digest(fs.readFileSync(__filename))});
  let failure=null,requestedStop=false,sealed=false,stopPromise=null,readySeen=false;
  let readyResolve,readyReject,closedResolve;
  const ready=new Promise((resolve,reject)=>{readyResolve=resolve;readyReject=reject;});
  // An early recorder failure stays observable without becoming an unhandled
  // rejection before the caller has received the session object.
  ready.catch(()=>{});
  const closed=new Promise(resolve=>{closedResolve=resolve;});
  const stderr=fs.openSync(path.join(output,'recorder.stderr'),'wx');
  const progress=fs.openSync(path.join(output,'recorder.progress'),'wx');
  let stderrBytes=0,progressBytes=0,pending='';
  const child=spawn(command.command,command.args,{stdio:['pipe','pipe','pipe'],windowsHide:true,shell:false});
  child.stdin.on('error',()=>{});
  const fail=error=>{
    if(failure) return failure;
    failure=error instanceof CaptureError?error:new CaptureError('ACQUISITION',error.message??String(error));
    event('failure',{code:failure.code,message:failure.message});
    fs.writeFileSync(path.join(output,'failure.json'),JSON.stringify({schema:'salah-r0040-capture-failure/1',
      verdict:'FAIL',evidenceScope:scope,nativeQualified:false,humanQualified:false,
      error:{code:failure.code,message:failure.message}},null,2)+'\n',{flag:'wx'});
    readyReject(failure);
    return failure;
  };
  const abort=(code,message)=>{ fail(new CaptureError(code,message)); stopOwnedProcess(child,code); };
  const startupTimer=setTimeout(()=>abort('STARTUP_TIMEOUT','recorder did not deliver its first frame before the fixed startup deadline'),options.startupTimeoutMs);
  const captureTimer=setTimeout(()=>abort('PROCESS_TIMEOUT','recorder exceeded the original capture deadline'),options.timeoutMs);
  child.on('error',error=>fail(new CaptureError('PROCESS_START',error.message)));
  child.stderr.on('data',chunk=>{
    stderrBytes+=chunk.length;
    if(stderrBytes<=MAX_OUTPUT) fs.writeSync(stderr,chunk);
    else abort('PROCESS_OUTPUT','recorder stderr exceeded the instrument bound');
  });
  child.stdout.on('data',chunk=>{
    progressBytes+=chunk.length;
    if(progressBytes>MAX_OUTPUT) { abort('PROCESS_OUTPUT','recorder progress exceeded the instrument bound'); return; }
    fs.writeSync(progress,chunk);
    pending+=chunk.toString('utf8');
    const lines=pending.split(/\r?\n/); pending=lines.pop();
    for(const line of lines) if(/^frame=\s*[1-9]\d*\s*$/.test(line)&&!readySeen&&!failure) {
      readySeen=true; clearTimeout(startupTimer); event('first-recorder-frame');
      readyResolve({evidenceScope:scope,nativeQualified:false});
    }
  });
  child.on('close',(exitCode,signal)=>{
    clearTimeout(startupTimer); clearTimeout(captureTimer);
    fs.closeSync(stderr); fs.closeSync(progress);
    if(!failure) {
      if(!requestedStop) fail(new CaptureError('UNEXPECTED_EXIT',`recorder exited before requested stop (${exitCode}, ${signal??'no signal'})`));
      else if(exitCode!==0) fail(new CaptureError('PROCESS_EXIT',`recorder exited ${exitCode} (${signal??'no signal'})`,{exitCode,signal}));
    }
    event('recorder-closed',{exitCode,signal,elapsedMs:performance.now()-started});
    closedResolve({exitCode,signal,error:failure});
  });

  async function stop(payload={}) {
    if(stopPromise) return stopPromise;
    if(failure) throw failure;
    stopPromise=(async()=>{
      let stopTimer,logTimer;
      try {
        demand(payload&&typeof payload==='object','OPTIONS','stop requires the original frame log');
        demand(typeof payload.readDisplayCapture==='function'||payload.displayCapture,
          'FRAME_LOG','stop requires readDisplayCapture or a complete original displayCapture log');
        demand(Number.isFinite(payload.durationMs)&&payload.durationMs>=3000&&payload.durationMs<=600000,
          'COVERAGE','durationMs must preserve the complete measured interval');
        await ready;
        if(failure) throw failure;
        requestedStop=true; event('stop-requested');
        child.stdin.end('q\n');
        stopTimer=setTimeout(()=>abort('STOP_TIMEOUT','recorder did not stop within its fixed stop deadline'),options.stopTimeoutMs);
        const completion=await closed;
        clearTimeout(stopTimer);
        if(failure) throw failure;
        demand(completion.exitCode===0,'PROCESS_EXIT','the recorder did not complete successfully');
        const rawPath=path.join(output,'window.nut'), rawStat=await fsp.lstat(rawPath);
        demand(rawStat.isFile()&&!rawStat.isSymbolicLink()&&rawStat.size>0,'MISSING_MEMBER','completed capture has no original regular media file');
        const raw={file:'window.nut',sha256:await fileDigest(rawPath),bytes:rawStat.size};
        const rawSeal={schema:'salah-r0040-raw-seal/1',evidenceScope:scope,raw,
          acquisition:{method,status:'complete',exitCode:0,requestedFps:options.fps,
            startedAtMonotonicMs:started,closedAtMonotonicMs:performance.now(),
            command:commandReceipt,desktopRect:options.desktopRect??null,calibration:options.calibration??null}};
        await writeNew(path.join(output,'raw-seal.json'),rawSeal);
        const rawSealSha256=await fileDigest(path.join(output,'raw-seal.json'));
        event('raw-sealed',{rawSha256:raw.sha256,rawSealSha256});
        // Read after the recorder closes, while the marker remains painted. A
        // snapshot taken before stop can omit frames still draining to the file.
        const displayCapture=typeof payload.readDisplayCapture==='function'
          ?await Promise.race([
            Promise.resolve().then(()=>payload.readDisplayCapture()),
            new Promise((_,reject)=>{logTimer=setTimeout(()=>reject(new CaptureError('LOG_TIMEOUT',
              'original page-log read exceeded its fixed deadline')),options.toolTimeoutMs);})
          ]):payload.displayCapture;
        clearTimeout(logTimer);
        if(failure) throw failure;
        await writeNew(path.join(output,'result.json'),{schema:'salah-r0040-display-capture/1',
          evidenceScope:scope,captureContainer:'nut',durationMs:payload.durationMs,
          metadata:payload.metadata??{},displayCapture});
        const crop=await pythonResult('crop',output,'--raw-seal-sha256',rawSealSha256,options);
        if(failure) throw failure;
        const files={};
        for(const name of ['raw-seal.json','result.json','window.nut','card.nut']) {
          const file=path.join(output,name);
          files[name]={sha256:await fileDigest(file),bytes:(await fsp.stat(file)).size};
        }
        demand(files['window.nut'].sha256===raw.sha256,'RAW_SEAL_MISMATCH','raw bytes changed after acquisition');
        await writeNew(path.join(output,'manifest.json'),{schema:'salah-r0040-lossless-manifest/1',evidenceScope:scope,files});
        const manifestSha256=await fileDigest(path.join(output,'manifest.json'));
        sealed=true; event('manifest-sealed',{manifestSha256});
        return {verdict:'SEALED_UNVERIFIED',manifestSha256,rawSealSha256,cardCrop:crop.cardCrop,
          evidenceScope:scope,nativeQualified:false,humanQualified:false};
      } catch(error) {
        clearTimeout(stopTimer); clearTimeout(logTimer); fail(error); stopOwnedProcess(child,error.code); await closed; throw failure;
      }
    })();
    return stopPromise;
  }
  async function cancel(reason='operator cancellation') {
    demand(!sealed,'STATE','a completed sealed capture cannot be cancelled');
    if(!failure) abort('CANCELLED',String(reason));
    else stopOwnedProcess(child,'RECORDER_STOP_TIMEOUT');
    return closed;
  }
  event('recorder-started');
  return {ready,closed,stop,cancel,evidenceScope:scope};
}

async function startDisplayCapture(input) {
  const options=captureOptions(input), command=buildDisplayCommand(options);
  return launchCapture(options,command,'external-desktop-capture',command.method);
}

// A deliberately separate qualification route. Its scope is fixed here and
// cannot be supplied by the caller; these bytes can never be native evidence.
async function startSyntheticProcessControl(input) {
  const options=captureOptions(input);
  demand(typeof options.command==='string'&&options.command.length>0&&Array.isArray(options.args)
    &&options.args.every(arg=>typeof arg==='string'),'OPTIONS','a real synthetic producer process is required');
  return launchCapture(options,{command:options.command,args:options.args},'synthetic-control','synthetic-rgba-control');
}

module.exports={CaptureError,buildDisplayCommand,runBoundedProcess,startDisplayCapture,
  startSyntheticProcessControl,verifyLosslessCapture,compareVerifiedPixelPairs};
