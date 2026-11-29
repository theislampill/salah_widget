'use strict';
// Transport controls use actual capture/decoder code and synthetic PNGs.
// They do not launch a browser or qualify native/physical capture.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const {createRequire} = require('node:module');
const {deserialize} = require('node:v8');
const {capture, readMarker, hostClockSample, analyseCadence} = require('../tools/qa/r0040/capture.cjs');
const hash = b => crypto.createHash('sha256').update(b).digest('hex');
function chunk(type, data) {
  const body = Buffer.concat([Buffer.from(type),data]);
  let crc = 0xffffffff;
  for (const byte of body) {
    crc ^= byte;
    for (let k=0;k<8;k++) crc = (crc>>>1) ^ (crc&1 ? 0xedb88320 : 0);
  }
  const out = Buffer.alloc(data.length+12);
  out.writeUInt32BE(data.length);body.copy(out,4);out.writeUInt32BE((crc^0xffffffff)>>>0,out.length-4);
  return out;
}
function png(marker, alpha=255) {
  const width=392,height=530,stride=width*4+1,raw=Buffer.alloc(stride*height);
  for(let y=0;y<height;y++) {
    for(let x=0;x<width;x++) raw[y*stride+1+4*x+3]=255;
    if(y<4) for(let bit=0;bit<16;bit++) for(let x=327+bit*4;x<331+bit*4;x++) {
      const at=y*stride+1+4*x,v=(marker>>bit)&1 ? 255 : 0;
      raw[at]=raw[at+1]=raw[at+2]=v;raw[at+3]=alpha;
    }
  }
  const ihdr=Buffer.alloc(13);ihdr.writeUInt32BE(width);ihdr.writeUInt32BE(height,4);ihdr[8]=8;ihdr[9]=6;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),
    chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
function clockCheck(clock) {
  assert(Number.isFinite(clock.wallEpochMs));
  assert(Number.isFinite(clock.monotonicBeforeMs));
  assert(Number.isFinite(clock.monotonicAfterMs));
  assert(clock.monotonicAfterMs>=clock.monotonicBeforeMs);
}
function transport(samples,{screenshotError=false,pageReadError=false,pageReadMissing=false,ackError=false,pendingAck=false,lateFrame=false,malformedRows=false,pageObservation}={}) {
  const callbacks=new Map(),calls=[];
  const cdp={
    on:(name,fn)=>callbacks.set(name,fn),
    off:(name,fn)=>{assert.equal(callbacks.get(name),fn);callbacks.delete(name);},
    send:async (name,args)=>{calls.push({name,args});if(name==='Page.screencastFrameAck'){
      if(ackError)throw Error('ack control');if(pendingAck)return new Promise(()=>{});
    }},
    detach:async()=>{calls.push({name:'detach'});if(lateFrame)callbacks.get('Page.screencastFrame')?.({
      data:png(65535).toString('base64'),sessionId:999,metadata:{timestamp:1777778}
    });}
  };
  const rows=malformedRows ? [null] : [{frame:1,t:0,wall:1000,label:'dry',precip:'off',visible:false},
    {frame:2,t:15.625,wall:1016,label:'dry',precip:'off',visible:false}];
  let shot=0;
  const page={
    evaluate:async (fn,arg)=>{
      if(arg!==undefined)return;
      if(pageReadError)throw Error('page read control');
      if(pageReadMissing)return undefined;
      if(pageObservation!==undefined)return pageObservation;
      return {frames:rows,timeOrigin:0,claims:[],clockWindow:{start:0,deadline:30,end:31.25}};
    },
    waitForTimeout:async()=>{
      for(let i=0;i<samples.length;i++)callbacks.get('Page.screencastFrame')({
        data:samples[i].toString('base64'),sessionId:300+i,
        metadata:{timestamp:1777777+i/64,deviceWidth:392,deviceHeight:530,offsetTop:0,pageScaleFactor:1}
      });
      await Promise.resolve();
    },
    screenshot:async()=>{
      await new Promise(resolve=>setTimeout(resolve,25));
      if(screenshotError)throw Error('screenshot control');
      return samples[Math.min(shot++,samples.length-1)];
    }
  };
  return {native:{browser:{version:()=> 'synthetic-transport'}},
    run:{ctx:{newCDPSession:async()=>cdp},page,errors:[],state:{fixture:true}},calls};
}
async function collect(t,samples,engine='chromium',options={}) {
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'r0040-capture-clock-'));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  const mock=transport(samples,options);
  const result=await capture(mock.native,mock.run,engine,folder,30,true);
  return {folder,result,...mock};
}
test('capture records bracketed host clock reads without mapping them to application time',()=>{
  assert.equal(typeof hostClockSample,'function');
  const a=hostClockSample(),b=hostClockSample();
  clockCheck(a);clockCheck(b);assert(b.monotonicBeforeMs>=a.monotonicAfterMs);
});
test('strict shared PNG admission rejects a damaged CRC in an otherwise readable marker',()=>{
  const good=png(1),bad=Buffer.from(good);bad[29]^=1;
  assert.equal(readMarker(good),1);
  assert.throws(()=>readMarker(bad),/CRC/);
});
test('transparent timing markers cannot establish a frame identity',()=>{
  assert.throws(()=>readMarker(png(1,0)),/opaque/);
});
test('CDP collection retains pre-roll, complete stop and post-stop bytes in original order',async t=>{
  assert.equal(typeof capture,'function');
  const samples=[png(0),png(1),png(2),png(65535),png(65535)];
  const {folder,result,calls}=await collect(t,samples);
  assert.equal(result.rawFrames.length,samples.length);
  assert.deepEqual(result.images.map(x=>x.frame),[1,2]);
  for(let i=0;i<samples.length;i++){
    const raw=result.rawFrames[i];
    assert.equal(raw.ordinal,i);assert.equal(raw.sha256,hash(samples[i]));
    assert.deepEqual(fs.readFileSync(path.join(folder,raw.file)),samples[i]);
    assert.equal(raw.observation.kind,'cdp-receive');
    clockCheck(raw.observation.received);
    assert.equal(raw.observation.protocol.sessionId,300+i);
    assert.equal(raw.observation.protocol.metadata.timestamp,1777777+i/64);
  }
  assert.deepEqual(result.images.map(x=>x.rawOrdinal),[1,2]);
  assert.equal(calls.filter(x=>x.name==='Page.screencastFrameAck').length,5);
  assert.equal(calls.at(-1).name,'detach');
  assert.equal(result.nativeScoredPackEligible,false);
  assert.match(result.imageTimingScope,/not.*physical/i);
  assert.equal(result.cadence.eligible,true); // Synthetic matched 64Hz rows; still no native qualification.
});
test('duplicate image IDs remain duplicated and fail the unchanged cadence classifier',async t=>{
  const {result}=await collect(t,[png(1),png(1),png(2),png(65535)]);
  assert.deepEqual(result.images.map(x=>x.frame),[1,1,2]);
  assert.equal(result.cadence.duplicate,1);assert.equal(result.cadence.eligible,false);
  assert.equal(result.rawFrames.length,4);
});
test('decoder failure retains the failing original PNG and records a collection failure',async t=>{
  const bad=Buffer.from(png(1));bad[29]^=1;
  const {folder,result}=await collect(t,[bad,png(65535)]);
  assert.equal(result.rawFrames.length,2);
  assert.deepEqual(fs.readFileSync(path.join(folder,result.rawFrames[0].file)),bad);
  assert.match(result.rawFrames[0].decodeError,/CRC/);
  assert(result.collectionError);assert.equal(result.cadence.eligible,false);
});
test('page-clock read failure preserves already received media without inventing rows',async t=>{
  const {folder,result}=await collect(t,[png(1),png(65535)],'chromium',{pageReadError:true});
  assert.equal(result.rawFrames.length,2);assert.deepEqual(result.rows,[]);
  assert.match(result.collectionError,/page read control/);
  assert.deepEqual(fs.readFileSync(path.join(folder,result.rawFrames[0].file)),png(1));
  assert.equal(result.cadence.eligible,false);
});
test('screenshot observations retain host before and after reads for every acquired image',async t=>{
  const {result}=await collect(t,[png(1),png(2),png(65535)],'firefox');
  assert(result.rawFrames.length>1);
  for(const raw of result.rawFrames){
    assert.equal(raw.observation.kind,'screenshot-call');
    clockCheck(raw.observation.before);clockCheck(raw.observation.after);
    assert(raw.observation.after.monotonicBeforeMs>=raw.observation.before.monotonicAfterMs);
    assert.equal(raw.observation.protocol,null);
  }
  assert.equal(result.nativeScoredPackEligible,false);
});
test('a screenshot exception keeps its observed bracket and does not fabricate image bytes',async t=>{
  const {result}=await collect(t,[png(1)],'webkit',{screenshotError:true});
  assert.equal(result.rawFrames.length,0);assert.equal(result.acquisitionFailures.length,1);
  const failed=result.acquisitionFailures[0];assert.match(failed.error,/screenshot control/);
  clockCheck(failed.before);clockCheck(failed.after);
  assert.match(result.collectionError,/screenshot control/);assert.equal(result.cadence.eligible,false);
});
test('acknowledgement failure remains a collection failure even when all bytes arrive',async t=>{
  const {result}=await collect(t,[png(1),png(65535)],'chromium',{ackError:true});
  assert.equal(result.rawFrames.length,2);assert.match(result.collectionError,/ack control/);
});
test('missing page-clock state is recorded after preserving all original media',async t=>{
  const {result}=await collect(t,[png(1),png(65535)],'chromium',{pageReadMissing:true});
  assert.equal(result.rawFrames.length,2);assert.deepEqual(result.rows,[]);
  assert.match(result.collectionError,/missing or malformed/);assert.equal(result.cadence.eligible,false);
});
test('unresolved acknowledgements are not reported as successful collection',async t=>{
  const {result}=await collect(t,[png(1),png(65535)],'chromium',{pendingAck:true});
  assert.equal(result.rawFrames.length,2);assert.equal(result.acknowledgementsPending,2);
  assert.match(result.collectionError,/unresolved/);
});

test('a frame received while detach is pending is retained through the session-close boundary',async t=>{
  const {result,calls}=await collect(t,[png(1),png(65535)],'chromium',{lateFrame:true});
  assert.equal(result.rawFrames.length,3);
  assert.equal(result.rawFrames[2].observation.protocol.sessionId,999);
  assert.equal(result.rawFrames[2].sha256,hash(png(65535)));
  assert.equal(calls.filter(call=>call.name==='Page.screencastFrameAck').length,3);
});
test('malformed page rows preserve the original observation and all image metadata in an ineligible result',async t=>{
  const {result,folder}=await collect(t,[png(1),png(65535)],'chromium',{malformedRows:true});
  assert.equal(result.rawFrames.length,2);
  const saved=result.rejectedPageClockObservation;
  assert.equal(saved.encoding,'node:v8.serialize');
  const bytes=fs.readFileSync(path.join(folder,saved.file));
  assert.equal(hash(bytes),saved.sha256);
  assert.deepEqual(deserialize(bytes).frames,[null]);
  assert.deepEqual(result.rows,[]);
  assert.match(result.collectionError,/page clock/);
  assert.equal(result.cadence.eligible,false);
});

function observation() {
  return {frames:[
    {frame:1,t:0,wall:1000,label:'dry',precip:'off',visible:false},
    {frame:2,t:7.8125,wall:1008,label:'dry',precip:'off',visible:false},
    {frame:3,t:15.625,wall:1016,label:'dry',precip:'off',visible:false}
  ],claims:[
    {t:1,wall:1001,label:'dry',precip:'off'},
    {t:2,wall:1002,label:'dry',precip:'off'}
  ],timeOrigin:0,clockWindow:{start:0,deadline:30,end:31.25}};
}
function inheritSlot(rows,index) {
  const row=rows[index],prototype=Object.create(Array.prototype);
  delete rows[index];
  prototype[index]=row;
  Object.setPrototypeOf(rows,prototype);
}
function retainedMedia(folder,result,samples) {
  assert.equal(result.rawFrames.length,samples.length);
  assert.deepEqual(result.images.map(image=>image.frame),[1,2,3]);
  for(let i=0;i<samples.length;i++) {
    const raw=result.rawFrames[i];
    assert.equal(raw.ordinal,i);assert.equal(raw.sha256,hash(samples[i]));
    assert.deepEqual(fs.readFileSync(path.join(folder,raw.file)),samples[i]);
    assert.equal(raw.observation.protocol.sessionId,300+i);
  }
  assert.equal(result.evidenceScope,'point-png-diagnostic');
  assert.equal(result.nativeScoredPackEligible,false);
}
test('dense own page-frame and claim rows retain the complete positive association',async t=>{
  const observed=observation(),samples=[png(1),png(2),png(3),png(65535)];
  const {folder,result}=await collect(t,samples,'chromium',{pageObservation:observed});
  assert.equal(result.collectionError,null);assert.equal(result.rejectedPageClockObservation,null);
  assert.deepEqual(result.rows,observed.frames);assert.deepEqual(result.claims,observed.claims);
  assert.equal(result.cadence.matched,3);assert.equal(result.cadence.eligible,true);
  retainedMedia(folder,result,samples);
});
for(const field of ['frames','claims']) for(const shape of ['sparse','inherited']) {
  test(shape+' '+field+' reject page-clock admission while preserving original media and own slots',async t=>{
    const observed=observation(),samples=[png(1),png(2),png(3),png(65535)];
    if(shape==='sparse')delete observed[field][1];
    else inheritSlot(observed[field],1);
    const {folder,result}=await collect(t,samples,'chromium',{pageObservation:observed});
    assert.match(result.collectionError || '',/page clock row is malformed/);
    assert.deepEqual(result.rows,[]);assert.deepEqual(result.claims,[]);
    assert.equal(result.cadence.eligible,false);
    const saved=result.rejectedPageClockObservation;
    assert.equal(saved.encoding,'node:v8.serialize');
    const bytes=fs.readFileSync(path.join(folder,saved.file)),restored=deserialize(bytes);
    assert.equal(bytes.length,saved.bytes);assert.equal(hash(bytes),saved.sha256);
    for(const key of ['frames','claims']) {
      assert.equal(restored[key].length,observed[key].length);
      assert.deepEqual(Object.keys(restored[key]),Object.keys(observed[key]));
      for(const index of Object.keys(observed[key]))assert.deepEqual(restored[key][index],observed[key][index]);
    }
    assert.equal(Object.hasOwn(restored[field],1),false);
    assert.equal(restored.timeOrigin,0);
    assert.deepEqual(restored.clockWindow,{start:0,deadline:30,end:31.25});
    assert.doesNotThrow(()=>JSON.stringify(result));
    retainedMedia(folder,result,samples);
  });
}
test('a dense duplicate row ID remains visible but cannot qualify unmatched selected images',async t=>{
  const observed=observation(),samples=[png(1),png(2),png(3),png(65535)];
  observed.frames[1].frame=1;
  const {folder,result}=await collect(t,samples,'chromium',{pageObservation:observed});
  assert.equal(result.collectionError,null);assert.equal(result.rejectedPageClockObservation,null);
  assert.deepEqual(result.rows,observed.frames);
  assert.equal(result.cadence.imageCount,3);assert.equal(result.cadence.matched,2);
  assert.deepEqual(result.cadence.missing,[]);assert.equal(result.cadence.coverage,true);
  assert.equal(result.cadence.eligible,false);
  retainedMedia(folder,result,samples);
});
for(const duration of [30,3000]) {
  function cadenceInput() {
    const rows=Array.from({length:duration===30?3:360},(_,i)=>({frame:i+1,t:duration===30?i*7.8125:i*1000/120}));
    return {rows,images:rows.map(row=>({frame:row.frame})),clockWindow:{start:0,deadline:duration,end:duration===30?31.25:3000}};
  }
  test('exported cadence admits complete dense associations over '+duration+' ms',()=>{
    const {rows,images,clockWindow}=cadenceInput();
    const actual=analyseCadence(rows,images,duration,clockWindow),count=duration===30?3:360;
    assert.equal(actual.imageCount,count);assert.equal(actual.matched,count);
    assert.equal(actual.distinctMatched,count);assert.deepEqual(actual.missing,[]);
    assert.equal(actual.minimumFrames,duration===30?2:180);assert.equal(actual.fps,duration===30?128:120);
    assert.equal(actual.coverage,true);assert.equal(actual.eligible,true);
  });
  for(const shape of ['sparse','inherited','duplicate-id','invalid-time']) {
    test('exported cadence refuses an unvalidated '+shape+' row over '+duration+' ms',()=>{
      const {rows,images,clockWindow}=cadenceInput(),index=duration===30?1:180,count=duration===30?3:360;
      if(shape==='sparse')delete rows[index];
      else if(shape==='inherited')inheritSlot(rows,index);
      else if(shape==='duplicate-id')rows[index].frame=index;
      else rows[index].t=NaN;
      const actual=analyseCadence(rows,images,duration,clockWindow);
      assert.equal(actual.applicationFrames,count);assert.equal(actual.imageCount,count);
      assert.equal(actual.matched,count-1);assert.equal(actual.distinctMatched,count-1);
      assert.equal(actual.eligible,false);
    });
  }
  test('exported cadence keeps a missing selected image ineligible over '+duration+' ms',()=>{
    const {rows,images,clockWindow}=cadenceInput(),index=duration===30?1:180;
    images.splice(index,1);
    const actual=analyseCadence(rows,images,duration,clockWindow);
    assert.deepEqual(actual.missing,[duration===30?2:181]);assert.equal(actual.eligible,false);
  });
}

// Run the actual CLI body with only transport/environment boundaries replaced.
// The source receives no code substitutions; the appended return exposes its
// existing main function to this test without starting a browser or server.
async function cli(t,mode,failure) {
  const candidate=require.resolve('../tools/qa/r0040/capture.cjs');
  const candidateRequire=createRequire(candidate);
  const folder=fs.mkdtempSync(path.join(os.tmpdir(),'r0040-capture-cli-'));
  t.after(()=>fs.rmSync(folder,{recursive:true,force:true}));
  const output=path.join(folder,'output'),subject=path.join(folder,'subject'),owner=path.join(folder,'owner.txt');
  fs.mkdirSync(subject);fs.writeFileSync(path.join(subject,'index.html'),'synthetic transport fixture; not served');
  fs.writeFileSync(owner,'R0040 synthetic test');
  const mock=transport([png(1),png(65535)]),{page,ctx}=mock.run;
  const originalEvaluate=page.evaluate;
  Object.assign(page,{on:()=>{},goto:async()=>{},waitForFunction:async()=>{},evaluate:async(fn,arg)=>{
    if(String(fn).includes('__r0040Provider')){
      if(failure==='provider')throw Error('provider observation failed');
      return [{call:1},{call:2}];
    }
    if(String(fn).includes('window.qaState'))return {card:{x:0,y:0,width:325,height:530}};
    const observed=await originalEvaluate(fn,arg);
    if(arg===undefined && observed && failure==='bigint')observed.frames[0].t=1n;
    if(arg===undefined && observed && failure==='cycle')observed.frames[0].self=observed.frames[0];
    return observed;
  }});
  Object.assign(ctx,{route:async()=>{},addInitScript:async()=>{},newPage:async()=>page,
    close:async()=>{if(failure==='context')throw Error('context cleanup failed');}});
  Object.assign(mock.native,{newContext:async()=>ctx,
    close:async()=>{if(failure==='browser')throw Error('browser cleanup failed');}});
  const env={origins:{url:()=> 'http://127.0.0.1/synthetic'},
    summary:()=>{if(failure==='summary')throw Error('isolation summary failed');return {allowedExternal:0};},
    finish:()=>{if(failure==='finish')throw Error('isolation cleanup failed');}};
  const processStub={argv:['node',candidate,mode,'chromium',output,'day-windy','moderate'],
    env:{R0040_BROWSER_LOCK_OWNER:owner,R0040_SERVED_ROOT:subject},exitCode:0};
  const requireStub=name=>name==='../r0041/iso.cjs' ? {
    createEnv:async()=>env,launch:async()=>mock.native,prayerFixture:()=>({})
  }:candidateRequire(name);
  const compile=new Function('require','module','__filename','__dirname','process','console',
    fs.readFileSync(candidate,'utf8')+'\nreturn main;');
  const main=compile(requireStub,{exports:{}},candidate,path.dirname(candidate),processStub,{log:()=>{},error:()=>{}});
  await main();
  return {receipt:JSON.parse(fs.readFileSync(path.join(output,'receipt.json'))),exitCode:processStub.exitCode,output};
}
for(const failure of ['bigint','cycle']) {
  test('CLI preserves a rejected '+failure+' page observation without losing its JSON receipt',async t=>{
    const {receipt,exitCode,output}=await cli(t,'capture',failure);
    assert.equal(exitCode,2);assert(receipt.collectionError);
    assert.equal(receipt.rawFrames.length,2);
    const saved=receipt.rejectedPageClockObservation;
    assert.equal(saved.encoding,'node:v8.serialize');
    const bytes=fs.readFileSync(path.join(output,saved.file));
    assert.equal(bytes.length,saved.bytes);assert.equal(hash(bytes),saved.sha256);
    const observed=deserialize(bytes);
    if(failure==='bigint')assert.equal(observed.frames[0].t,1n);
    else assert.equal(observed.frames[0].self,observed.frames[0]);
    assert.equal(receipt.cadence.eligible,false);
  });
}
for(const [mode,failure] of [['expiry','provider'],['capture','context'],['capture','browser'],
  ['capture','summary'],['capture','finish']]) {
  test('CLI retains completed capture and fails after '+failure+' error',async t=>{
    const {receipt,exitCode,output}=await cli(t,mode,failure);
    assert.equal(exitCode,2);
    assert.match(receipt.error, /failed/);
    assert.equal(receipt.rawFrames.length,2);
    assert.equal(receipt.imageTimingSchema,'r0040-point-png-observation/1');
    assert(receipt.hostClock);
    assert.equal(receipt.nativeScoredPackEligible,false);
    assert.equal(receipt.terminalErrors.length,1);
    for(const raw of receipt.rawFrames)assert.equal(hash(fs.readFileSync(path.join(output,raw.file))),raw.sha256);
  });
}

