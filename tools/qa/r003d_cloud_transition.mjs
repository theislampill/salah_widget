// R003D supplemental public cloud transition, separate from the canonical 138
// frames and from product weather acquisition, foreground leases or private data.
import {createContext,Script} from 'node:vm';
import {createHash} from 'node:crypto';
import {readFile,writeFile} from 'node:fs/promises';
import {endianness} from 'node:os';
import {isDeepStrictEqual} from 'node:util';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {ROOT,WIDTH as width,HEIGHT as height,productIdentity,sceneFixtures,fractional,parity,decodeBackground} from './r003d_corpus.mjs';
import {cloudPainterProgram,painterContext,rasterizeForeground} from './r003d_corpus_cloud.mjs';
import {renderNativeBackgroundPreview} from '../../real-sky/native-preview.mjs';
import {encodeNativeFrame} from '../../real-sky/native-encoding.mjs';
import {nativeForeground} from '../../real-sky/native-composition.mjs';
import {nativeCloudDisplayFrame} from '../../real-sky/native-cloud-transfer.mjs';
import {encodeFractional,TABLE_SHA256} from './r003d_dither.mjs';
import {evaluateTransition} from './r003d_metrics.mjs';

export const CLOUD_FRAME_COUNT=60;
export const CLOUD_REFERENCE='docs/state-contracts/evidence/R003D/offline-20261201/cloud-transition.json';
export const CLOUD_REFERENCE_SHA256='8e3fe817546a3e80513f5b82142bf1455ef833f43a0e5f2718fc7dba094ddbf3';
const BROKEN=[.47,.33,.18], OVERCAST=[.98,.9,.84];
const sha=b=>createHash('sha256').update(b).digest('hex');
const requireTrue=(v,m)=>{if(!v)throw new Error(m);};
const opts=variant=>({width,height,variant});
function uHash(u) {
  const bytes=Buffer.from(u.buffer,u.byteOffset,u.byteLength);
  return sha(endianness()==='LE'?bytes:Buffer.from(bytes).swap64());
}

export function motionPainter(html,fixture) {
  const lowWidth=144,lowHeight=232,ctx=painterContext(lowWidth,lowHeight);
  const state={covLow:0,covMid:0,covHigh:0,wx:0,wspd:0};
  const atmosphere={weatherDecision:{conditionState:'controlled'},windUX:-.7,windSpeedNorm:.5,
    cloudTint2:[208,214,226],cloudTint:[232,236,243],cloudTintHi:[233,238,247],
    sunX:10,sunY:12,solarElevationDeg:43,cloudWarmth:0,cloudLighting:null,
    cloudSunCol:[255,247,232],cloudMoonCol:[206,220,246],cloudMoonX:.84,cloudMoonY:.1,cloudMoonLit:0};
  let elapsed=0;
  const context=createContext({A:atmosphere,cloudState:state,lat:fixture.lat,lon:fixture.lon,
    q:new URLSearchParams({seed:'0'}),FOLLOW_WALL_CLOCK:true,ADVANCING:false,
    simNow:()=>fixture.utcMs+elapsed,_RAFNOW:()=>elapsed,isMotionReduced:()=>false,
    publishCloudAuthority(){},reconcileCloudPublication(){},_cloudReady:false,
    _cloudCtx:ctx,_cloudCv:{width:lowWidth,height:lowHeight},_cloudFieldSeed:0,_cloudDirty:true,_colDens:null});
  const a=html.indexOf('function applyCloudState(A){'),b=html.indexOf('function paint(A){',a);
  requireTrue(a>=0&&b>a,'Missing native cloud-state function');
  new Script(cloudPainterProgram(html)+'\n'+html.slice(a,b)).runInContext(context,{timeout:5000});
  const paint=new Script('applyCloudState(A);paintClouds(simNow()/1000);({phase:[..._cloudMotion.phase],population:_cloudMotion.population})');
  return (elapsedMs,target)=>{
    elapsed=elapsedMs;
    [atmosphere.cloudLayerLow,atmosphere.cloudLayerMid,atmosphere.cloudLayerHigh]=target;
    const motion=paint.runInContext(context,{timeout:5000});
    return {rgba:rasterizeForeground(ctx,lowWidth,lowHeight),phase:Array.from(motion.phase),
      population:motion.population,coverage:[state.covLow,state.covMid,state.covHigh]};
  };
}

async function environment() {
  const identity=await productIdentity(),fixture=sceneFixtures().find(s=>s.id==='broken-cloud').fixture;
  const html=await readFile(path.join(ROOT,'src/native/index.html'),'utf8');
  const source=identity.productSources.find(s=>s.path==='src/native/index.html');
  requireTrue(source.sha256===sha(html),'Painter source identity mismatch');
  const preview=renderNativeBackgroundPreview(fixture).raster,E=preview.effectiveExposure;
  const bg=encodeNativeFrame(preview.linear,E);
  return {identity,fixture,html,E,bg,base:preview.linear,decoded:decodeBackground(bg,E),painterSha256:source.sha256};
}

function join(env,cloud) {
  const {E,bg,base,decoded}=env;
  const linear=nativeForeground(decoded,{cloudRGBA:cloud,exposure:E}).linear;
  for(let p=0;p<width*height;p++)if(cloud[4*p+3]===0)for(let c=0;c<3;c++)linear[p*3+c]=base[p*3+c];
  const e0=nativeCloudDisplayFrame(bg,cloud),u=fractional(linear,E),check=parity(u,e0);
  requireTrue(check.mismatches===0&&sha(encodeNativeFrame(linear,E))===sha(e0),'Native cloud join/encoder mismatch');
  return {fractional:u,e0,parity:check};
}

async function* frames(env) {
  const paint=motionPainter(env.html,env.fixture);
  for(let i=0;i<CLOUD_FRAME_COUNT;i++) {
    const target=i===0?BROKEN:OVERCAST,cloud=paint(i*1000,target);
    const joined=join(env,cloud.rgba);
    const e1=encodeFractional(joined.fractional,opts('E1')),e2=encodeFractional(joined.fractional,opts('E2'));
    yield {...joined,e1,e2,baseE0:env.bg.slice(),width,height,frameIndex:i,utc:new Date(env.fixture.utcMs+i*1000).toISOString(),
      target:[...target],coverage:cloud.coverage,phase:cloud.phase,population:cloud.population,
      cloudSha256:sha(cloud.rgba),sourceCommit:env.identity.sourceCommit,productSourceDigest:env.identity.productSourceDigest,
      painterSha256:env.painterSha256,baseE0Sha256:sha(env.bg)};
  }
}

export async function* cloudTransitionFrames() { yield* frames(await environment()); }

function row(frame) {
  const {frameIndex,utc,target,coverage,phase,population,cloudSha256,sourceCommit,productSourceDigest,painterSha256,baseE0Sha256,parity}=frame;
  return {frameIndex,utc,target,coverage,phase,population,cloudSha256,sourceCommit,productSourceDigest,painterSha256,baseE0Sha256,parity,
    fractionalSha256:uHash(frame.fractional),e0Sha256:sha(frame.e0),e1Sha256:sha(frame.e1),e2Sha256:sha(frame.e2)};
}

export function verifyCloudFrame(frame,reference) {
  requireTrue(frame.width===width&&frame.height===height&&frame.fractional.length===width*height*3&&frame.e0.length===width*height*4,'Invalid cloud transition dimensions');
  requireTrue(sha(frame.baseE0)===frame.baseE0Sha256,'Cloud transition base sky checksum mismatch');
  requireTrue(isDeepStrictEqual(row(frame),reference),'Retained cloud transition mismatch at '+frame.frameIndex);
}

export async function* verifiedCloudTransitionFrames() {
  const retained=await readFile(path.join(ROOT,CLOUD_REFERENCE));
  requireTrue(sha(retained)===CLOUD_REFERENCE_SHA256,'Retained cloud transition checksum mismatch');
  const reference=JSON.parse(retained);
  requireTrue(reference.schema==='r003d-cloud-transition/1'&&reference.frames.length===CLOUD_FRAME_COUNT&&
    reference.tableSha256===TABLE_SHA256,'Invalid retained cloud transition');
  for await(const frame of cloudTransitionFrames()) {
    verifyCloudFrame(frame,reference.frames[frame.frameIndex]);
    yield frame;
  }
}

export async function cloudReport() {
  const env=await environment();
  const report={schema:'r003d-cloud-transition/1',width,height,frameCount:CLOUD_FRAME_COUNT,stepMs:1000,
    sourceCommit:env.identity.sourceCommit,productSourceDigest:env.identity.productSourceDigest,tableSha256:TABLE_SHA256,
    fixture:{...env.fixture,backgroundUtc:new Date(env.fixture.utcMs).toISOString(),publicSeed:0,
      targetCoverage:{initial:BROKEN,fromFrame1:OVERCAST},windUX:-.7,windSpeedNorm:.5,
      scope:'Fixed public 12:30 daylight sky. At frame 1 set overcast layer targets; invoke actual native applyCloudState easing and paintClouds motion once per elapsed second. Controlled admitted state, no provider, lease renewal, CSS blur, GPU or private evidence.'},
    operators:['applyCloudState','advanceCloudMotion','paintClouds','nativeCloudMaskAt','nativeForeground','nativeCloudDisplayFrame','encodeNativeFrame','encodeFractional'],
    frames:[],transitions:[],controls:{}};
  let previous=null;
  for await(const f of frames(env)) {
    report.frames.push(row(f));
    if(previous) {
      const sample=variant=>evaluateTransition({previousE0:previous.e0,e0:f.e0,previousVariant:previous[variant],
        rgba:f[variant],width,height,frameIndex:f.frameIndex});
      report.transitions.push({frameIndex:f.frameIndex,E1:sample('e1'),E2:sample('e2')});
    }
    if(f.frameIndex===1) {
      // Reset the painter at second 1 with exactly the real live frame-1 deck
      // coverage. The freshly snapped coverage is equal; motion history alone differs.
      const reset=motionPainter(env.html,env.fixture)(1000,f.coverage);
      const count=(a,b)=>a.reduce((n,v,i)=>n+(v!==b[i]),0);
      report.controls.reset={equalCoverage:isDeepStrictEqual(reset.coverage,f.coverage),resetPhase:reset.phase,
        actualPhase:f.phase,changedJoinedChannels:count(join(env,reset.rgba).e0,f.e0),resetCloudSha256:sha(reset.rgba)};
      report.controls.frozen={changedJoinedChannels:count(previous.e0,f.e0),cloudDigestDifferent:previous.cloudSha256!==f.cloudSha256};
      report.controls.omittedJoin={changedJoinedChannels:count(env.bg,f.e0)};
      const forged={...f,productSourceDigest:'0'.repeat(64)};
      let rejected=false;
      try { verifyCloudFrame(forged,row(f)); } catch { rejected=true; }
      report.controls.sourceSubstitution={rejected};
    }
    previous=f;
  }
  requireTrue(report.controls.reset.equalCoverage && report.controls.reset.changedJoinedChannels>0 &&
    report.controls.frozen.changedJoinedChannels>0 && report.controls.omittedJoin.changedJoinedChannels>0 &&
    report.controls.sourceSubstitution.rejected,'Cloud transition discriminator failed');
  return report;
}

if(process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url) {
  const args=process.argv.slice(2);
  if(args.length!==2||args[0]!=='--out')throw new Error('Usage: node r003d_cloud_transition.mjs --out NEW.json');
  const report=await cloudReport();
  await writeFile(args[1],JSON.stringify(report,null,2)+'\n',{flag:'wx'});
  console.log(JSON.stringify({frames:report.frames.length,transitions:report.transitions.length,controls:report.controls}));
}
