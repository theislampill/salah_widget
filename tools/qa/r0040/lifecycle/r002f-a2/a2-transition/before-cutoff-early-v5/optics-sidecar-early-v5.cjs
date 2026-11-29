'use strict';
// Passive observation only. No rendering, clock advancement, timers, publication,
// weather adoption or acceptance decision is performed by this module.
const fs=require('fs'),path=require('path'),crypto=require('crypto');
const sha=value=>crypto.createHash('sha256').update(value).digest('hex');
const SOURCE_CHUNKS={
 foreground:{start:'class NativeForegroundCapture{',end:'/** Exact dirty-input guard',sha256:'3aa5621dd6477a06486f3a3fcdbdb418ef430719139e6789040e3fb9e382a578'},
 solar:{start:'class NativeSolarMaskSurface{',end:'function nativeForeground(base',sha256:'c6d170e797c9e5ff1c3f002483c4d475950515fe018b679e23b04d2b39aecab3'},
 preview:{start:'function startNativeSkyPreview(){',end:'// real-sky/native-first-paint.mjs',sha256:'0f30e779fda29f990e7d845cb10a9861d86c53ef7a1e69ec5369b8534a5fe4e4'},
 receipt:{start:'function cloudPublicationReceipt(){',end:'\nfunction cloudAuthorityMode',sha256:'cb18bb1c05da44c2c5bf003e67e6da0a8c51632689fd4c9a46fdcd29c6778086'},
 nativeScalar:{start:'function cloudRasterDisplayWeight(){',end:'\nfunction physicalCloudCoverage',sha256:'75349b6aee7862e850bc25c07e6cf263a757997cb8eab9fd20fe5e535a7a3d95'}
};
const SITE_MARKERS={
 cloudDraw:'cx.drawImage(cloud,0,0,325,530)',
 cloudRead:'const cloudRGBA=cx.getImageData(0,0,325,rows).data',
 previewCapture:'capture=foreground.capture(rows);',
 effectiveSlice:'if(opticalWeight!==null)cloudRGBA=cloudRGBA.slice();',
 maskWrite:'this.sx.putImageData(new ImageData(mask,325,rows),0,0);',
 maskExport:'this.solar.toDataURL()',
 foregroundImage:'const image=new ImageData(bytes,325,rows);',
 foregroundWrite:"ctx.putImageData(image,0,0);card.style.setProperty('--native-sun-cloud-mask',solarMask);"
};
function bindSource(root,indexOverride){
 const file=indexOverride||path.join(root,'index.html'),bytes=fs.readFileSync(file),source=bytes.toString('utf8');
 const contract={schema:'r002fa2-optics-source-early-v5',reviewedOriginTree:'01087153e4c1adf620cf1c32976648fa19abe7f5',
  servedIndexSha256:sha(bytes),valid:true,chunks:{},sites:{},failures:[]};
 for(const [name,spec] of Object.entries(SOURCE_CHUNKS)){
  const first=source.indexOf(spec.start),last=source.indexOf(spec.start,first+1),end=source.indexOf(spec.end,first);
  const observed=first>=0&&last<0&&end>first?sha(source.slice(first,end).trimEnd()):null;
  contract.chunks[name]={observed,expected:spec.sha256};
  if(observed!==spec.sha256)contract.failures.push('unreviewed or missing source chunk: '+name);
 }
 for(const [name,marker] of Object.entries(SITE_MARKERS)){
  const at=source.indexOf(marker),another=source.indexOf(marker,at+1);
  if(at<0||another>=0)contract.failures.push('missing or ambiguous call site: '+name);
  else contract.sites[name]={line:source.slice(0,at).split('\n').length};
 }
 contract.valid=contract.failures.length===0;
 return contract;
}

// Passed to addInitScript as a serialized function; all browser helpers must be
// inside it. The platform calls always execute exactly once with their original
// arguments. Observer failures are recorded and never thrown into product code.
function installOpticsObserver({B,contract,indexURL}){
 const targets=[100,200],saved=new Map(),issues=[];
 const active=()=>{const t=Date.now()-B;return t>=-200&&t<=200;};
 const stamp=()=>({t:Date.now()-B,mono:performance.now()});
 const clone=value=>value==null?null:structuredClone(value);
 const error=(label,e)=>{if(issues.length<16)issues.push({label,message:String(e?.message??e),...stamp()});};
 const observe=(label,fn)=>{try{return fn();}catch(e){error(label,e);return null;}};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 // Accept one CSS URL only, then compare the resolved resource in full. The
 // fragment is an exact DOM ID; a prefix, another document, or a URL list is
 // not the same mask. CSS escapes outside this narrow observed form fail closed.
 const exactPreviewMask=value=>{
  if(typeof value!=='string')return false;
  const match=/^url\(\s*(?:"([^"\\\r\n]*)"|'([^'\\\r\n]*)'|([^\s"'()\\]+))\s*\)$/i.exec(value.trim());
  if(!match)return false;
  try{
   const expected=new URL(indexURL);expected.hash='salah-solar-mask-preview';
   return new URL(match[1]??match[2]??match[3],indexURL).href===expected.href;
  }catch{return false;}
 };
 const trace=()=>String(new Error().stack??'');
 const site=(stack,key)=>{
  const line=contract.sites[key]?.line;
  return !!line&&stack.split('\n').some(row=>row.includes(indexURL+':'+line+':'));
 };
 const state=()=>window.SalahSkyPreview?.state??null;
 const receipt=()=>typeof cloudPublicationReceipt==='function'?cloudPublicationReceipt():null;
 const scalar=()=>typeof cloudRasterDisplayWeight==='function'?cloudRasterDisplayWeight():null;
 const physicalColumns=()=>typeof _colDens!=='undefined'&&_colDens?Array.from(_colDens):null;
 const rasterReceiptSame=()=>typeof _a2CloudRasterView!=='undefined'&&!!_a2CloudRasterView&&_a2CloudRasterView.receipt===receipt();
 const compactState=s=>s?{status:s.status,draws:s.draws,utcMs:s.utcMs,publication:clone(s.publication),blend:clone(s.blend),
  composition:s.composition?{updatedRows:s.composition.updatedRows,cloudAuthority:clone(s.composition.cloudAuthority),
   cloudDisplayWeight:s.composition.cloudDisplayWeight,cloudOpticalColumns:s.composition.cloudOpticalColumns?Array.from(s.composition.cloudOpticalColumns):null,
   opticalCloud:s.composition.opticalCloud?{weight:s.composition.opticalCloud.weight,columnAlpha:Array.from(s.composition.opticalCloud.columnAlpha)}:null}:null}:null;
 const encode=a=>{let text='';for(let i=0;i<a.length;i+=16384)text+=String.fromCharCode(...a.subarray(i,i+16384));return btoa(text);};
 let sequence=0,current=null,lastWrite=null;
 const preparations=[],cloudCanvases=new WeakMap(),maskCanvases=new WeakMap(),imageOwners=new WeakMap();
 const meta=p=>p?{id:p.id,phase:p.phase,read:p.read,rows:p.rows,sourceCopy:p.sourceCopy,
  rawReceipt:p.rawReceipt,nativeScalarAtRead:p.nativeScalarAtRead,rasterReceiptSameAtRead:p.rasterReceiptSameAtRead,
  sliceObserved:p.sliceObserved,maskPreparedAt:p.maskPreparedAt,maskExportedAt:p.maskExportedAt,
  imageCreatedAt:p.imageCreatedAt,write:p.write,invalid:p.invalid}:null;
 const restoreSlice=p=>{if(p?.restoreSlice){p.restoreSlice();p.restoreSlice=null;}};
 if(contract.valid){
  const proto=CanvasRenderingContext2D.prototype,draw=proto.drawImage,read=proto.getImageData,write=proto.putImageData;
  const exportPNG=HTMLCanvasElement.prototype.toDataURL,OriginalImageData=window.ImageData;
  proto.drawImage=function(source,...args){
   const output=draw.call(this,source,...args);
   if(active()&&source?.classList?.contains('cloudcanvas'))observe('cloud source copy',()=>{
    const stack=trace();
    if(site(stack,'cloudDraw')&&site(stack,'previewCapture'))cloudCanvases.set(this.canvas,{...stamp(),
     sourceWidth:source.width,sourceHeight:source.height,filter:this.filter,alpha:this.globalAlpha,operation:this.globalCompositeOperation});
   });
   return output;
  };
  proto.getImageData=function(...args){
   const output=read.apply(this,args);
   if(active()&&cloudCanvases.has(this.canvas))observe('actual foreground readback',()=>{
    const stack=trace();
    if(!site(stack,'cloudRead')||!site(stack,'previewCapture'))return;
    restoreSlice(current);
    const p={id:++sequence,phase:'preparation-only',read:stamp(),rows:output.height,sourceCopy:cloudCanvases.get(this.canvas),
     raw:output.data,effective:output.data,rawReceipt:clone(receipt()),nativeScalarAtRead:scalar(),
     physicalColumnsAtRead:physicalColumns(),rasterReceiptSameAtRead:rasterReceiptSame(),sliceObserved:false,invalid:[]};
    if(args[0]!==0||args[1]!==0||args[2]!==325||args[3]!==output.height||output.width!==325)p.invalid.push('unexpected foreground read dimensions');
    current=p;preparations.push(p);if(preparations.length>16){restoreSlice(preparations.shift());error('bounded retention','more than 16 preparations in 400 ms');}
    // Instance-local observation of the product's real alpha-projection copy.
    // The copy is made by the product. No alpha value is synthesized here.
    const raw=p.raw,own=Object.getOwnPropertyDescriptor(raw,'slice'),original=raw.slice;
    p.restoreSlice=()=>{if(own)Object.defineProperty(raw,'slice',own);else delete raw.slice;};
    Object.defineProperty(raw,'slice',{configurable:true,writable:true,value:function(...sliceArgs){
     const output=Reflect.apply(original,this,sliceArgs);
     observe('actual effective-cloud slice',()=>{
      if(this!==raw||sliceArgs.length!==0||!site(trace(),'effectiveSlice')){p.invalid.push('unexpected cloud slice call');return;}
      if(p.sliceObserved)p.invalid.push('more than one effective cloud slice');
      p.sliceObserved=true;p.effective=output;restoreSlice(p);
     });
     return output;
    }});
   });
   return output;
  };
  proto.putImageData=function(image,...args){
   const output=write.call(this,image,...args);
   if(active())observe('existing canvas write',()=>{
    const stack=trace();
    if(site(stack,'maskWrite')&&current){
     const p=current;
     if(args[0]!==0||args[1]!==0||image.width!==325||image.height!==p.rows||p.maskWrite)p.invalid.push('ambiguous solar mask preparation');
     p.maskWrite=image.data;p.maskPreparedAt=stamp();maskCanvases.set(this.canvas,p);
    }
    if(this.canvas.classList.contains('real-sky-preview')){
     const p=imageOwners.get(image);
     lastWrite=null;
     if(!p||!site(stack,'foregroundWrite'))return;
     if(args[0]!==0||args[1]!==0||args.length!==2)p.invalid.push('unexpected foreground write arguments');
     p.phase='foreground-written-awaiting-sample';p.write={...stamp(),before:compactState(state())};
     lastWrite={p,image,canvas:this.canvas};
    }
   });
   return output;
  };
  HTMLCanvasElement.prototype.toDataURL=function(...args){
   const output=exportPNG.apply(this,args);
   if(active())observe('actual solar resource export',()=>{
    const p=maskCanvases.get(this);
    if(!p||p!==current||!site(trace(),'maskExport'))return;
    if(p.maskURL)p.invalid.push('more than one solar export per preparation');
    p.maskURL=output;p.maskExportedAt=stamp();
   });
   return output;
  };
  window.ImageData=new Proxy(OriginalImageData,{construct(target,args,newTarget){
   const image=Reflect.construct(target,args,newTarget);
   if(active())observe('foreground ImageData identity',()=>{
    if(!site(trace(),'foregroundImage'))return;
    const p=current;current=null;
    if(!p){error('foreground ImageData identity','no observed synchronous preparation');return;}
    restoreSlice(p);
    if(image.width!==325||image.height!==p.rows)p.invalid.push('foreground image dimensions differ from preparation');
    if(!p.maskURL||!p.maskWrite)p.invalid.push('non-PNG or unobserved mask preparation; no reconstructed mask substituted');
    p.phase='prepared-image-not-yet-written';p.imageCreatedAt=stamp();imageOwners.set(image,p);
   });
   return image;
  }});
 }
 window.__a2OpticsSample=({whole,composed,preview})=>observe('target sample',()=>{
  const t=Date.now()-B;if(!targets.includes(t)||saved.has(t))return;
  const card=document.querySelector('.c'),s=state(),p=lastWrite?.p,failures=[...contract.failures];
  const snapshot={schema:'r002fa2-optics-sample-early-v5',...stamp(),status:'NOT_OBTAINED',bindingFailures:failures,
   observationScope:'existing preview-plane readback and exact tracked foreground write; no compositor or physical-display claim',
   state:compactState(s),preparation:meta(p),latestPreparation:meta(preparations.at(-1)),
   currentReceiptAtSample:clone(receipt()),nativeScalarAtSample:scalar(),physicalColumnsAtSample:physicalColumns(),
   rasterReceiptSameAtSample:rasterReceiptSame(),backgroundRGBA:new Uint8ClampedArray(whole),composedRGBA:new Uint8ClampedArray(composed)};
  if(issues.length)failures.push('observer error recorded');
  if(!contract.valid)failures.push('source call-flow gate failed');
  if(!p||lastWrite?.canvas!==preview)failures.push('last preview write is not an exactly tracked foreground image');
  if(!s||s.status!=='ready'||preview.style.visibility!=='visible'||!card?.classList.contains('real-sky-preview-ready')||card.classList.contains('real-sky-composed'))failures.push('preview does not own the visible optional plane');
  const root=document.getElementById('salah-solar-mask-preview');
  const tiles=root?[...root.children].filter(node=>node.localName==='image'&&Number(node.getAttribute('opacity'))===1):[];
  const rects=root?[...root.children].filter(node=>node.localName==='rect'):[];
  const activeTile=tiles.length===1?tiles[0]:null,href=activeTile?.getAttribute('href')??null;
  const maskNode=document.querySelector('.sun-cloud-mask'),maskStyle=maskNode?getComputedStyle(maskNode):null;
  const opaqueAttribute=rects.length===1?rects[0].getAttribute('opacity'):null;
  const opaqueComputed=rects.length===1?getComputedStyle(rects[0]).opacity:null;
  const computedReferences=[maskStyle?.maskImage,maskStyle?.webkitMaskImage]
   .filter(value=>value!==undefined&&value!==null&&value!=='');
  snapshot.maskDOM={id:root?.id??null,activeImages:tiles.length,opaqueRects:rects.map(node=>node.getAttribute('opacity')),
   opaqueRectComputedOpacity:opaqueComputed??null,
   reference:card?.style.getPropertyValue('--native-sun-cloud-mask')??null,
   computedMaskImage:maskStyle?.maskImage??null,computedWebkitMaskImage:maskStyle?.webkitMaskImage??null,
   maskMode:maskStyle?.maskMode??null,maskSize:maskStyle?.maskSize??null,
   activeHrefMatchesPrepared:!!p&&href===p.maskURL};
  // The reviewed product writes the explicit string "0". Omission defaults
  // to opaque SVG content; empty/invalid strings are not numeric zero. A CSS
  // override must not contradict the explicit off value either.
  if(!activeTile||rects.length!==1||opaqueAttribute!=='0'||opaqueComputed!=='0'||!p||href!==p.maskURL)failures.push('active SVG mask resource is not uniquely matched to prepared resource');
  if(snapshot.maskDOM.reference!=='url("#salah-solar-mask-preview")'||
     computedReferences.length===0||!computedReferences.every(exactPreviewMask))
   failures.push('displayed Sun mask reference is not the preview mask');
  if(p){
   failures.push(...p.invalid);
   if(p.rows>=530)failures.push('full-height foreground makes the inherited numerical-plane reference ambiguous');
   if(s?.draws!==p.write?.before?.draws+1||!Number.isFinite(s?.publication?.at)||s.publication.at<p.write.mono||s.publication.at>snapshot.mono)
    failures.push('completed product publication does not follow the tracked image write');
   if(s?.composition?.updatedRows!==p.rows)failures.push('committed foreground row count differs');
   if(!same(s?.composition?.cloudAuthority,p.rawReceipt))failures.push('committed cloud receipt differs from actual capture receipt');
   if(s?.composition?.cloudDisplayWeight!==p.nativeScalarAtRead)failures.push('committed native scalar differs from capture-time scalar');
   let mismatch=0;const written=lastWrite.image.data;
   for(let i=0;i<written.length;i++)if(written[i]!==composed[i])mismatch++;
   snapshot.foregroundReadbackMismatchBytes=mismatch;
   if(mismatch)failures.push('existing composed readback differs from the tracked foreground image');
   let lowerMismatch=0;for(let i=written.length;i<whole.length;i++)if(whole[i]!==composed[i])lowerMismatch++;
   snapshot.backgroundBelowForegroundMismatchBytes=lowerMismatch;
   if(lowerMismatch)failures.push('background below foreground differs from retained whole-plane write');
  }
  if(failures.length===0){
   p.phase='committed-sample-bound';snapshot.preparation=meta(p);snapshot.status='COMMITTED_SAMPLE_BOUND';
   snapshot.rawCloudRGBA=new Uint8ClampedArray(p.raw);snapshot.effectiveCloudRGBA=new Uint8ClampedArray(p.effective);
   snapshot.maskWriteRGBA=new Uint8ClampedArray(p.maskWrite);snapshot.actualMaskPNGDataURL=href;
   snapshot.physicalColumnsAtCapture=p.physicalColumnsAtRead;
   snapshot.captureReceiptStillCurrentAtSample=same(p.rawReceipt,snapshot.currentReceiptAtSample);
   snapshot.nativeScalarUnchangedAtSample=p.nativeScalarAtRead===snapshot.nativeScalarAtSample;
  }
  saved.set(t,snapshot);
 });
 window.__a2OpticsDrain=()=>{
  restoreSlice(current);for(const p of preparations)restoreSlice(p);
  return {schema:'r002fa2-optics-drain-early-v5',targets,sourceContract:contract,issues,preparations:preparations.map(meta),
   samples:targets.map(t=>{
    const s=saved.get(t);if(!s)return {schema:'r002fa2-optics-sample-early-v5',t,status:'NOT_OBTAINED',bindingFailures:['no existing visible-preview layer read at this target']};
    const output={...s};for(const key of ['backgroundRGBA','composedRGBA','rawCloudRGBA','effectiveCloudRGBA','maskWriteRGBA']){
     if(output[key]){output[key]={bytes:output[key].length,base64:encode(output[key])};}
    }
    return output;
   })};
 };
}

function writeSidecars({payload,out,tag,receipt,observerPath}){
 const directory=path.join(out,'optics',tag);fs.mkdirSync(directory,{recursive:true});
 const evidence={schema:'r002fa2-optics-files-early-v5',status:'NOT_OBTAINED',sourceContract:payload?.sourceContract??null,
  observerSha256:sha(fs.readFileSync(observerPath)),moduleSha256:sha(fs.readFileSync(__filename)),
  decoderSha256:sha(fs.readFileSync(path.join(__dirname,'decode-mask-v6.py'))),
  scenario:receipt.scenario,assetHashes:receipt.assetHashes,observedIndexSha256:receipt.observedIndexSha256,
  issues:payload?.issues??['observer payload absent'],preparations:payload?.preparations??[],samples:[]};
 const artifact=(name,bytes)=>{fs.writeFileSync(path.join(directory,name),bytes);return {file:name,bytes:bytes.length,sha256:sha(bytes)};};
 const servedIdentityCurrent=payload?.sourceContract?.servedIndexSha256===(receipt.observedIndexSha256??receipt.assetHashes?.['index.html']);
 evidence.servedIdentityComparisonBasis=receipt.observedIndexSha256?'override file hash read at end of capture':'startup asset hash only; immutable served file remains a precondition';
 evidence.servedIdentityUnchangedAfterCapture=receipt.observedIndexSha256?servedIdentityCurrent:null;
 for(const original of payload?.samples??[]){
  const sample={...original},stem='t'+sample.t,files={};
  if(!servedIdentityCurrent){sample.status='NOT_OBTAINED';sample.bindingFailures=[...(sample.bindingFailures??[]),'served index identity differs between source gate and end of capture'];}
  for(const key of ['backgroundRGBA','composedRGBA','rawCloudRGBA','effectiveCloudRGBA','maskWriteRGBA']){
   if(!sample[key])continue;
   const value=sample[key],bytes=Buffer.from(value.base64,'base64');
   if(bytes.length!==value.bytes)throw Error('optics transfer length differs: '+key);
   files[key]=artifact(stem+'-'+key+'.rgba',bytes);delete sample[key];
  }
  const frame=receipt.samples.find(row=>row.t===sample.t)?.frame;
  sample.screenshot=frame?{file:frame,sha256:sha(fs.readFileSync(path.join(receipt.framesDir,frame)))}:null;
  if(sample.actualMaskPNGDataURL){
   const prefix='data:image/png;base64,';
   if(!sample.actualMaskPNGDataURL.startsWith(prefix))throw Error('observed mask resource is not a PNG data URL');
   files.actualMaskPNG=artifact(stem+'-actual-solar-mask.png',Buffer.from(sample.actualMaskPNGDataURL.slice(prefix.length),'base64'));
   sample.actualMaskResourceSha256=sha(sample.actualMaskPNGDataURL);delete sample.actualMaskPNGDataURL;
  }
  sample.files=files;
  artifact(stem+'.json',Buffer.from(JSON.stringify(sample,null,2)+'\n'));
  evidence.samples.push(sample);
 }
 const initial=path.join(directory,'manifest.json');
 fs.writeFileSync(initial,JSON.stringify(evidence,null,2)+'\n');
 // Offline resource decoding occurs after run() has closed the browser. It
 // reads the exact PNG exported and later referenced by the active SVG tile.
 // It does not create a browser image, draw a canvas, or infer mask alpha.
 const {spawnSync}=require('child_process');
 const decoded=spawnSync('python3',[path.join(__dirname,'decode-mask-v6.py'),initial],{encoding:'utf8',timeout:30000,maxBuffer:16384});
 const terminal={exitCode:decoded.status,signal:decoded.signal,error:decoded.error?String(decoded.error):null,
  stdout:decoded.stdout??'',stderr:decoded.stderr??''};
 artifact('decoder-terminal.json',Buffer.from(JSON.stringify(terminal,null,2)+'\n'));
 if(decoded.status!==0){
  evidence.status='NOT_OBTAINED';evidence.issues.push('actual PNG-alpha decoder did not complete');
  fs.writeFileSync(initial,JSON.stringify(evidence,null,2)+'\n');
 }else Object.assign(evidence,JSON.parse(fs.readFileSync(initial,'utf8')));
 return {status:evidence.status,directory,manifestSha256:sha(fs.readFileSync(initial)),
  samples:evidence.samples.map(s=>({t:s.t,status:s.status,failures:s.bindingFailures,decodedMask:s.decodedMask?.status??'NOT_OBTAINED'})),decoderTerminal:terminal};
}
module.exports={bindSource,installOpticsObserver,writeSidecars,SOURCE_CHUNKS,SITE_MARKERS};
