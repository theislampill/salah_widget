/** R003C S4 offline research. Executes authored paintClouds and host hooks.
 * Canvas commands are recorded, never presented as native pixels or radiance.
 * No authored product bytes are written. Refs #126.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {createRequire} from 'node:module';
import {nativeCloudSolarLighting} from '../../real-sky/native-preview.mjs';
import {skyProjection} from '../../real-sky/core/src/physical-sky-renderer.mjs';
import {horizontalDirection, phaseHG, normaliseAtmosphere} from '../../real-sky/core/src/atmosphere.mjs';

const require = createRequire(import.meta.url);
const {fixture} = require('../../tests/weather-no-timetable-fixture.cjs');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const copy = value => JSON.parse(JSON.stringify(value));
const sha = value => crypto.createHash('sha256').update(value).digest('hex');
const dot = (a, b) => a.reduce((sum, x, i) => sum + x * b[i], 0);
const degrees = cosine => Math.acos(Math.max(-1, Math.min(1, cosine))) * 180 / Math.PI;
const deckNames = ['low', 'mid', 'high'];

// Explicit 2026 dates reproduce the body's 2026 drafting census. UTC is stored
// alongside IANA local time so a silent host-zone substitution is detectable.
export const SCENES = Object.freeze([
  {id:'madinah-nov14-0730', local:'2026-11-14 07:30', utc:'2026-11-14T04:30:00Z', lat:24.47, lon:39.61, tz:'Asia/Riyadh', bodySun:[10.4,116], bodyMin:{high:56,mid:52,low:49}},
  {id:'madinah-nov14-1200', local:'2026-11-14 12:00', utc:'2026-11-14T09:00:00Z', lat:24.47, lon:39.61, tz:'Asia/Riyadh', bodySun:[47.2,178], bodyMin:{high:38,mid:34,low:28}},
  {id:'madinah-nov14-1515', local:'2026-11-14 15:15', utc:'2026-11-14T12:15:00Z', lat:24.47, lon:39.61, tz:'Asia/Riyadh', bodySun:[27.2,232], bodyMin:{high:42,mid:38,low:33}},
  {id:'madinah-nov14-1715', local:'2026-11-14 17:15', utc:'2026-11-14T14:15:00Z', lat:24.47, lon:39.61, tz:'Asia/Riyadh', bodySun:[3.5,248], bodyMin:{high:62,mid:59,low:55}},
  {id:'madinah-jun21-1220', local:'2026-06-21 12:20', utc:'2026-06-21T09:20:00Z', lat:24.47, lon:39.61, tz:'Asia/Riyadh', bodySun:[88.7,143], bodyMin:{high:3,mid:8,low:13}},
  {id:'london-dec21-1200', local:'2026-12-21 12:00', utc:'2026-12-21T12:00:00Z', lat:51.5074, lon:-0.1278, tz:'Europe/London', bodySun:[15.1,180], bodyMin:{high:71,mid:66,low:60}},
  {id:'london-jun21-1300', local:'2026-06-21 13:00', utc:'2026-06-21T12:00:00Z', lat:51.5074, lon:-0.1278, tz:'Europe/London', bodySun:[61.9,179], bodyMin:{high:24,mid:19,low:14}},
  {id:'sydney-dec21-1200', local:'2026-12-21 12:00', utc:'2026-12-21T01:00:00Z', lat:-33.8688, lon:151.2093, tz:'Australia/Sydney', bodySun:[74.4,52], bodyMin:{high:14,mid:18,low:24}},
].map(Object.freeze));

// Mask comments and strings, retaining source offsets. No JS is translated or
// evaluated here. The execution remains the VM's actual authored function.
// The observer has a deliberately narrow boundary: the one _drawPuff call in
// paintClouds. An unrecognised producer shape is a setup error, never a PASS.
function maskTrivia(text) {
  let out = '', i = 0;
  while (i < text.length) {
    const c = text[i], n = text[i + 1];
    if (c === '/' && (n === '/' || n === '*')) {
      const end = n === '/' ? text.indexOf('\n', i + 2) : text.indexOf('*/', i + 2);
      const stop = end < 0 ? text.length : end + (n === '*' ? 2 : 0);
      out += text.slice(i, stop).replace(/[^\n]/g, ' '); i = stop;
    } else if (c === '"' || c === "'" || c === '`') {
      const start = i++;
      while (i < text.length) { if (text[i] === '\\') i += 2; else if (text[i++] === c) break; }
      out += text.slice(start, i).replace(/[^\n]/g, ' ');
    } else { out += c; i++; }
  }
  return out;
}

function instrumentPainter(fn) {
  const matches = [...maskTrivia(fn).matchAll(/\b_drawPuff\s*\(/g)];
  if (matches.length !== 1) throw new Error('S4 setup: expected one authored puff consumer');
  const at = matches[0].index;
  return fn.slice(0, at) +
    '__s4Observe({di,slot:i,copy,pi,bandY,spread,cx,cy,px,py,pr,facing,sCos,rim,sl,mrim,color:col.slice(),alpha:aBase,decks:decks.map(d=>d.slice())});\n' + fn.slice(at);
}

export function mutateRimCoefficient(source, replacement = 0.425) {
  if (!Number.isFinite(replacement)) throw new Error('S4 setup: finite coefficient required');
  const mask = maskTrivia(source), declaration = /\bfunction\s+paintClouds\s*\(/.exec(mask), start = declaration?.index;
  if (start === undefined) throw new Error('S4 setup: missing authored paintClouds');
  const tail = mask.slice(start), rim = /\brim\s*=([^;]+);/.exec(tail);
  if (!rim) throw new Error('S4 setup: missing rim assignment');
  const numbers = [...rim[0].matchAll(/\b0\.85\b/g)];
  if (numbers.length === 1) {
    const index = start + rim.index + numbers[0].index;
    return source.slice(0, index) + replacement + source.slice(index + 4);
  }
  // Equivalent arithmetic need not spell the coefficient as 0.85. Mutate the
  // consumed expression by the same scale, retaining its original evaluation.
  // The baseline oracle still requires the body's effective coefficient 0.85.
  const assignment = start + rim.index, begin = mask.indexOf('=', assignment) + 1, end = assignment + rim[0].length - 1;
  return source.slice(0, begin) + '(' + source.slice(begin, end) + ')*(' + (replacement / .85) + ')' + source.slice(end);
}

function recordingContext() {
  const commands = [], gradients = [];
  let fillStyle = null;
  const context = {
    clearRect(...args) { commands.push(['clearRect', ...args]); },
    beginPath() { commands.push(['beginPath']); },
    arc(...args) { commands.push(['arc', ...args]); },
    fill() { commands.push(['fill', fillStyle?.id ?? fillStyle]); },
    createRadialGradient(...args) {
      const id = gradients.length, gradient = {id, args, stops:[]}; gradients.push(gradient);
      commands.push(['createRadialGradient', id, ...args]);
      return {id, addColorStop(offset, colour) { gradient.stops.push([offset, colour]); commands.push(['addColorStop', id, offset, colour]); }};
    },
    get fillStyle() { return fillStyle; },
    set fillStyle(value) { fillStyle = value; commands.push(['fillStyle', value?.id ?? value]); },
  };
  return {context, commands, gradients};
}

async function sceneFixture(scene, {source = read('src/native/index.html'), hostSource = read('real-sky/native-host-hooks.js')} = {}) {
  const h = await fixture({source, hash:'&simWx=2&simCloud=50'});
  h.clock.wall = Date.parse(scene.utc); h.clock.now = 0;
  h.ctx.__s4Scene = scene;
  h.ctx.SalahNativeCloudLighting = nativeCloudSolarLighting;
  h.run(`lat=__s4Scene.lat;lon=__s4Scene.lon;tz=__s4Scene.tz;_cacheTz=tz;
    FOLLOW_WALL_CLOCK=true;TIMESCALE=1;ADVANCING=false;_simBase=null;_simTz=null;
    {const p=partsInTz(Date.now());today.date.gregorian={date:p.dateStr,day:p.d,month:{number:p.mo},year:p.y};today.meta.timezone=tz;lastDate=p.dateStr;}
    tomorrow=null;_prayerRecordsGeneration=_runtimeGeneration;_cloudReady=false;_cloudMotion.key=null;
    startWeather(true);`);
  h.run(hostSource);
  const snapshot = copy(h.run('SalahNativeSkyHost.capture(false)'));
  const local = h.run('nowParts()');
  const expected = scene.local.split(/[- :]/).map(Number);
  if (JSON.stringify([local.y,local.mo,local.d,local.h,local.mi]) !== JSON.stringify(expected)) throw new Error('S4 setup: local/UTC scene mismatch');
  h.run('applyCloudState(atmosphere(model()))');
  return {h, snapshot};
}

export async function recordScene(scene, options = {}) {
  const {h, snapshot} = await sceneFixture(scene, options), recording = recordingContext();
  const puffs = []; let decks = null;
  h.ctx.__s4Context = recording.context;
  h.ctx.__s4Observe = observation => {
    const p = copy(observation);
    if (decks === null) decks = p.decks.map((d, i) => ({name:deckNames[i], coverage:d[0], radius:d[1], bandY:d[2], spread:d[3], tint:d[4], opacity:d[5], seed:d[6], slots:d[7]}));
    delete p.decks; p.deck = deckNames[p.di]; p.gradientIndex = recording.gradients.length; puffs.push(p);
  };
  if (options.observe !== false) h.run('paintClouds = ' + instrumentPainter(h.run('paintClouds.toString()')));
  h.run('_cloudCtx=__s4Context;paintClouds(simNow()/1000)');
  const state = copy(h.run('({sunUp:cloudState.sunUp,warmth:cloudState.warmth,sunCol:cloudState.sunCol,moonLit:cloudState.moonLit,moonCol:cloudState.moonCol,covers:[cloudState.covLow,cloudState.covMid,cloudState.covHigh],weather:weatherDecision().record})'));
  const light = nativeCloudSolarLighting(snapshot), mapping = skyProjection(light.camera), sun = horizontalDirection(light.sun);
  const canvas = {width:h.select('.cloudcanvas').width,height:h.select('.cloudcanvas').height};
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i], nextIndex = puffs[i+1]?.gradientIndex ?? recording.gradients.length;
    p.gradientCount = nextIndex - p.gradientIndex; p.drawn = p.gradientCount > 0;
    const ray = mapping.unproject(p.cx / canvas.width * light.camera.width, p.cy / canvas.height * light.camera.height).enu;
    p.thetaDeg = degrees(dot(ray, sun));
  }
  return {scene:scene.id, snapshot, canvas, sun:copy(light.sun), decks, state, puffs, commands:recording.commands, gradients:recording.gradients,
    rainDensity:copy(h.run('Array.from(_colDens)')), publication:copy(h.run('cloudPublicationReceipt()'))};
}

export async function compareCoefficient(scene = SCENES[1], {source:original = read('src/native/index.html')} = {}) {
  const baseline = await recordScene(scene, {source:original});
  const mutant = await recordScene(scene, {source:mutateRimCoefficient(original)});
  if (baseline.puffs.length !== mutant.puffs.length || baseline.gradients.length !== mutant.gradients.length) throw new Error('S4 control changed puff population');
  let changedRim = 0, changedGradientColours = 0, changedAlpha = 0, maxHalfRimError = 0;
  for (let i = 0; i < baseline.puffs.length; i++) {
    const a = baseline.puffs[i], b = mutant.puffs[i];
    if (a.rim !== b.rim) changedRim++;
    if (a.alpha !== b.alpha) changedAlpha++;
    maxHalfRimError = Math.max(maxHalfRimError, Math.abs(b.rim - a.rim / 2));
  }
  for (let i = 0; i < baseline.gradients.length; i++) if (JSON.stringify(baseline.gradients[i].stops) !== JSON.stringify(mutant.gradients[i].stops)) changedGradientColours++;
  return {scene:scene.id, seed:'0.85 -> 0.425 in the executed authored rim expression', sourceSha256:sha(original), mutantSourceSha256:sha(mutateRimCoefficient(original)),
    changedRim, changedGradientColours, changedAlpha, maxHalfRimError,
    baselineRims:baseline.puffs.map(p=>p.rim), mutantRims:mutant.puffs.map(p=>p.rim)};
}

export async function measureCensus({sunSign = 1, hostSource, records} = {}) {
  if (![1,-1].includes(sunSign)) throw new Error('S4 setup: Sun sign must be +1 or -1');
  const rays = [], summary = [], scenes = [];
  for (let index = 0; index < SCENES.length; index++) {
    const scene = SCENES[index], record = records?.[index] ?? await recordScene(scene, {hostSource});
    const light = nativeCloudSolarLighting(record.snapshot), mapping = skyProjection(light.camera), sun = horizontalDirection(light.sun).map(x => x * sunSign);
    scenes.push({id:scene.id,local:scene.local,snapshot:record.snapshot,sun:record.sun});
    if (!record.decks || record.decks.length !== 3) throw new Error('S4 setup: no observed authored deck table');
    for (const deck of record.decks) {
      const observed = [];
      for (let step = 0; step <= 40; step++) {
        const u = step / 40, v = deck.bandY, ray = mapping.unproject(u * light.camera.width, v * light.camera.height).enu;
        const cosine = dot(ray,sun), actual = light.sample(u,v), thetaDeg = degrees(cosine);
        const row = {scene:scene.id,deck:deck.name,u,v,ray:copy(ray),sun:copy(sun),dot:cosine,thetaDeg,facing:actual.facing};
        rays.push(row); observed.push(row);
      }
      const minimum = observed.reduce((a,b)=>a.thetaDeg < b.thetaDeg ? a : b), maximum = Math.max(...observed.map(r=>r.thetaDeg));
      summary.push({scene:scene.id,deck:deck.name,v:deck.bandY,samples:observed.length,thetaMinDeg:minimum.thetaDeg,thetaMaxDeg:maximum,uAtMin:minimum.u,
        bodyMinDeg:scene.bodyMin[deck.name],errorDeg:minimum.thetaDeg-scene.bodyMin[deck.name]});
    }
  }
  return {sunSign,scenes,rays,summary};
}

export function checkCensus(census) {
  const failures = [], expected = new Set(SCENES.flatMap(s=>deckNames.flatMap(d=>Array.from({length:41},(_,i)=>`${s.id}/${d}/${i/40}`))));
  if (census?.rays?.length !== expected.size) failures.push('ray count');
  for (const r of census?.rays ?? []) {
    const key = `${r.scene}/${r.deck}/${r.u}`;
    if (!expected.delete(key)) failures.push('unexpected/duplicate ray: '+key);
    if (![r.thetaDeg,r.dot,r.facing,r.v,...(r.ray??[]),...(r.sun??[])].every(Number.isFinite) || r.ray?.length !== 3 || r.sun?.length !== 3) failures.push('nonfinite/incomplete ray: '+key);
    else if (Math.abs(dot(r.ray,r.sun)-r.dot)>1e-12 || Math.abs(degrees(r.dot)-r.thetaDeg)>1e-10 ||
      Math.abs(Math.hypot(...r.ray)-1)>1e-12 || Math.abs(Math.hypot(...r.sun)-1)>1e-12 ||
      (census.sunSign===1 && Math.abs(r.facing-Math.max(0,r.dot))>1e-12)) failures.push('inconsistent ray: '+key);
  }
  if (expected.size) failures.push('missing rays');
  const summaries = new Set(SCENES.flatMap(s=>deckNames.map(d=>`${s.id}/${d}`)));
  for (const r of census?.summary ?? []) {
    const key = `${r.scene}/${r.deck}`, scene = SCENES.find(s=>s.id===r.scene);
    if (!summaries.delete(key)) failures.push('unexpected/duplicate summary: '+key);
    const values = (census.rays??[]).filter(x=>x.scene===r.scene&&x.deck===r.deck).map(x=>x.thetaDeg);
    const minimum = Math.min(...values), target = scene?.bodyMin[r.deck];
    if (!Number.isFinite(r.thetaMinDeg) || !Number.isFinite(target) || values.length !== 41 || Math.abs(minimum-r.thetaMinDeg)>1e-10 || Math.abs(r.thetaMinDeg-target)>1) failures.push('one-degree body oracle: '+key);
  }
  if (summaries.size) failures.push('missing summaries');
  return {pass:failures.length===0,failures};
}

export function normalisedHG(thetaDeg, g) {
  return phaseHG(Math.cos(thetaDeg*Math.PI/180),g) / phaseHG(1,g);
}
export function compactForwardWeight(thetaDeg) {
  if (thetaDeg <= 15) return 1;
  if (thetaDeg >= 25) return 0;
  const u = (thetaDeg-15)/10; return 1-u*u*(3-2*u);
}

export function assessForwardShape(weight) {
  const failures = new Set(); let previous = Infinity;
  for (let i = 0; i <= 1440; i++) {
    const theta = i / 8, value = weight(theta);
    if (!Number.isFinite(value) || value < 0 || value > 1 + 1e-12) failures.add('unbounded/nonfinite');
    if (value > previous + 1e-12) failures.add('nonmonotone');
    if (theta >= 25 && value !== 0) failures.add('noncompact');
    previous = value;
  }
  if (Math.abs(weight(0)-1)>1e-12) failures.add('peak not normalised');
  return {pass:failures.size===0,failures:[...failures],grid:{fromDeg:0,toDeg:180,stepDeg:0.125,cutoffDeg:25},
    scope:'Numerical shape checks under the body\'s provisional compact-support criterion; no physical parameter approval or product qualification.'};
}

function researchComparisons(records) {
  const angles = [0,5,10,15,20,25,28,30,45,60,71,90,180];
  const weights = angles.map(thetaDeg=>({thetaDeg,cosine:Math.max(0,Math.cos(thetaDeg*Math.PI/180)),HG076:normalisedHG(thetaDeg,.76),HG085:normalisedHG(thetaDeg,.85),compact:compactForwardWeight(thetaDeg)}));
  const scenes = records.map(record=>{
    const drawn = record.puffs.filter(p=>p.drawn), positive = drawn.filter(p=>p.rim>0);
    return {scene:record.scene,puffAttempts:record.puffs.length,drawnPuffs:drawn.length,positiveRims:positive.length,thetaMinDeg:Math.min(...drawn.map(p=>p.thetaDeg)),thetaMaxDeg:Math.max(...drawn.map(p=>p.thetaDeg)),
      cases:[.76,.85].map(g=>{
        let before=0,v1=0,v2=0,v3=0,maxDelta=0,changedPuffs=0;
        for(const p of drawn){
          // Candidate hook exposes max(0,cos(theta)); preserve that allowed
          // convention for V1. The separate scientific oracle uses full theta.
          const side=record.state.sunUp*Math.max(0,p.sCos),phase=phaseHG(p.facing,g)/phaseHG(1,g),w=phase*compactForwardWeight(p.thetaDeg);
          const replacement=.85*side*phase,addition=.25*side*w,delta=addition*(1-p.rim),total=p.rim+delta;
          before+=p.rim;v1+=replacement;v2+=total;v3+=.75*p.rim+.25*replacement;
          maxDelta=Math.max(maxDelta,delta);if(addition>0)changedPuffs++;
        }
        return {g,baselineRimSum:before,v1RimSum:v1,v1Retention:before?v1/before:null,v2RimSum:v2,v2MaxDelta:maxDelta,v2AffectedPuffs:changedPuffs,v3QuarterBlendRimSum:v3,
          v3QuarterBlendRetention:before?v3/before:null};
      })};
  });
  const oracle = [];
  for(const g of [.76,.85])for(const tau of [.001,.01])for(const thetaDeg of angles){
    const omega=1,phasePerSteradian=phaseHG(Math.cos(thetaDeg*Math.PI/180),g);
    oracle.push({g,tau,omega,thetaDeg,phasePerSteradian,thinEdgeShape:omega*phasePerSteradian*tau,
      normalisedShape:normalisedHG(thetaDeg,g),compactCandidateWeight:normalisedHG(thetaDeg,g)*compactForwardWeight(thetaDeg)});
  }
  const compact = theta=>normalisedHG(theta,.85)*compactForwardWeight(theta);
  const shapeControls = {
    compactProposal:assessForwardShape(compact),
    untruncatedHG:assessForwardShape(theta=>normalisedHG(theta,.85)),
    secondaryLobe:assessForwardShape(theta=>compact(theta)+.2*Math.exp(-(((theta-20)/2)**2))),
  };
  const provisionalBounds = [.76,.85].map(g=>{
    let maxDelta=-Infinity,maxTotalRim=-Infinity,thetaAtDeltaMaxDeg=null,sideAtDeltaMax=null;
    for(let step=0;step<=2500;step++){
      const theta=step/100,facing=Math.cos(theta*Math.PI/180),w=normalisedHG(theta,g)*compactForwardWeight(theta);
      // Let side=sunUp*max(0,sCos). It spans [0,1]. The quadratic
      // delta=.25*w*side*(1-.85*facing*side) has this exact side maximum.
      const side=Math.min(1,1/(1.7*facing)),delta=.25*w*side*(1-.85*facing*side),totalAtOne=.85*facing+.25*w*(1-.85*facing);
      if(delta>maxDelta){maxDelta=delta;thetaAtDeltaMaxDeg=theta;sideAtDeltaMax=side;}
      maxTotalRim=Math.max(maxTotalRim,totalAtOne);
    }
    return {g,thetaStepDeg:.01,sideOptimisation:'Analytic quadratic maximum over side=sunUp*max(0,sCos) in [0,1]; facing=cos(theta).',maxDelta,thetaAtDeltaMaxDeg,sideAtDeltaMax,maxTotalRim,
      scope:'Arithmetic of the provisional V2 formula only. Does not establish physical or perceptual smallness.'};
  });
  return {aerosolG:normaliseAtmosphere().aerosolG,weights,scenes,thinEdgeOracle:oracle,shapeControls,provisionalBounds,
    declaredInterpretation:'Dimensionless shape comparison with omega=1 and specified optically thin tau. Per-puff V1/V2/V3 use the actual hook facing=max(0,cos(theta)); the thin-edge oracle retains full signed theta. V2 uses the algebraically identical rim+addition*(1-rim) form to preserve exact identity for zero addition. No particle microphysics, calibrated radiance, production candidate, or native pixels. V3 quarter blend is a stated illustrative variant, not a body-selected design.'};
}

function sourceIdentities() {
  const files = new Set(['src/native/index.html','src/native/config.js','real-sky/native-host-hooks.js','tools/qa/r003c_s4_measure.mjs',
    'tests/weather-no-timetable-fixture.cjs','tests/r001d-harness.cjs','tests/native-script-contract.js','tests/native-inline-runtime.cjs']);
  function visit(relative) {
    if(files.has(relative))return; files.add(relative);
    const text=read(relative);
    for(const match of text.matchAll(/\b(?:import|export)\s+(?:[^'";]*?\s+from\s*)?['"](\.[^'"]+)['"]/g)) {
      visit(path.posix.normalize(path.posix.join(path.posix.dirname(relative),match[1])));
    }
  }
  visit('real-sky/native-preview.mjs');
  return Object.fromEntries([...files].sort().map(file=>[file,sha(fs.readFileSync(path.join(root,file)))]));
}

export async function measureAll() {
  const records = [];
  for(const scene of SCENES) records.push(await recordScene(scene));
  const census = await measureCensus({records}), signControl = await measureCensus({records,sunSign:-1});
  const complementErrors = census.rays.map((r,i)=>Math.abs(r.thetaDeg+signControl.rays[i].thetaDeg-180));
  return {schema:'R003C-S4-offline-v1',scope:{nativePixels:false,productionChanged:false,ownerAcceptance:false,independentReview:false,
    fixture:'Full authored VM; recorded Canvas 2-D calls; actual host capture and physical cloud hook. Synthetic timetable retains fixture prayer clocks with each requested date/zone. No network provider or browser rendering qualification.'},
    sources:sourceIdentities(),sceneDefinitions:SCENES,baseline:records,census,censusVerdict:checkCensus(census),
    controls:{coefficient:await compareCoefficient(),sunSign:{seed:'Sun ENU vector multiplied by -1 before each ray dot product',verdict:checkCensus(signControl),
      maxComplementErrorDeg:Math.max(...complementErrors),summary:signControl.summary}},research:researchComparisons(records)};
}

async function main() {
  const args = process.argv.slice(2);
  if(args.length!==2||!['--out','--check'].includes(args[0]))throw new Error('Usage: node tools/qa/r003c_s4_measure.mjs --out FILE | --check FILE');
  const evidence=await measureAll();
  if(!evidence.censusVerdict.pass||!evidence.controls.coefficient.changedRim||!evidence.controls.coefficient.changedGradientColours||evidence.controls.sunSign.verdict.pass) throw new Error('S4 evidence/control gate failed');
  if(args[0]==='--out')fs.writeFileSync(args[1],JSON.stringify(evidence,null,2)+'\n');
  else if(JSON.stringify(JSON.parse(fs.readFileSync(args[1],'utf8')))!==JSON.stringify(evidence))throw new Error('S4 evidence differs from current source-bound rerun');
  console.log(JSON.stringify({result:'PASS',rays:evidence.census.rays.length,deckRows:evidence.census.summary.length,puffs:evidence.baseline.reduce((n,r)=>n+r.puffs.length,0),
    coefficientChangedRims:evidence.controls.coefficient.changedRim,coefficientChangedGradientColours:evidence.controls.coefficient.changedGradientColours,sunSignRejected:!evidence.controls.sunSign.verdict.pass}));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(error=>{console.error(error.message);process.exitCode=1;});
