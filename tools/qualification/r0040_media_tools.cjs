'use strict';
// Qualification setup only. The workflow invokes provision(), whose release allowlist cannot be overridden.
// acquireVerifiedSet() is the shared byte-verification engine used with tiny offline source-control fixtures.
const fs=require('node:fs'),fsp=fs.promises,path=require('node:path'),crypto=require('node:crypto');
const {execFile}=require('node:child_process'),{performance}=require('node:perf_hooks');
const RELEASE=Object.freeze({repository:'eugeneware/ffmpeg-static',tag:'b6.1.1',id:262550235,executableVersion:'7.0.2'});
const BASE='https://github.com/eugeneware/ffmpeg-static/releases/download/b6.1.1/';
const ASSETS=Object.freeze([
  {name:'ffmpeg-linux-x64',file:'ffmpeg',assetId:316528533,role:'executable',size:79826272,sha256:'e7e7fb30477f717e6f55f9180a70386c62677ef8a4d4d1a5d948f4098aa3eb99'},
  {name:'ffprobe-linux-x64',file:'ffprobe',assetId:316529396,role:'executable',size:79665792,sha256:'4f231a1960d83e403d08f7971e271707bec278a9ae18e21b8b5b03186668450d'},
  {name:'linux-x64.LICENSE',file:'linux-x64.LICENSE',assetId:316529924,role:'license',size:35147,sha256:'8ceb4b9ee5adedde47b31e975c1d90c73ad27b6b165a1dcd80c7c545eb65b903'},
  {name:'linux-x64.README',file:'linux-x64.README',assetId:316529927,role:'readme',size:2235,sha256:'72f4b1b06d419d22ace6e7cc75f06826f90737345aa0b1736158929f4aacc537'}
].map(a=>Object.freeze({...a,url:BASE+a.name})));
const LIMITS=Object.freeze({assetTimeoutMs:120000,setupTimeoutMs:300000,versionTimeoutMs:10000,maxRedirects:5,maxVersionBytes:262144});
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
function fail(code,message){return Object.assign(new Error(message),{code});}
function need(value,code,message){if(!value)throw fail(code,message);}
function assertSupportedHost({platform,arch}){need(platform==='linux'&&arch==='x64','MEDIA_HOST','The pinned media-tool setup supports Linux/x64 only.');}
function validateManifest(assets){
  need(Array.isArray(assets)&&assets.length===ASSETS.length,'MEDIA_MANIFEST','The complete four-asset set is required.');
  for(let i=0;i<ASSETS.length;i++){
    const a=assets[i],p=ASSETS[i];
    need(a&&a.name===p.name&&a.file===p.file&&a.url===p.url&&a.role===p.role&&a.assetId===p.assetId,
      'MEDIA_MANIFEST','Only the fixed release asset names, URLs and roles are admitted.');
    need(Number.isSafeInteger(a.size)&&a.size>0&&a.size<=p.size&&/^[a-f0-9]{64}$/.test(a.sha256),
      'MEDIA_MANIFEST','An exact bounded byte size and SHA-256 are required.');
  }
}
function boundedLimit(value,maximum){need(Number.isInteger(value)&&value>0&&value<=maximum,'MEDIA_LIMIT','A positive setup bound cannot exceed its fixed maximum.');return value;}
function abortRace(promise,signal){
  if(signal.aborted)return Promise.reject(signal.reason);
  return new Promise((resolve,reject)=>{
    const abort=()=>{cleanup();reject(signal.reason);},cleanup=()=>signal.removeEventListener('abort',abort);
    signal.addEventListener('abort',abort,{once:true});
    Promise.resolve(promise).then(v=>{cleanup();resolve(v);},e=>{cleanup();reject(e);});
  });
}
function cancel(body){if(body)Promise.resolve(body.cancel()).catch(()=>{});}
function redirectURL(location,current){
  let u;try{u=new URL(location,current);}catch{throw fail('MEDIA_REDIRECT','The release response contained an invalid redirect.');}
  need(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&
    ['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com'].includes(u.hostname),
    'MEDIA_REDIRECT','The release redirect left the credential-free HTTPS GitHub asset hosts.');
  return u.href;
}
async function downloadVerified(asset,destination,{fetchImpl=globalThis.fetch,timeoutMs=LIMITS.assetTimeoutMs}={}){
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(fail('MEDIA_TIMEOUT','The original asset acquisition deadline expired.')),timeoutMs);
  let handle,reader,response,complete=false;
  try{
    let url=asset.url;
    for(let redirects=0;;redirects++){
      // Deliberately no github client, environment token, Authorization, Cookie, or ambient credentials.
      response=await abortRace(fetchImpl(url,{method:'GET',redirect:'manual',credentials:'omit',cache:'no-store',signal:controller.signal,
        headers:{Accept:'application/octet-stream','Accept-Encoding':'identity','User-Agent':'salah-widget-r0040-media-setup'}}),controller.signal);
      if([301,302,303,307,308].includes(response.status)){
        cancel(response.body);need(redirects<LIMITS.maxRedirects,'MEDIA_REDIRECT','The fixed redirect limit was reached.');
        const location=response.headers.get('location');need(location,'MEDIA_REDIRECT','The release redirect omitted its location.');url=redirectURL(location,url);continue;
      }
      need(response.status===200,'MEDIA_HTTP','A complete HTTP 200 release asset is required.');break;
    }
    const length=response.headers.get('content-length'),encoding=response.headers.get('content-encoding');
    need(length===null||(/^\d+$/.test(length)&&Number(length)===asset.size),'MEDIA_HEADERS','The declared release asset length differs from the pinned size.');
    need(encoding===null||encoding.toLowerCase()==='identity','MEDIA_HEADERS','Encoded release responses are not admitted.');
    need(response.body&&typeof response.body.getReader==='function','MEDIA_HTTP','The release asset has no readable byte stream.');
    handle=await fsp.open(destination,'wx',0o600);reader=response.body.getReader();
    const digest=crypto.createHash('sha256');let size=0;
    for(;;){
      const item=await abortRace(reader.read(),controller.signal);if(item.done)break;
      need(item.value instanceof Uint8Array,'MEDIA_STREAM','The release stream did not contain bytes.');
      size+=item.value.byteLength;need(size<=asset.size,'MEDIA_OVERSIZE','The release stream exceeded its pinned byte size.');
      digest.update(item.value);let offset=0;
      while(offset<item.value.byteLength){const written=await handle.write(item.value,offset,item.value.byteLength-offset);need(written.bytesWritten>0,'MEDIA_WRITE','The owned asset write did not progress.');offset+=written.bytesWritten;}
    }
    need(size===asset.size,'MEDIA_SIZE','The release stream ended before its pinned byte size.');
    const sha256=digest.digest('hex');need(sha256===asset.sha256,'MEDIA_DIGEST','The release bytes differ from the pinned SHA-256.');
    await handle.close();handle=null;complete=true;
    return {name:asset.name,file:asset.file,assetId:asset.assetId,url:asset.url,size,sha256,verified:true};
  }catch(error){
    if(controller.signal.aborted)throw controller.signal.reason;
    if(error&&String(error.code||'').startsWith('MEDIA_'))throw error;
    throw fail('MEDIA_TRANSPORT','The bounded release transport or owned file operation failed.');
  }finally{
    clearTimeout(timer);if(reader){Promise.resolve(reader.cancel()).catch(()=>{});}else if(response)cancel(response.body);
    if(handle)await handle.close().catch(()=>{});
    if(!complete)await fsp.unlink(destination).catch(()=>{});
  }
}
async function verifyOwnedFile(file,asset){
  const stat=await fsp.lstat(file);need(stat.isFile()&&!stat.isSymbolicLink()&&stat.size===asset.size,'MEDIA_SIZE','An owned asset changed type or size before execution.');
  const digest=crypto.createHash('sha256');let size=0;
  for await(const bytes of fs.createReadStream(file)){size+=bytes.length;need(size<=asset.size,'MEDIA_OVERSIZE','An owned asset grew before execution.');digest.update(bytes);}
  need(size===asset.size&&digest.digest('hex')===asset.sha256,'MEDIA_DIGEST','An owned asset changed after acquisition.');
}
function defaultRunVersion(file,args,{timeoutMs}){
  return new Promise((resolve,reject)=>execFile(file,args,{encoding:'utf8',timeout:timeoutMs,killSignal:'SIGKILL',maxBuffer:LIMITS.maxVersionBytes,
    windowsHide:true,env:{PATH:process.env.PATH||'',LANG:'C',LC_ALL:'C'}},(error,stdout,stderr)=>{
    if(error)reject(fail('MEDIA_VERSION','A verified executable failed its bounded version invocation.'));
    else resolve({stdout,stderr,exitCode:0});
  }));
}
function isWithin(root,file){const rel=path.relative(root,file);return rel!==''&&!rel.startsWith('..'+path.sep)&&rel!=='..'&&!path.isAbsolute(rel);}
async function prepareReceiptDirectory(runnerTemp,receiptDir){
  need(path.isAbsolute(runnerTemp)&&path.isAbsolute(receiptDir),'MEDIA_DIRECTORY','Absolute runner-owned temporary paths are required.');
  const logicalRoot=path.resolve(runnerTemp),logicalReceipt=path.resolve(receiptDir);
  need(isWithin(logicalRoot,logicalReceipt),'MEDIA_DIRECTORY','The receipt must stay below RUNNER_TEMP.');
  const realRoot=await fsp.realpath(logicalRoot),target=path.join(realRoot,path.relative(logicalRoot,logicalReceipt));
  await fsp.mkdir(path.dirname(target),{recursive:true});
  const parent=await fsp.realpath(path.dirname(target));need(parent===realRoot||isWithin(realRoot,parent),'MEDIA_DIRECTORY','The receipt parent escapes RUNNER_TEMP.');
  try{await fsp.mkdir(target,{mode:0o700});}catch{throw fail('MEDIA_DIRECTORY','A fresh owned receipt directory is required.');}
  return {realRoot,receiptDir:target};
}
async function acquireVerifiedSet({runnerTemp,receiptDir,gateSha,assets=ASSETS,fetchImpl=globalThis.fetch,runVersion=defaultRunVersion,addPath,
  assetTimeoutMs=LIMITS.assetTimeoutMs,setupTimeoutMs=LIMITS.setupTimeoutMs}){
  validateManifest(assets);boundedLimit(assetTimeoutMs,LIMITS.assetTimeoutMs);boundedLimit(setupTimeoutMs,LIMITS.setupTimeoutMs);
  need(typeof addPath==='function'&&typeof fetchImpl==='function'&&typeof runVersion==='function','MEDIA_ADAPTER','Setup requires transport, version and PATH functions.');
  need(/^[a-f0-9]{40}$/.test(gateSha),'MEDIA_IDENTITY','The exact gate commit SHA is required.');
  const paths=await prepareReceiptDirectory(runnerTemp,receiptDir),started=performance.now(),deadline=started+setupTimeoutMs;
  const receipt={schema:'r0040-ci-media-tools-v1',status:'ACQUIRING',gateSha,release:RELEASE,
    provisionerSha256:hash(await fsp.readFile(__filename)),setupScope:'qualification prerequisite only; no product or population verdict',
    productQualified:false,assets:[],versions:{},executionStarted:false,pathPublicationAttempted:false,pathPublished:false};
  const writeReceipt=()=>fsp.writeFile(path.join(paths.receiptDir,'receipt.json'),JSON.stringify(receipt,null,2)+'\n',{mode:0o600});
  const remaining=max=>{const ms=Math.floor(deadline-performance.now());need(ms>0,'MEDIA_TIMEOUT','The original complete-setup deadline expired.');return Math.min(max,ms);};
  let installDir;
  try{
    await writeReceipt();installDir=await fsp.mkdtemp(path.join(paths.realRoot,'r0040-media-tools-'));await fsp.chmod(installDir,0o700);
    for(const asset of assets){receipt.assets.push(await downloadVerified(asset,path.join(installDir,asset.file),{fetchImpl,timeoutMs:remaining(assetTimeoutMs)}));await writeReceipt();}
    // Both executables and the license/readme must pass, including a fresh disk read, before any chmod/exec.
    for(const asset of assets){remaining(LIMITS.assetTimeoutMs);await verifyOwnedFile(path.join(installDir,asset.file),asset);}
    receipt.status='BYTES_VERIFIED';await writeReceipt();
    for(const asset of assets.filter(a=>a.role!=='executable'))await fsp.copyFile(path.join(installDir,asset.file),path.join(paths.receiptDir,asset.file),fs.constants.COPYFILE_EXCL);
    for(const asset of assets.filter(a=>a.role==='executable')){
      const file=path.join(installDir,asset.file);await fsp.chmod(file,0o700);receipt.executionStarted=true;await writeReceipt();
      let output;try{output=await runVersion(file,['-version'],{timeoutMs:remaining(LIMITS.versionTimeoutMs)});}catch{throw fail('MEDIA_VERSION','A verified executable failed its bounded version invocation.');}
      need(output&&output.exitCode===0&&typeof output.stdout==='string'&&typeof output.stderr==='string'&&
        Buffer.byteLength(output.stdout)+Buffer.byteLength(output.stderr)<=LIMITS.maxVersionBytes,'MEDIA_VERSION','The version invocation failed or exceeded its output bound.');
      const log=output.stdout+output.stderr,firstLine=output.stdout.split(/\r?\n/,1)[0],logName=asset.file+'-version.log';
      await fsp.writeFile(path.join(paths.receiptDir,logName),log,{flag:'wx',mode:0o600});
      need(new RegExp('^'+asset.file+' version 7\\.0\\.2(?:[-\\s]|$)').test(firstLine),'MEDIA_VERSION','The executable does not report the pinned 7.0.2 version.');
      receipt.versions[asset.file]={firstLine,log:logName,logSha256:hash(log)};await writeReceipt();
    }
    remaining(LIMITS.versionTimeoutMs);receipt.status='VERIFIED';receipt.pathPublicationAttempted=true;await writeReceipt();
    try{await addPath(installDir);}catch{throw fail('MEDIA_PATH','PATH publication of the verified media tools failed.');}
    receipt.pathPublished=true;receipt.status='READY';receipt.elapsedMs=Math.round(performance.now()-started);await writeReceipt();
    return receipt;
  }catch(error){
    receipt.status='FAIL';receipt.error={code:String(error.code||'MEDIA_SETUP'),message:String(error.code||'').startsWith('MEDIA_')?error.message:'The owned setup operation failed.'};
    receipt.elapsedMs=Math.round(performance.now()-started);
    if(installDir)await fsp.rm(installDir,{recursive:true,force:true}).catch(()=>{receipt.cleanupFailed=true;});
    try{await writeReceipt();}catch{receipt.receiptWriteFailed=true;}
    throw error;
  }
}
async function provision({runnerTemp,receiptDir,gateSha,addPath}){
  assertSupportedHost({platform:process.platform,arch:process.arch});
  return acquireVerifiedSet({runnerTemp,receiptDir,gateSha,addPath,assets:ASSETS});
}
module.exports={RELEASE,ASSETS,LIMITS,assertSupportedHost,downloadVerified,acquireVerifiedSet,provision};
