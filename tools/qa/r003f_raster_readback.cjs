'use strict';
// Native Firefox observation only. No page navigation, preference readback as
// proof, WebGL substitution, or WebKit inference is performed here.
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const net=require('node:net');
const path=require('node:path');
const digest=bytes=>crypto.createHash('sha256').update(bytes).digest('hex');
const MAX_MESSAGE=1024*1024;
const MAX_CAPTURE_AGE_MS=30000;
const SCHEMA='r003f-firefox-raster-observation-v1';

// XPCOM getters execute in Marionette's native chrome context. This does not
// open about:support, about:config, or any other privileged browser page.
const NATIVE_SCRIPT=`
const Cc=Components.classes,Ci=Components.interfaces;
const app=Cc['@mozilla.org/xre/app-info;1'].getService(Ci.nsIXULAppInfo);
const runtime=app.QueryInterface(Ci.nsIXULRuntime);
const directory=Cc['@mozilla.org/file/directory_service;1'].getService(Ci.nsIProperties);
const gfx=Cc['@mozilla.org/gfx/info;1'].getService(Ci.nsIGfxInfo);
const windows=Cc['@mozilla.org/appshell/window-mediator;1'].getService(Ci.nsIWindowMediator).getEnumerator('navigator:browser');
const pages=[];
while(windows.hasMoreElements()) {
  const win=windows.getNext();
  if(win.gBrowser) for(const browser of win.gBrowser.browsers) pages.push(browser.currentURI.spec);
}
return {processId:runtime.processID,version:app.version,
  executablePath:directory.get('XREExeF',Ci.nsIFile).path,
  observedAt:Date.now(),pages,features:gfx.getFeatures(),featureLog:gfx.getFeatureLog()};
`.trim();

function checkedPort(port){assert(Number.isSafeInteger(port)&&port>0&&port<65536,'valid Marionette loopback port required');return port;}
function firefoxLaunchOptions(options,{port}) {
  checkedPort(port);
  return {...options,args:[...(options.args??[]),'--marionette'],
    env:{...process.env,...options.env,MOZ_REMOTE_ALLOW_SYSTEM_ACCESS:'1'},
    firefoxUserPrefs:{...options.firefoxUserPrefs,'marionette.port':port}};
}

class MarionetteWire {
  constructor(socket,timeoutMs){
    this.socket=socket;this.timeoutMs=timeoutMs;this.buffer=Buffer.alloc(0);this.queue=[];this.nextId=1;this.pending=null;this.closed=false;this.error=null;this.commandActive=false;
    socket.on('data',chunk=>{try{this.feed(chunk);}catch(error){this.fail(error);}});
    socket.on('error',error=>this.fail(error));socket.on('close',()=>this.fail(Error('Marionette connection closed')));
  }
  fail(error){if(this.closed)return;this.closed=true;this.error=error;this.socket.destroy();if(this.pending){const pending=this.pending;this.pending=null;clearTimeout(pending.timer);pending.reject(error);}}
  feed(chunk){
    this.buffer=Buffer.concat([this.buffer,chunk]);assert(this.buffer.length<=MAX_MESSAGE+16,'Marionette message exceeds bound');
    while(true){const colon=this.buffer.indexOf(58);if(colon<0){assert(this.buffer.length<=9,'invalid Marionette length prefix');return;}
      const prefix=this.buffer.subarray(0,colon).toString('ascii');assert(/^\d{1,9}$/.test(prefix),'invalid Marionette length prefix');
      const length=Number(prefix);assert(length>0&&length<=MAX_MESSAGE,'Marionette message exceeds bound');
      if(this.buffer.length<colon+1+length)return;
      const message=JSON.parse(this.buffer.subarray(colon+1,colon+1+length).toString('utf8'));this.buffer=this.buffer.subarray(colon+1+length);
      if(this.pending){const pending=this.pending;this.pending=null;clearTimeout(pending.timer);pending.resolve(message);}else{assert(this.queue.length===0,'unsolicited Marionette message');this.queue.push(message);}
    }
  }
  receive(){
    if(this.closed)return Promise.reject(this.error??Error('Marionette connection closed'));
    if(this.queue.length)return Promise.resolve(this.queue.shift());
    assert(!this.pending,'Marionette commands must be sequential');
    return new Promise((resolve,reject)=>{const timer=setTimeout(()=>this.fail(Error('Marionette observation timeout')),this.timeoutMs);this.pending={resolve,reject,timer};});
  }
  async command(method,args={}){
    assert(!this.closed,'Marionette connection closed');assert(!this.commandActive,'Marionette commands must be sequential');this.commandActive=true;
    try{
      const id=this.nextId++,body=Buffer.from(JSON.stringify([0,id,method,args]));
      const reply=this.receive();this.socket.write(Buffer.concat([Buffer.from(body.length+':'),body]));
      const value=await reply;assert(Array.isArray(value)&&value.length===4&&value[0]===1&&value[1]===id,'Marionette response id differs');
      assert(value[2]===null,'Marionette command refused: '+String(value[2]?.error??'unknown'));return value[3];
    }catch(error){this.fail(error);throw error;}finally{this.commandActive=false;}
  }
  close(){this.fail(Error('Marionette connection closed'));}
}

function sameExecutable(left,right){
  const a=path.resolve(left),b=path.resolve(right);return process.platform==='win32'?a.toLowerCase()===b.toLowerCase():a===b;
}
function checkReadInput(input,now){
  assert(input&&typeof input==='object','capture binding required');
  assert(typeof input.attemptId==='string'&&/^[a-z0-9][a-z0-9_-]*$/.test(input.attemptId),'capture attempt identity required');
  assert(/^[a-f0-9]{64}$/.test(input.captureSha256),'exact capture digest required');
  assert(/^[a-f0-9]{48}$/.test(input.sessionNonce),'session nonce required');
  assert(['default','disabled'].includes(input.requested),'raster request must be default or disabled');
  const capturedAt=Date.parse(input.capturedAt);assert(Number.isFinite(capturedAt)&&capturedAt<=now&&now-capturedAt<=MAX_CAPTURE_AGE_MS,'capture is stale or not yet observed');
  const url=new URL(input.expectedUrl);assert(url.protocol==='http:'&&['127.0.0.1','[::1]','localhost'].includes(url.hostname),'capture URL must be loopback');
  const fragment=new URLSearchParams(url.hash.slice(1));assert.deepEqual(fragment.getAll('r003fSession'),[input.sessionNonce],'capture URL session nonce differs');
  return capturedAt;
}

async function connectWire(port,timeoutMs){
  const deadline=Date.now()+timeoutMs;let lastError;
  do {
    const socket=net.createConnection({host:'127.0.0.1',port});
    const wire=new MarionetteWire(socket,Math.max(1,deadline-Date.now()));
    try {
      const hello=await wire.receive();
      assert(hello?.applicationType==='gecko'&&hello.marionetteProtocol===3,'unsupported Marionette protocol');
      wire.timeoutMs=timeoutMs;return wire;
    }catch(error){
      wire.close();lastError=error;
      // Juggler can become ready before the separate Marionette TCP listener.
      // Only a refused connection is eligible for this bounded startup retry.
      if(error.code!=='ECONNREFUSED'||Date.now()>=deadline)throw error;
      await new Promise(resolve=>setTimeout(resolve,Math.min(50,deadline-Date.now())));
    }
  }while(Date.now()<deadline);
  throw lastError;
}

async function connectFirefoxRaster({port,processId,executablePath,version,timeoutMs=5000}){
  checkedPort(port);assert(Number.isSafeInteger(processId)&&processId>0,'actual browser process id required');
  assert(typeof version==='string'&&version.length>0,'exact browser version required');
  assert(typeof executablePath==='string'&&path.isAbsolute(executablePath),'actual browser executable required');
  assert(Number.isSafeInteger(timeoutMs)&&timeoutMs>0&&timeoutMs<=30000,'bounded native readback timeout required');
  const executableSha256=digest(fs.readFileSync(executablePath));
  const wire=await connectWire(port,timeoutMs);
  let sessionId;
  try{
    // Marionette's native NewSession takes its direct capability object, not
    // WebDriver HTTP alwaysMatch/firstMatch wrappers.
    const session=await wire.command('WebDriver:NewSession',{strictFileInteractability:true});
    assert.equal(session.capabilities?.['moz:processID'],processId,'browser process identity differs');
    assert.equal(session.capabilities?.browserVersion,version,'browser version differs');
    assert(typeof session.sessionId==='string'&&session.sessionId.length>0,'native session identity absent');sessionId=session.sessionId;
    await wire.command('Marionette:SetContext',{value:'chrome'});
  }catch(error){wire.close();throw error;}
  let reading=false;
  return {
    sessionId,processId,executableSha256,
    async read(input){
      assert(!wire.closed,'Marionette connection closed');assert(!reading,'native observations must be sequential');reading=true;
      try{
        const startedAt=Date.now(),capturedAt=checkReadInput(input,startedAt);
        assert.equal(digest(fs.readFileSync(executablePath)),executableSha256,'browser executable bytes differ');
        const result=await wire.command('WebDriver:ExecuteScript',{script:NATIVE_SCRIPT,args:[],newSandbox:true,sandbox:'default',line:1,filename:'r003f-raster-native-readback'});
        const raw=result?.value,completedAt=Date.now();assert(raw&&typeof raw==='object','native observation absent');
        assert.equal(raw.processId,processId,'native process identity differs');assert.equal(raw.version,version,'native version differs');
        assert(typeof raw.executablePath==='string'&&sameExecutable(raw.executablePath,executablePath),'native executable differs');
        assert(Array.isArray(raw.pages)&&raw.pages.filter(url=>url===input.expectedUrl).length===1,'bound native page absent or ambiguous');
        assert(Number.isFinite(raw.observedAt)&&raw.observedAt>=startedAt-2000&&raw.observedAt<=completedAt+2000&&raw.observedAt>=capturedAt,'native observation is stale or future-dated');
        const compositor=raw.features?.compositor;
        assert(compositor!=='none','native compositor uninitialized');
        assert(['webrender','webrender_software','webrender_software_d3d11'].includes(compositor),'unsupported native compositor');
        const software=compositor.startsWith('webrender_software');
        const observed={compositor,features:raw.features,featureLog:raw.featureLog};
        return {schemaVersion:SCHEMA,requested:input.requested,engine:'firefox',version,processId,sessionId,executableSha256,
          attemptId:input.attemptId,captureSha256:input.captureSha256,capturedAt:input.capturedAt,sessionNonce:input.sessionNonce,
          pageUrlSha256:digest(input.expectedUrl),observedAt:new Date(raw.observedAt).toISOString(),
          observationSource:'Marionette.nsIGfxInfo.getFeatures',nativeScriptSha256:digest(NATIVE_SCRIPT),
          nativeObservationSha256:digest(JSON.stringify(observed)),observed,
          actualMode:software?'software':'enabled-rasterization',modeVerified:true,disabledVerified:software,enabledVerified:!software,
          scope:'Native compositor mode after the bound capture; software WebRender may still use D3D11 compositing.'};
      }finally{reading=false;}
    },
    async close(){
      if(wire.closed)return {status:'closed'};
      try{await wire.command('WebDriver:DeleteSession');return {status:'closed'};}
      catch(error){return {status:'closed',cleanupError:error.message};}
      finally{wire.close();}
    },
  };
}

module.exports={SCHEMA,NATIVE_SCRIPT,MAX_CAPTURE_AGE_MS,firefoxLaunchOptions,connectFirefoxRaster};
