'use strict';
// Offline streamed fixture controls. Never contacts a release host or runs fixture bytes.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),fsp=fs.promises;
const path=require('node:path'),os=require('node:os'),crypto=require('node:crypto');
const subject=path.resolve(__dirname,'../tools/qualification/r0040_media_tools.cjs');
const hash=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
function api(){assert.ok(fs.existsSync(subject),'the pinned CI media prerequisite is not implemented');return require(subject);}
function fixture(t){
  const lib=api(),runnerTemp=fs.mkdtempSync(path.join(os.tmpdir(),'r0040-ci-media-control-'));
  t.after(()=>fs.rmSync(runnerTemp,{recursive:true,force:true}));
  const bytes=lib.ASSETS.map((a,i)=>Buffer.from('source-control fixture '+a.name+' '+i+'\n'));
  const assets=lib.ASSETS.map((a,i)=>({...a,size:bytes[i].length,sha256:hash(bytes[i])}));
  const events=[],optionsSeen=[],receiptDir=path.join(runnerTemp,'gate','media-tools');
  const state={lib,runnerTemp,receiptDir,assets,bytes,events,optionsSeen};
  state.options={runnerTemp,receiptDir,gateSha:'1'.repeat(40),assets,
    fetchImpl:async(url,options)=>{const index=assets.findIndex(a=>a.url===url);assert.ok(index>=0);optionsSeen.push(options);events.push('fetch:'+index);
      return new Response(new ReadableStream({start(c){c.enqueue(bytes[index].subarray(0,7));c.enqueue(bytes[index].subarray(7));c.close();}}),{status:200});},
    runVersion:async(file,args,options)=>{
      const dir=path.dirname(file);for(let i=0;i<assets.length;i++){const actual=await fsp.readFile(path.join(dir,assets[i].file));assert.equal(hash(actual),assets[i].sha256);}
      assert.deepEqual(args,['-version']);assert.ok(options.timeoutMs>0);assert.ok(!events.includes('path'));events.push('exec:'+path.basename(file));
      return {stdout:path.basename(file)+' version 7.0.2-static source-control\n',stderr:'',exitCode:0};},
    addPath:async dir=>{assert.equal(events.filter(x=>x.startsWith('exec:')).length,2);assert.ok(fs.existsSync(path.join(dir,'ffmpeg')));events.push('path');}
  };
  return state;
}
async function refused(f,code){
  await assert.rejects(()=>f.lib.acquireVerifiedSet(f.options),{code});
  assert.equal(f.events.filter(x=>x.startsWith('exec:')).length,0,'no executable is run before the complete set verifies');
  assert.ok(!f.events.includes('path'),'no PATH publication after an acquisition failure');
  assert.deepEqual(fs.readdirSync(f.runnerTemp).filter(x=>x.startsWith('r0040-media-tools-')),[],'only owned install tree is cleaned');
  const receipt=JSON.parse(fs.readFileSync(path.join(f.receiptDir,'receipt.json'),'utf8'));
  assert.equal(receipt.status,'FAIL');assert.equal(receipt.error.code,code);assert.equal(receipt.pathPublished,false);
  return receipt;
}
test('production allowlist pins exact release bytes and distinguishes tag from executable version',()=>{
  const lib=api();assert.equal(lib.RELEASE.repository,'eugeneware/ffmpeg-static');assert.equal(lib.RELEASE.tag,'b6.1.1');assert.equal(lib.RELEASE.id,262550235);assert.equal(lib.RELEASE.executableVersion,'7.0.2');
  const expected=[['ffmpeg-linux-x64',79826272,'e7e7fb30477f717e6f55f9180a70386c62677ef8a4d4d1a5d948f4098aa3eb99'],['ffprobe-linux-x64',79665792,'4f231a1960d83e403d08f7971e271707bec278a9ae18e21b8b5b03186668450d'],['linux-x64.LICENSE',35147,'8ceb4b9ee5adedde47b31e975c1d90c73ad27b6b165a1dcd80c7c545eb65b903'],['linux-x64.README',2235,'72f4b1b06d419d22ace6e7cc75f06826f90737345aa0b1736158929f4aacc537']];
  assert.deepEqual(lib.ASSETS.map(a=>[a.name,a.size,a.sha256]),expected);
  assert.deepEqual(lib.ASSETS.map(a=>a.assetId),[316528533,316529396,316529924,316529927]);
  for(const a of lib.ASSETS){assert.equal(a.url,'https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/'+a.name);assert.ok(Object.isFrozen(a));}assert.ok(Object.isFrozen(lib.ASSETS));
});
test('four real streamed files verify before both version reads and a single PATH publication',async t=>{
  const f=fixture(t),result=await f.lib.acquireVerifiedSet(f.options);
  assert.equal(result.status,'READY');assert.equal(result.assets.length,4);assert.equal(result.pathPublished,true);
  assert.deepEqual(f.events,['fetch:0','fetch:1','fetch:2','fetch:3','exec:ffmpeg','exec:ffprobe','path']);
  assert.equal(result.versions.ffmpeg.firstLine,'ffmpeg version 7.0.2-static source-control');
  for(const name of ['linux-x64.LICENSE','linux-x64.README'])assert.ok(fs.existsSync(path.join(f.receiptDir,name)));
  assert.equal(result.gateSha,'1'.repeat(40));assert.equal(result.productQualified,false);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.receiptDir,'receipt.json'),'utf8')),result);
  for(const o of f.optionsSeen){assert.equal(o.credentials,'omit');assert.equal(o.redirect,'manual');assert.equal(o.headers['Accept-Encoding'],'identity');assert.equal(o.headers.Authorization,undefined);assert.equal(o.headers.Cookie,undefined);}
});
test('a digest mismatch in the last asset prevents even the already verified binaries from executing',async t=>{
  const f=fixture(t),original=f.options.fetchImpl;f.options.fetchImpl=async(url,o)=>url===f.assets[3].url?new Response(Buffer.alloc(f.assets[3].size,33)):original(url,o);
  await refused(f,'MEDIA_DIGEST');
});
test('truncated stream is refused at EOF even without a Content-Length header',async t=>{
  const f=fixture(t);f.options.fetchImpl=async()=>new Response(f.bytes[0].subarray(0,-1));await refused(f,'MEDIA_SIZE');
});
test('oversized streaming response is stopped before unbounded content is written',async t=>{
  const f=fixture(t);let pulls=0,cancelled=false;
  f.options.fetchImpl=async()=>new Response(new ReadableStream({pull(c){pulls++;c.enqueue(Buffer.alloc(f.assets[0].size+1));},cancel(){cancelled=true;}}));
  await refused(f,'MEDIA_OVERSIZE');assert.ok(cancelled);assert.ok(pulls<=3,'bounded reader stops rather than draining attacker content');
});
test('non-success and partial HTTP responses never enter the execution phase',async t=>{
  for(const status of [404,206]){const f=fixture(t);f.options.fetchImpl=async()=>new Response('not a complete asset',{status});await refused(f,'MEDIA_HTTP');}
});
test('lying length and content encoding headers fail before accepting a body',async t=>{
  for(const headers of [{'Content-Length':'1'},{'Content-Length':'999999999'},{'Content-Length':'not-a-number'},{'Content-Encoding':'gzip'}]){
    const f=fixture(t);f.options.fetchImpl=async()=>new Response(f.bytes[0],{headers});await refused(f,'MEDIA_HEADERS');
  }
});
test('request timeout aborts the original attempt and cannot publish or renew its budget',async t=>{
  const f=fixture(t);let aborted=false,calls=0;f.options.assetTimeoutMs=20;
  f.options.fetchImpl=async(_url,o)=>{calls++;return new Promise((_resolve,reject)=>o.signal.addEventListener('abort',()=>{aborted=true;reject(o.signal.reason);},{once:true}));};
  await refused(f,'MEDIA_TIMEOUT');assert.ok(aborted);assert.equal(calls,1);
});
test('stalled response-body timeout cancels the reader and prevents execution',async t=>{
  const f=fixture(t);let cancelled=false;f.options.assetTimeoutMs=20;
  f.options.fetchImpl=async()=>new Response(new ReadableStream({start(c){c.enqueue(f.bytes[0].subarray(0,5));},cancel(){cancelled=true;}}));
  await refused(f,'MEDIA_TIMEOUT');assert.ok(cancelled);
});
test('redirects allow only bounded HTTPS GitHub asset routing without credentials',async t=>{
  const f=fixture(t),original=f.options.fetchImpl;let redirected=0;
  f.options.fetchImpl=async(url,o)=>{
    assert.equal(o.credentials,'omit');assert.deepEqual(Object.keys(o.headers).sort(),['Accept','Accept-Encoding','User-Agent']);
    if(url===f.assets[0].url){redirected++;return new Response(null,{status:302,headers:{Location:'https://release-assets.githubusercontent.com/fixture-public-asset'}});}
    if(url==='https://release-assets.githubusercontent.com/fixture-public-asset')return new Response(f.bytes[0]);return original(url,o);
  };
  await f.lib.acquireVerifiedSet(f.options);assert.equal(redirected,1);
  for(const location of ['http://release-assets.githubusercontent.com/asset','https://evil.invalid/asset','https://user:password@github.com/asset']){
    const g=fixture(t);g.options.fetchImpl=async()=>new Response(null,{status:302,headers:{Location:location}});await refused(g,'MEDIA_REDIRECT');
  }
});
test('redirect loop has a fixed bound and is not retried',async t=>{
  const f=fixture(t);let calls=0;f.options.fetchImpl=async()=>{calls++;return new Response(null,{status:302,headers:{Location:f.assets[0].url}});};
  await refused(f,'MEDIA_REDIRECT');assert.equal(calls,6);
});
test('re-reading the complete set catches tampering of an earlier acquired file',async t=>{
  const f=fixture(t),original=f.options.fetchImpl;
  f.options.fetchImpl=async(url,o)=>{if(url===f.assets[3].url){const dir=fs.readdirSync(f.runnerTemp).find(x=>x.startsWith('r0040-media-tools-'));fs.writeFileSync(path.join(f.runnerTemp,dir,'ffmpeg'),Buffer.alloc(f.assets[0].size,90));}return original(url,o);};
  await refused(f,'MEDIA_DIGEST');
});
test('wrong or failed executable version refuses PATH after all byte verification',async t=>{
  for(const response of [{stdout:'ffmpeg version 6.1.1\n',stderr:'',exitCode:0},{stdout:'',stderr:'version failed',exitCode:2}]){
    const f=fixture(t);f.options.runVersion=async()=>{f.events.push('exec:ffmpeg');return response;};
    await assert.rejects(()=>f.lib.acquireVerifiedSet(f.options),{code:'MEDIA_VERSION'});assert.ok(!f.events.includes('path'));
    const r=JSON.parse(fs.readFileSync(path.join(f.receiptDir,'receipt.json'),'utf8'));assert.equal(r.status,'FAIL');assert.equal(r.pathPublished,false);
  }
});
test('PATH publication failure is retained as failed setup, with no live owned install left',async t=>{
  const f=fixture(t);f.options.addPath=async()=>{throw new Error('source-control publication refusal');};
  await assert.rejects(()=>f.lib.acquireVerifiedSet(f.options),{code:'MEDIA_PATH'});
  const r=JSON.parse(fs.readFileSync(path.join(f.receiptDir,'receipt.json'),'utf8'));assert.equal(r.status,'FAIL');assert.equal(r.pathPublished,false);
  assert.deepEqual(fs.readdirSync(f.runnerTemp).filter(x=>x.startsWith('r0040-media-tools-')),[]);
});
test('fresh receipt ownership and safe asset names prevent reuse or path escape',async t=>{
  const f=fixture(t);fs.mkdirSync(f.receiptDir,{recursive:true});fs.writeFileSync(path.join(f.receiptDir,'sentinel'),'retain');
  await assert.rejects(()=>f.lib.acquireVerifiedSet(f.options),{code:'MEDIA_DIRECTORY'});assert.equal(f.events.length,0);assert.equal(fs.readFileSync(path.join(f.receiptDir,'sentinel'),'utf8'),'retain');
  for(const file of ['../escape','/absolute','C:relative','folder\\escape']){const g=fixture(t);g.options.assets[0].file=file;await assert.rejects(()=>g.lib.acquireVerifiedSet(g.options),{code:'MEDIA_MANIFEST'});assert.equal(g.events.length,0);}
});
test('host policy is explicit Linux/x64 while all fixture controls are portable',()=>{
  const lib=api();assert.doesNotThrow(()=>lib.assertSupportedHost({platform:'linux',arch:'x64'}));
  for(const host of [{platform:'win32',arch:'x64'},{platform:'darwin',arch:'arm64'},{platform:'linux',arch:'arm64'}])assert.throws(()=>lib.assertSupportedHost(host),{code:'MEDIA_HOST'});
});
test('workflow pins setup before the population and retains the existing artifact and authority boundary',()=>{
  api();const text=fs.readFileSync(path.resolve(__dirname,'../.github/workflows/qualification.yml'),'utf8');
  const setup=text.indexOf('actions/github-script@ed597411d8f924073f98dfc5c65a23a2325f34cd');assert.ok(setup>0);
  assert.ok(setup<text.indexOf('- name: Run the registered population under the exact ledger'));
  assert.ok(text.includes("require('./tools/qualification/r0040_media_tools.cjs')"));assert.ok(text.includes("'gate', 'media-tools'"));
  assert.ok(text.includes('permissions:\n  contents: read'));assert.ok(text.includes('persist-credentials: false'));
  assert.ok(!text.includes('secrets.'));assert.ok(!text.includes('continue-on-error'));assert.ok(!text.includes('apt-get'));
});
