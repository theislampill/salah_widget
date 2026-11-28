'use strict';
// Synthetic FFV1 controls exercise the real decoder. They are not native captures.
// Run via r0040-native-media.py for a whole-process-tree deadline and retained receipt.
const assert=require('node:assert/strict');
const test=require('node:test');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const {spawn,execFileSync}=require('node:child_process');
const {once}=require('node:events');
const design=require('../tools/qa/r0040/capture.cjs');
const {verifyNativeReceipt}=require('../tools/qa/r0040/native-pack-entry.cjs');
const {checkObserved}=require('../tools/qa/r0040/arm-binding.cjs');
const WIDTH=405, HEIGHT=530, FRAMES=210;
const out=process.env.R0040_CODEC_OUT
  ? path.resolve(process.env.R0040_CODEC_OUT) : fs.mkdtempSync(path.join(os.tmpdir(),'r0040-codec-'));
if (process.env.R0040_CODEC_OUT) fs.mkdirSync(out);
const sha=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const outcomes=[];

function card(varyAlpha=false) {
  const bytes=Buffer.alloc(325*HEIGHT*4);
  for (let p=0;p<325*HEIGHT;p++) {
    bytes[p*4]=19; bytes[p*4+1]=43; bytes[p*4+2]=71;
    bytes[p*4+3]=varyAlpha ? [0,37,127,255][p%4] : 255;
  }
  return bytes;
}

function windowFrame(cardBytes,identifier) {
  const bytes=Buffer.alloc(WIDTH*HEIGHT*4);
  for (let p=0;p<WIDTH*HEIGHT;p++) bytes[p*4+3]=255;
  for (let y=0;y<HEIGHT;y++) cardBytes.copy(bytes,y*WIDTH*4,y*325*4,(y+1)*325*4);
  for (let y=0;y<8;y++) for (let x=0;x<80;x++) {
    const rgb=x<8 ? [228,0,154] : x<16 ? [0,220,134]
      : ((identifier>>Math.floor((x-16)/4))&1) ? [255,255,255] : [0,0,0];
    for (let c=0;c<3;c++) bytes[(y*WIDTH+325+x)*4+c]=rgb[c];
  }
  return bytes;
}

async function encode(file,width,frame,pixelFormat='bgra') {
  const argv=['-v','error','-nostdin','-y','-f','rawvideo','-pixel_format','rgba',
    '-video_size',`${width}x${HEIGHT}`,'-framerate','64','-i','-','-an',
    '-c:v','ffv1','-level','3','-pix_fmt',pixelFormat,'-threads','1',
    '-enc_time_base','1:1000000','-f','nut',file];
  const child=spawn('ffmpeg',argv,{stdio:['pipe','ignore','pipe'],timeout:30000,killSignal:'SIGKILL'});
  let errors=''; child.stderr.on('data',b=>{errors+=b;});
  const done=once(child,'close');
  try {
    for (let i=0;i<FRAMES;i++) if (!child.stdin.write(frame(i))) await once(child.stdin,'drain');
    child.stdin.end();
    const [code,signal]=await done;
    assert.equal(code,0,`ffmpeg encode failed (${signal}): ${errors}`);
  } catch (error) {
    child.kill('SIGKILL'); await done.catch(()=>{}); throw error;
  }
}

function fixture() {
  const expected={productSha256:'1'.repeat(64),assets:{},runtime:{renderer:'css-drops',
    adapter:'computed-css',configuration:{},hasSourceFreeOutput:false}};
  const markerHistory=Array.from({length:FRAMES},(_,i)=>[i,15.625*i,1e12+15.625*i]);
  const start=31.25,deadline=3031.25,end=3031.25;
  const samples=[2,193].map(marker=>({marker,installationHealthy:true,permission:false,visualElements:0}));
  const receipt={syntheticCodecControl:true,nativePackSchema:'salah-r0040-native-cell/1',
    engine:'chromium',condition:'dry',presentation:'main',block:'moonless',
    productSha256:expected.productSha256,network:{allowedExternal:0},errors:[],
    fixture:design.blocks.moonless,amount:0,state:{moon:0,precipitation:'off'},captureContainer:'nut',
    displayCapture:{geometry:{card:[0,0,325,530],marker:[325,0,80,8],dpr:1},
      pageClock:{preRollMs:start,armedAt:0,targetStart:start,start,deadline,end},markerHistory},
    armEvidence:{...expected,samples}};
  return {expected,receipt};
}

function folder(name,receipt) {
  const dir=path.join(out,name); fs.mkdirSync(dir);
  fs.writeFileSync(path.join(dir,'result.json'),JSON.stringify(receipt,null,2)+'\n');
  return dir;
}

function inspect(dir,expected,receipt) {
  const mediaSha256=Object.fromEntries(['window.nut','card.nut','result.json'].map(name=>
    [name,sha(fs.readFileSync(path.join(dir,name)))]));
  const entry={engine:receipt.engine,condition:receipt.condition,presentation:receipt.presentation,
    block:receipt.block,productSha256:receipt.productSha256,durationMs:3000,receipt:'result.json',
    sha256:mediaSha256['result.json'],mediaSha256,
    armIdentity:checkObserved(expected,receipt.armEvidence,{condition:receipt.condition,block:receipt.block})};
  try {return {observed:'ACCEPT',mediaSha256,cadence:verifyNativeReceipt(dir,entry,expected,design).cadence};}
  catch(error) {return {observed:'REJECT',mediaSha256,message:error.message};}
}

test('R0040 synthetic FFV1 readback preserves all pixel channels and interior clocks',async t=>{
  const {expected,receipt}=fixture(),opaque=card(),fractional=card(true);
  const positive=folder('opaque',receipt);
  await encode(path.join(positive,'window.nut'),WIDTH,i=>windowFrame(opaque,i));
  await encode(path.join(positive,'card.nut'),325,()=>opaque);
  const varying=folder('equal-varying-alpha',receipt);
  await encode(path.join(varying,'window.nut'),WIDTH,i=>windowFrame(fractional,i));
  await encode(path.join(varying,'card.nut'),325,()=>fractional);
  const nonAlpha=folder('non-alpha-opaque',receipt);
  fs.copyFileSync(path.join(positive,'window.nut'),path.join(nonAlpha,'window.nut'));
  await encode(path.join(nonAlpha,'card.nut'),325,()=>opaque,'bgr0');
  for (const kind of ['alpha-only','rgb-only']) {
    const dir=folder(kind,receipt),changed=Buffer.from(opaque);
    fs.copyFileSync(path.join(positive,'window.nut'),path.join(dir,'window.nut'));
    if (kind==='alpha-only') for (let p=3;p<changed.length;p+=4) changed[p]=0;
    else changed[(100*325+100)*4]^=1;
    await encode(path.join(dir,'card.nut'),325,()=>changed);
  }
  const interiorAlpha=folder('interior-alpha-byte',receipt),changedAlpha=Buffer.from(fractional);
  changedAlpha[7]=38; // Pixel1:37->38 only in an interior frame; RGB is unchanged.
  fs.copyFileSync(path.join(varying,'window.nut'),path.join(interiorAlpha,'window.nut'));
  await encode(path.join(interiorAlpha,'card.nut'),325,i=>i===100 ? changedAlpha : fractional);
  const markerAlpha=folder('marker-alpha-only',receipt);
  fs.copyFileSync(path.join(positive,'card.nut'),path.join(markerAlpha,'card.nut'));
  await encode(path.join(markerAlpha,'window.nut'),WIDTH,i=>{
    const frame=windowFrame(opaque,i);
    if(i===100) for(let y=0;y<8;y++) for(let x=325;x<405;x++) frame[(y*WIDTH+x)*4+3]=0;
    return frame;
  });
  const warped=folder('interior-clock-warp',receipt);
  const expression='settb=expr=1/1000000,setpts=PTS+if(between(N\\,2\\,193)\\,250000*sin(PI*(N-2)/191)\\,0)';
  for (const name of ['window.nut','card.nut']) execFileSync('ffmpeg',[
    '-v','error','-nostdin','-y','-i',path.join(positive,name),'-map','0:v:0',
    '-vf',expression,'-fps_mode','passthrough','-c:v','ffv1','-level','3','-pix_fmt','bgra',
    '-threads','1','-enc_time_base','1:1000000','-f','nut',path.join(warped,name)],{timeout:30000});
  const boundaries=[
    ['boundary-positive-origin-zero',0,25,'ACCEPT'],
    ['boundary-positive-origin-shift',7.5,25,'ACCEPT'],
    ['boundary-negative-origin-shift',7.5,-25,'ACCEPT'],
    ['outside-positive-origin-shift',7.5,25.01,'REJECT'],
    ['outside-negative-origin-shift',7.5,-25.01,'REJECT'],
  ];
  for(const [label,origin,delta] of boundaries) {
    const dir=folder(label,receipt);
    const filter=`settb=expr=1/1000000,setpts=PTS+${origin*1e6}+${delta*1000}*max(0\\,1-abs(N-66)/64)`;
    for(const name of ['window.nut','card.nut']) execFileSync('ffmpeg',[
      '-v','error','-nostdin','-y','-i',path.join(positive,name),'-map','0:v:0',
      '-vf',filter,'-fps_mode','passthrough','-c:v','ffv1','-level','3','-pix_fmt','bgra',
      '-threads','1','-enc_time_base','1:1000000','-f','nut',path.join(dir,name)],{timeout:30000});
  }
  for (const [name,want,message] of [
    ['opaque','ACCEPT'],['equal-varying-alpha','ACCEPT'],['non-alpha-opaque','ACCEPT'],
    ['alpha-only','REJECT',/changed an original native pixel/],
    ['interior-alpha-byte','REJECT',/changed an original native pixel/],
    ['marker-alpha-only','REJECT',/native marker changed or is incomplete/],
    ['rgb-only','REJECT',/changed an original native pixel/],
    ['interior-clock-warp','REJECT',/strict native cadence/],
    ...boundaries.map(([name,,delta,want])=>[name,want,want==='REJECT' ? /strict native cadence/ : undefined]),
  ]) await t.test(name,()=>{
    const row={name,expected:want,...inspect(path.join(out,name),expected,receipt)};
    outcomes.push(row);
    fs.writeFileSync(path.join(out,'results.json'),JSON.stringify({
      scope:'Synthetic generated codec controls only; not browser/native capture or human evidence',
      node:process.version,outcomes},null,2)+'\n');
    assert.equal(row.observed,want,row.message);
    if (message) assert.match(row.message,message);
  });
});
