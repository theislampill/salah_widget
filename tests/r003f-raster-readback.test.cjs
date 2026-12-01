'use strict';
// Real loopback protocol fixtures, never a browser or a native observation.
const {test}=require('node:test');
const assert=require('node:assert/strict');
const net=require('node:net');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const raster=require('../tools/qa/r003f_raster_readback.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const frame=value=>{const b=Buffer.from(JSON.stringify(value));return Buffer.concat([Buffer.from(b.length+':'),b]);};

async function fixture(t,changes={}) {
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'r003f-raster-'));
  const executablePath=path.join(temp,'fixture-firefox');fs.writeFileSync(executablePath,'offline protocol fixture');
  const nonce=crypto.randomBytes(24).toString('hex'),expectedUrl='http://127.0.0.1:38383/index.html#r003fSession='+nonce;
  const commands=[],sockets=new Set();
  const processId=48115,version='160.0';
  const native=()=>({processId,version,executablePath,observedAt:Date.now(),
    pages:[expectedUrl],features:{compositor:'webrender_software',hwCompositing:{status:'available'}},
    featureLog:{features:[{name:'WEBRENDER_SOFTWARE',status:'available'}]},...changes.native});
  const server=net.createServer(socket=>{
    sockets.add(socket);socket.on('close',()=>sockets.delete(socket));
    socket.write(frame({applicationType:'gecko',marionetteProtocol:3}));let buffer=Buffer.alloc(0);
    socket.on('data',chunk=>{
      buffer=Buffer.concat([buffer,chunk]);
      while(true){const colon=buffer.indexOf(58);if(colon<0)return;const n=Number(buffer.subarray(0,colon));if(buffer.length<colon+1+n)return;
        const request=JSON.parse(buffer.subarray(colon+1,colon+1+n));buffer=buffer.subarray(colon+1+n);commands.push(request);
        const [kind,id,method,args]=request;assert.equal(kind,0);
        if(changes.hang===method)continue;
        let result={};
        if(method==='WebDriver:NewSession')result={sessionId:'fixture-session',capabilities:{browserVersion:version,'moz:processID':processId,...changes.capabilities}};
        else if(method==='Marionette:SetContext')assert.equal(args.value,'chrome');
        else if(method==='WebDriver:ExecuteScript'){assert.equal(args.script,raster.NATIVE_SCRIPT);result={value:native()};}
        else assert.equal(method,'WebDriver:DeleteSession');
        const reply=frame([1,changes.wrongId?id+1:id,null,result]);
        // Exercise framing across the length prefix and UTF-8 payload boundaries.
        socket.write(reply.subarray(0,2));setImmediate(()=>{if(!socket.destroyed)socket.write(reply.subarray(2));});
      }
    });
  });
  let port,listenTimer;
  if(changes.listenDelayMs){
    const reservation=net.createServer();await new Promise(resolve=>reservation.listen(0,'127.0.0.1',resolve));port=reservation.address().port;
    await new Promise(resolve=>reservation.close(resolve));listenTimer=setTimeout(()=>server.listen(port,'127.0.0.1'),changes.listenDelayMs);
  }else{await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));port=server.address().port;}
  t.after(async()=>{clearTimeout(listenTimer);for(const socket of sockets)socket.destroy();if(server.listening)await new Promise(resolve=>server.close(resolve));fs.rmSync(temp,{recursive:true,force:true});});
  const args={port,processId,version,executablePath,timeoutMs:500};
  const read=()=>({attemptId:'phase1-firefox-d1-buckle--1',captureSha256:hash('exact-png'),capturedAt:new Date().toISOString(),expectedUrl,sessionNonce:nonce,requested:'disabled'});
  return {args,read,commands,executablePath,native};
}

test('launch configuration preserves options and uses only loopback Marionette',()=>{
  const value=raster.firefoxLaunchOptions({args:['--headless'],env:{EXAMPLE:'kept'},firefoxUserPrefs:{'gfx.webrender.software':true}},{port:28281});
  assert.deepEqual(value.args,['--headless','--marionette']);assert.equal(value.env.EXAMPLE,'kept');
  assert.equal(value.env.MOZ_REMOTE_ALLOW_SYSTEM_ACCESS,'1');assert.equal(value.firefoxUserPrefs['marionette.port'],28281);
  assert.equal(value.firefoxUserPrefs['gfx.webrender.software'],true);
  assert.throws(()=>raster.firefoxLaunchOptions({},{port:0}),/port/);
});

test('native getter observes XPCOM and current URI without navigating or switching tabs',()=>{
  const features={compositor:'webrender_software_d3d11'},featureLog={features:[]},calls=[];
  const app={version:'160.0',QueryInterface:iface=>(assert.equal(iface,'runtime'),{processID:48115})};
  const contracts={
    '@mozilla.org/xre/app-info;1':app,
    '@mozilla.org/file/directory_service;1':{get:(key,iface)=>(assert.equal(key,'XREExeF'),assert.equal(iface,'file'),{path:'native-executable'})},
    '@mozilla.org/gfx/info;1':{getFeatures:()=>features,getFeatureLog:()=>featureLog},
    '@mozilla.org/appshell/window-mediator;1':{getEnumerator:kind=>{assert.equal(kind,'navigator:browser');let index=0;return {hasMoreElements:()=>index===0,getNext:()=>{index++;return {gBrowser:{browsers:[{currentURI:{spec:'http://127.0.0.1/#native'}}]}};}};}},
  };
  const Components={classes:Object.fromEntries(Object.entries(contracts).map(([name,value])=>[name,{getService:iface=>(calls.push([name,iface]),value)}])),
    interfaces:{nsIXULAppInfo:'app',nsIXULRuntime:'runtime',nsIProperties:'properties',nsIFile:'file',nsIGfxInfo:'gfx',nsIWindowMediator:'windows'}};
  const raw=Function('Components','Date',raster.NATIVE_SCRIPT)(Components,{now:()=>12345});
  assert.deepEqual(raw,{processId:48115,version:'160.0',executablePath:'native-executable',observedAt:12345,pages:['http://127.0.0.1/#native'],features,featureLog});
  assert.equal(calls.length,4);
});

test('same-process native software readback binds the exact capture after composition',async t=>{
  const f=await fixture(t),s=await raster.connectFirefoxRaster(f.args);t.after(()=>s.close());
  const input=f.read(),value=await s.read(input);
  assert.equal(value.disabledVerified,true);assert.equal(value.actualMode,'software');assert.equal(value.modeVerified,true);
  assert.equal(value.captureSha256,input.captureSha256);assert.equal(value.attemptId,input.attemptId);
  assert.equal(value.processId,f.args.processId);assert.equal(value.executableSha256,hash(fs.readFileSync(f.executablePath)));
  assert.equal(value.observed.compositor,'webrender_software');assert.equal(value.observationSource,'Marionette.nsIGfxInfo.getFeatures');
  assert.equal(value.sessionId,'fixture-session');assert(!JSON.stringify(value).includes(f.executablePath));
  assert.deepEqual(f.commands.map(x=>x[2]),['WebDriver:NewSession','Marionette:SetContext','WebDriver:ExecuteScript']);
  assert.deepEqual(await s.close(),{status:'closed'});
  assert.equal(f.commands.at(-1)[2],'WebDriver:DeleteSession');
});

for(const compositor of ['webrender_software','webrender_software_d3d11'])test('software raster is observed even with '+compositor,async t=>{
  const f=await fixture(t,{native:{features:{compositor}}}),s=await raster.connectFirefoxRaster(f.args);t.after(()=>s.close());
  const v=await s.read({...f.read(),requested:'default'});assert.equal(v.modeVerified,true);assert.equal(v.disabledVerified,true);assert.equal(v.enabledVerified,false);
});

test('hardware default is observed, while ignored disabled configuration is not certified',async t=>{
  const f=await fixture(t,{native:{features:{compositor:'webrender'}}}),s=await raster.connectFirefoxRaster(f.args);t.after(()=>s.close());
  const v=await s.read(f.read());assert.equal(v.modeVerified,true);assert.equal(v.enabledVerified,true);assert.equal(v.disabledVerified,false);
});

for(const compositor of ['none','unknown','basic',''])test('uninitialized or unrecognized backend withholds: '+compositor,async t=>{
  const f=await fixture(t,{native:{features:{compositor}}}),s=await raster.connectFirefoxRaster(f.args);t.after(()=>s.close());
  await assert.rejects(s.read(f.read()),/uninitialized|unsupported/);
});

for(const [name,native] of [
  ['wrong process',{processId:98}],['wrong executable',{executablePath:'other-fixture-executable'}],
  ['wrong version',{version:'159.0'}],['different browser page',{pages:['http://127.0.0.1:38383/index.html#other']}],
  ['stale native observation',{observedAt:1}],
])test(name+' is refused',async t=>{
  const f=await fixture(t,{native}),s=await raster.connectFirefoxRaster(f.args);t.after(()=>s.close());
  await assert.rejects(s.read(f.read()),/differs|absent|stale/);
});

test('a stale capture or missing nonce/hash is refused before native inspection',async t=>{
  const f=await fixture(t),s=await raster.connectFirefoxRaster(f.args);t.after(()=>s.close());
  for(const change of [{capturedAt:'1970-01-01T00:00:01.000Z'},{captureSha256:''},{sessionNonce:'x'},{expectedUrl:'https://example.invalid/#r003fSession='+f.read().sessionNonce}])
    await assert.rejects(s.read({...f.read(),...change}),/stale|digest|nonce|loopback/);
  assert(!f.commands.some(x=>x[2]==='WebDriver:ExecuteScript'));
});

test('executable byte replacement cannot reuse a session receipt',async t=>{
  const f=await fixture(t),s=await raster.connectFirefoxRaster(f.args);t.after(()=>s.close());
  fs.writeFileSync(f.executablePath,'different bytes');await assert.rejects(s.read(f.read()),/executable bytes/);
});

test('wrong protocol correlation refuses connection',async t=>{
  const f=await fixture(t,{wrongId:true});await assert.rejects(raster.connectFirefoxRaster(f.args),/response.*id/);
});

test('delayed Marionette listener is retried within its startup bound',async t=>{
  const f=await fixture(t,{listenDelayMs:120}),s=await raster.connectFirefoxRaster({...f.args,timeoutMs:800});t.after(()=>s.close());
  assert.equal((await s.read(f.read())).disabledVerified,true);
  assert.equal(f.commands.filter(x=>x[2]==='WebDriver:NewSession').length,1);
});

test('a listener still absent at startup deadline refuses without indefinite retry',async t=>{
  const f=await fixture(t,{listenDelayMs:500}),started=Date.now();
  await assert.rejects(raster.connectFirefoxRaster({...f.args,timeoutMs:90}),error=>error.code==='ECONNREFUSED');
  assert(Date.now()-started<400,'startup must stay bounded');assert.equal(f.commands.length,0);
});

test('wrong initial process binding refuses connection',async t=>{
  const f=await fixture(t,{capabilities:{'moz:processID':998}});await assert.rejects(raster.connectFirefoxRaster(f.args),/process.*differs/);
});

test('hung native command has a bounded refusal and closes the socket',async t=>{
  const f=await fixture(t,{hang:'WebDriver:ExecuteScript'}),s=await raster.connectFirefoxRaster({...f.args,timeoutMs:80});t.after(()=>s.close());
  await assert.rejects(s.read(f.read()),/timeout/);
  await assert.rejects(s.read(f.read()),/closed/);
});
