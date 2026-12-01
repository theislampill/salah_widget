'use strict';
// R003B combined registration campaign. Run only on an independently built integration commit
// containing both S1 geometry and S2 compatible easing. These recipes are not observations.
// This integration campaign remeasures the refined presentation; S1 owns its separate preview-stage cells.
const path=require('node:path');
const {runCampaign,ENGINES,sha256}=require('./r003b_campaign_common.cjs');
const MADINAH='#lat=24.47&lon=39.61&label=Madinah&method=4&tz=Asia%2FRiyadh&units=c&seed=1';
const CLEAR=Object.freeze({code:0,cloud:0,cloudLow:0,cloudMid:0,cloudHigh:0,temperature:25,rh:45,dewPoint:12,wind:2,visibility:24000,isDay:1});
const CIRRUS=Object.freeze({code:2,cloud:35,cloudLow:0,cloudMid:20,cloudHigh:30,temperature:-5,rh:80,dewPoint:-8,wind:2,visibility:24000,isDay:1});
const BROKEN=Object.freeze({code:2,cloud:50,cloudLow:0,cloudMid:45,cloudHigh:5,temperature:25,rh:80,dewPoint:18,wind:2,visibility:24000,isDay:1});
function scenes(){
  const result=[];
  for(const optic of ['halo','sundogs','pillar'])for(const time of ['05:50','12:30','18:55'])result.push({id:'forced-'+optic+'-'+time.replace(':',''),optic,time,hash:MADINAH+'&simTime='+time+'&simWx=0&debugOptic='+optic,weather:CLEAR,weatherId:'clear',rowIds:optic==='halo'&&time==='12:30'?['S1-07','S2-08']:['S2-08'],requiredFeatures:['sun','horizon']});
  result.push({id:'natural-cirrus',time:'07:00',hash:MADINAH+'&simTime=07:00',weather:CIRRUS,weatherId:'natural-cold-cirrus',rowIds:['S1-07','S2-08'],requiredFeatures:['sun','horizon']});
  result.push({id:'crepuscular',time:'07:00',hash:MADINAH+'&simTime=07:00&simWx=2&simCloud=50&simTemp=25&simHumid=80',weather:BROKEN,weatherId:'broken-midcloud',rowIds:['S2-08'],requiredFeatures:['sun','horizon']});
  for(const [moonPhase,fraction]of [['crescent',.08],['half',.5],['gibbous',.8],['full',1],['new',.01]])result.push({id:'moon-'+moonPhase,moonPhase,fraction,time:'22:30',hash:MADINAH+'&simTime=22:30&simWx=0&simMoon='+fraction+'&simWax=1&simMoonAlt=20&simMoonH=42',weather:{...CLEAR,isDay:0},weatherId:'clear-night',rowIds:['S1-07'],requiredFeatures:['moon','horizon']});
  return result;
}
function makeCells(){return ENGINES.flatMap((engine,engineIndex)=>scenes().map(scene=>({id:engine+'-'+scene.id,engine,dpr:1,stage:'refined',rowIds:scene.rowIds,diagnostic:scene.id==='forced-halo-1230',priority:scene.id==='forced-halo-1230'?engineIndex:scene.id==='moon-new'?10+engineIndex:30+engineIndex,timeoutMs:scene.moonPhase?240000:150000,scene,timezone:'Asia/Riyadh',instant:'2026-09-07T04:00:00Z',clockMode:'fixed'})));}
function cssBlocks(text){
  const style=text.includes('<style>')?text.slice(text.indexOf('<style>')+7,text.indexOf('</style>')):text;const cleaned=style.replace(/\/\*[\s\S]*?\*\//g,'');const result=[];
  function walk(part,media=[]){let start=0;while(start<part.length){const open=part.indexOf('{',start);if(open<0)break;let end=open+1,depth=1;for(;end<part.length&&depth;end++){if(part[end]==='{')depth++;if(part[end]==='}')depth--;}if(depth)throw new Error('unterminated scope CSS');const selector=part.slice(start,open).trim(),body=part.slice(open+1,end-1);if(selector.startsWith('@media'))walk(body,[...media,selector]);else if(!selector.startsWith('@'))result.push({selector,body,media});start=end;}}
  walk(cleaned);return result;
}
function geometryRule(text,selector){const matches=[...text.matchAll(new RegExp('\\'+selector+'\\s*\\{([^}]+)\\}','g'))];if(!matches.length)return false;const declarations=Object.fromEntries(matches[0][1].split(';').filter(Boolean).map(x=>{const at=x.indexOf(':');return [x.slice(0,at).trim(),x.slice(at+1).replace(/\s/g,'')];}));return declarations.inset==='-1px'&&declarations.width==='calc(100%+2px)'&&declarations.height==='calc(100%+2px)';}
function sharedAuthority(native){
  const source=native.replace(/\/\*[\s\S]*?\*\//g,'');
  const value=name=>{const escaped=name.replace(/[-/\\^$*+?.()|[\]{}]/g,'\\$&');return new RegExp('setProperty\\(\\s*["\\\']'+escaped+'["\\\']\\s*,\\s*([A-Za-z_$][\\w$]*)\\s*\\)').exec(source)?.[1];};
  const lift=value('--sunlift'),x=value('--sunx2');if(!lift||!x||value('--sunvx')!==x||value('--sunvy')!==lift)return false;
  const blocks=cssBlocks(source);
  for(const reduced of [false,true]){
    let card='',body='',corner='';
    for(const rule of blocks){if(rule.media.some(m=>m.includes('no-preference')&&reduced||/prefers-reduced-motion\s*:\s*reduce/.test(m)&&!reduced))continue;const transition=/(?:^|;)\s*transition\s*:\s*([^;]+)/.exec(rule.body)?.[1];if(!transition)continue;if(rule.selector==='.c')card=transition;if(rule.selector==='.atmo .sunbody')body=transition;if(rule.selector==='.atmo .suncorner')corner=transition;}
    const has=(declaration,name)=>declaration.split(',').some(part=>new RegExp('^\\s*'+name+'\\s+(?:2\\.4s|2400ms)\\s+ease\\s*$').test(part));
    if(!has(card,'--sunvx')||!has(card,'--sunvy')||!has(body,'transform')||!has(corner,'transform'))return false;
  }
  return true;
}
function assertCombinedScope({builder,generatedCSS,native,entryNative=native}){
  for(const selector of ['.real-sky-canvas','.real-sky-preview']){
    if(!geometryRule(builder,selector))throw new Error('combined subject refuses missing S1 source geometry: '+selector);
    if(!geometryRule(generatedCSS,selector))throw new Error('combined subject refuses stale generated S1 geometry: '+selector);
  }
  if(!sharedAuthority(native))throw new Error('combined subject refuses missing S2 compatible-easing source authority (selected option B)');
  if(!sharedAuthority(entryNative))throw new Error('combined subject refuses stale generated S2 entry authority');
  return {slices:['S1','S2'],s2Option:'B',sourceHashes:{builder:sha256(builder),native:sha256(native),generatedCSS:sha256(generatedCSS),entry:sha256(entryNative)},claim:'Source-scope admission only. Native rows remain unobserved until this campaign runs.'};
}
const campaign={id:'R003B-combined-registration',version:'1',driver:__filename,requiredRows:['S1-07','S2-08'],registrationFiles:['tools/qa/r003b_combined_campaign.cjs','tools/qa/r003b_campaign_common.cjs','tools/qa/r003b_s1_capture.cjs','tools/qa/r003b_s1_compare.cjs','tools/qa/r003b_s1_analysis.cjs','tools/qa/r003b_s2_registration.cjs'],async validateSubjects({candidate,readSource}){
  const names=['tools/build_native.py','real-sky/native-sky.css','src/native/index.html','index.html'];const bytes=await Promise.all(names.map(name=>readSource(candidate,name)));return assertCombinedScope({builder:bytes[0],generatedCSS:bytes[1],native:bytes[2],entryNative:bytes[3]});
}};
async function runCell({cell,openSubject,outputDir,writeJSON,recordRows,signal}){
  // Deferred requires preserve --list on a machine where Playwright has not yet been installed.
  const S1=require('./r003b_s1_capture.cjs'),compare=require('./r003b_s1_compare.cjs'),S2=require('./r003b_s2_registration.cjs');
  const registration={},gate={},captures=[],scene=cell.scene;let registrationMutant=null;
  const checkpointGate=()=>{const observed=S2.assessGateC({...gate,requiredOptics:S2.requiredOpticsForScene(scene)});if(observed.verdict==='FAIL')recordRows([{id:'S2-08',verdict:'FAIL',reason:observed.reason,metrics:observed.metrics,evidence:[]}]);};
  for(const role of ['baseline','control','candidate']){
    const subject=await openSubject(role,{hash:scene.hash,instant:cell.instant,timezone:'Asia/Riyadh',weather:scene.weather,clockMode:'fixed',initScripts:[{script:S1.initObservation,arg:{holdMs:0}}]});
    try{
      await S1.waitForStage(subject,'refined',{timeoutMs:30000,signal});
      // Native CSS transitions settle on real timers. No page.clock or performance/rAF replacement.
      await subject.frame.evaluate(()=>new Promise(resolve=>setTimeout(resolve,2700)));
      const meta={role,cell:cell.id,engine:cell.engine,scene:scene.id,weather:scene.weatherId,moonPhase:scene.moonPhase??null,variant:'base'};
      if(cell.rowIds.includes('S1-07')){
        registration[role]=await S1.collectS1Registration({subject,outputDir,stem:role+'-registration',meta,signal,recordRows,onRegistration:partial=>{if(role==='candidate')compare.observeRegistrationFailures({root:outputDir,baseline:registration.baseline,control:registration.control,candidate:partial,recordRows});},moonFrameCount:scene.moonPhase?60:0,requiredFeatures:scene.requiredFeatures,stage:'refined'});
        if(role==='candidate')compare.observeRegistrationFailures({root:outputDir,baseline:registration.baseline,control:registration.control,candidate:registration.candidate,recordRows});
        if(role==='candidate')registrationMutant=await S1.collectRegistrationMutant({subject,outputDir,stem:'candidate-offset3',meta,signal,reference:registration.candidate});
      }
      if(cell.rowIds.includes('S2-08')){
        gate[role]=await S2.collectGateC(subject);checkpointGate();const capture=role+'-gate-c.png';await subject.page.screenshot({path:path.join(outputDir,capture),animations:'allow'});captures.push(capture);
        if(role==='candidate'){
          gate.mutant=await S2.collectGateC(subject,{mutant:'centre-screen'});checkpointGate();const mutantCapture='candidate-centre-screen.png';await subject.page.screenshot({path:path.join(outputDir,mutantCapture),animations:'allow'});captures.push(mutantCapture);
        }
      }
    }finally{await subject.close();}
  }
  const rows=[],measurements={scene};
  if(cell.rowIds.includes('S1-07')){
    const result=compare.compareRegistration({root:outputDir,...registration,mutant:registrationMutant,artifact:'s1-registration-verdict.json',recordRows});recordRows(result.rows);await writeJSON('s1-registration-verdict.json',{...result,mutant:registrationMutant,roles:registration});rows.push(...result.rows);measurements.registration=result.measurements;
  }
  if(cell.rowIds.includes('S2-08')){
    const requiredOptics=S2.requiredOpticsForScene(scene),result=S2.assessGateC({...gate,requiredOptics});
    const row={id:'S2-08',verdict:result.verdict,reason:result.reason,evidence:['s2-gate-c-verdict.json',...captures]};recordRows([row]);
    await writeJSON('s2-gate-c-verdict.json',{...result,roles:gate,scene,requiredOptics,required:'centre within0.25 CSS px; baseline/control opacity and gates; rejected centre-screen control'});rows.push(row);measurements.gateC=result.metrics??null;
  }
  await writeJSON('cell-observations.json',{scene,rows,measurements});return {rows,measurements};
}
if(require.main===module)runCampaign({campaign,cells:makeCells(),runCell,argv:process.argv.slice(2)}).then(result=>{process.exitCode=result.exitCode;}).catch(error=>{console.error(error.message);process.exitCode=2;});
module.exports={campaign,makeCells,scenes,assertCombinedScope,runCell};
