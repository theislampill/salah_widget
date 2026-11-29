'use strict';
const fs=require('node:fs'),path=require('node:path'),zlib=require('node:zlib'),vm=require('node:vm');
const assert=require('node:assert/strict');
const {createRequire}=require('node:module');
const candidate='/workspace/scratch/03904059ffe0/salah_widget/tools/qa/r0040/capture.cjs';
const candidateRequire=createRequire(candidate);
const {capture,readMarker}=candidateRequire(candidate);
function chunk(type,data){
  const body=Buffer.concat([Buffer.from(type),data]);
  const out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);body.copy(out,4);
  out.writeUInt32BE(zlib.crc32(body),out.length-4);return out;
}
function png(marker,alter){
  const width=392,height=530,stride=1+width*4,raw=Buffer.alloc(stride*height);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++)raw[y*stride+1+4*x+3]=255;
  for(let y=0;y<4;y++)for(let bit=0;bit<16;bit++)for(let x=327+bit*4;x<331+bit*4;x++){
    const at=y*stride+1+x*4,v=((marker>>bit)&1)*255;raw[at]=raw[at+1]=raw[at+2]=v;
  }
  if(alter)alter(raw,stride);
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',header),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]);
}
function mock(options={}){
  const callbacks=new Map(),events=[],samples=[png(1),png(65535)];
  const cdp={
    on:(name,fn)=>callbacks.set(name,fn),off:(name,fn)=>callbacks.delete(name),
    send:async(name,args)=>{
      events.push(name);
      if(name==='Page.screencastFrameAck' && options.delayedAckError)
        return new Promise((resolve,reject)=>setTimeout(()=>reject(Error('late ack rejected')),30));
    },
    detach:async()=>{
      events.push('detach');
      if(options.lateFrame){
        const late={data:png(65535).toString('base64'),sessionId:999,metadata:{timestamp:3}};
        events.push('late frame emitted during detach');callbacks.get('Page.screencastFrame')?.(late);
      }
    }
  };
  const state={frames:[{frame:1,t:0,wall:1000}],timeOrigin:0,claims:[],clockWindow:{start:0,deadline:30,end:31.25}};
  if(options.malformedRow)state.frames=[null];
  const page={
    on:()=>{},goto:async()=>{},waitForFunction:async()=>{},
    evaluate:async(fn,arg)=>{
      if(fn.name==='installMarker')return;
      if(String(fn).includes('__r0040Provider')){
        if(options.providerReadError)throw Error('provider read failed after collected media');
        return [{call:1},{call:2}];
      }
      if(String(fn).includes('window.__r0040'))return state;
      return {card:{x:0,y:0,width:325,height:530}};
    },
    waitForTimeout:async()=>{
      samples.forEach((bytes,i)=>callbacks.get('Page.screencastFrame')?.({
        data:bytes.toString('base64'),sessionId:i,metadata:{timestamp:i}
      }));
      await Promise.resolve();
    }
  };
  const ctx={newCDPSession:async()=>cdp,route:async()=>{},addInitScript:async()=>{},newPage:async()=>page,
    close:async()=>{if(options.contextCloseError)throw Error('context close failed after capture returned');}};
  return {native:{browser:{version:()=> 'synthetic-review'},newContext:async()=>ctx,close:async()=>{}},
    run:{ctx,page,errors:[],state:{fixture:true}},events};
}
async function direct(name,options){
  const folder=path.join(__dirname,'probe-output',name);fs.mkdirSync(folder,{recursive:true});
  const m=mock(options);
  try{
    const result=await capture(m.native,m.run,'chromium',folder,30);
    if(options.delayedAckError)await new Promise(resolve=>setTimeout(resolve,60));
    return {name,returned:true,rawFrames:result.rawFrames.length,pngFiles:fs.readdirSync(folder).length,
      collectionError:result.collectionError,acknowledgementsPending:result.acknowledgementsPending,events:m.events};
  }catch(error){return {name,returned:false,error:error.message,pngFiles:fs.readdirSync(folder).length,events:m.events};}
}
async function cli(name,mode,options){
  const dir=path.join(__dirname,'probe-output',name);fs.mkdirSync(dir,{recursive:true});
  const output=path.join(dir,'capture'),root=path.join(dir,'subject');fs.mkdirSync(root);
  fs.writeFileSync(path.join(root,'index.html'),'synthetic fixture, not served');
  const owner=path.join(dir,'owner.txt');fs.writeFileSync(owner,'R0040 synthetic review');
  const m=mock(options),processStub={argv:['node',candidate,mode,'chromium',output,'day-windy','moderate'],
    env:{R0040_BROWSER_LOCK_OWNER:owner,R0040_SERVED_ROOT:root},exitCode:0};
  const moduleStub={exports:{}};
  const fakeRequire=name=>name==='../r0041/iso.cjs' ? {
    createEnv:async()=>({origins:{url:()=> 'http://127.0.0.1/synthetic'},summary:()=>({allowedExternal:0}),finish:()=>{}}),
    launch:async()=>m.native,prayerFixture:()=>({})
  }:candidateRequire(name);
  const compile=new Function('require','module','__filename','__dirname','process','console',
    fs.readFileSync(candidate,'utf8')+'\nreturn main;');
  const main=compile(fakeRequire,moduleStub,candidate,path.dirname(candidate),processStub,{log:()=>{},error:()=>{}});
  await main();
  const receipt=JSON.parse(fs.readFileSync(path.join(output,'receipt.json')));
  return {name,exitCode:processStub.exitCode,error:receipt.error,rawFramesPresent:Object.hasOwn(receipt,'rawFrames'),
    imageTimingSchemaPresent:Object.hasOwn(receipt,'imageTimingSchema'),hostClockPresent:Object.hasOwn(receipt,'hostClock'),
    pngFiles:fs.readdirSync(output).filter(name=>name.endsWith('.png')).length,receiptKeys:Object.keys(receipt)};
}
(async()=>{
  const outcomes=[];
  outcomes.push(await direct('malformed-page-row',{malformedRow:true}));
  outcomes.push(await direct('late-frame-during-detach',{lateFrame:true}));
  outcomes.push(await direct('delayed-ack-rejection',{delayedAckError:true}));
  outcomes.push(await cli('expiry-provider-error','expiry',{providerReadError:true}));
  outcomes.push(await cli('capture-context-close-error','capture',{contextCloseError:true}));
  const offCenterAlpha=png(1,(raw,stride)=>{raw[1+327*4+3]=254;});
  assert.throws(()=>readMarker(offCenterAlpha),/opaque/);
  outcomes.push({name:'off-center-alpha-rejected',passed:true});
  const result={scope:'offline synthetic transport only; no browser, native, physical, or human acquisition',outcomes};
  fs.writeFileSync(path.join(__dirname,'adversarial-capture-results.json'),JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify(result,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
