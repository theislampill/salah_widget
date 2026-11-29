'use strict';
// No browser is imported or launched. These exercise actual caller admission code.
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),crypto=require('node:crypto'),vm=require('node:vm');
const zlib=require('node:zlib');
let api;try{api=require('../tools/qa/r0035-observation-driver.cjs');}catch(e){if(e.code!=='MODULE_NOT_FOUND')throw e;}
const call=(name,...args)=>{assert.equal(typeof api?.[name],'function','caller '+name+' is implemented');return api[name](...args);};
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const ORIGIN='http://127.0.0.1:39235';
const DECODER=path.resolve(__dirname,'../tools/qa/r0040/png.cjs');
const DECODER_SHA='9d8209913ff7b4fdeb0aed737932391c0b215645017a693acb4222917036e567';
function pngFixture(withData=true){
 const chunk=(type,data)=>{const tag=Buffer.from(type),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);tag.copy(out,4);data.copy(out,8);out.writeUInt32BE(zlib.crc32(Buffer.concat([tag,data])),data.length+8);return out;};
 const header=Buffer.alloc(13);header.writeUInt32BE(325);header.writeUInt32BE(530,4);header[8]=8;header[9]=6;
 const chunks=[chunk('IHDR',header)];if(withData)chunks.push(chunk('IDAT',zlib.deflateSync(Buffer.alloc((325*4+1)*530))));chunks.push(chunk('IEND',Buffer.alloc(0)));
 return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),...chunks]);
}
function source(t){const root=fs.mkdtempSync(path.join(os.tmpdir(),'r35-source-'));t.after(()=>fs.rmSync(root,{recursive:true,force:true}));
 const body=Buffer.from('<!doctype html><title>fixture</title>');fs.writeFileSync(path.join(root,'index.html'),body);
 return {root,body,manifest:{schema:'salah-r0035-source-manifest/1',files:[{path:'index.html',bytes:body.length,sha256:sha(body),mime:'text/html',role:'asset'}]}};}
test('source admission rejects changed bytes before they can be fulfilled',t=>{const x=source(t);call('loadSources',x.root,x.manifest);fs.appendFileSync(path.join(x.root,'index.html'),'changed');assert.throws(()=>call('loadSources',x.root,x.manifest),/identity/);});
test('source admission rejects traversal and symlink aliases',t=>{const x=source(t);x.manifest.files[0].path='../index.html';assert.throws(()=>call('loadSources',x.root,x.manifest),/path/);
 x.manifest.files[0].path='index.html';fs.renameSync(path.join(x.root,'index.html'),path.join(x.root,'other.html'));fs.symlinkSync('other.html',path.join(x.root,'index.html'));assert.throws(()=>call('loadSources',x.root,x.manifest),/symlink/);});
test('route classifier accepts only pinned local assets and declared fixture destinations',()=>{const assets=new Set(['/index.html']);
 assert.deepEqual(call('classifyRequest',ORIGIN+'/index.html','GET',assets),{kind:'source',path:'/index.html'});
 assert.equal(call('classifyRequest','https://api.open-meteo.com/v1/forecast?latitude=24.47&longitude=39.61','GET',assets).kind,'weather-unavailable');
 assert.equal(call('classifyRequest','https://fonts.googleapis.com/css2?family=Inter','GET',assets).kind,'fonts-denied');
 assert.equal(call('classifyRequest','https://api.rainviewer.com/public/weather-maps.json','GET',assets).kind,'radar-unavailable');
});
test('extra external attempt is refused even if its transport is aborted',()=>{
 const x=call('classifyRequest','https://unlisted.invalid/blocked','GET',new Set());assert.equal(x.kind,'unexpected');
 assert.throws(()=>call('validateAttempts',[{seen:true,routed:true,kind:'unexpected',aborted:true}]),/unexpected/);
});
test('lookalike provider, unlisted asset and non-GET method are refused',()=>{for(const [url,method]of [
 ['https://api.open-meteo.com.evil.invalid/v1/forecast','GET'],[ORIGIN+'/missing.js','GET'],[ORIGIN+'/index.html','POST'],[ORIGIN+'/index.html?unreviewed=1','GET']])
 assert.equal(call('classifyRequest',url,method,new Set(['/index.html'])).kind,'unexpected');});
test('only the declared first native asset acquisition query aliases pinned bytes',()=>{const assets=new Set(['/real-sky/native-data.js']);
 assert.deepEqual(call('classifyRequest',ORIGIN+'/real-sky/native-data.js?nativeSkyGeneration=1','GET',assets),{kind:'source',path:'/real-sky/native-data.js'});
 for(const query of ['nativeSkyGeneration=2','nativeSkyGeneration=1&extra=1','nativeSkyGeneration=%31'])
  assert.equal(call('classifyRequest',ORIGIN+'/real-sky/native-data.js?'+query,'GET',assets).kind,'unexpected');
 assert.equal(call('classifyRequest',ORIGIN+'/index.html?nativeSkyGeneration=1','GET',new Set(['/index.html'])).kind,'unexpected');});
test('ordinary prayer route requires the fixed scene query and bounded dates',()=>{const u='https://api.aladhan.com/v1/timings/10-11-2026?latitude=24.47&longitude=39.61&method=4&school=0';
 assert.equal(call('classifyRequest',u,'GET',new Set()).kind,'prayer-fixture');
 assert.equal(call('classifyRequest',u.replace('24.47','0'),'GET',new Set()).kind,'unexpected');
 assert.equal(call('classifyRequest',u.replace('10-11','10-12'),'GET',new Set()).kind,'unexpected');});
test('response admission hashes actual body and refuses a correct CSS body with binary MIME',()=>{const body=Buffer.from('.c{position:relative}'),asset={sha256:sha(body),mime:'text/css'};
 assert.equal(call('verifyResponse','/real-sky/native-sky.css',200,'text/css; charset=utf-8',body,asset).responseSha256,sha(body));
 assert.throws(()=>call('verifyResponse','/real-sky/native-sky.css',200,'application/octet-stream',body,asset),/MIME/);
 assert.throws(()=>call('verifyResponse','/real-sky/native-sky.css',200,'text/css',Buffer.from('wrong'),asset),/body/);});
test('declared fixture responses must match their selected body, status and MIME',()=>{const body=Buffer.from('{}'),row={kind:'prayer-fixture',fulfilledSha256:sha(body)};
 assert.equal(call('verifyFixtureResponse',row,200,'application/json',body),true);
 assert.throws(()=>call('verifyFixtureResponse',row,200,'text/plain',body),/MIME/);
 assert.throws(()=>call('verifyFixtureResponse',row,503,'application/json',body),/status/);
 assert.throws(()=>call('verifyFixtureResponse',row,200,'application/json',Buffer.from('wrong')),/body/);});
test('proxy only declares the two explicit font preconnect hosts',()=>{
 assert.equal(call('classifyProxy','CONNECT','fonts.googleapis.com:443'),'fonts-denied');
 assert.equal(call('classifyProxy','GET','http://fonts.googleapis.com/css2'),'unexpected');
 assert.equal(call('classifyProxy','CONNECT','fonts.googleapis.com.evil.invalid:443'),'unexpected');});
test('a request without an actual verified source response prevents continuation',()=>{
 assert.throws(()=>call('validateAttempts',[{seen:true,routed:true,kind:'source',verified:false}]),/response/);
 assert.throws(()=>call('validateAttempts',[{seen:true,routed:false,kind:'source',verified:true}]),/route/);
 assert.equal(call('validateAttempts',[{seen:true,routed:true,kind:'source',verified:true}]),true);});
test('styled composed readiness refuses disabled CSS and static placement',()=>{const x={cssEnabled:true,cssRules:3,cardWidth:325,cardHeight:530,cardPosition:'relative',canvasWidth:323,canvasHeight:528,canvasPosition:'absolute',composed:true,ready:true};
 assert.equal(call('admitReadiness',x),true);assert.equal(call('admitReadiness',{...x,cssEnabled:false}),false);assert.equal(call('admitReadiness',{...x,canvasPosition:'static'}),false);assert.equal(call('admitReadiness',{...x,composed:false}),false);});
test('owner validation rejects another parent and a changed owner digest',()=>{const text='R0040 supervised R0035 observation / PID 42 / 2026-11-29T00:00:00Z\n';
 assert.equal(call('validateOwner',text,42,sha(text)),true);assert.throws(()=>call('validateOwner',text,43,sha(text)),/owner/);assert.throws(()=>call('validateOwner',text,42,'0'.repeat(64)),/owner/);});
test('Date-only fixture advances Date while leaving performance and rAF untouched',()=>{assert.equal(typeof api?.installDateOnly,'function');
 let now=1000;class D extends Date{constructor(...a){super(...(a.length?a:[now]));}static now(){return now;}}
 const performance={now:()=>77},raf=()=>12,c={Date:D,performance,requestAnimationFrame:raf};vm.createContext(c);
 vm.runInContext('('+api.installDateOnly.toString()+')({epoch:5000})',c);assert.equal(vm.runInContext('Date.now()',c),5000);
 now+=123;assert.equal(vm.runInContext('Date.now()',c),5123);assert.equal(vm.runInContext('new Date().getTime()',c),5123);
 assert.equal(vm.runInContext('new Date(0).getTime()',c),0);assert.equal(typeof vm.runInContext('Date()',c),'string');
 assert.equal(c.performance,performance);assert.equal(c.requestAnimationFrame,raf);});
test('canonical decoder rejects the old header-only witness and valid-CRC IDAT-less PNG',()=>{
 const old=Buffer.concat([Buffer.from('89504e470d0a1a0a0000000d494844520000014500000212','hex'),Buffer.alloc(9),Buffer.from('0000000049454e44ae426082','hex')]);
 assert.throws(()=>call('decodeCapture',old,DECODER,DECODER_SHA),/R0040 PNG/);
 assert.throws(()=>call('decodeCapture',pngFixture(false),DECODER,DECODER_SHA),/IEND must follow IDAT/);
});
test('canonical decoder binds original PNG and unconverted straight RGBA output',()=>{
 const body=pngFixture(),decoded=call('decodeCapture',body,DECODER,DECODER_SHA);
 assert.equal(decoded.data.length,689000);assert.deepEqual(decoded.data,Buffer.alloc(689000));
 assert.equal(decoded.receipt.pngSha256,sha(body));assert.equal(decoded.receipt.rgbaSha256,sha(decoded.data));
 assert.equal(decoded.receipt.decoderPath,DECODER);assert.equal(decoded.receipt.decoderSha256,DECODER_SHA);
 assert.deepEqual([decoded.receipt.width,decoded.receipt.height,decoded.receipt.requireOpaque],[325,530,false]);
 assert.equal(decoded.receipt.allOpaque,false);assert.equal(decoded.receipt.nativeQualified,false);
});
test('decoder dependency must match the explicit reviewed identity before import',()=>{
 assert.throws(()=>call('decodeCapture',pngFixture(),DECODER,'0'.repeat(64)),/decoder identity/);
});
