'use strict';
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const http = require('node:http');
const assert = require('node:assert/strict');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const FLAGS = ['--playwright-root','--executable','--expected-executable-sha256','--out','--owner-file'];
function parseOptions(argv) {
  assert.equal(argv.length,10,'Exactly five named argument/value pairs are required');
  const values={};
  for(let i=0;i<argv.length;i+=2){
    assert(FLAGS.includes(argv[i]) && !Object.hasOwn(values,argv[i]),'Unknown or duplicate argument');
    assert(typeof argv[i+1]==='string' && argv[i+1].length>0,'Argument value is required');
    values[argv[i]]=argv[i+1];
  }
  for(const key of FLAGS.filter(key=>key!=='--expected-executable-sha256'))
    assert(path.isAbsolute(values[key]),key+' must be absolute');
  assert(/^[a-f0-9]{64}$/.test(values['--expected-executable-sha256']),'Expected executable SHA-256 must be lowercase hexadecimal');
  return {playwrightRoot:values['--playwright-root'],executable:values['--executable'],
    expectedExecutableSha256:values['--expected-executable-sha256'],out:values['--out'],ownerFile:values['--owner-file']};
}
function admit(options) {
  assert(!fs.existsSync(options.out),'Output must be fresh');
  assert(fs.statSync(options.executable).isFile(),'Executable must be a regular file');
  const executableSha256=sha(fs.readFileSync(options.executable));
  assert.equal(executableSha256,options.expectedExecutableSha256,'Executable SHA-256 differs');
  const packageFile=path.join(options.playwrightRoot,'package.json');
  const packageInfo=JSON.parse(fs.readFileSync(packageFile,'utf8'));
  assert.equal(packageInfo.name,'playwright','Explicit Playwright package root required');
  const ownerText=fs.readFileSync(options.ownerFile,'utf8');
  const owner=/^R0040 [^\r\n]+ \/ PID (\d+) \/ [^\r\n]+$/.exec(ownerText.trimEnd());
  assert(owner && Number(owner[1])===process.ppid,'Owner must identify the live direct supervising parent');
  assert(path.basename(options.ownerFile)==='owner.txt','Expected owner.txt in the acquired lock directory');
  assert(fs.statSync(path.dirname(options.ownerFile)).isDirectory(),'Held lock directory is required');
  return {executableSha256,playwrightVersion:packageInfo.version,playwrightPackageSha256:sha(fs.readFileSync(packageFile)),
    ownerText,ownerSha256:sha(Buffer.from(ownerText))};
}
function processIdentity(pid) {
  const raw=fs.readFileSync(`/proc/${pid}/stat`,'utf8');
  const fields=raw.slice(raw.lastIndexOf(')')+2).trim().split(/\s+/);
  return {pid,ppid:Number(fields[1]),pgid:Number(fields[2]),sid:Number(fields[3]),startTicks:fields[19],
    bootId:fs.readFileSync('/proc/sys/kernel/random/boot_id','utf8').trim(),
    executable:fs.readlinkSync(`/proc/${pid}/exe`)};
}
async function run(options) {
const admission=admit(options);
const {chromium} = require(options.playwrightRoot);
const dir = options.out;
const exe = options.executable;
fs.mkdirSync(dir);

const report = {schema:'r0040-native-venue-capability/2',browserVariant:'official chrome-headless-shell',startedUtc:new Date().toISOString(),scope:'Empty controlled cloud page and Canvas2D capability only; no product, physical display, L1, low-end device or human evidence.',node:process.version,nodeExecutable:process.execPath,playwrightVersion:admission.playwrightVersion,playwrightRoot:options.playwrightRoot,playwrightPackageSha256:admission.playwrightPackageSha256,expectedExecutableSha256:options.expectedExecutableSha256,ownerFile:options.ownerFile,ownerSha256:admission.ownerSha256,supervisorPid:process.ppid,networkObservationScope:'Page routes and rejecting proxy only; not a process-wide F-NET monitor',executable:exe,executableSha256:sha(fs.readFileSync(exe)),proxyBlocked:[],contentRequests:[],routeBlocked:[],steps:[],completed:false};
const proxy = http.createServer((req,res) => {report.proxyBlocked.push({method:req.method,url:req.url});res.writeHead(403);res.end('blocked');});
proxy.on('connect',(req,socket)=>{report.proxyBlocked.push({method:'CONNECT',url:req.url});socket.end('HTTP/1.1 403 Forbidden\r\n\r\n');});
let server,browser,context,child,lease;
 try {
  await new Promise(resolve=>proxy.listen(0,'127.0.0.1',resolve));
  server = await chromium.launchServer({executablePath:exe,headless:true,host:'127.0.0.1',timeout:15000,proxy:{server:'http://127.0.0.1:'+proxy.address().port,bypass:'<-loopback>'},args:['--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1 , EXCLUDE localhost','--disable-background-networking','--dns-prefetch-disable','--no-pings','--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--webrtc-ip-handling-policy=disable_non_proxied_udp','--disable-component-update','--disable-domain-reliability','--disable-sync','--disable-features=NetworkPrediction,OptimizationHints,MediaRouter']});
  child=server.process();report.browserPid=child.pid;
  report.browserProcessIdentity=processIdentity(child.pid);report.launchArgv=child.spawnargs;
  lease={schema:'r0040-portable-capability-lease/1',browserPid:child.pid,browserProcessIdentity:report.browserProcessIdentity,
    supervisorPid:process.ppid,ownerSha256:admission.ownerSha256,acquiredUtc:new Date().toISOString(),released:false};
  fs.writeFileSync(path.join(dir,'lease.json'),JSON.stringify(lease,null,2)+'\n',{flag:'wx'});
  browser=await chromium.connect(server.wsEndpoint(),{timeout:10000});
  report.browserVersion=browser.version();report.steps.push('launch-and-connect');
  const cdp=await browser.newBrowserCDPSession();
  report.browserIdentity=await cdp.send('Browser.getVersion');
  report.systemInfo=await cdp.send('SystemInfo.getInfo');await cdp.detach();
  context=await browser.newContext({viewport:{width:256,height:256},deviceScaleFactor:1,serviceWorkers:'block'});
  await context.route('**/*',async route=>{report.routeBlocked.push(route.request().url());await route.abort('blockedbyclient');});
  context.on('request',r=>report.contentRequests.push(r.url()));
  const page=await context.newPage();
  await page.setContent('<!doctype html><meta charset="utf-8"><title>R0040 capability</title><canvas id="canvas" width="128" height="128"></canvas>',{timeout:10000});
  report.canvas=await page.evaluate(()=>{
   const c=document.querySelector('canvas'),ctx=c.getContext('2d');
   if(!ctx)throw new Error('Canvas2D unavailable');
   ctx.clearRect(0,0,128,128);ctx.strokeStyle='rgba(255,255,255,0.5)';ctx.lineWidth=.5;ctx.lineCap='butt';ctx.beginPath();ctx.moveTo(32,64);ctx.lineTo(64,64);ctx.stroke();
   const data=ctx.getImageData(0,0,128,128).data;
   let nonzero=0,sum=0;for(let i=3;i<data.length;i+=4){if(data[i])nonzero++;sum+=data[i];}
   return {devicePixelRatio,width:c.width,height:c.height,nonzeroAlphaPixels:nonzero,alphaByteSum:sum,rgba:Array.from(data),png:c.toDataURL('image/png'),userAgent:navigator.userAgent};
  });
  assert.equal(report.canvas.devicePixelRatio,1);assert(report.canvas.nonzeroAlphaPixels>0);assert(report.canvas.alphaByteSum>0);
  const rgba=Buffer.from(report.canvas.rgba),png=Buffer.from(report.canvas.png.split(',')[1],'base64');
  fs.writeFileSync(path.join(dir,'capability-canvas.rgba'),rgba,{flag:'wx'});fs.writeFileSync(path.join(dir,'capability-canvas.png'),png,{flag:'wx'});
  report.canvas.rgbaSha256=sha(rgba);report.canvas.pngSha256=sha(png);delete report.canvas.rgba;delete report.canvas.png;
  report.steps.push('native-canvas2d-pixel-readback-and-png');
  report.externalNegative=await page.evaluate(async()=>{try{await fetch('https://r0040-capability.invalid/blocked');return 'unexpected-success';}catch{return 'blocked';}});
  assert.equal(report.externalNegative,'blocked');assert(report.routeBlocked.includes('https://r0040-capability.invalid/blocked'));
  report.steps.push('context-route-negative-control');report.completed=true;
 } catch(error){report.error={name:error.name,message:error.message};process.exitCode=2;}
 finally {
  if(context)await context.close().catch(error=>{report.contextCloseError=error.message;});
  if(browser)await browser.close().catch(error=>{report.browserCloseError=error.message;});
  if(server)await server.close().catch(error=>{report.serverCloseError=error.message;});
  await new Promise(resolve=>proxy.close(resolve));
  report.childExited=!child||child.exitCode!==null||child.signalCode!==null;report.childExitCode=child?.exitCode??null;report.childSignal=child?.signalCode??null;
  if(!report.childExited||report.contextCloseError||report.browserCloseError||report.serverCloseError){report.completed=false;process.exitCode=2;}
  try{assert.equal(fs.readFileSync(options.ownerFile,'utf8'),admission.ownerText,'Shared owner changed');}
  catch(error){report.ownerIntegrityError=error.message;report.completed=false;process.exitCode=2;}
  report.finishedUtc=new Date().toISOString();report.scriptSha256=sha(fs.readFileSync(__filename));
  if(lease){lease.released=report.childExited;lease.releasedUtc=report.finishedUtc;lease.childExitCode=report.childExitCode;lease.childSignal=report.childSignal;
    fs.writeFileSync(path.join(dir,'lease.json'),JSON.stringify(lease,null,2)+'\n');}
  fs.writeFileSync(path.join(dir,'capability-receipt.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({completed:report.completed,browserVersion:report.browserVersion,steps:report.steps,canvas:report.canvas,childExited:report.childExited,error:report.error}));
 }
}
if(require.main===module)run(parseOptions(process.argv.slice(2))).catch(error=>{console.error(error.message);process.exitCode=2;});
module.exports={parseOptions,admit,processIdentity};
