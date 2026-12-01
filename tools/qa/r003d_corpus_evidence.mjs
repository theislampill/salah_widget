// Public Node diagnostics. Each result is conditional on its own discriminator;
// the owner mask, browser rows, visual panel and D-05 grain gate remain open.
import {createHash} from 'node:crypto';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {execFileSync} from 'node:child_process';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {ROOT,WIDTH as width,HEIGHT as height,loadPack,fractional,decodeBackground,readFrame,verifyCorpus} from './r003d_corpus.mjs';
import {publicCloudInput} from './r003d_corpus_cloud.mjs';
import {encodeFractional} from './r003d_dither.mjs';
import {evaluateTransition} from './r003d_metrics.mjs';
import {renderNativeBackgroundPreview} from '../../real-sky/native-preview.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';
import {encodeNativeDisplay} from '../../real-sky/native-host.mjs';
import {nativeForeground,sameNativePresentation} from '../../real-sky/native-composition.mjs';
import {nativeCloudDisplayFrame} from '../../real-sky/native-cloud-transfer.mjs';
import {NativeStarPreview,joinNativeStarPreview} from '../../real-sky/native-star-preview.mjs';
import {prepareNativeFirstPaint} from '../../real-sky/native-first-paint.mjs';

const opts=(variant,frameIndex=0)=>({width,height,variant,frameIndex});
const assert=(v,msg)=>{if(!v)throw new Error(msg);};
const sha=b=>createHash('sha256').update(b).digest('hex');
function different(a,b) {
  assert(a.length===b.length,'Inconsistent dimensions');
  let n=0;
  for(let i=0;i<a.length;i++)n+=a[i]!==b[i];
  return n;
}

function compareJoin(reference, e0, single, double, active) {
  let n=0, singleSq=0,doubleSq=0,singleMax=0,doubleMax=0,changed=0;
  for(let p=0;p<width*height;p++)for(let c=0;c<3;c++) {
    const j=p*4+c,k=p*3+c;
    singleMax=Math.max(singleMax,Math.abs(e0[j]-single[j]));
    doubleMax=Math.max(doubleMax,Math.abs(e0[j]-double[j]));
    if(!active(p,c))continue;
    n++;singleSq+=(single[j]-reference[k])**2;doubleSq+=(double[j]-reference[k])**2;
    changed+=single[j]!==double[j];
  }
  assert(n>0,'No active join support');
  const singleRms=Math.sqrt(singleSq/n),doubleRms=Math.sqrt(doubleSq/n);
  return {activeChannels:n,changedWithinSupport:changed,singleRms,doubleRms,singleMaxDeltaFromE0:singleMax,
    doubleMaxDeltaFromE0:doubleMax,singleBoundMet:singleMax<=1,extraRmsError:doubleRms>singleRms,
    discrimination:doubleRms>singleRms&&changed>0?'DETECTED':'NOT_DETECTED'};
}

export async function joinEvidence(manifest) {
  const out={};
  const html=await readFile(path.join(ROOT,'src/native/index.html'),'utf8');
  const catalogue=new NativeStarPreview(await loadPack());
  for(const [label,id] of [['cloud','broken-cloud'],['stars','night']]) {
    const fixture=manifest.scenes.find(f=>f.id===id).fixture;
    const preview=renderNativeBackgroundPreview(fixture), base=preview.raster.linear,E=preview.raster.effectiveExposure;
    const u=fractional(base,E), e0=encodeNativeFrame(base,E);
    const cloud=label==='cloud'?publicCloudInput(id,fixture,html).rgba:null;
    const stars=cloud?null:catalogue.render(preview.job,preview.raster.physicalState,{background:e0,exposure:E});
    const join=bytes=>cloud?nativeForeground(decodeBackground(bytes,E),{cloudRGBA:cloud,exposure:E}).linear:
      joinNativeStarPreview(preview,bytes,stars).raster.linear;
    const reference=cloud?nativeForeground(base,{cloudRGBA:cloud,exposure:E}).linear:Float64Array.from(base,(L,i)=>L+stars.linear[i]);
    const target=fractional(reference,E);
    const historical=cloud?nativeCloudDisplayFrame(e0,cloud):joinNativeStarPreview(preview,e0,stars).rgba;
    const joinedBaseline=join(e0), baseline=encodeNativeFrame(joinedBaseline,E);
    const finalU=fractional(joinedBaseline,E);
    assert(!different(baseline,historical),'Unmodified join parity failed');
    const active=cloud?(p=>cloud[4*p+3]>0):((p,c)=>stars.linear[p*3+c]>0);
    out[label]={scene:id,operator:cloud?'nativeForeground + nativeCloudDisplayFrame oracle':'joinNativeStarPreview; actual catalogue PSFs',
      reference:'binary64 final fractional code from original unquantised sky joined once',baselineSha256:sha(baseline),variants:{}};
    for(const variant of ['E1','E2']) {
      // The final-only candidate consumes the real historic byte join with E0
      // upstream. The double path dithers upstream and again at that final site.
      const single=encodeFractional(finalU,opts(variant));
      const upstream=encodeFractional(u,opts(variant));
      const double=encodeFractional(fractional(join(upstream),E),opts(variant));
      const singleOracle=encodeNativeFrame(reference,E);
      const result=compareJoin(target,baseline,single,double,active);
      result.idealVsExistingE0ChangedChannels=different(singleOracle,baseline);
      out[label].variants[variant]=result;
    }
  }
  return out;
}

function firstPaintBytes(fixture) {
  // Test-only head DOM boundary. The unmodified head captures its own UTC,
  // renders/encodes the sky and passes those bytes to putImageData.
  const saved=new Map(), now=Date.now; let rgba;
  const globals={location:{hash:''},devicePixelRatio:1,
    window:{SalahConfig:{resolve:()=>({cfg:fixture})},SalahMoonHead:{compose:()=>({visible:false}),backgroundRule:()=>''}},
    document:{createElement:tag=>tag==='canvas'?{getContext:()=>({putImageData:image=>{rgba=image.data;}}),toDataURL:()=>''}:{},
      head:{append(){}}},ImageData:class {constructor(data){this.data=data;}}};
  try {
    for(const [k,v] of Object.entries(globals)) {
      saved.set(k,Object.getOwnPropertyDescriptor(globalThis,k));
      Object.defineProperty(globalThis,k,{value:v,configurable:true});
    }
    Date.now=()=>fixture.utcMs;
    prepareNativeFirstPaint();
    const received=window.SalahFirstPaint;
    assert(received?.value && rgba,received?.error??'Missing first paint output');
    return {rgba,frame:received.value,snapshot:received.snapshot};
  } finally {
    Date.now=now;
    for(const [k,desc] of saved)if(desc)Object.defineProperty(globalThis,k,desc);else delete globalThis[k];
  }
}

export function alignedSites(fixture) {
  const first=firstPaintBytes(fixture), preview=renderNativeBackgroundPreview(first.snapshot);
  const p=preview.raster,r=first.frame.raster,E=p.effectiveExposure;
  const baseline=encodeNativeFrame(p.linear,E), refined=encodeNativeDisplay(p.linear,E);
  assert(!different(baseline,first.rgba) && !different(baseline,refined),'D-12 native baseline sites differ');
  const out={baselineSha256:sha(baseline),nativeSites:['prepareNativeFirstPaint + captured putImageData','renderNativeBackgroundPreview + encodeNativeFrame','encodeNativeDisplay on same input'],
    candidateScope:'Offline final-encode adapters; no browser/CSS or product dither.',variants:{}};
  for(const variant of ['E1','E2']) {
    const firstBytes=encodeFractional(fractional(r.linear,r.effectiveExposure),opts(variant));
    const u=fractional(p.linear,E), whole=encodeFractional(u,opts(variant));
    // The host can publish head/tail independently. Start the second call at
    // the preceding full tile boundary, then take only the actual tail rows.
    const rows=177,period=variant==='E1'?8:64, begin=rows-rows%period;
    const part=(y,h)=>encodeFractional(u.subarray(y*width*3,(y+h)*width*3),{width,height:h,variant});
    const split=new Uint8ClampedArray(whole.length);
    split.set(part(0,rows));split.set(part(begin,height-begin).subarray((rows-begin)*width*4),rows*width*4);
    const shifted=split.slice();shifted.set(part(rows,height-rows),rows*width*4);
    out.variants[variant]={firstPaintVsPreview:different(firstBytes,whole),refinedPartitionVsPreview:different(split,whole),
      shiftedRestartMismatches:different(shifted,whole),splitRow:rows};
  }
  return out;
}

export const SKIP_SCOPE={
  predicate:'real-sky/native-composition.mjs:164 sameNativePresentation',
  caller:'real-sky/native-host.mjs:202 checks unchanged presentation before encoding when repaintFull is false',
  measured:'nativeInputSkip evaluates the actual input predicate. outputRepeatSkippable compares actual post-encode RGB bytes from frame indices 0 and 1.',
  limitation:'A frame-varying output can change while the unmodified input predicate still admits a skip; the branch contains no installed dither or new invalidation.'
};

export function benchmark(linear,u,e0,E,repeats=100) {
  const result={node:process.version,v8:process.versions.v8,os:process.platform,arch:process.arch,
    width,height,repeats,warmups:3,units:'ms',summary:'nearest-rank p50 and p95',skipScope:SKIP_SCOPE,variants:{}};
  const variants=['E0','E1','E2','N1','N2','N3'];
  function measure(fn) {
    for(let i=0;i<3;i++)fn(i);
    const times=[];
    for(let i=0;i<repeats;i++) {
      const t=performance.now(),bytes=fn(i),dt=performance.now()-t;
      assert(bytes.length===width*height*4,'Invalid benchmark encode');
      times.push(dt);
    }
    times.sort((a,b)=>a-b);
    return {median:times[Math.ceil(repeats*.50)-1],p95:times[Math.ceil(repeats*.95)-1]};
  }
  const frame={}, zero=new Uint8ClampedArray(width*height*4);
  const input={frame,rows:height,maskKey:'public same mask',cloudRGBA:zero,moonRGBA:zero};
  const skipGate=sameNativePresentation(input,{...input,cloudRGBA:zero.slice()});
  assert(skipGate,'Native skip gate should admit equivalent inputs');
  for(const variant of variants) {
    const encode=(u,i)=>variant==='E0'?encodeNativeFrame(linear,E):encodeFractional(u,opts(variant,i));
    const first=encode(u,0),second=encode(u,1);
    const changed=different(first,second);
    result.variants[variant]={linearToBytes:measure(i=>encode(variant==='E0'?null:fractional(linear,E),i)),
      precomputedFractionalToBytes:variant==='E0'?null:measure(i=>encode(u,i)),
      exactRepeat:{nativeInputSkip:skipGate,changedOutputChannels:changed,outputRepeatSkippable:changed===0}};
    if(variant==='E0')assert(!different(first,e0),'Timing oracle mismatch');
  }
  return result;
}

export async function sequenceEvidence(dir,sequence) {
  if(sequence.length!==120)return {status:'NOT RUN',reason:'Missing 120 actual frames'};
  const variants=['E1','E2','N1'], results=Object.fromEntries(variants.map(v=>[v,[]]));
  let previousE0=null, previous={};
  for(const [i,frame] of sequence.entries()) {
    const {fractional:u,e0}=await readFrame(dir,frame);
    for(const variant of variants) {
      const rgba=encodeFractional(u,opts(variant,i));
      if(i)results[variant].push(evaluateTransition({previousE0,e0,previousVariant:previous[variant],rgba,width,height,frameIndex:i}));
      previous[variant]=rgba;
    }
    previousE0=e0;
  }
  return Object.fromEntries(Object.entries(results).map(([v,transitions])=>{
    const maxDrivenFraction=Math.max(...transitions.map(t=>t.drivenFraction));
    return [v,{frameCount:120,transitions,maxDrivenFraction,threshold:.005,
      overThresholdTransitions:transitions.filter(t=>t.drivenFraction>.005).length}];
  }));
}

// Save full-colour, 1:1 raw-code crops. Pillow only serializes lossless PNG;
// every source pixel comes from the unmodified E0 or the named Node encoder.
async function saveCrops(dir,m,out) {
  await mkdir(out);
  const selections=[[m.scenes[0],100,380],[m.refined[0],100,380],
    [m.scenes[6],100,32],[m.scenes[5],100,380],[m.controls[0],100,380],[m.controls[1],100,380]];
  const receipts=[];
  for(const [f,x,y] of selections) {
    const {fractional:u,e0}=await readFrame(dir,f);
    for(const variant of ['E0','E1','E2']) {
      const source=variant==='E0'?e0:encodeFractional(u,opts(variant));
      const w=200,h=120,crop=Buffer.alloc(w*h*4);
      for(let j=0;j<h;j++)crop.set(source.subarray(((y+j)*width+x)*4,((y+j)*width+x+w)*4),j*w*4);
      const name=f.id+'-'+variant+'.png';
      const png=execFileSync(process.env.R003D_PYTHON || 'python',['-c',
        "import sys;from PIL import Image;Image.frombytes('RGBA',(200,120),sys.stdin.buffer.read()).save(sys.stdout.buffer,format='PNG')"],
        {input:crop,maxBuffer:1024*1024});
      await writeFile(path.join(out,name),png,{flag:'wx'});
      receipts.push({file:name,scene:f.id,variant,crop:[x,y,w,h],inputFractionalSha256:f.hashes.fractional,
        inputE0Sha256:f.hashes.e0,fullFrameSha256:sha(source),cropRgbaSha256:sha(crop),pngSha256:sha(png)});
    }
  }
  return receipts;
}

if(process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url) {
  const [dir,out,cropFlag,cropDir]=process.argv.slice(2);
  assert(process.argv.length===4||process.argv.length===6&&cropFlag==='--crops'&&cropDir,'Usage: node r003d_corpus_evidence.mjs CORPUS NEW_REPORT.json [--crops NEW_DIR]');
  const m=await verifyCorpus(dir),f=m.scenes[0],data=await readFrame(dir,f);
  const report={schema:'r003d-offline-observations/1',manifestSha256:sha(await readFile(path.join(dir,'manifest.json'))),
    productSourceDigest:m.productSourceDigest,sourceCommit:m.sourceCommit,D03:{oneUlp:m.oneUlpControl,
      frames:[...m.scenes,...m.refined,...m.controls,...m.sequence].map(s=>({id:s.id,...s.parity}))},
    D11:await joinEvidence(m),D12:alignedSites(f.fixture),
    D13:benchmark(data.linear,data.fractional,data.e0,f.exposure),D10:await sequenceEvidence(dir,m.sequence)};
  if(cropDir)report.publicCrops=await saveCrops(dir,m,cropDir);
  await writeFile(out,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({report:report.schema,sha256:sha(await readFile(out))}));
}
