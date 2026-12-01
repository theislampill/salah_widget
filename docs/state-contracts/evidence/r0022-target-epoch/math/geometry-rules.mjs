// Bounded policy experiment. Source tree remains untouched. Only the two
// indicated native owner functions are overridden inside isolated VM realms.
// All physical atmosphere, catalogue, display law, encoder and initial-V5
// composition are the repository's actual production implementations.
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import os from 'node:os';
const controls=process.env.EVIDENCE_CONTROLS_ROOT??path.join(os.tmpdir(),'salah-r0022-target-epoch-controls');
const measureFinal=process.env.MEASURE_FINAL==='1';
if(!measureFinal)process.env.EVIDENCE_CURRENT_ROOT=path.join(controls,'base8fb2');
const {roots,mods,preview,moonOwner,patchDelta,exteriorDelta,patchStepExcess,exteriorStepExcess}=await import('./support.mjs');
const require=createRequire(import.meta.url),{load}=require(path.join(roots.current,'tests/r001d-harness.cjs'));
if(!process.env.LOG_FILE)throw Error('Set LOG_FILE to a new result path.');
const out=process.env.LOG_FILE;fs.closeSync(fs.openSync(out,'wx'));
const append=o=>fs.appendFileSync(out,JSON.stringify(o)+'\n');
const wrapHash='#lat=80&lon=0&tz=UTC&skyAz=341.1053759472153&skyAlt=-17.845838052307514&skyFov=70&skyRoll=0';
const cases=[
 {name:'hour-angle-wrap-1ms',hash:wrapHash,utc:'2026-11-28T15:43:10.805Z',gap:1},
 {name:'hour-angle-wrap-120001ms',hash:wrapHash,utc:'2026-11-28T15:43:10.805Z',gap:120001},
 {name:'tenth-pixel-rounding-1ms',hash:'#lat=28.54&lon=-81.38&tz=America%2FNew_York',utc:'2026-11-29T11:20:02.061Z',gap:1},
];
if(measureFinal)cases.push({name:'same-utc-explicit-clock-reset',hash:wrapHash,utc:'2026-11-28T15:43:10.805Z',gap:1,reset:true});
const overrides=measureFinal?{implemented:null}:{baseline:null,noSlew:'moonRegistrationPoint=slot=>({x:slot.x,y:slot.y});',slewNoGapSnap:'moonTargetContinues=(prior,utcMs)=>utcMs>=prior.utcMs;'};
const owner=moonOwner();
function capture(h){return {...h.run('window.SalahNativeSkyHost.capture(false)'),timeScale:1,dpr:2,paused:false,weather:{src:'sim',temp:68,vis:20000},units:'f',lp:0};}
function snapshots(c,override){
 const h=load({hash:c.hash}),t=Date.parse(c.utc);h.run('FOLLOW_WALL_CLOCK=true;renderMoonPBR=()=>{};');if(override)h.run(override);
 h.clock.wall=t-c.gap;h.run('renderMoon();');h.clock.wall=t;const before=capture(h);
 if(c.reset){h.ctx.fixtureResetUtc=t;h.run('window.SalahClock.set({rate:1,utcMs:fixtureResetUtc});');}
 h.run('renderMoon();');const after=capture(h);
 const fresh=h.run(`nativeLunarSlot(nativeLunarSnapshot(new Date(${t}),lat,lon,SIM))`);
 return {before,after,fresh};
}
const patch=(p,s,prepared)=>owner.compose(p,s,prepared);
const delta=(a,b,s0,s1)=>({lunar:patchDelta(a.patch,b.patch),exterior:exteriorDelta(a.p.rgba,b.p.rgba,s0,s1),exteriorNominal:exteriorDelta(a.p.rgba,b.p.rgba,s0,s1,{radius:52.0704})});
function allSkyDelta(a,b){let max=0,count=0,witness=null;for(let i=0;i<a.length;i+=4){const d=Math.max(...[0,1,2].map(k=>Math.abs(a[i+k]-b[i+k])));if(d)count++;if(d>max){max=d;const p=i/4;witness={logical:[p%325+.5,Math.floor(p/325)+.5],before:[...a.slice(i,i+3)],after:[...b.slice(i,i+3)]};}}return {max,count,total:a.length/4,witness};}
for(const c of cases){
 const records={};
 for(const [rule,override] of Object.entries(overrides)){
  const s=snapshots(c,override),states=[s.before,s.after],prepared=states.map(x=>owner.prepare(x)),rendered=states.map((x,i)=>{const p=preview(mods.current,x);return {p,patch:patch(p,x,prepared[i]),held:patch(p,s.after,prepared[1])};});
  const main=states.map((x,i)=>{const p=preview(mods.main,x);return {p,patch:patch(p,x,prepared[i]),held:patch(p,s.after,prepared[1])};});
  // f090's native capture computes a fresh rounded slot at every read. This
  // control evaluates that exact module law at that fresh slot, while matching
  // the incoming V5 body/geometry. It is not called a full f090 browser replay.
  const acceptedSnapshot={...s.after,moonSlot:s.fresh},acceptedP=preview(mods.accepted,acceptedSnapshot),acceptedPatch=patch(acceptedP,s.after,prepared[1]);
  const factors=rendered.map(r=>r.p.raster.moonAureole);
  const row={kind:'geometry-rule',case:c.name,physicalUtc:c.utc,priorWriteGapMs:c.gap,dpr:2,rule,explicitClockReset:!!c.reset,vmOverride:override,targetEpochs:states.map(x=>x.moonTargetEpoch??null),slots:states.map(x=>x.moonSlot),factorBefore:factors[0].factor,factorAfter:factors[1].factor,factorStep:factors[1].factor-factors[0].factor,
   nativeGeometry:delta(rendered[0],rendered[1],...states),heldIncomingV5:patchDelta(rendered[0].held,rendered[1].held),allSky:allSkyDelta(rendered[0].p.rgba,rendered[1].p.rgba),
   mainNativeGeometry:delta(main[0],main[1],...states),mainHeldIncomingV5:patchDelta(main[0].held,main[1].held),
   stepExcess:{nativeLunar:patchStepExcess(rendered[0].patch,rendered[1].patch,main[0].patch,main[1].patch),heldLunar:patchStepExcess(rendered[0].held,rendered[1].held,main[0].held,main[1].held),exterior:exteriorStepExcess(rendered[0].p.rgba,rendered[1].p.rgba,main[0].p.rgba,main[1].p.rgba,...states)},
   f090Fresh:{factor:acceptedP.raster.moonAureole.factor,slot:s.fresh,afterHeldDifference:patchDelta(acceptedPatch,rendered[1].held),afterExteriorDifference:exteriorDelta(acceptedP.rgba,rendered[1].p.rgba,s.after,s.after)}};
  append(row);records[rule]=row;
 }
 console.log(JSON.stringify({case:c.name,rules:Object.fromEntries(Object.entries(records).map(([k,r])=>[k,{factorStep:r.factorStep,nativeLunar:r.nativeGeometry.lunar.max,nativeInterior:r.nativeGeometry.lunar.interiorMax,heldV5:r.heldIncomingV5.max,sky:r.allSky.max,exterior:r.nativeGeometry.exterior.max,mainNative:r.mainNativeGeometry.lunar.max,mainHeld:r.mainHeldIncomingV5.max,f090:r.f090Fresh.afterHeldDifference.max}]))}));
}
