import fs from 'node:fs';
import {mods,track,factors,preview,moonOwner,patchDelta,exteriorDelta,pixelAtPatch,fixedFactor,engineFor,accepted,patchStepExcess,exteriorStepExcess,mainFromCurrent} from './support.mjs';
const start=Date.parse(process.argv[2]??'2026-09-02T10:27:39Z'),count=+(process.argv[3]??3),sec=+(process.argv[4]??21),tier=process.argv[5]??'preview',dpr=+(process.env.SEQ_DPR??2),warm=Date.parse(process.env.SEQ_WARM??process.argv[2]??'2026-09-02T10:00Z'),host=track(warm),owner=moonOwner(),engines={};
const output=value=>{const text=JSON.stringify(value)+'\n';if(process.env.LOG_FILE)fs.appendFileSync(process.env.LOG_FILE,text);else process.stdout.write(text);};
const nominalExterior={radius:52.0704};
if(tier==='refined')for(const name of ['current','main'])engines[name]=engineFor(mods[name]);
const render=async(name,s)=>tier==='refined'?accepted(mods[name],await engines[name].render(mods[name].contract.nativeJob(s,true)),mods[name].contract.nativeJob(s,true)):preview(mods[name],s);
function bytes(p){return p.rgba??mods.current.encode(p.raster.linear,p.raster.effectiveExposure);}
function patch(p,s,prepared){return owner.compose(p.raster.starPreview?p:{...p,raster:{...p.raster,starPreview:true}},{...s,dpr},prepared);}
let last=null;const records=[];
for(let n=0;n<count;n++){
 const t=start+n*sec*1000,s={...host.capture(t),dpr},f=factors(s),prepared=owner.prepare(s),rendered={};
 let refinedPair=null;
 if(tier==='refined'&&process.env.REUSE_REFINED_RAW==='1'){
  const j=mods.current.contract.nativeJob(s,true),raw=await engines.current.render(j);
  if(raw.raster.physicalState.sun.altDeg<-20)throw Error('Raw shared-refinement probe restricted to twilight/day before worker lunar display');
  refinedPair={current:accepted(mods.current,raw,j),main:accepted(mods.main,raw,mods.main.contract.nativeJob(s,true))};
 }
 for(const name of ['current','main']){const p=refinedPair?.[name]??(name==='main'&&tier==='preview'&&process.env.REUSE_RAW==='1'?mainFromCurrent(rendered.current.p,s):await render(name,s));rendered[name]={p,bytes:bytes(p),patch:patch(p,s,prepared)};}
 if(process.env.SAVE_PIXELS){for(const name of ['current','main']){const q=rendered[name],stem=process.env.SAVE_PIXELS+'-'+n+'-'+name;fs.writeFileSync(stem+'-sky.rgba',q.bytes);if(q.patch.visible){fs.writeFileSync(stem+'-moon.rgba',q.patch.rgba);fs.writeFileSync(stem+'-moon.json',JSON.stringify(q.patch.geometry));}}}
 const row={n,t:new Date(t).toISOString(),tier,sec,dpr,targetEpoch:s.moonTargetEpoch??null,outsideRadius:+(process.env.EXTERIOR_RADIUS??55),nominalOutsideRadius:nominalExterior.radius,factor:f.current.factor,d:f.current.distance,sun:f.sun,lag:f.lag};
 if(last){
  row.from=last.row.t;row.beforeFactor=last.row.factor;
  for(const name of ['current','main'])row[name]={inside:patchDelta(last.rendered[name].patch,rendered[name].patch),outside:exteriorDelta(last.rendered[name].bytes,rendered[name].bytes,last.s,s),outsideNominal:exteriorDelta(last.rendered[name].bytes,rendered[name].bytes,last.s,s,nominalExterior)};
  row.stepExcess={inside:patchStepExcess(last.rendered.current.patch,rendered.current.patch,last.rendered.main.patch,rendered.main.patch),outside:exteriorStepExcess(last.rendered.current.bytes,rendered.current.bytes,last.rendered.main.bytes,rendered.main.bytes,last.s,s),outsideNominal:exteriorStepExcess(last.rendered.current.bytes,rendered.current.bytes,last.rendered.main.bytes,rendered.main.bytes,last.s,s,nominalExterior)};
  const point=row.current.inside.interiorWitness;row.mainAtCandidateInterior=point?{point,before:pixelAtPatch(last.rendered.main.patch,point),after:pixelAtPatch(rendered.main.patch,point)}:null;
  const pointO=row.current.outside.witness;if(pointO){const [x,y]=pointO.logical,i=4*(Math.floor(y)*325+Math.floor(x));row.mainAtCandidateExterior={point:pointO,before:[...last.rendered.main.bytes.slice(i,i+3)],after:[...rendered.main.bytes.slice(i,i+3)]};}
  // Incoming native surface/geometry is identical on both sides of this control.
  // It removes phase/geometry changes, retaining each real sky at its own UTC.
  if(process.env.HELD_V5==='1'||process.env.FACTOR_ONLY==='1')for(const name of ['current','main'])row[name].heldIncomingV5=patchDelta(patch(last.rendered[name].p,s,prepared),rendered[name].patch);
  if(process.env.FACTOR_ONLY==='1'){
   const held=await render('current',fixedFactor(s,last.row.factor));
   row.factorOnly={inside:patchDelta(patch(held,s,prepared),rendered.current.patch),outside:exteriorDelta(bytes(held),rendered.current.bytes,s,s),outsideNominal:exteriorDelta(bytes(held),rendered.current.bytes,s,s,nominalExterior)};
  }
 }
 if(process.env.COMPARE_ACCEPTED==='1'&&tier==='preview'){
  const old=preview(mods.accepted,{...s,moonSlot:s.freshSlot}),cold=preview(mods.current,{...s,moonSlot:s.freshSlot});
  row.acceptedVsCurrent={inside:patchDelta(patch(old,s,prepared),rendered.current.patch),outside:exteriorDelta(bytes(old),rendered.current.bytes,s,s),outsideNominal:exteriorDelta(bytes(old),rendered.current.bytes,s,s,nominalExterior)};
  row.coldVsAccepted={inside:patchDelta(patch(old,s,prepared),patch(cold,s,prepared)),outside:exteriorDelta(bytes(old),bytes(cold),s,s),outsideNominal:exteriorDelta(bytes(old),bytes(cold),s,s,nominalExterior)};
 }
 output(row);records.push(row);last={row,s,rendered};
}
for(const e of Object.values(engines))e.dispose();
const best=path=>records.filter(r=>r.current).reduce((a,b)=>{const get=x=>path.reduce((v,k)=>v?.[k],x)??-1;return get(b)>get(a)?b:a;},null);
output({kind:'summary',start:new Date(start).toISOString(),count,sec,tier,dpr,maxCandidateCovered:best(['current','inside','max']),maxCandidateInside:best(['current','inside','interiorMax']),maxCandidateOutside:best(['current','outside','max']),maxCandidateOutsideNominal:best(['current','outsideNominal','max']),maxMainCovered:best(['main','inside','max']),maxMainInside:best(['main','inside','interiorMax']),maxMainOutside:best(['main','outside','max']),maxMainOutsideNominal:best(['main','outsideNominal','max']),maxCoveredPixelExcess:best(['stepExcess','inside','covered','maxPixelExcess']),maxInsidePixelExcess:best(['stepExcess','inside','interior','maxPixelExcess']),maxOutsidePixelExcess:best(['stepExcess','outside','maxPixelExcess']),maxOutsideNominalPixelExcess:best(['stepExcess','outsideNominal','maxPixelExcess'])});
