'use strict';
// One resumable entry point for S1. --list is offline. All other runs use the
// common immutable-tree/loopback/child-process framework; no browser is implicit.
const path=require('node:path');
const A=require('./r003b_s1_analysis.cjs');
const K=require('./r003b_s1_capture.cjs');
const C=require('./r003b_s1_compare.cjs');
const Q=require('./r003b_campaign_common.cjs');
const {runCampaign}=Q;
const ENGINES=['chromium','firefox','webkit'];
const ROWS=[...Array.from({length:17},(_,i)=>'S1-'+String(i+1).padStart(2,'0')),'X29'];
const SCENES={owner:{instant:'2026-11-13T20:15:00Z',time:'15:15',isDay:1},day:{instant:'2026-11-13T17:30:00Z',time:'12:30',isDay:1},fajr:{instant:'2026-11-13T10:50:00Z',time:'05:50',isDay:0},night:{instant:'2026-11-14T03:30:00Z',time:'22:30',isDay:0}};
const WEATHER={clear:{code:0,cloud:0,precipitation:0},cloud50:{code:2,cloud:50,precipitation:0},overcast:{code:3,cloud:100,precipitation:0},rain63:{code:63,cloud:95,precipitation:5},thunder95precip5:{code:95,cloud:100,precipitation:5},cirrus:{code:2,cloud:30,precipitation:0}};
const MOON={crescent:.08,half:.5,gibbous:.8,full:.98,new:.01};
function cell(id,engine,kind,scene,dpr,rowIds,more={}){return{id,engine,kind,scene,dpr,rowIds,weather:'clear',priority:50,timeoutMs:150000,...more};}
const cells=[];
for(const engine of ENGINES){
  for(const scene of Object.keys(SCENES))cells.push(cell('primary-'+engine+'-'+scene,engine,'geometry',scene,1,['S1-02','S1-03','S1-05','S1-06',...(scene==='owner'?['S1-11']:[]),...(scene==='night'?['S1-10']:[])],{priority:scene==='owner'?0:30,diagnostic:['owner','night'].includes(scene)}));
  for(const dpr of [1.25,1.5,2])cells.push(cell('dpr-'+engine+'-'+dpr,engine,'geometry','owner',dpr,['S1-04','S1-05',...(dpr===2?['S1-03']:[])],{priority:35,diagnostic:dpr===2}));
  for(const dpr of [1,2])cells.push(cell('shadow-'+engine+'-'+dpr,engine,'geometry','owner',dpr,['S1-03'],{exterior:true,priority:5,diagnostic:dpr===1}));
  for(const weather of ['cloud50','overcast','rain63','thunder95precip5'])cells.push(cell('weather-'+engine+'-'+weather,engine,'weather','day',1,['S1-08'],{weather,priority:40,diagnostic:weather==='cloud50'}));
  for(const variant of ['halo','cirrus',...Object.keys(MOON)])cells.push(cell('registration-'+engine+'-'+variant,engine,'registration',MOON[variant]!=null?'night':'day',1,['S1-07'],{variant,weather:variant==='cirrus'?'cirrus':'clear',moonPhase:MOON[variant]!=null?variant:null,priority:45,timeoutMs:240000,diagnostic:['halo','new'].includes(variant)}));
  for(const scene of ['owner','night'])cells.push(cell('handoff-'+engine+'-'+scene,engine,'handoff',scene,1,['S1-09'],{priority:55,timeoutMs:150000,diagnostic:scene==='owner'}));
  cells.push(cell('performance-'+engine,engine,'performance','owner',1,['S1-13'],{priority:60,timeoutMs:180000}));
  cells.push(cell('scintillation-'+engine,engine,'scintillation','night',1,['S1-10','X29'],{priority:65,timeoutMs:2700000,viewingSupplement:Q.makeViewingPlan({scope:'s1-canvas'})}));
}
for(const mode of ['hw','sw'])cells.push(cell('headed-firefox-'+mode,'firefox','geometry','owner',1,['S1-02','S1-03','S1-06','S1-12'],{headed:true,firefoxMode:mode,priority:70}));
cells.push(cell('external-gates','chromium','external','owner',1,['S1-01','S1-14','S1-15','S1-16','S1-17'],{priority:100,timeoutMs:10000}));
function recipe(c,{running=false,holdMs=8000,variantCss=null}={}){
  const s=SCENES[c.scene],w=WEATHER[c.weather],params=new URLSearchParams({lat:'28.5383',lon:'-81.3792',label:'Central FL',method:'2',tz:'America/New_York',units:'c',seed:'1',qa:'1',motion:'full',simTemp:'24',simFeels:'24',simHumid:'55',simWind:'5',simWx:String(w.code),simCloud:String(w.cloud),simPrecip:String(w.precipitation)});
  if(!running)params.set('simTime',s.time);
  if(c.variant==='halo')params.set('debugOptic','halo');
  if(c.moonPhase){params.set('simMoon',String(MOON[c.moonPhase]));params.set('simWax','1');params.set('simMoonAlt','20');params.set('simMoonH','42');}
  const initScripts=[{script:K.initObservation,arg:{holdMs}}];
  if(variantCss)initScripts.push({script:css=>{const apply=()=>{if(!document.documentElement)return false;const s=document.createElement('style');s.textContent=css;document.documentElement.append(s);return true;};if(!apply())new MutationObserver((_,o)=>{if(apply())o.disconnect();}).observe(document,{childList:true});},arg:variantCss});
  return{hash:'#'+params.toString(),instant:s.instant,weather:{...w,temperature:24,dewPoint:13,rh:55,wind:5,visibility:24000,isDay:s.isDay},clockMode:running?'running':'fixed',headless:c.headed?false:undefined,firefoxUserPrefs:c.firefoxMode==='hw'?{'gfx.webrender.all':true,'gfx.webrender.software':false,'layers.acceleration.force-enabled':true}:c.firefoxMode==='sw'?{'gfx.webrender.software':true}:undefined,host:c.exterior?{iframeWidth:445,iframeHeight:650,cardInset:60}:true,viewport:c.exterior?{width:520,height:740}:{width:400,height:600},initScripts,waitUntil:running?'commit':'domcontentloaded'};
}
const meta=(c,role)=>({role,cell:c.id,engine:c.engine,scene:c.scene,weather:c.weather,moonPhase:c.moonPhase??null,variant:'base'});
const row=(id,verdict,reason,evidence=['measurements.json'])=>({id,verdict,reason,evidence});
function weatherAdmission(name,q){if(!q)return false;const w=WEATHER[name];return q.rawCode===w.code&&(!w.precipitation||(q.modelPrecipMm>0&&q.activePrecip===true))&&(name!=='thunder95precip5'||q.activeThunder===true);}
function maxDelta(b,n,mask=null){let count=0,max=0,sum=0,total=0;for(let i=0;i<b.width*b.height;i++)if(!mask||mask[i]){let d=0;for(let k=0;k<3;k++)d=Math.max(d,Math.abs(b.data[i*4+k]-n.data[i*4+k]));count+=d>0?1:0;max=Math.max(max,d);sum+=d;total++;}return{count,max,mean:total?sum/total:null,total};}
function layerRect(record){const active=record.meta.stage==='preview'?'preview':'refined',r=record.before.layers[active].hostRect,c=record.before.cardHost;return[r[0]-c[0],r[1]-c[1],r[2],r[3]];}
function equal(a,b,tol=1e-7){return a.length===b.length&&a.every((x,i)=>Math.abs(x-b[i])<=tol);}
function masksFor(record,image){return A.regionMasks({width:image.width,height:image.height,dpr:record.meta.dpr,card:record.before.cardHost,radius:record.before.radius,boxes:record.before.regionBoxes});}
function crops(outputDir,record,stem){const im=C.loadImage(outputDir,record),[x,y,w,h]=record.before.cardHost,d=record.meta.dpr;for(const [corner,box]of Object.entries({tl:[x,y,32,32],tr:[x+w-32,y,32,32],bl:[x,y+h-32,32,32],br:[x+w-32,y+h-32,32,32]}))K.saveArtifact(outputDir,stem+'-'+corner+'-8x.png',A.encodePng(A.enlarge(A.crop(im,box,d),8)));K.saveArtifact(outputDir,stem+'-card.png',A.encodePng(A.crop(im,[x,y,w,h],d)));K.saveArtifact(outputDir,stem+'-sky-4x.png',A.encodePng(A.enlarge(A.crop(im,[x+4,y+4,w-8,240],d),4)));K.saveArtifact(outputDir,stem+'-glass-2x.png',A.encodePng(A.enlarge(A.crop(im,[x+20,y+280,w-40,95],d),2)));}
function regionPeriodicity(root,record,{onRegion=null,recordRows=null}={}){
  const protocol=A.observationProtocol({onFailure:f=>recordRows?.([{id:'S1-11',verdict:'FAIL',reason:f.reason,evidence:[]}])}),result={};
  const im=protocol.unit('host',()=>C.loadImage(root,record));
  if(im){const [x,y]=record.before.cardHost,d=record.meta.dpr;for(const [name,box]of Object.entries({sky:[x+268,y+165,48,57],glass1:[x+70,y+294,180,26],glass2:[x+70,y+329,180,26]}))protocol.unit(name,()=>A.crop(im,box,d),crop=>{result[name]=A.periodicity(crop);return onRegion?.(name,result[name]);});}
  return{...result,completion:protocol.summary({complete:['sky','glass1','glass2'].every(name=>!!result[name])}),completionErrors:protocol.completionErrors};
}
function headedFirefoxVerdict(rows,glass){
  const required=['S1-02','S1-03','S1-06'],observed=required.map(id=>rows.find(r=>r.id===id)),stages=['preview','refined'].map(stage=>glass.find(g=>g.stage===stage));
  const all=[...observed,...stages],failed=all.filter(r=>r?.verdict==='FAIL');
  if(failed.length)return{verdict:'FAIL',reason:'Required geometry/interior/glass observation failed: '+failed.map(r=>r.id??r.stage).join(', ')};
  if(all.some(r=>!r))return{verdict:'NOT RUN',reason:'Missing required headed Firefox row or glass-stage observation'};
  if(all.some(r=>r.verdict!=='PASS'))return{verdict:'INCONCLUSIVE',reason:'Required headed Firefox observation is unresolved; glass-path and actual GPU limits remain explicit'};
  return{verdict:'PASS',reason:'S1-02, S1-03 and S1-06 plus both measured glass stages passed; requested GPU mode is not proof of hardware execution'};
}
async function captureObserved(ctx,args,adjudicate,{stable=true}={}){
  let observed;
  return ctx.observation.acquire(()=>K[stable?'captureStable':'captureRecord']({...args,onCapture:value=>{observed=value;ctx.observation.observe(()=>adjudicate(value));}}),value=>{if(observed!==value)return adjudicate(value);});
}
async function runGeometry(ctx){
  const {cell:c,openSubject,outputDir,signal,observation:o}=ctx,captures={},mutants={};
  const measurements={fixture:c.exterior?'additional roomy-host exterior-shadow assay; card remains325x530':'primary325x530 iframe',captures,mutants,stages:{}};
  const flags={geometry:true,frozen:true,boxesOutside:true,offset2:true,overflow:true,ringControl:true,dpr:true,sharpness:true,periodicity:true,periodicityComplete:true,glass:[]},done=new Set();
  const fail=(id,reason,detail)=>o.fail(id,reason,[],detail);
  function analyseStage(stage){
    const b=captures.baseline?.[stage],ctl=captures.control?.[stage],n=captures.candidate?.[stage];if(!b||!ctl||!n)return;
    const active=stage==='preview'?'preview':'refined',mu=mutants[stage]??{},key=stage+':comparison:'+!!mu.baselineLayout;
    const measurement=measurements.stages[stage]??={controls:{}};
    if(!done.has(key)){
      const comparison=C.compareTriplet({root:outputDir,baseline:b,control:ctl,candidate:n,layoutReverted:mu.baselineLayout,recordRows:rows=>o.record(rows.filter(r=>r.id==='S1-03'||mu.baselineLayout))});measurement.comparison=comparison;done.add(key);
      // Before layout restoration exists only invariants have a complete oracle.
      // A layout-explained interior delta must not become a premature failure.
      o.record(comparison.rows.filter(r=>r.id==='S1-03'||mu.baselineLayout));
      flags.frozen&&=![comparison.frozen,comparison.outside,comparison.border,comparison.shadow].includes(false);flags.boxesOutside&&=![comparison.frozen,comparison.outside,comparison.shadow].includes(false);
      if(!flags.boxesOutside)fail('S1-04','Observed DPR boxes/outside/shadow invariants failed');
      flags.ringControl&&=comparison.pixels?.regions?.cornerRing?.controlMax!==undefined?comparison.pixels.regions.cornerRing.controlMax===0:true;if(!flags.ringControl)fail('S1-05','Same-tree inner rounded-corner ring is not zero');
      measurement.rectangles={baseline:layerRect(b),candidate:layerRect(n)};measurement.canvasRatio=n.before.layers[active].ratio;
    }
    const im=C.loadImage(outputDir,b),ci=C.loadImage(outputDir,ctl),ni=C.loadImage(outputDir,n),masks=masksFor(b,im);
    const once=(name,fn)=>{if(mu[name]&&!done.has(stage+':'+name)){fn(mu[name]);done.add(stage+':'+name);}};
    once(stage==='preview'?'insetPreview':'insetRefined',r=>{flags.geometry&&=!equal(layerRect(r),[0,0,325,530]);if(!flags.geometry)fail('S1-02','Observed canvas geometry or inset restoration discriminator failed');});
    once('overflow',r=>{const overflow=maxDelta(ni,C.loadImage(outputDir,r),masks.outside),borderOverflow=maxDelta(ni,C.loadImage(outputDir,r),masks.straightBorder);Object.assign(measurement.controls,{overflow,borderOverflow});flags.overflow&&=overflow.count+borderOverflow.count>0;if(!flags.overflow)fail('S1-03','Overflow discriminator did not change sampled border/outside pixels');});
    once('offset2',r=>{const offset=A.comparePixels({baseline:im,control:ci,candidate:C.loadImage(outputDir,r),masks,field:{baseline:b.before.layers[active].hostRect,candidate:r.before.layers[active].hostRect,dpr:c.dpr}});measurement.controls.offset2Unattributed=offset.unattributed.length;flags.offset2&&=offset.unattributed.length>0;if(!flags.offset2)fail('S1-06','Two-pixel offset discriminator remained attributed');});
    once('offset1',r=>{const move=maxDelta(ni,C.loadImage(outputDir,r),masks.edgeBand);measurement.controls.offset1=move;flags.dpr&&=move.count>0;if(!flags.dpr)fail('S1-04','One-pixel DPR discriminator did not move the measured edge band');});
    once('baselineLayout',r=>{
      if(c.scene!=='night')return;
      const exclude=(x,y)=>!masks.sky[y*im.width+x]||b.before.features.moon?.active&&Math.hypot(x-b.before.features.moon.cx*c.dpr,y-b.before.features.moon.cy*c.dpr)<(b.before.features.moon.r+3)*c.dpr,restored=C.loadImage(outputDir,r);
      const sharp={baseline:A.starSharpness(im,{exclude}),control:A.starSharpness(ci,{exclude}),candidate:A.starSharpness(ni,{exclude}),restored:A.starSharpness(restored,{exclude})};
      flags.sharpness&&=['medianPeakExcess','medianHalfMaxArea'].every(k=>Number.isFinite(sharp.baseline[k])&&Number.isFinite(sharp.candidate[k])&&Number.isFinite(sharp.restored[k])&&Math.abs(sharp.restored[k]-sharp.baseline[k])<=Math.abs(sharp.control[k]-sharp.baseline[k]));
      if(!flags.sharpness)fail('S1-10','Measured star sharpness failed baseline-layout restoration');
      const moonSharpness={};for(const [name,rec,img]of [['baseline',b,im],['control',ctl,ci],['candidate',n,ni],['restored',r,restored]]){const moon=rec.before.features.moon;moonSharpness[name]=moon?.active?A.moonSharpness(img,{cx:moon.cx*c.dpr,cy:moon.cy*c.dpr,r:moon.r*c.dpr}):{valid:false,reason:'no measured opaque Moon'};}
      flags.sharpness&&=Object.values(moonSharpness).every(m=>m.valid)&&Math.abs(moonSharpness.restored.medianWidthPx-moonSharpness.baseline.medianWidthPx)<=Math.abs(moonSharpness.control.medianWidthPx-moonSharpness.baseline.medianWidthPx);sharp.moon=moonSharpness;measurement.sharpness=sharp;if(!flags.sharpness)fail('S1-10','Measured Moon limb sharpness/restoration is unresolved or differs from the control envelope');
    });
    once('noGlass',r=>{const noGlass=C.loadImage(outputDir,r),delta=maxDelta(ni,noGlass,masks.glass),la=A.luminance(ni),lb=A.luminance(noGlass);let total=0,count=0;for(let i=0;i<la.length;i++)if(masks.glass[i]){total+=Math.abs(la[i]-lb[i]);count++;}delta.mean=count?total/count:null;delta.metric='mean absolute luminance difference';flags.glass.push({stage,...C.glassVerdict(delta.mean),delta});});
    if(c.scene==='owner'&&c.rowIds.includes('S1-11')&&!done.has(stage+':periodicity')){
      const p={baseline:{},control:{},candidate:{}};
      for(const [role,record]of Object.entries({baseline:b,control:ctl,candidate:n})){
        const result=regionPeriodicity(outputDir,record,{recordRows:ctx.recordRows,onRegion:(name,value)=>{
          p[role][name]=value;if(!p.baseline[name]||!p.control[name]||!p.candidate[name])return null;
          for(const key of ['residualStd','x','y']){const metric=v=>typeof v[key]==='number'?v[key]:v[key]?.ampGrey;if(![p.baseline[name],p.control[name],p.candidate[name]].every(v=>Number.isFinite(metric(v)))){flags.periodicityComplete=false;continue;}if(Math.abs(metric(p.candidate[name])-metric(p.baseline[name]))>Math.abs(metric(p.control[name])-metric(p.baseline[name]))){flags.periodicity=false;return{id:'S1-11',verdict:'FAIL',reason:'Measured '+name+' '+key+' periodicity exceeds the same-tree control envelope'};}}
          return null;
        }});p[role]=result;flags.periodicityComplete&&=result.completion.complete;
      }
      measurement.periodicity=p;done.add(stage+':periodicity');
    }
  }
  function observeBase(role,stage,base){
    C.validateCaptureBinding(outputDir,base);captures[role][stage]=base;
    const active=stage==='preview'?'preview':'refined',correct=equal(layerRect(base),role==='candidate'?[0,0,325,530]:[1,1,323,528])&&(role!=='candidate'||equal(base.before.layers[active].ratio,[1,1]));
    flags.geometry&&=correct;if(!correct){fail('S1-02','Observed '+role+' '+stage+' canvas rectangle/ratio differs from its required geometry', {rectangle:layerRect(base),ratio:base.before.layers[active].ratio});fail('S1-04','Observed canvas rectangle/ratio failed the DPR geometry prerequisite');}
    analyseStage(stage);
  }
  for(const role of ['baseline','control','candidate']){
    const subject=await openSubject(role,recipe(c));captures[role]={};
    try{for(const stage of ['preview','refined']){
      await K.waitForStage(subject,stage,{signal});const base=await captureObserved(ctx,{subject,outputDir,stem:role+'-'+stage,meta:meta(c,role),stage,signal},value=>observeBase(role,stage,value));crops(outputDir,base,role+'-'+stage);
      if(role==='candidate'){
        mutants[stage]={};const variants=new Set([stage==='preview'?'insetPreview':'insetRefined','overflow','offset2','baselineLayout',...(c.dpr!==1?['offset1']:[]),...(c.headed?['noGlass']:[])]);
        for(const v of variants)await K.withCss(subject,K.VARIANTS[v],()=>captureObserved(ctx,{subject,outputDir,stem:'candidate-'+stage+'-'+v,meta:{...meta(c,role),variant:v},stage,signal},value=>{C.validateCaptureBinding(outputDir,value,base);mutants[stage][v]=value;analyseStage(stage);}));
      }
    }}finally{await subject.close();}
  }
  const rows=[],comparisonVerdict=id=>{const values=['preview','refined'].map(stage=>measurements.stages[stage]?.comparison?.rows?.find(r=>r.id===id)?.verdict);return values.includes('FAIL')?'FAIL':values.every(v=>v==='PASS')?'PASS':'INCONCLUSIVE';};
  if(c.rowIds.includes('S1-02'))rows.push(row('S1-02',flags.geometry?'PASS':'FAIL','Observed both active canvas rectangles/ratios and single-rule inset restoration controls'));
  if(c.rowIds.includes('S1-03'))rows.push(row('S1-03',flags.frozen&&flags.overflow?comparisonVerdict('S1-03'):'FAIL','Frozen boxes plus true straight border/outside/shadow pixels; overflow control must change sampled pixels'));
  if(c.rowIds.includes('S1-04'))rows.push(row('S1-04',flags.dpr&&flags.boxesOutside&&flags.geometry?'PASS':'FAIL','DPR edge mean/max, ratios and complete figures archived; 1px offset must move the measured band'));
  if(c.rowIds.includes('S1-05'))rows.push(row('S1-05',flags.ringControl?'OWNER':'FAIL','Four8x corner crops and exact1.5px inner ring retained; same-tree ring must be zero; appearance requires D-S1'));
  if(c.rowIds.includes('S1-06'))rows.push(row('S1-06',flags.offset2?comparisonVerdict('S1-06'):'FAIL','Every pixel over its measured region envelope is listed; unattributed pixels or an undetected2px mutant fail'));
  if(c.rowIds.includes('S1-10'))rows.push(row('S1-10',flags.sharpness?'OWNER':'FAIL','Star sharpness and baseline-layout restoration measured; Moon limb/crops and live R0035 join also required; sharper-not-harsh remains a judge verdict'));
  if(c.rowIds.includes('S1-11'))rows.push(row('S1-11',!flags.periodicity?'FAIL':flags.periodicityComplete?'PASS':'INCONCLUSIVE','Residual periodicity compared against measured control only; no artifact cause or resolution is claimed'));
  if(c.rowIds.includes('S1-12')){const aggregate=headedFirefoxVerdict(o.complete(rows),flags.glass);rows.push(row('S1-12',aggregate.verdict,aggregate.reason));}
  return{rows,report:measurements,measurements:{flags}};
}
async function runWeather(ctx){
  const {cell:c,openSubject,outputDir,signal,observation:o}=ctx,records={},mutant={},measurements={records,mutant,shifts:{},calibrations:{}};let fail=false,limit=false;
  const failed=reason=>{fail=true;o.fail('S1-08',reason);},box=[40,20,245,140],region=r=>{const origin=r.before.cardHost;return[origin[0]+box[0],origin[1]+box[1],box[2],box[3]];};
  function observeBase(role,value){
    C.validateCaptureBinding(outputDir,value);records[role].base=value;
    if(['rain63','thunder95precip5'].includes(c.weather)&&role==='candidate'){
      const truth=value.before.qa?.wxTruth;measurements.admittedWeatherTruth=truth;if(!weatherAdmission(c.weather,truth))failed('Observed weather truth does not admit '+c.weather);
      C.validateTripletMetadata({root:outputDir,baseline:records.baseline.base,control:records.control.base,candidate:value});
      const rain={baseline:records.baseline.base.before.rain,candidate:value.before.rain};measurements.rain=rain;
      if(!rain.baseline.length||!rain.candidate.length)limit=true;else if(rain.baseline.length!==rain.candidate.length||rain.baseline.some((r,i)=>!r.origin?.every(Number.isFinite)||!rain.candidate[i].origin?.every(Number.isFinite)||Math.max(...r.origin.map((v,k)=>Math.abs(v-rain.candidate[i].origin[k])))>1))failed('Measured rain origins differ by more than1px or cannot be paired');
    }
    if(records.baseline?.base&&records.control?.base&&records.candidate?.base)C.validateTriplet({root:outputDir,baseline:records.baseline.base,control:records.control.base,candidate:records.candidate.base});
  }
  for(const role of ['baseline','control','candidate']){
    const subject=await openSubject(role,recipe(c,{holdMs:0}));records[role]={};
    try{
      await K.waitForStage(subject,'refined',{signal});await captureObserved(ctx,{subject,outputDir,stem:role+'-baked',meta:meta(c,role),stage:'refined',signal},value=>observeBase(role,value));
      let synthetic;
      await K.withCss(subject,K.VARIANTS.domClouds,()=>captureObserved(ctx,{subject,outputDir,stem:role+'-dom-clouds',meta:{...meta(c,role),variant:'domClouds'},stage:'refined',signal},value=>{
        const base=records[role].base;C.validateCaptureBinding(outputDir,value,base);records[role].dom=value;if(value.before.layers.cloud.visibility!=='visible')throw Error('DOM cloud isolation did not reveal the actual cloud owner');
        const dom=C.loadImage(outputDir,value),baked=C.loadImage(outputDir,base),fit=A.estimateCloudShift(dom,baked,{box:region(base)});measurements.shifts[role]=fit;limit||=!fit.valid;
        if(fit.valid&&Math.max(Math.abs(fit.dx),Math.abs(fit.dy))>.06)failed(role+' measured baked-vs-DOM cloud shift exceeds0.06px: '+JSON.stringify(fit));
        synthetic=A.translateImage(dom,.5,0);const calibration=A.estimateCloudShift(dom,synthetic,{box:region(base)});measurements.calibrations[role]=calibration;
        if(!calibration.valid||Math.abs(calibration.dx-.5)>.05||Math.abs(calibration.dy)>.05)failed(role+' synthetic0.5px cloud discriminator is unresolved or outside0.05px');
      }));
      K.saveArtifact(outputDir,role+'-synthetic-cloud-half-pixel.png',A.encodePng(synthetic));
      if(role==='candidate')await K.withCss(subject,K.VARIANTS.offset1,()=>captureObserved(ctx,{subject,outputDir,stem:'candidate-offset1',meta:{...meta(c,role),variant:'offset1'},stage:'refined',signal},value=>{
        C.validateCaptureBinding(outputDir,value,records.candidate.base);mutant.record=value;const mutated=A.estimateCloudShift(C.loadImage(outputDir,records.candidate.dom),C.loadImage(outputDir,value),{box:region(records.candidate.base)});measurements.mutantShift=mutated;
        if(!mutated.valid||Math.abs(mutated.dx-measurements.shifts.candidate.dx-1)>.1)failed('Actual1px cloud offset discriminator was not recovered');
      }));
    }finally{await subject.close();}
  }
  return{rows:[row('S1-08',fail?'FAIL':limit?'INCONCLUSIVE':'PASS','Measured baked-vs-DOM cloud shift, calibrated0.5px control, actual1px offset, admitted weather truth and rain origins; unexplained registration is disclosed')],report:measurements,measurements:{fail,limit}};
}

async function runRegistration(ctx){const {cell:c,openSubject,outputDir,signal}=ctx,all={};let mutant;
  for(const role of ['baseline','control','candidate']){const subject=await openSubject(role,recipe(c,{holdMs:0}));try{all[role]=await K.collectS1Registration({subject,outputDir,stem:role+'-registration',meta:meta(c,role),signal,recordRows:ctx.recordRows,onRegistration:partial=>{if(role==='candidate')C.observeRegistrationFailures({root:outputDir,baseline:all.baseline,control:all.control,candidate:partial,recordRows:ctx.recordRows});},requiredFeatures:c.moonPhase?['moon','horizon']:['sun','horizon']});if(role==='candidate'){C.observeRegistrationFailures({root:outputDir,...all,recordRows:ctx.recordRows});mutant=await K.collectRegistrationMutant({subject,outputDir,stem:'candidate-offset3',meta:meta(c,role),signal,reference:all[role],recordRows:ctx.recordRows});}}finally{await subject.close();}}
  const result=C.compareRegistration({root:outputDir,...all,mutant,artifact:'measurements.json',recordRows:ctx.recordRows});ctx.observation.record(result.rows);return{...result,report:{...all,mutant,...result.measurements}};
}
function handoffFeatures(root,capture,reference,only=null){
  const im=only==='sun'?null:C.loadImage(root,capture),dpr=capture.meta.dpr,nominal=reference.before.features,features={};
  const stage=capture.before.stage,active=stage==='refined'?'refined':'preview';
  let raw=null,rect=null;
  if((!only||only==='sun')&&stage==='first-paint'){
    for(const [name,artifact]of Object.entries(capture.artifacts))if(name.startsWith('firstPaint')){const candidate=A.decodePng(C.readCaptureArtifact(root,capture,artifact));if(candidate.width===325&&candidate.height===530){raw=candidate;break;}}
    const card=capture.before.cardHost,border=capture.before.cardBorder;
    if(card&&border)rect=[card[0]+border.left,card[1]+border.top,card[2]-border.left-border.right,card[3]-border.top-border.bottom];
  }else if((!only||only==='sun')&&capture.artifacts[active]){raw=C.loadImage(root,capture,active);rect=capture.before.layers[active]?.hostRect;}
  if((!only||only==='sun')&&nominal.body?.opacity>0&&raw&&rect){
    const rx=(nominal.body.x-rect[0])*raw.width/rect[2],ry=(nominal.body.y-rect[1])*raw.height/rect[3],left=Math.max(0,Math.floor(rx-55)),top=Math.max(0,Math.floor(ry-60));
    const fit=A.fitGaussianPeak(raw,{box:[left,top,Math.min(110,raw.width-left),Math.min(120,raw.height-top)]});
    features.sun=fit.valid?{...fit,x:rect[0]+fit.x*rect[2]/raw.width,y:rect[1]+fit.y*rect[3]/raw.height}:{...fit};
  }
  if((!only||only==='moon')&&nominal.moon?.active){const m=nominal.moon,fit=A.fitMoonLimb(im,{cx:m.cx*dpr,cy:m.cy*dpr,r:m.r*dpr});features.moon=fit.valid?{...fit,x:fit.x/dpr,y:fit.y/dpr,r:fit.r/dpr}:fit;}
  if((!only||only==='horizon')&&nominal.horizon){const h=nominal.horizon,x=Math.max(0,Math.floor(h.rect[0]*dpr)),y=Math.max(0,Math.floor((h.y-4)*dpr)),fit=A.fitHorizon(im,{box:[x,y,Math.min(im.width-x,Math.ceil(h.rect[2]*dpr)),Math.min(im.height-y,Math.ceil(9*dpr))]});features.horizon=fit.valid?{...fit,x:h.x,y:fit.y/dpr}:fit;}
  return features;
}
function handoffMetrics(series,root,{onObservation=null,recordRows=null}={}){
  const protocol=A.observationProtocol({onFailure:f=>recordRows?.([{id:'S1-09',verdict:'FAIL',reason:f.reason,evidence:[]}])}),out={},good=series.frames.filter(f=>f.stage===f.stageAfter&&f.identity===f.identityAfter);
  const publish=(key,value)=>{out[key]={...out[key],...value};return onObservation?.(key,out[key]);};
  for(const [beforeStage,afterStage]of [['first-paint','preview'],['preview','refined']]){
    const key=beforeStage+'-'+afterStage,after=good.find(f=>f.stage===afterStage),before=after&&[...good].reverse().find(f=>f.actualMs<after.actualMs&&f.stage===beforeStage);
    out[key]={observed:false,features:{},featuresComplete:false};if(!before||!after)continue;
    const required=after.capture.meta.scene==='night'?['moon']:['sun'];out[key].requiredFeatures=required;
    const admitted=protocol.unit(key+'/bindings',()=>{for(const frame of [before,after])C.validateCaptureBinding(root,frame.capture);if(A.canonicalJSON(before.capture.identity)!==A.canonicalJSON(after.capture.identity)||A.canonicalJSON(before.capture.fixture)!==A.canonicalJSON(after.capture.fixture))throw Error('handoff subject/fixture mismatch');return true;});if(!admitted)continue;
    const hosts=protocol.unit(key+'/host-images',()=>{const a=C.loadImage(root,before.capture),b=C.loadImage(root,after.capture),rect=after.capture.before.cardHost,dpr=after.capture.meta.dpr;return{a:A.crop(a,rect,dpr),b:A.crop(b,rect,dpr)};});
    if(hosts)protocol.unit(key+'/card',()=>hosts,({a,b})=>{const diffs=[];for(let i=0;i<a.width*a.height;i++){let d=0;for(let k=0;k<3;k++)d=Math.max(d,Math.abs(a.data[4*i+k]-b.data[4*i+k]));diffs.push(d);}return publish(key,{observed:true,beforeMs:before.actualMs,afterMs:after.actualMs,card:A.statistics(diffs)});});
    // Each fitted feature is independent of subsequent features or transitions.
    for(const name of ['sun','moon','horizon'])protocol.unit(key+'/'+name,()=>({p:handoffFeatures(root,before.capture,after.capture,name)[name],q:handoffFeatures(root,after.capture,after.capture,name)[name]}),({p,q})=>{
      if(p||q)out[key].features[name]={before:p,after:q,observed:!!p?.valid&&!!q?.valid,...(p?.valid&&q?.valid?{dx:q.x-p.x,dy:q.y-p.y}:{})};
      return publish(key,{featuresComplete:required.every(n=>out[key].features[n]?.observed)});
    });
    if(hosts)protocol.unit(key+'/upper-sky-shift',()=>hosts,({a,b})=>publish(key,{featureShift:A.estimateShift(a,b,{box:[8,8,a.width-16,Math.min(180,a.height-16)],maxShift:4}),method:'per-feature Sun/Moon/horizon fits; separate upper-sky displacement discriminator'}));
  }
  return{...out,completion:protocol.summary({complete:Object.values(out).every(v=>v.observed&&v.featuresComplete&&v.featureShift?.valid)}),completionErrors:protocol.completionErrors};
}
function adjudicateHandoff(metrics){
  const failures=[],add=reason=>failures.push({id:'S1-09',verdict:'FAIL',reason,evidence:[]}),initial=metrics.candidate?.['first-paint-preview'];
  if(initial)for(const name of initial.requiredFeatures??[])if(initial.features?.[name]?.observed&&Math.max(Math.abs(initial.features[name].dx),Math.abs(initial.features[name].dy))>1)add('Candidate first-paint→preview '+name+' displacement exceeds1px');
  const b=metrics.baseline?.['preview-refined'],ctl=metrics.control?.['preview-refined'],n=metrics.candidate?.['preview-refined'];
  if(b?.card&&ctl?.card&&n?.card)for(const k of ['mean','p99'])if(n.card[k]>Math.max(b.card[k],ctl.card[k]))add('Candidate preview→refined card '+k+' exceeds both observed controls');
  if(b&&ctl&&n)for(const name of n.requiredFeatures??[])if(b.features?.[name]?.observed&&ctl.features?.[name]?.observed&&n.features?.[name]?.observed)for(const axis of ['dx','dy'])if(Math.abs(n.features[name][axis])>Math.max(Math.abs(b.features[name][axis]),Math.abs(ctl.features[name][axis])))add('Candidate preview→refined '+name+' '+axis+' exceeds both observed controls');
  const m=metrics['preview-offset1']?.['first-paint-preview'];if(m?.featureShift?.valid&&initial?.featureShift?.valid&&Math.abs(m.featureShift.dx-initial.featureShift.dx-1)>.1)add('Actual1px preview handoff discriminator was not recovered');
  return failures;
}
async function runHandoff(ctx){
  const {cell:c,openSubject,outputDir,signal,observation:o}=ctx,series={},metrics={};let fail=false;
  function observeSeries(role,value){
    series[role]=value;metrics[role]??={};
    const result=handoffMetrics(value,outputDir,{recordRows:ctx.recordRows,onObservation:(key,measurement)=>{
      metrics[role][key]=measurement;const rows=adjudicateHandoff(metrics);o.record(rows);fail||=rows.length>0;return rows[0]??null;
    }});metrics[role]=result;
  }
  for(const role of ['baseline','control','candidate','preview-offset1']){
    const subject=await openSubject(role==='preview-offset1'?'candidate':role,recipe(c,{running:true,holdMs:0,variantCss:role==='preview-offset1'?K.VARIANTS.previewOffset1:null}));
    try{await o.acquire(()=>K.captureSeries({subject,outputDir,stem:role+'-handoff',meta:{...meta(c,role==='preview-offset1'?'candidate':role),variant:role},signal,onObservation:value=>o.observe(()=>observeSeries(role,value))}),value=>observeSeries(role,value));}finally{await subject.close();}
  }
  const initial=metrics.candidate?.['first-paint-preview'],transitions=['baseline','control','candidate'].map(role=>metrics[role]?.['preview-refined']),m=metrics['preview-offset1']?.['first-paint-preview'];
  const limit=Object.values(series).some(s=>!s.coverage.complete||s.errors.length)||Object.values(metrics).some(m=>m.completionErrors.length)||!initial?.observed||!initial?.featuresComplete||transitions.some(t=>!t?.observed||!t?.featuresComplete)||!m?.observed||!m?.featureShift?.valid||!initial?.featureShift?.valid;
  return{rows:[row('S1-09',fail?'FAIL':limit?'INCONCLUSIVE':'PASS','Native50ms series; each card/feature transition is adjudicated before subsequent archive reads; incomplete transitions have no PASS authority')],report:{series,metrics,fail,limit},measurements:{fail,limit}};
}
async function runPerformance(ctx){
  const {cell:c,openSubject,signal,observation:o}=ctx,runs={baseline:[],control:[],candidate:[]};
  for(let i=0;i<3;i++)for(const role of ['baseline','control','candidate']){
    const subject=await openSubject(role,recipe(c,{running:true,holdMs:4000}));
    try{await K.waitForStage(subject,'refined',{signal});await o.acquire(()=>K.performanceSample({subject,signal}),value=>{runs[role].push(value);const observed=A.comparePerformance(runs,{partial:true});if(observed.verdict==='FAIL')o.fail('S1-13','Acquired performance sample exceeds the complete measured control spread or backing census',[],observed);});}finally{await subject.close();}
  }
  const result=A.comparePerformance(runs);return{rows:[row('S1-13',result.verdict,'Three native3s repetitions per tree, interleaved baseline/control/candidate; measured spread, release timing, displayed area and DOM-only backing census')],report:{runs,...result},measurements:result};
}
async function runScintillation(ctx){
  const {cell:c,openSubject,outputDir,signal,observation:o}=ctx,observations={};let fail=false,limit=false;
  for(const role of ['baseline','control','candidate']){
    const subject=await openSubject(role,recipe(c,{running:true,holdMs:0}));
    try{
      await K.waitForStage(subject,'refined',{signal});const start=performance.now(),frames=[];
      while(performance.now()-start<20000){
        const frame=await captureObserved(ctx,{subject,outputDir,stem:role+'-live-'+String(frames.length).padStart(3,'0'),meta:meta(c,role),stage:'refined',signal},value=>{const error=value.before.refined?.scintillationError;if(error){fail=true;o.fail('S1-10',role+' acquired native scintillation error: '+error,[],{stage:value.before.stage,publication:value.before.publication,nativeNow:value.before.nativeNow});}},{stable:false});
        frames.push(frame);await new Promise(r=>setTimeout(r,250));
      }
      const timing=await subject.frame.evaluate(()=>window.__r003bS1),first=C.loadImage(outputDir,frames[0],'refined'),last=C.loadImage(outputDir,frames.at(-1),'refined'),pixelDelta=maxDelta(first,last),scint=frames.map(f=>f.before.scintillation.refined),admitted=scint.some(s=>s?.reason==null&&s?.eligible>0||s?.brightest?.pixelDelta>0);
      if(!admitted||!pixelDelta.count)limit=true;const errors=frames.flatMap(f=>f.before.refined?.scintillationError?[f.before.refined.scintillationError]:[]);
      observations[role]={frames,timing,pixelDelta,admitted,errors,maskScope:'actual displayed canvas rectangle, Moon mask and glass rectangles retained in each snapshot; no new canvas CSS rule'};
    }finally{await subject.close();}
  }
  return{rows:[row('S1-10',fail?'FAIL':limit?'INCONCLUSIVE':'OWNER','20s native live R0035 observation with actual displayed masks/patch telemetry and raw pixels; sequential star/night-sky judgement, the sharper-not-harsh assessment and owner viewing remain required')],report:observations,measurements:{fail,limit}};
}
async function runCell(ctx){
  if(ctx.cell.kind==='external')return{rows:[row('S1-01','NOT RUN','Local source/parity/build receipts and hosted J1 are imported by the qualification owner, never inferred by a browser driver',[]),row('S1-14','NOT RUN','Full registered population, declared entries by name, V1 and hosted workflow receipt remain separate exact-tree gates',[]),row('S1-15','NOT RUN','Independent exact-tree assessment is a named external receipt',[]),row('S1-16','OWNER','D-S1 adopt/adopt+E/decline/defer requires the recorded owner decision',[]),row('S1-17','NOT RUN','Conditional delivery readback requires the approved merged commit',[])],measurements:{}};
  const observation=K.observationBoundary({recordRows:ctx.recordRows,requiredRows:ctx.cell.rowIds,dependencies:ctx.cell.headed?{'S1-12':['S1-02','S1-03','S1-06']}:{}}),active={...ctx,observation,recordRows:observation.record};
  const result=await({geometry:runGeometry,weather:runWeather,registration:runRegistration,handoff:runHandoff,performance:runPerformance,scintillation:runScintillation})[ctx.cell.kind](active);
  observation.record(result.rows);
  if(ctx.cell.kind==='scintillation'){
    // X29 is the existing AGENTS viewing obligation. Its acquisition status does
    // not replace the filed S1-10 observation or authorize a visual verdict.
    const supplemental=await Q.collectViewingSupplement(active,{initScripts:[{script:K.initObservation,arg:{holdMs:0}}],capture:args=>args.meta.viewingTargetUtcMs===null?K.captureRecord({...args,strictLayers:false}):K.captureStable({...args,strictLayers:false})});
    result.rows.push(supplemental.row);result.measurements={...result.measurements,viewingSupplement:supplemental.packet};
  }
  const rows=observation.complete(result.rows);await ctx.writeJSON('measurements.json',result.report??result.measurements);
  return{rows,measurements:result.measurements};
}

const campaign={id:'R003B-S1',version:'1',driver:__filename,requiredRows:ROWS,registrationFiles:['tools/qa/r003b_s1_campaign.cjs','tools/qa/r003b_s1_capture.cjs','tools/qa/r003b_s1_compare.cjs','tools/qa/r003b_s1_analysis.cjs']};
module.exports={campaign,cells,recipe,runCell,SCENES,WEATHER,weatherAdmission,headedFirefoxVerdict};
if(require.main===module)runCampaign({campaign,cells,runCell}).then(result=>{process.exitCode=result.exitCode;}).catch(error=>{console.error(error.message);process.exitCode=1;});
