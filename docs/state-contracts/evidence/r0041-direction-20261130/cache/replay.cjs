'use strict';
// Research-only VM replay. Extracts the checked-in host rig read-only; fake
// worker responses contain zero pixels and do NOT establish browser behaviour.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '../../../../..');
const testDir = path.join(root, 'moon/tests');
const sourceDir = path.join(root, 'moon/src');
const html = fs.readFileSync(path.join(root, 'src/native/index.html'), 'utf8');
const hostTest = fs.readFileSync(path.join(testDir, 'host.test.cjs'), 'utf8');
const rigStart = hostTest.indexOf('function rig(');
const rigEnd = hostTest.indexOf('\n}\n', rigStart) + 3;
assert.ok(rigStart >= 0 && rigEnd > rigStart);
const rigSource = hostTest.slice(rigStart, rigEnd);
const eph = {Math, Date, SIM: {}, lat: 24.47, lon: 39.61, moonSky: {}};
vm.createContext(eph);
const astroStart = html.indexOf('const _RAD=Math.PI/180');
const astroEnd = html.indexOf('// Galactic centre', astroStart);
const snapSource = html.slice(html.indexOf('function nativeLunarSnapshot('), html.indexOf('\nfunction renderMoon('));
const dirStart = html.indexOf('let _moonDirMemo=');
const dirSource = html.slice(dirStart, html.indexOf('\n}\n', html.indexOf('function nativeLunarPhaseDirection(')) + 3);
vm.runInContext(html.slice(astroStart, astroEnd) + html.match(/const MOON_SCALE_MIN=.*?;/)[0] + html.match(/const clamp\s*=.*?;/)[0] + snapSource + dirSource + `
  this.moonIllum=moonIllum;
  this.snapshot=d=>{const s=nativeLunarSnapshot(d,24.47,39.61,{});
    moonSky={frac:s.frac,waxing:s.waxing,_epochMin:Math.floor(d.getTime()/60000)};
    return {fraction:s.frac,waxing:s.waxing,phaseDirection:nativeLunarPhaseDirection().phaseDirection};};`, eph);

const B = 0.0416;
const alpha = f => Math.acos(Math.max(-1, Math.min(1, 2*f-1)));
function replaceExactly(source, before, after) {
  assert.equal(source.split(before).length, 2, 'instrumentation replacement must be unique: ' + before.slice(0, 70));
  return source.replace(before, after);
}

function makeRig(options, variant) {
  const reads = Object.create(fs);
  reads.readFileSync = (filename, ...rest) => {
    let text = fs.readFileSync(filename, ...rest);
    if (path.resolve(filename) === path.join(sourceDir, 'moon-native.mjs') && (variant.leadFraction !== undefined || variant.taper)) {
      const before = 'const out=nativeCalendarMoonScene({...s,waxing:d===1},p);out.sun=[out.sun[0],(s.waxing?1:-1)*Math.abs(out.sun[1]),out.sun[2]];out.waxing=s.waxing;out.leadDirection=d;return out;';
      const signal = variant.taper ? 's.phaseLeadSignal' : `d*${variant.leadFraction}`;
      const after = `const out=nativeCalendarMoonScene({...s,waxing:d===1},p);const a0=Math.acos(2*s.fraction-1),signal=${signal},a=Math.max(0,Math.min(Math.PI,a0-(2*PHASE_POSITION_BUDGET/s.maximumPhaseDiameter)*(1-1e-9)*signal));out.fraction=(1+Math.cos(a))/2;out.sun=[Math.cos(a),(s.waxing?1:-1)*Math.sin(a),0];out.waxing=s.waxing;out.leadDirection=${variant.leadFraction === 0 ? '0' : 'd'};out.leadSignal=signal;return out;`;
      text = replaceExactly(text, before, after);
      if (variant.taper) text = replaceExactly(text,
        'const d=s.phaseDirection;if((s.timeScale??1)<=0||(d!==1&&d!==-1))return nativeCalendarMoonScene(s,p);',
        'const d=s.phaseDirection;if((s.timeScale??1)<=0||![-1,0,1].includes(d))return nativeCalendarMoonScene(s,p);');
    }
    if (path.resolve(filename) === path.join(sourceDir, 'moon-native.mjs') && variant.captureAnchor) {
      text = replaceExactly(text,
        'const phaseError=(record,s)=>Math.abs(phaseDrift(record,s));',
        'const phaseError=(record,s)=>Math.abs(phaseDrift(record,s));\n const captureProgress=(record,s)=>s.phaseDiameter/2*Math.abs(Math.acos(2*s.fraction-1)-Math.acos(2*record.scene.requestedNativeFraction-1));');
      assert.equal(text.split('phaseDrift(accepted,s)<PHASE_POSITION_BUDGET/4').length,3);
      text=text.replaceAll('phaseDrift(accepted,s)<PHASE_POSITION_BUDGET/4','captureProgress(accepted,s)<PHASE_POSITION_BUDGET/4');
    }
    if (path.resolve(filename) === path.join(sourceDir, 'moon-native.mjs') && variant.envelopeSeconds) {
      const outside = variant.preserveOutside ? '(Math.abs(s.phaseLeadSignal)===1?phaseDrift(record,s)>=PHASE_POSITION_BUDGET/4:' : '';
      const close = variant.preserveOutside ? ')' : '';
      text = replaceExactly(text,
        'const phaseError=(record,s)=>Math.abs(phaseDrift(record,s));',
        `const phaseError=(record,s)=>Math.abs(phaseDrift(record,s));\n const cacheRefreshDue=(record,s)=>${outside}s.cacheForecastFractions.some(f=>s.phaseDiameter/2*Math.abs(Math.acos(2*f-1)-Math.acos(2*record.scene.fraction-1))>=PHASE_POSITION_BUDGET)${close};`);
      assert.equal(text.split('phaseDrift(accepted,s)<PHASE_POSITION_BUDGET/4').length,3);
      text=text.replaceAll('phaseDrift(accepted,s)<PHASE_POSITION_BUDGET/4','!cacheRefreshDue(accepted,s)');
    }
    return text;
  };
  return new Function('require', '__dirname', 'process', 'fs', 'vm', 'path', 'crypto', 'const src=path.join(__dirname,"../src");' + rigSource + ';return rig;')(require, testDir, process, reads, vm, path, crypto)(options);
}

function drive({startISO='2026-02-01T20:30:37Z', minutes=30, jobS=70, up=1, dpr=1, diameter=104, variant}) {
  const r = makeRig({initial:true, diameter}, variant);
  let clears=0, composes=0;
  const oldClear=r.detail.clear.bind(r.detail);
  r.detail.clear=()=>{clears++;oldClear();};
  r.w.SalahRealSky={compose(){composes++;}};
  const start=Date.parse(startISO);
  Object.assign(r.state,{timeScale:1,up,dpr,utcMs:start});
  const samples=[];
  function signal(now) {
    if (variant.referenceSlopes) {
      const derivative=variant.referenceSlopes[Math.round(now/250)];
      assert.ok(Number.isFinite(derivative));
      r.state.phaseDirection=Math.sign(derivative);
      const x=derivative/(variant.taperScalePerDay??0.01);
      r.state.phaseLeadSignal=Math.abs(x)>=1?Math.sign(x):1.5*x-0.5*x*x*x;
    }
    if (variant.referenceFractions) r.state.fraction=variant.referenceFractions[Math.round(now/250)];
    if (variant.envelopeSeconds) {
      const end=now+variant.envelopeSeconds*1000;
      const points=variant.referenceFractions
        ? variant.referenceFractions.slice(Math.round(now/250),Math.ceil(end/250)+1)
        : [r.state.fraction];
      if(!variant.referenceFractions)for(let k=Math.floor(now/60000)+1;k*60000<=end;k++) points.push(eph.moonIllum(new Date(start+k*60000)).fraction);
      r.state.cacheForecastFractions=points;
    }
  }
  function snap(t) {
    const il=eph.moonIllum(new Date(t)), n=eph.snapshot(new Date(t));
    r.state.fraction=il.fraction;r.state.waxing=il.waxing;
    r.state.phaseDirection=variant.forcedDirection??n.phaseDirection;
    signal(t-start);
    samples.push({utc:new Date(t).toISOString(),nativeFraction:il.fraction,nativeAlpha:alpha(il.fraction),capturedFraction:r.state.fraction,capturedAlpha:alpha(r.state.fraction),nativeWaxing:il.waxing,nativeDirection:n.phaseDirection,suppliedDirection:r.state.phaseDirection});
  }
  snap(start);
  const worker=r.workers.at(-1),rt=r.w.SalahMoonRuntime;
  worker.emit({kind:'ready'});
  let reply=null,last=null,submissions=0,delivered=0,adopted=0,backToBack=0,lastResult=-1e9,refinedAbsentMsAfterFirst=0,maxPresentedNativeErrorPx=0;
  const requests=[],completionEvents=[],cancellations=[];
  let previousCancelled=rt.observe().state.cancelled;
  for(let m=0;m<minutes;m++) {
    if(m) snap(start+m*60000);
    for(let q=0;q<240;q++) {
      const now=m*60000+q*250;
      signal(now);
      rt.request();
      const observed=rt.observe().state, req=r.request();
      if(observed.current)maxPresentedNativeErrorPx=Math.max(maxPresentedNativeErrorPx,observed.phasePrecision?.targetPositionErrorBound??0);
      if(observed.cancelled!==previousCancelled) {
        cancellations.push({elapsedMs:now,cancelled:observed.cancelled,reason:observed.reason});previousCancelled=observed.cancelled;
      }
      if(req&&req.id!==last) {
        if(now-lastResult<=250)backToBack++;
        last=req.id;submissions++;
        requests.push({elapsedMs:now,id:req.id,key:req.identity.key,leadDirection:req.scene.leadDirection??null,leadSignal:req.scene.leadSignal??null,capturedFraction:r.state.fraction,capturedAlpha:alpha(r.state.fraction),sceneFraction:req.scene.fraction,sceneAlpha:alpha(req.scene.fraction),initialErrorPx:Math.ceil(diameter*dpr)/2*Math.abs(alpha(req.scene.fraction)-alpha(r.state.fraction))});
        reply={id:req.id,at:now+jobS*1000,msg:r.response('result')};
      }
      if(reply&&now>=reply.at&&r.request()?.id===reply.id) {
        const before=rt.observe().state.renders;
        worker.emit(reply.msg);delivered++;
        const after=rt.observe().state;
        const accepted=after.renders>before;
        adopted+=Number(accepted);
        completionEvents.push({elapsedMs:now,id:reply.id,adopted:accepted,sceneAlpha:alpha(reply.msg.scene.fraction),capturedAlpha:alpha(r.state.fraction),errorPx:Math.ceil(diameter*dpr)/2*Math.abs(alpha(reply.msg.scene.fraction)-alpha(r.state.fraction)),budgetRemainingPx:B-Math.ceil(diameter*dpr)/2*Math.abs(alpha(reply.msg.scene.fraction)-alpha(r.state.fraction))});
        lastResult=now;reply=null;
      }
      if(adopted&&rt.observe().state.visibleSource!=='refined-terrain')refinedAbsentMsAfterFirst+=250;
      r.advance(250);r.state.utcMs+=250;
    }
  }
  const final=rt.observe().state;
  return {variant:variant.name,fixture:{startISO,minutes,jobS,up,dpr,diameter,pollMs:250,snapshotCadenceMs:variant.referenceFractions?250:60000,snapshotAnchor:variant.referenceFractions?'exact elapsed quarter-second':'startISO exact seconds; as existing R0041 VM drive recipe',geometryFraction:variant.referenceFractions?'independent analytic model exact instant':'native moonIllum held per minute',waxing:'native moonIllum held per minute',worker:'fake zero-filled empirical-adaptive responses',taperScalePerDay:variant.taper?variant.taperScalePerDay??0.01:null,envelopeSeconds:variant.envelopeSeconds??null,preserveHistoricalSchedulingOutsideTaperBand:!!variant.preserveOutside},summary:{submissions,delivered,adopted,cancelled:final.cancelled,fallbacks:r.fallbacks,clears,composes,initialRenders:r.initialRenders,backToBack,refinedAbsentMsAfterFirst,maxPresentedCaptureErrorPx:maxPresentedNativeErrorPx,tier:final.visibleSource,current:final.current,pending:final.pending},requests,completionEvents,cancellations,samples};
}

function main() {
  const variants=[
    {name:'baseline-native-direction'},
    {name:'external-sign-only',forcedDirection:1},
    {name:'external-sign-half-lead',forcedDirection:1,leadFraction:0.5},
    {name:'centered-control',forcedDirection:1,leadFraction:0},
    {name:'external-sign-half-lead-capture-anchor',forcedDirection:1,leadFraction:0.5,captureAnchor:true}
  ];
  const rows=variants.map(variant=>drive({variant}));
  assert.equal(rows[0].summary.submissions,2);
  assert.equal(rows[0].summary.adopted,1);
  assert.equal(rows[1].summary.submissions,30);
  assert.equal(rows[1].summary.adopted,0);
  assert.equal(rows[1].summary.cancelled,29);
  const witness=Date.parse(rows[0].fixture.startISO);
  const drift={};
  for(const seconds of [1,23,37,60,70,120,180,240,300,600,1800]) {
    const a0=alpha(eph.moonIllum(new Date(witness)).fraction),a1=alpha(eph.moonIllum(new Date(witness+seconds*1000)).fraction);
    drift[seconds]={deltaAlpha:a1-a0,absoluteErrorAtD104:104/2*Math.abs(a1-a0),fractionOfBudgetAtD104:104/2*Math.abs(a1-a0)/B,absoluteErrorAtD109:109/2*Math.abs(a1-a0),fractionOfBudgetAtD109:109/2*Math.abs(a1-a0)/B};
  }
  const output={evidenceClass:'Node VM control-flow replay; simulated 30 minutes; zero-pixel fake worker; no visual or real-worker performance evidence',sourceCommit:'004339e4741a4478c49dc963489f4ad50f3cf20d',nativeDriftFromExactWitness:drift,rows};
  fs.writeFileSync(path.join(__dirname,'replay.json'),JSON.stringify(output,null,2)+'\n');
  console.log(JSON.stringify({nativeDriftFromExactWitness:drift,rows:rows.map(({variant,summary})=>({variant,...summary}))},null,2));
}
if(require.main===module) main();
module.exports={drive,eph,alpha,B,makeRig};
