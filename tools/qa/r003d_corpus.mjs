// File-only producer. The actual native encoders are outside the dither path.
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {readFile, writeFile, mkdir, lstat, realpath} from 'node:fs/promises';
import {endianness} from 'node:os';
import {isDeepStrictEqual} from 'node:util';
import {gzipSync,gunzipSync} from 'node:zlib';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {physicalSkyState} from '../../real-sky/core/src/sky-state.mjs';
import {linearToSrgb} from '../../real-sky/core/src/photometry.mjs';
import {nativeJob} from '../../real-sky/native-contract.mjs';
import {renderNativeBackgroundPreview, nativeAtmosphereFields, nativeSkyPresentation} from '../../real-sky/native-preview.mjs';
import {NativeSkyEngine} from '../../real-sky/native-engine.mjs';
import {encodeNativeFrame, nativeEncodingThresholds} from '../../real-sky/native-encoding.mjs';
import {encodeNativeDisplay} from '../../real-sky/native-host.mjs';
import {nativeForeground, nativeInverseCode} from '../../real-sky/native-composition.mjs';
import {nativeCloudDisplayFrame} from '../../real-sky/native-cloud-transfer.mjs';
import {publicCloudInput} from './r003d_corpus_cloud.mjs';

export const ROOT=fileURLToPath(new URL('../../',import.meta.url));
export const SOURCE_COMMIT='7aaf33e082c2a39f4e1b0e5998425b38b93d8bf3';
export const WIDTH=325, HEIGHT=530;
export const SCENE_IDS=['owner-clear','day','twilight-minus3','twilight-minus8','fajr','night','broken-cloud','overcast'];
const zone='America/New_York';
const vendor='vendor/real-sky/data/';
const assetPaths=[vendor+'bright-stars.json',vendor+'registered-starlight/runtime-manifest.json',vendor+'registered-starlight/V-nside128.json'];
const sha=b=>createHash('sha256').update(b).digest('hex');
const pretty=o=>JSON.stringify(o,null,2)+'\n';
const same=(a,b)=>Buffer.from(a.buffer,a.byteOffset,a.byteLength).equals(Buffer.from(b.buffer,b.byteOffset,b.byteLength));
const assert=(ok,message)=>{if(!ok)throw new Error(message);};

export async function productIdentity() {
  // Check the exact bytes read by all reachable product ESM modules and data
  // against the pinned main Git tree. Do not silently accept a dirty checkout.
  const queue=['native-preview','native-contract','native-engine','native-encoding','native-host','native-star-preview','native-first-paint']
    .map(n=>'real-sky/'+n+'.mjs').concat(assetPaths,'src/native/index.html');
  const seen=new Map();
  for(let i=0;i<queue.length;i++) {
    const name=queue[i];
    if(seen.has(name))continue;
    const bytes=await readFile(path.join(ROOT,name));
    const gitBlob=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
    seen.set(name,{path:name,sha256:sha(bytes),gitBlob});
    if(name.endsWith('.mjs')) {
      for(const m of bytes.toString().matchAll(/(?:\bfrom\s*|^\s*import\s*)['"](\.[^'"]+\.mjs)['"]/gm)) {
        queue.push(path.posix.normalize(path.posix.join(path.posix.dirname(name),m[1])));
      }
    }
  }
  const names=[...seen.keys()].sort();
  const expected=execFileSync('git',['ls-tree','-r','-z',SOURCE_COMMIT,'--',...names],{cwd:ROOT,encoding:'utf8'}).split('\0').filter(Boolean);
  assert(expected.length===names.length,'Missing product path in pinned main tree');
  for(const entry of expected){
    const [metadata,name]=entry.split('\t');
    assert(metadata.endsWith(' '+seen.get(name).gitBlob),'Product source mismatch: '+name);
  }
  const productSources=names.map(name=>({path:name,sha256:seen.get(name).sha256}));
  return {sourceCommit:SOURCE_COMMIT,productSourceDigest:sha(JSON.stringify(productSources)),productSources};
}

export async function loadPack() {
  const [catalogueText,manifestText,map]=await Promise.all(assetPaths.map(p=>readFile(path.join(ROOT,p),'utf8')));
  return {catalogueText,manifestText,assetTexts:{128:map}};
}

function snapshot(utcMs,id) {
  return {utcMs,lat:28.5383,lon:-81.3792,tz:zone,heightM:30,elevationSource:'R0034 public weather fixture',
    units:'f',lp:0,generation:0,sceneIdentity:'R003D-public-Central-Florida',timeScale:1,
    reducedMotion:false,allowEstimates:true,camera:{azDeg:180,altDeg:45,fovYDeg:90,rollDeg:0},
    weather:{src:'public controlled fixture',vis:24000,temp:70,code:id==='overcast'?3:id==='broken-cloud'?2:0,
      cloud:id==='overcast'?100:id==='broken-cloud'?55:0}};
}

function altitude(ms) { return physicalSkyState(nativeJob(snapshot(ms,'clear'),true).observer).sun.altDeg; }
function duskAt(target) {
  let low=Date.parse('2026-11-13T21:00:00Z'),high=Date.parse('2026-11-14T01:00:00Z');
  assert(altitude(low)>target && altitude(high)<target,'Solar altitude outside bracket');
  while(high-low>1) {
    const mid=Math.floor((low+high)/2);
    if(altitude(mid)>target)low=mid;
    else high=mid;
  }
  return Math.abs(altitude(low)-target)<Math.abs(altitude(high)-target)?low:high;
}

export function sceneFixtures() {
  // November 13 in Central Florida is EST. Cross-check UTC against IANA
  // civil time, including the night case on the following UTC date.
  const fixed={'owner-clear':['2026-11-13T20:15:00Z','15:15'],day:['2026-11-13T17:30:00Z','12:30'],
    fajr:['2026-11-13T10:50:00Z','05:50'],night:['2026-11-14T03:30:00Z','22:30']};
  fixed['broken-cloud']=fixed.overcast=fixed.day;
  const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
  return SCENE_IDS.map(id=>{
    const target=id==='twilight-minus3'?-3:id==='twilight-minus8'?-8:null;
    const ms=target===null?Date.parse(fixed[id][0]):duskAt(target);
    if(target===null)assert(fmt.format(ms)===fixed[id][1],'Civil time mismatch for '+id);
    const fixture=snapshot(ms,id);
    return {id,fixture,solarAltitude:altitude(ms),targetSolarAltitude:target,localTime:fmt.format(ms)};
  });
}

export function fractional(linear, exposure) {
  assert(Number.isFinite(exposure)&&exposure>0&&exposure<=100000,'Invalid exposure');
  assert(linear instanceof Float64Array && linear.length%3===0,'Expected binary64 RGB');
  return Float64Array.from(linear,L=>{
    assert(Number.isFinite(L),'Nonfinite linear channel');
    return 255*linearToSrgb(-Math.expm1(-(exposure*Math.max(0,L))));
  });
}

export function parity(u,rgba) {
  assert(u.length%3===0 && rgba.length===4*u.length/3,'Parity dimensions');
  let mismatches=0;
  for(let i=0,j=0;i<u.length;i+=3,j+=4) {
    assert(rgba[j+3]===255,'Nonopaque E0 frame');
    for(let c=0;c<3;c++) {
      assert(Number.isFinite(u[i+c])&&u[i+c]>=0&&u[i+c]<=255,'Invalid fractional channel');
      if(Math.floor(u[i+c]+.5)!==rgba[j+c])mismatches++;
    }
  }
  return {samples:u.length,mismatches};
}

export function oneUlpControl() {
  const edges=nativeEncodingThresholds();
  for(let code=3;code<255;code++) {
    const linear=new Float64Array(3).fill(edges[code]), E=1;
    const u=fractional(linear,E), rgba=encodeNativeFrame(linear,E);
    if(u[0]!==code-.5)continue;
    const before=parity(u,rgba);
    // Typed integer view moves precisely one representable binary64 step.
    const v=u.slice();new BigUint64Array(v.buffer)[0]--;
    const after=parity(v,rgba);
    if(before.mismatches===0 && after.mismatches===1)return {code,linear:linear[0],u:u[0],perturbed:v[0],before,after};
  }
  throw new Error('D-03 one-ULP discriminator did not create a mismatch');
}

export function decodeBackground(rgba,exposure) {
  const inverse=Float64Array.from({length:256},(_,c)=>nativeInverseCode(c,exposure));
  return Float64Array.from({length:rgba.length/4*3},(_,i)=>inverse[rgba[4*Math.floor(i/3)+i%3]]);
}

async function refine(preview,engine) {
  const {job}=preview, result=await engine.render(job);
  assert(result.status==='ready' && result.diffuseAsset.mode==='registered','Refined renderer did not admit pinned data');
  let raster=result.raster;
  if(raster.physicalState.sun.altDeg < -20) assert(raster.nativeLunarDisplayPrepared===true,'Missing worker lunar display');
  else {
    const {view,backgroundStepCss:step,diffuse}=job.options;
    const {solarAerosolLinear,solarBackgroundLinear,lunarBackgroundLinear,twilightDisplay}=nativeAtmosphereFields(
      raster.physicalState,raster.atmosphere,view,diffuse.residualNight,Math.ceil(WIDTH/step),Math.ceil(HEIGHT/step));
    const anchor={x:20,y:40+176*(1-Math.min(1,Math.max(0,raster.physicalState.sun.altDeg/40)))};
    raster=nativeSkyPresentation({...raster,solarAerosolLinear,solarBackgroundLinear,lunarBackgroundLinear,twilightDisplay},view,anchor);
  }
  return raster;
}

function raw(values) {
  const buf=Buffer.from(values.buffer,values.byteOffset,values.byteLength);
  return values.BYTES_PER_ELEMENT===8 && endianness()!=='LE'?Buffer.from(buf).swap64():buf;
}
function floats(buf) {
  if(endianness()!=='LE')buf.swap64();
  return new Float64Array(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
}

const kinds=[['linear','f64le'],['fractional','f64le'],['e0','rgba8']];
async function saveFrame(dir,meta,linear,exposure,expected=null) {
  assert(linear.length===WIDTH*HEIGHT*3,'Invalid raster size');
  const u=fractional(linear,exposure),e0=encodeNativeFrame(linear,exposure),check=parity(u,e0);
  assert(check.mismatches===0,'D-03 failed for '+meta.id+' ('+check.mismatches+')');
  if(expected) assert(same(e0,expected),'Native join / refined mismatch for '+meta.id);
  const frame={...meta,width:WIDTH,height:HEIGHT,exposure,parity:check,hashes:{},storedHashes:{}};
  for(const [[kind,ext],values] of kinds.map((k,i)=>[k,[linear,u,e0][i]])) {
    const name=meta.id+'.'+kind+'.'+ext+'.gz', bytes=raw(values);
    const stored=gzipSync(bytes,{level:1});
    frame[kind+'Path']=name;frame.hashes[kind]=sha(bytes);frame.storedHashes[kind]=sha(stored);
    await writeFile(path.join(dir,name),stored,{flag:'wx'});
  }
  return frame;
}

export async function createCorpus(outDir,options={}) {
  assert(options&&Object.getPrototypeOf(options)===Object.prototype&&Object.keys(options).every(k=>k==='sequence'),'Invalid corpus options');
  const {sequence=false}=options;
  assert(typeof outDir==='string'&&outDir.trim()&&typeof sequence==='boolean','Invalid corpus options');
  const identity=await productIdentity(), pack=await loadPack(), fixtures=sceneFixtures();
  const html=await readFile(path.join(ROOT,'src/native/index.html'),'utf8');
  await mkdir(outDir); // Exclusive directory create, even an empty previous run is refused.
  const manifest={schema:'r003d-corpus/1',width:WIDTH,height:HEIGHT,...identity,
    scope:'Public controlled scenes only; separate from unavailable private kit.',
    ownerNearWhiteMask:'NOT SUPPLIED',compression:'gzip',oracle:'255 * core.linearToSrgb(-Math.expm1(-(E * Math.max(0,L))))',
    encodings:{linear:'f64le-interleaved-RGB',fractional:'f64le-interleaved-RGB',e0:'rgba8-opaque'},
    scenes:[],refined:[],controls:[],sequence:[],oneUlpControl:oneUlpControl()};
  const engine=new NativeSkyEngine(pack);
  try {
    for(const row of fixtures) {
      const {id,fixture}=row, preview=renderNativeBackgroundPreview(fixture),r=preview.raster;
      const meta={...row,label:id,utc:new Date(fixture.utcMs).toISOString(),sceneId:id};
      let cloud=null, linear=r.linear, E=r.effectiveExposure,expected=null;
      if(id==='broken-cloud'||id==='overcast') {
        cloud=publicCloudInput(id,fixture,html);
        const bg=encodeNativeFrame(linear,E);
        const joined=nativeForeground(decodeBackground(bg,E),{cloudRGBA:cloud.rgba,exposure:E}).linear;
        // An uncovered preview pixel retains its original fractional sky input.
        for(let p=0;p<WIDTH*HEIGHT;p++) if(cloud.rgba[4*p+3]===0)for(let c=0;c<3;c++)joined[3*p+c]=linear[3*p+c];
        linear=joined;expected=nativeCloudDisplayFrame(bg,cloud.rgba);
      }
      manifest.scenes.push(await saveFrame(outDir,{...meta,provenance:{renderer:'renderNativeBackgroundPreview',grid:preview.diagnostics.grid,
        cloud:cloud?{...cloud.provenance,rgbaSha256:sha(cloud.rgba)}:null}},linear,E,expected));
      const refined=await refine(preview,engine); E=refined.effectiveExposure;
      linear=cloud?nativeForeground(refined.linear,{cloudRGBA:cloud.rgba,exposure:E}).linear:refined.linear;
      manifest.refined.push(await saveFrame(outDir,{...meta,id:id+'-refined',provenance:{renderer:'NativeSkyEngine.render; native-host acceptance decomposition using nativeAtmosphereFields/nativeSkyPresentation',
        cloud:cloud?cloud.provenance:null,backgroundStepCss:preview.job.options.backgroundStepCss}},linear,E,encodeNativeDisplay(linear,E)));
    }
  } finally { engine.dispose(); }
  for(const id of ['ramp','flat']) {
    const linear=new Float64Array(WIDTH*HEIGHT*3);
    for(let p=0;p<WIDTH*HEIGHT;p++) {
      const value=id==='ramp'?64.125+20*(p%WIDTH)/(WIDTH-1)+8*Math.floor(p/WIDTH)/(HEIGHT-1):128.375;
      const s=value/255,display=s<=.04045?s/12.92:((s+.055)/1.055)**2.4;
      linear.fill(-Math.log1p(-display),3*p,3*p+3);
    }
    manifest.controls.push(await saveFrame(outDir,{id,label:id,utc:null,fixture:{formula:id==='ramp'?'64.125 + 20*x/324 + 8*y/529':'128.375'},
      provenance:{renderer:'synthetic inverse tone map; actual E0 encoder'}},linear,1));
  }
  if(sequence) {
    const first=fixtures.find(s=>s.id==='twilight-minus3').fixture;
    for(let i=0;i<120;i++) {
      const fixture={...first,utcMs:first.utcMs+i*1000}, preview=renderNativeBackgroundPreview(fixture);
      manifest.sequence.push(await saveFrame(outDir,{id:'twilight-'+String(i).padStart(3,'0'),label:'twilight '+i,utc:new Date(fixture.utcMs).toISOString(),
        frameIndex:i,fixture,solarAltitude:preview.raster.physicalState.sun.altDeg,provenance:{renderer:'renderNativeBackgroundPreview'}},
        preview.raster.linear,preview.raster.effectiveExposure));
    }
  }
  const metadata=pretty(manifest);
  await writeFile(path.join(outDir,'manifest.json'),metadata,{flag:'wx'});
  await writeFile(path.join(outDir,'manifest.sha256'),sha(metadata)+'\n',{flag:'wx'});
  return manifest;
}

export async function readFrame(dir,frame) {
  assert(/^[a-z0-9-]+$/.test(frame.id)&&frame.width===WIDTH&&frame.height===HEIGHT,'Invalid frame');
  const ret={};
  for(const [k,ext] of kinds) {
    const name=frame[k+'Path'], rawName=frame.id+'.'+k+'.'+ext;
    const compressed=name===rawName+'.gz';
    assert(name===rawName || compressed,'Invalid artifact path: '+name);
    const file=path.join(dir,name);
    const limit=WIDTH*HEIGHT*(k==='e0'?4:24),stat=await lstat(file);
    assert(stat.isFile(),'Expected regular file '+name);
    // gzip framing and worst-case deflate overhead are below this allowance.
    assert(stat.size>0 && stat.size<=limit+65536,'Artifact length out of range: '+name);
    const stored=await readFile(file);
    if(compressed||frame.storedHashes?.[k])assert(sha(stored)===frame.storedHashes?.[k],'Stored SHA-256 mismatch: '+name);
    const buf=compressed?gunzipSync(stored,{maxOutputLength:limit}):stored;
    assert(buf.length===limit && sha(buf)===frame.hashes[k],'Artifact length or SHA-256 mismatch: '+name);
    ret[k]=k==='e0'?new Uint8ClampedArray(buf):floats(buf);
  }
  return ret;
}

const retainedFile='docs/state-contracts/evidence/R003D/offline-20261201/corpus-manifest.json';
const retainedSha256='e5e043afbcdc81192ab5d911d25c48e0b770d73f90574132536b8c2a4313e1c2';

// Only storage representation may vary. All scientific inputs, decoded plane
// digests, tier, frame index, provenance and the recorded parity must agree.
function decodedIdentity(frame) {
  const {linearPath,fractionalPath,e0Path,storedHashes,...identity}=frame;
  return identity;
}

export async function verifyCorpus(dir) {
  const base=await realpath(dir);
  for(const n of ['manifest.json','manifest.sha256'])assert((await lstat(path.join(base,n))).isFile(),'Invalid manifest file');
  const bytes=await readFile(path.join(base,'manifest.json'));
  assert((await readFile(path.join(base,'manifest.sha256'),'utf8'))===sha(bytes)+'\n','Manifest SHA-256 mismatch');
  const retained=await readFile(path.join(ROOT,retainedFile));
  assert(sha(retained)===retainedSha256,'Retained corpus reference checksum mismatch');
  const ref=JSON.parse(retained), m=JSON.parse(bytes),identity=await productIdentity();
  assert(m.schema==='r003d-corpus/1'&&[undefined,'none','gzip'].includes(m.compression)&&m.width===WIDTH&&m.height===HEIGHT,'Invalid corpus header');
  for(const k of Object.keys(identity))assert(isDeepStrictEqual(m[k],identity[k]) && isDeepStrictEqual(m[k],ref[k]),'Stale product identity: '+k);
  for(const k of ['schema','width','height','scope','ownerNearWhiteMask','oracle','encodings'])assert(isDeepStrictEqual(m[k],ref[k]),'Retained corpus header mismatch: '+k);
  assert(isDeepStrictEqual(m.oneUlpControl,oneUlpControl()) && isDeepStrictEqual(m.oneUlpControl,ref.oneUlpControl),'D-03 one-ULP witness mismatch');
  const expected={scenes:SCENE_IDS,refined:SCENE_IDS.map(n=>n+'-refined'),controls:['ramp','flat']};
  assert(Array.isArray(m.sequence)&&[0,120].includes(m.sequence.length),'Incomplete twilight sequence');
  expected.sequence=m.sequence.map((_,i)=>'twilight-'+String(i).padStart(3,'0'));
  const fixtures=sceneFixtures(), start=fixtures[2].fixture.utcMs;
  for(const [group,ids] of Object.entries(expected)) {
    assert(Array.isArray(m[group])&&m[group].map(s=>s.id).join('|')===ids.join('|'),'Incorrect '+group+' inventory');
    for (const [i,f] of m[group].entries()) {
      const original=group==='scenes'||group==='refined'?fixtures[i].fixture:group==='sequence'?{...fixtures[2].fixture,utcMs:start+i*1000}:null;
      if(original)assert(isDeepStrictEqual(f.fixture,original)&&f.utc===new Date(original.utcMs).toISOString(),'Mismatched fixture: '+f.id);
      assert(isDeepStrictEqual(decodedIdentity(f),decodedIdentity(ref[group][i])),'Retained frame identity mismatch: '+f.id);
      assert(f.provenance?.renderer&&typeof f.label==='string'&&f.label,'Missing frame provenance');
      for(const [kind] of kinds)assert(typeof f[kind+'Path']==='string'&&f[kind+'Path'].endsWith('.gz')===(m.compression==='gzip'),'Mismatched artifact encoding');
    }
  }
  for(const group of Object.keys(expected)) {
    for(const f of m[group]) {
      const {linear,fractional:u,e0}=await readFrame(base,f);
      const encoded=encodeNativeFrame(linear,f.exposure), computed=fractional(linear,f.exposure);
      assert(same(computed,u)&&same(encoded,e0),'Numerically invalid frame '+f.id);
      const p=parity(u,e0);
      assert(p.mismatches===0&&f.parity?.samples===p.samples&&f.parity.mismatches===0,'Invalid parity: '+f.id);
    }
  }
  return m;
}

if(process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url) {
  const args=process.argv.slice(2);
  if(!['--out','--verify'].includes(args[0])||!args[1]||args[1].startsWith('--')||
    !(args.length===2||args.length===3&&args[0]==='--out'&&args[2]==='--sequence')) {
    throw new Error('Usage: node r003d_corpus.mjs --out NEW_DIR [--sequence] | --verify DIR');
  }
  const m=args[0]==='--verify'?await verifyCorpus(args[1]):await createCorpus(args[1],{sequence:args.includes('--sequence')});
  console.log(JSON.stringify({schema:m.schema,productSourceDigest:m.productSourceDigest,scenes:m.scenes.length,refined:m.refined.length,controls:m.controls.length,sequence:m.sequence.length,oneUlpControl:m.oneUlpControl}));
}
