'use strict';
// TEST ONLY. Lossless video custody: pixels, not independent timing arrays, bind footage to the live panel log.
const {spawn}=require('node:child_process');
const crypto=require('node:crypto');
const {captureCadence}=require('./r003b_s2_registration.cjs');

function encodePanelMarker(nonce,index,hostTime,nativeTime){
 if(!/^[0-9a-f]{20}$/.test(nonce)||!Number.isSafeInteger(index)||index<0||index>0xffffffff)throw new Error('invalid clip marker identity');
 const bytes=new Uint8Array(34),view=new DataView(bytes.buffer);
 bytes.set([0x53,0x32,0x56,0x31]);
 for(let i=0;i<10;i++)bytes[4+i]=parseInt(nonce.slice(i*2,i*2+2),16);
 view.setUint32(14,index);
 function time(at,value){const micros=Math.round(value*1000);if(!Number.isSafeInteger(micros)||micros<0||micros>=2**48)throw new Error('invalid clip marker time');view.setUint16(at,Math.floor(micros/2**32));view.setUint32(at+2,micros%2**32);}
 time(18,hostTime);time(24,nativeTime);
 let crc=0xffffffff;for(let i=0;i<30;i++){crc^=bytes[i];for(let bit=0;bit<8;bit++)crc=crc&1?0xedb88320^(crc>>>1):crc>>>1;}
 view.setUint32(30,(crc^0xffffffff)>>>0);return bytes;
}
function drawPanelMarker(ctx,bytes){
 if(bytes.length!==34)throw new Error('invalid marker payload size');
 ctx.fillStyle='#ff00ff';ctx.fillRect(0,0,136,44);
 for(let bit=0;bit<288;bit++){
  const on=bit<272&&(bytes[bit>>>3]&(1<<(7-(bit&7))));ctx.fillStyle=on?'#ffffff':'#000000';
  ctx.fillRect(4+(bit%32)*4,4+Math.floor(bit/32)*4,4,4);
 }
}
function decodePanelMarker(image,preferred=null){
 const {width,height,data}=image??{};
 if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||data?.length!==width*height*3)throw new Error('marker decoder requires a complete RGB24 frame');
 const magenta=(x,y)=>{const p=(y*width+x)*3;return data[p]>=190&&data[p+1]<=65&&data[p+2]>=190;};
 function at(rect){
  const {x,y,w}=rect,scale=w/136,h=44*scale;if(scale<.5||scale>4||x<0||y<0||x+w>width||y+h>height)return null;
  const bytes=new Uint8Array(34);
  for(let bit=0;bit<288;bit++){
   const xx=Math.floor(x+(6+(bit%32)*4)*scale),yy=Math.floor(y+(6+Math.floor(bit/32)*4)*scale),p=(yy*width+xx)*3;
   const lo=Math.min(data[p],data[p+1],data[p+2]),hi=Math.max(data[p],data[p+1],data[p+2]);
   if(!(lo>=190||hi<=65))return null;const on=lo>=190;
   if(bit>=272){if(on)return null;}else if(on)bytes[bit>>>3]|=1<<(7-(bit&7));
  }
  if(bytes[0]!==0x53||bytes[1]!==0x32||bytes[2]!==0x56||bytes[3]!==0x31)return null;
  const view=new DataView(bytes.buffer);let crc=0xffffffff;for(let i=0;i<30;i++){crc^=bytes[i];for(let bit=0;bit<8;bit++)crc=crc&1?0xedb88320^(crc>>>1):crc>>>1;}
  if(view.getUint32(30)!==((crc^0xffffffff)>>>0))return null;
  const nonce=Array.from(bytes.subarray(4,14),b=>b.toString(16).padStart(2,'0')).join('');
  const time=offset=>view.getUint16(offset)*2**32+view.getUint32(offset+2);
  return {nonce,index:view.getUint32(14),hostMicros:time(18),nativeMicros:time(24),rect:{x,y,w,h},version:'S2V1'};
 }
 // The rectangle is recovered from actual frame pixels; browser chrome/DPI offsets are not assumed.
 // Check the full image even after a preferred decode so a second marker cannot silently be ignored.
 const found=[];
 if(preferred){const value=at(preferred);if(value)found.push(value);}
 for(let y=0;y<height;y++)for(let x=0;x<width;){
  if(!magenta(x,y)){x++;continue;}const left=x;while(x<width&&magenta(x,y))x++;const w=x-left;
  if(w<68||w>544||found.some(m=>Math.abs(m.rect.x-left)<3&&Math.abs(m.rect.y-y)<Math.max(4,m.rect.h)))continue;
  const value=at({x:left,y,w});if(value)found.push(value);
 }
 if(found.length!==1)return {valid:false,reason:found.length?'ambiguous pixel markers':'missing or corrupt pixel marker',markers:found.length};
 return {valid:true,...found[0]};
}
// Stateful admission is only for an acquired prefix. It can establish FAIL as
// soon as one decoded frame contradicts custody; a prefix can never earn PASS.
// A browser clock may expose equal values at coarse resolution. That cannot
// prove capture cadence, but only a decreasing value contradicts chronology.
function assessPanelCadence(frames){
 const times=Array.isArray(frames)?frames.map(f=>typeof f==='number'?f:f?.t):[],gaps=times.slice(1).map((t,i)=>Number.isFinite(t)&&Number.isFinite(times[i])?t-times[i]:NaN);
 if(gaps.some(gap=>gap<0))return {verdict:'FAIL',reason:'observed native/panel timestamp decreases within the same captured page'};
 if(times.length<3||times.some(t=>!Number.isFinite(t)))return {verdict:'NOT RUN',reason:'missing native/panel clock observations'};
 if(gaps.some(gap=>gap===0))return {verdict:'INCONCLUSIVE',reason:'equal or coarse native/panel timestamps leave capture cadence unproved'};
 return captureCadence(times);
}
function createClipFrameAdmission({nonce,hostFrames,paintLog,maxGapMs=1000/30+1}){
 const host=new Map(),paint=new Map(),visible=new Map();let failure=null,unavailable=null,nextIndex=0,previousIndex=-1,previousPTS=-Infinity,previousHostMicros=-Infinity,previousNativeMicros=-Infinity,offsetLower=-Infinity,offsetUpper=Infinity;
 const fail=reason=>failure??={verdict:'FAIL',reason};
 if(!/^[0-9a-f]{20}$/.test(nonce))fail('missing exact capture nonce');
 if(!Array.isArray(hostFrames)||!Array.isArray(paintLog))unavailable={verdict:'NOT RUN',reason:'panel and marker paint logs are required'};
 else{
  for(const sample of hostFrames){if(!Number.isSafeInteger(sample.index)||host.has(sample.index))fail('panel log contains an invalid or duplicate frame index');host.set(sample.index,sample);}
  for(const sample of paintLog){if(paint.has(sample.index))fail('marker paint log contains a duplicate index');paint.set(sample.index,sample);}
  const paintedAt=sample=>sample?.paintHostTime;
  for(let i=0;i<paintLog.length;i++){const sample=paintLog[i],start=paintedAt(sample),end=i+1<paintLog.length?paintedAt(paintLog[i+1]):Infinity;
   if(!Number.isFinite(start)||!Number.isFinite(end)&&end!==Infinity)unavailable={verdict:'NOT RUN',reason:'marker paint intervals are unavailable'};
   else if(end<start)fail('marker paint chronology moves backwards');
   visible.set(sample.index,{start,end});
  }
 }
 const current=()=>({...failure??unavailable??{verdict:'NOT RUN',reason:'decoded prefix admitted; complete video coverage is still required'},acceptedFrames:nextIndex,inputsAvailable:!unavailable,clockOffsetWindowMs:{lower:Number.isFinite(offsetLower)?offsetLower:null,upper:Number.isFinite(offsetUpper)?offsetUpper:null}});
 return {current,accept(frame){
  if(failure)return current();const i=nextIndex,marker=frame?.marker;
  if(frame?.videoIndex!==i||!Number.isFinite(frame.ptsMs)||frame.ptsMs<=previousPTS)return {...fail('decoded video frames/PTS are incomplete, duplicated or nonmonotonic')};
  if(!marker?.valid)return {...fail('video frame '+i+': '+(marker?.reason??'missing decoded panel marker'))};
  if(marker.nonce!==nonce)return {...fail('video frame '+i+': decoded nonce differs from live capture')};
  if(marker.index<previousIndex)return {...fail('video frame '+i+': decoded frame index regresses to stale footage')};
  if(marker.hostMicros<previousHostMicros||marker.nativeMicros<previousNativeMicros)return {...fail('video frame '+i+': decoded panel/native clock moves backwards within the same capture')};
  if(unavailable){nextIndex++;previousIndex=marker.index;previousPTS=frame.ptsMs;previousHostMicros=marker.hostMicros;previousNativeMicros=marker.nativeMicros;return current();}
  const sample=host.get(marker.index),draw=paint.get(marker.index);
  if(!sample?.ready||!draw||draw.nonce!==nonce)return {...fail('video frame '+i+': decoded frame was not painted by this live panel')};
  if(marker.hostMicros!==Math.round(sample.hostTime*1000)||marker.nativeMicros!==Math.round(sample.nativeTime*1000)||marker.hostMicros!==draw.hostMicros||marker.nativeMicros!==draw.nativeMicros)return {...fail('video frame '+i+': decoded timestamps do not match the identified panel sample')};
  // A faithfully captured slow panel may keep the same marker visible for a
  // long interval. Require one video/host clock offset consistent with the
  // actual paint intervals, retaining the one30fps-frame presentation allowance.
  const interval=visible.get(marker.index);offsetLower=Math.max(offsetLower,frame.ptsMs-interval.end-maxGapMs);offsetUpper=Math.min(offsetUpper,frame.ptsMs-interval.start);
  if(offsetLower>offsetUpper)return {...fail('decoded video chronology contradicts the recorded marker visibility intervals (including frozen/duplicated footage)')};
  nextIndex++;previousIndex=marker.index;previousPTS=frame.ptsMs;previousHostMicros=marker.hostMicros;previousNativeMicros=marker.nativeMicros;return current();
 }};
}
function qualifyClipFrames({nonce,decodedFrames,hostFrames,paintLog,traceFrames,maxGapMs=1000/30+1,partial=false}){
 const fail=reason=>({verdict:'FAIL',reason});
 const admission=createClipFrameAdmission({nonce,hostFrames,paintLog,maxGapMs}),changed=[],offsets=[];let previousIndex=-1;
 if(admission.current().verdict==='FAIL')return admission.current();
 for(const frame of Array.isArray(decodedFrames)?decodedFrames:[]){
  const marker=frame.marker;
  const observation=admission.accept(frame);if(observation.verdict==='FAIL')return observation;
  offsets.push(frame.ptsMs-marker.hostMicros/1000);
  if(marker.index!==previousIndex)changed.push({ptsMs:frame.ptsMs,hostMs:marker.hostMicros/1000,nativeMs:marker.nativeMicros/1000,index:marker.index});
  previousIndex=marker.index;
 }
 const traceCadence=assessPanelCadence(traceFrames);if(traceCadence.verdict==='FAIL')return traceCadence;
 if(!admission.current().inputsAvailable)return admission.current();
 if(!Array.isArray(decodedFrames)||decodedFrames.length<(partial?1:3)||!Array.isArray(hostFrames)||!Array.isArray(paintLog)||!Array.isArray(traceFrames)||traceFrames.length<3)return {verdict:'NOT RUN',reason:'decoded frames, panel log, marker paint log and native trace are all required'};
 if(partial)return admission.current();
 if(changed.length<3)return fail('frozen or duplicated video marker while the native panel log advances');
 const clocks=[captureCadence(decodedFrames.map(f=>f.ptsMs)),captureCadence(changed.map(f=>f.ptsMs)),assessPanelCadence(changed.map(f=>f.hostMs)),assessPanelCadence(changed.map(f=>f.nativeMs)),traceCadence];
 const offsetRangeMs=Math.max(...offsets)-Math.min(...offsets);
 if(clocks.some(x=>x.verdict==='FAIL'))return {verdict:'FAIL',reason:clocks.filter(x=>x.verdict==='FAIL').map(x=>x.reason).join('; '),cadences:clocks};
 if(clocks.some(x=>x.verdict==='NOT RUN'))return {verdict:'NOT RUN',reason:'required decoded clock observations are missing',cadences:clocks};
 const firstNative=traceFrames[0].t,lastNative=traceFrames.at(-1).t;
 if(changed[0].nativeMs>firstNative+maxGapMs||changed.at(-1).nativeMs<lastNative-maxGapMs)return fail('decoded footage does not cover the native stimulus trace');
 const clockOffsetWindowMs=admission.current().clockOffsetWindowMs;
 if(clocks.some(x=>x.verdict!=='PASS'))return {verdict:'INCONCLUSIVE',reason:'actual decoded panel changes do not meet30fps/gap coverage',cadences:clocks,changedFrames:changed.length,videoFrames:decodedFrames.length,offsetRangeMs,clockOffsetWindowMs};
 return {verdict:'PASS',reason:'every decoded video marker matches this capture nonce, exact panel index and native timestamps; distinct displayed markers meet30fps',cadences:clocks,changedFrames:changed.length,videoFrames:decodedFrames.length,offsetRangeMs,clockOffsetWindowMs,coveredNativeMs:[changed[0].nativeMs,changed.at(-1).nativeMs]};
}
async function waitForOwnedWindow({title,readWindows,now=()=>performance.now(),wait=ms=>new Promise(resolve=>setTimeout(resolve,ms)),timeoutMs=5000,pollMs=100}){
 if(!title||typeof readWindows!=='function'||!Number.isFinite(timeoutMs)||timeoutMs<=0||!Number.isFinite(pollMs)||pollMs<=0)throw new Error('invalid owned-window lookup');
 const deadline=now()+timeoutMs;let lastError=null;
 for(;;){
  const remaining=deadline-now();if(remaining<=0)throw new Error('owned window title not observed before deadline'+(lastError?': '+lastError:''));
  let timer,windows;
  try{windows=await Promise.race([readWindows(remaining),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(new Error('owned-window inventory timed out'),{code:'WINDOW_LOOKUP_TIMEOUT'})),remaining);})]);}
  catch(e){if(e.code==='WINDOW_LOOKUP_TIMEOUT'||e.code==='ENOENT')throw e;lastError=String(e.message||e);}
  finally{clearTimeout(timer);}
  const list=windows==null?[]:Array.isArray(windows)?windows:[windows];
  const matches=list.filter(w=>w?.MainWindowTitle===title||w?.MainWindowTitle?.startsWith(title+' '));
  if(matches.length>1)throw new Error('ambiguous owned window title');
  if(matches.length===1)return matches[0];
  await wait(Math.min(pollMs,Math.max(0,deadline-now())));
 }
}
async function decodeClipFrames({ffmpeg,filename,probe,timeoutMs=60000,onFrame}){
 if(typeof onFrame!=='function')throw new Error('decoded video acquisition requires a synchronous measurement sink');
 const stream=probe.streams?.[0],width=stream?.width,height=stream?.height;
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<=0||height<=0||width*height>16000000)throw new Error('unsupported capture dimensions');
 if(!Array.isArray(probe.frames)||probe.frames.length<3||probe.frames.length>12000)throw new Error('capture must contain3–12000 video frames');
 const pts=probe.frames.map(f=>Number(f.best_effort_timestamp_time)*1000),frameBytes=width*height*3,frames=[];
 let buffer=Buffer.alloc(frameBytes),used=0,preferred=null,stderr='',failure=null;
 const proc=spawn(ffmpeg,['-v','error','-i',filename,'-map','0:v:0','-fps_mode','passthrough','-f','rawvideo','-pix_fmt','rgb24','pipe:1'],{stdio:['ignore','pipe','pipe'],windowsHide:true});
 const timer=setTimeout(()=>{failure=new Error('video marker decode timeout');proc.kill();},timeoutMs);
 proc.stderr.on('data',b=>{stderr=(stderr+b).slice(-4000);});
 proc.stdout.on('data',chunk=>{
  if(failure)return;
  try{let offset=0;while(offset<chunk.length){const n=Math.min(frameBytes-used,chunk.length-offset);chunk.copy(buffer,used,offset,offset+n);used+=n;offset+=n;
   if(used===frameBytes){if(frames.length>=pts.length)throw new Error('decoded frame count exceeds FFprobe');const marker=decodePanelMarker({width,height,data:buffer},preferred);if(marker.valid)preferred=marker.rect;
    const frame={videoIndex:frames.length,ptsMs:pts[frames.length],marker};frames.push(frame);
    const delivered=onFrame(frame);if(delivered?.then)throw new Error('decoded-frame publication must be synchronous');
    frame.frameSha256=crypto.createHash('sha256').update(buffer).digest('hex');
    used=0;buffer=Buffer.alloc(frameBytes);
   }
  }}catch(e){failure=e;proc.kill();}
 });
 await new Promise((resolve,reject)=>{proc.once('error',reject);proc.once('close',code=>{if(failure)reject(failure);else if(code!==0)reject(new Error('video marker decode failed: '+stderr));else resolve();});}).finally(()=>clearTimeout(timer));
 if(used||frames.length!==pts.length)throw new Error('decoded frame count/bytes differ from FFprobe');return frames;
}
function installPanelMarker({nonce,encodeSource,drawSource}){
 const encode=(0,eval)('('+encodeSource+')'),draw=(0,eval)('('+drawSource+')');
 if(!Array.isArray(window.__r003bFrames))throw new Error('synchronised host panel is unavailable');
 const canvas=document.createElement('canvas');canvas.id='r003b-clip-pixel-marker';canvas.width=136;canvas.height=44;
 canvas.style.cssText='position:fixed;right:16px;bottom:16px;width:136px;height:44px;z-index:2147483647;image-rendering:pixelated;pointer-events:none';document.body.append(canvas);
 const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw new Error('marker canvas unavailable');
 const state=window.__r003bClipMarker={nonce,log:[],running:true,raf:null,lastIndex:-1};
 function tick(){if(!state.running)return;const sample=window.__r003bFrames.at(-1);
  if(state.log.length>=30000){state.running=false;return;}
  if(sample?.ready&&sample.index!==state.lastIndex){const bytes=encode(nonce,sample.index,sample.hostTime,sample.nativeTime);draw(ctx,bytes);state.lastIndex=sample.index;
   state.log.push({nonce,index:sample.index,hostMicros:Math.round(sample.hostTime*1000),nativeMicros:Math.round(sample.nativeTime*1000),paintHostTime:performance.now()});
  }
  state.raf=requestAnimationFrame(tick);
 }
 state.raf=requestAnimationFrame(tick);
}
function disposePanelMarker(){
 const marker=window.__r003bClipMarker;
 if(marker){marker.running=false;cancelAnimationFrame(marker.raf);}
 document.querySelector('#r003b-clip-pixel-marker')?.remove();
 document.querySelector('#r003b-capture-binding')?.remove();
 delete window.__r003bClipMarker;
 return {t:performance.now(),frames:window.__r003bFrames??[],paintLog:marker?.log??[]};
}
module.exports={encodePanelMarker,drawPanelMarker,decodePanelMarker,assessPanelCadence,createClipFrameAdmission,qualifyClipFrames,waitForOwnedWindow,decodeClipFrames,installPanelMarker,disposePanelMarker};
